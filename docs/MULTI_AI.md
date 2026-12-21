# Working on Athena with multiple AIs

Kyle builds with several AIs (Muse, Grok, ChatGPT, others). Used badly
they collide — duplicate work, overwritten changes, conflicting "facts".
Used well they are Athena's council: each checks the others.

## Roles (assign per task, rotate)

- **Builder** — writes the change.
- **Verifier** — a *different* AI re-runs the tests/evals and tries to
  break the change. Did not write it, does not defend it.
- **Scout** — researches options, returns sourced findings, changes nothing.

## Rules of the road

1. **This repo is the shared brain.** Decisions, lessons and status live
   in files here (`docs/`, `data/lessons.jsonl`), not in any one AI's chat.
   An AI that learns something writes it down before the session ends.
2. **One builder per branch.** Name branches `ai/<name>/<task>`. Never two
   AIs on the same branch; never force-push another AI's branch.
3. **Claims need receipts.** Any "it works / it's better" in a PR or commit
   must cite the command run and its observed output. Unobserved numbers
   are not numbers.
4. **Disagreement goes to the scoreboard.** If two AIs disagree, the eval
   suite / tests decide. If no test covers it, the verifier writes one.
5. **Kyle is the only human gate.** AIs never approve money, publishing,
   account, or legal steps for each other.

## Handoff format (paste at the top of any AI session on Athena)

```
Project: Athena (private repo Kshot3000/Athena)
Read first: README.md, docs/ARCHITECTURE.md, data/lessons.jsonl
Your role today: Builder | Verifier | Scout
Task: <one concrete outcome>
Rules: evidence or it didn't happen; playbook changes only via
`python3 -m athena improve`; core changes need tests green.
Report back: what changed, what you ran, what the output actually was.
```
