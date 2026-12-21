"""REGISTRY-SCORES-1: registry scores VALUES must be validated
at load, not just their types.

CLI-REGISTRY-1 type-checked the scores dict (null or a dict of
string -> number, bool excluded), but never the values' range
or finiteness. Scores are split fractions - every score in the
shipped registry is in [0, 1] (they are recorded verbatim from
battery logs, e.g. adversarial/train 0.833) - yet a hand-edited
athena/models.json carrying a score of NaN, Infinity, 42, -1
or 1.5 loaded at rc 0, and the ``models`` command printed it
as the model's measured battery result:

    scores={"main/train": NaN}
    scores={"main/train": 42}

Python's json module accepts the NaN/Infinity literals, so a
corrupt or careless edit lands them in the file without any
parse error. The timeout field validated in the SAME function
already requires a positive, finite number, and the outcomes
ledger requires a finite ts (OUTCOMES-DEEP-1) - scores, the
field consumers quote as evidence, was the open numeric site.
A score that is not a finite fraction manufactures evidence
the same way JOURNAL-DEEP-1's truthy wrong-typed adopted flag
manufactured reputation.

Observed 2026-11-19 in a scratch copy. The fix is in
athena/models.py: ModelSpec.from_dict requires every scores
value to be a finite number within [0, 1], normalised to
ValueError like every other registry shape error; the CLI
surfaces that read the registry already catch ValueError, so
they answer one error line + return 2. Valid paths unchanged
(boundary scores 0 and 1, int and float, stay legal).
"""
import contextlib
import io
import json
import math
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli, models
from athena.models import load_registry

REAL_ROOT = Path(__file__).resolve().parent.parent

NO_KEYS = {"ANTHROPIC_API_KEY": "", "XAI_API_KEY": "",
           "OPENAI_API_KEY": ""}

BASE_ENTRY = {
    "id": "bench", "name": "Bench", "tier": "local",
    "endpoint": "http://127.0.0.1:9/v1", "model": "bench-1",
    "api_key_env": "", "timeout": 60, "licence": "Apache-2.0",
    "size": "1B", "quant": "Q4", "scores": None,
    "status": "compatible",
}


def _registry(data):
    text = data if isinstance(data, str) else json.dumps(data)
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "models.json"
        p.write_text(text)
        return load_registry(p)


def _entry(**overrides):
    return {"version": 1, "default": None,
            "models": [{**BASE_ENTRY, **overrides}]}


class RegistryScoresValueTests(unittest.TestCase):
    """load_registry normalises impossible scores to ValueError."""

    def assert_value_error(self, scores):
        with self.assertRaises(ValueError):
            _registry(_entry(scores=scores))

    def test_scores_nan_is_value_error_not_a_measured_result(self):
        self.assert_value_error({"main/train": float("nan")})

    def test_scores_positive_infinity_is_value_error(self):
        self.assert_value_error({"main/train": float("inf")})

    def test_scores_negative_infinity_is_value_error(self):
        self.assert_value_error({"main/train": float("-inf")})

    def test_scores_above_one_is_value_error(self):
        self.assert_value_error({"main/train": 1.5})

    def test_scores_large_int_is_value_error(self):
        self.assert_value_error({"main/train": 42})

    def test_scores_negative_is_value_error(self):
        self.assert_value_error({"main/train": -1})

    def test_scores_one_bad_value_among_good_is_value_error(self):
        self.assert_value_error(
            {"main/train": 1.0, "triage/holdout": float("nan")})

    # --- valid data: the pinned paths are unchanged ---

    def test_boundary_scores_zero_and_one_load(self):
        reg = _registry(_entry(
            scores={"main/train": 0.0, "main/holdout": 1.0}))
        self.assertEqual(reg.models[0].scores,
                         {"main/train": 0.0, "main/holdout": 1.0})

    def test_int_scores_zero_and_one_load(self):
        reg = _registry(_entry(scores={"main/train": 0,
                                       "main/holdout": 1}))
        self.assertEqual(reg.models[0].scores,
                         {"main/train": 0, "main/holdout": 1})

    def test_shipped_registry_scores_are_all_fractions(self):
        reg = load_registry()  # athena/models.json as committed
        for m in reg.models:
            for split, value in (m.scores or {}).items():
                self.assertTrue(math.isfinite(value), (m.id, split))
                self.assertGreaterEqual(value, 0.0, (m.id, split))
                self.assertLessEqual(value, 1.0, (m.id, split))


class _RegistryRoot:
    """Temp repo root + controllable registry (startup harness)."""

    def __init__(self, test):
        self._tmp = tempfile.TemporaryDirectory()
        test.addCleanup(self._tmp.cleanup)
        base = Path(self._tmp.name)
        self.root = base / "root"
        (self.root / "council").mkdir(parents=True)
        (self.root / "data").mkdir(parents=True)
        shutil.copy(REAL_ROOT / "council" / "board.json",
                    self.root / "council" / "board.json")
        shutil.copy(REAL_ROOT / "council" / "submissions.jsonl",
                    self.root / "council" / "submissions.jsonl")
        shutil.copy(REAL_ROOT / "data" / "playbook.json",
                    self.root / "data" / "playbook.json")
        (self.root / "data" / "lessons.jsonl").write_text("")
        self.registry = base / "models.json"
        self.set_registry({"version": 1, "default": None, "models": []})

    def set_registry(self, data):
        text = data if isinstance(data, str) else json.dumps(data)
        self.registry.write_text(text)

    def run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(models, "registry_path",
                                  lambda: self.registry), \
                mock.patch.dict(os.environ, NO_KEYS):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()


class RegistryScoresCliTests(unittest.TestCase):
    def setUp(self):
        self.env = _RegistryRoot(self)

    def test_models_nan_score_is_an_error_line_not_a_result(self):
        self.env.set_registry(_entry(scores={"main/train": float("nan")}))
        rc, out = self.env.run(["models"])
        self.assertEqual(rc, 2, out)
        self.assertIn("models:", out)
        self.assertNotIn("Traceback", out)
        # Not printed AS a result: the listing's scores= form
        # never appears (the error line may quote the bad value
        # while refusing it - that is the codebase's error style).
        self.assertNotIn("scores={", out)

    def test_models_out_of_range_score_is_an_error_line(self):
        self.env.set_registry(_entry(scores={"main/train": 42}))
        rc, out = self.env.run(["models"])
        self.assertEqual(rc, 2, out)
        self.assertIn("models:", out)
        self.assertNotIn("Traceback", out)

    # --- valid data: the pinned path is unchanged ---

    def test_valid_fraction_scores_still_list(self):
        self.env.set_registry(_entry(
            scores={"main/train": 1.0, "codefix/holdout": 0.75}))
        rc, out = self.env.run(["models"])
        self.assertEqual(rc, 0, out)
        self.assertIn("bench", out)


if __name__ == "__main__":
    unittest.main()
