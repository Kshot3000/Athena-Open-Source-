"""BUNDLE-1: the one Windows download with everything inside."""
import hashlib
import importlib.util
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

APP = Path(__file__).resolve().parents[1] / "apps/athena-aegis"
sys.path.insert(0, str(APP / "release"))
spec = importlib.util.spec_from_file_location("full_download_under_test", APP / "release/build_full_download.py")
full = importlib.util.module_from_spec(spec)
spec.loader.exec_module(full)
HOOKS = (APP / "src-tauri/windows-installer.nsh").read_text(encoding="utf-8")


def fake(name, body):
    return {"name": name, "url": "https://unused.example/x", "bytes": len(body), "sha256": hashlib.sha256(body).hexdigest()}


class FullDownload(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = Path(folder.name)
        self.setup = self.dir / "Athena-1.2.3-windows-x64-setup.exe"
        self.setup.write_bytes(b"MZ setup")

    def keep(self, file, body):
        (self.dir / f"packs-{file['sha256']}").write_bytes(body)

    def test_every_starter_pack_goes_in_and_no_other(self):
        packs = json.loads((APP / "src-tauri/packs.json").read_text(encoding="utf-8"))["packs"]
        kinds = {pack["kind"] for pack in full.chosen_packs()}
        self.assertLessEqual({"model", "voice", "hearing", "vision", "meaning"}, kinds)
        big = next(pack["id"] for pack in packs if not pack["starter"])
        self.assertNotIn(big, [pack["id"] for pack in full.chosen_packs()])
        self.assertIn(big, [pack["id"] for pack in full.chosen_packs((big,))])
        with self.assertRaisesRegex(ValueError, "no pack called nothing"):
            full.chosen_packs(("nothing",))
        lines = full.packs_list(packs).decode().split("\r\n")
        self.assertEqual(lines[:2], [packs[0]["id"], packs[0]["title"]])
        self.assertEqual(len(lines), 2 * len(packs) + 1)

    def test_a_name_that_could_change_the_installers_command_is_refused(self):
        for bad in ({"id": 'a" & calc', "title": "x"}, {"id": "a", "title": "x$INSTDIR"}, {"id": "a", "title": "x\ny"}):
            with self.assertRaises(ValueError):
                full.packs_list([bad])

    def test_a_file_that_is_not_the_pinned_one_stops_the_build(self):
        file = fake("a.bin", b"right")
        self.keep(file, b"wrong")
        with self.assertRaisesRegex(ValueError, "not the pinned file"):
            full.pinned(file, self.dir)
        with self.assertRaisesRegex(ValueError, "build_easy_installer"):
            full.build(self.dir / "other.exe", self.dir, self.dir)

    def test_the_installer_and_the_image_agree(self):
        webview2 = json.loads((APP / "release/webview2.json").read_text(encoding="utf-8"))
        self.assertIn(f"athena-files\\webview2\\{webview2['name']}", HOOKS)
        self.assertRegex(webview2["url"], r"^https://msedge\.sf\.dl\.delivery\.mp\.microsoft\.com/")
        self.assertRegex(webview2["sha256"], r"^[0-9a-f]{64}$")
        self.assertIn("athena-files\\packs.txt", HOOKS)
        self.assertIn('--add-files "$EXEDIR\\athena-files" $R1', HOOKS)
        self.assertIn('step != "--add-files"', (APP / "src-tauri/src/packs.rs").read_text(encoding="utf-8"))
        self.assertTrue(re.search(r'"installerHooks": "windows-installer\.nsh"', (APP / "release/build_easy_installer.py").read_text(encoding="utf-8")))

    def test_the_setup_has_her_pictures_and_words(self):
        """SETUP-LOOK-1: NSIS takes plain bitmaps of these sizes, and its texts are set before Tauri sets up its pages."""
        made = (APP / "release/build_easy_installer.py").read_text(encoding="utf-8")
        for key, name, size in (("sidebarImage", "installer-side.bmp", (164, 314)), ("headerImage", "installer-head.bmp", (150, 57))):
            self.assertIn(f'"{key}": "icons/{name}"', made)
            file = (APP / "src-tauri/icons" / name).read_bytes()
            self.assertEqual((file[:2], int.from_bytes(file[18:22], "little"), int.from_bytes(file[22:26], "little"), file[28]), (b"BM", *size, 24))
        for name in ("WELCOMEPAGE_TITLE", "WELCOMEPAGE_TEXT", "FINISHPAGE_TITLE", "FINISHPAGE_TEXT", "FINISHPAGE_RUN_TEXT"):
            self.assertRegex(HOOKS, rf'(?m)^!define MUI_{name} "[^"]+"$')

    @unittest.skipUnless(importlib.util.find_spec("pycdlib"), "pycdlib is only needed to build the image")
    def test_the_image_holds_what_was_put_in(self):
        import io
        import pycdlib
        brain, webview2 = fake("brain.gguf", b"b" * 5000), fake("wv.exe", b"MZ wv")
        self.keep(brain, b"b" * 5000)
        self.keep(webview2, b"MZ wv")
        packs = [{"id": "p", "title": "Her brain", "folder": "voice/deep", "files": [brain]}]
        with mock.patch.object(full, "chosen_packs", lambda extra: packs), mock.patch.object(full.json, "loads", lambda _: webview2):
            out = full.build(self.setup, self.dir, self.dir / "out", ("p",))
        self.assertEqual(out.name, "Athena-1.2.3-windows-x64-full-p.iso")
        self.assertFalse(list(out.parent.glob("*.part")))
        iso = pycdlib.PyCdlib()
        iso.open(str(out))
        self.addCleanup(iso.close)
        for name, body in (("Install Athena.exe", b"MZ setup"), ("athena-files/voice/deep/brain.gguf", b"b" * 5000),
                           ("athena-files/packs.txt", b"p\r\nHer brain\r\n"), ("athena-files/webview2/wv.exe", b"MZ wv")):
            for kind in ("joliet_path", "udf_path"):
                got = io.BytesIO()
                iso.get_file_from_iso_fp(got, **{kind: f"/{name}"})
                self.assertEqual(got.getvalue(), body, (kind, name))


if __name__ == "__main__":
    unittest.main()
