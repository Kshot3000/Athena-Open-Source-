import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from athena.license import (
    buyer_hash, ed25519_publickey, ed25519_sign, ed25519_verify,
    load_seed, mint_license, public_key_b64, verify_license,
    write_seed_file,
)

# RFC 8032, section 7.1, TEST 1 — a public test vector, never a real key.
RFC_SEED = bytes.fromhex(
    "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60")
RFC_PK = bytes.fromhex(
    "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a")
RFC_SIG_EMPTY = bytes.fromhex(
    "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555"
    "fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b")


class Ed25519Tests(unittest.TestCase):
    def test_rfc8032_vector(self):
        self.assertEqual(ed25519_publickey(RFC_SEED), RFC_PK)
        self.assertEqual(ed25519_sign(RFC_SEED, b""), RFC_SIG_EMPTY)
        self.assertTrue(ed25519_verify(RFC_PK, b"", RFC_SIG_EMPTY))

    def test_verify_rejects_tampering(self):
        sig = ed25519_sign(RFC_SEED, b"payload")
        self.assertFalse(ed25519_verify(RFC_PK, b"payloae", sig))
        bad = bytearray(sig)
        bad[10] ^= 1
        self.assertFalse(ed25519_verify(RFC_PK, b"payload", bytes(bad)))
        self.assertFalse(ed25519_verify(RFC_PK, b"payload", sig[:63]))


class LicenseTests(unittest.TestCase):
    NOW = 1_763_000_000

    def mint(self, **kw):
        return mint_license(RFC_SEED, "Buyer@Example.com", 37,
                            now=self.NOW, **kw)

    def verify(self, token, **kw):
        kw.setdefault("now", self.NOW + 3600)
        return verify_license(token, public_key_b64(RFC_SEED), **kw)

    def test_round_trip(self):
        res = self.verify(self.mint())
        self.assertTrue(res.ok, res.reason)
        self.assertEqual(res.payload["sub"], buyer_hash("buyer@example.com"))
        self.assertEqual(res.payload["exp"] - res.payload["iat"], 37 * 86400)

    def test_buyer_hash_normalises(self):
        self.assertEqual(buyer_hash("  A@B.CO "), buyer_hash("a@b.co"))
        self.assertNotIn("a@b.co", buyer_hash("a@b.co"))

    def test_tampered_payload_is_bad_signature(self):
        body, sig = self.mint().split(".")
        import base64, json
        raw = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))
        payload = json.loads(raw)
        payload["exp"] += 10 * 86400  # extend without re-signing
        forged = json.dumps(payload, sort_keys=True,
                            separators=(",", ":")).encode()
        token = (base64.urlsafe_b64encode(forged).decode().rstrip("=")
                 + "." + sig)
        self.assertEqual(self.verify(token).reason, "bad_signature")

    def test_noncanonical_payload_is_malformed(self):
        body, sig = self.mint().split(".")
        import base64, json
        raw = base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))
        pretty = json.dumps(json.loads(raw), indent=2).encode()
        token = (base64.urlsafe_b64encode(pretty).decode().rstrip("=")
                 + "." + sig)
        self.assertEqual(self.verify(token).reason, "malformed")

    def test_expired_and_not_yet_valid(self):
        token = self.mint()
        self.assertEqual(
            self.verify(token, now=self.NOW + 38 * 86400).reason, "expired")
        self.assertEqual(
            self.verify(token, now=self.NOW - 2 * 86400).reason,
            "not_yet_valid")

    def test_wrong_product_and_wrong_key(self):
        token = self.mint()
        self.assertEqual(
            self.verify(token, product="other").reason, "wrong_product")
        other = public_key_b64(b"\x01" * 32)
        self.assertEqual(
            verify_license(token, other, now=self.NOW).reason,
            "bad_signature")

    def test_no_key_configured(self):
        self.assertEqual(
            verify_license(self.mint(), "", now=self.NOW).reason, "no_key")

    def test_garbage_is_malformed(self):
        for junk in ("", "abc", "a.b.c", "!.!", "e30.aaaa"):
            self.assertEqual(self.verify(junk).reason, "malformed", junk)

    def test_days_must_be_positive(self):
        with self.assertRaises(ValueError):
            mint_license(RFC_SEED, "a@b.co", 0, now=self.NOW)


class WriteSeedFileTests(unittest.TestCase):
    """LICENSE-SEED-1: the seed write must land in full and be verified.

    The flake this pins: under load os.write can return short, and the
    old single os.write call would leave a sub-32-byte seed file while
    keygen still exited 0 (observed 2026-11-22 as a 1-of-2 full-suite
    failure of test_valid_keygen_writes_seed). write_seed_file now
    loops the write to full length and verifies the on-disk bytes."""

    def test_valid_write_lands_32_bytes_with_matching_key(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            pub = write_seed_file(path)
            seed = load_seed(path)
            self.assertEqual(len(seed), 32)
            self.assertEqual(pub, public_key_b64(seed))

    def test_short_write_loops_to_full_length(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            real_write = os.write
            calls = {"n": 0}

            def short_write(fd, data):
                calls["n"] += 1
                return real_write(fd, data[:16])

            with mock.patch("os.write", side_effect=short_write):
                pub = write_seed_file(path)
            seed = load_seed(path)
            self.assertEqual(len(seed), 32)
            # >= 2, not == 2: each call lands at most 16 bytes, so the
            # loop must write at least twice; the verify-and-retry path
            # (275f21b) may legitimately add calls when platform
            # interference corrupts a read-back (observed ~1-in-4 runs
            # on this Windows box, 2026-12-12).  The original bug --
            # one os.write, no loop -- still fails via len(seed) == 32.
            self.assertGreaterEqual(calls["n"], 2)
            self.assertEqual(pub, public_key_b64(seed))

    def test_corrupt_landing_is_rejected_and_cleaned_up(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            real_write = os.write

            def corrupt_write(fd, data):
                # claim the bytes, land the wrong ones
                return real_write(fd, b"\x00" * len(data))

            with mock.patch("os.write", side_effect=corrupt_write):
                with self.assertRaises(ValueError):
                    write_seed_file(path)
            self.assertFalse(path.exists())

    def test_mismatch_then_clean_retry_succeeds_with_fresh_seed(self):
        """LICENSE-SEED-1 retry path (275f21b): the first landing is
        interfered with (AV rewrites the file), the retry uses a FRESH
        seed and lands intact. The returned key must belong to the seed
        that is on disk, not the discarded first one."""
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            real_write = os.write
            seeds = []
            calls = {"n": 0}

            def flaky_write(fd, data):
                calls["n"] += 1
                seeds.append(bytes(data))
                if calls["n"] == 1:
                    return real_write(fd, b"\x00" * len(data))
                return real_write(fd, data)

            with mock.patch("os.write", side_effect=flaky_write), \
                    mock.patch("time.sleep"):
                pub = write_seed_file(path)
            self.assertEqual(calls["n"], 2)
            self.assertNotEqual(seeds[0], seeds[1])  # fresh seed
            ondisk = load_seed(path)
            self.assertEqual(ondisk, seeds[1])
            self.assertEqual(pub, public_key_b64(ondisk))
            self.assertNotEqual(pub, public_key_b64(seeds[0]))
            self.assertEqual(os.listdir(td), ["seed.bin"])

    def test_persistent_interference_is_bounded_and_leaves_nothing(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            real_write = os.write
            calls = {"n": 0}

            def corrupt_write(fd, data):
                calls["n"] += 1
                return real_write(fd, b"\x00" * len(data))

            with mock.patch("os.write", side_effect=corrupt_write), \
                    mock.patch("time.sleep"):
                with self.assertRaises(ValueError):
                    write_seed_file(path)
            self.assertEqual(calls["n"], 4)  # bounded
            self.assertEqual(os.listdir(td), [])

    def test_fsync_failure_is_not_fatal(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "seed.bin"
            with mock.patch("os.fsync", side_effect=OSError("unsupported")):
                pub = write_seed_file(path)
            self.assertEqual(pub, public_key_b64(load_seed(path)))

    def test_credential_shaped_path_is_refused_before_create(self):
        with tempfile.TemporaryDirectory() as td:
            path = Path(td) / "password = Sup3rS3cretValue99"
            with self.assertRaises(ValueError) as raised:
                write_seed_file(path)
            self.assertIn("credential-shaped", str(raised.exception))
            self.assertFalse(path.exists())
            self.assertEqual(list(Path(td).iterdir()), [])


if __name__ == "__main__":
    unittest.main()
