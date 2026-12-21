# Real-work outcomes — Athena's external scorecard

Athena's routing and code-fix benchmarks are regression tests, not
independent evidence of value for paying customers. This opt-in outcome
ledger is a foundation for **customer-specific, reviewer-recorded** outcomes.

Nothing is automatically logged. Raw prompts, replies, source files,
credentials, or customer records are **not** fields of the event schema.

## What is a valid outcome?

One evaluation attempt records:

- \`attempt_id\`: an opaque unique identifier (e.g., \`pilot1-case004-attempt2\`)
- \`workflow\`: a narrow customer workflow (e.g., \`support-triage\`)
- \`model\`: the actual model id or configuration tested
- \`verdict\`: \`passed\`, \`failed\` or \`unverified\`
- \`reviewer\`: who evaluated it (human reviewer or external test job)
- \`evidence_ref\`: an opaque reference to the **externally reviewable**
  result, e.g. \`ci:build-913\` or \`ticket:QA-123\`
- \`ts\`: local timestamp

A \`passed\` or \`failed\` verdict requires both reviewer and evidence
reference; an \`unverified\` event may be recorded without them.
**Neither the fields nor the API prove that evidence is truthful or
independent**. The reviewer must really examine the referenced artifact.

## Example: local developer pilot

Start with a representative dataset you control, including difficult
cases and mistakes. Keep train, validation and blind holdout distinct.

\`\`\`bash
# On an approved, local Athena checkout. No model endpoint required.
python -m athena.outcomes --ledger ./pilot-outcomes.jsonl record \
  pilot1-0001 support-triage qwen3.8-27b passed \
  --reviewer qa-team --evidence-ref ci:pilot-check-001

python -m athena.outcomes --ledger ./pilot-outcomes.jsonl record \
  pilot1-0002 support-triage qwen3.8-27b failed \
  --reviewer qa-team --evidence-ref ticket:QA-62

python -m athena.outcomes --ledger ./pilot-outcomes.jsonl record \
  pilot1-0003 support-triage qwen3.8-27b unverified

python -m athena.outcomes --ledger ./pilot-outcomes.jsonl summary
python -m athena.outcomes --ledger ./pilot-outcomes.jsonl breakdown
\`\`\`

Python API:

\`\`\`python
from athena.outcomes import Outcome, OutcomeLedger

ledger = OutcomeLedger("pilot-outcomes.jsonl")
ledger.record(Outcome(attempt_id="pilot2-0001",
                      workflow="invoice-review",
                      model="qwen3.8-27b",
                      verdict="failed",
                      reviewer="qa-team",
                      evidence_ref="ci:pilot2-031"))
report = ledger.summary(workflow="invoice-review")
\`\`\`

A duplicate \`attempt_id\` is rejected. A retry needs a **new**
attempt id so outcome history doesn't silently rewrite itself.

## Reading the scores

The report separates reviewed passes and failures from \`unverified\`
attempts. Success rate = passed / (passed + failed) and is null when
nothing has been reviewed. Pending items must not be counted as wins.

A 95% Wilson interval is included to show **binomial sample uncertainty**.
It is not a guarantee of future performance, particularly for small,
selected, biased or non-independent task samples.

For meaningful evidence:

1. Specify the workflow and pass/fail rubric before testing.
2. Independently label expected outcomes and prevent the builder from
   accessing blind test answers.
3. Record both failures and successes; include human-reviewed difficult
   cases, not just clean examples.
4. Re-run with a baseline and record latency, cost and reliability in
   separate approved evidence artifacts.
5. Keep customer data private. Use opaque references, not names, prompts,
   raw model responses, API keys, or customer data in metadata.
6. Release only claims tied to verifiable test counts and conditions.

## Operational and security limits

- Local writes are serialized with the OS file lock and flushed with
  \`fsync\`. This is **not** a distributed transaction system across PCs
  or GitHub branches, nor a substitute for backups or disk integrity.
- On a large SaaS deployment, replace the JSONL journal with a
  transactional database and authenticated per-tenant access.
- \`data/outcomes.jsonl\` should remain local and untracked. No outcome
  data is sent to a hosted service by this module.
- Reviewer identities and evidence reference strings may themselves
  contain private details: use pseudonymous IDs and private links.
- A third-party evaluator or customer should verify the reported
  evidence before anyone publishes a marketing success rate.

This is an instrumentation layer, not an automatic claim that
Athena's model intelligence improved.
