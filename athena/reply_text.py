"""Reasoning blocks never become the answer (GROK-REASONING-STRIP-1).

Qwen-family reasoning models think before they answer. A server that
splits the reasoning out (llama.cpp/LM Studio with a reasoning parser)
puts it in ``message.reasoning_content`` and keeps ``message.content``
clean. A server that does not - no reasoning parser, or a chat template
that injects the opening ``<think>`` into the prompt (the Qwen
*-Thinking templates do) - returns the chain of thought inline:

    "<think>...reasoning...</think>\\n\\nthe answer"
    "...reasoning...</think>\\n\\nthe answer"          (injected open tag)

Returned unchanged, that whole string became the draft: shown and
spoken as the answer, routed by ``parse_route`` (the first route word
in the *reasoning* wins), scanned as the draft and fed to codefix's
``extract_code``. This module returns only the answer.

Fail closed: a reply that is ONLY reasoning (an unclosed ``<think>``,
nothing after ``</think>``, or empty content beside a non-empty
``reasoning_content`` - the token budget ran out while thinking) raises
``ReasoningOnlyReply`` (a RuntimeError, the provider layer's error
type) instead of returning reasoning or an empty string as the answer.

Only ONE leading block is removed. Known limit: with an injected open
tag and a budget that ran out mid-reasoning there is no tag at all, so
that reply cannot be told apart from an answer; a reasoning parser on
the server (reasoning_content) is the robust setup. A ``<think>`` that appears later in
an answer (an answer explaining the tag) is the answer's own text and
is left alone. Pure string code: no I/O, nothing executed.
"""
from __future__ import annotations

import re

_OPEN = re.compile(r"<think(?:ing)?>", re.IGNORECASE)
_CLOSE = re.compile(r"</think(?:ing)?>", re.IGNORECASE)
# Without an opening tag the reply starts inside injected reasoning, and
# the templates that do this follow the closing tag with a newline. Requiring that newline keeps a plain answer that merely mentions
# the tag inline ("close it with </think>.") intact.
_INJECTED_CLOSE = re.compile(r"</think(?:ing)?>[ \t]*\r?\n", re.IGNORECASE)

REASONING_ONLY = ("returned only reasoning and no answer - the model "
                  "likely ran out of tokens while thinking; raise the "
                  "output token budget or lower the reasoning level")


class ReasoningOnlyReply(RuntimeError):
    """The model produced reasoning but no answer."""


def answer_text(content: str, reasoning: object = None,
                who: str = "provider") -> str:
    """The answer part of one chat reply ``content``.

    ``reasoning`` is the server's separate ``reasoning_content`` (or
    None). ``who`` names the model in the error message.
    """
    if not isinstance(content, str):
        raise TypeError("content must be a string")
    has_split_reasoning = isinstance(reasoning, str) and bool(reasoning.strip())
    stripped_block = False
    body = content
    lead = content.lstrip()
    opened = _OPEN.match(lead)
    if opened:
        close = _CLOSE.search(lead, opened.end())
        if close is None:
            raise ReasoningOnlyReply(
                f"{who} {REASONING_ONLY} (unclosed <think> block)")
        body = lead[close.end():]
        stripped_block = True
    else:
        close = _INJECTED_CLOSE.search(content)
        # Injected opening tag: the reply starts inside the reasoning,
        # so the FIRST closing tag ends it - but only when no opening
        # tag precedes it (then it is not a leading block at all).
        if close is not None and not _OPEN.search(content, 0, close.start()):
            body = content[close.end():]
            stripped_block = True
    if stripped_block:
        body = body.lstrip()
    if (stripped_block or has_split_reasoning) and not body.strip():
        raise ReasoningOnlyReply(f"{who} {REASONING_ONLY}")
    return body
