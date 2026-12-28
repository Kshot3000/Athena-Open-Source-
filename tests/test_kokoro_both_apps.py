"""KOKORO-BOTH-APPS-1: Kokoro is fail-closed in both apps.

Kyle, 2026-12-12: Kokoro-82M reading the text in both apps, never
the bland standard PC voice, "KOKORO must work" as a hard launch
requirement. The audit found the engine optional everywhere that
mattered: default PC builds without neural-voice, --voice optional
in every staging/packing script, the reference bundle and the
Android workflow never carrying it, and pack() never proving the
sherpa engine was in the base APK. Behavioural halves live with
their fixtures (test_pc_voice, test_pc_installer, test_cli_release*,
test_cli_reference_pc, test_phone_hexagon VariantPack,
test_pc_app_scripts); this file pins the CLI requirements, the
engine-library set observed in Kyle's Fold7-proven APK, and the
workflow/smoke correctness. CI runners stay disabled by vars -
correctness here re-enables nothing. No Windows compile is claimed:
that gate is council/handoffs/kokoro_windows_gate_2026-12-12.md.
"""
import contextlib
import importlib.util
import io
import unittest
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"


def _load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


android = _load("kokoro_android", APP / "release/build_android.py")


class CliRequirementTests(unittest.TestCase):
    def _refused(self, main, argv):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            with self.assertRaises(SystemExit) as caught:
                main(argv)
        self.assertEqual(caught.exception.code, 2)
        return err.getvalue()

    def test_android_build_and_pack_require_voice(self):
        for action in ("build", "pack"):
            with self.subTest(action=action):
                argv = [action, "--runtime", "r", "--model", "m",
                        "--keystore", "k", "--build-tools", "b",
                        "--out", "o.apk", "--alias", "a",
                        "--notice", "n"]
                if action == "pack":
                    argv += ["--base", "base.apk"]
                self.assertIn("--voice", self._refused(android.main, argv))

    def test_android_build_enables_the_engine_and_checks_voice_first(self):
        source = (APP / "release/build_android.py").read_text()
        self.assertIn('"--features","neural-voice"', source)
        source = source[source.index("def main("):]  # the bundle for the store carries no voice files
        self.assertLess(source.index("check_voice_dir(args.voice)"),
                        source.index('"android","build"'))

    def test_engine_library_set_is_the_proven_apk_set(self):
        # Zip listing of Athena-HEXAGON-VOICE2-1fdc563.apk, the build
        # Kyle heard on his Fold7 ("Sounds good", 2026-12-12).
        self.assertEqual(android.VOICE_LIBS,
                         ("libonnxruntime.so", "libsherpa-onnx-c-api.so",
                          "libsherpa-onnx-cxx-api.so"))
        buf = io.BytesIO()
        with ZipFile(buf, "w") as z:
            z.writestr("lib/arm64-v8a/libonnxruntime.so", b"x")
        buf.seek(0)
        with self.assertRaisesRegex(ValueError, "libsherpa-onnx-c-api"):
            android.check_voice_libs(ZipFile(buf))
        # An empty library is a missing engine, not a present one.
        buf = io.BytesIO()
        with ZipFile(buf, "w") as z:
            for name in android.VOICE_LIBS:
                z.writestr(f"lib/arm64-v8a/{name}", b"")
        buf.seek(0)
        with self.assertRaisesRegex(ValueError, "neural-voice"):
            android.check_voice_libs(ZipFile(buf))


class WorkflowTests(unittest.TestCase):
    def test_android_workflow_builds_and_packs_kokoro(self):
        yml = (ROOT / ".github/workflows/android-offline.yml").read_text()
        self.assertIn("tauri android build --ci --apk --target aarch64 "
                      "--features neural-voice", yml)
        self.assertIn("kokoro-multi-lang-v1_0.tar.bz2", yml)
        self.assertIn('--voice "$RUNNER_TEMP/kokoro-multi-lang-v1_0"', yml)
        # Still gated off: fixing correctness re-enables nothing.
        self.assertIn("vars.ATHENA_ANDROID_RUNNER == 'true'", yml)

    def test_pc_installer_smoke_uses_the_real_pinned_voice(self):
        smoke = (APP / "tests/pc_installer_smoke.ps1").read_text()
        self.assertIn("ATHENA_KOKORO_DIR", smoke)
        self.assertIn("voice/kokoro/$_", smoke)
        self.assertIn("voice/kokoro/model.onnx", smoke)
        yml = (ROOT / ".github/workflows/pc-installer.yml").read_text()
        self.assertIn("vars.ATHENA_WINDOWS_RUNNER == 'true'", yml)

    def test_no_release_script_still_offers_a_voiceless_path(self):
        for name in ("prepare_windows.py", "prepare_reference_pc.py",
                     "build_pc_installer.py", "build_android.py",
                     "prepare_signed_updater.py"):
            source = (APP / "release" / name).read_text()
            with self.subTest(script=name):
                self.assertNotIn("system voice only", source)
                self.assertNotIn("or not at all", source)
                self.assertIn("Kokoro", source)


if __name__ == "__main__":
    unittest.main()
