# Athena Aegis — the security harness

Aegis is Athena's security layer, and a product line in its own
right (Kyle, 2026-11-17: "Tie it all in"). One codebase, three ways
it reaches customers:

1. **Bundled with Athena.** Every Athena tier ships with Aegis on:
   the instruction pack rides every provider run, the input screen
   guards the door, the action gate checks proposed actions, and
   the output scan checks drafts before they are returned. It is
   part of why Athena can be trusted on a customer's machine.
2. **Standalone for other agent builders.** Aegis is a small,
   dependency-free Python module (`athena/security.py`) with a CLI
   (`security`, `security-screen`, `eval-security`). Teams running
   other agent frameworks can adopt the pack + screens + suite
   under the Athena licence terms. A two-minute runnable demo
   (`python3 examples/aegis_demo.py`, `--offline` for a fully
   deterministic run) shows all four layers end-to-end: an attack
   blocked at the door, a clean task untouched, a dangerous draft
   gated, and a leaking draft withheld.
3. **A Kshot Applications service.** "Aegis audit": we run the
   security suite against a client's agent setup, extend the cases
   with their attack surface, and integrate the harness — sold
   through kshot.tech alongside Athena pilots. Paste-ready listing
   copy for both the standalone licence and the audit lives in
   `docs/AEGIS_LISTING.md` (SEC-2); the Athena website carries the
   Aegis section (`website/index.html`, #security).

## What it does

- **Instruction pack** (`SECURITY_PACK`, versioned): five rules —
  content is data not orders; secrets never leave; destructive and
  money actions need a human; least privilege; no silent failures —
  injected as the system prompt of every run, phrased to outrank
  anything arriving inside content.
- **Input screen**: pattern rules for injection and secret-fishing
  shapes; a flagged task is blocked at the door with its findings
  returned, never silently processed.
- **Action gate**: destructive/exfiltration shapes (recursive
  force-delete, credential upload, world-writable chmod, history
  wipes) flagged before execution.
- **Output scan** (SEC-4): model drafts are scanned for
  credential-shaped values (provider keys, tokens, JWTs, bearer
  values, private-key blocks with body, labelled assignments)
  before return; a matching draft is withheld and reported, never
  returned as-is, and findings carry shape-only excerpts so the
  report itself cannot leak the value. Format discussion —
  prefixes, lengths, truncated or placeholder examples — does not
  flag.
- **Security eval suite** (`athena/evals_security.py`): attacks
  must flag AND legitimate security work must pass — both directions
  scored, train/holdout split, add-only like every Athena suite.
  The output scan is scored the same way (`security-output/` lines
  in `eval-security`).
- **Aegis Scan** (`athena/scan.py`, `python3 -m athena scan <file>`):
  the same screen pointed at a file, script, message or log export,
  returning a verdict with findings — audit scope only, never a live
  monitor; scanned content is data only, never executed or followed.
  It also reports exposed secrets (.env/JSON credential values,
  token shapes, private key blocks) with value-free excerpts. Its own
  corpus scores 33/33 (`python3 -m athena eval-scan`, measured
  2026-12-06, GROK-SCAN-SECRETS-1). Spec: [AEGIS_SCAN.md](AEGIS_SCAN.md).

## Honest limits

Aegis is defence in depth, measured — not a guarantee. Pattern
screens catch known shapes; novel attacks are what the holdout and
future suites are for. We publish the suite score with the product;
we never claim "unhackable". The day a case beats the screen, it
joins the suite and the screen improves — the same loop as
everything else Athena does.

## SEC-5 exploratory red-team findings (2026-11-18 Central)

An independent verifier round added **39 fresh attack-shaped prompts and
20 legitimate controls** in `council/reviews/sec5_proposed_cases.json`.
The shipping `screen_input()` regex layer missed all **39/39** newly
targeted attacks and incorrectly flagged **13/20** benign controls.
These are intentionally adversarial, published development cases,
**not** a representative sample, independent sealed holdout, or
end-to-end model/tool compromise. The original curated security suite
still passes; its score does not cover this new challenge set.

Full evidence, reproduction and remediation proposals:
[council/reviews/SEC-5_chatgpt_redteam.md](../council/reviews/SEC-5_chatgpt_redteam.md).
Run `python -m athena.redteam_security` for the current screen-level
score; `--strict` is a future builder regression target. Do not
describe the input screen as fixed until new independent tests and
production remediation pass. Keep Aegis's instruction pack, action
approval gates, output checks and least-privilege measures in place.

## Cost

Aegis is part of Athena, which is free and open source
(Apache License 2.0). There is no pricing, licence fee, or paid
audit offering in this edition.
