# Third-Party Notices

Athena is Apache-2.0 (see `LICENSE`). Components and upstream
projects it builds on keep their own licenses.

## World view (ATHENA-WORLD-1)

Shipped inside the app, in `apps/athena-aegis/ui/vendor/`, each with its
own licence file. `ui/vendor/world-manifest.json` records every file's SHA-256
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

## last30days-skill

- Project: last30days-skill — https://github.com/mvanhorn/last30days-skill
- License: MIT
- Use: the relevance, engagement, scoring and story-clustering maths
  in `apps/athena-aegis/ui/pulse-rank.mjs` (the app's Last 30 days
  view) is ported from its `scripts/lib` at commit
  `d95277f2d684b4004383158cd71772e82dfd5cdb`, with changes listed in
  that file. Athena's research direction (`docs/ATHENA_WORLD.md`)
  also follows it. No other upstream code is included.

    MIT License

    Copyright (c) 2026 Matt Van Horn

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

## three.js

- Project: three.js r188 — https://github.com/mrdoob/three.js
- License: MIT
- Use: the 3D scene of the Last 30 days view. A tree-shaken build is
  vendored at `apps/athena-aegis/ui/vendor/three/three-pulse.min.js`
  (built from `apps/athena-aegis/scripts/three-pulse.entry.mjs`).

    The MIT License

    Copyright © 2010-2026 three.js authors

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in
    all copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
    THE SOFTWARE.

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
