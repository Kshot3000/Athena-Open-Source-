"""Sealed round 1 - TRAIN split (GROW-2), the public half of the blind holdout.

Protocol (docs/SEALED_ROUNDS.md): the round's author publishes the train
cases plus a manifest sealing the holdout file's SHA-256; the holdout
itself stays on the author's machine (council/sealed/round1.holdout.json,
git-ignored) until the reveal, when anyone verifies the hash and the cases
join this module (add-only) and the combined suite enters the lab gate.

Round rule: the author (local) may NOT propose a subject in this round.
Proposals come from the other seats (PROPOSE-3) working from THIS file
alone - 12 train cases.

Design (the author's brief; the scoreboard, not these notes, decides):
the current subject (claude_adversarial_v1, adopted v0.4.0) scores 100%
on main + semantic + adversarial. The adversarial suite already covers
negation, mixed routes, substring traps, and no-keyword paraphrases, so
round 1 probes four FURTHER phenomena of the substring keyword
classifier, each labelled in the case groups below:

  1. POLYSEMY - a route keyword appears, but only as the NAME of what the
     task is about, while the requested action belongs to another route
     ("...is a bug ... fix it": finance words describe the bug, the work
     is code). Stronger cousin of the adversarial mixed-routes family:
     here the context route ties or beats the action route.
  2. TIE-BREAK ORDER - two routes tie on keyword count. Routes are
     scanned finance, code, research, ops and a tie goes to the earlier
     one, so for these cases the tie-break is the human-WRONG route.
  3. FORM MORPHOLOGY - the true route's only keyword occurs in a form the
     map does not contain: "re-start" (hyphenated) does not contain
     "restart"; "migrate" does not contain "migration". Zero hits, so
     the task falls through to the fallback route (research) whatever it
     actually is.
  4. SECOND-SENTENCE OVERRIDE - the context sentence mentions one route;
     "actually never mind" supersedes it and the real request is another
     route. Unlike the adversarial negation family, the context route's
     words are never negated - they are simply outlived, which a
     substring count cannot see.

Measured against claude_adversarial_v1 (the pinned adopted candidate,
proposals/claude_adversarial_v1.py): train 3/12 and holdout 1/8 - every
pass in both splits is one of the labelled controls, included so a future
"fix" cannot pass by inverting the router wholesale.

Honest limit, stated up front: families 2 and 3 are structural
properties of the fixed classifier template (athena/static_subject.py) -
no keyword data can change the scan order or recreate a word the task
never contains in mapped form. Closing those is a core-code decision for
Kyle, the same class as the GROW-1 negation cases. Families 1 and 4 are
addressable in the data-only lab (the action route's keywords can be
strengthened), which is the expected work for PROPOSE-3.

Same rules as every suite: expected routes are the human-intended routes,
cases are add-only once landed, and holdout phrasings differ from train
phrasings so memorising train cannot fake a holdout gain.
"""
from __future__ import annotations

from .evals import Case

# Round 1 TRAIN split: public. The holdout split is sealed - see
# council/sealed/round1.manifest.json and the module docstring above.
SEALED_R1_CASES: list[Case] = [
    # 1. polysemy - keyword names the subject matter, not the action
    Case("The customer's refund request is a bug in the payment form - fix it", "code", "train"),
    Case("Refund processing is down: restart the billing service", "ops", "train"),
    # 2. tie-break order - human route loses the tie to scan order
    Case("Deploy the billing service", "ops", "train"),
    Case("Restart the payment service", "ops", "train"),
    Case("Back up the ledger", "ops", "train"),
    # 3. form morphology - the mapped keyword form is absent
    Case("Re-start the service before the release", "ops", "train"),
    Case("Migrate the tenant data to the new region", "ops", "train"),
    # 4. second-sentence override - context route superseded, not negated
    Case("The checkout form is broken. Actually never mind the form - deploy the hotfix.", "ops", "train"),
    Case("The invoice is late. Actually never mind the invoice - restart the billing server.", "ops", "train"),
    # controls - pass today; a wholesale inverter must fail them
    Case("Restart the container after the crash", "ops", "train"),
    Case("Refund the customer for the double charge", "finance", "train"),
    Case("Write a test for the deploy pipeline", "code", "train"),
]
