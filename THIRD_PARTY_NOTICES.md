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
- Use: the 3D scenes of the Last 30 days and Night sky views. A tree-shaken build is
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

## astronomy-engine

- Project: Astronomy Engine 2.1.19 — https://github.com/cosinekitty/astronomy
- License: MIT
- Use: Sun, Moon, planet, rise, set and eclipse calculations in the Night sky
  view. A tree-shaken build is vendored at
  `apps/athena-aegis/ui/vendor/sky/astronomy.min.js`.

    MIT License

    Copyright (c) 2019-2023 Don Cross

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

## d3-celestial (star data)

- Project: d3-celestial 0.7.35 — https://github.com/ofrohn/d3-celestial
- License: BSD-3-Clause
- Use: its star catalogue to magnitude 6, star names and constellation figures,
  repacked into `apps/athena-aegis/ui/vendor/sky/sky-data.mjs` by
  `apps/athena-aegis/scripts/build-sky-data.mjs`. None of its code is used.
  The city list in the same file is the public domain IANA tz database.

    Copyright (c) 2015, Olaf Frohn
    All rights reserved.

    Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

    1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

    2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

    3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

    THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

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
