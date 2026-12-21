"""CLI-LICENSE-TERMINAL-1 / DOCTOR-PROOF-TERMINAL-1 (#306): the
license-keygen and session-proof success lines must not print a
path's terminal control characters raw.

Both surfaces already screen the credential axis: write_seed_file
refuses a credential-shaped --out before creating the seed, and
run_session_proof refuses a credential-shaped transcript path
before mkdir/write. That screen says nothing about control/format
characters: a path carrying ESC, a newline, U+2028 or a bidi
override is not credential-shaped, so the write succeeded and the
success line interpolated the path plainly - `seed written:
{opts['--out']}` in cli.py, `transcript at {out}` in doctor.py -
and the characters reached stdout raw, able to inject terminal
controls or forge a standalone line.

The error lines on both surfaces needed no fix: an OSError's
default string repr-escapes its filename, and credential-shaped
paths are withheld/refused upstream.

Both success lines now escape Cc/Cf/Cs/Zl/Zp in place (cli's
_terminal_escaped; doctor's _doctor_shown). Clean and placeholder
paths print unchanged, the files are still written, and the
credential refusals are untouched.
"""
import contextlib
import io
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from athena import cli
from athena.doctor import run_session_proof
from athena.license import load_seed


ESC = "\x1b[31m"
NEWLINE_FORGE = "\nFORGED"
LINE_SEP = "\u2028"
BIDI = "\u202e"
PLACEHOLDER = "password = replace-me-before-deploy"


def _run(argv):
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(argv)
    return rc, buf.getvalue()


class LicenseKeygenSuccessLineTerminalTests(unittest.TestCase):
    def test_esc_path_writes_and_prints_escaped(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"se{ESC}ed.bin"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertEqual(len(load_seed(path)), 32)
            self.assertNotIn(ESC, out)
            self.assertIn("\\x1b", out)

    def test_line_separator_and_bidi_print_escaped(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"se{LINE_SEP}ed{BIDI}.bin"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertNotIn(LINE_SEP, out)
            self.assertNotIn(BIDI, out)
            self.assertIn("\\u2028", out)
            self.assertIn("\\u202e", out)

    def test_newline_in_path_cannot_forge_a_line(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"seed{NEWLINE_FORGE}.bin"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertNotIn(NEWLINE_FORGE, out)
            for line in out.splitlines():
                self.assertFalse(line.startswith("FORGED"), out)

    def test_clean_path_still_names_itself(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertIn(f"seed written: {path} ", out)

    def test_placeholder_path_still_names_itself(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / PLACEHOLDER
            rc, out = _run(["license-keygen", "--out", str(path)])
            self.assertEqual(rc, 0, out)
            self.assertIn(PLACEHOLDER, out)
            self.assertEqual(len(load_seed(path)), 32)


class SessionProofTranscriptLineTerminalTests(unittest.TestCase):
    def test_esc_path_writes_and_prints_escaped(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"pro{ESC}of{LINE_SEP}.md"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(str(path))
            out = buf.getvalue()
            self.assertIn(rc, (0, 1), out)
            self.assertTrue(path.is_file())
            self.assertNotIn(ESC, out)
            self.assertNotIn(LINE_SEP, out)
            self.assertIn("\\x1b", out)
            self.assertIn("\\u2028", out)

    def test_newline_in_path_cannot_forge_a_line(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / f"proof{NEWLINE_FORGE}.md"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(str(path))
            out = buf.getvalue()
            self.assertIn(rc, (0, 1), out)
            self.assertNotIn(NEWLINE_FORGE, out)
            for line in out.splitlines():
                self.assertFalse(line.startswith("FORGED"), out)

    def test_clean_path_still_names_itself(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "proof.md"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(str(path))
            out = buf.getvalue()
            self.assertIn(rc, (0, 1), out)
            self.assertIn(f"transcript at {path}", out)


if __name__ == "__main__":
    unittest.main()
