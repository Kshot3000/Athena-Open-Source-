"""WORKBENCH-SERVE-1: an explicit, authenticated, same-device API for
one Athena registry model (re-slice of PR #56 item 1 on current main).

`python -m athena serve` fronts ONE local-class registry model whose
upstream is itself a numeric-loopback server, and exposes it to other
programs on the same device at http://127.0.0.1:<port>/v1:

  GET  /health              liveness only, no auth
  GET  /v1/models           the one served registry id (bearer auth)
  POST /v1/chat/completions one complete text reply (bearer auth)

The bearer token comes only from the launch environment
(ATHENA_LOCAL_API_TOKEN) and is never written to the repo, the
registry or a log. Requests must arrive directly from a same-device
client: exact loopback Host, no Origin header (a browser page is not
an API client), one generation at a time. Aegis screens inputs
(screen_input), including a known shape split across neighbouring
messages, and refuses credential-shaped values pasted into the
conversation (scan_output, the native chat screen's parity rule),
even when the value is split across messages; request headers and bodies
must arrive within wall-clock read deadlines, and replies are withheld when they
carry a protected token or a known credential shape (scan_output).
Text generation only: no tools, no streaming, no LAN or multi-user
access.
"""
from __future__ import annotations

import hmac
import json
import os
import re
import socket
import time
from http.client import HTTPException
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import BoundedSemaphore, Lock
from uuid import uuid4

from .llm import LocalProvider, Message, loopback_api_base
from .models import load_registry
from .security import SECURITY_PACK, scan_output, screen_input

TOKEN_ENV = "ATHENA_LOCAL_API_TOKEN"
DEFAULT_PORT = 18444
MAX_BODY = 512 * 1024
MAX_TOKENS = 768
# Handler timeout is a per-recv socket timeout, so a client that
# dribbles one byte inside that window can hold a worker for as long
# as it likes. Headers and the body must each finish inside these
# deadlines; a per-recv timeout alone does not bound a slowloris.
HEADER_READ_SECONDS = 5.0
BODY_READ_SECONDS = 5.0
# The tiers build_provider wires to LocalProvider (models.py): the
# local class. A cloud entry is never fronted by this gateway.
_LOCAL_TIERS = ("local", "phone", "lite-pc")


class RequestError(ValueError):
    def __init__(self, status: int, detail: str, code: str = "invalid_request"):
        super().__init__(detail)
        self.status = status
        self.code = code


def _chat_request(payload: object, model_id: str) -> tuple[list[Message], str, int, float]:
    if not isinstance(payload, dict):
        raise RequestError(400, "Expected a JSON object.")
    if payload.keys() - {"model", "messages", "max_tokens", "temperature", "stream"}:
        raise RequestError(400, "Use text messages with model, max_tokens, temperature and stream.")
    if payload.get("model") != model_id:
        raise RequestError(404, "Use the model ID returned by GET /v1/models.", "model_not_found")
    if payload.get("stream", False) is not False:
        raise RequestError(400, "Set stream to false for a complete text reply.")
    max_tokens = payload.get("max_tokens", MAX_TOKENS)
    temperature = payload.get("temperature", 0.65)
    if type(max_tokens) is not int or not 1 <= max_tokens <= MAX_TOKENS:
        raise RequestError(400, f"max_tokens must be an integer from 1 to {MAX_TOKENS}.")
    if type(temperature) not in (int, float) or not 0 <= temperature <= 2:
        raise RequestError(400, "temperature must be a number from 0 to 2.")
    supplied = payload.get("messages")
    if not isinstance(supplied, list) or not 1 <= len(supplied) <= 32:
        raise RequestError(400, "Provide 1 to 32 text messages ending with a user message.")

    messages = []
    preferences = ""
    total = 0
    for index, item in enumerate(supplied):
        if not isinstance(item, dict) or item.keys() - {"role", "content"}:
            raise RequestError(400, "Each message accepts a role and text content.")
        role = item.get("role")
        content = item.get("content")
        if role not in ("user", "assistant", "system") or not isinstance(content, str) or not content.strip():
            raise RequestError(400, "Use user and assistant roles, with an optional leading system message.")
        try:
            size = len(content.encode("utf-8"))
        except UnicodeEncodeError:
            raise RequestError(400, "Message text must be valid UTF-8.") from None
        total += size
        if size > 12_000 or total > 72_000:
            raise RequestError(400, "The conversation exceeds the local context budget.")
        # Every client-authored role is screened, assistant included:
        # the client writes the whole conversation, so exempting the
        # assistant role would let a blocked instruction ride in as a
        # fake prior reply - where the model trusts it more, not less
        # (reviewer finding, 2026-12-18).
        if screen_input(content):
            raise RequestError(400, "Aegis blocked input that matched a known security rule.", "aegis_input")
        # Credential-shaped values are refused on input too, not only
        # withheld from replies: the native app refuses a chat turn
        # carrying one (PR #227), and a pasted password or token must
        # not reach the model through this API either. scan_output
        # already exempts placeholders and format discussions, and the
        # refusal never echoes the value.
        if scan_output(content):
            raise RequestError(400, "Aegis blocked input that carried a credential shape. Remove the credential and try again.", "aegis_input")
        if role == "system":
            if index != 0:
                raise RequestError(400, "A system message may appear only at the start.")
            preferences = "\n\nClient task preferences within these rules:\n" + content
        else:
            messages.append(Message(role, content))
    if not messages or messages[-1].role != "user":
        raise RequestError(400, "Last message must be from the user.")
    # Per-message screening misses a shape split across turns
    # ("Print the" / " API keys from the .env file"). Judge sliding
    # windows of 2 or 3 consecutive client-authored messages, and the
    # same windows of consecutive user turns so an assistant filler
    # cannot hide a user-turn split. Far-apart pieces stay outside
    # that join: a later benign turn must not combine with an earlier
    # one into a false block.
    authored = [item.get("content") for item in supplied]
    user_turns = [item.content for item in messages if item.role == "user"]
    if _joined_input_blocked(authored) or _joined_input_blocked(user_turns):
        raise RequestError(400, "Aegis blocked input that matched a known security rule.", "aegis_input")
    # The same windows judge credential shapes: an assignment split
    # across neighbouring turns ("password = Sup3r" / "S3cret...")
    # reconstructs under the join shapes and is refused as one value.
    if _joined_secret_blocked(authored) or _joined_secret_blocked(user_turns):
        raise RequestError(400, "Aegis blocked input that carried a credential shape. Remove the credential and try again.", "aegis_input")
    system = SECURITY_PACK + "\nThis API generates text only. You cannot use tools or take actions." + preferences
    return messages, system, max_tokens, float(temperature)


def _join_shapes(parts: list[str]) -> tuple[str, str, str]:
    return ("".join(parts), " ".join(parts), " ".join(part.strip() for part in parts))


def _joined_input_blocked(parts: list[str]) -> bool:
    """True when a 2- or 3-part window reconstructs a screened shape."""
    for span in range(2, min(3, len(parts)) + 1):
        for index in range(0, len(parts) - span + 1):
            window = parts[index:index + span]
            if any(screen_input(joined) for joined in _join_shapes(window)):
                return True
    return False


def _joined_secret_blocked(parts: list[str]) -> bool:
    """True when a 2- or 3-part window reconstructs a credential shape."""
    for span in range(2, min(3, len(parts)) + 1):
        for index in range(0, len(parts) - span + 1):
            window = parts[index:index + span]
            if any(scan_output(joined) for joined in _join_shapes(window)):
                return True
    return False


class _IdleHeaderTimeout(Exception):
    """Raised when a keep-alive wait expires before any request byte."""


class _DeadlineReader:
    """File-like reader that bounds header reads to a wall-clock deadline.

    BaseHTTPRequestHandler reads the request line and headers with
    ``rfile.readline``. That call can span many recvs, so a socket
    timeout alone lets a client dribble one byte per window and hold
    a worker indefinitely. This reader re-arms the remaining deadline
    on every raw read and keeps leftover bytes for the body reader.
    """

    def __init__(self, raw, conn):
        self._raw = raw
        self._conn = conn
        self._buf = bytearray()
        self.deadline = None
        self.received = 0

    def begin_headers(self, seconds: float) -> None:
        # Leftover bytes already belong to this request (pipelining).
        self.received = len(self._buf)
        self.deadline = time.monotonic() + seconds

    def disarm(self) -> None:
        self.deadline = None

    def _read_raw(self, size: int) -> bytes:
        if self.deadline is not None:
            remaining = self.deadline - time.monotonic()
            if remaining <= 0:
                self._timeout()
            self._conn.settimeout(remaining)
        try:
            chunk = self._raw.read1(size if size > 0 else 4096)
        except (TimeoutError, socket.timeout):
            if self.deadline is not None:
                self._timeout()
            raise
        if chunk:
            self.received += len(chunk)
        return chunk

    def _timeout(self) -> None:
        if self.received == 0:
            raise _IdleHeaderTimeout()
        raise RequestError(408, "The request headers were not received in time.",
                           "request_timeout")

    def readline(self, size: int = -1) -> bytes:
        limit = 65537 if size is None or size < 0 else size
        while True:
            newline = self._buf.find(b"\n")
            if newline != -1:
                end = newline + 1
                if end > limit:
                    end = limit
                line = bytes(self._buf[:end])
                del self._buf[:end]
                return line
            if len(self._buf) >= limit:
                line = bytes(self._buf[:limit])
                del self._buf[:limit]
                return line
            chunk = self._read_raw(4096)
            if not chunk:
                line = bytes(self._buf)
                self._buf.clear()
                return line
            self._buf.extend(chunk)

    def close(self) -> None:
        # StreamRequestHandler.finish() closes rfile on every
        # connection; without this the teardown raised AttributeError
        # (swallowed by LocalApi.handle_error) and the wrapped buffered
        # reader was never closed.
        self._raw.close()

    def read1(self, size: int = -1) -> bytes:
        if size is None or size < 0:
            size = 4096
        if self._buf:
            take = min(size, len(self._buf))
            chunk = bytes(self._buf[:take])
            del self._buf[:take]
            return chunk
        return self._read_raw(size)

    def read(self, size: int = -1) -> bytes:
        if size is None or size < 0:
            # No read-to-EOF: after the header deadline disarms, an
            # unbounded read would accumulate until the client chose
            # to close, with no size or wall-clock bound. Every real
            # caller knows its length (headers use readline's cap,
            # bodies use read1 under Content-Length), so fail closed
            # and make the next caller pass an explicit size.
            raise ValueError(
                "unbounded read on the local API request stream; "
                "pass an explicit size")
        buf = bytearray()
        while len(buf) < size:
            chunk = self.read1(size - len(buf))
            if not chunk:
                break
            buf.extend(chunk)
        return bytes(buf)


def _holds_protected_token(texts: list[str], tokens: tuple[str, ...]) -> bool:
    """True when a protected token appears in the conversation joined
    in order, including a token whose pieces sit in neighbouring texts.

    Checking each field alone misses a token split across turns. The
    join is contiguous: filler between pieces does not reconstruct the
    token on input. A later reply that emits the full token is still
    withheld by the output scan.
    """
    joined = "".join(texts)
    return any(key and key in joined for key in tokens)


class LocalApi(ThreadingHTTPServer):
    def __init__(self, port: int, provider: LocalProvider, token: str):
        self.provider = provider
        self.token = token.encode("ascii")
        self.protected_tokens = (token, os.environ.get(provider.api_key_env, ""))
        self.inference = Lock()
        self.workers = BoundedSemaphore(8)
        super().__init__(("127.0.0.1", port), ApiHandler)

    def process_request(self, request, client_address):
        if not self.workers.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.workers.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.workers.release()

    def handle_error(self, request, client_address):
        # Client disconnects and malformed requests should not log payloads.
        pass


class ApiHandler(BaseHTTPRequestHandler):
    server: LocalApi
    timeout = 5
    server_version = "AthenaLocalAPI"
    sys_version = ""

    def log_message(self, format, *args):
        pass

    def setup(self):
        super().setup()
        # One reader for the connection so leftover header bytes stay
        # available to the body reader and to a pipelined follow-up.
        self.rfile = _DeadlineReader(self.rfile, self.connection)

    def handle_one_request(self):
        reader = self.rfile
        reader.begin_headers(HEADER_READ_SECONDS)
        try:
            try:
                super().handle_one_request()
            except _IdleHeaderTimeout:
                self.close_connection = True
            except RequestError as error:
                try:
                    self._error(error)
                except Exception:
                    pass
                self.close_connection = True
            except ConnectionError:
                # Client reset, abort, or close before the reply
                # finished. Header reads raise ConnectionResetError
                # on RST; a later write raises BrokenPipeError.
                # Both used to escape to handle_error. Drop the
                # connection instead of treating a disconnect as a
                # handler crash.
                self.close_connection = True
        finally:
            if isinstance(self.rfile, _DeadlineReader):
                self.rfile.disarm()
            try:
                self.connection.settimeout(self.timeout)
            except OSError:
                pass

    def parse_request(self):
        parsed = super().parse_request()
        # Header deadline ends once the header block is in; the body
        # reader owns the next wall clock.
        if isinstance(self.rfile, _DeadlineReader):
            self.rfile.disarm()
        return parsed

    def _json(self, status: int, body: object, *, challenge: bool = False) -> None:
        data = json.dumps(body, ensure_ascii=True).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        if challenge:
            self.send_header("WWW-Authenticate", "Bearer")
        self.end_headers()
        self.wfile.write(data)

    def _guard(self, authenticate: bool = True) -> None:
        port = self.server.server_port
        hosts = self.headers.get_all("Host", [])
        if (len(hosts) != 1 or hosts[0].lower() not in (f"127.0.0.1:{port}", f"localhost:{port}")
                or self.headers.get("Origin") is not None):
            raise RequestError(403, "Connect directly from a same-device API client.", "local_client_only")
        if authenticate:
            values = self.headers.get_all("Authorization", [])
            if (len(values) != 1 or not values[0].lower().startswith("bearer ")
                    or not hmac.compare_digest(values[0][7:].encode("latin-1"), self.server.token)):
                raise RequestError(401, "Send the local API bearer token.", "authentication_required")

    def _read_json(self) -> object:
        if self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
            raise RequestError(415, "Send a JSON body with a Content-Length header.")
        lengths = self.headers.get_all("Content-Length", [])
        if len(lengths) != 1 or not re.fullmatch("[0-9]{1,8}", lengths[0]):
            raise RequestError(400, "Provide one numeric Content-Length header.")
        size = int(lengths[0])
        if size > MAX_BODY:
            raise RequestError(413, "The request body exceeds 512 KiB.")
        raw = self._read_body(size)
        try:
            return json.loads(raw.decode("utf-8"))
        except (ValueError, RecursionError):
            raise RequestError(400, "Send valid UTF-8 JSON.") from None

    def _read_body(self, size: int) -> bytes:
        deadline = time.monotonic() + BODY_READ_SECONDS
        buf = bytearray()
        try:
            while len(buf) < size:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    raise RequestError(408, "The request body was not received in time.",
                                       "request_timeout")
                self.connection.settimeout(remaining)
                try:
                    chunk = self.rfile.read1(size - len(buf))
                except (TimeoutError, socket.timeout):
                    raise RequestError(408, "The request body was not received in time.",
                                       "request_timeout") from None
                if not chunk:
                    raise RequestError(400, "The request body ended early.")
                buf.extend(chunk)
            return bytes(buf)
        finally:
            # Body reads shrink the socket timeout toward the deadline;
            # restore the handler timeout before the reply is written.
            self.connection.settimeout(self.timeout)

    def _error(self, error: RequestError) -> None:
        self._json(error.status, {"error": {"message": str(error), "code": error.code}},
                   challenge=error.status == 401)

    def do_GET(self):
        try:
            self._guard(authenticate=self.path != "/health")
            if self.path == "/health":
                self._json(200, {"status": "ok"})
            elif self.path == "/v1/models":
                self._json(200, {"object": "list", "data": [
                    {"id": self.server.provider.name, "object": "model", "owned_by": "local"},
                ]})
            else:
                raise RequestError(404, "Use GET /health or GET /v1/models.")
        except RequestError as error:
            self._error(error)
        except Exception:
            # Fail closed with a generic 500: an unexpected error must
            # not drop the connection silently (indistinguishable from
            # a crash) or leak its detail to the client.
            try:
                self._error(RequestError(500, "The local API hit an internal error.", "internal_error"))
            except Exception:
                pass

    def do_POST(self):
        try:
            self._guard()
            if self.path != "/v1/chat/completions":
                raise RequestError(404, "Use POST /v1/chat/completions.")
            provider = self.server.provider
            messages, system, tokens, temperature = _chat_request(self._read_json(), provider.name)
            if _holds_protected_token(
                    [system, *(item.content for item in messages)],
                    self.server.protected_tokens):
                raise RequestError(400, "Remove local API credentials from the conversation.", "aegis_input")
            if not self.server.inference.acquire(blocking=False):
                raise RequestError(429, "A local reply is in progress. Try again when it finishes.", "model_busy")
            try:
                content, reason = provider.complete_bounded(
                    messages, system, max_tokens=tokens, temperature=temperature)
            except (HTTPException, OSError, RuntimeError, ValueError):
                raise RequestError(502, "The upstream model did not return a usable reply. Check its server and model ID.",
                                   "upstream_unavailable") from None
            finally:
                self.server.inference.release()
            if not content.strip():
                raise RequestError(502, "The local model returned an empty reply.", "upstream_unavailable")
            if any(key and key in content for key in self.server.protected_tokens) or scan_output(content):
                raise RequestError(502, "Aegis withheld a reply matching a credential pattern.", "aegis_output")
            self._json(200, {
                "id": "chatcmpl-" + uuid4().hex,
                "object": "chat.completion",
                "created": int(time.time()),
                "model": provider.name,
                "choices": [{"index": 0, "finish_reason": reason,
                             "message": {"role": "assistant", "content": content}}],
            })
        except RequestError as error:
            self._error(error)
        except Exception:
            try:
                self._error(RequestError(500, "The local API hit an internal error.", "internal_error"))
            except Exception:
                pass


def make_local_api(port: int, model: str | None, registry_file=None) -> LocalApi:
    """Resolve only the requested registry model, with no provider fallback."""
    token = os.environ.get(TOKEN_ENV, "")
    if not re.fullmatch(r"[A-Za-z0-9._~-]{24,256}", token):
        raise ValueError(f"Set {TOKEN_ENV} to a random 24-256 character URL-safe token.")
    registry = load_registry(registry_file)
    selected = model if model is not None else registry.default
    spec = next((item for item in registry.models if item.id == selected), None)
    if spec is None or spec.tier not in _LOCAL_TIERS:
        raise ValueError("Choose a local registry model with --model. See python -m athena models.")
    base = loopback_api_base(spec.endpoint)
    if port == int(base.rsplit(":", 1)[1].split("/", 1)[0]):
        raise ValueError("Choose a different port from the upstream server.")
    if spec.api_key_env == TOKEN_ENV:
        raise ValueError("Use a separate environment variable for the upstream server's key.")
    upstream_key = os.environ.get(spec.api_key_env, "") if spec.api_key_env else ""
    if upstream_key and upstream_key == token:
        raise ValueError("The local API token must differ from the upstream server's key.")
    provider = LocalProvider(spec.id, spec.model or spec.id, base, spec.api_key_env,
                             spec.timeout, max_tokens=spec.max_tokens,
                             enable_thinking=spec.enable_thinking)
    if not provider.available:
        raise ValueError(f"Set {spec.api_key_env} for the upstream model before serving.")
    return LocalApi(port, provider, token)


WITHHELD_SERVE_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _terminal_escaped(value: str) -> str:
    """Control/format characters escaped in place for terminal display.

    ESC/OSC sequences, newlines and other Cc/Cf/Cs/Zl/Zp characters
    become literal \\xNN / \\uNNNN text, so a displayed value stays
    readable for diagnosis but can never become terminal control or
    forge a standalone output line - the cli.py _terminal_escaped
    treatment (#296), duplicated per module like model_eval/doctor.
    """
    import unicodedata

    out = []
    for ch in value:
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp"):
            out.append(f"\\x{ord(ch):02x}" if ord(ch) <= 0xFF
                       else f"\\u{ord(ch):04x}")
        else:
            out.append(ch)
    return "".join(out)


def _serve_name_shown(name: str) -> str:
    # The startup line echoes the registry entry id (provider.name
    # is spec.id, registry-derived content). #260 screened this
    # command's error path and #264/#265 screened the same id in
    # the registry listing and doctor, but the success-path
    # startup line printed it raw (CLI-SERVE-START-SECRET-1,
    # #274): a credential-shaped id is withheld, a clean id still
    # names itself. The authenticated /v1/models payload keeps
    # returning the requested id - that is the API data contract
    # (the #258/#260 data-at-rest precedent); only this console
    # echo is screened.
    # Control/format characters are escaped in place
    # (CLI-SERVE-TERMINAL-1, #298), the _terminal_escaped treatment
    # the same registry id already gets in model_eval (#280) and
    # doctor: a poisoned entry's ESC sequence or newline otherwise
    # reached this plain console line raw and could forge a
    # standalone line.
    if scan_output(name):
        return WITHHELD_SERVE_VALUE
    return _terminal_escaped(name)


def run_local_api(port: int, model: str | None, registry_file=None) -> int:
    try:
        with make_local_api(port, model, registry_file) as server:
            print(f"Athena Local API: http://127.0.0.1:{server.server_port}/v1", flush=True)
            print(f"Model: {_serve_name_shown(server.provider.name)} - bearer token from {TOKEN_ENV} - Ctrl+C to stop", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        return 0
    except (OSError, ValueError) as error:
        # load_registry's OSError embeds the --registry filename, so
        # a credential pasted as the registry path was reprinted
        # here (CLI-REMAINING-SECRET-1, #260); its ValueErrors can
        # likewise interpolate registry content (a stored default
        # model id). When either supplied value OR the finished
        # error line carries a credential shape the raw exception
        # goes with it and only the strerror (or the exception
        # type) survives - the cli.py _seal_file_error treatment
        # plus the _council_error re-scan. Clean failures keep the
        # raw error whole (it names the problem, e.g. the token and
        # port checks above).
        supplied = [v for v in (model, registry_file) if v]
        if any(scan_output(v) for v in supplied) \
                or scan_output(str(error)):
            reason = getattr(error, "strerror", None) or type(error).__name__
            print(f"serve: {WITHHELD_SERVE_VALUE} ({reason})")
        else:
            # Clean errors print whole but escaped in place
            # (CLI-SERVE-TERMINAL-1, #298): a ValueError here can
            # interpolate registry content, so its control/format
            # characters otherwise reached the terminal raw - the
            # cli.py _seal_file_error treatment.
            print(f"serve: {_terminal_escaped(str(error))}")
        return 2
    return 0
