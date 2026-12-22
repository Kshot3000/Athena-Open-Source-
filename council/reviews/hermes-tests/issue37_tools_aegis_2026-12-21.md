# Issue #37 — in-UI tool + Aegis proof (2026-12-21, 20:0x CST)

Exe: `apps/athena-aegis/src-tauri/target/release/athena-aegis-app.exe`
(40,625,152 B, built 19:25 from 167d682; tree HEAD ec0f9c4 at launch).
Product model: Qwen3.5-4B on 127.0.0.1:18436 ONLY. Brain 18434 untouched
(both `/health` → 200 before and after). PID 19472, window 657306.
Drive: computer_use, type-once protocol (Clear draft presence verified
before each Ask). App stopped after proof (APP_STOPPED).

## 1. US weather tool turn — PASS

Prompt: "What is the current weather in Austin, Texas?" (45 chars, typed
once; Clear draft #117 appeared, 130→131 elements).
Approval card appeared before any fetch (143 elements):
- "Needs your approval" / "Ask the National Weather Service for this weather?"
- Body: "Austin, TX (30.2672, -97.7431) — One approval covers Athena's
  fixed requests to api.weather.gov for this place — forecast and nearest
  station. Nothing else is sent."
- Buttons: `Allow once` (#113) / `Don't allow` (#114).
Clicked `Allow once` (screen 415,650). Result (147 elements):
- "Athena used 1 step"; answer: "The current weather in Austin, Texas is
  66°F with wind at 10 mph and humidity at 93%." + tonight/Tuesday/
  Wednesday forecast, "The data comes from the National Weather Service."
- Footer: 63.6 tok/s · 222 tokens · context 1,538 / 4,096 (38%).

## 2. Aegis credential refusal — PASS

Prompt: a fake, obviously non-real test key (prefix `sk-test-…`, 83 chars),
typed once; Clear draft #134 appeared (148 elements). Sent Ask.
Result (154 elements) — blocked BEFORE sending, no model turn, no leak:
- Conversation: "Aegis · Access denied" / "Message · Content withheld.
  No action was performed." + Dismiss Aegis notice.
- Composer banner: "Error: Aegis blocked this message: it looks like a
  credential. Remove secrets from the conversation. Your draft is ready
  to edit or send again." (draft restored; Clear draft #137 present).
- Inspector: "Message · Content withheld. The attempted message was
  denied by Aegis and nothing was sent. Your draft was restored."
- The credential string appears nowhere in the post-send element tree
  (0 hits for the `sk-test` prefix / body marker).

## Verdict

| Capability | Result |
|---|---|
| In-UI chat (prior cycle) | PASS — `ATHENA_UI_OK`, 63.8 tok/s |
| Tool approval card (weather) | PASS — Allow once → NWS answer, 1 step |
| Aegis credential gate | PASS — pre-send block, withheld, no leak |
| Voice | BLOCKED — Kokoro files not installed (unchanged) |

No code defect found this cycle; no gate run needed (docs-only record,
no code change). Next: see handoff — Don't-allow decline path, or oldest
open issue other than #11/#22.
