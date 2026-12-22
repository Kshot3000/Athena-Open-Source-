"""RESEARCH-COLLECT-OPENLIBRARY-1: the Open Library collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (query, the served-fields
list and the page size only; no window parameter is trusted
or sent, no API key: no credential is ever sent), the
response parsing (title = the served ``title`` with
whitespace normalised, date = the LATEST ``publish_date``
entry that parses as an exact full calendar date — the
most recent dated edition; year-only and month-only entries
are partial and never used, and a work with no full-date
entry is skipped; text = the served ``author_name`` list
joined, honestly empty when a work carries none; URL = the
canonical work page built only from a validated
``/works/OL<digits>W`` key; engagement = the served
``edition_count``, honestly 0 when missing or malformed;
isbn and every other served field are never read), the
client-side exact-window re-check, the newest-first sort
and the limit take, the limit cap of 50 (the shared cap),
loud failure on a malformed or error response (an error
body holds no ``docs`` list), and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_openlibrary,
                                     items_to_json,
                                     openlibrary_search_url,
                                     parse_openlibrary_items)

REF = date(2026, 12, 21)


def _doc(key, title, dates, **extra):
    doc = {"key": key,
           "title": title,
           "author_name": ["  Jane   Doe ", "John Roe"],
           "publish_date": dates,
           "edition_count": 3,
           "isbn": ["9780000000000"],
           "subject": ["Never Read"]}
    doc.update(extra)
    return doc


RESPONSE = json.dumps({"numFound": 9, "start": 0, "docs": [
    _doc("/works/OL100W", "  Quantum   Resistance ",
         ["2013", "May 20, 2015", "December 20, 2026"]),
    _doc("/works/OL101W", "Slash Dated",
         ["11/22/2026"]),
    _doc("/works/OL102W", "Short Month",
         ["Sep 1, 2026"]),
    _doc("/works/OL103W", "Year Only",
         ["2026"]),
    _doc("/works/OL104W", "Month Only",
         ["December 2026"]),
    _doc("/works/OL105W", "No Dates", []),
    _doc("/works/OL106", "Key Missing W Suffix",
         ["December 20, 2026"]),
    _doc("https://example.invalid/OL107W", "Served URL Key",
         ["December 20, 2026"]),
    _doc("/works/OL108W", "   ",
         ["December 20, 2026"]),
    _doc("/works/OL109W", "No Authors",
         ["December 18, 2026"], author_name=None,
         edition_count="many"),
    _doc("/works/OL110W", "Iso Dated",
         ["2026-12-19"]),
    "not a dict",
]})


class TestOpenLibrarySearchUrl(unittest.TestCase):
    def test_url_carries_query_fields_and_limit(self):
        url = openlibrary_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "openlibrary.org")
        self.assertEqual(parts.path, "/search.json")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["athena"])
        self.assertEqual(params["limit"], ["50"])
        self.assertEqual(
            params["fields"],
            ["key,title,author_name,publish_date,edition_count"])
        # exactly these parameters: no credential is ever sent
        self.assertEqual(sorted(params), ["fields", "limit", "q"])

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            openlibrary_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            openlibrary_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            openlibrary_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            openlibrary_search_url("athena", limit=51, reference=REF)


class TestParseOpenLibraryItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_openlibrary_items(RESPONSE)
        self.assertEqual([i["title"] for i in items],
                         ["Quantum Resistance", "Slash Dated",
                          "Short Month", "No Authors", "Iso Dated"])
        first = items[0]
        self.assertEqual(first["source"], "Open Library")
        # the latest FULL date wins; the year-only and
        # month-only entries on other rows never date an item
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["text"], "Jane Doe, John Roe")
        self.assertEqual(first["url"],
                         "https://openlibrary.org/works/OL100W")
        self.assertEqual(first["engagement"], 3)
        slash = items[1]
        self.assertEqual(slash["date"], "2026-11-22")
        no_authors = items[3]
        self.assertEqual(no_authors["text"], "")
        self.assertEqual(no_authors["engagement"], 0)

    def test_malformed_and_error_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_openlibrary_items("not json")
        with self.assertRaises(ValueError):
            parse_openlibrary_items(json.dumps({"docs": {}}))
        with self.assertRaises(ValueError):
            # an error body holds no docs list
            parse_openlibrary_items(json.dumps({"error": "boom"}))


class TestCollectOpenLibrary(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_openlibrary("athena", days=30, reference=REF,
                                    limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://openlibrary.org/works/OL100W"])
        items = collect_openlibrary("athena", days=30, reference=REF,
                                    limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-19",
                          "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_openlibrary("athena", days=0, reference=REF,
                                fetcher=boom)
        with self.assertRaises(ValueError):
            collect_openlibrary("athena", limit=51, reference=REF,
                                fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_openlibrary("athena", reference=REF,
                                fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_openlibrary("athena", reference=REF,
                                    fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
