"""Model registry tests for MODELS-1 unit 2 (athena/models.py + models.json).

Fixture-based: the registry is loaded from temp JSON files, so tests never
touch the shipped registry. One round-trip goes through the real fake
OpenAI server (reused from test_llm) to prove a registry entry wires up
to a working provider.
"""
import contextlib
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.llm import (
    HttpProvider,
    LocalProvider,
    Message,
    MockProvider,
    default_providers,
)
from athena.models import (
    ModelSpec,
    build_provider,
    load_registry,
    merge_providers,
    registry_path,
    registry_providers,
)
# Cross-import the fake server helper. Works under `unittest discover -s
# tests` (tests/ on sys.path) and under dotted `tests.test_models` runs
# (tests as a namespace package under the repo root).
try:
    from test_llm import FakeChatServerMixin
except ModuleNotFoundError:
    from tests.test_llm import FakeChatServerMixin


def _write_registry(tmp: Path, models, default=None) -> Path:
    p = tmp / "models.json"
    p.write_text(json.dumps({"version": 1, "default": default, "models": models}))
    return p


class LoadTests(unittest.TestCase):
    def test_fixture_parses_every_policy_field(self):
        with tempfile.TemporaryDirectory() as d:
            p = _write_registry(Path(d), [{
                "id": "qwen3.8-27b", "name": "Qwen 3.8 27B",
                "tier": "local", "endpoint": "http://127.0.0.1:18434/v1",
                "model": "Qwen3.8-27B-UD-Q4_K_M",
                "licence": "Apache-2.0", "size": "27B", "quant": "Q4_K_M",
                "scores": None, "status": "bundled",
            }])
            reg = load_registry(p)
        self.assertEqual(reg.version, 1)
        self.assertIsNone(reg.default)
        m = next(m for m in reg.models if m.id == "qwen3.8-27b")
        self.assertEqual(
            (m.tier, m.licence, m.size, m.quant, m.status, m.endpoint),
            ("local", "Apache-2.0", "27B", "Q4_K_M", "bundled",
             "http://127.0.0.1:18434/v1"))
        self.assertEqual(m.model, "Qwen3.8-27B-UD-Q4_K_M")
        self.assertIsNone(m.scores)  # pending until the eval battery lands

    def test_missing_optionals_default_and_scores_dict_is_kept(self):
        with tempfile.TemporaryDirectory() as d:
            p = _write_registry(Path(d), [{
                "id": "grok-4", "tier": "cloud", "endpoint": "https://api.x.ai/v1",
                "api_key_env": "XAI_API_KEY",
                "scores": {"main/train": 1.0, "main/holdout": 1.0},
            }])
            reg = load_registry(p)
        m = reg.models[0]
        self.assertEqual(m.name, "grok-4")  # name falls back to id
        self.assertEqual(m.scores, {"main/train": 1.0, "main/holdout": 1.0})
        self.assertEqual(m.status, "compatible")
        self.assertEqual(m.tier, "cloud")

    def test_entry_without_id_is_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            p = _write_registry(Path(d), [{"name": "no id here"}])
            with self.assertRaisesRegex(ValueError, "id"):
                load_registry(p)

    def test_shipped_registry_carries_the_bundled_local_slots(self):
        reg = load_registry()  # athena/models.json as committed
        self.assertGreaterEqual(reg.version, 1)
        self.assertEqual(reg.default, "qwen3.5-4b")  # shipped default, unchanged by the 2026-12-11 direction (PC Qwen4 / phone smaller Qwen3.5 on Hexagon; docs/MODEL_POLICY.md)
        self.assertEqual(
            [m.id for m in reg.models],
            ["qwen4-35b-a3b", "qwen3.8-27b", "glimmer-30b", "qwen3.5-4b",
             "qwen3.5-2b",  # PHONE-2B-1, the phone default since 2026-12-23
             "qwen3.5-0.8b",  # + the phone fast tier, PHONE-FAST-TIER-1 (2026-12-08)
             "qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b",  # more to choose from on a PC, MODEL-CHOICE-1
             *(m.id for m in reg.models if m.id.endswith("-uncensored"))])
        # UNCENSORED-1: one for each brain, after all of hers.
        self.assertEqual({m.id.removesuffix("-uncensored") for m in reg.models if m.id.endswith("-uncensored")},
                         {m.id for m in reg.models if not m.id.endswith("-uncensored")})
        m = next(m for m in reg.models if m.id == "qwen3.8-27b")
        self.assertEqual(m.tier, "local")
        self.assertEqual(m.endpoint, "http://127.0.0.1:18434/v1")
        self.assertEqual(m.model, "Qwen3.8-27B-UD-Q4_K_M")
        self.assertEqual(m.api_key_env, "LLM_SERVER_API_KEY")
        self.assertEqual(m.licence, "Apache-2.0")
        self.assertEqual(m.size, "27.3B")
        self.assertEqual(m.quant, "Q4_K_M")
        self.assertEqual(m.timeout, 60.0)  # registry default
        # 3090 seat, 2026-11-22 (Kyle option 1, Addendum 26): the endpoint is
        # the live Hermes runtime serving the Qwen3.8-27B-UD build, so the
        # published scores are pending re-measurement on this build. The
        # 2026-11-18 battery (89/94; council/reviews/local1_results.md,
        # local1_reconcile_2026-11-18.md) was calibrated on the
        # lmstudio-community build and is NOT carried over. Re-run queued as
        # LOCAL-1-UD; its measured scores replace this pending state.
        self.assertIsNone(m.scores)  # pending on the UD build (LOCAL-1-UD)
        self.assertEqual(m.status, "compatible")
        g = next(m for m in reg.models if m.id == "glimmer-30b")
        self.assertEqual(g.tier, "local")
        self.assertEqual(g.endpoint, "http://127.0.0.1:18435/v1")
        # GLIMMER-REGISTRY-RECONCILE-1 (issue #116): the registry names the
        # artifact that actually runs on the local seat — the INT4-Q4_K
        # build /props-verified by GLIMMER-EVAL-1
        # (council/reviews/glimmer_eval_b9a61f4_2026-12-22.md). The old
        # Muse-Glimmer-1.5-30B-Q4_K.gguf / Q4_K_M entry named a file that
        # does not exist on that machine.
        self.assertEqual(g.model, "Muse-Glimmer-1.5-30B-INT4-Q4_K")
        # Keyed llama-server: local wired LLM_SERVER_API_KEY in e3ad7a4 -
        # the Glimmer battery server enforces it (local1_glimmer_results.md).
        self.assertEqual(g.api_key_env, "LLM_SERVER_API_KEY")
        self.assertGreater(g.timeout, 60.0)     # slow CPU inference
        self.assertEqual(g.licence, "Apache-2.0")
        self.assertEqual(g.quant, "INT4-Q4_K")
        # GLIMMER-EVAL-1's full battery (92/94) ran against the resident
        # server, NOT through this registry endpoint, so scores stay
        # unrecorded and status stays compatible until a sanctioned
        # 18435 re-run reproduces them (issue #116).
        self.assertIsNone(g.scores)
        self.assertEqual(g.status, "compatible")
        p = next(m for m in reg.models if m.id == "qwen3.5-4b")
        self.assertEqual(p.tier, "phone")       # PHONE-1 (Kyle 2026-11-18)
        self.assertEqual(p.endpoint, "http://127.0.0.1:18436/v1")
        self.assertEqual(p.model, "Qwen3.5-4B-Q4_K_M")
        # Keyed like every shipped local slot (the no-live-providers
        # council test relies on it); Muse's dev server enforces it.
        self.assertEqual(p.api_key_env, "LLM_SERVER_API_KEY")
        self.assertGreater(p.timeout, 60.0)     # slow CPU inference
        self.assertEqual(p.licence, "Apache-2.0")
        self.assertEqual(p.quant, "Q4_K_M")
        # PHONE-1 battery logged in council/reviews/phone1_results.md
        # (CPU dev-rig run by Muse 2026-11-18; codefix re-run after the
        # build_provider tier fix - see the review for both runs).
        self.assertEqual(p.scores, {
            "main/train": 1.0, "main/holdout": 1.0,
            "semantic/train": 1.0, "semantic/holdout": 1.0,
            "adversarial/train": 0.917, "adversarial/holdout": 0.75,
            "triage/train": 1.0, "triage/holdout": 1.0,
            "codefix/train": 0.75, "codefix/holdout": 1.0,
        })
        # Kyle 2026-11-18: Athena packages with Qwen on PC and phone -
        # qwen3.5-4b is the phone tier's bundled model.
        self.assertEqual(p.status, "bundled")
        # The registry file is committed and public: no keys in it.
        self.assertNotIn("sk-", registry_path().read_text())


class BuildProviderTests(unittest.TestCase):
    def test_local_spec_becomes_keyless_local_provider(self):
        spec = ModelSpec(id="qwen", name="Qwen", tier="local",
                         endpoint="http://127.0.0.1:18434/v1",
                         model="Qwen3.8-27B-UD-Q4_K_M", licence="Apache-2.0")
        p = build_provider(spec)
        self.assertIsInstance(p, LocalProvider)
        self.assertEqual(p.model, "Qwen3.8-27B-UD-Q4_K_M")
        self.assertEqual(p.name, "qwen")
        self.assertTrue(p.available)

    def test_phone_tier_spec_becomes_local_provider_with_its_timeout(self):
        # PHONE-1 regression: build_provider only wired tier "local" to
        # LocalProvider; a "phone" entry fell through to HttpProvider and
        # lost its registry timeout (a codefix case timed out at the 60s
        # cloud default despite timeout: 900 in the entry).
        spec = ModelSpec(id="qwen3.5-4b", name="Qwen 3.5 4B", tier="phone",
                         endpoint="http://127.0.0.1:18436/v1",
                         model="Qwen3.5-4B-Q4_K_M", licence="Apache-2.0",
                         api_key_env="LLM_SERVER_API_KEY", timeout=900.0)
        p = build_provider(spec)
        self.assertIsInstance(p, LocalProvider)
        self.assertEqual(p.timeout, 900.0)

    def test_keyed_local_spec_becomes_local_provider_gated_by_env(self):
        # The bundled slot: its llama.cpp server enforces a Bearer key
        # (--api-key-file), held in an env var named by the registry -
        # never the key itself.
        spec = ModelSpec(id="qwen3.8-27b", tier="local",
                         endpoint="http://127.0.0.1:18434/v1",
                         model="Qwen3.8-27B-UD-Q4_K_M",
                         api_key_env="LLM_SERVER_API_KEY")
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("LLM_SERVER_API_KEY", None)
            p = build_provider(spec)
            self.assertIsInstance(p, LocalProvider)
            self.assertFalse(p.available)
        with mock.patch.dict(os.environ, {"LLM_SERVER_API_KEY": "local-secret"}):
            self.assertTrue(build_provider(spec).available)

    def test_local_spec_carries_its_registry_timeout(self):
        # Slow CPU inference: the registry may name a longer per-request
        # timeout than the 60 s provider default (LOCAL-1 Glimmer).
        spec = ModelSpec(id="glimmer", tier="local",
                         endpoint="http://127.0.0.1:18435/v1",
                         model="Muse-Glimmer-30B", timeout=900)
        p = build_provider(spec)
        self.assertIsInstance(p, LocalProvider)
        self.assertEqual(p.timeout, 900)
        # and the default stays 60 for unconfigured entries
        spec60 = ModelSpec(id="fast", tier="local",
                           endpoint="http://127.0.0.1:18434/v1", model="m")
        self.assertEqual(build_provider(spec60).timeout, 60.0)

    def test_model_string_falls_back_to_id(self):
        spec = ModelSpec(id="glimmer", tier="local",
                         endpoint="http://127.0.0.1:9/v1")
        self.assertEqual(build_provider(spec).model, "glimmer")

    def test_cloud_spec_becomes_http_provider_with_key_env(self):
        spec = ModelSpec(id="grok-4", tier="cloud",
                         endpoint="https://api.x.ai/v1", api_key_env="XAI_API_KEY")
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("XAI_API_KEY", None)
            p = build_provider(spec)
        self.assertIsInstance(p, HttpProvider)
        self.assertEqual(p.api_key_env, "XAI_API_KEY")
        self.assertFalse(p.available)  # constructed without the key


class MergeTests(unittest.TestCase):
    def test_default_providers_includes_shipped_registry_entries(self):
        reg = default_providers()
        for m in load_registry().models:
            self.assertIn(m.id, reg)
        self.assertIn("mock", reg)  # offline fallback always survives
        self.assertIsInstance(reg["mock"], MockProvider)

    def test_registry_wins_over_env_slot_but_never_mock(self):
        base = {
            "mock": MockProvider(),
            "openai": HttpProvider(name="openai", model="gpt-5",
                                   api_key_env="OPENAI_API_KEY",
                                   base_url="https://api.openai.com/v1"),
        }
        shadow = ModelSpec(id="openai", tier="cloud",
                           endpoint="https://proxy.example/v1",
                           api_key_env="OPENAI_API_KEY")
        mock_shadow = ModelSpec(id="mock", tier="local",
                                endpoint="http://127.0.0.1:9/v1")
        out = merge_providers(base, {
            "openai": build_provider(shadow),
            "mock": build_provider(mock_shadow),
        })
        self.assertIsNot(out["openai"], base["openai"])
        self.assertEqual(out["openai"].base_url, "https://proxy.example/v1")
        self.assertIs(out["mock"], base["mock"])  # config may not shadow mock


class RegistryRoundTripTests(FakeChatServerMixin, unittest.TestCase):
    def test_registry_entry_wires_to_a_working_provider(self):
        with tempfile.TemporaryDirectory() as d:
            p = _write_registry(Path(d), [{
                "id": "bench-model", "tier": "local",
                "endpoint": self.base_url + "/v1", "model": "bench-1",
                "licence": "Apache-2.0", "size": "27B", "quant": "Q4_K_M",
            }])
            providers = registry_providers(p)
        self.assertIn("bench-model", providers)
        out = providers["bench-model"].complete([Message("user", "ping")])
        self.assertEqual(out, "echo:bench-1")


class CliModelsTests(unittest.TestCase):
    def test_models_listing_runs_and_shows_policy_fields(self):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(["models"])
        out = buf.getvalue()
        self.assertEqual(rc, 0)
        self.assertIn("MODEL REGISTRY", out)
        self.assertIn("athena/models.json", out)
        shipped = load_registry()
        if not shipped.models:
            self.assertIn("registry is empty", out)
            self.assertIn("default: none", out)
        else:
            for m in shipped.models:
                self.assertIn(m.id, out)


if __name__ == "__main__":
    unittest.main()
