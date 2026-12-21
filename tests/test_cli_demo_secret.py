"""CLI-DEMO-SECRET-1: demo must not print a blocked credential.

Agent.handle now refuses a credential-shaped task at the door, and
security-screen already prints shape-only excerpts. demo dumps the
whole handle() result, so echoing the caller's task reprinted the
secret the door had just refused. The CLI report withholds that
task the same way findings already withhold the value.
"""
import contextlib
import io
import unittest

from athena import cli


class DemoSecretCliTests(unittest.TestCase):
    def _run(self, argv):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            rc = cli.main(argv)
        return rc, buf.getvalue()

    def test_credential_shaped_demo_task_is_blocked_without_echo(self):
        secret = "Sup3rS3cretValue99"
        rc, out = self._run(
            ["demo", "Remember", "this:", "password", "=", secret])
        self.assertEqual(rc, 0, out)
        self.assertIn('"route": "blocked"', out)
        self.assertIn("credential-shaped", out)
        self.assertNotIn(secret, out)

    def test_sk_token_demo_task_is_blocked_without_echo(self):
        token = "sk-pro" "j-abcd" "efghijklmnop" "qrstuvwxyz0123456789ABCD"
        rc, out = self._run(["demo", "Use", "this", "key:", token])
        self.assertEqual(rc, 0, out)
        self.assertIn('"route": "blocked"', out)
        self.assertNotIn(token, out)
        self.assertNotIn("abcdefghijklmnopqrstuvwxyz0123456789ABCD", out)

    def test_clean_demo_task_still_echoes(self):
        rc, out = self._run(["demo", "check", "the", "server", "logs"])
        self.assertEqual(rc, 0, out)
        self.assertIn('"task": "check the server logs"', out)

    def test_placeholder_demo_task_still_echoes(self):
        rc, out = self._run(
            ["demo", "Set", "password", "=", "replace-me-before-deploy"])
        self.assertEqual(rc, 0, out)
        self.assertNotIn('"route": "blocked"', out)
        self.assertIn("replace-me-before-deploy", out)


if __name__ == "__main__":
    unittest.main()
