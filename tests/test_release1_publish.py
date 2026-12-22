"""RELEASE-1 publish prep: checksum, notes rendering, upload gating.

apps/athena-aegis/release/publish_release1.py is GUI-independent prep
for issue #136. It must never build a package and never upload
without an explicit GUI-merged attestation, so these tests pin:

- the SHA-256 matches hashlib and the sidecar is ``sha256sum -c`` form;
- rendering substitutes every placeholder and refuses a leftover
  placeholder, a non-40-hex source SHA, or notes missing the
  UNSIGNED / Apache-2.0 statements;
- dry-run (the default) never invokes gh; --publish without
  --confirm-gui-merged refuses before invoking gh.
"""
import hashlib
import importlib.util
import io
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "apps" / "athena-aegis" / "release" / "publish_release1.py"
SHA = "a" * 40
DIGEST = hashlib.sha256(b"fake-package").hexdigest()
TEMPLATE = (
    "# Athena {{TAG}}\n"
    "Free, Apache-2.0. **This build is UNSIGNED.**\n"
    "Asset: {{ASSET_NAME}} sha256 {{SHA256}} built from {{SOURCE_SHA}}.\n"
)


def _load_module():
    spec = importlib.util.spec_from_file_location("publish_release1_under_test", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class PublishRelease1Tests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.mod = _load_module()
        self.asset = self.dir / "Athena-Aegis-0.1.0-windows-x64.msix"
        self.asset.write_bytes(b"fake-package")
        self.template = self.dir / "draft.md"
        self.template.write_text(TEMPLATE, encoding="utf-8")

    def _argv(self, *extra):
        return ["--asset", str(self.asset), "--template", str(self.template),
                "--source-sha", SHA, *extra]

    def test_sha256_matches_hashlib(self):
        self.assertEqual(self.mod.sha256_of(self.asset), DIGEST)

    def test_sidecar_format(self):
        sidecar = self.mod.write_sidecar(self.asset, DIGEST)
        self.assertEqual(sidecar.name, self.asset.name + ".sha256")
        self.assertEqual(sidecar.read_text(encoding="utf-8"),
                         f"{DIGEST}  {self.asset.name}\n")

    def test_sidecar_rejects_bad_digest(self):
        with self.assertRaises(ValueError):
            self.mod.write_sidecar(self.asset, "not-a-digest")

    def test_render_substitutes_all_tokens(self):
        rendered = self.mod.render_notes(
            self.template, tag="v0.1.0", source_sha=SHA,
            asset_name=self.asset.name, digest=DIGEST)
        self.assertNotIn("{{", rendered)
        self.assertIn("v0.1.0", rendered)
        self.assertIn(SHA, rendered)
        self.assertIn(DIGEST, rendered)

    def test_render_rejects_leftover_placeholder(self):
        bad = self.dir / "bad.md"
        bad.write_text(TEMPLATE + "Unfilled: {{EXTRA}}", encoding="utf-8")
        with self.assertRaises(ValueError):
            self.mod.render_notes(bad, tag="v0.1.0", source_sha=SHA,
                                  asset_name=self.asset.name, digest=DIGEST)

    def test_render_strips_draft_preamble(self):
        draft = self.dir / "draft2.md"
        draft.write_text("# DRAFT — not published\n\nPlaceholders: {{...}}.\n\n---\n\n"
                         + TEMPLATE, encoding="utf-8")
        rendered = self.mod.render_notes(draft, tag="v0.1.0", source_sha=SHA,
                                         asset_name=self.asset.name, digest=DIGEST)
        self.assertNotIn("DRAFT", rendered)
        self.assertNotIn("{{", rendered)

    def test_render_rejects_short_source_sha(self):
        with self.assertRaises(ValueError):
            self.mod.render_notes(self.template, tag="v0.1.0", source_sha="abc",
                                  asset_name=self.asset.name, digest=DIGEST)

    def test_render_rejects_notes_missing_unsigned_or_license(self):
        bad = self.dir / "plain.md"
        bad.write_text("# {{TAG}} {{SOURCE_SHA}} {{ASSET_NAME}} {{SHA256}}", encoding="utf-8")
        with self.assertRaises(ValueError):
            self.mod.render_notes(bad, tag="v0.1.0", source_sha=SHA,
                                  asset_name=self.asset.name, digest=DIGEST)

    def test_dry_run_never_calls_gh(self):
        with mock.patch.object(subprocess, "run") as run, \
                mock.patch.object(shutil, "which", return_value=None):
            out = io.StringIO()
            with redirect_stdout(out):
                rc = self.mod.main(self._argv())
        self.assertEqual(rc, 0)
        run.assert_not_called()
        self.assertIn("DRY RUN", out.getvalue())
        self.assertIn("gh release create", out.getvalue())
        self.assertTrue((self.dir / (self.asset.name + ".sha256")).is_file())
        self.assertTrue((self.dir / (self.asset.name + ".notes.md")).is_file())

    def test_publish_without_gui_confirmation_refuses(self):
        with mock.patch.object(subprocess, "run") as run, \
                mock.patch.object(shutil, "which", return_value="gh"):
            with self.assertRaises(SystemExit) as ctx:
                self.mod.main(self._argv("--publish"))
        self.assertEqual(ctx.exception.code, 2)
        run.assert_not_called()

    def test_publish_with_confirmation_runs_create(self):
        with mock.patch.object(subprocess, "run") as run, \
                mock.patch.object(shutil, "which", return_value="gh"):
            out = io.StringIO()
            with redirect_stdout(out):
                rc = self.mod.main(self._argv("--publish", "--confirm-gui-merged"))
        self.assertEqual(rc, 0)
        run.assert_called_once()
        argv = run.call_args.args[0]
        self.assertEqual(argv[:4], ["gh", "release", "create", "v0.1.0"])
        self.assertIn(str(self.asset), argv)
        self.assertIn(str(self.asset) + ".sha256", argv)

    def test_missing_asset_refuses(self):
        with self.assertRaises(SystemExit) as ctx:
            self.mod.main(["--asset", str(self.dir / "nope.msix"),
                           "--template", str(self.template), "--source-sha", SHA])
        self.assertEqual(ctx.exception.code, 2)


if __name__ == "__main__":
    unittest.main()
