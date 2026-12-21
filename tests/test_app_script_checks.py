"""APP-DIALOG-CHECK-1: every shipped app UI script is syntax-checked.

PR #31 shipped ui/document-dialog.js (loaded by index.html) while neither
standard check list named it: not apps/athena-aegis/package.json's `check`
script and not .github/workflows/tests.yml's app-scripts step. Its only
exercise was the path-filtered Playwright document-workflows workflow, so
a syntax error could land on main uncaught by the standard checks.

These pins are structural: both lists must name exactly the same set of
ui/ scripts, and that set must cover every .js/.mjs file shipped in ui/ —
a future UI script cannot silently go unchecked again.

APP-CHECK-AUTO-1 (2026-12-08): the two hand-kept lists became one script,
apps/athena-aegis/scripts/check-ui.mjs, that discovers every ui/*.js and
ui/*.mjs itself. Both entry points must call it, and neither may drift back
to a hand-kept list that a new module can be missing from.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps" / "athena-aegis"
UI = APP / "ui"
SCRIPT = APP / "scripts" / "check-ui.mjs"
TESTS_YML = ROOT / ".github" / "workflows" / "tests.yml"


def _shipped_ui_scripts() -> list[str]:
    return sorted(
        f"ui/{path.name}" for path in UI.iterdir() if path.suffix in (".js", ".mjs")
    )


class AppScriptCheckCoverageTests(unittest.TestCase):
    def test_package_check_runs_the_discovering_script(self):
        check = json.loads((APP / "package.json").read_text(encoding="utf-8"))["scripts"]["check"]
        self.assertTrue(check.startswith("node scripts/check-ui.mjs"), check)
        self.assertNotIn("node --check ui/", check)

    def test_workflow_runs_the_discovering_script(self):
        text = TESTS_YML.read_text(encoding="utf-8")
        self.assertIn("node apps/athena-aegis/scripts/check-ui.mjs", text)
        self.assertNotIn("node --check apps/athena-aegis/ui/", text)

    def test_script_discovers_js_and_mjs_in_ui(self):
        source = SCRIPT.read_text(encoding="utf-8")
        self.assertIn('"..", "ui"', source)
        self.assertIn(r"\.(m?js)$", source)

    @unittest.skipUnless(shutil.which("node"), "node not installed")
    def test_script_lists_every_shipped_ui_script(self):
        listed = subprocess.run(
            ["node", str(SCRIPT), "--list"], capture_output=True, text=True, check=True
        ).stdout.split()
        self.assertEqual(listed, _shipped_ui_scripts())
        # The APP-DIALOG-CHECK-1 gap itself, named explicitly.
        self.assertIn("ui/document-dialog.js", listed)
        self.assertIn("ui/document-source.mjs", listed)


if __name__ == "__main__":
    unittest.main()
