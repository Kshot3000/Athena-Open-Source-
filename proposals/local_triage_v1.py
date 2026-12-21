"""Candidate subject - proposed by local (BUILDER seat, 2026-11-18).

Board task PROPOSE-4 (unit 2): with the triage suite (GROW-3) now in the
lab gate (decided in unit 1, council/reviews/PROPOSE-4_triage_gate.md),
propose a candidate that beats its train failures without regressing any
split of any gated suite.

Proposer's notes (the scoreboard, not these notes, decides):
- Five GENERAL ROUTE WORDS, all canonical for their route and none of
  them case-specific phrasing:
    finance  + payout, payroll  (money owed to people / staff pay)
    ops      + website, disk    (site infrastructure, storage)
    research + interview        (user research / discovery work)
- The four words that fix triage train cases: 'payout' (marketplace
  seller payout ticket), 'payroll' (late payroll ticket), 'disk' (file
  share disk-usage ticket), 'interview' (interview churned customers
  ticket).
- 'website' is included as general ops vocabulary even though it does
  not fix its one train case by itself: in 'The website is unreachable
  for customers in Europe' the finance word 'customer' ties ops 1-1 and
  finance wins the tie (routes scan finance, code, research, ops; a
  strictly-greater count is required to displace the current best). It
  is kept because the word is canonical route vocabulary and it leaves
  every other split untouched - but the scoreboard is the judge.
- Expected gate outcome (probe-verified offline before submission):
  triage train 4/12 -> 8/12; main, semantic, adversarial unchanged
  (12/12 train, 8/8 holdout); semantic-hard unchanged (3/14 train,
  0/6 holdout - the frontier rule does not fire because semantic-hard
  is unchanged); no split of any suite regresses; combined train
  43 -> 47 passed of 62 combined train cases.
"""

KEYWORDS = {
    "finance": ["invoice", "payment", "refund", "subscription", "billing",
                "billed", "chargeback", "receipt", "purchase", "renewal",
                "dispute", "accounting", "charge", "reconcile", "ledger",
                "transaction", "credit", "void", "customer", "payout",
                "payroll"],
    "code": ["bug", "test", "refactor", "parser", "debug",
             "exception", "pipeline", "failing", "patch", "vulnerability",
             "module", "check", "error", "fix", "form", "merge",
             "pull request"],
    "research": ["compare", "history", "research", "survey", "competitors",
                 "competitor", "benchmark", "findings", "rival", "analysis", "summarise",
                 "summarize", "investigate", "analyse", "analyze", "report",
                 "changelog", "contest", "results", "protocol", "pricing",
                 "write up", "interview"],
    "ops": ["server", "deploy", "restart", "container", "logs", "backup",
            "database", "migration", "provision", "instance", "monitor",
            "uptime", "dashboard", "cluster", "staging", "back up",
            "gateway", "outage", "escalate", "on-call", "spin up",
            "website", "disk"],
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
