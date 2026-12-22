"""RESEARCH-COLLECT-GHSA-1: the GitHub Advisories collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (reviewed type, newest-first
published sort, ``published`` range spanning the window and
the page size, assembled from the validated window dates
only; the query itself is never sent — the endpoint offers
no text search — and no API key: no credential is ever
sent), the response parsing (title = the advisory
``summary`` with whitespace normalised, date = the calendar
date of ``published_at`` — a missing or partial timestamp
is skipped; text = the advisory ``description`` with
whitespace normalised and honestly empty when an advisory
carries none, engagement honestly 0; URL = the canonical
advisory page built only from a validated GHSA id; rows
that are withdrawn, not ``reviewed``, carry a malformed
GHSA id or have no summary are skipped; ``credits``,
``references`` and ``source_code_location`` fields are
never read), the client-side exact-window re-check, the
client-side query re-check (every query term must appear
among the summary/description tokens, because the endpoint
offers no text search), the newest-first sort and the
limit take, the limit cap of 50 (the shared cap), loud
failure on a malformed or error response (an error body is
a JSON object, not the documented list), and the
end-to-end contract: collected items load into the brief
engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_ghsa, ghsa_search_url,
                                     items_to_json, parse_ghsa_items)

REF = date(2026, 12, 21)


def _row(ghsa_id, summary, published, **extra):
    row = {"ghsa_id": ghsa_id,
           "cve_id": "CVE-2026-0001",
           "type": "reviewed",
           "summary": summary,
           "description": "  The athena   package allows a bypass.  ",
           "published_at": published,
           "withdrawn_at": None,
           "severity": "high",
           "html_url": "https://example.invalid/never-used",
           "credits": [{"user": {"login": "Never Read"}}],
           "references": ["https://example.invalid/never-read"],
           "source_code_location": "https://example.invalid/never"}
    row.update(extra)
    return row


RESPONSE = json.dumps([
    _row("GHSA-ab12-cd34-ef56", "Athena   package allows a bypass",
         "2026-12-20T10:00:00Z"),
    _row("GHSA-bc23-de45-fg67", "Athena package flaw",
         "2026-11-22T10:00:00Z", description=None),
    _row("GHSA-cd34-ef56-gh78", "Athena package old flaw",
         "2026-09-01T10:00:00Z"),
    _row("GHSA-de45-fg67-hi89", "Athena package withdrawn flaw",
         "2026-12-20T10:00:00Z",
         withdrawn_at="2026-12-21T00:00:00Z"),
    _row("GHSA-ef56-gh78-ij90", "Athena package unreviewed flaw",
         "2026-12-20T10:00:00Z", type="unreviewed"),
    _row("GHSA-XX", "Athena package bad id flaw",
         "2026-12-20T10:00:00Z"),
    _row("GHSA-fg67-hi89-jk01", "   ",
         "2026-12-20T10:00:00Z"),
    _row("GHSA-gh78-ij90-kl12", "Athena package partial date flaw",
         "2026-12"),
    _row("GHSA-hi89-jk01-lm23", "Unrelated library flaw",
         "2026-12-19T10:00:00Z",
         description="Nothing about the query here."),
    "not a dict",
    {"no_id": {}},
])


class TestGhsaSearchUrl(unittest.TestCase):
    def test_url_carries_type_sort_window_range_and_size(self):
        url = ghsa_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.github.com")
        self.assertEqual(parts.path, "/advisories")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"type": ["reviewed"],
                                  "sort": ["published"],
                                  "direction": ["desc"],
                                  "published": ["2026-11-22..2026-12-21"],
                                  "per_page": ["50"]})
        # the endpoint offers no text search: the query is
        # never sent, and no credential is ever sent
        self.assertNotIn("athena", parts.query)
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            ghsa_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            ghsa_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            ghsa_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            ghsa_search_url("athena", limit=51, reference=REF)


class TestParseGhsaItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_ghsa_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "GitHub Advisories")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Athena package allows a bypass")
        self.assertEqual(first["text"], "The athena package allows a bypass.")
        self.assertEqual(first["url"],
                         "https://github.com/advisories/GHSA-ab12-cd34-ef56")
        self.assertEqual(first["engagement"], 0)
        no_description = items[1]
        self.assertEqual(no_description["date"], "2026-11-22")
        self.assertEqual(no_description["text"], "")
        for item in items:
            self.assertNotIn("Never Read", item["title"] + item["text"])
            self.assertNotIn("example.invalid", item["url"])

    def test_malformed_and_error_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_ghsa_items("not json")
        with self.assertRaises(ValueError):
            # an error body is an object, not the documented list
            parse_ghsa_items(json.dumps({"message": "Bad Request"}))
        with self.assertRaises(ValueError):
            parse_ghsa_items(json.dumps({"results": []}))


class TestCollectGhsa(unittest.TestCase):
    def test_windows_rechecks_query_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_ghsa("athena", days=30, reference=REF,
                             limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://github.com/advisories/GHSA-ab12-cd34-ef56"])
        items = collect_ghsa("athena", days=30, reference=REF,
                             limit=50, fetcher=fetch)
        # the in-window rows that mention the query, newest
        # first; the unrelated in-window advisory is dropped
        # by the client-side query re-check
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-11-22"])

    def test_nonsense_query_collects_nothing(self):
        items = collect_ghsa("zzqxw", days=30, reference=REF,
                             fetcher=lambda url: RESPONSE)
        self.assertEqual(items, [])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_ghsa("athena", days=0, reference=REF, fetcher=boom)
        with self.assertRaises(ValueError):
            collect_ghsa("athena", limit=51, reference=REF, fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_ghsa("athena", reference=REF,
                         fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_ghsa("athena", reference=REF,
                             fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
