"""CLI-STARTUP-1: malformed registry/playbook data must not
traceback the CLI at startup.

cli.py constructed ``Agent(root=ROOT)`` unconditionally at the top
of main(), before any command dispatch. Agent construction loads
the model registry (Council -> default_providers ->
load_registry on athena/models.json) and the playbook
(data/playbook.json), so one malformed data file crashed EVERY
command with an uncaught traceback at rc 1 - including commands
that never use the Agent (council, seal-verify, security,
eval-semantic, ...) and the ``models`` command that exists to
diagnose the registry itself. Observed 2026-11-19 in a scratch
copy:

- models.json bad JSON / non-object document / non-object entry /
  null timeout: JSONDecodeError / AttributeError / ValueError
  tracebacks on models, council show, security, eval, seal-verify;
- playbook.json bad JSON: the same on every command;
- playbook.json a non-object document: eval tracebacks with
  TypeError from Playbook.route; routes a non-dict: AttributeError.

Both files are hand-edited in normal council work (the local seat
rewires registry endpoints and keys; the playbook is Athena's own
writable data), so their shape cannot be assumed - the same
reasoning that normalised the board, submissions, outcomes and
lessons journals (CLI-COUNCIL-4 / CLI-OUTCOMES-1 / CLI-MEMORY-1).
CLI-OUTCOMES-1's sweep dismissed this surface as "repo-internal";
the registry is in fact the most hand-edited data file in the repo.

The fix: models.py / playbook.py normalise shape errors to
ValueError; cli.py constructs the Agent lazily, only in the
branches that use it (eval / improve / demo / lab / lessons),
inside the established CLI-surface defence (error line + return
2); the models branch and the eval-model / eval-model-security
registry reads get the same defence. Valid paths are unchanged.
"""
import contextlib
import io
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli, models
from athena.models import load_registry
from athena.playbook import Playbook

REAL_ROOT = Path(__file__).resolve().parent.parent

VALID_REGISTRY = {"version": 1, "default": None, "models": []}
NO_KEYS = {"ANTHROPIC_API_KEY": "", "XAI_API_KEY": "",
           "OPENAI_API_KEY": ""}


def _load_registry_text(text):
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "models.json"
        p.write_text(text)
        return load_registry(p)


class RegistryShapeTests(unittest.TestCase):
    """load_registry normalises malformed shape to ValueError."""

    def test_bad_json_is_value_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text("{not json")

    def test_non_object_document_is_value_error_not_attribute_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text("[1, 2, 3]")

    def test_models_non_list_is_value_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text(json.dumps({"models": {"x": 1}}))

    def test_entry_non_object_is_value_error_not_attribute_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text(json.dumps({"models": [42]}))

    def test_entry_null_timeout_is_value_error_not_type_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text(json.dumps(
                {"models": [{"id": "x", "timeout": None}]}))

    def test_null_version_is_value_error_not_type_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text(json.dumps(
                {"version": None, "models": []}))

    def test_entry_missing_id_stays_value_error(self):
        with self.assertRaises(ValueError):
            _load_registry_text(json.dumps({"models": [{"name": "x"}]}))

    def test_valid_registry_loads(self):
        reg = _load_registry_text(json.dumps(VALID_REGISTRY))
        self.assertEqual(reg.version, 1)
        self.assertIsNone(reg.default)
        self.assertEqual(reg.models, [])


class PlaybookShapeTests(unittest.TestCase):
    """Playbook loading normalises malformed shape to ValueError."""

    def _playbook(self, text):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td) / "playbook.json"
            p.write_text(text)
            return Playbook(path=p)

    def test_bad_json_is_value_error(self):
        with self.assertRaises(ValueError):
            self._playbook("{not json")

    def test_non_object_document_is_value_error_not_type_error(self):
        with self.assertRaises(ValueError):
            self._playbook("[1, 2]")

    def test_routes_non_dict_is_value_error_not_attribute_error(self):
        with self.assertRaises(ValueError):
            self._playbook(json.dumps(
                {"routes": [], "fallback_route": "research"}))

    def test_valid_playbook_routes(self):
        pb = self._playbook(json.dumps({
            "version": 1, "routes": {"finance": ["invoice"]},
            "verify_routes": [], "fallback_route": "research"}))
        self.assertEqual(pb.route("send the invoice"), "finance")
        self.assertEqual(pb.route("anything else"), "research")


class _StartupRoot:
    """A temp repo root (board + data) with a controllable registry.

    The registry file lives outside the root on purpose: the real
    registry is package-relative (athena/models.py registry_path),
    so tests patch that function to a temp file, exactly where a
    hand edit would land.
    """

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
        self.set_registry(VALID_REGISTRY)

    def set_registry(self, data):
        text = data if isinstance(data, str) else json.dumps(data)
        self.registry.write_text(text)

    def set_playbook(self, text):
        (self.root / "data" / "playbook.json").write_text(text)

    def run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "ROOT", self.root), \
                mock.patch.object(models, "registry_path",
                                  lambda: self.registry), \
                mock.patch.dict(os.environ, NO_KEYS):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()


class StartupCliTests(unittest.TestCase):
    def setUp(self):
        self.env = _StartupRoot(self)

    def assert_cli_error(self, argv, prefix):
        rc, out = self.env.run(argv)
        self.assertEqual(rc, 2, out)
        self.assertIn(prefix, out)
        self.assertNotIn("Traceback", out)

    # --- malformed registry: Agent-free commands still work ---

    def test_bad_registry_council_show_still_works(self):
        self.env.set_registry("{not json")
        rc, out = self.env.run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertIn("BOARD", out)

    def test_bad_registry_security_still_works(self):
        self.env.set_registry("{not json")
        rc, out = self.env.run(["security"])
        self.assertEqual(rc, 0, out)
        self.assertIn("Aegis", out)

    def test_non_object_registry_council_show_still_works(self):
        self.env.set_registry("[1, 2, 3]")
        rc, out = self.env.run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertIn("BOARD", out)

    # --- malformed registry: Agent/registry commands answer cleanly ---

    def test_bad_registry_models_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["models"], "models:")

    def test_bad_registry_eval_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["eval"], "eval:")

    def test_bad_registry_improve_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["improve"], "improve:")

    def test_bad_registry_lab_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["lab"], "lab:")

    def test_bad_registry_lessons_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["lessons"], "lessons:")

    def test_bad_registry_demo_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["demo", "check the server logs"], "demo:")

    def test_bad_registry_eval_model_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["eval-model", "qwen3.8-27b"], "eval-model:")

    def test_bad_registry_eval_model_security_is_an_error_line(self):
        self.env.set_registry("{not json")
        self.assert_cli_error(["eval-model-security", "qwen3.8-27b"],
                              "eval-model-security:")

    def test_bad_registry_unknown_command_still_prints_help(self):
        self.env.set_registry("{not json")
        rc, out = self.env.run(["bogus-command"])
        self.assertEqual(rc, 2, out)
        self.assertIn("eval-model", out)

    # --- malformed playbook: same split ---

    def test_bad_playbook_council_show_still_works(self):
        self.env.set_playbook("{not json")
        rc, out = self.env.run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertIn("BOARD", out)

    def test_bad_playbook_models_still_works(self):
        self.env.set_playbook("{not json")
        rc, out = self.env.run(["models"])
        self.assertEqual(rc, 0, out)
        self.assertIn("MODEL REGISTRY", out)

    def test_bad_playbook_eval_is_an_error_line(self):
        self.env.set_playbook("{not json")
        self.assert_cli_error(["eval"], "eval:")

    def test_non_object_playbook_eval_is_an_error_line(self):
        self.env.set_playbook("[1, 2]")
        self.assert_cli_error(["eval"], "eval:")

    def test_bad_playbook_demo_is_an_error_line(self):
        self.env.set_playbook("{not json")
        self.assert_cli_error(["demo", "check the server logs"], "demo:")

    # --- valid data: the pinned paths are unchanged ---

    def test_valid_eval_still_scores(self):
        rc, out = self.env.run(["eval"])
        self.assertEqual(rc, 0, out)
        self.assertIn("train: 12/12", out)

    def test_valid_models_still_lists(self):
        rc, out = self.env.run(["models"])
        self.assertEqual(rc, 0, out)
        self.assertIn("registry is empty", out)

    def test_valid_lessons_still_lists(self):
        rc, out = self.env.run(["lessons"])
        self.assertEqual(rc, 0, out)

    def test_valid_demo_still_runs_offline(self):
        rc, out = self.env.run(["demo", "check the server logs"])
        self.assertEqual(rc, 0, out)
        self.assertIn('"task": "check the server logs"', out)


class _ExplodingAgent:
    """Construction itself is the failure: commands that do not
    use the Agent must never pay for constructing one."""

    constructed = 0

    def __init__(self, root=None):
        type(self).constructed += 1
        raise AssertionError("Agent constructed for an Agent-free command")


class LazyConstructionTests(unittest.TestCase):
    def setUp(self):
        self.env = _StartupRoot(self)
        _ExplodingAgent.constructed = 0

    def _run(self, argv):
        buf = io.StringIO()
        with mock.patch.object(cli, "Agent", _ExplodingAgent), \
                mock.patch.object(cli, "ROOT", self.env.root):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_council_show_never_constructs_the_agent(self):
        rc, out = self._run(["council", "show"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(_ExplodingAgent.constructed, 0)

    def test_security_never_constructs_the_agent(self):
        rc, out = self._run(["security"])
        self.assertEqual(rc, 0, out)
        self.assertEqual(_ExplodingAgent.constructed, 0)

    def test_eval_security_never_constructs_the_agent(self):
        rc, out = self._run(["eval-security"])
        self.assertEqual(rc, 0, out)
        self.assertIn("security/train: 19/19", out)
        self.assertEqual(_ExplodingAgent.constructed, 0)

    def test_seal_verify_never_constructs_the_agent(self):
        from athena.sealed import create_manifest
        td = Path(self.env._tmp.name)
        holdout = td / "holdout.json"
        holdout.write_text("[]")
        manifest = td / "manifest.json"
        create_manifest(holdout, "tester", 1, manifest)
        rc, out = self._run(["seal-verify", str(manifest), str(holdout)])
        self.assertEqual(rc, 0, out)
        self.assertIn("REVEAL VERIFIED", out)
        self.assertEqual(_ExplodingAgent.constructed, 0)

    def test_unknown_command_never_constructs_the_agent(self):
        rc, out = self._run(["bogus-command"])
        self.assertEqual(rc, 2, out)
        self.assertEqual(_ExplodingAgent.constructed, 0)


if __name__ == "__main__":
    unittest.main()
