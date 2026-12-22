"""PHONE-SMALL-1: the small phone package carries no large file, and the app
is told where to fetch each one. Signing tools are stand-ins here; nothing in
this file proves a phone."""
import argparse
import hashlib
import importlib.util
import io
import json
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
import re
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"
spec = importlib.util.spec_from_file_location("small_packer", APP / "release/build_android.py")
packer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packer)
PACKS = {p["id"]: p for p in json.loads((APP / "src-tauri/packs.json").read_text())["packs"]}


class SmallPackage(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.dir = Path(tmp.name)
        tools = self.dir / "tools"
        tools.mkdir()
        # zipalign -P 16 -f 4 IN OUT copies; its -c check and apksigner verify pass.
        (tools / "zipalign").write_text('#!/bin/sh\n[ "$1" = -c ] || cp "$5" "$6"\n')
        (tools / "apksigner").write_text(
            '#!/bin/sh\n[ "$1" = verify ] && exit 0\nwhile [ $# -gt 2 ]; do shift; [ "$1" = --out ] && cp "$3" "$2" && exit 0; done\n')
        for tool in tools.iterdir():
            tool.chmod(0o755)
        self.runner = self.dir / "runner"
        self.runner.write_bytes(b"runner")
        self.notice = self.dir / "LICENSE"
        self.notice.write_text("licence")
        self.base = self.dir / "base.apk"
        self.write_base()

    def write_base(self, extra=()):
        with ZipFile(self.base, "w") as z:
            z.writestr(packer.RUNNER, b"runner")
            for name in packer.VOICE_LIBS:
                z.writestr(f"lib/arm64-v8a/{name}", b"engine")
            for name in extra:
                z.writestr(name, b"large")

    def pack(self, **more):
        args = dict(variant="lite", small=True, model=None, voice=None, hearing=None, meaning=None,
                    runtime=self.runner, runtime_fast=None, base=self.base, build_tools=self.dir / "tools",
                    keystore=self.dir / "k", alias="a", notice=[self.notice], out=self.dir / "out.apk")
        said = io.StringIO()
        with redirect_stdout(said):
            packer.pack(argparse.Namespace(**(args | more)))
        return json.loads(said.getvalue().splitlines()[-1])

    def test_only_the_app_and_its_engines_are_inside(self):
        receipt = self.pack()
        out = self.dir / "out.apk"
        self.assertTrue(receipt["small"])
        self.assertEqual(receipt["apk_bytes"], out.stat().st_size)
        self.assertEqual(receipt["apk_sha256"], hashlib.sha256(out.read_bytes()).hexdigest())
        self.assertEqual((receipt["voice_sha256"], receipt["hearing_sha256"], receipt["meaning_sha256"]), ({}, {}, {}))
        with ZipFile(out) as z:
            self.assertEqual(sorted(n for n in z.namelist() if n.startswith("assets/")), [
                "assets/athena-qwen/licenses/0-LICENSE", "assets/athena-qwen/phone-variant",
                "assets/athena-qwen/runtime.sha256"])

    def test_large_files_are_refused(self):
        with self.assertRaisesRegex(ValueError, "leave out --model, --voice"):
            self.pack(model=self.runner, voice=self.dir)
        self.write_base(["assets/athena-meaning/model.safetensors"])
        with self.assertRaisesRegex(ValueError, "carries large files"):
            self.pack()
        self.assertFalse((self.dir / "out.apk").exists())

    def test_the_full_package_still_needs_its_files(self):
        argv = ["pack", "--runtime", "r", "--keystore", "k", "--build-tools", "b", "--out", "o.apk",
                "--alias", "a", "--notice", "n", "--base", "b.apk", "--voice", "v"]
        err = io.StringIO()
        with redirect_stderr(err), self.assertRaises(SystemExit):
            packer.main(argv)
        self.assertIn("--model", err.getvalue())
        with self.assertRaisesRegex(ValueError, "use --small"):
            self.pack(small=False)

    def test_every_file_left_out_can_be_downloaded(self):
        for variant, pack in (("standard", "qwen3.5-4b"), ("lite", "qwen3.5-0.8b")):
            pin, file = packer.VARIANTS[variant], PACKS[pack]["files"][0]
            self.assertEqual((pin["bytes"], pin["sha"]), (file["bytes"], file["sha256"]))
        for pack, files in (("voice-kokoro", packer.VOICE_FILES), ("hearing-whisper", packer.HEARING_FILES),
                            ("meaning-minilm", packer.MEANING_FILES)):
            self.assertEqual({f["name"]: (f["bytes"], f["sha256"]) for f in PACKS[pack]["files"]},
                             {name: tuple(pin) for name, pin in files.items()})

    def test_downloads_land_where_a_full_package_unpacks(self):
        bundle = (APP / "src-tauri/src/android_bundle.rs").read_text()
        for pack in ("voice-kokoro", "hearing-whisper", "meaning-minilm"):
            self.assertIn(f'join("{PACKS[pack]["folder"]}")', bundle)
        # Rust calls the screen method by name.
        kotlin = (APP / "release/android/MainActivity.kt").read_text()
        self.assertRegex(kotlin, r"@Keep\s+fun keepAwake\(on: Boolean\)")
        self.assertTrue(re.search(r'"keepAwake", "\(Z\)V"', bundle))


if __name__ == "__main__":
    unittest.main()
