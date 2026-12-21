"""CLI-LICENSE-VERIFY-TERMINAL-1 (#308): license-verify must not
print the verified payload's plan raw.

Verification proves the token's signature, not the plan's terminal
safety. The plan is minter-chosen payload data, and the documented
--pubkey flow lets any key holder mint one: a plan carrying ESC, a
newline, U+2028 or a bidi override reached the verify success line
raw on main b508239d, able to inject terminal controls or forge a
standalone line - the #306 class on the slot its independent review
flagged as residue. The independent review of this fix then caught
the same class in the line's last slot: sub is a hex buyer hash
only when the token came from mint_license - verify_license's shape
check requires sub to be a str and nothing more, so a hand-signed
canonical payload (any key holder can make one) could carry ESC
and a newline in sub[:16] and print them raw. Reason (closed
vocabulary) and exp (an int printed as a formatted datetime) are
safe by construction.

The plan now displays through _license_plan_shown: a
credential-shaped plan is withheld whole, control/format characters
are escaped in place, and a clean plan name prints byte-identical.
The printed sub slice is escaped in place the same way; a real hex
hash prints byte-identical. Verification results, payload and
exit codes are untouched.
"""
import base64
import contextlib
import io
import secrets
import time
import unittest

from athena import cli
from athena import license as lic


ESC = "\x1b[31m"
NEWLINE_FORGE = "\nFORGED"
LINE_SEP = "\u2028"
BIDI = "\u202e"
SECRET = "sk-" + "proj-" + "A" * 24 + " tail"
WITHHELD = cli.WITHHELD_LICENSE_PLAN_VALUE


def _verify(plan):
    seed = secrets.token_bytes(32)
    pub = lic.public_key_b64(seed)
    token = lic.mint_license(seed, "buyer@example.com", 30, plan=plan)
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(["license-verify", token, "--pubkey", pub])
    return rc, buf.getvalue()


class LicenseVerifyPlanTerminalTests(unittest.TestCase):
    def test_esc_in_plan_is_escaped_not_raw(self):
        rc, out = _verify(f"pro{ESC}")
        self.assertEqual(rc, 0, out)
        self.assertNotIn(ESC, out)
        self.assertIn("\\x1b", out)
        self.assertIn("license: VALID (valid)", out)

    def test_line_separator_and_bidi_print_escaped(self):
        rc, out = _verify(f"pro{LINE_SEP}{BIDI}")
        self.assertEqual(rc, 0, out)
        self.assertNotIn(LINE_SEP, out)
        self.assertNotIn(BIDI, out)
        self.assertIn("\\u2028", out)
        self.assertIn("\\u202e", out)

    def test_newline_in_plan_cannot_forge_a_line(self):
        rc, out = _verify(f"pro{NEWLINE_FORGE}")
        self.assertEqual(rc, 0, out)
        self.assertNotIn(NEWLINE_FORGE, out)
        for line in out.splitlines():
            self.assertFalse(line.startswith("FORGED"), out)

    def test_credential_shaped_plan_is_withheld_whole(self):
        rc, out = _verify(SECRET)
        self.assertEqual(rc, 0, out)
        self.assertNotIn(SECRET, out)
        self.assertIn(WITHHELD, out)

    def test_clean_plan_still_names_itself(self):
        rc, out = _verify("monthly")
        self.assertEqual(rc, 0, out)
        self.assertIn("  plan: monthly  ", out)

    def test_placeholder_plan_still_names_itself(self):
        plan = "password = replace-me-before-deploy"
        rc, out = _verify(plan)
        self.assertEqual(rc, 0, out)
        self.assertIn(plan, out)


def _verify_hand_signed(sub):
    """A canonical payload signed directly, bypassing mint_license:
    verify_license accepts any str sub, so the printed slice must be
    safe for payloads mint_license would never produce."""
    seed = secrets.token_bytes(32)
    pub = lic.public_key_b64(seed)
    now = int(time.time())
    payload = {"v": 1, "product": lic.PRODUCT, "sub": sub,
               "iat": now, "exp": now + 86400, "plan": "monthly",
               "nonce": "00"}
    body = lic.canonical_payload(payload)
    b64 = lambda raw: base64.urlsafe_b64encode(raw).decode().rstrip("=")
    token = b64(body) + "." + b64(lic.ed25519_sign(seed, body))
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = cli.main(["license-verify", token, "--pubkey", pub])
    return rc, buf.getvalue()


class LicenseVerifySubTerminalTests(unittest.TestCase):
    def test_esc_and_newline_in_sub_are_escaped_not_raw(self):
        rc, out = _verify_hand_signed(f"{ESC}FORGED\nPWNED" + "x" * 20)
        self.assertEqual(rc, 0, out)
        self.assertNotIn(ESC, out)
        self.assertIn("\\x1b", out)
        for line in out.splitlines():
            self.assertFalse(line.startswith("PWNED"), out)

    def test_hex_sub_still_prints_its_prefix(self):
        sub = lic.buyer_hash("buyer@example.com")
        rc, out = _verify_hand_signed(sub)
        self.assertEqual(rc, 0, out)
        self.assertIn(f"buyer hash: {sub[:16]}...", out)


if __name__ == "__main__":
    unittest.main()
