# Athena Aegis Systems — long-lived signed releases

**Status:** early test builds are public. The current build is
[0.1.3 for Windows and Android](https://github.com/Kshot3000/Athena-Open-Source-/releases/tag/v0.1.3),
published 2026-12-24; the earlier
[0.1.0 for Windows](https://github.com/Kshot3000/Athena-Open-Source-/releases/tag/v0.1.0) and
[0.1.1 for Android](https://github.com/Kshot3000/Athena-Open-Source-/releases/tag/v0.1.1)
builds remain on the Releases page.

## The one-click installer (INSTALL-1)

About 160 MB: the app and the llama.cpp engine. It installs for the current
user, so there is no administrator prompt. Her brain, voice and hearing come
afterwards through the app's own checked downloads
([docs/DOWNLOADS.md](../../../docs/DOWNLOADS.md)), so an update is the same
small file.

It needs a Windows PC with the Rust MSVC toolchain, Node and Python 3.11+.
Everything runs in `apps/athena-aegis` after `npm install`.

### One release, step by step (FRIENDS-1)

1. *Once, the owner:* make the update key, free.
   `release/update_key.ps1 -Step make` asks for a password and puts both halves
   in `Athena update key` in the owner's user folder, outside the repository.
   Keep a copy and the password: without them installed copies can never be
   updated again. The key must exist before the first installer people get,
   because a copy built without it cannot start updating itself later.
   Done on 2026-12-23: the public half is `release/athena-update.key.pub`, and
   every release must be built with it. Copies out there trust no other key.
2. For every version after the first, raise the number in `package.json`,
   `src-tauri/Cargo.toml` and `src-tauri/tauri.conf.json`.
3. Build with the public half. The private key is not needed for that:
   ```powershell
   python release/build_easy_installer.py --public-key release/athena-update.key.pub --sign-later
   ```
   It writes `release/staged/easy/Athena-<version>-windows-x64-setup.exe` with
   its SHA-256. The build refuses a program that still names the PC's user
   folder: Rust writes the paths of its libraries into every program.
4. Install that file and try it.
5. *The owner:* `release/update_key.ps1 -Step sign` shows the version and its
   SHA-256, asks for the password and signs it.
6. Put the files together:
   ```powershell
   python release/prepare_release.py --installer <that file> --public-key release/athena-update.key.pub --source <commit> --output <folder>
   ```
   It checks the signature against the key and writes `latest.json` and the
   page people see, from [docs/EARLY_TEST.md](../../../docs/EARLY_TEST.md).
7. *The owner's go:* publish the folder as release `v<version>`. **Under "Release label"
   choose "None", never "Pre-release".** The app reads `releases/latest/download/latest.json`, and
   GitHub leaves pre-releases out of "latest", so copies out there would find
   nothing. Say "early test build" in the title instead. Whichever release is
   latest must carry `latest.json`, an Android-only one included.

A publisher certificate is the owner's decision and separate from the key.
Without one, SmartScreen warns on the first install, and Windows 11 PCs with
Smart App Control block the installer
([Microsoft](https://support.microsoft.com/en-us/topic/what-is-smart-app-control-285ea03d-fa88-4d56-882e-6698afdb7003)).
Updates rely on the key alone.

**Proof so far.** `tests/easy_installer_smoke.sh` installs a cross-built package
in Wine, checks every engine file, updates over a damaged copy and uninstalls;
the owner's downloads stay. The real MSVC build with her voice has been built,
installed and used on one Windows 11 PC. `python tests/update_on_windows.py`
does a whole automatic update on a real PC with a stand-in and a throwaway key;
it passed on that PC on 2026-12-23 (Windows 11).
Not proven: a PC without a graphics card, Windows 10, and a first install on a
PC that never had Athena or a compiler.

### One Android release, step by step (ANDROID-RELEASE-1)

1. Raise the number in the three files, as above. A phone never goes back to
   a lower one. Windows and Android share the number, and either may skip one.
2. Stage **without** `--test-copy` (that gives test builds the id `com.kshot.athenaaegissystems.qa`,
   an app of its own beside the public one), build, and pack with `--small --sign-later`.
3. `python release/prepare_android.py kit ...` makes the folder the owner signs in on their Windows PC.
   It holds a small Windows Java made by
   `jlink --module-path <Windows JDK 21>/jmods --add-modules java.base,java.logging,jdk.crypto.ec,jdk.crypto.mscapi`
   and Google's `apksigner.jar`.
4. *The owner:* `1 - Make the Android key` once, then `2 - Sign Athena for Android` for every version.
   The key is `Athena Android key\athena-android.p12` in their user folder. Without it and its password
   no phone can ever update Athena again. It is not the key of the Windows updates.
5. `python release/prepare_android.py release ...` refuses a file that is not the built one, a test or
   debug build, personal folder names or mail addresses, and any key but that of the first release
   (`release/athena-android.signer`, written then; commit it).
6. *The owner's go:* publish the folder as release `v<version>`, "Release label" on "None".

**Every release needs both `latest.json` and `android.json`.** Copies out there read them from the newest
release, whichever system it is for. An Android-only release carries `latest.json` of the last Windows
version unchanged; a Windows release carries the last `android.json`.

### Both systems in one release

First `NODE_PATH=$(npm root -g) node tests/update-keeps-browser.mjs v0.1.0 v0.1.1` (name every public version):
it makes a chat, a reminder and a list in the old window and looks for them in this one.

Prepare Windows as above. Give its new `latest.json` to `prepare_android.py release --windows-feed`, then
`python release/join_release.py --windows <folder> --android <folder> --news "<what is new>" --output <folder>`
puts everything on one page. It refuses two different versions and feeds that do not point at the files beside them.

A phone looks once a day, shows the new version under Updates, and hands the download to its browser. The
app has no permission to install apps. Android itself takes a new version only with the same key.

Google is starting [developer verification](https://developer.android.com/blog/posts/android-developer-verification-2027)
worldwide from January 2027. Where it applies, an app whose id and key are not registered by a verified
developer installs **and updates** only after the person has switched on "Allow apps from unverified
developers", with a day's wait. Registering is the owner's decision: an account under their legal name.

**Proof so far.** Both steps ran in Wine with a throwaway key, a wrong password included, and the
result passed step 5. The owner's own key signed 0.1.1 on 2026-12-24 and it passed step 5.
The owner tried that file on one phone. Not proven: an update from one public version to the next.

## Standard PC distribution

Public Windows releases are the one-click installer of INSTALL-1 above,
published free on this repository's Releases page and signed with the
update key under the FRIENDS-1 steps. There is no customer channel and
no other official download. The installer carries the app and the
llama.cpp engine only (about 160 MB); her brain, voice and hearing
arrive afterwards through the app's own checked downloads
([docs/DOWNLOADS.md](../../../docs/DOWNLOADS.md)), so an update is the
same small file and never downloads them again. The PC brains are the
ones in [docs/MODEL_POLICY.md](../../../docs/MODEL_POLICY.md): Qwen3.5-4B
is the everyday brain and Muse Glimmer 1.5 30B the recommended big
brain; Qwen3.8-27B, Qwen4-35B-A3B and the rest are optional downloads,
and no model is bundled into the installer.

### The MSIX full-bundle builder (not how public releases are made)

`release/` also holds an older self-contained route: `prepare_windows.py`
and `build_pc_installer.py` stage one approved GGUF, the runtime and the
voice into a single signed Windows x64 MSIX. No public release has been
made with it — v0.1.0 through v0.1.3 all shipped as the installer above —
and it stays here for a future self-contained bundle, not as the release
process. If it is ever used, its rules stand: on the release machine,
install Python 3.11+, the Windows SDK with x64 MakeAppx and SignTool,
the Rust MSVC toolchain, Node and this app's npm dependencies. Stage the
approved GGUF, runtime and the five pinned Kokoro voice files
(`--voice`, required since KOKORO-BOTH-APPS-1) with `prepare_windows.py`
as shown below, or use `prepare_reference_pc.py --voice`, which writes
the voice into its inventory for you.
Create a local release inventory covering the notices for all shipped
components, every companion DLL or backend needed by the chosen runtime,
and all five `voice/kokoro/*` files at their pinned SHA-256 values — the
installer refuses an inventory without her voice and always builds the
neural-voice engine; there is no system-voice release. The first model
prompt must work offline on a supported PC.
Paths in `source` are relative to the inventory or absolute. For example:

```json
{"files": [
  {"source": "notices/THIRD-PARTY.txt", "destination": "notices/THIRD-PARTY.txt", "sha256": "<approved-64-hex-digest>"},
  {"source": "backend/ggml.dll", "destination": "runtime/ggml.dll", "sha256": "<approved-64-hex-digest>"},
  {"source": "voice/kokoro/model.onnx", "destination": "voice/kokoro/model.onnx", "sha256": "<the pinned digest in build_pc_installer.py>"},
  {"source": "voice/kokoro/voices.bin", "destination": "voice/kokoro/voices.bin", "sha256": "<pinned>"},
  {"source": "voice/kokoro/tokens.txt", "destination": "voice/kokoro/tokens.txt", "sha256": "<pinned>"},
  {"source": "voice/kokoro/lexicon-gb-en.txt", "destination": "voice/kokoro/lexicon-gb-en.txt", "sha256": "<pinned>"},
  {"source": "voice/kokoro/lexicon-us-en.txt", "destination": "voice/kokoro/lexicon-us-en.txt", "sha256": "<pinned>"}
]}
```

From `apps/athena-aegis`, run:

```powershell
npm run desktop:build -- --publisher "CN=<exact signing certificate subject>" --certificate <current-user-store-thumbprint> --inventory "C:/approved/windows-files.json" --timestamp-url <https-rfc3161-service>
```

Use the release publisher's trusted code-signing certificate in the current
user's Personal store. Keep its private key under the operator's control.
The command writes `release/staged/windows/Athena-Aegis-<version>-windows-x64.msix`
only after Windows signature and embedded payload verification. The console
also reports the final package SHA-256. Test initial installation, the first
offline reply in each mode, a same-publisher version upgrade and uninstall on
a clean supported Windows PC before publishing that file. Include
WebView2 availability in clean-machine testing. For updates, retain the package
name and publisher and raise the version. The person opens the new signed
MSIX and Windows offers the in-place upgrade.

The existing Tauri updater flow below is specific to the NSIS build. Its key
and feed apply to that format. Microsoft documents the 4 GB signing limit
for PE executables and the separate MSIX package format. [SignTool limits](https://learn.microsoft.com/en-us/windows/msix/package/signing-known-issues) · [MakeAppx packaging](https://learn.microsoft.com/en-us/windows/msix/package/create-app-package-with-makeappx-tool)

## Tauri updater trust boundaries

1. Qwen inference is local and has no provider/API fallback. The updater is a
   separate native-only path for application binary distributions, never chat.
2. Normal source / browser builds cannot install anything. The Windows Tauri
   binary must be built with `signed-updates` and a *real, pinned public key*.
3. All Windows updater packages are signed by the release operator's private
   Tauri/Minisign key. `requireSignedVersion` binds the advertised app version
   to the signed package. Use the official HTTPS feed only.
4. The renderer sees narrow commands: status, check, install. It cannot provide
   an arbitrary URL, local executable, shell command or signing identity.
5. Automatic updates follow the owner's switch in the Updates screen (on until
   they turn it off; owner's decision, 2026-12-22). A found update downloads
   quietly and installs when Athena closes, never while she is in use and never
   while Windows is shutting down.
6. Release operations remain human-reviewed. Keep all private signing keys,
   developer credentials, certificate private keys, APK keystores and model
   weights **outside Git** and make encrypted, access-controlled backups.

## NSIS updater build — owner/release operator (not how public releases are made)

This is the older Tauri signed-updater path: it stages one full model into
the installer with `prepare_windows.py`, the same staging the MSIX builder
above uses. No public release has been made with it — v0.1.0 through v0.1.3
all shipped as the INSTALL-1 one-click installer above, which bundles no
model at all and is signed with the update key made by `update_key.ps1`,
not with a key from step 2 below. The steps and scripts stay here, with
their tests, for a future self-contained bundle; they are not the release
process, and the prerequisite below binds only this path.

Prerequisite (this path only): approved and independently verified
Qwen3.8-27B GGUF — the reviewed artifact `prepare_windows.py` names —
matching llama.cpp native runtime, licensing/redistribution review,
performance and cold-start/airplane-mode tests, Windows code-signing
certificate, and production Tauri updater signing key. Under the current
policy in [docs/MODEL_POLICY.md](../../../docs/MODEL_POLICY.md) no model
is bundled into a public release: Qwen3.5-4B is the everyday PC brain and
arrives as a checked in-app download, and Qwen3.8-27B is an optional
download only.

1. Update app version consistently in `package.json`, `src-tauri/Cargo.toml`
   and `src-tauri/tauri.conf.json`. Use immutable release tags.
2. On an operator-controlled machine, generate the Tauri signing keypair using
   `npx tauri signer generate -w <secure-directory>/athena-update.key`. Save
   its **private key outside the repository**. Secure backups are essential:
   without the signing key, old clients cannot trust future binary updates.
3. Verify binary and GGUF hashes from independent trusted sources, then stage:
   ```powershell
   python release/prepare_windows.py --model "C:\approved\Qwen3.8-27B.gguf" --runtime "C:\approved\llama-server.exe" --approved-model-sha256 <hash64> --approved-runtime-sha256 <hash64> --voice "C:\approved\kokoro-multi-lang-v1_0" --license-reviewed
   ```
4. Supply the corresponding public key; do **not** supply the private key:
   ```powershell
   python release/prepare_signed_updater.py --public-key "C:\secure\athena-update.key.pub"
   ```
   This modifies only the locally generated, Git-ignored
   `src-tauri/tauri.release.conf.json`. If the model/runtime checks are absent,
   or the staged Kokoro voice or its config mapping is missing, the command
   refuses to enable updates. `desktop:build:signed` builds
   `signed-updates,neural-voice`.
5. Set `TAURI_SIGNING_PRIVATE_KEY` in a temporary protected environment; set
   `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` separately. Build:
   ```powershell
   npm run desktop:build:signed
   ```
   Check that Tauri produced a signed NSIS updater artifact and matching
   `.sig`, plus the ordinary installer. Independently apply Windows
   Authenticode signing. These two signatures serve **different purposes**.
6. Inspect the actual installer, verify the published package SHA256 against
   an operator-approved hash, verify the `.sig` is the genuine Tauri signing
   output with a version-bound trusted comment, and generate the feed:
   ```powershell
   python release/make_update_manifest.py --installer "<signed-updater-archive-or-exe>" --signature "<matching .sig>" --url "https://github.com/Kshot3000/Athena-Open-Source-/releases/download/v<version>/<versioned-name>.exe" --version "X.Y.Z" --approved-sha256 <sha256> --notes "Reviewed release notes" --output latest.json
   ```
7. Publish the **immutable** signed artifact at the listed official URL.
   Atomically publish `latest.json` to
   `https://github.com/Kshot3000/Athena-Open-Source-/releases/latest/download/latest.json`.
   Never publish a feed pointing to an absent or unverified package.
8. Test update from an older signed version on a clean Windows machine. Verify
   the new binary's signature, model SHA256, version readout, Qwen startup,
   cancellation, Aegis boundary checks, no unapproved network inference,
   interrupted download recovery, disk-space failure and uninstall.
9. Keep the previous verified installer and release manifest for recovery.
   **Automatic rollback is not implemented yet**; restoring a previous
   version is currently a separate, controlled installation procedure.
   Tauri normally rejects version downgrades.

### Critical restrictions

- A huge bundled model can make full-installer updates costly. This bundle
  path prioritizes correctness and verified model packaging. Later model
  packs may use separate signed content-addressed manifests and resumable
  downloads, but cannot replace the mandatory shipped initial model — a
  rule of this bundle path only; the public INSTALL-1 releases ship no
  initial model, as the top of this file describes.
- Before production, add encrypted local conversation storage, schema-versioned
  migrations, backup/export, and interrupted-update recovery. Do not claim
  lifetime data retention until migration tests pass.
- Neither `prepare_signed_updater.py` nor `make_update_manifest.py` creates
  cryptographic signatures. Tauri generates/verifies signatures. Structural
  validation is not a substitute for actual cryptographic checks.

## Android release and update policy

Signed Android builds are public: v0.1.1 (2026-12-23) was the first, and
v0.1.2 and later carry an Android build beside the Windows one, both published
through the ANDROID-RELEASE-1 steps above. The channel is the signed APK
from the GitHub Releases page; Google Play is not used. Maintain the same
Android application ID and
**the same protected APK signing identity** across versions. Android's OS
installer must present the required user action before installing an APK.
The app has no permission to install apps and cannot silently run a
downloaded file: it hands the download to the phone's browser, as the
release steps above describe. An update from one public version to the
next on a real phone is still unproven (see the proof note above).

The phone's default brain is Qwen3.5-2B (PHONE-2B-1, Kyle, 2026-12-23:
the 4B was too slow on a phone); the 4B stays owner-selectable and the
0.8B is the Lite option for slower phones — see docs/MODEL_POLICY.md.
Large APK/asset distribution still requires actual device/storage
testing; do not assume packaging several gigabytes inside one APK is
universally supported.

## Maintenance for the life of the product

- Version each component independently: app, Windows runtime, Qwen weights,
  Aegis policy pack, prompts, local data schema and release manifest.
- Preserve compatible migration paths; document security advisories, known
  regressions, supported hardware and the minimum safe app version.
- Ship signed patches through review gates: Python security/regression suite,
  JS bridge tests, Windows Cargo checks, release integrity and real-device QA.
- Protect update keys, monitor official domain security, and retain immutable
  previous releases for emergency repair. Keep source reproducible and a
  controlled signing/release checklist.
- Deliver in-app user-readable notes and consent before updates that can
  change permissions, local models, privacy behavior or stored data.

Docs: https://v2.tauri.app/plugin/updater/
