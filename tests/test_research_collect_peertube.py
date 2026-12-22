"""RESEARCH-COLLECT-PEERTUBE-1: the PeerTube search-index
keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the index URL (plain query value, fixed page
size of 50, newest-first sort parameter, no API key: no
credential is ever sent), the response parsing (title = the
video ``name`` with markup stripped and entities unescaped,
date = the calendar date of the video's ``publishedAt``
timestamp, text = the index's own ``truncatedDescription``
excerpt cleaned the same way — honestly empty when absent,
the full ``description`` is never briefed in its place;
URL = rebuilt ``https://<host>/videos/watch/<uuid>`` from
the served ``url`` field only when it matches the exact
watch shape; engagement = the ``views`` count the index
itself returns — the ``likes`` / ``dislikes`` / ``comments``
/ ``downloads`` fields are never presented as engagement;
videos the index flags ``nsfw`` are skipped; the response's
``account`` / ``channel`` fields are never read), the
client-side exact-window re-check, the newest-first sort
and the limit take, the limit cap of 50 (the shared cap),
loud failure on a malformed response, and the end-to-end
contract: collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_peertube,
                                     items_to_json,
                                     parse_peertube_items,
                                     peertube_search_url)

REF = date(2026, 12, 21)

UUID1 = "11111111-2222-3333-4444-555555555555"
UUID2 = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"
UUID3 = "01234567-89ab-cdef-0123-456789abcdef"


def _video(name, url, stamp, **extra):
    row = {"name": name, "url": url, "publishedAt": stamp,
           "views": 100, "likes": 999, "dislikes": 888,
           "comments": 777, "downloads": 666,
           "truncatedDescription": "A short excerpt.",
           "description": "A much longer full description "
                          "that is never briefed.",
           "embedUrl": "https://example.invalid/never-used",
           "account": {"name": "Never Read",
                       "displayName": "Never Read",
                       "url": "https://example.invalid/never-read"},
           "channel": {"name": "never-read",
                       "displayName": "Never Read",
                       "url": "https://example.invalid/never-read"}}
    row.update(extra)
    return row


RESPONSE = json.dumps({"total": 13, "data": [
    _video("Fresh &amp; Loud Video",
           f"https://videos.example.org/videos/watch/{UUID1}",
           "2026-12-20T03:57:00.123Z", views=60),
    _video("Older Video",
           f"https://tube.example.net/videos/watch/{UUID2}",
           "2026-11-22T10:00:00.000Z"),
    _video("No Stamp",
           f"https://videos.example.org/videos/watch/{UUID3}", None),
    _video("Partial Stamp",
           f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-12-20"),
    _video("Offset Stamp",
           f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-12-20T10:00:00.000+00:00"),
    _video("Bad Hour",
           f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-12-20T25:00:00.000Z"),
    _video("Stale Video",
           f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-09-01T08:00:00.000Z"),
    _video("Http Link", f"http://videos.example.org/videos/watch/{UUID3}",
           "2026-12-20T09:04:00.000Z"),
    _video("Bad Uuid", "https://videos.example.org/videos/watch/nope",
           "2026-12-20T09:04:00.000Z"),
    _video("Embed Path",
           f"https://videos.example.org/videos/embed/{UUID3}",
           "2026-12-20T09:04:00.000Z"),
    _video("", f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-12-20T09:04:00.000Z"),
    _video("Flagged Video",
           f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-12-19T08:00:00.000Z", nsfw=True),
    _video("No Views",
           f"https://videos.example.org/videos/watch/{UUID3}",
           "2026-12-18T08:00:00.000Z", views="many"),
    _video("Bool Views",
           f"https://videos.example.org/videos/watch/{UUID2}",
           "2026-12-17T08:00:00.000Z", views=True),
    _video("No Excerpt",
           f"https://videos.example.org/videos/watch/{UUID1}",
           "2026-12-16T08:00:00.000Z", truncatedDescription=None),
    "not a dict",
]})


class TestPeertubeSearchUrl(unittest.TestCase):
    def test_url_carries_query_page_and_sort(self):
        url = peertube_search_url("quantum resistance", reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "search.joinpeertube.org")
        self.assertEqual(parts.path, "/api/v1/search/videos")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["search"], ["quantum resistance"])
        self.assertEqual(params["count"], ["50"])
        self.assertEqual(params["sort"], ["-publishedAt"])
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("key", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            peertube_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            peertube_search_url("quantum", days=0, reference=REF)
        with self.assertRaises(ValueError):
            peertube_search_url("quantum", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            peertube_search_url("quantum", limit=51, reference=REF)


class TestParsePeertubeItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_peertube windows
        # it out. The nsfw-flagged row is skipped here.
        items = parse_peertube_items(RESPONSE)
        self.assertEqual(len(items), 6)
        first = items[0]
        self.assertEqual(first["source"], "PeerTube")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Fresh & Loud Video")
        self.assertEqual(first["text"], "A short excerpt.")
        self.assertEqual(
            first["url"],
            f"https://videos.example.org/videos/watch/{UUID1}")
        self.assertEqual(first["engagement"], 60)

    def test_malformed_view_count_is_honestly_zero(self):
        items = parse_peertube_items(RESPONSE)
        for title in ("No Views", "Bool Views"):
            rows = [i for i in items if i["title"] == title]
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["engagement"], 0)

    def test_missing_excerpt_is_honestly_empty(self):
        items = parse_peertube_items(RESPONSE)
        rows = [i for i in items if i["title"] == "No Excerpt"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["text"], "")

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_peertube_items("not json")
        with self.assertRaises(ValueError):
            parse_peertube_items(json.dumps({"data": "nope"}))
        with self.assertRaises(ValueError):
            parse_peertube_items(json.dumps(["no data key"]))


class TestCollectPeertube(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_peertube("quantum", days=30, reference=REF,
                                 limit=2, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["Fresh & Loud Video", "No Views"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive); limit=2 takes the freshest two.
        items = collect_peertube("quantum", days=30, reference=REF,
                                 limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-12-17",
                          "2026-12-16", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_peertube("quantum", days=0, reference=REF,
                             fetcher=boom)
        with self.assertRaises(ValueError):
            collect_peertube("quantum", limit=51, reference=REF,
                             fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_peertube("quantum", reference=REF,
                             fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_peertube("quantum", reference=REF,
                                 fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
