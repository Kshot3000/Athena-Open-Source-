"""Name the real runtime failure behind a model call (GROK-RUNTIME-ERRORS-1).

The bundled model is Qwen3.5 4B behind a local llama.cpp server with a
4,096-token window. Its most common failures are a server that is not
started yet, a model that is still loading, and a prompt that no
longer fits the window. Before this module every one of them reached
the user as the same line, e.g.

    unverified: proposer qwen3.5-4b unavailable (HTTPError: HTTP Error
    400: Bad Request); fell back to mock, no live cross-check

which says "unavailable" about a server that answered, and hides the
one fact the user needs (start a new chat / shorten the message). The
model-security battery also re-sent a permanent 400 three times with
a 10 s sleep between attempts.

``classify(exc)`` maps an exception from a provider call to a small
fixed vocabulary of kinds, a short actionable message, and whether a
retry can help. It never echoes the server's error body (only its
type, and the two token counts llama-server reports as integers), so
nothing the prompt carried can leak into a verdict or a log line.
Matching is plain substring tests on a bounded, lower-cased string:
no regular expressions.
"""
from __future__ import annotations

import asyncio
import json
import socket
import urllib.error
from dataclasses import asdict, dataclass

# Upper bound on the error body read from a failed HTTP call. llama.cpp,
# Ollama, LM Studio and OpenAI error bodies are a few hundred bytes.
MAX_ERROR_BODY = 8192
# Upper bound on the text the substring tests look at.
_MAX_SCAN = 2000

KINDS = (
    "context_overflow",    # prompt + output budget exceed the window
    "model_loading",       # server is up, model not ready yet (503)
    "model_missing",       # server does not serve that model (404)
    "auth_rejected",       # server refused the API key (401/403)
    "key_missing",         # the key's env var is not set
    "not_configured",      # no endpoint in the model registry
    "request_rejected",    # any other 4xx
    "server_error",        # 5xx / 429: the server failed or is busy
    "server_not_started",  # connection refused: nothing listening
    "unreachable",         # other network failure
    "timeout",             # no answer within the provider timeout
    "bad_reply",           # 2xx with a body that is not a chat reply
    "cancelled",           # the caller cancelled the request
    "unknown",
)

# Kinds where the server itself answered: calling the provider
# "unavailable" would be wrong for these.
ANSWERED_KINDS = frozenset({
    "context_overflow", "model_loading", "model_missing", "auth_rejected",
    "request_rejected", "server_error", "bad_reply",
})

# Kinds where waiting and re-sending the same request can succeed.
RETRYABLE_KINDS = frozenset({
    "model_loading", "server_error", "server_not_started", "unreachable",
    "timeout",
})

_CONTEXT_TYPES = ("exceed_context_size_error", "context_length_exceeded")
_CONTEXT_PHRASES = (
    "exceeds the available context size", "context size", "context length",
    "context window", "maximum context", "too many tokens",
    "input is too large", "prompt is too long",
)
_LOADING_PHRASES = ("loading model", "model is loading", "still loading")
_MISSING_PHRASES = ("model_not_found", "model not found", "not found",
                    "no such model", "does not exist")


@dataclass(frozen=True)
class RuntimeFailure:
    kind: str
    message: str
    retryable: bool

    def describe(self) -> str:
        return f"{self.kind} - {self.message}"

    def as_dict(self) -> dict:
        return asdict(self)


def remember_error_body(exc: urllib.error.HTTPError) -> str:
    """Read (once, bounded) and stash the body of a failed HTTP call.

    Called by the provider layer at the raise site, while the response
    is still open, so classify() can see llama-server's error type
    later. Never raises; returns the decoded text ('' if unreadable)."""
    cached = getattr(exc, "athena_error_body", None)
    if isinstance(cached, str):
        return cached
    text = ""
    try:
        raw = exc.read(MAX_ERROR_BODY) if exc.fp is not None else b""
        if isinstance(raw, bytes):
            text = raw.decode("utf-8", "replace")
    except Exception:  # a dead socket must not mask the real error
        text = ""
    try:
        exc.athena_error_body = text
    except Exception:
        pass
    return text


def _error_fields(body: str) -> tuple[str, str, dict]:
    """(type, message, error-object) from an OpenAI-style error body."""
    try:
        data = json.loads(body) if body else None
    except ValueError:
        return "", body[:_MAX_SCAN], {}
    if not isinstance(data, dict):
        return "", "", {}
    err = data.get("error")
    if isinstance(err, str):
        return "", err, {}
    if isinstance(err, dict):
        etype = err.get("type") if isinstance(err.get("type"), str) else ""
        code = err.get("code") if isinstance(err.get("code"), str) else ""
        msg = err.get("message") if isinstance(err.get("message"), str) else ""
        return (etype + " " + code).strip(), msg, err
    msg = data.get("message") or data.get("detail") or ""
    return "", msg if isinstance(msg, str) else "", {}


def _count(err: dict, key: str) -> int | None:
    value = err.get(key)
    if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
        return value
    return None


def _http(exc: urllib.error.HTTPError, key_env: str) -> RuntimeFailure:
    code = exc.code if isinstance(exc.code, int) else 0
    etype, emsg, err = _error_fields(remember_error_body(exc))
    low = (etype + " " + emsg)[:_MAX_SCAN].lower()
    if any(t in low for t in _CONTEXT_TYPES) \
            or any(p in low for p in _CONTEXT_PHRASES):
        prompt, window = _count(err, "n_prompt_tokens"), _count(err, "n_ctx")
        sizes = (f" ({prompt} prompt tokens, window {window})"
                 if prompt is not None and window is not None else "")
        return RuntimeFailure(
            "context_overflow",
            f"the conversation no longer fits the model's context "
            f"window{sizes}; start a new chat or send a shorter message",
            False)
    if code == 503 or any(p in low for p in _LOADING_PHRASES):
        return RuntimeFailure(
            "model_loading",
            "the model server is still loading the model; wait a moment "
            "and try again", True)
    if code in (401, 403):
        where = f"${key_env}" if key_env else "the provider's key variable"
        return RuntimeFailure(
            "auth_rejected",
            f"the model server rejected the API key; check {where} "
            f"against the server's key", False)
    if code == 404 or ("model" in low
                       and any(p in low for p in _MISSING_PHRASES)):
        return RuntimeFailure(
            "model_missing",
            "the server does not serve the requested model; load it or "
            "fix the model name in the registry (athena/models.json)",
            False)
    if code in (408, 504):
        return RuntimeFailure(
            "timeout", f"the model server timed out (HTTP {code}); try "
            "again or send a shorter message", True)
    if code == 429 or code >= 500:
        return RuntimeFailure(
            "server_error", f"the model server failed or is busy (HTTP "
            f"{code}); try again in a moment", True)
    return RuntimeFailure(
        "request_rejected", f"the model server rejected the request "
        f"(HTTP {code})", False)


def _is_timeout(reason: object) -> bool:
    return isinstance(reason, (TimeoutError, socket.timeout)) or (
        isinstance(reason, str) and "timed out" in reason.lower())


def classify(exc: BaseException, key_env: str = "") -> RuntimeFailure:
    """Map one provider-call exception to a RuntimeFailure."""
    if isinstance(exc, (KeyboardInterrupt, asyncio.CancelledError)):
        return RuntimeFailure(
            "cancelled", "the request was cancelled before the model "
            "answered", False)
    if isinstance(exc, urllib.error.HTTPError):  # before URLError
        return _http(exc, key_env)
    reason: object = exc
    if isinstance(exc, urllib.error.URLError):
        reason = exc.reason
    if _is_timeout(reason):
        return RuntimeFailure(
            "timeout", "the model did not answer within the time limit; "
            "a 4B model on a slow CPU needs a shorter request or a "
            "longer timeout", True)
    text = str(reason)[:_MAX_SCAN].lower()
    if isinstance(reason, ConnectionRefusedError) or "refused" in text:
        return RuntimeFailure(
            "server_not_started", "nothing is listening at the model "
            "endpoint; start the local model server and try again", True)
    if isinstance(reason, socket.gaierror):
        return RuntimeFailure(
            "unreachable", "the model endpoint's host name does not "
            "resolve; check the endpoint in the registry", False)
    if isinstance(exc, urllib.error.URLError) \
            or isinstance(reason, ConnectionError):
        return RuntimeFailure(
            "unreachable", "the model endpoint could not be reached; "
            "check that the server is running", True)
    if isinstance(exc, RuntimeError):
        if "unreadable response" in text:
            return RuntimeFailure(
                "bad_reply", "the server answered, but not with a chat "
                "reply; is it an OpenAI-compatible model server?", False)
        if "set $" in text and "first" in text:
            return RuntimeFailure(
                "key_missing", "the model server's key is not set in this "
                "environment", False)
        if "no endpoint configured" in text:
            return RuntimeFailure(
                "not_configured", "no endpoint is configured for this "
                "model in the registry", False)
    return RuntimeFailure("unknown", f"unexpected {type(exc).__name__}",
                          False)
