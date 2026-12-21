"""Signed license tokens for Athena (LICENSE-1).

This is an optional signed-token utility, not a purchase or activation
gate: the open-source edition is free, needs no token to run, and the
production key below ships empty, so verification answers no_key.

Format, semantics and key handling are specified in the signed-token spec in athena/license.py.
Design constraints, in order: the verifier must run anywhere with only
the Python standard library and a public key; the private key must never
need to exist on a holder's machine or in this repository; a token must
carry no holder personal data (the holder is bound by a SHA-256 hash of
their normalised email, never the address itself).

Crypto: Ed25519 (RFC 8032) implemented in pure Python below. Token
operations happen once at issuance and once per app start, so the
reference implementation's speed is irrelevant; its auditability is
the point. The native app verifies the same tokens against the shared
vectors in tests/fixtures/license_test_vectors.json.
"""
from __future__ import annotations

import base64
import hashlib
import json
import secrets
import time
from dataclasses import dataclass, field

# ---------------------------------------------------------------- Ed25519
# RFC 8032 reference mathematics, extended coordinates (no inversions in
# the scalar-multiplication loop; one inversion when encoding a point).

_Q = 2**255 - 19
_L = 2**252 + 27742317777372353535851937790883648493
_D = (-121665 * pow(121666, _Q - 2, _Q)) % _Q
_I = pow(2, (_Q - 1) // 4, _Q)


def _xrecover(y: int) -> int:
    xx = (y * y - 1) * pow(_D * y * y + 1, _Q - 2, _Q) % _Q
    x = pow(xx, (_Q + 3) // 8, _Q)
    if (x * x - xx) % _Q != 0:
        x = (x * _I) % _Q
    if x % 2 != 0:
        x = _Q - x
    return x


_BY = (4 * pow(5, _Q - 2, _Q)) % _Q
_B = (_xrecover(_BY), _BY, 1, (_xrecover(_BY) * _BY) % _Q)  # extended (X, Y, Z, T)
_IDENTITY = (0, 1, 1, 0)


def _point_add(P, Q):
    X1, Y1, Z1, T1 = P
    X2, Y2, Z2, T2 = Q
    A = (Y1 - X1) * (Y2 - X2) % _Q
    Bv = (Y1 + X1) * (Y2 + X2) % _Q
    C = 2 * _D * T1 * T2 % _Q
    Dv = 2 * Z1 * Z2 % _Q
    E = (Bv - A) % _Q
    F = (Dv - C) % _Q
    G = (Dv + C) % _Q
    H = (Bv + A) % _Q
    return (E * F % _Q, G * H % _Q, F * G % _Q, E * H % _Q)


def _point_double(P):
    X1, Y1, Z1, _ = P
    A = X1 * X1 % _Q
    Bv = Y1 * Y1 % _Q
    C = 2 * Z1 * Z1 % _Q
    Dv = (-A) % _Q
    E = ((X1 + Y1) * (X1 + Y1) - A - Bv) % _Q
    G = (Dv + Bv) % _Q
    F = (G - C) % _Q
    H = (Dv - Bv) % _Q
    return (E * F % _Q, G * H % _Q, F * G % _Q, E * H % _Q)


def _scalarmult(P, e: int):
    result = _IDENTITY
    addend = P
    while e > 0:
        if e & 1:
            result = _point_add(result, addend)
        addend = _point_double(addend)
        e >>= 1
    return result


def _point_encode(P) -> bytes:
    X, Y, Z, _ = P
    zinv = pow(Z, _Q - 2, _Q)
    x = X * zinv % _Q
    y = Y * zinv % _Q
    bits = [(y >> i) & 1 for i in range(255)] + [x & 1]
    out = bytearray(32)
    for i, bit in enumerate(bits):
        out[i // 8] |= bit << (i % 8)
    return bytes(out)


def _point_decode(data: bytes):
    if len(data) != 32:
        raise ValueError("encoded point must be 32 bytes")
    bits = [(data[i // 8] >> (i % 8)) & 1 for i in range(256)]
    y = sum(bits[i] * 2**i for i in range(255))
    sign = bits[255]
    if y >= _Q:
        raise ValueError("point y out of range")
    x = _xrecover(y)
    if x & 1 != sign:
        x = _Q - x
    if (-x * x + y * y - 1 - _D * x * x * y * y) % _Q != 0:
        raise ValueError("point not on curve")
    return (x, y, 1, x * y % _Q)


def _hint(data: bytes) -> int:
    return int.from_bytes(hashlib.sha512(data).digest(), "little")


def ed25519_publickey(seed: bytes) -> bytes:
    if len(seed) != 32:
        raise ValueError("seed must be 32 bytes")
    h = hashlib.sha512(seed).digest()
    a = int.from_bytes(h[:32], "little")
    a &= (1 << 254) - 8
    a |= 1 << 254
    return _point_encode(_scalarmult(_B, a))


def ed25519_sign(seed: bytes, msg: bytes) -> bytes:
    if len(seed) != 32:
        raise ValueError("seed must be 32 bytes")
    h = hashlib.sha512(seed).digest()
    a = int.from_bytes(h[:32], "little")
    a &= (1 << 254) - 8
    a |= 1 << 254
    prefix = h[32:]
    pk = _point_encode(_scalarmult(_B, a))
    r = _hint(prefix + msg) % _L
    R = _point_encode(_scalarmult(_B, r))
    S = (r + _hint(R + pk + msg) * a) % _L
    return R + S.to_bytes(32, "little")


def ed25519_verify(pk: bytes, msg: bytes, sig: bytes) -> bool:
    if len(pk) != 32 or len(sig) != 64:
        return False
    try:
        A = _point_decode(pk)
        R = _point_decode(sig[:32])
    except ValueError:
        return False
    S = int.from_bytes(sig[32:], "little")
    if S >= _L:
        return False
    k = _hint(sig[:32] + pk + msg) % _L
    left = _scalarmult(_B, S)
    right = _point_add(R, _scalarmult(A, k))
    return _point_encode(left) == _point_encode(right)


# ---------------------------------------------------------------- License

PRODUCT = "athena"
# The production public key is generated by the maintainer with
# `license-keygen` and pasted here (and into the native app) before a
# production key is configured. Empty means "no production key configured": verification
# then requires an explicit key, so nothing silently trusts a default.
PRODUCTION_PUBLIC_KEY_B64 = ""

_B64_ALPHABET = frozenset(
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_")


def _b64e(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")


def _b64d(text: str) -> bytes:
    if any(c not in _B64_ALPHABET for c in text):
        raise ValueError("not base64url")
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def buyer_hash(email: str) -> str:
    """Bind a token to a holder without carrying the address itself."""
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()


def canonical_payload(payload: dict) -> bytes:
    return json.dumps(payload, sort_keys=True, separators=(",", ":"),
                      ensure_ascii=True).encode("utf-8")


def mint_license(seed: bytes, email: str, days: int, *,
                 plan: str = "monthly", now: int | None = None,
                 product: str = PRODUCT) -> str:
    """Issue a token. `seed` is the private key: 32 bytes held by the
    issuer, never committed. Validity is [now, now + days]; the issuance
    flow (the signed-token spec in athena/license.py) sets days to the validity period plus grace."""
    if days <= 0:
        raise ValueError("days must be positive")
    iat = int(time.time()) if now is None else int(now)
    payload = {
        "v": 1,
        "product": product,
        "sub": buyer_hash(email),
        "iat": iat,
        "exp": iat + days * 86400,
        "plan": plan,
        "nonce": secrets.token_hex(8),
    }
    body = canonical_payload(payload)
    return _b64e(body) + "." + _b64e(ed25519_sign(seed, body))


@dataclass
class LicenseResult:
    ok: bool
    reason: str  # valid | malformed | bad_signature | wrong_product |
    #              expired | not_yet_valid | no_key
    payload: dict = field(default_factory=dict)


def verify_license(token: str, public_key_b64: str, *,
                     now: int | None = None,
                     product: str = PRODUCT) -> LicenseResult:
    if not public_key_b64:
        return LicenseResult(False, "no_key")
    try:
        pk = _b64d(public_key_b64)
        body_part, sig_part = token.strip().split(".")
        body = _b64d(body_part)
        sig = _b64d(sig_part)
        payload = json.loads(body.decode("utf-8"))
        if not isinstance(payload, dict) or canonical_payload(payload) != body:
            return LicenseResult(False, "malformed")
        shape = {"v": int, "product": str, "sub": str, "iat": int,
                 "exp": int, "plan": str, "nonce": str}
        if set(payload) != set(shape) or any(
                not isinstance(payload[k], t) or isinstance(payload[k], bool)
                for k, t in shape.items()):
            return LicenseResult(False, "malformed")
    except Exception:
        return LicenseResult(False, "malformed")
    if not ed25519_verify(pk, body, sig):
        return LicenseResult(False, "bad_signature")
    if payload.get("v") != 1 or payload.get("product") != product:
        return LicenseResult(False, "wrong_product", payload)
    moment = int(time.time()) if now is None else int(now)
    if moment > int(payload.get("exp", 0)):
        return LicenseResult(False, "expired", payload)
    if int(payload.get("iat", 0)) > moment + 86400:
        return LicenseResult(False, "not_yet_valid", payload)
    return LicenseResult(True, "valid", payload)


# ---------------------------------------------------------------- Key files

# A pasted password or token used as --out used to become the seed
# filename and then print on success. Demo, lessons and native file
# writes already withhold those shapes; the signing seed is the
# crown jewel, so a matching path is refused before any byte lands.
WITHHELD_SEED_PATH = (
    "Aegis withheld this seed path: it carries a credential-shaped value."
)


def seed_path_carries_credential_shape(path) -> bool:
    """True when the seed path itself matches scan_output.

    scan_output keeps placeholder and format-discussion exemptions,
    so a documented example path still writes.
    """
    from .security import scan_output

    return bool(scan_output(str(path)))


def write_seed_file(path) -> str:
    """Generate a fresh signing seed at `path` (created exclusively,
    mode 0600) and return the public key, base64url. The seed file is
    the crown jewel of the license system: it lives on the seller's
    machine, outside this repository, forever.

    A credential-shaped path is refused before the exclusive create,
    so a pasted secret never becomes the filename of the signing seed.

    The write is looped until the whole seed is on disk (os.write may
    return short under load) and the on-disk bytes are verified against
    the generated seed. That verification can itself be defeated by
    platform interference (Windows real-time AV / endpoint scanning the
    freshly-created file between close and read-back) - the 2026-11-22
    flaky full-suite failure of test_valid_keygen_writes_seed
    (LICENSE-SEED-1). A mismatch therefore deletes the corrupt file and
    retries with a fresh seed a bounded number of times before failing,
    so a corrupt or partially-altered seed is never left behind and the
    CLI exits non-zero instead of reporting success."""
    import os
    from pathlib import Path
    from time import sleep

    if seed_path_carries_credential_shape(path):
        raise ValueError(WITHHELD_SEED_PATH)

    last_exc: ValueError | None = None
    for attempt in range(1, 5):
        seed = secrets.token_bytes(32)
        fd = os.open(Path(path), os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        try:
            written = 0
            while written < len(seed):
                n = os.write(fd, seed[written:])
                if n <= 0:
                    raise OSError("os.write made no progress on the seed file")
                written += n
            try:
                os.fsync(fd)
            except OSError:
                pass
        finally:
            os.close(fd)
        ondisk = Path(path).read_bytes()
        if ondisk == seed:
            return _b64e(ed25519_publickey(seed))
        # Mismatch: filesystem/AV interference. Delete the corrupt file
        # and retry with a fresh seed (a partially-altered seed must
        # never be trusted or left behind).
        Path(path).unlink(missing_ok=True)
        last_exc = ValueError(
            "seed file did not land intact (short write or filesystem "
            "interference) - file deleted, keygen failed")
        if attempt < 4:
            sleep(0.05 * attempt)
    Path(path).unlink(missing_ok=True)
    assert last_exc is not None
    raise last_exc


def load_seed(path) -> bytes:
    from pathlib import Path

    seed = Path(path).read_bytes()
    if len(seed) != 32:
        raise ValueError("seed file must contain exactly 32 bytes")
    return seed


def public_key_b64(seed: bytes) -> str:
    return _b64e(ed25519_publickey(seed))
