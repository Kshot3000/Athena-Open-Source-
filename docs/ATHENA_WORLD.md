# ATHENA-WORLD-1 — God's-Eye Globe View

Athena's World view, a living 3D globe beside the Obelisk, follows the
open-source God's Eye View project and shares its CesiumJS engine:

- Upstream: https://github.com/bilawalsidhu/gods-eye-view
- License: **MIT** (CesiumJS-based). Reuse, fork, or vendoring must
  retain the upstream MIT license text and copyright notices, per
  that license. See `THIRD_PARTY_NOTICES.md`.

Then in the chat, right after it: "and Rome", "zoom in", "what's the weather there", "what time is it there" (PRESS-NEXT-1, `ui/press-next.mjs`).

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

### WORLD-TALK-1 (2027-01-02): the next sentence is about what is on the globe

What was said after World had answered ("what time is it there", "any big ones today", "was anyone
hurt", "the second one", "what about Egypt") went to her small model, which saw a list of headlines
and not the card. Now the app reads it with fixed rules.

- `ui/world-talk.mjs` reads (`worldTalk(text, c)`, pure): about the card (where, when, how deep, how
  strong, how high, where it is heading), about the list she told ("the first one", "next", "the one
  about Brazil"), about "there" (time, weather, distance, capital, people, what to see, fires, planes,
  cameras, news, safety), the same question for another place, two countries compared, and the globe
  itself ("the night side", "only earthquakes", "show me yesterday", "close it").
- `ui/world-does.mjs` does it and keeps what was shown last (`held`), also after World is closed:
  `world.follow(text)` answers in the chat, or opens the globe again as it was left.
- What no source says is not guessed. USGS does not say who was hurt, EONET does not say where a storm
  goes, aircraft do not say where they land: she says so, and who does know.
- A question for her model takes the card along ("The owner is looking at this on my World globe").
  Before that the text runs through her other tools, so "set a timer" works in World's field too.
- On a phone a card hides her words, so an answer there closes the card and keeps the talk about it.
- Also fixed: an opening that was talked over left Back, Pause and Next behind.
- Checks: `tests/world-talk.test.mjs`, `tests/world-talk-browser.mjs` (stand-in sources: `tests/small-world.mjs`).

World view: built into the app (`apps/athena-aegis/ui/world-*.mjs`,
`src-tauri/src/world_feeds.rs`). Ask Athena "what's going on in the
world?" and she opens the globe, reads the live feeds, flies to each
event and tells the owner about it, then leaves the same briefing in
the chat with its sources.

- **Every sentence comes from a feed.** The briefing is assembled from
  the feeds' own facts with source and age. No model writes it, so it
  works before the model has loaded.
- **Owner's permission first.** Nothing is contacted until the owner
  allows the listed sources once. Web access set to Allow in tool
  permissions (the owner's general yes to the internet) counts as that
  answer, and set to Deny it always wins.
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
- **Places by name** (WORLD-NAMES-1). "Show me Texas", "Scotland", "the
  Eiffel Tower", "Paris Texas". Seas, ranges, US states, the UK's nations and
  most Canadian provinces are on the device (`ui/world-waters.mjs`), and so are
  the big cities. Any other name is first a Wikipedia article with a spot on
  the map, then a town from Open-Meteo, which knows towns only. A city's text
  must come from an article within 100 km of it, so a list of namesakes is
  never read out. New York and Washington are the cities; say "New York State"
  for the state. Georgia is the country.
- **Close-ups.** Satellite pictures at 10 metres a pixel load as the camera
  goes low: Sentinel-2 cloudless 2016 by EOX, the one year under CC BY 4.0.
  They are repainted in Blue Marble's colours, burnt-out deserts most of all
  (`ui/world-tone.mjs`), and come in softly once they cover the whole view.
  They are not live, and the layer says so. The native side fetches each
  tile by number, so the page still has no network of its own.
  Their broad colours are matched to the big Earth, the open sea shows the
  big Earth itself until the camera is low, and at night the lights of the
  cities give way to the ground on the way down.
- **A real Earth.** NASA's Blue Marble by day and its Black Marble, with the
  lights of the cities, by night, split where the sun stands at the moment
  shown. Its pictures are bundled and work offline.
- **A real sky behind it** (WORLD-SKY-1). The 5,044 stars the eye can see,
  each where it stands and in its own colour, over the Milky Way as ESA's Gaia
  counted it. `scripts/build-world-sky.py` draws the six sides of the sky from
  the star list and the Gaia picture the Night sky view already carries, so
  nothing is downloaded and Cesium's own sky pictures are no longer shipped.
  On a PC what is bright (city lights, the marks, the lit edge of the air)
  shines softly into the dark. A phone gets smaller sky pictures and not this shine.
- **Air around it** (WORLD-AIR-2). From far away the engine's own air is a
  hard, nearly white line a few points wide. A last step over the
  finished picture adds a soft blue glow around the day side: for each point
  it works out how near the line of sight passes the ground, pale right at the
  edge and deeper blue further out, lit by where the sun stands and gone on
  the night side. Below about 800 km it fades away and the engine's own sky
  takes over. Coming nearer, the thin clouds go first and the thick ones stay
  white to the end (WORLD-CLOUDS-2); thinned all alike they lay over the sea
  as a grey film.
- **Clouds with depth, and a sharp picture** (WORLD-CLOUDS-3, WORLD-SHARP-1).
  The side of a cloud toward the sun is brighter, the other side darker, and
  thick clouds lay a shadow on the ground. The aurora forecast is drawn as
  curtains of light on the dark side of the Earth; the chance itself is
  NOAA's, the folds are drawing. A still Earth has up to two points for each
  point of the page. One that moves has fewer on a phone, and fewer again
  where that is still slow. On a phone the air is one light pass for the glow
  outside and the pale edge over the ground.
- **Live clouds.** Once an hour the native side fetches NOAA's infrared
  mosaic of the weather satellites (open data, no key). Cold is not always
  cloud, so each place is compared with its own clear view for that month and
  hour, which is bundled. The layer says when the picture was taken. Without
  it the globe shows the bundled clouds of December 22, 2026, named as not
  live, and a replay of past days shows none. The poles have no clouds,
  because the satellites do not see them.
- **Follow and ride.** "Follow the space station", "follow a plane" or the
  buttons on a card put the camera behind a satellite or aircraft, or on
  board it. Satellites are computed from their orbits. An aircraft is
  carried forward from its last report along its heading, the card says so,
  and after two minutes without a report the ride ends.
- **Night vision and thermal looks** recolour the picture's brightness. They
  measure nothing, and the thermal one says so. In night vision the red and
  yellow marks of events keep their colours.
- **Night close by (WORLD-LOOK-1).** The bundled picture of the city lights is
  drawn as bright near the ground as it is from afar, and dimmer where no
  close-up has come. Before, a city at night was a white screen without one.
- A town asked for by name is seen from 90 km up, with the satellite close-ups
  switched on for it. Switched off by hand, or with no internet, she stays high.
- **Living wind.** "Show the wind", "show the jet stream" or "where is the
  strongest wind?" The numbers are NOAA's GFS forecast (public domain, no
  key), read from its open archive: the native side finds the newest run,
  reads its index and asks only for the two wind fields it needs. The page
  unpacks them and draws drifting trails. Speed on screen shows direction
  and relative strength, not true speed, and the layer says so. With motion
  off the streams stand still. Storms NASA tracks carry their names, and
  their paths when it gives more than one position.
- **The world turns by itself** (WORLD-LIVE-1). While nothing is chosen, said
  or replayed, the globe turns slowly and up to three stories surface beside
  it (one on a phone), each joined to its place by a line: news, storms,
  earthquakes, games and weather. One changes at a time, and a story does not
  come back for four minutes. With motion off nothing turns or changes.
- **Weather.** The latest report from the airport of 71 cities, read from
  NOAA's Aviation Weather Center (public domain, no key). A report older than
  three hours is dropped. Temperatures follow the device's region.
- **League games.** NFL, NBA, MLB, NHL, WNBA, MLS, Premier League, La Liga and
  Champions League, from the ESPN scoreboards Right now already reads. Each
  game is placed at the city of its stadium (GeoNames, CC BY 4.0); a game
  whose city is not known is listed without a place. "Show me the NFL games"
  flies there. ESPN's scoreboard is public but undocumented, so it can
  change. While a game is on, scores refresh every 90 seconds.
- **Few marks from far away.** From space each kind shows only what matters
  most; closer in, one mark per patch of land; over a country, everything.
  The Layers and Events panels stay closed until they are opened.
  In a small window, choosing something closes the open list.
- **Never behind the card.** Each flight aims for the free part of the window,
  beside the card and above her words.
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
- **Layers asked for in the chat** (WORLD-ASK-1, `ui/world-asks.mjs`). "Show
  undersea cables", "gas pipelines in Germany", "what planes are over Chicago",
  "planes near me", "show military planes", "show me satellites", "where are the
  northern lights", "can I see the northern lights tonight", "fires from space
  in Brazil", "any natural disasters right now", "is it safe to go to Cancun",
  "which countries are dangerous". World opens, switches the layer on, goes to
  the place and says in words what the layer holds; the same words stay in the
  chat. No model writes them. "Near me" is the place kept for the weather, or
  the city of the device's time zone, and then she says that she took it from
  there. The model's own globe tool can't ask about the owner's place. What is
  no request for the globe ("flights to Paris", "what are the northern lights",
  "is it safe to swim") stays in the chat.
- **Undersea cables and pipelines** (WORLD-LINES-1). "Show undersea cables",
  "show pipelines", then press a line for its name, length, owner and the
  countries it joins. Both are files on the device (`ui/vendor/lines`), so
  they work offline and ask nothing of anyone. OpenStreetMap holds only part
  of the world's cables, and the pipelines are gas and hydrogen, not oil. The
  layers say so. `scripts/build-world-lines.mjs` makes the files.
- **Fires from space** (WORLD-WATCH-1). The past day of NASA's MODIS hot
  spots, one mark for each quarter of a degree. A hot spot can also be a
  volcano, a gas flare or a hot factory, and the card says so.
- **Country safety.** Countries coloured by the US State Department's travel
  advice, levels 1 to 4. "How safe is Mexico?" or a press on a country gives the
  reason, the date and the World Bank's stability score with its change over
  five years. It is one government's advice, named as such.
- **Street cameras.** "Show me the cameras in London". Public traffic cameras of
  London, Finland, Los Angeles, San Francisco Bay and Hong Kong. The card
  shows the source's latest picture and fetches a new one each minute while it
  is open. The page names only a camera; the native side holds the addresses
  and accepts only pictures of the sites' own form. Nothing is kept.
- **Bars on the timeline** show when the week's news, earthquakes of magnitude 4
  and up, disasters, storms and volcanoes happened, by three hours.
- These layers are off until the owner turns them on.
- **Not built:** ships, road traffic, internet outages, oil pipelines and
  radiation. No free, keyless source with clear terms covers them worldwide,
  and World does not simulate what it cannot measure.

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
The thirty-second live collector also exists
(RESEARCH-COLLECT-WORDPRESS-1, `python -m athena
research-collect wordpress <query>`): WordPress.org plugin
directory search via the keyless `api.wordpress.org/plugins/
info/1.2` API (`action=query_plugins`), one request per
collect (verified live on 2026-12-22: HTTP 200 in ~2.4
seconds, the query honoured — 10,000 results reported for a
test query and an empty plugin list for a no-match query);
the API offers no date window or date sort this contract can
trust, so none is claimed: `per_page` is fixed at 50, no
second page is fetched, and the exact window is re-checked
client-side against the calendar date of each plugin's
`last_updated` timestamp — when the plugin was last updated
on the directory, named as what it is, not the `added` date
it first joined — with the in-window items sorted
newest-first client-side; a plugin whose `last_updated` is
missing or not in the served full shape is skipped, because
it cannot be windowed honestly; the item title is the plugin
`name`, the item text is its `short_description` with tags
stripped and entities unescaped (honestly empty when a
plugin carries none), the item URL is the canonical
`https://wordpress.org/plugins/<slug>/` page built only from
a validated slug, and engagement is the plugin's all-time
`downloaded` count the API itself returns (its `rating` and
`num_ratings` are never presented as engagement); the
response's `author`, `author_profile`, `homepage`,
`donate_link` and `download_link` fields are never read,
stored or briefed. Probed and dropped first for this slot
(live, 2026-12-22): Docker Hub search carries no date field
at all, the data.gov CKAN `package_search` route answered
404, Semantic Scholar and OpenAlex answered HTTP 429, and
GDELT answered HTTP 429 in 17.0s (issue #22's revisit bar
still unmet).
The thirty-third live collector also exists
(RESEARCH-COLLECT-MIXCLOUD-1, `python -m athena
research-collect mixcloud <query>`): Mixcloud cloudcast
search via the keyless `api.mixcloud.com/search` API
(`type=cloudcast`), one request per collect (verified live
on 2026-12-22: HTTP 200, the query honoured and an empty
`data` list for a no-match query); the API offers no date
window or date sort this contract can trust, so none is
claimed: the request `limit` is fixed at 50, no second page
is fetched, and the exact window is re-checked client-side
against the calendar date of each cloudcast's `created_time`
timestamp — when the show was uploaded, named as what it
is — with the in-window items sorted newest-first
client-side; a cloudcast whose `created_time` is missing or
not in the served full ISO shape is skipped, because it
cannot be windowed honestly; the item title is the cloudcast
`name` with markup stripped and entities unescaped, the item
text is honestly empty because the search response carries
no description field, the item URL is
`https://www.mixcloud.com` plus the cloudcast `key` path
built only from a validated key (the served `url` field is
never trusted), and engagement is the cloudcast's
`play_count` the API itself returns (its `favorite_count`,
`listener_count` and `repost_count` are never presented as
engagement); the response's `user`, `hosts` and `pictures`
fields are never read, stored or briefed. Probed and
dropped first for this slot (live, 2026-12-22): RubyGems
search carries no date field, MetaCPAN's default query was
fuzzy (it shipped later, as the forty-third collector, with
a client-side query re-check), Codeberg repo search
answered HTTP 429, Open Library's edition dates could not
be windowed honestly as then served (it shipped later, as
the forty-fourth collector, on full-date entries only),
Bluesky post search answered HTTP 403 keyless, and the
Lobsters and Bitbucket search routes answered HTTP 404.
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
The thirty-fifth live collector also exists
(RESEARCH-COLLECT-PEERTUBE-1, `python -m athena
research-collect peertube <query>`): PeerTube video search
via the public search index (`search.joinpeertube.org`, the
Sepia search service that indexes public PeerTube instances;
no key, no account), one request per collect (verified live
on 2026-12-22: HTTP 200, the query honoured,
`sort=-publishedAt` returning newest first, and a no-match
query returning `total` 0 with an empty `data` list); one
page of 50 is requested, but no server sort is trusted: the
exact window is re-checked client-side against the calendar
date of each video's `publishedAt` timestamp — when the
video was published on its instance, named as what it is;
the `originallyPublishedAt` field is never used — with the
in-window items sorted newest-first client-side and no
second page fetched; a video whose `publishedAt` is missing
or not in the served full shape is skipped, because it
cannot be windowed honestly; the item title is the video
`name` cleaned, the item text is the index's own
`truncatedDescription` excerpt cleaned the same way (the
full `description` is never briefed in its place), the item
URL is rebuilt as `https://<host>/videos/watch/<uuid>` from
the served `url` field only when that field matches the
exact watch shape, and engagement is the video's `views`
count the index itself returns (its `likes`, `dislikes`,
`comments` and `downloads` are never presented as
engagement); a video the index flags `nsfw` is skipped, and
the response's `account` and `channel` fields are never
read, stored or briefed. Probed and dropped first for this
slot (live, 2026-12-22): OpenAlex's keyless daily budget
was exhausted on this network's shared address (it shipped
later, as the forty-first collector, when the budget
answered again), Semantic Scholar answered HTTP 429,
RubyGems, NuGet and Docker Hub searches carry no date
field, Codeberg repo search is blocked for this network's
address, Bluesky post search answered HTTP 403 keyless, and
dev.to's articles endpoint ignores its search parameter.
The thirty-sixth live collector also exists
(RESEARCH-COLLECT-HEX-1, `python -m athena research-collect
hex <query>`): Hex.pm package search via the keyless
`hex.pm/api/packages` API, one request per collect (verified
live on 2026-12-22: HTTP 200 in ~0.6 seconds, the query
honoured — 3 packages for a test query, 100 for a broad one,
which is the verified server cap, so one page is the slice
this source honestly offers — and 0 for a no-match query —
with a full `updated_at` timestamp on every package); the
request carries only the query text, because no date-window
or date-sort parameter is offered (a `limit` parameter is
silently ignored, verified live), so the exact window is
re-checked client-side against the calendar date of each
package's `updated_at` timestamp — when the package was
last updated, named as what it is; the `inserted_at` field
is never used as the date — with the in-window items sorted
newest-first client-side and no second page fetched; a
package whose `updated_at` is missing or not in the served
full shape is skipped, because it cannot be windowed
honestly; the item title is the package `name`, accepted
only when it matches the Hex naming shape, the item text is
the package's `meta.description` (honestly empty when the
response carries none), the item URL is rebuilt as
`https://hex.pm/packages/<name>` only when the served
`html_url` matches the rebuilt URL exactly, and engagement
is the package's `downloads.all` count the API itself
returns (the `downloads.day` / `week` / `recent` counts are
never presented as engagement); the response's
`meta.maintainers`, `releases` and `configs` fields are
never read, stored or briefed. Probed and dropped first for
this slot (live, 2026-12-22): TVMaze caps at 10 results and
its `premiered` field is a premiere date (it shipped later,
as the thirty-ninth collector, naming the date as exactly
that), MusicBrainz answered HTTP 503 and its
`first-release-date` is year-precision (it shipped later,
as the fortieth collector, on exact-date rows only), Open
Library carried only partial `publish_date` strings as then
probed, and pub.dev, Quay and Packagist searches carry no
date field, while data.gov, Bitbucket and the Terraform
registry reset the connection or answered 404.
The thirty-seventh live collector also exists
(RESEARCH-COLLECT-NVD-1, `python -m athena research-collect
nvd <query>`): NIST National Vulnerability Database (NVD)
CVE search via the public NVD API 2.0
(`services.nvd.nist.gov`; no API key, no account), one
request per collect (verified live on 2026-12-22: HTTP 200,
the keyword query honoured, the `pubStartDate` / `pubEndDate`
window honoured, and a no-match query returning
`totalResults` 0 with an empty `vulnerabilities` list); the
request windows server-side on the publication date and asks
for one page of 50, but no server window is trusted: the
exact window is re-checked client-side against the calendar
date of each record's `published` timestamp — when NVD
published the record, named as what it is; the
`lastModified` timestamp is never used — with the in-window
items sorted newest-first client-side and no second page
fetched; a record whose `published` is missing or not in the
served full shape is skipped, because it cannot be windowed
honestly, and a record whose `vulnStatus` is `Rejected` is
skipped as a withdrawn record; the item title is the CVE
`id` itself, used only when it matches the canonical CVE
shape, the item text is the record's English description
(a non-English description is never briefed in its place),
the item URL is rebuilt as
`https://nvd.nist.gov/vuln/detail/<id>` from that validated
id only, and engagement is honestly 0 because the response's
CVSS `metrics` are severity scores, not engagement; the
response's `sourceIdentifier` field — which carries
submitter email addresses — and its `references`,
`affected`, `configurations` and `weaknesses` fields are
never read, stored or briefed. Probed and dropped first for
this slot (live, 2026-12-22): PubMed answers keyless but
needs two requests (esearch + esummary), which breaks the
one-request-per-source collect-all contract, Open Library's
`publish_date` entries disagreed as then served, Google
Books and the Library of Congress search timed out from
this network, Bitbucket repository search answered 404,
MusicBrainz answered 503, Packagist search carries no date
field, and Lobsters' `search.json` answered 404.
The thirty-eighth live collector also exists
(RESEARCH-COLLECT-DAILYMOTION-1, `python -m athena
research-collect dailymotion <query>`): Dailymotion public
video search via the keyless `api.dailymotion.com` API, one
request per collect (verified live on 2026-12-22: HTTP 200,
the `search` query honoured, `sort=recent` honoured, and a
no-match query returning `total` 0 with an empty `list`);
the request asks for one page of 50 sorted most-recent-first
with only the fields this collector uses, but no server sort
is trusted: the exact window is re-checked client-side
against the UTC calendar date of each video's
`created_time` epoch seconds — when the video was created
on Dailymotion, named as what it is — with the in-window
items sorted newest-first client-side and no second page
fetched; a row whose `created_time` is missing, not an
integer, or not positive is skipped, because it cannot be
windowed honestly; the item title is the served `title`
cleaned, the item text is the served `description` cleaned
the same way (honestly empty when the response carries
none), the item URL is rebuilt as
`https://www.dailymotion.com/video/<id>` from the served
`id` only when the id matches the served shape and the
served `url` equals the rebuilt URL exactly, and engagement
is the video's `views_total` count the API itself returns;
the response's owner and uploader fields are never
requested and never read, stored or briefed. Probed and
dropped first for this slot (live, 2026-12-22): RubyGems,
NuGet and Docker Hub searches carry no date field,
Wikimedia Commons search returned its too-busy error
payload, the Bundestag DIP API answered 401, Canada CKAN
and Socrata payloads are huge and author/contact-laden, and
openFDA label search carries no per-item date/title pair.
The thirty-ninth live collector also exists
(RESEARCH-COLLECT-TVMAZE-1, `python -m athena
research-collect tvmaze <query>`): TVMaze public show search
via the keyless `api.tvmaze.com` API, one request per
collect (verified live on 2026-12-22: HTTP 200, the `q`
query honoured, and a no-match query returning an empty
list); the API offers no window, sort or page-size
parameter, so nothing server-side is trusted or claimed:
the exact window is re-checked client-side against each
show's `premiered` date, served as an exact `YYYY-MM-DD`
calendar date — when the show first premiered, named as
what it is (this is the date earlier slots dropped this
source over: it is a premiere date, not recency, and the
collector briefs it as exactly that) — with the in-window
items sorted newest-first client-side; a row whose
`premiered` is missing or not an exact calendar date is
skipped, because it cannot be windowed honestly; the item
title is the served show `name` cleaned, the item text is
the served `summary` cleaned the same way (honestly empty
when the response carries none), the item URL is the served
`url` only when it matches the canonical
`https://www.tvmaze.com/shows/<id>/<slug>` shape for the
served numeric show id exactly, and engagement is the
show's `weight` the API itself returns (TVMaze's own
popularity weight, named as what it is); the response's
network, webChannel, externals and image fields are never
read, stored or briefed.
The fortieth live collector also exists
(RESEARCH-COLLECT-MUSICBRAINZ-1, `python -m athena
research-collect musicbrainz <query>`): MusicBrainz
release-group search via the keyless `musicbrainz.org/ws/2`
API, one request per collect (verified live on 2026-12-22:
HTTP 200, the `query` honoured, and a no-match query
returning HTTP 200 with `count: 0` and an empty
`release-groups` list); MusicBrainz is intermittently busy
from this network — it answered HTTP 503 on the 2026-12-21
probes recorded in earlier collector notes and again on
later probes the same morning — so a collect can fail loud
on a busy answer, and the combined collector isolates this
source by name when it does; its rate limit (about one
request per second) is respected: exactly one request per
collect, carried by the shared fetcher's identifying
User-Agent; the API offers no trusted window or date sort
for this search, so the exact window is re-checked
client-side against each release-group's
`first-release-date` — when the release-group was first
released, named as what it is — with the in-window items
sorted newest-first client-side; MusicBrainz also serves
partial dates (a bare year, or a year and month), and a row
whose date is missing or not an exact calendar date is
skipped, because it cannot be windowed honestly; the item
title is the served release-group `title`, the item text is
honestly empty because the search response carries no
description or annotation, the item URL is built only from
the served `id` when it matches the MBID (UUID) shape
exactly, as `https://musicbrainz.org/release-group/<id>`,
and engagement is honestly 0 because the response's `score`
is search relevance and its `count` is a release count; the
response's artist-credit, releases and aliases fields are
never read, stored or briefed, and a rate-limited or error
response carries no `release-groups` list, so the parser
fails loud. Probed and dropped first for this slot (live,
2026-12-22): Google Books was blocked by this environment's
egress policy before it reached Google (and answered HTTP
429 on its keyless daily quota at a later slot's probe),
Jikan gave no answer in 20 seconds, Launch Library 2
answered HTTP 429, the Art Institute of Chicago API
answered a Cloudflare bot-check (HTTP 403), and the Canada
open-data CKAN search embeds contact fields throughout its
package payload.
The forty-first live collector also exists
(RESEARCH-COLLECT-OPENALEX-1, `python -m athena
research-collect openalex <query>`): OpenAlex work search
via the keyless `api.openalex.org` API (no API key, no
account — the keyless free daily budget is shared per IP,
which is why this slot was dropped on 429s on 2026-12-21
and re-probed successfully, HTTP 200 with the `search`
honoured and a no-match query returning `count: 0`, on
2026-12-22), one request per collect; the window is applied
server-side with the `from_publication_date` /
`to_publication_date` filter and re-checked client-side
against the exact window on each work's `publication_date`,
served as an exact `YYYY-MM-DD` calendar date — the date
the work was published, named as what it is — with the
in-window items sorted newest-first client-side and capped
at the limit; a row whose `publication_date` is missing or
not an exact calendar date is skipped, because it cannot be
windowed honestly; the item title is the served `title`
cleaned, the item text is the abstract reconstructed from
the served `abstract_inverted_index` in position order
(honestly empty when the response carries no abstract), the
item URL is the served `id` only when it matches the
canonical `https://openalex.org/W<digits>` shape (no other
served link field is ever used), and engagement is the
work's `cited_by_count` the API itself returns; the
response's authorship and primary-location fields are never
read, stored or briefed.
The forty-second live collector also exists
(RESEARCH-COLLECT-LEMMY-1, `python -m athena
research-collect lemmy <query>`): Lemmy post search via the
public search API on the lemmy.world instance
(`lemmy.world/api/v3/search`; no API key, no account) — the
keyless discussion source for the slot Reddit cannot fill
(issue #11) — one request per collect (verified live at
build time, 2026-12-22: HTTP 200 in about a second, the
query honoured, the `limit` honoured exactly, and a
no-match query returning an empty `posts` list); search on
one instance only reaches the communities that instance
federates with and has seen, so the source is named `Lemmy`
and the coverage is lemmy.world's federated view, never
claimed as all of Lemmy; the API offers no trusted window
for this search, so the exact window is re-checked
client-side against each post's `published` timestamp, with
the in-window items sorted newest-first client-side; a post
whose timestamp is missing or malformed is skipped, because
it cannot be windowed honestly, and a post the response
marks `removed` or `deleted` is skipped because it is not a
live post; the item title is the post `name`, the item text
is the post `body` (honestly empty for link-only posts), the
item URL is the post's `ap_id` — its canonical ActivityPub
address on its home instance — accepted only when it
matches `https://<host>/post/<numeric id>` exactly, and
engagement is the `counts.score` the response itself
returns (upvotes minus downvotes; a negative score is
briefed as 0, because the brief engine admits no negative
engagement); the response's creator and community objects
are never read, stored or briefed, and an error response
carries no `posts` list, so the parser fails loud.
The forty-third live collector also exists
(RESEARCH-COLLECT-METACPAN-1 and RESEARCH-COLLECT-METACPAN-2,
`python -m athena research-collect metacpan <query>`):
MetaCPAN release search via the keyless
`fastapi.metacpan.org/v1/release/_search` API, one request
per collect (verified live at build time, 2026-12-22: HTTP
200 keyless in about a second, and the `size` page size
honoured exactly); the query is NOT honoured server-side —
the endpoint fuzzy-matches tokens, so a nonsense query
returned 194 matches, including matches on version numbers
alone — so the collector re-checks the query client-side:
an item is briefed only when every query term appears among
the tokens of the release name or abstract, and a nonsense
query therefore briefs nothing; the API offers no trusted
window either, so the exact window is re-checked client-side
against each release's `date`, served as an exact ISO
timestamp, with the in-window items sorted newest-first
client-side; a release whose timestamp is missing or
malformed is skipped, because it cannot be windowed
honestly; the item title is the release `name`
(distribution plus version), the item text is the release
`abstract` (honestly empty when the release carries none),
the item URL is the canonical
`https://metacpan.org/release/<author>/<name>` page, built
only when the author id and the release name each match
their strict character shapes exactly, and engagement is
honestly 0 because the release search response carries no
download or popularity count for a release; no status or
maturity filtering is applied — the search returns every
indexed release the query matches, including older and
developer releases, each briefed under its own release
date, and nothing about a release being the latest is
claimed; the response's author metadata beyond the id,
dependency, provides, checksum and stat fields are never
read, stored or briefed, and an error response carries no
`hits` list, so the parser fails loud. Probed and dropped
first for this slot (live, 2026-12-22): Semantic Scholar
(HTTP 429 on the keyless pool), DBLP (bot-check page),
Google Books (keyless daily quota exhausted, HTTP 429),
CourtListener (demands authentication), Mastodon public
search (answers 200 with empty statuses without auth),
dev.to search (404), Lobsters `search.json` (answers HTML),
Papers With Code (302 redirect), and the Library of
Congress search (read timeout).
The forty-fourth live collector also exists
(RESEARCH-COLLECT-OPENLIBRARY-1, `python -m athena
research-collect openlibrary <query>`): Open Library work
search via the keyless `openlibrary.org/search.json` API,
one request per collect (probed live 2026-12-22: HTTP 200
with the search honoured); the API offers no trusted window
or date sort for this search, so the exact window is
re-checked client-side against the latest `publish_date`
entry that parses as an exact full calendar date — the most
recent dated edition of the work, named as what it is —
with the in-window items sorted newest-first client-side
and capped at the limit; entries that are year-only,
month-only or in any other shape are partial and never
used, and a work with no full-date entry is skipped,
because it cannot be windowed honestly (slash dates are
read month-first, the convention of the US-published
catalog records the API serves); the item title is the
served `title` cleaned, the item text is the served
`author_name` list joined — the work's authors as served,
honestly empty when the response carries none, and no other
author metadata field is ever read — the item URL is built
only from a validated work key (`/works/OL<digits>W`), and
engagement is the served `edition_count`, the number of
editions of the work the catalog itself reports.
The forty-fifth live collector also exists
(RESEARCH-COLLECT-GBIF-1, `python -m athena research-collect
gbif <query>`): GBIF (Global Biodiversity Information
Facility) occurrence search via the keyless
`api.gbif.org/v1/occurrence/search` API, one request per
collect (verified live at build time, 2026-12-22: HTTP 200
keyless, the `limit` page size honoured exactly, the query
honoured — a nonsense query returned count 0 — a
year-bounded page carrying an exact year/month/day on every
record probed, and a `month` range honoured; GBIF's `q` is a
full-text search across the record, so a match can ride on
any record field — the server's own search semantics, stated
rather than hidden); the window's years ride server-side in
a `year` range, and its months in a `month` range when the
window lies inside one calendar year, assembled from
validated date objects only, never from user text, but no
finer server window and no server sort is trusted: the
exact window is re-checked client-side, with the in-window
items sorted newest-first client-side; the item date is
assembled only from the record's `year`, `month` and `day`
fields, and only when all three are present and form a real
calendar date — the free-text `eventDate` field is never
parsed, because it can hold a year alone, a month range or
an interval — and a record with no full date is skipped;
the item title is the record's `scientificName`, the item
text is the record's `datasetTitle` (honestly empty when
the record carries none), the item URL is the canonical
`https://www.gbif.org/occurrence/<key>` page, built only
when the record's `key` is a positive integer, and
engagement is honestly 0 because the occurrence response
carries no citation or popularity metric for a record; the
response's `recordedBy` and `identifiedBy` fields — which
carry the names of the people who collected and identified
the specimen — and the record's coordinates and locality
fields are never read, stored or briefed, and an error
response carries no `results` list, so the parser fails
loud. Probed and dropped first for this slot (live,
2026-12-22): PubMed (HTTP 200 and a nonsense query returned
0, but its E-utilities still need two requests per collect,
which breaks the one-request-per-source contract, and its
`pubdate` is month-precision) and iNaturalist (HTTP 200 and
an honoured query, but its observation records centre on
observer accounts as then assessed — it shipped later, as
the forty-ninth collector, under a never-read contract for
exactly those fields).
The forty-sixth live collector also exists
(RESEARCH-COLLECT-GHSA-1, `python -m athena research-collect
ghsa <query>`): GitHub Advisory Database search via the
public global-advisories API (`api.github.com/advisories`;
no API key, no account), one request per collect (verified
live at build time, 2026-12-22: HTTP 200 keyless,
`type=reviewed` with `sort=published` newest-first returned
advisories published the same day, the `published` date
range honoured server-side, and `per_page` honoured
exactly); the window rides server-side in a `published`
range assembled from validated date objects only, never
from user text, and the server sort is
newest-published-first, but the exact window is still
re-checked client-side against each advisory's
`published_at` date; the endpoint offers no text search at
all, so the query text is never sent to the server — instead
the collector re-checks the query client-side: every query
term must appear among the tokens of the advisory's summary
and description, and an advisory that does not mention the
query is never briefed; an advisory whose timestamp is
missing or not a full date is skipped, a withdrawn advisory
(`withdrawn_at` set) is skipped because it is no longer a
live advisory, and a record whose `type` is not `reviewed`
is skipped because this collector briefs reviewed
advisories only; the item title is the advisory's `summary`,
the item text is the advisory's `description` (honestly
empty when the advisory carries none), the item URL is the
canonical `https://github.com/advisories/<ghsa_id>` page,
built only when the record's `ghsa_id` matches the GHSA id
shape exactly (no served URL field is ever used), and
engagement is honestly 0 because the response's CVSS and
EPSS figures are severity and likelihood metrics, not
engagement; the response's `credits` field — which carries
the names and accounts of the people credited with the
report — and its `references` and `source_code_location`
fields are never read, stored or briefed, and an error
response is a JSON object holding a `message`, not the
documented list, so the parser fails loud. Probed and
dropped first for this slot (live, 2026-12-22): Openverse
(HTTP 429), Wikimedia Commons (the too-busy error payload),
Open Food Facts (its v2 search route does not honour its
query and the legacy route answered HTTP 503 intermittently
and does not honour its `sort_by`), iTunes song search (a
premiere-date window over a relevance page yields nothing),
Jikan (timed out again), and ROR (the v2 record shape
carries no usable per-item date).
The forty-seventh live collector also exists
(RESEARCH-COLLECT-USGS-1, `python -m athena research-collect
usgs <query>`): USGS Earthquake Catalog search via the FDSN
event API (`earthquake.usgs.gov/fdsnws/event/1/query`; no
API key, no account), one request per collect (verified live
at build time, 2026-12-22: HTTP 200 keyless, the
`starttime` / `endtime` window honoured server-side,
`orderby=time` returning events newest-first, and `limit=7`
returning exactly 7 features); the window rides server-side
as `starttime` / `endtime` assembled from validated date
objects only, never from user text — the FDSN `endtime` is
an exclusive bound, so it is set to the day after the
reference day and the reference day is fully included — but
the exact window is still re-checked client-side against
each event's UTC calendar date; `eventtype=earthquake`
rides server-side, and a feature whose `type` is not
`earthquake` (a quarry blast, an explosion) or whose
`status` is `deleted` is still skipped in the parser; the
endpoint offers no text search at all, so the query text is
never sent to the server — instead the collector re-checks
the query client-side: every query term must appear among
the tokens of the event's title, and an event that does not
mention the query is never briefed; the item date is the UTC
calendar date of the event's `time` (epoch milliseconds),
and an event whose time is missing or not an integer is
skipped; the item title is the event's `title` (it carries
the magnitude and the place), the item text is honestly
empty because the response carries no description field for
an event, the item URL is the canonical
`https://earthquake.usgs.gov/earthquakes/eventpage/<id>`
page, built only when the feature's `id` is a plain
alphanumeric event id (no served URL field is ever used),
and engagement is honestly 0 because the response's
magnitude and `sig` figures are severity and significance
metrics, not engagement; the feature's `place`, coordinate
and `url` / `detail` fields are never read, stored or
briefed beyond the place text the title itself carries, and
an error response is not the documented GeoJSON
FeatureCollection shape, so the parser fails loud. Probed
and dropped first for this slot (live, 2026-12-22): bioRxiv's
details API answered HTTP 200 keyless and honoured its
interval window server-side, but returns its first page
oldest-first with no sort parameter — a wide window would
only ever scan its first day, too weak to brief honestly.
The forty-eighth live collector also exists
(RESEARCH-COLLECT-DAILYMED-1, `python -m athena
research-collect dailymed <query>`): DailyMed (the U.S.
National Library of Medicine's official drug-label
repository) SPL search via the public v2 service
(`dailymed.nlm.nih.gov/dailymed/services/v2/spls.json`; no
API key, no account), one request per collect (verified live
at build time, 2026-12-22: HTTP 200 keyless, a nonsense
`drug_name` returning an empty `data` list with
`total_elements` 0 — the query is honoured — results
newest-first by `published_date`, and `pagesize` honoured
exactly); the query rides server-side as `drug_name`, the
endpoint's documented drug-name search, which is
substring-based server-side, so the collector still
re-checks every query term client-side as a whole token of
the label title, and a server match whose title never
carries the term as a token is not briefed (the briefed item
always shows the full label title, so nothing is
misrepresented); the endpoint offers no date-range
parameter, so the exact window is re-checked client-side
against each record's `published_date`, an exact
day-precision date — a record whose date is missing or does
not parse in that exact format is skipped, because a
partial date cannot be windowed honestly, and the item date
is that publication date, named as such; the item title is
the record's `title` (the full SPL label title, manufacturer
included), the item text is honestly empty because the list
response carries no summary or description field for a
label, the item URL is the canonical label page
`https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=<setid>`,
built only when the record's `setid` is a canonical
lowercase UUID (no served URL field is ever used, and the
response's `current_url` / `next_page_url` metadata fields
are never read), and engagement is honestly 0 because the
response's `spl_version` is a label revision count, not
engagement; an error response is not the documented shape
(a `data` list), so the parser fails loud. Probed and
dropped first for this slot (live, 2026-12-22): ReliefWeb
v2 (the v1 API is decommissioned, HTTP 410, and v2 refuses
every request without an approved appname — an account
action, so not keyless), Audius (keyless and query-honoured,
but its track search is relevance-ordered only, so a
windowed first page would brief almost nothing), and
iNaturalist (dropped at this slot for its observer and
location fields; it shipped as the very next collector
under a never-read contract for exactly those fields).
The forty-ninth live collector also exists
(RESEARCH-COLLECT-INATURALIST-1, `python -m athena
research-collect inaturalist <query>`): iNaturalist
observation search via the public v1 API
(`api.inaturalist.org/v1/observations`; no API key, no
account), one request per collect (verified live at build
time, 2026-12-22: HTTP 200 keyless in under a second, the
`q` text search honoured server-side — a nonsense query
returned `total_results` 0 — a `created_d1` / `created_d2`
range honoured server-side, and `per_page` honoured
exactly); the window rides server-side as `created_d1` /
`created_d2` — the window's first and last calendar dates,
assembled from validated date objects only, never from user
text — and is re-checked client-side against the calendar
date carried in each record's `created_at` timestamp, the
date in the timestamp's own offset, exactly as served; a
record whose `created_at` is missing or carries no full
`YYYY-MM-DD` calendar date is skipped, because a partial
date cannot be windowed honestly; the item title is the
record's `species_guess`, falling back to the taxon's
scientific `name` when the guess is absent (a record with
neither is skipped), the item text is the record's
`description` (honestly empty when absent, as most records
carry none), the item URL is the canonical
`https://www.inaturalist.org/observations/<id>` page, built
only when the record's `id` is a positive integer (no served
URL field is ever used), and engagement is the record's
`faves_count` when it is a non-negative integer, otherwise
honestly 0; the record's observer account (`user`), its
`location` / `geojson` / `place_guess` location fields and
its photo fields — which carry other people's photo
attributions — are never read, stored or briefed: the fields
exist in the response and are simply never touched, which is
why the earlier per-slot notes could drop iNaturalist for
carrying those fields while this collector is safe to ship;
an error response is not the documented shape (a `results`
list), so the parser fails loud.
The fiftieth live collector also exists
(RESEARCH-COLLECT-AUR-1, `python -m athena research-collect
aur <query>`): Arch User Repository (AUR) package search via
the public RPC v5 interface (`aur.archlinux.org/rpc/?v=5&
type=search`; no API key, no account), one request per
collect (verified live at build time, 2026-12-22: HTTP 200
keyless in about a second, the `arg` search honoured
server-side — a nonsense query returned `resultcount` 0 —
and a very broad query answered HTTP 200 with an error
payload, `type` `error`, "Too many package results.",
instead of a result list); the RPC search offers no
server-side window, limit or sort, so the exact window is
re-checked client-side against the UTC calendar date of each
record's `LastModified` epoch-seconds timestamp, with the
results sorted newest-first client-side and capped at the
limit — the item date is that last-modified date, named as
such; it is not a release or first-submission date, and
`FirstSubmitted` is never used as the item date; an error
payload is not the documented shape (a `results` list under
`type` `search`), so the parser fails loud on it and the
combined collector isolates this source by name — a broad
query that trips the server's result cap therefore loses
this source for that run, never a guessed parse; the item
title is the record's package `Name`, the item text is its
`Description` (honestly empty when absent), the item URL is
the canonical `https://aur.archlinux.org/packages/<name>`
page, built only when the record's `Name` matches the AUR
package-name shape in full and carries no `..` sequence (no
served URL field is ever used), and engagement is the
record's `NumVotes` when it is a non-negative integer,
otherwise honestly 0; the record's `Maintainer` account
field is never read, stored or briefed.
The fifty-first live collector also exists
(RESEARCH-COLLECT-GDELT-1, `python -m athena
research-collect gdelt <query>`): GDELT news article
search via the public Doc API
(`api.gdeltproject.org/api/v2/doc/doc`; no key, no
account), one request per collect (boarded as
429-blocked earlier on 2026-12-22, issue #22; on
re-probe a first request answered HTTP 429 with
GDELT's own "limit requests to one every 5 seconds"
notice — this network's shared address is a heavy
GDELT user — and a single spaced request then answered
HTTP 200 keyless with real articles); unlike most
collectors here, the Doc API takes an explicit server
window, so the URL carries `startdatetime`/`enddatetime`
built from the reference date (the first window day at
00:00:00 UTC through the reference day at 23:59:59 UTC),
`mode=ArtList`, `format=json`, `sort=DateDesc` and
`maxrecords` at the shared cap — but no server window
or sort is trusted: the exact window is re-checked
client-side against the calendar date of each article's
`seendate` timestamp (when GDELT first saw the article,
named as what it is), with the in-window items sorted
newest-first client-side; an article whose `seendate`
is missing or not in the served `YYYYMMDDTHHMMSSZ`
shape is skipped, because it cannot be windowed
honestly; the item title is the article `title` with
markup stripped and entities unescaped, the item text
is honestly empty because ArtList carries no snippet
field, the item URL is the served `url` only when it
parses as an http(s) URL with a dotted host, and
engagement is honestly 0 because the Doc API returns
no engagement metric; a response that is not a JSON
object carrying an `articles` list (including the
plain-text rate notice) fails loud, and the response's
`url_mobile`, `socialimage`, `domain`, `language` and
`sourcecountry` fields are never read, stored or
briefed.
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
   keyless research collectors — GDELT (shipped as a
   collector, RESEARCH-COLLECT-GDELT-1; a spaced single
   request answers keyless, a burst can still meet its
   429), USGS earthquakes (already shipped as a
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
