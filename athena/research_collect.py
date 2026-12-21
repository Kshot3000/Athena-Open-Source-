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

The network is one injectable function, ``fetcher(url) -> str``;
the default uses urllib with a short timeout. Tests never touch
the network. Fetched content is data, never orders.
"""

from __future__ import annotations

import json
import urllib.parse
import urllib.request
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
#
# Polymarket event search (gamma-api.polymarket.com/public-search)
# needs no key. Same contract as the collectors above, with the
# differences stated plainly:
#
# - one item per *event* (an event nests many markets; briefing
#   markets one by one would flood the brief with near-duplicates
#   of the same question),
# - engagement = the event's traded volume (Gamma returns it as a
#   number or a numeric string depending on the surface),
# - the item date is the first parseable of updatedAt / createdAt /
#   creationDate / startDate — an event with none is skipped,
#   never guessed at,
# - the endpoint has no date-window parameter and no server-side
#   sort by recency is trusted here, so ``collect_polymarket``
#   windows client-side against the caller's reference date; the
#   brief re-checks the window anyway,
# - nothing is screened here — Aegis still screens at the brief
#   door, so a hostile event description cannot ride into a brief.

PM_SOURCE = "Polymarket"
_GAMMA_SEARCH = "https://gamma-api.polymarket.com/public-search"
_EVENT_PAGE = "https://polymarket.com/event/"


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


def _volume(value) -> float | int:
    if isinstance(value, bool):
        return 0
    if isinstance(value, (int, float)):
        return value if value >= 0 else 0
    if isinstance(value, str):
        try:
            number = float(value)
        except ValueError:
            return 0
        if number < 0:
            return 0
        return int(number) if number.is_integer() else number
    return 0


def parse_polymarket_events(text: str) -> list:
    """Gamma public-search response text -> research item dicts.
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
        title = " ".join(str(event.get("title") or "").split())
        if not title:
            continue  # an event without a question is not a result
        stamp = None
        for key in ("updatedAt", "createdAt", "creationDate", "startDate"):
            raw = event.get(key)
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
        slug = str(event.get("slug") or "").strip()
        items.append({
            "source": PM_SOURCE,
            "date": stamp.isoformat(),
            "title": title,
            "text": " ".join(str(event.get("description") or "").split()),
            "url": (_EVENT_PAGE + slug) if slug else "",
            "engagement": _volume(event.get("volume")),
        })
    return items


def collect_polymarket(query: str, days: int = 30,
                       reference: date | None = None, limit: int = 50,
                       fetcher=None) -> list:
    """Collect Polymarket event items for ``query``, windowed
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
