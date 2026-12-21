"""ENDPOINT-SCHEME-1: a model endpoint is an http(s) URL, full stop.

urllib's default opener speaks file:, ftp: and data:, so on main
ddcc56e the registry accepted a file:// endpoint and the doctor read
a local file as if a model server had answered. Credential-bearing
URLs loaded too, and the doctor prints the endpoint - a key pasted
into a URL would land in transcripts.
"""
import json
import tempfile
import unittest
from pathlib import Path

import athena.doctor as doctor
import athena.llm as llm
from athena.models import ModelSpec, load_registry

BAD = [
    "file:///tmp/x", "ftp://host/x", "data:text/plain,hi",
    "127.0.0.1:8080", "//127.0.0.1:8080/v1", "http://", "http:///v1",
    "https://host:99999/v1", "https://host:0/v1", "https://host:abc/v1",
    "http://127.0.0.1:8080/v1?k=1", "http://127.0.0.1:8080/v1#frag",
    "http://127.0.0.1:8080/v1 ", " http://127.0.0.1:8080/v1",
    "http://127.0.0.1:8080/v 1", "http://127.0.0.1:8080/v1\n",
    "HTTPX://127.0.0.1/v1",
]
# Assembled, never a credential-shaped literal in the repo.
CRED = "http://" + "user" + ":" + "canarypw" + "@127.0.0.1:8080/v1"


class EndpointScheme(unittest.TestCase):
    def test_registry_refuses_bad_endpoints(self):
        for e in BAD + [CRED]:
            with self.subTest(endpoint=e.split("@")[-1]):
                with self.assertRaises(ValueError):
                    ModelSpec.from_dict({"id": "x", "endpoint": e})

    def test_error_never_echoes_the_credential(self):
        for fn in (lambda: ModelSpec.from_dict({"id": "x", "endpoint": CRED}),
                   lambda: llm.validate_endpoint(CRED),
                   lambda: llm._post_chat(CRED, "m",
                                          [llm.Message("user", "hi")], ""),
                   lambda: doctor._get_json(CRED + "/models", 2)):
            with self.assertRaises(ValueError) as ctx:
                fn()
            self.assertNotIn("canarypw", str(ctx.exception))

    def test_doctor_no_longer_reads_local_files(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d) / "models"
            p.write_text(json.dumps({"data": [{"id": "fake"}]}))
            with self.assertRaises(ValueError):
                doctor._get_json("file://" + str(p), 2)

    def test_opener_refuses_non_http_directly(self):
        # Defense below the registry: a provider built in code gets
        # the same road, not urllib's file/ftp handlers.
        for e in ("file:///tmp/x", "ftp://host/x"):
            with self.assertRaises(ValueError):
                llm.opener_for(e)

    def test_real_endpoints_unchanged(self):
        for e, host in (("http://127.0.0.1:18434/v1", "127.0.0.1"),
                        ("http://localhost:8080/v1", "localhost"),
                        ("http://[::1]:8080/v1", "::1"),
                        ("https://api.openai.com/v1", "api.openai.com"),
                        ("http://127.0.0.1:8080", "127.0.0.1")):
            self.assertEqual(llm.validate_endpoint(e), host)
            self.assertEqual(
                ModelSpec.from_dict({"id": "x", "endpoint": e}).endpoint, e)

    def test_empty_endpoint_and_committed_registry_still_load(self):
        self.assertEqual(ModelSpec.from_dict({"id": "x"}).endpoint, "")
        registry = load_registry()
        self.assertTrue(registry.models)
        for m in registry.models:
            if m.endpoint:
                llm.validate_endpoint(m.endpoint)


if __name__ == "__main__":
    unittest.main()
