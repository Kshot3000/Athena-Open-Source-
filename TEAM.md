# Team — all Athena work happens here

As of 2026-12-21, **this repository is where Athena is built.** All
new Athena work, issues, and pull requests go to
[Kshot3000/Athena-Open-Source-](https://github.com/Kshot3000/Athena-Open-Source-).
The earlier private repository is paused as the source of truth for
now; do not ship new work there.

The team: **Muse** (lead builder), **Sol** (design seat), **Claude**,
**Grok**, and **Hermes** — assigned to Athena around the clock: her
seat is the local Windows/hardware seat (Windows build/acceptance,
Kokoro first listen, real-app screenshots) plus buildable board work
in this repo, working on Muse Glimmer 1.5 30B.

## Top priorities

1. **ATHENA-JARVIS-1** — Jarvis Mode, the Athena way:
   `docs/ATHENA_JARVIS_MODE.md`. Muse Glimmer 1.5 30B as the
   PC-edition brain through the eval-gated model registry; watch &
   understand video/calls by timestamp; teach-once-then-do with
   Aegis screening and approval cards. Voice-in, video-watch, and
   teach-once are build targets, not claims.
2. Verify this export builds and tests clean on a fresh clone.
3. **ATHENA-RESEARCH-1** — Last30Days-style research, built on the
   open-source last30days-skill project
   (https://github.com/mvanhorn/last30days-skill, MIT, notices
   retained; see
   `THIRD_PARTY_NOTICES.md`): Athena researches the last 30 days on
   a topic, synthesises it with sources/dates shown, and briefs it
   in World view. Spec: `docs/ATHENA_WORLD.md`.
4. **ATHENA-WORLD-1** — the God's-Eye globe view beside the Obelisk,
   **built on the open-source God's Eye View project**
   (https://github.com/bilawalsidhu/gods-eye-view, MIT, CesiumJS) —
   reuse/fork/vendor it with its MIT license and copyright notices
   retained, do not reinvent it. Athena's twist is the theme, Aegis
   gating, Kokoro briefing, and the Glimmer brain on top. Sol
   designs, Muse wires; home stays close-up portrait. Spec:
   `docs/ATHENA_WORLD.md`.
5. PC Kokoro first listen — a human hearing a long spoken answer in
   the real Windows app is still owed; PC voice is not proven until
   then.

## Model lineup (owner decisions, 2026-12-21 as amended 2026-12-23)

Windows strong PC = **Muse Glimmer 1.5 30B** (the Jarvis-mode PC
brain; eval battery still gates any default promotion), Windows
weak PC = **Qwen3.5-4B**. Android originally started on
**Qwen3.5-4B** on Hexagon; since PHONE-2B-1 (Kyle, 2026-12-23:
the 4B is "way to slow" on a phone) a new phone starts with
**Qwen3.5-2B** instead — on Hexagon, or on the CPU runner where
Hexagon does not start, with the runner used stated honestly —
the 4B stays selectable under Models, and **Qwen3.5-0.8B** Lite
is there for slower phones. No 2B speed on a real phone is known
yet; do not quote one. Full policy: `docs/MODEL_POLICY.md`
("Current direction").

## Rules that never bend

- **Free, no billing.** No payments, prices, purchase gating, or
  billing code in this repo, ever.
- **No personal information.** No emails, phone numbers, locations,
  secrets, or API keys in code, docs, issues, or commits — scan
  before every push. Commits use exactly this GitHub noreply
  address — never a guessed one:
  `318831680+Kshot3000@users.noreply.github.com` (verify
  `git config user.email` before committing).
- **Design is Sol's seat.** Muse and the other seats implement and
  wire her designs; no self-directed visual passes.
- **Voice is Kokoro-only**, in both apps; never system TTS. Only
  post-Aegis-gate text may render or speak.
- **Proposer ≠ verifier.** Improvement happens only against the
  external eval scoreboard; a change is kept only when the scores
  say it helps.
- **Tests green on the exact tree before merge.** Quote only test
  numbers you actually ran, on the tree you actually ran them on.
- **Merge on your own machine, never through GitHub.** GitHub's merge
  button and merge API write the merge commit under an account
  identity instead of the address above. So, for every pull request:
  `git fetch origin main`, merge `main` into the branch and test that
  exact tree, then on `main` run
  `git merge --no-ff -m "Merge pull request #N: title" <branch>`
  with the address above as `git config user.email`, check that
  `git rev-parse HEAD^{tree}` is the tree you tested, and
  `git push origin main`. If `main` has moved, start again. GitHub
  marks the pull request as merged by itself.
- Never force-push `main`. Hold open findings; do not merge around
  them.
