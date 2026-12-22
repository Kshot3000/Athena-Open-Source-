"""RESEARCH-COLLECT-GBIF-1: the GBIF collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (query, page size and
``year`` / ``month`` ranges spanning the window, assembled
from the validated window dates only; no API key: no credential
is ever sent), the response parsing (title = the record
``scientificName`` with whitespace normalised, date =
assembled only from the record's ``year`` / ``month`` /
``day`` fields when all three form a real calendar date —
the free-text ``eventDate`` is never parsed, so a record
carrying only an ``eventDate`` is skipped; text = the
record ``datasetTitle`` with whitespace normalised and
honestly empty when a record carries none, engagement
honestly 0; URL = the canonical occurrence page built
only from a validated positive-integer ``key``; rows with
no scientific name, a bad key shape, or a partial or
impossible date are skipped; ``recordedBy``,
``identifiedBy``, coordinate and locality fields are never
read), the client-side exact-window re-check, the
newest-first sort and the limit take, the limit cap of 50
(the shared cap), loud failure on a malformed or error
response (an error body holds no ``results`` list), and
the end-to-end contract: collected items load into the
brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_gbif, gbif_search_url,
                                     items_to_json, parse_gbif_items)

REF = date(2026, 12, 21)


def _row(key, name, year, month, day, **extra):
    row = {"key": key,
           "scientificName": name,
           "year": year, "month": month, "day": day,
           "eventDate": "never parsed",
           "datasetTitle": "  Linz   Occurrences  ",
           "recordedBy": "Never Read",
           "identifiedBy": "Never Read Either",
           "decimalLatitude": 48.3, "decimalLongitude": 14.3,
           "locality": "Never Read"}
    row.update(extra)
    return row


RESPONSE = json.dumps({"offset": 0, "limit": 50, "count": 9, "results": [
    _row(101, "Apis   mellifera Linnaeus, 1758", 2026, 12, 20),
    _row(102, "Apis mellifera", 2026, 11, 22),
    _row(103, "Apis mellifera", 2026, 9, 1),
    _row(104, "Apis mellifera", 2026, None, 20),
    _row(105, "Apis mellifera", 2026, 12, None),
    _row(106, "Apis mellifera", 2026, 2, 30),
    _row(107, "Apis mellifera", "2026", 12, 20),
    {**_row(108, "Apis mellifera", 2026, 12, 20), "key": "109"},
    _row(0, "Apis mellifera", 2026, 12, 20),
    _row(110, "   ", 2026, 12, 20),
    _row(111, "Bombus terrestris", 2026, 12, 18, datasetTitle=None),
    "not a dict",
    {"no_key": {}},
]})


class TestGbifSearchUrl(unittest.TestCase):
    def test_url_carries_query_size_and_window_years(self):
        url = gbif_search_url("apis mellifera", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.gbif.org")
        self.assertEqual(parts.path, "/v1/occurrence/search")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"q": ["apis mellifera"],
                                  "limit": ["50"],
                                  "year": ["2026,2026"],
                                  "month": ["11,12"]})
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_year_range_spans_window_years(self):
        # a window crossing a year boundary sends the
        # year range alone: a month range would be
        # meaningless across the boundary
        url = gbif_search_url("apis", days=400, reference=REF)
        params = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
        self.assertEqual(params["year"], ["2025,2026"])
        self.assertNotIn("month", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            gbif_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            gbif_search_url("apis", days=0, reference=REF)
        with self.assertRaises(ValueError):
            gbif_search_url("apis", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            gbif_search_url("apis", limit=51, reference=REF)


class TestParseGbifItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_gbif_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "GBIF")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Apis mellifera Linnaeus, 1758")
        self.assertEqual(first["text"], "Linz Occurrences")
        self.assertEqual(first["url"],
                         "https://www.gbif.org/occurrence/101")
        self.assertEqual(first["engagement"], 0)
        no_dataset = items[3]
        self.assertEqual(no_dataset["date"], "2026-12-18")
        self.assertEqual(no_dataset["text"], "")

    def test_malformed_and_error_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_gbif_items("not json")
        with self.assertRaises(ValueError):
            parse_gbif_items(json.dumps({"results": {}}))
        with self.assertRaises(ValueError):
            # an error body holds no results list
            parse_gbif_items(json.dumps({"error": "bad request"}))


class TestCollectGbif(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_gbif("apis", days=30, reference=REF,
                             limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://www.gbif.org/occurrence/101"])
        items = collect_gbif("apis", days=30, reference=REF,
                             limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_gbif("apis", days=0, reference=REF, fetcher=boom)
        with self.assertRaises(ValueError):
            collect_gbif("apis", limit=51, reference=REF, fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_gbif("apis", reference=REF,
                         fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_gbif("apis", reference=REF,
                             fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
