"""RESEARCH-COLLECT-MIXCLOUD-1: the Mixcloud cloudcast search
keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value, cloudcast
type, fixed page size of 50, no API key: no credential is ever
sent), the response parsing (title = the cloudcast ``name``
with markup stripped and entities unescaped, date = the
calendar date of the cloudcast's ``created_time`` timestamp,
text = honestly empty — the search response carries no
description field, URL = ``https://www.mixcloud.com`` + the
validated ``key`` path, built only from a key in the served
``/<username>/<slug>/`` shape — the served ``url`` field is
never trusted; engagement = the ``play_count`` the API itself
returns — the ``favorite_count`` / ``listener_count`` /
``repost_count`` fields are never presented as engagement;
the response's ``user`` / ``hosts`` / ``pictures`` fields are
never read), the client-side exact-window re-check, the
newest-first sort and the limit take, the limit cap of 50
(the shared cap), loud failure on a malformed response, and
the end-to-end contract: collected items load into the brief
engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_mixcloud,
                                     items_to_json,
                                     mixcloud_search_url,
                                     parse_mixcloud_items)

REF = date(2026, 12, 21)


def _show(name, key, stamp, **extra):
    row = {"name": name, "key": key, "created_time": stamp,
           "play_count": 100, "favorite_count": 999,
           "listener_count": 888, "repost_count": 777,
           "url": "https://example.invalid/never-trusted",
           "user": {"name": "Never Read",
                    "username": "never-read",
                    "url": "https://example.invalid/never-read"},
           "hosts": [{"name": "Never Read"}],
           "pictures": {"large": "https://example.invalid/x.jpg"}}
    row.update(extra)
    return row


RESPONSE = json.dumps({"paging": {"next": "https://example.invalid"},
                       "data": [
    _show("Fresh &amp; Loud Show", "/dj-fresh/fresh-show/",
          "2026-12-20T03:57:00Z", play_count=60),
    _show("Older Show", "/dj-old/older-show/",
          "2026-11-22T10:00:00Z"),
    _show("No Stamp", "/dj-x/no-stamp/", None),
    _show("Partial Stamp", "/dj-x/partial-stamp/", "2026-12-20"),
    _show("Offset Stamp", "/dj-x/offset-stamp/",
          "2026-12-20T10:00:00+00:00"),
    _show("Bad Hour", "/dj-x/bad-hour/", "2026-12-20T25:00:00Z"),
    _show("Stale Show", "/dj-stale/stale-show/",
          "2026-09-01T08:00:00Z"),
    _show("Bad Key", "no-slashes", "2026-12-20T09:04:00Z"),
    _show("Path Key", "/../evil/", "2026-12-20T09:04:00Z"),
    _show("", "/dj-x/no-name/", "2026-12-20T09:04:00Z"),
    _show("No Plays", "/dj-quiet/no-plays/",
          "2026-12-18T08:00:00Z", play_count="many"),
    _show("Bool Plays", "/dj-bool/bool-plays/",
          "2026-12-17T08:00:00Z", play_count=True),
    "not a dict",
]})


class TestMixcloudSearchUrl(unittest.TestCase):
    def test_url_carries_query_type_and_fixed_page(self):
        url = mixcloud_search_url("deep house", reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.mixcloud.com")
        self.assertEqual(parts.path, "/search/")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["deep house"])
        self.assertEqual(params["type"], ["cloudcast"])
        self.assertEqual(params["limit"], ["50"])
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("key", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            mixcloud_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            mixcloud_search_url("house", days=0, reference=REF)
        with self.assertRaises(ValueError):
            mixcloud_search_url("house", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            mixcloud_search_url("house", limit=51, reference=REF)


class TestParseMixcloudItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_mixcloud windows
        # it out.
        items = parse_mixcloud_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "Mixcloud")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Fresh & Loud Show")
        self.assertEqual(first["text"], "")
        self.assertEqual(first["url"],
                         "https://www.mixcloud.com/dj-fresh/fresh-show/")
        self.assertEqual(first["engagement"], 60)

    def test_malformed_play_count_is_honestly_zero(self):
        items = parse_mixcloud_items(RESPONSE)
        for title in ("No Plays", "Bool Plays"):
            rows = [i for i in items if i["title"] == title]
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["engagement"], 0)

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_mixcloud_items("not json")
        with self.assertRaises(ValueError):
            parse_mixcloud_items(json.dumps({"data": "nope"}))
        with self.assertRaises(ValueError):
            parse_mixcloud_items(json.dumps(["no data key"]))


class TestCollectMixcloud(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_mixcloud("house", days=30, reference=REF,
                                 limit=2, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["Fresh & Loud Show", "No Plays"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive); limit=2 takes the freshest two.
        items = collect_mixcloud("house", days=30, reference=REF,
                                 limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-12-17",
                          "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_mixcloud("house", days=0, reference=REF,
                             fetcher=boom)
        with self.assertRaises(ValueError):
            collect_mixcloud("house", limit=51, reference=REF,
                             fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_mixcloud("house", reference=REF,
                             fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_mixcloud("house", reference=REF,
                                 fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
