"""RESEARCH-BRIEF-1 — Last-30-days research brief foundation
(ATHENA-RESEARCH-1).

The research spec (docs/ATHENA_WORLD.md) asks Athena to research
the last 30 days on a topic across public sources and synthesise
one brief with sources, dates and engagement shown. This module
is the brief half the collectors feed: the keyless collectors
(Hacker News, GitHub, Polymarket, arXiv, Crossref, Europe PMC,
Stack Overflow, PLOS, HAL, OpenAIRE, Hugging Face, Zenodo, DOAJ,
Internet Archive, DataCite, GitLab, INSPIRE, ClinicalTrials.gov,
Federal Register, Dryad, Apple Podcasts, Spaceflight News,
NASA Images, crates.io)
and their failure-isolated combination
``collect_all`` live in
``athena/research_collect.py``. There is no Reddit collector:
verified live on 2026-12-21, Reddit no longer offers any keyless
route (issue #11 in the open-source repo), so Reddit waits on a
keyless route verified live again or on owner OAuth credentials
from the environment only. The brief half itself:

- parse source items (a JSON list, a JSON object holding an
  ``items`` list, or JSONL — one item per line) with the fields a
  collector can actually supply: ``source``, ``date``, ``title``,
  optional ``text``, ``url`` and numeric ``engagement``,
- keep only items inside the window: the last ``days`` days up to
  an explicit reference date. Without a reference date the window
  anchors on the newest item in the file, never the wall clock, so
  an offline brief is reproducible byte-for-byte,
- Aegis-screen every item at the door (``security.screen_input``):
  a flagged item is counted and never returned — fetched content
  is data, never orders, and a hostile post must not ride into a
  brief or a spoken summary,
- drop future-dated items (a date after the reference is a
  collector error, not news) and exact duplicates (same URL, or
  same source + normalised title),
- rank deterministically: engagement first (log-scaled, so one
  viral post cannot bury everything), recency as the tiebreak
  inside it,
- brief extractively: every line names its source, its date and
  its engagement, and every line is labelled ``unverified`` —
  a source reporting something is not Athena confirming it.

Nothing here fetches anything, holds a key, or speaks; the output
is plain data for the caller, which remains responsible for the
usual output scan before anything renders or is spoken.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from datetime import date, datetime

from .security import screen_input

__all__ = [
    "Item",
    "ResearchBrief",
    "parse_item_date",
    "load_research_text",
    "load_research_file",
]


def parse_item_date(value) -> date:
    """A calendar date from ``YYYY-MM-DD``, an ISO datetime, or a
    ``date``/``datetime``. Raises ValueError on anything else — a
    guessed date would silently move an item in or out of the
    window, so unparseable input fails loud."""
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"unparseable item date: {value!r}")
    text = value.strip()
    try:
        return date.fromisoformat(text)
    except ValueError:
        pass
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).date()
    except ValueError:
        raise ValueError(f"unparseable item date: {value!r}") from None


@dataclass(frozen=True)
class Item:
    source: str
    day: date
    title: str
    text: str = ""
    url: str = ""
    engagement: float = 0.0
    blocked: bool = False
    rules: tuple = field(default_factory=tuple)

    @property
    def stamp(self) -> str:
        return self.day.isoformat()


def _screen(title: str, text: str) -> tuple:
    return tuple(f.rule for f in screen_input(f"{title}\n{text}"))


def _make(row) -> Item:
    if not isinstance(row, dict):
        raise ValueError(f"research item is not an object: {row!r}")
    source = str(row.get("source", "") or "").strip()
    title = " ".join(str(row.get("title", "") or "").split())
    if not source or not title:
        raise ValueError(f"research item lacks 'source' or 'title': {row!r}")
    if "date" not in row:
        raise ValueError(f"research item lacks 'date': {row!r}")
    day = parse_item_date(row["date"])
    text = " ".join(str(row.get("text", "") or "").split())
    url = str(row.get("url", "") or "").strip()
    engagement = row.get("engagement", 0)
    if isinstance(engagement, bool) or not isinstance(engagement, (int, float)):
        raise ValueError(f"research item engagement is not a number: {row!r}")
    if engagement < 0:
        raise ValueError(f"research item engagement is negative: {row!r}")
    rules = _screen(title, text)
    return Item(source, day, title, text, url, float(engagement),
                bool(rules), rules)


def _parse_rows(text: str) -> list:
    stripped = text.strip()
    if not stripped:
        raise ValueError("empty research input")
    if stripped.startswith("{") or stripped.startswith("["):
        try:
            data = json.loads(stripped)
        except json.JSONDecodeError:
            # A JSONL file's lines also start with "{" — the loose
            # per-line format owns the input when the whole text is
            # not one JSON document (the JARVIS-WATCH-1 lesson).
            if "\n" not in stripped:
                raise
        else:
            rows = data.get("items") if isinstance(data, dict) else data
            if not isinstance(rows, list):
                raise ValueError(
                    "JSON research input must be a list or hold an "
                    "'items' list")
            return rows
    rows = []
    for line in stripped.splitlines():
        line = line.strip()
        if line:
            rows.append(json.loads(line))
    return rows


def load_research_text(text: str, days: int = 30,
                       reference: date | None = None) -> "ResearchBrief":
    """Parse research items and build the windowed brief index.

    ``reference`` is the last day of the window (inclusive). When
    omitted it anchors on the newest item date in the input, so
    the same file always yields the same brief offline."""
    if days <= 0:
        raise ValueError(f"research window must be positive: {days!r}")
    if not isinstance(text, str) or not text.strip():
        raise ValueError("empty research input")
    items = [_make(row) for row in _parse_rows(text)]
    if not items:
        raise ValueError("no research items parsed")
    if reference is None:
        reference = max(i.day for i in items)
    return ResearchBrief(items, days=days, reference=reference)


def load_research_file(path, days: int = 30,
                       reference: date | None = None) -> "ResearchBrief":
    with open(path, encoding="utf-8") as fh:
        return load_research_text(fh.read(), days=days, reference=reference)


def _dedupe_key(item: Item) -> str:
    if item.url:
        return "url:" + item.url.casefold().rstrip("/")
    return "title:" + item.source.casefold() + ":" + item.title.casefold()


@dataclass
class ResearchBrief:
    items: list
    days: int = 30
    reference: date = field(default_factory=date.today)

    @property
    def blocked_count(self) -> int:
        return sum(1 for i in self.items if i.blocked)

    def _age(self, item: Item) -> int:
        return (self.reference - item.day).days

    @property
    def future_count(self) -> int:
        """Items dated after the reference — collector errors."""
        return sum(1 for i in self.items if self._age(i) < 0)

    @property
    def stale_count(self) -> int:
        """Unblocked items older than the window."""
        return sum(1 for i in self.items
                   if not i.blocked and self._age(i) >= self.days)

    def _in_window(self) -> list:
        return [i for i in self.items
                if not i.blocked and 0 <= self._age(i) < self.days]

    def visible(self) -> list:
        """In-window, unblocked, de-duplicated items, ranked.

        Rank score is log-scaled engagement minus the fraction of
        the window already elapsed, so fresher items win ties and
        one viral post cannot bury the rest. The sort is fully
        deterministic: score, then date, then source, then title.
        """
        seen: dict[str, Item] = {}
        for item in self._in_window():
            key = _dedupe_key(item)
            kept = seen.get(key)
            if kept is None or item.engagement > kept.engagement:
                seen[key] = item
        ranked = list(seen.values())

        def score(item: Item) -> float:
            return math.log1p(item.engagement) - self._age(item) / self.days

        ranked.sort(key=lambda i: (-score(i), -i.day.toordinal(),
                                   i.source.casefold(), i.title.casefold()))
        return ranked

    @property
    def duplicate_count(self) -> int:
        return len(self._in_window()) - len(self.visible())

    def find(self, query: str) -> list:
        """Ranked visible items whose title+text contain every
        query word (case-folded). Empty query matches nothing."""
        words = (query or "").casefold().split()
        if not words:
            return []
        return [i for i in self.visible()
                if all(w in f"{i.title} {i.text}".casefold() for w in words)]

    def brief(self, limit: int = 5) -> list[str]:
        """The brief as plain lines. Every line shows source, date
        and engagement and is labelled unverified: a source saying
        something is not Athena confirming it."""
        if limit <= 0:
            return []
        lines = []
        for i in self.visible()[:limit]:
            eng = int(i.engagement) if i.engagement == int(i.engagement) \
                else i.engagement
            line = (f"[{i.stamp}] {i.source} — {i.title} "
                    f"(engagement: {eng}) [unverified]")
            if i.text:
                line += f" — {i.text}"
            if i.url:
                line += f" ({i.url})"
            lines.append(line)
        return lines
