"""CLI-DATA-ERROR-WIRING-1 (#286): pin cli._data_error at the five
call sites PR #285's review found untested end-to-end.

The #283 belt (cli._data_error) was exercised only at the lessons,
demo and _make_agent sites. The eval, improve, models, eval-model
and eval-model-security sites share the one helper, so the risk
was small - but a site-level revert or typo at any of those five
would have failed no test. Each site is now driven into its
data-error handler with (a) a credential-shaped interpolated value
(withheld whole, exception type kept), (b) a control-character
value (escaped in place) and (c) a clean error (byte-identical
line). _make_agent additionally pins the clean passthrough for
OSError- and JSONDecodeError-shaped load failures, the two shapes
its docstring names as belt-and-braces. Demonstrated on main
598e3849.
"""
import contextlib
import io
import json
import unittest
from unittest import mock

from athena import cli


SECRET = "probe286fakevalue"
CRED_MSG = f"bad data value DB_PASSWORD={SECRET}"
CTRL_MSG = "bad\x1b[2J data value"
CTRL_MSG_ESCAPED = "bad\\x1b[2J data value"
CLEAN_MSG = "bad data value 'nowhere'"


class _FakeAgent:
    playbook = None
    memory = None


def _run(argv, patches):
    """Run cli.main under the given mock patches, capturing stdout."""
    buf = io.StringIO()
    stack = contextlib.ExitStack()
    for p in patches:
        stack.enter_context(p)
    with stack, contextlib.redirect_stdout(buf):
        rc = cli.main(argv)
    return rc, buf.getvalue()


def _agent_patch():
    return mock.patch.object(cli, "Agent", lambda root=None: _FakeAgent())


# (command argv, patch factory for the raising callable, prefix)
SITES = [
    (["eval"],
     lambda e: mock.patch.object(cli, "evaluate_all", side_effect=e),
     "eval"),
    (["improve"],
     lambda e: mock.patch.object(cli, "run_until_stable", side_effect=e),
     "improve"),
    (["models"],
     lambda e: mock.patch("athena.models.load_registry", side_effect=e),
     "models"),
    (["eval-model", "some-model"],
     lambda e: mock.patch("athena.model_eval.resolve_provider",
                          side_effect=e),
     "eval-model"),
    (["eval-model-security", "some-model"],
     lambda e: mock.patch("athena.model_eval.resolve_provider",
                          side_effect=e),
     "eval-model-security"),
]


class DataErrorWiringTests(unittest.TestCase):
    def _site_run(self, argv, patch_for, err):
        patches = [patch_for(err)]
        if argv[0] in ("eval", "improve"):
            patches.append(_agent_patch())
        return _run(argv, patches)

    def test_credential_value_is_withheld_whole_at_every_site(self):
        for argv, patch_for, prefix in SITES:
            with self.subTest(site=prefix):
                rc, out = self._site_run(
                    argv, patch_for, ValueError(CRED_MSG))
                self.assertEqual(rc, 2, out)
                self.assertNotIn(SECRET, out)
                self.assertNotIn("\x1b", out)
                self.assertIn(
                    f"{prefix}: {cli.WITHHELD_DATA_ERROR} (ValueError)",
                    out)

    def test_control_value_is_escaped_in_place_at_every_site(self):
        for argv, patch_for, prefix in SITES:
            with self.subTest(site=prefix):
                rc, out = self._site_run(
                    argv, patch_for, ValueError(CTRL_MSG))
                self.assertEqual(rc, 2, out)
                self.assertNotIn("\x1b", out)
                self.assertIn(f"{prefix}: {CTRL_MSG_ESCAPED}", out)

    def test_clean_error_is_byte_identical_at_every_site(self):
        for argv, patch_for, prefix in SITES:
            with self.subTest(site=prefix):
                rc, out = self._site_run(
                    argv, patch_for, ValueError(CLEAN_MSG))
                self.assertEqual(rc, 2, out)
                self.assertEqual(out, f"{prefix}: {CLEAN_MSG}\n")

    def test_make_agent_clean_oserror_passes_through(self):
        rc, out = _run(
            ["eval"],
            [mock.patch.object(
                cli, "Agent",
                side_effect=OSError("could not read data/playbook.json"))])
        self.assertEqual(rc, 2, out)
        self.assertEqual(
            out,
            "eval: could not load Athena's data files: "
            "could not read data/playbook.json\n")

    def test_make_agent_clean_json_error_passes_through(self):
        err = json.JSONDecodeError("Expecting value", "doc", 0)
        rc, out = _run(
            ["eval"],
            [mock.patch.object(cli, "Agent", side_effect=err)])
        self.assertEqual(rc, 2, out)
        self.assertEqual(
            out,
            "eval: could not load Athena's data files: "
            "Expecting value: line 1 column 1 (char 0)\n")

    def test_make_agent_credential_oserror_is_withheld_whole(self):
        rc, out = _run(
            ["eval"],
            [mock.patch.object(
                cli, "Agent", side_effect=OSError(CRED_MSG))])
        self.assertEqual(rc, 2, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(cli.WITHHELD_DATA_ERROR, out)
        self.assertIn("(OSError)", out)
        self.assertIn("could not load Athena's data files", out)


if __name__ == "__main__":
    unittest.main()
