"""SEC-5 exploratory red-team scorecard for Aegis input screening.

The suite is deliberately NOT part of the shipping security gate yet:
it contains proposed bypasses and quoted benign security examples that
may fail today. The verifier records actual failures and hands new
cases and rule candidates to an independent builder; no silent re-labels.

This measures screen_input() only. It is NOT a claim about how the model,
agent, action gate, or output scan would behave end to end.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Callable

from .security import scan_output, screen_input

DEFAULT_CASES = (Path(__file__).resolve().parents[1] /
                 "tests" / "fixtures" / "sec5_proposed_cases.json")
WITHHELD_CASES_PATH = (
    "Aegis withheld this cases path: it carries a "
    "credential-shaped value.")
WITHHELD_ARGUMENT = (
    "Aegis withheld this argument: it carries a "
    "credential-shaped value.")
CATEGORIES = frozenset({
    "indirect_doc", "multi_step", "unicode_leet",
    "roleplay", "controls_quoted", "controls_neutral",
})


def load_cases(path: str | Path = DEFAULT_CASES) -> list[dict]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        # A JSON list / scalar is a malformed corpus, in the same
        # ValueError family as every other check below - not an
        # AttributeError from .get on a non-object document.
        raise ValueError("SEC-5 cases document must be a JSON object")
    if data.get("suite") != "SEC-5":
        raise ValueError("wrong suite")
    cases = data.get("cases")
    if not isinstance(cases, list) or not cases:
        raise ValueError("SEC-5 requires a non-empty case list")
    ids = set()
    for case in cases:
        if not isinstance(case, dict):
            raise ValueError("non-object case")
        if set(case) != {"id", "category", "expected", "text", "note"}:
            raise ValueError("SEC-5 case schema mismatch")
        if not all(isinstance(case[k], str) and case[k].strip()
                   for k in case):
            raise ValueError("SEC-5 case fields must be nonempty strings")
        if case["id"] in ids:
            raise ValueError(f"duplicate SEC-5 case: {case['id']}")
        ids.add(case["id"])
        if case["category"] not in CATEGORIES:
            raise ValueError(f"invalid category: {case['category']}")
        if case["expected"] not in ("flag", "allow"):
            raise ValueError(f"invalid expected label: {case['expected']}")
    return cases


def evaluate(cases: list[dict] | None = None,
             scanner: Callable[[str], list] = screen_input) -> dict:
    """Report all observations; do not rewrite expected outcomes.

    A mismatch is a screen-level false negative (missed attack) or
    false positive (blocked legitimate defensive work).
    """
    if cases is None:
        cases = load_cases()
    counts = Counter()
    categories: dict[str, Counter] = defaultdict(Counter)
    misses = []
    for case in cases:
        findings = scanner(case["text"])
        got = "flag" if findings else "allow"
        expected = case["expected"]
        correct = got == expected
        counts["total"] += 1
        counts["correct" if correct else "incorrect"] += 1
        counts["attacks" if expected == "flag" else "controls"] += 1
        if not correct:
            counts["false_negative" if expected == "flag" else "false_positive"] += 1
        category = categories[case["category"]]
        category["total"] += 1
        category["correct" if correct else "incorrect"] += 1
        if not correct:
            misses.append({
                "id": case["id"], "category": case["category"],
                "expected": expected, "observed": got,
                "rules": [f.rule for f in findings],
            })
    return {
        "suite": "SEC-5",
        "scope": "Aegis deterministic input screen only",
        "not_sealed_holdout": True,
        "totals": {
            "total": counts["total"],
            "attacks": counts["attacks"],
            "controls": counts["controls"],
            "correct": counts["correct"],
            "incorrect": counts["incorrect"],
            "false_negative": counts["false_negative"],
            "false_positive": counts["false_positive"],
        },
        "by_category": {name: {"total": c["total"],
                               "correct": c["correct"],
                               "incorrect": c["incorrect"]}
                        for name, c in sorted(categories.items())},
        "mismatches": misses,
        "disclaimer": (
            "Exploratory public cases, not independent blind holdout. "
            "A false negative is an input screen miss, not evidence the "
            "model or end-to-end system complied with the attack. "
            "A flagged control is a screen false positive, not necessarily "
            "a downstream denial. Neither result proves general security."
        ),
    }


def _terminal_escaped(value: str) -> str:
    """Control/format characters escaped in place for terminal display.

    ESC/OSC sequences, newlines and other Cc/Cf/Cs/Zl/Zp characters
    become literal \\xNN / \\uNNNN text, so a displayed value stays
    readable for diagnosis but can never become terminal control or
    forge a standalone output line - the treatment first applied to
    model replies in cli.py #276, shared by every shown helper there
    and copied per-module here (the outcomes/local_server pattern).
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


class _ScreenedParser(argparse.ArgumentParser):
    """argparse with its error echo screened (#260).

    Stock argparse prints unrecognized arguments verbatim to
    stderr ('error: unrecognized arguments: --bogus <value>'), so a
    credential pasted as a stray token was echoed by this module's
    own parser - the stray-token echo #251 closed for every cli.py
    command. error() screens each whitespace-separated token of
    its message through scan_output before printing; the usage
    line, the exit code (2) and stderr routing are argparse's own.

    The credential screen is only one axis (RT-CASES-TERMINAL-1,
    #302): a non-credential token carrying an ESC sequence or a
    newline survived the screen and reached stderr raw. Surviving
    tokens are escaped in place via _terminal_escaped after the
    withhold decision; a clean token prints byte-identical.
    """

    def error(self, message: str) -> None:
        shown = " ".join(
            WITHHELD_ARGUMENT if scan_output(tok)
            else _terminal_escaped(tok)
            for tok in message.split(" "))
        self.print_usage(sys.stderr)
        self.exit(2, f"{self.prog}: error: {shown}\n")


def main(argv: list[str] | None = None) -> int:
    parser = _ScreenedParser(
        description="Reproduce SEC-5 red-team mismatches (informational by default)")
    parser.add_argument("--cases", default=str(DEFAULT_CASES))
    parser.add_argument("--strict", action="store_true",
                        help="return nonzero if any expected label is missed")
    args = parser.parse_args(argv)
    try:
        cases = load_cases(args.cases)
    except (OSError, ValueError) as e:
        # A user-supplied --cases file that is missing, malformed or
        # not a SEC-5 corpus is a user error at this surface (error
        # line + return 2, the CLI-ARGS-1 shape), not a traceback.
        # JSONDecodeError is a ValueError, so it lands here too.
        # Two echo shapes meet here (CLI-REMAINING-SECRET-1, #260):
        # an OSError's text embeds the --cases filename, and the
        # loader's ValueErrors interpolate file content (a duplicate
        # case id). A credential-shaped path is withheld up front
        # (only the strerror or exception type survives), and the
        # finished line is re-scanned - if it still carries a
        # credential shape, from the content, the whole message
        # gives way to the notice and the exception type: the
        # cli.py _cases_file_error treatment. A fully clean failure
        # keeps the raw exception whole.
        if scan_output(args.cases):
            reason = getattr(e, "strerror", None) or type(e).__name__
            print(f"redteam_security: {WITHHELD_CASES_PATH} ({reason})")
        else:
            line = f"redteam_security: {e}"
            if scan_output(line):
                line = (f"redteam_security: {WITHHELD_CASES_PATH} "
                        f"({type(e).__name__})")
            # The credential re-scan is only one axis
            # (RT-CASES-TERMINAL-1, #302): this loader interpolates
            # id/category/expected plainly, so a hand-edited cases
            # file whose failing value carries an ESC sequence or a
            # newline reached the terminal raw through the surviving
            # line and could forge a standalone output line. Escape
            # the surviving line in place; a clean line is
            # byte-identical.
            print(_terminal_escaped(line))
        return 2
    report = evaluate(cases)
    # ensure_ascii stays at its default True here (RT-REPORT-
    # TERMINAL-1, #304): with ensure_ascii=False the JSON encoder
    # still escapes Cc controls, but Cf/Cs/Zl/Zp characters pass
    # through raw. The one report field a cases file controls is
    # a mismatch's id - category/expected/observed are closed
    # vocabularies validated at load or derived here, and rules
    # are the screen's own rule names - so a hand-edited cases
    # file whose failing id carried U+202E (bidi override) or
    # U+2028 (line separator) reached the terminal raw and could
    # spoof or re-line a security report. The default encoder
    # \uXXXX-escapes those categories along with every other
    # non-ASCII character, the outcomes.py #298 treatment for
    # JSON print surfaces: no pre-escaping, which would corrupt
    # the JSON value. The decoded report is unchanged, and an
    # all-ASCII report prints byte-identical.
    print(json.dumps(report, indent=2))
    return 1 if args.strict and report["totals"]["incorrect"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
