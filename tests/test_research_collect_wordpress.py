"""RESEARCH-COLLECT-WORDPRESS-1: the WordPress plugin directory
keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value, fixed page size
of 50, first page only, no API key: no credential is ever sent),
the response parsing (title = the plugin ``name``, date = the
calendar date of the plugin's ``last_updated`` timestamp, text =
the ``short_description`` with markup stripped and entities
unescaped — honestly empty when a plugin carries none, URL =
``https://wordpress.org/plugins/<slug>/`` built only from a
validated slug, engagement = the all-time ``downloaded`` count
the API itself returns — the ``rating`` fields are never
presented as engagement; the response's ``author`` /
``author_profile`` / ``homepage`` / ``donate_link`` /
``download_link`` fields are never read), the client-side
exact-window re-check, the newest-first sort and the limit
take, the limit cap of 50 (the shared cap), loud failure on a
malformed response, and the end-to-end contract: collected
items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_wordpress,
                                     items_to_json,
                                     parse_wordpress_items,
                                     wordpress_search_url)

REF = date(2026, 12, 21)


def _plugin(name, slug, stamp, **extra):
    row = {"name": name, "slug": slug, "last_updated": stamp,
           "short_description": "A plugin.",
           "downloaded": 100,
           "author": "Never Read",
           "author_profile": "https://example.invalid/never-read",
           "homepage": "https://example.invalid/never-read",
           "donate_link": "https://example.invalid/never-read",
           "download_link": "https://example.invalid/never-read.zip"}
    row.update(extra)
    return row


RESPONSE = json.dumps({"info": {"page": 1, "pages": 9,
                                "results": 4321}, "plugins": [
    _plugin("Fresh &amp; Fast Cache", "fresh-cache",
            "2026-12-20 9:04pm GMT",
            short_description="Speed &amp; <b>security</b> for all."),
    _plugin("Older Plugin", "older-plugin",
            "2026-11-22 8:17am GMT"),
    _plugin("No Description", "no-desc",
            "2026-12-19 8:00am GMT", short_description=None),
    _plugin("No Stamp", "no-stamp", None),
    _plugin("Partial Stamp", "partial-stamp", "2026-12-20"),
    _plugin("ISO Stamp", "iso-stamp", "2026-12-20T10:00:00Z"),
    _plugin("Bad Hour", "bad-hour", "2026-12-20 25:04pm GMT"),
    _plugin("Stale Plugin", "stale-plugin",
            "2026-09-01 8:00am GMT"),
    _plugin("Bad Slug", "Bad Slug!", "2026-12-20 9:04pm GMT"),
    _plugin("Path Slug", "../evil", "2026-12-20 9:04pm GMT"),
    _plugin("", "no-name", "2026-12-20 9:04pm GMT"),
    _plugin("No Downloads", "no-downloads",
            "2026-12-18 8:00am GMT", downloaded="many"),
    "not a dict",
]})


class TestWordpressSearchUrl(unittest.TestCase):
    def test_url_carries_query_fixed_page_and_first_page(self):
        url = wordpress_search_url("site cache", reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.wordpress.org")
        self.assertEqual(parts.path, "/plugins/info/1.2/")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["action"], ["query_plugins"])
        self.assertEqual(params["request[search]"], ["site cache"])
        self.assertEqual(params["request[per_page]"], ["50"])
        self.assertEqual(params["request[page]"], ["1"])
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("key", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            wordpress_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            wordpress_search_url("cache", days=0, reference=REF)
        with self.assertRaises(ValueError):
            wordpress_search_url("cache", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            wordpress_search_url("cache", limit=51, reference=REF)


class TestParseWordpressItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_wordpress windows
        # it out.
        items = parse_wordpress_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "WordPress Plugins")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Fresh & Fast Cache")
        self.assertEqual(first["text"], "Speed & security for all.")
        self.assertEqual(first["url"],
                         "https://wordpress.org/plugins/fresh-cache/")
        self.assertEqual(first["engagement"], 100)

    def test_missing_description_is_honestly_empty(self):
        items = parse_wordpress_items(RESPONSE)
        nod = [i for i in items if i["title"] == "No Description"]
        self.assertEqual(len(nod), 1)
        self.assertEqual(nod[0]["text"], "")

    def test_malformed_download_count_is_honestly_zero(self):
        items = parse_wordpress_items(RESPONSE)
        nod = [i for i in items if i["title"] == "No Downloads"]
        self.assertEqual(len(nod), 1)
        self.assertEqual(nod[0]["engagement"], 0)

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_wordpress_items("not json")
        with self.assertRaises(ValueError):
            parse_wordpress_items(json.dumps({"plugins": "nope"}))
        with self.assertRaises(ValueError):
            parse_wordpress_items(json.dumps(["no plugins key"]))


class TestCollectWordpress(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_wordpress("cache", days=30, reference=REF,
                                  limit=2, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["Fresh & Fast Cache", "No Description"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive); limit=2 takes the freshest two.
        items = collect_wordpress("cache", days=30, reference=REF,
                                  limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-19", "2026-12-18",
                          "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_wordpress("cache", days=0, reference=REF,
                              fetcher=boom)
        with self.assertRaises(ValueError):
            collect_wordpress("cache", limit=51, reference=REF,
                              fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_wordpress("cache", reference=REF,
                              fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_wordpress("cache", reference=REF,
                                  fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
