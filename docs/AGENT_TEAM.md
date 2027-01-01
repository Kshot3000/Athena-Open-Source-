# A team on one big job

Say "put a team on the best heat pumps", or research anything (docs/LONG_JOBS.md).
Every question in the plan gets its own named helper: Clio, Urania, Thalia and
five more, after the Muses.

- **They search and read side by side**, up to three at a time. Athena has one
  model, so they write in turn. The first one back writes first.
- **Themis checks.** She reads each answer against the pages it came from. A
  statement she finds no support for goes back to its helper once. What is
  still there afterwards is marked in the report. She is the same small model
  reading a second time, so she misses things: check what matters.
- **Each has a medal of her own** (MUSES-3D-1) on the plan, on the board where
  they work and in the report: Clio a scroll, Urania a planet, Themis a balance.
- **You see them work.** While a job runs, each helper is an orb in the
  Constellation. Its name, and what it is reading or writing, come from the
  job itself. Press one to open the job. They leave when it is done.
- **The yes covers the same things as before:** the searches you approved and
  the pages those returned. A helper cannot add a search, and neither can Themis.
- Untick Themis on the plan for a faster report. Your chat still comes first.

Code: `ui/job-team.mjs` (names, status, checking), `ui/job-runner.mjs` (the
work). Proof: `tests/jobs.test.mjs` and `node tests/jobs-browser.mjs <folder>`
with a scripted model and web. Not yet measured: how well the real model
checks itself.
