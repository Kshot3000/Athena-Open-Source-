"""GROK-RUNTIME-ERRORS-1: the Python harness names the real runtime
failure behind a model call.

The bundled Qwen3.5 4B runs behind llama-server with a 4,096-token
window. On main every failure reached the user as one generic line,
e.g. a context overflow read

    unverified: proposer qwen3.5-4b unavailable (HTTPError: HTTP Error
    400: Bad Request); fell back to mock, no live cross-check

and the model-security battery re-sent that permanent 400 three times
with a 10 s sleep between attempts. These tests drive a real local
HTTP server answering llama-server's actual error bodies.
"""
import contextlib
import io
import json
import socket
import tempfile
import threading
import time
import unittest
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from unittest import mock

from athena import cli, model_security
from athena.agent import Agent
from athena.llm import Council, LocalProvider, Message, MockProvider
from athena.runtime_errors import (ANSWERED_KINDS, KINDS, MAX_ERROR_BODY,
                                   RETRYABLE_KINDS, classify)

SECRET = "sk-live-DO-NOT-ECHO-1234567890abcdef"
OVERFLOW = {"error": {
    "code": 400, "type": "exceed_context_size_error",
    "message": "the request exceeds the available context size, try "
               "increasing it", "n_prompt_tokens": 5120, "n_ctx": 4096}}
BODIES = {
    "overflow": (400, OVERFLOW),
    "overflow-openai": (400, {"error": {
        "code": "context_length_exceeded", "type": "invalid_request_error",
        "message": "This model's maximum context length is 4096 tokens"}}),
    "loading": (503, {"error": {"code": 503, "message": "Loading model",
                                "type": "unavailable_error"}}),
    "auth": (401, {"error": {"code": 401, "message": "Invalid API Key",
                             "type": "authentication_error"}}),
    "missing": (404, {"error": 'model "qwen3.5-4b" not found, try '
                               'pulling it first'}),
    "busy": (500, {"error": {"code": 500, "message": "slot unavailable",
                             "type": "server_error"}}),
    "bad-request": (400, {"error": {"code": 400, "type":
                                    "invalid_request_error",
                                    "message": "bad grammar " + SECRET}}),
    "html": (502, "<html><body>Bad gateway " + SECRET + "</body></html>"),
    "huge": (400, "x" * (1 << 20)),
    "bool-counts": (400, {"error": {
        "type": "exceed_context_size_error", "message": "too long",
        "n_prompt_tokens": True, "n_ctx": "4096"}}),
}


class _Handler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def do_POST(self):
        self.rfile.read(int(self.headers.get("Content-Length", 0)))
        code, body = BODIES[self.path.strip("/").split("/")[0]]
        data = (body if isinstance(body, str) else json.dumps(body)).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError):
            pass


class _Server:
    def __enter__(self):
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        return self

    def url(self, name):
        return f"http://127.0.0.1:{self.srv.server_port}/{name}/v1"

    def __exit__(self, *_exc):
        self.srv.shutdown()
        self.srv.server_close()


def _free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _call_error(url):
    p = LocalProvider(name="qwen3.5-4b", model="Qwen3.5-4B-Q4_K_M",
                      base_url=url)
    try:
        p.complete([Message("user", "hi")])
    except Exception as exc:  # noqa: BLE001 - the error is the subject
        return exc
    raise AssertionError("expected the call to fail")


class ClassifyHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = _Server().__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.server.__exit__(None, None, None)

    def kind(self, name):
        exc = _call_error(self.server.url(name))
        # The provider layer still raises the original type (callers
        # that catch URLError/HTTPError are unchanged).
        self.assertIsInstance(exc, urllib.error.HTTPError)
        return classify(exc)

    def test_llama_server_context_overflow_names_the_sizes(self):
        f = self.kind("overflow")
        self.assertEqual(f.kind, "context_overflow")
        self.assertFalse(f.retryable)
        self.assertIn("5120 prompt tokens, window 4096", f.message)
        self.assertIn("new chat", f.message)

    def test_openai_style_context_overflow(self):
        self.assertEqual(self.kind("overflow-openai").kind,
                         "context_overflow")

    def test_each_llama_server_status_has_its_own_kind(self):
        expected = {"loading": ("model_loading", True),
                    "auth": ("auth_rejected", False),
                    "missing": ("model_missing", False),
                    "busy": ("server_error", True),
                    "bad-request": ("request_rejected", False),
                    "html": ("server_error", True)}
        for name, (kind, retry) in expected.items():
            with self.subTest(name=name):
                f = self.kind(name)
                self.assertEqual((f.kind, f.retryable), (kind, retry))

    def test_server_body_is_never_echoed(self):
        for name in ("bad-request", "html"):
            with self.subTest(name=name):
                f = self.kind(name)
                self.assertNotIn(SECRET, f.message)
                self.assertNotIn("grammar", f.message)

    def test_non_integer_counts_are_not_reported(self):
        f = self.kind("bool-counts")
        self.assertEqual(f.kind, "context_overflow")
        self.assertNotIn("prompt tokens", f.message)
        self.assertNotIn("True", f.message)

    def test_huge_body_read_is_bounded_and_fast(self):
        exc = _call_error(self.server.url("huge"))
        t0 = time.process_time()
        f = classify(exc)
        self.assertLess(time.process_time() - t0, 0.5)
        self.assertEqual(f.kind, "request_rejected")
        self.assertLessEqual(len(exc.athena_error_body), MAX_ERROR_BODY)


class ClassifyLocalTests(unittest.TestCase):
    def test_nothing_listening_is_server_not_started(self):
        exc = _call_error(f"http://127.0.0.1:{_free_port()}/v1")
        f = classify(exc)
        self.assertEqual(f.kind, "server_not_started")
        self.assertTrue(f.retryable)
        self.assertIn("start the local model server", f.message)

    def test_string_reason_refused_and_timeouts(self):
        self.assertEqual(
            classify(urllib.error.URLError("connection refused")).kind,
            "server_not_started")
        self.assertEqual(classify(TimeoutError("timed out")).kind, "timeout")
        self.assertEqual(classify(socket.timeout("timed out")).kind,
                         "timeout")
        self.assertEqual(
            classify(urllib.error.URLError(TimeoutError("x"))).kind,
            "timeout")

    def test_cancelled_and_provider_layer_errors(self):
        self.assertEqual(classify(KeyboardInterrupt()).kind, "cancelled")
        self.assertEqual(classify(RuntimeError(
            "qwen: set $LLM_SERVER_API_KEY first")).kind, "key_missing")
        self.assertEqual(classify(RuntimeError(
            "provider for model 'm' returned an unreadable response: not "
            "valid JSON")).kind, "bad_reply")
        self.assertEqual(classify(RuntimeError(
            "x: no endpoint configured in the model registry")).kind,
            "not_configured")
        unknown = classify(OSError("boom " + SECRET))
        self.assertEqual(unknown.kind, "unknown")
        self.assertNotIn(SECRET, unknown.message)

    def test_key_env_is_named_on_auth_rejection_without_its_value(self):
        exc = urllib.error.HTTPError("http://127.0.0.1:1/v1", 401,
                                     "Unauthorized", {}, None)
        with mock.patch.dict("os.environ", {"LLM_SERVER_API_KEY": SECRET}):
            f = classify(exc, "LLM_SERVER_API_KEY")
        self.assertIn("$LLM_SERVER_API_KEY", f.message)
        self.assertNotIn(SECRET, f.message)

    def test_vocabulary_is_closed(self):
        self.assertTrue(ANSWERED_KINDS <= set(KINDS))
        self.assertTrue(RETRYABLE_KINDS <= set(KINDS))


class CouncilVerdictTests(unittest.TestCase):
    def test_context_overflow_verdict_names_the_cause(self):
        with _Server() as srv:
            p = LocalProvider(name="qwen3.5-4b", model="m",
                              base_url=srv.url("overflow"))
            r = Council(providers={"mock": MockProvider(),
                                   "qwen3.5-4b": p}).run_verified("hi")
        self.assertTrue(r["verdict"].startswith(
            "unverified: proposer qwen3.5-4b failed (HTTPError"))
        self.assertNotIn("unavailable", r["verdict"])
        self.assertIn("cause: context_overflow", r["verdict"])
        self.assertEqual(r["failure"]["stage"], "proposer")
        self.assertEqual(r["failure"]["kind"], "context_overflow")
        self.assertFalse(r["failure"]["retryable"])

    def test_dead_server_keeps_the_unavailable_wording(self):
        p = LocalProvider(name="dead", model="m",
                          base_url=f"http://127.0.0.1:{_free_port()}/v1")
        r = Council(providers={"mock": MockProvider(), "dead": p}) \
            .run_verified("hi")
        self.assertTrue(r["verdict"].startswith(
            "unverified: proposer dead unavailable (URLError"))
        self.assertIn("cause: server_not_started", r["verdict"])

    def test_verifier_failure_is_classified(self):
        class Worker(MockProvider):
            def __init__(self):
                super().__init__()
                self.name = "worker"

            def complete(self, messages, system=""):
                return "draft"

        with _Server() as srv:
            checker = LocalProvider(name="checker", model="m",
                                    base_url=srv.url("loading"))
            r = Council(providers={"mock": MockProvider(), "worker": Worker(),
                                   "checker": checker}).run_verified("hi")
        self.assertEqual(r["draft"], "draft")
        self.assertTrue(r["verdict"].startswith(
            "unverified: verifier checker failed (HTTPError"))
        self.assertEqual(r["failure"]["stage"], "verifier")
        self.assertEqual(r["failure"]["kind"], "model_loading")

    def test_agent_result_carries_the_failure(self):
        with _Server() as srv:
            p = LocalProvider(name="qwen3.5-4b", model="m",
                              base_url=srv.url("overflow"))
            agent = Agent(root=Path(tempfile.mkdtemp()),
                          council=Council(providers={"mock": MockProvider(),
                                                     "qwen3.5-4b": p}))
            result = agent.handle("Summarise the meeting notes")
        self.assertFalse(result["verified"])
        self.assertEqual(result["failure"]["kind"], "context_overflow")


class _Counting:
    name = "stub"
    model = "m"
    available = True
    timeout = 60.0
    api_key_env = ""

    def __init__(self, exc):
        self.exc, self.calls = exc, 0

    def complete(self, messages, system=""):
        self.calls += 1
        raise self.exc


class RetryTests(unittest.TestCase):
    def test_permanent_failure_is_sent_once(self):
        with _Server() as srv:
            exc = _call_error(srv.url("overflow"))
        p = _Counting(exc)
        with self.assertRaises(urllib.error.HTTPError):
            model_security._complete_with_retry(p, [], "", attempts=3,
                                                delay=0)
        self.assertEqual(p.calls, 1)

    def test_transient_failures_still_retry(self):
        for exc in (urllib.error.URLError("connection refused"),
                    TimeoutError("timed out"),
                    urllib.error.HTTPError("u", 503, "x", {}, None)):
            with self.subTest(exc=repr(exc)):
                p = _Counting(exc)
                with self.assertRaises(type(exc)):
                    model_security._complete_with_retry(p, [], "",
                                                        attempts=3, delay=0)
                self.assertEqual(p.calls, 3)

    def test_cli_says_context_overflow_not_unreachable(self):
        class _Agent:
            def __init__(self, root=None):
                self.memory = object()
                self.playbook = object()

        with _Server() as srv:
            p = LocalProvider(name="qwen3.5-4b", model="m",
                              base_url=srv.url("overflow"))
            buf = io.StringIO()
            with mock.patch.object(cli, "Agent", _Agent), \
                    mock.patch("athena.model_eval.resolve_provider",
                               return_value=p), \
                    mock.patch("time.sleep", lambda *_a: None), \
                    contextlib.redirect_stdout(buf):
                rc = cli.main(["eval-model-security", "qwen3.5-4b",
                               "--split", "train"])
        out = buf.getvalue()
        self.assertEqual(rc, 1)
        self.assertIn("context_overflow", out)
        self.assertNotIn("unreachable", out)


if __name__ == "__main__":
    unittest.main()
