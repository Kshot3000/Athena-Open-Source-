"""RESEARCH-COLLECT-GOOGLENEWS-1: the Google News keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the RSS URL (plain query value, fixed locale
``hl=en-US`` / ``gl=US`` / ``ceid=US:en``, no API key: no
credential is ever sent, and no server-side date window is
claimed — the feed offers no trusted one), the response parsing
(title, date = the item's ``pubDate``, text = the description's
snippet with its HTML stripped and entities unescaped, URL = the
item's own ``news.google.com/rss/articles/`` link, engagement
honestly 0 because the feed returns no engagement metric), the
client-side exact-window re-check, the newest-first sort and the
limit take, the limit cap of 50 (the shared cap), loud failure
on a malformed feed, and the end-to-end contract: collected
items load into the brief engine.
"""
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_googlenews,
                                     googlenews_search_url,
                                     items_to_json,
                                     parse_googlenews_items)

REF = date(2026, 12, 21)


def _item(title, pubdate, link, **extra):
    row = {"title": title, "link": link, "pubDate": pubdate,
           "description": ('<a href="%s">A news snippet &amp; more.</a>'
                           % link)}
    row.update(extra)
    return row


def _feed(rows):
    body = "".join(
        "<item><title>%s</title><link>%s</link><pubDate>%s</pubDate>"
        "<description>%s</description></item>"
        % (r["title"], r["link"], r["pubDate"], r["description"])
        for r in rows)
    return ('<?xml version="1.0" encoding="UTF-8"?>'
            '<rss version="2.0"><channel><title>Feed</title>'
            + body + "</channel></rss>")


RESPONSE = _feed([
    _item("Fresh headline", "Mon, 21 Dec 2026 23:20:42 GMT",
          "https://news.google.com/rss/articles/CBMfresh"),
    _item("Older headline", "Tue, 24 Nov 2026 09:00:00 GMT",
          "https://news.google.com/rss/articles/CBMolder"),
    _item("No description", "Sun, 20 Dec 2026 08:00:00 GMT",
          "https://news.google.com/rss/articles/CBMnodesc",
          description=""),
    _item("Escaped snippet", "Sat, 19 Dec 2026 08:00:00 GMT",
          "https://news.google.com/rss/articles/CBMescaped",
          description=('&lt;a href="https://news.google.com/rss/articles/'
                       'CBMescaped"&gt;Escaped snippet &amp; more.&lt;/a&gt;'
                       '&#160;&#160;&lt;font color="#6f6f6f"&gt;'
                       'Some Source&lt;/font&gt;')),
    _item("No stamp", "", "https://news.google.com/rss/articles/CBMnostamp"),
    _item("Bad stamp", "not a date",
          "https://news.google.com/rss/articles/CBMbadstamp"),
    _item("Stale headline", "Fri, 01 Sep 2026 08:00:00 GMT",
          "https://news.google.com/rss/articles/CBMstale"),
    _item("Foreign link", "Mon, 21 Dec 2026 23:20:42 GMT",
          "https://example.test/evil"),
    _item("", "Mon, 21 Dec 2026 23:20:42 GMT",
          "https://news.google.com/rss/articles/CBMnotitle"),
])


class TestGooglenewsSearchUrl(unittest.TestCase):
    def test_url_carries_query_locale_and_no_key(self):
        url = googlenews_search_url("climate change", reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "news.google.com")
        self.assertEqual(parts.path, "/rss/search")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["climate change"])
        self.assertEqual(params["hl"], ["en-US"])
        self.assertEqual(params["gl"], ["US"])
        self.assertEqual(params["ceid"], ["US:en"])
        self.assertNotIn("api_key", parts.query)
        self.assertNotIn("key", params)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            googlenews_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            googlenews_search_url("climate", days=0, reference=REF)
        with self.assertRaises(ValueError):
            googlenews_search_url("climate", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            googlenews_search_url("climate", limit=51, reference=REF)


class TestParseGooglenewsItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_googlenews windows
        # it out.
        items = parse_googlenews_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "Google News")
        self.assertEqual(first["date"], "2026-12-21")
        self.assertEqual(first["title"], "Fresh headline")
        self.assertEqual(first["text"], "A news snippet & more.")
        self.assertEqual(first["url"],
                         "https://news.google.com/rss/articles/CBMfresh")
        self.assertEqual(first["engagement"], 0)

    def test_escaped_description_is_cleaned_like_markup(self):
        items = parse_googlenews_items(RESPONSE)
        esc = [i for i in items if i["title"] == "Escaped snippet"]
        self.assertEqual(len(esc), 1)
        self.assertEqual(esc[0]["text"], "Escaped snippet & more. Some Source")

    def test_missing_description_is_honestly_empty(self):
        items = parse_googlenews_items(RESPONSE)
        nod = [i for i in items if i["title"] == "No description"]
        self.assertEqual(len(nod), 1)
        self.assertEqual(nod[0]["text"], "")

    def test_malformed_feed_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_googlenews_items("not xml")
        with self.assertRaises(ValueError):
            parse_googlenews_items("<html></html>")
        with self.assertRaises(ValueError):
            parse_googlenews_items(
                '<?xml version="1.0"?><rss version="2.0"></rss>')


class TestCollectGooglenews(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_googlenews("climate", days=30, reference=REF,
                                   limit=2, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["Fresh headline", "No description"])
        # 2026-11-24 is inside a 30-day window ending 2026-12-21
        # (inclusive); limit=50 takes every in-window item,
        # newest first.
        items = collect_googlenews("climate", days=30, reference=REF,
                                   limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-21", "2026-12-20", "2026-12-19",
                          "2026-11-24"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_googlenews("climate", days=0, reference=REF,
                               fetcher=boom)
        with self.assertRaises(ValueError):
            collect_googlenews("climate", limit=51, reference=REF,
                               fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_googlenews("climate", reference=REF,
                               fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_googlenews("climate", reference=REF,
                                   fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
