"""RESEARCH-COLLECT-DAILYMED-1: the DailyMed collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (the whitespace-normalised
query carried as ``drug_name`` — the endpoint's documented
drug-name search — and the page size; no date-range
parameter exists server-side, so no window rides in the
URL, and no API key: no credential is ever sent), the
response parsing (title = the label ``title`` with
whitespace normalised, date = the exact day-precision
``published_date`` — a missing or unparseable date is
skipped; text honestly empty, engagement honestly 0, the
``spl_version`` revision count never claimed as
engagement; URL = the canonical label page built only
from a validated canonical UUID ``setid``; rows with a
malformed setid or no title are skipped; the served
``current_url`` / ``next_page_url`` metadata fields are
never read), the client-side exact-window re-check, the
client-side query re-check (every query term must appear
as a whole token of the label title, because the server's
name search is substring-based), the newest-first sort
and the limit take, the limit cap of 50 (the shared cap),
loud failure on a malformed response (a body with no
``data`` list fails), and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_dailymed,
                                     dailymed_search_url,
                                     items_to_json,
                                     parse_dailymed_items)

REF = date(2026, 12, 21)

SETID_A = "04805d9c-d959-4870-a185-48b58a880880"
SETID_B = "111a4f6a-c3e4-43e2-8f0e-8c72f71cddb2"
SETID_OLD = "17009501-674d-c839-e063-6294a90a59fa"
SETID_RECENT = "22222222-3333-4444-5555-666666666666"


def _record(setid, title, published, **extra):
    record = {"spl_version": 3,
              "published_date": published,
              "title": title,
              "setid": setid}
    record.update(extra)
    return record


RESPONSE = json.dumps({
    "data": [
        _record(SETID_A,
                "ASPIRIN  TABLET, COATED [EXAMPLE LABS]",
                "Dec 20, 2026"),
        _record(SETID_B,
                "ASPIRIN AND CAFFEINE TABLET [OTHER LABS]",
                "Nov 22, 2026"),
        _record(SETID_OLD,
                "ASPIRIN TABLET, CHEWABLE [OLD LABS]",
                "Sep 01, 2026"),
        _record("not-a-uuid",
                "ASPIRIN TABLET [BAD ID LABS]",
                "Dec 20, 2026"),
        _record("AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE",
                "ASPIRIN TABLET [UPPERCASE ID LABS]",
                "Dec 20, 2026"),
        _record(SETID_RECENT, "   ", "Dec 19, 2026"),
        _record(SETID_RECENT,
                "ASPIRIN TABLET [NO DATE LABS]", None),
        _record(SETID_RECENT,
                "ASPIRIN TABLET [MONTH DATE LABS]", "Dec 2026"),
        _record(SETID_RECENT,
                "IBUPROFEN TABLET [UNRELATED LABS]",
                "Dec 19, 2026"),
        "not a dict",
    ],
    "metadata": {"total_elements": 10,
                 "current_url": "https://example.invalid/never-used",
                 "next_page_url": "https://example.invalid/never-read"}})


class TestDailymedSearchUrl(unittest.TestCase):
    def test_url_carries_query_and_size_only(self):
        url = dailymed_search_url("  aspirin  extra ", days=30,
                                  reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "dailymed.nlm.nih.gov")
        self.assertEqual(parts.path,
                         "/dailymed/services/v2/spls.json")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"drug_name": ["aspirin extra"],
                                  "pagesize": ["50"]})
        # no credential is ever sent
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            dailymed_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            dailymed_search_url("aspirin", days=0, reference=REF)
        with self.assertRaises(ValueError):
            dailymed_search_url("aspirin", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            dailymed_search_url("aspirin", limit=51, reference=REF)


class TestParseDailymedItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_dailymed_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "DailyMed")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"],
                         "ASPIRIN TABLET, COATED [EXAMPLE LABS]")
        self.assertEqual(first["text"], "")
        self.assertEqual(
            first["url"],
            "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm"
            "?setid=" + SETID_A)
        self.assertEqual(first["engagement"], 0)
        for item in items:
            self.assertNotIn("example.invalid", item["url"])

    def test_malformed_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_dailymed_items("not json")
        with self.assertRaises(ValueError):
            parse_dailymed_items(json.dumps({"error": "nope"}))
        with self.assertRaises(ValueError):
            parse_dailymed_items(json.dumps({"data": {}}))
        with self.assertRaises(ValueError):
            parse_dailymed_items(json.dumps([{"data": []}]))


class TestCollectDailymed(unittest.TestCase):
    def test_windows_rechecks_query_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_dailymed("aspirin", days=30, reference=REF,
                                 limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual(
            [i["url"] for i in items],
            ["https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm"
             "?setid=" + SETID_A])
        items = collect_dailymed("aspirin", days=30, reference=REF,
                                 limit=50, fetcher=fetch)
        # the in-window rows that carry the query as a title
        # token, newest first; the unrelated in-window label
        # is dropped by the client-side query re-check
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-11-22"])

    def test_substring_only_match_is_not_briefed(self):
        # the server name search is substring-based; a term
        # that is only a substring of a title token (never a
        # whole token) must not brief
        items = collect_dailymed("spirin", days=30, reference=REF,
                                 fetcher=lambda url: RESPONSE)
        self.assertEqual(items, [])

    def test_nonsense_query_collects_nothing(self):
        items = collect_dailymed("zzqxw", days=30, reference=REF,
                                 fetcher=lambda url: RESPONSE)
        self.assertEqual(items, [])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_dailymed("aspirin", days=0, reference=REF,
                             fetcher=boom)
        with self.assertRaises(ValueError):
            collect_dailymed("aspirin", limit=51, reference=REF,
                             fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_dailymed("aspirin", reference=REF,
                             fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_dailymed("aspirin", reference=REF,
                                 fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
