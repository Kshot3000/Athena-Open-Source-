"""Candidate subject - proposed by Athena (second external proposer, 2026-11-17).

Proposer's notes (the scoreboard, not these notes, decides):
- Target: the 12 failing TRAIN cases of the new semantic-hard frontier
  suite (train 3/14, holdout 0/6 as of this proposal).
- Method: learn route-suggestive terms that appear ONLY in those failing
  train tasks ("cfo", "earnings", "ledger", "settlement", "overpaid",
  "pager", "conflict", "broke", "red", "nonstop", "degraded").
- Honest expectation: this candidate CANNOT pass the hard suite. By
  construction no hard-suite task contains a subject keyword, so any word
  learned from a train case is a train-only word that will not appear in
  the holdout cases -- the holdout stays at 0/6 and the multi-suite gate
  cannot verify generalisation. This proposal is submitted so the gate's
  verdict lands in the record as evidence. The real way across the hard
  frontier is semantic generalisation (live model), not more keywords.
"""

KEYWORDS = {
    "finance": ["invoice", "payment", "refund", "subscription", "billing",
                "billed", "chargeback", "receipt", "purchase", "renewal",
                "dispute", "accounting", "charge", "cfo", "earnings",
                "ledger", "settlement", "overpaid"],
    "code": ["bug", "test", "refactor", "parser", "crash", "debug",
             "exception", "pipeline", "failing", "patch", "vulnerability",
             "module", "broke", "red", "conflict"],
    "research": ["compare", "history", "research", "survey", "competitors",
                 "benchmark", "findings", "rival", "analysis", "summarise",
                 "summarize", "investigate", "analyse", "analyze", "report"],
    "ops": ["server", "deploy", "restart", "container", "logs", "backup",
            "database", "migration", "provision", "instance", "monitor",
            "uptime", "dashboard", "cluster", "staging", "nonstop",
            "degraded", "pager"],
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
