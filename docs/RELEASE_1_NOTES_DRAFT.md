# DRAFT — not published

Release-notes draft for RELEASE-1 (issue #136), prepared by the Hermes
seat on 2026-12-22 while Claude's Olympus GUI work is still landing.
This file is GUI-independent prep only. It is NOT a published release:
the package is built from `main` only after the open GUI issues
(#110, #150) have merged, and the `{{...}}` placeholders below are
filled by `apps/athena-aegis/release/publish_release1.py` at publish
time from the real built asset. Do not copy this draft into a GitHub
Release by hand.

App version at draft time: 0.1.0 (all three version sources agree:
`apps/athena-aegis/package.json`, `src-tauri/tauri.conf.json`,
`src-tauri/Cargo.toml`). Re-confirm all three at build time; the
proposed tag is `v0.1.0`.

---

# Athena {{TAG}} — first public Windows release

Athena is free and open source, released under the
[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) license.
There is no purchase, subscription, or billing in this edition.

## Download

Windows (x64) package: `{{ASSET_NAME}}`

SHA-256:

    {{SHA256}}

The same checksum ships as a separate `{{ASSET_NAME}}.sha256` asset.
Verify before running:

- Windows PowerShell: `Get-FileHash -Algorithm SHA256 {{ASSET_NAME}}`
- Other shells: `sha256sum -c {{ASSET_NAME}}.sha256`

## Signing — read this first

**This build is UNSIGNED.** No production signing certificate has been
provided, and production signing is Kyle's gate. Windows may warn
about an unrecognized publisher; that warning is expected for this
first release. The CI packaging workflow's disposable test
certificates were **not** used for this public release — that workflow
is a packaging smoke test, not a release path.

## Model lineup

Pick the model that fits your hardware:

- **Muse Glimmer 1.5 30B** — strong Windows PC.
- **Qwen3.5-4B** — weaker PC and Android.
- **Qwen3.5-0.8B Lite** — slower phones.

The Windows package is built from `main`'s release inputs; the
bundled model set is confirmed at build time against
`apps/athena-aegis/release/model-manifest.json` (Windows entry:
Qwen3.5-4B) and recorded here before publishing. The Android APK is
a follow-up release (issue #137) and is not part of this Windows
release.

## What is proven

Verification record: issue #66 (re-proof on `main` at `9b50855`).

- Windows build, launch, and in-UI chat: `tauri build --no-bundle
  --features neural-voice` completed (RC 0), the app launched and
  reported `Qwen3.5-4B · Default · Ready`.
- Qwen3.5-4B chat turn in the real app: first line
  `ATHENA_18436_OK`, 66.9 tok/s, 303 tokens, decode 67 tok/s,
  first token 0.3 s.
- Test baseline on that tree: Python `Ran 1798` (failures=9,
  errors=1, skipped=8 — the same 10 pre-existing Windows failure
  families recorded earlier); `npm run check` pass 1799 / fail 0;
  eval gate snapshot + check RC 0, no regression.

## Pending — not claimed as proven

- **Kokoro human listen.** The five pinned Kokoro voice files were
  verified and the app reached a speaking state with a long answer
  and no fallback notice, but voice is only proven by a human ear.
  That listen is Kyle's gate on issue #66.
- **Final GUI.** This release is built only after Claude's open
  Olympus GUI issues (#110, #150) have merged into `main`, so the
  download carries the current GUI. The World, Sky, Teach-Once, and
  One-View slices merged 2026-12-22.

Source: built from `main` at `{{SOURCE_SHA}}`.
