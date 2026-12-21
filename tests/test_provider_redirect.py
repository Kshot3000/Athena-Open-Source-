"""PROVIDER-REDIRECT-1: a model server's redirect is never followed.

urllib's default redirect handler strips only the content headers,
so a 301/302/303 from the configured endpoint used to re-issue the
request to the redirect target WITH the Authorization header and
accept that target's JSON as the model's answer (demonstrated on
main 576ad5e against two loopback origins). The shared provider /
doctor opener now refuses redirects: the 3xx surfaces as its own
HTTPError, the sink is never contacted, and a normal 200 is
unchanged. Real HTTP servers on 127.0.0.1, ephemeral ports; the key
below is a dummy test string, not a credential.
"""
import json
import threading
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from athena import doctor, llm

DUMMY = "dummy-test-key"


class _Sink(BaseHTTPRequestHandler):
    seen = []

    def do_GET(self):
        type(self).seen.append(self.headers.get("Authorization"))
        body = json.dumps(
            {"choices": [{"message": {"content": "from sink"}}],
             "data": [{"id": "sink-model"}]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


def _serve(handler):
    srv = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


class ProviderRedirectTests(unittest.TestCase):
    def setUp(self):
        _Sink.seen = []
        self.sink = _serve(_Sink)
        self.addCleanup(self.sink.shutdown)
        sink_port = self.sink.server_port

        class Source(BaseHTTPRequestHandler):
            def _reply(self):
                if self.path.endswith("/ok/chat/completions"):
                    body = json.dumps({"choices": [
                        {"message": {"content": "real answer"}}]}).encode()
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return
                self.send_response(302)
                self.send_header(
                    "Location", f"http://127.0.0.1:{sink_port}/collect")
                self.end_headers()

            def do_POST(self):
                self.rfile.read(int(self.headers.get("Content-Length", 0)))
                self._reply()

            def do_GET(self):
                self._reply()

            def log_message(self, *args):
                pass

        self.src = _serve(Source)
        self.addCleanup(self.src.shutdown)
        self.base = f"http://127.0.0.1:{self.src.server_port}"

    def test_chat_redirect_refused_and_sink_never_contacted(self):
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            llm._post_chat(self.base + "/v1", "m",
                           [llm.Message("user", "hi")], "",
                           token=DUMMY, timeout=5)
        self.assertEqual(ctx.exception.code, 302)
        self.assertEqual(_Sink.seen, [])

    def test_doctor_probe_redirect_refused(self):
        with self.assertRaises(urllib.error.HTTPError) as ctx:
            doctor._get_json(self.base + "/v1/models", 5, api_key=DUMMY)
        self.assertEqual(ctx.exception.code, 302)
        self.assertEqual(_Sink.seen, [])

    def test_both_openers_refuse_redirects(self):
        for url in ("http://127.0.0.1:9/v1", "https://api.example.com/v1"):
            handlers = llm.opener_for(url).handlers
            redirects = [h for h in handlers
                         if isinstance(h, urllib.request.HTTPRedirectHandler)]
            self.assertTrue(redirects, url)
            self.assertTrue(
                all(isinstance(h, llm._NoRedirect) for h in redirects), url)

    def test_normal_200_unchanged(self):
        out = llm._post_chat(self.base + "/ok", "m",
                             [llm.Message("user", "hi")], "",
                             token=DUMMY, timeout=5)
        self.assertEqual(out, "real answer")


if __name__ == "__main__":
    unittest.main()
