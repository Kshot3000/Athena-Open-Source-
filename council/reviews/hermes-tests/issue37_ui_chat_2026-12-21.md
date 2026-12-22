# Issue #37 — native Windows in-UI proof (2026-12-21)

Hermes seat, Alien workstation. Build under test: the exe built by the
19:25 CST cycle from `167d682` (`npm run desktop:build:app`, RC 0,
`apps/athena-aegis/src-tauri/target/release/athena-aegis-app.exe`,
40,625,152 bytes). Athena was launched with **Qwen3.5 4B on
127.0.0.1:18436 only**; the Hermes brain on 18434 was not touched.

## Results

| Capability | Verdict | Observed evidence |
|---|---|---|
| Startup / UI rendering | PASS | PID 13956, window "Athena Aegis Systems" 1380x880; header "Qwen3.5-4B · Default · Ready", footer "Qwen3.5-4B · on-device ready · reasoning Low". |
| Local model connection (in-UI) | PASS | One chat turn via computer_use (type-once protocol: Edit #106, `Clear draft` #117 confirmed draft landed exactly once, Ask #111 once). |
| Chat reply rendering | PASS | Prompt "Reply with exactly: ATHENA_UI_OK" (7:55 PM) → Athena replied exactly `ATHENA_UI_OK` (7:55 PM), with "63.8 tok/s · 60 tokens · context 1,051 / 4,096 (26%)". Read from the accessibility tree, not a screenshot. |
| Shutdown / relaunch | PASS | `Stop-Process -Id 13956 -Force` → process gone; relaunched exe (PID 17352, new window 1310786) came up with the same Ready header. |
| Session persistence across close | EXPECTED CLEAR (documented) | After relaunch, the previous conversation was absent (0 occurrences of `ATHENA_UI_OK` in the element tree; sidebar back to "New conversation", 130 elements, the fresh-launch total). This matches the UI's own disclosure: "Conversations are cleared when the app closes." Not a crash; persistence across launches is not offered. |
| Voice input / output | BLOCKED (disclosed) | Sidebar "Voice Unavailable"; UI states Kokoro voice files are not installed (`model.onnx`, `voices.bin`, `tokens.txt`, lexicons), so she stays silent. No voice test possible without those files. |
| Tools / file access / Aegis | UNVERIFIED this run | Permission controls render (Read a file / Write a file / Run a shell command / Fetch a web page / Get US weather) and the Aegis inspector text renders ("Aegis denies destructive and credential-shaped actions under every setting, and there is no shell."). No tool turn was driven in this run. |

## Notes

- No code change this run; no unittest / npm check / eval_gate run
  (docs-only evidence). Pre-existing baseline unchanged: 10 Python
  failures on main, proven identical on clean origin/main.
- Screenshots saved under the computer_use cache (not committed):
  `computer_use_95cbc4187f664707bb00bc3d5802ed8a.png` (fresh launch),
  `computer_use_25d76ca206a54844af5edc5909792345.png` (draft landed).
- Servers left running: 18434 and 18436 both `{"status":"ok"}`.
  Athena process stopped after the run; working tree clean.

## Next

Drive one consequential-tool turn (e.g. US weather) in the UI and
record the approval card flow, plus one Aegis refusal (credential-shaped
paste), before claiming tools/Aegis verified.
