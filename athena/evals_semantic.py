"""Semantic eval suite: the test a memorising proposer cannot pass.

These cases use synonyms and phrasings that share almost no words with
the main suite's train cases. The built-in heuristic proposer (which
mines failed tasks for their exact words) can fix the train split only
by memorising it - and the holdout split then exposes the overfit.

A proposer with real semantic knowledge (a live model, or an external
AI working through the proposer protocol) can instead add *clusters of
related meaning* - and prune noisy words the heuristic over-learned -
and generalise to holdout.

Same adoption rule: train must improve, no split may regress, and the
main suite must not regress either (multi-suite gate in selfmod.py).
"""
from __future__ import annotations

from .evals import Case

SEMANTIC_CASES: list[Case] = [
    # train
    Case("Issue a chargeback for the disputed billing", "finance", "train"),
    Case("The renewal was billed twice this month", "finance", "train"),
    Case("Email a receipt for the purchase", "finance", "train"),
    Case("The app throws an exception on startup", "code", "train"),
    Case("Please debug the failing pipeline", "code", "train"),
    Case("Patch the vulnerability in the login module", "code", "train"),
    Case("Survey the competitors and summarise the findings", "research", "train"),
    Case("Benchmark the rival tools and report back", "research", "train"),
    Case("Take a backup of the database before the migration", "ops", "train"),
    Case("Provision a new instance for staging", "ops", "train"),
    Case("Monitor uptime on the dashboard", "ops", "train"),
    Case("Analyse the survey results from customers", "research", "train"),
    # holdout - related meanings, different words
    Case("File a dispute over the billing amount", "finance", "holdout"),
    Case("Send the receipt to the accounting team", "finance", "holdout"),
    Case("Debug the exception in the export module", "code", "holdout"),
    Case("The pipeline keeps failing on the patch step", "code", "holdout"),
    Case("Benchmark the competitors and summarise the survey", "research", "holdout"),
    Case("Report the findings from the rival analysis", "research", "holdout"),
    Case("Provision an instance for the database migration", "ops", "holdout"),
    Case("Monitor the uptime dashboard during the backup window", "ops", "holdout"),
]
