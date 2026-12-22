"""RESEARCH-COLLECT-TVMAZE-1: the TVMaze keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (plain ``q`` value only, no
window/sort/page parameter exists to send, no API key: no
credential is ever sent), the response parsing (title = the
served show name cleaned, date = the served ``premiered``
exact calendar date, text = the summary cleaned and honestly
empty when absent; URL = the served ``url`` only when it
matches the canonical
``https://www.tvmaze.com/shows/<id>/<slug>`` shape for the
served numeric id; engagement = ``weight``, a missing or
malformed weight honestly 0; rows with a missing/malformed
premiere date, no name, a bad id or a non-canonical served
URL are skipped; network/externals fields are never read),
the client-side exact-window re-check, the newest-first sort
and the limit take, the limit cap of 50 (the shared cap),
loud failure on a malformed response, and the end-to-end
contract: collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_tvmaze,
                                     items_to_json,
                                     parse_tvmaze_items,
                                     tvmaze_search_url)

REF = date(2026, 12, 21)


def _show(show_id, premiered, **extra):
    row = {"id": show_id,
           "name": "A Show &amp; Title",
           "summary": "<p>A summary<br />with markup.</p>",
           "premiered": premiered,
           "weight": 87,
           "url": f"https://www.tvmaze.com/shows/{show_id}/a-show",
           "network": {"name": "Never Read"},
           "externals": {"imdb": "tt0000042"},
           "image": {"medium": "https://example.invalid/never-used"}}
    row.update(extra)
    return {"score": 0.9, "show": row}


RESPONSE = json.dumps([
    _show(42, "2026-12-20"),
    _show(43, "2026-11-22"),
    _show(44, "2026-09-01"),
    _show(45, None),
    _show(46, "2026"),
    _show(47, "2026-13-40"),
    _show(48, 20261220),
    _show("49", "2026-12-20"),
    _show(50, "2026-12-20",
          url="https://www.tvmaze.com/shows/999/other-show"),
    _show(51, "2026-12-20", url="https://example.invalid/shows/51/x"),
    _show(52, "2026-12-20", name="   "),
    _show(53, "2026-12-18", summary=None, weight="heavy"),
    {"score": 0.1},
    "not a dict",
])


class TestTvmazeSearchUrl(unittest.TestCase):
    def test_url_carries_only_query(self):
        url = tvmaze_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.tvmaze.com")
        self.assertEqual(parts.path, "/search/shows")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"q": ["athena"]})
        self.assertNotIn("api_key", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            tvmaze_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            tvmaze_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            tvmaze_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            tvmaze_search_url("athena", limit=51, reference=REF)


class TestParseTvmazeItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_tvmaze_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "TVMaze")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "A Show & Title")
        self.assertEqual(first["text"], "A summary with markup.")
        self.assertEqual(first["url"],
                         "https://www.tvmaze.com/shows/42/a-show")
        self.assertEqual(first["engagement"], 87)

    def test_missing_summary_and_weight_are_honest(self):
        items = parse_tvmaze_items(RESPONSE)
        rows = [i for i in items if i["date"] == "2026-12-18"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["text"], "")
        self.assertEqual(rows[0]["engagement"], 0)

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_tvmaze_items("not json")
        with self.assertRaises(ValueError):
            parse_tvmaze_items(json.dumps({"shows": []}))


class TestCollectTvmaze(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_tvmaze("athena", days=30, reference=REF,
                               limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://www.tvmaze.com/shows/42/a-show"])
        items = collect_tvmaze("athena", days=30, reference=REF,
                               limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_tvmaze("athena", days=0, reference=REF, fetcher=boom)
        with self.assertRaises(ValueError):
            collect_tvmaze("athena", limit=51, reference=REF, fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_tvmaze("athena", reference=REF,
                           fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_tvmaze("athena", reference=REF,
                               fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
