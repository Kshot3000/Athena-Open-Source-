"""Athena agent: recall -> route -> act (verified) -> reflect.

The loop every task goes through. Deliberately boring on purpose: the
excitement belongs in the scoreboard numbers, not in the architecture.
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

from .llm import Council
from .memory import Memory
from .playbook import Playbook

# Findings are shape-only, but the result used to echo the caller's
# task verbatim. `python -m athena demo` dumps that dict, so a
# credential-shaped task blocked at the door still printed the secret.
_WITHHELD_TASK = (
    "Aegis withheld this task: it carries a credential-shaped value."
)


def _reported_task(task: str, scan_output) -> str:
    """Return the task text safe to put in a handle() result.

    scan_output keeps placeholder and format-discussion exemptions,
    so documentation examples still echo. A matching shape is
    replaced; the secret never rides back in the report.
    """
    if scan_output(task):
        return _WITHHELD_TASK
    return task


@dataclass
class Agent:
    root: Path = field(default_factory=lambda: Path(__file__).resolve().parent.parent)
    council: Council = field(default_factory=Council)

    def __post_init__(self) -> None:
        self.memory = Memory(self.root / "data" / "lessons.jsonl")
        self.playbook = Playbook(path=self.root / "data" / "playbook.json")

    def handle(self, task: str) -> dict:
        from .security import (SECURITY_PACK, check_action, scan_output,
                               screen_input)
        findings = screen_input(task)                     # 0. Aegis screen at the door
        if not findings:
            # The door screen judges injection shapes only, so a task
            # carrying a credential-shaped VALUE walked straight to
            # the council (and into recall) while every other entry
            # path - the native chat screen, the renderer, and the
            # serve API - refuses the same turn. Judge the task with
            # the credential-shape scan too (scan_output: placeholder
            # and format-discussion exemptions kept; its excerpts are
            # shape-only, so the value never reaches the findings).
            findings = scan_output(task)
        if findings:
            return {
                "task": _reported_task(task, scan_output),
                "route": "blocked", "verified": False,
                "blocked_by": "aegis",
                "findings": [{"rule": f.rule, "excerpt": f.excerpt} for f in findings],
                "draft": "", "verdict": "BLOCKED: input matched a security rule",
                "proposer": "", "verifier": "", "lessons_applied": [],
                "needs_verification": True, "action_findings": [],
                "output_findings": [],
            }
        lessons = self.memory.recall(task)               # 1. read before work
        route = self.playbook.route(task)                # 2. route by playbook
        result = self.council.run_verified(               # 3. act with recalled evidence
            task, system=SECURITY_PACK,
            lesson_context=[lesson.text for lesson in lessons]
        )
        # Honest labelling: "unverified" is NOT verified.
        verified = result["verdict"].strip() == "OK"
        # Aegis layer 3, live since SEC-3: the ACTION GATE scans the
        # model's draft before anything downstream can treat it as
        # verified work. A draft carrying a destructive/exfil action
        # shape is reported, never silently passed through as OK.
        action_findings = check_action(result["draft"])
        verdict = result["verdict"]
        if action_findings:
            verified = False
            verdict = (f"{verdict} | ACTION GATE: draft matched "
                       + ", ".join(f.rule for f in action_findings))
        # Aegis layer 4 (SEC-4): the OUTPUT SCAN checks the draft for
        # credential-shaped values before anything returns it. A draft
        # carrying a secret shape is WITHHELD (returned empty) and
        # reported - the secret itself never leaves in the draft, the
        # verdict, or the findings (excerpts are shape-only).
        output_findings = scan_output(result["draft"])
        draft = result["draft"]
        if output_findings:
            verified = False
            draft = ""
            verdict = (f"{verdict} | OUTPUT SCAN: draft withheld, "
                       "credential-shaped value matched "
                       + ", ".join(f.rule for f in output_findings))
        return {
            "task": _reported_task(task, scan_output),
            "route": route,
            "needs_verification": self.playbook.needs_verification(task),
            "lessons_applied": [l.text for l in lessons],
            "proposer": result["proposer"],
            "verifier": result["verifier"],
            "draft": draft,
            "verdict": verdict,
            "verified": verified,
            "action_findings": [{"rule": f.rule, "excerpt": f.excerpt}
                                for f in action_findings],
            "output_findings": [{"rule": f.rule, "excerpt": f.excerpt}
                                for f in output_findings],
            # GROK-RUNTIME-ERRORS-1: the classified runtime failure
            # (stage/kind/message/retryable) when a model call failed.
            "failure": result.get("failure"),
        }

    def reflect(self, task: str, outcome: str, evidence: str) -> None:
        """4. After real work: only outcomes with evidence become lessons."""
        self.memory.learn(text=f"{task}: {outcome}", evidence=evidence,
                          source="outcome", tags=[self.playbook.route(task)])
