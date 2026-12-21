"""Candidate subject - proposed by Muse (PROPOSER seat, 2026-11-18).

Board task PROPOSE-5: propose a candidate against the triage suite's
remaining TRAIN failures through the 5-suite lab gate.

Proposer's notes (the scoreboard, not these notes, decides):
- Authored from triage TRAIN failures only (the baseline eval prints
  both splits; the words below were chosen from the four train
  failures and audited word-by-word for route semantics, per the
  sealed-round lesson - no discourse markers, no case-specific nouns
  like 'camera', 'export', 'draft' or 'Europe').
- The three code failures have ZERO keyword hits and fall through to
  the research fallback; they are plain-language defect reports whose
  only route signal is symptom vocabulary:
    code + button      (UI control in two of the three tickets)
    code + closes      (unexpected termination - the plain-language
                        form of 'crashes')
    code + disappears  (content vanishing - a defect/data-loss symptom)
    ops  + unreachable (canonical availability term; also breaks the
                        website/customers tie: ops website+unreachable
                        2 beats finance customer 1)
- Collateral probe before submission: none of the four words occurs
  in any other gated suite (main/semantic/adversarial/semantic-hard),
  and in triage each occurs only in its train failure case.
- Expected gate outcome: triage train 8/12 -> 12/12, every other
  split unchanged, no regression anywhere.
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
             "pull request", "button", "closes",
                "disappears"],
    "research": ["compare", "history", "research", "survey", "competitors",
                 "competitor", "benchmark", "findings", "rival", "analysis", "summarise",
                 "summarize", "investigate", "analyse", "analyze", "report",
                 "changelog", "contest", "results", "protocol", "pricing",
                 "write up", "interview"],
    "ops": ["server", "deploy", "restart", "container", "logs", "backup",
            "database", "migration", "provision", "instance", "monitor",
            "uptime", "dashboard", "cluster", "staging", "back up",
            "gateway", "outage", "escalate", "on-call", "spin up",
            "website", "disk", "unreachable"],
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
