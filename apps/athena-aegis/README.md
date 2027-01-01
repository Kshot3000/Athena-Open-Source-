# Athena + Aegis — Qwen-first Windows and Android app

**Status: early test builds are public.** The current build is the
[latest release for Windows and Android](https://github.com/Kshot3000/Athena-Open-Source-/releases/latest),
a free download; it is an early test build with rough
edges, not a finished product, and the Windows installer carries no
publisher's certificate yet. What a person downloading it is told is
in [docs/EARLY_TEST.md](../../docs/EARLY_TEST.md).

The owner requires a **local Qwen model on every customer installation**.
Athena and Aegis are two interchangeable assistants on top of that model,
not separate cloud AI providers. The public Windows installer and the
public Android APK carry the app and its engines. Models and the voice
download the first time you start Athena. After that first download, the
core experience must work without an internet connection. The installer
must include the native inference runtime, required license notices, and
a supported update path.

| Edition | Core model | Distribution | Current status |
|---|---|---|---|
| Windows PC | **Qwen3.5-4B** (default; larger brains selectable under Models) | The one-click Windows installer (about 184 MB: app and engine; brain, voice and hearing arrive afterwards through the app's own checked downloads) | The latest early test build is public; the installer is signed for updates with the owner's update key but has **no publisher's certificate** yet |
| Windows PC on the test rig | **Qwen3.5-4B** | The same PC app (`athena-aegis-app.exe`), built unbundled by the verified-tree launcher | The rig serves the PC model itself through its local server; there is no separate Dev app (DEV-COLLAPSE-1). See [the PC app on the test rig](../../docs/DEV_APP.md). |
| Android mobile | **Qwen3.5-2B** to start (PHONE-2B-1); **Qwen3.5-4B** selectable, **Qwen3.5-0.8B** Lite | Signed small APK from the Releases page / athenaaegissystems.com; models and the voice download the first time you start Athena | Native on-device runtime and signing shipped since the 0.1.1 early test builds; the public APK is the small package, and the model arrives on first start; **the 2B start model has no measured speed on a real phone yet**, and the public APK's own device gate is still owed |

Google Play can be considered later, but is not required for the initial
distribution. All editions run inference on the device. The customer Windows
app authenticates its bundled helper with a random session key, and Athena
Dev reads the existing local server key in its native process.

Official Qwen model repositories:
- https://huggingface.co/Qwen/Qwen3.5-4B
- https://huggingface.co/Qwen/Qwen3.5-2B
- https://huggingface.co/Qwen/Qwen3.5-0.8B

Qwen license pages currently identify Apache-2.0. Release operators must
review the exact weights, quantization and bundled runtime licenses,
copyright notices, attribution and redistribution terms before publishing.

## What exists now

- **One Tauri 2 app shell** with a responsive Windows/Android interface
  in \`ui/\` and a Rust native core in \`src-tauri/\`.
- High-resolution, owner-approved portraits of Athena and Aegis.
- Blue water / Acropolis visuals for Athena; red fire / Spartan Citadel
  visuals for Aegis.
- Prominent **Athena ↔ Aegis** switch changing persona, appearance,
  model prompt, sample requests and message attribution.
- Chat composition, stop/cancel, temporary conversation history,
  keyboard shortcuts, device-model display and explicit loading/error
  states.
- No raw prompts stored persistently by default: conversation lists are
  memory-only and cleared when the window closes, unless the owner turns
  on **Keep conversations on this device** in the Memory panel
  (ATHENA-ALIVE-1: versioned, bounded, local-only; turning it off erases
  what was kept).
- One memory on the owner's own devices (MEMORY-SHARE-1): a PC and a
  phone connected with a one-time code hand each other her notes and
  forgets directly over the local network, encrypted, with no cloud. Off
  until a device is connected. See `docs/MEMORY_SHARING.md`; not yet run
  on real Windows and Android devices.
- Owner-directed memory (ATHENA-ALIVE-1): Athena keeps only notes the
  owner asks for ("remember that ..."), shown in full in the Memory
  panel, refused when they look like a credential, and sent to the
  model framed as data and re-validated natively (src-tauri/src/persona.rs).
  Up to 8 notes ride each request (ATHENA-RECALL-1): a note saying who
  the owner is, then notes that match the message by meaning or by words.
  With earlier chats, see `docs/MEMORY.md` (ATHENA-MEANING-1).
- Rust-only localhost inference IPC. The renderer has **no fetch API,
  arbitrary endpoint setting, or API keys**; no JavaScript shell/file
  permissions. The native core restricts to user/assistant messages and
  injects the chosen trusted system prompt.

### Critical distinction: Aegis persona vs enforcement

The Aegis toggle selects a defensive security-analysis **persona**; the
enforcement layers are separate code, and their state is: the **output
scan** is native (Rust `native_aegis.rs` withholds credential-shaped
model replies for both personas), and the **input screen** runs in the
bridge (`ui/aegis-screen.mjs`, a port of the Python Aegis screen whose
verdicts are pinned case-for-case against the Python security suite and
the SEC-5 corpus by `tests/aegis-screen.test.mjs`). Still outstanding:
the same input screen inside the native `qwen_chat` path, so
enforcement does not depend on the renderer.

**Read-only folder tools (APP-AGENT-1).** On Windows the owner can
share folders with Athena through the native folder picker (Share a
folder). With at least one shared, Qwen is offered exactly four fixed
read tools, `list_folder`, `read_file`, `search_files` and
`watch_recording` (what was said in a call or video transcript, with
exact times and a timeline under the answer). Each step passes
the Aegis action gate and sensitive-path denial plus the owner's
"Read a file" setting (ask means the owner approves that step in the
chat). Then `src-tauri/src/agent_tools.rs` re-validates natively: the
canonical path must sit inside a shared folder, and credential stores
and key files are refused or hidden. Results pass the Aegis input
screen before Qwen sees them, and every step is shown in the
conversation. Shares last for the session only. Neither persona can
write, move or delete files, run programs, make payments or browse
the internet in the app.

**Opening views (SHOW-VIEW-1).** `show_view` lets Qwen open Night sky,
Molecules, Graphs, Music or Last 30 days when seeing something helps, even
if the owner named no view, and answer from what that view worked out. The
"Open a view" setting governs it. A Last 30 days topic Qwen chose goes to
public sites, so it is always shown for approval first. How often the
real model picks the right view is not yet measured.

### How Qwen runs locally

Windows uses a verified, bundled inference helper compatible with the
chosen Qwen GGUF build, launched by the Rust app with these restrictions:

- The runtime is looked up only inside the app's **resource
  directory**. After the first-start download, the model is read from
  the app's local data folder. No arbitrary binaries or remote
  addresses can be chosen.
- SHA-256 hashes of both files are required in the embedded release
  manifest. A missing or mismatched artifact refuses to start.
- The child binds **127.0.0.1** on an ephemeral port and requires a
  per-session random API key. Browser/renderer code cannot access it.
- Conversation messages are bounded and output size capped.
- Chat cancellation, model start, status and stop run through narrow
  Tauri commands. The child is terminated when the app state drops.
- No provider authentication, telemetry, web searches or cloud fallback.

This is Qwen model inference, not a separate offline web service product.
The helper is simply the computation engine that executes Qwen on the PC.

The Android app uses a true native on-device model runtime. It must
not quietly connect to a PC, localhost proxy or external inference server.
Where the chosen brain cannot start — for example the 4B where Hexagon
does not start — Android says why instead of falling back silently.

## Skills

Open **Skills** in the workspace sidebar. Choose one of eight built-in workflows,
write a custom workflow, or import the instructions from a Markdown file such
as a `SKILL.md`. The app understands a simple front-matter name or a Markdown
heading. Saved skills stay on the device. Review the selected skill in the
composer and send it through the current Athena or Aegis mode. The document
picker can add source excerpts to the same draft.

Skill imports contain text instructions. The app ignores tool declarations,
scripts, and companion files. It does not install packages or automatically
send or run anything when a skill is chosen.

## License

Open **License** in the workspace sidebar. Athena is free and open
source — no token is required to use it. This optional signed-token
utility verifies a pasted token offline against the issuer's
public key (Ed25519, the token format in `the signed-token spec in athena/license.py`) and shows
Licensed with plan and expiry, Not licensed with the verifier's reason,
or the preview state when no token is stored. Verification never phones
home. Until a production key is published, the shipped key
constant is empty and every token honestly answers `no_key`. The token
is stored in app local storage for now; it moves into the encrypted
vault when that lands.

## Developer preview

Prerequisites: Node.js 20+, Rust toolchain, supported Tauri 2 system
dependencies and a device/emulator SDK for Android. Commands:

\`\`\`bash
cd apps/athena-aegis
npm install
npm run check
npm run dev
\`\`\`

The frontend can also be inspected with a local static web server:

\`\`\`bash
python -m http.server 8090 --directory ui
\`\`\`

**Browser preview never generates fake AI answers**: chat cannot run
without verified native Qwen files. This also protects users from
mistaking a visual prototype for a functioning model.

For Android UI work:

\`\`\`bash
npm run android:init
npm run android:dev
\`\`\`

A build or browser preview is not device proof. Android's local
inference engine ships in the public APKs, but device compatibility
and the 2B start model still need real hardware validation.

## Standard Windows PC installer

Customers open one Windows x64 installer. It contains the Athena and
Aegis desktop app, the native inference runtime, its reviewed
dependencies and redistribution notices. Models and the voice download
the first time you start Athena (4 GB together on Windows). Windows App
Installer also applies newer signed versions with the same package name
and publisher. Source ZIPs are for developers.

The public installer is the small one-click build in
[release/UPDATES.md](release/UPDATES.md). An older MSIX builder can still
stage a model into a self-contained package; no public release is made
that way. See the [reference PC build](release/CANDIDATE_MODELS.md).
On the test rig, use [the verified-tree launcher](../../docs/DEV_APP.md).

## Android device gates still owed

The native Android inference adapter, its tokenizer/chat template,
Hexagon/CPU behavior, failure and cancellation paths, and the first-start
download of the model and voice are implemented and shipped in the
public early test builds. What is still owed is proof
on real phones, not the implementation:

1. Benchmark the shipped standard APK — whose start model is now the
   Qwen3.5-2B — on real devices for storage, RAM, token speed,
   temperature, battery and model startup. No 2B speed on a real
   phone is known yet.
2. After the first-start download, verify actual cold-start chat on
   the public APK **with Wi-Fi and mobile data disabled**.
3. Keep validating Android sideload, developer verification,
   permission, signing key and update requirements as they change.

Google Play remains an optional future channel. The Qwen evidence on
a real phone so far is the 4B's: Kshot's Fold7 Hexagon-or-error test
build, 2026-12-12, Ready at 16.4 tok/s — one phone, test package;
the public APK still owes its own device gate.

## Testing and limits

\`\`\`bash
npm run check
python -m unittest discover -s tests -v
\`\`\`

The repository tests validate the model bridge, UI structure, exact
artwork, release manifest and browser safety. They are not a substitute
for **Cargo compilation on Windows, Android SDK builds, actual inference
benchmarks, security penetration testing, antivirus checks, accessibility
QA, full device testing, signed release distribution, or model licensing
review**. The early test build people can download, and what is known
about it, is described in [docs/EARLY_TEST.md](../../docs/EARLY_TEST.md).

Muse's voice system remains a separate workstream. The app does not
pretend to include a native speech engine or lip-synced avatar yet.

**Athena's own voice (ATHENA-VOICE-1; required since
KOKORO-BOTH-APPS-1, Kshot 2026-12-12).** Every app build script and
release packer enables `--features neural-voice`. The native core
speaks Athena's answers in a Kokoro-82M voice through sherpa-onnx,
fully offline
(`bf_isabella`, unless the owner picks another of the eight in Settings),
and there is no system-voice build. On the public Windows installer
and the public Android APK, models and the voice download the first
time you start Athena. The voice files then live in
`voice/kokoro/`: `model.onnx`, `voices.bin`, `tokens.txt`,
`lexicon-gb-en.txt`, `lexicon-us-en.txt` from sherpa-onnx's
`kokoro-multi-lang-v1_0` release, each verified against its pinned
size and SHA-256. A full offline package can still carry those files
inside the signed APK. The public phone download leaves them out, and
they arrive on first start. The
Android packer also refuses a base APK without
the sherpa/onnxruntime engine libraries. Kshot has heard her on the
phone; the Windows compile and first listen are still their own gate
(`council/handoffs/kokoro_windows_gate_2026-12-12.md`). To
build in a sandbox that cannot reach GitHub releases, point
`SHERPA_ONNX_LIB_DIR` at an extracted sherpa-onnx static-lib archive.

## Secure application updates (UPDATE-1)

The application has an **Updates & versions** panel inside the navigation. Development and browser builds show the current version and clearly report that updates are unavailable. They never make background update requests. A production Windows release built with the optional `signed-updates` feature can *check* the official HTTPS update endpoint and, after explicit user approval, download/install a release validated against the **pinned Tauri signing public key**. No arbitrary URL, file path, model provider or executable is accepted from the UI.

- The standard Windows package updates when the user opens a newer signed MSIX from their installation access. The separately configured NSIS build retains its Tauri update feed.
- Android: direct website APK plan. Android package identity and the original APK signing key must remain constant across upgrades. The OS must present an approval/install flow; there is no silent APK update. Native Qwen inference ships in the public APKs.
- A release signing key is **not** included in this repository. The application does not magically update until an approved release operator provisions and safeguards real keys, creates the signed installers, hosts the release metadata on the official domain and verifies it on real devices.
- Chat threads live in memory by default. With the Memory panel's keep setting on, they are kept in the app's local webview storage (versioned envelope, ui/conversation-store.mjs). That storage is not encrypted; an encrypted native store is still owed before the commercial launch.

See [release/UPDATES.md](release/UPDATES.md) for the full human-reviewed signing and publication process. The early test installer built on this infrastructure **is** publicly downloadable from the [latest release](https://github.com/Kshot3000/Athena-Open-Source-/releases/latest); it has no publisher's certificate yet, and signing ceremonies stay the owner's.

### Native Aegis output boundary (AEGIS-NATIVE-1)

The Rust chat completion path applies a narrow credential-shape screen to both Athena and Aegis output before exposing a reply to the UI. It recognizes key/token/private-key shapes and labeled long-value assignments, while keeping placeholder documentation examples available. Findings are not returned or logged with secret excerpts. This is a deliberately bounded first safeguard, **not** a proof of comprehensive prompt-injection defense or native tool authorization. The Python Aegis suite remains the more extensive development harness; action gates and secure native tool brokering are not enabled yet.

## System readiness check (PREFLIGHT-1)

The **System readiness** navigation item opens an explicit, local-only
diagnostics panel. It is not a telemetry, cloud-model, or support-upload system.

It reports platform and logical CPU threads, plus whether the installed
Windows Qwen model and inference executable match independently approved
release SHA-256 hashes. The user must initiate this check. File hashing is
performed off the UI thread and can read the entire large model.

READINESS-LOOK-1: the panel opens with one plain answer ("Everything she needs
is here", or how many things need a look), then a line for each check, with what
is missing first and a button to the page that mends it. The plain words are in
`ui/readiness-rows.mjs`; the native texts stand unchanged under **Technical
details**. When a bigger brain or a model of the owner's own is in use, its file
is looked at the way starting it does (it is a GGUF file; its contents are not
hashed). How she asks before acting, how secrets are screened and whether chats
are kept are told as information and never as something that was tested.

The panel does **not** certify loaded inference, enough RAM/VRAM, GPU
compatibility, throughput, or Android runtime readiness. Those require real
hardware validation and offline clean-install tests. On Android the missing
local model/runtime is reported explicitly. No diagnostic data is uploaded.

Regression tests in tests/test_app_diagnostics.py and the JavaScript
diagnostics.test.mjs cover forged readiness, malformed native messages and
the absence of browser-network diagnostics. Rust tests verify readiness
requires both the model and native runtime. Actual performance benchmarking
is a separate future release gate.

### The Constellation

Athena opens straight into the Constellation, her only view. Your files, folders, sessions, tools, apps, memories and photos orbit the core, and a searchable list mirrors them. Type or talk in the Ask bar; the conversation opens over the foot of the stage. The menu button holds conversations, settings and system screens. On Windows, **Float on the desktop** in the menu opens a small launcher that stays on the desktop. The Windows PC app and Android use the same bundled interface. See [docs/GUI_BASE_DESIGN.md](../../docs/GUI_BASE_DESIGN.md).

Only files you pick and Aegis admits appear. Opening one reads a bounded UTF-8 excerpt. Motion follows the app and your system's reduced-motion setting.
