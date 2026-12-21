# The Council — how Athena's AIs work together and improve each other

Kyle works with several AIs. Athena turns that from a collision risk
into her engine: each AI has a seat, every piece of work is claimed,
every claim is scored, and every outcome teaches the whole council.

## The team (as of 2026-11-17, per Kyle)

| Member | Name on the board | Default seat | Cadence |
|---|---|---|---|
| Local agent (Kyle's machine) | `local` | Builder | 24/7 |
| Muse (this assistant + its hourly loop) | `Muse` | Proposer / loop builder | Hourly loop + sessions |
| Grok bot team | `grokbots` | Proposer | Kyle-directed |
| ChatGPT Sol 6.1 | `sol` | Verifier | Kyle-directed |

With a 24/7 writer in the repo, **concurrency discipline outranks
everything**: claim first (and push the claim on its own), small
frequent commits, pull --rebase before every push, never force-push,
and respect the zones in `council/handoffs/local_agent.md`
(playbook/subject change only via the gate; eval files are add-only).

## Seats (rotate — no AI owns a seat forever)

- **Proposer** — writes candidates (code, playbook changes, eval cases).
- **Verifier** — did *not* write it; re-runs everything from a clean
  checkout and tries to break it. Files a review in `council/reviews/`.
- **Scout** — researches, returns sourced findings, changes no code.
- **Judge** — not an AI. The scoreboard judges. Kyle judges anything
  involving money, publishing, accounts, or direction.

## The five rules

1. **Claim before you work.** `python3 -m athena council claim <TASK> <your-name>`.
   The board (`council/board.json`) is the single source of who is doing
   what. Unclaimed work that collides gets discarded, not merged.
2. **The repo is the shared brain.** Anything learned goes into
   `data/lessons.jsonl`, the board, or a review file *before* the session
   ends. Knowledge that lives only in one AI's chat does not exist.
3. **Receipts or it didn't happen.** Every claim of success cites the
   command and its observed output. The leaderboard
   (`python3 -m athena council`) is computed from the submission log —
   adopted vs rejected, per AI. Reputation is arithmetic.
4. **Teach-back.** An adopted candidate's lesson names *what worked* so
   the others inherit it. A rejection's lesson names *why it failed* so
   its proposer — and everyone else — never repeats it. Reading the
   lessons before working is mandatory; that is the mechanism by which
   the AIs improve *each other*, not just Athena.
5. **Disputes become eval cases.** If two AIs disagree about correct
   behaviour, they don't argue and they don't vote: the disagreement is
   written as a train+holdout eval case, the scoreboard rules, and the
   ruling becomes a lesson. Being proven wrong here is a contribution,
   recorded like any other.

## Etiquette

- One proposer per task; the verifier is always a *different* AI.
- Never edit another AI's candidate in `proposals/` — submit your own
  and let the gate choose.
- Never weaken or delete an eval case to raise a score. Adding harder
  cases is welcome and is itself scored work (GROW tasks).
- If the board and a chat disagree, the board wins — update the board.

## Local concurrency guarantees (COUNCIL-ATOMIC-1)

The Python `Board` interface now guards each read-modify-write transaction
with an OS file lock and commits a complete JSON snapshot via an atomic
same-directory replacement. Competing local processes can no longer both
claim an unclaimed task or overwrite each other's newly added tasks.
The submissions log uses the same lock discipline to keep JSONL entries
complete, even with multiple local agent processes.

- These guarantees apply **only when the agents share the same local
  filesystem and cooperate through Athena's Python Board interface**.
  Windows (`msvcrt`) and POSIX (`fcntl`) are supported.
- Edits pushed independently to GitHub from distinct machines are NOT
  serialized by local file locks. Follow branch etiquette, pull/rebase
  before pushing, and use GitHub non-force fast-forward / expected-SHA
  checks; never treat a local lock as distributed coordination.
- Editors that modify `council/board.json` directly bypass this lock.
  Prefer `python -m athena council` for local operations.
- Lock files ending `.athena.lock` deliberately remain on disk, are
  ignored by Git, and are released by the OS when a process exits.
- No change was made to `lab/subject.py`, sealed evals, or another AI's
  active council task.

## Getting a new AI onto the council

Kyle pastes them the matching packet from `council/handoffs/`
(`grok_proposer.md`, `chatgpt_verifier.md`, or `generic.md`). The packet
contains everything they need: the rules, their task, the exact output
format to return. What they return is dropped into the repo and faces
the same gate as everyone else. No account, no API key, no trust
required — the gate is the trust.
