"""RESEARCH-COLLECT-DAILYMOTION-1: the Dailymotion keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (plain search value, fixed
page size of 50, the recent sort, only the fields this
collector uses, no API key: no credential is ever sent),
the response parsing (title = the served title cleaned,
date = the UTC calendar date of ``created_time`` epoch
seconds, text = the description cleaned and honestly
empty when absent; URL = rebuilt
``https://www.dailymotion.com/video/<id>`` from a
validated id only when the served ``url`` matches the
rebuilt URL exactly; engagement = ``views_total``, a
missing or malformed count honestly 0; rows with a
missing/malformed timestamp, no title, a bad id or a
mismatched served URL are skipped; owner/uploader fields
are never read), the client-side exact-window re-check,
the newest-first sort and the limit take, the limit cap
of 50 (the shared cap), loud failure on a malformed
response, and the end-to-end contract: collected items
load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_dailymotion,
                                     dailymotion_search_url,
                                     items_to_json,
                                     parse_dailymotion_items)

REF = date(2026, 12, 21)


def _video(video_id, stamp, **extra):
    row = {"id": video_id,
           "title": "A Video &amp; Title",
           "description": "A description<br />with markup.",
           "created_time": stamp,
           "views_total": 42,
           "url": f"https://www.dailymotion.com/video/{video_id}",
           "owner": {"username": "never-read",
                     "url": "https://example.invalid/never-used"}}
    row.update(extra)
    return row


RESPONSE = json.dumps({"page": 1, "limit": 50, "total": 9,
                       "has_more": False, "list": [
    _video("xabc123", 1797742800),
    _video("xdef456", 1795341600),
    _video("xghi789", 1788249600),
    _video("xjkl012", None),
    _video("xmno345", "2026-12-20"),
    _video("xpqr678", 0),
    _video("xstu901", True),
    _video("BAD ID", 1797742800),
    _video("xvwx234", 1797742800,
           url="https://www.dailymotion.com/video/other999"),
    _video("xyza567", 1797742800, title="   "),
    _video("xbcd890", 1797580800, description=None,
           views_total="many"),
    "not a dict",
]})


class TestDailymotionSearchUrl(unittest.TestCase):
    def test_url_carries_query_page_sort_and_fields(self):
        url = dailymotion_search_url("athena", days=30,
                                     reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.dailymotion.com")
        self.assertEqual(parts.path, "/videos")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["search"], ["athena"])
        self.assertEqual(params["sort"], ["recent"])
        self.assertEqual(params["limit"], ["50"])
        self.assertEqual(
            params["fields"],
            ["id,title,description,created_time,views_total,url"])
        self.assertNotIn("apiKey", params)
        self.assertNotIn("api_key", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            dailymotion_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            dailymotion_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            dailymotion_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            dailymotion_search_url("athena", limit=51, reference=REF)


class TestParseDailymotionItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_dailymotion windows
        # it out.
        items = parse_dailymotion_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "Dailymotion")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "A Video & Title")
        self.assertEqual(first["text"], "A description with markup.")
        self.assertEqual(
            first["url"],
            "https://www.dailymotion.com/video/xabc123")
        self.assertEqual(first["engagement"], 42)

    def test_missing_description_and_views_are_honest(self):
        items = parse_dailymotion_items(RESPONSE)
        rows = [i for i in items if i["title"] == "A Video & Title"
                and i["date"] == "2026-12-18"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["text"], "")
        self.assertEqual(rows[0]["engagement"], 0)

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_dailymotion_items("not json")
        with self.assertRaises(ValueError):
            parse_dailymotion_items(json.dumps({"list": "nope"}))
        with self.assertRaises(ValueError):
            parse_dailymotion_items(json.dumps(["no list key"]))


class TestCollectDailymotion(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_dailymotion("athena", days=30,
                                    reference=REF, limit=1,
                                    fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://www.dailymotion.com/video/xabc123"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive).
        items = collect_dailymotion("athena", days=30,
                                    reference=REF, limit=50,
                                    fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_dailymotion("athena", days=0, reference=REF,
                                fetcher=boom)
        with self.assertRaises(ValueError):
            collect_dailymotion("athena", limit=51, reference=REF,
                                fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_dailymotion("athena", reference=REF,
                                fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_dailymotion("athena", reference=REF,
                                    fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
