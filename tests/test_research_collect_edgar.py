"""RESEARCH-COLLECT-EDGAR-1: the SEC EDGAR keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value and no API
key: no credential is ever sent), the response parsing
(title = the filing form plus the filer's public EDGAR
display name with the trailing CIK parenthetical removed,
date = the filing's file_date, text = the hit's
file_description or honestly empty, URL = the Archives
filing URL built only from a validated accession number,
a validated CIK and the hit's own filename from its _id,
engagement honestly 0 because the response returns no
engagement metric; the response's biz_locations,
biz_states and inc_states fields are never read), the
client-side exact-window re-check, the newest-first
client-side sort and the limit take, the limit cap of 50
(the shared cap), loud failure on a malformed response,
and the end-to-end contract: collected items load into
the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_edgar,
                                     edgar_search_url,
                                     items_to_json,
                                     parse_edgar_items)

REF = date(2026, 12, 21)


def _hit(form, name, stamp, adsh, cik, filename, **extra):
    hit = {"_id": f"{adsh}:{filename}",
           "_source": {"form": form, "display_names": [name],
                       "file_date": stamp, "adsh": adsh,
                       "ciks": [cik],
                       "file_description": "EX-99.1",
                       "biz_locations": ["Never Read, XX"],
                       "biz_states": ["XX"],
                       "inc_states": ["XX"],
                       "period_ending": "2026-09-30"}}
    hit["_source"].update(extra)
    return hit


RESPONSE = json.dumps({"took": 9, "timed_out": False, "hits": {
    "total": {"value": 12, "relation": "eq"}, "hits": [
        _hit("8-K", "D-Wave Quantum Inc.  (QBTS)  "
             "(CIK 0001907982)", "2026-12-05",
             "0001907982-26-000093", "0001907982",
             "d-waveexhibit.htm"),
        _hit("10-Q", "Older Filer Inc.  (CIK 0000111222)",
             "2026-11-25", "0000111222-26-000010", "0000111222",
             "older10q.htm", file_description=None),
        _hit("S-1", "Fresh Filer Corp  (CIK 0000333444)",
             "2026-12-20", "0000333444-26-000777", "0000333444",
             "freshs1.htm"),
        _hit("", "No Form Inc.  (CIK 0000555666)", "2026-12-20",
             "0000555666-26-000001", "0000555666", "noform.htm"),
        _hit("8-K", "", "2026-12-20", "0000777888-26-000002",
             "0000777888", "noname.htm"),
        _hit("8-K", "No Stamp Inc.  (CIK 0000999000)", None,
             "0000999000-26-000003", "0000999000", "nostamp.htm"),
        _hit("8-K", "Partial Stamp Inc.  (CIK 0000999001)",
             "2026-12", "0000999001-26-000004", "0000999001",
             "partial.htm"),
        _hit("8-K", "Stale Filer Inc.  (CIK 0000999002)",
             "2026-09-01", "0000999002-26-000005", "0000999002",
             "stale.htm"),
        _hit("8-K", "Bad Adsh Inc.  (CIK 0000999003)",
             "2026-12-20", "not-an-accession", "0000999003",
             "badadsh.htm"),
        _hit("8-K", "Bad Cik Inc.  (CIK 0000999004)",
             "2026-12-20", "0000999004-26-000006", "CIK-999004",
             "badcik.htm"),
        {"_id": "0000999005-26-000007:mismatch.htm",
         "_source": {"form": "8-K",
                     "display_names": [
                         "Mismatch Inc.  (CIK 0000999005)"],
                     "file_date": "2026-12-20",
                     "adsh": "0000999005-26-000999",
                     "ciks": ["0000999005"],
                     "file_description": "EX-99.1"}},
        {"_id": "0000999006-26-000008:../escape.htm",
         "_source": {"form": "8-K",
                     "display_names": [
                         "Escape Inc.  (CIK 0000999006)"],
                     "file_date": "2026-12-20",
                     "adsh": "0000999006-26-000008",
                     "ciks": ["0000999006"],
                     "file_description": "EX-99.1"}},
        "not a hit row",
        {"_source": "not a source dict"},
    ]}})


def fake_fetcher(seen):
    def fetch(url):
        seen.append(url)
        return RESPONSE
    return fetch


class TestUrl(unittest.TestCase):
    def test_params(self):
        url = edgar_search_url("quantum", days=30,
                               reference=REF, limit=50)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.netloc, "efts.sec.gov")
        self.assertEqual(parts.path, "/LATEST/search-index")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["quantum"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("access_token", params)

    def test_rejects_bad_arguments(self):
        for kwargs in ({"query": ""}, {"query": "  "},
                       {"query": "x", "days": 0},
                       {"query": "x", "limit": 0},
                       {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                edgar_search_url(**kwargs)


class TestParse(unittest.TestCase):
    def test_item_mapping(self):
        items = parse_edgar_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "SEC EDGAR")
        self.assertEqual(first["title"],
                         "8-K — D-Wave Quantum Inc. (QBTS)")
        self.assertEqual(first["date"], "2026-12-05")
        self.assertEqual(
            first["url"],
            "https://www.sec.gov/Archives/edgar/data/1907982/"
            "000190798226000093/d-waveexhibit.htm")
        self.assertEqual(first["text"], "EX-99.1")
        self.assertEqual(first["engagement"], 0)

    def test_missing_description_is_empty_text(self):
        items = parse_edgar_items(RESPONSE)
        older = [i for i in items if i["title"].startswith("10-Q")]
        self.assertEqual(len(older), 1)
        self.assertEqual(older[0]["text"], "")

    def test_location_fields_never_briefed(self):
        blob = json.dumps(parse_edgar_items(RESPONSE))
        self.assertNotIn("Never Read", blob)

    def test_empty_results_parse_empty(self):
        self.assertEqual(
            parse_edgar_items(
                '{"hits": {"total": {"value": 0}, "hits": []}}'),
            [])

    def test_malformed_response_fails_loud(self):
        for bad in ("not json", "[]", "{}", '{"hits": {}}',
                    '{"hits": {"hits": {}}}', "42"):
            with self.assertRaises(ValueError):
                parse_edgar_items(bad)


class TestCollectEndToEnd(unittest.TestCase):
    def test_collect_windows_and_sorts_newest_first(self):
        seen = []
        items = collect_edgar("quantum", reference=REF,
                              fetcher=fake_fetcher(seen))
        self.assertEqual(len(seen), 1)
        titles = [i["title"] for i in items]
        self.assertNotIn("8-K — Stale Filer Inc.", titles)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-05", "2026-11-25"])

    def test_collect_takes_limit_after_sort(self):
        items = collect_edgar("quantum", reference=REF, limit=2,
                              fetcher=fake_fetcher([]))
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-05"])

    def test_collect_rejects_bad_window(self):
        with self.assertRaises(ValueError):
            collect_edgar("x", days=0, reference=REF,
                          fetcher=fake_fetcher([]))

    def test_brief_loads_collected_items(self):
        items = collect_edgar("quantum", reference=REF,
                              fetcher=fake_fetcher([]))
        brief = load_research_text(items_to_json(items), days=30,
                                   reference=REF)
        lines = brief.brief(10)
        self.assertTrue(
            any("D-Wave Quantum" in line for line in lines))
        self.assertEqual(brief.blocked_count, 0)


if __name__ == "__main__":
    unittest.main()
