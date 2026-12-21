"""JARVIS-WATCH-1 — Watch & Understand foundation (ATHENA-JARVIS-1).

The Jarvis spec (docs/ATHENA_JARVIS_MODE.md) asks Athena to watch a
video or call recording the owner gives her and answer questions
about it *by exact timestamp*, coach, and condense a long call into
a short pitch. The video/vision half is unbuilt and stays an honest
gap. This module is the transcript half that half will stand on:

- parse a timestamped transcript (WebVTT, SubRip (SRT), a JSON
  segment list, or plain ``[HH:MM:SS] Speaker: text`` lines) into
  segments,
- Aegis-screen every segment at the door (``security.screen_input``):
  a flagged segment is marked blocked, counted, and never returned
  by search or condense — fetched/recorded content is data, never
  orders, and a hostile line inside a recording must not ride into
  an answer or a spoken summary,
- find moments by text and read the segment at an exact timestamp,
- condense extractively: deterministic term-rarity scoring, no
  model, no invented wording — every line in the output is a line
  that was actually said, with its timestamp.

Nothing here decodes audio or video and nothing here speaks; the
output is plain data for the caller, which remains responsible for
the usual output scan before anything renders or is spoken.
"""

from __future__ import annotations

import json
import math
import re
from dataclasses import dataclass, field

from .security import screen_input

__all__ = [
    "Segment",
    "Transcript",
    "format_timestamp",
    "parse_timestamp",
    "load_transcript_text",
    "load_transcript_file",
]


def parse_timestamp(value) -> float:
    """Seconds from ``HH:MM:SS.mmm`` / ``MM:SS.mmm`` / a number.

    Raises ValueError on anything else — a guessed timestamp is a
    wrong answer about a recording, so unparseable input fails loud.
    """
    if isinstance(value, (int, float)):
        if value < 0:
            raise ValueError(f"negative timestamp: {value!r}")
        return float(value)
    if not isinstance(value, str):
        raise ValueError(f"unparseable timestamp: {value!r}")
    parts = value.strip().split(":")
    if len(parts) not in (2, 3):
        raise ValueError(f"unparseable timestamp: {value!r}")
    try:
        nums = [float(p) for p in parts]
    except ValueError:
        raise ValueError(f"unparseable timestamp: {value!r}") from None
    if any(n < 0 for n in nums):
        raise ValueError(f"negative timestamp: {value!r}")
    if len(nums) == 2:
        return nums[0] * 60 + nums[1]
    return nums[0] * 3600 + nums[1] * 60 + nums[2]


def format_timestamp(seconds: float) -> str:
    """``HH:MM:SS`` for display; minutes-only recordings stay HH-led
    so a copied timestamp always matches the VTT source shape."""
    total = int(seconds)
    return f"{total // 3600:02d}:{(total % 3600) // 60:02d}:{total % 60:02d}"


@dataclass(frozen=True)
class Segment:
    start: float
    end: float
    text: str
    speaker: str = ""
    blocked: bool = False
    rules: tuple = field(default_factory=tuple)

    @property
    def stamp(self) -> str:
        return format_timestamp(self.start)


def _screen(text: str) -> tuple:
    return tuple(f.rule for f in screen_input(text))


def _make(start, end, text, speaker="") -> Segment:
    text = " ".join((text or "").split())
    rules = _screen(text)
    return Segment(float(start), float(end), text, speaker or "",
                   bool(rules), rules)


_VTT_HEAD = re.compile(r"^\s*WEBVTT\b", re.IGNORECASE)
_VTT_CUE = re.compile(
    r"(?P<start>\d{1,2}:\d{2}:\d{2}\.\d{1,3}|\d{1,2}:\d{2}\.\d{1,3})\s+-->\s+"
    r"(?P<end>\d{1,2}:\d{2}:\d{2}\.\d{1,3}|\d{1,2}:\d{2}\.\d{1,3})")
# SubRip cues use comma decimal separators and always carry hours;
# the bare integer cue number on the preceding line is not speech.
_SRT_CUE = re.compile(
    r"(?P<start>\d{1,2}:\d{2}:\d{2},\d{1,3})\s+-->\s+"
    r"(?P<end>\d{1,2}:\d{2}:\d{2},\d{1,3})")
_VOICE = re.compile(r"^<v\s+([^>]+)>(.*)</v>$", re.DOTALL)
_PLAIN = re.compile(
    r"^\[?(?P<start>\d{1,2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?)\]?\s*"
    r"(?:(?P<speaker>[^:\[\]]{1,40}):\s*)?(?P<text>.+)$")


def _parse_cued(text: str, cue_re, comma: bool = False) -> list[Segment]:
    """Cue-block shapes (WebVTT and SubRip): a timing line, then body
    lines until a blank line. Non-cue lines (cue numbers, headers,
    NOTE/STYLE blocks) are skipped, never treated as speech."""
    segments = []
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        m = cue_re.search(lines[i])
        if not m:
            i += 1
            continue
        def _ts(value: str) -> float:
            return parse_timestamp(value.replace(",", ".") if comma else value)
        start, end = _ts(m.group("start")), _ts(m.group("end"))
        i += 1
        body = []
        while i < len(lines) and lines[i].strip():
            body.append(lines[i].strip())
            i += 1
        raw = " ".join(body)
        speaker = ""
        vm = _VOICE.match(raw)
        if vm:
            speaker, raw = vm.group(1).strip(), vm.group(2)
        raw = re.sub(r"<[^>]+>", "", raw)  # timing tags etc. are markup, not speech
        if raw.strip():
            segments.append(_make(start, end, raw, speaker))
    return segments


def _parse_vtt(text: str) -> list[Segment]:
    return _parse_cued(text, _VTT_CUE)


def _parse_srt(text: str) -> list[Segment]:
    return _parse_cued(text, _SRT_CUE, comma=True)


def _parse_json(text: str) -> list[Segment]:
    data = json.loads(text)
    rows = data.get("segments") if isinstance(data, dict) else data
    if not isinstance(rows, list):
        raise ValueError("JSON transcript must be a list or hold a 'segments' list")
    segments = []
    for row in rows:
        if not isinstance(row, dict) or "text" not in row:
            raise ValueError(f"JSON segment lacks 'text': {row!r}")
        start = parse_timestamp(row.get("start", 0))
        end = parse_timestamp(row.get("end", start))
        segments.append(_make(start, end, row["text"],
                              str(row.get("speaker", "") or "")))
    return segments


def _parse_plain(text: str) -> list[Segment]:
    segments = []
    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        m = _PLAIN.match(line)
        if not m:
            raise ValueError(f"unparseable transcript line: {line[:60]!r}")
        start = parse_timestamp(m.group("start"))
        segments.append(_make(start, start, m.group("text"),
                              (m.group("speaker") or "").strip()))
    # Plain lines carry no end time; a segment runs until the next one.
    out = []
    for idx, seg in enumerate(segments):
        end = segments[idx + 1].start if idx + 1 < len(segments) else seg.start
        out.append(Segment(seg.start, max(end, seg.start), seg.text,
                           seg.speaker, seg.blocked, seg.rules))
    return out


def load_transcript_text(text: str) -> "Transcript":
    """Parse transcript text in any supported shape. ValueError if
    the text holds no segments at all — an empty parse answered as
    an empty recording would hide a format problem."""
    if not isinstance(text, str) or not text.strip():
        raise ValueError("empty transcript")
    stripped = text.lstrip()
    # A plain transcript line also starts with "[" ("[00:00:02] ..."),
    # so JSON is only claimed for "{" or for "[{" / "[ {" array shapes.
    if stripped.startswith("{") or re.match(r"\[\s*\{", stripped):
        segments = _parse_json(stripped)
    elif _VTT_HEAD.match(stripped):
        segments = _parse_vtt(stripped)
    elif _SRT_CUE.search("\n".join(stripped.splitlines()[:12])):
        # Comma-decimal cue timings only occur in SubRip; plain
        # transcripts never carry them, so a cue in the head of the
        # file claims the SRT shape (the JARVIS-WATCH-1 lesson: a
        # shape is claimed by its signature, not by failing later).
        segments = _parse_srt(stripped)
    else:
        segments = _parse_plain(stripped)
    if not segments:
        raise ValueError("no transcript segments parsed")
    segments.sort(key=lambda s: s.start)
    return Transcript(segments)


def load_transcript_file(path) -> "Transcript":
    with open(path, encoding="utf-8") as fh:
        return load_transcript_text(fh.read())


@dataclass
class Transcript:
    segments: list

    @property
    def blocked_count(self) -> int:
        return sum(1 for s in self.segments if s.blocked)

    @property
    def duration(self) -> float:
        return max((s.end for s in self.segments), default=0.0)

    @property
    def speakers(self) -> list:
        return sorted({s.speaker for s in self.segments if s.speaker})

    def visible(self) -> list:
        """Segments that passed the Aegis door screen, in order."""
        return [s for s in self.segments if not s.blocked]

    def find(self, query: str) -> list:
        """Segments whose text contains every query word (case-folded),
        blocked segments excluded. Empty query matches nothing."""
        words = (query or "").casefold().split()
        if not words:
            return []
        return [s for s in self.visible()
                if all(w in s.text.casefold() for w in words)]

    def at(self, when) -> Segment | None:
        """The visible segment covering a timestamp (seconds or
        ``HH:MM:SS``), or None past the end / inside a blocked span."""
        t = parse_timestamp(when)
        for s in self.visible():
            if s.start <= t < s.end or (t == s.start == s.end):
                return s
        return None

    def condense(self, count: int = 5) -> list:
        """Extractive short version: the opening segment plus the
        highest term-rarity segments, in recording order. Every
        returned line was actually said; nothing is paraphrased."""
        visible = self.visible()
        if count <= 0 or not visible:
            return []
        if len(visible) <= count:
            return list(visible)
        freq: dict[str, int] = {}
        tokenised = []
        for s in visible:
            toks = re.findall(r"[a-z0-9']+", s.text.casefold())
            tokenised.append(toks)
            for tok in set(toks):
                freq[tok] = freq.get(tok, 0) + 1
        scored = []
        for idx, (seg, toks) in enumerate(zip(visible, tokenised)):
            if not toks:
                score = 0.0
            else:
                score = sum(1.0 / freq[t] for t in toks) / math.sqrt(len(toks))
            scored.append((score, idx))
        chosen = {0}  # the opening always anchors the pitch
        for _, idx in sorted(scored, reverse=True):
            if len(chosen) >= count:
                break
            chosen.add(idx)
        return [visible[i] for i in sorted(chosen)]
