"""LOOPBACK-PROXY-1: loopback by meaning, not three spellings.

opener_for named only 127.0.0.1/localhost/::1, so valid local
endpoints in any other loopback spelling kept the system proxy -
the road that can strip or see the local model key.
"""
import os
import unittest
from unittest import mock
import urllib.request

from athena.llm import opener_for


def _proxied(url):
    # AMBIENT-ENV-1: pin a system proxy instead of assuming one.
    # build_opener only adds a ProxyHandler when a proxy is detected,
    # so on a machine with no proxy configured (the self-hosted CI
    # runner) the non-loopback assertions failed although the code
    # was right - and on such a machine the loopback assertions
    # proved nothing.  With a proxy always present, loopback going
    # direct and non-loopback keeping the proxy are both real claims.
    with mock.patch.dict(
            os.environ, {"http_proxy": "http://proxy.invalid:3128",
                         "https_proxy": "http://proxy.invalid:3128"},
            clear=True):
        return any(isinstance(h, urllib.request.ProxyHandler)
                   for h in opener_for(url).handlers)


class LoopbackGoesDirect(unittest.TestCase):
    def test_canonical_spellings_still_direct(self):
        for host in ("127.0.0.1", "localhost", "[::1]"):
            with self.subTest(host=host):
                self.assertFalse(_proxied(f"http://{host}:18434/v1"))

    def test_whole_loopback_range_and_mapped(self):
        for host in ("127.0.0.2", "127.5.0.1", "127.255.255.254",
                     "[::ffff:127.0.0.1]", "[::ffff:7f00:2]"):
            with self.subTest(host=host):
                self.assertFalse(_proxied(f"http://{host}:18434/v1"))

    def test_localhost_names(self):
        for host in ("localhost.", "sub.localhost", "a.b.localhost."):
            with self.subTest(host=host):
                self.assertFalse(_proxied(f"http://{host}:18434/v1"))

    def test_numeric_resolver_spellings(self):
        for host in ("127.1", "127.0.1", "2130706433", "0x7f000001",
                     "0177.0.0.1", "0x7f.1"):
            with self.subTest(host=host):
                self.assertFalse(_proxied(f"http://{host}:18434/v1"))


class NonLoopbackKeepsProxy(unittest.TestCase):
    def test_lan_cloud_and_lookalikes(self):
        for host in ("192.168.1.5", "10.0.0.2", "128.0.0.1",
                     "126.255.255.255", "[::ffff:192.168.1.5]",
                     "api.example.com", "localhost.example.com",
                     "notlocalhost", "127.0.0.1.example.com",
                     "2130706434.5", "999.999.999.999"):
            with self.subTest(host=host):
                self.assertTrue(_proxied(f"http://{host}:18434/v1"))


if __name__ == "__main__":
    unittest.main()
