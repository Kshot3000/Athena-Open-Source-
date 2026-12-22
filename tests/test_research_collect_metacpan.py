"""RESEARCH-COLLECT-METACPAN-1: the MetaCPAN collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (query and page size only;
no window parameter is trusted or sent, no API key: no
credential is ever sent), the response parsing (title =
the release ``name`` with whitespace normalised, date =
the release ``date`` timestamp's calendar date, text =
the release ``abstract`` with whitespace normalised and
honestly empty when a release carries none, engagement
honestly 0 — the release search response carries no
download count; the server does not honour the query
(fuzzy token matching — a nonsense query returns fuzzy
junk), so collect re-checks every query term against the
release name/abstract tokens client-side and a nonsense
collect briefs nothing (issue #107); URL = the canonical release page built
only from a validated author id and release name; rows
with a missing or malformed timestamp, no name, or a bad
author/name shape are skipped; author metadata,
dependency, provides, checksum and stat fields are never
read), the client-side exact-window re-check, the
newest-first sort and the limit take, the limit cap of
50 (the shared cap), loud failure on a malformed or
error response (an error body holds no ``hits.hits``
list), and the end-to-end contract: collected items load
into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_metacpan,
                                     items_to_json,
                                     metacpan_search_url,
                                     parse_metacpan_items)

REF = date(2026, 12, 21)


def _hit(name, stamp, **source_extra):
    src = {"name": name,
           "date": stamp,
           "abstract": "  A   toolkit.  ",
           "author": "OCTO",
           "distribution": "Athena-Tools",
           "version": "1.23",
           "download_url": "https://example.invalid/never-used",
           "metadata": {"author": ["Never Read <x@example.invalid>"]},
           "checksum_sha256": "deadbeef",
           "stat": {"size": 12345}}
    src.update(source_extra)
    return {"_id": "abc42", "_score": 12.5, "_source": src}


RESPONSE = json.dumps({"took": 5, "hits": {"total": 9, "hits": [
    _hit("Athena-Tools-1.23", "2026-12-20T10:00:00"),
    _hit("Athena-Tools-1.22", "2026-11-22T09:00:00"),
    _hit("Athena-Tools-1.21", "2026-09-01T09:00:00Z"),
    _hit("Athena-Tools-1.20", None),
    _hit("Athena-Tools-1.19", "not a timestamp"),
    _hit("Bad Name-1.0", "2026-12-20T10:00:00"),
    _hit("Athena-Tools-1.18", "2026-12-20T10:00:00",
         author="bad author!"),
    _hit("Athena-Tools-1.17", "2026-12-20T10:00:00",
         author="octo@example.invalid"),
    _hit("   ", "2026-12-20T10:00:00"),
    _hit("Athena-Tools-1.16", "2026-12-18T10:00:00",
         abstract=None),
    _hit("Lingua-Numbers-0.44", "2026-12-19T10:00:00",
         abstract="Number words in many languages."),
    "not a dict",
    {"_source": "not a dict"},
    {"no_source": {}},
]}})


class TestMetacpanSearchUrl(unittest.TestCase):
    def test_url_carries_query_and_size(self):
        url = metacpan_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "fastapi.metacpan.org")
        self.assertEqual(parts.path, "/v1/release/_search")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"q": ["athena"],
                                  "size": ["50"]})
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            metacpan_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            metacpan_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            metacpan_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            metacpan_search_url("athena", limit=51, reference=REF)


class TestParseMetacpanItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_metacpan_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "MetaCPAN")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Athena-Tools-1.23")
        self.assertEqual(first["text"], "A toolkit.")
        self.assertEqual(first["url"],
                         "https://metacpan.org/release/OCTO/Athena-Tools-1.23")
        self.assertEqual(first["engagement"], 0)
        no_abstract = items[3]
        self.assertEqual(no_abstract["date"], "2026-12-18")
        self.assertEqual(no_abstract["text"], "")

    def test_malformed_and_error_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_metacpan_items("not json")
        with self.assertRaises(ValueError):
            parse_metacpan_items(json.dumps({"hits": []}))
        with self.assertRaises(ValueError):
            # an error body holds no hits.hits list
            parse_metacpan_items(json.dumps({"message": "[Param] ** error"}))


class TestCollectMetacpan(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_metacpan("athena", days=30, reference=REF,
                                 limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://metacpan.org/release/OCTO/Athena-Tools-1.23"])
        items = collect_metacpan("athena", days=30, reference=REF,
                                 limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_query_terms_rechecked_client_side(self):
        # the server fuzzy-matches: the in-window Lingua
        # row carries no query term and is never briefed
        items = collect_metacpan("athena", days=30, reference=REF,
                                 limit=50, fetcher=lambda url: RESPONSE)
        self.assertFalse(any("Lingua" in i["title"] for i in items))
        # a nonsense query briefs nothing, however fuzzy
        # the server's response is
        items = collect_metacpan("zzxqwv nonexistentthing",
                                 days=30, reference=REF,
                                 fetcher=lambda url: RESPONSE)
        self.assertEqual(items, [])
        # every term must appear: 'toolkit' is only in the
        # abstracts of the Athena-Tools rows
        items = collect_metacpan("athena toolkit", days=30,
                                 reference=REF, limit=50,
                                 fetcher=lambda url: RESPONSE)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_metacpan("athena", days=0, reference=REF,
                             fetcher=boom)
        with self.assertRaises(ValueError):
            collect_metacpan("athena", limit=51, reference=REF,
                             fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_metacpan("athena", reference=REF,
                             fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_metacpan("athena", reference=REF,
                                 fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
