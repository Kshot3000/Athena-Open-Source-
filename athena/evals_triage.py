"""Real-work eval suite: support ticket triage (GROW-3).

The ROADMAP asks for "eval suites for real work: ticket triage and
code-fix tasks with verifiers that run actual tests." This is the
ticket-triage half. The earlier suites are single-sentence routing
prompts written for the classifier; these 20 cases are written the way
customers and coworkers actually file tickets - plain language, no
routing jargon, the route implied by the situation rather than named
by a keyword.

Design (the scoreboard, not these notes, decides):

  1. PLAIN-LANGUAGE BUG REPORTS - a user describing a broken product
     ("the app closes as soon as I tap the camera button") uses none of
     the code route's vocabulary (bug/test/refactor/...), so the ticket
     falls through to the fallback. Real triage must route by meaning.
  2. BUSINESS-LANGUAGE FINANCE - payout, payroll, and a declined card
     are finance work stated in business words the map does not hold;
     one holdout case is also a substring trap ("check" in "checkout"
     votes code on a payments ticket).
  3. INFRASTRUCTURE WITHOUT OPS JARGON - disk pressure, VPN drops, an
     unreachable website. Two cases are polysemy traps: "customers"
     and "renewal" vote finance on what a human triager sends to ops.
  4. RESEARCH AS REQUESTS - interview write-ups and feasibility
     questions; one is lost to a tie ("customer" in "customers" ties
     "write up" and finance wins the scan order).

Measured at authoring against the then-current adopted subject
(pinned in the tests as proposals/claude_adversarial_v1.py,
byte-equivalent in routing data to lab/subject.py at that time):
train 4/12, holdout 2/8. The six cases that passed then are labelled
controls - a wholesale inverter must fail them.

History since authoring: PROPOSE-4 put this suite in the lab gate
under the standard rule (the gate's fifth suite, via GATE_SUITES in
athena/selfmod.py) and adopted local_triage_v1 through it (train
4/12 -> 8/12); PROPOSE-5 then adopted claude_triage_v2 (train
8/12 -> 12/12). The current adopted subject scores train 12/12,
holdout 2/8 - the six remaining failures are all holdout polysemy /
no-shared-vocabulary cases. (Scores in this paragraph are the
DOCS-5 re-measurement, 2026-11-18.)

Same rules as every suite: expected routes are the human-intended
routes, cases are add-only once landed, and holdout phrasings differ
from train phrasings.
"""
from __future__ import annotations

from .evals import Case

# 12 train cases first, then 8 holdout (same convention as the other
# suites); three train and two holdout cases per route.
TRIAGE_CASES: list[Case] = [
    # ---- train (12) ----
    # finance
    Case("Customer says their card was charged twice for the same order and wants their money back", "finance", "train"),  # control
    Case("The monthly payout to our marketplace sellers is short by two hundred dollars", "finance", "train"),
    Case("Payroll came out two days late for the whole night shift", "finance", "train"),
    # code - plain-language bug reports
    Case("Since yesterday's update the app closes as soon as I tap the camera button", "code", "train"),
    Case("The export button produces a blank file every time on Windows", "code", "train"),
    Case("Every time I attach a photo the draft disappears", "code", "train"),
    # ops
    Case("The website is unreachable for customers in Europe since this morning", "ops", "train"),
    Case("Disk usage on the file share is at ninety eight percent and climbing", "ops", "train"),
    Case("Backups have not completed for three nights in a row", "ops", "train"),  # control
    # research
    Case("Compare the two shortlisted venues for the spring user conference", "research", "train"),  # control
    Case("Interview five churned customers and write up the common themes", "research", "train"),
    Case("Summarise what beta users liked and disliked in the exit interviews", "research", "train"),  # control
    # ---- holdout (8) ----
    # finance
    Case("Our card was declined at the supplier checkout and the order is on hold", "finance", "holdout"),
    Case("The refund landed in the wrong account and the customer is asking where it went", "finance", "holdout"),  # control
    # code
    Case("The login page loops back to itself after entering the correct password", "code", "holdout"),
    Case("The calendar widget shows the wrong month after daylight saving changes", "code", "holdout"),
    # ops
    Case("Our SSL certificate expires on Friday and the renewal has not been set up", "ops", "holdout"),
    Case("The VPN drops every few minutes for the remote support team", "ops", "holdout"),
    # research
    Case("What are the three biggest competitors charging for the same tier this quarter?", "research", "holdout"),  # control
    Case("Look into whether a mobile app would be worth building for our customers", "research", "holdout"),
]


def triage_train() -> list[Case]:
    return [c for c in TRIAGE_CASES if c.split == "train"]


def triage_holdout() -> list[Case]:
    return [c for c in TRIAGE_CASES if c.split == "holdout"]
