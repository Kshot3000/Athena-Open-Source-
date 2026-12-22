"""RESEARCH-COLLECT-NVD-1: the NIST NVD CVE keyless collector.

The fetcher is injected in every test — no test touches the
network. Covers the search URL (plain keyword value, fixed
page size of 50, the publication-date window parameters, no
API key: no credential is ever sent), the response parsing
(title = the validated CVE id, date = the calendar date of
the record's ``published`` timestamp, text = the English
``descriptions`` entry cleaned — a non-English description
is never briefed in its place and a record with no English
description is honestly empty; URL = rebuilt
``https://nvd.nist.gov/vuln/detail/<id>`` from the validated
id only, no served link field is ever used; engagement is
honestly 0 — the CVSS ``metrics`` are severity, never
engagement; records whose ``vulnStatus`` is ``Rejected``
are skipped; the ``sourceIdentifier`` field, which carries
submitter email addresses, is never read), the client-side
exact-window re-check, the newest-first sort and the limit
take, the limit cap of 50 (the shared cap), loud failure on
a malformed response, and the end-to-end contract:
collected items load into the brief engine.
"""
import json
import unittest
import urllib.parse
from datetime import date

from athena.research import load_research_text
from athena.research_collect import (collect_nvd,
                                     items_to_json,
                                     nvd_search_url,
                                     parse_nvd_items)

REF = date(2026, 12, 21)


def _cve(cve_id, stamp, **extra):
    row = {"id": cve_id, "published": stamp,
           "lastModified": "2026-12-21T00:00:00.000",
           "vulnStatus": "Analyzed",
           "sourceIdentifier": "never-read@example.invalid",
           "descriptions": [
               {"lang": "es", "value": "Nunca se presenta."},
               {"lang": "en", "value": "An English &amp; plain\n"
                                      "description."}],
           "metrics": {"cvssMetricV31": [
               {"cvssData": {"baseScore": 9.8}}]},
           "references": [
               {"url": "https://example.invalid/never-used",
                "source": "never-read@example.invalid"}]}
    row.update(extra)
    return {"cve": row}


RESPONSE = json.dumps({"totalResults": 11, "vulnerabilities": [
    _cve("CVE-2026-12345", "2026-12-20T05:00:00.000"),
    _cve("CVE-2026-1234", "2026-11-22T10:00:00.000"),
    _cve("CVE-2026-99999", "2026-09-01T08:00:00.000"),
    _cve("CVE-2026-22222", None),
    _cve("CVE-2026-33333", "2026-12-20"),
    _cve("CVE-2026-44444", "2026-12-20T25:00:00.000"),
    _cve("CVE-26-12345", "2026-12-20T09:04:00.000"),
    _cve("CVE-2026-123", "2026-12-20T09:04:00.000"),
    _cve("not-a-cve", "2026-12-20T09:04:00.000"),
    _cve("CVE-2026-55555", "2026-12-19T08:00:00.000",
         vulnStatus="Rejected"),
    _cve("CVE-2026-66666", "2026-12-18T08:00:00.000",
         descriptions=[{"lang": "es", "value": "Solo español."}]),
    "not a dict",
    {"no_cve": True},
]})


class TestNvdSearchUrl(unittest.TestCase):
    def test_url_carries_query_page_and_window(self):
        url = nvd_search_url("openssl", days=30, reference=REF)
        parts = urllib.parse.urlparse(url)
        self.assertEqual(parts.scheme, "https")
        self.assertEqual(parts.netloc, "services.nvd.nist.gov")
        self.assertEqual(parts.path, "/rest/json/cves/2.0")
        params = urllib.parse.parse_qs(parts.query)
        self.assertEqual(params["keywordSearch"], ["openssl"])
        self.assertEqual(params["resultsPerPage"], ["50"])
        self.assertEqual(params["pubStartDate"],
                         ["2026-11-22T00:00:00.000"])
        self.assertEqual(params["pubEndDate"],
                         ["2026-12-21T23:59:59.999"])
        self.assertNotIn("apiKey", params)
        self.assertNotIn("api_key", parts.query)

    def test_blank_query_rejected(self):
        with self.assertRaises(ValueError):
            nvd_search_url("   ", reference=REF)

    def test_bad_window_and_limit_rejected(self):
        with self.assertRaises(ValueError):
            nvd_search_url("openssl", days=0, reference=REF)
        with self.assertRaises(ValueError):
            nvd_search_url("openssl", limit=0, reference=REF)
        with self.assertRaises(ValueError):
            nvd_search_url("openssl", limit=51, reference=REF)


class TestParseNvdItems(unittest.TestCase):
    def test_parses_shape_and_skips_unhonest_rows(self):
        # Parsing does not window: the stale 2026-09-01 row is a
        # well-formed item here and collect_nvd windows it out.
        # The Rejected row is skipped here.
        items = parse_nvd_items(RESPONSE)
        self.assertEqual(len(items), 4)
        first = items[0]
        self.assertEqual(first["source"], "NIST NVD")
        self.assertEqual(first["date"], "2026-12-20")
        self.assertEqual(first["title"], "CVE-2026-12345")
        self.assertEqual(first["text"],
                         "An English & plain description.")
        self.assertEqual(
            first["url"],
            "https://nvd.nist.gov/vuln/detail/CVE-2026-12345")
        self.assertEqual(first["engagement"], 0)

    def test_no_english_description_is_honestly_empty(self):
        items = parse_nvd_items(RESPONSE)
        rows = [i for i in items if i["title"] == "CVE-2026-66666"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["text"], "")

    def test_malformed_response_fails_loud(self):
        with self.assertRaises(ValueError):
            parse_nvd_items("not json")
        with self.assertRaises(ValueError):
            parse_nvd_items(json.dumps({"vulnerabilities": "nope"}))
        with self.assertRaises(ValueError):
            parse_nvd_items(json.dumps(["no vulnerabilities key"]))


class TestCollectNvd(unittest.TestCase):
    def test_windows_sorts_and_caps(self):
        seen = []

        def fetch(url):
            seen.append(url)
            return RESPONSE

        items = collect_nvd("openssl", days=30, reference=REF,
                            limit=1, fetcher=fetch)
        self.assertEqual(len(seen), 1)  # exactly one request
        self.assertEqual([i["title"] for i in items],
                         ["CVE-2026-12345"])
        # 2026-11-22 is the first day of a 30-day window ending
        # 2026-12-21 (inclusive).
        items = collect_nvd("openssl", days=30, reference=REF,
                            limit=50, fetcher=fetch)
        self.assertEqual([i["date"] for i in items],
                         ["2026-12-20", "2026-12-18", "2026-11-22"])

    def test_bad_arguments_rejected_before_fetch(self):
        def boom(url):
            raise AssertionError("must not fetch")
        with self.assertRaises(ValueError):
            collect_nvd("openssl", days=0, reference=REF,
                        fetcher=boom)
        with self.assertRaises(ValueError):
            collect_nvd("openssl", limit=51, reference=REF,
                        fetcher=boom)

    def test_fetcher_returning_no_text_fails_loud(self):
        with self.assertRaises(ValueError):
            collect_nvd("openssl", reference=REF,
                        fetcher=lambda url: None)

    def test_items_load_into_brief_engine(self):
        items = collect_nvd("openssl", reference=REF,
                            fetcher=lambda url: RESPONSE)
        brief = load_research_text(items_to_json(items))
        self.assertTrue(brief.items)


if __name__ == "__main__":
    unittest.main()
