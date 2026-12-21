"""Proposers for the Level 3 lab: who writes the candidate code?

Two implementations behind one signature `(source, train_failures) -> str`:

- ``heuristic_proposer`` (offline, default): mines failed tasks for
  distinguishing words and regenerates the subject with a wider keyword
  map. Deterministic and testable.
- ``llm_proposer`` (live): asks the council's proposer model to rewrite
  the subject, with the failures as its brief. Its output faces exactly
  the same safety screen and scoreboard - a fluent model gets no pass
  a heuristic wouldn't.
"""
from __future__ import annotations

import ast
import re

from .improver import STOPWORDS
from .llm import Council, Message

TEMPLATE = '''"""Subject module - rewritten by Athena in the Level 3 lab.
Adopted only after passing the safety screen and the train/holdout
scoreboard in athena/selfmod.py. Previous versions live in git history.
"""

KEYWORDS = {keywords}

FALLBACK = "research"


def classify(text):
    text = text.lower()
    best, best_hits = FALLBACK, 0
    for route, words in KEYWORDS.items():
        hits = sum(1 for w in words if w in text)
        if hits > best_hits:
            best, best_hits = route, hits
    return best
'''


def _current_keywords(source: str) -> dict:
    tree = ast.parse(source)
    for node in tree.body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "KEYWORDS":
            return ast.literal_eval(node.value)
    raise ValueError("subject has no KEYWORDS assignment")


def heuristic_proposer(source: str, failures: list[dict]) -> str:
    keywords = _current_keywords(source)
    existing = {w for words in keywords.values() for w in words}
    for failure in failures:
        for word in re.findall(r"[a-z]+", failure["task"].lower()):
            if len(word) > 3 and word not in STOPWORDS and word not in existing:
                keywords[failure["expected"]].append(word)
                existing.add(word)
    return TEMPLATE.format(keywords=repr(keywords))


_FENCE = re.compile(r"```[ \t]*([A-Za-z0-9_+.-]*)[ \t]*\r?\n(.*?)```", re.DOTALL)
_PYTHON_TAGS = {"", "python", "py", "python3", "py3"}


def extract_module(reply: str) -> str:
    """Pull the candidate module out of a proposer reply.

    A small model (Qwen3.5 4B) rarely returns bare code: it adds a
    reasoning block, a sentence of prose, a ```py or ```python3 fence, or
    a second fence quoting the failures. The lab screen rejects anything
    that is not exactly the subject shape, so extraction only has to be
    faithful and fail closed:

    - a closed leading <think> block is dropped; an unclosed one means the
      reply is reasoning only, so there is no module ("")
    - among closed fences tagged python/py/python3/none, prefer the one
      that defines classify, else the first; other tags (text, json) are
      never code
    - an opening fence that never closes is a cut-off reply: return ""
      (the screen then rejects it) rather than a half-written module
    - no fence at all: the stripped reply itself, for the screen to judge
    """
    text = reply or ""
    stripped = text.lstrip()
    if stripped.startswith("<think>"):
        end = stripped.find("</think>")
        if end < 0:
            return ""
        text = stripped[end + len("</think>"):]
    blocks = [(tag.lower(), body) for tag, body in _FENCE.findall(text)]
    code = [body for tag, body in blocks if tag in _PYTHON_TAGS]
    if code:
        for body in code:
            if "def classify" in body:
                return body.strip()
        return code[0].strip()
    if blocks or "```" in text:
        return ""
    return text.strip()


def llm_proposer(source: str, failures: list[dict], council: Council | None = None) -> str:
    council = council or Council()
    proposer = council.pick("proposer")
    brief = "\n".join(f"- {f['task']} (should be: {f['expected']}, was: {f['got']})" for f in failures)
    reply = proposer.complete(
        [Message("user",
                 "Rewrite this Python module so the failing cases classify correctly. "
                 "Rules: no imports, no file/network/process access, keep a classify(text) "
                 f"function. Return ONLY the full new module code.\n\nFailures:\n{brief}\n\nCurrent code:\n{source}")],
        system="You are Athena's code proposer. Output code only.",
    )
    return extract_module(reply)
