"""DOCTOR-PROXY-1: the doctor probe travels the same road as chat.

llm.opener_for sends loopback direct because a system proxy can strip
the Authorization header (observed 2026-11-17). doctor._get_json used
the default urlopen, so `doctor` could call a healthy keyed local
server a 401 while chat completions worked.
"""
import io
import unittest
import urllib.request
from unittest import mock

import athena.doctor as doctor
import athena.llm as llm


class _Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *args):
        self.close()


class DoctorProxy(unittest.TestCase):
    def test_probe_uses_shared_opener_for_its_url_and_keeps_key(self):
        opener = mock.Mock()
        opener.open.return_value = _Resp(b'{"data": []}')
        with mock.patch.object(doctor, "opener_for",
                               return_value=opener) as chosen:
            got = doctor._get_json("http://127.0.0.1:9/v1/models", 5,
                                   api_key="local-test-key")
        self.assertEqual(got, {"data": []})
        chosen.assert_called_once_with("http://127.0.0.1:9/v1/models")
        req = opener.open.call_args.args[0]
        self.assertEqual(req.get_header("Authorization"),
                         "Bearer local-test-key")
        self.assertEqual(opener.open.call_args.kwargs["timeout"], 5)

    def test_loopback_openers_have_no_proxy_handler(self):
        for url in ("http://127.0.0.1:9/v1", "http://localhost:9/v1",
                    "http://[::1]:9/v1"):
            with self.subTest(url=url):
                handlers = llm.opener_for(url).handlers
                self.assertFalse(any(
                    isinstance(h, urllib.request.ProxyHandler)
                    for h in handlers))

    def test_doctor_and_llm_share_one_opener_function(self):
        # One road, not two copies that can drift apart again.
        self.assertIs(doctor.opener_for, llm.opener_for)


if __name__ == "__main__":
    unittest.main()
