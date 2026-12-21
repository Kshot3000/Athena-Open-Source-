# Bundle Audit — the standing bundle gate (BUNDLE-AUDIT-1)

Kyle's doctrine (2026-12-07): **everything we are legally able to bundle
should be.** No tool, engine, or model weight ships inside any Athena
edition or downloadable pack until it passes this audit — the same
gated-promotion pattern as the model registry (`docs/MODEL_POLICY.md`).
The provisional verdicts in `docs/OPEN_SOURCE_ADDONS.md` are readings,
not records; a candidate is bundleable only when its audit record below
exists and says so.

This page is the gate itself: the checklist, the verdict-record format,
the notices-file format, and the first three candidates recorded
end-to-end as worked examples (one per verdict class).

## Hard rules

1. **First-hand evidence only.** The license text is fetched from the
   project's OWN repo or docs and archived as a receipt under
   `council/reviews/bundle-audit/` — never a secondary source, a search
   snippet, or a license-database summary.
2. **Athena's own code is never linked against copyleft code.** A
   copyleft candidate ships only as a separate, unlinked component
   (own process / service / binary). The aggregation boundary is
   verified in the record, not assumed.
3. **Model weights are audited separately from their engine, always.**
   An engine's verdict says nothing about any weight it can run.
4. **A version bump re-opens the audit** for that candidate. A record
   names the exact version it covers; any other version is unaudited.
5. **Ambiguous or conditional terms are never decided by the audit.**
   Revenue thresholds, registration duties, conflicting license texts:
   the audit prepares the evidence and escalates — the final legal
   call is Kyle's. Until he rules, the candidate is NOT BUNDLEABLE.

## The audit checklist (per candidate)

- [ ] License text fetched from the project's own repo/docs; receipt
      archived at `council/reviews/bundle-audit/<candidate>.md` with
      source URL, fetch date, license name/version, and the decisive
      clauses quoted.
- [ ] Verdict recorded (format below): BUNDLE-CLEAN,
      BUNDLE-WITH-OBLIGATIONS, or NOT BUNDLEABLE (reason named).
- [ ] For BUNDLE-WITH-OBLIGATIONS: the obligation list is written out
      (license text + notices shipped; corresponding source for the
      exact pinned build included, or a written offer backed by the
      pinned upstream URL + version/SHA receipt; modifications marked
      and under the same license; AGPL §13 network-source offer where
      the component is network-facing; MPL file-level source
      availability where the license is MPL).
- [ ] Aggregation boundary verified and stated: how Athena invokes the
      component (separate process/service/binary, no linking).
- [ ] Third-party notices entry added (format below).
- [ ] Sizes measured — download bytes and installed bytes, observed,
      never estimated — and the edition placement decided from them:
      phone bundle / PC bundle / PC downloadable pack / owner-run.
- [ ] Weights (if any) audited on their own record, separate from the
      engine's.

## Verdict-record format

One record per candidate per version, kept in the records table below
(full evidence in the receipt file):

```
candidate:        <name and exact version>
kind:             tool | engine | model weights
license:          <name + version, as it appears in the project's own text>
receipt:          council/reviews/bundle-audit/<candidate>.md
verdict:          BUNDLE-CLEAN | BUNDLE-WITH-OBLIGATIONS | NOT BUNDLEABLE
obligations:      <the concrete list, or "none beyond attribution + notices">
boundary:         <how Athena invokes it; "n/a - not bundled" if NOT BUNDLEABLE>
sizes:            download <bytes, observed> / installed <bytes, observed or "unmeasured">
placement:        phone bundle | PC bundle | PC pack | owner-run / owner-downloaded
audited:          <date, auditor seat>
```

## Notices-file format

Every edition ships a third-party notices file generated from the
records — one entry per bundled candidate, in this shape:

```
<Name> <version> — <license name>
Copyright (c) <holder, as in the project's own notice>
Source: <pinned upstream URL>
License text: <shipped in full beside this file for copyleft;
               named + URL for permissive>
Modifications: <"none", or a marked list>
```

An entry exists only for candidates whose record says BUNDLE-CLEAN or
BUNDLE-WITH-OBLIGATIONS. NOT BUNDLEABLE candidates never appear.

## Records — worked examples (2026-12-08, auditor: Muse)

### Hugo 0.171.2 — BUNDLE-CLEAN

```
candidate:        Hugo v0.171.2 (windows-amd64 build)
kind:             tool
license:          Apache License, Version 2.0 (project's own LICENSE;
                  GitHub API also reports SPDX Apache-2.0)
receipt:          council/reviews/bundle-audit/hugo.md
verdict:          BUNDLE-CLEAN
obligations:      ship the Apache-2.0 text + a notices entry; retain
                  copyright/attribution notices; no NOTICE file ships
                  in the repo root, so §4(d) adds nothing further
boundary:         separate binary, invoked as a subprocess by the
                  site-build plan layer; never linked
sizes:            download 22,676,488 bytes (hugo_0.171.2_windows-amd64.zip,
                  observed from the project's own release API) /
                  installed unmeasured (measured at BUNDLE-1 pin time)
placement:        PC bundle
audited:          2026-12-08, Muse
```

### ComfyUI (master, unpinned) — BUNDLE-WITH-OBLIGATIONS

```
candidate:        ComfyUI (no version pinned yet — the pin is part of
                  the bundling work; this record must be re-run against
                  the pinned commit before anything ships)
kind:             engine
license:          GNU General Public License, Version 3 (project's own
                  LICENSE; GitHub API reports SPDX GPL-3.0)
receipt:          council/reviews/bundle-audit/comfyui.md
verdict:          BUNDLE-WITH-OBLIGATIONS
obligations:      ship the full GPL-3.0 text + copyright notices;
                  corresponding source for the exact pinned build
                  included or covered by a written offer backed by the
                  pinned upstream URL + commit SHA receipt; any
                  modifications marked and licensed GPL-3.0; Athena's
                  own code never linked against it
boundary:         separate Python service on its own port, driven over
                  its HTTP API by the image-gen plan layer — aggregation,
                  not derivation
sizes:            download unmeasured (source distribution; the
                  project's git repo reports 109,876 KB — that is the
                  repo, not a release artifact) / installed unmeasured
                  (its Python dependency stack dominates and is pinned
                  at bundle time)
placement:        PC downloadable pack (never the base bundle at this
                  size class; never the phone bundle)
audited:          2026-12-08, Muse
```

### FLUX.1 [dev] weights — NOT BUNDLEABLE

```
candidate:        FLUX.1 [dev] model weights (incl. Fill/Depth/Canny/
                  Redux/Kontext [dev] variants named in the license)
kind:             model weights (audited separately from any engine —
                  ComfyUI's record above is a different candidate)
license:          FLUX.1 [dev] Non-Commercial License v1.1.1 (the
                  project's own LICENSE.md in its model repo)
receipt:          council/reviews/bundle-audit/flux1-dev-weights.md
verdict:          NOT BUNDLEABLE — the license grants use and
                  distribution "solely for your Non-Commercial
                  Purposes" and expressly excludes revenue-generating
                  activity and direct interaction with end users; a
                  sold product is both. Commercial use needs a separate
                  license from Black Forest Labs — Kyle's call, not
                  the audit's.
obligations:      n/a — not bundled
boundary:         n/a — not bundled
sizes:            unmeasured (the model repo is gated; no figure is
                  quoted from secondary sources)
placement:        owner-downloaded only, personal use, labeled as such
audited:          2026-12-08, Muse
```

### ripgrep 16.0.0 — BUNDLE-CLEAN (2026-12-08, BUNDLE-AUDIT-2)

```
candidate:        ripgrep 16.0.0 (x86_64-pc-windows-msvc build)
kind:             tool
license:          Dual-licensed Unlicense OR MIT (project's own
                  COPYING: "You may use this code under the terms of
                  either license"); Athena elects the MIT terms —
                  LICENSE-MIT, Copyright (c) 2015 Andrew Gallant. The
                  GitHub API's SPDX field shows only "Unlicense"; the
                  project's own COPYING controls.
receipt:          council/reviews/bundle-audit/ripgrep.md
verdict:          BUNDLE-CLEAN
obligations:      under the elected MIT terms: ship the MIT text with
                  the copyright notice + a notices entry; nothing else
boundary:         separate binary (rg.exe), invoked as a subprocess
                  by the file-search plan layer; never linked
sizes:            download 1,782,487 bytes
                  (ripgrep-16.0.0-x86_64-pc-windows-msvc.zip, observed
                  from the project's own release API) / installed
                  unmeasured (measured at BUNDLE-1 pin time)
placement:        PC bundle (the 16.0.0 release ships no Android
                  asset; a phone build would be from-source and needs
                  its own record)
audited:          2026-12-08, Muse
```

## Queue

After these worked examples, the gate processes candidates in the
order they are next touched: the round-six creation candidates whose
verdicts sit provisional in `docs/OPEN_SOURCE_ADDONS.md`, then the
earlier rounds' plan-layer tools (ripgrep, Tesseract, FFmpeg, Gitleaks,
Restic, sherpa-onnx/Kokoro). SDXL weights stay NOT BUNDLEABLE —
pending: their texts conflict (OpenRAIL++-M vs Stability Community),
which is rule 5 — evidence prepared, Kyle's call.

### Tesseract 5.5.5 — BUNDLE-CLEAN (2026-12-08, BUNDLE-AUDIT-3)

```
candidate:        Tesseract OCR engine 5.5.5
kind:             tool (engine; language data audited separately below)
license:          Apache License, Version 2.0 (project's own LICENSE
                  at tag 5.5.5; GitHub API also reports SPDX Apache-2.0)
receipt:          council/reviews/bundle-audit/tesseract.md
verdict:          BUNDLE-CLEAN
obligations:      ship the Apache-2.0 text + a notices entry; retain
                  copyright/attribution notices; no NOTICE file ships
                  in the repo, so §4(d) adds nothing further. Build
                  note: the README names the Leptonica dependency
                  (BSD 2-clause) — the binary build pinned at
                  BUNDLE-1 time carries its own Leptonica notices.
boundary:         separate binary, invoked as a subprocess by the
                  OCR plan layer; never linked
sizes:            download unmeasured (the 5.5.5 release ships no
                  binary assets — source only, per the project's own
                  release API; the pinned binary build is measured at
                  BUNDLE-1 pin time) / installed unmeasured
placement:        PC bundle + phone bundle (per the manifest's
                  tesseract row)
audited:          2026-12-08, Muse
```

### tessdata_fast 4.1.0 English data — BUNDLE-CLEAN (2026-12-08, BUNDLE-AUDIT-3)

```
candidate:        tessdata_fast language data, tag 4.1.0, eng.traineddata
kind:             model weights / data (separate from the engine record)
license:          Apache License, Version 2.0 (the data repo's own LICENSE)
receipt:          council/reviews/bundle-audit/tessdata-fast.md
verdict:          BUNDLE-CLEAN
obligations:      ship the Apache-2.0 text + a notices entry naming
                  the data repo and tag; other languages and the
                  tessdata / tessdata_best repos need their own records
boundary:         data files read by the Tesseract binary at runtime
sizes:            download 4,113,088 bytes (eng.traineddata, observed
                  from the project's own contents API) / installed
                  the same file (used as-is)
placement:        phone bundle + PC bundle (with the engine; further
                  languages ship in pack-tessdata)
audited:          2026-12-08, Muse
```
