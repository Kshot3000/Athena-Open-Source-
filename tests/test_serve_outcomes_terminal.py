"""CLI-SERVE-TERMINAL-1 / CLI-OUTCOMES-TERMINAL-1 (#298): the last
credential-only shown helpers must not print control characters raw
on their terminal surfaces.

The sweep through #297 gave every cli.py shown helper both halves -
scan_output withhold AND _terminal_escaped. The 23:28 run note named
the remaining credential-only helpers in other modules; the audit
found two plain terminal surfaces still passing control characters
through verbatim:

- local_server._serve_name_shown feeds the plain console startup
  line ("Model: ..."), and run_local_api's clean-error branch
  printed the raw exception - a registry id / registry-derived
  ValueError carrying ESC or a newline forged a standalone line,
  the #280 defect on the serve surface.
- outcomes._error_shown and _withhold_credential_shapes feed plain
  stderr error lines (parser.exit / argparse error): a
  non-credential exception or argument token carrying ESC or a
  newline forged a standalone line there too.

Both now escape Cc/Cf/Cs/Zl/Zp in place after the credential
withhold: clean values byte-identical, credential-shaped values
still withheld whole. outcomes._value_shown is deliberately NOT
escaped - it is only ever printed through json.dumps, whose encoder
escapes control characters itself; that is pinned below so the
non-change is a tested decision, not an oversight.
"""
import json
import os
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from athena import local_server
from athena.local_server import (TOKEN_ENV, LocalApi, WITHHELD_SERVE_VALUE,
                                 _serve_name_shown, run_local_api)
from athena.outcomes import (WITHHELD_VALUE, _error_shown, _value_shown,
                             _withhold_credential_shapes)

SECRET = "sk-proj-" + "A" * 40
EVIL = "qwen\x1b[31m\nFORGED-LINE"
EVIL_ESCAPED = "qwen\\x1b[31m\\x0aFORGED-LINE"
TOKEN = "tok-" + "t" * 32
UPSTREAM_KEY = "key-" + "u" * 32


class ServeNameTerminalTests(unittest.TestCase):
    def test_control_characters_escaped_in_place(self):
        self.assertEqual(_serve_name_shown(EVIL), EVIL_ESCAPED)

    def test_bidi_format_character_escaped(self):
        self.assertEqual(_serve_name_shown("a\u202eb"),
                         "a\\u202eb")

    def test_clean_name_byte_identical(self):
        self.assertEqual(_serve_name_shown("fixture-qwen"),
                         "fixture-qwen")

    def test_credential_shaped_name_still_withheld_whole(self):
        self.assertEqual(_serve_name_shown(SECRET),
                         WITHHELD_SERVE_VALUE)

    def test_credential_plus_control_withheld_not_escaped(self):
        # Precedence pin (reviewer, #298): the withhold is decided
        # on the raw value, so a value that is BOTH credential-shaped
        # and control-laden is withheld whole - an escape-before-scan
        # refactor must fail here, not slip the shape past the scan.
        self.assertEqual(_serve_name_shown(SECRET + "\x1b[31m"),
                         WITHHELD_SERVE_VALUE)

    def test_line_separator_escaped(self):
        self.assertEqual(_serve_name_shown("a\u2028b"), "a\\u2028b")

    def _startup_output(self, model_id):
        temp = self.enterContext(tempfile.TemporaryDirectory())
        registry = Path(temp) / "registry.json"
        registry.write_text(json.dumps({
            "version": 1, "default": model_id,
            "models": [{"id": model_id, "tier": "local",
                        "endpoint": "http://127.0.0.1:9/v1",
                        "model": "qwen-exact",
                        "api_key_env": "FIXTURE_UPSTREAM"}],
        }), encoding="utf-8")
        self.enterContext(patch.dict(os.environ, {
            TOKEN_ENV: TOKEN, "FIXTURE_UPSTREAM": UPSTREAM_KEY}))
        buf = StringIO()
        with patch.object(LocalApi, "serve_forever",
                          side_effect=KeyboardInterrupt):
            with redirect_stdout(buf):
                rc = run_local_api(0, None, registry)
        return rc, buf.getvalue()

    def test_startup_line_carries_no_raw_control_characters(self):
        rc, out = self._startup_output(EVIL)
        self.assertEqual(rc, 0)
        self.assertIn(f"Model: {EVIL_ESCAPED}", out)
        self.assertNotIn("\x1b", out)
        self.assertNotIn("\nFORGED-LINE", out)

    def test_clean_error_branch_escapes_exception_text(self):
        buf = StringIO()
        with patch.object(local_server, "make_local_api",
                          side_effect=ValueError(f"bad entry {EVIL}")):
            with redirect_stdout(buf):
                rc = run_local_api(0, None, None)
        self.assertEqual(rc, 2)
        self.assertIn(f"serve: bad entry {EVIL_ESCAPED}", buf.getvalue())
        self.assertNotIn("\x1b", buf.getvalue())


class OutcomesTerminalTests(unittest.TestCase):
    def test_error_shown_escapes_control_characters(self):
        self.assertEqual(_error_shown(ValueError(f"bad {EVIL}")),
                         f"bad {EVIL_ESCAPED}")

    def test_error_shown_clean_text_byte_identical(self):
        self.assertEqual(_error_shown(ValueError("ledger is empty")),
                         "ledger is empty")

    def test_error_shown_credential_still_dropped_to_type(self):
        self.assertEqual(_error_shown(ValueError(SECRET)), "ValueError")

    def test_error_shown_credential_plus_control_dropped_to_type(self):
        self.assertEqual(
            _error_shown(ValueError(SECRET + "\x1b[31m\nFORGED")),
            "ValueError")

    def test_argparse_screen_escapes_non_credential_token(self):
        self.assertEqual(
            _withhold_credential_shapes(f"invalid choice: '{EVIL}'"),
            f"invalid choice: '{EVIL_ESCAPED}'")

    def test_argparse_screen_clean_message_byte_identical(self):
        msg = "invalid choice: 'bogus' (choose from 'record')"
        self.assertEqual(_withhold_credential_shapes(msg), msg)

    def test_argparse_screen_credential_token_still_withheld(self):
        shown = _withhold_credential_shapes(f"invalid choice: '{SECRET}'")
        self.assertIn(WITHHELD_VALUE, shown)
        self.assertNotIn(SECRET, shown)

    def test_value_shown_json_surface_is_encoder_escaped(self):
        # Deliberate non-change (#298): _value_shown feeds only
        # json.dumps, which escapes the control characters itself.
        dumped = json.dumps({"workflow": _value_shown(EVIL)})
        self.assertNotIn("\x1b", dumped)
        self.assertIn("\\u001b", dumped)
        self.assertEqual(json.loads(dumped)["workflow"], EVIL)


if __name__ == "__main__":
    unittest.main()
