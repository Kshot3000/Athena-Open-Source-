# Issue #37 — Native Windows app build/launch probe (2026-12-21)

- Commit: `167d682` (Merge PR #62), clone `C:\Users\kyleb_ypppor6\AthenaOS`, `git pull --rebase origin main` clean, working tree clean after run.
- Hardware: 2× NVIDIA GeForce RTX 3090 (24,576 MiB each). Brain 18434: 200 at start. 18436 was DOWN; `start-models.ps1` has its 18436 branch hard-disabled (`if ($true)`, "4B disabled - Qwen4 only", Kyle 2026-12-15), so the 4B was started directly with that script's own sanctioned argv (model `Qwen3.5-4B-Q4_K_M.gguf`, `--alias Qwen3.5-4B-Q4_K_M`, `-c 4096 -ngl 99 --api-key-file %LOCALAPPDATA%\hermes\athena-key.txt`). 18436 then returned 200.
- Build: `cd apps/athena-aegis && npm install --no-package-lock` (RC 0) then `npm run desktop:build:app` (`tauri build --no-bundle --features neural-voice`, RC 0, 2m 32s, 6 warnings). Output: `apps/athena-aegis/src-tauri/target/release/athena-aegis-app.exe` (40,625,152 bytes, 19:25). Toolchain: cargo/rustc 1.100.0, node v26.15.0, npm 11.21.3.
- Launch: exe started, PID 22004, 34,074,624 bytes working set, alive after 12s; `athena/models.json` default is `qwen3.5-4b` → `http://127.0.0.1:18436/v1` / `Qwen3.5-4B-Q4_K_M`.
- Model connection / chat (direct API, same endpoint the app defaults to): `GET /v1/models` 200 listing `Qwen3.5-4B-Q4_K_M`; `POST /v1/chat/completions` 200, `finish: stop`, content exactly `ATHENA_18436_OK` (max_tokens 512; at 64 tokens the reasoning model returns empty `content` with `reasoning_content` and `finish: length` — app must budget tokens above reasoning).
- Shutdown: `Stop-Process -Name athena-aegis-app -Force` → process gone after 3s; 18436 still 200; tree clean.

## Capability verdicts
| Capability | Verdict |
|---|---|
| Startup (native exe) | PASS |
| 4B model connection (18436) | PASS (direct API) |
| Chat (direct API) | PASS |
| Chat via app UI | NOT VERIFIED — no desktop capture this run |
| Session persistence | NOT VERIFIED |
| Tools / file access | NOT VERIFIED |
| Aegis | NOT VERIFIED |
| UI rendering / responsiveness | NOT VERIFIED |
| Voice in/out, interruption | NOT VERIFIED |
| GPU/VRAM/RAM under app | NOT VERIFIED (only process working set sampled) |
| Shutdown / relaunch | Shutdown PASS (killed); relaunch NOT VERIFIED |
| Installer / update | NOT VERIFIED (used `--no-bundle`; installer = `desktop:build` / `release/build_pc_installer.py`) |

Next: drive the built exe with computer_use — send one chat turn in the UI, confirm reply renders and session persists across relaunch.
