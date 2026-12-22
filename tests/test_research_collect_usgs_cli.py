"""RESEARCH-COLLECT-USGS-CLI-1: the USGS Earthquakes CLI wiring.

Companion to RESEARCH-COLLECT-USGS-1, on the issue #103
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

ITEM = {"source": "USGS Earthquakes", "date": "2026-12-20",
        "title": "M 3.4 - 28 km WNW of Ferndale, CA",
        "text": "Stubbed at the module boundary.",
        "url": "https://earthquake.usgs.gov/earthquakes/eventpage/nc75482011",
        "engagement": 0}


class TestUsgsCliDispatch(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.original = research_collect.collect_usgs

        def fake_collect(query, days=30, reference=None,
                         limit=50, fetcher=None):
            self.calls.append({"query": query, "days": days,
                               "reference": reference,
                               "limit": limit})
            return [ITEM]

        research_collect.collect_usgs = fake_collect
        self.addCleanup(setattr, research_collect,
                        "collect_usgs", self.original)

    def run_cli(self, argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(argv)
        return code, out.getvalue()

    def test_usgs_source_is_accepted_and_dispatched(self):
        code, printed = self.run_cli(
            ["research-collect", "usgs", "ferndale",
             "--now", "2026-12-21"])
        self.assertEqual(code, 0)
        self.assertEqual(len(self.calls), 1)
        call = self.calls[0]
        self.assertEqual(call["query"], "ferndale")
        self.assertEqual(call["days"], 30)
        self.assertEqual(call["reference"].isoformat(), "2026-12-21")
        self.assertIn("M 3.4 - 28 km WNW of Ferndale, CA", printed)
        self.assertIn("USGS Earthquakes", printed)

    def test_unknown_source_still_usage_error(self):
        code, _ = self.run_cli(
            ["research-collect", "nosuchsource", "ferndale"])
        self.assertEqual(code, 2)
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
