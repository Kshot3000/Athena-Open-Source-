"""RESEARCH-COLLECT-OPENALEX-1: the OpenAlex keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (``search`` plus a
``from_publication_date`` / ``to_publication_date`` filter for
the exact window, a pinned ``select`` of only the fields read,
``per-page`` for the limit; no API key: no credential is ever
sent), the response parsing (title cleaned, date = the served
``publication_date`` exact calendar date, text = the abstract
reconstructed from ``abstract_inverted_index`` and honestly
empty when absent; URL = the served ``id`` only when it matches
the canonical ``https://openalex.org/W<digits>`` shape;
engagement = ``cited_by_count``, a missing or malformed count
honestly 0; rows with a missing/malformed date, no title or a
non-canonical id are skipped; authorship / primary-location
fields are never read), the client-side exact-window re-check,
the newest-first sort and the limit take, the limit cap of 50
(the shared cap), loud failure on a malformed response, and the
end-to-end contract: collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_openalex,
                                     items_to_json,
                                     openalex_search_url,
                                     parse_openalex_items)

REF = date(2026, 12, 22)


def _work(work_id, publication_date, **extra):
    row = {"id": work_id,
           "title": "A Paper &amp; Title",
           "publication_date": publication_date,
           "cited_by_count": 42,
           "abstract_inverted_index": {"The": [0], "quick": [1],
                                       "brown": [2], "fox": [3]},
           "primary_location": {"landing_page_url":
                                "https://example.invalid/never-used",
                                "source": {"display_name": "Never Read"}},
           "authorships": [{"author": {"display_name": "Never Read"}}],
           "doi": "https://doi.org/10.0000/never-used"}
    row.update(extra)
    return row


RESPONSE = json.dumps({"meta": {"count": 8},
                       "results": [
    _work("https://openalex.org/W42", "2026-12-20"),
    _work("https://openalex.org/W43", "2026-11-23"),
    _work("https://openalex.org/W44", "2026-11-22"),
    _work("https://openalex.org/W45", None),
    _work("https://openalex.org/W46", "2026"),
    _work("https://openalex.org/W47", "2026-13-40"),
    _work("https://openalex.org/W48", 20261220),
    _work("http://openalex.org/W49", "2026-12-20"),
    _work("https://openalex.org/W50", "2026-12-20",
          id="https://openalex.org/W50/extra-path"),
    _work("https://openalex.org/W51", "2026-12-20", title="   "),
    _work("https://openalex.org/W52", "2026-12-18",
          abstract_inverted_index=None, cited_by_count="many"),
    _work("https://openalex.org/W53", "2026-12-18",
          abstract_inverted_index={"B": [2, 0], "A": [1]}),
    "not a dict",
]})


class TestOpenalexSearchUrl(unittest.TestCase):
    def test_url_carries_search_window_and_select(self):
        url = openalex_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.openalex.org")
        self.assertEqual(parts.path, "/works")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["search"], ["athena"])
        self.assertEqual(params["per-page"], ["50"])
        self.assertEqual(params["filter"],
                         ["from_publication_date:2026-11-23,"
                          "to_publication_date:2026-12-22"])
        self.assertEqual(params["select"], [
            "id,title,publication_date,cited_by_count,"
            "abstract_inverted_index"])
        self.assertNotIn("api_key", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            openalex_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            openalex_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            openalex_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            openalex_search_url("athena", limit=51, reference=REF)


class TestParseOpenalexItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_openalex_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "OpenAlex")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "A Paper & Title")
        self.assertEqual(first["text"], "The quick brown fox")
        self.assertEqual(first["url"], "https://openalex.org/W42")
        self.assertEqual(first["engagement"], 42)

    def test_missing_abstract_and_count_are_honest(self):
        items = parse_openalex_items(RESPONSE)
        rows = [i for i in items if i["date"] == "2026-12-18"]
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["text"], "")
        self.assertEqual(rows[0]["engagement"], 0)
        # inverted index is position-ordered, not insertion order
        self.assertEqual(rows[1]["text"], "B A B")

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_openalex_items("not json")
        with self.assertRaises(ValueError):
            parse_openalex_items(json.dumps({"results": "nope"}))
        with self.assertRaises(ValueError):
            parse_openalex_items(json.dumps(["a list, not an envelope"]))


class TestCollectOpenalex(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_openalex("athena", days=30, reference=REF,
                                 limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://openalex.org/W42"])
        items = collect_openalex("athena", days=30, reference=REF,
                                 limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-12-18",
                          "2026-11-23"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_openalex("athena", days=0, reference=REF, fetcher=boom)
        with self.assertRaises(ValueError):
            collect_openalex("athena", limit=51, reference=REF, fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_openalex("athena", reference=REF,
                             fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_openalex("athena", reference=REF,
                                 fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
