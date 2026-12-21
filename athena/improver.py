"""The self-improvement loop - the heart of Athena.

One cycle:
  1. Score the current playbook (train + holdout).
  2. Look at *train failures only* and propose a change that would fix
     them (failure-driven, never speculative).
  3. Re-score the candidate on both splits.
  4. ADOPT only if train improves and holdout does not regress.
     Otherwise REJECT, restore the snapshot, and record the rejection.
  5. Either way, write the outcome into memory as a lesson *with the
     scores as evidence* - so the next cycle starts smarter.

With a live LLM configured, step 2 can use it as the proposer (and a
second model as verifier of the proposal). The offline proposer below
is the fallback and the test path: it mines the failed tasks for the
words that distinguish the expected route. Both proposers face exactly
the same scoreboard - that is the point.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from .evals import evaluate_all
from .memory import Memory
from .playbook import Playbook

STOPWORDS = {
    "the", "a", "an", "for", "to", "of", "in", "on", "is", "this", "that",
    "and", "or", "new", "our", "your", "who", "why", "top", "three",
}


def propose_from_failures(playbook: Playbook, failures) -> dict:
    """Candidate playbook: add distinguishing words from failed tasks to
    the route they should have taken."""
    candidate = playbook.snapshot()
    existing = {k for kws in candidate["routes"].values() for k in kws}
    for case in failures:
        for word in re.findall(r"[a-z]+", case.task.lower()):
            if len(word) > 3 and word not in STOPWORDS and word not in existing:
                candidate["routes"][case.expected_route].append(word)
                existing.add(word)
    candidate["version"] = candidate.get("version", 1) + 1
    return candidate


@dataclass
class CycleResult:
    adopted: bool
    before: dict = field(default_factory=dict)
    after: dict = field(default_factory=dict)
    reason: str = ""


def run_cycle(playbook: Playbook, memory: Memory, proposer=propose_from_failures) -> CycleResult:
    before = evaluate_all(playbook)
    before_rates = {k: round(v.rate, 3) for k, v in before.items()}

    if not before["train"].failures:
        return CycleResult(False, before_rates, before_rates,
                           "no train failures - nothing to improve this cycle")

    candidate_data = proposer(playbook, before["train"].failures)
    if candidate_data == playbook.snapshot():
        return CycleResult(False, before_rates, before_rates,
                           "proposer offered no change")

    snapshot = playbook.snapshot()
    playbook.restore(candidate_data)
    after = evaluate_all(playbook)
    after_rates = {k: round(v.rate, 3) for k, v in after.items()}

    improves = after["train"].rate > before["train"].rate
    regresses = after["holdout"].rate < before["holdout"].rate

    if improves and not regresses:
        playbook.save()
        memory.learn(
            text=f"Playbook v{candidate_data['version']} adopted: train "
                 f"{before_rates['train']}->{after_rates['train']}, holdout "
                 f"{before_rates['holdout']}->{after_rates['holdout']}",
            evidence=f"eval scores before={before_rates} after={after_rates}",
            source="eval", tags=["playbook", "improvement"],
        )
        return CycleResult(True, before_rates, after_rates, "improved train, holdout held")

    playbook.restore(snapshot)
    memory.learn(
        text=f"Candidate playbook rejected (train {before_rates['train']}->{after_rates['train']}, "
             f"holdout {before_rates['holdout']}->{after_rates['holdout']})",
        evidence=f"eval scores before={before_rates} after={after_rates}; "
                 f"rule: adopt only if train improves and holdout does not regress",
        source="eval", tags=["playbook", "rejection"],
    )
    return CycleResult(False, before_rates, after_rates,
                       "rejected: no train gain or holdout regression (overfitting guard)")


def run_until_stable(playbook: Playbook, memory: Memory, max_cycles: int = 10) -> list[CycleResult]:
    results = []
    for _ in range(max_cycles):
        result = run_cycle(playbook, memory)
        results.append(result)
        if not result.adopted:
            break
    return results
