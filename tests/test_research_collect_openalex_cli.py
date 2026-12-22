"""RESEARCH-COLLECT-OPENALEX-CLI-1: the OpenAlex CLI wiring.

Regression test for issue #103: the OpenAlex collector was
built, exported and wired into ``collect_all``, but the
``research-collect`` CLI never listed ``openalex`` as a valid
single source, so ``research-collect openalex <query>``
returned the usage error (exit 2) before any fetch. The
collector is stubbed at the ``athena.research_collect``
module boundary in every test — no test touches the network
(the CLI imports the collector from that module at call
time, so the stub is the function the CLI dispatches to).
Covers: the source is accepted and dispatched with the
caller's query/window/reference/limit, the collected items
are briefed by the CLI, and an unknown source still returns
the usage error.
"""
import contextlib
import io
import unittest

import athena.research_collect as research_collect
from athena.cli import main

ITEM = {"source": "OpenAlex", "date": "2026-12-20",
        "title": "A Stubbed OpenAlex Paper",
        "text": "Stubbed at the module boundary.",
        "url": "https://openalex.org/W42", "engagement": 3}


class TestOpenAlexCliDispatch(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.original = research_collect.collect_openalex

        def fake_collect(query, days=30, reference=None,
                         limit=50, fetcher=None):
            self.calls.append({"query": query, "days": days,
                               "reference": reference,
                               "limit": limit})
            return [ITEM]

        research_collect.collect_openalex = fake_collect
        self.addCleanup(setattr, research_collect,
                        "collect_openalex", self.original)

    def run_cli(self, argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = main(argv)
        return code, out.getvalue()

    def test_openalex_source_is_accepted_and_dispatched(self):
        code, printed = self.run_cli(
            ["research-collect", "openalex", "athena",
             "--now", "2026-12-21"])
        self.assertEqual(code, 0)
        self.assertEqual(len(self.calls), 1)
        call = self.calls[0]
        self.assertEqual(call["query"], "athena")
        self.assertEqual(call["days"], 30)
        self.assertEqual(call["reference"].isoformat(), "2026-12-21")
        self.assertIn("A Stubbed OpenAlex Paper", printed)
        self.assertIn("OpenAlex", printed)

    def test_unknown_source_still_usage_error(self):
        code, _ = self.run_cli(
            ["research-collect", "nosuchsource", "athena"])
        self.assertEqual(code, 2)
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
