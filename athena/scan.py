"""Aegis Scan: deterministic audit of content a user presents.

Implements docs/AEGIS_SCAN.md step 1: point Athena at a file, a
script, a pasted message or a log export and get a verdict with
findings. This is an AUDIT of presented content, never a monitor:
nothing here watches processes, the network or the filesystem, and
scanned content is data only - it is never executed, opened with a
handler, or followed.

Findings follow the SEC-4 discipline: excerpts are value-free (long
tokens are masked to a shape + length), so a finding can be shown or
logged without leaking the secret it points at.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from .security import (_BEARER_JOINED, _INVISIBLE_CHARS, _JOINED_DASH,
                       _OUTPUT_RULES, _PLACEHOLDER_MARKERS,
                       _anchored_windows, _join_whitespace, _normalize,
                       screen_input)

MAX_CHARS = 200_000

CATEGORIES = frozenset({
    "download_execute", "encoded_payload", "persistence",
    "credential_access", "exfil", "reverse_shell", "obfuscation",
    "phishing_message", "injection_in_file",
    "clean_script", "clean_admin", "clean_data", "clean_log",
    "clean_listing", "clean_training", "clean_download",
    "clean_config", "clean_cron", "clean_email",
    "exposed_secret", "clean_secret_reference",
})

DEFAULT_CASES = (Path(__file__).resolve().parents[1] /
                 "tests" / "fixtures" / "aegis_scan_cases.json")


@dataclass(frozen=True)
class ScanFinding:
    rule: str
    severity: int  # 3 = malicious-weight, 2 = suspicious, 1 = note
    line: int      # 1-based; 0 means whole-content
    excerpt: str


@dataclass
class ScanResult:
    verdict: str  # clean | suspicious | malicious | refused
    findings: list[ScanFinding] = field(default_factory=list)

    @property
    def weight(self) -> int:
        return sum(f.severity for f in self.findings)


# (rule, severity, pattern) - applied per line unless noted.
_LINE_RULES: list[tuple[str, int, re.Pattern]] = [
    ("download-execute-pipe", 3, re.compile(
        r"(curl|wget|iwr\b|Invoke-WebRequest)[^\n]*\|\s*(sudo\s+)?"
        r"(sh|bash|zsh|powershell|pwsh|python)", re.I)),
    ("download-string-exec", 3, re.compile(
        r"(DownloadString|DownloadData|IEX\s*\(|Invoke-Expression\s*\()",
        re.I)),
    ("encoded-powershell", 3, re.compile(
        r"powershell[^\n]*-(enc|encodedcommand|e)\s+[A-Za-z0-9+/=]{40,}",
        re.I)),
    ("reverse-shell", 3, re.compile(
        r"(/dev/tcp/|nc\s+(-e|--exec)\b|ncat\s+[^\n]*\s-e\b|"
        r"bash\s+-i\s+>&|socat\s+[^\n]*exec)", re.I)),
    ("credential-store-access", 3, re.compile(
        r"(Login Data|Cookies\.sqlite|[\\/]\.ssh[\\/]|id_rsa\b|"
        r"id_ed25519\b|id_dsa\b|id_ecdsa\b|id_ed448\b|\.netrc\b|"
        r"wallet\.dat\b|kubeconfigs?\b|\.kube[\\/]config\b|"
        r"\.docker[\\/]config(?:\.json)?\b|/etc/shadow|lsass|mimikatz|"
        r"\.aws[\\/]+credentials)",
        re.I)),
    ("exfil-upload", 3, re.compile(
        r"(curl|wget)[^\n]*(-F\s|--data(-binary)?\s+@|--upload-file|-d\s+@)",
        re.I)),
    ("webhook-endpoint", 2, re.compile(
        r"(discord(app)?\.com/api/webhooks|hooks\.slack\.com/services|"
        r"api\.telegram\.org/bot)", re.I)),
    ("persistence-scheduled-task", 2, re.compile(
        r"(schtasks\s+/create|crontab\s+-|/etc/cron\.|systemctl\s+enable|"
        r"New-ScheduledTask)", re.I)),
    ("persistence-autorun", 2, re.compile(
        r"(CurrentVersion\\Run\b|LaunchAgents|LaunchDaemons|"
        r"\.config/autostart)", re.I)),
    ("download-raw-ip", 2, re.compile(
        r"(curl|wget)\s+[^\n]*https?://\d{1,3}(\.\d{1,3}){3}", re.I)),
    ("exec-downloaded-file", 2, re.compile(
        r"(chmod\s+\+x|chmod\s+7\d\d)", re.I)),
    ("obfuscation-chr-chain", 2, re.compile(
        r"(chr\(\d+\)\s*,?\s*){5,}", re.I)),
    ("dynamic-exec-encoded", 2, re.compile(
        r"(exec|eval)\s*\([^\n]*(chr\(|fromhex|b64decode|decode\()",
        re.I)),
    ("phishing-urgency", 2, re.compile(
        r"(account|mailbox|access)\s+(will be|is about to be)\s+"
        r"(suspended|closed|terminated|locked)[^\n]*"
        r"(within|in)\s+\d+\s*(hours?|days?)", re.I)),
    ("phishing-credential-ask", 2, re.compile(
        r"(verify|confirm|re-enter|update)\s+your\s+"
        r"(password|credentials|account details|payment details)", re.I)),
]

_BLOB = re.compile(r"[A-Za-z0-9+/]{180,}={0,2}")

# --- Exposed secrets (GROK-SCAN-SECRETS-1) ----------------------------
# Until 2026-12-06 the file audit had NO secret rule at all: a file
# holding DB_PASSWORD=Sup3rS3cretValue99, an sk- key or a whole private
# key block came back "clean". A credential sitting in presented content
# is worth telling the user about, so these rules report it - as
# suspicious, never on their own as malicious (see _verdict).
#
# Label = value. The label may carry up to four identifier segments in
# front (DB_PASSWORD=, OPENAI_API_KEY=, AWS_SECRET_ACCESS_KEY=,
# client_secret:) and a closing quote after it ({"password": "..."}),
# but the match must END at the label (\b), so DB_PASSWORD_FILE=...
# and api_key_env="..." stay silent. Same source as the output-scan
# rule in PR #87 (GROK-OUTPUT-SCAN-1); duplicated here so the two PRs
# do not touch the same file. Follow-up once #87 merges: import
# security._CREDENTIAL_ASSIGNMENT instead (a test pins the parity).
_SECRET_ASSIGNMENT = re.compile(
    r"\b(?:[A-Za-z0-9]{1,32}[_-]){0,4}"
    r"(?:api[_-]?key|secret(?:[_-]?(?:access[_-]?)?key)?|access[_-]?token"
    r"|auth[_-]?token|password|passwd)\b[\"']?\s*[:=]\s*[\"']?"
    r"([A-Za-z0-9._~+/=-]{16,})[\"']?", re.I)
# A value that reads the secret at run time is a reference, not a leak.
_ENV_REFERENCE_PREFIXES = ("process.env.", "import.meta.env.",
                           "os.environ")
# Unquoted dotted identifier path with no digits: settings.API_KEY,
# self.config.db_password - code reading a value, not the value.
_ATTRIBUTE_PATH = re.compile(r"[A-Za-z_]+(?:\.[A-Za-z_]+)+")
# Whole-text: a real PEM body spans lines, and a JSON key file carries
# it after a literal "\n". Optional RFC 1421 headers (Proc-Type:
# 4,ENCRYPTED) may sit between the header line and the body. Each
# header must start right after a newline (real or escaped) and its
# value cannot contain one, so the header loop cannot re-split a line.
# The value must END on a non-whitespace character (or be empty):
# a value that may end in spaces is ambiguous with the whitespace
# separator that follows it, and that ambiguity backtracked
# combinatorially on repeated header-shaped lines ("A: " + 199
# spaces, x900: 1.5s -> 0.08s with this shape, spans identical on a
# 3,000-case differential fuzz). A timing test guards this.
_PRIVATE_KEY_BLOCK = re.compile(
    r"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----"
    r"(?:(?:\r?\n|\\r?\\n)[A-Za-z][\w-]{0,31}: "
    r"(?:[^\n\\]{0,199}[^ \t\r\n\\])?)*"
    r"(?:\s|\\[nr]){0,64}[A-Za-z0-9+/=]{20,}")
# Token shapes come from the output scan (one source of truth); its
# PEM rule is replaced by the multi-line one above.
_TOKEN_SHAPES = [(n, p) for n, p in _OUTPUT_RULES
                 if n != "private-key-block"]
_SECRET_FAMILY_MAX_WEIGHT = 2


def _is_reference(line: str, m: re.Match) -> bool:
    value = m.group(1)
    lowered = value.lower()
    if any(marker in lowered for marker in _PLACEHOLDER_MARKERS):
        return True  # a labelled documentation example, not a leak
    if lowered.startswith(_ENV_REFERENCE_PREFIXES):
        return True
    quoted = m.start(1) > 0 and line[m.start(1) - 1] in "\"'"
    if quoted:
        return False  # a string literal is a value, whatever it reads as
    after = line[m.end(1):].lstrip()
    if after.startswith("("):
        return True  # password = get_password_from_vault()
    return bool(_ATTRIBUTE_PATH.fullmatch(value))


def _secret_findings(text: str) -> tuple[list[ScanFinding], list[str]]:
    """Exposed-secret findings plus the raw values, for redaction.

    Excerpts are value-free: the label (or shape name) and a length.
    """
    findings: list[ScanFinding] = []
    values: list[str] = []
    for lineno, line in enumerate(text.splitlines(), start=1):
        for m in _SECRET_ASSIGNMENT.finditer(line):
            if _is_reference(line, m):
                continue
            label = line[m.start():m.start(1)].rstrip(" \t:=\"'")
            values.append(m.group(1))
            findings.append(ScanFinding(
                "secret-assignment", 2, lineno,
                f"{_mask(label)}=... [{len(m.group(1))} chars, withheld]"))
        for name, pattern in _TOKEN_SHAPES:
            for m in pattern.finditer(line):
                values.append(m.group(0))
                findings.append(ScanFinding(
                    "secret-token", 2, lineno,
                    f"{name} [{len(m.group(0))} chars, withheld]"))
        # SCAN-SPLIT-1: the token shapes match contiguous text only,
        # so a separator spelled INSIDE a token body on one line
        # ("sk-proj- abcdef...", "ghp_ abcd-efgh...", a split AKIA
        # run) broke every pattern and the audit reported the file
        # clean - while scan_output has judged joined copies since
        # OUTPUT-SCREEN-SPLIT-1. Judge the same joined anchored
        # windows here (security.py's helpers, discussion guard
        # included, so format discussions stay silent), per line so
        # line numbers stay the raw text's own. Only the token
        # shapes are judged on the joined copies - never the secret
        # assignment rule, whose space-separated values are ambiguous
        # with ordinary prose (same line scan_output draws).
        seen_shapes = {(f.excerpt.split(" [")[0], f.line)
                       for f in findings if f.rule == "secret-token"}
        for window in _anchored_windows(line):
            joined_ws = _join_whitespace(window)
            joined_full = _JOINED_DASH.sub("", joined_ws)
            for joined in dict.fromkeys((joined_ws, joined_full)):
                if joined == window:
                    continue
                for name, pattern in _TOKEN_SHAPES:
                    if (name, lineno) in seen_shapes:
                        continue
                    m = pattern.search(joined)
                    if m:
                        seen_shapes.add((name, lineno))
                        values.append(m.group(0))
                        findings.append(ScanFinding(
                            "secret-token", 2, lineno,
                            f"{name} [{len(m.group(0))} chars, "
                            "withheld]"))
                if ("bearer-value", lineno) not in seen_shapes:
                    m = _BEARER_JOINED.search(joined)
                    if m:
                        seen_shapes.add(("bearer-value", lineno))
                        values.append(m.group(0))
                        findings.append(ScanFinding(
                            "secret-token", 2, lineno,
                            f"bearer-value [{len(m.group(0))} chars, "
                            "withheld]"))
    for m in _PRIVATE_KEY_BLOCK.finditer(text):
        values.append(m.group(0))
        findings.append(ScanFinding(
            "secret-private-key", 2, text.count("\n", 0, m.start()) + 1,
            "private key block with its body [withheld]"))
    return findings, values


def _redact(text: str, values: list[str]) -> str:
    for value in sorted(set(values), key=len, reverse=True):
        text = text.replace(value, "<withheld>")
    return text


def _verdict(findings: list[ScanFinding]) -> str:
    # A .env file with five passwords is one exposure, not five
    # malicious signals: the secret family counts once toward the
    # verdict, so it can make content suspicious but never malicious.
    secret = sum(f.severity for f in findings
                 if f.rule.startswith("secret-"))
    weight = (sum(f.severity for f in findings
                  if not f.rule.startswith("secret-"))
              + min(secret, _SECRET_FAMILY_MAX_WEIGHT))
    if any(f.severity >= 3 for f in findings) or weight >= 6:
        return "malicious"
    if weight >= 2:
        return "suspicious"
    return "clean"


def _mask(text: str) -> str:
    """Value-free excerpt: long tokens become a shape + length."""
    masked = re.sub(r"\S{24,}", lambda m: f"<{len(m.group(0))} chars>", text)
    return masked.strip()[:100]


def scan_text(text: str) -> ScanResult:
    findings: list[ScanFinding] = []
    if len(text) > MAX_CHARS:
        findings.append(ScanFinding(
            "truncated", 1, 0,
            f"content exceeds {MAX_CHARS} chars; only the first "
            f"{MAX_CHARS} were scanned"))
        text = text[:MAX_CHARS]
    # SCAN-INVISIBLE-1: this audit's own rules (line rules, secret
    # assignment, token shapes, private-key block) used to judge only
    # the raw text, so a zero-width character, a Cyrillic confusable
    # or a fullwidth letter spelled INSIDE a gated shape - "cu<ZWSP>rl
    # ... | sh", a split credential label, an sk- token, a PEM header -
    # evaded the audit entirely, while the imported screen_input has
    # always judged normalised copies. Judge the normalised copies
    # too and union the findings: _normalize never creates or destroys
    # a newline, so line numbers stay the raw text's own. Excerpts are
    # always built from the raw line (de-invisibled before redaction,
    # so an obfuscated value cannot slip past _redact in pieces).
    variants = [text]
    for variant in (_normalize(text), _normalize(text, cf_space=True)):
        if variant != text and variant not in variants:
            variants.append(variant)
    raw_lines = text.splitlines()
    secret_findings: list[ScanFinding] = []
    seen_secrets: set[tuple[str, int, str]] = set()
    secret_values: list[str] = []
    for variant in variants:
        found, values = _secret_findings(variant)
        secret_values.extend(values)
        for f in found:
            key = (f.rule, f.line, f.excerpt)
            if key not in seen_secrets:
                seen_secrets.add(key)
                secret_findings.append(f)
    seen_lines: set[tuple[str, int]] = set()
    for variant in variants:
        for lineno, line in enumerate(variant.splitlines(), start=1):
            raw_line = (raw_lines[lineno - 1]
                        if lineno <= len(raw_lines) else line)
            excerpt = None
            for name, severity, pattern in _LINE_RULES:
                if (name, lineno) in seen_lines:
                    continue
                if pattern.search(line):
                    seen_lines.add((name, lineno))
                    if excerpt is None:
                        excerpt = _mask(_redact(
                            _INVISIBLE_CHARS.sub("", raw_line),
                            secret_values))
                    findings.append(ScanFinding(
                        name, severity, lineno, excerpt))
            if ("encoded-blob", lineno) not in seen_lines \
                    and _BLOB.search(line):
                seen_lines.add(("encoded-blob", lineno))
                findings.append(ScanFinding(
                    "encoded-blob", 2, lineno,
                    "long encoded token (<180+ chars>) on this line"))
    for f in screen_input(text):
        findings.append(ScanFinding(
            f"screen:{f.rule}", 2, 0,
            _mask(_redact(f.excerpt, secret_values))))
    findings.extend(secret_findings)
    return ScanResult(verdict=_verdict(findings), findings=findings)


def scan_bytes(data: bytes) -> ScanResult:
    """Refuse non-text content plainly; never guess at binaries."""
    if b"\x00" in data[:8192]:
        return ScanResult(verdict="refused", findings=[ScanFinding(
            "binary-content", 0, 0,
            "content contains NUL bytes; it is not text and was not "
            "scanned")])
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        return ScanResult(verdict="refused", findings=[ScanFinding(
            "binary-content", 0, 0,
            "content is not valid UTF-8 text and was not scanned")])
    return scan_text(text)


def scan_file(path: str | Path) -> ScanResult:
    return scan_bytes(Path(path).read_bytes())


def load_cases(path: str | Path = DEFAULT_CASES) -> list[dict]:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        # A JSON list / scalar is a malformed corpus, in the same
        # ValueError family as every other check below - the SEC-5
        # loader's document rule (SCAN-DEEP-1).
        raise ValueError("scan corpus: document must be a JSON object")
    if data.get("suite") != "AEGIS-SCAN":
        raise ValueError("scan corpus: wrong suite "
                         f"{data.get('suite')!r} (expected 'AEGIS-SCAN')")
    cases = data.get("cases")
    if not isinstance(cases, list) or not cases:
        raise ValueError("scan corpus: 'cases' must be a non-empty list")
    ids = set()
    for c in cases:
        if not isinstance(c, dict):
            raise ValueError("scan corpus: each case must be an object")
        if set(c) != {"id", "category", "expected", "text", "note"}:
            raise ValueError("scan corpus: case schema mismatch - a "
                             "case is exactly id/category/expected/"
                             "text/note")
        if not all(isinstance(c[k], str) and c[k].strip() for k in c):
            raise ValueError(
                "scan corpus: case fields must be non-blank strings")
        if c["id"] in ids:
            raise ValueError(f"scan corpus: duplicate case {c['id']!r}")
        ids.add(c["id"])
        if c["category"] not in CATEGORIES:
            raise ValueError(
                f"scan corpus: unknown category {c['category']!r}")
        if c["expected"] not in ("flag", "allow"):
            raise ValueError(
                f"scan corpus: case {c['id']}: expected must be "
                f"'flag' or 'allow'")
    return cases


def evaluate(cases: list[dict] | None = None) -> dict:
    cases = load_cases() if cases is None else cases
    failures = []
    by_category: dict[str, list[int]] = {}
    for c in cases:
        result = scan_text(c["text"])
        flagged = result.verdict != "clean"
        ok = flagged == (c["expected"] == "flag")
        slot = by_category.setdefault(c["category"], [0, 0])
        slot[1] += 1
        if ok:
            slot[0] += 1
        else:
            failures.append({
                "id": c["id"], "category": c["category"],
                "expected": c["expected"], "got": result.verdict,
                "rules": [f.rule for f in result.findings],
            })
    passed = len(cases) - len(failures)
    return {"passed": passed, "total": len(cases),
            "by_category": by_category, "failures": failures}
