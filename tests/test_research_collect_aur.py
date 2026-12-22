"""RESEARCH-COLLECT-AUR-1: the Arch User Repository collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (the whitespace-normalised
query carried as ``arg`` under ``v=5&type=search``; no API
key: no credential is ever sent), the response parsing
(title = the package ``Name``; date = the UTC calendar
date of the ``LastModified`` epoch — a missing, boolean,
negative or non-integer timestamp is skipped; text = the
record's ``Description``, honestly empty when absent;
engagement = ``NumVotes`` when a non-negative integer,
otherwise honestly 0; URL = the canonical package page
built only from a name matching the AUR package-name
shape in full with no ``..`` sequence; the record's
``Maintainer`` account field is never read — the fixture
carries a sentinel value in it and no item may contain
it), loud failure on the server's HTTP-200 error payload
and on any other malformed response, the client-side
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
from athena.research_collect import (aur_search_url,
                                     collect_aur,
                                     items_to_json,
                                     parse_aur_items)

REF = date(2026, 12, 21)


def _record(name, modified, **extra):
    record = {"Name": name,
              "LastModified": modified,
              # sentinel field the parser must never read:
              # the maintainer account name
              "Maintainer": "NEVER-READ-MAINTAINER",
              "URL": "https://example.invalid/never-used"}
    record.update(extra)
    return record


RESPONSE = json.dumps({
    "version": 5, "type": "search", "resultcount": 9,
    "results": [
        _record("athena-tool", 1797760800,
                Description="  A  fixture   tool. ",
                NumVotes=3, FirstSubmitted=1700000000),
        _record("athena-lib", 1795339800,
                Description="Window edge library.",
                NumVotes=0),
        _record("athena-old", 1788249600,
                Description="Out of window.", NumVotes=7),
        _record("Athena-Upper", 1797760800,
                Description="Uppercase name is not an AUR name."),
        _record("athena..dotdot", 1797760800,
                Description="Dot-dot name."),
        _record("athena-nodate", None,
                Description="No timestamp."),
        _record("athena-booldate", True,
                Description="Boolean timestamp."),
        _record("athena-negdate", -5,
                Description="Negative timestamp."),
        "not a dict",
    ]})

ERROR_RESPONSE = json.dumps({
    "version": 5, "type": "error", "resultcount": 0,
    "error": "Too many package results.", "results": []})


class TestAurSearchUrl(unittest.TestCase):
    def test_url_carries_query_and_no_key(self):
        url = aur_search_url("  athena   tool ", reference=REF)
        parsed = urllib.parse.urlparse(url)
        params = urllib.parse.parse_qs(parsed.query)
        self.assertEqual(parsed.netloc, "aur.archlinux.org")
        self.assertEqual(params["v"], ["5"])
        self.assertEqual(params["type"], ["search"])
        self.assertEqual(params["arg"], ["athena tool"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("key", params)

    def test_url_rejects_bad_arguments(self):
        for bad in ({"query": " "}, {"query": "x", "days": 0},
                    {"query": "x", "limit": 0},
                    {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                aur_search_url(**bad)


class TestParseAurItems(unittest.TestCase):
    def test_parses_documented_shape(self):
        items = parse_aur_items(RESPONSE)
        self.assertEqual([i["title"] for i in items],
                         ["athena-tool", "athena-lib", "athena-old"])
        first = items[0]
        self.assertEqual(first["source"], "Arch User Repository")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["text"], "A fixture tool.")
        self.assertEqual(first["engagement"], 3)
        self.assertEqual(first["url"],
                         "https://aur.archlinux.org/packages/athena-tool")

    def test_never_reads_maintainer_or_served_url(self):
        blob = json.dumps(parse_aur_items(RESPONSE))
        self.assertNotIn("NEVER-READ-MAINTAINER", blob)
        self.assertNotIn("example.invalid", blob)

    def test_error_payload_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_aur_items(ERROR_RESPONSE)

    def test_malformed_responses_fail_loud(self):
        for bad in ("not json", "[]", "{}",
                    json.dumps({"type": "search"}),
                    json.dumps({"type": "search", "results": {}})):
            with self.assertRaises(ValueError):
                parse_aur_items(bad)

    def test_engagement_guards(self):
        payload = json.dumps({"version": 5, "type": "search",
                              "results": [
                                  _record("a-one", 1797760800,
                                          NumVotes=True),
                                  _record("a-two", 1797760800,
                                          NumVotes=-1),
                                  _record("a-three", 1797760800)]})
        items = parse_aur_items(payload)
        self.assertEqual([i["engagement"] for i in items], [0, 0, 0])


class TestCollectAur(unittest.TestCase):
    def test_window_sort_and_limit(self):
        calls = []

        def fetch(url):
            calls.append(url)
            return RESPONSE

        items = collect_aur("athena", reference=REF, fetcher=fetch)
        self.assertEqual(len(calls), 1)
        self.assertEqual([i["title"] for i in items],
                         ["athena-tool", "athena-lib"])
        limited = collect_aur("athena", reference=REF, limit=1,
                              fetcher=fetch)
        self.assertEqual([i["title"] for i in limited], ["athena-tool"])

    def test_collect_rejects_bad_arguments(self):
        with self.assertRaises(ValueError):
            collect_aur("athena", days=0, reference=REF,
                        fetcher=lambda url: RESPONSE)
        with self.assertRaises(ValueError):
            collect_aur("athena", limit=51, reference=REF,
                        fetcher=lambda url: RESPONSE)

    def test_items_load_into_brief_engine(self):
        items = collect_aur("athena", reference=REF,
                            fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items),
                                   reference=REF)
        self.assertEqual(len(brief.items), 2)


if __name__ == "__main__":
    unittest.main()
