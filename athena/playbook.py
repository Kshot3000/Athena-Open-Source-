"""The playbook: the part of Athena that is allowed to change itself.

Athena does NOT rewrite its own core code unsupervised, and it cannot
retrain model weights. What it *can* improve - measurably, reversibly -
is its playbook: routing rules, keyword maps, verification requirements
and working strategies, stored as data (JSON), versioned in git.

Every playbook change must earn its place on the eval scoreboard
(see evals.py / improver.py) or it is rejected and the rejection itself
becomes a lesson.
"""
from __future__ import annotations

import copy
import json
from pathlib import Path


DEFAULT_PLAYBOOK = {
    "version": 1,
    # keyword -> route. Starts deliberately incomplete: the improvement
    # loop's job is to complete it from observed failures, not guesses.
    "routes": {
        "finance": ["invoice", "payment"],
        "code": ["bug", "test"],
        "research": ["compare", "history"],
        "ops": ["server", "deploy"],
    },
    # routes that must get a second-model verification pass
    "verify_routes": ["finance"],
    "fallback_route": "research",
}


def _validate_playbook(data) -> None:
    """Normalise a malformed playbook to ValueError at load.

    CLI-STARTUP-1 checked the outer shape (a non-object document, a
    non-object "routes"); the deeper shape was still trusted, so a
    hand-edited playbook loaded cleanly and failed - or silently
    mis-scored - at route() time (CLI-PLAYBOOK-1): missing "routes"
    or "fallback_route" (KeyError in route), a route's keywords as
    an int (TypeError in route) or as a plain string (no error at
    all: route() iterates the string's characters, so a keyword
    "matches" when any single letter appears in the task), a
    non-string keyword entry, a non-string fallback, and
    "verify_routes" in any non-list-of-strings shape (an int
    TypeErrors in needs_verification; a string silently does
    substring membership). CLI-PLAYBOOK-2 adds the field that sweep
    missed: "version", which the improver increments and quotes -
    a non-int version failed mid-cycle or was silently adopted
    (1.5 -> "Playbook v2.5 adopted"). The playbook is Athena's own writable
    data and is also hand-edited, so its shape cannot be assumed -
    every malformed shape is ValueError here, like every other
    Athena data file.
    """
    if not isinstance(data, dict):
        raise ValueError(
            "playbook file is malformed: not a playbook object")
    if "version" in data:
        # "version" is the one field CLI-PLAYBOOK-1 missed
        # (CLI-PLAYBOOK-2): it is not decoration - the improver's
        # proposer does arithmetic on it (candidate["version"] + 1)
        # and the adoption lesson quotes it ("Playbook v{version}
        # adopted"). A string/list/dict/null version loaded cleanly,
        # scored as healthy at eval, then failed mid-cycle on the +1
        # with a raw TypeError naming no field; a float version
        # (1.5) was silently adopted and written back as 2.5; a bool
        # (true) silently became 2 - bool is an int subclass but not
        # a counter (the Lesson/Outcome/ModelSpec rule). A missing
        # version stays allowed: the improver explicitly defaults
        # it to 1, so absence is a handled shape, not corruption.
        version = data["version"]
        if isinstance(version, bool) or not isinstance(version, int) \
                or version < 1:
            raise ValueError(
                "playbook file is malformed: 'version' is not a "
                f"positive integer counter: {version!r}")
    routes = data.get("routes")
    if not isinstance(routes, dict):
        raise ValueError(
            "playbook file is malformed: 'routes' is not an object")
    for route, keywords in routes.items():
        if not isinstance(keywords, list) or not all(
                isinstance(k, str) for k in keywords):
            raise ValueError(
                f"playbook file is malformed: keywords for route "
                f"{route!r} are not a list of strings")
    fallback = data.get("fallback_route")
    if not isinstance(fallback, str) or not fallback:
        raise ValueError(
            "playbook file is malformed: 'fallback_route' is not "
            "a route name")
    verify = data.get("verify_routes", [])
    if not isinstance(verify, list) or not all(
            isinstance(r, str) for r in verify):
        raise ValueError(
            "playbook file is malformed: 'verify_routes' is not "
            "a list of route names")


class Playbook:
    def __init__(self, data: dict | None = None, path: str | Path | None = None):
        self.path = Path(path) if path else None
        if self.path and self.path.exists():
            loaded = json.loads(self.path.read_text())
            _validate_playbook(loaded)
            self.data = loaded
        else:
            self.data = copy.deepcopy(data or DEFAULT_PLAYBOOK)
            _validate_playbook(self.data)

    def route(self, task: str) -> str:
        text = task.lower()
        best, best_hits = self.data["fallback_route"], 0
        for route, keywords in self.data["routes"].items():
            hits = sum(1 for k in keywords if k in text)
            if hits > best_hits:
                best, best_hits = route, hits
        return best

    def needs_verification(self, task: str) -> bool:
        return self.route(task) in self.data.get("verify_routes", [])

    def snapshot(self) -> dict:
        return copy.deepcopy(self.data)

    def restore(self, snapshot: dict) -> None:
        self.data = copy.deepcopy(snapshot)

    def save(self) -> None:
        if self.path:
            self.path.write_text(json.dumps(self.data, indent=2) + "\n")
