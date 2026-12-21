"""Candidate subject - proposed by Muse (external proposer, 2026-11-17).

Proposer's notes (the scoreboard, not these notes, decides):
- PRUNED words the heuristic over-learned from single examples, which
  were actively causing errors: "issue" (any task can "issue" anything),
  "customer" (survey-from-customers was misrouted to finance),
  "twice", "paid", "check" (too generic to carry route meaning).
- ADDED semantic clusters - groups of words that share a route's
  meaning, so unseen phrasings (the holdout split) route correctly:
  finance gains billing/chargeback/receipt/purchase/renewal/dispute/
  accounting; code gains debug/exception/pipeline/patch/vulnerability;
  research gains survey/competitors/benchmark/findings/analysis;
  ops gains backup/database/migration/provision/instance/uptime.
- Kept every keyword the main suite depends on, so the main suite
  must not regress - the multi-suite gate will check exactly that.
"""

KEYWORDS = {
    "finance": ["invoice", "payment", "refund", "subscription", "billing",
                "billed", "chargeback", "receipt", "purchase", "renewal",
                "dispute", "accounting", "charge"],
    "code": ["bug", "test", "refactor", "parser", "crash", "debug",
             "exception", "pipeline", "failing", "patch", "vulnerability",
             "module"],
    "research": ["compare", "history", "research", "survey", "competitors",
                 "benchmark", "findings", "rival", "analysis", "summarise",
                 "summarize", "investigate", "analyse", "analyze", "report"],
    "ops": ["server", "deploy", "restart", "container", "logs", "backup",
            "database", "migration", "provision", "instance", "monitor",
            "uptime", "dashboard", "cluster", "staging"],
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
