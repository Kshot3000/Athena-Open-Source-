"""GROK-LITE-TIER-CLEANUP-1: one PC tier.

Pins athena.doctor.assess_pc (mirrored by the app in
apps/athena-aegis/ui/lite-tier.mjs): the Standard-vs-Lite split is
retired because both PC tiers use Qwen3.5 4B. There is one model, one
tier name ("pc"), a RAM floor, a GPU-vs-CPU note, and the 4B's
evidence labelled as the phone-context battery. The lite-pc registry
tier stays loadable for existing owner registries.
"""
import unittest

from athena import doctor
from athena.doctor import PC_EVIDENCE, assess_pc
from athena.llm import LocalProvider
from athena.models import ModelSpec, build_provider


class TestAssessPc(unittest.TestCase):
    def test_every_machine_gets_the_one_tier_and_model(self):
        for hw in ({"ram_gb": 64, "vram_gb": 24, "has_discrete_gpu": True},
                   {"ram_gb": 8, "has_discrete_gpu": False},
                   {"ram_gb": 64}, {"ram_gb": 4}):
            r = assess_pc(hw)
            self.assertEqual(r["tier"], "pc")
            self.assertEqual(r["model_id"], "qwen3.5-4b")

    def test_old_split_is_gone(self):
        for name in ("recommend_tier", "STANDARD_MIN_RAM_GB",
                     "STANDARD_MIN_VRAM_GB", "STANDARD_MODEL_ID",
                     "LITE_MODEL_ID", "LITE_MIN_RAM_GB", "LITE_EVIDENCE"):
            self.assertFalse(hasattr(doctor, name), name)

    def test_gpu_only_when_confirmed(self):
        self.assertEqual(assess_pc({"ram_gb": 32, "has_discrete_gpu": True})
                         ["acceleration"], "gpu")
        self.assertEqual(assess_pc({"ram_gb": 32})["acceleration"], "cpu")
        self.assertEqual(assess_pc({"ram_gb": 32, "has_discrete_gpu": False})
                         ["acceleration"], "cpu")

    def test_below_floor_flagged(self):
        r = assess_pc({"ram_gb": 4, "has_discrete_gpu": False})
        self.assertTrue(r["below_minimum"])
        self.assertTrue(any("below the PC floor" in s for s in r["notes"]))
        self.assertFalse(assess_pc({"ram_gb": 8})["below_minimum"])

    def test_evidence_is_phone_context(self):
        r = assess_pc({"ram_gb": 16})
        self.assertEqual(r["evidence"], PC_EVIDENCE)
        self.assertIn("phone-context", r["evidence"])
        self.assertIn("89/94", r["evidence"])
        self.assertIn("identical", r["aegis"])

    def test_malformed_raises_value_error(self):
        for bad in (None, [], {}, {"ram_gb": 0}, {"ram_gb": "16"},
                    {"ram_gb": True}, {"ram_gb": float("nan")},
                    {"ram_gb": 16, "vram_gb": -1},
                    {"ram_gb": 16, "has_discrete_gpu": "yes"}):
            with self.assertRaises(ValueError, msg=repr(bad)):
                assess_pc(bad)


class TestLitePcRegistryTier(unittest.TestCase):
    def test_lite_pc_tier_still_loads_for_existing_registries(self):
        spec = ModelSpec.from_dict(
            {"id": "qwen3.5-4b-lite", "tier": "lite-pc",
             "endpoint": "http://127.0.0.1:18436/v1",
             "model": "Qwen3.5-4B-Q4_K_M", "timeout": 900})
        self.assertEqual(spec.tier, "lite-pc")
        self.assertIsInstance(build_provider(spec), LocalProvider)


if __name__ == "__main__":
    unittest.main()
