"""Explicit, evidence-linked outcomes for real customer workflows.

The routing benchmarks are useful regressions, not proof of real-world
value. This opt-in ledger records *reviewer-reported* results for actual
tasks without storing raw prompts, model responses, or customer payloads.

A "passed" entry requires a reviewer identity and evidence reference,
but those fields are not cryptographic proof. Independent review of the
referenced artifact and representative sampling remain necessary.

Local multi-process writers share Athena's OS file lock. Separate-machine
GitHub writers need their normal branch/reconciliation workflow.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .storage import _file_lock

VALID_VERDICTS = frozenset({"passed", "failed", "unverified"})

WITHHELD_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _withhold_credential_shapes(message: str) -> str:
    """Replace credential-shaped tokens in a CLI error message.

    argparse echoes the offending token in its own errors
    (``invalid choice: '<value>'``, ``unrecognized arguments:
    <value>``), so a credential pasted as the subcommand, a verdict
    or a stray argument was reprinted at exit 2 - and this module's
    own error line interpolated raw exceptions, whose OSError text
    embeds the --ledger path (CLI-SEAL-SECRET-1, #258). The CLI
    surfaces screen these echoes through scan_output (cli.py
    #247/#251/#253); this is the same treatment for outcomes:
    each whitespace-separated token whose stripped core is
    credential-shaped is replaced, clean tokens still name
    themselves so operators can fix typos.
    """
    import re

    from .security import scan_output

    def _screen(match: "re.Match[str]") -> str:
        tok = match.group(0)
        core = tok.strip("'\"(),:")
        if core and scan_output(core):
            return tok.replace(core, WITHHELD_VALUE)
        return tok

    # The screened message goes to the terminal (argparse prints it
    # to stderr), so control/format characters in a non-credential
    # token are escaped in place too (CLI-OUTCOMES-TERMINAL-1,
    # #298): a token carrying ESC or a newline otherwise forged a
    # standalone error line. Clean messages are byte-identical.
    return _terminal_escaped(re.sub(r"\S+", _screen, message))


def _terminal_escaped(value: str) -> str:
    """Control/format characters escaped in place for terminal display.

    ESC/OSC sequences, newlines and other Cc/Cf/Cs/Zl/Zp characters
    become literal \\xNN / \\uNNNN text, so a displayed value stays
    readable for diagnosis but can never become terminal control or
    forge a standalone output line - the cli.py _terminal_escaped
    treatment (#296), duplicated per module like model_eval/doctor.
    """
    import unicodedata

    out = []
    for ch in value:
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp"):
            out.append(f"\\x{ord(ch):02x}" if ord(ch) <= 0xFF
                       else f"\\u{ord(ch):04x}")
        else:
            out.append(ch)
    return "".join(out)


class _ScreeningArgumentParser(argparse.ArgumentParser):
    """ArgumentParser whose error lines withhold credential shapes."""

    def error(self, message: str) -> None:
        super().error(_withhold_credential_shapes(message))


def _value_shown(value: str) -> str:
    """A user-supplied value as the outcomes CLI may print it.

    The summary command echoes its --workflow / --model filters
    back in the JSON result at exit 0, so a credential pasted as a
    filter was printed verbatim on the success path - the same
    success-line echo the seal fix screens in cli.py. Withheld
    when credential-shaped; a clean filter still names itself.
    (The OutcomeLedger API is unchanged; screening lives at this
    print surface.) No terminal escaping here (#298): this value
    is only ever printed through json.dumps, whose encoder escapes
    control characters itself - pre-escaping would corrupt the
    JSON value. The display surface decides, as with the serve
    /v1/models data contract.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_VALUE
    return value


def _merge_count_dicts(a: dict, b: dict) -> dict:
    """Sum two _count dicts, recomputing the derived rate fields."""
    merged = {k: a[k] + b[k] for k in
              ("attempts", "reviewed", "passed", "failed", "unverified")}
    merged["pass_rate"] = (round(merged["passed"] / merged["reviewed"], 4)
                           if merged["reviewed"] else None)
    merged["wilson_95"] = _wilson_95(merged["passed"], merged["reviewed"])
    return merged


def _breakdown_shown(result: dict) -> dict:
    """A breakdown result as the outcomes CLI may print it.

    breakdown groups by the recorded workflow/model names and prints
    them as JSON keys, so a credential-shaped name recorded earlier
    was re-disclosed verbatim by this listing surface even though
    the summary filter echo and the error lines withhold it
    (CLI-OUTCOMES-BREAKDOWN-SECRET-1, #262 - the same read-back
    lesson as council show in #260). Keys pass through _value_shown
    at this print surface (the OutcomeLedger API is unchanged); when
    two distinct credential-shaped names collapse into the one
    withheld label their counts merge, so the printed totals still
    sum to the overall counts instead of silently dropping a group.
    """
    shown = dict(result)
    for section in ("by_workflow", "by_model"):
        groups: dict[str, dict] = {}
        for name, counts in result[section].items():
            key = _value_shown(name)
            groups[key] = (_merge_count_dicts(groups[key], counts)
                           if key in groups else counts)
        shown[section] = groups
    return shown


def _error_shown(exc: Exception) -> str:
    """An exception as the outcomes error line may print it.

    Kept whole when it carries no credential shape; otherwise only
    the strerror (or the exception type) survives, because an
    OSError's full text embeds the --ledger filename. A clean text
    is escaped in place (CLI-OUTCOMES-TERMINAL-1, #298), the
    cli.py _seal_file_error treatment: its control/format
    characters otherwise reached the terminal raw on this plain
    stderr line and could forge a standalone line, while a clean
    error still names the problem byte-identically.
    """
    from .security import scan_output

    text = str(exc)
    if not scan_output(text):
        return _terminal_escaped(text)
    return getattr(exc, "strerror", None) or type(exc).__name__


def _identifier(name: str, value: str, limit: int = 128) -> None:
    if (not isinstance(value, str) or not value.strip()
            or len(value) > limit or "\n" in value or "\r" in value):
        raise ValueError(f"{name} must be a non-empty single-line string (max {limit})")


@dataclass(frozen=True)
class Outcome:
    """One independently checkable evaluation attempt, without task content."""

    attempt_id: str
    workflow: str
    model: str
    verdict: str
    reviewer: str = ""
    evidence_ref: str = ""
    ts: float = field(default_factory=time.time)

    def __post_init__(self):
        _identifier("attempt_id", self.attempt_id)
        _identifier("workflow", self.workflow)
        _identifier("model", self.model)
        # The isinstance guard comes first: an unhashable verdict (a
        # list from a hand-edited ledger line) would otherwise raise a
        # raw TypeError from the frozenset membership test.
        if not isinstance(self.verdict, str) \
                or self.verdict not in VALID_VERDICTS:
            raise ValueError(f"verdict must be one of {sorted(VALID_VERDICTS)}")
        if self.verdict in {"passed", "failed"}:
            _identifier("reviewer", self.reviewer)
            _identifier("evidence_ref", self.evidence_ref, 512)
        # Optional fields are type-checked even when falsy: a
        # truthiness guard alone lets a wrong-typed 0 / [] slip past.
        if not isinstance(self.reviewer, str):
            raise ValueError("reviewer must be a string")
        if not isinstance(self.evidence_ref, str):
            raise ValueError("evidence_ref must be a string")
        if self.reviewer:
            _identifier("reviewer", self.reviewer)
        if self.evidence_ref:
            _identifier("evidence_ref", self.evidence_ref, 512)
        # bool is an int subclass but not a timestamp (the Lesson
        # rule from JOURNAL-DEEP-1).
        if isinstance(self.ts, bool) \
                or not isinstance(self.ts, (int, float)) \
                or not math.isfinite(self.ts):
            raise ValueError("ts must be a finite timestamp")


def _outcome_from_line(line: str) -> Outcome:
    """Parse one ledger line, normalising every malformed shape to
    ValueError: a non-object document, missing/extra fields (the
    Outcome constructor's TypeError) and any field-level validation
    failure are all corrupt-ledger data in the same family - never a
    raw TypeError leaking internal phrasing. (A non-JSON line already
    raises JSONDecodeError, a ValueError, from json.loads itself.)"""
    parsed = json.loads(line)
    if not isinstance(parsed, dict):
        raise ValueError(
            "existing ledger entry is malformed: not an outcome object")
    try:
        return Outcome(**parsed)
    except TypeError:
        # Deliberately no exception detail: the constructor's
        # TypeError text is internal phrasing ("missing 1 required
        # positional argument", "unexpected keyword argument"), and
        # the CLI prints this message verbatim.
        raise ValueError(
            "existing ledger entry is malformed: "
            "entry does not match the outcome schema") from None


class OutcomeLedger:
    """Append-only local ledger; same attempt_id may only be recorded once."""

    def __init__(self, path: Path | str):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def _snapshot(self) -> list[Outcome]:
        with _file_lock(self.path):
            lines = self.path.read_text(encoding="utf-8").splitlines() if self.path.exists() else []
        return [_outcome_from_line(line) for line in lines if line.strip()]

    def record(self, outcome: Outcome) -> Outcome:
        if not isinstance(outcome, Outcome):
            raise TypeError("record requires an Outcome")
        event = json.dumps(asdict(outcome), ensure_ascii=False, allow_nan=False) + "\n"
        with _file_lock(self.path):
            # Guard the uniqueness check and append in one transaction.
            if self.path.exists():
                for line in self.path.read_text(encoding="utf-8").splitlines():
                    if not line.strip():
                        continue
                    # An existing entry is FULLY validated, not just
                    # checked for an attempt_id: appending to a ledger
                    # whose other fields are corrupt would succeed here
                    # and leave summary/breakdown broken afterwards.
                    # _outcome_from_line normalises every malformed
                    # shape to ValueError.
                    existing = _outcome_from_line(line)
                    if existing.attempt_id == outcome.attempt_id:
                        raise ValueError(f"duplicate attempt_id: {outcome.attempt_id}")
            with self.path.open("a", encoding="utf-8") as stream:
                stream.write(event)
                stream.flush()
                os.fsync(stream.fileno())
        return outcome

    def outcomes(self) -> list[Outcome]:
        return self._snapshot()

    def summary(self, *, workflow: str | None = None,
                model: str | None = None) -> dict:
        matches = [x for x in self._snapshot()
                   if (workflow is None or x.workflow == workflow)
                   and (model is None or x.model == model)]
        passed = sum(x.verdict == "passed" for x in matches)
        failed = sum(x.verdict == "failed" for x in matches)
        unverified = sum(x.verdict == "unverified" for x in matches)
        reviewed = passed + failed
        return {
            "workflow": workflow or "all",
            "model": model or "all",
            "attempts": len(matches),
            "reviewed": reviewed,
            "passed": passed,
            "failed": failed,
            "unverified": unverified,
            "pass_rate": round(passed / reviewed, 4) if reviewed else None,
            "wilson_95": _wilson_95(passed, reviewed),
            "disclaimer": ("Reviewer-reported observations only; evidence links "
                           "must be independently checked. Small or nonrandom "
                           "samples do not establish general performance."),
        }

    def breakdown(self) -> dict:
        items = self._snapshot()
        workflows = sorted({x.workflow for x in items})
        models = sorted({x.model for x in items})
        return {
            "overall": _count(items),
            "by_workflow": {w: _count([x for x in items if x.workflow == w])
                            for w in workflows},
            "by_model": {m: _count([x for x in items if x.model == m])
                         for m in models},
            "disclaimer": ("Recorded outcomes are not a public success claim "
                           "without reviewing the underlying evidence."),
        }


def _wilson_95(successes: int, reviewed: int) -> list[float] | None:
    """95% Wilson score interval for reviewed outcomes; not a sampling guarantee."""
    if reviewed == 0:
        return None
    z = 1.959963984540054
    p = successes / reviewed
    denominator = 1 + z * z / reviewed
    center = (p + z * z / (2 * reviewed)) / denominator
    radius = z * math.sqrt((p * (1 - p) / reviewed)
                           + (z * z / (4 * reviewed * reviewed))) / denominator
    return [round(max(0.0, center - radius), 4),
            round(min(1.0, center + radius), 4)]


def _count(items: list[Outcome]) -> dict:
    passed = sum(x.verdict == "passed" for x in items)
    failed = sum(x.verdict == "failed" for x in items)
    unverified = sum(x.verdict == "unverified" for x in items)
    reviewed = passed + failed
    return {"attempts": len(items), "reviewed": reviewed,
            "passed": passed, "failed": failed,
            "unverified": unverified,
            "pass_rate": round(passed / reviewed, 4) if reviewed else None,
            "wilson_95": _wilson_95(passed, reviewed)}


def main(argv: list[str] | None = None) -> int:
    """Operator-facing CLI. No customer prompts or model outputs accepted."""
    parser = _ScreeningArgumentParser(
        description="Record and summarize privacy-conscious Athena task outcomes")
    parser.add_argument("--ledger", default="data/outcomes.jsonl",
                        help="Local JSONL evidence ledger (default data/outcomes.jsonl)")
    sub = parser.add_subparsers(dest="cmd", required=True)
    record = sub.add_parser("record", help="Append one reviewed or pending attempt")
    record.add_argument("attempt_id", help="Opaque unique ID, not a customer's name")
    record.add_argument("workflow", help="Workflow identifier")
    record.add_argument("model", help="Model identifier")
    record.add_argument("verdict", choices=sorted(VALID_VERDICTS))
    record.add_argument("--reviewer", default="", help="Reviewer or test-job identifier")
    record.add_argument("--evidence-ref", default="",
                        help="Opaque reference to external test or review evidence")
    summary = sub.add_parser("summary", help="Print counts and uncertainty in JSON")
    summary.add_argument("--workflow", default=None)
    summary.add_argument("--model", default=None)
    sub.add_parser("breakdown", help="Counts by workflow and model")
    args = parser.parse_args(argv)
    try:
        # Construction belongs inside the try: OutcomeLedger mkdirs the
        # ledger's parent, so a --ledger path whose parent is a regular
        # file (or otherwise uncreatable) is a user error at this
        # surface (exit 2), not a traceback from outside the handler.
        ledger = OutcomeLedger(args.ledger)
        if args.cmd == "record":
            ledger.record(Outcome(
                attempt_id=args.attempt_id, workflow=args.workflow,
                model=args.model, verdict=args.verdict,
                reviewer=args.reviewer, evidence_ref=args.evidence_ref,
            ))
            print("Recorded outcome metadata. Evidence must still be checked.")
        elif args.cmd == "summary":
            result = ledger.summary(workflow=args.workflow,
                                    model=args.model)
            result["workflow"] = _value_shown(result["workflow"])
            result["model"] = _value_shown(result["model"])
            print(json.dumps(result, indent=2))
        else:
            print(json.dumps(_breakdown_shown(ledger.breakdown()),
                             indent=2))
        return 0
    except (ValueError, TypeError, KeyError, OSError,
            json.JSONDecodeError) as exc:
        # KeyError is belt-and-braces at this surface: a malformed
        # existing ledger entry must never answer with a traceback,
        # even if a future ledger read path indexes a missing key.
        parser.exit(status=2, message=f"outcomes: {_error_shown(exc)}\n")


if __name__ == "__main__":
    raise SystemExit(main())
