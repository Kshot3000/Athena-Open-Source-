"""Keyless research collectors (ATHENA-RESEARCH-1).

The research spec (docs/ATHENA_WORLD.md) names Hacker News and
GitHub among the keyless sources that must work out of the box.
This module is those two collectors and only those two:

- query the public Hacker News Algolia search API
  (``hn.algolia.com``, no key, no account) for stories inside an
  explicit window — the caller supplies the reference date, so a
  test with a fake fetcher reproduces byte-for-byte,
- query the public GitHub repository-search API
  (``api.github.com``, no key) for repositories pushed to inside
  the same kind of explicit window, engagement = star count,
- map each hit onto the plain item dict ``athena.research``
  already consumes (``source`` / ``date`` / ``title`` / ``text`` /
  ``url`` / ``engagement``),
- a hit with no title is not a story (comments and deleted hits
  arrive title-less) and is skipped, never guessed at; a hit with
  no URL of its own links to its Hacker News item page,
- nothing is screened here on purpose: screening is the brief's
  job (``research.py`` Aegis-screens every item at its door), so a
  hostile title collected here still cannot ride into a brief.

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
    "GITHUB_SOURCE",
    "github_search_url",
    "parse_github_items",
    "collect_github",
    "items_to_json",
]

HN_SOURCE = "Hacker News"
GITHUB_SOURCE = "GitHub"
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


def github_search_url(query: str, days: int = 30,
                      reference: date | None = None,
                      limit: int = 50) -> str:
    """The GitHub repository-search URL for ``query`` among
    repositories pushed to within the ``days`` days up to
    ``reference`` (inclusive), best-starred first.

    The ``pushed:>`` qualifier is strictly-after, so the server-side
    bound is the day before the window start; the brief re-checks
    the exact inclusive window, as with Hacker News. GitHub's
    search API is keyless for this use but caps ``per_page`` at 100
    and rate-limits unauthenticated callers — callers stay honest
    about that rather than guessing around it."""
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
        "q": f"{query.strip()} pushed:>{start - timedelta(days=1)}",
        "sort": "stars",
        "order": "desc",
        "per_page": str(limit),
    })
    return f"https://api.github.com/search/repositories?{params}"


def parse_github_items(text: str) -> list:
    """GitHub search response text -> research item dicts. Raises
    ValueError on a response that is not the documented shape — a
    collector must fail loud, never brief a guessed parse.

    A repository with no ``full_name`` is not a nameable item and is
    skipped; the date is ``pushed_at`` (recent activity is the news)
    falling back to ``created_at``; an item with neither is skipped
    as undated. Engagement is the star count."""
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
        title = " ".join(str(repo.get("full_name") or "").split())
        if not title:
            continue  # name-less: not an item Athena can cite
        stamped = repo.get("pushed_at") or repo.get("created_at")
        if not isinstance(stamped, str) or not stamped.strip():
            continue  # undated: the brief cannot window it honestly
        try:
            day = datetime.fromisoformat(
                stamped.replace("Z", "+00:00")).date()
        except ValueError:
            continue
        stars = repo.get("stargazers_count")
        if isinstance(stars, bool) or not isinstance(stars, (int, float)) \
                or stars < 0:
            stars = 0
        items.append({
            "source": GITHUB_SOURCE,
            "date": day.isoformat(),
            "title": title,
            "text": " ".join(str(repo.get("description") or "").split()),
            "url": str(repo.get("html_url") or "").strip(),
            "engagement": stars,
        })
    return items


def _github_fetcher(url: str) -> str:
    request = urllib.request.Request(
        url, headers={
            "User-Agent": "Athena-Open-Source research collector",
            "Accept": "application/vnd.github+json",
        })
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.read().decode("utf-8", errors="replace")


def collect_github(query: str, days: int = 30,
                   reference: date | None = None, limit: int = 50,
                   fetcher=None) -> list:
    """Collect GitHub repository items for ``query``. ``fetcher`` is
    injectable for tests; the default fetcher is the only code path
    in this function that touches the network. Nothing is screened
    here on purpose — screening is the brief's job."""
    url = github_search_url(query, days=days, reference=reference,
                            limit=limit)
    text = (fetcher or _github_fetcher)(url)
    if not isinstance(text, str):
        raise ValueError("GitHub fetcher returned no text")
    return parse_github_items(text)


def items_to_json(items: list) -> str:
    """Collected items as the JSON text ``athena.research`` loads,
    so a collection can be saved and re-briefed offline."""
    return json.dumps({"items": items}, indent=2, ensure_ascii=False) + "\n"
