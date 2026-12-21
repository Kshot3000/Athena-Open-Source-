"""Verify the packer's exact-size and digest contract without moving gigabytes."""
import hashlib
import importlib.util
import io
from pathlib import Path
import unittest
from zipfile import ZipFile, ZIP_STORED

path=Path(__file__).resolve().parents[1]/"apps/athena-aegis/release/build_android.py"
spec=importlib.util.spec_from_file_location("android_release",path)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class ModelParts(unittest.TestCase):
    payload=b"GGUF0123456789abc"
    def package(self,data):
        result=io.BytesIO()
        with ZipFile(result,"w") as archive:
            module.write_model(archive,io.BytesIO(data),len(self.payload),hashlib.sha256(self.payload).hexdigest(),8)
        return result

    def test_reconstructed_parts_are_identical(self):
        with ZipFile(self.package(self.payload)) as archive:
            parts=archive.infolist()
            self.assertEqual([p.file_size for p in parts],[8,8,1])
            self.assertTrue(all(p.compress_type==ZIP_STORED for p in parts))
            self.assertEqual(b"".join(archive.read(p) for p in parts),self.payload)

    def test_truncated_surplus_and_changed_bytes_fail(self):
        for data in (self.payload[:-1],self.payload+b"x",b"X"+self.payload[1:]):
            with self.subTest(data=data),self.assertRaises(ValueError):
                self.package(data)
