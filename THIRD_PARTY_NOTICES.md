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
- NASA Earth Observatory, Blue Marble (day) and Black Marble (night), in
  `ui/vendor/earth`, tiles by EOX::Maps (https://maps.eox.at).
- NOAA, Global Mosaic of Geostationary Satellite Imagery, December 22, 2026,
  as the cloud picture in `ui/vendor/earth/sky.webp`, and a year of it as the
  cloudless views in `ui/vendor/earth/clear`. The clouds of the hour are read
  from it while World is open. Open data,
  https://registry.opendata.aws/noaa-gmgsi. NOAA does not endorse Athena.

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

Wind comes from the NOAA/NCEP Global Forecast System through NOAA's Open Data
archive on AWS (US government work, public domain). NOAA does not endorse
Athena. The unpacking and drawing code is our own. One forecast piece is kept
in `apps/athena-aegis/tests/fixtures` for the tests.

City positions in `ui/world-cities.mjs` come from GeoNames
(https://www.geonames.org), CC BY 4.0, cut down to large cities and league
cities and rounded. Airport weather comes from NOAA's Aviation Weather Center
(US government work, public domain). League scores come from ESPN's public
scoreboards, which are undocumented and may change; none are shipped, and no
league or team logo is used.

World's undersea cables are OpenStreetMap's ((c) OpenStreetMap contributors,
ODbL 1.0; the file in `ui/vendor/lines` stays under the ODbL) and its gas and
hydrogen pipelines Global Energy Monitor's (CC BY 4.0). Both files were cut
down; how is in `ui/vendor/lines/LICENSE`. Fetched live and not shipped: fires
from NASA FIRMS and travel advice from the US State Department (US government
work), stability scores from the World Bank (CC BY 4.0), and street cameras from
TfL ("Powered by TfL Open Data", TfL's own open data licence), Fintraffic /
digitraffic.fi (CC BY 4.0), Caltrans and Hong Kong's Transport Department
(data.gov.hk).

Air quality and pollen in Right now: Open-Meteo (CC BY 4.0), generated using
Copernicus Atmosphere Monitoring Service information. Neither the European
Commission nor ECMWF is responsible for any use made of it.

World's place cards use Open-Meteo (weather and place search, data CC BY 4.0;
its free service is for non-commercial use) and Wikipedia (text CC BY-SA 4.0,
linked on the card). Close-up pictures: EOxCloudless, https://cloudless.eox.at,
by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 &
2017), CC BY 4.0. Changed: Athena matches their colours to Blue Marble and
leaves the open sea clear. Only the 2016 edition is used: later ones are licensed for
non-commercial use.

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

## Hand tracking (HANDS-1)

Shipped in `apps/athena-aegis/ui/vendor/hands/`, unmodified.
`manifest.json` there records every file's SHA-256 and
`apps/athena-aegis/scripts/vendor-hands.mjs` is the only way they change.

- MediaPipe Tasks Vision 0.10.35 and its Hand Landmarker model,
  https://github.com/google-ai-edge/mediapipe, Apache-2.0, The MediaPipe
  Authors. `LICENSE` and `THIRD_PARTY.txt` in that folder cover it and the
  software built into it. Later versions report usage to Google, so Athena
  stays on this one.
- The idea of steering a three.js scene by hand came from
  https://github.com/collidingScopes/threejs-handtracking-101 (MIT). No code
  was copied.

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
  view, and positions, tilts and spin in the Solar system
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

## Gaia Data Release 3 (Milky Way)

- Source: European Space Agency, mission Gaia, processed by DPAC —
  https://www.cosmos.esa.int/gaia-users/license (free to use with this credit)
- The number of stars in each direction, drawn into
  `apps/athena-aegis/ui/vendor/sky/milky-way.webp` by
  `apps/athena-aegis/scripts/build-milky-way.py`. The colours are Athena's own.

## d3-celestial (star data)

- Project: d3-celestial 0.7.35 — https://github.com/ofrohn/d3-celestial
- License: BSD-3-Clause
- Use: its star catalogue to magnitude 6, star names and constellation figures,
  repacked into `apps/athena-aegis/ui/vendor/sky/sky-data.mjs` and `star-data.mjs` by
  `apps/athena-aegis/scripts/build-sky-data.mjs`. None of its code is used.
  The city list in the same file is the public domain IANA tz database.

    Copyright (c) 2015, Olaf Frohn
    All rights reserved.

    Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

    1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

    2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

    3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

    THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## PDF.js

- Project: https://github.com/mozilla/pdf.js (pdfjs-dist 6.5.438)
- Licence: Apache-2.0. The full text is in `apps/athena-aegis/ui/vendor/pdfjs/LICENSE`.
- Use: `apps/athena-aegis/ui/vendor/pdfjs`, unmodified. It reads the text of PDF files.
  Its `cmaps` folder is from Adobe's cmap-resources (BSD-3-Clause), with the
  notice in `apps/athena-aegis/ui/vendor/pdfjs/cmaps/LICENSE`.
  The PDF pages view also uses these folders of the same package, unmodified, each with its licences beside it:
  `standard_fonts`, the Foxit fonts (BSD-3-Clause, PDFium) and Liberation Sans (SIL Open Font License 1.1), and
  `wasm`, the readers for scanned pictures from OpenJPEG (BSD-2-Clause) and PDFium's JBIG2 (BSD-3-Clause and
  Apache-2.0), built by Mozilla (Apache-2.0).

## Mermaid

- Project: https://github.com/mermaid-js/mermaid (13.0.0)
- Licence: MIT
- Use: `apps/athena-aegis/ui/vendor/mermaid/mermaid.min.js`, a local build of eight diagram types
  that draws the diagrams in Athena's answers.

    The MIT License (MIT)

    Copyright (c) 2014 - 2026 Knut Sveidqvist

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

## Molecule shapes (chemicals, RDKit, Protein Data Bank)

- Projects: https://github.com/CalebBell/chemicals (MIT), https://github.com/rdkit/rdkit (BSD-3-Clause),
  https://www.rcsb.org (Protein Data Bank archive, public domain, CC0 1.0)
- Use: `apps/athena-aegis/ui/vendor/molecules/molecule-data.mjs` and `molecule-shapes.mjs`. Names and structures were read from
  chemicals, and shapes and partial charges were computed with RDKit. No RDKit code is included.
- Use: `apps/athena-aegis/ui/vendor/molecules/proteins` and `protein-data.mjs`, the atoms of Protein Data Bank
  entries 1GZX, 3I40, 1IGT, 1BKV, 1EMA, 1BPY, 1AOI, 1U19, 1LYZ, 1SMD, 1BL8, 6VXX, 2FHA, 5F9R, 3KIN, 1E79 and 1BNA,
  without water and hydrogen, rounded to a hundredth of an angstrom.

    MIT License

    Copyright (C) 2016, 2017, 2018, 2019, 2020, 2021 Caleb Bell <Caleb.Andrew.Bell@gmail.com>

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

## Butterchurn

- Project: https://github.com/jberg/butterchurn (2.6.7)
- Licence: MIT
- Use: `apps/athena-aegis/ui/vendor/butterchurn/butterchurn.min.js` draws the Music view. The build script
  removes its use of `eval`. No preset packs are included; the scenes are Athena's own.

    MIT License

    Copyright (c) 2013-2018 Jordan Berg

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

## math.js

- Project: https://github.com/josdejong/mathjs (15.3.0)
- License: Apache License 2.0. Copyright (C) 2013-2026 Jos de Jong
- Use: `apps/athena-aegis/ui/vendor/mathjs/mathjs.min.js` reads formulas and finds slopes in the Graphs view.
  Only those parts are included, built by `apps/athena-aegis/scripts/mathjs.entry.mjs`.
- The full license, the project's notice, and the MIT licenses of the small libraries inside it are in
  `apps/athena-aegis/ui/vendor/mathjs/LICENSE`: typed-function, tiny-emitter, escape-latex and @babel/runtime.

    typed-function

    The MIT License (MIT)

    Copyright (c) 2014-2024 Jos de Jong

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

    tiny-emitter

    The MIT License (MIT)

    Copyright (c) 2017 Scott Corgan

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

    escape-latex

    Copyright (c) 2012 Dang Mai

    Permission is hereby granted, free of charge, to any person obtaining a copy of
    this software and associated documentation files (the "Software"), to deal in
    the Software without restriction, including without limitation the rights to
    use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
    the Software, and to permit persons to whom the Software is furnished to do so,
    subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
    FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
    COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
    IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
    CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

    @babel/runtime

    MIT License

    Copyright (c) 2014-present Sebastian McKenzie and other contributors

    Permission is hereby granted, free of charge, to any person obtaining
    a copy of this software and associated documentation files (the
    "Software"), to deal in the Software without restriction, including
    without limitation the rights to use, copy, modify, merge, publish,
    distribute, sublicense, and/or sell copies of the Software, and to
    permit persons to whom the Software is furnished to do so, subject to
    the following conditions:

    The above copyright notice and this permission notice shall be
    included in all copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
    EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
    MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
    NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
    LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
    OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
    WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## chess.js

- Project: https://github.com/jhlywa/chess.js (1.4.0)
- License: BSD-2-Clause
- Use: `apps/athena-aegis/ui/vendor/chess/rules.min.js` keeps the rules in the Chess view.

    Copyright (c) 2025, Jeff Hlywa
    All rights reserved.

    Redistribution and use in source and binary forms, with or without
    modification, are permitted provided that the following conditions are met:

    1. Redistributions of source code must retain the above copyright notice,
       this list of conditions and the following disclaimer.
    2. Redistributions in binary form must reproduce the above copyright notice,
       this list of conditions and the following disclaimer in the documentation
       and/or other materials provided with the distribution.

    THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
    AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
    IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
    ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE
    LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
    CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
    SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
    INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
    CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
    ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
    POSSIBILITY OF SUCH DAMAGE.

## PptxGenJS, docx, write-excel-file, JSZip and fflate

- Projects: https://github.com/gitbrent/PptxGenJS (4.0.1), https://github.com/dolanmiu/docx (9.19.0),
  https://gitlab.com/catamphetamine/write-excel-file (4.1.23), https://github.com/Stuk/jszip (3.10.2),
  https://github.com/101arrowz/fflate (0.8.4)
- License: MIT (JSZip is used under its MIT option)
- Use: `apps/athena-aegis/ui/vendor/studio/` writes the PowerPoint, Word and Excel files the Studio saves.
  The full license texts are in `apps/athena-aegis/ui/vendor/studio/LICENSE`. In PptxGenJS one line is
  changed: the list of parts names the one slide master the file has, not one for every slide.

## Lichess puzzle database

- Project: https://database.lichess.org/#puzzles
- License: CC0 1.0 (public domain)
- Use: `apps/athena-aegis/ui/vendor/chess/puzzles.txt` holds 1,499 puzzles from it, picked by
  `apps/athena-aegis/scripts/build-chess-puzzles.py`.

## js-chess-engine

- Project: https://github.com/josefjadrny/js-chess-engine (2.4.6)
- License: MIT
- Use: `apps/athena-aegis/ui/vendor/chess/engine.min.js` finds Athena's moves in the Chess view.

    MIT License

    Copyright (c) 2020 Josef Jadrny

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

## Wakusei Planets (planet pictures)

- Project: @johnmorrisdotca/wakusei-planets 1.4.0, from npm
- Use: the 16 pictures in `apps/athena-aegis/ui/vendor/planets` cover the planets, moons and rings in the Solar system view. Nine sharper ones in its folder `4k` add fine detail from public domain mosaics of the U.S. Geological Survey's Astrogeology Science Center.
- Also: the small round pictures in `apps/athena-aegis/ui/assets/worlds`, shown beside answers in the chat, are drawn from these maps with `release/abilities/worlds.py` and keep their terms.
- License: package MIT, Copyright (c) 2026 John Morris. Pictures by their makers: Solar System Scope, Shady Tex and Nestaeric under CC BY 4.0; the rest from NASA and its partners, public domain. The full list, with links and what was changed, is in `apps/athena-aegis/ui/vendor/planets/LICENSE`, and the view names the maker of each picture.

## Spark

- Project: Spark 2.4.0 — https://github.com/sparkjsdev/spark
- License: MIT, Copyright (c) 2025 World Labs Technologies, Inc.
- Use: draws 3D Gaussian splats in the Real places view. Built with three.js
  r188 (MIT) into `apps/athena-aegis/ui/vendor/spark` by
  `apps/athena-aegis/scripts/build-spark.mjs`; full texts are in the LICENSE there.

## Captured places

- Project: three scenes from https://huggingface.co/datasets/loopce/gaussiansplats
- License: CC BY 4.0, by loopce
- Use: the places in the Real places view, in `apps/athena-aegis/ui/vendor/places`.
  The LICENSE there says which scenes and what was changed.

## BodyParts3D and Human Atlas (the human body)

- Project: BodyParts3D 4.0, © The Database Center for Life Science, as prepared
  by Human Atlas and packed as @dagno/anatomy-model 0.1.2, from npm
- License: CC BY 4.0
- Use: the shapes in the Human body view, in `apps/athena-aegis/ui/vendor/body`,
  made by `apps/athena-aegis/scripts/build-body.mjs`. The LICENSE there says
  what was changed, and the view shows the credit.

## WebGL Fluid Simulation

- Project: https://github.com/PavelDoGreat/WebGL-Fluid-Simulation, by way of npm webgl-fluid 0.4.0
- License: MIT, Copyright (c) 2017 Pavel Dobryakov, Copyright (c) 2020-present Cloyd Lau
- Use: `apps/athena-aegis/ui/water-sim.mjs`, the water in the Living water view, is
  a port of its steps. The full text is in `apps/athena-aegis/ui/vendor/fluid/LICENSE`.

## cannon-es

- Project: https://github.com/pmndrs/cannon-es, npm cannon-es 0.20.0
- License: MIT, Copyright (c) 2015 cannon.js Authors
- Use: the falling pieces in the Physics playground. Built from
  `apps/athena-aegis/scripts/cannon.entry.mjs` into
  `apps/athena-aegis/ui/vendor/cannon/`, with the full licence text beside it.
  The worlds below the plate are the pictures listed for the Solar system view.

## Simple English Wikipedia (optional download, OFFLINE-1)

- Project: https://simple.wikipedia.org, in the text form Wikimedia publishes at
  https://huggingface.co/datasets/wikimedia/wikipedia (20231101.simple)
- License: Creative Commons Attribution-ShareAlike 3.0 and GFDL, by the Wikipedia
  contributors
- Use: the Wikipedia view and the `wikipedia` tool. It is not part of the app: the
  owner's own press downloads it from the address above. The view names the source
  under every article.

## English Wikipedia, in full (optional download, WIKI-FULL-1)

- Project: https://en.wikipedia.org, in the structured form Wikimedia publishes at
  https://huggingface.co/datasets/wikimedia/structured-wikipedia (enwiki, uploaded
  December 2026, articles as of May 2026)
- License: Creative Commons Attribution-ShareAlike 4.0, by the Wikipedia contributors
- Use: the same view and tool, on a PC. It is not part of the app: the owner's own
  press downloads it from the address above. The view names the source under every
  article.

## Tantivy and Apache Parquet for Rust

- Projects: https://github.com/quickwit-oss/tantivy (MIT) and
  https://github.com/apache/arrow-rs (Apache-2.0)
- Use: building and searching the index of that Wikipedia, and reading its file,
  in `apps/athena-aegis/src-tauri/src/encyclopedia.rs`.

## MapLibre GL JS, Protomaps Basemaps and Noto Sans glyphs (Maps view)

- Projects: https://github.com/maplibre/maplibre-gl-js (6.23.1, BSD-3-Clause),
  https://github.com/protomaps/basemaps (5.7.2, BSD-3-Clause) and
  https://github.com/protomaps/basemaps-assets: Noto Sans glyphs (SIL Open Font
  License 1.1) and icons derived from Mapzen's tangrams/icons (MIT)
- Use: unchanged files in `apps/athena-aegis/ui/vendor/streets/` draw the Maps view
  (only the source-map comments were removed). The licenses are beside them.

## OpenStreetMap (street maps on the device)

- Data: (c) OpenStreetMap contributors, https://www.openstreetmap.org/copyright,
  Open Database License 1.0, as built by Protomaps
  (https://docs.protomaps.com/basemaps/downloads), which also uses Natural Earth
  (public domain) and land cover derived from ESA WorldCover (CC BY 4.0)
- Use: not included. The owner's own press downloads an area. The view shows the
  credit whenever a map is on the screen.

## Whisper base.en (speech recognition, ATHENA-HEARS-1)

- Project: Whisper, by OpenAI (https://github.com/openai/whisper)
- License: MIT
- Use: the exact int8 ONNX files pinned in
  `apps/athena-aegis/src-tauri/voice/hearing.json`, as exported by the
  sherpa-onnx project. The files are not in this repository. A package that
  includes them must also include the MIT license text and OpenAI's
  copyright notice.

## Parakeet TDT 0.6B v2 (sharper hearing on a PC, BETTER-EAR-1)

- Project: parakeet-tdt-0.6b-v2, by NVIDIA
  (https://huggingface.co/nvidia/parakeet-tdt-0.6b-v2)
- License: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)
- Changed: turned into int8 ONNX files by the sherpa-onnx project. Athena uses
  those files as they are.
- Use: hearing English on a PC, when the owner gets it under Downloads. The
  files are not in this repository or in the installer. The owner downloads
  them from the addresses pinned in `apps/athena-aegis/src-tauri/packs.json`.

## Whisper small (other languages, TRANSLATE-1)

- Project: Whisper, by OpenAI (https://github.com/openai/whisper)
- License: MIT
- Use: hearing the 15 languages of the translator. The int8 ONNX files, as
  exported by the sherpa-onnx project, are not in this repository. The owner
  downloads them from the addresses pinned in
  `apps/athena-aegis/src-tauri/packs.json`. A package that includes them must
  also include the MIT license text and OpenAI's copyright notice.

## stable-diffusion.cpp, FLUX.2 klein 4B and Qwen3 4B (pictures)

- Projects: https://github.com/leejet/stable-diffusion.cpp (release
  master-920-2f88688), https://huggingface.co/black-forest-labs/FLUX.2-klein-4B,
  https://huggingface.co/Qwen/Qwen3-4B
- Licenses: MIT (program), Apache-2.0 (both models)
- Use: painting pictures on the PC. None of these files are in this repository
  or in the installer. The owner downloads them from the addresses pinned in
  `apps/athena-aegis/src-tauri/packs.json`; the program's archive carries its
  own license texts.

## FastWan2.2 TI2V 5B, Wan2.2 VAE and UMT5-XXL (videos)

- Projects: https://huggingface.co/FastVideo/FastWan2.2-TI2V-5B-FullAttn-Diffusers
  (as GGUF from https://huggingface.co/Green-Sky/FastWan2.2-TI2V-5B-FullAttn-GGUF),
  https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B (its VAE as packed by
  https://huggingface.co/QuantStack/Wan2.2-TI2V-5B-GGUF),
  https://huggingface.co/google/umt5-xxl (as GGUF from
  https://huggingface.co/city96/umt5-xxl-encoder-gguf)
- License: Apache-2.0, all of them. They run in stable-diffusion.cpp, see above.
- Use: making short videos on the PC. None of these files are in this repository
  or in the installer. The owner downloads them from the addresses pinned in
  `apps/athena-aegis/src-tauri/packs.json`.

## Blender 5.3.1 (3D scenes)

- Project: https://www.blender.org (download.blender.org, Windows x64 archive)
- License: GPL-3.0-or-later (the program as distributed); its source is at
  https://projects.blender.org/blender/blender
- Use: building, drawing and filming 3D scenes on the PC. Blender is not in
  this repository or in the installer, and no code of Athena is linked to it.
  The owner downloads it, unchanged, from Blender's own server at the address
  pinned in `apps/athena-aegis/src-tauri/packs.json`, or already has it. It runs
  as a program of its own; the archive carries its license texts.
- `src-tauri/blender/scene.py`, the script Athena hands to it, is Athena's own
  work under Apache-2.0, which the GPL version 3 accepts. What Blender makes
  belongs to the person who made it.

## FFmpeg 9.0 (editing video and sound)

- Project: https://ffmpeg.org; Windows build by the FFmpeg-Builds project,
  https://github.com/FFmpeg-Builds/FFmpeg-Builds (`win64-lgpl`)
- License: LGPL-3.0-or-later for this build, which leaves out the GPL parts. Its
  text is in the archive. Source: https://github.com/FFmpeg/FFmpeg at the commit
  in the file's name (7adfbe40dc); the build scripts are in the project above.
- Use: cutting, joining and mixing the owner's videos on the PC. FFmpeg is not in
  this repository or in the installer, and no code of Athena is linked to it. The
  owner downloads it, unchanged, from the address pinned in
  `apps/athena-aegis/src-tauri/packs.json`. It runs as a program of its own.

## Wake word model (HANDS-FREE-1)

- Project: sherpa-onnx keyword spotting models, by the k2-fsa / Next-gen Kaldi
  authors (https://github.com/k2-fsa/sherpa-onnx, release `kws-models`)
- License: Apache-2.0, the license of the project that publishes them. The
  archive itself carries no separate license file.
- Use: the unmodified int8 encoder and joiner, decoder and token list of
  `sherpa-onnx-kws-zipformer-zh-en-3M-2025-12-20` (chunk 16), renamed, in
  `apps/athena-aegis/src-tauri/voice/wake/`. The two word lists there are ours.

## all-MiniLM-L6-v2 and candle (recall by meaning, ATHENA-MEANING-1)

- Model: all-MiniLM-L6-v2, by the sentence-transformers project
  (https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2)
- License: Apache-2.0
- Use: the exact files pinned in
  `apps/athena-aegis/src-tauri/meaning/model.json`, unchanged. The files are
  not in this repository. A package that includes them must also include the
  Apache-2.0 license text.
- Libraries: candle and tokenizers, by Hugging Face, compiled into the app.
  candle is MIT or Apache-2.0; tokenizers is Apache-2.0.

## Memory sharing (MEMORY-SHARE-1)

Rust libraries compiled into the app, unmodified:

- snow 0.10, https://github.com/mcginty/snow, Apache-2.0 or MIT: the Noise
  protocol. No formal security audit.
- pbkdf2 0.12, https://github.com/RustCrypto/password-hashes, MIT or
  Apache-2.0.
- if-addrs 0.13, https://github.com/messense/if-addrs, MIT or BSD-3-Clause.
- getrandom 0.3, https://github.com/rust-random/getrandom, MIT or
  Apache-2.0.

## llama.cpp and its libraries (Windows installer, INSTALL-1)

The small Windows installer carries the official llama.cpp b13636 Vulkan build
(https://github.com/ggml-org/llama.cpp), unchanged and pinned file by file in
`apps/athena-aegis/src-tauri/runtime.json`. Its OpenMP library carries its own
license beside it, `runtime/LICENSE-LLVM-OpenMP`. `msvcp140.dll`,
`vcruntime140.dll` and `vcruntime140_1.dll` are Microsoft's Visual C++ runtime,
unchanged and signed by Microsoft, redistributed under the Visual Studio
license terms for distributable code.

```
MIT License

Copyright (c) 2023-2026 The ggml authors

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
```

## Bundled components

Third-party tools, models, fonts, and libraries bundled with Athena
are inventoried with their licenses in `docs/BUNDLE_AUDIT.md` and
`docs/BUNDLING.md`. Models are swappable registry entries and keep
the licenses recorded in `athena/models.json`.

## Pyodide and Python

- Projects: https://github.com/pyodide/pyodide (314.0.8) and https://github.com/python/cpython (3.14.2)
- Licenses: Mozilla Public License 2.0 (Pyodide); Python Software Foundation License Version 2 (Python).
- Use: `apps/athena-aegis/ui/vendor/pyodide` runs Python scripts in the Workshop's sandbox.
- The files are from the npm package `pyodide@314.0.8`. Two are changed: the list of extra packages in
  `pyodide-lock.json` is emptied, because none are included, and the source map comment in `pyodide.mjs` is removed.
  The source code is at https://github.com/pyodide/pyodide/tree/314.0.8.
- Full licenses: `apps/athena-aegis/ui/vendor/pyodide/LICENSE`.

## Whiteboard (DRAW-1): Rough.js, perfect-freehand, Quick, Draw! and Caveat

- Rough.js 4.6.6, https://github.com/rough-stuff/rough, MIT: hand-drawn lines and shapes.
- perfect-freehand 1.2.3, https://github.com/steveruizok/perfect-freehand, MIT: the pen's stroke.
- The Quick, Draw! Dataset, https://github.com/googlecreativelab/quickdraw-dataset, made available by
  Google, Inc. under Creative Commons Attribution 4.0: 321 drawings, one for each thing, with points
  rounded and thinned as in Google's simplified files.
- Caveat, https://github.com/googlefonts/caveat, SIL Open Font License 1.1: a Latin and Cyrillic subset.
- Files: `apps/athena-aegis/ui/vendor/board/` with both MIT licences, and
  `apps/athena-aegis/ui/assets/fonts/` with the font's licence.

## Instruments (PLAY-1): recordings and Google Magenta's music models

- Piano: Salamander Grand Piano V3 by Alexander Holm, https://archive.org/details/SalamanderGrandPianoV3,
  Creative Commons Attribution 3.0, from the npm package `@audio-samples/piano-mp3-velocity8` 1.0.5.
- Harp, guitar, xylophone, flute and cello: tonejs-instruments by Nicholaus Brosowsky and its sources,
  https://github.com/nbrosowsky/tonejs-instruments, Creative Commons Attribution 3.0, from the npm packages
  `tonejs-instrument-*-mp3` 1.1.
- Changes: shortened, faded out and saved as Opus by `apps/athena-aegis/scripts/build-instruments.py`.
- Magenta's `basic_rnn` melody model and Piano Genie: https://github.com/magenta/magenta-js, Apache License 2.0.
  The weights are the ones Google publishes for that library, packed to 8 bits by
  `apps/athena-aegis/scripts/build-melody.py`. `ui/instrument-minds.mjs` runs them.
- Files: `apps/athena-aegis/ui/assets/instruments/`.

## ical.js 2.2.1 (calendar files, CALENDAR-1)

- Source: https://github.com/kewisch/ical.js, npm package `ical.js`
- Licence: Mozilla Public License 2.0, in `apps/athena-aegis/ui/vendor/ical/LICENSE`
- Use: reading and writing calendar files, repeats and time zones. The
  distributed `dist/ical.min.js`, unchanged. Its source is at the address above.

## async-imap, lettre and mail-parser (email, MAIL-1)

- Sources: https://github.com/async-email/async-imap (MIT or Apache-2.0),
  https://github.com/lettre/lettre (MIT),
  https://github.com/stalwartlabs/mail-parser (Apache-2.0 or MIT)
- Use: Rust libraries compiled into the app for reading mail, sending it, and
  taking a letter apart.

## Real-ESRGAN (a tool, not included)

- Source: https://github.com/xinntao/Real-ESRGAN (BSD-3-Clause)
- Use: `apps/athena-aegis/release/derive_athena_face.py` ran it once on Athena's
  own artwork to make `ui/assets/goddess/athena-face.webp`, a finer picture of
  her head. Neither the model nor its code is part of the app.

## CMU Pronouncing Dictionary (names Athena can say, NAMES-1)

- Source: https://github.com/cmusphinx/cmudict (BSD-2-Clause)
- Use: `apps/athena-aegis/scripts/build-pronunciation.py` turned its entries into
  the signs Athena's voice uses, in `apps/athena-aegis/src-tauri/voice/names.txt.gz`.
  `letters.bin.gz` beside it was learned from those and from the English
  dictionaries that come with the Kokoro voice (Apache-2.0). Both are compiled
  into the app.
- Licence, also in `apps/athena-aegis/src-tauri/voice/LICENSE.cmudict`:

  Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

  Redistribution and use in source and binary forms, with or without
  modification, are permitted provided that the following conditions
  are met:

  1. Redistributions of source code must retain the above copyright
     notice, this list of conditions and the following disclaimer.
     The contents of this file are deemed to be source code.

  2. Redistributions in binary form must reproduce the above copyright
     notice, this list of conditions and the following disclaimer in
     the documentation and/or other materials provided with the
     distribution.

  This work was supported in part by funding from the Defense Advanced
  Research Projects Agency, the Office of Naval Research and the National
  Science Foundation of the United States of America, and by member
  companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
  the contributions of many volunteers to the expansion and improvement of
  this dictionary.

  THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
  ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
  THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
  PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
  NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
  SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
  LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
  DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
  THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
  (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
  OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## KaTeX 0.19.1 (formulas in her answers, ANSWER-LOOK-1)

- Source: https://github.com/KaTeX/KaTeX, npm package `katex`
- Licence: MIT, Copyright (c) 2013-2020 Khan Academy and other contributors, in `apps/athena-aegis/ui/vendor/katex/LICENSE`.
  The KaTeX fonts in `fonts/` are part of the package and under the same licence. Its chemistry part, mhchem, is by
  Martin Hensel and is distributed with KaTeX.
- Changes: bundled by `apps/athena-aegis/scripts/katex.entry.mjs`; the style sheet names only the .woff2 fonts.

## highlight.js 11.13.0 (coloured code in her answers, ANSWER-LOOK-1)

- Source: https://github.com/highlightjs/highlight.js, npm package `@highlightjs/cdn-assets`
- Licence: BSD 3-Clause, Copyright (c) 2006, Ivan Sagalaev, in `apps/athena-aegis/ui/vendor/highlight/LICENSE`
- Use: `es/highlight.min.js` with its 36 common languages, unchanged.

## pdf-lib, Cantoo's maintained version, 2.11.1 (the PDF pages view, PDF-PAGES-1)

- Source: https://github.com/cantoo-scribe/pdf-lib, npm package `@cantoo/pdf-lib`, a continuation of https://github.com/Hopding/pdf-lib
- Licence: MIT, Copyright (c) 2019 Andrew Dillon, in `apps/athena-aegis/ui/vendor/pdf-lib/LICENSE`, with the licences of
  what is built into the file: culori, fflate, html-entities and node-html-better-parser (MIT) and tslib (0BSD).
- Use: `dist/pdf-lib.esm.min.js`, unchanged, as `pdf-lib.min.mjs`. SHA-256
  `ac197f002ca7b6f7789334be108ee13a97928b561eafa774d303d43bb7dd7fd1`. Package integrity on npm:
  `sha512-lYuRJFfXgoP8WVE8HYSeoLfDcnSXmjMLmdZS7YvmYHngbcZfiqDOruHrZBqjYizkrNa4ad1yW4WCrPYyb26T3Q==`.

## EFF's long word list (passwords made of words, STRONG-PASSWORD-1)

- Source: https://www.eff.org/dice, `eff_large_wordlist.txt`, by Joseph Bonneau for the Electronic Frontier Foundation,
  taken from the PyPI package `diceware` 1.0.1 (SHA-256 of that file
  `addd35536511597a02fa0a9ff1e5284677b8883b83e986e43f15a3db996b903e`). None of the package's code is used.
- Licence: Creative Commons Attribution 3.0 United States (https://creativecommons.org/licenses/by/3.0/us/).
- Use: all 7,776 words, without the dice numbers, in `apps/athena-aegis/ui/password-words.mjs`. EFF does not endorse Athena.

## Open English WordNet 2026 (the Dictionary, DICTIONARY-1)

- Source: https://github.com/globalwordnet/english-wordnet, tag `2026-edition` (commit
  `31eff7383c1e4e23e795047ee6ffa5299cc21155`). SHA-256 of GitHub's source archive of that tag:
  `de26452740b1440d55f095a5a2909aec96dd068caf0445328ad7a23b3c451ae5`.
- Licence: Creative Commons Attribution 4.0 International, by the Open English WordNet team. Derived from Princeton
  WordNet, Copyright 2011 by Princeton University, under the WordNet License. Both texts are in
  `apps/athena-aegis/ui/vendor/wordnet/LICENSE.txt`. Neither endorses Athena.
- Use: the words, meanings, examples, sounds and links between words, changed in form: cut into 515 small files by
  `apps/athena-aegis/release/build_dictionary.py`. Proper names are left out, and so are links from other words to
  those marked as obscene or as ethnic slurs. None of the project's code is used.

## The CMU Pronouncing Dictionary (rhymes and syllables in the Dictionary, WORDS-MORE-1)

- Source: https://github.com/cmusphinx/cmudict, `cmudict.dict` as in version 1.1.3 of its Python package. SHA-256
  `81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22`.
- Licence: a two-clause BSD licence, Copyright (C) 1993-2015 Carnegie Mellon University. The text is in
  `apps/athena-aegis/ui/vendor/cmudict/LICENSE.txt`. The Python package's own code (GPL) is not used.
- Use: the sounds of the 53,748 words the Dictionary knows, changed in form and packed into one file of about 0.55 MB
  by `apps/athena-aegis/release/build_sounds.mjs`. About 90 words were written or corrected for Athena; that file lists them.

## MagicTouch (cutting things out of photos, CUT-OUT-1)

- MediaPipe's MagicTouch interactive segmenter, float32 version 1, by Google (Valentin Bazarevsky, Ben Hahn),
  https://github.com/google-ai-edge/mediapipe. Apache-2.0, as its model card says. 6.2 MB, unmodified, from
  https://storage.googleapis.com/mediapipe-models/interactive_segmenter/magic_touch/float32/1/magic_touch.tflite
  SHA-256 `e24338a717c1b7ad8d159666677ef400babb7f33b8ad60c4d96db4ecf694cd25`.
- Shipped in `apps/athena-aegis/ui/vendor/cutout/` with its `LICENSE` and `manifest.json`;
  `apps/athena-aegis/scripts/vendor-cutout.mjs` is the only way they change. It runs in the MediaPipe Tasks Vision
  0.10.35 listed under Hand tracking.

## BlazeFace (hiding faces in photos, HIDE-FACES-1)

- MediaPipe's BlazeFace full-range face detector, float16 version 1, by Google (Valentin Bazarevsky, Yury Kartynnik),
  https://github.com/google-ai-edge/mediapipe. Apache-2.0, as its model card says. 1.1 MB, unmodified, from
  https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_full_range/float16/1/blaze_face_full_range.tflite
  SHA-256 `3698b18f063835bc609069ef052228fbe86d9c9a6dc8dcb7c7c2d69aed2b181b`.
- Shipped in `apps/athena-aegis/ui/vendor/faces/` with its `LICENSE` and `manifest.json`;
  `apps/athena-aegis/scripts/vendor-faces.mjs` is the only way they change. It runs in the MediaPipe Tasks Vision
  0.10.35 listed under Hand tracking. It finds where a face is and never says whose.

## Pose Landmarker (counting repetitions, REP-COUNT-1)

- MediaPipe's Pose Landmarker lite (BlazePose GHUM 3D), float16 version 1, by Google,
  https://github.com/google-ai-edge/mediapipe. Apache-2.0, as its model card says. 5.8 MB, unmodified, from
  https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task
  SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`.
- Shipped in `apps/athena-aegis/ui/vendor/pose/` with its `LICENSE` and `manifest.json`;
  `apps/athena-aegis/scripts/vendor-pose.mjs` is the only way they change. It runs in the MediaPipe Tasks Vision
  0.10.35 listed under Hand tracking.

## zxing-wasm and zxing-cpp (reading QR codes and barcodes, READ-CODE-1)

- zxing-wasm 3.1.9, https://github.com/Sec-ant/zxing-wasm, npm `zxing-wasm`. MIT, Copyright (c) 2023 Ze-Zheng Wu.
  It is zxing-cpp, https://github.com/zxing-cpp/zxing-cpp (commit `16f1d281f280700abb73ea14b16f6af197a98a09`),
  built for the web. Apache-2.0, by the ZXing and zxing-cpp authors.
- The reading half only, unmodified, about 1 MB, in `apps/athena-aegis/ui/vendor/zxing/` with both licences and
  `manifest.json` (SHA-256 of every file); `apps/athena-aegis/scripts/vendor-zxing.mjs` checks npm's own SHA-512
  and is the only way they change. Its built-in download address is never used.

## scanic (finding and straightening a photographed page, SCAN-PAPER-1)

- scanic 2.0.0, https://github.com/marquaye/scanic, npm `scanic`. MIT, Copyright (c) 2025 marquaye.
- One unmodified file of 152 KB with its WebAssembly inside, in `apps/athena-aegis/ui/vendor/scanic/` with its
  licence and `manifest.json` (SHA-256 of both); `apps/athena-aegis/scripts/vendor-scanic.mjs` checks npm's own
  SHA-512 and is the only way they change.
- Its optional trained detector (npm `scanic-ml`) is NOT included: the pictures it was trained on are published
  under a licence named only "other". Do not add it.

## abcjs, and the scores of the Open Hymnal Project (the Sheet music page, SHEET-MUSIC-1)

- abcjs 6.7.3, https://github.com/paulrosen/abcjs, npm `abcjs`. MIT, Copyright (c) 2009-2026 Paul Rosen and Gregory Dyke.
- One unmodified file of 513 KB in `apps/athena-aegis/ui/vendor/abcjs/` with its licence and `manifest.json` (SHA-256 of
  both); `apps/athena-aegis/scripts/vendor-abcjs.mjs` checks npm's own SHA-512 and is the only way they change. Its own
  player, which would load recordings from another site, is never started.
- 67 hymns and carols in `apps/athena-aegis/ui/assets/songbook/hymns.abc`: Open Hymnal Project, http://openhymnal.org,
  each marked "copyright: public domain" by the project. Taken from the copy at
  https://huggingface.co/datasets/noahtye/openhymnal, revision `860c019a313f4ac34339ec780e6aa21a6fcfbb25`;
  `apps/athena-aegis/scripts/build-songbook.mjs` checks the file and says what was left out. The writers of words and
  music stand beside each song.

## Topola, with parts of D3 (the Family tree page, FAMILY-TREE-1)

- Topola 4.4.1, https://github.com/PeWu/topola, npm `topola`. Apache-2.0, Przemek Wiech. It decides where everybody in a
  family tree stands, and reads GEDCOM files. Its own looks are left out.
- In the same file: d3-selection 3.0.1, d3-transition 3.0.2, d3-interpolate 3.0.2, d3-timer 3.0.2, d3-dispatch 3.0.2,
  d3-color 3.1.1 (ISC, Copyright 2010-2026 Mike Bostock) and d3-ease 3.0.2 (BSD-3-Clause, also Copyright 2001 Robert
  Penner), https://github.com/d3.
- One bundled file of 140 KB in `apps/athena-aegis/ui/vendor/topola/` with the licences and `manifest.json` (SHA-256 of
  both); `apps/athena-aegis/scripts/build-topola.mjs` checks npm's own SHA-512 and is the only way they change.

## Blockly (the Coding blocks page, CODE-BLOCKS-1)

- Blockly 13.5.1, https://github.com/RaspberryPiFoundation/blockly, npm `blockly`. Apache-2.0, Copyright Google LLC and
  Raspberry Pi Foundation. It draws the blocks, snaps them together and lets the keyboard move them.
- Unmodified files, 1.1 MB, in `apps/athena-aegis/ui/vendor/blockly/`: the core, its words in six languages, the small
  pictures it draws with, the licence and `manifest.json` (SHA-256 of each); `apps/athena-aegis/scripts/vendor-blockly.mjs`
  checks npm's own SHA-512 and is the only way they change. Its sounds, its own blocks and its code generators are left out,
  and its pictures are read from this folder, not from its maker's server.

## ts-fsrs, with srs-kit (the Flash cards page, FLASH-CARDS-1)

- ts-fsrs 6.0.1, https://github.com/open-spaced-repetition/ts-fsrs, npm `ts-fsrs`. MIT, Copyright (c) 2026 Open Spaced
  Repetition. It works out the day each card comes back (the FSRS-7 method).
- In the same file: @open-spaced-repetition/srs-kit 1.0.1, from the same project. BSD-3-Clause, Copyright (c) 2026 Open
  Spaced Repetition contributors.
- One bundled file of 62 KB in `apps/athena-aegis/ui/vendor/fsrs/` with both licences and `manifest.json` (SHA-256 of
  both files); `apps/athena-aegis/scripts/build-fsrs.mjs` checks npm's own SHA-512 and is the only way they change.

## DOCX Editor (the Writer page, WRITER-1)

- DOCX Editor core 2.46.0, copyright 2026 Eigenpal, Inc., Apache-2.0. It shows and changes Word files.
- Source: https://github.com/eigenpal/docx-editor, npm `@docx-editor.dev/core@2.46.0`, integrity in `apps/athena-aegis/scripts/build-docxedit.mjs`. The project's Pro, PDF, telemetry and editor-api packages have another licence and are not used.
- Changed when it is bundled: pictures are shown as data addresses instead of blob addresses, and a link is handed to the app instead of opening a window. Each script says so at its top.
- Bundled with it: `@docx-editor.dev/i18n` and `emf-converter` (Apache-2.0); `@nodable/entities`, `anynum`, `bidi-js`, `fast-xml-builder`, `fast-xml-parser`, `fflate`, `is-unsafe`, `path-expression-matcher`, `strnum`, `utif2` and `xml-naming` (MIT); `pako` (MIT and Zlib). Their licences are in `ui/vendor/docxedit/LICENSE`.
- `ui/vendor/docxedit/`: 6.9 MB, each file pinned by SHA-256 in `manifest.json`. It loads when a document is first opened and reports nothing to anybody.

## LocalSend (the Send files page, NEAR-SHARE-1)

- LocalSend 1.19.1, https://github.com/localsend/localsend, Apache-2.0, copyright 2022-2026 Tien Do Nam and the LocalSend contributors. Its Rust crate `localsend` (`packages/core`) finds devices on the own Wi-Fi and sends and receives files.
- Compiled into the app unmodified, from commit `e81861cbb444a423a86262b2731c917ba7ed2eaf`, which `apps/athena-aegis/src-tauri/Cargo.toml` names. Only its `discovery` feature is used, not its WebRTC part or its servers.
- New Rust libraries that come with it, each MIT, Apache-2.0 or both: `asn1-rs`, `der-parser`, `oid-registry`, `rusticata-macros`, `x509-parser`, `rcgen`, `yasna`, `pem`, `rsa`, `num-bigint-dig`, `pkcs1`, `pkcs8`, `spki`, `der`, `sha1`, `spin`, `data-encoding`, `tungstenite`, `tokio-stream`, `tracing-subscriber` and its parts. `ed25519-dalek` is BSD-3-Clause; `if-addrs` is MIT or BSD-3-Clause.
- The `rsa` library has an open advisory about timing (RUSTSEC-2023-0071). Here it only makes the key of a certificate; `ring` does the signing.
- LocalSend's name says which app this works with. Athena is not made or endorsed by LocalSend.

## Tone.js (the Beat maker page, BEAT-MAKER-1)

- Tone.js 15.1.22, MIT, copyright (c) 2014-2020 Yotam Mann. It makes the drums, the bass, the chords and the tune on the device, for the speaker and for the sound file. No recordings are used.
- Source: https://github.com/Tonejs/Tone.js, npm `tone@15.1.22`, integrity in `apps/athena-aegis/scripts/build-tone.mjs`.
- Built into it: standardized-audio-context 25.3.77 and automation-events 7.1.19 (MIT, Christoph Guttandin), tslib 2.9.1 (0BSD, Microsoft Corporation), helpers of @babel/runtime 7.29.20 (MIT, Sebastian McKenzie and other contributors).
- `ui/vendor/tone/`: only the parts in use, unmodified, one bundled file of 248 KB, pinned by SHA-256 in `manifest.json`, all licences beside it. It loads when something is first played, and is given no address to fetch from.

## Konva (the Posters and flyers page, POSTER-1)

- Konva 10.14.0, MIT. Original work Copyright (C) 2011 - 2013 by Eric Rowell (KineticJS), modified work Copyright (C) 2014 - present by Anton Lavrenov (Konva). It moves, resizes and turns what lies on a poster.
- Source: https://github.com/konvajs/konva, npm `konva@10.14.0`, integrity in `apps/athena-aegis/scripts/build-konva.mjs`.
- `ui/vendor/konva/`: its core and the handles only, one bundled file of 136 KB, pinned by SHA-256 in `manifest.json`, the licence beside it. It loads when the page is first opened, needs nothing else and fetches nothing.

## wavesurfer.js (the Voice recorder page, VOICE-NOTES-1)

- wavesurfer.js 8.1.6 with its Regions plugin, copyright (c) 2012-2023 katspaugh and contributors, BSD-3-Clause. It draws a recording and the parts of it that are marked or cut.
- Source: https://github.com/katspaugh/wavesurfer.js, taken from the npm registry as published (`wavesurfer.js@8.1.6`, integrity in `apps/athena-aegis/scripts/vendor-wavesurfer.mjs`).
- `ui/vendor/wavesurfer/`: 79 KB, each file pinned by SHA-256 in `manifest.json`, the licence beside it. It loads when a recording is first opened. It is given sound from this device only and fetches nothing.

## Signalsmith Stretch (Practice a song, SLOW-SONG-1)

- Signalsmith Stretch 1.3.2, copyright (c) 2022 Geraint Luff / Signalsmith Audio Ltd., MIT. It changes the speed and the pitch of a song apart from each other.
- Source: https://github.com/Signalsmith-Audio/signalsmith-stretch at commit `222093b4cc13ddb4d07c826bc3c1559326091731`, `signalsmith-stretch@1.3.2` from the npm registry, integrity in `apps/athena-aegis/scripts/vendor-stretch.mjs`. Only the WebAssembly program is taken from that package.
- `ui/vendor/stretch/`: 64 KB, each file pinned by SHA-256 in `manifest.json`, the licence beside it. It loads with the first song, in a worker that can reach the app's own files only.

## RNNoise (taking the noise out of a recording, CLEAN-SOUND-1)

- RNNoise with its own model, copyright (c) 2007-2017, 2024 Jean-Marc Valin, (c) 2023 Amazon, (c) 2017 Mozilla, (c) 2005-2017 Xiph.Org Foundation, (c) 2003-2004 Mark Borgerding, BSD-3-Clause. It removes noise from speech.
- Source: https://github.com/xiph/rnnoise at commit `70f1d256acd4b34a572f999a05c87bf00b67730d`, built for the web by Shiguredo Inc. without a change (https://github.com/shiguredo/rnnoise-wasm, Apache-2.0, `@shiguredo/rnnoise-wasm@2025.1.5` from the npm registry, integrity in `apps/athena-aegis/scripts/vendor-rnnoise.mjs`). Only the WebAssembly program is taken from that package.
- Its makers say the model was trained only on the publicly available data they list: speech from OpenSLR (named in `datasets.txt` of the project) and noise recordings published by Xiph.Org. None of that data is in Athena.
- `ui/vendor/rnnoise/`: 3.6 MB, each file pinned by SHA-256 in `manifest.json`, both licences beside it. It loads when somebody asks for the noise to be taken out, in a worker that can reach the app's own files only.

## IronCalc (the Spreadsheets page, SPREADSHEET-1)

- IronCalc 0.10.0, https://github.com/ironcalc/IronCalc, npm `@ironcalc/wasm-xlsx`. MIT or Apache-2.0, used here under
  MIT: Copyright 2023 EqualTo GmbH, 2023 - Present IronCalc contributors, 2026 - Present IronCalc GmbH. 2.5 MB of
  WebAssembly, unmodified, SHA-256 `994ba2987912291934b70e687336c32bbaf78dbbb4764070f05a22f2baf229d0`.
- Shipped in `apps/athena-aegis/ui/vendor/ironcalc/` with both licences, the notices of the Rust libraries built into it
  (`THIRD-PARTY-NOTICES.md`) and `manifest.json`; `apps/athena-aegis/scripts/vendor-ironcalc.mjs` is the only way they
  change. It reads and writes the files and works out the formulas on the device, and goes to no server.

## TradingView Lightweight Charts

- Project: https://github.com/tradingview/lightweight-charts, npm lightweight-charts 5.4.0
- License: Apache-2.0
- Notice: TradingView Lightweight Charts™, Copyright (c) 2026 TradingView, Inc.
  https://www.tradingview.com/. It includes parts of tslib, (c) Microsoft
  Corporation, BSD Zero Clause License.
- Use: draws the chart in the Markets view. The standalone production file is
  unchanged in `apps/athena-aegis/ui/vendor/lightweight-charts/`, with the licence
  beside it. "Charts by TradingView" under the chart opens their site.

## The lists of free books (the Library, LIBRARY-1)

- Project Gutenberg's catalog, https://www.gutenberg.org/ebooks/offline_catalogs, taken 2026-12-24: public domain.
- The records of the Open Textbook Library, https://open.umn.edu/opentextbooks, taken 2026-12-24: CC0 1.0.
- Use: numbers, titles, writers, languages and subjects, in `apps/athena-aegis/ui/vendor/library/`. No book of theirs is
  part of Athena. "Project Gutenberg" is a trademark; neither site endorses Athena.

## foliate-js, with zip.js and fflate (the Books page, BOOKS-1)

- Source: https://github.com/johnfactotum/foliate-js, commit `78914aef4466eb960965702401634c2cb348e9b1` (2026-05-01; the
  project makes no numbered releases). Licence: MIT, Copyright (c) 2022 John Factotum, in
  `apps/athena-aegis/ui/vendor/foliate/LICENSE`.
- Use: the files that find the chapters of a book, unchanged, in `apps/athena-aegis/ui/vendor/foliate/`. Its page
  renderer is not used. SHA-256:
  - `epub.js` `dfe347495039e9b5991478986ec6b7713cf9efbcd8f475a77ef7b967c5176298`
  - `epubcfi.js` `e1a688ad5c84bf31f33cef467f92c7a6d060a0f17ec37c1d3c048e9c7b1cf645`
  - `mobi.js` `016526df13a9f11ee6671a8c74346e1cf41fe6bdfe50165fdcbf744f015694f3`
  - `vendor/zip.js` `2a0d43157e4a447c6e43351225758795b75a33e8dfec10c6767248df2182949a`: parts of
    [zip.js](https://github.com/gildas-lormeau/zip.js), BSD-3-Clause, Copyright (c) 2023 Gildas Lormeau, as foliate-js
    ships them. Licence in `vendor/LICENSE-zip.js`.
  - `vendor/fflate.js` `e63bcc21f83a43e5f71d5cbefd351ff4d4dbd57bef8b29ad65c8bd65752f6e6b`: one function of
    [fflate](https://github.com/101arrowz/fflate), MIT, Copyright (c) 2023 Arjun Barrett, as foliate-js ships it. Licence in
    `vendor/LICENSE-fflate`.

## Standard Ebooks (four books that come with Athena, BOOKS-1)

- Source: https://github.com/standardebooks, one repository for each book, at the commits named in
  `apps/athena-aegis/release/build_books.mjs`: A Christmas Carol (Charles Dickens), Alice's Adventures in Wonderland (Lewis
  Carroll, pictures by John Tenniel), The Wonderful Wizard of Oz (L. Frank Baum) and The Adventures of Sherlock Holmes
  (Arthur Conan Doyle). The checksums of the files made from them are in `apps/athena-aegis/ui/vendor/books/books.json`.
- Licence: the texts and pictures are in the public domain in the United States, and Standard Ebooks gives its own work to
  the public domain with CC0 1.0. Its statement is in `apps/athena-aegis/ui/vendor/books/LICENSE.md`. Standard Ebooks does
  not endorse Athena.
- Use: every word as it is. The style sheets are left out and the pictures made smaller.

## Big Sky Catalogue and OpenNGC (the stars and galaxies of Universe)

- Big Sky Catalogue 0.4.0, from `starplot` 0.16.0 on PyPI: https://github.com/steveberardi/bigsky
  - Licence: MIT, Copyright (c) 2023 Steve Berardi. It builds on ESA's Hipparcos, Tycho-2 and Gaia.
  - Use: 16,666 stars in `stars.bin` `3159227483482a9f8d50432b29f8bab7ecb7b599517f780eb41b6a8394f70f3e`.
- OpenNGC, from `PyOngc` 1.2.2 on PyPI: https://github.com/mattiaverga/OpenNGC
  - Licence: Creative Commons Attribution-ShareAlike 4.0 International, by Mattia Verga.
  - Use: 9,680 galaxies in `galaxies.bin` `504b84165ec399451fdcb277828462aeb20d1f3ecca6ff83c05e4ea05a6da9a9`,
    which stays under the same licence.
- Both files are in `apps/athena-aegis/ui/vendor/universe/`, with the changes made and the licences in `LICENSE`. They
  are made by `apps/athena-aegis/scripts/build-universe-data.py`.

## MakeHuman (the athlete of Workouts and the hands of Hand control, ATHLETE-1)

- The base body, two of its shapes, its bones and weights from MakeHuman, https://github.com/makehumancommunity/makehuman.
  - Licence: CC0 1.0 (public domain), as `LICENSE.md` there says of its assets. Nothing of its program is used.
  - Use: fewer points, own joints and muscle groups, in `apps/athena-aegis/ui/assets/athlete.bin`, SHA-256
    `4dff6da9c515b40957cc2739404f30e9712697187cc06bebdaafeb895271e3fe`, made by `apps/athena-aegis/release/athlete.py`.
    The four pictures in `ui/assets/hands` and three in `ui/assets/abilities` are drawn from it by
    `release/abilities/hands.py` and `scenes.py`.

## PaddleOCR and ONNX Runtime Web (reading text in photos and scans, READ-TEXT-1)

- Two models of PaddleOCR by PaddlePaddle, https://github.com/PaddlePaddle/PaddleOCR. Apache-2.0, as each model's own
  page says. Unmodified, from PaddlePaddle's pages on huggingface.co:
  - `PP-OCRv6_tiny_det_onnx` finds the lines: `find.onnx`, 1.8 MB, SHA-256
    `193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8`.
  - `latin_PP-OCRv5_mobile_rec_onnx` reads them: `letters.onnx`, 8.0 MB, SHA-256
    `7888113072263cb471b93f66dd5e2ad70548dc526fa1ace760d0d973dd121498`, and its list of 836 letters.
- ONNX Runtime Web 1.31.1, https://github.com/microsoft/onnxruntime. MIT, Copyright (c) Microsoft Corporation. The
  processor-only program from the npm package: `ort.wasm`, 14.8 MB, SHA-256
  `4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d`,
  and `ort.mjs` without the line that names its source map.
- Shipped in `apps/athena-aegis/ui/vendor/ocr/` with both licences and `manifest.json`;
  `apps/athena-aegis/scripts/vendor-ocr.mjs` is the only way they change.
