# Athena Aegis Systems — long-lived signed releases

**Status:** update-capable application code is under development. No approved model
bundle, Windows updater feed, signed installer, or Android APK has been published.

## The one-click installer (INSTALL-1)

About 35 MB: the app and the llama.cpp engine. It installs for the current
user, so there is no administrator prompt. Her brain, voice and hearing come
afterwards through the app's own checked downloads
([docs/DOWNLOADS.md](../../../docs/DOWNLOADS.md)), so an update is the same
small file.

On a Windows PC with the Rust MSVC toolchain, Node and Python 3.11+, in
`apps/athena-aegis` after `npm install`:

```powershell
python release/build_easy_installer.py                                  # does not update itself
python release/build_easy_installer.py --public-key C:\secure\athena-update.key.pub
```

It writes `release/staged/easy/Athena-<version>-windows-x64-setup.exe` with its
SHA-256, and publishes nothing.

**What only the owner can do**

1. *Update key, free.* `npx tauri signer generate -w <folder outside the
   repository>/athena-update.key`. The `.pub` file goes into the build. The
   other one signs every update: keep a backup, because without it installed
   copies can never be updated again. Set `TAURI_SIGNING_PRIVATE_KEY` for the
   build. Do this before the first public installer, since a copy built without
   the key cannot start updating itself later.
2. *Publisher certificate, usually paid.* Without one Windows SmartScreen warns
   on the first install. Updates still work: they rely on the key above.
3. *Publishing.* Make the feed with `make_update_manifest.py` and attach the
   installer and `latest.json` to the GitHub release. The app reads
   `releases/latest/download/latest.json`, so **whichever release GitHub marks
   as latest must carry that file**, an Android-only one included.

**Proof so far.** Cross-built on Linux for the GNU target without the speech
engine, signed with a throwaway key. `tests/easy_installer_smoke.sh` installs
it in Wine, checks every engine file, updates over a damaged copy, and
uninstalls; the owner's downloads stay. Not proven: the real MSVC build with
her voice, the app's window and engine from this installer, and a real update
on Windows.

## Standard PC distribution

Supply one signed Windows x64 MSIX per version through the customer installation
access channel. Both personas, the complete approved Qwen3.8-27B model,
llama.cpp runtime, compatible runtime dependencies and license notices travel
in that file. The first model prompt must work offline on a supported PC.
Source ZIPs are optional developer artifacts.

On the release machine, install Python 3.11+, the Windows SDK with x64 MakeAppx
and SignTool, the Rust MSVC toolchain, Node and this app's npm dependencies.
Stage the approved GGUF, runtime and the five pinned Kokoro voice files
(`--voice`, required since KOKORO-BOTH-APPS-1) with `prepare_windows.py`
as shown below, or use `prepare_reference_pc.py --voice`, which writes
the voice into its inventory for you.
Create a local release inventory covering the notices for all shipped
components, every companion DLL or backend needed by the chosen runtime,
and all five `voice/kokoro/*` files at their pinned SHA-256 values — the
installer refuses an inventory without her voice and always builds the
neural-voice engine; there is no system-voice release.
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
a clean supported Windows PC before giving that file to customers. Include
WebView2 availability in clean-machine testing. For updates, retain the package
name and publisher and raise the version. The customer opens the new signed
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

## NSIS updater build — owner/release operator

Prerequisite: approved and independently verified Qwen3.8-27B GGUF, matching
llama.cpp native runtime, licensing/redistribution review, performance and
cold-start/airplane-mode tests, Windows code-signing certificate, and production
Tauri updater signing key.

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

- No release carries a feed yet; no live download is claimed here.
- A huge bundled model can make full-installer updates costly. Initial release
  prioritizes correctness and verified model packaging. Later model packs may
  use separate signed content-addressed manifests and resumable downloads,
  but cannot replace the mandatory shipped initial model.
- Before production, add encrypted local conversation storage, schema-versioned
  migrations, backup/export, and interrupted-update recovery. Do not claim
  lifetime data retention until migration tests pass.
- Neither `prepare_signed_updater.py` nor `make_update_manifest.py` creates
  cryptographic signatures. Tauri generates/verifies signatures. Structural
  validation is not a substitute for actual cryptographic checks.

## Android release and update policy

The current Android Qwen runner is unimplemented and no APK is ready.
The intended channel is a signed APK downloaded from the official site;
Google Play is optional later. Maintain the same Android application ID and
**the same protected APK signing identity** across versions. Android's OS
installer must present the required user action before installing an APK.
No updater command currently has Android install permissions or can silently
run a downloaded file. Verify package installer user consent, permissions,
recovery on low storage and offline model availability on real phones before
enabling a website-based update flow.

Android model distribution must deliver the full approved Qwen3.5-4B model
to the device as part of the supported installation package. Large APK/asset
distribution requires actual device/storage/licensing testing; avoid assuming
that packaging several gigabytes inside one APK is universally supported.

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
