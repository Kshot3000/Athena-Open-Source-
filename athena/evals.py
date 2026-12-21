"""The external scoreboard.

Self-improvement without an external scoreboard is self-deception: an
agent grading its own homework drifts. Athena's evals are deterministic,
held by code the improver cannot edit, and split into:

  train    - failures here may drive a proposed change
  holdout  - never used to propose changes; a change that only helps
             train is overfitting and is rejected

A candidate playbook is adopted only if it improves train AND does not
regress holdout.
"""
from __future__ import annotations

from dataclasses import dataclass

from .playbook import Playbook


@dataclass
class Case:
    task: str
    expected_route: str
    split: str  # train | holdout


CASES: list[Case] = [
    # finance
    Case("Send the invoice for October hosting", "finance", "train"),
    Case("The payment from the client bounced", "finance", "train"),
    Case("Issue a refund to the customer who paid twice", "finance", "train"),
    Case("Refund the customer for the duplicate charge", "finance", "holdout"),
    Case("The invoice payment never arrived", "finance", "holdout"),
    # code
    Case("There is a bug in the login form", "code", "train"),
    Case("Write a test for the checkout flow", "code", "train"),
    Case("Refactor the parser and fix the crash", "code", "train"),
    Case("The crash only happens after the refactor", "code", "holdout"),
    Case("Write a test that catches this bug", "code", "holdout"),
    # research
    Case("Compare the pricing of the top three rivals", "research", "train"),
    Case("Summarise the history of this protocol", "research", "train"),
    Case("Research which framework fits this workload", "research", "train"),
    Case("Compare the history of the two protocols", "research", "holdout"),
    Case("Investigate and compare the rival pricing", "research", "holdout"),
    # ops
    Case("The server is down in the east region", "ops", "train"),
    Case("Deploy the new release to production", "ops", "train"),
    Case("Restart the container and check the logs", "ops", "train"),
    Case("Restart the container and tail the logs", "ops", "holdout"),
    Case("Deploy to the server tonight", "ops", "holdout"),
]


@dataclass
class Score:
    passed: int
    total: int
    failures: list[Case]

    @property
    def rate(self) -> float:
        return self.passed / self.total if self.total else 0.0


def evaluate(playbook: Playbook, split: str) -> Score:
    cases = [c for c in CASES if c.split == split]
    failures = [c for c in cases if playbook.route(c.task) != c.expected_route]
    return Score(passed=len(cases) - len(failures), total=len(cases), failures=failures)


def evaluate_all(playbook: Playbook) -> dict[str, Score]:
    return {split: evaluate(playbook, split) for split in ("train", "holdout")}
