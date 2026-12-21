"""Constrained, non-executing contract for external lab proposals.

External AI candidates may change routing DATA only. Their source is never
imported, compiled, or executed during evaluation. Any future experiments
that execute arbitrary Python belong in an isolated VM, not this lab.
"""
from __future__ import annotations

import ast
from dataclasses import dataclass

ROUTES = frozenset({"finance", "code", "research", "ops"})
MAX_SOURCE_BYTES = 65_536
MAX_KEYWORDS_PER_ROUTE = 128
MAX_KEYWORD_LENGTH = 64
MAX_TASK_LENGTH = 16_384

# The classifier algorithm is fixed by Athena, not by a candidate.
_CLASSIFIER = """\
def classify(text):
    text = text.lower()
    best, best_hits = FALLBACK, 0
    for route, words in KEYWORDS.items():
        hits = sum(1 for w in words if w in text)
        if hits > best_hits:
            best, best_hits = route, hits
    return best
"""
_CLASSIFIER_AST = ast.dump(ast.parse(_CLASSIFIER).body[0], include_attributes=False)


@dataclass(frozen=True)
class StaticSubject:
    keywords: dict[str, tuple[str, ...]]
    fallback: str

    def classify(self, task: str) -> str:
        if not isinstance(task, str) or len(task) > MAX_TASK_LENGTH:
            raise ValueError("task must be a bounded string")
        text = task.lower()
        best, best_hits = self.fallback, 0
        for route, words in self.keywords.items():
            hits = sum(1 for word in words if word in text)
            if hits > best_hits:
                best, best_hits = route, hits
        return best


def parse_subject(source: str) -> StaticSubject:
    """Parse only literal keyword maps + the exact fixed classifier template.

    In particular, no calls, comprehensions, imports, decorators, class
    definitions, top-level expressions, or arbitrary function bodies run.
    Parsing with ast.literal_eval does not evaluate Python expressions.
    """
    if not isinstance(source, str) or len(source.encode("utf-8")) > MAX_SOURCE_BYTES:
        raise ValueError("subject source is not a bounded UTF-8 string")
    try:
        tree = ast.parse(source)
    except (SyntaxError, ValueError, RecursionError) as exc:
        raise ValueError(f"invalid Python syntax: {exc}") from exc

    body = tree.body[:]
    if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant) and isinstance(body[0].value.value, str):
        body.pop(0)  # A module docstring is harmless metadata.

    if len(body) != 3:
        raise ValueError("subject must contain only KEYWORDS, FALLBACK and classify")

    values = {}
    for stmt in body[:2]:
        if not isinstance(stmt, ast.Assign) or len(stmt.targets) != 1 or not isinstance(stmt.targets[0], ast.Name):
            raise ValueError("subject configuration must use literal assignments")
        name = stmt.targets[0].id
        if name not in {"KEYWORDS", "FALLBACK"} or name in values:
            raise ValueError("unexpected or repeated subject assignment")
        try:
            values[name] = ast.literal_eval(stmt.value)
        except (ValueError, TypeError, SyntaxError, RecursionError, MemoryError) as exc:
            raise ValueError("subject configuration must be literal data") from exc

    if set(values) != {"KEYWORDS", "FALLBACK"}:
        raise ValueError("KEYWORDS and FALLBACK are required")
    if ast.dump(body[2], include_attributes=False) != _CLASSIFIER_AST:
        raise ValueError("classify function must match the fixed safe template")

    raw = values["KEYWORDS"]
    if not isinstance(raw, dict) or set(raw) != ROUTES:
        raise ValueError("KEYWORDS must map exactly the four known routes")
    if not isinstance(values["FALLBACK"], str) or values["FALLBACK"] not in ROUTES:
        raise ValueError("FALLBACK must be a known route")

    keywords = {}
    for route, words in raw.items():
        if not isinstance(words, list) or len(words) > MAX_KEYWORDS_PER_ROUTE:
            raise ValueError(f"keywords for {route} must be a bounded list")
        if any(not isinstance(word, str) or not word or len(word) > MAX_KEYWORD_LENGTH
               for word in words):
            raise ValueError(f"invalid keyword in {route}")
        keywords[route] = tuple(words)

    return StaticSubject(keywords=keywords, fallback=values["FALLBACK"])
