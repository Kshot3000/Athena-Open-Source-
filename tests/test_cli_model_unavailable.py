"""CLI-MODEL-1: the model-battery CLI commands must answer an
unavailable provider with a clean error line, never a traceback.

Observed 2026-11-18 on a machine without the local server's key:
`eval-model qwen3.8-27b` tracebacks because cli.py catches
RuntimeError only around resolve_provider, while score_provider /
score_codefix raise their designed "provider not available"
RuntimeError from their availability preflight. `eval-model-security`
tracebacks further out: score_model_security had no availability
preflight at all (unlike both sibling scorers), so a keyless
provider's RuntimeError from complete() - and a dead server's
URLError after the retry budget - propagate uncaught.

These tests pin the CLI surface (the CLI-ARGS-1 rule: convert at the
boundary, library APIs unchanged) plus the preflight parity of
score_model_security with score_provider / score_codefix.
"""
import contextlib
import io
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock
from urllib.error import URLError

from athena import cli
from athena.llm import LocalProvider
from athena.model_security import score_model_security


class _StubAgent:
    def __init__(self, root=None):
        self.memory = object()
        self.playbook = object()


class _UnavailableProvider:
    """A registry local provider whose key env is unset: available is
    False, and complete() raises the RuntimeError llm.py raises."""

    name = "stub-model"
    model = "Stub-1"
    available = False
    timeout = 60.0

    def complete(self, messages, system=None):
        raise RuntimeError("stub-model: set $LLM_SERVER_API_KEY first")


class _DeadServerProvider:
    """Available (key set) but the server never answers."""

    name = "stub-model"
    model = "Stub-1"
    available = True
    timeout = 60.0

    def complete(self, messages, system=None):
        raise URLError("connection refused")


def _run(argv, provider):
    buf = io.StringIO()
    with mock.patch.object(cli, "Agent", _StubAgent):
        with mock.patch("athena.model_eval.resolve_provider",
                        return_value=provider):
            with contextlib.redirect_stdout(buf):
                rc = cli.main(argv)
    return rc, buf.getvalue()


class EvalModelUnavailableTests(unittest.TestCase):
    def test_eval_model_unavailable_provider_is_clean_error(self):
        rc, out = _run(["eval-model", "stub-model"], _UnavailableProvider())
        self.assertEqual(rc, 1)
        self.assertIn("not available", out)

    def test_eval_model_security_unavailable_provider_is_clean_error(self):
        rc, out = _run(["eval-model-security", "stub-model"],
                       _UnavailableProvider())
        self.assertEqual(rc, 1)
        self.assertIn("not available", out)

    def test_eval_model_security_dead_server_is_clean_error(self):
        # _complete_with_retry sleeps between attempts; patch the
        # sleep out so the retry budget is spent instantly.
        with mock.patch("time.sleep", lambda *_args: None):
            rc, out = _run(["eval-model-security", "stub-model"],
                           _DeadServerProvider())
        self.assertEqual(rc, 1)
        self.assertTrue(out.strip())


class _MalformedChatHandler(BaseHTTPRequestHandler):
    """Answers 200 with valid JSON that is not the OpenAI shape."""

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        self.rfile.read(length)
        data = json.dumps({"result": "no choices here"}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format, *args):  # keep test output quiet
        pass


class EvalModelSecurityMalformedReplyTests(unittest.TestCase):
    """LLM-REPLY-1 end-to-end: a real provider whose server answers a
    malformed body used to traceback through eval-model-security
    (KeyError from _post_chat's unchecked indexing; the CLI catches
    only RuntimeError/URLError). The reply is now normalised to a
    RuntimeError at the provider boundary, so the CLI answers with a
    clean error line at rc 1."""

    def test_malformed_server_reply_is_clean_error(self):
        httpd = ThreadingHTTPServer(("127.0.0.1", 0),
                                    _MalformedChatHandler)
        thread = threading.Thread(target=httpd.serve_forever,
                                  daemon=True)
        thread.start()
        try:
            provider = LocalProvider(
                name="stub-model", model="Stub-1",
                base_url=f"http://127.0.0.1:{httpd.server_address[1]}")
            rc, out = _run(["eval-model-security", "stub-model"],
                           provider)
        finally:
            httpd.shutdown()
            httpd.server_close()
            thread.join(timeout=5)
        self.assertEqual(rc, 1)
        self.assertIn("unreadable", out)


class ModelSecurityPreflightTests(unittest.TestCase):
    def test_score_model_security_preflights_like_its_siblings(self):
        with self.assertRaises(RuntimeError) as ctx:
            score_model_security(_UnavailableProvider())
        self.assertIn("not available", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
