# Athena — Roadmap

## v0.1.0 — Foundation (done, 2026-11-17)
Memory with evidence gate · playbook · train/holdout scoreboard ·
failure-driven improvement loop · multi-AI council interface ·
7/7 tests · first verified climb 75%/62% → 100%/100%.

## v0.2.0 — Level 3: self-modifying code lab (done, 2026-11-17)
Athena rewrites a designated subject module (`lab/subject.py`) originally under an
AST screen and a scrubbed subprocess. The evaluator was later hardened:
external proposals are now accepted only as literal keyword-map data plus
an exact, fixed classifier AST. Candidate Python is never executed.
The train/holdout adoption rule still applies. First live cycle: she rewrote the subject and was adopted at
train 75% → 100%, holdout 62% → 100%. Dangerous and useless candidates
are proven rejected by tests (15/15). LLM proposer wired behind the same
gate (`athena/lab_proposers.py`); heuristic proposer is the offline path.

## v0.3.0 — External proposer protocol + semantic suite (done, 2026-11-17)
Kyle's call: "you can be the proposer." Any AI now proposes via a file
in `proposals/` and faces the multi-suite gate (main + semantic; a gain
in one suite may not break the other). Muse's first candidate -
semantic clusters + pruning the heuristic's overfit words - was adopted:
semantic 42%/38% → 100%/100%, main held 100%/100%. 18/18 tests.

## v0.4 — Real models, real tasks
- [ ] Invite a second external proposer (Grok / ChatGPT) through the
      same protocol and compare candidates head-to-head.
- [ ] Run the LLM proposer live (needs an API key in Kyle's environment)
      and compare its candidates against the heuristic proposer's.
- [ ] Synonym/generalisation evals — today's keyword learning proves
      compositional generalisation only; semantic generalisation is the
      LLM proposer's test to pass.
- [ ] Tool use: file read/write, shell (isolated in an actual container/VM),
      web fetch — each tool behind a permission flag in the playbook.
- [x] Remove execution of untrusted Python from the external proposer lab;
      use a bounded, statically parsed data contract instead.
- [x] Eval suite for real work, part 1 (GROW-3, 2026-11-17): ticket
      triage — 20 realistic support tickets (12 train / 8 holdout,
      balanced per route) in athena/evals_triage.py + `eval-triage`
      CLI; at authoring the subject scored train 4/12, holdout 2/8.
      PROPOSE-4 (2026-11-18) put the suite in the lab gate and adopted
      a candidate against it — train 8/12, holdout 2/8 (entry below).
- [x] Eval suites for real work, part 2 (GROW-4, 2026-11-17): code-fix
      tasks with a verifier that runs actual tests — 14 cases
      (8 train / 6 holdout) in athena/evals_codefix.py, each a small
      module with one real bug, a plain-language spec, and literal
      checks; athena/codefix.py screens candidates statically (no
      imports, no dunders) and runs them only in a disposable
      subprocess with a builtin whitelist, rlimits, and a timeout.
      Bundled buggy code scores 0/8 + 0/6 cases (31/70 checks);
      bundled reference fixes score 14/14 cases (70/70 checks).
      No fixer exists yet — this is the scoreboard one will be
      judged by; it is not in the lab gate.
- [x] Adversarial eval suite (GROW-1, 2026-11-17): negations, mixed
      routes, substring traps, no-keyword paraphrases - the v0.3.0
      subject scored train 1/12, holdout 2/8 against 100% on main +
      semantic.
- [x] PROPOSE-2 (2026-11-17): the lab gate now scores all three
      suites, and claude_adversarial_v1 was adopted through it -
      adversarial 1/12 + 2/8 -> 12/12 + 8/8, main + semantic held at
      100%. Fixes were keyword-level (missing vocabulary, multiword
      phrases, tie-break awareness, pruning "crash"); the candidate
      was authored with both splits' failures visible, so a sealed
      holdout (GROW-2) remains the stronger generalisation test. The
      negation/word-boundary limit itself still needs a classifier
      change (core code, Kyle's gate).
- [x] PROPOSE-4 (2026-11-18): the triage suite (GROW-3) entered the
      lab gate under the standard rule — the gate is now five suites
      (main, semantic, adversarial, semantic-hard, triage) via the
      canonical GATE_SUITES in athena/selfmod.py — and
      local_triage_v1 was adopted through it: +5 general route words
      (finance payout/payroll, ops website/disk, research interview),
      triage train 4/12 -> 8/12, holdout 2/8 unchanged, no split of
      any suite regressed (combined train 43 -> 47/62).
- [x] PROPOSE-5 (2026-11-18): claude_triage_v2 adopted through the
      5-suite gate: +4 symptom/availability words (code button/closes/
      disappears, ops unreachable) authored from triage train failures
      only, triage train 8/12 -> 12/12, holdout 2/8 unchanged, no
      split of any suite regressed (combined train 47 -> 51/62). The
      six remaining failures are all holdout polysemy/symptom cases.

## v0.3 — Skills she builds herself
- [ ] Repeated successful procedures distil into skill files (the pattern
      from Kyle's fleet: a fix used 3× becomes a playbook, not a memory).
- [ ] Skill adoption faces the same scoreboard as playbook changes.

## v0.4 — The demo that sells
- [ ] 30-day public improvement log: daily cycles, scores published,
      rejections included. The honesty is the marketing.
- [ ] One-command install + bring-your-own-key setup.

## v1.0 — Product
- [ ] Packaged for the free open-source release; a clean fresh-clone
      build is the v1.0 gate, not a feature list.

## Named gaps (honest list)
- No weight-level learning — out of scope for anyone today, not just us.
- Offline proposer is keyword-based; semantic leaps need live models.
- Eval suite is small (20 cases). A scoreboard is only as honest as its
  coverage — growing it is permanent work, not a milestone.
