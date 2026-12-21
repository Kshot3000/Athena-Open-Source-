"""AGENT-VERDICT-TERMINAL-1 (#310): council verdicts must not carry
raw terminal controls in the values _verdict_shown screens.

_verdict_shown (#267) withheld credential-shaped provider names and
failure details, but the credential screen covers the secret axis
only: a non-credential provider name or exception text carrying
ESC, a newline, U+2028 or a bidi override reached the fallback
verdict, the result's proposer/verifier name fields and the failure
dict raw on main db54fc63 - and doctor's session-proof transcript
prints the verdict as a plain line (its proposer/verifier lines are
re-screened through _doctor_shown; the verdict line is not), so the
raw controls could inject terminal sequences or forge a standalone
line there and on every other plain surface the result dict reaches.

The helper now applies the _model_id_shown treatment (#280): a
credential-shaped value is withheld whole, control/format characters
(Cc/Cf/Cs/Zl/Zp) are escaped in place, and clean names, clean error
text and the "OK" verdict stay byte-identical.
"""
import unittest
import urllib.error

from athena.llm import Council, MockProvider, _verdict_shown


ESC = "\x1b[31m"
NEWLINE_FORGE = "\nFORGED"
LINE_SEP = "\u2028"
PARA_SEP = "\u2029"
BIDI = "\u202e"
EVIL_NAME = f"evil{ESC}{NEWLINE_FORGE}{LINE_SEP}"
EVIL_ERR = f"boom{ESC}{NEWLINE_FORGE}{PARA_SEP}{BIDI}"


class _StubProvider:
    """Duck-typed provider: replies or raises, like test_llm's stub."""

    def __init__(self, name, reply="", error=None):
        self.name = name
        self.available = True
        self.reply = reply
        self.error = error

    def complete(self, messages, system=""):
        if self.error is not None:
            raise self.error
        return self.reply


def _controls(text):
    import unicodedata
    return [ch for ch in text
            if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp")]


class VerdictShownTerminalTests(unittest.TestCase):
    def test_clean_value_is_byte_identical(self):
        self.assertEqual(_verdict_shown("qwen3.5-4b"), "qwen3.5-4b")
        self.assertEqual(_verdict_shown("connection refused"),
                         "connection refused")

    def test_controls_escaped_in_place(self):
        shown = _verdict_shown(EVIL_NAME)
        self.assertEqual(_controls(shown), [])
        self.assertIn("\\x1b", shown)
        self.assertIn("\\x0a", shown)
        self.assertIn("\\u2028", shown)
        self.assertIn("evil", shown)
        self.assertIn("FORGED", shown)


class CouncilVerdictTerminalTests(unittest.TestCase):
    def test_failing_proposer_name_and_error_escaped_in_verdict(self):
        bad = _StubProvider(EVIL_NAME, error=ConnectionError(EVIL_ERR))
        c = Council(providers={"mock": MockProvider(), EVIL_NAME: bad})
        result = c.run_verified("Do the thing")
        self.assertEqual(_controls(result["verdict"]), [])
        self.assertNotIn("\nFORGED", result["verdict"])
        self.assertIn("\\x1b", result["verdict"])
        self.assertIn("fell back to mock", result["verdict"])
        self.assertTrue(result["verdict"].startswith(
            "unverified: proposer evil"))
        self.assertEqual(result["proposer"], "mock")

    def test_failing_verifier_name_and_error_escaped_in_verdict(self):
        worker = _StubProvider("worker", reply="draft text")
        bad = _StubProvider(EVIL_NAME, error=OSError(EVIL_ERR))
        c = Council(providers={"mock": MockProvider(),
                               "worker": worker, EVIL_NAME: bad})
        result = c.run_verified("Do the thing")
        self.assertEqual(_controls(result["verdict"]), [])
        self.assertNotIn("\nFORGED", result["verdict"])
        self.assertEqual(_controls(result["verifier"]), [])
        self.assertEqual(result["draft"], "draft text")

    def test_success_path_name_fields_escaped_verdict_ok_untouched(self):
        worker = _StubProvider(EVIL_NAME, reply="draft text")
        checker = _StubProvider("checker", reply="OK")
        c = Council(providers={"mock": MockProvider(),
                               EVIL_NAME: worker, "checker": checker})
        result = c.run_verified("Do the thing")
        self.assertEqual(_controls(result["proposer"]), [])
        self.assertIn("\\x1b", result["proposer"])
        self.assertEqual(result["verifier"], "checker")
        # The verifier's own clean reply is not the helper's slot and
        # stays exactly "OK" (Agent's verified check compares it).
        self.assertEqual(result["verdict"], "OK")

    def test_failure_dict_message_escaped(self):
        # classify()'s auth_rejected message names the provider's
        # key-env name; a control-carrying (non-credential) env name
        # rides _failure_shown's message through the same helper.
        failing = _StubProvider(
            "flaky", error=urllib.error.HTTPError(
                "http://127.0.0.1:9/v1", 401, "Unauthorized", {}, None))
        failing.api_key_env = EVIL_NAME
        c = Council(providers={"mock": MockProvider(), "flaky": failing})
        result = c.run_verified("Do the thing")
        self.assertEqual(result["failure"]["kind"], "auth_rejected")
        self.assertEqual(_controls(result["failure"]["message"]), [])
        self.assertEqual(_controls(result["verdict"]), [])


if __name__ == "__main__":
    unittest.main()
