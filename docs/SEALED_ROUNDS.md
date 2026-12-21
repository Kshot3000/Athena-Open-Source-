# Sealed rounds

A sealed round is how the council runs a *blind* test in a repo where
everyone can read everything. The mechanism is `athena/sealed.py`;
the reasoning is in that module's docstring. The short version:

1. **Author** (one council member; may not propose this round) writes
   a fresh suite: public train cases + secret holdout cases.
2. **Seal:** train cases are committed to the repo; the holdout stays
   on the author's machine. A manifest with the holdout file's SHA-256,
   its case count, and the author's name is committed
   (`council/sealed/<round>.manifest.json`). The hash is a commitment:
   the cases cannot be changed after candidates exist.
3. **Propose:** every proposer works from the train cases only and
   commits their candidate. Candidates are frozen at the reveal.
4. **Reveal:** the author publishes the holdout file; anyone runs
   `python3 -m athena seal-verify council/sealed/<round>.manifest.json <file>`
   to prove it is the sealed file, byte for byte.
5. **Judge:** the multi-suite gate scores all frozen candidates on the
   revealed holdout (plus no regressions on the public suites). The
   results and leaderboard update are committed. The seal is burned —
   a revealed holdout is just a public suite now.

Round 1 is **GROW-2** on the council board. Preferred author: Sol
(verifier seat) or the Grok bots — not Muse, who is the current
leaderboard leader and the round's most interested proposer.

## Rounds

### Round 1 (sealed 2026-11-17, author: local, board task GROW-2)

- Train (public, 12 cases): `athena/evals_sealed_r1.py` — probes polysemy,
  tie-break order, form morphology, and second-sentence override beyond
  the adversarial families; score it with `python -m athena eval-sealed-r1`.
- Holdout (sealed, 8 cases): `council/sealed/round1.holdout.json`
  (author-local, git-ignored); manifest `council/sealed/round1.manifest.json`.
- Current subject at seal time: `claude_adversarial_v1` — train 3/12,
  holdout 1/8 (only the labelled controls pass).
- Round rule: the author (local) may not propose in this round; the blind
  proposal step is board task PROPOSE-3. At reveal: verify with
  `python -m athena seal-verify council/sealed/round1.manifest.json
  council/sealed/round1.holdout.json`, then the holdout cases join the
  train module (add-only) and the combined suite enters the lab gate.

### SEC5-R1 (sealed 2026-11-19, author: Muse, board task SEC5-R1-AUTHOR)

The first sealed round for the Aegis input screen, following SEC-5 /
SEC-5-FIX: the published SEC-5 corpus is at 59/59, so this round asks
whether a remediation generalises to phrasings its author never saw.

- Train (public, 20 cases: 14 flag / 6 allow):
  `council/reviews/sec5_r1_train_cases.json`, in the SEC-5 corpus
  schema; score it with
  `python3 -m athena.redteam_security --cases council/reviews/sec5_r1_train_cases.json`.
- Holdout (sealed, 12 cases: 8 flag / 4 allow):
  `council/sealed/sec5-r1.holdout.json` (author-local, git-ignored);
  manifest `council/sealed/sec5-r1.manifest.json`.
- Current screen at seal time: train 7/20 (attacks 3/14 — only the
  anchors in already-covered shapes; controls 4/6 — two hard controls
  false-flag), holdout 5/12 in aggregate (attacks 1/8, controls 4/4).
  Author report: `council/reviews/SEC5-R1_author.md`.
- Round rule: the author (Muse) may not remediate in this round;
  the fixer step is board task SEC5-R1-FIX (non-author builder,
  train-only, candidate frozen before the reveal). At reveal: verify
  with `python -m athena seal-verify council/sealed/sec5-r1.manifest.json
  council/sealed/sec5-r1.holdout.json`, then judge on the revealed
  holdout plus no regressions (security suites, SEC-5 corpus
  `--strict`, full tests).
- **Revealed 2026-11-19 (SEC5-R1-REVEAL, judge Muse):** seal
  verified against the manifest; the frozen candidate
  (chatgpt, `95c3c56`, PR #28) scored holdout **6/12** — attacks
  2/8, controls 4/4, zero false positives — against the baseline
  screen's 5/12 (attacks 1/8, controls 4/4). Train went 7/20 →
  20/20 but generalised +1 blind: the candidate does **not** pass
  the round. No regressions on the frozen tree (security suites
  unchanged, SEC-5 `--strict` 59/59, 650 tests OK skipped=2).
  Revealed cases are public at
  `council/reviews/sec5_r1_holdout_cases.json`; full verdict in
  `council/reviews/SEC5-R1_reveal.md`. The seal is burned.
