"""Level 3: the constrained self-improvement lab.

An external proposer may edit the keyword map of a designated subject,
but its submitted Python code is NEVER executed by Athena's evaluator.
We statically parse a narrowly defined source contract into literal
routing data and score it using Athena's own bounded classifier.

Candidates must improve train without regressing any suite or holdout.
The keyword-free frontier suite (semantic-hard) has a stricter rule: its
train gain earns no adoption credit on its own (the memoriser's signature
is train up, holdout flat), but its holdout gain is exactly the
generalisation evidence the split exists to measure, and it counts.
Core code changes require tests, git review, and human authorization.
This data-only lab is NOT an arbitrary-Python sandbox.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from .evals import CASES
from .evals_adversarial import ADVERSARIAL_CASES
from .evals_semantic import SEMANTIC_CASES
from .evals_semantic_hard import HARD_CASES
from .evals_triage import TRIAGE_CASES
from .memory import Memory
from .static_subject import parse_subject

# The lab gate (PROPOSE-4): every candidate is scored on every suite
# below; adoption needs combined train improvement and no split of any
# suite to regress. semantic-hard keeps its stricter frontier rule
# (keyword-free by construction). triage enters with the standard rule:
# its tickets carry route-relevant content, so train gain can be genuine
# route vocabulary, not memorisation.
GATE_SUITES: dict = {
    "main": CASES,
    "semantic": SEMANTIC_CASES,
    "adversarial": ADVERSARIAL_CASES,
    "semantic-hard": HARD_CASES,
    "triage": TRIAGE_CASES,
}

def check_code(source: str) -> list[str]:
    """Validate the complete data-only proposal contract.

    Accepting a candidate means it can be scored without executing any
    of its Python; only its literal keyword map is ever used.
    """
    try:
        parse_subject(source)
    except ValueError as exc:
        return [str(exc)]
    return []


def run_subject(source: str, split: str, timeout: int = 15, cases_list=None) -> dict:
    """Evaluate a candidate with trusted local code, not candidate Python.

    The timeout argument is retained for existing callers; static evaluation
    is bounded by source length, keyword count/length, and task length.
    """
    subject = parse_subject(source)
    pool = cases_list if cases_list is not None else CASES
    results = [
        {"task": case.task, "expected": case.expected_route,
         "got": subject.classify(case.task)}
        for case in pool if case.split == split
    ]
    failures = [r for r in results if r["got"] != r["expected"]]
    passed = len(results) - len(failures)
    return {"passed": passed, "total": len(results),
            "rate": passed / len(results) if results else 0.0,
            "failures": failures}


@dataclass
class LabResult:
    adopted: bool
    reason: str
    before: dict = field(default_factory=dict)
    after: dict = field(default_factory=dict)


def _rates(scores: dict) -> dict:
    return {k: round(v["rate"], 3) for k, v in scores.items()}


def _score_all(source: str, suites: dict) -> dict:
    """{suite: {split: result}} for every suite/split."""
    return {name: {split: run_subject(source, split, cases_list=cases)
                   for split in ("train", "holdout")}
            for name, cases in suites.items()}


def _flat_rates(scores: dict) -> dict:
    return {f"{suite}/{split}": round(r["rate"], 3)
            for suite, splits in scores.items() for split, r in splits.items()}


def run_lab_cycle(subject_path: Path, memory: Memory, proposer, suites: dict | None = None) -> LabResult:
    """One self-modification cycle. `proposer(source, train_failures)`
    returns candidate source code for the subject module.

    Multi-suite gate: adoption requires the combined train score to
    improve and NO split of ANY suite to regress. A candidate that wins
    the new suite by breaking the old one is rejected.
    """
    suites = suites or {"main": CASES}
    source = subject_path.read_text()
    before = _score_all(source, suites)
    train_failures = [f for splits in before.values() for f in splits["train"]["failures"]]
    if not train_failures:
        return LabResult(False, "train already perfect - nothing to fix",
                         _flat_rates(before), _flat_rates(before))

    candidate = proposer(source, train_failures)
    violations = check_code(candidate)
    if violations:
        memory.learn(text=f"Lab candidate rejected by safety check: {violations}",
                     evidence="AST screen of candidate code, athena/selfmod.py check_code",
                     source="lab", tags=["selfmod", "safety", "rejection"])
        return LabResult(False, f"safety check failed: {violations}",
                         _flat_rates(before), _flat_rates(before))

    try:
        after = _score_all(candidate, suites)
    except Exception as e:  # a candidate that cannot be scored is rejected
        memory.learn(text=f"Lab candidate rejected: static scoring failed ({e})",
                     evidence="static scoring of candidate data, athena/selfmod.py "
                              "_score_all (candidate Python is never executed)",
                     source="lab", tags=["selfmod", "rejection"])
        return LabResult(False, f"candidate failed static scoring: {e}",
                         _flat_rates(before), _flat_rates(before))

    def train_total(scores, except_suite=None):
        return sum(s["train"]["passed"]
                   for name, s in scores.items() if name != except_suite)

    def train_max(scores):
        return sum(s["train"]["total"] for s in scores.values())

    regresses = any(after[suite][split]["rate"] < before[suite][split]["rate"]
                    for suite in suites for split in ("train", "holdout"))
    b, a = _flat_rates(before), _flat_rates(after)

    # Frontier rule: semantic-hard is keyword-free by construction, so a
    # keyword-map candidate can only score it by learning route words. Its
    # TRAIN gain earns no credit on its own - the memoriser's signature is
    # train up, holdout flat, so train-only frontier gain with no other
    # evidence is rejected with a lesson. Its HOLDOUT gain, in contrast, is
    # exactly the evidence of generalisation the split exists to measure
    # (words the candidate never saw in train), and it counts.
    frontier = "semantic-hard" if "semantic-hard" in suites else None
    if frontier:
        hard_before = before[frontier]["train"]["passed"]
        hard_after = after[frontier]["train"]["passed"]
        holdout_up = (after[frontier]["holdout"]["rate"]
                      > before[frontier]["holdout"]["rate"])
        hard_credit = (hard_after - hard_before) if holdout_up else 0
        improves = (train_total(after, frontier) + hard_credit
                    > train_total(before, frontier)) or holdout_up
        if (hard_after > hard_before and not holdout_up
                and train_total(after, frontier) <= train_total(before, frontier)):
            memory.learn(
                text="Lab candidate rejected by frontier rule: hard-suite train gain "
                     f"({hard_before}/{before[frontier]['train']['total']} -> "
                     f"{hard_after}) with no hard-holdout gain - memorised, not "
                     "generalised",
                evidence=f"lab scores before={b} after={a}; the frontier suite is "
                         "keyword-free, so train-only gain is memorisation and earns "
                         "no adoption credit",
                source="lab", tags=["selfmod", "frontier", "rejection"])
            return LabResult(False,
                             "frontier rule: hard-suite train gain without holdout gain - memorised",
                             b, a)
    else:
        improves = train_total(after) > train_total(before)

    if improves and not regresses:
        subject_path.write_text(candidate)
        memory.learn(text=f"Lab subject adopted: train {train_total(before)}/{train_max(before)}"
                          f"->{train_total(after)}/{train_max(after)} across {list(suites)}",
                     evidence=f"lab scores before={b} after={a}",
                     source="lab", tags=["selfmod", "improvement"])
        return LabResult(True, "train improved, no split regressed - adopted", b, a)

    memory.learn(text=f"Lab candidate rejected by scoreboard (train {train_total(before)}"
                      f"->{train_total(after)}, rates {b} -> {a})",
                 evidence=f"lab scores before={b} after={a}; rule: combined train must "
                          f"improve and no split of any suite may regress",
                 source="lab", tags=["selfmod", "rejection"])
    return LabResult(False, "no combined train gain or a split regressed - rejected", b, a)
