"""RESEARCH-COLLECT-HEX-1: the Hex.pm package-search
keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (plain query value, no API
key: no credential is ever sent), the response parsing
(title = the package ``name``, date = the calendar date of
the package's ``updated_at`` timestamp, text = the package
``meta`` description whitespace-normalised — honestly
empty when absent, the API's own ``url`` / release /
config fields are never briefed; URL = rebuilt
``https://hex.pm/packages/<name>`` only when the served
``html_url`` matches it exactly; engagement = the
``downloads.all`` count the API itself returns — the
``downloads.day`` / ``week`` / ``recent`` fields are never
presented as engagement; the response's ``releases`` /
``configs`` / ``maintainers`` fields are never read), the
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
from athena.research_collect import (collect_hex, items_to_json,
                                     parse_hex_items,
                                     hex_search_url)

REF = date(2026, 12, 21)


def _pkg(name, updated_at, **extra):
    row = {"name": name,
           "html_url": f"https://hex.pm/packages/{name}",
           "url": "https://hex.pm/api/packages/never-used",
           "inserted_at": "2020-01-01T00:00:00.000000Z",
           "updated_at": updated_at,
           "meta": {"description": "A package.\nWith a second line.",
                    "maintainers": [{"name": "Never Read"}]},
           "downloads": {"all": 100, "day": 999, "week": 888,
                         "recent": 777},
           "releases": [{"version": "1.0.0",
                         "url": "https://example.invalid/never-used"}],
           "configs": {"mix.exs": "never-briefed"}}
    row.update(extra)
    return row


RESPONSE = json.dumps([
    _pkg("fresh_pkg", "2026-12-20T03:57:00.123456Z",
         downloads={"all": 60, "day": 999, "week": 888,
                    "recent": 777}),
    _pkg("boundary_pkg", "2026-11-22T10:00:00.000000Z"),
    _pkg("stale_pkg", "2026-09-01T08:00:00.000000Z"),
    _pkg("no_stamp_pkg", None),
    _pkg("partial_pkg", "2026-12-20"),
    _pkg("offset_pkg", "2026-12-20T10:00:00.000000+00:00"),
    _pkg("bad_hour_pkg", "2026-12-20T25:00:00.000000Z"),
    _pkg("Bad-Name!", "2026-12-20T09:04:00.000000Z"),
    _pkg("wrong_link_pkg", "2026-12-20T09:04:00.000000Z",
         html_url="https://example.invalid/packages/wrong_link_pkg"),
    _pkg("", "2026-12-20T09:04:00.000000Z"),
    _pkg("future_pkg", "2026-12-22T09:04:00.000000Z"),
    _pkg("no_downloads_pkg", "2026-12-18T08:00:00.000000Z",
         downloads=None),
    _pkg("bool_downloads_pkg", "2026-12-17T08:00:00.000000Z",
         downloads={"all": True}),
    _pkg("no_meta_pkg", "2026-12-16T08:00:00.000000Z", meta=None),
    "not a dict",
])


class TestHexSearchUrl(unittest.TestCase):
    def test_url_carries_query_and_no_key(self):
        url = hex_search_url("quantum resistance", reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "hex.pm")
        self.assertEqual(parts.path, "/api/packages")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["search"], ["quantum resistance"])
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("key", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            hex_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            hex_search_url("quantum", days=0, reference=REF)
        with self.assertRaises(ValueError):
            hex_search_url("quantum", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            hex_search_url("quantum", limit=51, reference=REF)


class TestParseHexItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row and
        # the future 2026-12-22 row are well-formed items here
        # and collect_hex windows both out.
        items = parse_hex_items(RESPONSE)
        self.assertEqual(len(items), 7)
        first = items[0]
        self.assertEqual(first["source"], "Hex.pm")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "fresh_pkg")
        self.assertEqual(first["text"],
                         "A package. With a second line.")
        self.assertEqual(first["url"],
                         "https://hex.pm/packages/fresh_pkg")
        self.assertEqual(first["engagement"], 60)

    def test_malformed_download_count_is_honestly_zero(self):
        items = parse_hex_items(RESPONSE)
        for title in ("no_downloads_pkg", "bool_downloads_pkg"):
            rows = [i for i in items if i["title"] == title]
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]["engagement"], 0)

    def test_missing_meta_is_honestly_empty(self):
        items = parse_hex_items(RESPONSE)
        rows = [i for i in items if i["title"] == "no_meta_pkg"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["text"], "")

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_hex_items("not json")
        with self.assertRaises(ValueError):
            parse_hex_items(json.dumps({"data": "nope"}))
        with self.assertRaises(ValueError):
            parse_hex_items(json.dumps("just a string"))


class TestCollectHex(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_hex("quantum", days=30, reference=REF,
                            limit=2, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["fresh_pkg", "no_downloads_pkg"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive); limit=2 takes the freshest
        # two.
        items = collect_hex("quantum", days=30, reference=REF,
                            limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-12-17",
                          "2026-12-16", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_hex("quantum", days=0, reference=REF, fetcher=boom)
        with self.assertRaises(ValueError):
            collect_hex("quantum", limit=51, reference=REF, fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_hex("quantum", reference=REF,
                        fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_hex("quantum", reference=REF,
                            fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
