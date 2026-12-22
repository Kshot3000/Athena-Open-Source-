"""RESEARCH-COLLECT-MUSICBRAINZ-1: the MusicBrainz collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (query, JSON format and page
size only; no window/sort parameter is trusted or sent, no
API key: no credential is ever sent), the response parsing
(title = the served release-group title with whitespace
normalised, date = the served ``first-release-date`` exact
calendar date, text honestly empty because the search
response carries no description, engagement honestly 0
because ``score`` is search relevance and ``count`` is a
release count; URL = ``https://musicbrainz.org/release-group/
<id>`` built only from a validated MBID; rows with a
missing/partial/malformed first-release date, no title or a
bad MBID are skipped; artist-credit/releases fields are
never read), the client-side exact-window re-check, the
newest-first sort and the limit take, the limit cap of 50
(the shared cap), loud failure on a malformed or error
response (a rate-limited response holds no
``release-groups`` list), and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_musicbrainz,
                                     items_to_json,
                                     musicbrainz_search_url,
                                     parse_musicbrainz_items)

REF = date(2026, 12, 21)


def _mbid(n):
    return f"00000000-0000-4000-8000-{n:012d}"


def _group(n, released, **extra):
    row = {"id": _mbid(n),
           "title": "  A   Release Group  ",
           "first-release-date": released,
           "score": 100,
           "count": 3,
           "primary-type": "Album",
           "artist-credit": [{"name": "Never Read",
                              "artist": {"id": _mbid(99),
                                         "name": "Never Read"}}],
           "releases": [{"id": _mbid(98), "title": "Never Read"}],
           "aliases": [{"name": "Never Read"}]}
    row.update(extra)
    return row


RESPONSE = json.dumps({"created": "2026-12-21T00:00:00.000Z",
                       "count": 9, "offset": 0,
                       "release-groups": [
                           _group(42, "2026-12-20"),
                           _group(43, "2026-11-22"),
                           _group(44, "2026-09-01"),
                           _group(45, None),
                           _group(46, "2026"),
                           _group(47, "2026-12"),
                           _group(48, "2026-13-40"),
                           _group(49, 20261220),
                           _group(50, "2026-12-20", id="not-an-mbid"),
                           _group(51, "2026-12-20",
                                  id="00000000-0000-4000-8000-52"),
                           _group(52, "2026-12-20", title="   "),
                           _group(53, "2026-12-18"),
                           "not a dict",
                       ]})


class TestMusicbrainzSearchUrl(unittest.TestCase):
    def test_url_carries_query_format_and_limit(self):
        url = musicbrainz_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "musicbrainz.org")
        self.assertEqual(parts.path, "/ws/2/release-group/")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"query": ["athena"],
                                  "fmt": ["json"],
                                  "limit": ["50"]})
        self.assertNotIn("api_key", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            musicbrainz_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            musicbrainz_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            musicbrainz_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            musicbrainz_search_url("athena", limit=51, reference=REF)


class TestParseMusicbrainzItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_musicbrainz_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "MusicBrainz")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "A Release Group")
        self.assertEqual(first["text"], "")
        self.assertEqual(
            first["url"],
            "https://musicbrainz.org/release-group/" + _mbid(42))
        self.assertEqual(first["engagement"], 0)

    def test_malformed_and_error_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_musicbrainz_items("not json")
        with self.assertRaises(ValueError):
            parse_musicbrainz_items(json.dumps({"releaseGroups": []}))
        with self.assertRaises(ValueError):
            # a rate-limit / error body holds no release-groups
            parse_musicbrainz_items(json.dumps({"error": "slow down"}))


class TestCollectMusicbrainz(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_musicbrainz("athena", days=30, reference=REF,
                                    limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual(
            [i["url"] for i in items],
            ["https://musicbrainz.org/release-group/" + _mbid(42)])
        items = collect_musicbrainz("athena", days=30, reference=REF,
                                    limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_musicbrainz("athena", days=0, reference=REF,
                                fetcher=boom)
        with self.assertRaises(ValueError):
            collect_musicbrainz("athena", limit=51, reference=REF,
                                fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_musicbrainz("athena", reference=REF,
                                fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_musicbrainz("athena", reference=REF,
                                    fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
