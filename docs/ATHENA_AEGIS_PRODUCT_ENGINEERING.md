# Athena + Aegis — Product Engineering Plan
**Qwen-first local AI harnesses | Windows and Android | 2026-11-19**

This document coordinates the development team and future agents working on the
private application source. Treat the marketing website as a concept preview,
not as evidence of shipped native capability.

## Non-negotiable contract

- **One install, two modes:** Athena (intelligence/research/creation) and Aegis
  (defensive risk review), sharing the local Qwen runtime and consistent Greek
  visual identity. The toggle cannot disable real security enforcement.
- **Qwen is the execution engine:** planned Windows Qwen3.5-4B, Android standard Qwen3.5-4B on Hexagon and Lite Qwen3.5-0.8B on CPU (PHONE-LINEUP-1). The public customer install carries the compatible runtime, notices, and engines. Models and the voice download the first time you start Athena. After that first download the reviewed model weights and needed assets are on the device. No hidden cloud model
  fallback, API provider accounts, or accidental dependency on a PC for Android.
- **Safety is native, not decorative:** the Aegis persona is not a security
  boundary. A release must bring the Python harness's input screen, tool approval
  gate, output scan, and measured evaluations to the native app layer.
- **Upgradeable for the lifetime of the product:** maintain signed app releases,
  versioned policy packs, verified model provenance, reproducible release tools,
  backward-compatible state migrations and staged rollout/recovery procedures.
- **Human control:** no silent autonomous code patching, expense, credential
  exfiltration, model replacement or installation. User-visible release notes
  and explicit acceptance for consequential changes.

The standard PC customer artifact is the small Windows installer containing both modes,
the inference runtime and notices. Models and the voice download the first
time you start Athena. An older self-contained MSIX builder can still put
the complete local Qwen model in the package; no public release is made
that way. Windows handles same-publisher package
upgrades. The signed NSIS updater is a separate build configuration.

## M0 — Update infrastructure (started, source only)

**Implemented in source**
- Windows optional `signed-updates` build feature with Tauri updater, pinned
  operator-supplied key, official HTTPS release endpoint, signed-version check,
  manual update confirmation and progress channel.
- An in-app Updates & Versions center that fails closed in browser, Android or
  unsigned developer builds.
- Release staging, digest validation, structural Minisign metadata validation,
  and immutable signed release feed generator.
- CI test cases for malformed releases, pinned URL, schema validation, and
  Qwen-first IPC. Default customer installation is not yet available.

**Still required**
- Review signing keys and release key backups; Windows Authenticode certificate.
- Build real bundled Windows Qwen3.8 model/runtime against test GPU hardware.
- Publish a real immutable signed package and feed, then perform full end-to-end
  v1 → v2 upgrade and interrupted-download tests on clean Windows.
- Create Android installer/update ownership and user-consent flow *after*
  native Android inference works.
- Build encrypted, user-owned local conversation persistence and migrations
  before promising session restoration across updates.
- Add emergency recovery and explicitly approved rollback tooling; none exists
  today.

## M1 — Make Qwen inference production-capable

Windows:
- Pin vetted Qwen GGUF, conversion/quantization version, llama.cpp commit,
  model license, and tokenizer/chat-template test cases.
- Verify streaming token delivery, true cancellation, restart/recovery, bounded
  context/memory, GPU detection and VRAM/RAM fallback.
- Benchmark RTX 5090 and minimum supported Windows devices. Publish measured
  latency, token/sec, RAM/VRAM, disk use and crash rates by device.
- Reasoning output never becomes the answer: an inline leading `<think>`
  block (servers without a reasoning parser, or templates that inject the
  opening tag) is stripped at both provider boundaries
  (`athena/reply_text.py`, `src-tauri/src/reply_text.rs`), and a reply that
  is only reasoning fails closed with a clear error (GROK-REASONING-STRIP-1).
  Still owed: a rig session with Qwen4 served without a reasoning parser.
- Avoid exposing local runtime API keys in process arguments when a protected
  authentication option exists; validate process isolation and local-only bind.

Android:
- Implement an on-device Qwen3.5-4B native runtime with compatible quantized
  weights, tokenizer, cancellation, lifecycle and Android storage constraints.
- Validate real devices, thermal throttling, CPU/GPU/NPU capability, battery,
  accessibility, and Android background restrictions.
- Website-direct **signed** distribution. Models and the voice download the
  first time you start Athena; after that first download the model is local.
  Confirm offline chat works once that download has finished.
- Preserve installation identity and APK signer across every upgrade.

## M2 — Make Aegis an actual enforcement layer

- Port the independently evaluated Python Aegis instruction pack, normalized
  input screening and output secret-shape protections to a native, versioned,
  testable layer. Re-run both attack and legitimate-control suites; do not copy
  regexes without measuring overrefusal.
- Introduce a typed tool/action broker with deny-by-default capabilities:
  file read/write scopes, shell, network, browser, GitHub, finance and contacts.
  Every proposed action receives policy evaluation and a scoped human
  approval *before* execution.
- Build a visible approval receipt and audit log with minimal user data.
  Never hide or auto-confirm high-impact operations.
- Keep the protection layer active in Athena mode as well as Aegis mode.
- Red-team novel injection/secret exfiltration attacks and measure false
  positive rate, genuine task success, and regressions on untouched holdouts.

## M3 — Best-in-class agent experience

- Incremental streaming chats, projects and tasks, safe file attachments,
  search over user-authorized local documents, citations and reproducible
  work products.
- Long-form planning and agentic workflows that pause for approvals. Tool
  outputs are untrusted; end-to-end progress is inspectable and cancelable.
- Owner-controlled persistent memory with transparent provenance, encrypted
  on-device storage, clear deletion and backup/export controls.
- Model diagnostics and optional hardware-specific optimizations; every
  runtime change goes through independent evals.
- Accessibility, keyboard navigation, Android touch targets, offline status,
  actionable errors, animations/battery controls and opt-in voice.

## M4 — Continuous development and update governance

Every change enters a staging branch, is tested and peer reviewed, and includes
an explicit compatibility/release impact. Proposed AI-generated changes cannot
bypass review or the independent tests. Release operator alone controls signing
keys and publishes approved artifacts. Maintain three separately versioned
components: application binary, model artifact/runtime, and Aegis policy pack.
Promote only on evidence: security evals, code tests, native build, artifact
integrity checks, hardware benchmark, installer migration and rollback drill.

### Success criteria before calling either product ready

1. Windows clean install includes verified Qwen and answers a real prompt
   without another device or cloud.
2. Android clean install includes verified Qwen and answers real prompts
   on tested supported phones, without another device or cloud.
3. Aegis applies *native* input, output and tool/action gates regardless
   of the selected persona.
4. Signed Windows updates cannot install unsigned, mismatched or downgraded
   packages; Android upgrades keep signing identity, OS confirmation and
   user data.
5. Sessions/memory migrate across a signed update with verified data
   integrity, backups and a tested recovery path.
6. Actual performance, false-refusal/attack success, accessibility,
   storage and battery measurements are recorded and reviewed.
7. All features on the website correspond to real, reproducible product
   functionality; experimental capabilities are labeled.

**Do not interpret this roadmap as finished code or a product guarantee.**
