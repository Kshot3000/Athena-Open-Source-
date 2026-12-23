"""RESEARCH-COLLECT-GDELT-1: the GDELT news collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (the whitespace-normalised
query, the explicit ``startdatetime``/``enddatetime``
window built from the reference date, ``mode=ArtList``,
``format=json``, ``sort=DateDesc`` and ``maxrecords`` at
the shared cap; no API key: no credential is ever sent),
the response parsing (title = the article ``title`` with
markup stripped and entities unescaped; date = the
calendar date of the ``seendate`` timestamp — a missing
or misshapen timestamp is skipped; text honestly empty
because ArtList carries no snippet; engagement honestly
0 because the Doc API returns no engagement metric; URL
= the served ``url`` only when it parses as http(s) with
a dotted host; the response's ``url_mobile``,
``socialimage``, ``domain``, ``language`` and
``sourcecountry`` fields are never read — the fixture
carries a sentinel value in one and no item may contain
it), loud failure on GDELT's plain-text rate notice and
on any other malformed response, the client-side
exact-window re-check, the newest-first sort and the
limit take, the limit cap of 50 (the shared cap), and
the end-to-end contract: collected items load into the
brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_gdelt,
                                     gdelt_search_url,
                                     items_to_json,
                                     parse_gdelt_items)

REF = date(2026, 12, 22)


def _article(title, seen, **extra):
    article = {"title": title, "seendate": seen,
               # sentinel field the parser must never read:
               # the serving domain name
               "domain": "NEVER-READ-DOMAIN.invalid",
               "url_mobile": "https://example.invalid/never-used"}
    article.update(extra)
    return article


RESPONSE = json.dumps({"articles": [
    _article("  Quantum   leap &amp; <b>bounds</b> ",
             "20261222T011500Z",
             url="https://news.example.com/quantum-leap"),
    _article("Window edge story", "20261123T000000Z",
             url="https://news.example.com/window-edge"),
    _article("Out of window story", "20261122T235959Z",
             url="https://news.example.com/too-old"),
    _article("", "20261222T011500Z",
             url="https://news.example.com/no-title"),
    _article("Misshapen date", "2026-12-22",
             url="https://news.example.com/bad-date"),
    _article("No date", None,
             url="https://news.example.com/no-date"),
    _article("Bad scheme", "20261222T011500Z",
             url="ftp://news.example.com/bad-scheme"),
    _article("No dotted host", "20261222T011500Z",
             url="https://localhost/no-host"),
    "not a dict",
]})

RATE_NOTICE = ("Please limit requests to one every 5 seconds "
               "or contact us for larger queries.")


class TestGdeltSearchUrl(unittest.TestCase):
    def test_url_carries_query_window_and_no_key(self):
        url = gdelt_search_url("  quantum   computing ",
                               days=7, reference=REF)
        parsed = urllib.parse.urlparse(url)
        params = urllib.parse.parse_qs(parsed.query)
        self.assertEqual(parsed.netloc, "api.gdeltproject.org")
        self.assertEqual(params["query"], ["quantum computing"])
        self.assertEqual(params["mode"], ["ArtList"])
        self.assertEqual(params["format"], ["json"])
        self.assertEqual(params["sort"], ["DateDesc"])
        self.assertEqual(params["maxrecords"], ["50"])
        self.assertEqual(params["startdatetime"], ["20261216000000"])
        self.assertEqual(params["enddatetime"], ["20261222235959"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("key", params)

    def test_url_rejects_bad_arguments(self):
        for bad in ({"query": " "}, {"query": "x", "days": 0},
                    {"query": "x", "limit": 0},
                    {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                gdelt_search_url(**bad)


class TestParseGdeltItems(unittest.TestCase):
    def test_parses_documented_shape(self):
        items = parse_gdelt_items(RESPONSE)
        self.assertEqual([i["title"] for i in items],
                         ["Quantum leap & bounds",
                          "Window edge story",
                          "Out of window story"])
        first = items[0]
        self.assertEqual(first["source"], "GDELT")
        self.assertEqual(first["date"], "2026-12-22")
        self.assertEqual(first["text"], "")
        self.assertEqual(first["engagement"], 0)
        self.assertEqual(first["url"],
                         "https://news.example.com/quantum-leap")

    def test_never_reads_domain_or_mobile_url(self):
        blob = json.dumps(parse_gdelt_items(RESPONSE))
        self.assertNotIn("NEVER-READ-DOMAIN", blob)
        self.assertNotIn("example.invalid", blob)

    def test_rate_notice_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_gdelt_items(RATE_NOTICE)

    def test_malformed_responses_fail_loud(self):
        for bad in ("not json", "[]", "{}",
                    json.dumps({"articles": {}}),
                    json.dumps({"articles": None})):
            with self.assertRaises(ValueError):
                parse_gdelt_items(bad)


class TestCollectGdelt(unittest.TestCase):
    def test_window_sort_and_limit(self):
        calls = []

        def fetch(url):
            calls.append(url)
            return RESPONSE

        items = collect_gdelt("quantum", reference=REF, fetcher=fetch)
        self.assertEqual(len(calls), 1)
        self.assertEqual([i["title"] for i in items],
                         ["Quantum leap & bounds",
                          "Window edge story"])
        limited = collect_gdelt("quantum", reference=REF, limit=1,
                                fetcher=fetch)
        self.assertEqual([i["title"] for i in limited],
                         ["Quantum leap & bounds"])

    def test_collect_rejects_bad_arguments(self):
        with self.assertRaises(ValueError):
            collect_gdelt("quantum", days=0, reference=REF,
                          fetcher=lambda url: RESPONSE)
        with self.assertRaises(ValueError):
            collect_gdelt("quantum", limit=51, reference=REF,
                          fetcher=lambda url: RESPONSE)

    def test_items_load_into_brief_engine(self):
        items = collect_gdelt("quantum", reference=REF,
                              fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items),
                                   reference=REF)
        self.assertEqual(len(brief.items), 2)


if __name__ == "__main__":
    unittest.main()
