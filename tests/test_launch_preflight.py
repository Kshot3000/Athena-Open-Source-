import base64
import json
import tempfile
import unittest
from pathlib import Path
from scripts.launch_preflight import inspect, APP

BATTERY = ("main", "semantic", "adversarial", "triage", "codefix")
FULL_SCORES = {f"{suite}/{split}": 0.9 for suite in BATTERY
               for split in ("train", "holdout")}
FILENAMES = {"windows": "windows.msix", "android": "android.apk",
             "android_lite": "android_lite.apk"}


class LaunchPreflightTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.key = base64.b64encode(bytes(range(32))).decode()
        self.registry = {"default": "qwen3.5-4b", "models": [
            {"id": "qwen3.5-4b", "scores": dict(FULL_SCORES)},
            {"id": "qwen3.5-0.8b", "scores": dict(FULL_SCORES)}]}
        self.manifest = {"schema": 1, "release_channel": "website-direct",
                         "release_ready": True, "platforms": {
            p: {"model_id": m, "model_sha256": "0123456789abcdef" * 4,
                "required": True,
                "bundled_model_required": True,
                "license_review": "approved by release operator",
                "developer_verification": "verified",
                "runtime_sha256": "fedcba9876543210" * 4,
                "source_revision": f"example/{m}@"
                                   + "0123456789abcdef" * 2 + "01234567",
                "signing_status": "signed", "release_filename": FILENAMES[p]}
            for p, m in (("windows", "qwen3.5-4b"), ("android", "qwen3.5-4b"),
                         ("android_lite", "qwen3.5-0.8b"))}}

    def write(self, path, content):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")

    def run_check(self, second_key=None):
        self.write("athena/models.json", json.dumps(self.registry))
        self.write(APP + "release/model-manifest.json", json.dumps(self.manifest))
        self.write("athena/license.py", f'PRODUCTION_PUBLIC_KEY_B64 = "{self.key}"')
        self.write(APP + "ui/license.mjs", f'export const PRODUCTION_PUBLIC_KEY_B64 = "{self.key if second_key is None else second_key}";')
        return inspect(self.root)

    def test_complete_metadata(self):
        self.assertEqual(self.run_check(), [])

    def test_mismatch_and_unsigned(self):
        self.registry["default"] = "different"
        self.manifest["platforms"]["android"]["signing_status"] = "not signed"
        failures = self.run_check()
        self.assertIn("Windows package model differs from registry default", failures)
        self.assertIn("android: signing not recorded", failures)

    def test_keys_fail_closed(self):
        for key in ("", "bad", base64.b64encode(bytes(32)).decode()):
            self.assertIn("Production public keys absent, malformed or inconsistent", self.run_check(key))

    def test_pending_scores_and_digest(self):
        self.registry["models"][0]["scores"] = None
        self.manifest["platforms"]["windows"]["model_sha256"] = None
        failures = self.run_check()
        self.assertIn("windows: pinned model has no registry scores", failures)
        self.assertIn("windows: model digest missing or malformed", failures)

    def test_required_variants_cannot_disappear(self):
        rows = self.manifest["platforms"]
        for platform in list(rows):
            with self.subTest(platform=platform):
                row = rows.pop(platform)
                self.assertIn(f"{platform}: required release entry missing", self.run_check())
                rows[platform] = row

    def test_staging_and_operator_checks_are_independent_of_signing(self):
        rows = self.manifest["platforms"]
        rows["windows"]["runtime_sha256"] = ""
        rows["android"]["developer_verification"] = "pending"
        rows["android_lite"]["license_review"] = "pending"
        self.assertCountEqual(self.run_check(), [
            "windows: runtime digest missing or malformed",
            "android: developer verification not recorded",
            "android_lite: redistribution review not approved",
        ])

    def test_filename_must_be_distinct_and_not_a_path(self):
        row = self.manifest["platforms"]["android_lite"]
        for name in (" ", "../app.apk", r"build\app.apk", "ANDROID.APK", "app.apk.", "...", None, 123):
            with self.subTest(name=name):
                row["release_filename"] = name
                self.assertTrue(any("android_lite:" in f for f in self.run_check()))

    def test_invalid_scores_do_not_count_as_evidence(self):
        for value in (True, -1, 1.1, "pending", None, float("nan")):
            with self.subTest(value=value):
                self.registry["models"][1]["scores"] = {"test": value}
                self.assertIn("android_lite: malformed registry scores", self.run_check())

    def test_extra_unrequired_or_wrong_model_rows_block(self):
        rows = self.manifest["platforms"]
        rows["ios"] = {"model_id": "x", "signing_status": "no",
                       "release_filename": "android.apk"}
        self.assertIn("ios: unknown release entry", self.run_check())
        del rows["ios"]
        rows["android"]["required"] = False
        self.assertIn("android: not declared required with a bundled model",
                      self.run_check())
        rows["android"]["required"] = True
        rows["android_lite"]["bundled_model_required"] = False
        self.assertTrue(any("android_lite: not declared" in f
                            for f in self.run_check()))
        rows["android_lite"]["bundled_model_required"] = True
        # Lite cannot borrow the 4B's scores by naming its model.
        self.registry["models"][1]["scores"] = None
        rows["android_lite"]["model_id"] = "qwen3.5-4b"
        self.assertIn("android_lite: model is not the pinned qwen3.5-0.8b",
                      self.run_check())

    def test_duplicate_registry_id_and_unicode_filename_block(self):
        self.registry["models"].append(
            {"id": "qwen3.5-0.8b", "scores": {"x": 1}})
        self.assertIn("registry: duplicate model id qwen3.5-0.8b",
                      self.run_check())
        self.registry["models"].pop()
        rows = self.manifest["platforms"]
        rows["android"]["release_filename"] = "caf\u00e9.apk"
        rows["android_lite"]["release_filename"] = "cafe\u0301.apk"
        self.assertIn("android_lite: duplicate release filename",
                      self.run_check())

    def test_degenerate_digests_block_with_their_own_reason(self):
        rows = self.manifest["platforms"]
        rows["windows"]["model_sha256"] = "0" * 64
        self.assertIn("windows: model digest is degenerate",
                      self.run_check())
        rows["windows"]["model_sha256"] = "0123456789abcdef" * 4
        rows["windows"]["runtime_sha256"] = "a" * 64
        self.assertIn("windows: runtime digest is degenerate",
                      self.run_check())
        rows["windows"]["runtime_sha256"] = "fedcba9876543210" * 4
        rows["android_lite"]["model_sha256"] = "f" * 64
        self.assertIn("android_lite: model digest is degenerate",
                      self.run_check())

    def test_scores_must_name_exactly_the_full_battery(self):
        model = self.registry["models"][1]
        for scores in ({"main/train": 1},
                       {**FULL_SCORES, "extra/train": 1},
                       {k: v for k, v in FULL_SCORES.items()
                        if k != "codefix/holdout"},
                       {("codefix/hold-out" if k == "codefix/holdout"
                         else k): v for k, v in FULL_SCORES.items()}):
            with self.subTest(keys=sorted(scores)):
                model["scores"] = scores
                self.assertTrue(any(
                    f.startswith("android_lite: registry scores do not "
                                 "name the full battery")
                    for f in self.run_check()))
        model["scores"] = {k: v for k, v in FULL_SCORES.items()
                           if k != "codefix/holdout"}
        failure = next(f for f in self.run_check()
                       if "full battery" in f)
        self.assertIn("codefix/holdout", failure)

    def test_score_keys_are_pinned_to_the_model_battery(self):
        from athena.model_eval import routing_suites
        from scripts.launch_preflight import SCORE_KEYS
        suites = list(routing_suites()) + ["codefix"]
        self.assertEqual(SCORE_KEYS,
                         {f"{suite}/{split}" for suite in suites
                          for split in ("train", "holdout")})

    def test_reserved_device_names_block_on_every_row(self):
        rows = self.manifest["platforms"]
        for platform, name in (("windows", "CON.txt"),
                               ("windows", "com1.msix"),
                               ("android", "nul.apk"),
                               ("android_lite", "LPT9.apk"),
                               ("android", "AUX"), ("windows", "COM0.msix"),
                               ("windows", "LPT0.msix"),
                               ("windows", "COM\u00b9.msix"),
                               ("windows", "CONIN$.msix"),
                               ("android", "conout$.apk")):
            with self.subTest(platform=platform, name=name):
                old = rows[platform]["release_filename"]
                rows[platform]["release_filename"] = name
                self.assertIn(f"{platform}: release filename is a "
                              "reserved device name", self.run_check())
                rows[platform]["release_filename"] = old
        # A reserved word as part of a longer stem is not reserved.
        rows["android"]["release_filename"] = "console.apk"
        self.assertEqual(self.run_check(), [])

    def test_release_filename_must_carry_the_platform_extension(self):
        rows = self.manifest["platforms"]
        for platform, name, ext in (("windows", "athena.exe", ".msix"),
                                    ("windows", "athena.bin", ".msix"),
                                    ("android", "athena.msix", ".apk"),
                                    ("android_lite", "athena", ".apk"),
                                    ("android", "athena.ap\u212a", ".apk"),
                                    ("windows", "athena.m\u017fix", ".msix")):
            with self.subTest(platform=platform, name=name):
                old = rows[platform]["release_filename"]
                rows[platform]["release_filename"] = name
                self.assertIn(f"{platform}: release filename must end "
                              f"in {ext}", self.run_check())
                rows[platform]["release_filename"] = old
        rows["windows"]["release_filename"] = "Athena Standard.MSIX"
        rows["android"]["release_filename"] = "Athena Standard.APK"
        self.assertEqual(self.run_check(), [])

    def test_source_revision_must_pin_a_commit_on_every_row(self):
        rows = self.manifest["platforms"]
        for platform in rows:
            for bad in (None, "", "no-at-sign", "example/model@abc",
                        "example/model@" + "A" * 40,
                        "example/model@" + "g" * 40,
                        "example/model@" + "a" * 39,
                        "example/model@" + "a" * 41,
                        "@" + "a" * 40, "two words@" + "a" * 40,
                        "example/model@" + "a" * 40,
                        "\x00evil@" + "0123456789abcdef" * 2 + "01234567",
                        "-example/model@"
                        + "0123456789abcdef" * 2 + "01234567"):
                with self.subTest(platform=platform, bad=bad):
                    old = rows[platform]["source_revision"]
                    rows[platform]["source_revision"] = bad
                    self.assertIn(
                        f"{platform}: source revision missing or malformed",
                        self.run_check())
                    rows[platform]["source_revision"] = old
            with self.subTest(platform=platform, bad="missing"):
                saved = rows[platform].pop("source_revision")
                self.assertIn(
                    f"{platform}: source revision missing or malformed",
                    self.run_check())
                rows[platform]["source_revision"] = saved
        self.assertEqual(self.run_check(), [])

    def test_rows_for_the_same_model_must_share_its_digest(self):
        rows = self.manifest["platforms"]
        # Windows and Android both pin qwen3.5-4b; a different digest
        # on one row means a different file under the same model name.
        rows["android"]["model_sha256"] = "fedcba9876543210" * 4
        self.assertIn("android: model digest does not match the windows "
                      "entry for qwen3.5-4b", self.run_check())
        rows["android"]["model_sha256"] = "0123456789abcdef" * 4
        rows["windows"]["model_sha256"] = "fedcba9876543210" * 4
        # Whichever row moved, the pair is flagged (windows is the
        # reference row, so the mismatch is reported on android).
        self.assertIn("android: model digest does not match the windows "
                      "entry for qwen3.5-4b", self.run_check())
        rows["windows"]["model_sha256"] = "0123456789abcdef" * 4
        # Lite pins a different model, so its digest is its own.
        rows["android_lite"]["model_sha256"] = "fedcba9876543210" * 4
        self.assertEqual(self.run_check(), [])

    def test_rows_for_the_same_model_must_share_its_source_revision(self):
        rows = self.manifest["platforms"]
        rows["android"]["source_revision"] = (
            "example/qwen3.5-4b@" + "fedcba9876543210" * 2 + "fedcba98")
        self.assertIn("android: source revision does not match the "
                      "windows entry for qwen3.5-4b", self.run_check())
        rows["android"]["source_revision"] = \
            rows["windows"]["source_revision"]
        # Lite pins a different model, so its revision is its own.
        self.assertEqual(self.run_check(), [])

    def test_release_filename_must_start_with_a_name(self):
        rows = self.manifest["platforms"]
        for platform, name in (("android", ".apk"), ("android", "..apk"),
                               ("windows", ".msix"),
                               ("android_lite", ".hidden.apk")):
            with self.subTest(platform=platform, name=name):
                old = rows[platform]["release_filename"]
                rows[platform]["release_filename"] = name
                self.assertIn(f"{platform}: release filename must start "
                              "with a name, not a dot", self.run_check())
                rows[platform]["release_filename"] = old
