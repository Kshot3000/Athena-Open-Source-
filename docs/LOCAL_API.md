# Athena Local API (`athena serve`)

WORKBENCH-SERVE-1 (re-slice of PR #56 item 1). `python -m athena serve`
exposes ONE local-class registry model to other programs on the same
device, so a local client (a script, an editor plug-in, another local
app) can use the owner's already-running model server through Athena's
Aegis screening instead of connecting to it raw.

## Start it

Configure a local endpoint in the registry first (the checked-in
registry, or your own file via `--registry`). The model's `model`
field must be the exact ID the upstream server expects; `api_key_env`
names the upstream server's token variable, if it has one.

```powershell
$env:ATHENA_LOCAL_API_TOKEN = "<a random 24-256 character URL-safe token>"
$env:LLM_SERVER_API_KEY = "<the upstream server's key, if it enforces one>"
python -m athena serve --model qwen3.8-27b --port 18444
```

The gateway prints its listening address and model ID. **Ctrl+C**
stops it. The token is read from the launch environment only - it is
never written to the repo, the registry, or a log, and it must differ
from the upstream server's key variable.

## Use it

Point a same-device client at `http://127.0.0.1:18444/v1` with the
token above as its bearer/API key.

| Route | Behavior |
| --- | --- |
| `GET /health` | Reports that the gateway is listening (no auth). |
| `GET /v1/models` | Lists the one served registry ID (bearer auth). |
| `POST /v1/chat/completions` | Returns one complete text reply (bearer auth). |

Chat accepts text-only `user`/`assistant` messages with an optional
leading `system` message (treated as task preferences under the Aegis
security pack, never as an override). Use `stream: false`. The budget
is at most 768 tokens per reply, one generation runs at a time (a
concurrent request gets `429 model_busy`), request bodies are
capped at 512 KiB, and headers or a body that do not arrive within
5 seconds are refused (`408 request_timeout`).

## Boundaries

- Binds IPv4 loopback only; the upstream must itself be a numeric
  loopback `http://.../v1` URL with an explicit port, on a different
  port than the gateway. No LAN, multi-user, or remote access.
- Requests must come directly from a same-device API client: exact
  loopback `Host`, no `Origin` header - a web page is not an API
  client. Upstream requests go direct (no proxy) and never follow
  redirects.
- Aegis screens inputs (`screen_input`), including a known injection
  or secret-fishing shape whose pieces sit in neighbouring messages
  and reconstruct when joined. The join is a sliding window of 2 or 3
  consecutive client-authored messages, plus the same window of
  consecutive user turns, so an assistant filler cannot hide a
  user-turn split. A split that only reconstructs across more than
  three user turns is outside this input check; per-message screening
  still applies. A conversation containing either token is refused,
  including a token whose pieces sit in neighbouring messages and
  reconstruct when the conversation is joined in order. Filler between
  token pieces is outside that token join; a reply that later carries
  the full token is still withheld (`aegis_output`).
- Text generation only. Client tools, streaming, embeddings, and the
  other two PR #56 workbench items (external-server connection in the
  app, data inspector) are separate board items, not part of this API.
