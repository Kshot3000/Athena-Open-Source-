"""RESEARCH-COLLECT-GOVUK-1: the GOV.UK keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value, fixed page size
of 50, ``order=-public_timestamp``, no API key: no credential is
ever sent), the response parsing (title, date = the result's
``public_timestamp``, text = the description or honestly empty,
URL = ``https://www.gov.uk`` + the result's own ``link``, engagement
honestly 0 because the response returns no engagement metric —
``es_score`` is a relevance score, never presented as one; the
response's ``organisations`` / ``expanded_organisations`` /
``topical_events`` / ``world_locations`` fields are never read),
the client-side exact-window re-check, the newest-first sort and
the limit take, the limit cap of 50 (the shared cap), loud
failure on a malformed response, and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_govuk,
                                     govuk_search_url,
                                     items_to_json,
                                     parse_govuk_items)

REF = date(2026, 12, 21)


def _result(title, stamp, link, **extra):
    row = {"title": title, "public_timestamp": stamp, "link": link,
           "description": "A government page.",
           "organisations": [{"title": "Never Read Department"}],
           "expanded_organisations": [{"title": "Never Read Department"}],
           "topical_events": [], "world_locations": []}
    row.update(extra)
    return row


RESPONSE = json.dumps({"total": 12, "results": [
    _result("Fresh guidance", "2026-12-20T10:00:00Z",
            "/guidance/fresh"),
    _result("Older page", "2026-11-22T09:00:00Z",
            "/guidance/older"),
    _result("No description", "2026-12-19T08:00:00Z",
            "/guidance/no-desc", description=None),
    _result("No stamp", None, "/guidance/no-stamp"),
    _result("Partial stamp", "2026-12", "/guidance/partial"),
    _result("Stale page", "2026-09-01T08:00:00Z",
            "/guidance/stale"),
    _result("Absolute link", "2026-12-20T10:00:00Z",
            "https://example.test/evil"),
    _result("Protocol-relative link", "2026-12-20T10:00:00Z",
            "//example.test/evil"),
    _result("", "2026-12-20T10:00:00Z", "/guidance/no-title"),
    "not a dict",
]})


class TestGovukSearchUrl(unittest.TestCase):
    def test_url_carries_query_fixed_page_and_sort(self):
        url = govuk_search_url("climate change", reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "www.gov.uk")
        self.assertEqual(parts.path, "/api/search.json")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["climate change"])
        self.assertEqual(params["count"], ["50"])
        self.assertEqual(params["order"], ["-public_timestamp"])
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("key", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            govuk_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            govuk_search_url("climate", days=0, reference=REF)
        with self.assertRaises(ValueError):
            govuk_search_url("climate", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            govuk_search_url("climate", limit=51, reference=REF)


class TestParseGovukItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_govuk windows it out.
        items = parse_govuk_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "GOV.UK")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Fresh guidance")
        self.assertEqual(first["text"], "A government page.")
        self.assertEqual(first["url"],
                         "https://www.gov.uk/guidance/fresh")
        self.assertEqual(first["engagement"], 0)

    def test_missing_description_is_honestly_empty(self):
        items = parse_govuk_items(RESPONSE)
        nod = [i for i in items if i["title"] == "No description"]
        self.assertEqual(len(nod), 1)
        self.assertEqual(nod[0]["text"], "")

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_govuk_items("not json")
        with self.assertRaises(ValueError):
            parse_govuk_items(json.dumps({"results": "nope"}))
        with self.assertRaises(ValueError):
            parse_govuk_items(json.dumps(["no results key"]))


class TestCollectGovuk(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_govuk("climate", days=30, reference=REF,
                              limit=2, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["Fresh guidance", "No description"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive); limit=2 takes the freshest two.
        items = collect_govuk("climate", days=30, reference=REF,
                              limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-19", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_govuk("climate", days=0, reference=REF,
                          fetcher=boom)
        with self.assertRaises(ValueError):
            collect_govuk("climate", limit=51, reference=REF,
                          fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_govuk("climate", reference=REF,
                          fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_govuk("climate", reference=REF,
                              fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
