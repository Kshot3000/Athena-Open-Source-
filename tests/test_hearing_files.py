"""ATHENA-HEARS-1: the speech recognition files are optional in a package,
but a package never carries half of them, a swapped one or a stale one."""
import hashlib
import json
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from tests import test_pc_voice as voice
from tests import test_phone_hexagon as phone

APP = voice.APP
PINS = json.loads((APP / "src-tauri/voice/hearing.json").read_text())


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
        self.assertEqual(PINS["license"], "MIT")
        rust = (APP / "src-tauri/src/speech_in.rs").read_text()
        self.assertIn('include_str!("../voice/hearing.json")', rust)
        for entry in PINS["files"]:
            self.assertRegex(entry["sha256"], r"^[0-9a-f]{64}$")
            self.assertIn(entry["name"], rust)
        self.assertIn("src-tauri/voice/hearing.json",
                      (voice.ROOT / "scripts/run_pc_app.ps1").read_text())


class WindowsStagingTests(unittest.TestCase):
    def setUp(self):
        voice.PrepareWindowsVoiceTests.setUp(self)
        self.hearing = self.tmp / "hearing"
        pins = fake_files(self.hearing)
        patcher = patch.dict(self.prep.HEARING_FILES, pins, clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)

    def stage(self, hearing):
        result = self.prep.stage_windows(self.model, self.runtime, *self.shas, True,
                                         voice=self.voice, hearing=hearing)
        config = json.loads((self.app / "src-tauri/tauri.release.conf.json").read_text())
        mapped = {name for name in config["bundle"]["resources"].values() if name.startswith("voice/hearing/")}
        folder = self.app / "src-tauri/resources/voice/hearing"
        staged = {f"voice/hearing/{p.name}" for p in folder.iterdir()} if folder.exists() else set()
        self.assertEqual(mapped, staged)
        self.assertEqual(result["speech_recognition_staged"], bool(staged))
        return staged

    def test_all_files_or_none_and_nothing_stale(self):
        self.assertEqual(len(self.stage(self.hearing)), 3)
        self.assertEqual(self.stage(None), set())

    def test_a_changed_file_refuses_the_staging(self):
        name = PINS["files"][2]["name"]
        (self.hearing / name).write_bytes(b"x" * self.prep.HEARING_FILES[name][0])
        with self.assertRaisesRegex(ValueError, "identity mismatch"):
            self.stage(self.hearing)
        self.assertFalse((self.app / "src-tauri").exists())


class InstallerTests(unittest.TestCase):
    _inputs = voice.PcInstallerVoiceTests._inputs

    def setUp(self):
        voice.PcInstallerVoiceTests.setUp(self)
        pins = fake_files(self.tmp / "hearing")
        patcher = patch.dict(self.pc.HEARING_FILES, pins, clear=True)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.hearing = [{"source": f"hearing/{n}", "destination": f"voice/hearing/{n}", "sha256": d}
                        for n, (_, d) in pins.items()]

    def test_complete_set_ships_and_a_partial_or_foreign_one_is_refused(self):
        base = [self.notice, *self.entries]
        self.assertIn(self.hearing[0]["destination"], self._inputs(base + self.hearing))
        with self.assertRaisesRegex(ValueError, "all of its pinned files or none"):
            self._inputs(base + self.hearing[:2])
        foreign = {**self.hearing[0], "destination": "voice/hearing/other.onnx"}
        with self.assertRaisesRegex(ValueError, "Not a pinned speech recognition file"):
            self._inputs(base + [foreign])


class PhonePackTests(unittest.TestCase):
    setUp, tearDown = phone.VariantPack.setUp, phone.VariantPack.tearDown

    def test_the_signed_app_carries_the_verified_files(self):
        folder = self.root / "hearing"
        pins = fake_files(folder)
        real = phone.packer.pack

        def with_hearing(args):
            args.hearing = folder
            return real(args)
        with patch.dict(phone.packer.HEARING_FILES, pins, clear=True), \
                patch.object(phone.packer, "pack", with_hearing), \
                phone.VariantPack.pack(self, "standard") as apk:
            self.assertEqual({n for n in apk.namelist() if n.startswith("assets/athena-hearing/")},
                             {f"assets/athena-hearing/{n}" for n in pins})
        with phone.VariantPack.pack(self, "standard", out="plain.apk") as apk:
            self.assertFalse([n for n in apk.namelist() if "athena-hearing" in n])

    def test_the_whole_phone_bundle_stays_inside_one_apk(self):
        speech = sum(entry["bytes"] for entry in PINS["files"])
        voice_bytes = sum(size for size, _ in phone.packer.VOICE_FILES.values())
        # 512 MB is left for the app, runners and native libraries.
        self.assertLess(phone.packer.VARIANTS["standard"]["bytes"] + voice_bytes + speech
                        + 512 * 1024 ** 2, 0xfffffffe)

    def test_the_android_workflow_packs_the_pinned_archive_and_its_license(self):
        """ATHENA-HEARS-2: without --hearing the APK has no Talk button."""
        workflow = (voice.ROOT / ".github/workflows/android-offline.yml").read_text()
        self.assertIn(PINS["source"], workflow)
        folder = PINS["source"].rsplit("/", 1)[1].removesuffix(".tar.bz2")
        self.assertIn(f'--hearing "$RUNNER_TEMP/{folder}"', workflow)
        self.assertIn('--notice "$RUNNER_TEMP/Whisper-LICENSE"', workflow)


if __name__ == "__main__":
    unittest.main()
