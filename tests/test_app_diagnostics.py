"""Static native-readiness safety regression pins.
The actual model hash comparison is performed by Rust during a user-requested
run, and the live Windows hardware build is tested separately in CI.
"""
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]/"apps"/"athena-aegis"

class DiagnosticsScaffoldingTests(unittest.TestCase):
    def test_only_user_initiated_diagnostics_and_no_cloud_calls(self):
        bridge=(ROOT/"ui"/"diagnostics-bridge.js").read_text(encoding="utf-8")
        panel=(ROOT/"ui"/"diagnostics-center.js").read_text(encoding="utf-8")
        self.assertIn('invoke("local_diagnostics")',bridge)
        self.assertNotIn("fetch(",bridge)
        self.assertNotIn("fetch(",panel)
        self.assertIn('open.addEventListener("click"',panel)
        self.assertIn("ready_to_start",bridge)

    def test_release_artifact_integrity_is_not_self_approved(self):
        rust=(ROOT/"src-tauri"/"src"/"diagnostics.rs").read_text(encoding="utf-8")
        self.assertIn('expected_artifact_hash("model_sha256")',rust)
        # The engine check is shared with the start itself (INSTALL-1).
        self.assertIn("super::verify_engine(&runtime_path)",rust)
        lib=(ROOT/"src-tauri"/"src"/"lib.rs").read_text(encoding="utf-8")
        self.assertIn('expected_artifact_hash("runtime_sha256")',lib)
        self.assertIn("verify_engine(&runtime)?",lib)
        self.assertIn("super::verify_file",rust)
        self.assertIn('summary_ready(&checks)',rust)
        self.assertIn("spawn_blocking", (ROOT/"src-tauri"/"src"/"lib.rs").read_text())
        self.assertIn("cfg!(target_os = \"android\")",rust)

    def test_readiness_does_not_misrepresent_missing_features(self):
        rust=(ROOT/"src-tauri"/"src"/"diagnostics.rs").read_text(encoding="utf-8")
        for gate in ("aegis_tools","memory","updates","RAM/VRAM","GPU compatibility"):
            self.assertIn(gate,rust)
        html=(ROOT/"ui"/"index.html").read_text(encoding="utf-8")
        self.assertIn('id="nav-diagnostics"',html)
        self.assertIn('id="diagnostics-dialog"',html)
        self.assertNotIn("\\n<link rel=",html)

if __name__=="__main__":unittest.main()
