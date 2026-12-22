"""RESEARCH-COLLECT-DATAVERSE-1: the Harvard Dataverse
keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value, the
type=dataset restriction, the fixed per_page=50 page, and
no API key: no credential is ever sent), the response
parsing (title = the dataset name, date = the calendar
date of the dataset's published_at timestamp — when this
Dataverse published the dataset, named as what it is, not
the record's createdAt — text = the description with HTML
markup stripped and entities unescaped, URL =
https://doi.org/<doi> built only from a validated
global_id DOI, engagement honestly 0 because the response
returns no engagement metric — fileCount is a count of
files in the dataset and is never presented as one; the
response's authors, citation, citationHtml and contacts
fields are never read), the client-side exact-window
re-check, the newest-first client-side sort and the limit
take, the limit cap of 50 (the shared cap), loud failure
on a malformed response, and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_dataverse,
                                     dataverse_search_url,
                                     items_to_json,
                                     parse_dataverse_items)

REF = date(2026, 12, 21)


def _hit(name, stamp, doi, **extra):
    hit = {"name": name, "type": "dataset",
           "global_id": doi, "published_at": stamp,
           "createdAt": "2026-12-19T06:56:31Z",
           "updatedAt": "2026-12-20T06:56:31Z",
           "description": "A dataset.",
           "fileCount": 7, "publisher": "Some Org",
           "url": "https://example.invalid/never-trusted",
           "authors": [{"name": "Never Read"}],
           "citationHtml": "Never Read",
           "contacts": [{"name": "Never Read",
                         "email": "never@example.invalid"}]}
    hit.update(extra)
    return hit


RESPONSE = json.dumps({"status": "OK", "data": {
    "q": "quantum", "total_count": 9, "start": 0, "items": [
        _hit("Quantum lattice data", "2026-12-05T06:56:31Z",
             "doi:10.7910/DVN/AAAA11",
             description="Lattice <b>results</b> &amp; code."),
        _hit("Older dataset", "2026-11-25T06:56:31Z",
             "doi:10.7910/DVN/BBBB22"),
        _hit("Qubit dataset", "2026-12-18T06:56:31Z",
             "doi:10.7910/DVN/CCCC33", description=None),
        _hit("", "2026-12-20T06:56:31Z", "doi:10.7910/DVN/DDDD44"),
        _hit("No stamp", None, "doi:10.7910/DVN/EEEE55"),
        _hit("String stamp", "not-a-date", "doi:10.7910/DVN/FFFF66"),
        _hit("Stale dataset", "2026-09-01T06:56:31Z",
             "doi:10.7910/DVN/GGGG77"),
        _hit("Fresh dataset", "2026-12-20T06:56:31Z",
             "doi:10.7910/DVN/HHHH88"),
        _hit("Bad DOI", "2026-12-20T06:56:31Z", "DVN/IIII99"),
        _hit("File hit", "2026-12-20T06:56:31Z",
             "doi:10.7910/DVN/JJJJ00", type="file"),
        "not a record row",
        {"published_at": "2026-12-20T06:56:31Z"},
    ]}})


def fake_fetcher(seen):
    def fetch(url):
        seen.append(url)
        return RESPONSE
    return fetch


class TestUrl(unittest.TestCase):
    def test_params(self):
        url = dataverse_search_url("quantum", days=30,
                                   reference=REF, limit=50)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.netloc, "dataverse.harvard.edu")
        self.assertEqual(parts.path, "/api/search")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["quantum"])
        self.assertEqual(params["type"], ["dataset"])
        self.assertEqual(params["per_page"], ["50"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("access_token", params)

    def test_rejects_bad_arguments(self):
        for kwargs in ({"query": ""}, {"query": "  "},
                       {"query": "x", "days": 0},
                       {"query": "x", "limit": 0},
                       {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                dataverse_search_url(**kwargs)


class TestParse(unittest.TestCase):
    def test_item_mapping(self):
        items = parse_dataverse_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "Harvard Dataverse")
        self.assertEqual(first["title"], "Quantum lattice data")
        self.assertEqual(first["date"], "2026-12-05")
        self.assertEqual(first["url"],
                         "https://doi.org/10.7910/DVN/AAAA11")
        self.assertEqual(first["text"], "Lattice results & code.")
        self.assertEqual(first["engagement"], 0)

    def test_missing_description_is_empty_text(self):
        items = parse_dataverse_items(RESPONSE)
        qubit = [i for i in items if i["title"] == "Qubit dataset"]
        self.assertEqual(len(qubit), 1)
        self.assertEqual(qubit[0]["text"], "")

    def test_author_fields_never_briefed(self):
        blob = json.dumps(parse_dataverse_items(RESPONSE))
        self.assertNotIn("Never Read", blob)
        self.assertNotIn("never@example.invalid", blob)
        self.assertNotIn("example.invalid", blob)
        self.assertNotIn("Some Org", blob)

    def test_empty_results_parse_empty(self):
        self.assertEqual(
            parse_dataverse_items(
                '{"status": "OK", "data": {"total_count": 0,'
                ' "items": []}}'),
            [])

    def test_malformed_response_fails_loud(self):
        for bad in ("not json", "[]", "{}", '{"data": {}}',
                    '{"data": {"items": {}}}', "42"):
            with self.assertRaises(ValueError):
                parse_dataverse_items(bad)


class TestCollectEndToEnd(unittest.TestCase):
    def test_collect_windows_and_sorts_newest_first(self):
        seen = []
        items = collect_dataverse("quantum", reference=REF,
                                  fetcher=fake_fetcher(seen))
        self.assertEqual(len(seen), 1)
        titles = [i["title"] for i in items]
        self.assertNotIn("Stale dataset", titles)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18",
                          "2026-12-05", "2026-11-25"])

    def test_collect_takes_limit_after_sort(self):
        items = collect_dataverse("quantum", reference=REF, limit=2,
                                  fetcher=fake_fetcher([]))
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18"])

    def test_collect_rejects_bad_window(self):
        with self.assertRaises(ValueError):
            collect_dataverse("x", days=0, reference=REF,
                              fetcher=fake_fetcher([]))

    def test_brief_loads_collected_items(self):
        items = collect_dataverse("quantum", reference=REF,
                                  fetcher=fake_fetcher([]))
        brief = load_research_text(items_to_json(items), days=30,
                                   reference=REF)
        lines = brief.brief(10)
        self.assertTrue(
            any("Quantum lattice data" in line for line in lines))
        self.assertEqual(brief.blocked_count, 0)


if __name__ == "__main__":
    unittest.main()
