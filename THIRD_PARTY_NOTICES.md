# Third-Party Notices

Athena is Apache-2.0 (see `LICENSE`). Components and upstream
projects it builds on keep their own licenses.

## God's Eye View (planned upstream for ATHENA-WORLD-1)

- Project: God's Eye View — https://github.com/bilawalsidhu/gods-eye-view
- License: MIT
- Use: Athena's World/globe view (`docs/ATHENA_WORLD.md`) is built
  on this project. No upstream code is vendored into this repository
  yet; when it is, the MIT license text and the upstream copyright
  notice will be retained with the vendored code, per the MIT
  license terms.

## Last30Days tooling (planned upstream for ATHENA-RESEARCH-1)

- Project: last30days-skill — https://github.com/mvanhorn/last30days-skill
- License: MIT
- Use: Athena's last-30-days research capability and World-view
  briefing (`docs/ATHENA_WORLD.md`). No upstream code is vendored
  into this repository yet; when it is, the MIT license text and
  the upstream copyright notice will be retained with the vendored
  code, per the MIT license terms.

## Whisper base.en (speech recognition, ATHENA-HEARS-1)

- Project: Whisper, by OpenAI (https://github.com/openai/whisper)
- License: MIT
- Use: the exact int8 ONNX files pinned in
  `apps/athena-aegis/src-tauri/voice/hearing.json`, as exported by the
  sherpa-onnx project. The files are not in this repository. A package that
  includes them must also include the MIT license text and OpenAI's
  copyright notice.

## Bundled components

Third-party tools, models, fonts, and libraries bundled with Athena
are inventoried with their licenses in `docs/BUNDLE_AUDIT.md` and
`docs/BUNDLING.md`. Models are swappable registry entries and keep
the licenses recorded in `athena/models.json`.
