"""The Council: how several AIs work on Athena without colliding -
and improve each other in the process.

Three mechanisms, all stored in this repo (the shared brain):

1. THE BOARD (council/board.json) - tasks are claimed before they are
   worked. One claimant per task. No claim, no work; two AIs never
   build the same thing twice.

2. THE SUBMISSION LOG (council/submissions.jsonl) - every candidate any
   AI submits to the lab gate is recorded with its verdict and scores.
   From it comes the LEADERBOARD: each AI's adopted/rejected record.
   Reputation here is arithmetic, not vibes.

3. TEACH-BACK - every adopted candidate teaches the others (its lesson
   names what worked); every rejection teaches its proposer (the lesson
   names why it failed). An AI that reads the lessons before working -
   the standing rule - literally starts smarter because of what the
   others did, including their mistakes.

Disputes are settled by writing an eval case, never by arguing:
if two AIs disagree about behaviour, the disagreement becomes a test,
the scoreboard rules, and the loser has learned something concrete.
"""
from __future__ import annotations

import json
import os
import tempfile
import time
from pathlib import Path

from .storage import _file_lock


class Board:
    """Atomic read/modify/write operations for collaborating local agents."""

    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with _file_lock(self.path):
            if not self.path.exists():
                self._save({"tasks": []})

    # Every field Board.add_task writes, and claim/complete update,
    # is a string. Their TYPES are part of the board contract
    # (BOARD-DEEP-1), like every other Athena journal's fields.
    _STRING_FIELDS = ("id", "title", "seat", "detail", "status",
                      "claimed_by", "result")

    # The statuses Board itself writes ("open" from add_task,
    # "claimed" from claim, "done" from complete) plus the legacy
    # "in_progress" spelling claim honours as active ownership.
    # claim/complete branch on status by exact equality, so this
    # VOCABULARY is part of the board contract too (BOARD-STATUS-1),
    # like Lesson.status, Outcome.verdict and the registry's
    # tier/status vocabularies at their boundaries.
    _STATUSES = ("open", "claimed", "in_progress", "done")

    def _load(self) -> dict:
        """Must be called while holding the board lock.

        A structurally malformed board (a non-object document, no
        tasks list, a non-object entry) is corrupt data, reported as
        ValueError like every other board validation - never a raw
        KeyError/TypeError from indexing into it. Hand edits bypass
        Board.add_task (VOICE-1 shipped missing seat/detail), so the
        shape cannot be assumed; entries that ARE objects may still
        lack individual fields, and the readers below tolerate that
        with .get - an entry missing "id" simply never matches.

        The fields an entry DOES carry are deep-validated
        (BOARD-DEEP-1): the document-shape check above let a
        present-but-wrong-typed field through, so "status" as a
        list raised a raw TypeError ("unhashable type") inside
        claim's status-membership test, and "claimed_by" as an
        int/dict/list counted as a named owner who blocked claim
        and complete for everyone - the board was the last Athena
        journal whose entry fields were unvalidated (lessons,
        submissions, outcomes, registry and playbook all validate
        theirs at the boundary). A known field that is present
        must be a string; a missing field stays tolerated.
        """
        data = json.loads(self.path.read_text(encoding="utf-8"))
        if not isinstance(data, dict) \
                or not isinstance(data.get("tasks"), list) \
                or any(not isinstance(t, dict) for t in data["tasks"]):
            raise ValueError(
                "board file is malformed: expected an object with a "
                "tasks list of task objects")
        for task in data["tasks"]:
            for field in Board._STRING_FIELDS:
                if field in task and not isinstance(task[field], str):
                    raise ValueError(
                        "board file is malformed: task entry "
                        f"{task.get('id', '?')!r} has a non-string "
                        f"{field!r}: {task[field]!r}")
            # The status VALUE is validated, not just its type
            # (BOARD-STATUS-1): claim/complete branch on it by
            # exact equality - claim refuses a claimed/in_progress
            # owner and a done task, complete refuses done
            # (COUNCIL-COMPLETE-1) - so a status outside the
            # vocabulary fell through every guard: "Done"/"done "
            # could be re-claimed and its teach-back overwritten,
            # and "Claimed" with another AI's name could be stolen,
            # because the ownership membership test never matched.
            # A missing status stays tolerated, like every field.
            if "status" in task and task["status"] not in Board._STATUSES:
                raise ValueError(
                    "board file is malformed: task entry "
                    f"{task.get('id', '?')!r} has an unknown "
                    f"'status': {task['status']!r} (expected one of "
                    f"{', '.join(Board._STATUSES)})")
        return data

    def _save(self, data: dict) -> None:
        """Commit one complete JSON snapshot, never a truncated partial.

        Write to a temp file on the SAME filesystem, flush its contents,
        then swap with os.replace. The caller owns the board lock.

        The bytes are the repo file's own format (BOARD-FORMAT-2):
        indent=2, raw UTF-8 (ensure_ascii=False), one trailing
        newline - the format council/board.json is committed in now,
        and the same format the playbook and sealed-manifest writers
        use for their committed files. BOARD-FORMAT-1 pinned
        indent=1 / ASCII-escaped / no trailing newline, but the
        committed board has since settled at indent=2, so writing
        indent=1 rewrote the whole ~10,000-line file on every
        claim/add/complete, burying the real change in a formatting
        diff. Verified byte-exact: the committed file equals
        json.dumps(data, indent=2, ensure_ascii=False) + "\\n".
        """
        temp_path = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w", encoding="utf-8", newline="\n",
                dir=self.path.parent, prefix=".athena-", suffix=".tmp",
                delete=False,
            ) as temp:
                temp_path = Path(temp.name)
                json.dump(data, temp, indent=2, ensure_ascii=False)
                temp.write("\n")
                temp.flush()
                os.fsync(temp.fileno())
            os.replace(temp_path, self.path)
        finally:
            if temp_path is not None:
                temp_path.unlink(missing_ok=True)

    def tasks(self) -> list[dict]:
        with _file_lock(self.path):
            return self._load()["tasks"]

    def add_task(self, task_id: str, title: str, seat: str, detail: str = "") -> dict:
        with _file_lock(self.path):
            data = self._load()
            if any(t.get("id") == task_id for t in data["tasks"]):
                raise ValueError(f"task {task_id} already exists")
            task = {"id": task_id, "title": title, "seat": seat, "detail": detail,
                    "status": "open", "claimed_by": "", "result": ""}
            data["tasks"].append(task)
            self._save(data)
            return task

    def claim(self, task_id: str, ai_name: str) -> dict:
        with _file_lock(self.path):
            data = self._load()
            for task in data["tasks"]:
                if task.get("id") == task_id:
                    # Council history uses both "claimed" and "in_progress"
                    # for active ownership; neither can be stolen.
                    if task.get("status") in {"claimed", "in_progress"}:
                        owner = task.get("claimed_by", "")
                        if owner and owner != ai_name:
                            raise ValueError(f"{task_id} already claimed by {owner}")
                    if task.get("status") == "done":
                        raise ValueError(f"{task_id} is already done")
                    task["status"] = "claimed"
                    task["claimed_by"] = ai_name
                    self._save(data)
                    return task
            raise ValueError(f"no task {task_id}")

    def complete(self, task_id: str, ai_name: str, result: str) -> dict:
        with _file_lock(self.path):
            data = self._load()
            for task in data["tasks"]:
                if task.get("id") == task_id:
                    if task.get("claimed_by", "") not in ("", ai_name):
                        raise ValueError(f"{task_id} is claimed by {task.get('claimed_by', '')}, not {ai_name}")
                    # Done is terminal (COUNCIL-COMPLETE-1): claim
                    # already refuses a done task, but complete never
                    # checked the status, so a second complete silently
                    # overwrote the first result - the teach-back
                    # record the board exists to keep - at rc 0.
                    if task.get("status") == "done":
                        raise ValueError(f"{task_id} is already done")
                    task["status"] = "done"
                    task["claimed_by"] = ai_name
                    task["result"] = result
                    self._save(data)
                    return task
            raise ValueError(f"no task {task_id}")


def proposer_name_from_filename(path: str | Path) -> str:
    """proposals/claude_semantic_v1.py -> 'claude' (first token)."""
    return Path(path).stem.split("_")[0].lower()


# A candidate path can itself carry a credential shape (a password
# assignment or an sk- token pasted as the filename). The submission
# log is a persisted record, so a matching path is withheld there -
# and the proposer field is withheld with it, because the proposer is
# DERIVED from the filename's first token and would leak a fragment
# of the same value. Scan, lessons and the seed/proof paths already
# withhold these shapes; the screen lives here, in log_submission
# itself, so every caller is covered.
WITHHELD_CANDIDATE_PATH = (
    "Aegis withheld this candidate path: it carries a "
    "credential-shaped value."
)
WITHHELD_PROPOSER = "withheld"


def candidate_path_carries_credential_shape(path: str | Path) -> bool:
    """True when the candidate path itself matches scan_output.

    scan_output keeps placeholder and format-discussion exemptions,
    so a documented example path still records itself.
    """
    from .security import scan_output

    return bool(scan_output(str(path)))


def log_submission(log_path: str | Path, candidate_path: str | Path,
                   adopted: bool, before: dict, after: dict, reason: str = "") -> dict:
    withheld = candidate_path_carries_credential_shape(candidate_path)
    entry = {
        "ts": time.time(),
        "proposer": (WITHHELD_PROPOSER if withheld
                     else proposer_name_from_filename(candidate_path)),
        "candidate": (WITHHELD_CANDIDATE_PATH if withheld
                      else str(candidate_path)),
        "adopted": adopted,
        "before": before,
        "after": after,
        "reason": reason,
    }
    log_path = Path(log_path)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    # Lock against other local council writers and write a single complete
    # JSONL record. Readers use the same lock to avoid partial records.
    with _file_lock(log_path):
        with log_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")
            f.flush()
            os.fsync(f.fileno())
    return entry


def leaderboard(log_path: str | Path) -> dict[str, dict]:
    """Per-AI record from the submission log: submitted / adopted / rate."""
    stats: dict[str, dict] = {}
    log_path = Path(log_path)
    with _file_lock(log_path):
        lines = log_path.read_text(encoding="utf-8").splitlines() if log_path.exists() else []
    for line in lines:
        if not line.strip():
            continue
        entry = json.loads(line)
        # A malformed log entry (not an object, or missing the fields
        # log_submission always writes) is corrupt data, reported as
        # ValueError - never a raw KeyError/TypeError from indexing.
        # The fields' TYPES are part of the contract too
        # (JOURNAL-DEEP-1): presence alone let proposer null/blank/int
        # count as a named AI, adopted as a string ("false" is truthy)
        # or a list count as an adoption - a leaderboard that lies -
        # and proposer as a list/dict leak "unhashable type" from the
        # stats dict below. log_submission only ever writes a
        # non-blank string proposer and a bool adopted.
        if not isinstance(entry, dict) \
                or "proposer" not in entry or "adopted" not in entry \
                or not isinstance(entry["proposer"], str) \
                or not entry["proposer"].strip() \
                or not isinstance(entry["adopted"], bool):
            raise ValueError(
                "submission log entry is malformed: not an object "
                "with proposer and adopted")
        s = stats.setdefault(entry["proposer"], {"submitted": 0, "adopted": 0, "rate": 0.0})
        s["submitted"] += 1
        s["adopted"] += 1 if entry["adopted"] else 0
    for s in stats.values():
        s["rate"] = round(s["adopted"] / s["submitted"], 3) if s["submitted"] else 0.0
    return stats
