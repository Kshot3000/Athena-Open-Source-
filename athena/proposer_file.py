"""The external proposer protocol.

Any AI - Muse, Grok, ChatGPT, a future model - can sit in the
proposer's seat without an API key or any special access:

  1. Read the current subject and the train failures Athena reports.
  2. Write a complete candidate module to `proposals/<name>.py`.
  3. Submit it:  python3 -m athena lab --candidate proposals/<name>.py

The candidate then faces the identical gauntlet as any internal
proposer: a static contract screen (literal KEYWORDS/FALLBACK data
plus the exact fixed classifier AST - the candidate's Python is
never executed) and the multi-suite lab gate scoreboard.
The proposer's identity and reputation buy it nothing. That is the
protocol's whole point - and it is how Kyle's multi-AI council works
on Athena herself.
"""
from __future__ import annotations

from pathlib import Path


def proposer_from_file(path: str | Path):
    """Return a proposer callable that always submits this file's code."""
    # Explicit UTF-8: a binary/garbled candidate must fail as an unreadable
    # file (UnicodeDecodeError, a ValueError -> the CLI's rc 2 usage error),
    # not decode as locale text and slip past the readability guard. On
    # Windows the default codec (cp1252) would otherwise decode most byte
    # patterns, so the CLI-CANDIDATE-1 guard would be silently bypassed.
    source = Path(path).read_text(encoding="utf-8")

    def propose(current_source: str, train_failures: list[dict]) -> str:
        return source

    return propose
