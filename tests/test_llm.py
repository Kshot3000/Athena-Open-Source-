"""Provider-layer tests for MODELS-1 (swappable model registry).

The fake server is a real HTTP server on 127.0.0.1 with an ephemeral port
- no network, no API keys, deterministic. It records each request so tests
can assert on the exact wire payload (OpenAI chat/completions shape).
"""
import json
import os
import threading
import time
import unittest
import urllib.error
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock

from athena.llm import (
    HttpProvider,
    LocalProvider,
    Message,
    MockProvider,
    Council,
    default_providers,
)


class _FakeChatHandler(BaseHTTPRequestHandler):
    """Answers POST /chat/completions in OpenAI shape, records the request.

    If the server sets a `delay` (seconds), the handler sleeps that long
    before responding - lets tests exercise the client-side timeout
    against a deliberately slow endpoint (slow local CPU inference)."""

    def do_POST(self):
        if getattr(self.server, "delay", 0):
            time.sleep(self.server.delay)
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length))
        self.server.last_request = {
            "path": self.path,
            "body": body,
            "auth": self.headers.get("Authorization"),
        }
        raw = getattr(self.server, "raw_body", None)
        if raw is not None:
            # LLM-REPLY-1: answer with a fixed, possibly malformed body
            # instead of the well-formed OpenAI shape.
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.end_headers()
            self.wfile.write(raw)
            return
        payload = {
            "choices": [{"message": {"role": "assistant", "content": f"echo:{body['model']}"}}]
        }
        data = json.dumps(payload).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, format, *args):  # keep test output quiet
        pass


class _FakeServer(ThreadingHTTPServer):
    last_request: dict = {}
    delay: float = 0


class FakeChatServerMixin:
    def setUp(self):
        self.httpd = _FakeServer(("127.0.0.1", 0), _FakeChatHandler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.base_url = f"http://127.0.0.1:{self.httpd.server_address[1]}"

    def tearDown(self):
        self.httpd.shutdown()
        self.httpd.server_close()
        self.thread.join(timeout=5)


class LocalProviderTests(FakeChatServerMixin, unittest.TestCase):
    def test_no_endpoint_means_unavailable_and_clear_error(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url="")
        self.assertFalse(p.available)
        with self.assertRaisesRegex(RuntimeError, "no endpoint configured"):
            p.complete([Message("user", "hi")])

    def test_complete_roundtrip_without_api_key(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        self.assertTrue(p.available)
        out = p.complete([Message("user", "hello")], system="be brief")
        self.assertEqual(out, "echo:qwen3-27b-q4")
        seen = self.httpd.last_request
        self.assertEqual(seen["path"], "/chat/completions")
        self.assertIsNone(seen["auth"])  # local endpoint: no bearer token
        self.assertEqual(seen["body"]["messages"], [
            {"role": "system", "content": "be brief"},
            {"role": "user", "content": "hello"},
        ])

    def test_trailing_slash_in_endpoint_is_harmless(self):
        p = LocalProvider(name="glimmer", model="glimmer-30b", base_url=self.base_url + "/")
        self.assertEqual(
            p.complete([Message("user", "x")]), "echo:glimmer-30b")
        self.assertEqual(self.httpd.last_request["path"], "/chat/completions")

    def test_bearer_key_from_env_is_sent_and_gates_availability(self):
        # Servers started with llama.cpp --api-key-file reject requests
        # without the Bearer key; the key itself never enters the
        # registry, only the name of the env var holding it does.
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("LLM_SERVER_API_KEY", None)
            p = LocalProvider(name="qwen", model="qwen3-27b-q4",
                              base_url=self.base_url,
                              api_key_env="LLM_SERVER_API_KEY")
            self.assertFalse(p.available)
            with self.assertRaisesRegex(RuntimeError, "set \\$LLM_SERVER_API_KEY"):
                p.complete([Message("user", "hi")])

    def test_complete_roundtrip_with_bearer_key(self):
        with mock.patch.dict(os.environ, {"LLM_SERVER_API_KEY": "local-secret"}):
            p = LocalProvider(name="qwen", model="qwen3-27b-q4",
                              base_url=self.base_url,
                              api_key_env="LLM_SERVER_API_KEY")
            self.assertTrue(p.available)
            out = p.complete([Message("user", "hello")])
        self.assertEqual(out, "echo:qwen3-27b-q4")
        self.assertEqual(self.httpd.last_request["auth"], "Bearer local-secret")

    def test_loopback_roundtrip_survives_a_poisoned_proxy_env(self):
        # Python's default opener honours system proxies - on Windows the
        # registry entry even when no proxy env vars are set - and some
        # system proxies strip the Authorization header, so a keyed local
        # server answers 401 although the key is correct (observed
        # 2026-11-17 against the llama.cpp runtime: stored key rejected
        # via the default opener, accepted via a proxy-free opener).
        # Loopback traffic must therefore never take the proxy path: with
        # a dead proxy advertised in the environment the default opener
        # would fail, but LocalProvider must still complete the round-trip.
        dead_proxy = "http://127.0.0.1:1"  # nothing listens there
        with mock.patch.dict(os.environ, {
                "http_proxy": dead_proxy,
                "HTTP_PROXY": dead_proxy,
                "LLM_SERVER_API_KEY": "local-secret"}):
            p = LocalProvider(name="qwen", model="qwen3-27b-q4",
                              base_url=self.base_url,
                              api_key_env="LLM_SERVER_API_KEY")
            out = p.complete([Message("user", "hello")])
        self.assertEqual(out, "echo:qwen3-27b-q4")
        self.assertEqual(self.httpd.last_request["auth"], "Bearer local-secret")

    def test_configured_timeout_governs_slow_servers(self):
        # Slow local CPU inference (observed ~1.4 tok/s for the LOCAL-1
        # Glimmer model) outlives the 60 s default: a too-small timeout
        # must fail fast with a clean error, a registry-named longer one
        # must let the same request finish.
        self.httpd.delay = 1.0
        p_short = LocalProvider(name="glimmer", model="glimmer-30b",
                                base_url=self.base_url, timeout=0.2)
        with self.assertRaises(OSError):
            p_short.complete([Message("user", "hi")])
        p_long = LocalProvider(name="glimmer", model="glimmer-30b",
                               base_url=self.base_url, timeout=5.0)
        out = p_long.complete([Message("user", "hi")])
        self.assertEqual(out, "echo:glimmer-30b")


class HttpProviderTests(FakeChatServerMixin, unittest.TestCase):
    def test_requires_api_key_env(self):
        p = HttpProvider(name="grok", model="grok-4", api_key_env="XAI_API_KEY",
                         base_url=self.base_url)
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("XAI_API_KEY", None)
            self.assertFalse(p.available)
            with self.assertRaisesRegex(RuntimeError, "set \\$XAI_API_KEY"):
                p.complete([Message("user", "hi")])

    def test_sends_bearer_token_and_wire_shape(self):
        # Provider.available is fixed at construction time (reads the env
        # var then), so the key must exist before the provider is built.
        with mock.patch.dict(os.environ, {"XAI_API_KEY": "test-key"}):
            p = HttpProvider(name="grok", model="grok-4", api_key_env="XAI_API_KEY",
                             base_url=self.base_url)
            self.assertTrue(p.available)
            out = p.complete([Message("user", "hello")])
        self.assertEqual(out, "echo:grok-4")
        self.assertEqual(self.httpd.last_request["auth"], "Bearer test-key")


class MalformedReplyTests(FakeChatServerMixin, unittest.TestCase):
    """LLM-REPLY-1: a model server can answer 200 with a body that is
    not the OpenAI shape. _post_chat indexed the reply unchecked, so
    malformed shapes raised raw JSONDecodeError/KeyError/IndexError/
    TypeError, and a null/non-string content was RETURNED as the
    draft/verdict, crashing downstream string consumers. Every
    malformed shape must now surface as one readable RuntimeError -
    the provider layer's existing error type."""

    MALFORMED = {
        "non-json": b"this is not json",
        "no-choices": json.dumps({"result": "hi"}).encode(),
        "empty-choices": json.dumps({"choices": []}).encode(),
        "choices-not-list": json.dumps(
            {"choices": {"message": {"content": "x"}}}).encode(),
        "no-message": json.dumps({"choices": [{"text": "x"}]}).encode(),
        "null-content": json.dumps(
            {"choices": [{"message": {"content": None}}]}).encode(),
        "num-content": json.dumps(
            {"choices": [{"message": {"content": 42}}]}).encode(),
        "doc-list": json.dumps([1, 2, 3]).encode(),
    }

    def test_every_malformed_shape_is_a_readable_runtime_error(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4",
                          base_url=self.base_url)
        for shape, raw in self.MALFORMED.items():
            with self.subTest(shape=shape):
                self.httpd.raw_body = raw
                with self.assertRaisesRegex(RuntimeError, "unreadable"):
                    p.complete([Message("user", "hi")])

    def test_wellformed_reply_still_returns_its_content(self):
        self.httpd.raw_body = json.dumps(
            {"choices": [{"message": {"content": "a real reply"}}]}
        ).encode()
        p = LocalProvider(name="qwen", model="qwen3-27b-q4",
                          base_url=self.base_url)
        self.assertEqual(p.complete([Message("user", "hi")]),
                         "a real reply")


class EmptyRequestGuardTests(FakeChatServerMixin, unittest.TestCase):
    # LLM-EMPTY-1 (T101 battery, empty-input case): a request whose
    # messages carry no user turn made llama.cpp's chat template raise -
    # the server answered HTTP 500 with its raw Jinja template source
    # leaked in the error body. The client must refuse such requests up
    # front with a clear error and put nothing on the wire.
    def test_empty_messages_refused_before_the_wire(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        with self.assertRaisesRegex(ValueError, "no user message"):
            p.complete([])
        self.assertNotIn("path", self.httpd.last_request)

    def test_system_prompt_without_user_turn_is_also_refused(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        with self.assertRaisesRegex(ValueError, "no user message"):
            p.complete([], system="You are Athena.")
        self.assertNotIn("path", self.httpd.last_request)

    def test_request_with_a_user_turn_still_flows(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        self.assertEqual(p.complete([Message("user", "hi")]), "echo:qwen3-27b-q4")

    # LLM-EMPTY-2 (review of merged #189, 2026-12-17): the #189 guard
    # tested "any non-system message", which is broader than its own
    # rationale - an assistant-only list has no user turn either, and a
    # blank user message is no turn at all (the native client refuses
    # blank messages outright, lib.rs content.trim().is_empty()). The
    # shapes below were probed going on the wire under #189.
    def test_system_role_only_list_is_refused(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        with self.assertRaisesRegex(ValueError, "no user message"):
            p.complete([Message("system", "You are Athena.")])
        self.assertNotIn("path", self.httpd.last_request)

    def test_assistant_only_list_is_refused(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        with self.assertRaisesRegex(ValueError, "no user message"):
            p.complete([Message("assistant", "a prior answer")])
        self.assertNotIn("path", self.httpd.last_request)

    def test_blank_user_message_is_refused(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        for blank in ("", "   "):
            with self.assertRaisesRegex(ValueError, "no user message"):
                p.complete([Message("user", blank)])
        self.assertNotIn("path", self.httpd.last_request)

    def test_http_provider_is_guarded_too(self):
        with mock.patch.dict(os.environ, {"XAI_API_KEY": "test-key"}):
            p = HttpProvider(name="grok", model="grok-4", api_key_env="XAI_API_KEY",
                             base_url=self.base_url)
            with self.assertRaisesRegex(ValueError, "no user message"):
                p.complete([])
        self.assertNotIn("path", self.httpd.last_request)

    def test_history_with_a_real_user_turn_still_flows(self):
        p = LocalProvider(name="qwen", model="qwen3-27b-q4", base_url=self.base_url)
        out = p.complete([Message("user", "hi"),
                          Message("assistant", "hello"),
                          Message("user", "again")])
        self.assertEqual(out, "echo:qwen3-27b-q4")


class RegistryDefaultsTests(unittest.TestCase):
    def test_default_providers_has_mock_and_known_cloud_slots(self):
        reg = default_providers()
        self.assertIn("mock", reg)
        self.assertTrue(reg["mock"].available)
        for key in ("Muse", "grok", "openai"):
            self.assertIn(key, reg)
        self.assertIsInstance(reg["mock"], MockProvider)

    def test_council_has_no_live_provider_with_no_keys(self):
        # Provider.available is fixed at construction time (reads the env
        # var then), so the council must be built INSIDE the cleared-env
        # block - building it outside lets an ambient LLM_SERVER_API_KEY
        # (a real, sanctioned env on this machine since MODELS-1) make
        # the keyed local models look live. All shipped local slots are
        # keyed by LLM_SERVER_API_KEY (qwen since MODELS-1; glimmer since
        # local wired its battery server's key in e3ad7a4; the phone-tier
        # qwen3.5-4b since PHONE-1), so with every
        # key gone NO registry provider is live and pick() falls back to
        # mock for every role - the offline path PROVIDER-1 relies on.
        with mock.patch.dict(os.environ, {}, clear=False):
            for k in ("ANTHROPIC_API_KEY", "XAI_API_KEY", "OPENAI_API_KEY",
                      "LLM_SERVER_API_KEY"):
                os.environ.pop(k, None)
            c = Council(providers=default_providers())
            self.assertEqual([p.name for p in c.live()], [])
            for role in ("proposer", "verifier", "judge"):
                self.assertEqual(c.pick(role).name, "mock")


class _StubProvider:
    """Duck-typed provider for Council tests: replies or raises, records calls."""

    def __init__(self, name, reply="", error=None):
        self.name = name
        self.available = True
        self.reply = reply
        self.error = error
        self.calls = []

    def complete(self, messages, system=""):
        self.calls.append((messages, system))
        if self.error is not None:
            raise self.error
        return self.reply


class CouncilFallbackTests(unittest.TestCase):
    """PROVIDER-1: a provider that counts as live (endpoint configured)
    but is unreachable when called must not crash run_verified - the
    demo died with an uncaught URLError when no local server ran."""

    def test_unreachable_local_provider_falls_back_to_mock_unverified(self):
        dead = LocalProvider(name="dead-local", model="m",
                             base_url="http://127.0.0.1:1")
        self.assertTrue(dead.available)  # configured != listening
        c = Council(providers={"mock": MockProvider(), "dead-local": dead})
        result = c.run_verified("Restart the container")
        self.assertEqual(result["proposer"], "mock")
        self.assertEqual(result["verifier"], "mock")
        self.assertIn("[mock:mock-1]", result["draft"])
        self.assertTrue(result["verdict"].startswith(
            "unverified: proposer dead-local unavailable (URLError"))
        self.assertIn("fell back to mock", result["verdict"])

    def test_failing_proposer_is_never_verified_by_another_provider(self):
        failing = _StubProvider("flaky", error=ConnectionError("refused"))
        eager = _StubProvider("eager", reply="OK")
        c = Council(providers={"mock": MockProvider(),
                               "flaky": failing, "eager": eager})
        result = c.run_verified("Do the thing")
        self.assertEqual(result["proposer"], "mock")
        self.assertNotEqual(result["verdict"], "OK")
        self.assertTrue(result["verdict"].startswith(
            "unverified: proposer flaky unavailable (ConnectionError"))
        # A mock draft must not be cross-checked into "verified": the
        # working verifier is not consulted on the fallback path.
        self.assertEqual(eager.calls, [])

    def test_poisoned_proposer_id_and_endpoint_withheld_in_verdict(self):
        # AGENT-VERDICT-SECRET-1 (#267): the fallback verdict printed
        # the registry entry id raw and the provider failure detail,
        # which embeds the entry endpoint - both registry content of
        # the poisoned-registry shape screened in #264/#265.
        secret = "sk-" + "Ab1x" * 12
        dead = _StubProvider(secret, error=urllib.error.URLError(
            f"<urlopen error refused at http://127.0.0.1:9/{secret}>"))
        c = Council(providers={"mock": MockProvider(), secret: dead})
        result = c.run_verified("Restart the container")
        self.assertNotIn(secret, result["verdict"])
        self.assertNotIn(secret, str(result))
        self.assertIn("Aegis withheld this value", result["verdict"])
        self.assertTrue(result["verdict"].startswith("unverified: proposer "))
        self.assertIn("URLError", result["verdict"])
        self.assertIn("fell back to mock", result["verdict"])
        self.assertIn("cause: server_not_started", result["verdict"])
        self.assertEqual(result["proposer"], "mock")

    def test_poisoned_verifier_id_and_error_withheld_in_verdict(self):
        secret = "sk-" + "Ab1x" * 12
        worker = _StubProvider("worker", reply="draft text")
        bad = _StubProvider(secret, error=OSError(
            f"boom calling http://127.0.0.1:9/{secret}"))
        c = Council(providers={"mock": MockProvider(),
                               "worker": worker, secret: bad})
        result = c.run_verified("Do the thing")
        self.assertNotIn(secret, result["verdict"])
        self.assertNotIn(secret, str(result))
        self.assertIn("Aegis withheld this value", result["verdict"])
        self.assertTrue(result["verdict"].startswith("unverified: verifier "))
        self.assertIn("OSError", result["verdict"])
        self.assertEqual(result["draft"], "draft text")
        self.assertIn("Aegis withheld this value", result["verifier"])

    def test_poisoned_key_env_name_withheld_in_cause(self):
        # classify() names the key's env var in the auth_rejected
        # message; a credential-shaped env NAME is registry content
        # too and must not ride the verdict's cause segment.
        secret = "sk-" + "Ab1x" * 12
        failing = _StubProvider(
            "flaky", error=urllib.error.HTTPError(
                "http://127.0.0.1:9/v1", 401, "Unauthorized", {}, None))
        failing.api_key_env = secret
        c = Council(providers={"mock": MockProvider(), "flaky": failing})
        result = c.run_verified("Do the thing")
        self.assertNotIn(secret, result["verdict"])
        self.assertNotIn(secret, str(result))
        self.assertIn("cause: auth_rejected", result["verdict"])
        self.assertIn("proposer flaky failed", result["verdict"])
        self.assertEqual(result["failure"]["kind"], "auth_rejected")
        self.assertIn("Aegis withheld this value",
                      result["failure"]["message"])

    def test_poisoned_names_withheld_in_result_fields_on_success(self):
        # The result's proposer/verifier fields are the registry ids
        # raw; on the success path no verdict screening would ever
        # run, so the fields themselves must carry the withheld
        # label, not the credential-shaped id (#267 review).
        secret = "sk-" + "Ab1x" * 12
        worker = _StubProvider(secret, reply="draft text")
        checker = _StubProvider("checker", reply="OK")
        c = Council(providers={"mock": MockProvider(),
                               secret: worker, "checker": checker})
        result = c.run_verified("Do the thing")
        self.assertNotIn(secret, str(result))
        self.assertIn("Aegis withheld this value", result["proposer"])
        self.assertEqual(result["verifier"], "checker")
        self.assertEqual(result["verdict"], "OK")

    def test_failing_verifier_is_unverified_not_a_crash(self):
        worker = _StubProvider("worker", reply="draft text")
        failing = _StubProvider("checker", error=OSError("boom"))
        c = Council(providers={"mock": MockProvider(),
                               "worker": worker, "checker": failing})
        result = c.run_verified("Do the thing")
        self.assertEqual(result["proposer"], "worker")
        self.assertEqual(result["draft"], "draft text")
        self.assertEqual(result["verifier"], "checker")
        self.assertTrue(result["verdict"].startswith(
            "unverified: verifier checker unavailable (OSError"))
        self.assertNotEqual(result["verdict"], "OK")


if __name__ == "__main__":
    unittest.main()
