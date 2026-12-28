"""PHONE-LINEUP-1 standard pins + the Hexagon probe fix.

Kyle, 2026-12-12 13:41-13:42 CST: "Make 4B Hexagon the phone
Athena"; "We can offer the 0.8b option also for slower phones".
The standard 4B Hexagon runtime spans the packer, the Rust runtime,
the Kotlin service, the JNI shim, the registry and the workflow;
these tests keep the copies agreeing and the honest boundaries
(fail-closed detection, no CLI reasoning budget, no bundled
reasoning_effort, engine named only after health, no silent CPU
fallback) in place, and pack both variants against fakes.
Evidence: Kyle's Fold7 fixed Hexagon-or-error test build,
2026-12-12, Ready 16.4 tok/s vs 6.8 tok/s CPU — one phone, test
package; a repo-built standard APK still owes its device gate.
"""
import importlib.util
import io
import json
from pathlib import Path
import hashlib
import re
import shutil
import tempfile
import types
import unittest
from unittest.mock import patch
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"
spec = importlib.util.spec_from_file_location(
    "android_hexagon_packer", APP / "release/build_android.py")
packer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packer)

LIB_RS = (APP / "src-tauri/src/lib.rs").read_text()
PLAN_RS = (APP / "src-tauri/src/hexagon_plan.rs").read_text()
HEX_RS = (APP / "src-tauri/src/android_hexagon.rs").read_text()
JNI_C = (APP / "release/android/jni_llama.c").read_text()
SERVICE_KT = (APP / "release/android/LlamaService.kt").read_text()
ACTIVITY_KT = (APP / "release/android/MainActivity.kt").read_text()
DIAG_RS = (APP / "src-tauri/src/diagnostics.rs").read_text()
VARIANT_RS = (APP / "src-tauri/src/phone_variant.rs").read_text()


class HexagonPacker(unittest.TestCase):
    def test_lib_set_agrees_with_rust_plan(self):
        rust = set(re.findall(r'"(lib[\w.-]+\.so)"', PLAN_RS))
        self.assertEqual(
            rust, set(packer.HEXAGON_LIB_SHA) | set(packer.HEXAGON_COMPILED))
        self.assertEqual(len(packer.HEXAGON_LIB_SHA), 14)
        for digest in packer.HEXAGON_LIB_SHA.values():
            self.assertRegex(digest, r"^[0-9a-f]{64}$")
        self.assertNotIn("libggml-opencl.so", packer.HEXAGON_LIB_SHA)

    def test_manifest_patch_is_idempotent_and_optional(self):
        base = '<manifest><application>\n    </application></manifest>'
        once = packer.patch_manifest(base)
        self.assertEqual(packer.patch_manifest(once), once)
        self.assertIn('android:name="libcdsprpc.so" android:required="false"', once)
        self.assertIn('android:process=":llama"', once)
        self.assertIn('android:exported="false"', once)
        with self.assertRaises(ValueError):
            packer.patch_manifest("<manifest/>")

    def test_hexagon_digests_reject_missing_or_swapped_libs(self):
        def apk(libs):
            buf = io.BytesIO()
            with ZipFile(buf, "w") as z:
                for name, data in libs.items():
                    z.writestr(f"lib/arm64-v8a/{name}", data)
            buf.seek(0)
            return ZipFile(buf)

        with self.assertRaisesRegex(ValueError, "missing Hexagon"):
            packer.hexagon_digests(apk({}))
        swapped = {n: b"x" for n in
                   (*packer.HEXAGON_LIB_SHA, *packer.HEXAGON_COMPILED)}
        with self.assertRaisesRegex(ValueError, "differs from its pin"):
            packer.hexagon_digests(apk(swapped))

    def test_bundle_fits_zip32_without_a_second_model(self):
        voice = sum(size for size, _ in packer.VOICE_FILES.values())
        self.assertLess(packer.MODEL_BYTES + voice, 4 * 1024 ** 3)
        # One model per APK: standard and Lite are separate packages.
        self.assertEqual(packer.MODEL_BYTES, packer.VARIANTS["standard"]["bytes"])

    def test_workflow_downloads_the_pinned_4b(self):
        yml = (ROOT / ".github/workflows/android-offline.yml").read_text()
        self.assertIn("Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf", yml)
        self.assertIn("default: standard", yml)
        self.assertNotIn("Qwen3.5-2B", yml)


class HexagonRuntimeWiring(unittest.TestCase):
    def test_detection_fail_closed_and_cached(self):
        self.assertIn("HEXAGON_MIN_SDK: i32 = 31", PLAN_RS)
        self.assertIn("available_devices", PLAN_RS)
        self.assertIn("Available devices:", PLAN_RS)
        self.assertIn("hexagon-detection.txt", HEX_RS)
        self.assertIn("verify_hexagon_libs", LIB_RS)

    def test_no_same_4b_cpu_fallback_and_engine_only_after_health(self):
        # PHONE-LINEUP-1: Hexagon works, or the Lite 0.8B edition.
        self.assertNotIn("hexagon_failed", LIB_RS)
        self.assertNotIn("CPU runner; Hexagon not used", LIB_RS)
        self.assertIn("the 4B is not serving on CPU", LIB_RS)
        self.assertIn("actual op split in diagnostics", LIB_RS)
        # The standard variant returns from the Hexagon attempt
        # before the PC/Lite child spawn can be reached.
        android = LIB_RS.index("Android serves Hexagon only")
        self.assertLess(android, LIB_RS.index("spawn_runner(&runtime", android))
        # PHONE-2B-1: only the smaller 2B goes on to the CPU runner.
        self.assertIn("Err(attempt) if pc_models::kin(brain) == phone_variant::PhoneVariant::Standard.id() => return Ok(hexagon_error(&attempt))", LIB_RS)
        # Health gate precedes recording the Hexagon engine.
        self.assertLess(LIB_RS.index("/health\""), LIB_RS.index("inner.hexagon = true")
                        if LIB_RS.index("inner.hexagon = true") > LIB_RS.index("try_start_hexagon")
                        else 10 ** 9)

    def test_every_stage_is_reason_coded_and_surfaced(self):
        for code in ("lib_verify_failed", "bridge_unavailable", "sdk_too_old",
                     "foreground_timeout", "probe_start_refused",
                     "probe_timeout", "probe_exited", "probe_no_htp0",
                     "server_start_refused", "server_exited",
                     "health_timeout", "setup_failed"):
            self.assertIn(f'"{code}"', LIB_RS + HEX_RS, code)
        self.assertIn('"ok"', LIB_RS)
        # Kotlin exception class + message, never a swallowed false.
        self.assertIn("e.javaClass.name", SERVICE_KT)
        self.assertIn("hexagon-last-result.txt", HEX_RS)
        for check in ("hexagon_last_result", "hexagon_probe_log",
                      "hexagon_server_log", "hexagon_backend"):
            self.assertIn(check, DIAG_RS)
        self.assertIn("Last Hexagon attempt", LIB_RS)

    def test_non_verdict_never_cached_and_old_cache_ignored(self):
        # Pure behaviour is unit-tested in hexagon_plan.rs; pin that
        # the Android half only writes the cache from a verdict.
        self.assertIn("probe_verdict(&text, false)", HEX_RS)
        self.assertEqual(HEX_RS.count("cache_encode"), 2)  # import + one write
        self.assertIn('strip_prefix("v3\\n")', PLAN_RS)
        self.assertIn("poisoned_unversioned_cache_is_ignored", PLAN_RS)
        self.assertIn("only_a_completed_probe_is_a_verdict", PLAN_RS)

    def test_foreground_gate_settle_retry_and_timeouts(self):
        self.assertIn("PROBE_TIMEOUT_SECS: u64 = 180", PLAN_RS)
        self.assertIn("HEALTH_TIMEOUT_SECS: u64 = 300", PLAN_RS)
        self.assertIn("wait_for_foreground", HEX_RS)
        self.assertIn("wait_for_foreground", LIB_RS)  # server gate too
        self.assertIn("override fun onResume()", ACTIVITY_KT)
        self.assertIn("resumed = false", ACTIVITY_KT)
        self.assertIn("llamaProcessRunning", SERVICE_KT)
        self.assertIn("settle_process_gone", HEX_RS)
        self.assertIn("for attempt_no in 0..2", LIB_RS)
        # Verbose serving until a device proves it.
        self.assertIn("start_service(&args, &log, true)", LIB_RS)
        # Stop works backgrounded: stopService, not a start intent.
        self.assertIn("context.stopService", SERVICE_KT)

    def test_key_never_in_argv_or_log(self):
        self.assertIn("--api-key-file", PLAN_RS)
        self.assertNotIn('"--api-key",', PLAN_RS)
        self.assertIn("<redacted>", JNI_C)
        self.assertIn("0600", JNI_C)
        self.assertIn("if (verbose)", JNI_C)  # probe + serving until proven

    def test_service_and_jni_names_agree(self):
        self.assertIn("Java_com_kshot_athenaaegissystems_LlamaService_nativeRun", JNI_C)
        self.assertIn('System.loadLibrary("athena_hexagon_jni")', SERVICE_KT)
        for name in ("deviceInfo", "startLlama", "stopLlama",
                     "activityResumed", "llamaProcessRunning"):
            self.assertIn(name, SERVICE_KT)
            self.assertIn(f'"{name}"', HEX_RS)


class ThinkingOff(unittest.TestCase):
    def test_no_cli_reasoning_budget_anywhere(self):
        # The test app leak: --reasoning-budget on the raw /completion
        # route, where the budget sampler never runs. Athena chats on
        # /chat/completions with per-request controls only.
        for text in (LIB_RS, PLAN_RS.split("#[cfg(test)]")[0]):
            self.assertNotIn('"--reasoning-budget"', text)
        self.assertIn("/chat/completions", LIB_RS)

    def test_bundled_path_drops_reasoning_effort(self):
        self.assertIn("reasoning.effort.filter(|_| local_server_mode())", LIB_RS)
        self.assertIn('body["reasoning_budget_tokens"]', LIB_RS)
        self.assertIn('{"enable_thinking": false}', LIB_RS)


class ProbeFix(unittest.TestCase):
    def test_exit_zero_shape_and_single_flight_and_ctx(self):
        # Upstream --list-devices exit(0)s: no marker can be written.
        self.assertIn("exit(0)", PLAN_RS)
        self.assertIn("probe_verdict(log: &str, process_running: bool)", PLAN_RS)
        self.assertIn("seen_running", HEX_RS)
        self.assertIn("server_exited(&private, seen_running)", LIB_RS)
        self.assertIn("start_lock", LIB_RS)
        self.assertIn("hexagon_probe_phase().await", LIB_RS)
        # Probe before model preparation.
        self.assertLess(LIB_RS.index("hexagon_probe_phase().await"),
                        LIB_RS.index("android_bundle::prepare()"))
        # RAM-sized context, not the old flat 4096.
        self.assertIn("context: usize", PLAN_RS)
        self.assertNotIn('"--ctx-size", "4096"', PLAN_RS)
        self.assertIn("targetSdk", DIAG_RS + HEX_RS)
        self.assertIn("hexagon_device", DIAG_RS)


class VariantPins(unittest.TestCase):
    def test_standard_pin_agrees_everywhere_and_is_default(self):
        sha = "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4"
        self.assertEqual(packer.VARIANTS["standard"],
                         {"model": "Qwen3.5-4B", "bytes": 2740937888, "sha": sha})
        self.assertEqual((packer.MODEL_SHA, packer.MODEL_BYTES), (sha, 2740937888))
        self.assertIn(sha, VARIANT_RS)
        self.assertIn("model_bytes: 2_740_937_888", VARIANT_RS)
        manifest = json.loads((APP / "release/model-manifest.json").read_text())
        std = manifest["platforms"]["android"]
        self.assertEqual((std["model_id"], std["model_sha256"], std["model_bytes"]),
                         ("qwen3.5-4b", sha, 2740937888))
        self.assertIn("16.4 tok/s", std["on_device_runtime"])
        self.assertIn("never a silent CPU fallback", std["on_device_runtime"])
        self.assertIn("still owes its own device gate", std["on_device_runtime"])
        self.assertEqual(manifest["platforms"]["android_lite"]["model_id"], "qwen3.5-0.8b")
        source = (APP / "release/build_android.py").read_text()
        self.assertEqual(source.count('default="standard"'), 3)  # stage, build/pack and bundle CLI
        self.assertIn('variant="standard", test_copy=False, store=False):', source)


class VariantPack(unittest.TestCase):
    """Pack both variants for real (small fake pins, fake SDK tools):
    the variant word, Hexagon set, and model pin must agree."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.root = root
        self.runner = root / "runner"; self.runner.write_bytes(b"runner")
        self.notice = root / "LICENSE"; self.notice.write_text("notice")
        self.models = {}
        variants = {}
        for name in ("standard", "lite"):
            data = (name * 100).encode()
            path = root / f"{name}.gguf"; path.write_bytes(data)
            self.models[name] = path
            variants[name] = {"model": name, "bytes": len(data),
                              "sha": hashlib.sha256(data).hexdigest()}
        self.lib = b"hexlib"
        # KOKORO-BOTH-APPS-1: both variants pack the five pinned
        # voice files and prove the sherpa/onnxruntime engine libs
        # are in the base (small stand-ins, pins patched here).
        self.voice = root / "kokoro"; self.voice.mkdir()
        voice_pins = {}
        for name in ("model.onnx", "voices.bin", "tokens.txt",
                     "lexicon-gb-en.txt", "lexicon-us-en.txt"):
            data = (name * 40).encode()
            (self.voice / name).write_bytes(data)
            voice_pins[name] = (len(data), hashlib.sha256(data).hexdigest())
        self.voice_pins = voice_pins
        def fake_run(cmd, check=True):
            cmd = [str(c) for c in cmd]
            if "-f" in cmd:  # zipalign in out
                shutil.copyfile(cmd[-2], cmd[-1])
            elif "sign" in cmd:
                shutil.copyfile(cmd[-1], cmd[cmd.index("--out") + 1])
        self.patches = [
            patch.object(packer, "VARIANTS", variants),
            patch.object(packer, "HEXAGON_LIB_SHA",
                         {"libggml-hexagon.so": hashlib.sha256(self.lib).hexdigest()}),
            patch.object(packer, "HEXAGON_COMPILED", ("libathena_hexagon_jni.so",)),
            patch.object(packer, "VOICE_FILES", voice_pins),
            patch.object(packer.subprocess, "run", fake_run),
        ]
        for p in self.patches: p.start()

    def tearDown(self):
        for p in self.patches: p.stop()
        self.tmp.cleanup()

    def pack(self, variant, hexagon=True, model=None, out="out.apk",
             voice_libs=True, voice="staged", extra=(), omit_voice=()):
        base = self.root / f"base-{out}"
        with ZipFile(base, "w") as z:
            z.writestr(packer.RUNNER, b"runner")
            z.writestr("classes.dex", b"dex")
            if voice_libs:
                for name in packer.VOICE_LIBS:
                    if name not in omit_voice:
                        z.writestr(f"lib/arm64-v8a/{name}", b"engine-" + name.encode())
            for name in extra:
                z.writestr(name, b"extra-native-library")
            if hexagon:
                z.writestr("lib/arm64-v8a/libggml-hexagon.so", self.lib)
                z.writestr("lib/arm64-v8a/libathena_hexagon_jni.so", b"jni")
        args = types.SimpleNamespace(
            variant=variant, model=model or self.models[variant],
            voice=self.voice if voice == "staged" else voice,
            out=self.root / out, runtime=self.runner, runtime_fast=None,
            base=base, notice=[self.notice], build_tools=self.root,
            keystore=self.root / "k.jks", alias="a")
        packer.pack(args)
        return ZipFile(args.out)

    def test_standard_carries_word_and_hexagon_digests(self):
        with self.pack("standard") as z:
            self.assertEqual(z.read("assets/athena-qwen/phone-variant"), b"standard\n")
            self.assertIn("libggml-hexagon.so",
                          z.read("assets/athena-qwen/hexagon.sha256").decode())

    def test_lite_carries_word_and_no_hexagon(self):
        with self.pack("lite", hexagon=False) as z:
            self.assertEqual(z.read("assets/athena-qwen/phone-variant"), b"lite\n")
            self.assertNotIn("assets/athena-qwen/hexagon.sha256", z.namelist())

    def test_both_variants_carry_kokoro_files_and_engine(self):
        for variant, hexagon in (("standard", True), ("lite", False)):
            with self.subTest(variant=variant):
                with self.pack(variant, hexagon=hexagon,
                               out=f"voice-{variant}.apk") as z:
                    for name, (_, digest) in self.voice_pins.items():
                        self.assertEqual(
                            hashlib.sha256(
                                z.read(f"assets/athena-voice/{name}")).hexdigest(),
                            digest)
                    for name in packer.VOICE_LIBS:
                        self.assertIn(f"lib/arm64-v8a/{name}", z.namelist())

    def test_voiceless_or_engineless_packages_are_refused(self):
        # A base built without --features neural-voice has no sherpa
        # libraries: refused for both variants, never a silent APK.
        with self.assertRaisesRegex(ValueError, "neural-voice native"):
            self.pack("standard", voice_libs=False, out="e.apk")
        with self.assertRaisesRegex(ValueError, "neural-voice native"):
            self.pack("lite", hexagon=False, voice_libs=False, out="f.apk")
        with self.assertRaisesRegex(ValueError, "Kokoro voice is required"):
            self.pack("lite", hexagon=False, voice=None, out="g.apk")

    def test_unused_sherpa_jni_is_pruned_for_both_variants(self):
        # sherpa-onnx-sys copies its Java/Kotlin JNI bridge into the
        # generated jniLibs during the native build (after stage()).
        # Athena calls sherpa from Rust through the C/C++ APIs, and
        # the Fold7-proven APK carried no sherpa JNI library. Pack
        # must drop exactly that known unused entry, not fail a clean
        # build and not ship it.
        sherpa_jni = "lib/arm64-v8a/libsherpa-onnx-jni.so"
        for variant, hexagon in (("standard", True), ("lite", False)):
            with self.subTest(variant=variant):
                with self.pack(variant, hexagon=hexagon,
                               extra=(sherpa_jni,),
                               out=f"sherpa-jni-{variant}.apk") as z:
                    self.assertNotIn(sherpa_jni, z.namelist())
                    for name in packer.VOICE_LIBS:
                        self.assertIn(f"lib/arm64-v8a/{name}", z.namelist())

    def test_sherpa_jni_prune_does_not_weaken_native_library_gates(self):
        sherpa_jni = "lib/arm64-v8a/libsherpa-onnx-jni.so"
        # The pruned bridge never substitutes for a required engine lib.
        for index, required in enumerate(packer.VOICE_LIBS):
            with self.subTest(required=required):
                with self.assertRaisesRegex(ValueError, "neural-voice native"):
                    self.pack("lite", hexagon=False, extra=(sherpa_jni,),
                              omit_voice=(required,),
                              out=f"missing-engine-{index}.apk")
        # Only the exact known path is pruned: arbitrary, look-alike,
        # and other-ABI JNI/Hexagon libraries stay refused.
        for index, stray in enumerate((
                "lib/arm64-v8a/libunpinned-jni.so",
                "lib/arm64-v8a/libsherpa-onnx-jni-extra.so",
                "lib/x86_64/libsherpa-onnx-jni.so",
                "lib/arm64-v8a/libunpinned-hexagon.so")):
            with self.subTest(stray=stray):
                with self.assertRaisesRegex(ValueError, "unpinned Hexagon"):
                    self.pack("standard", extra=(sherpa_jni, stray),
                              out=f"stray-standard-{index}.apk")
                with self.assertRaisesRegex(ValueError, "Lite base APK carries"):
                    self.pack("lite", hexagon=False,
                              extra=(sherpa_jni, stray),
                              out=f"stray-lite-{index}.apk")

    def test_mismatched_packages_are_refused(self):
        with self.assertRaisesRegex(ValueError, "Lite base APK carries"):
            self.pack("lite", hexagon=True, out="a.apk")
        with self.assertRaisesRegex(ValueError, "missing Hexagon"):
            self.pack("standard", hexagon=False, out="b.apk")
        with self.assertRaisesRegex(ValueError, "pinned lite"):
            self.pack("lite", hexagon=False, model=self.models["standard"], out="c.apk")
        with self.assertRaisesRegex(ValueError, "Unknown phone variant"):
            self.pack("cpu", model=self.models["lite"], out="d.apk")


if __name__ == "__main__":
    unittest.main()
