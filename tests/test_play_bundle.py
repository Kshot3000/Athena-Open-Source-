"""PLAY-1: the bundle for Google Play carries what pack() puts into a package."""
import hashlib
import importlib.util
import struct
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "apps/athena-aegis"
spec = importlib.util.spec_from_file_location("play_bundle", APP / "release/build_android.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def library(align=1 << 14, body=b""):
    """A 64-bit ARM library with one loaded part."""
    head = bytearray(64)
    head[:6], head[16:20] = b"\x7fELF\x02\x01", b"\x03\x00\xb7\x00"
    struct.pack_into("<Q", head, 32, 64)
    struct.pack_into("<HH", head, 54, 56, 1)
    part = bytearray(56)
    struct.pack_into("<I", part, 0, 1)
    struct.pack_into("<Q", part, 48, align)
    return bytes(head + part) + body


class PlayBundle(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.src = self.root / "main"
        libs = self.src / "jniLibs/arm64-v8a"
        libs.mkdir(parents=True)
        pins = {"libllama.so": hashlib.sha256(library(body=b"llama")).hexdigest()}
        for one in (patch.object(module, "HEXAGON_LIB_SHA", pins), patch.object(module, "HEXAGON_COMPILED", ("libshim.so",))):
            one.start()
            self.addCleanup(one.stop)
        for name, body in (("libathena_runner.so", b"slow"), ("libathena_runner_fast.so", b"fast"), ("libllama.so", b"llama"), ("libshim.so", b"shim")):
            (libs / name).write_bytes(library(body=body))
        for name in module.VOICE_LIBS:
            (libs / name).write_bytes(library())
        self.notice = self.root / "LICENSE"
        self.notice.write_text("MIT")
        module.stage_bundle(self.src, [self.notice])

    def bundle(self, change=None):
        files = {"base/manifest/AndroidManifest.xml": b"com.kshot.athenaaegissystems"}
        for folder, name in (("jniLibs", "lib"), ("assets", "assets")):
            for path in (self.src / folder).rglob("*"):
                if path.is_file():
                    files[f"base/{name}/{path.relative_to(self.src / folder).as_posix()}"] = path.read_bytes()
        (change or (lambda files: None))(files)
        out = self.root / "app.aab"
        with ZipFile(out, "w") as archive:
            for name, data in files.items():
                archive.writestr(name, data)
        return out

    def test_a_whole_bundle_passes_and_staging_again_leaves_nothing_old(self):
        module.check_bundle(self.bundle())
        module.stage_bundle(self.src, [self.notice, self.notice])
        module.stage_bundle(self.src, [self.notice])
        self.assertEqual([p.name for p in (module.bundle_assets(self.src) / "licenses").iterdir()], ["0-LICENSE"])

    def test_what_is_missing_changed_or_not_allowed_is_refused(self):
        lib, assets = "base/lib/arm64-v8a/", "base/" + module.PREFIX
        cases = {
            "lacks": lambda f: f.pop(assets + "phone-variant"),
            "not the staged one": lambda f: f.update({lib + "libathena_runner.so": library()}),
            "Hexagon library": lambda f: f.update({lib + "libllama.so": library()}),
            "licences": lambda f: f.pop(assets + "licenses/0-LICENSE"),
            "16 KB": lambda f: f.update({lib + "libother.so": library(1 << 12)}),
            "another processor": lambda f: f.update({"base/lib/x86_64/libother.so": library()}),
            "sherpa JNI": lambda f: f.update({"base/" + module.UNUSED_SHERPA_JNI: library()}),
            "USE_EXACT_ALARM": lambda f: f.update({"base/manifest/AndroidManifest.xml": b"android.permission.USE_EXACT_ALARM"}),
            "signed already": lambda f: f.update({"META-INF/UPLOAD.RSA": b"x"}),
        }
        for words, change in cases.items():
            with self.subTest(words), self.assertRaisesRegex(ValueError, words):
                module.check_bundle(self.bundle(change))

    def test_no_store_file_without_a_way_to_report_an_answer(self):
        args = type("Args", (), {"out": self.root / "x.aab", "without_reports": False})
        with patch.object(module, "reports_go_somewhere", return_value=False), patch.object(module, "stage") as stage:
            with self.assertRaisesRegex(ValueError, "report an answer"):
                module.make_bundle(args)
            stage.assert_not_called()
        source = (APP / "src-tauri/src/report.rs").read_text()
        filled = source.replace('FORM: &str = ""', 'FORM: &str = "1FAIpQL_x-1"').replace('ENTRY: &str = ""', 'ENTRY: &str = "12"')
        with patch.object(Path, "read_text", return_value=filled):
            self.assertTrue(module.reports_go_somewhere())


if __name__ == "__main__":
    unittest.main()
