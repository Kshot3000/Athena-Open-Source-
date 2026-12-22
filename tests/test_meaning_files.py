"""ATHENA-MEANING-1: the recall by meaning files are optional in a package,
but a package never carries half of them, a swapped one or a stale one."""
import hashlib
import json
import unittest
from pathlib import Path
from unittest.mock import patch

from tests import test_pc_voice as voice
from tests import test_phone_hexagon as phone

APP = voice.APP
PINS = json.loads((APP / "src-tauri/meaning/model.json").read_text())


def fake_files(folder: Path) -> dict:
    folder.mkdir(parents=True)
    pins = {}
    for entry in PINS["files"]:
        data = entry["name"].encode() * 9
        (folder / entry["name"]).write_bytes(data)
        pins[entry["name"]] = (len(data), hashlib.sha256(data).hexdigest())
    return pins


class PinTests(unittest.TestCase):
    def test_one_list_feeds_every_reader(self):
        self.assertEqual(PINS["license"], "Apache-2.0")
        self.assertIn('include_str!("../meaning/model.json")', (APP / "src-tauri/src/meaning.rs").read_text())
        self.assertIn("src-tauri/meaning/model.json", (voice.ROOT / "scripts/run_pc_app.ps1").read_text())
        workflow = (voice.ROOT / ".github/workflows/android-offline.yml").read_text()
        self.assertIn(PINS["source"] + "$file", workflow)
        self.assertIn('--meaning "$RUNNER_TEMP/meaning"', workflow)
        for entry in PINS["files"]:
            self.assertRegex(entry["sha256"], r"^[0-9a-f]{64}$")
            self.assertIn(entry["name"], workflow)


class WindowsStagingTests(unittest.TestCase):
    def setUp(self):
        voice.PrepareWindowsVoiceTests.setUp(self)
        self.meaning = self.tmp / "meaning"
        patcher = patch.dict(self.prep.MEANING_FILES, fake_files(self.meaning), clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)

    def stage(self, meaning):
        result = self.prep.stage_windows(self.model, self.runtime, *self.shas, True,
                                         voice=self.voice, meaning=meaning)
        config = json.loads((self.app / "src-tauri/tauri.release.conf.json").read_text())
        mapped = {name for name in config["bundle"]["resources"].values() if name.startswith("meaning/")}
        folder = self.app / "src-tauri/resources/meaning"
        staged = {f"meaning/{p.name}" for p in folder.iterdir()} if folder.exists() else set()
        self.assertEqual(mapped, staged)
        self.assertEqual(result["recall_by_meaning_staged"], bool(staged))
        return staged

    def test_all_files_or_none_and_nothing_stale(self):
        self.assertEqual(len(self.stage(self.meaning)), 2)
        self.assertEqual(self.stage(None), set())

    def test_a_changed_file_refuses_the_staging(self):
        name = PINS["files"][0]["name"]
        (self.meaning / name).write_bytes(b"x" * self.prep.MEANING_FILES[name][0])
        with self.assertRaisesRegex(ValueError, "identity mismatch"):
            self.stage(self.meaning)
        self.assertFalse((self.app / "src-tauri").exists())


class InstallerTests(unittest.TestCase):
    _inputs = voice.PcInstallerVoiceTests._inputs

    def setUp(self):
        voice.PcInstallerVoiceTests.setUp(self)
        pins = fake_files(self.tmp / "meaning")
        patcher = patch.dict(self.pc.MEANING_FILES, pins, clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.meaning = [{"source": f"meaning/{n}", "destination": f"meaning/{n}", "sha256": d}
                        for n, (_, d) in pins.items()]

    def test_complete_set_ships_and_a_partial_or_foreign_one_is_refused(self):
        base = [self.notice, *self.entries]
        self.assertIn(self.meaning[0]["destination"], self._inputs(base + self.meaning))
        with self.assertRaisesRegex(ValueError, "all of its pinned files or none"):
            self._inputs(base + self.meaning[:1])
        with self.assertRaisesRegex(ValueError, "Not a pinned recall by meaning file"):
            self._inputs(base + [{**self.meaning[0], "destination": "meaning/other.bin"}])


class PhonePackTests(unittest.TestCase):
    setUp, tearDown = phone.VariantPack.setUp, phone.VariantPack.tearDown

    def test_the_signed_app_carries_the_verified_files(self):
        folder = self.root / "meaning"
        pins = fake_files(folder)
        real = phone.packer.pack

        def with_meaning(args):
            args.meaning = folder
            return real(args)
        with patch.dict(phone.packer.MEANING_FILES, pins, clear=True), \
                patch.object(phone.packer, "pack", with_meaning), \
                phone.VariantPack.pack(self, "standard") as apk:
            self.assertEqual({n for n in apk.namelist() if n.startswith("assets/athena-meaning/")},
                             {f"assets/athena-meaning/{n}" for n in pins})

    def test_the_whole_phone_bundle_stays_inside_one_apk(self):
        hearing = json.loads((APP / "src-tauri/voice/hearing.json").read_text())
        optional = sum(entry["bytes"] for entry in PINS["files"] + hearing["files"])
        spoken = sum(size for size, _ in phone.packer.VOICE_FILES.values())
        self.assertLess(phone.packer.VARIANTS["standard"]["bytes"] + spoken + optional + 512 * 1024 ** 2, 0xfffffffe)


if __name__ == "__main__":
    unittest.main()
