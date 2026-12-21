"""Candidate subject - proposed by Muse (external proposer, 2026-11-17).
Board task PROPOSE-3: SEALED ROUND 1 (GROW-2, author: local). Authored
from the public train cases in athena/evals_sealed_r1.py ONLY; the
holdout file was never seen (it is author-local and hash-sealed,
manifest council/sealed/round1.manifest.json). This candidate is FROZEN
by the commit that adds it; per docs/SEALED_ROUNDS.md it is judged at
the reveal on the hash-verified holdout plus no regressions on
main/semantic/adversarial. It is deliberately NOT run through
`python3 -m athena lab --candidate`: the current lab gate does not
include the sealed suite, and adoption before the reveal would break
the blind protocol. lab/subject.py is untouched by this proposal.

Proposer's notes (the scoreboard, not these notes, decides):
- "service" (ops): the single biggest miss in the sealed train set -
  the ops TARGET noun was simply absent from the map. It alone flips
  "Deploy the billing service" and "Restart the payment service"
  (1-1 ties finance won on scan order) and "Re-start the service"
  (zero hits, fell through to the fallback), and with "down" below it
  flips "Refund processing is down: restart the billing service"
  (ops restart+service+down 3 vs finance refund+billing 2). It also
  generalises outside the round: semantic-hard train gains
  "The service is degraded in production" (3/14 -> 4/14).
- "migrate" (ops): the verb form of the existing "migration" - the
  sealed suite's morphology family. "Migrate the tenant data to the
  new region" contained no mapped form at all.
- "down" (ops): canonical outage vocabulary ("is down"); already
  implicit in two public ops cases, which still pass.
- "hotfix" (ops): the deployable artefact in the checkout-override
  case; genuine ops vocabulary for an emergency deployment, kept even
  though that one case still fails (see below).
- "back" (ops): weights the phrasal verb "back up" - its head word
  counts alongside the existing phrase keyword, so the two-word ops
  action (2) outvotes the single finance object noun in "Back up the
  ledger" (ledger 1). Same weighting the map already gives phrases
  whose parts are keywords ("pull request"). Checked against every
  public case containing the substring "back" (chargeback, report
  back, backup): no route flips.
- "billing server" (ops): a collocation keyword, same class as
  "pull request" / "back up". In "Actually never mind the invoice -
  restart the billing server" the action half's vocabulary is
  restart+server (ops 2) against invoice+billing (finance 2), a tie
  finance wins on scan order; the collocation is the ops target as a
  unit and makes it 3-2.
- "payment form" (code): a collocation keyword for the artefact you
  fix. In "The customer's refund request is a bug in the payment
  form - fix it" the finance subject-matter words (refund, payment,
  customer) tie the code action words (bug, form, fix) 3-3 and win
  on scan order; the collocation makes the action side 4-3. It also
  fires in the adversarial suite's own payment-form code case, which
  still passes.
- DELIBERATELY NOT ADDED - the discourse markers: an exhaustive
  subset search over candidate additions (run this session, every
  subset scored on all public suites + sealed train) found that
  12/12 on sealed train is reachable, but EVERY 12/12 set requires
  adding "actually" (ops). That word carries no route meaning; it
  only memorises the train cases' override phrasing ("Actually
  never mind..."), and the sealed holdout's phrasings differ from
  train by design, so it would earn nothing blind while risking
  any future task that happens to say "actually". This candidate
  therefore stops at 11/12.
- The one remaining train failure, "The checkout form is broken.
  Actually never mind the form - deploy the hotfix.", is structural:
  code collects three phantom hits from substrings - "check" inside
  "checkout", "fix" inside "hotfix", plus "form" - against ops'
  deploy+hotfix (2). No honest route vocabulary in the sentence
  closes that gap; it joins the author's own list of families that
  need a classifier change (word boundaries), which is Kyle's gate.

Observed scores for this candidate (static evaluator, this session):
sealed-r1 train 3/12 -> 11/12; main 12/12 + 8/8, semantic 12/12 + 8/8,
adversarial 12/12 + 8/8 (all held); semantic-hard train 3/14 -> 4/14,
holdout 0/6 (unchanged). The sealed holdout score does not exist yet -
that is the point of the seal, and the reveal will produce it.
"""

KEYWORDS = {
    "finance": ["invoice", "payment", "refund", "subscription", "billing",
                "billed", "chargeback", "receipt", "purchase", "renewal",
                "dispute", "accounting", "charge", "reconcile", "ledger",
                "transaction", "credit", "void", "customer"],
    "code": ["bug", "test", "refactor", "parser", "debug",
             "exception", "pipeline", "failing", "patch", "vulnerability",
             "module", "check", "error", "fix", "form", "merge",
             "pull request", "payment form"],
    "research": ["compare", "history", "research", "survey", "competitors",
                 "competitor", "benchmark", "findings", "rival", "analysis", "summarise",
                 "summarize", "investigate", "analyse", "analyze", "report",
                 "changelog", "contest", "results", "protocol", "pricing",
                 "write up"],
    "ops": ["server", "deploy", "restart", "container", "logs", "backup",
            "database", "migration", "provision", "instance", "monitor",
            "uptime", "dashboard", "cluster", "staging", "back up",
            "gateway", "outage", "escalate", "on-call", "spin up",
            "service", "migrate", "down", "hotfix", "back",
            "billing server"],
}

FALLBACK = "research"


def classify(text):
    text = text.lower()
    best, best_hits = FALLBACK, 0
    for route, words in KEYWORDS.items():
        hits = sum(1 for w in words if w in text)
        if hits > best_hits:
            best, best_hits = route, hits
    return best
