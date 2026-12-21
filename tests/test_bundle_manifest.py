"""BUNDLE-DESIGN-1: the canonical bundle manifest stays internally honest.

athena/bundle_manifest.json is the machine-readable record of the license
audit in docs/BUNDLING.md. These pins keep it from drifting into claims the
audit did not make: every catalog tool carries a license and a class, a
not-bundleable tool never holds a "bundled" edition state, an obligations
row always names its obligations, and every size figure stays labeled an
estimate (or a sourced upstream figure) rather than a measurement.
"""
from __future__ import annotations

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "athena" / "bundle_manifest.json"

CLASSES = {"clean", "obligations", "not-bundleable"}
STATES = {"bundled", "pack", "owner-run", "none"}


class BundleManifestTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
        cls.tools = cls.manifest["tools"]

    def test_every_tool_row_is_complete(self) -> None:
        self.assertEqual(len(self.tools), 55)
        ids = [t["id"] for t in self.tools]
        self.assertEqual(len(set(ids)), len(ids))
        for tool in self.tools:
            self.assertIn(tool["class"], CLASSES, tool["id"])
            self.assertTrue(tool["license"], tool["id"])
            self.assertTrue(tool["license_spdx"], tool["id"])
            self.assertTrue(tool["verified"], tool["id"])
            self.assertIn(tool["phone"], STATES, tool["id"])
            self.assertIn(tool["pc"], STATES, tool["id"])
            self.assertTrue(tool["size_note"], tool["id"])

    def test_class_counts_match_the_audit(self) -> None:
        counts = {c: 0 for c in CLASSES}
        for tool in self.tools:
            counts[tool["class"]] += 1
        self.assertEqual(counts, {"clean": 30, "obligations": 14, "not-bundleable": 11})

    def test_not_bundleable_never_claims_bundled(self) -> None:
        for tool in self.tools:
            if tool["class"] == "not-bundleable":
                self.assertNotEqual(tool["phone"], "bundled", tool["id"])
                self.assertNotEqual(tool["pc"], "bundled", tool["id"])

    def test_obligations_rows_name_their_obligations(self) -> None:
        for tool in self.tools:
            if tool["class"] == "obligations":
                self.assertGreater(len(tool["obligations"]), 0, tool["id"])
            else:
                self.assertEqual(tool["obligations"], [], tool["id"])

    def test_unbundled_rows_have_no_size_estimate(self) -> None:
        # A tool Athena does not ship has no footprint to estimate; a number
        # here would read as a measurement of something that is not shipped.
        for tool in self.tools:
            if tool["phone"] in ("owner-run", "none") and tool["pc"] in ("owner-run", "none"):
                self.assertIsNone(tool["size_mb_estimate"], tool["id"])

    def test_packs_are_named_and_honest(self) -> None:
        pack_ids = [p["id"] for p in self.manifest["packs"]]
        self.assertEqual(len(set(pack_ids)), len(pack_ids))
        referenced = {
            tool["id"] for tool in self.tools if "pack" in (tool["phone"], tool["pc"])
        }
        self.assertTrue(referenced, "expected at least one pack-state tool")


if __name__ == "__main__":
    unittest.main()
