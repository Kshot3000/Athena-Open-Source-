"""Adversarial eval suite (GROW-1): cases built to break the classifier,
not to flatter it.

The main and semantic suites use cooperative phrasing: the route's
keywords appear, unnegated, as the task's main action. Real tasks are
not cooperative. This suite probes four known weaknesses of a
substring keyword classifier, each labelled in the case groups below:

  1. NEGATION - a route is mentioned only to be ruled out
     ("Never mind the server restart, issue the refund"). The
     classifier counts the negated words anyway.
  2. MIXED ROUTES - two routes appear; the *context* route's words
     outnumber the *action* route's ("The invoice page has a bug, fix
     the payment form" is a code task about a finance page).
  3. SUBSTRING TRAPS - a keyword hides inside an unrelated word
     ("latest" and "contest" both contain "test" and route to code).
  4. NO-KEYWORD PARAPHRASES - the correct route is stated in words the
     keyword map does not contain at all, so the task falls through
     to the fallback route (research), whatever it actually is.

Measured at authoring against the lab subject adopted in v0.3.0
(the claude_semantic_v1 keyword map), this suite scored train 1/12
and holdout 2/8 - the weakness was real, in both splits, and the
two passing cases are negation/mixed CONTROLS included so a future
proposer cannot "fix" the suite by inverting its behaviour.

History since authoring: PROPOSE-2 put this suite in the lab gate
and adopted claude_adversarial_v1 through it (train 1/12 -> 12/12,
holdout 2/8 -> 8/8, main + semantic held at 100%/100%). The fixes
were keyword-level - missing route vocabulary, multiword action
phrases ("back up", "spin up", "pull request"), tie-break-aware
additions, and pruning the noisy keyword "crash" - so groups 1-3
turned out to be reachable in the lab after all, not only by a
core-code change. Honest caveats, also recorded in the candidate:
it was authored after the baseline eval printed both splits'
failures, so its holdout gain is weaker evidence than a blind
holdout (the sealed round, GROW-2/PROPOSE-3, is the stronger test),
and the classifier template (athena/static_subject.py) still has
no notion of negation, word boundaries, or intent - these cases
now pass via phrase and tie-break arithmetic, not understanding.
The current adopted subject scores train 12/12, holdout 8/8.
(Scores in this paragraph are the DOCS-6 re-measurement,
2026-11-18.)

Same rules as every suite: expected routes are the human-intended
routes, cases are add-only once landed, and holdout phrasings differ
from train phrasings so memorising train cannot fake a holdout gain.
"""
from __future__ import annotations

from .evals import Case

ADVERSARIAL_CASES: list[Case] = [
    # ---- train ----
    # 1. negation
    Case("No need to fix the bug, write up the history of the protocol instead", "research", "train"),
    Case("Never mind the server restart, issue the refund to the customer", "finance", "train"),
    Case("Don't send the invoice yet, restart the server first", "ops", "train"),  # control: passes today
    # 2. mixed routes - context outnumbers action
    Case("The invoice page has a bug, fix the payment form", "code", "train"),
    Case("Research why the server keeps crashing", "research", "train"),
    Case("Write a test that checks the invoice total is correct", "code", "train"),
    # 3. substring traps ("latest"/"contest" contain "test")
    Case("Summarise the latest changelog for the release", "research", "train"),
    Case("Protesters contest the latest survey results", "research", "train"),
    # 4. no-keyword paraphrases - no map word for the true route
    Case("Reconcile the ledger entries for last quarter", "finance", "train"),
    Case("The checkout page is throwing a 500 error", "code", "train"),
    Case("Spin up a fresh VM for the demo environment", "ops", "train"),
    Case("Void the transaction and credit the account", "finance", "train"),
    # ---- holdout - same phenomena, different phrasings ----
    # 1. negation
    Case("Stop the refund, the customer wants us to investigate the competitor pricing", "research", "holdout"),
    Case("Hold off on the research, patch the crash in the parser", "code", "holdout"),  # control: passes today
    # 2. mixed routes
    Case("The payment gateway is down, restart the billing server", "ops", "holdout"),
    Case("Back up the research notes to the server", "ops", "holdout"),
    Case("After you deploy, send the invoice for the hosting", "finance", "holdout"),  # control: passes today
    # 3. substring trap
    Case("Read the latest contest entries and summarise them", "research", "holdout"),
    # 4. no-keyword paraphrases
    Case("Escalate the outage to the on-call engineer", "ops", "holdout"),
    Case("Merge the pull request after the reviews pass", "code", "holdout"),
]
