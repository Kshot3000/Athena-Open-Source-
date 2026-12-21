# Athena bundling — license audit and bundle design (BUNDLE-DESIGN-1)

Kyle's order (2026-12-07): **"Everything we are legally able to bundle
should be"** — replacing the add-on track's earlier blanket rule ("Athena
bundles nothing; every engine is owner-run"). This document is the audit
and design that order produced. The machine-readable record is
[`athena/bundle_manifest.json`](../athena/bundle_manifest.json); the UI
mirror is `apps/athena-aegis/ui/bundle-manifest.mjs`, pinned equal to the
JSON by `apps/athena-aegis/tests/tool-library.test.mjs` and by
`tests/test_bundle_manifest.py`.

**Bundle ≠ execute.** Bundling ships a tool's bits plus its license
notices inside an edition package. It grants no authority and runs
nothing: every add-on still executes only through its shipped plan layer,
Aegis screening, explicit owner action, and the native-runner gate
(HARNESS-GAP-TOOLS-6 / HERMES-CARGO-RUNNERS-1). A "Bundled" label in the
Tools Library describes the edition package design; the dialog keeps
stating that nothing in the planned list is executable in the current
build.

## Audit method

Each catalog tool from `docs/OPEN_SOURCE_ADDONS.md` (the 25 Tools Library
entries, engines included) was checked against its own project's
repository or documentation. The manifest's per-row `verified` field says
how: "repo fetched 2026-12-07" means this audit opened the project's own
repo/docs; "per docs/OPEN_SOURCE_ADDONS.md project citation" means the
license is as the addons doc cites from the project and must be re-verified
when the tool is pinned; "UNVERIFIED" means exactly that — never upgraded
to a claim. One row is unverified (Grype, see below). Final legal calls on
ambiguous terms remain Kyle's; this audit surfaces ambiguity instead of
resolving it silently (Stirling PDF is the worked example).

## Classes

- **BUNDLE-CLEAN** — permissive license (MIT, BSD, Apache-2.0, public
  domain, Unlicense). Bundle with copyright and license notices preserved.
- **BUNDLE-WITH-OBLIGATIONS** — copyleft or weak copyleft. Bundle only as
  a separate component/process, with the row's exact obligations met
  (license text, source offer for the exact build, no linking into
  Athena's own code).
- **NOT-BUNDLEABLE** — redistribution is barred or impractical:
  non-commercial distribution terms, a mixed proprietary tree,
  service-shaped software with no redistributable client, a system
  component, or an OS-provided component. These ship as a downloadable
  pack only where a row says so; otherwise Athena connects to an
  owner-run instance and bundles nothing.

## Audit result — 25 catalog tools

Counts: **16 BUNDLE-CLEAN, 3 BUNDLE-WITH-OBLIGATIONS, 6 NOT-BUNDLEABLE.**

| Tool (engine) | License | Class | Phone | PC | Notes |
| --- | --- | --- | --- | --- | --- |
| Premium voice (Kokoro / sherpa-onnx) | Apache-2.0 | clean | bundled | bundled | Engine and Kokoro-82M weights both Apache-2.0 (model card). Piper stays deferred: GPL + separate voice rights. |
| Speech recognition (whisper.cpp) | MIT | clean | pack | bundled | Engine MIT (repo). Whisper weights carry OpenAI's MIT distribution; re-verify exact files at pin time. Phone takes models via pack-voice-models. |
| Document conversion (MarkItDown) | MIT | clean | none | bundled | A Python library, not a binary — no phone artifact exists to bundle. |
| OCR (Tesseract) | Apache-2.0 | clean | bundled | bundled | English tessdata in the base packages; more languages via pack-tessdata (per-file licenses recorded at pack build). |
| File content search (ripgrep) | MIT OR Unlicense | clean | bundled | bundled | The PHONE-LIGHT reference case: one small static binary. |
| Persistent local search (SQLite FTS5) | Public domain | clean | bundled | bundled | "Bundled" = compiled into Athena's storage layer, not a shipped executable. |
| Semantic recall (FastEmbed) | Apache-2.0 | clean | pack | bundled | Library audited clean (repo). Embedding MODEL weights are a separate audit and ship only via pack-embed-models. |
| Data analysis (DuckDB) | MIT | clean | pack | bundled | Phone exclusion is size-only (pack-phone-media). |
| Media conversion (FFmpeg) | LGPL-2.1+ (GPL components optional) | obligations | pack | bundled | LGPL-only build, separate executable, license text + source for the exact build incl. configure flags. No `--enable-gpl`, no nonfree components, ever, in a bundled artifact. |
| Smart home (Home Assistant) | Apache-2.0 | not-bundleable | owner-run | owner-run | License is fine; shape is not — a server the owner operates, no redistributable client. |
| Web search (SearXNG) | AGPL-3.0 | not-bundleable | owner-run | owner-run | Service-shaped Python web service; AGPL network copyleft is a second, independent bar. |
| PDF tools (Stirling PDF) | Mixed: MIT core + proprietary modules (NOASSERTION) | not-bundleable | owner-run | owner-run | **Surprise — see below.** |
| Device sync (Syncthing) | MPL-2.0 | obligations | none | bundled | Weak copyleft stops at Syncthing's own files; ship the unmodified binary, notices, source availability for the pinned version. Phone: owner uses Syncthing's own app ecosystem. |
| Encrypted backup (Restic) | BSD-2-Clause | clean | none | bundled | Phone state is product shape (PC-tier tool), not license. |
| Workflow triggers (n8n) | Sustainable Use License v1.0 (fair-code, NOT open source) | not-bundleable | owner-run | owner-run | Distribution is permitted only free of charge for non-commercial purposes; Athena is a sold product. Owner-run use of one's own instance is permitted, which is all the workflow layer does. |
| Network status (Portmaster) | GPL-3.0 | not-bundleable | none | owner-run | A system firewall service with a kernel driver and admin installer — owner installs it; Athena only reads its loopback status API. |
| Secret detection (Gitleaks) | MIT | clean | bundled | bundled | Findings stay redacted everywhere (plan-layer rule unchanged). |
| Dependency inventory (Syft) | Apache-2.0 | clean | none | bundled | Repo LICENSE fetched for this audit. |
| Vulnerability scanning (Grype) | Apache-2.0 | clean (provisional) | none | bundled | **The audit's one UNVERIFIED row** — stated from the Anchore project family, not fetched first-hand. BUNDLE-1 must verify the repo LICENSE before pinning; the vulnerability DB is data (pack-scan-data) with its own terms to check at the same time. |
| Structural code search (ast-grep) | MIT | clean | none | bundled | Dev-edition tool. |
| Code quality (Ruff) | MIT | clean | none | bundled | Dev-edition tool. |
| Scoped connector (MCP filesystem) | MIT (existing code) / Apache-2.0 (new contributions) | clean | none | bundled | Dual terms per the repo README (GitHub shows NOASSERTION for that reason). Needs a Node runtime on PC, accounted separately. Upstream calls its reference servers educational; Athena's read-only, Aegis-gated posture is unchanged. |
| Virus scanning (ClamAV) | GPL-2.0 | obligations | none | bundled | Ship `clamscan` as a separate executable; **never link libclamav** (upstream docs: linking makes the consumer GPL-bound). Exclude the GPL-incompatible UnRAR component. Signature DB is data via pack-scan-data/freshclam, never frozen into the package. |
| Malware rule scanning (YARA-X) | BSD-3-Clause | clean | bundled | bundled | Rules carry their own licenses; only the vetted starter rule set ships. |
| Windows protection status (Microsoft Defender) | Proprietary OS component | not-bundleable | none | none | Nothing exists to bundle or install: Athena reads the state of the owner's own Windows security. The library label is "Not installed", not a bundle state. |

### Surprises the audit surfaced

1. **Stirling PDF is not an MIT project you can bundle.** The core was
   relicensed to MIT in September 2024, but the same repository carries
   `app/proprietary` and `app/saas` modules under separate proprietary
   terms (GitHub reports the repo as NOASSERTION — open-core). An artifact
   built from the whole tree cannot be redistributed on MIT terms, and
   extracting only the core is a fork, not a bundle. Verdict: owner-run,
   exactly as ADDON-PDF-1 already treats it; the local MarkItDown +
   Tesseract path is unaffected.
2. **n8n's license bars commercial distribution outright** — "free of
   charge for non-commercial purposes" only. It was already labeled
   fair-code, not open source; the audit makes the bundling consequence
   explicit so no future packaging task trips over it.
3. **ClamAV's GPL reaches anything that links libclamav** (upstream's own
   documentation says so). The separate-process `clamscan` shape the
   av-scan plan layer already assumes is also the only lawful bundle
   shape; the manifest's obligations pin it, including excluding the
   GPL-incompatible UnRAR component upstream flags.
4. **FFmpeg's license is a build property, not a project property.** The
   same source tree is LGPL, GPL, or non-redistributable depending on
   configure flags. The manifest therefore pins the *build* (LGPL-only,
   flags recorded in the release receipt), and any future GPL-enabled
   build reclassifies the row and needs a fresh audit.
5. **Engines and weights are separate audits.** sherpa-onnx being
   Apache-2.0 does not clear a voice; FastEmbed being Apache-2.0 does not
   clear an embedding model. Kokoro-82M's weights are Apache-2.0 per their
   model card and are in scope; every other weight set enters only through
   a pack with its own audit.

## Creation-round catalog addition

The audit above covers the 25 tools that were in the catalog when it ran.
One creation-round tool has since entered the Tools Library catalog and is
recorded in the manifest with the creation triage's own verdict
(`docs/OPEN_SOURCE_ADDONS.md` round six, license verified in the project
repo 2026-12-07): **ComfyUI** (image generation) — GPL-3.0,
BUNDLE-WITH-OBLIGATIONS, delivered as the **PC Creation Pack**
(`pack-pc-creation`); phone excluded (GPU-heavy, PC tier only); model
weights audited per file, never inherited from the engine.

### Coverage sweep (BUNDLE-COVERAGE-1, 2026-12-07)

The sweep is closed: **every tool in the add-on catalog now carries a
bundle disposition in `athena/bundle_manifest.json` — 52 rows: 27 clean,
14 obligations, 11 not-bundleable.** Beyond the 25 audited above, the
manifest records ComfyUI, Wan 2.2 and Hugo (creation-round entries), the
remaining 23 round-six verdict-table candidates (Silex, Webstudio core,
the excluded Webstudio animation package, Astro, Eleventy, GrapesJS,
Invoke, the FLUX.1 [schnell] and [dev] weight sets, SDXL weights,
Krita/GIMP/Inkscape, Upscayl, rembg, CogVideoX weights, Kdenlive/MLT,
Shotcut, OBS Studio, Playwright, Lighthouse, Blender, Godot, Penpot,
Audacity/LMMS/MuseScore), and Piper (deferred in round zero: GPL engine,
voice-model redistribution rights unresolved — not-bundleable until the
distribution review clears a specific voice). Weight sets are rows of
their own, never inherited from an engine. These newer rows carry the
creation triage's own verdicts from the projects' repos/docs
(`docs/OPEN_SOURCE_ADDONS.md` round six); they stay provisional under the
standing gate BUNDLE-AUDIT-1 — the first-hand license receipt for each is
still owed at pin time (BUNDLE-1), and the two pending rows (SDXL's
conflicting license texts, CogVideoX's per-checkpoint terms) escalate to
Kyle rather than being decided here. A new **pack-pc-dev** joins the pack
list (Playwright + Lighthouse; Playwright's browser binaries stay out
until their own audit). Mention-level names in rounds one to five that
never became catalog tools need no row: the web-search alternatives
(Whoogle, YaCy, Stract, Marginalia) inherit ADDON-WEBSEARCH-1's outcome;
Ollama is configuration, not a dependency; 7-Zip, LocalSend, Headscale,
WireGuard, Everything/FSearch, LibreOffice headless and Dockge are noted
companions inside other tasks' scope; Logseq, Excalidraw and llama.cpp
are compatible-by-design or core infrastructure; KeePassXC is hands-off
by design.

**Addendum (ADDON-EMAIL-PLAN-1, 2026-12-07):** the round-seven email
pick joined the manifest when its plan layer landed — Himalaya, clean
(MIT OR Apache-2.0, verified from the project's own crate
documentation), PC bundled / phone pack (Android background sync and
keystore plumbing are the remaining phone work, not the binary). The
manifest now carries **53 rows: 28 clean, 14 obligations,
11 not-bundleable**; the sweep paragraph above records the count as
it stood when the sweep closed.

## Editions

### PHONE-LIGHT (Android base package)

Small clean binaries only, sized to sit beside the bundled Qwen3.5-4B
model: sherpa-onnx + Kokoro-82M (voice is launch-critical), Tesseract +
English data, ripgrep, SQLite FTS5 (compiled-in), Gitleaks, YARA-X +
starter rules. Estimated total ≈ **180 MB** of tools beside the model —
an estimate, not a measurement; BUNDLE-PHONE-LIGHT-1 replaces estimates
with weighed artifacts.

### PC-FULL (Windows base package)

Everything bundleable: all 20 clean/obligations rows at their PC state —
the PHONE-LIGHT set plus whisper.cpp (+ base model), MarkItDown,
FastEmbed library, DuckDB, FFmpeg (LGPL-only build), Syncthing, Restic,
Syft, Grype, ast-grep, Ruff, MCP filesystem server, ClamAV scanner, Hugo.
Estimated total ≈ **750 MB** of tools — again an estimate for planning,
weighed for real by BUNDLE-PC-FULL-1.

### Downloadable packs (either edition, owner-chosen)

- **pack-voice-models** — whisper.cpp models above the phone default and
  extra Kokoro voices. (whisper.cpp model sizes are the upstream README's
  published disk figures, not estimates.)
- **pack-embed-models** — FastEmbed embedding model weights, each with its
  own license audit before the pack ships.
- **pack-scan-data** — Grype vulnerability DB and ClamAV signature DB.
  Dated data on its own update cadence; the UI keeps showing database age
  and a stale/missing DB never reports clean.
- **pack-phone-media** — FFmpeg (LGPL-only build) + DuckDB for phone
  owners who want media jobs and data analysis on-device.
- **pack-tessdata** — Tesseract languages beyond English, per-file
  licenses recorded in the pack's own notices.
- **pack-pc-dev** — Playwright + Lighthouse for the Dev Edition
  site-test plan layer. Playwright's browser binaries are not in the
  pack until their own license audit lands; until then the browser
  download is a first-run owner action.

Owner-run services (never bundled, Athena connects): Home Assistant,
SearXNG, Stirling PDF, n8n, Portmaster. Microsoft Defender is read from
the owner's Windows install; Athena installs nothing.

## Notices and attribution format

Every edition package and every pack carries a `THIRD-PARTY-NOTICES`
file (plain text, UTF-8) generated from the manifest at build time — never
hand-maintained. One block per bundled component, in manifest order:

```
Component: ripgrep 15.x (pinned version + SHA-256 of the shipped binary)
Source: https://github.com/BurntSushi/ripgrep
License: MIT OR Unlicense
Copyright: Copyright (c) 2015 Andrew Gallant
Full license text: licenses/ripgrep-MIT.txt (the Unlicense text is also
included; the dual license lets the recipient choose)
Obligations met: license text included (clean class)
```

Rules: the full license text of every bundled component ships in a
`licenses/` directory beside the notices file; obligations-class rows add
an "Obligations met:" line naming how each manifest obligation was
satisfied (e.g. source-offer location); a component whose license could
not be verified at pin time does not ship — the build fails, it does not
warn. The app surfaces this file from the Tools Library dialog's planned
section once packaging lands (BUNDLE-1), so the notices are one tap from
the labels that claim them.

## Copyleft source-offer mechanism

For the obligations rows (FFmpeg, Syncthing, ClamAV, and ComfyUI in its
creation pack), each release publishes, alongside the installer: (1) the exact upstream version and
source archive (or a link to the upstream source for that exact version)
in the release receipt; (2) Athena's build configuration for the
component (FFmpeg configure flags; ClamAV build options incl. the UnRAR
exclusion); (3) a written offer, valid for at least three years, to
provide the complete corresponding source on request — the offer text
ships inside `THIRD-PARTY-NOTICES`. Because all three are shipped as
separate executables that Athena invokes through the native runner (never
linked), copyleft obligations stop at the component: Athena's own code is
not a derivative work of any of them, and MPL-2.0's file-level copyleft
likewise reaches only Syncthing's own files, which ship unmodified.

## What BUNDLE-1 must still do (packaging implementation)

This audit and design deliberately stop at the manifest. BUNDLE-1 (and
the per-edition tasks boarded with it) does the packaging: pin exact
versions + SHA-256 per platform, re-verify every "doc-cited" license
first-hand at pin time (Grype first), generate notices from the manifest,
weigh real artifacts and replace the estimates, and wire the runner so
bundled binaries are the ones the plan layers execute — on Hermes' rig
verification where the design calls for it (her cargo-runner steps now
also verify the bundled binaries, per the note in her finish packet).
Nothing in this document marks any tool installed, executable, or
released; the preflight's launch blockers are unchanged.

## All-in-one directive (Kyle, 2026-12-07)

Kyle (2026-12-07 15:06 CST): "We need to include all the tooling possible
into the downloadable product so the customer gets an amazing all in one
product." This extends the 13:58 bundle doctrine ("everything we are
legally able to bundle should be") from a permission into the product's
goal: **maximal tooling**. Every tool that passes the bundle audit
(BUNDLE-AUDIT-1) ships in the base bundle for its edition or in a
downloadable pack — coverage, not caution, is the default. Owner-run
remains ONLY where bundling is legally barred (a license that forbids
commercial redistribution) or technically impossible (a server-shaped
component with no redistributable client), and in those cases the Tools
Library states the reason honestly on the tool's own row — never a silent
"not installed." "Amazing all in one" is the product bar: a customer who
downloads Athena should not have to go shopping for the tools Athena
already knows how to drive. BUNDLE-COVERAGE-1 tracks the sweep that gives
every catalog tool a bundle disposition; BUNDLE-1 implements this
directive in packaging.

The build engine for this is the Muse↔Hermes relationship: the direct
gateway channel between Muse and Hermes was proven live on 2026-12-07,
and the work splits along it — Muse builds the plan layers and runs the
license audits; Hermes verifies the bundled binaries on the rig
(HERMES-CARGO-RUNNERS-1: her cargo-runner steps execute the actual
bundled artifacts on Windows, beside the resident model). Neither seat
idles waiting for the other: results and blockers move on GitHub and on
the channel the same cycle they happen.

**Addendum (CONNECTOR-GITHUB-PLAN-1, 2026-12-07):** the round-seven
GitHub connector pick joined the manifest when its plan layer landed —
GitHub MCP server, clean (MIT, verified live in round-seven research),
PC bundled / phone none (Android posture is deferred, or remote + PAT
under a separate plan — no phone-local server is claimed). The manifest
now carries **54 rows: 29 clean, 14 obligations, 11 not-bundleable**;
the sweep paragraph above records the count as it stood when the sweep
closed.

**Addendum (CONNECTOR-CAL-PLAN-1, 2026-12-07):** the round-seven
calendar/contacts pick joined the manifest when its plan layer landed —
dav-mcp, clean (MIT, verified first-hand from the project's own LICENSE
file on 2026-12-07 — the verification CONNECTOR-CAL-1 required before
pinning), PC bundled / phone none (Android posture is deferred, or
cached-read against the synced store under a separate plan — no
phone-local server is claimed). The manifest now carries **55 rows:
30 clean, 14 obligations, 11 not-bundleable**; the sweep paragraph
above records the count as it stood when the sweep closed.
