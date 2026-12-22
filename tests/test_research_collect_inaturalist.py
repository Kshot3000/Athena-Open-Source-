"""RESEARCH-COLLECT-INATURALIST-1: the iNaturalist collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (the whitespace-normalised
query carried as ``q``, the page size as ``per_page`` and
the window riding server-side as ``created_d1`` /
``created_d2``; no API key: no credential is ever sent),
the response parsing (title = ``species_guess`` with
whitespace normalised, falling back to the taxon's
scientific ``name``; a record with neither is skipped;
date = the calendar date carried in ``created_at`` — a
missing or partial date is skipped; text = the record's
``description``, honestly empty when absent; engagement =
``faves_count`` when a non-negative integer, otherwise
honestly 0; URL = the canonical observation page built
only from a validated positive-integer record ``id``; the
record's observer account, location and photo fields are
never read — the fixture carries sentinel values in them
and no item may contain them), the client-side
exact-window re-check, the newest-first sort and the
limit take, the limit cap of 50 (the shared cap), loud
failure on a malformed response (a body with no
``results`` list fails), and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_inaturalist,
                                     inaturalist_search_url,
                                     items_to_json,
                                     parse_inaturalist_items)

REF = date(2026, 12, 21)


def _record(record_id, guess, created, **extra):
    record = {"id": record_id,
              "species_guess": guess,
              "created_at": created,
              # sentinel fields the parser must never read:
              # observer account, location and photo data
              "user": {"login": "NEVER-READ-OBSERVER"},
              "location": "0.0,0.0",
              "place_guess": "NEVER-READ-PLACE",
              "geojson": {"type": "Point",
                          "coordinates": [0.0, 0.0]},
              "observation_photos": [
                  {"photo": {"attribution": "NEVER-READ-PHOTO"}}]}
    record.update(extra)
    return record


RESPONSE = json.dumps({
    "total_results": 9, "page": 1, "per_page": 50,
    "results": [
        _record(101, "Monarch  Butterfly",
                "2026-12-20T10:00:00-06:00",
                description="  On  milkweed. ",
                faves_count=3,
                taxon={"name": "Danaus plexippus"}),
        _record(102, None, "2026-11-22T09:30:00-06:00",
                taxon={"name": "Apis mellifera"},
                faves_count=0),
        _record(103, "Old Sighting", "2026-09-01T08:00:00-05:00",
                taxon={"name": "Oldus datus"}, faves_count=1),
        _record(-4, "Bad Id", "2026-12-20T10:00:00-06:00"),
        _record("105", "String Id", "2026-12-20T10:00:00-06:00"),
        _record(True, "Bool Id", "2026-12-20T10:00:00-06:00"),
        _record(106, "   ", "2026-12-19T10:00:00-06:00",
                taxon={"name": "   "}),
        _record(107, "No Date", None),
        _record(108, "Partial Date", "2026-12"),
        "not a dict",
    ]})


class TestInaturalistSearchUrl(unittest.TestCase):
    def test_url_carries_query_size_and_window(self):
        url = inaturalist_search_url("  monarch   butterfly ",
                                     days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "api.inaturalist.org")
        self.assertEqual(parts.path, "/v1/observations")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"q": ["monarch butterfly"],
                                  "per_page": ["50"],
                                  "created_d1": ["2026-11-22"],
                                  "created_d2": ["2026-12-21"]})
        # no credential is ever sent
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            inaturalist_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            inaturalist_search_url("monarch", days=0, reference=REF)
        with self.assertRaises(ValueError):
            inaturalist_search_url("monarch", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            inaturalist_search_url("monarch", limit=51, reference=REF)


class TestParseInaturalistItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_inaturalist_items(RESPONSE)
        self.assertEqual(len(items), 3)
        first = items[0]
        self.assertEqual(first["source"], "iNaturalist")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "Monarch Butterfly")
        self.assertEqual(first["text"], "On milkweed.")
        self.assertEqual(
            first["url"],
            "https://www.inaturalist.org/observations/101")
        self.assertEqual(first["engagement"], 3)
        # the taxon fallback supplies the second title and
        # a missing description is honestly empty
        self.assertEqual(items[1]["title"], "Apis mellifera")
        self.assertEqual(items[1]["text"], "")
        self.assertEqual(items[1]["engagement"], 0)

    def test_never_read_fields_never_briefed(self):
        blob = json.dumps(parse_inaturalist_items(RESPONSE))
        self.assertNotIn("NEVER-READ", blob)

    def test_bad_faves_count_is_honestly_zero(self):
        payload = json.dumps({"results": [
            _record(201, "Odd Faves", "2026-12-20T10:00:00-06:00",
                    faves_count=-2),
            _record(202, "Bool Faves", "2026-12-20T10:00:00-06:00",
                    faves_count=True)]})
        items = parse_inaturalist_items(payload)
        self.assertEqual([i["engagement"] for i in items], [0, 0])

    def test_malformed_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_inaturalist_items("not json")
        with self.assertRaises(ValueError):
            parse_inaturalist_items(json.dumps({"error": "nope"}))
        with self.assertRaises(ValueError):
            parse_inaturalist_items(json.dumps({"results": {}}))
        with self.assertRaises(ValueError):
            parse_inaturalist_items(json.dumps([{"results": []}]))


class TestCollectInaturalist(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_inaturalist("monarch", days=30,
                                    reference=REF, limit=1,
                                    fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual(
            [i["url"] for i in items],
            ["https://www.inaturalist.org/observations/101"])
        items = collect_inaturalist("monarch", days=30,
                                    reference=REF, limit=50,
                                    fetcher=fetch)
        # the September record is outside the 30-day window
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_inaturalist("monarch", days=0, reference=REF,
                                fetcher=boom)
        with self.assertRaises(ValueError):
            collect_inaturalist("monarch", limit=51, reference=REF,
                                fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_inaturalist("monarch", reference=REF,
                                fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_inaturalist("monarch", reference=REF,
                                    fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
