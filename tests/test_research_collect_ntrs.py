"""RESEARCH-COLLECT-NTRS-1: the NASA NTRS keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain title query value, the
fixed page.size=50 page, and no API key: no credential is
ever sent), the response parsing (title = the record title,
date = the calendar date of the record's distributionDate —
the date NTRS distributed the record, named as what it is,
not the record's created timestamp — text honestly empty
because the search response carries no abstract, URL = the
canonical citation page built only from a validated numeric
record id (an integer, or a digit string — the live API
returns both forms), engagement honestly 0 because the response
returns no engagement metric — downloads is a list of file
entries and is never presented as a count; the response's
authorAffiliations field is never read), the client-side
exact-window re-check, the newest-first client-side sort
and the limit take, the limit cap of 50 (the shared cap),
loud failure on a malformed response, and the end-to-end
contract: collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_ntrs,
                                     items_to_json,
                                     ntrs_search_url,
                                     parse_ntrs_items)

REF = date(2026, 12, 21)


def _hit(record_id, title, stamp, **extra):
    hit = {"id": record_id, "title": title,
           "created": "2026-12-19T06:56:31.629645+00:00",
           "distributionDate": stamp,
           "downloads": [{"name": "a-report.pdf"}],
           "downloadsAvailable": True, "status": "CURATED",
           "distribution": "PUBLIC", "stiType": "REPRINT",
           "authorAffiliations": [
               {"meta": {"author": {"name": "Never Read"}}}]}
    hit.update(extra)
    return hit


RESPONSE = json.dumps({"stats": {"total": 9, "took": 39},
                       "results": [
    _hit(26766574777297, "Quantum-assisted network",
         "2026-12-05T06:56:31.629560+00:00"),
    _hit(42, "Older report", "2026-11-25T06:56:31.629560+00:00"),
    _hit(43, "Qubit report", "2026-12-18T06:56:31.629560+00:00"),
    _hit(44, "", "2026-12-20T06:56:31.629560+00:00"),
    _hit(45, "No stamp", None),
    _hit(46, "String stamp", "not-a-date"),
    _hit(47, "Stale report", "2026-09-01T06:56:31.629560+00:00"),
    _hit(48, "Fresh report", "2026-12-20T06:56:31.629560+00:00"),
    _hit("2020000042", "String id", "2026-12-20T06:56:31.629560+00:00"),
    "not a record row",
    {"distributionDate": "2026-12-20T06:56:31.629560+00:00"},
]})


def fake_fetcher(seen):
    def fetch(url):
        seen.append(url)
        return RESPONSE
    return fetch


class TestUrl(unittest.TestCase):
    def test_params(self):
        url = ntrs_search_url("quantum", days=30,
                              reference=REF, limit=50)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.netloc, "ntrs.nasa.gov")
        self.assertEqual(parts.path, "/api/citations/search")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["title"], ["quantum"])
        self.assertEqual(params["page.size"], ["50"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("access_token", params)

    def test_rejects_bad_arguments(self):
        for kwargs in ({"query": ""}, {"query": "  "},
                       {"query": "x", "days": 0},
                       {"query": "x", "limit": 0},
                       {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                ntrs_search_url(**kwargs)


class TestParse(unittest.TestCase):
    def test_item_mapping(self):
        items = parse_ntrs_items(RESPONSE)
        self.assertEqual(len(items), 6)
        first = items[0]
        self.assertEqual(first["source"], "NASA NTRS")
        self.assertEqual(first["title"], "Quantum-assisted network")
        self.assertEqual(first["date"], "2026-12-05")
        self.assertEqual(
            first["url"],
            "https://ntrs.nasa.gov/citations/26766574777297")
        self.assertEqual(first["text"], "")
        self.assertEqual(first["engagement"], 0)

    def test_author_fields_never_briefed(self):
        blob = json.dumps(parse_ntrs_items(RESPONSE))
        self.assertNotIn("Never Read", blob)
        self.assertNotIn("a-report.pdf", blob)
        self.assertNotIn("authorAffiliations", blob)

    def test_empty_results_parse_empty(self):
        self.assertEqual(
            parse_ntrs_items('{"stats": {"total": 0}, "results": []}'),
            [])

    def test_malformed_response_fails_loud(self):
        for bad in ("not json", "[]", "{}", '{"results": {}}', "42"):
            with self.assertRaises(ValueError):
                parse_ntrs_items(bad)


class TestCollectEndToEnd(unittest.TestCase):
    def test_collect_windows_and_sorts_newest_first(self):
        seen = []
        items = collect_ntrs("quantum", reference=REF,
                             fetcher=fake_fetcher(seen))
        self.assertEqual(len(seen), 1)
        titles = [i["title"] for i in items]
        self.assertNotIn("Stale report", titles)
        self.assertIn("String id", titles)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-20", "2026-12-18",
                          "2026-12-05", "2026-11-25"])

    def test_collect_takes_limit_after_sort(self):
        items = collect_ntrs("quantum", reference=REF, limit=2,
                             fetcher=fake_fetcher([]))
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-20"])

    def test_collect_rejects_bad_window(self):
        with self.assertRaises(ValueError):
            collect_ntrs("x", days=0, reference=REF,
                         fetcher=fake_fetcher([]))

    def test_brief_loads_collected_items(self):
        items = collect_ntrs("quantum", reference=REF,
                             fetcher=fake_fetcher([]))
        brief = load_research_text(items_to_json(items), days=30,
                                   reference=REF)
        lines = brief.brief(10)
        self.assertTrue(
            any("Quantum-assisted network" in line for line in lines))
        self.assertEqual(brief.blocked_count, 0)


if __name__ == "__main__":
    unittest.main()
