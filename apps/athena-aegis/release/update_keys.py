"""The Tauri updater's key and signature files, read the way Tauri writes them.

`tauri signer generate` and `tauri build` write one line of base64 whose
decoded text is a minisign key or signature. The app configuration and the
update feed need that line exactly as it is; the decoded text is only checked.
The decoded form is accepted too, and encoded back.
"""
from __future__ import annotations

import base64
import binascii
import re

_BODY = re.compile(r"[A-Za-z0-9+/=]{40,}")


def _open(text: str) -> tuple[str, str]:
    """(the one-line form, the decoded text)"""
    text = text.strip()
    if text.startswith("untrusted comment:"):
        return base64.b64encode((text + "\n").encode()).decode(), text
    try:
        return text, base64.b64decode(text, validate=True).decode("utf-8").strip()
    except (binascii.Error, UnicodeDecodeError, ValueError):
        return text, ""


def public_key(text: str) -> str:
    """The key for tauri.conf.json, or ValueError."""
    line, plain = _open(text)
    lines = plain.splitlines()
    if (len(lines) != 2 or not lines[0].startswith("untrusted comment:") or not _BODY.fullmatch(lines[1])
            or base64.b64decode(lines[1])[:2] != b"Ed"):
        raise ValueError("Supply a genuine Tauri updater public key (the .key.pub file), not a placeholder or private key")
    if any(word in plain.lower() for word in ("secret", "private")):
        raise ValueError("Private signing key must never be used as the updater public key")
    return line


def signature(text: str, version: str) -> str:
    """The signature for latest.json, bound to this version, or ValueError."""
    line, plain = _open(text)
    lines = plain.splitlines()
    if (len(lines) != 4 or not lines[0].startswith("untrusted comment:") or not _BODY.fullmatch(lines[1])
            or not lines[2].startswith("trusted comment:") or not _BODY.fullmatch(lines[3])):
        raise ValueError("Missing/invalid Tauri Minisign updater signature")
    if f"version:{version}" not in lines[2].split():
        raise ValueError("Tauri signature must bind the exact application version")
    return line


def same_key(public: str, signed: str) -> bool:
    """Was this signature made with this key? Both carry the key's 8-byte number
    after two letters. It catches a mix-up; Tauri checks the signature itself."""
    def number(text: str) -> bytes:
        return base64.b64decode(_open(text)[1].splitlines()[1])[2:10]
    try:
        return number(public) == number(signed)
    except (IndexError, binascii.Error, ValueError):
        return False
