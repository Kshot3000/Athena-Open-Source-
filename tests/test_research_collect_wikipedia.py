"""RESEARCH-COLLECT-WIKIPEDIA-1: the Wikipedia keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value, the
main-namespace pin, the last_edit_desc sort, the fixed
srlimit=50 page size, and no API key: no credential is ever
sent), the response parsing (title = the article title,
date = the calendar date of the article's latest-revision
timestamp — named as what it is, not the article's creation
date — text = the search snippet with its HTML markup
stripped and entities unescaped, URL = the canonical
article page built from the title itself, engagement
honestly 0 because the response returns no engagement
metric — wordcount is page size and is never presented as
engagement), the client-side exact-window re-check, the
newest-first client-side sort and the limit take, the
limit cap of 50 (the shared cap), loud failure on a
malformed response, and the end-to-end contract: collected
items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_wikipedia,
                                     items_to_json,
                                     parse_wikipedia_items,
                                     wikipedia_search_url)

REF = date(2026, 12, 21)


def _hit(title, stamp, **extra):
    hit = {"ns": 0, "title": title, "pageid": 123,
           "size": 54321, "wordcount": 4321,
           "snippet": "A snippet.", "timestamp": stamp}
    hit.update(extra)
    return hit


RESPONSE = json.dumps({"batchcomplete": "", "query": {"searchinfo": {
    "totalhits": 9}, "search": [
    _hit("Quantum computing", "2026-12-05T10:00:00Z",
         snippet='A <span class="searchmatch">quantum</span> '
                 'computer &amp; more'),
    _hit("Older page", "2026-11-25T10:00:00Z"),
    _hit("Qubit (quantum)", "2026-12-18T10:00:00Z"),
    _hit("", "2026-12-20T10:00:00Z"),
    _hit("No stamp", None),
    _hit("String stamp", "not-a-date"),
    _hit("Stale page", "2026-09-01T10:00:00Z"),
    _hit("Fresh page", "2026-12-20T10:00:00Z"),
    "not an article row",
    {"timestamp": "2026-12-20T10:00:00Z"},
]}})


def fake_fetcher(seen):
    def fetch(url):
        seen.append(url)
        return RESPONSE
    return fetch


class TestUrl(unittest.TestCase):
    def test_params(self):
        url = wikipedia_search_url("quantum", days=30,
                                   reference=REF, limit=50)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.netloc, "en.wikipedia.org")
        self.assertEqual(parts.path, "/w/api.php")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["action"], ["query"])
        self.assertEqual(params["list"], ["search"])
        self.assertEqual(params["srsearch"], ["quantum"])
        self.assertEqual(params["srnamespace"], ["0"])
        self.assertEqual(params["srsort"], ["last_edit_desc"])
        self.assertEqual(params["srlimit"], ["50"])
        self.assertEqual(params["format"], ["json"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("access_token", params)

    def test_rejects_bad_arguments(self):
        for kwargs in ({"query": ""}, {"query": "  "},
                       {"query": "x", "days": 0},
                       {"query": "x", "limit": 0},
                       {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                wikipedia_search_url(**kwargs)


class TestParse(unittest.TestCase):
    def test_item_mapping(self):
        items = parse_wikipedia_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "Wikipedia")
        self.assertEqual(first["title"], "Quantum computing")
        self.assertEqual(first["date"], "2026-12-05")
        self.assertEqual(
            first["url"],
            "https://en.wikipedia.org/wiki/Quantum_computing")
        self.assertEqual(first["text"], "A quantum computer & more")
        self.assertEqual(first["engagement"], 0)

    def test_url_built_from_title(self):
        items = parse_wikipedia_items(RESPONSE)
        qubit = [i for i in items if i["title"] == "Qubit (quantum)"]
        self.assertEqual(
            qubit[0]["url"],
            "https://en.wikipedia.org/wiki/Qubit_(quantum)")

    def test_markup_never_briefed(self):
        blob = json.dumps(parse_wikipedia_items(RESPONSE))
        self.assertNotIn("searchmatch", blob)
        self.assertNotIn("<span", blob)
        self.assertNotIn("&amp;", blob)

    def test_empty_results_parse_empty(self):
        self.assertEqual(
            parse_wikipedia_items('{"query": {"search": []}}'), [])

    def test_malformed_response_fails_loud(self):
        for bad in ("not json", "[]", "{}", '{"query": {}}',
                    '{"query": {"search": {}}}', "42"):
            with self.assertRaises(ValueError):
                parse_wikipedia_items(bad)


class TestCollectEndToEnd(unittest.TestCase):
    def test_collect_windows_and_sorts_newest_first(self):
        seen = []
        items = collect_wikipedia("quantum", reference=REF,
                                  fetcher=fake_fetcher(seen))
        self.assertEqual(len(seen), 1)
        titles = [i["title"] for i in items]
        self.assertNotIn("Stale page", titles)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18",
                          "2026-12-05", "2026-11-25"])

    def test_collect_takes_limit_after_sort(self):
        items = collect_wikipedia("quantum", reference=REF, limit=2,
                                  fetcher=fake_fetcher([]))
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18"])

    def test_collect_rejects_bad_window(self):
        with self.assertRaises(ValueError):
            collect_wikipedia("x", days=0, reference=REF,
                              fetcher=fake_fetcher([]))

    def test_brief_loads_collected_items(self):
        items = collect_wikipedia("quantum", reference=REF,
                                  fetcher=fake_fetcher([]))
        brief = load_research_text(items_to_json(items), days=30,
                                   reference=REF)
        lines = brief.brief(10)
        self.assertTrue(
            any("Quantum computing" in line for line in lines))
        self.assertEqual(brief.blocked_count, 0)


if __name__ == "__main__":
    unittest.main()
