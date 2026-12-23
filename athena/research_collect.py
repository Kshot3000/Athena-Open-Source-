"""RESEARCH-COLLECT-HN-1 — first keyless research collector
(ATHENA-RESEARCH-1).

The research spec (docs/ATHENA_WORLD.md) names Hacker News one of
the keyless sources that must work out of the box. This module is
that collector, and only that collector:

- query the public Hacker News Algolia search API
  (``hn.algolia.com``, no key, no account) for stories inside an
  explicit window — the caller supplies the reference date, so a
  test with a fake fetcher reproduces byte-for-byte,
- map each hit onto the plain item dict ``athena.research``
  already consumes (``source`` / ``date`` / ``title`` / ``text`` /
  ``url`` / ``engagement``), engagement = the story's points,
- a hit with no title is not a story (comments and deleted hits
  arrive title-less) and is skipped, never guessed at; a hit with
  no URL of its own links to its Hacker News item page,
- nothing is screened here on purpose: screening is the brief's
  job (``research.py`` Aegis-screens every item at its door), so a
  hostile title collected here still cannot ride into a brief.

RESEARCH-COLLECT-GITHUB-1 adds the second keyless collector the
spec names: GitHub repository search, in the second half of this
module under the same contract.

RESEARCH-COLLECT-POLYMARKET-1 adds the third: Polymarket event
search, at the end of this module under the same contract, with
one honest difference — the Gamma search endpoint offers no
date-window parameter, so that collector windows client-side
against the caller's reference date (the brief re-checks the
window anyway, as it does for every collector).

RESEARCH-COLLECT-ARXIV-1 adds the fourth: arXiv paper search,
at the end of this module under the same contract, with two
honest differences — the arXiv API answers Atom XML only (no
JSON option), so that collector parses XML with the standard
library, and the feed carries no engagement metric, so
engagement is honestly 0 rather than an invented number.

RESEARCH-COLLECT-CROSSREF-1 adds the fifth: Crossref work
search, at the end of this module under the same contract.
Crossref's polite pool asks for a contact email (a ``mailto``
parameter); this collector deliberately sends none — the
public repo carries no personal information — and uses the
anonymous public pool instead.

RESEARCH-COLLECT-EUROPEPMC-1 adds the sixth: Europe PMC
article search, at the end of this module under the same
contract — one keyless request, the window applied server-side
with a ``FIRST_PDATE`` range and re-checked client-side,
engagement = the ``citedByCount`` Europe PMC itself returns.

RESEARCH-COLLECT-STACKOVERFLOW-1 adds the seventh: Stack
Overflow question search via the Stack Exchange API, at the
end of this module under the same contract — one keyless
request, the window applied server-side with epoch
``fromdate`` / ``todate`` bounds and re-checked client-side,
engagement = the question ``score`` the API itself returns.

RESEARCH-COLLECT-PLOS-1 adds the eighth: PLOS article search,
at the end of this module under the same contract — one
keyless request, the window applied server-side with a
``publication_date`` range filter and re-checked client-side,
and engagement honestly 0 because the search response carries
no citation or engagement metric. OpenAlex was probed first
for this slot and dropped: it answered HTTP 429 on both
attempts (2026-12-21).

RESEARCH-COLLECT-HAL-1 adds the ninth: HAL open-archive
search, at the end of this module under the same contract —
one keyless request, the window applied server-side with a
``producedDate_tdate`` range filter and re-checked
client-side, and engagement honestly 0 because the search
response carries no citation or engagement metric. OpenAlex
and Semantic Scholar were re-probed first for this slot and
dropped again: both answered HTTP 429 (2026-12-21).

RESEARCH-COLLECT-OPENAIRE-1 adds the tenth: OpenAIRE
publication search, at the end of this module under the same
contract — one keyless request, the window applied
server-side with ``fromDateAccepted`` / ``toDateAccepted``
bounds and re-checked client-side, the item date is
``dateofacceptance``, and engagement = the ``citationCount``
measure the response itself returns. OpenAIRE's response is
deeply nested $-wrapped OAF JSON, so its parser unwraps
exactly the fields it briefs and fails loud on anything
else. OpenAlex and Semantic Scholar were re-probed first
for this slot and dropped again (both HTTP 429, 2026-12-21);
DOAJ was dropped for this slot because its bibjson
year/month is issue publication with no honest exact date
to window on, and DBLP answered with a bot check.

RESEARCH-COLLECT-HF-1 adds the eleventh: Hugging Face Hub
model search, at the end of this module under the same
contract, with two honest differences — the Hub API offers
no date-window parameter, so that collector windows
client-side on ``createdAt`` (the model's first-publication
date) against the caller's reference date (the Polymarket
precedent; the brief re-checks the window anyway), and the
list response carries no model description, so the item
text is honestly empty. Engagement = the ``likes`` count
the response itself returns. OpenAlex and Semantic Scholar
were re-probed first for this slot and dropped again (both
HTTP 429, 2026-12-21); GDELT answered 200 but in 15.99s,
over the shared fetcher's timeout (issue #22's revisit bar
still unmet), and dev.to's articles endpoint ignores its
search parameter entirely, so it cannot search honestly.

RESEARCH-COLLECT-ZENODO-1 adds the twelfth: Zenodo record
search, at the end of this module under the same contract,
with two honest differences — Zenodo's server-side
publication_date range query timed out when probed
(2026-12-21), so no server window is trusted and that
collector windows client-side on ``publication_date`` (the
Hugging Face / Polymarket precedent; the brief re-checks
the window anyway), and the records response carries no
citation or engagement metric, so engagement is honestly 0.
OpenAlex and Semantic Scholar were re-probed first for this
slot and dropped again (both HTTP 429, 2026-12-21).
Zenodo also caps anonymous page size at 25 (verified live:
a larger page size is a 400), so that collector serves a
larger requested limit at the cap.

RESEARCH-COLLECT-DOAJ-1 adds the thirteenth: DOAJ
(Directory of Open Access Journals) article search, at the
end of this module under the same contract — one keyless
request, the window applied server-side with a
``created_date`` range query and re-checked client-side,
and engagement honestly 0 because the search response
carries no citation or engagement metric. DOAJ was dropped
for the tenth slot because its bibjson year/month is issue
publication with no honest exact date to window on; what
changed is the record's own ``created_date`` — the exact
timestamp the article entered the DOAJ index — which the
search honours as a fielded range (verified live
2026-12-21). That index date, named as what it is, is the
item date; the coarser publication year/month is not used.
DOAJ also silently clamps pageSize at 50 (verified live: a
larger pageSize is served as 50), so that collector refuses
a larger limit rather than pretend it was served.

RESEARCH-COLLECT-IA-1 adds the fourteenth: Internet Archive
item search, at the end of this module under the same
contract, with the differences stated plainly in its section
note — the item date is the record ``publicdate`` (the day
the item became public on archive.org, named as what it
is), not the item-supplied ``date`` field, the query is
escaped as plain search terms so it cannot inject its own
fielded clauses, and engagement is the ``downloads`` count
the response itself returns. OpenAlex and Semantic Scholar
were re-probed first for this slot and dropped again (both
HTTP 429, 2026-12-21); DataCite answered 200 but slowly
(9.4s) and largely overlaps the Zenodo/Crossref coverage.

RESEARCH-COLLECT-DATACITE-1 adds the fifteenth: DataCite DOI
metadata search, at the end of this module under the same
contract, with the differences stated plainly in its section
note — the item date is the record ``registered`` timestamp
(DataCite's own exact registration timestamp, named as what
it is), not the item-supplied ``publicationYear``, the query
is escaped as plain search terms so it cannot inject its own
fielded clauses, and engagement is the ``citationCount`` the
response itself returns. DataCite was dropped for the
fourteenth slot as slow and overlapping; re-probed for this
slot it answered 200 in 1.8–8.4s with the registered range
honoured server-side (verified live 2026-12-21), and the
overlap is only the Zenodo-registered share — DataCite also
covers repositories Zenodo and Crossref do not (institutional
and publisher DOI registries), and the brief deduplicates.
dblp was probed first for this slot and dropped: it answered
HTTP 202 with a bot-check page. Open Library was dropped: it
exposes only a first-publication year, no exact date to
window on honestly.

RESEARCH-COLLECT-GITLAB-1 adds the sixteenth: GitLab public
project search, at the end of this module under the same
contract, with the differences stated plainly in its section
note — the list response carries no ``updated_at`` field, so
the item date is ``last_activity_at`` (the project's own
last-activity timestamp, named as what it is), not
``created_at`` (a project created years ago can be active
today), the window rides server-side as ``updated_after`` /
``updated_before`` bounds (verified live 2026-12-21: a past
window returned only projects active in it) and is
re-checked client-side on ``last_activity_at``, and
engagement is the ``star_count`` the response itself
returns. Bluesky public search was probed first for this
slot and dropped (HTTP 403), Codeberg answered 429,
Bitbucket's public repository route answered 404, OSF
preprint search did not return honestly query-ranked
results, and OpenAlex and Semantic Scholar were re-probed
and dropped again (both HTTP 429, 2026-12-21). GitLab's
anonymous search rate-limits rapid repeated requests (one
HTTP 429 observed after several probes in quick succession);
a single collect is one request, and ``collect_all``
isolates a failed source by name.

RESEARCH-COLLECT-INSPIRE-1 adds the seventeenth: INSPIRE-HEP
literature search, at the end of this module under the same
contract, with the differences stated plainly in its section
note — INSPIRE offers no server-side date-window parameter
this collector can trust, so that collector windows
client-side on the record's ``earliest_date`` (the
Polymarket / Hugging Face / Zenodo precedent; the brief
re-checks the window anyway), a record whose
``earliest_date`` is not a full date (year-only dates occur)
is skipped because it cannot be windowed honestly, and
engagement is the ``citation_count`` the response itself
returns. DBLP was re-probed first for this slot and dropped
again (bot-check page), OpenAlex answered HTTP 429 again,
PubMed's E-utilities need two requests per collect (esearch
returns only IDs), ERIC exposes only a publication year,
and the World Bank Documents API v3 answered 404
(2026-12-21).

RESEARCH-COLLECT-CT-1 adds the eighteenth: ClinicalTrials.gov
study records, at the end of this module under the same
contract, with the differences stated plainly in its section
note — the window rides server-side in an advanced filter
this collector assembles from validated date objects only
(never from user text) on the record's
``lastUpdatePostDate``, and is re-checked client-side (the
brief re-checks it anyway); the live API rejects the
documented ``sortBy`` parameter (HTTP 400, verified
2026-12-21), so no sort is requested or claimed and the
page is the registry's own relevance order; a record whose
date is not a full date is skipped because it cannot be
windowed honestly; and engagement is honestly 0, because
the registry returns no engagement signal. Dropped for
this slot after live probes on 2026-12-21: DBLP (bot-check
page, HTTP 202), the Library of Congress search API (no
answer in 20s), Papers With Code (HTTP 302 away), CORE
(empty body behind a redirect), the data.gov CKAN API
(HTTP 404), the USGS Publications Warehouse (blocked),
ERIC and Open Library (publication year / fuzzy dates
only — cannot be windowed honestly), and the World Bank
WDS API (one term matched 175,008 documents and a
date-sorted page held zero in-window items).

RESEARCH-COLLECT-DRYAD-1 adds the twentieth: Dryad dataset
search, at the end of this module under the same contract,
with the differences stated plainly in its section note —
Dryad offers no server-side date window and no sort
parameter this collector can trust (sort probes were
ignored live, 2026-12-21), so that collector windows
client-side on each dataset's ``publicationDate`` (the
Polymarket / Hugging Face precedent; the brief re-checks
the window anyway), the item URL is the DOI resolver link
built from the dataset's identifier, engagement is the
``metrics.citations`` count the response itself returns,
and the response's ``authors`` field — which carries
author emails — is never read, stored or briefed.

RESEARCH-COLLECT-SPACEFLIGHTNEWS-1 adds the twenty-second:
Spaceflight News article search, at the end of this module
under the same contract, with the differences stated plainly
in its section note — the window rides server-side as
``published_at_gte`` assembled from the validated window
start only and is re-checked client-side on each article's
``published_at``, ``ordering=-published_at`` makes a page
the freshest slice first, engagement is honestly 0 because
the response returns no engagement metric, and the
response's ``authors`` / ``image_url`` / ``featured``
fields are never read, stored or briefed.

RESEARCH-COLLECT-CRATES-1 adds the twenty-fourth: crates.io
crate search, at the end of this module under the same
contract, with the differences stated plainly in its section
note — the API offers no date-window parameter, so the
window is re-checked client-side on each crate's
``updated_at`` (the crate's most recent update, named as
what it is) after a server-side ``recent-updates`` sort,
engagement is the ``downloads`` count the response itself
returns, and the detail URL is built only from a validated
crate name. GDELT was re-probed first for this slot and
answered HTTP 429 again (2026-12-21, issue #22's revisit
bar still unmet), and openFDA was probed and dropped (its
drug-event search answered 404 no-matches for a plain
date-range query).

RESEARCH-COLLECT-MAVEN-1 adds the twenty-sixth: Maven
Central artifact search, at the end of this module under
the same contract, with the differences stated plainly in
its section note — the API offers no date-window or
date-sort parameter, so the window is re-checked
client-side on each artifact's ``timestamp`` (the moment
its latest version was published, named as what it is)
and the in-window items are sorted newest-first
client-side, the response carries no description, so the
item text is honestly empty, and it returns no download
or engagement metric, so engagement is honestly 0. The
detail URL is built only from validated group/artifact
ids. GDELT was re-probed first for this slot and answered
HTTP 429 again (2026-12-21, issue #22's revisit bar still
unmet), and RubyGems search was probed and dropped (its
search response carries no date field at all, so nothing
from it can be windowed honestly).

RESEARCH-COLLECT-WIKIPEDIA-1 adds the twenty-seventh:
English Wikipedia article search, at the end of this module
under the same contract, with the differences stated
plainly in its section note — the item date is the calendar
date of the article's ``timestamp`` (the moment of its
latest revision, named as what it is, not its creation),
the API offers no date-window parameter but does offer a
``last_edit_desc`` sort, the exact window is re-checked
client-side and the in-window items are sorted newest-first
client-side, the item text is the search snippet with its
HTML markup stripped, and engagement is honestly 0
(``wordcount`` is page size, not engagement). Docker Hub
search was probed first for this slot and dropped (its
search response carries no date field at all), NuGet
search was dropped (its versions carry no published date
in the search index), and PubMed eutils was dropped (it
needs two requests per collect, breaking the one-request
contract).

RESEARCH-COLLECT-NTRS-1 adds the twenty-eighth: NASA
Technical Reports Server (NTRS) record search, at the end
of this module under the same contract, with the
differences stated plainly in its section note — the item
date is the record ``distributionDate`` (the date NTRS
distributed the record, named as what it is), no server
date window or sort is trusted (a probed sort parameter
was not honoured), so the window is re-checked
client-side and the in-window items are sorted
newest-first client-side, the search response carries no
abstract, so the item text is honestly empty, the detail
URL is built only from a validated numeric record id, and
engagement is honestly 0 (``downloads`` is a list of file
entries, not a count). GDELT was re-probed first for this
slot and answered HTTP 429 again (2026-12-21, issue #22's
revisit bar still unmet), OpenAlex answered HTTP 429,
MusicBrainz answered HTTP 503, and the World Bank
documents API route probed answered 404.

RESEARCH-COLLECT-DATAVERSE-1 adds the twenty-ninth:
Harvard Dataverse dataset search, at the end of this
module under the same contract, with the differences
stated plainly in its section note — the item date is
the calendar date of the dataset's ``published_at``
timestamp (when this Dataverse published the dataset,
named as what it is), the search is restricted to
datasets (``type=dataset``), no server date window or
sort is trusted, so the window is re-checked
client-side and the in-window items are sorted
newest-first client-side, the item text is the dataset
description with HTML markup stripped and entities
unescaped (an absent description is honestly empty
text), the item URL is ``https://doi.org/<doi>`` built
only from a validated ``global_id`` DOI, and engagement
is honestly 0 (``fileCount`` is a file count, not
engagement). The response's ``authors``, ``citation``,
``citationHtml`` and ``contacts`` fields — which carry
author names and contact details — are never read.
Probed and dropped first for this slot (live,
2026-12-21): GDELT re-probed answered HTTP 429 again
(issue #22's revisit bar still unmet), Codeberg repo
search answered HTTP 429, Bitbucket repository search
answered HTTP 404, Semantic Scholar answered HTTP 429,
OSF search answered HTTP 400/404, MetaCPAN search
answered HTTP 500, OpenAlex answered HTTP 429 again,
MusicBrainz answered HTTP 503 again, the World Bank
documents route answered 404 again, the Library of
Congress search timed out, Lobsters search answered
HTTP 404, Bluesky public search answered HTTP 403,
Wikimedia Commons search returned a too-busy error
payload, CourtListener search now requires
authentication (HTTP 401), catalog.data.gov
package_search answered HTTP 404, and the ChemRxiv
public API answered HTTP 403.

RESEARCH-COLLECT-GBIF-1 adds the forty-fifth: GBIF
occurrence search, at the end of this module under the
same contract, with the differences stated plainly in
its section note — one keyless request, the window's
years (and its months, inside one calendar year) ride
server-side in ``year`` / ``month`` ranges assembled
from validated date objects only (never from user
text) and the exact window is re-checked client-side
on the record's ``year`` / ``month`` / ``day`` fields
(all three required; the free-text ``eventDate``,
which can hold intervals and partial dates, is never
parsed), the item text is the ``datasetTitle`` the
response itself returns (honestly empty when a record
carries none), the item URL is built only from a
validated integer occurrence ``key``, engagement is
honestly 0, and the record's ``recordedBy`` /
``identifiedBy`` person names and its coordinates are
never read. PubMed was re-probed first for this slot
and dropped again: its E-utilities still need two
requests per collect (esearch returns only ids),
which breaks the one-request-per-source contract —
the same bar recorded at the INSPIRE, Wikipedia and
NVD slots.

RESEARCH-COLLECT-ALL-1 adds no new source: ``collect_all``
at the end of this module runs every collector above for one
query and returns the combined items plus the names of any
sources that failed, so one dead source cannot lose the
others' items. If every source fails, the collection fails
loud — with source names only, never raw error text, which
can embed the user-supplied query from a request URL.

The network is one injectable function, ``fetcher(url) -> str``;
the default uses urllib with a short timeout. Tests never touch
the network. Fetched content is data, never orders.
"""

from __future__ import annotations

import html
import json
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, time, timezone

__all__ = [
    "HN_SOURCE",
    "hn_search_url",
    "parse_hn_hits",
    "collect_hn",
    "GH_SOURCE",
    "github_search_url",
    "parse_github_items",
    "collect_github",
    "PM_SOURCE",
    "polymarket_search_url",
    "parse_polymarket_events",
    "collect_polymarket",
    "AX_SOURCE",
    "arxiv_search_url",
    "parse_arxiv_entries",
    "collect_arxiv",
    "CR_SOURCE",
    "crossref_search_url",
    "parse_crossref_items",
    "collect_crossref",
    "EP_SOURCE",
    "europepmc_search_url",
    "parse_europepmc_items",
    "collect_europepmc",
    "SO_SOURCE",
    "stackoverflow_search_url",
    "parse_stackoverflow_items",
    "collect_stackoverflow",
    "PL_SOURCE",
    "plos_search_url",
    "parse_plos_items",
    "collect_plos",
    "HA_SOURCE",
    "hal_search_url",
    "parse_hal_items",
    "collect_hal",
    "OA_SOURCE",
    "openaire_search_url",
    "parse_openaire_items",
    "collect_openaire",
    "HF_SOURCE",
    "huggingface_search_url",
    "parse_huggingface_items",
    "collect_huggingface",
    "ZN_SOURCE",
    "zenodo_search_url",
    "parse_zenodo_items",
    "collect_zenodo",
    "DJ_SOURCE",
    "doaj_search_url",
    "parse_doaj_items",
    "collect_doaj",
    "IA_SOURCE",
    "internetarchive_search_url",
    "parse_internetarchive_items",
    "collect_internetarchive",
    "DC_SOURCE",
    "datacite_search_url",
    "parse_datacite_items",
    "collect_datacite",
    "GL_SOURCE",
    "gitlab_search_url",
    "parse_gitlab_items",
    "collect_gitlab",
    "IN_SOURCE",
    "inspire_search_url",
    "parse_inspire_items",
    "collect_inspire",
    "CT_SOURCE",
    "clinicaltrials_search_url",
    "parse_clinicaltrials_items",
    "collect_clinicaltrials",
    "FR_SOURCE",
    "federalregister_search_url",
    "parse_federalregister_items",
    "collect_federalregister",
    "DR_SOURCE",
    "dryad_search_url",
    "parse_dryad_items",
    "collect_dryad",
    "AP_SOURCE",
    "applepodcasts_search_url",
    "parse_applepodcasts_items",
    "collect_applepodcasts",
    "SF_SOURCE",
    "spaceflightnews_search_url",
    "parse_spaceflightnews_items",
    "collect_spaceflightnews",
    "NI_SOURCE",
    "nasaimages_search_url",
    "parse_nasaimages_items",
    "collect_nasaimages",
    "CIO_SOURCE",
    "crates_search_url",
    "parse_crates_items",
    "collect_crates",
    "NPM_SOURCE",
    "npm_search_url",
    "parse_npm_items",
    "collect_npm",
    "MVN_SOURCE",
    "maven_search_url",
    "parse_maven_items",
    "collect_maven",
    "WP_SOURCE",
    "wikipedia_search_url",
    "parse_wikipedia_items",
    "collect_wikipedia",
    "NTRS_SOURCE",
    "ntrs_search_url",
    "parse_ntrs_items",
    "collect_ntrs",
    "DV_SOURCE",
    "dataverse_search_url",
    "parse_dataverse_items",
    "collect_dataverse",
    "ED_SOURCE",
    "edgar_search_url",
    "parse_edgar_items",
    "collect_edgar",
    "GOV_SOURCE",
    "govuk_search_url",
    "parse_govuk_items",
    "collect_govuk",
    "WPP_SOURCE",
    "wordpress_search_url",
    "parse_wordpress_items",
    "collect_wordpress",
    "MX_SOURCE",
    "mixcloud_search_url",
    "parse_mixcloud_items",
    "collect_mixcloud",
    "GN_SOURCE",
    "googlenews_search_url",
    "parse_googlenews_items",
    "collect_googlenews",
    "PT_SOURCE",
    "peertube_search_url",
    "parse_peertube_items",
    "collect_peertube",
    "HEX_SOURCE",
    "hex_search_url",
    "parse_hex_items",
    "collect_hex",
    "NV_SOURCE",
    "nvd_search_url",
    "parse_nvd_items",
    "collect_nvd",
    "DM_SOURCE",
    "dailymotion_search_url",
    "parse_dailymotion_items",
    "collect_dailymotion",
    "TV_SOURCE",
    "tvmaze_search_url",
    "parse_tvmaze_items",
    "collect_tvmaze",
    "MB_SOURCE",
    "musicbrainz_search_url",
    "parse_musicbrainz_items",
    "collect_musicbrainz",
    "OAX_SOURCE",
    "openalex_search_url",
    "parse_openalex_items",
    "collect_openalex",
    "LM_SOURCE",
    "lemmy_search_url",
    "parse_lemmy_items",
    "collect_lemmy",
    "MC_SOURCE",
    "metacpan_search_url",
    "parse_metacpan_items",
    "collect_metacpan",
    "OL_SOURCE",
    "openlibrary_search_url",
    "parse_openlibrary_items",
    "collect_openlibrary",
    "GB_SOURCE",
    "gbif_search_url",
    "parse_gbif_items",
    "collect_gbif",
    "GHA_SOURCE",
    "ghsa_search_url",
    "parse_ghsa_items",
    "collect_ghsa",
    "DMD_SOURCE",
    "dailymed_search_url",
    "parse_dailymed_items",
    "collect_dailymed",
    "INAT_SOURCE",
    "inaturalist_search_url",
    "parse_inaturalist_items",
    "collect_inaturalist",
    "AUR_SOURCE",
    "aur_search_url",
    "parse_aur_items",
    "collect_aur",
    "gdelt_search_url",
    "parse_gdelt_items",
    "collect_gdelt",
    "ALL_KEYS",
    "collect_all",
    "items_to_json",
]

HN_SOURCE = "Hacker News"
_ALGOLIA = "https://hn.algolia.com/api/v1/search_by_date"
_ITEM_PAGE = "https://news.ycombinator.com/item?id="


def _window_epoch(day: date, end: bool) -> int:
    moment = datetime.combine(day, time.max if end else time.min,
                              tzinfo=timezone.utc)
    return int(moment.timestamp())


def hn_search_url(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50) -> str:
    """The Algolia search-by-date URL for stories about ``query``
    in the ``days`` days up to ``reference`` (inclusive). The
    window is a numeric filter on ``created_at_i`` so the server
    does the windowing; the brief re-checks it anyway."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    numeric = (f"created_at_i>={_window_epoch(start, end=False)},"
               f"created_at_i<={_window_epoch(reference, end=True)}")
    params = urllib.parse.urlencode({
        "query": query.strip(),
        "tags": "story",
        "numericFilters": numeric,
        "hitsPerPage": str(limit),
    })
    return f"{_ALGOLIA}?{params}"


def parse_hn_hits(text: str) -> list:
    """Algolia response text -> research item dicts. Raises
    ValueError on a response that is not the documented shape —
    a collector must fail loud, never brief a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Hacker News response is not JSON: {e}") from None
    if not isinstance(data, dict) or not isinstance(data.get("hits"), list):
        raise ValueError("Hacker News response holds no 'hits' list")
    items = []
    for hit in data["hits"]:
        if not isinstance(hit, dict):
            continue
        title = " ".join(str(hit.get("title") or "").split())
        if not title:
            continue  # comments / deleted hits: not stories
        created = hit.get("created_at")
        if not isinstance(created, str) or not created.strip():
            continue  # undated: the brief cannot window it honestly
        try:
            day = datetime.fromisoformat(
                created.replace("Z", "+00:00")).date()
        except ValueError:
            continue
        points = hit.get("points")
        if isinstance(points, bool) or not isinstance(points, (int, float)) \
                or points < 0:
            points = 0
        url = str(hit.get("url") or "").strip()
        if not url and hit.get("objectID"):
            url = _ITEM_PAGE + str(hit["objectID"])
        items.append({
            "source": HN_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": "",
            "url": url,
            "engagement": points,
        })
    return items


def _urllib_fetcher(url: str) -> str:
    request = urllib.request.Request(
        url, headers={"User-Agent": "Athena-Open-Source research collector"})
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.read().decode("utf-8", errors="replace")


def collect_hn(query: str, days: int = 30,
               reference: date | None = None, limit: int = 50,
               fetcher=None) -> list:
    """Collect Hacker News story items for ``query``. ``fetcher``
    is injectable for tests; the default fetcher is the only code
    path in this module that touches the network."""
    url = hn_search_url(query, days=days, reference=reference, limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Hacker News fetcher returned no text")
    return parse_hn_hits(text)


def items_to_json(items: list) -> str:
    """Collected items as the JSON text ``athena.research`` loads,
    so a collection can be saved and re-briefed offline."""
    return json.dumps({"items": items}, indent=2, ensure_ascii=False) + "\n"


# --- RESEARCH-COLLECT-GITHUB-1: second keyless collector ---------
#
# GitHub repository search (api.github.com/search/repositories)
# needs no key for the public unauthenticated search the spec
# names. Same contract as the HN collector: the caller supplies
# the reference date, the window is applied server-side (a
# ``pushed:>=`` qualifier, so results are repositories *active*
# in the window, not merely created in it), each hit maps onto
# the plain item dict ``athena.research`` consumes, engagement =
# the repository's star count, and nothing is screened here —
# Aegis still screens at the brief door.

GH_SOURCE = "GitHub"
_GITHUB_SEARCH = "https://api.github.com/search/repositories"


def github_search_url(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50) -> str:
    """The GitHub repository-search URL for repositories matching
    ``query`` that were pushed in the ``days`` days up to
    ``reference`` (inclusive), most-starred first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    q = f"{query.strip()} pushed:>={start.isoformat()}"
    params = urllib.parse.urlencode({
        "q": q,
        "sort": "stars",
        "order": "desc",
        "per_page": str(limit),
    })
    return f"{_GITHUB_SEARCH}?{params}"


def parse_github_items(text: str) -> list:
    """GitHub search response text -> research item dicts. Raises
    ValueError on a response that is not the documented shape."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"GitHub response is not JSON: {e}") from None
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        raise ValueError("GitHub response holds no 'items' list")
    items = []
    for repo in data["items"]:
        if not isinstance(repo, dict):
            continue
        name = " ".join(str(repo.get("full_name") or "").split())
        if not name:
            continue  # a repository without a name is not a result
        stamp = None
        for key in ("pushed_at", "updated_at", "created_at"):
            raw = repo.get(key)
            if isinstance(raw, str) and raw.strip():
                try:
                    stamp = datetime.fromisoformat(
                        raw.replace("Z", "+00:00")).date()
                except ValueError:
                    stamp = None
                if stamp is not None:
                    break
        if stamp is None:
            continue  # undated: the brief cannot window it honestly
        stars = repo.get("stargazers_count")
        if isinstance(stars, bool) or not isinstance(stars, (int, float)) \
                or stars < 0:
            stars = 0
        items.append({
            "source": GH_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(str(repo.get("description") or "").split()),
            "url": str(repo.get("html_url") or "").strip(),
            "engagement": stars,
        })
    return items


def collect_github(query: str, days: int = 30,
                   reference: date | None = None, limit: int = 50,
                   fetcher=None) -> list:
    """Collect GitHub repository items for ``query``. ``fetcher``
    is injectable for tests; the default fetcher is the only code
    path in this module that touches the network."""
    url = github_search_url(query, days=days, reference=reference,
                            limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GitHub fetcher returned no text")
    return parse_github_items(text)


# --- RESEARCH-COLLECT-POLYMARKET-1: third keyless collector ------
# (RESEARCH-COLLECT-PM-2: market-level flattening + odds, ported
# from PR #12 onto this collector's client-side windowing.)
#
# Polymarket event search (gamma-api.polymarket.com/public-search)
# needs no key. Same contract as the collectors above, with the
# differences stated plainly:
#
# - one item per *market* nested in an event (the specific
#   question, its own volume and odds); an event holding no
#   markets falls back to one event-level item; a market's URL
#   uses only its own slug under /market/ — a slug-less market
#   links to its parent event's /event/ page instead (or carries
#   no URL when the event is slug-less too), never an event slug
#   under the /market/ prefix,
# - engagement = the market's traded volume (``volumeNum``, else
#   ``volume``; Gamma returns these as numbers or numeric strings
#   depending on the surface),
# - current odds (``outcomes`` / ``outcomePrices``) are appended
#   to the item text as data — never a reason to drop a market,
# - the item date is the first parseable of updatedAt / createdAt /
#   creationDate / startDate — a row with none is skipped, never
#   guessed at,
# - the endpoint has no date-window parameter and no server-side
#   sort by recency is trusted here, so ``collect_polymarket``
#   windows client-side against the caller's reference date; the
#   brief re-checks the window anyway,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile description cannot ride into a brief.

PM_SOURCE = "Polymarket"
_GAMMA_SEARCH = "https://gamma-api.polymarket.com/public-search"
_EVENT_PAGE = "https://polymarket.com/event/"
_MARKET_PAGE = "https://polymarket.com/market/"


def polymarket_search_url(query: str, limit: int = 50) -> str:
    """The Gamma public-search URL for active events matching
    ``query``, most volume first. ``limit`` is per result type
    (``limit_per_type``), which is the page-size parameter this
    endpoint actually honours."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if limit <= 0 or limit > 50:
        raise ValueError(f"research limit must be 1..50: {limit!r}")
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "events_status": "active",
        "sort": "volume",
        "ascending": "false",
        "limit_per_type": str(limit),
    })
    return f"{_GAMMA_SEARCH}?{params}"


def _number(value):
    """A non-negative float from a numeric or numeric-string field,
    else None. Booleans are not numbers here; returning None (not
    0) lets callers fall back to the next field."""
    if isinstance(value, bool):
        return None
    if isinstance(value, (int, float)):
        return float(value) if value >= 0 else None
    if isinstance(value, str) and value.strip():
        try:
            number = float(value.strip())
        except ValueError:
            return None
        return number if number >= 0 else None
    return None


def _stamp(row):
    """First parseable date from updatedAt / createdAt /
    creationDate / startDate, else None (undated rows are skipped,
    never guessed at)."""
    for key in ("updatedAt", "createdAt", "creationDate", "startDate"):
        raw = row.get(key)
        if isinstance(raw, str) and raw.strip():
            try:
                return datetime.fromisoformat(
                    raw.replace("Z", "+00:00")).date()
            except ValueError:
                continue
    return None


def _odds_text(row) -> str:
    """``Odds: Yes 13.45%, No 86.55%.`` from the JSON-string
    ``outcomes``/``outcomePrices`` fields, or ``""`` when either
    is absent or unparseable — odds are decoration, never a
    reason to drop a market."""
    outcomes, prices = row.get("outcomes"), row.get("outcomePrices")
    if not isinstance(outcomes, str) or not isinstance(prices, str):
        return ""
    try:
        names, values = json.loads(outcomes), json.loads(prices)
    except json.JSONDecodeError:
        return ""
    if not isinstance(names, list) or not isinstance(values, list) \
            or len(names) != len(values) or not names:
        return ""
    parts = []
    for name, value in zip(names, values):
        if not isinstance(name, str) or not name.strip():
            return ""
        number = _number(value)
        if number is None:
            return ""
        parts.append(f"{name.strip()} {number * 100:.2f}%")
    return "Odds: " + ", ".join(parts) + "."


def _pm_item(row, *, title_key, url_prefix, fallback_url=""):
    title = " ".join(str(row.get(title_key) or "").split())
    if not title:
        return None  # a row without a question is not a result
    stamp = _stamp(row)
    if stamp is None:
        return None  # undated: the brief cannot window it honestly
    text = " ".join(str(row.get("description") or "").split())
    odds = _odds_text(row)
    if odds:
        text = f"{text} {odds}".strip()
    engagement = 0
    for key in ("volumeNum", "volume"):
        number = _number(row.get(key))
        if number is not None:
            engagement = int(number) if number.is_integer() else number
            break
    slug = str(row.get("slug") or "").strip()
    # A row's own slug is the only slug its page prefix may carry:
    # a slug-less market must never inherit its event's slug under
    # the /market/ prefix (that URL is not the event's page and
    # would 404). Its honest link is the parent event's own page,
    # supplied by the caller as fallback_url, or no link at all.
    url = (url_prefix + slug) if slug else fallback_url
    return {
        "source": PM_SOURCE,
        "date": stamp.isoformat(),
        "title": title,
        "text": text,
        "url": url,
        "engagement": engagement,
    }


def parse_polymarket_events(text: str) -> list:
    """Gamma public-search response text -> research item dicts,
    one per market (one per event when it holds no markets).
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Polymarket response is not JSON: {e}") from None
    if not isinstance(data, dict) or not isinstance(data.get("events"), list):
        raise ValueError("Polymarket response holds no 'events' list")
    items = []
    for event in data["events"]:
        if not isinstance(event, dict):
            continue
        markets = event.get("markets")
        if isinstance(markets, list) and markets:
            for market in markets:
                if not isinstance(market, dict):
                    continue
                event_slug = str(event.get("slug") or "").strip()
                item = _pm_item(
                    market, title_key="question",
                    url_prefix=_MARKET_PAGE,
                    fallback_url=(_EVENT_PAGE + event_slug)
                    if event_slug else "")
                if item is not None:
                    items.append(item)
        else:
            item = _pm_item(event, title_key="title",
                            url_prefix=_EVENT_PAGE)
            if item is not None:
                items.append(item)
    return items


def collect_polymarket(query: str, days: int = 30,
                       reference: date | None = None, limit: int = 50,
                       fetcher=None) -> list:
    """Collect Polymarket market items for ``query``, windowed
    client-side to the ``days`` days up to ``reference``
    (inclusive) because the search endpoint cannot window
    server-side. ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that touches the
    network."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = polymarket_search_url(query, limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Polymarket fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_polymarket_events(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-ARXIV-1: fourth keyless collector ----------
#
# arXiv paper search (export.arxiv.org/api/query) needs no key or
# account. Same contract as the collectors above, with the
# differences stated plainly:
#
# - the API answers Atom XML only (there is no JSON option), so
#   parsing uses the standard library's xml.etree and fails loud
#   on a response that is not the documented Atom shape,
# - the window is applied server-side with a submittedDate range
#   in the search query AND re-checked client-side (the brief
#   re-checks it too),
# - the feed carries no citation or engagement metric, so
#   engagement is honestly 0 — never an invented number; the
#   brief's recency ranking still orders the items,
# - exactly one request per collect, honouring arXiv's courtesy
#   rate (no more than one request every three seconds, single
#   connection),
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile summary cannot ride into a brief.

AX_SOURCE = "arXiv"
_ARXIV_API = "https://export.arxiv.org/api/query"
_ATOM = "{http://www.w3.org/2005/Atom}"


def arxiv_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The arXiv API URL for papers matching ``query`` submitted
    in the ``days`` days up to ``reference`` (inclusive), newest
    first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    window = (f"submittedDate:[{start.strftime('%Y%m%d')}0000 "
              f"TO {reference.strftime('%Y%m%d')}2359]")
    params = urllib.parse.urlencode({
        "search_query": f"all:{query.strip()} AND {window}",
        "start": "0",
        "max_results": str(limit),
        "sortBy": "submittedDate",
        "sortOrder": "descending",
    })
    return f"{_ARXIV_API}?{params}"


def parse_arxiv_entries(text: str) -> list:
    """arXiv Atom feed text -> research item dicts. Raises
    ValueError on a response that is not the documented shape —
    a collector must fail loud, never brief a guessed parse."""
    if not isinstance(text, str):
        raise ValueError("arXiv response is not text")
    try:
        root = ET.fromstring(text)
    except ET.ParseError as e:
        raise ValueError(f"arXiv response is not XML: {e}") from None
    if root.tag != f"{_ATOM}feed":
        raise ValueError("arXiv response holds no Atom 'feed'")
    items = []
    for entry in root.findall(f"{_ATOM}entry"):
        title = " ".join(
            str(entry.findtext(f"{_ATOM}title") or "").split())
        if not title:
            continue  # a paper without a title is not a result
        published = entry.findtext(f"{_ATOM}published")
        if not isinstance(published, str) or not published.strip():
            continue  # undated: the brief cannot window it honestly
        try:
            day = datetime.fromisoformat(
                published.strip().replace("Z", "+00:00")).date()
        except ValueError:
            continue
        url = ""
        for link in entry.findall(f"{_ATOM}link"):
            if link.get("rel") in (None, "alternate") and link.get("href"):
                url = link.get("href").strip()
                break
        if not url:
            url = str(entry.findtext(f"{_ATOM}id") or "").strip()
        items.append({
            "source": AX_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": " ".join(
                str(entry.findtext(f"{_ATOM}summary") or "").split()),
            "url": url,
            "engagement": 0,
        })
    return items


def collect_arxiv(query: str, days: int = 30,
                  reference: date | None = None, limit: int = 50,
                  fetcher=None) -> list:
    """Collect arXiv paper items for ``query``, windowed
    server-side by submittedDate and re-checked client-side
    against the ``days`` days up to ``reference`` (inclusive).
    ``fetcher`` is injectable for tests; the default fetcher is
    the only code path in this module that touches the network,
    and this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = arxiv_search_url(query, days=days, reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("arXiv fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_arxiv_entries(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-CROSSREF-1: fifth keyless collector --------
#
# Crossref work search (api.crossref.org/works) needs no key,
# login or token (Crossref's own docs: the REST API is publicly
# available with no login or token required). Same contract as
# the collectors above, with the differences stated plainly:
#
# - Crossref's polite pool asks for a contact email (``mailto``);
#   this collector sends none — no personal information belongs
#   in this repo's requests — and uses the anonymous public pool,
# - the window is applied server-side with from-pub-date /
#   until-pub-date filters AND re-checked client-side (the brief
#   re-checks it too),
# - the item date is the first parseable of published /
#   published-online / published-print / created; Crossref dates
#   arrive as ``date-parts`` lists that may carry only a year or
#   a year and month, which resolve to the first of the period,
# - engagement = ``is-referenced-by-count``, the citation count
#   Crossref itself returns; a missing or invalid count is
#   honestly 0,
# - the item text is the abstract when Crossref carries one,
#   with its JATS markup stripped; many works carry no abstract
#   and then the text is honestly empty,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile abstract cannot ride into a brief.

CR_SOURCE = "Crossref"
_CROSSREF_WORKS = "https://api.crossref.org/works"
_DOI_PAGE = "https://doi.org/"


def crossref_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The Crossref works URL for works matching ``query``
    published in the ``days`` days up to ``reference``
    (inclusive), newest first. No ``mailto`` is sent, on
    purpose (see the section note above)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "query": query.strip(),
        "filter": (f"from-pub-date:{start.isoformat()},"
                   f"until-pub-date:{reference.isoformat()}"),
        "sort": "published",
        "order": "desc",
        "rows": str(limit),
    })
    return f"{_CROSSREF_WORKS}?{params}"


def _crossref_date(work: dict):
    """The first parseable Crossref date on ``work``, or None.
    ``date-parts`` may hold [year], [year, month] or
    [year, month, day]; a partial date resolves to the first
    day of its period rather than being guessed further."""
    for key in ("published", "published-online", "published-print",
                "created"):
        raw = work.get(key)
        if not isinstance(raw, dict):
            continue
        parts = raw.get("date-parts")
        if isinstance(parts, list) and parts and \
                isinstance(parts[0], list) and parts[0]:
            nums = parts[0]
            if all(isinstance(n, int) and not isinstance(n, bool)
                   for n in nums[:3]):
                try:
                    return date(nums[0],
                                nums[1] if len(nums) > 1 else 1,
                                nums[2] if len(nums) > 2 else 1)
                except ValueError:
                    pass  # fall through to the next date field
        stamp = raw.get("date-time")
        if isinstance(stamp, str) and stamp.strip():
            try:
                return datetime.fromisoformat(
                    stamp.strip().replace("Z", "+00:00")).date()
            except ValueError:
                continue
    return None


def parse_crossref_items(text: str) -> list:
    """Crossref works response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Crossref response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("message"), dict) or \
            not isinstance(data["message"].get("items"), list):
        raise ValueError("Crossref response holds no 'message.items' list")
    items = []
    for work in data["message"]["items"]:
        if not isinstance(work, dict):
            continue
        title = ""
        titles = work.get("title")
        if isinstance(titles, list):
            for candidate in titles:
                title = " ".join(str(candidate or "").split())
                if title:
                    break
        if not title:
            continue  # a work without a title is not a result
        stamp = _crossref_date(work)
        if stamp is None:
            continue  # undated: the brief cannot window it honestly
        cited = work.get("is-referenced-by-count")
        if isinstance(cited, bool) or not isinstance(cited, int) \
                or cited < 0:
            cited = 0
        abstract = str(work.get("abstract") or "")
        abstract = " ".join(re.sub(r"<[^>]+>", " ", abstract).split())
        url = str(work.get("URL") or "").strip()
        if not url and str(work.get("DOI") or "").strip():
            url = _DOI_PAGE + str(work["DOI"]).strip()
        items.append({
            "source": CR_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": abstract,
            "url": url,
            "engagement": cited,
        })
    return items


def collect_crossref(query: str, days: int = 30,
                     reference: date | None = None, limit: int = 50,
                     fetcher=None) -> list:
    """Collect Crossref work items for ``query``, windowed
    server-side by publication date and re-checked client-side
    against the ``days`` days up to ``reference`` (inclusive).
    ``fetcher`` is injectable for tests; the default fetcher is
    the only code path in this module that touches the network,
    and this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = crossref_search_url(query, days=days, reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Crossref fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_crossref_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-EUROPEPMC-1: sixth keyless collector -------
#
# Europe PMC article search
# (www.ebi.ac.uk/europepmc/webservices/rest/search) needs no key,
# login or token. Same contract as the collectors above, with
# the differences stated plainly:
#
# - one request per collect carries the whole search (no
#   second summary round-trip),
# - the window is applied server-side with a FIRST_PDATE range
#   AND re-checked client-side (the brief re-checks it too),
# - the item date is ``firstPublicationDate``, an ISO date;
#   a record without one is skipped, never guessed at,
# - engagement = ``citedByCount``, the citation count Europe
#   PMC itself returns; a missing or invalid count is honestly 0,
# - the item text is the abstract when the record carries one,
#   with its markup stripped; records without an abstract have
#   honestly empty text,
# - the item URL is the DOI link when the record carries a DOI,
#   else its Europe PMC article page,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile abstract cannot ride into a brief.

EP_SOURCE = "Europe PMC"
_EUROPEPMC_SEARCH = ("https://www.ebi.ac.uk/europepmc/"
                     "webservices/rest/search")
_EUROPEPMC_ARTICLE = "https://europepmc.org/article/"


def europepmc_search_url(query: str, days: int = 30,
                         reference: date | None = None,
                         limit: int = 50) -> str:
    """The Europe PMC search URL for articles matching ``query``
    first published in the ``days`` days up to ``reference``
    (inclusive), newest publication first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "query": (f"{query.strip()} AND FIRST_PDATE:"
                  f"[{start.isoformat()} TO {reference.isoformat()}]"),
        "format": "json",
        "resultType": "core",
        "pageSize": str(limit),
        "sort": "P_PDATE_D desc",
    })
    return f"{_EUROPEPMC_SEARCH}?{params}"


def parse_europepmc_items(text: str) -> list:
    """Europe PMC search response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Europe PMC response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("resultList"), dict) or \
            not isinstance(data["resultList"].get("result"), list):
        raise ValueError(
            "Europe PMC response holds no 'resultList.result' list")
    items = []
    for record in data["resultList"]["result"]:
        if not isinstance(record, dict):
            continue
        title = " ".join(str(record.get("title") or "").split())
        if not title:
            continue  # a record without a title is not a result
        raw_date = str(record.get("firstPublicationDate") or "").strip()
        try:
            stamp = date.fromisoformat(raw_date)
        except ValueError:
            continue  # undated: the brief cannot window it honestly
        cited = record.get("citedByCount")
        if isinstance(cited, bool) or not isinstance(cited, int) \
                or cited < 0:
            cited = 0
        abstract = str(record.get("abstractText") or "")
        abstract = " ".join(re.sub(r"<[^>]+>", " ", abstract).split())
        doi = str(record.get("doi") or "").strip()
        if doi:
            url = _DOI_PAGE + doi
        else:
            source = str(record.get("source") or "").strip()
            ident = str(record.get("id") or "").strip()
            url = (_EUROPEPMC_ARTICLE + f"{source}/{ident}"
                   if source and ident else "")
        items.append({
            "source": EP_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": abstract,
            "url": url,
            "engagement": cited,
        })
    return items


def collect_europepmc(query: str, days: int = 30,
                      reference: date | None = None, limit: int = 50,
                      fetcher=None) -> list:
    """Collect Europe PMC items for ``query``, windowed
    server-side by first publication date and re-checked
    client-side against the ``days`` days up to ``reference``
    (inclusive). ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that touches
    the network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = europepmc_search_url(query, days=days, reference=reference,
                               limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Europe PMC fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_europepmc_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-STACKOVERFLOW-1: seventh keyless collector
#
# Stack Overflow question search (the Stack Exchange API 2.3
# advanced search, site=stackoverflow) needs no key, login or
# token for the anonymous quota this collector uses. Same
# contract as the collectors above, with the differences stated
# plainly:
#
# - one request per collect carries the whole search,
# - the window is applied server-side with epoch ``fromdate`` /
#   ``todate`` bounds on ``creation_date`` AND re-checked
#   client-side (the brief re-checks it too),
# - the item date is ``creation_date``, epoch seconds read as
#   UTC; a question without a parseable one is skipped, never
#   guessed at,
# - titles arrive HTML-escaped (``&quot;``, ``&lt;``) and are
#   unescaped before they can reach a brief,
# - engagement = ``score``, the net question score the API
#   itself returns; a negative or invalid score is honestly 0,
# - the default response carries no question body, so the item
#   text is honestly empty rather than fetched in a second
#   request,
# - the item URL is the returned ``link``, else the canonical
#   question page built from ``question_id``,
# - the anonymous quota is small and shared per IP, and the
#   API throttles bursts (observed live 2026-12-21: one CLI
#   attempt failed with an HTTP error seconds after repeated
#   probes, the identical retry succeeded); ``collect_all``
#   isolates a throttled source by name like any other failure,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile title cannot ride into a brief.

SO_SOURCE = "Stack Overflow"
_STACKEXCHANGE_SEARCH = "https://api.stackexchange.com/2.3/search/advanced"
_QUESTION_PAGE = "https://stackoverflow.com/questions/"


def stackoverflow_search_url(query: str, days: int = 30,
                             reference: date | None = None,
                             limit: int = 50) -> str:
    """The Stack Exchange advanced-search URL for Stack
    Overflow questions matching ``query`` created in the
    ``days`` days up to ``reference`` (inclusive), highest
    score first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "fromdate": str(_window_epoch(start, end=False)),
        "todate": str(_window_epoch(reference, end=True)),
        "sort": "votes",
        "order": "desc",
        "site": "stackoverflow",
        "pagesize": str(limit),
    })
    return f"{_STACKEXCHANGE_SEARCH}?{params}"


def parse_stackoverflow_items(text: str) -> list:
    """Stack Exchange search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never brief
    a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"Stack Overflow response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("items"), list):
        raise ValueError("Stack Overflow response holds no 'items' list")
    items = []
    for question in data["items"]:
        if not isinstance(question, dict):
            continue
        title = " ".join(
            html.unescape(str(question.get("title") or "")).split())
        if not title:
            continue  # a question without a title is not a result
        created = question.get("creation_date")
        if isinstance(created, bool) or \
                not isinstance(created, (int, float)) or created < 0:
            continue  # undated: the brief cannot window it honestly
        day = datetime.fromtimestamp(created, tz=timezone.utc).date()
        score = question.get("score")
        if isinstance(score, bool) or \
                not isinstance(score, (int, float)) or score < 0:
            score = 0
        url = str(question.get("link") or "").strip()
        if not url and question.get("question_id"):
            url = _QUESTION_PAGE + str(question["question_id"])
        items.append({
            "source": SO_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": "",
            "url": url,
            "engagement": score,
        })
    return items


def collect_stackoverflow(query: str, days: int = 30,
                          reference: date | None = None,
                          limit: int = 50,
                          fetcher=None) -> list:
    """Collect Stack Overflow question items for ``query``,
    windowed server-side by creation date and re-checked
    client-side against the ``days`` days up to ``reference``
    (inclusive). ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module that
    touches the network, and this collector makes exactly one
    request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = stackoverflow_search_url(query, days=days,
                                     reference=reference, limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Stack Overflow fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_stackoverflow_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-PLOS-1: eighth keyless collector ----------
#
# PLOS article search (api.plos.org/search) needs no key, login
# or token. Same contract as the collectors above, with the
# differences stated plainly:
#
# - one request per collect carries the whole search,
# - the window is applied server-side with a
#   ``publication_date`` range filter AND re-checked client-side
#   (the brief re-checks it too),
# - the item date is ``publication_date``, an ISO timestamp; a
#   doc without a parseable one is skipped, never guessed at,
# - the search response carries no citation or engagement
#   metric, so engagement is honestly 0 — never an invented
#   number; the brief's recency ranking still orders the items,
# - the item text is the abstract when the doc carries one
#   (the response wraps it in a list; honestly empty when it
#   carries none),
# - the item URL is the DOI link built from the returned
#   ``id``, which is the article's DOI; a doc without one has
#   honestly no URL,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile abstract cannot ride into a brief.

PL_SOURCE = "PLOS"
_PLOS_SEARCH = "https://api.plos.org/search"


def plos_search_url(query: str, days: int = 30,
                    reference: date | None = None,
                    limit: int = 50) -> str:
    """The PLOS search URL for articles matching ``query``
    published in the ``days`` days up to ``reference``
    (inclusive), newest publication first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "fq": (f"publication_date:[{start.isoformat()}T00:00:00Z "
               f"TO {reference.isoformat()}T23:59:59Z]"),
        "fl": "id,title,abstract,publication_date",
        "rows": str(limit),
        "wt": "json",
        "sort": "publication_date desc",
    })
    return f"{_PLOS_SEARCH}?{params}"


def parse_plos_items(text: str) -> list:
    """PLOS search response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"PLOS response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("response"), dict) or \
            not isinstance(data["response"].get("docs"), list):
        raise ValueError("PLOS response holds no 'response.docs' list")
    items = []
    for doc in data["response"]["docs"]:
        if not isinstance(doc, dict):
            continue
        title = " ".join(str(doc.get("title") or "").split())
        if not title:
            continue  # an article without a title is not a result
        raw_date = str(doc.get("publication_date") or "").strip()
        try:
            stamp = datetime.fromisoformat(
                raw_date.replace("Z", "+00:00")).date()
        except ValueError:
            continue  # undated: the brief cannot window it honestly
        abstract = doc.get("abstract")
        if isinstance(abstract, list):
            abstract = " ".join(str(part or "") for part in abstract)
        abstract = " ".join(str(abstract or "").split())
        doi = str(doc.get("id") or "").strip()
        items.append({
            "source": PL_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": abstract,
            "url": (_DOI_PAGE + doi) if doi else "",
            "engagement": 0,
        })
    return items


def collect_plos(query: str, days: int = 30,
                 reference: date | None = None, limit: int = 50,
                 fetcher=None) -> list:
    """Collect PLOS article items for ``query``, windowed
    server-side by publication date and re-checked client-side
    against the ``days`` days up to ``reference`` (inclusive).
    ``fetcher`` is injectable for tests; the default fetcher is
    the only code path in this module that touches the network,
    and this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = plos_search_url(query, days=days, reference=reference,
                          limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("PLOS fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_plos_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-HAL-1: ninth keyless collector -----------
#
# HAL open-archive search (api.archives-ouvertes.fr/search)
# needs no key, login or token. Same contract as the collectors
# above, with the differences stated plainly:
#
# - one request per collect carries the whole search,
# - the window is applied server-side with a
#   ``producedDate_tdate`` range filter AND re-checked
#   client-side (the brief re-checks it too),
# - the item date is ``producedDate_s``, an ISO date; a doc
#   without a parseable one is skipped, never guessed at,
# - the search response carries no citation or engagement
#   metric, so engagement is honestly 0 — never an invented
#   number; the brief's recency ranking still orders the items,
# - titles and abstracts arrive wrapped in lists (the title
#   takes its first non-empty entry, the abstract list is
#   unwrapped by joining; honestly empty when a doc carries
#   none),
# - the item URL is the returned ``uri_s`` HAL page when the
#   doc carries one, else the DOI link built from ``doiId_s``,
#   else honestly empty,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile abstract cannot ride into a brief.

HA_SOURCE = "HAL"
_HAL_SEARCH = "https://api.archives-ouvertes.fr/search/"


def hal_search_url(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50) -> str:
    """The HAL search URL for documents matching ``query``
    produced in the ``days`` days up to ``reference``
    (inclusive), newest production date first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "fq": (f"producedDate_tdate:[{start.isoformat()}T00:00:00Z "
               f"TO {reference.isoformat()}T23:59:59Z]"),
        "fl": "title_s,abstract_s,producedDate_s,doiId_s,uri_s",
        "rows": str(limit),
        "wt": "json",
        "sort": "producedDate_tdate desc",
    })
    return f"{_HAL_SEARCH}?{params}"


def _hal_text(value) -> str:
    """A HAL list-wrapped abstract field as one collapsed
    string: every non-empty entry joined, a plain string
    collapsed, anything else honestly empty."""
    if isinstance(value, list):
        return " ".join(
            " ".join(str(part or "").split()) for part in value).strip()
    return " ".join(str(value or "").split())


def _hal_title(value) -> str:
    """A HAL list-wrapped title field: the first non-empty
    entry (a doc can carry the same title in several
    languages; briefing them joined would duplicate it), a
    plain string collapsed, anything else honestly empty."""
    if isinstance(value, list):
        for part in value:
            title = " ".join(str(part or "").split())
            if title:
                return title
        return ""
    return " ".join(str(value or "").split())


def parse_hal_items(text: str) -> list:
    """HAL search response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"HAL response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("response"), dict) or \
            not isinstance(data["response"].get("docs"), list):
        raise ValueError("HAL response holds no 'response.docs' list")
    items = []
    for doc in data["response"]["docs"]:
        if not isinstance(doc, dict):
            continue
        title = _hal_title(doc.get("title_s"))
        if not title:
            continue  # a document without a title is not a result
        raw_date = str(doc.get("producedDate_s") or "").strip()
        try:
            stamp = datetime.fromisoformat(
                raw_date.replace("Z", "+00:00")).date()
        except ValueError:
            continue  # undated: the brief cannot window it honestly
        url = str(doc.get("uri_s") or "").strip()
        if not url and str(doc.get("doiId_s") or "").strip():
            url = _DOI_PAGE + str(doc["doiId_s"]).strip()
        items.append({
            "source": HA_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _hal_text(doc.get("abstract_s")),
            "url": url,
            "engagement": 0,
        })
    return items


def collect_hal(query: str, days: int = 30,
                reference: date | None = None, limit: int = 50,
                fetcher=None) -> list:
    """Collect HAL document items for ``query``, windowed
    server-side by production date and re-checked client-side
    against the ``days`` days up to ``reference`` (inclusive).
    ``fetcher`` is injectable for tests; the default fetcher is
    the only code path in this module that touches the network,
    and this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = hal_search_url(query, days=days, reference=reference,
                         limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("HAL fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_hal_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-OPENAIRE-1: OpenAIRE publication search --
#
# OpenAIRE aggregates European research repositories and
# Crossref-fed records behind one keyless search API. Honest
# differences, stated plainly:
#
# - the response is OAF JSON: every scalar arrives wrapped as
#   ``{"$": value, ...attributes}`` and most fields can be a
#   single wrapped object or a list of them, so the parser
#   unwraps exactly the fields it briefs (title,
#   dateofacceptance, description, the DOI-class pid, and the
#   citationCount measure) and fails loud on a response that
#   is not that shape,
# - a zero-result response carries ``results: null`` — that
#   documented shape parses as an empty list, not an error,
# - the item URL is the DOI link built from a doi-class pid;
#   a record with no DOI pid gets an honestly empty URL,
# - engagement = the ``citationCount`` measure the response
#   itself returns (the Crossref rule); a record whose
#   measures carry no parseable citation count gets 0,
# - nothing is screened here either — Aegis still screens at
#   the brief door.

OA_SOURCE = "OpenAIRE"
_OA_SEARCH = "https://api.openaire.eu/search/publications"


def openaire_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The OpenAIRE search URL for publications matching
    ``query`` accepted in the ``days`` days up to ``reference``
    (inclusive), newest acceptance date first."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "keyword": query.strip(),
        "fromDateAccepted": start.isoformat(),
        "toDateAccepted": reference.isoformat(),
        "format": "json",
        "size": str(limit),
        "sortBy": "resultdateofacceptance,descending",
    })
    return f"{_OA_SEARCH}?{params}"


def _oa_unwrap(value) -> str:
    """One OAF $-wrapped scalar as a collapsed string: the
    ``$`` member of a wrapped object, a plain string
    collapsed, anything else honestly empty."""
    if isinstance(value, dict):
        value = value.get("$")
    if isinstance(value, str):
        return " ".join(value.split())
    return ""


def _oa_title(value) -> str:
    """An OpenAIRE title field: the main title when the field
    is a list of wrapped titles, else the single wrapped
    title, else honestly empty."""
    if isinstance(value, list):
        for part in value:
            if isinstance(part, dict) and \
                    part.get("@classid") == "main title":
                title = _oa_unwrap(part)
                if title:
                    return title
        for part in value:
            title = _oa_unwrap(part)
            if title:
                return title
        return ""
    return _oa_unwrap(value)


def _oa_text(value) -> str:
    """An OpenAIRE description field as one collapsed string:
    every non-empty wrapped entry joined, a single wrapped
    object unwrapped, anything else honestly empty."""
    if isinstance(value, list):
        return " ".join(
            part for part in (_oa_unwrap(v) for v in value)
            if part).strip()
    return _oa_unwrap(value)


def _oa_doi(value) -> str:
    """The DOI carried by an OpenAIRE pid field (a single
    wrapped pid or a list of them), or honestly empty when no
    pid is doi-class."""
    pids = value if isinstance(value, list) else [value]
    for pid in pids:
        if isinstance(pid, dict) and pid.get("@classid") == "doi":
            doi = _oa_unwrap(pid)
            if doi:
                return doi
    return ""


def _oa_citations(value) -> int:
    """The citationCount measure an OpenAIRE result carries:
    its ``@score`` parsed as a count, honestly 0 when the
    measures carry none or it does not parse as a whole
    number."""
    measures = value if isinstance(value, list) else [value]
    for measure in measures:
        if isinstance(measure, dict) and \
                measure.get("@id") == "citationCount":
            score = measure.get("@score")
            try:
                return int(score)
            except (TypeError, ValueError):
                try:
                    number = float(score)
                except (TypeError, ValueError):
                    return 0
                return int(number) if number.is_integer() else 0
    return 0


def parse_openaire_items(text: str) -> list:
    """OpenAIRE search response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse. The documented zero-result shape (``results``
    null) parses as an empty list."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"OpenAIRE response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("response"), dict) or \
            "results" not in data["response"]:
        raise ValueError("OpenAIRE response holds no 'response.results'")
    results = data["response"]["results"]
    if results is None:
        return []  # the documented zero-result shape
    if not isinstance(results, dict) or \
            not isinstance(results.get("result"), (dict, list)):
        raise ValueError("OpenAIRE response holds no 'results.result'")
    entries = results["result"]
    if isinstance(entries, dict):
        entries = [entries]
    items = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        entity = entry.get("metadata")
        if isinstance(entity, dict):
            entity = entity.get("oaf:entity")
        if isinstance(entity, dict):
            entity = entity.get("oaf:result")
        if not isinstance(entity, dict):
            continue  # no result body: nothing honest to brief
        title = _oa_title(entity.get("title"))
        if not title:
            continue  # a record without a title is not a result
        raw_date = _oa_unwrap(entity.get("dateofacceptance"))
        try:
            stamp = date.fromisoformat(raw_date)
        except ValueError:
            continue  # undated: the brief cannot window it honestly
        doi = _oa_doi(entity.get("pid"))
        items.append({
            "source": OA_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _oa_text(entity.get("description")),
            "url": _DOI_PAGE + doi if doi else "",
            "engagement": _oa_citations(entity.get("measure")),
        })
    return items


def collect_openaire(query: str, days: int = 30,
                     reference: date | None = None, limit: int = 50,
                     fetcher=None) -> list:
    """Collect OpenAIRE publication items for ``query``,
    windowed server-side by acceptance date and re-checked
    client-side against the ``days`` days up to ``reference``
    (inclusive). ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module that
    touches the network, and this collector makes exactly one
    request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = openaire_search_url(query, days=days, reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("OpenAIRE fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_openaire_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-HF-1: Hugging Face Hub model search --
#
# The Hugging Face Hub is where new open models are published,
# and its list API is keyless. Honest differences, stated
# plainly:
#
# - the API offers no date-window parameter, so the search is
#   sorted newest-first by ``createdAt`` and the window is
#   applied client-side (the Polymarket precedent; the brief
#   re-checks the window anyway, as it does for every
#   collector),
# - the item date is ``createdAt`` — the date the model was
#   first published on the Hub, not its last update,
# - the list response carries no model description (that
#   lives in the model card, a second request this collector
#   does not make), so the item text is honestly empty,
# - engagement = the ``likes`` count the response itself
#   returns; a model whose likes are absent or unparseable
#   gets an honest 0,
# - a private model is never briefed: the keyless list only
#   returns public models, but one marked private in the
#   response is skipped rather than guessed at,
# - nothing is screened here either — Aegis still screens at
#   the brief door.

HF_SOURCE = "Hugging Face"
_HF_MODELS = "https://huggingface.co/api/models"
_HF_PAGE = "https://huggingface.co/"


def huggingface_search_url(query: str, limit: int = 50) -> str:
    """The Hugging Face Hub model-search URL for ``query``,
    newest first by creation date. The API takes no window
    parameter; ``collect_huggingface`` windows client-side."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if limit <= 0 or limit > 100:
        raise ValueError(f"research limit must be 1..100: {limit!r}")
    params = urllib.parse.urlencode({
        "search": query.strip(),
        "sort": "createdAt",
        "direction": "-1",
        "limit": str(limit),
    })
    return f"{_HF_MODELS}?{params}"


def parse_huggingface_items(text: str) -> list:
    """Hub model-list response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Hugging Face response is not JSON: {e}") \
            from None
    if not isinstance(data, list):
        raise ValueError("Hugging Face response holds no model list")
    items = []
    for entry in data:
        if not isinstance(entry, dict):
            continue
        if entry.get("private") is True:
            continue  # not public: nothing honest to brief
        title = " ".join(str(entry.get("id") or "").split())
        if not title:
            continue  # a model without an id has no page or name
        created = entry.get("createdAt")
        if not isinstance(created, str) or not created.strip():
            continue  # undated: the brief cannot window it honestly
        try:
            day = datetime.fromisoformat(
                created.replace("Z", "+00:00")).date()
        except ValueError:
            continue
        likes = entry.get("likes")
        if isinstance(likes, bool) or not isinstance(likes, (int, float)) \
                or likes < 0:
            likes = 0
        items.append({
            "source": HF_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": "",
            "url": _HF_PAGE + title,
            "engagement": likes,
        })
    return items


def collect_huggingface(query: str, days: int = 30,
                        reference: date | None = None, limit: int = 50,
                        fetcher=None) -> list:
    """Collect Hugging Face model items for ``query``, windowed
    client-side on creation date against the ``days`` days up
    to ``reference`` (inclusive) — the Hub API offers no
    server-side window. ``fetcher`` is injectable for tests;
    the default fetcher is the only code path in this module
    that touches the network, and this collector makes exactly
    one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if reference is None:
        reference = date.today()
    url = huggingface_search_url(query, limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Hugging Face fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_huggingface_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-ZENODO-1: twelfth keyless collector -------
#
# Zenodo record search (zenodo.org/api/records) needs no key,
# login or token. Same contract as the collectors above, with
# the differences stated plainly:
#
# - Zenodo's server-side publication_date range query timed
#   out when probed (2026-12-21), so no server window is
#   trusted: the search is sorted newest-first and the window
#   is applied client-side on ``publication_date`` (the
#   Hugging Face / Polymarket precedent; the brief re-checks
#   the window anyway, as it does for every collector),
# - the item date is ``metadata.publication_date``, the exact
#   ISO date Zenodo itself records for the record,
# - the item text is the record description with its HTML
#   markup stripped, honestly empty when a record carries
#   none,
# - the item URL is the record's ``doi_url`` when it carries
#   one, else its Zenodo record page,
# - engagement is honestly 0: the records response carries no
#   citation or engagement metric, and none is invented,
# - anonymous requests are capped at a page size of 25 by
#   Zenodo itself (verified live 2026-12-21: a larger ``size``
#   is a 400), so ``collect_zenodo`` serves a larger requested
#   limit at that cap rather than sending a request Zenodo
#   would reject,
# - nothing is screened here either — Aegis still screens at
#   the brief door.

ZN_SOURCE = "Zenodo"
_ZN_RECORDS = "https://zenodo.org/api/records"
_ZN_PAGE = "https://zenodo.org/records/"
_ZN_ANON_PAGE_MAX = 25


def zenodo_search_url(query: str, limit: int = 25) -> str:
    """The Zenodo records-search URL for ``query``, newest
    first. The API's server-side date range is not trusted
    (see the section note above); ``collect_zenodo`` windows
    client-side. ``limit`` is a page size Zenodo accepts for
    an anonymous request (1..25, see the section note)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if limit <= 0 or limit > _ZN_ANON_PAGE_MAX:
        raise ValueError(
            f"research limit must be 1..{_ZN_ANON_PAGE_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "sort": "newest",
        "size": str(limit),
        "page": "1",
    })
    return f"{_ZN_RECORDS}?{params}"


def parse_zenodo_items(text: str) -> list:
    """Zenodo records response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Zenodo response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("hits"), dict) or \
            not isinstance(data["hits"].get("hits"), list):
        raise ValueError("Zenodo response holds no 'hits.hits' list")
    items = []
    for record in data["hits"]["hits"]:
        if not isinstance(record, dict):
            continue
        metadata = record.get("metadata")
        if not isinstance(metadata, dict):
            continue
        title = " ".join(str(metadata.get("title") or "").split())
        if not title:
            continue  # a record without a title is not a result
        raw_date = str(metadata.get("publication_date") or "").strip()
        if not raw_date:
            continue  # undated: the brief cannot window it honestly
        try:
            day = date.fromisoformat(raw_date)
        except ValueError:
            continue
        description = str(metadata.get("description") or "")
        description = " ".join(html.unescape(
            re.sub(r"<[^>]+>", " ", description)).split())
        url = str(record.get("doi_url") or "").strip()
        if not url:
            links = record.get("links")
            if isinstance(links, dict):
                url = str(links.get("self_html") or "").strip()
        if not url and record.get("id") is not None:
            url = _ZN_PAGE + str(record["id"])
        items.append({
            "source": ZN_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": description,
            "url": url,
            "engagement": 0,
        })
    return items


def collect_zenodo(query: str, days: int = 30,
                   reference: date | None = None, limit: int = 50,
                   fetcher=None) -> list:
    """Collect Zenodo record items for ``query``, windowed
    client-side on publication date against the ``days`` days
    up to ``reference`` (inclusive) — Zenodo's server-side
    date range is not trusted (see the section note above).
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = zenodo_search_url(query, limit=min(limit, _ZN_ANON_PAGE_MAX))
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Zenodo fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_zenodo_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-DOAJ-1: thirteenth keyless collector -----
#
# DOAJ article search (doaj.org/api/search/articles/<query>)
# needs no key, login or token. Same contract as the
# collectors above, with the differences stated plainly:
#
# - the item date is the record's ``created_date`` — the day
#   the article entered the DOAJ index, an exact timestamp
#   the search honours as a fielded range (verified live
#   2026-12-21), so the window is applied server-side with
#   that range and re-checked client-side (the Europe PMC
#   precedent). The bibjson publication year/month is NOT
#   the item date: it is issue-level and too coarse to
#   window honestly — it is why DOAJ was dropped for the
#   tenth slot before the ``created_date`` route was found,
# - the item text is the bibjson abstract with any HTML
#   markup stripped, honestly empty when a record carries
#   none,
# - the item URL is the record's fulltext link when it
#   carries one, else the DOI link built from its DOI
#   identifier, else its DOAJ article page,
# - engagement is honestly 0: the search response carries
#   no citation or engagement metric, and none is invented,
# - DOAJ silently clamps ``pageSize`` at 50 (verified live
#   2026-12-21: a larger pageSize is served as 50), so
#   ``doaj_search_url`` refuses a larger limit rather than
#   pretend it was served,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

DJ_SOURCE = "DOAJ"
_DJ_SEARCH = "https://doaj.org/api/search/articles/"
_DJ_ARTICLE = "https://doaj.org/article/"
_DJ_PAGE_MAX = 50


def doaj_search_url(query: str, days: int = 30,
                    reference: date | None = None,
                    limit: int = 50) -> str:
    """The DOAJ article-search URL for ``query``, windowed
    server-side on the record ``created_date`` range for the
    ``days`` days up to ``reference`` (inclusive). The query
    travels in the URL path, so it is percent-encoded whole.
    ``limit`` is a page size DOAJ actually serves (1..50,
    see the section note above)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DJ_PAGE_MAX:
        raise ValueError(
            f"research limit must be 1..{_DJ_PAGE_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    ranged = (f"{query.strip()} AND created_date:"
              f"[{start.isoformat()}T00:00:00Z TO "
              f"{reference.isoformat()}T23:59:59Z]")
    params = urllib.parse.urlencode({
        "page": "1",
        "pageSize": str(limit),
    })
    return (f"{_DJ_SEARCH}"
            f"{urllib.parse.quote(ranged, safe='')}?{params}")


def parse_doaj_items(text: str) -> list:
    """DOAJ search response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"DOAJ response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("results"), list):
        raise ValueError("DOAJ response holds no 'results' list")
    items = []
    for record in data["results"]:
        if not isinstance(record, dict):
            continue
        bibjson = record.get("bibjson")
        if not isinstance(bibjson, dict):
            continue
        title = " ".join(str(bibjson.get("title") or "").split())
        if not title:
            continue  # a record without a title is not a result
        raw_date = str(record.get("created_date") or "").strip()
        try:
            day = date.fromisoformat(raw_date[:10])
        except ValueError:
            continue  # undated: the brief cannot window it honestly
        if raw_date[:10] != day.isoformat():
            continue
        abstract = str(bibjson.get("abstract") or "")
        abstract = " ".join(html.unescape(
            re.sub(r"<[^>]+>", " ", abstract)).split())
        url = ""
        links = bibjson.get("link")
        if isinstance(links, list):
            for link in links:
                if isinstance(link, dict) and \
                        link.get("type") == "fulltext" and \
                        str(link.get("url") or "").strip():
                    url = str(link["url"]).strip()
                    break
            if not url:
                for link in links:
                    if isinstance(link, dict) and \
                            str(link.get("url") or "").strip():
                        url = str(link["url"]).strip()
                        break
        if not url:
            identifiers = bibjson.get("identifier")
            if isinstance(identifiers, list):
                for ident in identifiers:
                    if isinstance(ident, dict) and \
                            ident.get("type") == "doi" and \
                            str(ident.get("id") or "").strip():
                        url = ("https://doi.org/"
                               + str(ident["id"]).strip())
                        break
        if not url and record.get("id") is not None:
            url = _DJ_ARTICLE + str(record["id"])
        items.append({
            "source": DJ_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": abstract,
            "url": url,
            "engagement": 0,
        })
    return items


def collect_doaj(query: str, days: int = 30,
                 reference: date | None = None, limit: int = 50,
                 fetcher=None) -> list:
    """Collect DOAJ article items for ``query``, windowed on
    the record ``created_date`` against the ``days`` days up
    to ``reference`` (inclusive) — server-side via the range
    query in ``doaj_search_url`` and re-checked here.
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = doaj_search_url(query, days=days, reference=reference,
                          limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("DOAJ fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_doaj_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-IA-1: fourteenth keyless collector -------
#
# Internet Archive item search (archive.org/advancedsearch.php)
# needs no key, login or token. Same contract as the collectors
# above, with the differences stated plainly:
#
# - the item date is the record's ``publicdate`` — the exact
#   timestamp the item became public on archive.org, which the
#   search honours as a fielded range (verified live
#   2026-12-21), so the window is applied server-side with
#   that range and re-checked client-side (the Europe PMC
#   precedent). The item's own ``date`` field is NOT the item
#   date: it is item-supplied and often coarse (a bare year),
# - the query is escaped term by term before it enters the
#   search syntax, so user text searches as plain terms and
#   cannot inject its own fielded or range clauses,
# - the item text is the item description with any HTML
#   markup stripped, honestly empty when an item carries
#   none (a description carried as a list is joined),
# - the item URL is the item's archive.org details page,
#   built from its identifier; an item with no identifier
#   is skipped, because it has no honest link,
# - engagement is the ``downloads`` count the response
#   itself returns (an invalid or negative count is
#   honestly 0),
# - rows above 50 answered slowly in live probing
#   (rows=100 took 12.2s against the shared fetcher's 15s
#   timeout, verified live 2026-12-21), so
#   ``internetarchive_search_url`` refuses a larger limit
#   rather than risk a timeout on every live collect,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

IA_SOURCE = "Internet Archive"
_IA_SEARCH = "https://archive.org/advancedsearch.php"
_IA_DETAILS = "https://archive.org/details/"
_IA_LIMIT_MAX = 50
_IA_QUERY_SPECIALS = set('\\+-!(){}[]^"~*?:/|&')


def _ia_escape_term(term: str) -> str:
    """One query term with every search-syntax character
    backslash-escaped, so the term searches as literal text."""
    return "".join("\\" + char if char in _IA_QUERY_SPECIALS
                   else char for char in term)


def internetarchive_search_url(query: str, days: int = 30,
                               reference: date | None = None,
                               limit: int = 50) -> str:
    """The Internet Archive advanced-search URL for ``query``,
    windowed server-side on the record ``publicdate`` range
    for the ``days`` days up to ``reference`` (inclusive).
    ``limit`` is a row count this collector actually serves
    in time (1..50, see the section note above)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _IA_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_IA_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    terms = " ".join(_ia_escape_term(term)
                     for term in query.split())
    ranged = (f"{terms} AND publicdate:"
              f"[{start.isoformat()}T00:00:00Z TO "
              f"{reference.isoformat()}T23:59:59Z]")
    params = urllib.parse.urlencode({
        "q": ranged,
        "fl[]": ["identifier", "title", "description",
                 "publicdate", "downloads"],
        "rows": str(limit),
        "output": "json",
    }, doseq=True)
    return f"{_IA_SEARCH}?{params}"


def parse_internetarchive_items(text: str) -> list:
    """Internet Archive search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"Internet Archive response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("response"), dict) or \
            not isinstance(data["response"].get("docs"), list):
        raise ValueError(
            "Internet Archive response holds no 'response.docs' list")
    items = []
    for doc in data["response"]["docs"]:
        if not isinstance(doc, dict):
            continue
        title = doc.get("title")
        if isinstance(title, list):
            title = next((str(part) for part in title
                          if str(part).strip()), "")
        title = " ".join(str(title or "").split())
        if not title:
            continue  # an item without a title is not a result
        identifier = str(doc.get("identifier") or "").strip()
        if not identifier:
            continue  # no identifier: no honest details-page link
        raw_date = str(doc.get("publicdate") or "").strip()
        try:
            day = date.fromisoformat(raw_date[:10])
        except ValueError:
            continue  # undated: the brief cannot window it honestly
        if raw_date[:10] != day.isoformat():
            continue
        description = doc.get("description")
        if isinstance(description, list):
            description = " ".join(str(part) for part in description)
        description = " ".join(html.unescape(re.sub(
            r"<[^>]+>", " ", str(description or ""))).split())
        downloads = doc.get("downloads")
        if isinstance(downloads, bool):
            engagement = 0
        elif isinstance(downloads, int):
            engagement = max(downloads, 0)
        elif isinstance(downloads, str) and \
                downloads.strip().isdigit():
            engagement = int(downloads.strip())
        else:
            engagement = 0
        items.append({
            "source": IA_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": description,
            "url": _IA_DETAILS + urllib.parse.quote(identifier,
                                                     safe=""),
            "engagement": engagement,
        })
    return items


def collect_internetarchive(query: str, days: int = 30,
                            reference: date | None = None,
                            limit: int = 50, fetcher=None) -> list:
    """Collect Internet Archive items for ``query``, windowed
    on the record ``publicdate`` against the ``days`` days up
    to ``reference`` (inclusive) — server-side via the range
    query in ``internetarchive_search_url`` and re-checked
    here. ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that touches
    the network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = internetarchive_search_url(query, days=days,
                                     reference=reference,
                                     limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Internet Archive fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_internetarchive_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-DATACITE-1: fifteenth keyless collector ---
#
# DataCite DOI metadata search (api.datacite.org/dois) needs
# no key, login or token. Same contract as the collectors
# above, with the differences stated plainly:
#
# - the item date is the record's ``registered`` timestamp —
#   the exact moment the DOI record was registered with
#   DataCite, which the search honours as a range in the
#   query syntax (verified live 2026-12-21), so the window
#   is applied server-side with that range and re-checked
#   here (the Europe PMC precedent). The record's own
#   ``publicationYear`` is NOT the item date: it is
#   item-supplied, often a bare year and sometimes a future
#   one,
# - the query is escaped term by term before it enters the
#   query syntax, so user text searches as plain terms and
#   cannot inject its own fielded or range clauses (the
#   Internet Archive precedent),
# - results are sorted newest-registration first
#   (``sort=-registered``) so a full page is the freshest
#   slice of the window, not an arbitrary one,
# - the item title is the first non-empty title the record
#   carries; a record with no title is skipped,
# - the item text is the record's Abstract description when
#   one is carried, else its first description, with any
#   HTML markup stripped — honestly empty when a record
#   carries no description at all,
# - the item URL is the DOI resolver link built from the
#   record's DOI; a record with no DOI is skipped, because
#   it has no honest link,
# - engagement is the ``citationCount`` the response itself
#   returns (an invalid or negative count is honestly 0),
# - nothing is screened here either — Aegis still screens
#   at the brief door.

DC_SOURCE = "DataCite"
_DC_SEARCH = "https://api.datacite.org/dois"
_DOI_RESOLVER = "https://doi.org/"
_DC_LIMIT_MAX = 50
_DC_QUERY_SPECIALS = set('\\+-=<>!(){}[]^"~*?:/|&')


def _dc_escape_term(term: str) -> str:
    """One query term with every query-syntax character
    backslash-escaped, so the term searches as literal text."""
    return "".join("\\" + char if char in _DC_QUERY_SPECIALS
                   else char for char in term)


def datacite_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The DataCite DOI search URL for ``query``, windowed
    server-side on the record ``registered`` range for the
    ``days`` days up to ``reference`` (inclusive), newest
    registrations first. ``limit`` is a page size this
    collector actually serves (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DC_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DC_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    terms = " ".join(_dc_escape_term(term)
                     for term in query.split())
    ranged = (f"{terms} AND registered:"
              f"[{start.isoformat()}T00:00:00Z TO "
              f"{reference.isoformat()}T23:59:59Z]")
    params = urllib.parse.urlencode({
        "query": ranged,
        "page[size]": str(limit),
        "sort": "-registered",
    })
    return f"{_DC_SEARCH}?{params}"


def parse_datacite_items(text: str) -> list:
    """DataCite search response text -> research item dicts.
    Raises ValueError on a response that is not the documented
    shape — a collector must fail loud, never brief a guessed
    parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"DataCite response is not JSON: {e}") from None
    if not isinstance(data, dict) or \
            not isinstance(data.get("data"), list):
        raise ValueError(
            "DataCite response holds no 'data' list")
    items = []
    for record in data["data"]:
        if not isinstance(record, dict):
            continue
        attrs = record.get("attributes")
        if not isinstance(attrs, dict):
            continue
        title = ""
        titles = attrs.get("titles")
        if isinstance(titles, list):
            for entry in titles:
                if isinstance(entry, dict):
                    candidate = " ".join(
                        str(entry.get("title") or "").split())
                    if candidate:
                        title = candidate
                        break
        if not title:
            continue  # a record without a title is not a result
        doi = str(attrs.get("doi") or "").strip()
        if not doi:
            continue  # no DOI: no honest resolver link
        raw_date = str(attrs.get("registered") or "").strip()
        try:
            day = date.fromisoformat(raw_date[:10])
        except ValueError:
            continue  # unregistered-undated: cannot window it
        if raw_date[:10] != day.isoformat():
            continue
        abstract = ""
        fallback = ""
        descriptions = attrs.get("descriptions")
        if isinstance(descriptions, list):
            for entry in descriptions:
                if not isinstance(entry, dict):
                    continue
                cleaned = " ".join(html.unescape(re.sub(
                    r"<[^>]+>", " ",
                    str(entry.get("description") or ""))).split())
                if not cleaned:
                    continue
                if entry.get("descriptionType") == "Abstract":
                    abstract = cleaned
                    break
                if not fallback:
                    fallback = cleaned
        citations = attrs.get("citationCount")
        if isinstance(citations, bool):
            engagement = 0
        elif isinstance(citations, int):
            engagement = max(citations, 0)
        elif isinstance(citations, str) and \
                citations.strip().isdigit():
            engagement = int(citations.strip())
        else:
            engagement = 0
        items.append({
            "source": DC_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": abstract or fallback,
            "url": _DOI_RESOLVER + urllib.parse.quote(doi, safe="/"),
            "engagement": engagement,
        })
    return items


def collect_datacite(query: str, days: int = 30,
                     reference: date | None = None, limit: int = 50,
                     fetcher=None) -> list:
    """Collect DataCite items for ``query``, windowed on the
    record ``registered`` timestamp against the ``days`` days
    up to ``reference`` (inclusive) — server-side via the range
    query in ``datacite_search_url`` and re-checked here.
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = datacite_search_url(query, days=days, reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("DataCite fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_datacite_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-GITLAB-1: sixteenth keyless collector ----
#
# GitLab public project search (gitlab.com/api/v4/projects)
# needs no key, login or token. Same contract as the collectors
# above, with the differences stated plainly:
#
# - the item date is the project's ``last_activity_at`` — the
#   project's own last-activity timestamp, which the search
#   honours as the ``updated_after`` / ``updated_before``
#   window (verified live 2026-12-21: a January-2025 window
#   returned only projects whose last activity fell in it),
#   so the window is applied server-side with those bounds
#   and re-checked here on ``last_activity_at``. The list
#   response carries NO ``updated_at`` field, and the
#   project's ``created_at`` is NOT the item date: a project
#   created years ago can be active today (verified live: a
#   2020-created project with 2026-12-21 activity),
# - results are sorted most-recently-updated first
#   (``order_by=updated_at``, ``sort=desc``) so a full page
#   is the freshest slice of the window, not an arbitrary
#   one,
# - the query rides as a plain ``search`` parameter value,
#   never as query syntax, so user text cannot inject
#   filters or clauses,
# - only public projects are requested (``visibility=public``)
#   and a record whose own visibility field says otherwise
#   is skipped anyway,
# - the item title is the project's ``name_with_namespace``
#   (falling back to ``path_with_namespace``, then ``name``);
#   a project with no name is skipped,
# - the item text is the project description, honestly empty
#   when a project carries none,
# - the item URL is the project's ``web_url``; a project
#   with no web URL is skipped, because it has no honest
#   link,
# - engagement is the ``star_count`` the response itself
#   returns (an invalid or negative count is honestly 0),
# - GitLab's anonymous search rate-limits rapid repeated
#   requests (one HTTP 429 observed live after several
#   probes in quick succession, 2026-12-21); a collect is
#   exactly one request, and ``collect_all`` isolates a
#   failed source by name,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

GL_SOURCE = "GitLab"
_GITLAB_SEARCH = "https://gitlab.com/api/v4/projects"
_GL_LIMIT_MAX = 50


def gitlab_search_url(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50) -> str:
    """The GitLab public project-search URL for ``query``,
    windowed server-side with ``updated_after`` /
    ``updated_before`` bounds for the ``days`` days up to
    ``reference`` (inclusive), most recently updated first.
    ``limit`` is a page size this collector actually serves
    (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GL_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GL_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "search": query.strip(),
        "order_by": "updated_at",
        "sort": "desc",
        "per_page": str(limit),
        "updated_after": f"{start.isoformat()}T00:00:00Z",
        "updated_before": f"{reference.isoformat()}T23:59:59Z",
        "visibility": "public",
    })
    return f"{_GITLAB_SEARCH}?{params}"


def parse_gitlab_items(text: str) -> list:
    """GitLab project-search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"GitLab response is not JSON: {e}") from None
    if not isinstance(data, list):
        raise ValueError(
            "GitLab response is not a project list")
    items = []
    for project in data:
        if not isinstance(project, dict):
            continue
        visibility = project.get("visibility")
        if visibility is not None and visibility != "public":
            continue  # only public projects are briefed
        name = ""
        for key in ("name_with_namespace", "path_with_namespace",
                    "name"):
            candidate = " ".join(
                str(project.get(key) or "").split())
            if candidate:
                name = candidate
                break
        if not name:
            continue  # a project without a name is not a result
        url = str(project.get("web_url") or "").strip()
        if not url:
            continue  # no web URL: no honest link
        raw = project.get("last_activity_at")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            try:
                stamp = datetime.fromisoformat(
                    raw.replace("Z", "+00:00")).date()
            except ValueError:
                stamp = None
        if stamp is None:
            continue  # undated: the brief cannot window it honestly
        stars = project.get("star_count")
        if isinstance(stars, bool) or \
                not isinstance(stars, (int, float)) or stars < 0:
            stars = 0
        items.append({
            "source": GL_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(
                str(project.get("description") or "").split()),
            "url": url,
            "engagement": stars,
        })
    return items


def collect_gitlab(query: str, days: int = 30,
                   reference: date | None = None, limit: int = 50,
                   fetcher=None) -> list:
    """Collect GitLab project items for ``query``, windowed
    on the project ``last_activity_at`` against the ``days``
    days up to ``reference`` (inclusive) — server-side via
    the ``updated_after`` / ``updated_before`` bounds in
    ``gitlab_search_url`` and re-checked here. ``fetcher``
    is injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = gitlab_search_url(query, days=days, reference=reference,
                            limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GitLab fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_gitlab_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-INSPIRE-1: seventeenth keyless collector -
#
# INSPIRE-HEP literature search (inspirehep.net/api/literature)
# needs no key, login or token. Same contract as the collectors
# above, with the differences stated plainly:
#
# - INSPIRE offers no server-side date-window parameter this
#   collector can trust, so the window is applied client-side
#   on the record's ``earliest_date`` — the record's own
#   earliest publication date, named as what it is (the
#   Polymarket / Hugging Face / Zenodo precedent; the brief
#   re-checks the window anyway). A record whose
#   ``earliest_date`` is not a full YYYY-MM-DD date is
#   skipped: year-only dates occur in this index (verified
#   live 2026-12-21) and cannot be windowed honestly. A
#   record can also carry a future ``earliest_date`` (a
#   journal issue dated ahead); it simply falls outside the
#   window, like any future-dated Crossref work,
# - results are sorted ``mostrecent`` first so a full page
#   is the freshest slice, not an arbitrary one,
# - the query rides as a plain ``q`` parameter value, never
#   assembled into INSPIRE fielded-search syntax by this
#   collector,
# - only the fields briefed are requested (``fields``), so
#   the one response stays small,
# - the item title is the record's first title; a record
#   with no title is skipped,
# - the item text is the record's first abstract, honestly
#   empty when a record carries none,
# - the item URL is the record's literature page, built
#   from its ``control_number`` (verified live 2026-12-21:
#   the page resolves); a record with no control number is
#   skipped, because it has no honest link,
# - engagement is the ``citation_count`` the response
#   itself returns (an invalid or negative count is
#   honestly 0),
# - nothing is screened here either — Aegis still screens
#   at the brief door.

IN_SOURCE = "INSPIRE"
_INSPIRE_SEARCH = "https://inspirehep.net/api/literature"
_INSPIRE_PAGE = "https://inspirehep.net/literature/"
_IN_LIMIT_MAX = 50


def inspire_search_url(query: str, days: int = 30,
                       reference: date | None = None,
                       limit: int = 50) -> str:
    """The INSPIRE-HEP literature-search URL for ``query``,
    freshest first. The window is NOT in the URL: INSPIRE
    offers no server-side date bound this collector can
    trust, so ``collect_inspire`` windows client-side on
    each record's ``earliest_date`` for the ``days`` days
    up to ``reference`` (inclusive). ``reference`` is
    accepted (and validated) for contract symmetry with the
    other collectors. ``limit`` is a page size this
    collector actually serves (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _IN_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_IN_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "sort": "mostrecent",
        "size": str(limit),
        "fields": ("titles,abstracts,earliest_date,"
                   "citation_count,control_number"),
    })
    return f"{_INSPIRE_SEARCH}?{params}"


def parse_inspire_items(text: str) -> list:
    """INSPIRE-HEP literature-search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape — a collector must
    fail loud, never brief a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"INSPIRE response is not JSON: {e}") from None
    hits = data.get("hits") if isinstance(data, dict) else None
    rows = hits.get("hits") if isinstance(hits, dict) else None
    if not isinstance(rows, list):
        raise ValueError(
            "INSPIRE response holds no 'hits.hits' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        meta = row.get("metadata")
        if not isinstance(meta, dict):
            continue
        title = ""
        titles = meta.get("titles")
        if isinstance(titles, list):
            for entry in titles:
                if isinstance(entry, dict):
                    title = " ".join(
                        str(entry.get("title") or "").split())
                    if title:
                        break
        if not title:
            continue  # a record without a title is not a result
        number = meta.get("control_number")
        if isinstance(number, bool) or \
                not isinstance(number, int) or number <= 0:
            continue  # no control number: no honest link
        raw = meta.get("earliest_date")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            try:
                stamp = date.fromisoformat(raw.strip())
            except ValueError:
                stamp = None
        if stamp is None:
            # Missing or partial (year-only) date: the brief
            # cannot window it honestly.
            continue
        text = ""
        abstracts = meta.get("abstracts")
        if isinstance(abstracts, list):
            for entry in abstracts:
                if isinstance(entry, dict):
                    text = " ".join(
                        str(entry.get("value") or "").split())
                    if text:
                        break
        cites = meta.get("citation_count")
        if isinstance(cites, bool) or \
                not isinstance(cites, (int, float)) or cites < 0:
            cites = 0
        items.append({
            "source": IN_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": text,
            "url": f"{_INSPIRE_PAGE}{number}",
            "engagement": cites,
        })
    return items


def collect_inspire(query: str, days: int = 30,
                    reference: date | None = None, limit: int = 50,
                    fetcher=None) -> list:
    """Collect INSPIRE-HEP literature items for ``query``,
    windowed client-side on each record's ``earliest_date``
    against the ``days`` days up to ``reference``
    (inclusive) — INSPIRE offers no server-side date bound
    this collector can trust (the Polymarket / Hugging
    Face / Zenodo precedent; the brief re-checks the window
    anyway). ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module
    that touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = inspire_search_url(query, days=days, reference=reference,
                             limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("INSPIRE fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_inspire_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-CT-1: eighteenth keyless collector -------
#
# ClinicalTrials.gov study search (clinicaltrials.gov/api/v2/
# studies) needs no key, login or token. Same contract as the
# collectors above, with the differences stated plainly:
#
# - the window rides server-side in ``filter.advanced`` as an
#   AREA[LastUpdatePostDate]RANGE[start,reference] expression
#   this collector assembles from validated ``date`` objects
#   only — never from user text — and ``collect_clinicaltrials``
#   re-checks the window client-side on each record's own
#   ``lastUpdatePostDate`` anyway (the brief re-checks it too).
#   Verified live 2026-12-21: a current window and a
#   January-2025 window each returned only studies whose
#   last-update date fell inside it,
# - the live API rejects the documented ``sortBy`` parameter
#   (HTTP 400 "unknown parameter", verified 2026-12-21), so
#   no sort is requested or claimed: a full page is the
#   registry's own relevance order, not a freshest slice,
# - the query rides as a plain ``query.term`` parameter
#   value, never assembled into the registry's fielded
#   search syntax by this collector,
# - the item date is the record's ``lastUpdatePostDate`` —
#   the date the registry record was last updated, named as
#   what it is. A record whose date is not a full
#   YYYY-MM-DD date is skipped: the registry's date structs
#   can carry partial dates, and a partial date cannot be
#   windowed honestly (the INSPIRE precedent),
# - the item title is the record's brief title (falling
#   back to its official title); a record with neither is
#   skipped,
# - the item text is the record's brief summary, honestly
#   empty when a record carries none,
# - the item URL is the record's study page, built from
#   its NCT number (verified live 2026-12-21: the page
#   resolves); a record with no NCT number is skipped,
#   because it has no honest link,
# - engagement is honestly 0: the registry returns no
#   engagement signal this collector can report,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

CT_SOURCE = "ClinicalTrials.gov"
_CT_SEARCH = "https://clinicaltrials.gov/api/v2/studies"
_CT_PAGE = "https://clinicaltrials.gov/study/"
_CT_LIMIT_MAX = 50


def clinicaltrials_search_url(query: str, days: int = 30,
                              reference: date | None = None,
                              limit: int = 50) -> str:
    """The ClinicalTrials.gov study-search URL for ``query``
    in the ``days`` days up to ``reference`` (inclusive).
    The window rides in the URL as an advanced filter on
    ``LastUpdatePostDate`` assembled from the validated
    window dates only; ``collect_clinicaltrials`` re-checks
    it client-side anyway. No sort is requested: the live
    API rejects ``sortBy`` (HTTP 400, verified 2026-12-21),
    so a page is the registry's relevance order. ``limit``
    is a page size this collector actually serves (1..50,
    the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _CT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_CT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    window = (f"AREA[LastUpdatePostDate]RANGE["
              f"{start.isoformat()},{reference.isoformat()}]")
    params = urllib.parse.urlencode({
        "query.term": query.strip(),
        "filter.advanced": window,
        "format": "json",
        "countTotal": "true",
        "pageSize": str(limit),
    })
    return f"{_CT_SEARCH}?{params}"


def parse_clinicaltrials_items(text: str) -> list:
    """ClinicalTrials.gov study-search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape — a collector must
    fail loud, never brief a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"ClinicalTrials.gov response is not JSON: {e}") from None
    rows = data.get("studies") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError(
            "ClinicalTrials.gov response holds no 'studies' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        section = row.get("protocolSection")
        if not isinstance(section, dict):
            continue
        ident = section.get("identificationModule")
        if not isinstance(ident, dict):
            continue
        nct = ident.get("nctId")
        if not isinstance(nct, str) or not nct.strip():
            continue  # no NCT number: no honest link
        title = " ".join(
            str(ident.get("briefTitle") or "").split())
        if not title:
            title = " ".join(
                str(ident.get("officialTitle") or "").split())
        if not title:
            continue  # a record without a title is not a result
        status = section.get("statusModule")
        stamp = None
        if isinstance(status, dict):
            struct = status.get("lastUpdatePostDateStruct")
            if isinstance(struct, dict):
                raw = struct.get("date")
                if isinstance(raw, str) and raw.strip():
                    try:
                        stamp = date.fromisoformat(raw.strip())
                    except ValueError:
                        stamp = None
        if stamp is None:
            # Missing or partial (not full YYYY-MM-DD) date:
            # the brief cannot window it honestly.
            continue
        text = ""
        description = section.get("descriptionModule")
        if isinstance(description, dict):
            text = " ".join(
                str(description.get("briefSummary") or "").split())
        items.append({
            "source": CT_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": text,
            "url": f"{_CT_PAGE}{nct.strip()}",
            "engagement": 0,
        })
    return items


def collect_clinicaltrials(query: str, days: int = 30,
                           reference: date | None = None,
                           limit: int = 50,
                           fetcher=None) -> list:
    """Collect ClinicalTrials.gov study items for ``query``,
    windowed server-side on each record's
    ``lastUpdatePostDate`` against the ``days`` days up to
    ``reference`` (inclusive) and re-checked client-side
    (the brief re-checks the window anyway). ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = clinicaltrials_search_url(query, days=days,
                                    reference=reference,
                                    limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("ClinicalTrials.gov fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_clinicaltrials_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-FR-1: nineteenth keyless collector -------
#
# Federal Register document search (federalregister.gov/api/v1/
# documents.json) needs no key, login or token. Same contract as
# the collectors above, with the differences stated plainly:
#
# - the window rides server-side in
#   ``conditions[publication_date][gte]`` /
#   ``conditions[publication_date][lte]`` assembled from
#   validated ``date`` objects only — never from user text —
#   and ``collect_federalregister`` re-checks the window
#   client-side on each document's own ``publication_date``
#   anyway (the brief re-checks it too). Verified live
#   2026-12-21: a current window and a January-2025 window
#   each returned only documents published inside it,
# - ``order=newest`` is requested, so a page is the freshest
#   slice first (verified live 2026-12-21),
# - the query rides as a plain ``conditions[term]`` parameter
#   value, never assembled into any search syntax,
# - the item date is the document's ``publication_date``.
#   A document whose date is not a full YYYY-MM-DD date is
#   skipped: a partial date cannot be windowed honestly,
# - the item title is the document's title; a document with
#   no title is skipped,
# - the item text is the document's abstract, honestly empty
#   when a document carries none,
# - the item URL is the document's ``html_url`` page
#   (verified live 2026-12-21: a returned page resolves); a
#   document with no URL is skipped, because it has no
#   honest link,
# - engagement is honestly 0: the register returns no
#   engagement signal this collector can report,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

FR_SOURCE = "Federal Register"
_FR_SEARCH = "https://www.federalregister.gov/api/v1/documents.json"
_FR_LIMIT_MAX = 50


def federalregister_search_url(query: str, days: int = 30,
                               reference: date | None = None,
                               limit: int = 50) -> str:
    """The Federal Register document-search URL for ``query``
    in the ``days`` days up to ``reference`` (inclusive).
    The window rides in the URL as publication-date bounds
    assembled from the validated window dates only;
    ``collect_federalregister`` re-checks it client-side
    anyway. ``order=newest`` makes a page the freshest slice.
    ``limit`` is a page size this collector actually serves
    (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _FR_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_FR_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "conditions[term]": query.strip(),
        "conditions[publication_date][gte]": start.isoformat(),
        "conditions[publication_date][lte]": reference.isoformat(),
        "order": "newest",
        "per_page": str(limit),
        "fields[]": ["title", "publication_date", "html_url",
                     "abstract"],
    }, doseq=True)
    return f"{_FR_SEARCH}?{params}"


def parse_federalregister_items(text: str) -> list:
    """Federal Register document-search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape — a collector must
    fail loud, never brief a guessed parse."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"Federal Register response is not JSON: {e}") from None
    rows = data.get("results") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError(
            "Federal Register response holds no 'results' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # a document without a title is not a result
        raw = row.get("publication_date")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            try:
                stamp = date.fromisoformat(raw.strip())
            except ValueError:
                stamp = None
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        url = str(row.get("html_url") or "").strip()
        if not url:
            continue  # no honest link
        items.append({
            "source": FR_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(row.get("abstract") or "").split()),
            "url": url,
            "engagement": 0,
        })
    return items


def collect_federalregister(query: str, days: int = 30,
                            reference: date | None = None,
                            limit: int = 50,
                            fetcher=None) -> list:
    """Collect Federal Register document items for ``query``,
    windowed server-side on each document's
    ``publication_date`` against the ``days`` days up to
    ``reference`` (inclusive) and re-checked client-side
    (the brief re-checks the window anyway). ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = federalregister_search_url(query, days=days,
                                     reference=reference,
                                     limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Federal Register fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_federalregister_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-DRYAD-1: twentieth keyless collector ----
#
# Dryad dataset search (datadryad.org/api/v2/search) needs no
# key, login or token. Same contract as the collectors above,
# with the differences stated plainly:
#
# - the API offers no server-side date window and no sort
#   parameter this collector can trust: sort / sortBy /
#   orderBy probes were all ignored live 2026-12-21 (identical
#   relevance order returned), so no window or sort rides in
#   the URL and ``collect_dryad`` windows client-side on each
#   dataset's ``publicationDate`` (the Polymarket / Hugging
#   Face precedent; the brief re-checks the window anyway).
#   A collect briefs only in-window datasets among the
#   returned relevance page,
# - the item date is the dataset's ``publicationDate``. A
#   dataset whose date is not a full YYYY-MM-DD date is
#   skipped: a partial date cannot be windowed honestly,
# - the item title is the dataset's title; a dataset with
#   no title is skipped,
# - the item text is the dataset's abstract with HTML
#   markup stripped, honestly empty when a dataset carries
#   none,
# - the item URL is the DOI resolver link built from the
#   dataset's ``identifier`` (``doi:10.…``); a dataset with
#   no DOI-shaped identifier is skipped, because it has no
#   honest link (a returned DOI was verified live to resolve
#   on 2026-12-21),
# - engagement is the ``metrics.citations`` count the
#   response itself returns; an invalid or negative count
#   is honestly 0,
# - the response's ``authors`` field carries author emails
#   and is deliberately never read, stored or briefed — no
#   personal information rides into a brief,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

DR_SOURCE = "Dryad"
_DRYAD_SEARCH = "https://datadryad.org/api/v2/search"
_DRYAD_LIMIT_MAX = 100


def dryad_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The Dryad dataset-search URL for ``query``. Dryad
    offers no server-side date window or sort this collector
    can trust, so the URL carries only the plain query and
    the page size; ``collect_dryad`` windows client-side on
    each dataset's ``publicationDate``. ``days`` and
    ``reference`` are validated here so a bad window fails
    before any fetch, exactly as in the other collectors.
    ``limit`` is a page size this collector actually serves
    (1..100; ``per_page=100`` was served live 2026-12-21)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DRYAD_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DRYAD_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "per_page": str(limit),
    })
    return f"{_DRYAD_SEARCH}?{params}"


def parse_dryad_items(text: str) -> list:
    """Dryad dataset-search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``authors`` field is never
    read: it carries author emails."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Dryad response is not JSON: {e}") from None
    embedded = data.get("_embedded") if isinstance(data, dict) else None
    rows = embedded.get("stash:datasets") \
        if isinstance(embedded, dict) else None
    if not isinstance(rows, list):
        raise ValueError(
            "Dryad response holds no 'stash:datasets' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # a dataset without a title is not a result
        raw = row.get("publicationDate")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            try:
                stamp = date.fromisoformat(raw.strip())
            except ValueError:
                stamp = None
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        identifier = str(row.get("identifier") or "").strip()
        doi = identifier[4:] if identifier.startswith("doi:") else ""
        if not doi.startswith("10.") or "/" not in doi:
            continue  # no DOI-shaped identifier: no honest link
        abstract = str(row.get("abstract") or "")
        abstract = " ".join(html.unescape(
            re.sub(r"<[^>]+>", " ", abstract)).split())
        metrics = row.get("metrics")
        citations = metrics.get("citations") \
            if isinstance(metrics, dict) else None
        if isinstance(citations, bool) \
                or not isinstance(citations, (int, float)) \
                or citations < 0:
            citations = 0
        items.append({
            "source": DR_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": abstract,
            "url": f"https://doi.org/{doi}",
            "engagement": citations,
        })
    return items


def collect_dryad(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50,
                  fetcher=None) -> list:
    """Collect Dryad dataset items for ``query``, windowed
    client-side on each dataset's ``publicationDate`` against
    the ``days`` days up to ``reference`` (inclusive) — the
    API offers no server-side window — and re-checked by the
    brief anyway. ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module
    that touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = dryad_search_url(query, days=days,
                           reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Dryad fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_dryad_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-APPLEPODCASTS-1: twenty-first collector -
#
# Apple Podcasts episode search (itunes.apple.com/search,
# entity=podcastEpisode) needs no key, login or token. Same
# contract as the collectors above, with the differences
# stated plainly:
#
# - the API offers no sort parameter, so no sort is claimed:
#   a page is the service's own relevance order and
#   ``collect_applepodcasts`` windows client-side on each
#   episode's ``releaseDate`` (the Dryad / Polymarket
#   precedent; the brief re-checks the window anyway). A
#   collect briefs only in-window episodes among the
#   returned page,
# - the item date is the calendar date of the episode's
#   ``releaseDate`` timestamp. An episode whose date is
#   missing or not a full date is skipped: a partial date
#   cannot be windowed honestly,
# - the item title is the episode's ``trackName``; an
#   episode with no title is skipped,
# - the item text is the episode's ``description``
#   (falling back to ``shortDescription``), honestly empty
#   when an episode carries neither,
# - the item URL is the episode's own ``trackViewUrl``
#   page; an episode with no such page is skipped, because
#   it has no honest link (a returned page was verified
#   live to resolve on 2026-12-21),
# - engagement is honestly 0: the response returns no
#   engagement metric,
# - structured fields that can carry personal or feed
#   data (``feedUrl``, ``episodeUrl``, artist and artwork
#   fields) are deliberately never read, stored or
#   briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

AP_SOURCE = "Apple Podcasts"
_APPLEPODCASTS_SEARCH = "https://itunes.apple.com/search"
_APPLEPODCASTS_LIMIT_MAX = 200


def applepodcasts_search_url(query: str, days: int = 30,
                             reference: date | None = None,
                             limit: int = 50) -> str:
    """The Apple Podcasts episode-search URL for ``query``.
    The API offers no server-side date window or sort, so
    the URL carries only the plain query, the podcast
    episode entity and the page size; ``collect_applepodcasts``
    windows client-side on each episode's ``releaseDate``.
    ``days`` and ``reference`` are validated here so a bad
    window fails before any fetch, exactly as in the other
    collectors. ``limit`` is a page size this collector
    actually serves (1..200; ``limit=200`` was served live
    2026-12-21)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _APPLEPODCASTS_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_APPLEPODCASTS_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "term": query.strip(),
        "media": "podcast",
        "entity": "podcastEpisode",
        "limit": str(limit),
    })
    return f"{_APPLEPODCASTS_SEARCH}?{params}"


def parse_applepodcasts_items(text: str) -> list:
    """Apple Podcasts episode-search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape — a collector must
    fail loud, never brief a guessed parse. Fields that
    can carry feed or personal data are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Apple Podcasts response is not JSON: {e}") from None
    rows = data.get("results") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Apple Podcasts response holds no 'results' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        if row.get("kind") not in (None, "podcast-episode"):
            continue  # not an episode: not a result for this collector
        title = " ".join(str(row.get("trackName") or "").split())
        if not title:
            continue  # an episode without a title is not a result
        raw = row.get("releaseDate")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        url = str(row.get("trackViewUrl") or "").strip()
        if not url.startswith("https://"):
            continue  # no episode page: no honest link
        body = str(row.get("description")
                   or row.get("shortDescription") or "")
        body = " ".join(body.split())
        items.append({
            "source": AP_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": body,
            "url": url,
            "engagement": 0,
        })
    return items


def collect_applepodcasts(query: str, days: int = 30,
                          reference: date | None = None,
                          limit: int = 50,
                          fetcher=None) -> list:
    """Collect Apple Podcasts episode items for ``query``,
    windowed client-side on each episode's ``releaseDate``
    against the ``days`` days up to ``reference``
    (inclusive) — the API offers no server-side window —
    and re-checked by the brief anyway. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = applepodcasts_search_url(query, days=days,
                                   reference=reference,
                                   limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Apple Podcasts fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_applepodcasts_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-SPACEFLIGHTNEWS-1: twenty-second collector -
#
# Spaceflight News article search (api.spaceflightnewsapi.net/
# v4/articles) needs no key, login or token. Same contract as
# the collectors above, with the differences stated plainly:
#
# - the window rides server-side as ``published_at_gte``
#   assembled from the validated window start only — never
#   from user text — and ``collect_spaceflightnews``
#   re-checks the window client-side on each article's own
#   ``published_at`` anyway (the brief re-checks it too).
#   Verified live 2026-12-21: a 30-day window returned only
#   in-window articles,
# - ``ordering=-published_at`` is requested, so a page is
#   strictly newest-first (verified live 2026-12-21),
# - the query rides as a plain ``search`` parameter value,
#   never assembled into any search syntax,
# - the item date is the calendar date of the article's
#   ``published_at`` timestamp. An article whose date is
#   missing or not a full date is skipped: a partial date
#   cannot be windowed honestly,
# - the item title is the article's ``title``; an article
#   with no title is skipped,
# - the item text is the article's ``summary``, honestly
#   empty when an article carries none,
# - the item URL is the article's own ``url`` page (a
#   returned article URL was verified live to resolve on
#   2026-12-21); an article whose URL is not https is
#   skipped, because it has no honest link,
# - engagement is honestly 0: the response returns no
#   engagement metric,
# - the response's ``authors``, ``image_url`` and
#   ``featured`` fields are deliberately never read, stored
#   or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

SF_SOURCE = "Spaceflight News"
_SF_SEARCH = "https://api.spaceflightnewsapi.net/v4/articles"
_SF_LIMIT_MAX = 50


def spaceflightnews_search_url(query: str, days: int = 30,
                               reference: date | None = None,
                               limit: int = 50) -> str:
    """The Spaceflight News article-search URL for ``query``
    in the ``days`` days up to ``reference`` (inclusive).
    The window rides in the URL as a ``published_at_gte``
    bound assembled from the validated window start only;
    ``collect_spaceflightnews`` re-checks it client-side
    anyway. ``ordering=-published_at`` makes a page the
    freshest slice first. ``limit`` is a page size this
    collector actually serves (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _SF_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_SF_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "search": query.strip(),
        "published_at_gte": start.isoformat(),
        "ordering": "-published_at",
        "limit": str(limit),
    })
    return f"{_SF_SEARCH}?{params}"


def parse_spaceflightnews_items(text: str) -> list:
    """Spaceflight News article-search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape — a collector must
    fail loud, never brief a guessed parse. The
    ``authors``, ``image_url`` and ``featured`` fields are
    never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(
            f"Spaceflight News response is not JSON: {e}") from None
    rows = data.get("results") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError(
            "Spaceflight News response holds no 'results' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # an article without a title is not a result
        raw = row.get("published_at")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        url = str(row.get("url") or "").strip()
        if not url.startswith("https://"):
            continue  # no article page: no honest link
        items.append({
            "source": SF_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(row.get("summary") or "").split()),
            "url": url,
            "engagement": 0,
        })
    return items


def collect_spaceflightnews(query: str, days: int = 30,
                            reference: date | None = None,
                            limit: int = 50,
                            fetcher=None) -> list:
    """Collect Spaceflight News article items for ``query``,
    windowed server-side with ``published_at_gte`` against
    the ``days`` days up to ``reference`` (inclusive) and
    re-checked client-side (the brief re-checks the window
    anyway). ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module
    that touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = spaceflightnews_search_url(query, days=days,
                                     reference=reference,
                                     limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Spaceflight News fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    return [item for item in parse_spaceflightnews_items(text)
            if start <= date.fromisoformat(item["date"]) <= reference]


# --- RESEARCH-COLLECT-NASAIMAGES-1: twenty-third collector ----
#
# NASA Images library search (images-api.nasa.gov/search)
# needs no key, login or token. Same contract as the
# collectors above, with the differences stated plainly:
#
# - the window rides server-side only at year granularity
#   as ``year_start`` / ``year_end`` assembled from the
#   validated window's start and end years — never from
#   user text — and ``collect_nasaimages`` re-checks the
#   exact window client-side on each item's own
#   ``date_created`` anyway (the brief re-checks it too).
#   Verified live 2026-12-21: the year filters are honoured
#   server-side but only at year granularity,
# - the default ordering is relevance, NOT date (verified
#   live 2026-12-21: a 100-item page returned dates
#   unsorted), so ``collect_nasaimages`` sorts its
#   in-window items newest-first client-side and takes the
#   limit — and never paginates past the one request to
#   hide that a narrow window over one relevance page can
#   honestly yield few items,
# - the item date is the calendar date of the item's
#   ``data[0].date_created`` timestamp. An item whose date
#   is missing or not a full date is skipped: a partial
#   date cannot be windowed honestly. An item with no
#   ``data`` record at all is skipped the same way,
# - the item title is ``data[0].title``; an item with no
#   title is skipped,
# - the item text is ``data[0].description``, honestly
#   empty when an item carries none,
# - the item URL is the human detail page
#   ``https://images.nasa.gov/details/<nasa_id>`` with the
#   nasa_id URL-quoted (a detail page was verified live to
#   resolve on 2026-12-21); an item with no nasa_id is
#   skipped, because it has no honest link — a URL is
#   never invented,
# - engagement is honestly 0: the response returns no
#   engagement metric,
# - the ``links`` image renditions (no hotlinking asset
#   files), ``description_508``, and the photographer /
#   location fields are deliberately never read, stored
#   or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

NI_SOURCE = "NASA Images"
_NI_SEARCH = "https://images-api.nasa.gov/search"
_NI_PAGE_SIZE = 100
_NI_LIMIT_MAX = 50
_NI_DETAIL = "https://images.nasa.gov/details/"


def nasaimages_search_url(query: str, days: int = 30,
                          reference: date | None = None,
                          limit: int = 50) -> str:
    """The NASA Images library-search URL for ``query`` in
    the ``days`` days up to ``reference`` (inclusive). The
    window rides in the URL only as ``year_start`` /
    ``year_end`` assembled from the validated window's
    years; ``collect_nasaimages`` re-checks the exact
    window client-side anyway. The page size is fixed at
    100 (served live 2026-12-21); ``limit`` is the
    client-side take after the newest-first sort, not a
    page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _NI_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_NI_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "media_type": "image",
        "page_size": str(_NI_PAGE_SIZE),
        "year_start": str(start.year),
        "year_end": str(reference.year),
    })
    return f"{_NI_SEARCH}?{params}"


def parse_nasaimages_items(text: str) -> list:
    """NASA Images library-search response text -> research
    item dicts. Raises ValueError on a response that is not
    the documented shape — a collector must fail loud, never
    brief a guessed parse. The ``links`` renditions,
    ``description_508``, photographer and location fields
    are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"NASA Images response is not JSON: {e}") from None
    collection = data.get("collection") if isinstance(data, dict) else None
    rows = collection.get("items") if isinstance(collection, dict) else None
    if not isinstance(rows, list):
        raise ValueError(
            "NASA Images response holds no 'collection.items' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        records = row.get("data")
        record = records[0] if isinstance(records, list) and records \
            and isinstance(records[0], dict) else None
        if record is None:
            continue  # no data record: nothing honest to brief
        title = " ".join(str(record.get("title") or "").split())
        if not title:
            continue  # an item without a title is not a result
        raw = record.get("date_created")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        nasa_id = str(record.get("nasa_id") or "").strip()
        if not nasa_id:
            continue  # no nasa_id: no honest detail-page link
        items.append({
            "source": NI_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(record.get("description") or "").split()),
            "url": _NI_DETAIL + urllib.parse.quote(nasa_id, safe=""),
            "engagement": 0,
        })
    return items


def collect_nasaimages(query: str, days: int = 30,
                       reference: date | None = None,
                       limit: int = 50,
                       fetcher=None) -> list:
    """Collect NASA Images library items for ``query``,
    windowed server-side at year granularity and re-checked
    client-side against the exact ``days`` days up to
    ``reference`` (inclusive), sorted newest-first
    client-side (the API's default order is relevance, not
    date) and capped at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = nasaimages_search_url(query, days=days,
                                reference=reference,
                                limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("NASA Images fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_nasaimages_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-CRATES-1: twenty-fourth collector -------
#
# crates.io crate search (crates.io/api/v1/crates) needs no
# key, login or token; the shared fetcher's User-Agent header
# is all the API policy asks of anonymous clients. Same
# contract as the collectors above, with the differences
# stated plainly:
#
# - the API offers no date-window parameter, so the request
#   asks the server for its ``recent-updates`` sort (verified
#   live 2026-12-21: the page arrives newest-update-first)
#   and ``collect_crates`` re-checks the exact window
#   client-side on each crate's own ``updated_at`` anyway
#   (the brief re-checks it too),
# - the item date is the calendar date of the crate's
#   ``updated_at`` timestamp — the moment the crate was most
#   recently updated (a new version or a metadata change),
#   named as what it is. A crate whose timestamp is missing
#   or not a full date is skipped: a partial date cannot be
#   windowed honestly,
# - ``per_page`` is fixed at 100, the API's verified cap
#   (a larger page size is HTTP 400, verified live
#   2026-12-21), and no second page is fetched: the
#   recent-updates page is the freshest slice, so a narrow
#   window can honestly yield few items,
# - the item title is the crate ``name``; an item with no
#   name is skipped. The item text is the crate
#   ``description``, honestly empty when a crate carries
#   none,
# - the item URL is the human detail page
#   ``https://crates.io/crates/<name>`` built only from a
#   name that matches the crates.io naming rule (starts
#   with a letter, then letters / digits / ``-`` / ``_``);
#   an item whose name fails that rule is skipped, because
#   it has no honest link — a URL is never invented, and
#   the response's ``homepage`` / ``repository`` /
#   ``documentation`` fields are never used as the link,
# - engagement is the ``downloads`` count the response
#   itself returns (a missing or non-count value is
#   honestly 0, never invented),
# - nothing is screened here either — Aegis still screens
#   at the brief door.

CIO_SOURCE = "crates.io"
_CIO_SEARCH = "https://crates.io/api/v1/crates"
_CIO_PAGE_SIZE = 100
_CIO_LIMIT_MAX = 50
_CIO_DETAIL = "https://crates.io/crates/"
_CIO_NAME = re.compile(r"^[A-Za-z][A-Za-z0-9_-]{0,63}$")


def crates_search_url(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50) -> str:
    """The crates.io crate-search URL for ``query``. The API
    offers no date-window parameter, so the URL carries only
    the query, the server-side ``recent-updates`` sort and
    the fixed page size of 100 (the verified cap);
    ``collect_crates`` re-checks the exact ``days`` days up
    to ``reference`` (inclusive) client-side on each crate's
    ``updated_at``. ``limit`` is the client-side take after
    the newest-first sort, not a page size (1..50, the
    shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _CIO_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_CIO_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "sort": "recent-updates",
        "per_page": str(_CIO_PAGE_SIZE),
    })
    return f"{_CIO_SEARCH}?{params}"


def parse_crates_items(text: str) -> list:
    """crates.io crate-search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``homepage``, ``repository``
    and ``documentation`` fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"crates.io response is not JSON: {e}") from None
    rows = data.get("crates") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("crates.io response holds no 'crates' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        name = str(row.get("name") or "").strip()
        if not _CIO_NAME.match(name):
            continue  # no valid crate name: no honest detail link
        raw = row.get("updated_at")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        downloads = row.get("downloads")
        if isinstance(downloads, bool) or not isinstance(downloads, int) \
                or downloads < 0:
            downloads = 0
        items.append({
            "source": CIO_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(str(row.get("description") or "").split()),
            "url": _CIO_DETAIL + urllib.parse.quote(name, safe=""),
            "engagement": downloads,
        })
    return items


def collect_crates(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50,
                   fetcher=None) -> list:
    """Collect crates.io crates for ``query``, sorted
    newest-update-first server-side and re-checked
    client-side against the exact ``days`` days up to
    ``reference`` (inclusive) on each crate's ``updated_at``,
    sorted newest-first client-side as well and capped at
    ``limit``. ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module
    that touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = crates_search_url(query, days=days,
                            reference=reference,
                            limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("crates.io fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_crates_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-NPM-1: the npm registry collector --------
#
# The npm registry search API is keyless (verified live
# 2026-12-21: HTTP 200 in about a second for a plain search,
# and an empty-match query returns an empty ``objects``
# list). The honest shape of this source:
#
# - the item date is the calendar date of the package's
#   ``date`` timestamp — the moment the package's latest
#   version was published, named as what it is. A package
#   whose timestamp is missing or not a full date is
#   skipped: a partial date cannot be windowed honestly,
# - the API offers no date-window or date-sort parameter:
#   results arrive in relevance order, so the exact window
#   is re-checked client-side and the in-window items are
#   sorted newest-first client-side. ``size`` is fixed at
#   250 (a larger value is silently clamped to 250,
#   verified live 2026-12-21), and no second page is
#   fetched: one relevance page is the slice this source
#   honestly offers, so a narrow window can honestly yield
#   few items,
# - the item title is the package ``name``; an item with
#   no name is skipped. The item text is the package
#   ``description``, honestly empty when a package carries
#   none,
# - the item URL is the human detail page
#   ``https://www.npmjs.com/package/<name>`` built only
#   from a name that matches the npm naming rule (an
#   unscoped lowercase name, or a scoped ``@scope/name``,
#   each segment starting with a letter or digit and then
#   letters / digits / ``.`` / ``-`` / ``_``, at most 214
#   characters in total); an item whose name fails that
#   rule is skipped, because it has no honest link — a URL
#   is never invented, and the response's ``links`` fields
#   are never used as the link,
# - engagement is the ``downloads.monthly`` count the
#   response itself returns (a missing or non-count value
#   is honestly 0, never invented),
# - the response's ``links`` (homepage / repository /
#   bugs), ``publisher`` and ``maintainers`` fields are
#   NEVER read: the publisher and maintainer records carry
#   personal email addresses, which never enter Athena,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

NPM_SOURCE = "npm"
_NPM_SEARCH = "https://registry.npmjs.org/-/v1/search"
_NPM_PAGE_SIZE = 250
_NPM_LIMIT_MAX = 50
_NPM_DETAIL = "https://www.npmjs.com/package/"
_NPM_NAME = re.compile(
    r"^(?:@[a-z0-9][a-z0-9._-]*/)?[a-z0-9][a-z0-9._-]*$")


def npm_search_url(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50) -> str:
    """The npm registry search URL for ``query``. The API
    offers no date-window or date-sort parameter, so the
    URL carries only the query text and the fixed page
    size of 250 (larger values are silently clamped to
    250, verified live 2026-12-21); ``collect_npm``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) client-side on each package's ``date`` and
    sorts newest-first client-side. ``limit`` is the
    client-side take after that sort, not a page size
    (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _NPM_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_NPM_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "text": query.strip(),
        "size": str(_NPM_PAGE_SIZE),
    })
    return f"{_NPM_SEARCH}?{params}"


def parse_npm_items(text: str) -> list:
    """npm registry search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``links``, ``publisher``
    and ``maintainers`` fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"npm response is not JSON: {e}") from None
    rows = data.get("objects") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("npm response holds no 'objects' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        package = row.get("package")
        if not isinstance(package, dict):
            continue
        name = str(package.get("name") or "").strip()
        if len(name) > 214 or not _NPM_NAME.match(name):
            continue  # no valid npm name: no honest detail link
        raw = package.get("date")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        downloads = row.get("downloads")
        monthly = downloads.get("monthly") \
            if isinstance(downloads, dict) else None
        if isinstance(monthly, bool) or not isinstance(monthly, int) \
                or monthly < 0:
            monthly = 0
        items.append({
            "source": NPM_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(
                str(package.get("description") or "").split()),
            "url": _NPM_DETAIL + urllib.parse.quote(name, safe="/@"),
            "engagement": monthly,
        })
    return items


def collect_npm(query: str, days: int = 30,
                reference: date | None = None,
                limit: int = 50,
                fetcher=None) -> list:
    """Collect npm packages for ``query``: the registry
    returns one relevance-ordered page, ``collect_npm``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each package's ``date``, sorts
    newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that
    touches the network, and this collector makes exactly
    one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = npm_search_url(query, days=days,
                         reference=reference,
                         limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("npm fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_npm_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-MAVEN-1: the Maven Central collector ----
#
# The Maven Central search API (search.maven.org Solr search)
# is keyless (verified live 2026-12-21: HTTP 200 in about a
# second for a plain search, and an empty-match query returns
# an empty ``docs`` list). The honest shape of this source:
#
# - the item date is the UTC calendar date of the artifact's
#   ``timestamp`` — epoch milliseconds of the moment the
#   artifact's latest version was published, named as what
#   it is. An artifact whose timestamp is missing, not an
#   integer count, or not positive is skipped: it cannot be
#   windowed honestly,
# - the API offers no date-window or date-sort parameter:
#   results arrive in relevance order, so the exact window
#   is re-checked client-side and the in-window items are
#   sorted newest-first client-side. ``rows`` is fixed at
#   200 (verified live 2026-12-21: a rows=200 request
#   returns 200 docs), and no second page is fetched: one
#   relevance page is the slice this source honestly
#   offers, so a narrow window can honestly yield few
#   items,
# - the item title is the artifact id ``<group>:<artifact>``;
#   an item with no group or artifact id is skipped. The
#   item text is honestly empty: the search response
#   carries no description (its ``text`` field is a token
#   list of file names, not prose, and is never briefed),
# - the item URL is the human detail page
#   ``https://central.sonatype.com/artifact/<group>/<artifact>``
#   built only from ids that match the Maven id rule (a
#   letter or digit, then letters / digits / ``.`` / ``-``
#   / ``_``); an item whose ids fail that rule is skipped,
#   because it has no honest link — a URL is never
#   invented,
# - engagement is honestly 0: the response returns no
#   download or engagement metric (``versionCount`` counts
#   published versions, not engagement, and is never
#   presented as one),
# - nothing is screened here either — Aegis still screens
#   at the brief door.

MVN_SOURCE = "Maven Central"
_MVN_SEARCH = "https://search.maven.org/solrsearch/select"
_MVN_PAGE_SIZE = 200
_MVN_LIMIT_MAX = 50
_MVN_DETAIL = "https://central.sonatype.com/artifact/"
_MVN_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")


def maven_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The Maven Central search URL for ``query``. The API
    offers no date-window or date-sort parameter, so the
    URL carries only the query text, the fixed page size
    of 200 and the JSON response flag; ``collect_maven``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) client-side on each artifact's
    ``timestamp`` and sorts newest-first client-side.
    ``limit`` is the client-side take after that sort, not
    a page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MVN_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MVN_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "rows": str(_MVN_PAGE_SIZE),
        "wt": "json",
    })
    return f"{_MVN_SEARCH}?{params}"


def parse_maven_items(text: str) -> list:
    """Maven Central search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``text`` and ``ec`` token
    lists and the ``versionCount`` field are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Maven Central response is not JSON: {e}") \
            from None
    response = data.get("response") if isinstance(data, dict) else None
    rows = response.get("docs") if isinstance(response, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Maven Central response holds no 'docs' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        group = str(row.get("g") or "").strip()
        artifact = str(row.get("a") or "").strip()
        if not _MVN_ID.match(group) or not _MVN_ID.match(artifact):
            continue  # no honest detail link without valid ids
        stamp_ms = row.get("timestamp")
        if isinstance(stamp_ms, bool) or not isinstance(stamp_ms, int) \
                or stamp_ms <= 0:
            continue  # undated: cannot window honestly
        try:
            day = datetime.fromtimestamp(
                stamp_ms / 1000, tz=timezone.utc).date()
        except (OverflowError, OSError, ValueError):
            continue  # out-of-range stamp: cannot window honestly
        items.append({
            "source": MVN_SOURCE,
            "date": day.isoformat(),
            "title": f"{group}:{artifact}",
            "text": "",
            "url": _MVN_DETAIL + urllib.parse.quote(
                group, safe="._-") + "/" + urllib.parse.quote(
                    artifact, safe="._-"),
            "engagement": 0,
        })
    return items


def collect_maven(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50,
                  fetcher=None) -> list:
    """Collect Maven Central artifacts for ``query``: the
    search returns one relevance-ordered page,
    ``collect_maven`` re-checks the exact ``days`` days up
    to ``reference`` (inclusive) on each artifact's
    latest-version ``timestamp`` date, sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = maven_search_url(query, days=days,
                           reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Maven Central fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_maven_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-WIKIPEDIA-1: the Wikipedia collector ----
#
# The English Wikipedia API (MediaWiki action API, list=search)
# is keyless (verified live 2026-12-21: HTTP 200 in 1.4-1.8s
# for a plain search, a 50-result last-edit page arrived
# strictly newest-first, and an empty-match query returns an
# empty ``search`` list). The honest shape of this source:
#
# - the item date is the calendar date of the article's
#   ``timestamp`` — the moment of its latest revision, named
#   as what it is, NOT the article's creation date. An
#   article whose timestamp is missing or not a full date
#   is skipped: a partial date cannot be windowed honestly,
# - the API offers no date-window parameter, so the exact
#   window is re-checked client-side (the npm / Maven
#   precedent); it does offer a ``last_edit_desc`` sort, so
#   the one page fetched is the most recently revised page,
#   and the in-window items are sorted newest-first
#   client-side as well. ``srlimit`` is fixed at 50 and the
#   search is pinned to the main namespace (``srnamespace``
#   0, articles only), and no second page is fetched: one
#   page is the slice this source honestly offers, so a
#   narrow window can honestly yield few items,
# - the item title is the article ``title``; an item with
#   no title is skipped. The item text is the ``snippet``
#   with its HTML markup (the ``searchmatch`` spans) stripped
#   and entities unescaped — markup is never briefed,
# - the item URL is the canonical article page
#   ``https://en.wikipedia.org/wiki/<title>`` built from
#   the title itself (spaces become underscores, the rest
#   percent-encoded) — a URL is never invented from any
#   other field,
# - engagement is honestly 0: the response returns no
#   engagement metric (``wordcount`` is the article's size
#   in words, not engagement, and is never presented as
#   one; ``size`` is bytes, likewise never read),
# - nothing is screened here either — Aegis still screens
#   at the brief door.

WP_SOURCE = "Wikipedia"
_WP_SEARCH = "https://en.wikipedia.org/w/api.php"
_WP_PAGE_SIZE = 50
_WP_LIMIT_MAX = 50
_WP_DETAIL = "https://en.wikipedia.org/wiki/"
_WP_TAG = re.compile(r"<[^>]+>")


def wikipedia_search_url(query: str, days: int = 30,
                         reference: date | None = None,
                         limit: int = 50) -> str:
    """The Wikipedia article-search URL for ``query``. The
    API offers no date-window parameter, so the URL carries
    only the query text, the main-namespace pin, the
    ``last_edit_desc`` sort and the fixed page size of 50;
    ``collect_wikipedia`` re-checks the exact ``days`` days
    up to ``reference`` (inclusive) client-side on each
    article's latest-revision ``timestamp`` and sorts
    newest-first client-side. ``limit`` is the client-side
    take after that sort, not a page size (1..50, the
    shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _WP_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_WP_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "action": "query",
        "list": "search",
        "srsearch": query.strip(),
        "srnamespace": "0",
        "srsort": "last_edit_desc",
        "srlimit": str(_WP_PAGE_SIZE),
        "format": "json",
    })
    return f"{_WP_SEARCH}?{params}"


def parse_wikipedia_items(text: str) -> list:
    """Wikipedia article-search response text -> research
    item dicts. Raises ValueError on a response that is not
    the documented shape — a collector must fail loud, never
    brief a guessed parse. The ``wordcount`` and ``size``
    fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Wikipedia response is not JSON: {e}") \
            from None
    query = data.get("query") if isinstance(data, dict) else None
    rows = query.get("search") if isinstance(query, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Wikipedia response holds no 'search' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # no title: no article, no honest link
        raw = row.get("timestamp")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        snippet = html.unescape(_WP_TAG.sub(
            " ", str(row.get("snippet") or "")))
        items.append({
            "source": WP_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(snippet.split()),
            "url": _WP_DETAIL + urllib.parse.quote(
                title.replace(" ", "_"), safe="/_()"),
            "engagement": 0,
        })
    return items


def collect_wikipedia(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50,
                      fetcher=None) -> list:
    """Collect English Wikipedia articles for ``query``: the
    search returns one page sorted by latest revision,
    ``collect_wikipedia`` re-checks the exact ``days`` days
    up to ``reference`` (inclusive) on each article's
    latest-revision ``timestamp`` date, sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = wikipedia_search_url(query, days=days,
                               reference=reference,
                               limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Wikipedia fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_wikipedia_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-NTRS-1: NASA Technical Reports Server -----
#
# The twenty-eighth keyless collector: NASA Technical Reports
# Server record search (``ntrs.nasa.gov/api/citations/search``,
# no key, no account; verified live 2026-12-21: HTTP 200 in
# ~1.1s, the title search honoured — 1,567 results for a test
# query and an empty list for a no-match query — and the
# canonical citation page answered 200). GDELT was re-probed
# first for this slot and answered HTTP 429 again (issue #22's
# revisit bar still unmet); OpenAlex answered HTTP 429,
# MusicBrainz answered HTTP 503, and the World Bank documents
# API route probed answered 404. The contract differences,
# stated plainly:
#
# - the item date is the calendar date of the record's
#   ``distributionDate`` — the date NTRS distributed the
#   record, named as what it is, not the record's ``created``
#   timestamp and not any publication date the record itself
#   claims. A record whose ``distributionDate`` is missing or
#   not a full date is skipped: it cannot be windowed
#   honestly,
# - the API offers no trusted date window, and a probed sort
#   parameter was not honoured (the page came back unsorted),
#   so no server window or sort is claimed: ``collect_ntrs``
#   re-checks the exact ``days`` days up to ``reference``
#   (inclusive) client-side and sorts the in-window items
#   newest-first client-side (the Maven/Wikipedia precedent;
#   the brief re-checks the window anyway). ``page.size`` is
#   fixed at 50 and no second page is fetched: one page is
#   the slice this source honestly offers, so a narrow
#   window can honestly yield few items,
# - the item title is the record ``title``; a record with no
#   title is skipped. The search response carries no
#   abstract, so the item text is honestly empty — a summary
#   is never invented from keywords or any other field,
# - the item URL is the canonical citation page
#   ``https://ntrs.nasa.gov/citations/<id>`` built only from
#   a validated numeric record ``id`` — a record whose id is
#   not a plain integer has no honest link and is skipped,
# - engagement is honestly 0: the response returns no
#   engagement metric (``downloads`` is a list of file
#   entries, not a count, and is never presented as one),
# - the response's ``authorAffiliations`` field — which
#   carries author names and organisations — is never read,
#   stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

NTRS_SOURCE = "NASA NTRS"
_NTRS_SEARCH = "https://ntrs.nasa.gov/api/citations/search"
_NTRS_PAGE_SIZE = 50
_NTRS_LIMIT_MAX = 50
_NTRS_DETAIL = "https://ntrs.nasa.gov/citations/"


def ntrs_search_url(query: str, days: int = 30,
                    reference: date | None = None,
                    limit: int = 50) -> str:
    """The NTRS record-search URL for ``query``. The API
    offers no trusted date-window parameter and a probed
    sort parameter was not honoured, so the URL carries
    only the title query text and the fixed page size of
    50; ``collect_ntrs`` re-checks the exact ``days`` days
    up to ``reference`` (inclusive) client-side on each
    record's ``distributionDate`` and sorts newest-first
    client-side. ``limit`` is the client-side take after
    that sort, not a page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _NTRS_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_NTRS_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "title": query.strip(),
        "page.size": str(_NTRS_PAGE_SIZE),
    })
    return f"{_NTRS_SEARCH}?{params}"


def parse_ntrs_items(text: str) -> list:
    """NTRS record-search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``authorAffiliations`` and
    ``downloads`` fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"NASA NTRS response is not JSON: {e}") \
            from None
    rows = data.get("results") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("NASA NTRS response holds no 'results' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # no title: no record, no honest link
        record_id = row.get("id")
        # The live API returns the id as an int for older
        # records and as a digit string for recent ones
        # (verified 2026-12-21); both are the same numeric
        # citation id. Anything else has no honest link.
        if isinstance(record_id, bool) or not isinstance(
                record_id, (int, str)) \
                or (isinstance(record_id, str)
                    and not (record_id.isdigit() and int(record_id) > 0)) \
                or (isinstance(record_id, int) and record_id <= 0):
            continue  # no numeric id: no honest citation link
        raw = row.get("distributionDate")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        items.append({
            "source": NTRS_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": "",
            "url": _NTRS_DETAIL + str(record_id),
            "engagement": 0,
        })
    return items


def collect_ntrs(query: str, days: int = 30,
                 reference: date | None = None,
                 limit: int = 50,
                 fetcher=None) -> list:
    """Collect NASA NTRS records for ``query``: the search
    returns one page in relevance order, ``collect_ntrs``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each record's ``distributionDate``,
    sorts newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = ntrs_search_url(query, days=days,
                          reference=reference,
                          limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("NASA NTRS fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_ntrs_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-DATAVERSE-1: Harvard Dataverse ---------
#
# The twenty-ninth keyless collector: Harvard Dataverse
# dataset search (``dataverse.harvard.edu/api/search``, no
# key, no account; verified live 2026-12-21: HTTP 200 in
# ~1s, the query honoured — 382 datasets for a test query
# with ``type=dataset`` and an empty items list for a
# no-match query — and ``per_page=50`` returned a full
# 50-item page). Probed and dropped first for this slot:
# GDELT re-probed answered HTTP 429 again (issue #22's
# revisit bar still unmet), Codeberg repo search answered
# HTTP 429, Bitbucket repository search answered HTTP
# 404, Semantic Scholar answered HTTP 429, OSF search
# answered HTTP 400/404, MetaCPAN search answered HTTP
# 500, OpenAlex answered HTTP 429 again, MusicBrainz
# answered HTTP 503 again, the World Bank documents route
# answered 404 again, the Library of Congress search
# timed out, Lobsters search answered HTTP 404, Bluesky
# public search answered HTTP 403, Wikimedia Commons
# search returned a too-busy error payload, CourtListener
# search now requires authentication (HTTP 401),
# catalog.data.gov package_search answered HTTP 404, and
# the ChemRxiv public API answered HTTP 403. The contract
# differences, stated plainly:
#
# - the search is restricted to datasets (``type=dataset``):
#   file and dataverse hits carry different shapes and are
#   not datasets; only dataset records are collected,
# - the item date is the calendar date of the dataset's
#   ``published_at`` timestamp — when this Dataverse
#   published the dataset, named as what it is, not the
#   record's ``createdAt`` or ``updatedAt``. A dataset
#   whose ``published_at`` is missing or not a full date
#   is skipped: it cannot be windowed honestly,
# - the API offers no trusted date window or sort for
#   this contract, so no server window or sort is
#   claimed: ``collect_dataverse`` re-checks the exact
#   ``days`` days up to ``reference`` (inclusive)
#   client-side and sorts the in-window items
#   newest-first client-side (the Maven/Wikipedia/NTRS
#   precedent; the brief re-checks the window anyway).
#   ``per_page`` is fixed at 50 and no second page is
#   fetched: one page is the slice this source honestly
#   offers, so a narrow window can honestly yield few
#   items,
# - the item title is the dataset ``name``; a record with
#   no name is skipped. The item text is the dataset
#   ``description`` with HTML markup stripped and
#   entities unescaped — markup is never briefed; a
#   dataset with no description gets honestly empty text,
# - the item URL is ``https://doi.org/<doi>`` built only
#   from a validated ``global_id`` of the form
#   ``doi:10.<registrant>/<suffix>`` — a record whose
#   global_id is not a plain DOI has no honest link and
#   is skipped; the response's own ``url`` field is never
#   trusted as the link,
# - engagement is honestly 0: the response returns no
#   engagement metric (``fileCount`` is a count of files
#   in the dataset, not engagement, and is never
#   presented as one),
# - the response's ``authors``, ``citation``,
#   ``citationHtml`` and ``contacts`` fields — which
#   carry author names and contact details — are never
#   read, stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

DV_SOURCE = "Harvard Dataverse"
_DV_SEARCH = "https://dataverse.harvard.edu/api/search"
_DV_PAGE_SIZE = 50
_DV_LIMIT_MAX = 50
_DV_DOI = "https://doi.org/"
_DV_DOI_RE = re.compile(r"^10\.\d{4,9}/\S+$")


def dataverse_search_url(query: str, days: int = 30,
                         reference: date | None = None,
                         limit: int = 50) -> str:
    """The Harvard Dataverse dataset-search URL for
    ``query``. The API offers no trusted date-window or
    sort for this contract, so the URL carries only the
    query text, the ``type=dataset`` restriction and the
    fixed page size of 50; ``collect_dataverse``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) client-side on each dataset's
    ``published_at`` and sorts newest-first client-side.
    ``limit`` is the client-side take after that sort,
    not a page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DV_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DV_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "type": "dataset",
        "per_page": str(_DV_PAGE_SIZE),
    })
    return f"{_DV_SEARCH}?{params}"


def parse_dataverse_items(text: str) -> list:
    """Harvard Dataverse search response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail loud,
    never brief a guessed parse. The ``authors``,
    ``citation``, ``citationHtml`` and ``contacts`` fields
    are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Harvard Dataverse response is not JSON: {e}") \
            from None
    payload = data.get("data") if isinstance(data, dict) else None
    rows = payload.get("items") if isinstance(payload, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Harvard Dataverse response holds no 'items' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        if row.get("type") != "dataset":
            continue  # not a dataset record: not this collector's shape
        title = " ".join(str(row.get("name") or "").split())
        if not title:
            continue  # no name: no dataset, no honest link
        global_id = row.get("global_id")
        doi = None
        if isinstance(global_id, str) and global_id.startswith("doi:"):
            candidate = global_id[4:].strip()
            if _DV_DOI_RE.match(candidate):
                doi = candidate
        if doi is None:
            continue  # no valid DOI: no honest link
        raw = row.get("published_at")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        description = " ".join(html.unescape(
            re.sub(r"<[^>]+>", " ",
                   str(row.get("description") or ""))).split())
        items.append({
            "source": DV_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": description,
            "url": _DV_DOI + doi,
            "engagement": 0,
        })
    return items


def collect_dataverse(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50,
                      fetcher=None) -> list:
    """Collect Harvard Dataverse datasets for ``query``:
    the search returns one page in relevance order,
    ``collect_dataverse`` re-checks the exact ``days``
    days up to ``reference`` (inclusive) on each dataset's
    ``published_at``, sorts newest-first client-side and
    caps at ``limit``. ``fetcher`` is injectable for
    tests; the default fetcher is the only code path in
    this module that touches the network, and this
    collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = dataverse_search_url(query, days=days,
                               reference=reference,
                               limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Harvard Dataverse fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_dataverse_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-EDGAR-1: SEC EDGAR --------------------
#
# The thirtieth keyless collector: SEC EDGAR full-text
# search (``efts.sec.gov/LATEST/search-index``, no key, no
# account; verified live 2026-12-21: HTTP 200 in ~2s, the
# query honoured — 10,000+ hits for a test phrase — and an
# empty hits list for a no-match query). Probed and
# dropped first for this slot: Semantic Scholar answered
# HTTP 429 again, GDELT answered HTTP 429 again (issue
# #22's revisit bar still unmet), MusicBrainz answered
# HTTP 503 again, catalog.data.gov package_search
# answered HTTP 404 again, OpenAlex answered HTTP 429
# (its keyless budget is shared per network IP and was
# exhausted), and the NuGet and Docker Hub searches
# answered HTTP 200 but carry no date field, so their
# items cannot be windowed honestly. The contract
# differences, stated plainly:
#
# - the item date is the filing's ``file_date`` — the
#   date the filing was filed with the SEC, a full
#   calendar date. A hit whose ``file_date`` is missing
#   or not a full date is skipped: it cannot be windowed
#   honestly,
# - the API offers no trusted date window or sort for
#   this contract, so no server window or sort is
#   claimed: ``collect_edgar`` re-checks the exact
#   ``days`` days up to ``reference`` (inclusive)
#   client-side and sorts the in-window items
#   newest-first client-side (the Dataverse precedent;
#   the brief re-checks the window anyway). One request
#   per collect and no second page is fetched: one page
#   is the slice this source honestly offers,
# - the item title is the filing's ``form`` plus the
#   filer's public EDGAR display name — the first of
#   ``display_names``, with the trailing ``(CIK ...)``
#   parenthetical removed, because the CIK already rides
#   in the item URL. A hit with no form or no display
#   name is skipped: it cannot be titled honestly,
# - the item text is the hit's ``file_description`` when
#   present, honestly empty otherwise — the search
#   response carries no filing text and none is invented,
# - the item URL is the Archives filing URL built only
#   from a validated accession number (``adsh``, the
#   ``NNNNNNNNNN-NN-NNNNNN`` shape), a validated CIK
#   (``ciks[0]``, digits only, leading zeros removed for
#   the Archives path) and the hit's own filename taken
#   from its ``_id`` — whose prefix must equal the
#   ``adsh`` and whose filename must be a plain file
#   name. A hit whose identifiers do not validate has
#   no honest link and is skipped,
# - engagement is honestly 0: the response returns no
#   engagement metric,
# - the response's location and state fields
#   (``biz_locations``, ``biz_states``, ``inc_states``)
#   and every other address-shaped field are never read,
#   stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

ED_SOURCE = "SEC EDGAR"
_ED_SEARCH = "https://efts.sec.gov/LATEST/search-index"
_ED_LIMIT_MAX = 50
_ED_ADSH_RE = re.compile(r"^\d{10}-\d{2}-\d{6}$")
_ED_CIK_RE = re.compile(r"^\d{1,10}$")
_ED_FILE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
_ED_CIK_SUFFIX_RE = re.compile(r"\s*\(CIK\s+\d+\)\s*$")


def edgar_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The SEC EDGAR full-text search URL for ``query``.
    The API offers no trusted date-window or sort for
    this contract, so the URL carries only the query
    text; ``collect_edgar`` re-checks the exact ``days``
    days up to ``reference`` (inclusive) client-side on
    each filing's ``file_date`` and sorts newest-first
    client-side. ``limit`` is the client-side take after
    that sort, not a page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _ED_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_ED_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({"q": query.strip()})
    return f"{_ED_SEARCH}?{params}"


def parse_edgar_items(text: str) -> list:
    """SEC EDGAR full-text search response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail loud,
    never brief a guessed parse. The response's
    ``biz_locations``, ``biz_states`` and ``inc_states``
    fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"SEC EDGAR response is not JSON: {e}") \
            from None
    payload = data.get("hits") if isinstance(data, dict) else None
    rows = payload.get("hits") if isinstance(payload, dict) else None
    if not isinstance(rows, list):
        raise ValueError("SEC EDGAR response holds no 'hits' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        src = row.get("_source")
        if not isinstance(src, dict):
            continue
        form = " ".join(str(src.get("form") or "").split())
        names = src.get("display_names")
        name = ""
        if isinstance(names, list) and names and \
                isinstance(names[0], str):
            name = _ED_CIK_SUFFIX_RE.sub(
                "", " ".join(names[0].split())).strip()
        if not form or not name:
            continue  # no form or filer name: no honest title
        raw = src.get("file_date")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip()
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        adsh = src.get("adsh")
        if not isinstance(adsh, str) or not _ED_ADSH_RE.match(adsh):
            continue  # no valid accession number: no honest link
        ciks = src.get("ciks")
        cik = None
        if isinstance(ciks, list) and ciks and \
                isinstance(ciks[0], str) and \
                _ED_CIK_RE.match(ciks[0].strip()):
            cik = str(int(ciks[0].strip()))
        if cik is None:
            continue  # no valid CIK: no honest link
        hit_id = row.get("_id")
        filename = None
        if isinstance(hit_id, str) and ":" in hit_id:
            prefix, _, tail = hit_id.partition(":")
            if prefix == adsh and _ED_FILE_RE.match(tail):
                filename = tail
        if filename is None:
            continue  # id does not name this filing: no honest link
        description = " ".join(
            str(src.get("file_description") or "").split())
        items.append({
            "source": ED_SOURCE,
            "date": stamp.isoformat(),
            "title": f"{form} — {name}",
            "text": description,
            "url": (f"https://www.sec.gov/Archives/edgar/data/"
                    f"{cik}/{adsh.replace('-', '')}/{filename}"),
            "engagement": 0,
        })
    return items


def collect_edgar(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50,
                  fetcher=None) -> list:
    """Collect SEC EDGAR filings for ``query``: the search
    returns one page in relevance order, ``collect_edgar``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each filing's ``file_date``, sorts
    newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that
    touches the network, and this collector makes exactly
    one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0:
        raise ValueError(f"research limit must be positive: {limit!r}")
    if reference is None:
        reference = date.today()
    url = edgar_search_url(query, days=days,
                           reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("SEC EDGAR fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_edgar_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-GOVUK-1: GOV.UK --------------------------------
#
# The thirty-first keyless collector: GOV.UK search
# (``www.gov.uk/api/search.json``, no key, no account; verified
# live 2026-12-22: HTTP 200 in ~0.3s, the query honoured — 22,863
# results for a test query and total 0 for a no-match query — and
# ``order=-public_timestamp`` honoured, with a 50-item page all
# inside a 30-day window). The contract differences, stated
# plainly:
#
# - the item date is the calendar date of the result's
#   ``public_timestamp`` — when GOV.UK last published or
#   updated the page, named as what it is. A result whose
#   ``public_timestamp`` is missing or not a full date is
#   skipped: it cannot be windowed honestly,
# - the server-side sort by ``-public_timestamp`` was honoured
#   live, so the one page fetched is the freshest slice; the
#   exact ``days`` days up to ``reference`` (inclusive) are
#   still re-checked client-side and the in-window items are
#   sorted newest-first client-side (the brief re-checks the
#   window anyway). ``count`` is fixed at 50 and no second page
#   is fetched: one page is the slice this source honestly
#   offers, so a narrow window can honestly yield few items,
# - the item title is the result ``title``; a result with no
#   title is skipped. The item text is the result
#   ``description``, whitespace-normalised (honestly empty when
#   a result carries none),
# - the item URL is ``https://www.gov.uk`` plus the result's
#   own site-relative ``link`` — a result whose link is
#   missing, absolute, or protocol-relative has no honest link
#   and is skipped,
# - engagement is honestly 0: the response returns no
#   engagement metric (``es_score`` is a relevance score, not
#   engagement, and is never presented as one),
# - the response's ``organisations``, ``expanded_organisations``,
#   ``topical_events`` and ``world_locations`` fields are never
#   read, stored or briefed,
# - nothing is screened here either — Aegis still screens at
#   the brief door.
#
# Probed and dropped first for this slot (live, 2026-12-22):
# GDELT was re-probed again and answered HTTP 429 in 11.98s
# (issue #22's revisit bar still unmet), Openverse answered
# HTTP 401 on a repeat request (anonymous access is not
# reliable), iTunes song search answered 200 but a 30-day
# releaseDate window over a 50-item relevance page yielded 0
# items (release is a premiere date, not recency), Steam's
# storesearch carries no release date at all, Chocolatey
# answered HTTP 400, Packagist's search carries no date field,
# the RePEc API answered with a documentation stub, Mastodon's
# public search reset the connection, Jikan timed out, and
# AniList answered HTTP 400.

GOV_SOURCE = "GOV.UK"
_GOV_SEARCH = "https://www.gov.uk/api/search.json"
_GOV_PAGE_SIZE = 50
_GOV_LIMIT_MAX = 50
_GOV_ORIGIN = "https://www.gov.uk"


def govuk_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The GOV.UK search URL for ``query``. The API offers no
    date-window parameter this collector can trust, so the URL
    carries only the query text, the fixed page size of 50 and
    the ``-public_timestamp`` sort; ``collect_govuk`` re-checks
    the exact ``days`` days up to ``reference`` (inclusive)
    client-side on each result's ``public_timestamp`` and sorts
    newest-first client-side. ``limit`` is the client-side take
    after that sort, not a page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GOV_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GOV_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "count": str(_GOV_PAGE_SIZE),
        "order": "-public_timestamp",
    })
    return f"{_GOV_SEARCH}?{params}"


def parse_govuk_items(text: str) -> list:
    """GOV.UK search response text -> research item dicts. Raises
    ValueError on a response that is not the documented shape — a
    collector must fail loud, never brief a guessed parse. The
    ``organisations``, ``expanded_organisations``,
    ``topical_events`` and ``world_locations`` fields are never
    read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"GOV.UK response is not JSON: {e}") from None
    rows = data.get("results") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("GOV.UK response holds no 'results' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # no title: no page, no honest link
        link = row.get("link")
        if not isinstance(link, str) or not link.startswith("/") \
                or link.startswith("//"):
            continue  # no site-relative link: no honest link
        raw = row.get("public_timestamp")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        items.append({
            "source": GOV_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(row.get("description") or "").split()),
            "url": _GOV_ORIGIN + link,
            "engagement": 0,
        })
    return items


def collect_govuk(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50,
                  fetcher=None) -> list:
    """Collect GOV.UK pages for ``query``: the search returns
    one page sorted by latest ``public_timestamp``,
    ``collect_govuk`` re-checks the exact ``days`` days up to
    ``reference`` (inclusive) on each result's
    ``public_timestamp`` date, sorts newest-first client-side
    and caps at ``limit``. ``fetcher`` is injectable for tests;
    the default fetcher is the only code path in this module
    that touches the network, and this collector makes exactly
    one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GOV_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GOV_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = govuk_search_url(query, days=days,
                           reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GOV.UK fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_govuk_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-WORDPRESS-1: WordPress plugin directory ---
#
# The thirty-second keyless collector: WordPress.org plugin
# directory search (``api.wordpress.org/plugins/info/1.2`` with
# ``action=query_plugins``, no key, no account; verified live
# 2026-12-22: HTTP 200 in ~2.4s, the query honoured — 10,000
# results reported for a test query and an empty plugin list
# for a no-match query). The contract differences, stated
# plainly:
#
# - the item date is the calendar date of the plugin's
#   ``last_updated`` timestamp (served in the API's own
#   ``YYYY-MM-DD h:MMam/pm GMT`` shape) — when the plugin was
#   last updated on the directory, named as what it is, not
#   the ``added`` date the plugin first joined the directory.
#   A plugin whose ``last_updated`` is missing or not in that
#   full shape is skipped: it cannot be windowed honestly,
# - the API offers no date window and no date sort this
#   collector can trust (search results arrive in relevance
#   order), so no server window or sort is claimed:
#   ``collect_wordpress`` re-checks the exact ``days`` days up
#   to ``reference`` (inclusive) client-side and sorts the
#   in-window items newest-first client-side (the Maven /
#   Wikipedia precedent; the brief re-checks the window
#   anyway). ``request[per_page]`` is fixed at 50 and no
#   second page is fetched: one page is the slice this source
#   honestly offers, so a narrow window can honestly yield
#   few items,
# - the item title is the plugin ``name`` and the item text is
#   its ``short_description``: both arrive HTML-escaped (and
#   the description can carry markup), so tags are stripped
#   and entities unescaped before whitespace-normalising —
#   honestly empty when a plugin carries no description. A
#   plugin with no name is skipped,
# - the item URL is the canonical plugin page
#   ``https://wordpress.org/plugins/<slug>/`` built only from
#   a validated ``slug`` (lowercase letters, digits and
#   single hyphens) — a plugin whose slug is missing or not
#   in that shape has no honest link and is skipped,
# - engagement is the plugin's all-time ``downloaded`` count
#   the API itself returns (the crates.io precedent: a
#   download count, named as what it is); a missing or
#   malformed count is honestly 0. The ``rating`` and
#   ``num_ratings`` fields are never presented as engagement,
# - the response's ``author``, ``author_profile``, ``homepage``,
#   ``donate_link`` and ``download_link`` fields — which carry
#   author names, profile URLs and off-directory links — are
#   never read, stored or briefed,
# - nothing is screened here either — Aegis still screens at
#   the brief door.
#
# Probed and dropped first for this slot (live, 2026-12-22):
# Docker Hub search answered 200 but its results carry no
# date field at all, so nothing from it can be windowed
# honestly; the data.gov CKAN ``package_search`` route probed
# answered 404; Semantic Scholar answered HTTP 429 (its
# keyless tier is exhausted and it pushes a key); OpenAlex
# answered HTTP 429 again (keyless budget exhausted, key
# required — no key is ever requested for a collector);
# GDELT was re-probed again and answered HTTP 429 in 17.0s
# (issue #22's revisit bar still unmet).

WPP_SOURCE = "WordPress Plugins"
_WPP_SEARCH = "https://api.wordpress.org/plugins/info/1.2/"
_WPP_PAGE_SIZE = 50
_WPP_LIMIT_MAX = 50
_WPP_ORIGIN = "https://wordpress.org/plugins/"
_WPP_STAMP = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2}) (\d{1,2}):(\d{2})(am|pm) GMT$")
_WPP_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
_WPP_TAG = re.compile(r"<[^>]+>")


def _wpp_clean(value) -> str:
    """Directory text -> plain text: markup stripped, entities
    unescaped, whitespace normalised."""
    text = _WPP_TAG.sub(" ", str(value or ""))
    return " ".join(html.unescape(text).split())


def _wpp_date(value):
    """A ``last_updated`` value -> its calendar date, or None
    when the value is not the API's full timestamp shape."""
    if not isinstance(value, str):
        return None
    match = _WPP_STAMP.match(value.strip())
    if match is None:
        return None
    try:
        stamp = date(int(match.group(1)), int(match.group(2)),
                     int(match.group(3)))
    except ValueError:
        return None
    hour, minute = int(match.group(4)), int(match.group(5))
    if not 1 <= hour <= 12 or minute > 59:
        return None  # not the served shape: cannot window honestly
    return stamp


def wordpress_search_url(query: str, days: int = 30,
                         reference: date | None = None,
                         limit: int = 50) -> str:
    """The WordPress plugin directory search URL for ``query``.
    The API offers no date-window or date-sort parameter this
    collector can trust, so the URL carries only the query
    text, the fixed page size of 50 and the first page;
    ``collect_wordpress`` re-checks the exact ``days`` days up
    to ``reference`` (inclusive) client-side on each plugin's
    ``last_updated`` date and sorts newest-first client-side.
    ``limit`` is the client-side take after that sort, not a
    page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _WPP_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_WPP_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "action": "query_plugins",
        "request[search]": query.strip(),
        "request[per_page]": str(_WPP_PAGE_SIZE),
        "request[page]": "1",
    })
    return f"{_WPP_SEARCH}?{params}"


def parse_wordpress_items(text: str) -> list:
    """WordPress plugin directory response text -> research
    item dicts. Raises ValueError on a response that is not
    the documented shape — a collector must fail loud, never
    brief a guessed parse. The ``author``, ``author_profile``,
    ``homepage``, ``donate_link`` and ``download_link`` fields
    are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"WordPress response is not JSON: {e}") from None
    rows = data.get("plugins") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("WordPress response holds no 'plugins' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = _wpp_clean(row.get("name"))
        if not title:
            continue  # no name: no plugin page, no honest link
        slug = row.get("slug")
        if not isinstance(slug, str) \
                or _WPP_SLUG.fullmatch(slug) is None:
            continue  # no validated slug: no honest link
        stamp = _wpp_date(row.get("last_updated"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        downloads = row.get("downloaded")
        if isinstance(downloads, bool) \
                or not isinstance(downloads, int) or downloads < 0:
            downloads = 0
        items.append({
            "source": WPP_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _wpp_clean(row.get("short_description")),
            "url": _WPP_ORIGIN + slug + "/",
            "engagement": downloads,
        })
    return items


def collect_wordpress(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50,
                      fetcher=None) -> list:
    """Collect WordPress plugins for ``query``: the search
    returns one relevance-ordered page, ``collect_wordpress``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each plugin's ``last_updated`` date, sorts
    newest-first client-side and caps at ``limit``. ``fetcher``
    is injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _WPP_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_WPP_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = wordpress_search_url(query, days=days,
                               reference=reference,
                               limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("WordPress fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_wordpress_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-MIXCLOUD-1: Mixcloud cloudcast search ---
#
# The thirty-third keyless collector: Mixcloud cloudcast
# search (``api.mixcloud.com/search`` with ``type=cloudcast``,
# no key, no account; verified live 2026-12-22: HTTP 200, the
# query honoured and an empty ``data`` list for a no-match
# query). The contract differences, stated plainly:
#
# - the item date is the calendar date of the cloudcast's
#   ``created_time`` timestamp, served in full ISO shape
#   (``YYYY-MM-DDTHH:MM:SSZ``) — when the show was uploaded,
#   named as what it is. A cloudcast whose ``created_time``
#   is missing or not in that full shape is skipped: it
#   cannot be windowed honestly,
# - the API offers no date window and no date sort this
#   collector can trust (search results arrive in the API's
#   own order), so no server window or sort is claimed:
#   ``collect_mixcloud`` re-checks the exact ``days`` days
#   up to ``reference`` (inclusive) client-side and sorts
#   the in-window items newest-first client-side (the
#   WordPress / Maven precedent; the brief re-checks the
#   window anyway). The request ``limit`` is fixed at 50
#   and no second page is fetched: one page is the slice
#   this source honestly offers, so a narrow window can
#   honestly yield few items,
# - the item title is the cloudcast ``name``: markup is
#   stripped and entities unescaped before whitespace-
#   normalising. The search response carries no description
#   field, so the item text is honestly empty — nothing is
#   invented to fill it. A cloudcast with no name is skipped,
# - the item URL is ``https://www.mixcloud.com`` + the
#   cloudcast ``key`` path, built only from a validated
#   ``key`` (``/<username>/<slug>/``, word characters and
#   hyphens in each segment) — the served ``url`` field is
#   never trusted. A cloudcast whose key is missing or not
#   in that shape has no honest link and is skipped,
# - engagement is the cloudcast's ``play_count`` the API
#   itself returns (a play count, named as what it is); a
#   missing or malformed count is honestly 0. The
#   ``favorite_count``, ``listener_count`` and
#   ``repost_count`` fields are never presented as
#   engagement,
# - the response's ``user``, ``hosts`` and ``pictures``
#   fields — which carry uploader names, usernames and
#   profile and image links — are never read, stored or
#   briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped first for this slot (live, 2026-12-22):
# RubyGems search answered 200 but its results carry no
# date field at all, so nothing from it can be windowed
# honestly; MetaCPAN release search answered 200 but its
# default query is fuzzy — a nonsense query matched version
# 0.987, so the query is not honoured; Codeberg repo search
# answered HTTP 429 (this network's address is blocked
# there); Open Library search carries only year-only or
# mixed-shape edition dates, so its items cannot be
# windowed honestly; Bluesky post search answered HTTP 403
# keyless; the Lobsters search JSON route and the Bitbucket
# repository search route both answered HTTP 404.

MX_SOURCE = "Mixcloud"
_MX_SEARCH = "https://api.mixcloud.com/search/"
_MX_PAGE_SIZE = 50
_MX_LIMIT_MAX = 50
_MX_ORIGIN = "https://www.mixcloud.com"
_MX_STAMP = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$")
_MX_KEY = re.compile(r"/[A-Za-z0-9_-]+/[A-Za-z0-9_-]+/")
_MX_TAG = re.compile(r"<[^>]+>")


def _mx_clean(value) -> str:
    """Cloudcast text -> plain text: markup stripped, entities
    unescaped, whitespace normalised."""
    text = _MX_TAG.sub(" ", str(value or ""))
    return " ".join(html.unescape(text).split())


def _mx_date(value):
    """A ``created_time`` value -> its calendar date, or None
    when the value is not the API's full timestamp shape."""
    if not isinstance(value, str):
        return None
    match = _MX_STAMP.match(value.strip())
    if match is None:
        return None
    try:
        stamp = date(int(match.group(1)), int(match.group(2)),
                     int(match.group(3)))
    except ValueError:
        return None
    hour, minute, second = (int(match.group(4)),
                            int(match.group(5)),
                            int(match.group(6)))
    if hour > 23 or minute > 59 or second > 59:
        return None  # not the served shape: cannot window honestly
    return stamp


def mixcloud_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The Mixcloud cloudcast search URL for ``query``. The
    API offers no date-window or date-sort parameter this
    collector can trust, so the URL carries only the query
    text, the cloudcast type and the fixed page size of 50;
    ``collect_mixcloud`` re-checks the exact ``days`` days
    up to ``reference`` (inclusive) client-side on each
    cloudcast's ``created_time`` date and sorts newest-first
    client-side. ``limit`` is the client-side take after
    that sort, not a page size (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MX_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MX_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "type": "cloudcast",
        "limit": str(_MX_PAGE_SIZE),
    })
    return f"{_MX_SEARCH}?{params}"


def parse_mixcloud_items(text: str) -> list:
    """Mixcloud search response text -> research item dicts.
    Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``user``, ``hosts`` and
    ``pictures`` fields are never read, and neither is the
    served ``url`` field: the item URL is built from the
    validated ``key`` path only."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Mixcloud response is not JSON: {e}") from None
    rows = data.get("data") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Mixcloud response holds no 'data' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = _mx_clean(row.get("name"))
        if not title:
            continue  # no name: no show page, no honest link
        key = row.get("key")
        if not isinstance(key, str) \
                or _MX_KEY.fullmatch(key) is None:
            continue  # no validated key: no honest link
        stamp = _mx_date(row.get("created_time"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        plays = row.get("play_count")
        if isinstance(plays, bool) \
                or not isinstance(plays, int) or plays < 0:
            plays = 0
        items.append({
            "source": MX_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": "",
            "url": _MX_ORIGIN + key,
            "engagement": plays,
        })
    return items


def collect_mixcloud(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50,
                     fetcher=None) -> list:
    """Collect Mixcloud cloudcasts for ``query``: the search
    returns one API-ordered page, ``collect_mixcloud``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each cloudcast's ``created_time`` date,
    sorts newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MX_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MX_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = mixcloud_search_url(query, days=days,
                              reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Mixcloud fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_mixcloud_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-GOOGLENEWS-1: thirty-fourth keyless collector ---
#
# Google News RSS search (news.google.com/rss/search) needs no key
# and no account. Probed and dropped first for this slot (live,
# 2026-12-22): Lobsters' search answered HTTP 404, Bitbucket and
# RubyGems reset the connection, data.gov answered HTTP 404,
# CourtListener answered HTTP 401 (auth required), dev.to answered
# HTTP 403, the UK National Archives answered HTTP 500, Jisc
# answered HTTP 403, Figshare's search is POST-only (HTTP 404 on
# GET), OSF's ``q`` was ignored (a no-match query returned three
# unrelated preprints), PubMed's ``pubdate`` is month-precision,
# TVMaze's ``premiered`` is a premiere date not recency, and
# Packagist's search carries no date field. Google News answered
# HTTP 200 keyless in ~0.5 seconds with the query honoured (100
# items for a test query, 0 for a no-match query) and an exact
# ``pubDate`` on every item. The feed offers no trusted date
# window for this contract, so no server window is claimed: the
# URL carries only the query and the fixed locale, and
# ``collect_googlenews`` re-checks the exact ``days`` days up to
# ``reference`` (inclusive) client-side on each item's
# ``pubDate`` and sorts newest-first client-side.

GN_SOURCE = "Google News"
_GN_RSS = "https://news.google.com/rss/search"
_GN_LIMIT_MAX = 50
_GN_LINK_PREFIX = "https://news.google.com/rss/articles/"


def googlenews_search_url(query: str, days: int = 30,
                          reference: date | None = None,
                          limit: int = 50) -> str:
    """The Google News RSS URL for ``query``. The feed offers no
    date-window parameter this collector can trust, so the URL
    carries only the query text and the fixed locale;
    ``collect_googlenews`` re-checks the exact ``days`` days up
    to ``reference`` (inclusive) client-side on each item's
    ``pubDate`` and sorts newest-first client-side. ``limit``
    is the client-side take after that sort, not a page size
    (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GN_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GN_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "hl": "en-US",
        "gl": "US",
        "ceid": "US:en",
    })
    return f"{_GN_RSS}?{params}"


def parse_googlenews_items(text: str) -> list:
    """Google News RSS text -> research item dicts. Raises
    ValueError on a response that is not a well-formed RSS feed
    with a channel — a collector must fail loud, never brief a
    guessed parse."""
    try:
        root = ET.fromstring(text)
    except ET.ParseError as e:
        raise ValueError(f"Google News response is not XML: {e}") from None
    if root.tag != "rss":
        raise ValueError("Google News response is not an RSS feed")
    channel = root.find("channel")
    if channel is None:
        raise ValueError("Google News response holds no channel")
    from email.utils import parsedate_to_datetime
    items = []
    for node in channel.findall("item"):
        title = " ".join(str(node.findtext("title") or "").split())
        if not title:
            continue  # no title: no story, no honest link
        link = node.findtext("link") or ""
        link = " ".join(str(link).split())
        if not link.startswith(_GN_LINK_PREFIX):
            continue  # not the feed's own article link: no honest link
        raw = node.findtext("pubDate") or ""
        stamp = None
        try:
            moment = parsedate_to_datetime(raw.strip())
        except (TypeError, ValueError):
            moment = None
        if moment is not None:
            stamp = moment.date()
        if stamp is None:
            continue  # missing/unparseable date: cannot window honestly
        desc_node = node.find("description")
        # The snippet rides inside an <a> child, so findtext (text
        # before the first child) would return nothing; itertext
        # gathers every text node. Live feeds escape that markup
        # as text instead, so strip any remaining tags and
        # unescape entities afterwards — both forms then clean
        # the same way.
        desc = "".join(desc_node.itertext()) if desc_node is not None else ""
        desc = " ".join(html.unescape(re.sub(r"<[^>]+>", " ", desc)).split())
        items.append({
            "source": GN_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": desc,
            "url": link,
            "engagement": 0,
        })
    return items


def collect_googlenews(query: str, days: int = 30,
                       reference: date | None = None,
                       limit: int = 50,
                       fetcher=None) -> list:
    """Collect Google News items for ``query``: the feed returns
    one RSS page, ``collect_googlenews`` re-checks the exact
    ``days`` days up to ``reference`` (inclusive) on each item's
    ``pubDate`` date, sorts newest-first client-side and caps at
    ``limit``. ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that touches
    the network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GN_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GN_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = googlenews_search_url(query, days=days,
                                reference=reference,
                                limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Google News fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_googlenews_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-PEERTUBE-1: PeerTube search-index search ---
#
# The thirty-fifth keyless collector: PeerTube video search
# via the public search index (``search.joinpeertube.org``,
# the Sepia search service that indexes public PeerTube
# instances; no key, no account; verified live 2026-12-22:
# HTTP 200, the query honoured, ``sort=-publishedAt``
# returning newest first, and a no-match query returning
# ``total`` 0 with an empty ``data`` list). The contract
# differences, stated plainly:
#
# - the item date is the calendar date of the video's
#   ``publishedAt`` timestamp, served in full ISO shape with
#   milliseconds (``YYYY-MM-DDTHH:MM:SS.mmmZ``) — when the
#   video was published on its instance, named as what it
#   is. The ``originallyPublishedAt`` field (a re-upload's
#   earlier date) is never used: it is not the date this
#   index served the video under. A video whose
#   ``publishedAt`` is missing or not in the served full
#   shape is skipped: it cannot be windowed honestly,
# - the request asks the index for one page of 50 sorted
#   newest-first (``sort=-publishedAt``), but no server
#   sort is trusted: ``collect_peertube`` re-checks the
#   exact ``days`` days up to ``reference`` (inclusive)
#   client-side and sorts the in-window items newest-first
#   client-side (the WordPress / Maven precedent; the
#   brief re-checks the window anyway). No second page is
#   fetched: one page is the slice this source honestly
#   offers, so a narrow window can honestly yield few
#   items,
# - the item title is the video ``name``: markup is
#   stripped and entities unescaped before whitespace-
#   normalising. A video with no name is skipped. The item
#   text is the index's own ``truncatedDescription``
#   excerpt, cleaned the same way — honestly empty when
#   the response carries none; the full ``description``
#   is never briefed in its place,
# - the item URL is rebuilt as ``https://<host>/videos/
#   watch/<uuid>`` from the served ``url`` field only when
#   that field matches the exact watch shape (an https
#   host of dotted labels and a canonical UUID) — the
#   rebuilt URL is byte-identical to the served one or
#   the video is skipped: no other served link field
#   (``embedUrl``, thumbnails, previews) is ever used,
# - engagement is the video's ``views`` count the index
#   itself returns (a view count, named as what it is);
#   a missing or malformed count is honestly 0. The
#   ``likes``, ``dislikes``, ``comments`` and ``downloads``
#   fields are never presented as engagement,
# - a video the index flags ``nsfw`` is skipped, and the
#   response's ``account`` and ``channel`` fields — which
#   carry uploader names, usernames and profile links —
#   are never read, stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped first for this slot (live,
# 2026-12-22): OpenAlex answered with its keyless daily
# budget exhausted on this network's shared address — it
# now demands an API key, so it is no longer keyless;
# Semantic Scholar answered HTTP 429 keyless; RubyGems
# search and NuGet search answered 200 but carry no date
# field at all, and Docker Hub search carries no date in
# its results, so none of them can be windowed honestly;
# Codeberg repo search is blocked for this network's
# address; Bluesky post search answered HTTP 403 keyless;
# dev.to's articles endpoint ignores its search parameter
# entirely, so it cannot search honestly.

PT_SOURCE = "PeerTube"
_PT_SEARCH = "https://search.joinpeertube.org/api/v1/search/videos"
_PT_PAGE_SIZE = 50
_PT_LIMIT_MAX = 50
_PT_STAMP = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})"
    r"(?:\.\d{1,6})?Z$")
_PT_WATCH = re.compile(
    r"https://([A-Za-z0-9]+(?:[.-][A-Za-z0-9]+)+)"
    r"/videos/watch/"
    r"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}"
    r"-[0-9a-f]{12})")
_PT_TAG = re.compile(r"<[^>]+>")


def _pt_clean(value) -> str:
    """Video text -> plain text: markup stripped, entities
    unescaped, whitespace normalised."""
    text = _PT_TAG.sub(" ", str(value or ""))
    return " ".join(html.unescape(text).split())


def _pt_date(value):
    """A ``publishedAt`` value -> its calendar date, or None
    when the value is not the index's full timestamp shape."""
    if not isinstance(value, str):
        return None
    match = _PT_STAMP.match(value.strip())
    if match is None:
        return None
    try:
        stamp = date(int(match.group(1)), int(match.group(2)),
                     int(match.group(3)))
    except ValueError:
        return None
    hour, minute, second = (int(match.group(4)),
                            int(match.group(5)),
                            int(match.group(6)))
    if hour > 23 or minute > 59 or second > 59:
        return None  # not the served shape: cannot window honestly
    return stamp


def peertube_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The PeerTube search-index URL for ``query``. The URL
    carries the query text, the fixed page size of 50 and
    the index's newest-first sort; ``collect_peertube``
    still re-checks the exact ``days`` days up to
    ``reference`` (inclusive) client-side on each video's
    ``publishedAt`` date and sorts newest-first client-
    side, because no server sort is trusted. ``limit`` is
    the client-side take after that sort, not a page size
    (1..50, the shared cap)."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _PT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_PT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "search": query.strip(),
        "count": str(_PT_PAGE_SIZE),
        "sort": "-publishedAt",
    })
    return f"{_PT_SEARCH}?{params}"


def parse_peertube_items(text: str) -> list:
    """PeerTube search-index response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``account`` and ``channel``
    fields are never read, and no served link field other
    than the validated watch ``url`` is used."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"PeerTube response is not JSON: {e}") from None
    rows = data.get("data") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("PeerTube response holds no 'data' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        if row.get("nsfw") is True:
            continue  # index-flagged adult video: not briefed
        title = _pt_clean(row.get("name"))
        if not title:
            continue  # no name: no video page, no honest link
        served = row.get("url")
        match = _PT_WATCH.fullmatch(served) \
            if isinstance(served, str) else None
        if match is None:
            continue  # no validated watch URL: no honest link
        stamp = _pt_date(row.get("publishedAt"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        views = row.get("views")
        if isinstance(views, bool) \
                or not isinstance(views, int) or views < 0:
            views = 0
        items.append({
            "source": PT_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _pt_clean(row.get("truncatedDescription")),
            "url": f"https://{match.group(1)}/videos/watch/"
                   f"{match.group(2)}",
            "engagement": views,
        })
    return items


def collect_peertube(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50,
                     fetcher=None) -> list:
    """Collect PeerTube videos for ``query``: the index
    returns one newest-first page, ``collect_peertube``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each video's ``publishedAt`` date, sorts
    newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _PT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_PT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = peertube_search_url(query, days=days,
                              reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("PeerTube fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_peertube_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-HEX-1: Hex.pm package search -----------
#
# The thirty-sixth keyless collector: Hex.pm package search
# (``hex.pm/api/packages?search=...``, no key, no account;
# verified live 2026-12-22: HTTP 200 in ~0.6 seconds, the
# query honoured — 3 packages for ``climate``, 100 for
# ``json`` (the verified server cap, so one page is the
# slice this source honestly offers) and 0 for a no-match
# query — with a full ``updated_at`` timestamp on every
# package). The contract differences, stated plainly:
#
# - the item date is the calendar date of the package's
#   ``updated_at`` timestamp, served in full ISO shape with
#   microseconds (``YYYY-MM-DDTHH:MM:SS.ffffffZ``) — when
#   the package was last updated, named as what it is. The
#   ``inserted_at`` field (first publication) is never
#   used as the date. A package whose ``updated_at`` is
#   missing or not in the served full shape is skipped: it
#   cannot be windowed honestly,
# - the request carries only the query text: no date-window
#   or date-sort parameter is offered (a ``limit`` parameter
#   is silently ignored, verified live), so no server
#   window is trusted: ``collect_hex`` re-checks the exact
#   ``days`` days up to ``reference`` (inclusive)
#   client-side and sorts newest-first client-side (the
#   crates.io / npm precedent; the brief re-checks the
#   window anyway). No second page is fetched,
# - the item title is the package ``name``, accepted only
#   when it matches the Hex naming shape (a lowercase
#   letter, then lowercase letters, digits or underscores);
#   a package with no valid name is skipped. The item text
#   is the package's ``meta.description``, whitespace-
#   normalised — honestly empty when the response carries
#   no usable description; ``meta.links``, the ``releases``
#   and ``configs`` fields are never briefed in its place,
# - the item URL is rebuilt as
#   ``https://hex.pm/packages/<name>`` only when the
#   served ``html_url`` matches the rebuilt URL exactly —
#   the rebuilt URL is byte-identical to the served one or
#   the package is skipped: no other served link field
#   (the API ``url``, ``docs_html_url``) is ever used,
# - engagement is the package's ``downloads.all`` count the
#   API itself returns (a missing or malformed count is
#   honestly 0). The ``downloads.day`` / ``week`` /
#   ``recent`` counts are never presented as engagement,
# - the response's ``meta.maintainers``, ``releases`` and
#   ``configs`` fields — which carry maintainer names and
#   build-configuration snippets — are never read, stored
#   or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped first for this slot (live, 2026-12-22):
# TVMaze search caps at 10 results and its ``premiered``
# field is a premiere date, not recency; MusicBrainz
# answered HTTP 503 on a first attempt and its
# ``first-release-date`` is year-precision; Open Library
# carries only year / partial ``publish_date`` strings;
# pub.dev's search returns only package names with no date
# field; Quay's repository search carries no date field;
# Packagist's search carries no date field; and data.gov,
# Bitbucket and the Terraform registry reset the
# connection / answered 404, while the Hex ``/api/search``
# path answered 404 (the working route is ``/api/packages``).

HEX_SOURCE = "Hex.pm"
_HEX_SEARCH = "https://hex.pm/api/packages"
_HEX_PAGE_SIZE = 100
_HEX_LIMIT_MAX = 50
_HEX_STAMP = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})"
    r"(?:\.\d{1,6})?Z$")
_HEX_NAME = re.compile(r"^[a-z][a-z0-9_]*$")


def _hex_date(value):
    """An ``updated_at`` value -> its calendar date, or None
    when the value is not the API's full timestamp shape."""
    if not isinstance(value, str):
        return None
    match = _HEX_STAMP.match(value.strip())
    if match is None:
        return None
    try:
        stamp = date(int(match.group(1)), int(match.group(2)),
                     int(match.group(3)))
    except ValueError:
        return None
    hour, minute, second = (int(match.group(4)),
                            int(match.group(5)),
                            int(match.group(6)))
    if hour > 23 or minute > 59 or second > 59:
        return None  # not the served shape: cannot window honestly
    return stamp


def hex_search_url(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50) -> str:
    """The Hex.pm package-search URL for ``query``. The URL
    carries only the query text — the API offers no date
    window, sort, or honoured page-size parameter (the
    verified server cap is 100, and ``limit`` is the
    client-side take after the newest-first sort, not a
    page size, 1..50, the shared cap). ``collect_hex``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) client-side on each package's
    ``updated_at`` date."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _HEX_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_HEX_LIMIT_MAX}: {limit!r}")
    params = urllib.parse.urlencode({"search": query.strip()})
    return f"{_HEX_SEARCH}?{params}"


def parse_hex_items(text: str) -> list:
    """Hex.pm package-search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. Only the package ``name``,
    ``html_url``, ``updated_at``, ``meta.description`` and
    ``downloads.all`` fields are ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Hex.pm response is not JSON: {e}") from None
    if not isinstance(data, list):
        raise ValueError("Hex.pm response holds no package list")
    items = []
    for row in data:
        if not isinstance(row, dict):
            continue
        name = row.get("name")
        if not isinstance(name, str) or not _HEX_NAME.match(name):
            continue  # no valid name: no package page, no honest link
        rebuilt = f"https://hex.pm/packages/{name}"
        if row.get("html_url") != rebuilt:
            continue  # served link disagrees: no honest link
        stamp = _hex_date(row.get("updated_at"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        meta = row.get("meta")
        description = meta.get("description") if isinstance(meta, dict) \
            else None
        downloads = row.get("downloads")
        all_count = downloads.get("all") if isinstance(downloads, dict) \
            else None
        if isinstance(all_count, bool) \
                or not isinstance(all_count, int) or all_count < 0:
            all_count = 0
        items.append({
            "source": HEX_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(str(description or "").split()),
            "url": rebuilt,
            "engagement": all_count,
        })
    return items


def collect_hex(query: str, days: int = 30,
                reference: date | None = None,
                limit: int = 50,
                fetcher=None) -> list:
    """Collect Hex.pm packages for ``query``: the API
    returns one relevance page, ``collect_hex`` re-checks
    the exact ``days`` days up to ``reference``
    (inclusive) on each package's ``updated_at`` date,
    sorts newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that
    touches the network, and this collector makes exactly
    one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _HEX_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_HEX_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = hex_search_url(query, days=days,
                         reference=reference,
                         limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Hex.pm fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_hex_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-NVD-1: NVD CVE search ---
#
# The thirty-seventh keyless collector: NIST National
# Vulnerability Database (NVD) CVE search via the public
# NVD API 2.0 (``services.nvd.nist.gov``; no API key, no
# account; verified live 2026-12-22: HTTP 200, the keyword
# query honoured, the ``pubStartDate`` / ``pubEndDate``
# window honoured, and a no-match query returning
# ``totalResults`` 0 with an empty ``vulnerabilities``
# list). The contract differences, stated plainly:
#
# - the item date is the calendar date of the CVE's
#   ``published`` timestamp, served in the shape
#   ``YYYY-MM-DDTHH:MM:SS.mmm`` — when NVD published the
#   record, named as what it is. The ``lastModified``
#   timestamp is never used: it is not the publication
#   date. A record whose ``published`` is missing or not
#   in the served full shape is skipped: it cannot be
#   windowed honestly,
# - the request windows server-side on the publication
#   date (``pubStartDate`` / ``pubEndDate``) and asks for
#   one page of 50, but no server window is trusted:
#   ``collect_nvd`` re-checks the exact ``days`` days up
#   to ``reference`` (inclusive) client-side and sorts
#   the in-window items newest-first client-side (the
#   WordPress / Maven precedent; the brief re-checks the
#   window anyway). No second page is fetched: one page
#   is the slice this source honestly offers, so a narrow
#   window can honestly yield few items,
# - the item title is the CVE ``id`` itself, used only
#   when it matches the canonical shape (``CVE-`` plus a
#   four-digit year plus a sequence of at least four
#   digits). The item URL is rebuilt as
#   ``https://nvd.nist.gov/vuln/detail/<id>`` from that
#   validated id only — no served link field (the
#   ``references`` URLs are third-party links supplied by
#   submitters) is ever used,
# - the item text is the record's English description —
#   the ``descriptions`` entry whose ``lang`` is ``en`` —
#   with markup stripped, entities unescaped and
#   whitespace normalised; honestly empty when the record
#   serves no English description. A non-English
#   description is never briefed in its place,
# - a record whose ``vulnStatus`` is ``Rejected`` is
#   skipped: it is a withdrawn record, not a live
#   vulnerability,
# - engagement is honestly 0: the response's CVSS
#   ``metrics`` are severity scores, not engagement, and
#   are never presented as engagement,
# - the response's ``sourceIdentifier`` field — which
#   carries submitter email addresses — is never read,
#   stored or briefed, and neither are ``references``,
#   ``affected``, ``configurations`` or ``weaknesses``,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped first for this slot (live,
# 2026-12-22): PubMed answers keyless but needs two
# requests (esearch + esummary), which breaks the
# one-request-per-source collect-all contract; Open
# Library's ``publish_date`` is a messy multi-value list
# whose entries disagree, and Google Books and the
# Library of Congress search timed out from this network;
# Bitbucket repository search answered 404, MusicBrainz
# answered 503 busy, Packagist search carries no date
# field at all, and Lobsters' ``search.json`` answered
# 404 — none of them can be windowed honestly from one
# keyless request.

NV_SOURCE = "NIST NVD"
_NVD_SEARCH = "https://services.nvd.nist.gov/rest/json/cves/2.0"
_NVD_PAGE_SIZE = 50
_NVD_LIMIT_MAX = 50
_NVD_STAMP = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})"
    r"(?:\.\d{1,6})?$")
_NVD_ID = re.compile(r"^CVE-\d{4}-\d{4,}$")
_NVD_TAG = re.compile(r"<[^>]+>")


def _nvd_clean(value) -> str:
    """Description text -> plain text: markup stripped,
    entities unescaped, whitespace normalised."""
    text = _NVD_TAG.sub(" ", str(value or ""))
    return " ".join(html.unescape(text).split())


def _nvd_date(value):
    """A ``published`` value -> its calendar date, or None
    when the value is not the served full timestamp shape."""
    if not isinstance(value, str):
        return None
    match = _NVD_STAMP.match(value.strip())
    if match is None:
        return None
    try:
        stamp = date(int(match.group(1)), int(match.group(2)),
                     int(match.group(3)))
    except ValueError:
        return None
    hour, minute, second = (int(match.group(4)),
                            int(match.group(5)),
                            int(match.group(6)))
    if hour > 23 or minute > 59 or second > 59:
        return None  # not the served shape: cannot window honestly
    return stamp


def nvd_search_url(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50) -> str:
    """The NVD CVE search URL for ``query``. The URL carries
    the keyword query, the fixed page size of 50 and the
    publication-date window (``pubStartDate`` /
    ``pubEndDate``); ``collect_nvd`` still re-checks the
    exact ``days`` days up to ``reference`` (inclusive)
    client-side on each record's ``published`` date and
    sorts newest-first client-side, because no server
    window or sort is trusted. ``limit`` is the client-side
    take after that sort, not a page size (1..50, the
    shared cap). No API key is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _NVD_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_NVD_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "keywordSearch": query.strip(),
        "resultsPerPage": str(_NVD_PAGE_SIZE),
        "pubStartDate": f"{start.isoformat()}T00:00:00.000",
        "pubEndDate": f"{reference.isoformat()}T23:59:59.999",
    })
    return f"{_NVD_SEARCH}?{params}"


def parse_nvd_items(text: str) -> list:
    """NVD CVE search response text -> research item dicts.
    Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. The ``sourceIdentifier`` field
    is never read, and no served link field is ever used:
    the item URL is rebuilt from the validated CVE id."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"NVD response is not JSON: {e}") from None
    rows = data.get("vulnerabilities") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("NVD response holds no 'vulnerabilities' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        cve = row.get("cve")
        if not isinstance(cve, dict):
            continue
        if cve.get("vulnStatus") == "Rejected":
            continue  # withdrawn record: not a live vulnerability
        cve_id = cve.get("id")
        if not isinstance(cve_id, str) \
                or _NVD_ID.fullmatch(cve_id.strip()) is None:
            continue  # no canonical CVE id: no honest link
        cve_id = cve_id.strip()
        stamp = _nvd_date(cve.get("published"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        text_en = ""
        descriptions = cve.get("descriptions")
        if isinstance(descriptions, list):
            for entry in descriptions:
                if isinstance(entry, dict) and entry.get("lang") == "en":
                    text_en = _nvd_clean(entry.get("value"))
                    break
        items.append({
            "source": NV_SOURCE,
            "date": stamp.isoformat(),
            "title": cve_id,
            "text": text_en,
            "url": f"https://nvd.nist.gov/vuln/detail/{cve_id}",
            "engagement": 0,
        })
    return items


def collect_nvd(query: str, days: int = 30,
                reference: date | None = None,
                limit: int = 50,
                fetcher=None) -> list:
    """Collect NVD CVE records for ``query``: the API returns
    one publication-windowed page, ``collect_nvd`` re-checks
    the exact ``days`` days up to ``reference`` (inclusive)
    on each record's ``published`` date, sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _NVD_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_NVD_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = nvd_search_url(query, days=days,
                         reference=reference,
                         limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("NVD fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_nvd_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-DAILYMOTION-1: Dailymotion video search ---
#
# The thirty-eighth keyless collector: Dailymotion public
# video search via the public API (``api.dailymotion.com``;
# no API key, no account; verified live 2026-12-22: HTTP
# 200, the ``search`` query honoured, ``sort=recent``
# honoured, and a no-match query returning ``total`` 0
# with an empty ``list``). The contract differences,
# stated plainly:
#
# - the item date is the UTC calendar date of the video's
#   ``created_time``, served as epoch seconds (full
#   precision, windowable honestly) — when the video was
#   created on Dailymotion, named as what it is. A row
#   whose ``created_time`` is missing, not an integer, or
#   not positive is skipped: it cannot be windowed
#   honestly,
# - the request asks for one page of 50 sorted
#   most-recent-first (``sort=recent``) with only the
#   fields this collector uses, but no server sort is
#   trusted: ``collect_dailymotion`` re-checks the exact
#   ``days`` days up to ``reference`` (inclusive)
#   client-side and sorts the in-window items
#   newest-first client-side (the WordPress / Maven
#   precedent; the brief re-checks the window anyway).
#   No second page is fetched: one page is the slice
#   this source honestly offers, so a narrow window can
#   honestly yield few items,
# - the item title is the served ``title`` with markup
#   stripped, entities unescaped and whitespace
#   normalised. A row with no title is skipped. The item
#   text is the served ``description``, cleaned the same
#   way; honestly empty when the response carries none,
# - the item URL is rebuilt as
#   ``https://www.dailymotion.com/video/<id>`` from the
#   served ``id`` only when the id matches the served
#   shape (``x`` followed by lowercase alphanumerics)
#   AND the served ``url`` equals the rebuilt URL
#   exactly — the rebuilt URL is byte-identical to the
#   served one or the row is skipped: no other served
#   link field is ever used,
# - engagement is the video's ``views_total`` count the
#   API itself returns (a view count, named as what it
#   is); a missing or malformed count is honestly 0,
# - the response's owner/uploader fields are never
#   requested (the ``fields`` parameter names only the
#   fields above) and never read, stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped first for this slot (live,
# 2026-12-22): RubyGems search and NuGet search carry no
# date field at all, and Docker Hub search carries no
# date in its results, so none of them can be windowed
# honestly; Wikimedia Commons search returned its
# too-busy error payload again; the Bundestag DIP API
# answered 401; Canada CKAN and Socrata payloads are
# huge and author/contact-laden, a weaker fit; and
# openFDA label search carries no per-item date/title
# pair.

DM_SOURCE = "Dailymotion"
_DM_SEARCH = "https://api.dailymotion.com/videos"
_DM_PAGE_SIZE = 50
_DM_LIMIT_MAX = 50
_DM_ID = re.compile(r"^x[0-9a-z]+$")
_DM_TAG = re.compile(r"<[^>]+>")
_DM_FIELDS = "id,title,description,created_time,views_total,url"


def _dm_clean(value) -> str:
    """Video text -> plain text: markup stripped, entities
    unescaped, whitespace normalised."""
    text = _DM_TAG.sub(" ", str(value or ""))
    return " ".join(html.unescape(text).split())


def _dm_date(value):
    """A ``created_time`` epoch-seconds value -> its UTC
    calendar date, or None when the value is not a
    positive integer epoch."""
    if isinstance(value, bool) or not isinstance(value, int):
        return None
    if value <= 0:
        return None
    try:
        return datetime.fromtimestamp(value, tz=timezone.utc).date()
    except (OverflowError, OSError, ValueError):
        return None


def dailymotion_search_url(query: str, days: int = 30,
                           reference: date | None = None,
                           limit: int = 50) -> str:
    """The Dailymotion video search URL for ``query``. The
    URL carries the search text, the fixed page size of
    50, the most-recent-first sort and only the fields
    this collector uses; ``collect_dailymotion`` still
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) client-side on each video's
    ``created_time`` date and sorts newest-first
    client-side, because no server sort is trusted.
    ``limit`` is the client-side take after that sort,
    not a page size (1..50, the shared cap). No API key
    is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DM_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DM_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "search": query.strip(),
        "sort": "recent",
        "fields": _DM_FIELDS,
        "limit": str(_DM_PAGE_SIZE),
    })
    return f"{_DM_SEARCH}?{params}"


def parse_dailymotion_items(text: str) -> list:
    """Dailymotion video search response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail
    loud, never brief a guessed parse. No served link
    field other than the exactly-matching ``url`` is
    used, and no owner/uploader field is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Dailymotion response is not JSON: {e}") from None
    rows = data.get("list") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("Dailymotion response holds no 'list' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        title = _dm_clean(row.get("title"))
        if not title:
            continue  # no title: no honest item
        video_id = row.get("id")
        if not isinstance(video_id, str) \
                or _DM_ID.fullmatch(video_id.strip()) is None:
            continue  # no validated id: no honest link
        video_id = video_id.strip()
        url = f"https://www.dailymotion.com/video/{video_id}"
        if row.get("url") != url:
            continue  # served URL is not the rebuilt one: skip
        stamp = _dm_date(row.get("created_time"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        views = row.get("views_total")
        if isinstance(views, bool) \
                or not isinstance(views, int) or views < 0:
            views = 0
        items.append({
            "source": DM_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _dm_clean(row.get("description")),
            "url": url,
            "engagement": views,
        })
    return items


def collect_dailymotion(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50,
                        fetcher=None) -> list:
    """Collect Dailymotion videos for ``query``: the API
    returns one most-recent-first page,
    ``collect_dailymotion`` re-checks the exact ``days``
    days up to ``reference`` (inclusive) on each video's
    ``created_time`` date, sorts newest-first client-side
    and caps at ``limit``. ``fetcher`` is injectable for
    tests; the default fetcher is the only code path in
    this module that touches the network, and this
    collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DM_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DM_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = dailymotion_search_url(query, days=days,
                                 reference=reference,
                                 limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Dailymotion fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_dailymotion_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-TVMAZE-1: TVMaze show search ---
#
# The thirty-ninth keyless collector: TVMaze public show
# search via the public API (``api.tvmaze.com``; no API
# key, no account; verified live 2026-12-22: HTTP 200,
# the ``q`` query honoured, and a no-match query returning
# an empty list). The contract differences, stated plainly:
#
# - the item date is the show's ``premiered`` date, served
#   as an exact ``YYYY-MM-DD`` calendar date (full
#   precision, windowable honestly) — when the show first
#   premiered, named as what it is. A row whose
#   ``premiered`` is missing or not an exact calendar date
#   is skipped: it cannot be windowed honestly,
# - the API offers no window, sort or page-size parameter,
#   so nothing server-side is trusted or claimed:
#   ``collect_tvmaze`` re-checks the exact ``days`` days
#   up to ``reference`` (inclusive) client-side and sorts
#   the in-window items newest-first client-side (the
#   Polymarket / Hugging Face precedent; the brief
#   re-checks the window anyway),
# - the item title is the served show ``name`` with markup
#   stripped, entities unescaped and whitespace normalised.
#   A row with no name is skipped. The item text is the
#   served ``summary``, cleaned the same way; honestly
#   empty when the response carries none,
# - the item URL is the served ``url`` only when it matches
#   the canonical ``https://www.tvmaze.com/shows/<id>/<slug>``
#   shape for the served numeric show ``id`` exactly — no
#   other served link field is ever used,
# - engagement is the show's ``weight`` the API itself
#   returns (TVMaze's own popularity weight, named as what
#   it is); a missing or malformed weight is honestly 0,
# - the response's network / webChannel / externals /
#   image fields are never read, stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

TV_SOURCE = "TVMaze"
_TV_SEARCH = "https://api.tvmaze.com/search/shows"
_TV_LIMIT_MAX = 50
_TV_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_TV_TAG = re.compile(r"<[^>]+>")


def _tv_clean(value) -> str:
    """Show text -> plain text: markup stripped, entities
    unescaped, whitespace normalised."""
    text = _TV_TAG.sub(" ", str(value or ""))
    return " ".join(html.unescape(text).split())


def _tv_date(value):
    """A ``premiered`` value -> its calendar date, or None
    when the value is not an exact YYYY-MM-DD date."""
    if not isinstance(value, str) \
            or _TV_DATE.fullmatch(value.strip()) is None:
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError:
        return None


def tvmaze_search_url(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50) -> str:
    """The TVMaze show search URL for ``query``. The URL
    carries only the search text; the API offers no window,
    sort or page-size parameter, so ``collect_tvmaze``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) client-side on each show's ``premiered``
    date, sorts newest-first client-side and caps at
    ``limit`` (1..50, the shared cap). No API key is ever
    sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _TV_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_TV_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({"q": query.strip()})
    return f"{_TV_SEARCH}?{params}"


def parse_tvmaze_items(text: str) -> list:
    """TVMaze show search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse. No served link field other than
    the canonical-shape ``url`` is used, and no network /
    externals field is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"TVMaze response is not JSON: {e}") from None
    if not isinstance(data, list):
        raise ValueError("TVMaze response is not a list")
    items = []
    for row in data:
        if not isinstance(row, dict):
            continue
        show = row.get("show")
        if not isinstance(show, dict):
            continue
        title = _tv_clean(show.get("name"))
        if not title:
            continue  # no name: no honest item
        show_id = show.get("id")
        if isinstance(show_id, bool) \
                or not isinstance(show_id, int) or show_id <= 0:
            continue  # no validated id: no honest link
        url = show.get("url")
        if not isinstance(url, str) or re.fullmatch(
                rf"https://www\.tvmaze\.com/shows/{show_id}/[a-z0-9-]+",
                url) is None:
            continue  # served URL is not the canonical shape: skip
        stamp = _tv_date(show.get("premiered"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        weight = show.get("weight")
        if isinstance(weight, bool) \
                or not isinstance(weight, int) or weight < 0:
            weight = 0
        items.append({
            "source": TV_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _tv_clean(show.get("summary")),
            "url": url,
            "engagement": weight,
        })
    return items


def collect_tvmaze(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50,
                   fetcher=None) -> list:
    """Collect TVMaze shows for ``query``: the API returns
    its matches in relevance order, ``collect_tvmaze``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each show's ``premiered`` date, sorts
    newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default fetcher
    is the only code path in this module that touches the
    network, and this collector makes exactly one request
    per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _TV_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_TV_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = tvmaze_search_url(query, days=days,
                            reference=reference,
                            limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("TVMaze fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_tvmaze_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-MUSICBRAINZ-1: MusicBrainz search ---
#
# The fortieth keyless collector: MusicBrainz release-group
# search via the public API (``musicbrainz.org/ws/2``; no API
# key, no account; verified live 2026-12-22: HTTP 200, the
# ``query`` honoured, and a no-match query returning HTTP 200
# with ``count: 0`` and an empty ``release-groups`` list).
# MusicBrainz is intermittently busy from this network: it
# answered HTTP 503 on the 2026-12-21 probes recorded in
# earlier collector notes, answered 200 on this slot's first
# probes, then HTTP 503 (``web server is currently busy``)
# again on later probes the same morning — so a collect can
# fail loud on a busy answer, and ``collect_all`` isolates
# this source by name when it does (the GitLab precedent:
# a rate-limited source still ships when one collect is one
# request). Its rate limit (about one request per second)
# is respected here: exactly one request per collect,
# carried by the shared fetcher's identifying User-Agent.
# The contract differences, stated plainly:
#
# - the item date is the release-group's
#   ``first-release-date``, served as an exact ``YYYY-MM-DD``
#   calendar date on fully dated rows (when the release-group
#   was first released, named as what it is). MusicBrainz
#   also serves partial dates (a bare year, or a year and
#   month); a row whose date is missing or not an exact
#   calendar date is skipped: it cannot be windowed honestly,
# - the API offers no trusted window or date sort for this
#   search, so nothing server-side is claimed:
#   ``collect_musicbrainz`` re-checks the exact ``days`` days
#   up to ``reference`` (inclusive) client-side and sorts
#   the in-window items newest-first client-side (the
#   TVMaze / Polymarket precedent; the brief re-checks the
#   window anyway),
# - the item title is the served release-group ``title``
#   with whitespace normalised. A row with no title is
#   skipped. The item text is honestly empty: the search
#   response carries no description or annotation,
# - the item URL is built only from the served ``id`` when
#   it matches the MBID (UUID) shape exactly, as
#   ``https://musicbrainz.org/release-group/<id>`` — no
#   served link field is ever used,
# - engagement is honestly 0: the response's ``score`` is
#   search relevance and its ``count`` is a release count,
#   and neither is engagement,
# - the response's artist-credit / releases / aliases
#   fields are never read, stored or briefed,
# - a rate-limited or error response carries no
#   ``release-groups`` list, so the parser fails loud and
#   ``collect_all`` isolates this source by name,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# Google Books (the request was blocked by this
# environment's egress policy before it reached Google, so
# the source is not verified), Jikan (no answer in 20s),
# Launch Library 2 (HTTP 429, throttled), the Art Institute
# of Chicago API (Cloudflare bot-check, HTTP 403), and the
# Canada open-data CKAN search (HTTP 200, but its package
# payload embeds contact phone / email / address fields
# throughout).

MB_SOURCE = "MusicBrainz"
_MB_SEARCH = "https://musicbrainz.org/ws/2/release-group/"
_MB_LIMIT_MAX = 50
_MB_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_MB_ID = re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
_MB_PAGE = "https://musicbrainz.org/release-group/"


def _mb_date(value):
    """A ``first-release-date`` value -> its calendar date,
    or None when the value is not an exact YYYY-MM-DD date
    (MusicBrainz partial dates — a bare year, or a year and
    month — cannot be windowed honestly)."""
    if not isinstance(value, str) \
            or _MB_DATE.fullmatch(value.strip()) is None:
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError:
        return None


def musicbrainz_search_url(query: str, days: int = 30,
                           reference: date | None = None,
                           limit: int = 50) -> str:
    """The MusicBrainz release-group search URL for
    ``query``. The URL carries the search text, the JSON
    format and the page size; the API offers no trusted
    window or date sort for this search, so
    ``collect_musicbrainz`` re-checks the exact ``days``
    days up to ``reference`` (inclusive) client-side on
    each release-group's ``first-release-date`` and sorts
    newest-first client-side. No API key is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MB_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MB_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "query": query.strip(),
        "fmt": "json",
        "limit": str(limit),
    })
    return f"{_MB_SEARCH}?{params}"


def parse_musicbrainz_items(text: str) -> list:
    """MusicBrainz release-group search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape — a collector must
    fail loud, never brief a guessed parse (a rate-limited
    or error response holds no ``release-groups`` list and
    fails here). The item URL is built only from a
    validated MBID, and no artist-credit / releases /
    aliases field is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"MusicBrainz response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("release-groups"), list):
        raise ValueError(
            "MusicBrainz response holds no 'release-groups' list")
    items = []
    for row in data["release-groups"]:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # no title: no honest item
        mbid = row.get("id")
        if not isinstance(mbid, str) \
                or _MB_ID.fullmatch(mbid) is None:
            continue  # no validated MBID: no honest link
        stamp = _mb_date(row.get("first-release-date"))
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        items.append({
            "source": MB_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": "",
            "url": _MB_PAGE + mbid,
            "engagement": 0,
        })
    return items


def collect_musicbrainz(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50,
                        fetcher=None) -> list:
    """Collect MusicBrainz release-groups for ``query``:
    the API returns its matches in relevance order,
    ``collect_musicbrainz`` re-checks the exact ``days``
    days up to ``reference`` (inclusive) on each
    release-group's ``first-release-date``, sorts
    newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that
    touches the network, and this collector makes exactly
    one request per collect (MusicBrainz's rate limit is
    about one request per second)."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MB_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MB_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = musicbrainz_search_url(query, days=days,
                                 reference=reference,
                                 limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("MusicBrainz fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_musicbrainz_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-OPENALEX-1: OpenAlex work search ---

# The forty-first keyless collector: OpenAlex work search via
# the public API (``api.openalex.org``; no API key, no
# account — the keyless free daily budget is shared per IP,
# which is why this slot was dropped on 429s on 2026-12-21
# and re-probed successfully, HTTP 200 with the ``search``
# honoured and a no-match query returning ``count: 0``, on
# 2026-12-22). The contract differences, stated plainly:
#
# - the item date is the work's ``publication_date``, served
#   as an exact ``YYYY-MM-DD`` calendar date (full
#   precision, windowable honestly) — the date the work was
#   published, named as what it is. A row whose
#   ``publication_date`` is missing or not an exact calendar
#   date is skipped: it cannot be windowed honestly,
# - the window is applied server-side with the
#   ``from_publication_date`` / ``to_publication_date``
#   filter AND re-checked client-side by
#   ``collect_openalex`` against the exact ``days`` days up
#   to ``reference`` (inclusive) — the server filter is a
#   hint, never trusted alone; results are sorted
#   newest-first client-side and capped at ``limit``,
# - the item title is the served ``title`` cleaned (entities
#   unescaped, whitespace normalised). A row with no title
#   is skipped. The item text is the abstract reconstructed
#   from the served ``abstract_inverted_index`` (word ->
#   word positions) in position order; honestly empty when
#   the response carries no abstract,
# - the item URL is the served ``id`` only when it matches
#   the canonical ``https://openalex.org/W<digits>`` shape —
#   no other served link field (``doi``,
#   ``primary_location.landing_page_url``) is ever used,
# - engagement is the work's ``cited_by_count`` the API
#   itself returns; a missing or malformed count is honestly
#   0,
# - the response's authorship / primary-location fields are
#   never read, stored or briefed,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

OAX_SOURCE = "OpenAlex"
_OAX_SEARCH = "https://api.openalex.org/works"
_OAX_LIMIT_MAX = 50
_OAX_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
_OAX_ID = re.compile(r"https://openalex\.org/W\d+")
_OAX_FIELDS = ("id,title,publication_date,cited_by_count,"
              "abstract_inverted_index")


def _oa_clean(value) -> str:
    """Title text -> plain text: entities unescaped,
    whitespace normalised."""
    return " ".join(html.unescape(str(value or "")).split())


def _oa_date(value):
    """A ``publication_date`` value -> its calendar date, or
    None when the value is not an exact YYYY-MM-DD date."""
    if not isinstance(value, str) \
            or _OAX_DATE.fullmatch(value.strip()) is None:
        return None
    try:
        return date.fromisoformat(value.strip())
    except ValueError:
        return None


def _oa_abstract(index) -> str:
    """``abstract_inverted_index`` (word -> positions) -> the
    abstract in word-position order; empty when the index is
    absent, malformed, or carries no usable positions."""
    if not isinstance(index, dict):
        return ""
    placed = []
    for word, positions in index.items():
        if not isinstance(word, str) or not word:
            continue
        if not isinstance(positions, list):
            continue
        for pos in positions:
            if isinstance(pos, bool) or not isinstance(pos, int) \
                    or pos < 0:
                continue
            placed.append((pos, word))
    placed.sort(key=lambda pair: pair[0])
    return " ".join(word for _pos, word in placed)


def openalex_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The OpenAlex work search URL for ``query``. The URL
    carries the search text, a ``per-page`` page size of
    ``limit`` and a ``from_publication_date`` /
    ``to_publication_date`` filter for the exact ``days``
    days up to ``reference`` (inclusive); ``select`` pins
    only the fields the parser reads. ``collect_openalex``
    still re-checks the window client-side. No API key is
    ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _OAX_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_OAX_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = urllib.parse.urlencode({
        "search": query.strip(),
        "per-page": limit,
        "filter": (f"from_publication_date:{start.isoformat()},"
                   f"to_publication_date:{reference.isoformat()}"),
        "select": _OAX_FIELDS,
    })
    return f"{_OAX_SEARCH}?{params}"


def parse_openalex_items(text: str) -> list:
    """OpenAlex work search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented envelope shape — a collector must fail loud,
    never brief a guessed parse. Only the canonical-shape
    ``id`` is used as a link, and authorship /
    primary-location fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"OpenAlex response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("results"), list):
        raise ValueError("OpenAlex response is not a results envelope")
    items = []
    for row in data["results"]:
        if not isinstance(row, dict):
            continue
        title = _oa_clean(row.get("title"))
        if not title:
            continue  # no title: no honest item
        url = row.get("id")
        if not isinstance(url, str) \
                or _OAX_ID.fullmatch(url) is None:
            continue  # served id is not the canonical shape: skip
        stamp = _oa_date(row.get("publication_date"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        count = row.get("cited_by_count")
        if isinstance(count, bool) \
                or not isinstance(count, int) or count < 0:
            count = 0
        items.append({
            "source": OAX_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": _oa_abstract(row.get("abstract_inverted_index")),
            "url": url,
            "engagement": count,
        })
    return items


def collect_openalex(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50,
                     fetcher=None) -> list:
    """Collect OpenAlex works for ``query``: the API returns
    its matches in relevance order inside the server-side
    date filter, ``collect_openalex`` re-checks the exact
    ``days`` days up to ``reference`` (inclusive) on each
    work's ``publication_date``, sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _OAX_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_OAX_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = openalex_search_url(query, days=days,
                              reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("OpenAlex fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_openalex_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]




# --- RESEARCH-COLLECT-LEMMY-1: Lemmy post search ---------------
#
# RESEARCH-COLLECT-LEMMY-1 adds the forty-second keyless
# collector: Lemmy post search via the public search API on
# the lemmy.world instance (``lemmy.world/api/v3/search``;
# no API key, no account), at the end of this module under
# the same contract. Lemmy is the federated discussion
# network — this is the keyless discussion source for the
# slot Reddit cannot fill (issue #11: Reddit has no keyless
# route anymore, verified live 2026-12-21).
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 in about a second, the query was
# honoured, the ``limit`` was honoured exactly (limit=2
# returned 2 posts, limit=5 returned 5), and a no-match
# query returned an empty ``posts`` list.
#
# The contract differences, stated plainly:
#
# - search on one instance only reaches the communities
#   that instance federates with and has seen — the source
#   is named ``Lemmy`` and the coverage is lemmy.world's
#   federated view, never claimed as all of Lemmy,
# - the item date is the post's ``published`` timestamp,
#   served as an exact ISO timestamp; a post whose
#   timestamp is missing or malformed is skipped: it
#   cannot be windowed honestly,
# - the API offers no trusted window for this search, so
#   nothing server-side is claimed: ``collect_lemmy``
#   re-checks the exact ``days`` days up to ``reference``
#   (inclusive) client-side and sorts the in-window items
#   newest-first client-side (the TVMaze / MusicBrainz
#   precedent; the brief re-checks the window anyway),
# - the item title is the post ``name`` with whitespace
#   normalised. A post with no name is skipped. The item
#   text is the post ``body`` with whitespace normalised —
#   honestly empty for link-only posts, which carry no
#   body,
# - the item URL is the post's ``ap_id`` (its canonical
#   ActivityPub address on its home instance), accepted
#   only when it matches ``https://<host>/post/<numeric
#   id>`` exactly — the post id is local to its home
#   instance, so no URL can be built for it from parts,
# - engagement = the ``counts.score`` the response itself
#   returns (upvotes minus downvotes, served as an
#   integer; a missing or non-integer score is honestly 0,
#   and a negative score is briefed as 0 — the brief
#   engine admits no negative engagement, the Stack
#   Overflow precedent),
# - a post the response marks ``removed`` or ``deleted``
#   is skipped: it is not a live post,
# - the response's creator / community objects are never
#   read, stored or briefed,
# - an error response carries no ``posts`` list, so the
#   parser fails loud and ``collect_all`` isolates this
#   source by name,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# Semantic Scholar (HTTP 429 again), DBLP
# (bot-check page), Codeberg (HTTP 429), Bitbucket
# repository search (HTTP 404), RubyGems and NuGet search
# (no date field in the search response — cannot window
# honestly), Docker Hub search (no date field), Open Food
# Facts (HTTP 503), Bluesky public search (HTTP 403),
# AniList (read timeout), and Flathub search (POST-only,
# so it does not fit this module's shared GET fetcher
# contract).

LM_SOURCE = "Lemmy"
_LM_SEARCH = "https://lemmy.world/api/v3/search"
_LM_LIMIT_MAX = 50
_LM_AP_ID = re.compile(r"https://[A-Za-z0-9.-]+/post/[0-9]+")


def _lm_date(value):
    """A ``published`` value -> its calendar date, or None
    when the value is not an ISO timestamp (a missing or
    malformed timestamp cannot be windowed honestly)."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        return datetime.fromisoformat(
            value.strip().replace("Z", "+00:00")).date()
    except ValueError:
        return None


def lemmy_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The Lemmy post-search URL for ``query`` on the
    lemmy.world instance. The URL carries the search text,
    the Posts type, the All listing type, the first page and
    the page size; the API offers no trusted window for
    this search, so ``collect_lemmy`` re-checks the exact
    ``days`` days up to ``reference`` (inclusive)
    client-side on each post's ``published`` timestamp and
    sorts newest-first client-side. No API key is ever
    sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _LM_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_LM_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "type_": "Posts",
        "listing_type": "All",
        "page": "1",
        "limit": str(limit),
    })
    return f"{_LM_SEARCH}?{params}"


def parse_lemmy_items(text: str) -> list:
    """Lemmy post-search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape — a collector must fail loud, never
    brief a guessed parse (an error response holds no
    ``posts`` list and fails here). The item URL is the
    post's ``ap_id``, accepted only in its exact canonical
    shape, and no creator / community field is ever
    read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Lemmy response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("posts"), list):
        raise ValueError("Lemmy response holds no 'posts' list")
    items = []
    for row in data["posts"]:
        if not isinstance(row, dict):
            continue
        post = row.get("post")
        if not isinstance(post, dict):
            continue
        if post.get("removed") or post.get("deleted"):
            continue  # removed/deleted: not a live post
        title = " ".join(str(post.get("name") or "").split())
        if not title:
            continue  # no title: no honest item
        ap_id = post.get("ap_id")
        if not isinstance(ap_id, str) \
                or _LM_AP_ID.fullmatch(ap_id) is None:
            continue  # no canonical address: no honest link
        stamp = _lm_date(post.get("published"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        counts = row.get("counts")
        score = counts.get("score") if isinstance(counts, dict) else None
        if isinstance(score, bool) or not isinstance(score, int) \
                or score < 0:
            score = 0
        items.append({
            "source": LM_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(post.get("body") or "").split()),
            "url": ap_id,
            "engagement": score,
        })
    return items


def collect_lemmy(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50,
                  fetcher=None) -> list:
    """Collect Lemmy posts for ``query`` from the
    lemmy.world instance's federated view: the API returns
    its matches in its own order, ``collect_lemmy``
    re-checks the exact ``days`` days up to ``reference``
    (inclusive) on each post's ``published`` timestamp,
    sorts newest-first client-side and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that
    touches the network, and this collector makes exactly
    one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _LM_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_LM_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = lemmy_search_url(query, days=days,
                           reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Lemmy fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_lemmy_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-METACPAN-1: MetaCPAN release search -------
#
# RESEARCH-COLLECT-METACPAN-1 adds the forty-third keyless
# collector: MetaCPAN release search via the public API
# (``fastapi.metacpan.org/v1/release/_search``; no API key,
# no account), at the end of this module under the same
# contract. MetaCPAN is the CPAN (Perl) package index — the
# registry-family slot beside crates.io, npm, Maven Central
# and Hex.pm.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless in about a second and the
# ``size`` page size was honoured exactly (size=1 returned
# 1 hit, size=2 returned 2). The query is NOT honoured
# server-side: the endpoint fuzzy-matches tokens, so a
# nonsense query returned 194 matches (including matches
# on version numbers alone). RESEARCH-COLLECT-METACPAN-2
# therefore re-checks the query client-side (below): an
# item is briefed only when every query term appears in
# the release name or abstract, so a nonsense query
# briefs nothing. (The first version of this header
# claimed a no-match query returned an empty ``hits``
# list; that claim was not verified by its run and was
# wrong — corrected here, issue #107.)
#
# The contract differences, stated plainly:
#
# - the item date is the release ``date`` the response
#   itself returns, served as an exact ISO timestamp; a
#   release whose timestamp is missing or malformed is
#   skipped: it cannot be windowed honestly,
# - the API offers no trusted window for this search, so
#   nothing server-side is claimed: ``collect_metacpan``
#   re-checks the exact ``days`` days up to ``reference``
#   (inclusive) client-side and sorts the in-window items
#   newest-first client-side (the Lemmy / TVMaze /
#   MusicBrainz precedent; the brief re-checks the window
#   anyway),
# - the search does not honour the query either (fuzzy
#   token matching, verified live above), so
#   ``collect_metacpan`` also re-checks the query
#   client-side: every query term (alphanumeric tokens,
#   case-insensitive) must appear among the name/abstract
#   tokens of the release, or the item is not briefed.
#   Server-side syntax cannot substitute: a quoted query
#   is phrase-only and the AND form behaves phrase-like
#   on this endpoint (both probed live, issue #107),
# - the item title is the release ``name`` (distribution
#   plus version, e.g. ``Mojo-0.991245``) with whitespace
#   normalised. A release with no name is skipped. The
#   item text is the release ``abstract`` with whitespace
#   normalised — honestly empty when the release carries
#   no abstract,
# - the item URL is the canonical release page
#   ``https://metacpan.org/release/<author>/<name>``,
#   built only when the ``author`` (a CPAN author id) and
#   the release ``name`` each match their strict character
#   shapes exactly — no URL is built from unvalidated
#   parts,
# - engagement is honestly 0: the release search response
#   carries no download or popularity count for a release,
#   so none is claimed,
# - no status or maturity filtering is applied: the search
#   returns every indexed release the query matches,
#   including older and developer releases, each briefed
#   under its own release date — nothing about a release
#   being the latest is claimed,
# - the response's author metadata beyond the id,
#   dependency, provides, checksum and stat fields are
#   never read, stored or briefed,
# - an error response carries no ``hits`` list, so the
#   parser fails loud and ``collect_all`` isolates this
#   source by name,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# Semantic Scholar (HTTP 429 on the keyless pool), DBLP
# (bot-check page), Google Books (keyless daily quota
# exhausted, HTTP 429), CourtListener search (demands
# authentication), Mastodon public search (answers 200
# with empty statuses without auth), dev.to search (404;
# its articles list has no query search), Lobsters
# search.json (answers HTML, no JSON search), Papers With
# Code (302 redirect), Library of Congress search (read
# timeout), and Open Library (``publish_date`` is
# year-only for the overwhelming majority of works — a
# full-date minority cannot carry a windowed collector
# honestly).

MC_SOURCE = "MetaCPAN"
_MC_SEARCH = "https://fastapi.metacpan.org/v1/release/_search"
_MC_PAGE = "https://metacpan.org/release/"
_MC_LIMIT_MAX = 50
_MC_AUTHOR = re.compile(r"[A-Za-z0-9][A-Za-z0-9_-]*")
_MC_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9.+_-]*")


def _mc_date(value):
    """A ``date`` value -> its calendar date, or None when
    the value is not an ISO timestamp (a missing or
    malformed timestamp cannot be windowed honestly)."""
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        return datetime.fromisoformat(
            value.strip().replace("Z", "+00:00")).date()
    except ValueError:
        return None


def metacpan_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The MetaCPAN release-search URL for ``query``. The
    URL carries the search text and the page size; the API
    offers no trusted window for this search, so
    ``collect_metacpan`` re-checks the exact ``days`` days
    up to ``reference`` (inclusive) client-side on each
    release's ``date`` timestamp and sorts newest-first
    client-side. No API key is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MC_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MC_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "size": str(limit),
    })
    return f"{_MC_SEARCH}?{params}"


def parse_metacpan_items(text: str) -> list:
    """MetaCPAN release-search response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail loud,
    never brief a guessed parse (an error response holds
    no ``hits`` list and fails here). The item URL is
    built only from a validated author id and release
    name, and no author metadata, dependency, provides,
    checksum or stat field is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"MetaCPAN response is not JSON: {e}") from None
    hits = data.get("hits") if isinstance(data, dict) else None
    rows = hits.get("hits") if isinstance(hits, dict) else None
    if not isinstance(rows, list):
        raise ValueError("MetaCPAN response holds no 'hits.hits' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        src = row.get("_source")
        if not isinstance(src, dict):
            continue
        name = " ".join(str(src.get("name") or "").split())
        if not name or _MC_NAME.fullmatch(name) is None:
            continue  # no validated release name: no honest item
        author = src.get("author")
        if not isinstance(author, str) \
                or _MC_AUTHOR.fullmatch(author) is None:
            continue  # no validated author id: no honest link
        stamp = _mc_date(src.get("date"))
        if stamp is None:
            continue  # missing/malformed date: cannot window honestly
        items.append({
            "source": MC_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(str(src.get("abstract") or "").split()),
            "url": f"{_MC_PAGE}{author}/{name}",
            "engagement": 0,
        })
    return items


def collect_metacpan(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50,
                     fetcher=None) -> list:
    """Collect MetaCPAN releases for ``query``: the API
    returns its fuzzy matches in its own (relevance)
    order, ``collect_metacpan`` re-checks the exact
    ``days`` days up to ``reference`` (inclusive) on each
    release's ``date`` timestamp and re-checks the query
    itself — every query term must appear among the
    release's name/abstract tokens, because the server's
    fuzzy matching does not honour the query (issue
    #107) — then sorts newest-first client-side and caps
    at ``limit``. ``fetcher`` is injectable for tests;
    the default fetcher is the only code path in this
    module that touches the network, and this collector
    makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _MC_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_MC_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = metacpan_search_url(query, days=days,
                              reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("MetaCPAN fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_metacpan_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    if terms:
        in_window = [item for item in in_window
                     if terms <= set(re.findall(
                         r"[a-z0-9]+",
                         (item["title"] + " " + item["text"]).lower()))]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-GBIF-1: GBIF occurrence search ------------
#
# RESEARCH-COLLECT-GBIF-1 adds the forty-fifth keyless
# collector: GBIF (Global Biodiversity Information
# Facility) occurrence search via the public API
# (``api.gbif.org/v1/occurrence/search``; no API key, no
# account), at the end of this module under the same
# contract. GBIF is the biodiversity-data slot: every
# item is a species occurrence record (a specimen or an
# observation) with the date it was collected or seen.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless, the ``limit`` page size was
# honoured exactly (limit=1 returned 1 result), the
# query is honoured (a nonsense query returned count 0),
# a year-bounded page carried an exact year/month/day
# on every record probed (5 of 5), and a ``month``
# range was honoured (a month=11,12 page carried only
# November and December records, 9 of them inside a
# 30-day window). GBIF's ``q`` is a
# full-text search across the record, so a match can
# ride on any record field — that is the server's own
# search semantics, stated here rather than hidden.
#
# The contract differences, stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module,
# - the window's YEARS ride server-side in a ``year``
#   range (``year=<start year>,<reference year>``), and
#   its months in a ``month`` range when the window lies
#   inside one calendar year, assembled from validated
#   date objects only, never from user text (the
#   ClinicalTrials.gov precedent); no finer server
#   window and no server sort is trusted,
#   so ``collect_gbif`` re-checks the exact ``days`` days
#   up to ``reference`` (inclusive) client-side and sorts
#   the in-window items newest-first client-side,
# - the item date is assembled only from the record's
#   ``year``, ``month`` and ``day`` fields, and only when
#   all three are present and form a real calendar date.
#   The free-text ``eventDate`` field is never parsed: it
#   can hold a year alone, a month range or an interval,
#   none of which can be windowed honestly. A record with
#   no full date is skipped,
# - the item title is the record's ``scientificName``
#   with whitespace normalised. A record with no
#   scientific name is skipped. The item text is the
#   record's ``datasetTitle`` with whitespace normalised
#   — honestly empty when the record carries none (many
#   records do not),
# - the item URL is the canonical occurrence page
#   ``https://www.gbif.org/occurrence/<key>``, built only
#   when the record's ``key`` is a positive integer — no
#   URL is built from an unvalidated part,
# - engagement is honestly 0: the occurrence response
#   carries no citation or popularity metric for a
#   record, so none is claimed,
# - the response's ``recordedBy`` and ``identifiedBy``
#   fields — which carry the names of the people who
#   collected and identified the specimen — and the
#   record's coordinates and locality fields are never
#   read, stored or briefed,
# - an error response carries no ``results`` list, so
#   the parser fails loud and ``collect_all`` isolates
#   this source by name,
# - nothing is screened here either — Aegis still screens
#   at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# PubMed (re-probed: HTTP 200 and a nonsense query
# returned 0, but its E-utilities still need two requests
# per collect — esearch returns only ids — which breaks
# this module's one-request-per-source contract; dropped
# for the same reason at the INSPIRE, Wikipedia and NVD
# slots, and its ``pubdate`` is month-precision), and
# iNaturalist (HTTP 200 and honoured query, but its
# observation records centre on observer accounts, which
# this module does not brief).

GB_SOURCE = "GBIF"
_GB_SEARCH = "https://api.gbif.org/v1/occurrence/search"
_GB_PAGE = "https://www.gbif.org/occurrence/"
_GB_LIMIT_MAX = 50


def _gb_date(row):
    """A record's ``year`` / ``month`` / ``day`` fields ->
    their calendar date, or None when any field is
    missing, not an integer, or the three do not form a
    real calendar date (a partial or impossible date
    cannot be windowed honestly). Booleans are not
    integers here, however Python types them."""
    year, month, day = row.get("year"), row.get("month"), row.get("day")
    for value in (year, month, day):
        if isinstance(value, bool) or not isinstance(value, int):
            return None
    try:
        return date(year, month, day)
    except ValueError:
        return None


def gbif_search_url(query: str, days: int = 30,
                    reference: date | None = None,
                    limit: int = 50) -> str:
    """The GBIF occurrence-search URL for ``query``. The
    URL carries the search text, the page size and a
    ``year`` range spanning the window's years — plus a
    ``month`` range when the window lies inside one
    calendar year — assembled from the validated window
    dates only; the exact window is re-checked
    client-side by ``collect_gbif`` on each record's
    year/month/day fields. No API key is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GB_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GB_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = {"q": query.strip(),
              "limit": str(limit),
              "year": f"{start.year},{reference.year}"}
    if start.year == reference.year:
        # a month range is only meaningful inside one
        # calendar year; a window crossing a year
        # boundary sends the year range alone
        params["month"] = f"{start.month},{reference.month}"
    return f"{_GB_SEARCH}?{urllib.parse.urlencode(params)}"


def parse_gbif_items(text: str) -> list:
    """GBIF occurrence-search response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail
    loud, never brief a guessed parse (an error response
    holds no ``results`` list and fails here). The item
    URL is built only from a validated positive-integer
    occurrence key, and no ``recordedBy``,
    ``identifiedBy``, coordinate or locality field is
    ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"GBIF response is not JSON: {e}") from None
    rows = data.get("results") if isinstance(data, dict) else None
    if not isinstance(rows, list):
        raise ValueError("GBIF response holds no 'results' list")
    items = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        name = " ".join(str(row.get("scientificName") or "").split())
        if not name:
            continue  # no scientific name: no honest item
        key = row.get("key")
        if isinstance(key, bool) or not isinstance(key, int) or key <= 0:
            continue  # no validated occurrence key: no honest link
        stamp = _gb_date(row)
        if stamp is None:
            continue  # no full date: cannot window honestly
        items.append({
            "source": GB_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(str(row.get("datasetTitle") or "").split()),
            "url": f"{_GB_PAGE}{key}",
            "engagement": 0,
        })
    return items


# --- RESEARCH-COLLECT-OPENLIBRARY-1: Open Library work search ---

# The forty-fourth keyless collector: Open Library work
# search via the public API (``openlibrary.org/search.json``;
# no API key, no account — probed live 2026-12-22, HTTP 200
# with the search honoured). Semantic Scholar was probed
# first the same day and returned 429 on its shared keyless
# pool, so it was not built (the GDELT #22 class). The
# contract differences, stated plainly:
#
# - the item date is the LATEST ``publish_date`` entry that
#   parses as an exact full calendar date — the most recent
#   dated edition of the work, named as what it is. Entries
#   that are year-only ("2013"), month-only ("May 2015") or
#   in any other shape are partial and never used; a work
#   with no full-date entry is skipped: it cannot be
#   windowed honestly. Slash dates are read month-first,
#   the convention of the US-published catalog records the
#   API serves,
# - the API offers no trusted window or date sort for this
#   search, so ``collect_openlibrary`` re-checks the exact
#   ``days`` days up to ``reference`` (inclusive)
#   client-side, sorts newest-first client-side and caps
#   at ``limit``,
# - the item title is the served ``title`` cleaned
#   (whitespace normalised). A row with no title is
#   skipped. The item text is the served ``author_name``
#   list joined — the work's authors as served, honestly
#   empty when the response carries none; no other author
#   metadata field is ever read,
# - the item URL is built only from a validated work key
#   (``/works/OL<digits>W``) — no other served link field
#   is ever used,
# - engagement is the served ``edition_count`` — the
#   number of editions of the work the catalog itself
#   reports; a missing or malformed count is honestly 0,
# - nothing is screened here either — Aegis still screens
#   at the brief door.

OL_SOURCE = "Open Library"
_OL_SEARCH = "https://openlibrary.org/search.json"
_OL_PAGE = "https://openlibrary.org"
_OL_LIMIT_MAX = 50
_OL_KEY = re.compile(r"/works/OL\d+W")
_OL_FIELDS = "key,title,author_name,publish_date,edition_count"
_OL_DATE_FORMATS = ("%B %d, %Y", "%b %d, %Y", "%Y-%m-%d",
                    "%m/%d/%Y")


def _ol_date(value):
    """A ``publish_date`` entry -> its calendar date, or
    None when the entry is not an exact full date in one
    of the shapes the catalog serves (a year-only or
    month-only entry is partial: it cannot be windowed
    honestly)."""
    if not isinstance(value, str) or not value.strip():
        return None
    text = " ".join(value.split())
    for fmt in _OL_DATE_FORMATS:
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def openlibrary_search_url(query: str, days: int = 30,
                           reference: date | None = None,
                           limit: int = 50) -> str:
    """The Open Library work-search URL for ``query``. The
    URL carries the search text, the served-fields list
    and the page size; the API offers no trusted window
    for this search, so ``collect_openlibrary`` re-checks
    the exact ``days`` days up to ``reference`` (inclusive)
    client-side on each work's latest full ``publish_date``
    entry and sorts newest-first client-side. No API key
    is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _OL_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_OL_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = urllib.parse.urlencode({
        "q": query.strip(),
        "fields": _OL_FIELDS,
        "limit": str(limit),
    })
    return f"{_OL_SEARCH}?{params}"


def parse_openlibrary_items(text: str) -> list:
    """Open Library work-search response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail loud,
    never brief a guessed parse (an error response holds
    no ``docs`` list and fails here). The item URL is
    built only from a validated work key, and no field
    beyond title, author_name, publish_date and
    edition_count is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"Open Library response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("docs"), list):
        raise ValueError("Open Library response holds no 'docs' list")
    items = []
    for row in data["docs"]:
        if not isinstance(row, dict):
            continue
        title = " ".join(str(row.get("title") or "").split())
        if not title:
            continue  # no title: no honest item
        key = row.get("key")
        if not isinstance(key, str) \
                or _OL_KEY.fullmatch(key) is None:
            continue  # no validated work key: no honest link
        raw_dates = row.get("publish_date")
        if not isinstance(raw_dates, list):
            raw_dates = []
        stamps = [stamp for stamp in
                  (_ol_date(entry) for entry in raw_dates)
                  if stamp is not None]
        if not stamps:
            continue  # no full date: cannot window honestly
        authors = row.get("author_name")
        if not isinstance(authors, list):
            authors = []
        names = [name for name in
                 (" ".join(str(entry or "").split())
                  for entry in authors)
                 if name]
        count = row.get("edition_count")
        items.append({
            "source": OL_SOURCE,
            "date": max(stamps).isoformat(),
            "title": title,
            "text": ", ".join(names),
            "url": _OL_PAGE + key,
            "engagement": count if isinstance(count, int)
            and not isinstance(count, bool) and count >= 0 else 0,
        })
    return items


def collect_openlibrary(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50,
                        fetcher=None) -> list:
    """Collect Open Library works for ``query``: the API
    returns its matches in relevance order,
    ``collect_openlibrary`` re-checks the exact ``days``
    days up to ``reference`` (inclusive) on each work's
    latest full ``publish_date`` entry, sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the only
    code path in this module that touches the network, and
    this collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _OL_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_OL_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = openlibrary_search_url(query, days=days,
                                 reference=reference,
                                 limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("Open Library fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_openlibrary_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]
def collect_gbif(query: str, days: int = 30,
                 reference: date | None = None,
                 limit: int = 50,
                 fetcher=None) -> list:
    """Collect GBIF occurrence records for ``query``: the
    API returns its full-text matches in its own order,
    ``collect_gbif`` re-checks the exact ``days`` days up
    to ``reference`` (inclusive) on each record's
    year/month/day date, then sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the
    only code path in this module that touches the
    network, and this collector makes exactly one
    request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GB_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GB_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = gbif_search_url(query, days=days,
                          reference=reference,
                          limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GBIF fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_gbif_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-GHSA-1: GitHub Advisory Database search ---
#
# RESEARCH-COLLECT-GHSA-1 adds the forty-sixth keyless
# collector: GitHub Advisory Database search via the
# public global-advisories API
# (``api.github.com/advisories``; no API key, no account),
# at the end of this module under the same contract.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless, ``type=reviewed`` with
# ``sort=published`` newest-first returned advisories
# published the same day, the ``published`` date range
# was honoured server-side (a January-2020 range returned
# January-2020 records, not recent ones), and
# ``per_page`` was honoured exactly (per_page=7 returned
# 7 records).
#
# The contract differences, stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module,
# - the window rides server-side in a ``published``
#   range (``published=<start>..<reference>``) assembled
#   from validated date objects only, never from user
#   text, and the server sort is newest-published-first;
#   ``collect_ghsa`` still re-checks the exact ``days``
#   days up to ``reference`` (inclusive) client-side on
#   each advisory's ``published_at`` date,
# - the endpoint offers no text search at all, so the
#   query text is never sent to the server; instead
#   ``collect_ghsa`` re-checks the query client-side —
#   every query term must appear among the tokens of the
#   advisory's summary and description (the MetaCPAN
#   re-check precedent, issue #107) — and an advisory
#   that does not mention the query is never briefed,
# - the item date is the calendar date of the advisory's
#   ``published_at`` timestamp. An advisory whose
#   timestamp is missing or not a full date is skipped:
#   a partial date cannot be windowed honestly,
# - the item title is the advisory's ``summary`` with
#   whitespace normalised. An advisory with no summary
#   is skipped. The item text is the advisory's
#   ``description`` with whitespace normalised —
#   honestly empty when the advisory carries none,
# - the item URL is the canonical advisory page
#   ``https://github.com/advisories/<ghsa_id>``, built
#   only when the record's ``ghsa_id`` matches the GHSA
#   id shape exactly — no served URL field is ever used,
# - a withdrawn advisory (``withdrawn_at`` set) is
#   skipped: it is no longer a live advisory. A record
#   whose ``type`` is not ``reviewed`` is skipped: this
#   collector briefs reviewed advisories only,
# - engagement is honestly 0: the response's CVSS and
#   EPSS figures are severity and likelihood metrics,
#   not engagement (the NVD precedent: CVSS is
#   severity), so none is claimed,
# - the response's ``credits`` field — which carries
#   the names and accounts of the people credited with
#   the report — and its ``references`` and
#   ``source_code_location`` fields are never read,
#   stored or briefed,
# - an error response is a JSON object holding a
#   ``message``, not the documented list, so the parser
#   fails loud and ``collect_all`` isolates this source
#   by name,
# - nothing is screened here either — Aegis still
#   screens at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# Openverse (HTTP 429), Wikimedia Commons (the
# cirrussearch too-busy error payload again, as at the
# Dataverse and NVD slots), Open Food Facts (the v2
# search route does not honour its query — a nonsense
# query returned the whole database count; the legacy
# search route honoured its query but answered HTTP
# 503 intermittently and does not honour its
# ``sort_by``), iTunes song search (already dropped at
# the GOV.UK slot: a premiere-date window over a
# relevance page yields nothing), Jikan (timed out
# again, as at the GOV.UK slot), and ROR (the v2 record
# shape carries no usable per-item date).

GHA_SOURCE = "GitHub Advisories"
_GHA_SEARCH = "https://api.github.com/advisories"
_GHA_PAGE = "https://github.com/advisories/"
_GHA_LIMIT_MAX = 50
_GHA_ID = re.compile(r"GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}")


def ghsa_search_url(query: str, days: int = 30,
                    reference: date | None = None,
                    limit: int = 50) -> str:
    """The GitHub Advisory Database search URL. The URL
    carries only the reviewed type, the newest-first
    published sort, a ``published`` range spanning the
    window and the page size — the endpoint offers no
    text search, so the query itself is never sent;
    ``collect_ghsa`` re-checks it client-side against
    each advisory's summary and description. No API key
    is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GHA_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GHA_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = {"type": "reviewed",
              "sort": "published",
              "direction": "desc",
              "published": f"{start.isoformat()}..{reference.isoformat()}",
              "per_page": str(limit)}
    return f"{_GHA_SEARCH}?{urllib.parse.urlencode(params)}"


def parse_ghsa_items(text: str) -> list:
    """GitHub Advisory Database response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented shape — a collector must fail
    loud, never brief a guessed parse (an error response
    is a JSON object, not the documented list, and fails
    here). The item URL is built only from a validated
    GHSA id, withdrawn and non-reviewed records are
    skipped, and no ``credits``, ``references`` or
    ``source_code_location`` field is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"GitHub Advisories response is not JSON: {e}") from None
    if not isinstance(data, list):
        raise ValueError("GitHub Advisories response is not a list")
    items = []
    for row in data:
        if not isinstance(row, dict):
            continue
        if row.get("type") != "reviewed":
            continue  # not a reviewed advisory: not briefed
        if row.get("withdrawn_at") is not None:
            continue  # withdrawn: no longer a live advisory
        ghsa_id = row.get("ghsa_id")
        if not isinstance(ghsa_id, str) \
                or _GHA_ID.fullmatch(ghsa_id) is None:
            continue  # no validated GHSA id: no honest link
        title = " ".join(str(row.get("summary") or "").split())
        if not title:
            continue  # no summary: no honest item
        raw = row.get("published_at")
        stamp = None
        if isinstance(raw, str) and raw.strip():
            day = raw.strip().split("T", 1)[0]
            try:
                stamp = date.fromisoformat(day)
            except ValueError:
                stamp = None
            if stamp is not None and stamp.isoformat() != day:
                stamp = None  # partial date: cannot window honestly
        if stamp is None:
            continue  # missing/partial date: cannot window honestly
        items.append({
            "source": GHA_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(row.get("description") or "").split()),
            "url": f"{_GHA_PAGE}{ghsa_id}",
            "engagement": 0,
        })
    return items


def collect_ghsa(query: str, days: int = 30,
                 reference: date | None = None,
                 limit: int = 50,
                 fetcher=None) -> list:
    """Collect GitHub Advisory Database advisories for
    ``query``: the API returns the window's reviewed
    advisories newest-first, ``collect_ghsa`` re-checks
    the exact ``days`` days up to ``reference``
    (inclusive) on each advisory's ``published_at`` date
    and re-checks the query itself — every query term
    must appear among the summary/description tokens,
    because the endpoint offers no text search — then
    sorts newest-first client-side and caps at
    ``limit``. ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module
    that touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GHA_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GHA_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = ghsa_search_url(query, days=days,
                          reference=reference,
                          limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GitHub Advisories fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_ghsa_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    if terms:
        in_window = [item for item in in_window
                     if terms <= set(re.findall(
                         r"[a-z0-9]+",
                         (item["title"] + " " + item["text"]).lower()))]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-USGS-1: USGS earthquake search ------------
#
# RESEARCH-COLLECT-USGS-1 adds the forty-seventh keyless
# collector: USGS Earthquake Catalog search via the FDSN
# event API (``earthquake.usgs.gov/fdsnws/event/1/query``;
# no API key, no account), at the end of this module under
# the same contract.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless, the ``starttime``/``endtime``
# window was honoured server-side (a 2020-01-01 to
# 2020-01-03 range returned events dated 2020-01-02, the
# newest day in that range), ``orderby=time`` returned
# events newest-first, and ``limit=7`` returned exactly
# 7 features.
#
# The contract differences, stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module,
# - the window rides server-side as ``starttime`` /
#   ``endtime`` assembled from validated date objects
#   only, never from user text; the FDSN ``endtime`` is
#   an exclusive bound, so it is set to the day after
#   ``reference`` and the reference day is fully included.
#   ``collect_usgs`` still re-checks the exact ``days``
#   days up to ``reference`` (inclusive) client-side on
#   each event's UTC calendar date,
# - ``eventtype=earthquake`` rides server-side, and a
#   feature whose ``type`` is not ``earthquake`` (a quarry
#   blast, an explosion) or whose ``status`` is
#   ``deleted`` is still skipped in the parser,
# - the endpoint offers no text search at all, so the
#   query text is never sent to the server; instead
#   ``collect_usgs`` re-checks the query client-side —
#   every query term must appear among the tokens of the
#   event's title (the MetaCPAN / GHSA re-check
#   precedent) — and an event that does not mention the
#   query is never briefed,
# - the item date is the UTC calendar date of the
#   event's ``time`` (epoch milliseconds). An event whose
#   time is missing or not an integer is skipped: a
#   partial date cannot be windowed honestly,
# - the item title is the event's ``title`` with
#   whitespace normalised (it carries the magnitude and
#   the place, e.g. "M 3.4 - 28 km WNW of Ferndale, CA").
#   An event with no title is skipped. The item text is
#   honestly empty: the response carries no description
#   field for an event,
# - the item URL is the canonical event page
#   ``https://earthquake.usgs.gov/earthquakes/eventpage/<id>``,
#   built only when the feature's ``id`` is a plain
#   alphanumeric event id — no served URL field is ever
#   used,
# - engagement is honestly 0: the response's magnitude
#   and ``sig`` figures are severity and significance
#   metrics, not engagement (the NVD precedent: CVSS is
#   severity), so none is claimed,
# - the feature's ``place``, coordinate and ``url`` /
#   ``detail`` fields are never read, stored or briefed
#   beyond the place text the title itself carries,
# - an error response is not the documented GeoJSON
#   FeatureCollection shape, so the parser fails loud
#   and ``collect_all`` isolates this source by name,
# - nothing is screened here either — Aegis still
#   screens at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# bioRxiv's details API (answered HTTP 200 keyless and
# honoured its interval window server-side, but returns
# its first page oldest-first with no sort parameter —
# a wide window would only ever scan its first day, too
# weak to brief honestly).

UG_SOURCE = "USGS Earthquakes"
_UG_SEARCH = "https://earthquake.usgs.gov/fdsnws/event/1/query"
_UG_PAGE = "https://earthquake.usgs.gov/earthquakes/eventpage/"
_UG_LIMIT_MAX = 50
_UG_ID = re.compile(r"[A-Za-z0-9]+")


def usgs_search_url(query: str, days: int = 30,
                    reference: date | None = None,
                    limit: int = 50) -> str:
    """The USGS Earthquake Catalog search URL. The URL
    carries only the GeoJSON format, a ``starttime`` /
    ``endtime`` range spanning the window (``endtime`` is
    the FDSN exclusive bound, so it is the day after
    ``reference``), the newest-first time sort, the
    earthquake event type and the page size — the
    endpoint offers no text search, so the query itself
    is never sent; ``collect_usgs`` re-checks it
    client-side against each event's title. No API key
    is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _UG_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_UG_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    end = reference + timedelta(days=1)
    params = {"format": "geojson",
              "starttime": start.isoformat(),
              "endtime": end.isoformat(),
              "orderby": "time",
              "eventtype": "earthquake",
              "limit": str(limit)}
    return f"{_UG_SEARCH}?{urllib.parse.urlencode(params)}"


def parse_usgs_items(text: str) -> list:
    """USGS Earthquake Catalog response text -> research
    item dicts. Raises ValueError on a response that is
    not the documented GeoJSON FeatureCollection shape —
    a collector must fail loud, never brief a guessed
    parse. The item URL is built only from a validated
    alphanumeric event id, non-earthquake and deleted
    features are skipped, and no ``place``, coordinate,
    ``url`` or ``detail`` field is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"USGS Earthquakes response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or data.get("type") != "FeatureCollection" \
            or not isinstance(data.get("features"), list):
        raise ValueError("USGS Earthquakes response is not a FeatureCollection")
    items = []
    for feature in data["features"]:
        if not isinstance(feature, dict):
            continue
        props = feature.get("properties")
        if not isinstance(props, dict):
            continue
        if props.get("type") != "earthquake":
            continue  # not an earthquake: not briefed
        if props.get("status") == "deleted":
            continue  # deleted event: no longer a live event
        event_id = feature.get("id")
        if not isinstance(event_id, str) \
                or _UG_ID.fullmatch(event_id) is None:
            continue  # no validated event id: no honest link
        title = " ".join(str(props.get("title") or "").split())
        if not title:
            continue  # no title: no honest item
        raw = props.get("time")
        if not isinstance(raw, int) or isinstance(raw, bool):
            continue  # missing/non-integer time: cannot window honestly
        stamp = datetime.fromtimestamp(raw / 1000, tz=timezone.utc).date()
        items.append({
            "source": UG_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": "",
            "url": f"{_UG_PAGE}{event_id}",
            "engagement": 0,
        })
    return items


def collect_usgs(query: str, days: int = 30,
                 reference: date | None = None,
                 limit: int = 50,
                 fetcher=None) -> list:
    """Collect USGS earthquake events for ``query``: the
    API returns the window's earthquakes newest-first,
    ``collect_usgs`` re-checks the exact ``days`` days up
    to ``reference`` (inclusive) on each event's UTC
    calendar date and re-checks the query itself — every
    query term must appear among the title tokens,
    because the endpoint offers no text search — then
    sorts newest-first client-side (stable, so the
    server's time order survives inside a day) and caps
    at ``limit``. ``fetcher`` is injectable for tests;
    the default fetcher is the only code path in this
    module that touches the network, and this collector
    makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _UG_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_UG_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = usgs_search_url(query, days=days,
                          reference=reference,
                          limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("USGS Earthquakes fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_usgs_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    if terms:
        in_window = [item for item in in_window
                     if terms <= set(re.findall(
                         r"[a-z0-9]+", item["title"].lower()))]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-DAILYMED-1: DailyMed label search --------
#
# RESEARCH-COLLECT-DAILYMED-1 adds the forty-eighth keyless
# collector: DailyMed (the U.S. National Library of
# Medicine's official drug-label repository) SPL search via
# the public v2 service (``dailymed.nlm.nih.gov/dailymed/
# services/v2/spls.json``; no API key, no account), at the
# end of this module under the same contract.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless, a nonsense ``drug_name``
# returned an empty ``data`` list with ``total_elements``
# 0 (the query is honoured), results are newest-first by
# ``published_date`` (a sparse chloroquine list ran
# Dec 2026 back to 2016, strictly descending; a 100-row
# aspirin page ran Dec 21 back to Oct 28, 2026), and
# ``pagesize`` was honoured exactly.
#
# The contract differences, stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module,
# - the query rides server-side as ``drug_name`` — the
#   endpoint's documented drug-name search. The name
#   search is substring-based server-side, so ``aspirin``
#   also returns labels whose product name contains it
#   (NON-ASPIRIN acetaminophen labels, verified live);
#   ``collect_dailymed`` still re-checks every query term
#   client-side as a whole token of the label title (the
#   MetaCPAN / GHSA re-check precedent), so a server match
#   whose title never carries the term as a token is not
#   briefed, and the briefed item always shows the full
#   label title, so nothing is misrepresented,
# - the endpoint offers no date-range parameter, so the
#   window is re-checked client-side on each record's
#   ``published_date``: an exact day-precision date
#   (``Dec 21, 2026``). A record whose date is missing or
#   does not parse in that exact format is skipped: a
#   partial date cannot be windowed honestly. The item
#   date is that publication date, named as such,
# - the item title is the record's ``title`` with
#   whitespace normalised (the full SPL label title,
#   manufacturer included, e.g. "ASPIRIN TABLET [EXAMPLE
#   LABS]"). A record with no title is skipped. The item
#   text is honestly empty: the list response carries no
#   summary or description field for a label,
# - the item URL is the canonical label page
#   ``https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=<setid>``,
#   built only when the record's ``setid`` is a canonical
#   lowercase UUID — no served URL field is ever used
#   (the response's own ``current_url`` / ``next_page_url``
#   metadata fields are never read),
# - engagement is honestly 0: the response's
#   ``spl_version`` is a label revision count, not
#   engagement (the NVD precedent: a severity/revision
#   metric is not engagement), so none is claimed,
# - an error response is not the documented shape (a
#   ``data`` list), so the parser fails loud and
#   ``collect_all`` isolates this source by name,
# - nothing is screened here either — Aegis still
#   screens at the brief door.
#
# Probed and dropped for this slot (live, 2026-12-22):
# ReliefWeb v2 (the v1 API is decommissioned, HTTP 410,
# and v2 refuses every request without an *approved*
# appname — an account action, so not keyless), Audius
# (keyless, query honoured and a nonsense query empty,
# but track search is relevance-ordered only — its
# ``sort=date`` returned 2020 / 2025 / 2021 order, so a
# windowed first page would brief almost nothing), and
# iNaturalist (observation payloads embed observer ids
# and precise location fields, and GBIF already covers
# occurrence data under a cleaner contract).

DMD_SOURCE = "DailyMed"
_DMD_SEARCH = "https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json"
_DMD_PAGE = "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid="
_DMD_LIMIT_MAX = 50
_DMD_SETID = re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
_DMD_DATE_FORMAT = "%b %d, %Y"


def dailymed_search_url(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50) -> str:
    """The DailyMed SPL search URL. The URL carries only
    the whitespace-normalised query as ``drug_name`` (the
    endpoint's documented drug-name search) and the page
    size. The endpoint offers no date-range parameter, so
    no window rides in the URL; ``collect_dailymed``
    re-checks the window client-side on each record's
    ``published_date``. No API key is ever sent. ``days``
    and ``reference`` are validated here, like every other
    collector's URL builder, even though only the
    collector's re-check uses them."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DMD_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DMD_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    params = {"drug_name": " ".join(query.split()),
              "pagesize": str(limit)}
    return f"{_DMD_SEARCH}?{urllib.parse.urlencode(params)}"


def parse_dailymed_items(text: str) -> list:
    """DailyMed SPL search response text -> research item
    dicts. Raises ValueError on a response that is not the
    documented shape (a JSON object carrying a ``data``
    list) — a collector must fail loud, never brief a
    guessed parse. The item URL is built only from a
    validated canonical UUID ``setid``, a record with no
    title or with a missing/unparseable day-precision
    ``published_date`` is skipped, and no served URL field
    (``current_url`` / ``next_page_url`` in the metadata)
    is ever read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"DailyMed response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("data"), list):
        raise ValueError("DailyMed response carries no data list")
    items = []
    for record in data["data"]:
        if not isinstance(record, dict):
            continue
        setid = record.get("setid")
        if not isinstance(setid, str) \
                or _DMD_SETID.fullmatch(setid) is None:
            continue  # no validated setid: no honest link
        title = " ".join(str(record.get("title") or "").split())
        if not title:
            continue  # no title: no honest item
        raw = " ".join(str(record.get("published_date") or "").split())
        try:
            stamp = datetime.strptime(raw, _DMD_DATE_FORMAT).date()
        except ValueError:
            continue  # no exact date: cannot window it honestly
        items.append({
            "source": DMD_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": "",
            "url": f"{_DMD_PAGE}{setid}",
            "engagement": 0,
        })
    return items


def collect_dailymed(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50,
                     fetcher=None) -> list:
    """Collect DailyMed label records for ``query``: the
    API returns the matching labels newest-first by
    publication date, ``collect_dailymed`` re-checks the
    exact ``days`` days up to ``reference`` (inclusive)
    client-side on each record's ``published_date`` and
    re-checks the query itself — every query term must
    appear as a whole token of the label title, because
    the server's name search is substring-based — then
    sorts newest-first client-side (stable, so the
    server's order survives inside a day) and caps at
    ``limit``. ``fetcher`` is injectable for tests; the
    default fetcher is the only code path in this module
    that touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _DMD_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_DMD_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = dailymed_search_url(query, days=days,
                              reference=reference,
                              limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("DailyMed fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_dailymed_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    terms = set(re.findall(r"[a-z0-9]+", query.lower()))
    if terms:
        in_window = [item for item in in_window
                     if terms <= set(re.findall(
                         r"[a-z0-9]+", item["title"].lower()))]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-INATURALIST-1: iNaturalist observations ---
#
# RESEARCH-COLLECT-INATURALIST-1 adds the forty-ninth keyless
# collector: iNaturalist observations via the public v1 API
# (``api.inaturalist.org/v1/observations``; no API key, no
# account), at the end of this module under the same contract.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless in under a second, the ``q``
# text search is honoured server-side (a nonsense query
# returned ``total_results`` 0), a ``created_d1`` /
# ``created_d2`` range was honoured server-side (a
# Jan-2020 range returned Jan-2020 records only), and
# ``per_page`` was honoured exactly.
#
# The contract differences, stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module,
# - the window rides server-side as ``created_d1`` /
#   ``created_d2`` (the window's first and last calendar
#   dates, assembled from validated date objects only,
#   never from user text) and is re-checked client-side on
#   the calendar date carried in each record's
#   ``created_at`` timestamp — the date in the timestamp's
#   own offset, exactly as served. A record whose
#   ``created_at`` is missing or carries no full
#   ``YYYY-MM-DD`` calendar date is skipped: a partial
#   date cannot be windowed honestly,
# - the item title is the record's ``species_guess`` with
#   whitespace normalised, falling back to the taxon's
#   scientific ``name`` when the guess is absent. A record
#   with neither is skipped. The item text is the record's
#   ``description`` with whitespace normalised — honestly
#   empty when absent (most records carry none),
# - the item URL is the canonical observation page
#   ``https://www.inaturalist.org/observations/<id>``,
#   built only when the record's ``id`` is a positive
#   integer — no served URL field is ever used,
# - engagement is the record's ``faves_count`` when it is
#   a non-negative integer, otherwise honestly 0,
# - the record's observer account (``user``), its
#   ``location`` / ``geojson`` / ``place_guess`` location
#   fields and its photo fields (``observation_photos`` /
#   ``photos``, which carry other people's photo
#   attributions) are never read, stored or briefed. This
#   is why the earlier per-slot notes could drop
#   iNaturalist for carrying those fields in its payloads
#   while this collector is safe to ship: like GBIF's
#   ``recordedBy`` precedent, the fields exist in the
#   response and are simply never touched,
# - an error response is not the documented shape (a
#   ``results`` list), so the parser fails loud and
#   ``collect_all`` isolates this source by name,
# - nothing is screened here either — Aegis still
#   screens at the brief door.

INAT_SOURCE = "iNaturalist"
_INAT_SEARCH = "https://api.inaturalist.org/v1/observations"
_INAT_PAGE = "https://www.inaturalist.org/observations/"
_INAT_LIMIT_MAX = 50
_INAT_DATE_HEAD = re.compile(r"\d{4}-\d{2}-\d{2}")


def inaturalist_search_url(query: str, days: int = 30,
                           reference: date | None = None,
                           limit: int = 50) -> str:
    """The iNaturalist observation-search URL. The URL
    carries the whitespace-normalised query as ``q``, the
    page size as ``per_page`` and the window as
    ``created_d1`` / ``created_d2`` — the window's first
    and last calendar dates, assembled from the validated
    window dates only. ``collect_inaturalist`` re-checks
    the window client-side anyway. No API key is ever
    sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _INAT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_INAT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = {"q": " ".join(query.split()),
              "per_page": str(limit),
              "created_d1": start.isoformat(),
              "created_d2": reference.isoformat()}
    return f"{_INAT_SEARCH}?{urllib.parse.urlencode(params)}"


def _inat_created_date(record):
    """A record's ``created_at`` timestamp -> the calendar
    date it carries (its first ten characters, in the
    timestamp's own offset), or None when the value is
    missing, not a string, or carries no real full
    ``YYYY-MM-DD`` date — a partial date cannot be
    windowed honestly."""
    raw = record.get("created_at")
    if not isinstance(raw, str) or len(raw) < 10 \
            or _INAT_DATE_HEAD.fullmatch(raw[:10]) is None:
        return None
    try:
        return date.fromisoformat(raw[:10])
    except ValueError:
        return None


def parse_inaturalist_items(text: str) -> list:
    """iNaturalist observation-search response text ->
    research item dicts. Raises ValueError on a response
    that is not the documented shape (a JSON object
    carrying a ``results`` list) — a collector must fail
    loud, never brief a guessed parse. The item URL is
    built only from a validated positive-integer record
    ``id``, a record with no usable title (neither
    ``species_guess`` nor a taxon ``name``) or no full
    calendar date in ``created_at`` is skipped, and the
    record's observer, location and photo fields are
    never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"iNaturalist response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("results"), list):
        raise ValueError("iNaturalist response carries no results list")
    items = []
    for record in data["results"]:
        if not isinstance(record, dict):
            continue
        record_id = record.get("id")
        if isinstance(record_id, bool) \
                or not isinstance(record_id, int) or record_id <= 0:
            continue  # no validated id: no honest link
        title = " ".join(str(record.get("species_guess") or "").split())
        if not title:
            taxon = record.get("taxon")
            if isinstance(taxon, dict):
                title = " ".join(str(taxon.get("name") or "").split())
        if not title:
            continue  # no title: no honest item
        stamp = _inat_created_date(record)
        if stamp is None:
            continue  # no full date: cannot window it honestly
        faves = record.get("faves_count")
        engagement = faves if isinstance(faves, int) \
            and not isinstance(faves, bool) and faves >= 0 else 0
        items.append({
            "source": INAT_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(record.get("description") or "").split()),
            "url": f"{_INAT_PAGE}{record_id}",
            "engagement": engagement,
        })
    return items


def collect_inaturalist(query: str, days: int = 30,
                        reference: date | None = None,
                        limit: int = 50,
                        fetcher=None) -> list:
    """Collect iNaturalist observations for ``query``: the
    window rides server-side as ``created_d1`` /
    ``created_d2``, ``collect_inaturalist`` re-checks the
    exact ``days`` days up to ``reference`` (inclusive)
    client-side on the calendar date in each record's
    ``created_at``, then sorts newest-first client-side
    (stable, so the server's order survives inside a day)
    and caps at ``limit``. ``fetcher`` is injectable for
    tests; the default fetcher is the only code path in
    this module that touches the network, and this
    collector makes exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _INAT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_INAT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = inaturalist_search_url(query, days=days,
                                 reference=reference,
                                 limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("iNaturalist fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_inaturalist_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]



# --- RESEARCH-COLLECT-AUR-1: Arch User Repository packages ---
#
# RESEARCH-COLLECT-AUR-1 adds the fiftieth keyless collector:
# Arch User Repository (AUR) package search via the public
# RPC v5 interface (``aur.archlinux.org/rpc/?v=5&type=
# search``; no API key, no account), at the end of this
# module under the same contract.
#
# Verified live at build time (2026-12-22): the search
# answered HTTP 200 keyless in about a second, the ``arg``
# search is honoured server-side (a nonsense query returned
# ``resultcount`` 0; a multi-word query returned the few
# packages whose name or description carries the terms),
# and a very broad query (``linux``) answered HTTP 200
# with an error payload (``type`` ``error``, "Too many
# package results.") instead of a result list.
#
# The contract differences, stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module,
# - the RPC search offers no server-side window, limit or
#   sort, so the window is re-checked client-side on the
#   UTC calendar date of each record's ``LastModified``
#   epoch-seconds timestamp, results are sorted
#   newest-first client-side and capped at ``limit``.
#   The item date is that last-modified date, named as
#   such — it is not a release or first-submission date
#   (``FirstSubmitted`` is never used as the item date),
# - an error payload is not the documented shape (a
#   ``results`` list under ``type`` ``search``), so the
#   parser fails loud on it and ``collect_all`` isolates
#   this source by name; a broad query that trips the
#   server's result cap therefore loses this source for
#   that run, never a guessed parse,
# - the item title is the record's package ``Name`` and
#   the item text is its ``Description`` with whitespace
#   normalised — honestly empty when absent,
# - the item URL is the canonical package page
#   ``https://aur.archlinux.org/packages/<name>``, built
#   only when the record's ``Name`` matches the AUR
#   package-name shape in full and carries no ``..``
#   sequence — no served URL field is ever used,
# - engagement is the record's ``NumVotes`` when it is a
#   non-negative integer, otherwise honestly 0,
# - the record's ``Maintainer`` account field is never
#   read, stored or briefed (the GBIF / iNaturalist
#   never-read precedent: the field exists in the
#   response and is simply never touched),
# - nothing is screened here either — Aegis still
#   screens at the brief door.

AUR_SOURCE = "Arch User Repository"
_AUR_SEARCH = "https://aur.archlinux.org/rpc/"
_AUR_PAGE = "https://aur.archlinux.org/packages/"
_AUR_LIMIT_MAX = 50
_AUR_NAME = re.compile(r"[a-z0-9][a-z0-9@._+-]*")


def aur_search_url(query: str, days: int = 30,
                   reference: date | None = None,
                   limit: int = 50) -> str:
    """The AUR RPC v5 package-search URL. The URL carries
    the whitespace-normalised query as ``arg`` under
    ``v=5&type=search``. The RPC search has no window,
    limit or sort parameters, so ``days``, ``reference``
    and ``limit`` are validated for contract parity and
    applied client-side by ``collect_aur``. No API key is
    ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _AUR_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_AUR_LIMIT_MAX}: {limit!r}")
    params = {"v": "5", "type": "search",
              "arg": " ".join(query.split())}
    return f"{_AUR_SEARCH}?{urllib.parse.urlencode(params)}"


def _aur_modified_date(record):
    """A record's ``LastModified`` epoch-seconds value ->
    its UTC calendar date, or None when the value is
    missing, not an integer, negative, or out of range
    for a calendar date — an undated record cannot be
    windowed honestly."""
    raw = record.get("LastModified")
    if isinstance(raw, bool) or not isinstance(raw, int) or raw < 0:
        return None
    try:
        return datetime.fromtimestamp(raw, tz=timezone.utc).date()
    except (OverflowError, OSError, ValueError):
        return None


def parse_aur_items(text: str) -> list:
    """AUR RPC v5 search response text -> research item
    dicts. Raises ValueError on a response that is not
    the documented shape (a JSON object of ``type``
    ``search`` carrying a ``results`` list) — including
    the server's HTTP-200 error payloads, so a collector
    fails loud, never briefs a guessed parse. The item
    URL is built only from a package ``Name`` matching
    the AUR name shape in full, a record with no usable
    name or no usable ``LastModified`` date is skipped,
    and the record's ``Maintainer`` field is never
    read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"AUR response is not JSON: {e}") from None
    if not isinstance(data, dict) or data.get("type") != "search" \
            or not isinstance(data.get("results"), list):
        raise ValueError("AUR response carries no search results list")
    items = []
    for record in data["results"]:
        if not isinstance(record, dict):
            continue
        name = str(record.get("Name") or "")
        if _AUR_NAME.fullmatch(name) is None or ".." in name:
            continue  # no validated name: no honest link
        stamp = _aur_modified_date(record)
        if stamp is None:
            continue  # no full date: cannot window it honestly
        votes = record.get("NumVotes")
        engagement = votes if isinstance(votes, int) \
            and not isinstance(votes, bool) and votes >= 0 else 0
        items.append({
            "source": AUR_SOURCE,
            "date": stamp.isoformat(),
            "title": name,
            "text": " ".join(str(record.get("Description") or "").split()),
            "url": f"{_AUR_PAGE}{name}",
            "engagement": engagement,
        })
    return items


def collect_aur(query: str, days: int = 30,
                reference: date | None = None,
                limit: int = 50,
                fetcher=None) -> list:
    """Collect AUR packages for ``query``: the RPC search
    has no server-side window, so ``collect_aur`` checks
    the exact ``days`` days up to ``reference``
    (inclusive) client-side on the UTC calendar date in
    each record's ``LastModified``, then sorts
    newest-first client-side (stable, so the server's
    order survives inside a day) and caps at ``limit``.
    ``fetcher`` is injectable for tests; the default
    fetcher is the only code path in this module that
    touches the network, and this collector makes
    exactly one request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _AUR_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_AUR_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = aur_search_url(query, days=days,
                         reference=reference,
                         limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("AUR fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_aur_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]

# --- RESEARCH-COLLECT-GDELT-1: GDELT Doc API news articles ---
#
# RESEARCH-COLLECT-GDELT-1 adds the fifty-first keyless
# collector: GDELT news article search via the public Doc
# API (``api.gdeltproject.org/api/v2/doc/doc``; no key, no
# account), at the end of this module under the same
# contract.
#
# Verified live at build time (2026-12-22): the Doc API was
# boarded as 429-blocked earlier the same day (issue #22) —
# on re-probe a first request answered HTTP 429 with
# GDELT's own "limit requests to one every 5 seconds"
# notice (this network's shared address is a heavy GDELT
# user), and a single spaced request then answered
# HTTP 200 keyless with real articles carrying ``title``,
# ``url`` and ``seendate``. The contract differences,
# stated plainly:
#
# - this collector makes exactly one request per collect,
#   like every other collector in this module — which is
#   also what GDELT's rate notice asks of keyless users.
#   A 429 still fails loud through the fetcher and
#   ``collect_all`` isolates this source by name; a later
#   spaced run can succeed,
# - unlike most collectors here, the Doc API takes an
#   explicit server window: the URL carries
#   ``startdatetime``/``enddatetime`` built from the
#   caller's reference date (the first window day at
#   00:00:00 UTC through the reference day at 23:59:59
#   UTC), ``mode=ArtList``, ``format=json``,
#   ``sort=DateDesc`` and ``maxrecords`` at the shared
#   cap. No server window or sort is trusted:
#   ``collect_gdelt`` re-checks the exact ``days`` days
#   up to ``reference`` (inclusive) client-side on each
#   article's ``seendate`` calendar date and sorts
#   newest-first client-side,
# - the item date is the calendar date of the article's
#   ``seendate`` timestamp (``YYYYMMDDTHHMMSSZ``, when
#   GDELT first saw the article, named as what it is). An
#   article whose ``seendate`` is missing or not in that
#   exact shape is skipped: it cannot be windowed
#   honestly,
# - the item title is the article ``title`` with markup
#   stripped and entities unescaped; an article with no
#   title is skipped. The item text is honestly empty:
#   ArtList carries no snippet field, and no other field
#   is briefed in its place,
# - the item URL is the served ``url`` only when it
#   parses as an http(s) URL with a dotted host — any
#   other shape has no honest link and is skipped. The
#   ``url_mobile``, ``socialimage``, ``domain``,
#   ``language`` and ``sourcecountry`` fields are never
#   read, stored or briefed,
# - engagement is honestly 0: the Doc API returns no
#   engagement metric,
# - a response that is not a JSON object carrying an
#   ``articles`` list (including GDELT's plain-text rate
#   notice served with a 200) fails loud, never a guessed
#   parse,
# - nothing is screened here either — Aegis still
#   screens at the brief door.

GD_SOURCE = "GDELT"
_GDELT_DOC = "https://api.gdeltproject.org/api/v2/doc/doc"
_GDELT_LIMIT_MAX = 50
_GDELT_SEEN = re.compile(r"\d{8}T\d{6}Z")


def gdelt_search_url(query: str, days: int = 30,
                     reference: date | None = None,
                     limit: int = 50) -> str:
    """The GDELT Doc API ArtList URL for ``query``. The
    URL carries the whitespace-normalised query, the
    explicit ``startdatetime``/``enddatetime`` window
    built from ``reference`` (the first window day at
    00:00:00 UTC through the reference day at 23:59:59
    UTC), ``mode=ArtList``, ``format=json``,
    ``sort=DateDesc`` and ``maxrecords`` at the shared
    cap; ``limit`` is the client-side take after the
    window re-check, validated for contract parity
    (1..50, the shared cap). No API key is ever sent."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GDELT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GDELT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    params = {
        "query": " ".join(query.split()),
        "mode": "ArtList",
        "maxrecords": str(_GDELT_LIMIT_MAX),
        "format": "json",
        "sort": "DateDesc",
        "startdatetime": start.strftime("%Y%m%d") + "000000",
        "enddatetime": reference.strftime("%Y%m%d") + "235959",
    }
    return f"{_GDELT_DOC}?{urllib.parse.urlencode(params)}"


def _gdelt_seen_date(article):
    """An article's ``seendate`` value -> its calendar
    date, or None when the value is missing or not in
    the served ``YYYYMMDDTHHMMSSZ`` shape — an undated
    article cannot be windowed honestly."""
    raw = article.get("seendate")
    if not isinstance(raw, str) or _GDELT_SEEN.fullmatch(raw) is None:
        return None
    try:
        return datetime.strptime(raw, "%Y%m%dT%H%M%SZ").date()
    except ValueError:
        return None


def parse_gdelt_items(text: str) -> list:
    """GDELT Doc API response text -> research item
    dicts. Raises ValueError on a response that is not a
    JSON object carrying an ``articles`` list — a
    collector must fail loud, never brief a guessed
    parse. An article with no usable title, no
    ``seendate`` in the served shape, or no http(s)
    ``url`` with a dotted host is skipped, and the
    response's ``url_mobile``, ``socialimage``,
    ``domain``, ``language`` and ``sourcecountry``
    fields are never read."""
    try:
        data = json.loads(text)
    except json.JSONDecodeError as e:
        raise ValueError(f"GDELT response is not JSON: {e}") from None
    if not isinstance(data, dict) \
            or not isinstance(data.get("articles"), list):
        raise ValueError("GDELT response carries no articles list")
    items = []
    for article in data["articles"]:
        if not isinstance(article, dict):
            continue
        title = " ".join(html.unescape(
            re.sub(r"<[^>]+>", " ",
                   str(article.get("title") or ""))).split())
        if not title:
            continue  # no title: no story, no honest link
        stamp = _gdelt_seen_date(article)
        if stamp is None:
            continue  # no full date: cannot window it honestly
        url = " ".join(str(article.get("url") or "").split())
        parts = urllib.parse.urlparse(url)
        if parts.scheme not in ("http", "https") \
                or "." not in parts.netloc:
            continue  # not an article link: no honest link
        items.append({
            "source": GD_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": "",
            "url": url,
            "engagement": 0,
        })
    return items


def collect_gdelt(query: str, days: int = 30,
                  reference: date | None = None,
                  limit: int = 50,
                  fetcher=None) -> list:
    """Collect GDELT news articles for ``query``: the
    Doc API is asked for the explicit window, and
    ``collect_gdelt`` re-checks the exact ``days`` days
    up to ``reference`` (inclusive) client-side on each
    article's ``seendate`` date, sorts newest-first
    client-side and caps at ``limit``. ``fetcher`` is
    injectable for tests; the default fetcher is the
    only code path in this module that touches the
    network, and this collector makes exactly one
    request per collect."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > _GDELT_LIMIT_MAX:
        raise ValueError(
            f"research limit must be 1..{_GDELT_LIMIT_MAX}: {limit!r}")
    if reference is None:
        reference = date.today()
    url = gdelt_search_url(query, days=days,
                           reference=reference,
                           limit=limit)
    text = (fetcher or _urllib_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GDELT fetcher returned no text")
    from datetime import timedelta
    start = reference - timedelta(days=days - 1)
    in_window = [item for item in parse_gdelt_items(text)
                 if start <= date.fromisoformat(item["date"]) <= reference]
    in_window.sort(key=lambda item: item["date"], reverse=True)
    return in_window[:limit]


# --- RESEARCH-COLLECT-ALL-1: every keyless collector, one brief ---
#
# The research spec asks for one brief across the public sources,
# not fifty-one separate runs. ``collect_all`` runs each collector
# above once for the same query and window, with the differences
# stated plainly:
#
# - failure is isolated per source: a network error (OSError) or
#   a malformed response (ValueError) from one source is recorded
#   by source NAME only and the other sources' items still brief,
# - if every source fails, the collection raises ValueError
#   naming the failed sources — and nothing else: raw fetch error
#   text can embed the request URL, whose query is user-supplied
#   text that does not belong in an error line,
# - the shared limit is capped at 50 because that is the tightest
#   per-collector bound above (Polymarket's per-type page size),
# - nothing is screened here either — Aegis still screens at the
#   brief door, so a hostile item from any source cannot ride in.

ALL_KEYS = ("hn", "github", "polymarket", "arxiv", "crossref",
            "europepmc", "stackoverflow", "plos", "hal", "openaire",
            "huggingface", "zenodo", "doaj", "internetarchive",
            "datacite", "gitlab", "inspire", "clinicaltrials",
            "federalregister", "dryad", "applepodcasts",
            "spaceflightnews", "nasaimages", "crates", "npm", "maven",
            "wikipedia", "ntrs", "dataverse", "edgar", "govuk",
            "wordpress", "mixcloud", "googlenews", "peertube", "hex", "nvd",
            "dailymotion", "tvmaze", "musicbrainz", "openalex", "lemmy",
            "metacpan", "openlibrary", "gbif", "ghsa", "usgs",
            "dailymed", "inaturalist", "aur", "gdelt")

_COLLECTORS = {
    "hn": (HN_SOURCE, collect_hn),
    "github": (GH_SOURCE, collect_github),
    "polymarket": (PM_SOURCE, collect_polymarket),
    "arxiv": (AX_SOURCE, collect_arxiv),
    "crossref": (CR_SOURCE, collect_crossref),
    "europepmc": (EP_SOURCE, collect_europepmc),
    "stackoverflow": (SO_SOURCE, collect_stackoverflow),
    "plos": (PL_SOURCE, collect_plos),
    "hal": (HA_SOURCE, collect_hal),
    "openaire": (OA_SOURCE, collect_openaire),
    "huggingface": (HF_SOURCE, collect_huggingface),
    "zenodo": (ZN_SOURCE, collect_zenodo),
    "doaj": (DJ_SOURCE, collect_doaj),
    "internetarchive": (IA_SOURCE, collect_internetarchive),
    "datacite": (DC_SOURCE, collect_datacite),
    "gitlab": (GL_SOURCE, collect_gitlab),
    "inspire": (IN_SOURCE, collect_inspire),
    "clinicaltrials": (CT_SOURCE, collect_clinicaltrials),
    "federalregister": (FR_SOURCE, collect_federalregister),
    "dryad": (DR_SOURCE, collect_dryad),
    "applepodcasts": (AP_SOURCE, collect_applepodcasts),
    "spaceflightnews": (SF_SOURCE, collect_spaceflightnews),
    "nasaimages": (NI_SOURCE, collect_nasaimages),
    "crates": (CIO_SOURCE, collect_crates),
    "npm": (NPM_SOURCE, collect_npm),
    "maven": (MVN_SOURCE, collect_maven),
    "wikipedia": (WP_SOURCE, collect_wikipedia),
    "ntrs": (NTRS_SOURCE, collect_ntrs),
    "dataverse": (DV_SOURCE, collect_dataverse),
    "edgar": (ED_SOURCE, collect_edgar),
    "govuk": (GOV_SOURCE, collect_govuk),
    "wordpress": (WPP_SOURCE, collect_wordpress),
    "mixcloud": (MX_SOURCE, collect_mixcloud),
    "googlenews": (GN_SOURCE, collect_googlenews),
    "peertube": (PT_SOURCE, collect_peertube),
    "hex": (HEX_SOURCE, collect_hex),
    "nvd": (NV_SOURCE, collect_nvd),
    "dailymotion": (DM_SOURCE, collect_dailymotion),
    "tvmaze": (TV_SOURCE, collect_tvmaze),
    "musicbrainz": (MB_SOURCE, collect_musicbrainz),
    "openalex": (OAX_SOURCE, collect_openalex),
    "lemmy": (LM_SOURCE, collect_lemmy),
    "metacpan": (MC_SOURCE, collect_metacpan),
    "openlibrary": (OL_SOURCE, collect_openlibrary),
    "gbif": (GB_SOURCE, collect_gbif),
    "ghsa": (GHA_SOURCE, collect_ghsa),
    "usgs": (UG_SOURCE, collect_usgs),
    "dailymed": (DMD_SOURCE, collect_dailymed),
    "inaturalist": (INAT_SOURCE, collect_inaturalist),
    "aur": (AUR_SOURCE, collect_aur),
    "gdelt": (GD_SOURCE, collect_gdelt),
}


def collect_all(query: str, days: int = 30,
                reference: date | None = None, limit: int = 50,
                fetchers: dict | None = None) -> tuple:
    """Collect items for ``query`` from every keyless collector.

    Returns ``(items, failed)``: the combined item list and the
    display names of the sources that failed, in collector order.
    ``fetchers`` optionally maps a collector key (see
    ``ALL_KEYS``) to that collector's injectable fetcher, for
    tests; a key absent from the dict uses the default network
    fetcher. Raises ValueError on bad arguments, on an unknown
    fetcher key, or when every source failed."""
    if not isinstance(query, str) or not query.strip():
        raise ValueError("research query must not be empty")
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if limit <= 0 or limit > 50:
        raise ValueError(f"research limit must be 1..50: {limit!r}")
    fetchers = fetchers or {}
    unknown = sorted(set(fetchers) - set(ALL_KEYS))
    if unknown:
        raise ValueError(f"unknown collector key(s): {unknown}")
    if reference is None:
        reference = date.today()
    items, failed = [], []
    for key in ALL_KEYS:
        name, collect = _COLLECTORS[key]
        try:
            items.extend(collect(query, days=days, reference=reference,
                                 limit=limit,
                                 fetcher=fetchers.get(key)))
        except (OSError, ValueError):
            failed.append(name)
    if len(failed) == len(ALL_KEYS):
        raise ValueError(
            "all research collectors failed: " + ", ".join(failed))
    return items, failed
