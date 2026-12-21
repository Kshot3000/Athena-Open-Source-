"""Athena's compounding memory.

The one form of self-improvement that demonstrably works today: write down
what reality taught you, read it back *before* the next attempt, and never
let an unverified belief in as a lesson.

A lesson is only admitted with evidence (an eval result, a test run, a
real-world outcome). Hunches go in as ``status="hypothesis"`` and cannot be
used as rules until evidence promotes them.
"""
from __future__ import annotations

import json
import os
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .storage import _file_lock

# Findings stay shape-only, but lesson text and evidence are printed
# by `athena lessons` and returned in Agent.handle's lessons_applied.
# A credential-shaped journal line would otherwise leak through both.
WITHHELD_LESSON = (
    "Aegis withheld this lesson: it carries a credential-shaped value."
)


def lesson_carries_credential_shape(lesson: "Lesson") -> bool:
    """True when any reported lesson field matches scan_output.

    scan_output keeps placeholder and format-discussion exemptions,
    so documentation examples still admit and print.
    """
    from .security import scan_output

    parts = [lesson.text, lesson.evidence, lesson.supersedes, *lesson.tags]
    return any(scan_output(part) for part in parts if part)


@dataclass
class Lesson:
    text: str
    evidence: str                      # what proved it - required, not optional
    source: str = "run"                # eval | test | human | outcome
    status: str = "verified"           # verified | hypothesis | refuted
    tags: list[str] = field(default_factory=list)
    ts: float = field(default_factory=time.time)
    supersedes: str = ""               # text of an older lesson this replaces

    def __post_init__(self) -> None:
        # Field TYPES are part of the journal contract (JOURNAL-DEEP-1):
        # a hand-edited lessons.jsonl entry with a present-but-wrong-
        # typed field used to load fine - text/source/supersedes as
        # ints printed as lessons at rc 0, tags as an int or list of
        # ints and ts as a string/null were stored as-is - and failed
        # only incidentally inside recall, with leaked Python messages
        # ("can only join an iterable", "unsupported operand") naming
        # no malformed entry. Type violations raise TypeError here
        # (the pythonic contract - Memory.add's no-partial-record pin
        # already expects TypeError for tags=[object()]); _read_all
        # normalises construction TypeError to ValueError like every
        # other Athena journal boundary.
        for name in ("text", "evidence", "source", "status", "supersedes"):
            if not isinstance(getattr(self, name), str):
                raise TypeError(f"lesson {name} must be a string")
        if not isinstance(self.tags, list) \
                or any(not isinstance(tag, str) for tag in self.tags):
            raise TypeError("lesson tags must be a list of strings")
        if isinstance(self.ts, bool) \
                or not isinstance(self.ts, (int, float)):
            raise TypeError("lesson ts must be a number")
        if self.status not in {"verified", "hypothesis", "refuted"}:
            raise ValueError(f"unknown lesson status: {self.status}")
        if self.status in {"verified", "refuted"} and not self.evidence.strip():
            raise ValueError("verified and refuted lessons require evidence")


# Lesson field defaults, for comparing journal lines written before a
# field existed (an absent key replays as its dataclass default).
_DEFAULTS = {"source": "run", "status": "verified", "tags": [],
             "supersedes": ""}


class Memory:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)

    def _read_all(self) -> list[Lesson]:
        # Snapshot complete records while local agents may be appending.
        # A shared lock prevents readers seeing a partially written line.
        with _file_lock(self.path):
            lines = (self.path.read_text(encoding="utf-8").splitlines()
                     if self.path.exists() else [])
        out = []
        for line in lines:
            if not line.strip():
                continue
            # A malformed journal entry (a non-object line, missing
            # or extra Lesson fields, a non-string field value) is
            # corrupt data, reported as ValueError like every other
            # Athena journal (board, submissions, outcomes) - never a
            # raw TypeError/AttributeError from Lesson construction.
            # Hand edits and partial writes bypass Memory.add, so the
            # shape cannot be assumed; Lesson's own ValueErrors
            # (unknown status, verified lesson without evidence) and
            # JSONDecodeError (a ValueError) pass through unchanged.
            parsed = json.loads(line)
            if not isinstance(parsed, dict):
                raise ValueError(
                    "lessons file entry is malformed: not a lesson object")
            try:
                out.append(Lesson(**parsed))
            except (TypeError, AttributeError) as e:
                raise ValueError(
                    f"lessons file entry is malformed: {e}") from e
        return out

    def add(self, lesson: Lesson) -> Lesson:
        # Refuse before serialize/lock so a credential-shaped lesson
        # never lands in the journal, including through learn/refute.
        if lesson_carries_credential_shape(lesson):
            raise ValueError(WITHHELD_LESSON)
        # Serialize before locking/writing, so invalid data cannot create
        # a partial journal entry. Serialize a full JSONL event at once.
        event = json.dumps(asdict(lesson), ensure_ascii=False) + "\n"
        # Cooperating local processes hold the same lock for append + fsync.
        # History remains append-only: refutations never erase evidence.
        with _file_lock(self.path):
            # Dedupe-on-append (GROK-LESSON-DEDUPE-1): a loop that re-logs
            # the same outcome every cycle (the lab's frontier-rule
            # rejection reached 47 copies) adds no evidence, only noise
            # in recall and in every AI's mandatory teach-back read. The
            # check runs under the same lock as the append, so two
            # writers cannot both decide "new" for one event.
            if self._replays_latest(lesson):
                return lesson
            with self.path.open("a", encoding="utf-8") as f:
                f.write(event)
                f.flush()
                os.fsync(f.fileno())
        return lesson

    # Fields that decide what an event MEANS on replay; ts only orders.
    _IDENTITY = ("text", "evidence", "source", "status", "tags", "supersedes")

    def _replays_latest(self, lesson: Lesson) -> bool:
        """True when appending ``lesson`` could not change the journal.

        Conservative by construction - only an exact replay of the most
        recent event for this lesson text is skipped:

        * the latest event whose ``text`` equals the new text must match
          on every identity field (a re-verify after a refutation, new
          evidence, a status or tag change all differ, so they append);
        * no LATER event may name that text as its ``text`` or
          ``supersedes`` (a refutation or superseding lesson recorded
          after it changes the replay state, so a repeat appends again);
        * a journal that cannot be read or parsed fails OPEN to the
          historical behaviour - append - so corruption never silently
          swallows a new lesson (Memory._read_all still reports it).

        Caller must hold the journal lock.
        """
        if not self.path.exists():
            return False
        want = {k: getattr(lesson, k) for k in self._IDENTITY}
        try:
            lines = self.path.read_text(encoding="utf-8").splitlines()
        except (OSError, UnicodeDecodeError):
            return False
        for line in reversed(lines):
            if not line.strip():
                continue
            try:
                event = json.loads(line)
            except ValueError:
                return False
            if not isinstance(event, dict):
                return False
            if event.get("text") == lesson.text:
                return all(event.get(k, _DEFAULTS.get(k)) == want[k]
                           for k in self._IDENTITY)
            if event.get("supersedes") == lesson.text:
                return False
        return False

    def learn(self, text: str, evidence: str, **kw) -> Lesson:
        return self.add(Lesson(text=text, evidence=evidence, **kw))

    def active(self) -> list[Lesson]:
        """Replay evidence events in order; hypotheses cannot retire known facts.

        Refutations remove the earlier lesson from active recall without
        erasing its audit trail. Later verification may reinstate a lesson.
        """
        active: dict[str, Lesson] = {}
        for lesson in self._read_all():
            if lesson.status == "verified":
                if lesson.supersedes:
                    active.pop(lesson.supersedes, None)
                active[lesson.text] = lesson
            elif lesson.status == "refuted":
                active.pop(lesson.supersedes or lesson.text, None)
        return list(active.values())

    def recall(self, query: str, limit: int = 5) -> list[Lesson]:
        """Read-before-work: lessons whose text/tags overlap the task."""
        words = {w.strip(".,:;").lower() for w in query.split() if len(w) > 3}
        scored = []
        for lesson in self.active():
            # Hand-edited journals bypass add(). Skip a matching lesson
            # so recall never feeds the secret to the council or back
            # out through handle()'s lessons_applied list.
            if lesson_carries_credential_shape(lesson):
                continue
            hay = (lesson.text + " " + " ".join(lesson.tags)).lower()
            score = sum(1 for w in words if w in hay)
            if score:
                scored.append((score, lesson))
        scored.sort(key=lambda s: -s[0])
        return [l for _, l in scored[:limit]]

    def refute(self, text: str, evidence: str) -> Lesson:
        """Record a refutation and retire the targeted lesson from recall."""
        return self.add(Lesson(text=text, evidence=evidence, status="refuted",
                               supersedes=text))
