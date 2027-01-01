# Reference model inputs for device testing

| Edition | Tested quantization | Bytes | SHA-256 | Immutable upstream file |
| --- | --- | ---: | --- | --- |
| Windows | Qwen3.5-4B Q4_K_M | 2,740,937,888 | `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4` | [unsloth GGUF](https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/blob/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf) |
| Android standard (PHONE-2B-1, from 2026-12-23) | Qwen3.5-2B Q4_K_M | 1,280,835,840 | `aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223` | unsloth/Qwen3.5-2B-GGUF@f6d5376be1edb4d416d56da11e5397a961aca8ae |
| Android selectable (the pre-2026-12-23 standard) | Qwen3.5-4B Q4_K_M | 2,740,937,888 | `00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4` | unsloth/Qwen3.5-4B-GGUF@e87f176479d0855a907a41277aca2f8ee7a09523 |
| Android Lite | Qwen3.5-0.8B Q4_K_M | 532,517,120 | `bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517` | unsloth/Qwen3.5-0.8B-GGUF@6ab461498e2023f6e3c1baea90a8f0fe38ab64d0 (full HF revision; official Qwen/Qwen3.5-0.8B Apache-2.0, no official GGUF) |

PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST: "Make 4B Hexagon the phone Athena"; "We can offer the 0.8b option also for slower phones"): one binary, two variants (`build_android.py --variant standard|lite`, default standard), the signed `phone-variant` asset selecting a pinned model only. Standard is the 4B on Hexagon HTP0 or a reason-coded error, never CPU — Fold7 fixed test build 16.4 tok/s (105 tokens, context 314/12,288, prompt 414 tok/s, first token 0.5 s) vs 6.8 tok/s CPU, one phone/test package, repo-built APK device gate still owed. Lite is the 0.8B on the bundled CPU runner with no Hexagon libraries (stage clears stale staging, pack rejects any); Kyle tested the 0.8B build ("It works good", no tok/s), Lite variant packaging not device-tested yet, scores unmeasured. Windows keeps the 4B as a first-start download. On Android, record actual phone model, Android version, free storage, the first-start download, and a later conversation with the network off.

**Superseded for the Android standard by PHONE-2B-1 (Kyle, 2026-12-23: the 4B is "way to slow" on a phone, then "Qwen3.5 2B"):** a new phone now starts with the 2B in the table above, on Hexagon or on the CPU runner where Hexagon does not start — the runner used is stated honestly, never dressed up. The 4B stays a selectable phone model under Models, and the 0.8B is Lite / the low-memory start. The Fold7 numbers in the paragraph above are the 4B test build's, not the 2B's: no speed on a real phone is known yet for the 2B. See `docs/MODEL_POLICY.md` ("Current direction").

## Pin status (Kshot, 2026-12-06)

The earlier Windows 27B pin (`e00082f779fa385cee8c68a3ec8833a75778cc87272240b942f74e0b8243e520`,
16,810,714,336 B, PR #51 / Bionic) is historical only. LOCAL-QWEN4-1
already flagged it as not matching a later on-disk 27B file, and the
27B plan has been dropped. Do not reuse it.

**Hermes** should confirm the 4B file on Kshot's PC matches
`00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4`
(2,740,937,888 bytes) and record VRAM, tokens/sec and context length
(HERMES-QWEN35-MEASURE-1). This file does not invent a new hash,
size, quant name, or download URL.

Packaging operators must include the model and runtime notices and confirm redistribution of their selected artifacts. Production keystores and certificate credentials stay in the signing environment. Publish a release only after measuring the installed app.

## RTX 3090 Windows build

Use the b12521 `llama-b12521-bin-win-cuda-12.4-x64.zip` and `cudart-llama-bin-win-cuda-12.4-x64.zip` from the [upstream release](https://github.com/ggml-org/llama.cpp/releases/tag/b12521). The reference staging command verifies both archives against their published SHA-256 values, includes their companion DLLs and checks the GGUF against the measured reference. Supply the applicable model, quantization, llama.cpp and CUDA notices after redistribution review. From the app directory run:

```powershell
python release/prepare_reference_pc.py --model PATH_TO_GGUF --runtime LLAMA_CUDA_ZIP --cuda CUDART_ZIP --voice PATH_TO_KOKORO_DIR --notice MODEL_NOTICE --notice QUANTIZATION_NOTICE --notice LLAMA_NOTICE --notice CUDA_NOTICE --license-reviewed
npm run desktop:build -- --publisher "PUBLISHER_SUBJECT" --certificate CERTIFICATE_THUMBPRINT --inventory release/private/reference-pc/inventory.json
```

`--voice` is required (KOKORO-BOTH-APPS-1): the extracted `kokoro-multi-lang-v1_0` folder; its five files are verified at the repo pins, staged into the app resources and written into `inventory.json` as `voice/kokoro/*`, and the installer refuses an inventory without them and always builds the neural-voice engine.

Before running the hardware test, account for any already-resident model on the GPU. The published 3090 reference measurements originally used a single resident 27B model; the current Windows plan uses the 4B file above. Never stop another application's server as part of the installer.
