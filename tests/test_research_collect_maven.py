"""RESEARCH-COLLECT-MAVEN-1: the Maven Central keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the API URL (plain query value, the fixed
rows=200 page size and the JSON flag, and no API key: no
credential is ever sent), the response parsing (title = the
artifact id <group>:<artifact>, date = the UTC calendar
date of the artifact's latest-version timestamp in epoch
milliseconds, text honestly empty because the response
carries no description, URL = the human detail page built
only from ids matching the Maven id rule, engagement
honestly 0 because the response returns no download or
engagement metric — versionCount counts versions and is
never presented as engagement — and the response's text /
ec token lists never read or briefed), the client-side
exact-window re-check, the newest-first client-side sort
(the API returns relevance order, not date order) and the
limit take, the limit cap of 50 (the shared cap), loud
failure on a malformed response, and the end-to-end
contract: collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_maven,
                                     items_to_json,
                                     maven_search_url,
                                     parse_maven_items)

REF = date(2026, 12, 21)


def _doc(group, artifact, stamp_ms, **extra):
    doc = {"id": f"{group}:{artifact}", "g": group, "a": artifact,
           "latestVersion": "1.0.0", "repositoryId": "central",
           "p": "jar", "versionCount": 12,
           "text": ["never", "briefed", "tokens"],
           "ec": [".jar", ".pom"]}
    if stamp_ms is not None:
        doc["timestamp"] = stamp_ms
    doc.update(extra)
    return doc


RESPONSE = json.dumps({"responseHeader": {"status": 0},
                       "response": {"numFound": 9, "start": 0,
                                    "docs": [
    _doc("com.example", "athena-core", 1796464800000),
    _doc("org.older", "older-lib", 1795597200000),
    _doc("io.athena", "scoped-lib", 1797588000000),
    _doc("bad group!", "bad-lib", 1797760800000),
    _doc("com.example", "bad artifact!", 1797760800000),
    _doc("com.example", "no-stamp", None),
    _doc("com.example", "string-stamp", "2026-12-20"),
    _doc("com.example", "stale-lib", 1790848800000),
    _doc("dev.athena", "fresh-lib", 1797760800000),
    "not an artifact row",
    {"g": "com.example", "timestamp": 1797760800000},
]}})


def fake_fetcher(seen):
    def fetch(url):
        seen.append(url)
        return RESPONSE
    return fetch


class TestUrl(unittest.TestCase):
    def test_params(self):
        url = maven_search_url("quantum", days=30,
                               reference=REF, limit=50)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.netloc, "search.maven.org")
        self.assertEqual(parts.path, "/solrsearch/select")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["q"], ["quantum"])
        self.assertEqual(params["rows"], ["200"])
        self.assertEqual(params["wt"], ["json"])
        self.assertNotIn("api_key", params)
        self.assertNotIn("access_token", params)

    def test_rejects_bad_arguments(self):
        for kwargs in ({"query": ""}, {"query": "  "},
                       {"query": "x", "days": 0},
                       {"query": "x", "limit": 0},
                       {"query": "x", "limit": 51}):
            with self.assertRaises(ValueError):
                maven_search_url(**kwargs)


class TestParse(unittest.TestCase):
    def test_item_mapping(self):
        items = parse_maven_items(RESPONSE)
        self.assertEqual(len(items), 5)
        first = items[0]
        self.assertEqual(first["source"], "Maven Central")
        self.assertEqual(first["title"], "com.example:athena-core")
        self.assertEqual(first["date"], "2026-12-05")
        self.assertEqual(
            first["url"],
            "https://central.sonatype.com/artifact/"
            "com.example/athena-core")
        self.assertEqual(first["text"], "")
        self.assertEqual(first["engagement"], 0)

    def test_token_lists_never_briefed(self):
        blob = json.dumps(parse_maven_items(RESPONSE))
        self.assertNotIn("never", blob)
        self.assertNotIn("briefed", blob)
        self.assertNotIn("tokens", blob)

    def test_empty_results_parse_empty(self):
        self.assertEqual(
            parse_maven_items('{"response": {"docs": []}}'), [])

    def test_malformed_response_fails_loud(self):
        for bad in ("not json", "[]", "{}", '{"response": {}}',
                    '{"response": {"docs": {}}}', "42"):
            with self.assertRaises(ValueError):
                parse_maven_items(bad)


class TestCollectEndToEnd(unittest.TestCase):
    def test_collect_windows_and_sorts_newest_first(self):
        seen = []
        items = collect_maven("quantum", reference=REF,
                              fetcher=fake_fetcher(seen))
        self.assertEqual(len(seen), 1)
        titles = [i["title"] for i in items]
        self.assertNotIn("com.example:stale-lib", titles)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18",
                          "2026-12-05", "2026-11-25"])

    def test_collect_takes_limit_after_sort(self):
        items = collect_maven("quantum", reference=REF, limit=2,
                              fetcher=fake_fetcher([]))
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18"])

    def test_collect_rejects_bad_window(self):
        with self.assertRaises(ValueError):
            collect_maven("x", days=0, reference=REF,
                          fetcher=fake_fetcher([]))

    def test_brief_loads_collected_items(self):
        items = collect_maven("quantum", reference=REF,
                              fetcher=fake_fetcher([]))
        brief = load_research_text(items_to_json(items), days=30,
                                   reference=REF)
        lines = brief.brief(10)
        self.assertTrue(
            any("com.example:athena-core" in line for line in lines))
        self.assertEqual(brief.blocked_count, 0)


if __name__ == "__main__":
    unittest.main()
