# ATHENA-WORLD-1 — God's-Eye Globe View

Athena's World view, a living 3D globe beside the Obelisk, follows the
open-source God's Eye View project and shares its CesiumJS engine:

- Upstream: https://github.com/bilawalsidhu/gods-eye-view
- License: **MIT** (CesiumJS-based). Reuse, fork, or vendoring must
  retain the upstream MIT license text and copyright notices, per
  that license. See `THIRD_PARTY_NOTICES.md`.

## Athena's twist on top

- Athena's Greek-goddess theme and presence; home stays the close-up
  portrait — the globe is a tool view, not the home.
- **Aegis gating:** every layer, feed, and fly-to passes Aegis
  screening like every other Athena surface.
- **Kokoro briefing:** news and layer summaries are spoken by
  Athena (Kokoro-only, post-Aegis text only) with fly-to.
- **Glimmer brain:** the PC edition's Muse Glimmer 1.5 30B answers
  questions about what the globe shows (see
  `docs/ATHENA_JARVIS_MODE.md`).
- Layers (flights, satellites, ships, quakes, fires, cameras) are
  added one at a time, each with its data source named and modeled
  data labeled as modeled. No named-person search, no facial
  recognition.

## Last 30 days research (ATHENA-RESEARCH-1)

Athena's World briefing is fed by a **Last30Days-style research
capability**, built on the open-source **last30days-skill** project
— https://github.com/mvanhorn/last30days-skill, MIT License — an
agent skill that researches a topic across Reddit, X, YouTube,
TikTok, Hacker News, Polymarket and 15+ sources, scoring by real
engagement (upvotes/likes/views/market odds) and synthesising one
brief. Same build-on treatment as God's Eye View above: MIT license
and notices retained, entry in `THIRD_PARTY_NOTICES.md`, no
vendored code without a clean, license-compliant vendor.

- When asked what's been happening on a topic, Athena researches
  **the last 30 days** across those public sources and synthesises
  what she finds into one brief.
- **Keyless first:** the zero-config sources (Hacker News,
  Polymarket, GitHub) must work out of the box. Reddit was named
  here originally, but verified live on 2026-12-21 it no longer
  offers any keyless route (issue #11), so Reddit belongs to the
  owner-key class below. Any other source unlocks only with the
  **owner's own keys/sessions, read from the environment only —
  never committed to this repo**, matching Athena's no-secrets
  rule.
- In World view she **flies the globe to the stories** as she briefs
  them — Kokoro voice, post-Aegis text only.
- All research output passes **Aegis** before it renders or speaks.
  Every briefed item shows its **sources and dates** and its
  **engagement scores**; modeled or unverified claims are labelled
  honestly as such, never presented as confirmed fact.

## Status

World view: built into the app (`apps/athena-aegis/ui/world-*.mjs`,
`src-tauri/src/world_feeds.rs`). Ask Athena "what's going on in the
world?" and she opens the globe, reads the live feeds, flies to each
event and tells the owner about it, then leaves the same briefing in
the chat with its sources.

- **Every sentence comes from a feed.** The briefing is assembled from
  the feeds' own facts with source and age. No model writes it, so it
  works before the model has loaded.
- **Owner's permission first.** Nothing is contacted until the owner
  allows the listed sources once. Fetch a web page set to Deny in tool
  permissions always wins.
- **Fixed sources.** The page can ask only for a feed id; the native
  side holds the addresses. No key or account is used. "Aircraft in
  view" sends the centre of the view rounded to a whole degree.
- **Aegis** screens every feed line. A flagged line is dropped and
  counted on screen.
- **Layers:** world news, disaster alerts, earthquakes, fires, storms
  and volcanoes, space stations, aurora, Starlink, military aircraft,
  aircraft in view, GPS trouble, exploited software flaws. Replay
  covers the past seven days for anything that has a past; live
  snapshots are hidden there.
- **Click anywhere.** A click, "fly to Tokyo" or typed coordinates open a
  card for that place: country, local time, weather, population, a short
  Wikipedia background, nearby articles, aircraft around it, headlines and
  recent events. The country lights up and Athena tells the owner about it.
  The country comes from the bundled map. Weather and place search come from
  Open-Meteo, background from Wikipedia. A lookup sends only the clicked
  point or the typed name. A source that does not answer is named.
- **Close-ups.** Satellite pictures at 10 metres a pixel load as the camera
  goes low: Sentinel-2 cloudless 2016 by EOX, the one year under CC BY 4.0.
  They are not live, and the layer says so. The native side fetches each
  tile by number, so the page still has no network of its own.
- **Follow and ride.** "Follow the space station", "follow a plane" or the
  buttons on a card put the camera behind a satellite or aircraft, or on
  board it. Satellites are computed from their orbits. An aircraft is
  carried forward from its last report along its heading, the card says so,
  and after two minutes without a report the ride ends.
- **Night vision and thermal looks** recolour the picture's brightness. They
  measure nothing, and the thermal one says so.
- **Living wind.** "Show the wind", "show the jet stream" or "where is the
  strongest wind?" The numbers are NOAA's GFS forecast (public domain, no
  key), read from its open archive: the native side finds the newest run,
  reads its index and asks only for the two wind fields it needs. The page
  unpacks them and draws drifting trails. Speed on screen shows direction
  and relative strength, not true speed, and the layer says so. With motion
  off the streams stand still. Storms NASA tracks carry their names, and
  their paths when it gives more than one position.
- **"Any earthquakes near Tokyo today?"** counts the USGS list within 500 km,
  or inside a country's borders.
- **The owner steers the briefing** with Back, Pause and Next.
- **Honest placement.** A headline is placed at the centre of the first
  country it names, and the card says so. One that names no country is
  listed without a place. GPS trouble says jamming is one possible
  cause, not proof. Satellite positions are computed from published
  orbits.
- **She drives it herself.** In a chat, the model can call
  `show_on_globe` with a few words: a place, earthquakes near a place, a
  country's news, world news or the space station. World opens, shows it
  and hands back the screened facts for her answer. It runs without asking
  only when the owner has allowed World's sources and every word is the
  owner's own or a plain globe word. Anything else is shown for approval.
- **Not built:** ships, cameras, submarine cables and radiation.

Third-party code and licences are in `THIRD_PARTY_NOTICES.md`.

Research: the brief foundation exists (RESEARCH-BRIEF-1,
`athena/research.py`, `python -m athena research`): collected
items in JSON/JSONL are windowed to the last 30 days against an
explicit reference date, Aegis-screened at the door, de-duplicated,
ranked by engagement and recency, and briefed with source, date
and engagement on every line, each labelled unverified. The first
live collector also exists (RESEARCH-COLLECT-HN-1,
`athena/research_collect.py`, `python -m athena research-collect
hn <query>`): Hacker News via the keyless Algolia search API,
windowed server-side and re-checked by the brief; collected items
can be saved with `--out` and re-briefed offline. The second live
collector also exists (RESEARCH-COLLECT-GITHUB-1,
`python -m athena research-collect github <query>`): GitHub
repository search, keyless, windowed server-side by a `pushed:>=`
qualifier (repositories active in the window), engagement = stars.
The third live collector also exists
(RESEARCH-COLLECT-POLYMARKET-1, `python -m athena
research-collect polymarket <query>`): Polymarket event search
via the keyless Gamma public-search endpoint, one item per
market (event fallback when an event holds no markets, current
odds appended to the text), engagement = traded volume; that
endpoint offers no
date-window parameter, so the collector windows client-side
against the caller's reference date and the brief re-checks
the window. The fourth live collector also exists
(RESEARCH-COLLECT-ARXIV-1, `python -m athena
research-collect arxiv <query>`): arXiv paper search via the
keyless export API, which answers Atom XML only (parsed with
the standard library, fail-loud on any other shape), windowed
server-side by a `submittedDate` range and re-checked
client-side; the feed carries no engagement metric, so
engagement is honestly 0 and the brief's recency ranking
orders the papers. The fifth live collector also exists
(RESEARCH-COLLECT-CROSSREF-1, `python -m athena
research-collect crossref <query>`): Crossref work search via
the keyless REST API (publicly available with no login or
token required), windowed server-side by a from/until
publication-date filter and re-checked client-side;
engagement = the citation count Crossref itself returns
(`is-referenced-by-count`), the item text is the abstract when
Crossref carries one (JATS markup stripped, honestly empty
when it carries none), and partial `date-parts` dates resolve
to the first day of their period. Crossref's polite pool asks
for a contact email; this collector deliberately sends none —
no personal information belongs in these requests — and uses
the anonymous public pool. The sixth live collector also
exists (RESEARCH-COLLECT-EUROPEPMC-1, `python -m athena
research-collect europepmc <query>`): Europe PMC article
search via the keyless REST API, one request per collect,
windowed server-side by a `FIRST_PDATE` range and re-checked
client-side; the item date is `firstPublicationDate`,
engagement = the citation count Europe PMC itself returns
(`citedByCount`), the item text is the abstract when the
record carries one (markup stripped, honestly empty when it
carries none), and the item URL is the DOI link when present,
else the Europe PMC article page. The seventh live collector
also exists (RESEARCH-COLLECT-STACKOVERFLOW-1, `python -m
athena research-collect stackoverflow <query>`): Stack
Overflow question search via the keyless Stack Exchange API,
one request per collect, windowed server-side by epoch
`fromdate`/`todate` bounds on creation date and re-checked
client-side; the item date is `creation_date` read as UTC,
engagement = the question score the API itself returns (a
negative or invalid score is honestly 0), titles arrive
HTML-escaped and are unescaped, the default response carries
no question body so the item text is honestly empty, and the
item URL is the returned link, else the canonical question
page. The eighth live collector also exists
(RESEARCH-COLLECT-PLOS-1, `python -m athena
research-collect plos <query>`): PLOS article search via the
keyless search API, one request per collect, windowed
server-side by a `publication_date` range filter and
re-checked client-side; the item date is `publication_date`,
the item text is the abstract when the doc carries one
(honestly empty when it carries none), the item URL is the
DOI link built from the returned id, and engagement is
honestly 0 because the search response carries no citation
or engagement metric. OpenAlex was probed first for this
slot and dropped: it answered HTTP 429 on both attempts on
2026-12-21. The ninth live collector also exists
(RESEARCH-COLLECT-HAL-1, `python -m athena research-collect
hal <query>`): HAL open-archive search via the keyless search
API, one request per collect, windowed server-side by a
`producedDate_tdate` range filter and re-checked client-side;
the item date is `producedDate_s`, the item text is the
abstract when the doc carries one (honestly empty when it
carries none), the item URL is the returned HAL page, else
the DOI link built from the returned DOI, and engagement is
honestly 0 because the search response carries no citation
or engagement metric. OpenAlex and Semantic Scholar were
re-probed first for this slot and dropped again: both
answered HTTP 429 on 2026-12-21. The tenth live collector
also exists (RESEARCH-COLLECT-OPENAIRE-1, `python -m athena
research-collect openaire <query>`): OpenAIRE publication
search via the keyless search API, one request per collect,
windowed server-side by `fromDateAccepted`/`toDateAccepted`
bounds and re-checked client-side; the item date is
`dateofacceptance`, the item text is the description when
the record carries one (honestly empty when it carries
none), the item URL is the DOI link built from a doi-class
pid (honestly empty when the record carries none), and
engagement is the `citationCount` measure the response
itself returns. OpenAIRE's response is deeply nested
$-wrapped OAF JSON, so its parser unwraps exactly the
fields it briefs and fails loud on anything else; the
documented zero-result shape (`results` null) parses as an
empty list. OpenAlex and Semantic Scholar were re-probed
first for this slot and dropped again (both HTTP 429 on
2026-12-21); DOAJ was dropped for this slot because its
bibjson year/month is issue publication with no honest
exact date to window on, and DBLP answered with a bot
check. The eleventh live collector also exists
(RESEARCH-COLLECT-HF-1, `python -m athena
research-collect huggingface <query>`): Hugging Face Hub
model search via the keyless Hub API, one request per
collect; the API offers no date-window parameter, so the
search is sorted newest-first by `createdAt` and the window
is re-checked client-side (the Polymarket precedent); the
item date is `createdAt`, the model's first-publication
date on the Hub; the item title is the model id and the
item URL is its Hub page; the list response carries no
model description, so the item text is honestly empty; a
model marked private is skipped; and engagement is the
`likes` count the response itself returns. OpenAlex and
Semantic Scholar were re-probed first for this slot and
dropped again (both HTTP 429 on 2026-12-21); GDELT
answered 200 but in 15.99s, over the shared fetcher's
timeout, so issue #22's revisit bar is still unmet; and
dev.to's articles endpoint ignores its search parameter
entirely (identical results for different queries), so it
cannot search honestly. The twelfth live collector also
exists (RESEARCH-COLLECT-ZENODO-1, `python -m athena
research-collect zenodo <query>`): Zenodo record search via
the keyless records API, one request per collect; Zenodo's
server-side publication_date range query timed out when
probed on 2026-12-21, so no server window is trusted and
the window is re-checked client-side on
`publication_date` (the Hugging Face / Polymarket
precedent); the item date is `publication_date`, the item
title is the record title, the item text is the record
description with its HTML markup stripped (honestly empty
when a record carries none), the item URL is the record's
DOI URL else its Zenodo record page, and engagement is
honestly 0 because the records response carries no
citation or engagement metric. Zenodo caps anonymous page
size at 25 (a larger size is a 400, verified live), so a
larger requested limit is served at that cap. OpenAlex and Semantic
Scholar were re-probed first for this slot and dropped
again (both HTTP 429 on 2026-12-21). The thirteenth live
collector also exists (RESEARCH-COLLECT-DOAJ-1, `python -m
athena research-collect doaj <query>`): DOAJ (Directory of
Open Access Journals) article search via the keyless search
API, one request per collect; the window is applied
server-side with a `created_date` range query and re-checked
client-side (the Europe PMC precedent); the item date is the
record's `created_date` — the day the article entered the
DOAJ index, named as what it is — because the bibjson
publication year/month is issue-level and too coarse to
window honestly (it is why DOAJ was passed over for an
earlier slot, before the `created_date` route was verified
live on 2026-12-21); the item title is the bibjson title,
the item text is the bibjson abstract with any HTML markup
stripped (honestly empty when a record carries none), the
item URL is the record's fulltext link else the DOI link
built from its DOI identifier else its DOAJ article page,
and engagement is honestly 0 because the search response
carries no citation or engagement metric. DOAJ silently
clamps pageSize at 50 (a larger pageSize is served as 50,
verified live), so a larger requested limit is refused
rather than pretended. The fourteenth live collector also
exists (RESEARCH-COLLECT-IA-1, `python -m athena
research-collect internetarchive <query>`): Internet Archive
item search via the keyless advanced-search API, one request
per collect; the window is applied server-side with a
`publicdate` range and re-checked client-side (the Europe
PMC precedent); the item date is the record's `publicdate` —
the day the item became public on archive.org, named as
what it is — because the item's own `date` field is
item-supplied and often coarse (a bare year); the query is
escaped as plain search terms so it cannot inject its own
fielded or range clauses; the item title is the item title
(the first, when several are carried), the item text is the
item description with any HTML markup stripped (honestly
empty when an item carries none), the item URL is the
item's archive.org details page built from its identifier
(an item with no identifier is skipped, because it has no
honest link), and engagement is the `downloads` count the
response itself returns. Rows above 50 answered slowly in
live probing (rows=100 took 12.2s against the shared
fetcher's 15s timeout, verified live on 2026-12-21), so a
larger requested limit is refused rather than risk a
timeout on every live collect. OpenAlex and Semantic
Scholar were re-probed first for this slot and dropped
again (both HTTP 429 on 2026-12-21); DataCite answered 200
but slowly (9.4s) and largely overlaps the Zenodo/Crossref
coverage. The fifteenth live collector also exists
(RESEARCH-COLLECT-DATACITE-1, `python -m athena
research-collect datacite <query>`): DataCite DOI metadata
search via the keyless REST API, one request per collect;
the window is applied server-side with a `registered` range
in the query and re-checked client-side (the Europe PMC
precedent); the item date is the record's `registered`
timestamp — the exact moment the DOI record was registered
with DataCite, named as what it is — because the record's
own `publicationYear` is item-supplied, often a bare year
and sometimes a future one; the query is escaped as plain
search terms so it cannot inject its own fielded or range
clauses; results are sorted newest-registration first so a
full page is the freshest slice of the window; the item
title is the first non-empty title the record carries, the
item text is the record's Abstract description when one is
carried, else its first description, with any HTML markup
stripped (honestly empty when a record carries none), the
item URL is the DOI resolver link built from the record's
DOI (a record with no DOI is skipped, because it has no
honest link), and engagement is the `citationCount` the
response itself returns. DataCite was dropped for the
fourteenth slot as slow and overlapping; re-probed for
this slot it answered 200 in 1.8–8.4s with the registered
range honoured server-side (verified live on 2026-12-21),
and the overlap is only the Zenodo-registered share —
DataCite also covers institutional and publisher DOI
registries Zenodo and Crossref do not, and the brief
deduplicates. dblp was probed first for this slot and
dropped: it answered HTTP 202 with a bot-check page. Open
Library was dropped: it exposes only a first-publication
year, no exact date to window on honestly. The sixteenth
live collector also exists (RESEARCH-COLLECT-GITLAB-1,
`python -m athena research-collect gitlab <query>`):
GitLab public project search via the keyless projects API,
one request per collect; the window is applied server-side
with `updated_after` / `updated_before` bounds and
re-checked client-side (the Europe PMC precedent); the
item date is the project's `last_activity_at` — the
project's own last-activity timestamp, named as what it
is — because the list response carries no `updated_at`
field and the project's `created_at` is not its activity
date (verified live on 2026-12-21: a project created in
2020 with activity that same day, and a January-2025
window returning only projects active in it); results are
sorted most-recently-updated first so a full page is the
freshest slice of the window; the item title is the
project's name with namespace, the item text is the
project description (honestly empty when a project
carries none), the item URL is the project's web URL (a
project with no web URL is skipped, because it has no
honest link), only public projects are briefed, and
engagement is the `star_count` the response itself
returns. GitLab's anonymous search rate-limits rapid
repeated requests (one HTTP 429 observed live after
several probes in quick succession on 2026-12-21); a
single collect is one request, and the combined collector
isolates a failed source by name. Bluesky public search
was probed first for this slot and dropped (HTTP 403),
Codeberg answered 429, Bitbucket's public repository
route answered 404, OSF preprint search did not return
honestly query-ranked results, and OpenAlex and Semantic
Scholar were re-probed first for this slot and dropped
again (both HTTP 429 on 2026-12-21). The seventeenth
live collector also exists (RESEARCH-COLLECT-INSPIRE-1,
`python -m athena research-collect inspire <query>`):
INSPIRE-HEP literature search via the keyless literature
API, one request per collect; INSPIRE offers no
server-side date-window parameter this collector can
trust, so the window is applied client-side on the
record's `earliest_date` — the record's own earliest
publication date, named as what it is (the Polymarket /
Hugging Face / Zenodo precedent; the brief re-checks the
window anyway); a record whose `earliest_date` is not a
full date is skipped, because year-only dates occur in
this index and cannot be windowed honestly (verified
live on 2026-12-21), and a record carrying a future
`earliest_date` (a journal issue dated ahead) simply
falls outside the window; results are sorted freshest
first so a full page is the freshest slice; the item
title is the record's first title, the item text is its
first abstract (honestly empty when a record carries
none), the item URL is the record's literature page
built from its `control_number` (a record with no
control number is skipped, because it has no honest
link; the page was verified live to resolve on
2026-12-21), and engagement is the `citation_count` the
response itself returns. DBLP was re-probed first for
this slot and dropped again (bot-check page), OpenAlex
answered 429 again, PubMed's E-utilities need two
requests per collect (its search returns only IDs),
ERIC exposes only a publication year, and the World
Bank Documents API v3 answered 404 (all 2026-12-21).
The eighteenth live collector also exists
(RESEARCH-COLLECT-CT-1, `python -m athena research-collect
clinicaltrials <query>`): ClinicalTrials.gov study records
via the keyless API v2, one request per collect; the
window rides server-side in an advanced filter this
collector assembles from validated dates only (never from
user text) on the record's `lastUpdatePostDate` — the date
the registry record was last updated, named as what it
is — and is re-checked client-side (verified live on
2026-12-21: a current window and a January-2025 window
each returned only studies last updated inside it); the
live API rejects the documented `sortBy` parameter
(HTTP 400), so no sort is requested or claimed and a page
is the registry's own relevance order; a record whose
date is not a full date is skipped, because it cannot be
windowed honestly; the item title is the record's brief
title (falling back to its official title), the item text
is its brief summary (honestly empty when a record
carries none), the item URL is the record's study page
built from its NCT number (a record with no NCT number
is skipped, because it has no honest link; the page was
verified live to resolve on 2026-12-21), and engagement
is honestly 0, because the registry returns no engagement
signal. Dropped for this slot after live probes on
2026-12-21: DBLP (bot-check page, HTTP 202), the Library
of Congress search API (no answer in 20s), Papers With
Code (HTTP 302 away), CORE (empty body behind a
redirect), the data.gov CKAN API (HTTP 404), the USGS
Publications Warehouse (blocked), ERIC and Open Library
(publication year / fuzzy dates only), and the World Bank
WDS API (one term matched 175,008 documents and a
date-sorted page held zero in-window items).
The nineteenth live collector also exists
(RESEARCH-COLLECT-FR-1, `python -m athena research-collect
federalregister <query>`): Federal Register documents via
the keyless documents API, one request per collect; the
window rides server-side as publication-date bounds this
collector assembles from validated dates only (never from
user text) and is re-checked client-side (verified live on
2026-12-21: a current window and a January-2025 window
each returned only documents published inside it);
`order=newest` is requested, so a page is the freshest
slice; a document whose date is not a full date is
skipped, because it cannot be windowed honestly; the item
title is the document's title, the item text is its
abstract (honestly empty when a document carries none),
the item URL is the document's own page (a document with
no URL is skipped, because it has no honest link; a
returned page was verified live to resolve on 2026-12-21),
and engagement is honestly 0, because the register returns
no engagement signal. PubMed's E-utilities were also
probed for this slot and not used: its search returns only
IDs, so an honest collect needs two requests, breaking the
one-request-per-collect contract the other collectors keep.
The twentieth live collector also exists
(RESEARCH-COLLECT-DRYAD-1, `python -m athena research-collect
dryad <query>`): Dryad datasets via the keyless search API,
one request per collect; the API offers no server-side date
window and no sort parameter this collector can trust (sort
probes were ignored live on 2026-12-21), so the window is
re-checked client-side on each dataset's publicationDate
and a collect briefs only in-window datasets among the
returned relevance page; a dataset whose date is not a full
date is skipped, because it cannot be windowed honestly;
the item title is the dataset's title, the item text is its
abstract with HTML markup stripped (honestly empty when a
dataset carries none), the item URL is the DOI resolver
link built from the dataset's identifier (a dataset with
no DOI-shaped identifier is skipped, because it has no
honest link), and engagement is the citation count the
response itself returns. The response's authors field
carries author emails and is deliberately never read,
stored or briefed.
The twenty-first live collector also exists
(RESEARCH-COLLECT-APPLEPODCASTS-1, `python -m athena
research-collect applepodcasts <query>`): Apple Podcasts
episodes via the keyless iTunes Search API
(entity=podcastEpisode), one request per collect; the API
offers no sort parameter, so no sort is claimed — a page
is the service's own relevance order and the window is
re-checked client-side on each episode's releaseDate
(verified live on 2026-12-21: HTTP 200 keyless, and
limit=200 was served); an episode whose date is missing
or not a full date is skipped, because it cannot be
windowed honestly; the item title is the episode's
trackName, the item text is its description (honestly
empty when an episode carries none), the item URL is the
episode's own trackViewUrl page (an episode with no such
page is skipped, because it has no honest link; a
returned page was verified live to resolve on
2026-12-21), and engagement is honestly 0, because the
response returns no engagement metric. Structured fields
that can carry feed or personal data (feedUrl,
episodeUrl, artist and artwork fields) are deliberately
never read, stored or briefed.
The twenty-second live collector also exists
(RESEARCH-COLLECT-SPACEFLIGHTNEWS-1, `python -m athena
research-collect spaceflightnews <query>`): Spaceflight
News articles via the keyless Spaceflight News API, one
request per collect; the window rides in the request as
published_at_gte assembled from the validated window start
only and is re-checked client-side on each article's
published_at (verified live on 2026-12-21: HTTP 200
keyless, the 30-day window returned only in-window items,
and ordering=-published_at was honoured with the page
strictly newest-first); an article whose date is missing
or not a full date is skipped, because it cannot be
windowed honestly; the item title is the article's title,
the item text is its summary (honestly empty when an
article carries none), the item URL is the article's own
url page (an article whose URL is not https is skipped,
because it has no honest link; a returned article URL was
verified live to resolve on 2026-12-21), and engagement
is honestly 0, because the response returns no engagement
metric. The response's authors, image_url and featured
fields are deliberately never read, stored or briefed.
The twenty-third live collector also exists
(RESEARCH-COLLECT-NASAIMAGES-1, `python -m athena
research-collect nasaimages <query>`): NASA Images library
items via the keyless NASA Images API, one request per
collect; the window rides in the request only as
year_start / year_end at year granularity and is
re-checked client-side against the exact window on each
item's date_created (verified live on 2026-12-21: HTTP 200
keyless, and the year filters honoured server-side only at
year granularity); the default ordering is relevance, not
date, so in-window items are sorted newest-first
client-side and capped at the limit, and no second page
is fetched to hide that a narrow window over one
relevance page can honestly yield few items; an item
whose date is missing or not a full date, or with no data
record at all, is skipped, because it cannot be windowed
honestly; the item title is the item's title, the item
text is its description (honestly empty when an item
carries none), the item URL is the human detail page
https://images.nasa.gov/details/<nasa_id> with the
nasa_id URL-quoted (an item with no nasa_id is skipped,
because it has no honest link; a detail page was verified
live to resolve on 2026-12-21), and engagement is
honestly 0, because the response returns no engagement
metric. The response's links image renditions,
description_508, and photographer / location fields are
deliberately never read, stored or briefed.
The twenty-fourth live collector also exists
(RESEARCH-COLLECT-CRATES-1, `python -m athena
research-collect crates <query>`): crates.io crates via
the keyless crates.io API, one request per collect
(verified live on 2026-12-21: HTTP 200 keyless in about a
second, well inside the shared fetcher timeout; the
shared fetcher's User-Agent is all the API policy asks of
anonymous clients); the API offers no date-window
parameter, so the request carries the server-side
recent-updates sort and the exact window is re-checked
client-side against each crate's updated_at — the
crate's most recent update (a new version or a metadata
change), named as what it is; per_page is fixed at 100,
the API's verified cap (a larger page size is HTTP 400,
verified live), and no second page is fetched, so a
narrow window over the freshest slice can honestly yield
few items; an item whose updated_at is missing or not a
full date is skipped, because it cannot be windowed
honestly; the item title is the crate name, the item text
is its description (honestly empty when a crate carries
none), the item URL is the human detail page
https://crates.io/crates/<name> built only from a name
matching the crates.io naming rule (an item whose name
fails the rule is skipped, because it has no honest link;
the response's homepage / repository / documentation
fields are never used as the link and are never read),
and engagement is the downloads count the response
itself returns. GDELT was re-probed first for this slot
and answered HTTP 429 again (issue #22's revisit bar
still unmet), and openFDA was probed and dropped (its
drug-event search answered 404 no-matches for a plain
date-range query).
The twenty-fifth live collector also exists
(RESEARCH-COLLECT-NPM-1, `python -m athena
research-collect npm <query>`): npm packages via the
keyless npm registry search API, one request per collect
(verified live on 2026-12-21: HTTP 200 keyless in about a
second, and an empty-match query returns an empty list);
the API offers no date-window or date-sort parameter, so
results arrive in relevance order and the exact window
is re-checked client-side against each package's date —
the latest version's publish moment, named as what it
is — with the in-window items sorted newest-first
client-side; size is fixed at 250 (a larger value is
silently clamped to 250, verified live), and no second
page is fetched, so a narrow window over one relevance
page can honestly yield few items; an item whose date
is missing or not a full date is skipped, because it
cannot be windowed honestly; the item title is the
package name, the item text is its description (honestly
empty when a package carries none), the item URL is the
human detail page https://www.npmjs.com/package/<name>
built only from a name matching the npm naming rule (an
unscoped lowercase name, or a scoped @scope/name; an
item whose name fails the rule is skipped, because it
has no honest link), and engagement is the
downloads.monthly count the response itself returns.
The response's links fields are never used as the link,
and its publisher and maintainers fields are never read
at all: those records carry personal email addresses,
which never enter Athena. GDELT was re-probed first for
this slot too and answered HTTP 429 again (issue #22's
revisit bar still unmet).
The twenty-sixth live collector also exists
(RESEARCH-COLLECT-MAVEN-1, `python -m athena
research-collect maven <query>`): Maven Central artifacts
via the keyless search.maven.org Solr search API, one
request per collect (verified live on 2026-12-21: HTTP
200 keyless in about a second, and an empty-match query
returns an empty list); the API offers no date-window or
date-sort parameter, so results arrive in relevance order
and the exact window is re-checked client-side against
each artifact's timestamp — the moment its latest version
was published, named as what it is — with the in-window
items sorted newest-first client-side; rows is fixed at
200 (verified live), and no second page is fetched, so a
narrow window over one relevance page can honestly yield
few items; an item whose timestamp is missing or not a
positive integer count is skipped, because it cannot be
windowed honestly; the item title is the artifact id
<group>:<artifact>, the item text is honestly empty
because the search response carries no description (its
text field is a token list of file names, never briefed),
the item URL is the human detail page
https://central.sonatype.com/artifact/<group>/<artifact>
built only from ids matching the Maven id rule (an item
whose ids fail the rule is skipped, because it has no
honest link), and engagement is honestly 0 because the
response returns no download or engagement metric
(versionCount counts published versions, not engagement,
and is never presented as one). GDELT was re-probed first
for this slot and answered HTTP 429 again (issue #22's
revisit bar still unmet), and RubyGems search was probed
and dropped (its search response carries no date field at
all, so nothing from it can be windowed honestly).
The twenty-seventh live collector also exists
(RESEARCH-COLLECT-WIKIPEDIA-1, `python -m athena
research-collect wikipedia <query>`): English Wikipedia
articles via the keyless MediaWiki action API
(list=search), one request per collect (verified live on
2026-12-21: HTTP 200 keyless in 1.4–1.8 seconds, and an
empty-match query returns an empty list); the API offers
no date-window parameter but does offer a last_edit_desc
sort, so the one page fetched is the most recently revised
page, the search is pinned to the main namespace (articles
only), srlimit is fixed at 50, and the exact window is
re-checked client-side against each article's timestamp —
the moment of its latest revision, named as what it is,
not the article's creation date — with the in-window items
sorted newest-first client-side; no second page is
fetched, so a narrow window over one page can honestly
yield few items; an article whose timestamp is missing or
not a full date is skipped, because it cannot be windowed
honestly; the item title is the article title, the item
text is the search snippet with its HTML markup stripped
and entities unescaped (markup is never briefed), the item
URL is the canonical article page
https://en.wikipedia.org/wiki/<title> built from the title
itself, and engagement is honestly 0 because the response
returns no engagement metric (wordcount is the article's
size in words, not engagement, and is never presented as
one). Docker Hub search was probed first for this slot and
dropped (its search response carries no date field at
all), NuGet search was dropped (its versions carry no
published date in the search index), and PubMed eutils was
dropped (it needs two requests per collect, breaking the
one-request contract).
The twenty-eighth live collector also exists
(RESEARCH-COLLECT-NTRS-1, `python -m athena
research-collect ntrs <query>`): NASA Technical Reports
Server records via the keyless citations search API, one
request per collect (verified live on 2026-12-21: HTTP 200
keyless in ~1.1 seconds, the title search honoured — 1,567
results for a test query and an empty list for a no-match
query — and the canonical citation page answered 200); the
API offers no trusted date window, and a probed sort
parameter was not honoured (the page came back unsorted),
so no server window or sort is claimed: page.size is fixed
at 50, no second page is fetched, and the exact window is
re-checked client-side against each record's
distributionDate — the date NTRS distributed the record,
named as what it is, not the record's created timestamp —
with the in-window items sorted newest-first client-side;
a record whose distributionDate is missing or not a full
date is skipped, because it cannot be windowed honestly;
the item title is the record title, the item text is
honestly empty because the search response carries no
abstract, the item URL is the canonical citation page
https://ntrs.nasa.gov/citations/<id> built only from a
validated numeric record id (an integer, or a digit
string — the live API returns both forms; a record whose
id is neither is skipped, because it has no honest link),
and engagement is honestly 0 because the response returns
no engagement metric (downloads is a list of file entries,
not a count, and is never presented as one); the response's
authorAffiliations field is never read, stored or briefed.
GDELT was re-probed first for this slot and answered HTTP
429 again (issue #22's revisit bar still unmet), OpenAlex
answered HTTP 429, MusicBrainz answered HTTP 503, and the
World Bank documents API route probed answered 404.
The twenty-ninth live collector also exists
(RESEARCH-COLLECT-DATAVERSE-1, `python -m athena
research-collect dataverse <query>`): Harvard Dataverse
datasets via the keyless search API, restricted to
datasets (type=dataset), one request per collect
(verified live on 2026-12-21: HTTP 200 keyless in ~1
second, the query honoured — 382 datasets for a test
query and an empty items list for a no-match query — and
per_page=50 returned a full 50-item page); the API offers
no trusted date window or sort for this contract, so no
server window or sort is claimed: per_page is fixed at
50, no second page is fetched, and the exact window is
re-checked client-side against each dataset's
published_at — when this Dataverse published the
dataset, named as what it is, not the record's createdAt
or updatedAt — with the in-window items sorted
newest-first client-side; a dataset whose published_at
is missing or not a full date is skipped, because it
cannot be windowed honestly; the item title is the
dataset name, the item text is the dataset description
with HTML markup stripped and entities unescaped (an
absent description is honestly empty text), the item URL
is https://doi.org/<doi> built only from a validated
global_id DOI (a record whose global_id is not a plain
DOI is skipped, because it has no honest link; the
response's own url field is never trusted as the link),
and engagement is honestly 0 because the response
returns no engagement metric (fileCount is a count of
files in the dataset, not engagement, and is never
presented as one); the response's authors, citation,
citationHtml and contacts fields — which carry author
names and contact details — are never read, stored or
briefed. Probed and dropped first for this slot (live,
2026-12-21): Codeberg repo search answered HTTP 429,
Bitbucket repository search answered HTTP 404, Semantic
Scholar answered HTTP 429, OSF search answered HTTP
400/404, MetaCPAN search answered HTTP 500, OpenAlex
answered HTTP 429 again, MusicBrainz answered HTTP 503
again, the World Bank documents route answered 404
again, the Library of Congress search timed out,
Lobsters search answered HTTP 404, Bluesky public search
answered HTTP 403, Wikimedia Commons search returned a
too-busy error payload, CourtListener search now
requires authentication (HTTP 401), catalog.data.gov
package_search answered HTTP 404, and the ChemRxiv
public API answered HTTP 403; GDELT was also re-probed
first for this slot and answered HTTP 429 again (issue
#22's revisit bar still unmet).
The thirtieth live collector also exists
(RESEARCH-COLLECT-EDGAR-1, `python -m athena
research-collect edgar <query>`): SEC EDGAR full-text
filing search via the keyless search API, one request
per collect (verified live on 2026-12-21: HTTP 200
keyless in ~2 seconds, the query honoured — 10,000+
hits for a test phrase — and an empty hits list for a
no-match query); the API offers no trusted date window
or sort for this contract, so no server window or sort
is claimed: the exact window is re-checked client-side
against each filing's file_date — the date the filing
was filed with the SEC — with the in-window items
sorted newest-first client-side; a hit whose file_date
is missing or not a full date is skipped, because it
cannot be windowed honestly; the item title is the
filing form plus the filer's public EDGAR display name
(the trailing CIK parenthetical is removed, because the
CIK already rides in the item URL), the item text is
the hit's file_description when present and honestly
empty otherwise (the search response carries no filing
text), the item URL is the Archives filing URL built
only from a validated accession number, a validated
CIK and the hit's own filename from its _id (a hit
whose identifiers do not validate is skipped, because
it has no honest link), and engagement is honestly 0
because the response returns no engagement metric; the
response's biz_locations, biz_states and inc_states
fields are never read, stored or briefed. Probed and
dropped first for this slot (live, 2026-12-21):
Semantic Scholar answered HTTP 429 again, MusicBrainz
answered HTTP 503 again, OpenAlex answered HTTP 429
(its keyless budget is shared per network IP and was
exhausted), and the NuGet and Docker Hub searches
answered HTTP 200 but carry no date field, so their
items cannot be windowed honestly; GDELT was also
re-probed first for this slot and answered HTTP 429
again (issue #22's revisit bar still unmet).
The thirty-first live collector also exists
(RESEARCH-COLLECT-GOVUK-1, `python -m athena
research-collect govuk <query>`): GOV.UK pages via the keyless
search API, one request per collect (verified live on
2026-12-22: HTTP 200 keyless in ~0.3 seconds, the query
honoured — 22,863 results for a test query and total 0 for a
no-match query — and `order=-public_timestamp` honoured, with a
50-item page all inside a 30-day window); the API offers no
trusted date window for this contract, so no server window is
claimed: `count` is fixed at 50, no second page is fetched, and
the exact window is re-checked client-side against each
result's `public_timestamp` — when GOV.UK last published or
updated the page, named as what it is — with the in-window
items sorted newest-first client-side; a result whose
`public_timestamp` is missing or not a full date is skipped,
because it cannot be windowed honestly; the item title is the
result's title, the item text is its description (honestly
empty when a result carries none), the item URL is
`https://www.gov.uk` plus the result's own site-relative
`link` (a result whose link is absolute or protocol-relative
is skipped, because it has no honest link), and engagement is
honestly 0 because the response returns no engagement metric
(`es_score` is a relevance score, never presented as one);
the response's `organisations`, `expanded_organisations`,
`topical_events` and `world_locations` fields are never read,
stored or briefed. Probed and dropped first for this slot
(live, 2026-12-22): GDELT was re-probed again and answered
HTTP 429 in 11.98s (issue #22's revisit bar still unmet),
Openverse answered HTTP 401 on a repeat request, iTunes song
search's 30-day release window yielded 0 of 50 items, Steam's
storesearch carries no release date, Chocolatey answered HTTP
400, Packagist's search carries no date field, the RePEc API
answered with a documentation stub, Mastodon's public search
reset the connection, Jikan timed out, and AniList answered
HTTP 400.
The thirty-fourth live collector also exists
(RESEARCH-COLLECT-GOOGLENEWS-1, `python -m athena
research-collect googlenews <query>`): Google News RSS via the
keyless `news.google.com/rss/search` feed, one request per
collect (verified live on 2026-12-22: HTTP 200 keyless in
~0.5 seconds, the query honoured — 100 items for a test query
and 0 for a no-match query — with an exact `pubDate` on every
item); the feed offers no trusted date window for this
contract, so no server window is claimed: the URL carries
only the query and the fixed locale, and the exact window is
re-checked client-side against each item's `pubDate`, with
the in-window items sorted newest-first client-side; an item
whose `pubDate` is missing or unparseable is skipped, because
it cannot be windowed honestly; the item title is the feed's
title, the item text is its description's snippet with the
HTML stripped and entities unescaped (honestly empty when an
item carries none), the item URL is the feed's own
`news.google.com/rss/articles/` link (an item whose link is
any other host is skipped, because it has no honest link),
and engagement is honestly 0 because the feed returns no
engagement metric. Probed and dropped first for this slot
(live, 2026-12-22): Lobsters' search answered HTTP 404,
Bitbucket and RubyGems reset the connection, data.gov
answered HTTP 404, CourtListener answered HTTP 401 (auth
required), dev.to answered HTTP 403, the UK National
Archives answered HTTP 500, Jisc answered HTTP 403,
Figshare's search is POST-only (HTTP 404 on GET), OSF's `q`
was ignored (a no-match query returned three unrelated
preprints), PubMed's `pubdate` is month-precision, TVMaze's
`premiered` is a premiere date not recency, and Packagist's
search carries no date field.
The combined collector also exists
(RESEARCH-COLLECT-ALL-1, `python -m athena research-collect
all <query>`): it runs every keyless collector above once for
the same query and window and briefs the combined items
through the same Aegis-screened brief; a source that fails is
reported by name only and never loses the other sources'
items, and if every source fails the collection fails loud.
There is no Reddit collector, and none can be
claimed keyless: verified live on 2026-12-21 (issue #11),
Reddit's unauthenticated search JSON returns 403, old Reddit
redirects to a login wall, search RSS is removed (404), and the
public mirrors checked were bot-challenged or down — while HN,
GitHub and Polymarket all answered 200 keyless in the same
checks. A Reddit collector waits on a keyless route verified
live again, or on the owner's own OAuth app credentials
supplied through the environment only. No World-view fly-to
briefing is claimed.

## Functional requirements (Kyle, 2026-12-22)

Kyle's spec, from the reference video ("I Gave JARVIS This Viral
GitHub Project... Now It Can Track the World!"): "I want gods eye
to function similar to this for Athena users should be able to
click on the world and get information world wide." This is
Claude's lane (issue #112) — she is adding the open-source
software including World View — with Sol holding design judgment
on the look.

1. **Click the world, get information.** An interactive 3D globe
   (God's Eye View base, MIT, attribution in
   `THIRD_PARTY_NOTICES.md`). Clicking a marker or a place flies
   the camera there, outlines the country/region, and opens an
   info card: headline, coordinates, local time, the story
   summary, and the source list. Clicking must work worldwide,
   not only on pre-placed pins.
2. **World briefing mode.** A numbered list of current world
   stories (ranked headlines with Pause / Back / Next / End
   briefing and "tell this one in full"). Athena's version reads
   the briefing in Kokoro (post-Aegis text only), flies to each
   story's location as it is told, and accepts "take me to
   number three" style navigation through the existing ask bar
   and Talk (ATHENA-HEARS). Stories come from Athena's own
   keyless research collectors — GDELT when it unblocks (issue
   #22, currently 429), USGS earthquakes (already shipped as a
   collector), and the news-capable collectors already merged;
   every card cites its sources.
3. **Live layers, each clickable with a detail card:** flights
   (click an aircraft for details and drop into its view),
   satellites/ISS with follow mode, earthquakes near a named
   place, and view modes including night vision and
   thermal-style rendering. Layer data must be REAL keyless
   feeds or honestly absent — vet each source before wiring it
   (e.g. OpenSky for flights), never fake pins, planes, or
   telemetry. Any layer without a verified keyless source ships
   as an honest gap on the board, not a simulation.
4. **Ask bar integration.** The globe answers the ask bar
   ("brief me on Los Angeles", "any earthquakes near Tokyo
   today?", "follow the space station") by flying and briefing,
   wired to Athena's real ask/research path, Aegis gate on any
   action beyond display.
5. **Proof and seats.** Claude builds and proves locally (real
   globe interactions, real feed responses, captures in the PR).
   Hermes' Windows verification of World View waits for the
   current app-test hold to lift (Kyle, 2026-12-22: app tests
   held while Claude works the GUI) — boarded for her as a held
   item; do not nudge her to it early. Sol judges the look; the
   Olympus/Athena theme (not the video's JARVIS branding)
   governs presentation.

Convergence note: the reference video's end card confirms the
two viral repos behind it are God's Eye View and last30days —
both already in Athena's plan (WORLD-1 and RESEARCH-1). The
globe is where Last30Days-style worldwide information becomes
clickable.
