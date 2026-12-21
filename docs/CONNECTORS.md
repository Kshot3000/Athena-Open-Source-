# Connectors — Athena as a local MCP host (CONNECTOR-MCP-1)

The cloud assistants' connectors execute in the vendor's cloud, under the
vendor's account, on the vendor's schedule. Athena's connectors are the
inverse: **the server runs on the owner's device** (local stdio preferred,
remote-HTTPS only when declared), under the owner's own login, gated by
Aegis. This document is the design; `apps/athena-aegis/ui/connector-manifest.mjs`
is the enforced schema and registry gate (slice 1, CONNECTOR-MCP-PLAN-1).

## The manifest

Every connector ships a manifest the bundle audit (BUNDLE-1) pins before any
edition may carry it:

- **id / name** — a readable slug and the display name shown before connecting.
- **version** — pinned exactly (`x.y.z`). Ranges and `latest` are refused;
  the registry never resolves "whatever is current".
- **packageHash** — SHA-256 of the server package.
- **signature** — the bundle audit's signature tying the package to its
  approval. An unsigned connector is refused outright.
- **toolFingerprint** — SHA-256 of the canonical tool list
  (`name:annotation` lines, sorted; see `canonicalToolList`). Tool
  definitions are fingerprinted at approval time: **a server update that
  changes a tool changes the fingerprint, and drift is a security event
  requiring the owner's re-approval** — the MCP rug-pull pattern is refused
  by construction, never silently upgraded.
- **transport** — `stdio-local` (preferred) or `remote-https` with a named
  `remoteHost`. A local manifest carrying a remote host is a contradiction
  and is refused.
- **credentialType** — `none`, `oauth-in-memory`, or `os-keystore`. A
  manifest declares only the TYPE; credential values are refused wherever
  they appear. Values live in the OS keystore (or the server's own OAuth
  flow, token in memory only) and are brokered into the spawned server's
  environment per session by the host — never in the model's context,
  never in a config file.
- **offlineLevel** — `full`, `cached-read`, or `none`, declared in the
  manifest and shown in the UI before connecting, never discovered after.

## Aegis is the permission layer

Every tool is annotated `read`, `write`, or `destructive`. A tool with **no
annotation is treated as a write**; an annotation outside the vocabulary is
refused, never reinterpreted. Default per-tool states:

| Tool | Default state |
| --- | --- |
| annotated `read` | auto-review |
| annotated `write` or `destructive` | needs-approval |
| unannotated (governed as write) | needs-approval |
| send/delete-class name (`send_*`, `delete_*`, `merge_*`, …) | needs-approval **always**, whatever its annotation claims |

The owner can promote or block individual tools from these defaults;
send/delete-class actions stay confirmation-gated with the exact payload
shown, per the plan layers (email-plan, github-plan, cal-plan).

## Owner permission policy (slice 2, CONNECTOR-MCP-PLAN-2)

`apps/athena-aegis/ui/connector-permissions.mjs` is the owner's layer over
the registry defaults. Overrides name registered tools only — an unknown
connector, tool, state, or a duplicate override is refused with the reason
named, so a typo can never silently become a permission. Tightening is
always allowed (any tool may move to needs-approval or blocked);
loosening has floors the owner cannot cross:

| Tool class | Loosest owner state |
| --- | --- |
| send/delete-class name, or destructive annotation | needs-approval |
| write annotation | auto-review |
| read annotation, non-confirm-class | always-allow |

A policy is bound to the connector's approved tool fingerprint: on
fingerprint drift every override is void and all tools fall back to the
registry defaults until re-approval. One bad override refuses the whole
application — a partial policy never ships.

## The call gate (slice 3, CONNECTOR-MCP-PLAN-3)

`apps/athena-aegis/ui/connector-call.mjs` decides ONE proposed tool call
against a registered entry plus the owner's policy (or the registry
defaults when no policy exists): `allow`, `allow-with-review`,
`needs-approval` or `blocked`. Fingerprint drift blocks the call as a
security event requiring re-approval; credential values anywhere in the
call args block it (credentials are brokered per session, never call
data); offline, the manifest's declared `offlineLevel` governs — `none`
blocks everything, `cached-read` blocks writes rather than queueing them
silently. A `needs-approval` decision carries a confirmation record with
the tool name and the exact args, so what the owner approves is what
would run; args are bounded (8,192 chars of JSON) because an unbounded
payload cannot be shown exactly.

## Status

Landed: the plan layers for email (Himalaya), GitHub (github-mcp-server,
read-only slice) and calendar/contacts (dav-mcp), this registry gate, the
owner permission policy above, and the call gate.
The Tools Library already carries the GitHub and Calendar rows. Not yet
landed: the MCP host core itself (spawning servers, brokering credentials,
running tools) — execution waits on the native runners
(HARNESS-GAP-TOOLS-6). Until then a registered connector is a reviewed,
fingerprinted proposal the UI can show — never a side effect.
