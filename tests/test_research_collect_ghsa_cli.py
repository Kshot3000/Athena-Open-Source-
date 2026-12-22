"""RESEARCH-COLLECT-GHSA-CLI-1: the GitHub Advisories CLI wiring.

Companion to RESEARCH-COLLECT-GHSA-1, on the issue #103
lesson: a collector built, exported and wired into
``collect_all`` is not done until the ``research-collect``
CLI also lists it as a valid single source. The collector
is stubbed at the ``athena.research_collect`` module
boundary in every test — no test touches the network (the
CLI imports the collector from that module at call time,
so the stub is the function the CLI dispatches to).
Covers: the source is accepted and dispatched with the
caller's query/window/reference/limit, the collected
items are briefed by the CLI, and an unknown source
still returns the usage error.
"""
import contextlib
import io
import unittest

import athena.research_collect as research_collect
from athena.cli import main

ITEM = {"source": "GitHub Advisories", "date": "2026-12-20",
        "title": "Athena package allows a bypass",
        "text": "Stubbed at the module boundary.",
        "url": "https://github.com/advisories/GHSA-ab12-cd34-ef56",
        "engagement": 0}


class TestGhsaCliDispatch(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.original = research_collect.collect_ghsa

        def fake_collect(query, days=30, reference=None,
                         limit=50, fetcher=None):
            self.calls.append({"query": query, "days": days,
                               "reference": reference,
                               "limit": limit})
            return [ITEM]

        research_collect.collect_ghsa = fake_collect
        self.addCleanup(setattr, research_collect,
                        "collect_ghsa", self.original)

    def run_cli(self, argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(argv)
        return code, out.getvalue()

    def test_ghsa_source_is_accepted_and_dispatched(self):
        code, printed = self.run_cli(
            ["research-collect", "ghsa", "athena",
             "--now", "2026-12-21"])
        self.assertEqual(code, 0)
        self.assertEqual(len(self.calls), 1)
        call = self.calls[0]
        self.assertEqual(call["query"], "athena")
        self.assertEqual(call["days"], 30)
        self.assertEqual(call["reference"].isoformat(), "2026-12-21")
        self.assertIn("Athena package allows a bypass", printed)
        self.assertIn("GitHub Advisories", printed)

    def test_unknown_source_still_usage_error(self):
        code, _ = self.run_cli(
            ["research-collect", "nosuchsource", "athena"])
        self.assertEqual(code, 2)
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
