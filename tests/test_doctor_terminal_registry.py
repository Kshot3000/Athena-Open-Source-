"""CLI-DOCTOR-TERMINAL-2 (#292): registry-sourced doctor details
are display-safe.

Demonstrated on main 013942d7 with a hand-edited temp registry: an
entry id carrying ESC + newline loaded cleanly (validation checks
leaf types, not characters) and the default-entry detail printed it
raw - an ESC sequence plus a forged standalone PASS line - and a
newline in api_key_env forged a line on the api-key detail.
_display_id already escaped server-supplied /models ids
(DOCTOR-TERMINAL-1); the registry side went through _doctor_shown,
which withheld credential shapes (#265) but never escaped controls.
Clean values stay byte-identical and credential-shaped values still
give way to the withheld notice whole.
"""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import doctor

EVIL_ID = "evil\x1b[2J\nPASS  forged: ready"
EVIL_ENV = "EVIL\nPASS  forged env"
SECRET_ID = "sk-abcdefghijklmnopqrstuvwxyz0123456789"


def _registry(tmp, entry):
    reg = {"version": 1, "default": entry["id"], "models": [entry]}
    path = Path(tmp) / "models.json"
    path.write_text(json.dumps(reg))
    return path


def _entry(**overrides):
    entry = {"id": "x", "tier": "local",
             "endpoint": "http://127.0.0.1:1/v1", "model": "m"}
    entry.update(overrides)
    return entry


class DoctorTerminalRegistry(unittest.TestCase):
    def test_control_characters_in_id_are_escaped(self):
        with tempfile.TemporaryDirectory() as d:
            checks = doctor.check_local_readiness(
                _registry(d, _entry(id=EVIL_ID)))
        detail = next(c["detail"] for c in checks
                      if c["name"] == "default entry")
        self.assertNotIn("\x1b", detail)
        self.assertNotIn("\n", detail)
        self.assertIn("\\x1b", detail)  # shown, not silently dropped
        self.assertIn("\\x0a", detail)

    def test_control_characters_in_api_key_env_are_escaped(self):
        with tempfile.TemporaryDirectory() as d:
            checks = doctor.check_local_readiness(
                _registry(d, _entry(api_key_env=EVIL_ENV)))
        detail = next(c["detail"] for c in checks
                      if c["name"] == "api-key environment")
        self.assertNotIn("\n", detail)
        self.assertIn("\\x0a", detail)
        self.assertIn("is not set", detail)

    def test_run_doctor_output_has_no_raw_controls(self):
        with tempfile.TemporaryDirectory() as d:
            path = _registry(d, _entry(id=EVIL_ID,
                                       api_key_env=EVIL_ENV))
            out = io.StringIO()
            with mock.patch.object(doctor, "check_local_readiness",
                                   wraps=doctor.check_local_readiness):
                with contextlib.redirect_stdout(out):
                    doctor.run_doctor(path)
        text = out.getvalue()
        self.assertNotIn("\x1b", text)
        lines = text.splitlines()
        self.assertFalse(any(line.startswith("PASS  forged")
                             for line in lines))

    def test_format_characters_in_id_are_escaped(self):
        # U+202E RIGHT-TO-LEFT OVERRIDE is category Cf: it can
        # visually reorder a printed detail without any ESC at all.
        with tempfile.TemporaryDirectory() as d:
            checks = doctor.check_local_readiness(
                _registry(d, _entry(id="evil\u202eid")))
        detail = next(c["detail"] for c in checks
                      if c["name"] == "default entry")
        self.assertNotIn("\u202e", detail)
        self.assertIn("\\u202e", detail)

    def test_credential_shaped_id_still_withheld_whole(self):
        with tempfile.TemporaryDirectory() as d:
            checks = doctor.check_local_readiness(
                _registry(d, _entry(id=SECRET_ID)))
        detail = next(c["detail"] for c in checks
                      if c["name"] == "default entry")
        self.assertNotIn(SECRET_ID, detail)
        self.assertIn(doctor.WITHHELD_DOCTOR_VALUE, detail)

    def test_clean_registry_details_unchanged(self):
        with tempfile.TemporaryDirectory() as d:
            checks = doctor.check_local_readiness(
                _registry(d, _entry(id="qwen-local",
                                    api_key_env="ATHENA_KEY")))
        by_name = {c["name"]: c["detail"] for c in checks}
        self.assertEqual(by_name["default entry"],
                         "qwen-local: tier local, model 'm'")
        self.assertTrue(by_name["api-key environment"]
                        .startswith("$ATHENA_KEY is not set;"))


if __name__ == "__main__":
    unittest.main()
