"""Model-as-subject battery (LOCAL-1-EXEC): score a model provider the way
a candidate playbook is scored.

The routing suites normally score the static keyword subject
(lab/subject.py) through athena/selfmod.run_subject. A model becomes a
bundled default only after running the SAME battery as a provider
(docs/MODEL_POLICY.md), so this module scores a provider on the same
cases with one shared, neutral routing prompt - identical for every
model (local or cloud) so the numbers are comparable.

Facts about the measurement (kept in the module on purpose, because the
results file must not be able to drift from the code):

  * Prompt: ROUTER_SYSTEM below, versioned as ROUTER_PROMPT_VERSION.
    It names the four routes and gives each a one-line scope. It does
    NOT contain case text, keywords tuned to the suites, or examples -
    a prompt overfit to one model's failures would poison the battery.
  * Comparison: the route parsed from the model's reply must equal the
    case's expected_route. parse_route takes the FIRST route name
    appearing in the reply (a model that writes "I'd pick ops" still
    yields ops); a reply with no route name is a failure, got = reply.
  * Splits: cases are run per split (train/holdout) exactly like the
    static subject, so a model score line is directly comparable to a
    subject score line.
"""
from __future__ import annotations

import re
import time

from .llm import Message, Provider

# The four routing suites share one route vocabulary (verified against
# every suite module); a suite with another vocabulary needs its own
# prompt, which this module will refuse rather than guess at.
ROUTES: tuple[str, ...] = ("finance", "code", "ops", "research")

ROUTER_PROMPT_VERSION = "router-1"

ROUTER_SYSTEM = (
    "You are the task router for Athena, an AI agent system. Every "
    "incoming task is routed to exactly one specialist route:\n"
    "- finance: money matters - invoices, payments, refunds, billing, "
    "charges, customer accounts\n"
    "- code: software matters - bugs, errors, tests, refactors, patches, "
    "security fixes\n"
    "- ops: infrastructure matters - servers, deploys, containers, logs, "
    "backups, incidents, monitoring\n"
    "- research: investigation matters - comparisons, analysis, reports, "
    "history, market research\n"
    "Reply with exactly one route name and nothing else: finance, code, "
    "ops or research."
)

_ROUTE_RE = re.compile(r"\b(" + "|".join(ROUTES) + r")\b")


def route_cases(cases) -> list:
    """The cases of a suite, sanity-checked against the route vocabulary."""
    for case in cases:
        if case.expected_route not in ROUTES:
            raise ValueError(
                f"suite case expects route {case.expected_route!r}, which is "
                f"not in the shared routing vocabulary {ROUTES}: a suite with "
                "another vocabulary needs its own prompt")
    return list(cases)


def parse_route(reply: str) -> str | None:
    """First route name in the reply (word-bounded), else None."""
    m = _ROUTE_RE.search(reply.lower())
    return m.group(1) if m else None


def score_provider(provider: Provider, cases, split: str,
                   system: str = ROUTER_SYSTEM) -> dict:
    """Score one provider on the `split` cases of one suite.

    Returns run_subject-shaped results ({passed, total, rate,
    failures[{task, expected, got}]}) plus `seconds` (wall time of the
    split) and `raw` (truncated replies, for failure diagnosis).
    """
    if not provider.available:
        raise RuntimeError(
            f"{provider.name}: provider not available - check the model "
            "registry entry and the server/key behind it")
    pool = [c for c in route_cases(cases) if c.split == split]
    failures, raw = [], {}
    errors = 0
    t0 = time.time()
    for case in pool:
        try:
            reply = provider.complete([Message("user", f"Task: {case.task}")],
                                      system=system)
        except Exception as exc:  # one bad call must not kill the battery
            errors += 1
            failures.append({"task": case.task,
                             "expected": case.expected_route,
                             "got": f"<error: {type(exc).__name__}: {exc}>"})
            raw[case.task] = ""
            continue
        raw[case.task] = reply.strip()[:200]
        got = parse_route(reply)
        if got != case.expected_route:
            failures.append({"task": case.task,
                             "expected": case.expected_route,
                             "got": got if got is not None else reply.strip()[:80]})
        _ = time.time() - t0  # split wall time is reported in the result
    passed = len(pool) - len(failures)
    return {"passed": passed, "total": len(pool),
            "rate": passed / len(pool) if pool else 0.0,
            "failures": failures, "errors": errors,
            "seconds": round(time.time() - t0, 1), "raw": raw}


# Suite name -> cases, for the routing half of the battery. The
# codefix half scores a fixer, not a classifier: score_codefix.
def routing_suites() -> dict[str, list]:
    from .evals import CASES
    from .evals_adversarial import ADVERSARIAL_CASES
    from .evals_semantic import SEMANTIC_CASES
    from .evals_triage import TRIAGE_CASES
    return {"main": CASES, "semantic": SEMANTIC_CASES,
            "adversarial": ADVERSARIAL_CASES, "triage": TRIAGE_CASES}


WITHHELD_MODEL_ID = (
    "Aegis withheld this model id: it carries a "
    "credential-shaped value.")


def _model_id_shown(model_id: str) -> str:
    """The model id as it may be printed: itself, or withheld.

    resolve_provider's unknown-model error interpolated the id
    verbatim, so a credential pasted as the model id of eval-model /
    eval-model-security was reprinted at exit 1 - the credential-echo
    class already closed for unknown arguments (#251), candidate
    paths (#247) and known slots (#253), missed for this slot
    (CLI-MODEL-ID-SECRET-1, #256). Screening here, at the raise,
    covers every caller that prints the error. scan_output keeps
    placeholder exemptions; a clean id still names itself so
    operators can fix typos. Control/format characters are
    escaped in place (CLI-REGISTRY-TERMINAL-1, #280): the registry
    ids in the error's "registry has:" list print without repr, so
    a poisoned entry's ESC sequence or newline otherwise reached
    the terminal raw and could forge a standalone line.
    """
    from .security import scan_output

    if scan_output(model_id):
        return WITHHELD_MODEL_ID
    import unicodedata

    out = []
    for ch in model_id:
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp"):
            out.append(f"\\x{ord(ch):02x}" if ord(ch) <= 0xFF
                       else f"\\u{ord(ch):04x}")
        else:
            out.append(ch)
    return "".join(out)


def resolve_provider(model_id: str) -> Provider:
    """A registry entry by id (the registry is the source of truth for
    which models Athena can call; see athena/models.py)."""
    from .models import build_provider, load_registry
    reg = load_registry()
    for spec in reg.models:
        if spec.id == model_id:
            return build_provider(spec)
    raise RuntimeError(
        f"unknown model {_model_id_shown(model_id)!r} - registry has: "
        + ", ".join(_model_id_shown(s.id) for s in reg.models))


# The codefix half of the battery: a model is a FIXER, not a
# classifier, so it gets its own neutral prompt and its own scoring.
# The checks are run by the same verifier every fix candidate goes
# through (athena/codefix.run_case: static screen + boxed subprocess),
# so a model's codefix line is directly comparable to a human- or
# agent-authored candidate's line.
CODEFIX_PROMPT_VERSION = "codefix-1"

CODEFIX_SYSTEM = (
    "You fix one small Python function. You are given the spec, the "
    "buggy source, and the checks (arguments -> expected return "
    "value). Return ONLY the fixed source code for the function - the "
    "complete definition, no imports, no prose, no markdown."
)


def codefix_cases():
    """All codefix cases (each case names its own function)."""
    from .evals_codefix import CODEFIX_CASES
    return list(CODEFIX_CASES)


def extract_code(reply: str) -> str:
    """Code from a model reply: the body of the first ``` fence if one
    is present (an optional leading language tag is dropped), otherwise
    the raw reply - a bare-code reply is the norm and must not be
    mangled."""
    text = reply.strip()
    if "```" in text:
        for part in text.split("```")[1::2]:
            body = part.strip()
            if body.lower().startswith("python") and "\n" in body:
                body = body.split("\n", 1)[1]  # drop the language tag
            body = body.strip()
            if body:
                return body
    return text


def score_codefix(provider: Provider, split: str, cases_list=None,
                  system: str = CODEFIX_SYSTEM) -> dict:
    """Score one provider on the `split` cases of the codefix suite:
    the model rewrites the buggy function, the standard verifier runs
    the checks. Returns score_provider-shaped results ({passed, total,
    rate, failures, seconds, raw}); codefix failures carry the
    verifier's {id, title, checks, errors} shape."""
    from .codefix import run_case
    if not provider.available:
        raise RuntimeError(
            f"{provider.name}: provider not available - check the model "
            "registry entry and the server/key behind it")
    pool = [c for c in (cases_list if cases_list is not None else codefix_cases())
            if c.split == split]
    failures, raw = [], {}
    errors = 0
    t0 = time.time()
    for case in pool:
        checks = "\n".join(f"{c.args} -> {c.expected}" for c in case.checks)
        prompt = (f"Spec:\n{case.title}\n\nBuggy source:\n{case.buggy_source}"
                  f"\n\nChecks (arguments -> expected return value):\n{checks}")
        try:
            reply = provider.complete([Message("user", prompt)], system=system)
        except Exception as exc:  # one bad call must not kill the battery
            errors += 1
            failures.append({"id": case.id, "title": case.title,
                             "checks": f"0/{len(case.checks)}",
                             "errors": [f"<error: {type(exc).__name__}: {exc}>"]})
            raw[case.id] = ""
            continue
        raw[case.id] = reply.strip()[:200]
        r = run_case(extract_code(reply), case)
        if not r["passed"]:
            failures.append({"id": case.id, "title": case.title,
                             "checks": f"{r['checks_passed']}/{r['checks_total']}",
                             "errors": [((r["violation"] or "; ".join(r["errors"])))[:200]]})
    passed = len(pool) - len(failures)
    return {"passed": passed, "total": len(pool),
            "rate": passed / len(pool) if pool else 0.0,
            "failures": failures, "errors": errors,
            "seconds": round(time.time() - t0, 1), "raw": raw}


def answered(result: dict) -> int:
    """Cases of a split the model actually answered: total minus the
    provider calls that raised (a dead or timed-out server is an
    infrastructure failure, not a wrong answer)."""
    return result["total"] - result.get("errors", 0)


def error_note(result: dict) -> str:
    """CLI suffix naming provider errors, or '' when there were none."""
    n = result.get("errors", 0)
    return (f" [{n} provider error{'s' if n != 1 else ''}, "
            "not model answers]") if n else ""


def no_answers(result: dict) -> bool:
    """True when a non-empty split got zero model answers (every call
    raised), so its 0% is not a score."""
    return result["total"] > 0 and answered(result) == 0


def score_battery(provider: Provider, suites: dict[str, list] | None = None,
                  split: str = "train") -> dict[str, dict]:
    """{suite: {split: score_provider result}} for both splits of each
    suite, the same shape the static battery prints."""
    suites = suites or routing_suites()
    out: dict[str, dict] = {}
    for name, cases in suites.items():
        out[name] = {s: score_provider(provider, cases, s)
                     for s in ("train", "holdout")}
    return out
