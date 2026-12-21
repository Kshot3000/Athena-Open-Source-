"""PHONE-SPEED-1 pins: the 0.8B phone speed fix.

Kyle, 2026-12-12: the 0.8B was far too slow on his Fold7 (SM8750).
The audit of d303b37 found a generic ARMv8.0 runner (zero
sdot/smmla), tool schemas on every turn, thinking low on, the
runner log discarded and unpinned threads. These pins keep the fix
from regressing: two runners with a gated fast build, runtime
feature selection, thread pins, a kept log, and no speed claim.
Container tests measure nothing on a device.
"""
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"
spec = importlib.util.spec_from_file_location(
    "android_speed_packer", APP / "release/build_android.py")
packer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packer)

LIB_RS = (APP / "src-tauri/src/lib.rs").read_text()
BUNDLE_RS = (APP / "src-tauri/src/android_bundle.rs").read_text()
SCRIPT = (APP / "release/build_android_runner.sh").read_text()
YML = (ROOT / ".github/workflows/android-offline.yml").read_text()
ARCH = "armv8.6-a+dotprod+fp16+i8mm+nosve"


class FastRunner(unittest.TestCase):
    def test_build_script_gates_features_and_instructions(self):
        self.assertIn("-DGGML_CPU_ARM_ARCH=$ARCH", SCRIPT)
        for gate in ("HAVE_DOTPROD", "HAVE_MATMUL_INT8",
                     "HAVE_FP16_VECTOR_ARITHMETIC", "sdot", "smmla",
                     "GATE FAILED"):
            self.assertIn(gate, SCRIPT)

    def test_workflow_builds_and_packs_both_runners(self):
        self.assertEqual(YML.count("build_android_runner.sh"), 3)  # comment + 2 builds
        self.assertIn(ARCH, YML)
        self.assertIn('--runtime-fast "$RUNNER_TEMP/runner-fast"', YML)
        self.assertNotIn("GGML_CPU_KLEIDIAI=OFF -DLLAMA", YML)  # flags live in the script

    def test_packer_carries_the_fast_runner_hash(self):
        self.assertEqual(packer.RUNNER_FAST,
                         "lib/arm64-v8a/libathena_runner_fast.so")
        source = (APP / "release/build_android.py").read_text()
        self.assertIn("runtime-fast.sha256", source)
        self.assertIn("did not stage", source)
        self.assertEqual(packer.forbidden_libs([packer.RUNNER_FAST]), [])

    def test_runtime_selection_never_strands_the_phone(self):
        for feature in ('"asimddp"', '"asimdhp"', '"i8mm"'):
            self.assertIn(feature, LIB_RS)
        self.assertIn("libathena_runner_fast.so", BUNDLE_RS)
        self.assertIn("runtime_fast_sha256", BUNDLE_RS)
        self.assertIn("else { generic }", BUNDLE_RS)


class SpawnAndBody(unittest.TestCase):
    def test_thread_pins_log_and_warm_prefix(self):
        for text in ('"--threads", "4"', '"--threads-batch", "6"',
                     '"--parallel", "1"', "llama-server.log",
                     'body["max_tokens"] = json!(0)'):
            self.assertIn(text, LIB_RS)
        # The runner's stderr is never discarded again.
        self.assertNotIn(".stderr(Stdio::null())", LIB_RS)

    def test_phone_cap_penalty_and_timings(self):
        self.assertIn("PHONE_MAX_OUTPUT_TOKENS: i64 = 384", LIB_RS)
        self.assertIn('body["repeat_penalty"] = json!(1.08)', LIB_RS)
        self.assertIn("TOOL_TEMPLATE_TOKENS", LIB_RS)
        for field in ("prompt_n", "cache_n", "predicted_per_second",
                      "first_token_ms"):
            self.assertIn(field, LIB_RS)


if __name__ == "__main__":
    unittest.main()
