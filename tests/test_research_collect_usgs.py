"""RESEARCH-COLLECT-USGS-1: the USGS Earthquakes collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (GeoJSON format, a
``starttime`` / ``endtime`` range spanning the window with
``endtime`` the day after the reference — the FDSN
exclusive bound — the newest-first time sort, the
earthquake event type and the page size, assembled from
the validated window dates only; the query itself is
never sent — the endpoint offers no text search — and no
API key: no credential is ever sent), the response
parsing (title = the event ``title`` with whitespace
normalised, date = the UTC calendar date of the epoch-ms
``time`` — a missing or non-integer time is skipped; text
honestly empty, engagement honestly 0; URL = the
canonical event page built only from a validated
alphanumeric event id; rows that are not earthquakes,
are deleted, carry a malformed event id or have no title
are skipped; ``place``, coordinate, ``url`` and
``detail`` fields are never read), the client-side
exact-window re-check, the client-side query re-check
(every query term must appear among the title tokens,
because the endpoint offers no text search), the
newest-first sort and the limit take, the limit cap of
50 (the shared cap), loud failure on a malformed
response (a non-FeatureCollection body fails), and the
end-to-end contract: collected items load into the brief
engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_usgs, items_to_json,
                                     parse_usgs_items, usgs_search_url)

REF = date(2026, 12, 21)

# epoch milliseconds, UTC: 2026-12-20 / 2026-11-22 /
# 2026-09-01 / 2026-12-19, all at 10:00
T_NEW = 1797760800000
T_EDGE = 1795341600000
T_OLD = 1788256800000
T_RECENT = 1797674400000


def _feature(event_id, title, when, **extra):
    props = {"type": "earthquake",
             "status": "reviewed",
             "title": title,
             "time": when,
             "mag": 3.4,
             "sig": 173,
             "place": "Never Read, CA",
             "url": "https://example.invalid/never-used",
             "detail": "https://example.invalid/never-read"}
    props.update(extra)
    return {"type": "Feature", "id": event_id,
            "properties": props,
            "geometry": {"type": "Point",
                         "coordinates": [-124.0, 40.0, 10.0]}}


RESPONSE = json.dumps({
    "type": "FeatureCollection",
    "metadata": {"generated": T_NEW, "count": 10},
    "features": [
        _feature("nc75482011", "M 3.4 -  28 km WNW of Ferndale, CA",
                 T_NEW),
        _feature("us7000abcd", "M 5.1 - Ferndale offshore", T_EDGE),
        _feature("us7000old1", "M 4.0 - Ferndale old quake", T_OLD),
        _feature("us7000del1", "M 4.0 - Ferndale deleted quake",
                 T_NEW, status="deleted"),
        _feature("us7000blas", "M 2.0 - Ferndale quarry", T_NEW,
                 type="quarry blast"),
        _feature("bad id!", "M 4.0 - Ferndale bad id quake", T_NEW),
        _feature("us7000noti", "   ", T_NEW),
        _feature("us7000notm", "M 4.0 - Ferndale timeless quake",
                 None),
        _feature("us7000strt", "M 4.0 - Ferndale string time quake",
                 "2026-12-20"),
        _feature("ci12345678", "M 1.1 - 5 km WNW of Cobb, CA",
                 T_RECENT),
        "not a dict",
        {"id": "us7000nopr"},
    ]})


class TestUsgsSearchUrl(unittest.TestCase):
    def test_url_carries_format_window_sort_type_and_size(self):
        url = usgs_search_url("ferndale", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "earthquake.usgs.gov")
        self.assertEqual(parts.path, "/fdsnws/event/1/query")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"format": ["geojson"],
                                  "starttime": ["2026-11-22"],
                                  "endtime": ["2026-12-22"],
                                  "orderby": ["time"],
                                  "eventtype": ["earthquake"],
                                  "limit": ["50"]})
        # the endpoint offers no text search: the query is
        # never sent, and no credential is ever sent
        self.assertNotIn("ferndale", parts.query)
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            usgs_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            usgs_search_url("ferndale", days=0, reference=REF)
        with self.assertRaises(ValueError):
            usgs_search_url("ferndale", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            usgs_search_url("ferndale", limit=51, reference=REF)


class TestParseUsgsItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_usgs_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "USGS Earthquakes")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"],
                         "M 3.4 - 28 km WNW of Ferndale, CA")
        self.assertEqual(first["text"], "")
        self.assertEqual(
            first["url"],
            "https://earthquake.usgs.gov/earthquakes/eventpage/nc75482011")
        self.assertEqual(first["engagement"], 0)
        for item in items:
            self.assertNotIn("Never Read", item["title"] + item["text"])
            self.assertNotIn("example.invalid", item["url"])

    def test_malformed_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_usgs_items("not json")
        with self.assertRaises(ValueError):
            parse_usgs_items(json.dumps({"error": "Bad Request"}))
        with self.assertRaises(ValueError):
            parse_usgs_items(json.dumps(
                {"type": "FeatureCollection", "features": {}}))
        with self.assertRaises(ValueError):
            parse_usgs_items(json.dumps([{"type": "Feature"}]))


class TestCollectUsgs(unittest.TestCase):
    def test_windows_rechecks_query_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_usgs("ferndale", days=30, reference=REF,
                             limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual(
            [i["url"] for i in items],
            ["https://earthquake.usgs.gov/earthquakes/eventpage/nc75482011"])
        items = collect_usgs("ferndale", days=30, reference=REF,
                             limit=50, fetcher=fetch)
        # the in-window rows that mention the query, newest
        # first; the unrelated in-window event is dropped by
        # the client-side query re-check
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-11-22"])

    def test_nonsense_query_collects_nothing(self):
        items = collect_usgs("zzqxw", days=30, reference=REF,
                             fetcher=lambda url: RESPONSE)
        self.assertEqual(items, [])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_usgs("ferndale", days=0, reference=REF, fetcher=boom)
        with self.assertRaises(ValueError):
            collect_usgs("ferndale", limit=51, reference=REF, fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_usgs("ferndale", reference=REF,
                         fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_usgs("ferndale", reference=REF,
                             fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
