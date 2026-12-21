"""Semantic-hard eval suite: the generalisation frontier.

`evals_semantic.py` passed at 100% the day it shipped, because the adopted
subject happens to cover it. This suite is deliberately harder: every task
contains ZERO route keywords, so keyword learning -- including the adopted
semantic clusters -- cannot score it. Only real semantic generalisation
(a live-model proposer, or a genuinely better classifier) can pass it.

That is the point. The roadmap's named gap: "A scoreboard is only as honest
as its coverage." While this suite fails, the improvement loop has a real
frontier to climb; when it reaches 100%, we grow it again.
"""
from __future__ import annotations

from .evals import Case

# Every task deliberately contains ZERO route keywords. Order matters:
# 14 train cases first, then 6 holdout (70/30, same convention as the
# other suites).
HARD_CASES: list[Case] = [
    # ---- train (14) ----
    Case("Quarterly earnings review with the CFO", "finance", "train"),
    Case("Alerts are firing nonstop", "ops", "train"),
    Case("The suite turned red overnight", "code", "train"),
    Case("Can you explain this theorem's proof?", "research", "train"),
    Case("Book the quarterly settlement", "finance", "train"),
    Case("The service is degraded in production", "ops", "train"),
    Case("Someone broke the build", "code", "train"),
    Case("Do these two datasets share any trends?", "research", "train"),
    Case("Prepare the vendor settlement for the new SaaS tool", "finance", "train"),
    Case("The pager went off during the night shift", "ops", "train"),
    Case("The conflict markers are everywhere", "code", "train"),
    Case("I overpaid the utility bill", "finance", "train"),
    Case("Give me the short version of the arXiv feed", "research", "train"),
    Case("Our release is stuck in CI", "code", "train"),
    # ---- holdout (6) ----
    Case("API latency is spiking", "ops", "holdout"),
    Case("The interest rate went up", "finance", "holdout"),
    Case("Trace where the memory leak comes from", "code", "holdout"),
    Case("Traffic surges keep waking the team", "ops", "holdout"),
    Case("Add coverage for the signup flow", "code", "holdout"),
    Case("Where did the money go this month?", "finance", "holdout"),
]


def hard_train() -> list[Case]:
    return [c for c in HARD_CASES if c.split == "train"]


def hard_holdout() -> list[Case]:
    return [c for c in HARD_CASES if c.split == "holdout"]
