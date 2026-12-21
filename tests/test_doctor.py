"""Doctor + session proof (LOCAL-READY-1): the registry-as-committed
readiness checks, exercised against a stub local server."""
import json
import os
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from athena.doctor import (WITHHELD_PROOF_PATH, check_local_readiness,
                          run_session_proof)


class _StubHandler(BaseHTTPRequestHandler):
    required_key = ""  # when set, /models demands this Bearer key
    served_id = "stub-model"  # id the /models listing reports
    models_body = None  # when set, raw /models reply body (bytes)
    post_status = 200  # status the chat-completions POST answers
    post_body = None  # when set, raw POST reply body (bytes)

    def log_message(self, *args):  # keep test output clean
        pass

    def do_GET(self):
        if (self.required_key
                and self.headers.get("Authorization")
                != f"Bearer {self.required_key}"):
            self.send_response(401)
            self.end_headers()
            return
        if self.path.endswith("/models"):
            body = self.models_body if self.models_body is not None \
                else json.dumps(
                    {"data": [{"id": self.served_id}]}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        self.rfile.read(length)
        if self.post_status != 200:
            self.send_response(self.post_status)
            self.end_headers()
            return
        body = self.post_body if self.post_body is not None \
            else json.dumps({"choices": [{"message": {
                "role": "assistant", "content": "ready"}}]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def _registry(directory: str, endpoint: str, api_key_env: str = "") -> Path:
    p = Path(directory) / "models.json"
    p.write_text(json.dumps({
        "version": 1, "default": "stub",
        "models": [{"id": "stub", "model": "stub-model",
                    "tier": "local", "endpoint": endpoint,
                    "api_key_env": api_key_env}],
    }), encoding="utf-8")
    return p


class DoctorChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), _StubHandler)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever,
                                      daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def test_all_checks_pass_against_a_live_stub(self):
        with tempfile.TemporaryDirectory() as d:
            reg = _registry(d, f"http://127.0.0.1:{self.port}/v1")
            checks = check_local_readiness(reg, probe_timeout=5)
        self.assertTrue(all(c["ok"] for c in checks),
                        f"checks: {checks}")
        self.assertEqual(checks[-1]["name"], "chat round-trip")

    def test_missing_env_key_is_the_reported_fix(self):
        with tempfile.TemporaryDirectory() as d:
            reg = _registry(d, f"http://127.0.0.1:{self.port}/v1",
                            api_key_env="ATHENA_TEST_UNSET_KEY")
            os.environ.pop("ATHENA_TEST_UNSET_KEY", None)
            checks = check_local_readiness(reg, probe_timeout=5)
        failed = [c for c in checks if not c["ok"]]
        self.assertEqual(len(failed), 1)
        self.assertEqual(failed[0]["name"], "api-key environment")

    def test_key_protected_server_passes_with_the_env_key(self):
        _StubHandler.required_key = "test-key"
        os.environ["ATHENA_TEST_KEY"] = "test-key"
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = _registry(d, f"http://127.0.0.1:{self.port}/v1",
                                api_key_env="ATHENA_TEST_KEY")
                checks = check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.required_key = ""
            os.environ.pop("ATHENA_TEST_KEY", None)
        self.assertTrue(all(c["ok"] for c in checks),
                        f"checks: {checks}")

    def test_wrong_key_reports_401_not_silence(self):
        _StubHandler.required_key = "test-key"
        os.environ["ATHENA_TEST_KEY"] = "wrong-key"
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = _registry(d, f"http://127.0.0.1:{self.port}/v1",
                                api_key_env="ATHENA_TEST_KEY")
                checks = check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.required_key = ""
            os.environ.pop("ATHENA_TEST_KEY", None)
        failed = [c for c in checks if not c["ok"]]
        self.assertEqual(failed[0]["name"], "server answers")
        self.assertIn("401", failed[0]["detail"])

    def test_dead_endpoint_fails_plainly(self):
        with tempfile.TemporaryDirectory() as d:
            reg = _registry(d, "http://127.0.0.1:9/v1")
            checks = check_local_readiness(reg, probe_timeout=2)
        failed = [c for c in checks if not c["ok"]]
        self.assertTrue(failed)
        self.assertEqual(failed[0]["name"], "server answers")

    def test_poisoned_registry_values_are_withheld_from_details(self):
        # CLI-DOCTOR-SECRET-1 (#265): a valid entry carrying
        # credential-shaped id/model/endpoint loads cleanly, and
        # doctor's details interpolated all three raw - the registry
        # loads line (the default), the default-entry line (id and
        # model) and the endpoint/server lines (the endpoint whole,
        # including in the nothing-answered detail).
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        secret2 = "AKIA" + "Z9Y8X7W6V5U4T3S2"
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": secret,
                "models": [{"id": secret, "model": secret2,
                            "tier": "local", "status": "compatible",
                            "endpoint": f"http://127.0.0.1:9/{secret}",
                            "scores": None}],
            }), encoding="utf-8")
            checks = check_local_readiness(reg, probe_timeout=2)
        blob = "\n".join(c["detail"] for c in checks)
        self.assertNotIn(secret, blob)
        self.assertNotIn(secret2, blob)
        self.assertIn("withheld this registry value", blob)
        by_name = {c["name"]: c["detail"] for c in checks}
        self.assertIn("withheld", by_name["registry loads"])
        self.assertIn("withheld", by_name["default entry"])
        self.assertIn("withheld", by_name["endpoint configured"])
        self.assertIn("withheld", by_name["server answers"])

    def test_clean_registry_values_still_name_themselves(self):
        # The screening must not blank the operator's own clean
        # registry: ids, model and endpoint stay in the details.
        with tempfile.TemporaryDirectory() as d:
            reg = _registry(d, "http://127.0.0.1:9/v1")
            checks = check_local_readiness(reg, probe_timeout=2)
        blob = "\n".join(c["detail"] for c in checks)
        self.assertIn("'stub'", blob)
        self.assertIn("stub-model", blob)
        self.assertIn("http://127.0.0.1:9/v1", blob)
        self.assertNotIn("withheld this registry value", blob)

    def test_poisoned_api_key_env_name_is_withheld(self):
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        with tempfile.TemporaryDirectory() as d:
            reg = _registry(d, f"http://127.0.0.1:{self.port}/v1",
                            api_key_env=secret)
            os.environ.pop(secret, None)
            checks = check_local_readiness(reg, probe_timeout=2)
        blob = "\n".join(c["detail"] for c in checks)
        self.assertNotIn(secret, blob)
        self.assertIn("withheld this registry value", blob)

    def test_poisoned_served_id_is_withheld_from_display(self):
        # A server serving a credential-shaped id (e.g. the poisoned
        # registry's own model id) must not ride the served-ids
        # display past the registry screening.
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        _StubHandler.served_id = secret
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = _registry(d, f"http://127.0.0.1:{self.port}/v1")
                checks = check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.served_id = "stub-model"
        blob = "\n".join(c["detail"] for c in checks)
        self.assertNotIn(secret, blob)
        self.assertIn("withheld this registry value", blob)

    def test_session_proof_header_withholds_poisoned_registry(self):
        # The proof transcript header printed the registry default,
        # endpoint and model as committed - the same poisoned entry
        # rode it into a file that is kept as evidence.
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": secret,
                "models": [{"id": secret, "model": secret,
                            "tier": "local", "status": "compatible",
                            "endpoint": f"http://127.0.0.1:9/{secret}",
                            "scores": None}],
            }), encoding="utf-8")
            out = Path(d) / "proof.md"
            rc = run_session_proof(out, registry_file=reg)
            text = out.read_text(encoding="utf-8")
        self.assertEqual(rc, 1)
        header = text.split("Providers built from the registry")[0]
        self.assertNotIn(secret, header)
        self.assertIn("withheld this registry value", header)

    def test_passing_session_proof_withholds_poisoned_proposer(self):
        # Reviewer blocker on #265: the transcript's Proposer line
        # printed the council result's provider name - the registry
        # id verbatim - so a PASSING proof against a poisoned entry
        # wrote the credential-shaped id into the kept transcript
        # even though the header withheld it.
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": secret,
                "models": [{"id": secret, "model": "stub-model",
                            "tier": "local", "status": "compatible",
                            "endpoint": f"http://127.0.0.1:{self.port}/v1",
                            "scores": None}],
            }), encoding="utf-8")
            out = Path(d) / "proof.md"
            rc = run_session_proof(out, registry_file=reg)
            text = out.read_text(encoding="utf-8")
        self.assertEqual(rc, 0)
        self.assertIn("Result: PASS", text)
        self.assertNotIn(secret, text)
        self.assertIn("Proposer: Aegis withheld", text)

    def test_passing_session_proof_matches_control_carrying_proposer(self):
        # AGENT-VERDICT-TERMINAL-1 (#310) review blocker: the
        # council now reports a non-credential id carrying control
        # characters escaped in place, so the proof's passed check
        # must accept that shown form too - otherwise a genuine
        # default-provider proof against such an entry reports FAIL
        # (fail-closed, but a false FAIL on a real proof).
        evil = "stub\x1b[31m\nFORGED"
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": evil,
                "models": [{"id": evil, "model": "stub-model",
                            "tier": "local", "status": "compatible",
                            "endpoint": f"http://127.0.0.1:{self.port}/v1",
                            "scores": None}],
            }), encoding="utf-8")
            out = Path(d) / "proof.md"
            rc = run_session_proof(out, registry_file=reg)
            text = out.read_text(encoding="utf-8")
        self.assertEqual(rc, 0)
        self.assertIn("Result: PASS", text)
        self.assertNotIn("\x1b", text)
        self.assertNotIn("\nFORGED", text)

    def test_chat_round_trip_error_withholds_poisoned_endpoint(self):
        # The provider's unreadable-response error embeds the model
        # name and the endpoint it failed against; a credential-
        # shaped model must not ride the chat round-trip detail,
        # while the exception type still names the failure class.
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        _StubHandler.post_body = b"not json"
        _StubHandler.served_id = secret
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = Path(d) / "models.json"
                reg.write_text(json.dumps({
                    "version": 1, "default": "stub",
                    "models": [{"id": "stub", "model": secret,
                                "tier": "local",
                                "endpoint":
                                    f"http://127.0.0.1:{self.port}/v1",
                                "api_key_env": ""}],
                }), encoding="utf-8")
                checks = check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.post_body = None
            _StubHandler.served_id = "stub-model"
        failed = [c for c in checks if not c["ok"]]
        self.assertTrue(failed)
        self.assertEqual(failed[0]["name"], "chat round-trip")
        self.assertNotIn(secret, failed[0]["detail"])
        self.assertIn("withheld this registry value",
                      failed[0]["detail"])
        self.assertIn("Error", failed[0]["detail"])

    def test_wrong_key_401_withholds_poisoned_env_name(self):
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        _StubHandler.required_key = "test-key"
        os.environ[secret] = "wrong-key"
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = _registry(d, f"http://127.0.0.1:{self.port}/v1",
                                api_key_env=secret)
                checks = check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.required_key = ""
            os.environ.pop(secret, None)
        failed = [c for c in checks if not c["ok"]]
        self.assertEqual(failed[0]["name"], "server answers")
        self.assertIn("401", failed[0]["detail"])
        self.assertNotIn(secret, failed[0]["detail"])
        self.assertIn("withheld this registry value",
                      failed[0]["detail"])

    def test_session_proof_fail_keeps_type_but_withholds_detail(self):
        # The FAIL publication screens the exception detail but
        # keeps its type name, so the failure class still names
        # itself in the file and on stdout.
        import contextlib
        import io
        secret = "sk-" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6"
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": secret,
                "models": [{"id": "clean", "model": "clean-model",
                            "tier": "local", "status": "compatible",
                            "endpoint": "http://127.0.0.1:9/v1",
                            "scores": None}],
            }), encoding="utf-8")
            out = Path(d) / "proof.md"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(out, registry_file=reg)
            text = out.read_text(encoding="utf-8")
        self.assertEqual(rc, 1)
        self.assertNotIn(secret, text)
        self.assertNotIn(secret, buf.getvalue())
        self.assertIn("ValueError", text)
        self.assertIn("ValueError", buf.getvalue())

    def test_gguf_suffixed_served_id_matches(self):
        # llama.cpp serves the registry's model under its file name:
        # "stub-model" is listed as "stub-model.gguf" (PHONE-2 rig).
        _StubHandler.served_id = "stub-model.gguf"
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = _registry(d, f"http://127.0.0.1:{self.port}/v1")
                checks = check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.served_id = "stub-model"
        served = [c for c in checks if c["name"] == "model served"]
        self.assertTrue(served and served[0]["ok"],
                        f"checks: {checks}")
        self.assertIn(".gguf", served[0]["detail"])

    def _checks_with_models_body(self, body: bytes):
        _StubHandler.models_body = body
        try:
            with tempfile.TemporaryDirectory() as d:
                reg = _registry(d, f"http://127.0.0.1:{self.port}/v1")
                return check_local_readiness(reg, probe_timeout=5)
        finally:
            _StubHandler.models_body = None

    def test_non_object_models_reply_is_a_plain_fail(self):
        # check_local_readiness promises "Never raises": a /models
        # reply that is valid JSON but not an object previously
        # raised AttributeError out of the doctor.
        for body in (b"[]", b'"hello"', b"42"):
            with self.subTest(body=body):
                checks = self._checks_with_models_body(body)
                failed = [c for c in checks if not c["ok"]]
                self.assertEqual(failed[0]["name"], "server answers")
                self.assertIn("malformed", failed[0]["detail"])

    def test_non_list_models_data_is_a_plain_fail(self):
        # data as an int raised TypeError; as a string it was
        # silently iterated and read as "serves 0 models".
        for body in (b'{"data": 42}', b'{"data": "stub-model"}',
                     b'{"data": {"id": "stub-model"}}'):
            with self.subTest(body=body):
                checks = self._checks_with_models_body(body)
                failed = [c for c in checks if not c["ok"]]
                self.assertEqual(failed[0]["name"], "server answers")
                self.assertIn("malformed", failed[0]["detail"])

    def test_non_string_served_ids_do_not_count(self):
        # A dict entry with a missing/non-string id was str()-
        # coerced into a fake served id ("None" / "42").
        body = json.dumps({"data": [{"name": "x"}, {"id": 42},
                                    {"id": "other-model"}]}).encode()
        checks = self._checks_with_models_body(body)
        answers = [c for c in checks if c["name"] == "server answers"]
        self.assertTrue(answers and answers[0]["ok"],
                        f"checks: {checks}")
        self.assertIn("other-model", answers[0]["detail"])
        self.assertNotIn("None", answers[0]["detail"])
        served = [c for c in checks if c["name"] == "model served"]
        self.assertTrue(served and not served[0]["ok"],
                        f"checks: {checks}")

    def test_session_proof_defaultless_registry_names_the_problem(self):
        # A registry with default null is a legal shape (load_registry
        # requires only a NON-null default to name an entry), but
        # run_session_proof resolved the default with a bare next():
        # the proof failed with an empty "StopIteration: " line that
        # names nothing, while check_local_readiness on the same
        # registry answers "registry default None names no entry".
        import contextlib
        import io
        with tempfile.TemporaryDirectory() as d:
            reg = Path(d) / "models.json"
            reg.write_text(json.dumps({
                "version": 1, "default": None,
                "models": [{"id": "stub", "model": "stub-model",
                            "tier": "local",
                            "endpoint": f"http://127.0.0.1:{self.port}/v1",
                            "api_key_env": ""}],
            }), encoding="utf-8")
            out = Path(d) / "proof.md"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(out, registry_file=reg)
            text = out.read_text(encoding="utf-8")
        self.assertEqual(rc, 1)
        self.assertIn("Result: FAIL", text)
        self.assertIn("names no entry", text)
        self.assertIn("names no entry", buf.getvalue())
        self.assertNotIn("StopIteration", text)
        self.assertNotIn("StopIteration", buf.getvalue())

    def test_session_proof_refuses_credential_shaped_out_before_write(self):
        import contextlib
        import io
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "password = Sup3rS3cretValue99"
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                rc = run_session_proof(path)
            text = buf.getvalue()
            self.assertEqual(rc, 1)
            self.assertIn(WITHHELD_PROOF_PATH, text)
            self.assertNotIn("Sup3rS3cretValue99", text)
            self.assertFalse(path.exists())
            self.assertEqual(list(Path(d).iterdir()), [])

    def test_session_proof_passes_against_the_stub(self):
        with tempfile.TemporaryDirectory() as d:
            reg = _registry(d, f"http://127.0.0.1:{self.port}/v1")
            out = Path(d) / "proof.md"
            rc = run_session_proof(out, registry_file=reg)
            text = out.read_text(encoding="utf-8")
        self.assertEqual(rc, 0)
        self.assertIn("Result: PASS", text)
        self.assertIn("Endpoint (as committed): "
                      f"http://127.0.0.1:{self.port}/v1", text)


if __name__ == "__main__":
    unittest.main()
