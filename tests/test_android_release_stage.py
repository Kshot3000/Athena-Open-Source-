"""MOBILE-LAUNCH-1B: stage() validation + write_model edge cases for the
Android release packer (apps/athena-aegis/release/build_android.py).

test_android_model_parts.py already covers write_model's basic split and
truncated/surplus/changed rejection. This file covers what it does not:
stage()'s ARM64-ELF gate, the generated-app package-identity gate, the
runner/activity install and the idempotent gradle patch, plus
write_model's part naming, exact-chunk-boundary behaviour, short-read
sources, distinct failure messages, and the manifest pin agreement the
MOBILE-LAUNCH-1 audit relies on. Synthetic fixtures only - no SDK, no
gigabyte model.
"""
import hashlib
import importlib.util
import io
import json
import shutil
from pathlib import Path
import tempfile
import unittest
import xml.etree.ElementTree
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
path = ROOT / "apps/athena-aegis/release/build_android.py"
spec = importlib.util.spec_from_file_location("android_release_stage", path)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

PACKAGE = "package com.kshot.athenaaegissystems"


def elf(machine=b"\xb7\x00", ei_class=2, ei_data=1, magic=b"\x7fELF"):
    head = bytearray(64)
    head[0:4] = magic
    head[4] = ei_class
    head[5] = ei_data
    head[16:18] = b"\x03\x00"  # ET_DYN (PIE)
    head[18:20] = machine
    return bytes(head)


class ShortRead(io.BytesIO):
    """A source whose read() never returns more than 3 bytes."""

    def read(self, n=-1):
        return super().read(3 if n < 0 else min(n, 3))


class WriteModelEdges(unittest.TestCase):
    payload = b"GGUF0123456789abc"  # 17 bytes

    def package(self, data, source=None, chunk=8, digest=None):
        result = io.BytesIO()
        with ZipFile(result, "w") as archive:
            module.write_model(
                archive, source or io.BytesIO(data), len(self.payload),
                digest or hashlib.sha256(self.payload).hexdigest(), chunk)
        return result

    def test_part_names_are_prefixed_and_zero_padded(self):
        with ZipFile(self.package(self.payload)) as archive:
            self.assertEqual(
                archive.namelist(),
                [module.PREFIX + f"model-{i:02}" for i in range(3)])

    def test_exact_chunk_multiple_makes_no_empty_trailing_part(self):
        data = self.payload[:16]
        result = io.BytesIO()
        with ZipFile(result, "w") as archive:
            module.write_model(archive, io.BytesIO(data), len(data),
                               hashlib.sha256(data).hexdigest(), 8)
        with ZipFile(result) as archive:
            self.assertEqual([p.file_size for p in archive.infolist()], [8, 8])

    def test_short_read_source_still_reassembles(self):
        with ZipFile(self.package(self.payload,
                                  source=ShortRead(self.payload))) as archive:
            self.assertEqual(
                b"".join(archive.read(p) for p in archive.infolist()),
                self.payload)

    def test_truncation_and_digest_mismatch_have_distinct_messages(self):
        with self.assertRaisesRegex(ValueError, "truncated"):
            self.package(self.payload[:-1])
        wrong = hashlib.sha256(b"other").hexdigest()
        with self.assertRaisesRegex(ValueError, "identity mismatch"):
            self.package(self.payload, digest=wrong)

    def test_pins_agree_with_model_manifest(self):
        manifest = json.loads(
            (ROOT / "apps/athena-aegis/release/model-manifest.json")
            .read_text())
        android = manifest["platforms"]["android"]
        self.assertEqual(module.MODEL_SHA, android["model_sha256"])
        self.assertEqual(module.MODEL_BYTES, android["estimated_bytes"])
        self.assertEqual(module.PART, 256 * 1024 * 1024)


class StageValidation(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.app = root / "app"
        self.project = root / "project"
        reviewed = self.app / "release/android"
        reviewed.mkdir(parents=True)
        (reviewed / "MainActivity.kt").write_text(
            PACKAGE + "\n// reviewed activity\n")
        shutil.copytree(ROOT / "apps/athena-aegis/release/android/icon", reviewed / "icon")
        main = self.project / "app/src/main"
        activity_dir = main / "java/com/example"
        activity_dir.mkdir(parents=True)
        self.activity = activity_dir / "MainActivity.kt"
        self.activity.write_text(PACKAGE + "\n// generated activity\n")
        # stage() injects RECORD_AUDIO into the manifest (#161 mic motion);
        # a real Android project always has one, so the fixture must too.
        # One fixture only: a second write here once silently replaced the
        # PR #163 fixture and made its existing-permission test vacuous.
        self.manifest = main / "AndroidManifest.xml"
        self.manifest.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <application android:label="Athena" />\n'
            '</manifest>\n')
        self.gradle = self.project / "app/build.gradle.kts"
        self.gradle.write_text("android {}\n")
        self.runtime = root / "runner"
        self.patches = [
            patch.object(module, "APP", self.app),
            patch.object(module, "PROJECT", self.project),
            # Standard Hexagon staging needs the pinned tarball + NDK;
            # its pure halves are covered in test_phone_hexagon.py.
            patch.object(module, "stage_hexagon", lambda src, activity: None),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    def test_valid_stage_installs_runner_activity_and_gradle_patch(self):
        self.runtime.write_bytes(elf() + b"runner-body")
        module.stage(self.runtime)
        dest = (self.project / "app/src/main/jniLibs/arm64-v8a/"
                "libathena_runner.so")
        self.assertEqual(dest.read_bytes(), elf() + b"runner-body")
        self.assertIn("// reviewed activity", self.activity.read_text())
        config = self.gradle.read_text()
        self.assertIn("// Athena offline native executable", config)
        self.assertIn("useLegacyPackaging = true", config)
        # Idempotent: a second stage must not duplicate the patch.
        module.stage(self.runtime)
        self.assertEqual(
            self.gradle.read_text().count("// Athena offline native executable"),
            1)

        self.assertEqual(self.manifest.read_text().count("android.permission.RECORD_AUDIO"), 1)
        self.assertEqual(self.manifest.read_text().count("android.hardware.microphone"), 1)
        # Hand control: the camera is asked for once and never required.
        self.assertEqual(self.manifest.read_text().count("android.permission.CAMERA"), 1)
        self.assertEqual(self.manifest.read_text().count(
            'android.hardware.camera" android:required="false"'), 1)
        # Reminders ring on the minute with the app closed.
        self.assertEqual(self.manifest.read_text().count("android.permission.USE_EXACT_ALARM"), 1)
        # PHONE-MIC-1: the WebView's microphone needs both, or it gets none.
        for permission in ("RECORD_AUDIO", "MODIFY_AUDIO_SETTINGS"):
            self.assertEqual(self.manifest.read_text().count(f'"android.permission.{permission}"'), 1)
        self.assertEqual(self.manifest.read_text().count("android.permission.SCHEDULE_EXACT_ALARM"), 1)

    def test_the_copy_for_the_store_asks_for_the_other_alarm_and_no_television(self):
        self.manifest.write_text(
            '<?xml version="1.0" encoding="utf-8"?>\n'
            '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n'
            '    <!-- AndroidTV support -->\n'
            '    <uses-feature android:name="android.software.leanback" android:required="false" />\n'
            '    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />\n'
            '    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />\n'
            '    <application android:label="Athena"><activity android:configChanges="locale" android:name=".MainActivity"><intent-filter>\n'
            '        <category android:name="android.intent.category.LAUNCHER" />\n'
            '        <!-- AndroidTV support -->\n'
            '        <category android:name="android.intent.category.LEANBACK_LAUNCHER" />\n'
            '    </intent-filter></activity></application>\n</manifest>\n')
        self.runtime.write_bytes(elf())
        for _ in range(2):
            module.stage(self.runtime, store=True)
            text = self.manifest.read_text()
            for word in ("USE_EXACT_ALARM", "leanback", "LEANBACK", "maxSdkVersion"):
                self.assertNotIn(word, text)
            self.assertEqual(text.count("SCHEDULE_EXACT_ALARM"), 1)
            self.assertEqual(text.count("category.LAUNCHER"), 1)
            xml.etree.ElementTree.fromstring(text)
        module.stage(self.runtime)
        self.assertEqual(self.manifest.read_text().count("USE_EXACT_ALARM"), 1, "the website's copy gets its own back")

    def test_the_home_network_stays_open_until_the_app_asks_for_it(self):
        self.runtime.write_bytes(elf())
        self.gradle.write_text("android {\n    compileSdk = 37\n    targetSdk = 37\n}\n")
        module.stage(self.runtime)
        self.assertIn("compileSdk = 37", self.gradle.read_text())
        self.assertIn("targetSdk = 36\n", self.gradle.read_text())

    def test_folding_the_phone_does_not_restart_the_app(self):
        self.runtime.write_bytes(elf())
        self.manifest.write_text(self.manifest.read_text().replace(
            '<application android:label="Athena" />',
            '<application android:theme="@style/Theme.athena">\n        <activity\n'
            '            android:configChanges="orientation|screenSize"\n'
            '            android:name=".MainActivity" />\n    </application>'))
        module.stage(self.runtime)
        first = self.manifest.read_text()
        module.stage(self.runtime)
        self.assertEqual(self.manifest.read_text(), first)
        self.assertIn('configChanges="orientation|screenSize|density|fontScale', first)
        self.assertEqual(first.count('windowSoftInputMode="adjustResize"'), 1)

    def test_the_first_frame_is_her_night_colour_in_light_mode_too(self):
        self.runtime.write_bytes(elf())
        self.manifest.write_text(self.manifest.read_text().replace(
            "<application ", '<application android:theme="@style/Theme.athena" '))
        res = self.project / "app/src/main/res"
        for folder in ("values", "values-night"):
            (res / folder).mkdir(parents=True)
            (res / folder / "themes.xml").write_text("<resources/>")
        module.stage(self.runtime)
        module.stage(self.runtime)
        self.assertFalse((res / "values-night/themes.xml").exists())
        for folder in ("values", "values-v31"):
            text = (res / folder / "themes.xml").read_text()
            self.assertIn('name="Theme.athena" parent="Theme.Material3.Dark.NoActionBar"', text)
            self.assertIn("@color/athena_night", text)
        self.assertNotIn("SplashScreen", (res / "values/themes.xml").read_text())

    def test_the_home_screen_icon_is_athena_in_every_size(self):
        self.runtime.write_bytes(elf())
        res = self.project / "app/src/main/res"
        for folder in ("mipmap-mdpi", "mipmap-xxxhdpi"):
            (res / folder).mkdir(parents=True)
            for name in ("ic_launcher", "ic_launcher_round", "ic_launcher_foreground"):
                (res / folder / f"{name}.png").write_bytes(b"generated logo")
        module.stage(self.runtime)
        module.stage(self.runtime)
        art = ROOT / "apps/athena-aegis/release/android/icon"
        self.assertEqual(sorted(str(p.relative_to(res)) for p in res.rglob("*") if p.is_file()), [
            "drawable-nodpi/athena_icon.webp", "drawable-nodpi/athena_icon_sky.webp",
            "drawable/athena_icon_line.xml", "drawable/athena_notice.xml",
            "mipmap-anydpi-v26/ic_launcher.xml",
            "mipmap-xxxhdpi/ic_launcher.png"])
        self.assertEqual((res / "mipmap-xxxhdpi/ic_launcher.png").read_bytes(),
                         (art / "ic_launcher.png").read_bytes())
        launcher = (res / "mipmap-anydpi-v26/ic_launcher.xml").read_text()
        for layer in ("athena_icon_sky", "athena_icon", "athena_icon_line"):
            self.assertIn(f'"@drawable/{layer}"', launcher)
        # The mark beside a reminder is named in Rust and put there by stage().
        notice = (ROOT / "apps/athena-aegis/src-tauri/src/reminder_notice.rs").read_text()
        self.assertIn('MARK: &str = "athena_notice"', notice)

    def test_the_window_and_tray_get_a_clear_icon(self):
        """Tauri uses the first picture in icon.ico, so it must not be the 16 pixel one."""
        icon = (ROOT / "apps/athena-aegis/src-tauri/icons/icon.ico").read_bytes()
        count = int.from_bytes(icon[4:6], "little")
        sizes = [icon[6 + 16 * i] or 256 for i in range(count)]
        self.assertEqual(sizes[0], 32)
        self.assertEqual(sorted(sizes), [16, 20, 24, 32, 40, 48, 64, 128, 256])

    def test_androids_cloud_backup_is_off_however_the_project_started(self):
        self.runtime.write_bytes(elf())
        base = self.manifest.read_text()
        for existing in ("", ' android:allowBackup="true"', " android:allowBackup = 'true'"):
            with self.subTest(existing=existing):
                self.manifest.write_text(base.replace("<application", "<application" + existing, 1))
                module.stage(self.runtime)
                xml = self.manifest.read_text()
                self.assertEqual(xml.count("allowBackup"), 1)
                self.assertRegex(xml, r'<application android:allowBackup="false"[\s/>]')

    def test_lite_existing_permission_does_not_require_microphone_hardware(self):
        self.runtime.write_bytes(elf())
        self.manifest.write_text(self.manifest.read_text().replace(
            "<application ", '<uses-permission android:name="android.permission.RECORD_AUDIO" />\n    <application '))
        # Precondition: the permission really is pre-declared and the
        # feature really is absent (guards against a vacuous fixture).
        self.assertEqual(
            self.manifest.read_text().count("android.permission.RECORD_AUDIO"), 1)
        self.assertNotIn("android.hardware.microphone", self.manifest.read_text())
        module.stage(self.runtime, variant="lite")
        module.stage(self.runtime, variant="lite")
        xml = self.manifest.read_text()
        self.assertEqual(xml.count("android.permission.RECORD_AUDIO"), 1)
        self.assertEqual(xml.count("android.hardware.microphone"), 1)
        self.assertIn('android.hardware.microphone" android:required="false"', xml)

    def test_existing_microphone_feature_is_made_optional(self):
        # required="true" and a missing required attribute (Android's
        # default is true) both keep mic-less devices out; staging must
        # normalize either, not just skip adding a second feature.
        self.runtime.write_bytes(elf())
        base = self.manifest.read_text()
        for feature in (
                '<uses-feature android:name="android.hardware.microphone" android:required="true" />',
                '<uses-feature android:name="android.hardware.microphone" />',
                '<uses-feature android:required="true" android:name="android.hardware.microphone"/>'):
            with self.subTest(feature=feature):
                self.manifest.write_text(base.replace(
                    "<application ", feature + "\n    <application "))
                module.stage(self.runtime, variant="lite")
                module.stage(self.runtime, variant="lite")
                xml = self.manifest.read_text()
                self.assertEqual(xml.count("android.hardware.microphone"), 1)
                self.assertEqual(xml.count("android.permission.RECORD_AUDIO"), 1)
                self.assertIn('android:required="false"', xml)
                self.assertNotIn('android:required="true"', xml)

    def test_comments_do_not_count_as_declarations(self):
        self.runtime.write_bytes(elf())
        self.manifest.write_text(self.manifest.read_text().replace(
            "<application ",
            '<!-- <uses-permission android:name="android.permission.RECORD_AUDIO" />'
            ' <uses-feature android:name="android.hardware.microphone" />'
            ' <application example> -->\n    <application '))
        module.stage(self.runtime, variant="lite")
        xml = self.manifest.read_text()
        live = xml.split("-->", 1)[1]
        self.assertEqual(live.count("android.permission.RECORD_AUDIO"), 1)
        self.assertEqual(live.count("android.hardware.microphone"), 1)
        self.assertIn('android:required="false"', live)

    def test_application_lookalike_and_ineffective_permission_reject(self):
        self.runtime.write_bytes(elf())
        base = self.manifest.read_text()
        self.manifest.write_text(base.replace("<application ", "<applicationX "))
        with self.assertRaisesRegex(ValueError, "application element"):
            module.stage(self.runtime, variant="lite")
        self.assertIn("// generated activity", self.activity.read_text())
        self.manifest.write_text(base.replace(
            "<application ",
            '<uses-permission android:name="android.permission.RECORD_AUDIO"'
            ' android:maxSdkVersion="22" />\n    <application '))
        with self.assertRaisesRegex(ValueError, "not a plain"):
            module.stage(self.runtime, variant="lite")

    def test_missing_application_rejects_before_activity_replacement(self):
        self.runtime.write_bytes(elf())
        self.manifest.write_text("<manifest/>")
        with self.assertRaisesRegex(ValueError, "application element"):
            module.stage(self.runtime)
        self.assertIn("// generated activity", self.activity.read_text())

    def test_stage_rejects_non_arm64_or_non_pie_runners(self):
        bad = {
            "not an ELF": b"#!/bin/sh\n" + b"x" * 60,
            "32-bit class": elf(ei_class=1),
            "big-endian": elf(ei_data=2),
            "x86-64 machine": elf(machine=b"\x3e\x00"),
            "truncated header": elf()[:10],
        }
        # Non-PIE: ET_EXEC (2) in bytes 16-17 with the ARM64 machine kept.
        head = bytearray(elf())
        head[16:18] = b"\x02\x00"
        bad["non-PIE type"] = bytes(head)
        for name, data in bad.items():
            with self.subTest(name=name):
                self.runtime.write_bytes(data)
                with self.assertRaises(ValueError):
                    module.stage(self.runtime)

    def test_stage_rejects_wrong_generated_package(self):
        self.activity.write_text("package com.example.other\n")
        self.runtime.write_bytes(elf())
        with self.assertRaisesRegex(ValueError, "application identity"):
            module.stage(self.runtime)


if __name__ == "__main__":
    unittest.main()
