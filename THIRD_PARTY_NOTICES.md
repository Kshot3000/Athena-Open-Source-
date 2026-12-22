# Third-Party Notices

Athena is Apache-2.0 (see `LICENSE`). Components and upstream
projects it builds on keep their own licenses.

## World view (ATHENA-WORLD-1)

Shipped inside the app, in `apps/athena-aegis/ui/vendor/`, each with its
own licence file. `ui/vendor/manifest.json` records every file's SHA-256
and `scripts/vendor-world.mjs` is the only way they change.

- CesiumJS 1.148.1, https://github.com/CesiumGS/cesium, Apache-2.0,
  Copyright 2011-2026 CesiumJS Contributors. **Modified:** the shared Cesium
  ion demo token is removed, one `eval` is replaced, and the 3D-model
  mesh decoders report themselves unsupported, so the app's content
  security policy did not have to be loosened. Its licence file also
  covers the third-party code and images inside it.
- satellite.js 7.2.0, https://github.com/shashwatak/satellite-js, MIT.
- world-atlas 2.0.2, https://github.com/topojson/world-atlas, ISC. The map
  data is Natural Earth, public domain.

Adapted in `ui/world-feeds.mjs`, with the full MIT texts and copyright
notices in `apps/athena-aegis/ui/world-licenses.txt`, which ships with
the app:

- God's Eye View, https://github.com/bilawalsidhu/gods-eye-view, MIT,
  Copyright (c) 2026 Bilawal Sidhu: the aircraft GPS accuracy rule.
- Strategic OSINT Dashboard,
  https://github.com/fmhc/strategic-osint-dashboard, MIT, Copyright (c)
  2026 Strategic OSINT Dashboard contributors: feed choices and field
  reading.

Live data stays its providers' and is not shipped: USGS, NASA EONET,
GDACS, NOAA SWPC, CISA, CelesTrak, adsb.lol (ODbL 1.0), UN News, BBC News
and Al Jazeera. World names the source beside every item.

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
