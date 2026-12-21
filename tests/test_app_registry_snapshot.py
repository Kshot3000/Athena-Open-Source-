"""Pin: the app's bundled registry snapshot matches athena/models.json.

HARNESS-GAP-MODELS-2 ships the sidebar Models UI with a display
projection of the registry at apps/athena-aegis/ui/model-registry.json
(only the fields a catalogue renders: id, name, tier, status, licence,
size, quant, scores — never endpoints, model file paths, or API-key
env names, which stay out of the renderer per ui/model-bridge.js).
This test makes drift impossible silently: any registry change to a
projected field fails here until the snapshot is refreshed.
"""

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECTED_FIELDS = ("id", "name", "tier", "status", "licence", "size", "quant", "scores", "roles")


class TestAppRegistrySnapshot(unittest.TestCase):
    def test_snapshot_matches_registry_projection(self):
        registry = json.loads((ROOT / "athena" / "models.json").read_text(encoding="utf-8"))
        snapshot = json.loads(
            (ROOT / "apps" / "athena-aegis" / "ui" / "model-registry.json").read_text(encoding="utf-8")
        )
        self.assertEqual(snapshot["version"], registry["version"])
        self.assertEqual(snapshot["default"], registry["default"])
        expected = [
            {field: model.get(field) for field in PROJECTED_FIELDS}
            for model in registry["models"]
        ]
        self.assertEqual(
            snapshot["models"],
            expected,
            "apps/athena-aegis/ui/model-registry.json drifted from athena/models.json — "
            "refresh the projection (display fields only) to match the registry",
        )

    def test_snapshot_carries_no_renderer_forbidden_fields(self):
        snapshot = json.loads(
            (ROOT / "apps" / "athena-aegis" / "ui" / "model-registry.json").read_text(encoding="utf-8")
        )
        for model in snapshot["models"]:
            for forbidden in ("endpoint", "model", "api_key_env", "timeout", "download"):
                self.assertNotIn(forbidden, model)


if __name__ == "__main__":
    unittest.main()
