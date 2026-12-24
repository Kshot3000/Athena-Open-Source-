"""PHONE-LINEUP-1 Lite pins (the 0.8B edition).

Kyle, 2026-12-12 13:41-13:42 CST: "Make 4B Hexagon the phone
Athena"; "We can offer the 0.8b option also for slower phones".
Lite keeps the PHONE-08B-1 pin (official Qwen/Qwen3.5-0.8B
Apache-2.0, no official GGUF, Unsloth route) on the proven CPU
runner child, with no Hexagon libraries in its package; the
standard half is tests/test_phone_hexagon.py. Container tests do
not prove the device: Kyle tested the 0.8B build ("It works good",
no tok/s), the Lite variant packaging is not device-tested yet.
"""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from athena.models import ModelSpec

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"
spec = importlib.util.spec_from_file_location(
    "android_08b_packer", APP / "release/build_android.py")
packer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packer)

LIB_RS = (APP / "src-tauri/src/lib.rs").read_text()
BUNDLE_RS = (APP / "src-tauri/src/android_bundle.rs").read_text()
DIAG_RS = (APP / "src-tauri/src/diagnostics.rs").read_text()
VARIANT_RS = (APP / "src-tauri/src/phone_variant.rs").read_text()
SHA = "bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517"


class Phone08BPins(unittest.TestCase):
    def test_pin_agrees_everywhere(self):
        self.assertEqual(packer.VARIANTS["lite"]["sha"], SHA)
        self.assertEqual(packer.VARIANTS["lite"]["bytes"], 532517120)
        self.assertIn(SHA, VARIANT_RS)
        self.assertIn("model_bytes: 532_517_120", VARIANT_RS)
        manifest = json.loads((APP / "release/model-manifest.json").read_text())
        android = manifest["platforms"]["android_lite"]
        self.assertEqual((android["model_id"], android["model_sha256"],
                          android["model_bytes"]),
                         ("qwen3.5-0.8b", SHA, 532517120))
        self.assertIn("RAM-sized context (4096 base)", android["on_device_runtime"])
        self.assertIn("unmeasured", android["on_device_runtime"])
        self.assertIn("not device-tested yet", android["on_device_runtime"])
        # Full HF revision of the Unsloth GGUF repo.
        self.assertEqual(android["source_revision"],
                         "unsloth/Qwen3.5-0.8B-GGUF@6ab461498e2023f6e3c1baea90a8f0fe38ab64d0")
        self.assertEqual(manifest["platforms"]["windows"]["model_id"],
                         "qwen3.5-4b")

    def test_bundle_fits_zip32_with_voice(self):
        voice = sum(size for size, _ in packer.VOICE_FILES.values())
        self.assertLess(packer.VARIANTS["lite"]["bytes"] + voice, 4 * 1024 ** 3)

    def test_workflow_downloads_the_pinned_08b_for_lite(self):
        yml = (ROOT / ".github/workflows/android-offline.yml").read_text()
        self.assertIn("Qwen3.5-0.8B-GGUF/resolve/6ab461498e2023f6e3c1baea90a8f0fe38ab64d0/Qwen3.5-0.8B-Q4_K_M.gguf", yml)
        self.assertIn("Qwen/Qwen3.5-0.8B/raw/main/LICENSE", yml)
        self.assertIn("options: [standard, lite]", yml)
        self.assertEqual(yml.count('--variant "${{ inputs.variant }}"'), 3)


class Phone2BPins(unittest.TestCase):
    def test_the_2b_is_pinned_and_starts_first(self):
        sha = "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223"
        self.assertIn(sha, VARIANT_RS)
        packs = json.loads((APP / "src-tauri/packs.json").read_text())["packs"]
        file = next(p for p in packs if p["id"] == "qwen3.5-2b")["files"][0]
        self.assertEqual((file["sha256"], file["bytes"]), (sha, 1280835840))
        self.assertIn("/f6d5376be1edb4d416d56da11e5397a961aca8ae/", file["url"])
        self.assertIn("else { PhoneVariant::Middle }", VARIANT_RS)
        # Only a real pick is written down, never what happened to start.
        self.assertEqual(LIB_RS.count("android_bundle::choose("), 1)


class HexagonOutOfLite(unittest.TestCase):
    def test_lite_never_registers_or_probes_hexagon(self):
        # One binary carries the Hexagon code; only the standard
        # variant registers the bridge or probes, and Lite reaches
        # the CPU spawn. An unknown variant asset fails closed.
        self.assertIn("if variant() == Ok(PhoneVariant::Standard)", BUNDLE_RS)
        self.assertIn("The 0.8B. `kin` leaves no other.\n        Ok(_) => None", LIB_RS)
        self.assertIn("Err(why) => return Ok(view(\"error\", why))", LIB_RS)
        self.assertIn("assets/athena-qwen/phone-variant", BUNDLE_RS)
        self.assertIn("only_the_two_known_words_select_a_variant", VARIANT_RS)

    def test_pack_guard_rejects_hexagon_htp_jni_libs(self):
        names = ["lib/arm64-v8a/libathena_runner.so",
                 "lib/arm64-v8a/libathena_aegis_app_lib.so",
                 "assets/athena-qwen/model-00"]
        self.assertEqual(packer.forbidden_libs(names), [])
        for stray in ("libggml-hexagon.so", "libggml-htp-v79.so",
                      "libathena_hexagon_jni.so", "libfoo_jni.so"):
            self.assertEqual(
                packer.forbidden_libs(names + [f"lib/arm64-v8a/{stray}"]),
                [f"lib/arm64-v8a/{stray}"])
        source = (APP / "release/build_android.py").read_text()
        self.assertIn("Lite base APK carries Hexagon/HTP/JNI libraries", source)
        self.assertIn("clear_stale_hexagon(src, activity)", source)
        # The variant word is written and re-verified in the signed APK.
        self.assertIn('PREFIX+"phone-variant"', source)
        self.assertIn("did not preserve the phone variant", source)

    def test_stage_clears_a_stale_generated_project(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            src = project / "app/src/main"
            libs = src / "jniLibs/arm64-v8a"
            libs.mkdir(parents=True)
            for name in ("libathena_runner.so", "libggml-hexagon.so",
                         "libggml-htp-v79.so", "libathena_hexagon_jni.so",
                         "libllama.so", "libggml-opencl.so"):
                (libs / name).write_bytes(b"x")
            activity = src / "java/com/kshot/MainActivity.kt"
            activity.parent.mkdir(parents=True)
            activity.write_text("package x\n")
            (activity.parent / "LlamaService.kt").write_text("stale")
            (project / "app/athena-hexagon.pro").write_text("stale")
            (src / "AndroidManifest.xml").write_text(
                '<manifest><application>\n'
                '    <!-- PHONE-HEXAGON-INTEGRATION-1: optional -->\n'
                '        <uses-native-library android:name="libcdsprpc.so" android:required="false" />\n'
                '        <service android:name=".LlamaService" android:exported="false"\n'
                '            android:process=":llama" />\n'
                '    </application></manifest>')
            (project / "app/build.gradle.kts").write_text(
                "android {}\n// Athena Hexagon libraries (unstripped)\n"
                'android.packaging.jniLibs { keepDebugSymbols.add("**/libggml-hexagon.so") }\n')
            with patch.object(packer, "PROJECT", project):
                packer.clear_stale_hexagon(src, activity)
            self.assertEqual([p.name for p in libs.iterdir()],
                             ["libathena_runner.so"])
            self.assertFalse((activity.parent / "LlamaService.kt").exists())
            self.assertFalse((project / "app/athena-hexagon.pro").exists())
            manifest = (src / "AndroidManifest.xml").read_text()
            for gone in ("LlamaService", "libcdsprpc", "PHONE-HEXAGON"):
                self.assertNotIn(gone, manifest)
            self.assertNotIn("hexagon",
                             (project / "app/build.gradle.kts").read_text().lower())


class CpuRunner(unittest.TestCase):
    def test_lite_reaches_the_proven_child_spawn(self):
        self.assertIn('model: "Qwen3.5-0.8B"', VARIANT_RS)
        self.assertIn('const WINDOWS_MODEL: &str = "Qwen3.5-4B";', LIB_RS)
        # Native status names the brain this phone runs, never a guess
        # (the full app carries two; the owner picks: MODEL-CHOICE-1).
        self.assertIn("android_bundle::brain().map(|b| b.pin().model)", LIB_RS)
        start = LIB_RS[LIB_RS.index("async fn start_qwen"):]
        start = start[:start.index("\n#[derive(Deserialize)]")]
        # Only the standard variant returns early; Lite falls through.
        self.assertIn("if let Some(private) = &hexagon_private", start)
        self.assertLess(start.index("android_bundle::prepare()"),
                        start.index("spawn_runner(&runtime"))
        # PHONE-SPEED-1: the spawn args live in runner_args (pinned
        # there and by tests/test_phone_speed.py); start uses them.
        # CONTEXT-1: the window is sized per device (context_plan.rs:
        # 4,096-12,288 on a phone by RAM), never unset.
        self.assertIn("runner_args(", start)
        self.assertIn("let context = context_plan::device_context();", start)
        self.assertIn('"--ctx-size", &context', LIB_RS)
        self.assertIn("CPU runner", LIB_RS)  # ready wording names it


class ThinkingOff(unittest.TestCase):
    def test_no_cli_reasoning_budget(self):
        # The test-app leak: --reasoning-budget on the raw /completion
        # route. Athena chats on /chat/completions, per-request only.
        self.assertNotIn('"--reasoning-budget"', LIB_RS)
        self.assertIn("/chat/completions", LIB_RS)

    def test_bundled_path_drops_reasoning_effort(self):
        self.assertIn("reasoning.effort.filter(|_| local_server_mode())", LIB_RS)
        self.assertIn('body["reasoning_budget_tokens"]', LIB_RS)
        self.assertIn('{"enable_thinking": false}', LIB_RS)


class Roles(unittest.TestCase):
    def test_registry_roles(self):
        registry = json.loads((ROOT / "athena/models.json").read_text())
        self.assertEqual(registry["default"], "qwen3.5-4b")
        by_id = {m["id"]: m for m in registry["models"]}
        self.assertEqual(by_id["qwen4-35b-a3b"]["roles"], ["pc"])
        self.assertEqual(by_id["qwen3.5-4b"]["roles"], ["pc-lite", "phone"])
        self.assertEqual(by_id["qwen3.5-0.8b"]["roles"], ["phone-fallback"])
        # Honest unmeasured: no fake promotion for the phone bundle.
        self.assertEqual(by_id["qwen3.5-0.8b"]["status"], "compatible")
        self.assertIsNone(by_id["qwen3.5-0.8b"]["scores"])
        self.assertEqual(by_id["qwen4-35b-a3b"]["status"], "compatible")

    def test_roles_validated(self):
        self.assertEqual(ModelSpec.from_dict(
            {"id": "x", "roles": ["pc-lite", "phone"]}).roles,
            ("pc-lite", "phone"))
        self.assertEqual(ModelSpec.from_dict({"id": "x"}).roles, ())
        for bad in ("pc", ["pc", "pc"], ["mainframe"], [3], [None]):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                ModelSpec.from_dict({"id": "x", "roles": bad})


if __name__ == "__main__":
    unittest.main()
