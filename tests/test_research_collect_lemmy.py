"""RESEARCH-COLLECT-LEMMY-1: the Lemmy collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (query, Posts type, All
listing type, first page and page size only; no window
parameter is trusted or sent, no API key: no credential is
ever sent), the response parsing (title = the post ``name``
with whitespace normalised, date = the ``published``
timestamp's calendar date, text = the post ``body`` with
whitespace normalised and honestly empty for link-only
posts, engagement = the ``counts.score`` the response
itself returns; URL = the post ``ap_id`` accepted only in
its exact canonical ``https://<host>/post/<numeric id>``
shape; removed/deleted posts and rows with a missing or
malformed timestamp, no name or a bad ap_id are skipped;
creator/community fields are never read), the client-side
exact-window re-check, the newest-first sort and the limit
take, the limit cap of 50 (the shared cap), loud failure on
a malformed or error response (an error body holds no
``posts`` list), and the end-to-end contract: collected
items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_lemmy,
                                     items_to_json,
                                     lemmy_search_url,
                                     parse_lemmy_items)

REF = date(2026, 12, 21)


def _view(pid, published, **post_extra):
    post = {"id": pid,
            "name": "  A   Lemmy Post  ",
            "published": published,
            "ap_id": f"https://lemmy.world/post/{pid}",
            "body": "  A   post body.  ",
            "url": "https://example.invalid/never-used",
            "removed": False,
            "deleted": False,
            "creator_id": 999,
            "community_id": 888}
    post.update(post_extra)
    return {"post": post,
            "counts": {"post_id": pid, "score": 4,
                       "upvotes": 5, "downvotes": 1},
            "creator": {"name": "Never Read"},
            "community": {"name": "Never Read"}}


RESPONSE = json.dumps({"type_": "Posts", "comments": [],
                       "communities": [], "users": [],
                       "posts": [
                           _view(42, "2026-12-20T10:00:00.123456Z"),
                           _view(43, "2026-11-22T09:00:00Z"),
                           _view(44, "2026-09-01T09:00:00Z"),
                           _view(45, None),
                           _view(46, "not a timestamp"),
                           _view(47, "2026-12-20T10:00:00Z",
                                 ap_id="https://lemmy.world/post/abc"),
                           _view(48, "2026-12-20T10:00:00Z",
                                 ap_id="http://lemmy.world/post/48"),
                           _view(49, "2026-12-20T10:00:00Z",
                                 ap_id="https://lemmy.world/c/post/49"),
                           _view(50, "2026-12-20T10:00:00Z", name="   "),
                           _view(51, "2026-12-20T10:00:00Z",
                                 removed=True),
                           _view(52, "2026-12-20T10:00:00Z",
                                 deleted=True),
                           _view(53, "2026-12-18T10:00:00Z", body=None),
                           "not a dict",
                           {"counts": {"score": 1}},
                       ]})


class TestLemmySearchUrl(unittest.TestCase):
    def test_url_carries_query_type_listing_page_and_limit(self):
        url = lemmy_search_url("athena", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "lemmy.world")
        self.assertEqual(parts.path, "/api/v3/search")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params, {"q": ["athena"],
                                  "type_": ["Posts"],
                                  "listing_type": ["All"],
                                  "page": ["1"],
                                  "limit": ["50"]})
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("auth", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            lemmy_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            lemmy_search_url("athena", days=0, reference=REF)
        with self.assertRaises(ValueError):
            lemmy_search_url("athena", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            lemmy_search_url("athena", limit=51, reference=REF)


class TestParseLemmyItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        items = parse_lemmy_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "Lemmy")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "A Lemmy Post")
        self.assertEqual(first["text"], "A post body.")
        self.assertEqual(first["url"], "https://lemmy.world/post/42")
        self.assertEqual(first["engagement"], 4)
        link_only = items[3]
        self.assertEqual(link_only["date"], "2026-12-18")
        self.assertEqual(link_only["text"], "")

    def test_missing_or_bad_score_is_honestly_zero(self):
        payload = json.dumps({"posts": [
            {"post": {"name": "No Counts",
                      "published": "2026-12-20T10:00:00Z",
                      "ap_id": "https://lemmy.ml/post/7"}},
            {"post": {"name": "Bool Score",
                      "published": "2026-12-20T10:00:00Z",
                      "ap_id": "https://lemmy.ml/post/8"},
             "counts": {"score": True}},
            {"post": {"name": "Negative Score",
                      "published": "2026-12-20T10:00:00Z",
                      "ap_id": "https://lemmy.ml/post/9"},
             "counts": {"score": -3}}]})
        items = parse_lemmy_items(payload)
        self.assertEqual([i["engagement"] for i in items], [0, 0, 0])

    def test_malformed_and_error_responses_fail_loud(self):
        with self.assertRaises(ValueError):
            parse_lemmy_items("not json")
        with self.assertRaises(ValueError):
            parse_lemmy_items(json.dumps({"post": []}))
        with self.assertRaises(ValueError):
            # an error body holds no posts list
            parse_lemmy_items(json.dumps({"error": "rate_limit"}))


class TestCollectLemmy(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_lemmy("athena", days=30, reference=REF,
                              limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["url"] for i in items],
                         ["https://lemmy.world/post/42"])
        items = collect_lemmy("athena", days=30, reference=REF,
                              limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_lemmy("athena", days=0, reference=REF,
                          fetcher=boom)
        with self.assertRaises(ValueError):
            collect_lemmy("athena", limit=51, reference=REF,
                          fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_lemmy("athena", reference=REF,
                          fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_lemmy("athena", reference=REF,
                              fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
