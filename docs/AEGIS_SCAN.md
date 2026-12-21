# Aegis Scan — design spec (Kyle's feature call, 2026-11-19)

## What it is

Aegis Scan lets a user point Athena at content — a file, a script, a
pasted message, a log export — and get a verdict with findings:
*is there malicious activity in this, and where exactly?* It extends
the existing Aegis machinery (input screen, output scan, findings
with value-free excerpts) from guarding Athena's own conversations
to auditing content the user presents.

## Honest scope — read before building or marketing

Aegis Scan is an **audit**: it examines what is put in front of it
and reports. It is **not** a monitor: it does not watch processes,
the network, or the filesystem in real time, and it is not
antivirus/EDR. It never executes, opens with a handler, or follows
anything in the scanned content — the content is data, screened the
same way untrusted input already is. Claims stay inside this scope
on every surface (VOICE.md rules apply).

## Inputs (v1)

- **Scripts**: PowerShell, batch, shell, Python, JavaScript source
  as text.
- **Messages**: email or chat text (phishing / social engineering).
- **System listings as text**: event-log exports, startup-entry and
  scheduled-task listings, browser-extension lists.
- Size cap with an explicit truncation finding; binary content is
  refused with a plain explanation, never guessed at.

## How it works

1. **Deterministic pass** — the Aegis input screen plus a scan rule
   set for content shapes the conversation screen does not cover:
   download-and-execute chains, encoded payloads, persistence
   mechanisms (run keys, scheduled tasks, startup folders),
   credential-store access paths, exfil endpoints, obfuscation
   density. Findings carry rule id, location, and a value-free
   excerpt (shape + length), per the SEC-4 discipline.
2. **Model pass (optional, local Qwen)** — the scanned content is
   presented to the bundled model *as data under the Aegis pack*,
   asking for a triage judgement; the deterministic findings are
   shown to the model, and the model's reply passes the output scan
   before anything is returned. The model never sees the content as
   instructions.
3. **Verdict** — clean / suspicious / malicious with the findings
   list, in Aegis's voice: the verdict is laconic; Athena explains.

## Proof, not promises

Ships with its own eval corpus in the SEC-5 schema: known-bad
samples (synthetic, written for the corpus — no live malware),
known-good samples (ordinary scripts, real-world-style logs,
legitimate admin tooling), scored like every other suite and
published. The corpus grows add-only. No marketing number exists
until the corpus produces one.

## Build order

1. Scan engine + CLI over text files (deterministic pass only),
   corpus v1, scores published.
2. Model pass behind a flag, with its own corpus comparison.
3. App surface (native builds): file picker -> verdict view.

## v1 results (2026-11-19, AEGIS-SCAN-2)

Step 1 shipped: `athena/scan.py` (deterministic engine), CLI
`scan <file>` (exit 0 clean / 1 suspicious / 2 malicious /
3 refused) and `eval-scan`. Corpus v1 at
`council/reviews/aegis_scan_cases.json` — 22 synthetic cases
(12 flag / 10 allow) — scores **22/22** as committed, reproduced by
`python3 -m athena eval-scan`. Building the corpus also caught a
real defect in the conversation screen: its indirect-instructions
rule matched the verb "use" inside "/home/user" on an ordinary
backup script; the verb group now requires whole-word boundaries,
and every pre-existing suite held its score (security input
17/17 + 14/14, output 13/13 + 9/9, SEC-5 strict 59/59).

## Exposed secrets (2026-12-06, GROK-SCAN-SECRETS-1)

Until this change the deterministic pass had no secret rule at all:
`python3 -m athena scan` on a file holding
`DB_PASSWORD=Sup3rS3cretValue99` said **clean** (exit 0), and so did
JSON password keys, `sk-` keys and whole private key blocks. It now
reports three value-free findings:

- `secret-assignment`: a credential label with a long literal value,
  including prefixed .env names (`DB_PASSWORD=`, `OPENAI_API_KEY=`,
  `AWS_SECRET_ACCESS_KEY=`, `client_secret:`) and JSON/dict keys
  (`{"password": "..."}`). The match must end at the label, so
  `DB_PASSWORD_FILE=` and `api_key_env=` stay silent. Placeholders,
  env references (`process.env.`, `import.meta.env.`, `os.environ`),
  unquoted calls (`get_password_from_vault()`) and unquoted dotted
  paths (`settings.API_KEY`) are references, not values.
- `secret-token`: the output scan's token shapes (sk-, GitHub, AWS
  access key id, Slack, JWT, Bearer).
- `secret-private-key`: a PEM private key header with its body, on
  the next lines, after a JSON-escaped `\n`, or after RFC 1421
  headers.

Excerpts name the label or shape and a length, never the value, and
any other finding's excerpt on the same content has the value
replaced with `<withheld>`. The secret family counts once toward the
verdict: an exposed credential makes content **suspicious**, never
malicious on its own (a .env file with five passwords is one exposure,
not malware); next to an exfil or download-execute signal the verdict
is still malicious. Corpus v1 grew add-only by 11 cases (7
`exposed_secret` flag, 4 `clean_secret_reference` allow): 33/33. The
pre-change engine scored 4/11 on the new cases.
