import tempfile
import unittest
from pathlib import Path

from athena.sealed import create_manifest, file_sha256, verify_reveal


class SealedTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.holdout = self.tmp / "holdout.json"
        self.holdout.write_text('[{"task": "secret case", "expected": "ops"}]')
        self.manifest = self.tmp / "manifest.json"

    def test_manifest_commits_to_file(self):
        m = create_manifest(self.holdout, "sol", 1, self.manifest)
        self.assertEqual(m["holdout_sha256"], file_sha256(self.holdout))
        self.assertEqual(m["status"], "sealed")

    def test_reveal_verifies_untampered_file(self):
        create_manifest(self.holdout, "sol", 1, self.manifest)
        revealed = self.tmp / "revealed.json"
        revealed.write_bytes(self.holdout.read_bytes())
        self.assertTrue(verify_reveal(self.manifest, revealed))

    def test_tampered_reveal_fails(self):
        create_manifest(self.holdout, "sol", 1, self.manifest)
        tampered = self.tmp / "tampered.json"
        tampered.write_text('[{"task": "easier case", "expected": "ops"}]')
        self.assertFalse(verify_reveal(self.manifest, tampered))


if __name__ == "__main__":
    unittest.main()
