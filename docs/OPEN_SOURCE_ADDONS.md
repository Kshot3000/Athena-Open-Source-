# Open-source tooling integration roadmap (Sol, 2026-12-05)

Owner direction: make Athena easy for everyday consumers, enrich Athena and Aegis using free open-source tooling where useful, not a pile of dependencies. No paid API required for the local path. This is a candidate list, not a claim that any tool is integrated or licenses cleared.

## Priority 0: Face-to-face on Windows and Android
- **sherpa-onnx** (Apache-2.0 engine): https://github.com/k2-fsa/sherpa-onnx . Local streaming ASR, VAD, TTS and Android/Windows APIs. First candidate for APP-FACE-1/2; benchmark tiny speech models on Fold7 alongside the 4B or future smaller model. No always-listening default. No audio leaves device; transcripts pass the existing Aegis input gate; only accepted response text reaches synthesis. Per-model license/voice training rights and redistribution review required.
- **whisper.cpp** (MIT engine): https://github.com/ggml-org/whisper.cpp . Offline C/C++ ASR, quantization and VAD; comparative fallback if sherpa's ASR quality or latency is insufficient. Test noisy speech, accents, interruption latency, CPU/GPU contention, cold-start and memory. Pin source and model digest.
- Existing llama.cpp multimodal support: https://github.com/ggml-org/llama.cpp/blob/master/docs/multimodal.md . Evaluate APP-FACE-3 against our exact pinned runner and supported model/projector; do not claim the text-only bundled runtime already supports camera. Snapshot only, visibly owner initiated, no persistence/upload by default. Measure alongside live goddess on actual device.
- Piper engine upstream is GPL-3.0-or-later and voice-model licensing is separate: https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md . Defer until distribution review; do not assume a free download grants voice-model redistribution rights.

## Voice quality is a launch requirement (owner, 2026-12-05)
- First synthesis candidate **Kokoro-82M** (upstream model card Apache-2.0): https://huggingface.co/hexgrad/Kokoro-82M ; listen to upstream samples at https://huggingface.co/hexgrad/Kokoro-82M/tree/main/samples . Sherpa-ONNX has an explicit Kokoro native API and Android/Windows sample builds: https://github.com/k2-fsa/sherpa-onnx/blob/master/sherpa-onnx/c-api/docs/tts.dox . Start with af_heart as a candidate, not a final cast selection. Compare multiple female voices for Athena (serene, warm, precise) and masculine voices for Aegis (grounded, measured). Never clone an identifiable person without rights.
- Use the same pinned synthesis model on PC/mobile where resources allow; no cloud API, per-character billing or runtime downloads. Check all bundled phonemizer dependencies and voice rights as well as model license. If a speech engine competes with Qwen for CPU/RAM, limit concurrency, prebuffer one phrase and offer explicit lower-footprint mode.
- Test at least 20 matched prompts: short replies, technical acronyms, names, numbers/dates, long clauses, code explanations, sensitive refusals and interruption. Blind preference scores (naturalness, intelligibility, persona fit, pronunciation) against current system TTS. Target >=4/5 median on all four; aim for >=80% preference, no claims before observed results.
- Measure warm time-to-first-audio from first accepted sentence (target <=500ms desktop / <=900ms phone), real-time factor <=1, barge-in stop-to-silence <=250ms, no dropped/repeated words. Metrics are proposed gates, not measurements; require Fold7 ten-minute thermal soak with Qwen and goddess running. If the target fails, investigate quantization/phonemizer/CPU bounds before compromising voice quality.
- Stream sentence audio only after Aegis accepts the text. Until the output gate can safely permit incremental chunks, use the full approved response and then sentence-chunk synthesis. On interruption cancel synthesis, clear audio queue and mark interrupted; do not silently resume. Explicit owner playback only for Aegis verdicts.

## Priority 1: Consumer productivity
- **MarkItDown** (MIT project): https://github.com/microsoft/markitdown . Optional Windows document adapter for PDF, Word, spreadsheets and slides. Local-only narrow conversion interface for owner-selected bounded files; no URL, plugin or hosted transcription/captioning paths. Untrusted document content remains data, preserving Aegis screening and review. Conversion timeout/size cap; test malformed files, path traversal and provenance. Keep optional until Python/native packaging and privacy checks pass.
- **SQLite FTS5**: https://www.sqlite.org/fts5.html . Local search for explicitly admitted notes, chats and files. Enforce source scope before indexing, exclude sensitive path names/content, no automatic home-directory indexing, deletion removes index entries; desktop and phone storage/privacy benchmarks. Index encryption/OS vault review before persistence. No vector database dependency for first pass.

## Priority 2: Aegis and developer edition
- **Gitleaks** (MIT CLI): https://github.com/gitleaks/gitleaks . Optional local secret-scanning adapter for owner-selected repository or files. Run pinned binary with explicit argv, no shell, no remote validation, bounded time and bytes, redact findings, never return raw credentials to models or logs. Start with synthetic canaries and clean controls; distinguish scanner error from clean. Keep separate from live action gate.
- Generic MCP servers and plugin marketplace: defer arbitrary executable installation until native tool permissions, structured schemas, scope binding, sandbox and revocation are implemented. No auto-discovery of credentials, unattended execution, or unrestricted shell to model. Start with one read-only local adapter behind existing approval/review UI.

## Round two: beyond voice and document conversion

| Candidate | Benefit | First bounded integration | Priority |
|---|---|---|---|
| [ripgrep](https://github.com/BurntSushi/ripgrep) (MIT or Unlicense) | Fast local text/file search without indexing everything | Read-only typed search in user-admitted folders; exclude sensitive paths before access, no symlink escape, bounded results; no arbitrary flags | P0 |
| [Tesseract](https://github.com/tesseract-ocr/tesseract) (Apache-2.0) | OCR for scanned receipts, screenshots and PDFs | Owner-selected image, local OCR, bounded pixel count, return excerpts as untrusted data; benchmark Windows and Android build | P0 |
| [DuckDB](https://duckdb.org/) (MIT) | Analyze CSV, spreadsheets exported as CSV, and JSON locally | In-memory read-only analytics over admitted files; disable external access/extensions and arbitrary SQL; no write/export without review | P1 |
| [FastEmbed](https://github.com/qdrant/fastembed) (Apache-2.0 library) | Semantic search over personal notes and admitted documents | Optional desktop engine, pinned embedding model/license, compare relevance and footprint to existing FTS5; no cloud embeddings | P1 |
| [Home Assistant](https://github.com/home-assistant/core) (Apache-2.0 core) | Optional smart-home connection | Explicit user-owned local server; initially read state only. Allowlisted device actions and confirmation for consequential changes; no automatic credential access | P2 |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) (primarily LGPL, optional GPL) | Local media trim, transcription preparation and conversion | Optional typed local file-to-file jobs, no network protocols or overwrite by default; exact build and codec redistribution review | P2 |
| [ast-grep](https://github.com/ast-grep/ast-grep) (MIT) | Structure-aware code search and refactor proposals | Dev Edition read-only search then diff-based approval; no unreviewed rewrites | P1 Dev |
| [Ruff](https://github.com/astral-sh/ruff) (MIT) | Python lint and formatting | Dev Edition diagnostic-only first; proposed diff and full eval before adoption | P1 Dev |
| [Syft](https://github.com/anchore/syft) + [Grype](https://github.com/anchore/grype) | Dependency inventory and vulnerability scanning for Aegis | Optional release/Dev scan; local pinned scanner and dated vulnerability database; no network by default and no clean claim if DB missing/stale | P1 Aegis |
| [MCP reference filesystem server](https://github.com/modelcontextprotocol/servers/tree/main/src/filesystem) | Interoperable file tooling | Evaluate read-only confined roots only; native Aegis authorization and scope must remain authoritative; never arbitrary server installation | P2 |

All are candidates, not installed features. Engine licenses do not automatically cover bundled models, language packs, codecs, binary builds or transitive components. Prefer only a few bundled components, optional add-ons otherwise. The first non-voice integration should be scoped file search/OCR, then desktop data analysis, with a synthetic fixture acceptance test; no unrestricted shell or agent-driven device control. Preserve the premium offline voice launch requirement above.

## Adoption gates for every dependency
1. Verify upstream release, license, notices, model/voice rights and transitive dependencies; pin exact version and SHA-256. No hidden API fees or telemetry. Keep optional features off until enabled by owner.
2. Add typed native bridge, narrow capability scope and failure states; never pass arbitrary commands or paths, use existing Aegis decision/recheck and fingerprint-confirmed mutations. No sensitive raw data in logs.
3. Synthetic fixtures, adversarial tests, independent review, full existing suite and device-specific acceptance. Track cold/warm latency, memory, storage, battery and thermal behavior with model loaded. No performance promises until measured.
4. Update SBOM/release receipts and honest UI availability. Do not modify signed release flags or sell before production acceptance.

First recommended implementation: compare offline speech engines on Fold7 using a bounded packet of synthetic and consented recordings, pick one engine/model pair, then implement APP-FACE-1 state/IPC with the existing board owner. The phone model tier (2B candidate vs 4B) is a separate measured comparison, not a silent default change.

## Aegis malware protection candidates
- ClamAV: https://docs.clamav.net/Introduction.html — GPLv2 antivirus toolkit, signature scanning and database updates, not a full endpoint protection replacement. Evaluate a separate optional process, licensing/redistribution review, signature age reporting and local-only file scans. Never auto-delete or quarantine.
- YARA-X: https://github.com/VirusTotal/yara-x — BSD-3-Clause rule engine. Use pinned locally vetted rules with separately checked rule licenses, bounded scans and rule version receipts. Not a standalone antivirus.
- Microsoft Defender: https://learn.microsoft.com/en-us/defender-endpoint/command-line-arguments-microsoft-defender-antivirus — Windows-provided non-open-source baseline. Keep enabled; optional read-only status integration first, then explicit user-initiated scan via supported interface. No exclusions, policy changes or disabling endpoint protection. Independent AV-TEST Windows consumer results: https://www.av-test.org/en/antivirus/home-windows/manufacturer/microsoft/ (cloud-assisted default settings; not proof of offline efficacy).
- Android: restrict scanning to owner-selected accessible files, not whole-device claims. Safe synthetic test signatures, clean controls, false-positive review, timeout and stale database behavior; no uploading files or scanner output to third parties. Do not claim proven efficacy of Aegis until evaluated independently.

## Round three candidate: open-source web search (Kyle asked, 2026-12-06)

- **SearXNG** (AGPL-3.0): https://github.com/searxng/searxng — self-hosted metasearch aggregating upstream engines. First candidate: the owner runs their own instance (or configures an instance URL they chose); Athena bundles nothing and defaults to no third-party endpoint. Queries leave the device to that instance — the UI must say so plainly. AGPL binds the server, which the owner operates; Athena only speaks to its API. Results are untrusted data through the Aegis input gate; Athena keeps no query log.
- Alternatives: Whoogle (MIT, self-hosted Google proxy, lighter); YaCy (GPL, fully independent P2P index — heavier, weaker mainstream results); Stract and Marginalia (AGPL, own indexes, independent-web coverage). Boarded as ADDON-WEBSEARCH-1 (evaluation first, adoption gates apply).

## Round four: Kyle's open-source list triage (2026-12-06)

From a list Kyle brought (Ollama, Open WebUI, Dyad, Langflow, VSCodium, PowerToys, Syncthing, LocalSend, KeePassXC, 7-Zip, OBS, ShareX, GIMP, VLC, Stirling PDF, LibreOffice), triaged for Athena add-on fit:

- **Candidates boarded:** Stirling PDF (owner-run PDF endpoint; ADDON-PDF-1, vs the MarkItDown/Tesseract local path — pick one), Syncthing + LocalSend (device-sync companions; ADDON-SYNC-1, evaluation only).
- **Plausible, noted:** Ollama (MIT) as an optional model-provider endpoint for owners who already run it — Athena's registry is endpoint-based, so this is configuration, not a dependency. 7-Zip (LGPL) for safe archive extraction of owner-selected files (zip-slip protections mandatory; extracted content is untrusted and AV-scannable). LibreOffice headless conversion overlaps MarkItDown; heavier, second choice.
- **Hands off by design:** KeePassXC — credential vaults are outside Athena's reach on purpose; Aegis already denies .kdbx containers. Athena never integrates a password store.
- **Not pursued:** Open WebUI (a competing front-end), Dyad/Langflow (builder tooling; Dev Edition inspiration at most), VSCodium/PowerToys/OBS/ShareX/GIMP/VLC (standalone desktop apps with no Athena integration surface; FFmpeg already covers the media-job niche).

## Round five: Kyle's list batches 2 + 3 triage (2026-12-06, via main chat)

- **Boarded:** Portmaster (Aegis network companion — flags, owner decides; ADDON-AEGIS-NET-1), n8n (owner-workflow triggers via webhooks; ADDON-WORKFLOW-1 — **n8n is fair-code/source-available, not open source, and must be labeled so**), Restic (encrypted backup skill, PC tier; ADDON-BACKUP-1). Headscale + WireGuard join ADDON-SYNC-1 as the owner-operated mesh transport; Everything/FSearch join ADDON-SEARCH-1 as filename-index complements; LibreOffice headless joins ADDON-PDF-1's comparison as the Office-conversion path.
- **The hosting model:** the server-shaped add-ons (Stirling PDF, SearXNG, n8n) are owner-run services — Docker/Podman is their natural host, Dockge its management UI. Athena bundles none of them; she connects to owner-operated endpoints, and the UI says where data goes.
- **Compatible by design (no integration needed):** Logseq (its vault is plain Markdown — Athena reads/writes it natively), Excalidraw (diagrams are JSON — Athena can author .excalidraw files natively), llama.cpp (already Athena's engine — core infrastructure, not an add-on). Whisper.cpp was already the ASR fallback candidate in the voice track (ADDON-VOICE-EVAL-1).
- **Docs note:** Cline/Continue (IDE agents) can point at Athena's local model endpoint — her PC edition can serve as their model host; worth one honest line in the developer docs, not an integration.
- **Later-maybe:** RustDesk, HandBrake CLI, Joplin, ComfyUI (PC creative skill, GPU-heavy), Uptime Kuma / Netdata (owner monitoring).
- **Skips:** OpenHands, Dify, AnythingLLM (rival agent platforms); Blender/Kdenlive/Audacity and OBS/ShareX/GIMP/VLC (heavyweight or nothing meaningful to drive at launch); btop/WezTerm/DBeaver (developer furniture); Ventoy, qBittorrent, Homepage dashboard, FreeCAD, Inkscape (niche value). BleachBit deletes by design — owner-invoked only if ever boarded; it sits against the flag-don't-delete ethos.

## Round six: creation tools (Kyle asked, 2026-12-07)

Kyle's direction: Athena should help users CREATE — websites, images, videos, code, and things — with free open-source tools, under the same rules as every round: local only, per-tool license verified, honest labels, Aegis-gated plans, no quality claims until evaluated.

**Bundling doctrine (Kyle, 2026-12-07 13:58: "Everything we are legally able to bundle should be — if it's open source, why not?"):** the blanket "Athena bundles nothing / owner-run only" rule from the earlier rounds is REPLACED for any tool whose license permits redistribution. Every candidate now carries a **bundle verdict**: **(a) BUNDLE-CLEAN** — a permissive license (MIT/BSD/Apache-2.0 class); bundle it, with attribution and notices. **(b) BUNDLE-WITH-OBLIGATIONS** — copyleft (GPL/AGPL/MPL); bundle it as a SEPARATE component (its own process/service/binary — Athena's own code is never linked against copyleft code; aggregation, not derivation), with the full license text and copyright notices shipped, the corresponding source for the exact pinned build included or covered by a written offer backed by the pinned upstream URL + version/SHA receipt, any modifications marked and under the same license, and — AGPL's extra term — the source offered to network users of the component the same way (its §13). MPL is the light form: only the MPL-covered files carry the duty, and source for those files must be available. **(c) NOT BUNDLEABLE** — the license bars commercial redistribution, or its terms are ambiguous/conditional, or the artifact is a server stack whose "bundle" is absurd; it stays owner-run or owner-downloaded, or ships later as a downloadable pack, with the reason named. Model weights always get their OWN verdict, separate from their engine's. The verdicts below are this round's readings from the projects' own texts; none is final until **BUNDLE-AUDIT-1** records it, and ambiguous or conditional terms (revenue thresholds, registration duties) are never decided by the audit or by any council member — the audit prepares the evidence, **the final legal call is Kyle's**. This doctrine applies track-wide: earlier rounds' tools receive verdicts through BUNDLE-AUDIT-1 as they are next touched (provisional readings: ripgrep MIT/Unlicense and Tesseract Apache-2.0 look (a)-clean; FFmpeg looks (b) with its LGPL/GPL build split). It also supersedes round five's "Athena bundles none of them" hosting model for verdict (a)/(b) tools — the plan layers are distribution-agnostic: the same gated plan drives the tool whether it arrived bundled, in a pack, or owner-installed.

**Edition realism:** the phone bundle takes nothing from this round — every creation tool here is GPU-bound, hundreds of MB, or a server stack; the phone creation story is capture and hand-off to the owner's PC (license is not the blocker; physics is). The PC base bundle takes small (a)-clean binaries where size is sane. The heavy creation stack ships as **downloadable PC Creation Packs** — the model-editions pattern: registry-pinned, SHA-verified, license-labeled downloads the owner fetches once. Owner-run/owner-downloaded remains the home for (c) verdicts.

This round also supersedes round five's skip of Blender/Kdenlive and its "later-maybe" on ComfyUI: Kyle has now asked for creation explicitly, and each of those three has a concrete programmatic drive surface (ComfyUI's local API, Blender's headless Python API, Kdenlive's MLT render path) that round five found lacking. Licenses below were checked against the projects' own repos/docs on 2026-12-07 unless marked otherwise; adoption gate 1 still re-verifies and pins the exact artifact, version and SHA.

### Bundle verdicts (round six; provisional until BUNDLE-AUDIT-1 records them)

| Candidate | License | Verdict | Placement |
|---|---|---|---|
| Silex | AGPL-3.0 | (b) obligations | PC pack, or owner-run service |
| Webstudio core | AGPL-3.0-or-later | (b) obligations | alternate to Silex — pick one |
| Webstudio sdk-components-animation | proprietary EULA | (c) not bundleable | excluded entirely |
| Hugo | Apache-2.0 | (a) clean | PC bundle |
| Astro | MIT | (a) clean | PC pack (Node toolchain size) |
| Eleventy/11ty | MIT | (a) clean | PC pack (Node toolchain size) |
| GrapesJS | BSD 3-clause | (a) clean | future in-app component (BSD permits linking, with attribution) |
| ComfyUI engine | GPL-3.0 | (b) obligations | PC Creation Pack |
| Invoke | Apache-2.0 | (a) clean | PC pack (optional workbench, not base bundle) |
| FLUX.1 [schnell] weights | Apache-2.0 | (a) clean | PC Creation Pack (size) |
| FLUX.1 [dev] family weights | Non-Commercial | (c) not bundleable | owner-downloaded only, personal use, labeled |
| SDXL weights | OpenRAIL++-M / Stability Community (conflicting texts) | (c) not bundleable — pending | owner-downloaded until audit + Kyle's call |
| Krita / GIMP / Inkscape | GPL family | (b) obligations | not bundled — hand-off (no drive surface) |
| Upscayl | AGPL-3.0 | (b) obligations | PC pack candidate; its bundled model weights need their own audit line |
| rembg | MIT | (a) clean | PC pack candidate; its model weights audited separately before any model rides along |
| Wan 2.2 weights | Apache-2.0 | (a) clean | PC Creation Pack only (size; never phone/base) |
| CogVideoX weights | varies by checkpoint | (c) pending verification | owner-downloaded until per-checkpoint audit |
| Kdenlive / MLT | GPL | (b) obligations | PC pack candidate for the render runtime; editor owner-run until audit fixes the pack shape |
| Shotcut | GPL | (b) obligations | alternate; not bundled (duplicates Kdenlive family) |
| OBS Studio | GPL-2.0 | (b) obligations | not bundled — hand-off |
| Playwright framework | Apache-2.0 | (a) clean | PC Dev pack; its browser binaries carry their own licenses — audited before they ride a pack, else first-run download on the owner's machine |
| Lighthouse | Apache-2.0 (per project repo; not re-fetched this round) | (a) clean, provisional | PC Dev pack |
| Blender | GPL (binaries GPLv3-or-later) | (b) obligations | Optional download or the owner's own copy, in use since BLENDER-1 ([BLENDER.md](BLENDER.md)) |
| FFmpeg | LGPL-3.0-or-later (the build used) | (b) obligations | Optional download, in use since MOVIE-1 ([VIDEO_EDITOR.md](VIDEO_EDITOR.md)) |
| Krita, GIMP, Inkscape, Kdenlive, Audacity, OpenToonz | GPL; OpenToonz BSD-3-Clause | (b) not distributed | Installed from their makers by Windows' own installer when the owner presses Get it, since PROGRAMS-1 ([CREATIVE_PROGRAMS.md](CREATIVE_PROGRAMS.md)) |
| Godot engine + export templates | MIT | (a) clean | PC pack |
| Penpot | MPL-2.0 | (b) obligations (light, file-level) | owner-run (server stack) |
| Audacity / LMMS / MuseScore | GPL family | (b) obligations | not bundled — hand-off (no integration) |

### Websites
- **Silex** (AGPL-3.0, verified in its repo): https://github.com/silexlabs/Silex — visual builder for static sites, non-profit (Silex Labs), no premium tier, exports clean static HTML/CSS the owner can host anywhere. Owner-run service or its desktop app. Athena's integration: she scaffolds and edits the site's content files in an owner-admitted folder through the normal file gates and stages the build/export; Silex itself stays the owner's visual surface. Silex ships an MCP server in its desktop app — that stays behind the round-two MCP deferral, like every MCP surface.
- **Webstudio** (AGPL-3.0-or-later core, verified in its README): https://github.com/webstudio-is/webstudio — Webflow-grade visual canvas, self-hostable, sites can be hosted anywhere. Alternative builder in the same plan shape as Silex — pick one at adoption, not both. Honest flag from its own README: the optional `sdk-components-animation` package is proprietary under a Webstudio EULA; it is excluded from any Athena path.
- **Code-first generators Athena drives directly:** Hugo (Apache-2.0), Astro (MIT), Eleventy/11ty (MIT) — licenses per the project repos, re-verified at gate 1. Fixed CLI build argv over one owner-admitted project folder; a Silex project is a valid build source (Silex is itself built on 11ty + GrapesJS). Publishing is a separate fingerprint-confirmed action, never part of the build plan (ADDON-CREATE-WEB-1).
- **GrapesJS** (BSD 3-clause, per its README): https://github.com/GrapesJS/grapesjs — a builder FRAMEWORK, not a user tool. Noted only as the possible in-app page-builder component of a future Athena release; no add-on task this round.

### Images
- **ComfyUI** (GPL-3.0, verified in its repo): https://github.com/Comfy-Org/ComfyUI — the local generation engine: node workflows behind a local API, which is exactly the shape Athena's plan layers speak. Ships in the PC Creation Pack under its (b) verdict (owner-run install is the fallback); Athena stages pinned workflow templates only, prompts pass the Aegis input screen, outputs land in admitted folders. Two hard rules from ComfyUI's own README: it can run fully offline (`--offline`), and that is the only supported configuration here — its optional paid partner/API nodes and Comfy Cloud are excluded, and any workflow containing them is refused at plan time. Custom nodes are arbitrary third-party code: only pinned, reviewed node packs, installed by the owner, never fetched by a plan. PC tier only (GPU); the phone tier is excluded (ADDON-CREATE-IMG-1).
- **Models are separate licenses, always:** FLUX.1 [schnell] is Apache-2.0 (verified in Black Forest Labs' own model table) — the clean default candidate. The FLUX.1 [dev] family (dev, Fill, Canny, Depth, Redux, Kontext) is under the FLUX.1-dev Non-Commercial License (verified, same source) — personal use only, labeled non-commercial in the UI, never a silent default and never for anything sold. SDXL: Invoke's model table lists OpenRAIL++-M, while Stability's own downloads carry the Stability Community License (free under $1M revenue) — gate 1 must pin which license text governs the exact weights file before SDXL is offered. VRAM floors from Invoke's model table (fetched 2026-12-07): SDXL 8 GB, FLUX.1 10 GB class — floors to re-measure on the rig, not promises.
- **Invoke** (Apache-2.0, verified in its repo): https://github.com/invoke-ai/InvokeAI — the polished-canvas alternative front-end over the same model families. Noted as the owner's hand-off workbench; Athena's plan layer targets ComfyUI's API first (one engine, one gate).
- **Editors are hand-offs, not integrations:** Krita, GIMP, Inkscape (all GPL family; licenses per project sites, re-verify if ever boarded) — Athena hands the generated file to the owner's editor at their click, nothing more. Round five's position stands for these.
- **Utilities in the same plan family:** Upscayl (AGPL-3.0) upscaling and rembg (MIT) background removal as small fixed-argv local jobs (licenses per project repos, re-verify at gate 1).

### Video
- **Generation rides the ComfyUI plan family:** Wan 2.2 (Apache-2.0, verified in its repo): https://github.com/Wan-Video/Wan2.2 — integrated into ComfyUI upstream. VRAM honesty from Wan's own README: the TI2V-5B model generates 720p at 24fps on consumer-grade cards "like 4090" (24 GB class); the 14B models want ~80 GB VRAM on a single GPU without offload — datacenter class, not a consumer promise, and the plan must refuse them on consumer hardware profiles with the reason stated. PC tier only; no video generation on the phone tier. CogVideoX is the alternate model family inside ComfyUI; its license varies by checkpoint — verify per weights file at gate 1 (ADDON-CREATE-VIDEO-1).
- **Editing/render:** Kdenlive (GPL) project files are XML data — Athena can author a project (owner-selected clips, order, titles) through the file-write gate and stage one fixed render through the MLT/melt path. Shotcut (GPL) is the same family; pick one at adoption. Licenses per project sites, re-verify at gate 1.
- **OBS Studio** (GPL): capture is a live human activity — hand-off only; round five's position stands. FFmpeg (round two) already covers file-level media jobs.

### Coding (Dev Edition)
- **Playwright** (Apache-2.0, verified in its repo): https://github.com/microsoft/playwright — Athena builds a site, then proves it: a plan layer stages fixed Playwright test templates against the owner's local build (pages load, internal links resolve, layout holds at phone and desktop widths, screenshots at both). Local/staging targets by default; any other target needs the owner's explicit per-plan confirmation naming the host. Caller-supplied test code is refused — templates only, the ADDON-DATA-PLAN-1 rule. A Lighthouse audit report rides as a second fixed template (license per project repo, re-verify at gate 1) (ADDON-DEV-TEST-1).
- Prettier/tree-sitter-class formatting and parsing stay inside the shipped ADDON-CODE-PLAN-1 family (ast-grep/Ruff) — no new task.
- Local code models (the Qwen Coder family) are model-registry entries under docs/MODEL_POLICY.md, not add-ons — the same distinction as Ollama in round four. Continue/Aider/OpenHands stay skipped as rival agents (rounds four and five stand).

### Create broadly
- **Blender** (GPL — blender.org's license page: source GPLv2-or-later, distributed binaries GPLv3-or-later; verified 2026-12-07): https://www.blender.org/about/license/ — the most Athena-drivable creative tool in this round: a full Python API and a headless mode (`blender --background --python`). Plan layer stages fixed bpy script TEMPLATES only (turntable/product renders, scene assembly from owner assets, batch material swaps) — a caller-supplied Python field is refused in every spelling, because a bpy script is arbitrary code execution; the rendered script text is shown in the plan for owner review. Two facts from blender.org itself, disclosed in every plan: artwork and output created with Blender are the owner's sole property; and a bpy script, if the owner publishes it, must be shared under a GPL-compatible license (ADDON-CREATE-3D-1).
- **Godot** (MIT, verified in its repo): https://github.com/godotengine/godot — games. Athena authors project/scene files as data through the file gates and stages headless export builds as fixed jobs; export templates are owner-installed. Noted this round; a plan task follows once the web/image/video plans prove the pattern.
- **Penpot** (MPL-2.0, verified in its repo): https://github.com/penpot/penpot — owner-run design service (the Stirling/SearXNG hosting model). Athena's surface this round is export hand-off (SVG/CSS/HTML out); Penpot's MCP server and API stay behind the round-two MCP deferral.
- **Audio/music:** Audacity (GPL) is a hand-off editor. LMMS (GPL) and MuseScore (GPL) are noted — Athena can already author MIDI and MusicXML files natively, the compatible-by-design pattern from round five (like Logseq/Excalidraw); no plan tasks this round. Licenses per project sites, re-verify if boarded later.

### Skip list this round
- Hosted or paid generation services, and ComfyUI's partner/API nodes and cloud (not local, not free, breaks the offline rule).
- A second image engine (Automatic1111/Forge): one engine (ComfyUI) behind one gate; Invoke covers the polished-canvas want as a hand-off.
- Any non-commercial-licensed model as a default, or for sold work (the FLUX.1 [dev] family) — allowed only as an explicitly labeled personal-use option.
- An in-app GrapesJS builder — framework noted, not a user add-on this round.
- Rival agent platforms and front-ends (rounds four/five stand).

Boarded from this round (plan layers first; execution waits on the native runners, HARNESS-GAP-TOOLS-6, like every plan family): ADDON-CREATE-IMG-1 (ComfyUI image generation), ADDON-CREATE-WEB-1 (static site build/publish), ADDON-CREATE-VIDEO-1 (Wan generation + Kdenlive/MLT render), ADDON-CREATE-3D-1 (Blender jobs), ADDON-DEV-TEST-1 (Playwright site tests), and BUNDLE-AUDIT-1 (the standing bundle gate every verdict above must pass before anything ships in an edition or a pack).

**The gate has landed:** `docs/BUNDLE_AUDIT.md` carries the audit checklist, the verdict-record format, the notices-file format, and the first three candidates recorded end-to-end from first-hand license receipts (`council/reviews/bundle-audit/`): Hugo BUNDLE-CLEAN, ComfyUI BUNDLE-WITH-OBLIGATIONS, FLUX.1 [dev] weights NOT BUNDLEABLE. The round-six verdicts above stay provisional until their own records land there.

## Round seven: connectors + research round (deep research, 2026-12-07)

Source: a dedicated deep-research pass (2026-12-07) over open-source local-AI tooling, email integration, and the connector architectures of ChatGPT / Claude / Gemini / Grok. Full report: `research_notes/athena-local-ai-tooling-email-research-20261207-2133/report.md` in the goal workspace. License claims below are marked **verified live** (the researcher opened the actual repo) or **index** (search-index / secondary source only). **Every index-level claim must be verified first-hand at BUNDLE-AUDIT-1 before it is pinned in the bundle manifest** — this round records research verdicts, not audit receipts.

### Email: the ranked shortlist (best local-first first)

1. **Himalaya** (https://github.com/pimalaya/himalaya) — **MIT OR Apache-2.0, verified live** (a secondary source claiming AGPL is wrong). Rust single binary: IMAP / SMTP / ManageSieve / JMAP / Gmail API / Microsoft Graph, local Maildir/mbox stores, JSON output on every command, and a **built-in MCP server** (`himalaya mcp`, writes gated behind `--allow-write`). Secrets are never stored by Himalaya — config points at a password command, which Athena aims at the OS keystore. Provider reality: Gmail = app password or OAuth2; Outlook = XOAUTH2/Graph only (passwords refused by Microsoft); Fastmail = app password or JMAP token; Proton = via the local Bridge; iCloud = app-specific password. Windows yes; Android constrained (background sync + keystore plumbing are the work, not the binary). **This is Athena's email engine.**
2. **Sync + index stack** (spawned binaries, copyleft at arm's length — never linked): mbsync/isync (GPL-2.0+) or OfflineIMAP (GPL-2.0+) → Maildir → notmuch or mu (GPL-3.0+, Xapian; notmuch is Windows-via-WSL only). The strongest offline triage/search/summarise story — the local LLM reads the local index, not a server. Licenses per index; verify at audit.
3. **Thunderbird MailExtension path** (MPL-2.0) — integrate-with for owners who already run Thunderbird (MailExtension + localhost bridge; the MCP forks gate sends behind review by default — the right Aegis default). Not bundleable as Athena's own engine.
4. **Read-only IMAP MCP pattern** (small community servers — read-only by design, BODY.PEEK, TLS enforced). Right shape for Aegis, but young/small projects with **index-only licenses — pin exact versions and audit before any use**; largely redundant once Himalaya's own MCP ships.
5. **Android:** K-9 / Thunderbird for Android (Apache-2.0) stays the user's client; Athena interops at the IMAP/Maildir level. No in-K-9 integration is promised.

Adjacent: Radicale (GPL-3.0) fails as a user-run server but **passes as an app-managed localhost process on PC** (Athena starts it, dav-mcp points at it, the owner never sees it) — a fully local calendar/contacts store. GnuPG (spawned binary) covers PGP mail. Spam/phishing: Bogofilter (GPL-3.0+, best in-app shape) + the local LLM as second-stage classifier. **Aegis caveats for all email:** message content is untrusted prompt-injection input — a message body never triggers tool calls; read-only first; send/delete/move always confirmation-gated; credentials only via OS keystore / password-command, never in config files or the model's context; an OAuth token is cloud-account access even when processing is local.

### Connector architecture: Athena as a local MCP host

All four big assistants converged on **MCP + OAuth + per-action confirmation** — but ChatGPT, Claude and Grok run the MCP servers in the vendor's cloud (Claude's custom connectors are reached from Anthropic's servers and cannot touch localhost at all). Athena inverts the topology:

- **Athena is the MCP host.** One in-app MCP client (official SDKs, Apache-2.0/MIT family) with a **signed connector registry**: each connector is a pinned, hash-verified server package + a manifest declaring transport (stdio-local preferred), its tool list with read/write/destructive annotations, required scopes, credential type, and a declared offline level (`full` / `cached-read` / `none`, shown in the UI before connecting).
- **Aegis is the permission layer, read-only by default.** Per-tool policy in four states — Always allow / Auto-review / Needs approval / Blocked (Grok's model); any tool not explicitly annotated read-only is treated as a write (ChatGPT's rule); send/delete-class actions always confirmation-gated with the exact payload shown (Claude's Gmail default). **Tool definitions are fingerprinted at approval time** — a server update that changes a tool description is a security event requiring re-approval (the MCP rug-pull pattern).
- **Credentials live in the OS keystore**, brokered by Athena into the spawned server's environment per session (the stdio model has no OAuth — the server takes credentials from its environment), or held as refresh tokens Athena mints access tokens from for remote servers. Tokens never enter the model's context. On-device OAuth, where a cloud API is used at all: authorization code + PKCE (S256) in the system browser, loopback redirect on desktop / Custom Tab on Android, least-privilege scopes requested incrementally.
- **Default connectors are open-standards connectors** (Himalaya for mail, dav-mcp for calendar/contacts, local Git/filesystem patterns) — zero vendor registrations, full offline degradation on synced data. Cloud-API connectors are opt-in upgrades, each labelled in the UI with what leaves the device.

### The Google finding (decides the Gmail path)

Gmail read scopes are **restricted scopes**. A public product shipping one Gmail client ID must pass Google's restricted-scope verification, and — if restricted data reaches the developer's servers — an **annual CASA security assessment** (Google-cited assessor fees ~$500–$4,500/yr; labs list ~$675–$5,400; figures per research, index-level). Unverified operation is capped at 100 users lifetime; Testing-mode refresh tokens expire every 7 days. Athena's mitigations, in order: on-device processing is the factual basis for arguing the assessment tier down (it does not remove verification); the BYO-client-ID path shifts the burden to the user (a real onboarding cliff); and the default path avoids the Gmail API entirely — **IMAP + app password requires no Google registration, verification or assessment at all. Default Gmail path = IMAP + app password (via Himalaya); the Gmail API path is opt-in, BYO client ID (google_workspace_mcp, MIT, verified live) until verification is budgeted.** By contrast: GitHub allows a shipped client ID trivially (the official github-mcp-server, MIT verified live, ships its own OAuth app; PATs need no registration), and Microsoft's multi-tenant public client ID is established practice (rclone / Evolution / Softeria precedent; tenant admin consent is the friction). Apple/iCloud has no API at all — IMAP/CalDAV with app-specific passwords, which is also how ChatGPT's iCloud connectors work.

### Top 15 (user value × bundleability, in-app filter applied)

1. **MCP host/client core + connector registry** (official MCP SDKs; Apache-2.0/MIT family; servers repo Apache-2.0-new / MIT-existing, verified live) — the multiplier for everything below.
2. **Himalaya** (MIT OR Apache-2.0, verified live) — email engine + built-in MCP.
3. **GitHub MCP server, local** (github/github-mcp-server; MIT, verified live) — ~92 tools / 22 toolsets, `--read-only` mode; load only needed toolsets.
4. **sqlite-vec** (MIT OR Apache-2.0, index) — embedded vector search beside SQLite FTS5.
5. **age** (BSD-3-Clause, index) — encryption for mail stores, backups, vault exports.
6. **RapidOCR / PP-OCR** (Apache-2.0 code + weights, index) — photo/receipt/CJK OCR; the gap next to Tesseract.
7. **Docling** (MIT, index) — document parsing for RAG; complements MarkItDown.
8. **dav-mcp** (MIT, index, repo header) — CalDAV/CardDAV/VTODO connector against any DAV server.
9. **google_workspace_mcp** (MIT, verified live) — the Gmail-API power path, BYO OAuth client.
10. **Valhalla + MapLibre** (MIT / BSD-2 reported, index) — offline maps/routing with per-region tiles (OSM data is ODbL).
11. **Wasmtime (Win) / WAMR (Android)** (Apache-2.0 WITH LLVM-exception, index) — capability sandbox for skills/plugins.
12. **MediaPipe Tasks** (Apache-2.0 SDK, index; some models carry separate terms) — on-device vision.
13. **Argos Translate library** (MIT OR CC0, index) — offline translation packs; **the library, not the AGPL LibreTranslate server**.
14. **MCP reference-server set, hardened** (Apache-2.0-new / MIT-existing, verified live) — Filesystem/Fetch/Git/Memory/Time patterns; reference-grade, harden before shipping.
15. **ms-365-mcp-server** (MIT, index, repo header) — Outlook/Microsoft 365 connector; preset-restricted + read-only under Aegis policy.

Honourable mentions: WhisperX (BSD-2-Clause, verified live; PC-only diarisation sidecar), KDBX vault libraries (embeddable route to Athena's own credential vault), BERTopic (MIT, index; PC feedback clustering), Czkawka core/CLI (MIT, index), Parakeet-v3 via sherpa-onnx (CC-BY-4.0 weights), Mosquitto/Paho (EPL-2.0/EDL), Bogofilter (GPL-3.0+).

### Traps this round (do not bundle / do not ship)

- **Mealie is AGPL-3.0 — not MIT** (verified live; a comparison site claiming MIT is wrong), and server-shaped: it fails the strict in-app test. Not a bundleable library.
- **Tandoor Recipes is AGPL-3.0 + Commons Clause** (verified live) — the Commons Clause selling exception makes it **not legally bundleable into a commercial product. Reject.**
- **Mailspring's repo license is GPL-3.0** whatever its marketing pages say — recommend against bundling; integrate-with at most.
- **Immich fails twice:** AGPL-3.0 code shaped as a 4-container server + Postgres (fails the in-app test), **and** its default InsightFace `buffalo_l` face models are non-commercial research only. Neither the app nor its face models ship.
- **MusicGen / AudioCraft: code MIT but weights CC-BY-NC-4.0 — do not ship.** Same class: F5-TTS weights (CC-BY-NC) and XTTS-v2 (Coqui Public Model License, non-commercial) rejected; Stable Audio Open is revenue-capped.
- **pyannote diarisation weights are Hugging Face-gated** (CC-BY-4.0 per several sources, plus terms acceptance; one source claims a paid commercial licence for pretrained weights) — **do not silently bundle; per-checkpoint legal review first** (Kyle's call, like every ambiguous-terms case). NVIDIA Sortformer checkpoints vary the same way (v1 CC-BY-NC-4.0 gated, v2.1 CC-BY-4.0).
- **Meetily's diarisation / speaker ID is Pro-only** ($10/user/mo) — the MIT Community edition (verified live) has no diarisation. Meetily is a pattern/reference, not a bundle.
- **GongRzhe/Gmail-MCP-Server is ARCHIVED (2025-08-06) — do not ship.** Same class: the old MCP reference GitHub/Drive/Slack servers in `servers-archived` are deprecated; Google's official Gmail MCP is a remote-only proprietary service (and deliberately has no send tool) — an optional remote connector, never the default.
- **Marker:** code Apache-2.0 but its Surya weights are modified OpenRAIL-M (revenue-capped) — do not bundle blindly.
- **SimpleLogin and addy.io self-hosting fail the in-app test** (AGPL-3.0; Postfix + Postgres + containers); their hosted services are non-local exceptions only. **Stalwart** (AGPL-3.0 mail server) likewise fails — a mail server is not an in-app component. **EMQX ≥ 5.9 is BSL 1.1**, not Apache — avoid for MQTT.
- **Structured debate / decision analysis for end users is honestly a prompting/playbook layer** on the local LLM (steelman → red-team → pre-mortem → decision matrix) — no mature bundleable tool exists; promptfoo (MIT) / garak (Apache-2.0) / PyRIT (MIT) are Aegis **self-test** tooling, not user features. Action-item extraction is likewise a prompting layer over transcripts, written to CalDAV VTODO via dav-mcp.

### Boarded from this round

CONNECTOR-MCP-1 (Athena as local MCP host + signed connector registry), ADDON-EMAIL-1 (Himalaya email plan layer), CONNECTOR-GITHUB-1 (GitHub MCP connector plan), CONNECTOR-CAL-1 (dav-mcp calendar/contacts connector plan), ADDON-TOOLS-R7-1 (bundle-audit queue for the round-seven clean picks — sqlite-vec, age, RapidOCR, Docling, Argos Translate library — through BUNDLE-AUDIT-1, first-hand license verification included). Execution still waits on the native runners (HARNESS-GAP-TOOLS-6) and, for connector execution, the MCP host core itself.
