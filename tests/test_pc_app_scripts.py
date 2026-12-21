"""DEV-COLLAPSE-1 contract tests.

Kyle's ruling (2026-12-07): there is no separate Dev app or dev
model - just the PC app and the mobile app. The launcher runs on
Kyle's Windows PC; this suite runs anywhere and pins what
docs/DEV_APP.md now promises: the PC app (the customer identity)
is built only from the rig's verified tree, with the doctor (local
Qwen) green before any build, the launcher never acting as a
second activator, and no separate dev identity, dev registry
feature, or dev build script anywhere in the tree. Behavioural
proof on the machine is the supervised first run plus the Windows
CI smoke (apps/athena-aegis/tests/pc_app_smoke.py).
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts" / "run_pc_app.ps1"
OLD_SCRIPT = ROOT / "scripts" / "run_dev_app.ps1"
APP = ROOT / "apps" / "athena-aegis"
DEV_CONFIG = APP / "src-tauri" / "tauri.dev.conf.json"
BASE_CONFIG = APP / "src-tauri" / "tauri.conf.json"
DOC = ROOT / "docs" / "DEV_APP.md"
RUNBOOK = ROOT / "docs" / "DEV_APP_RUNBOOK.md"
WINDOWS_POWERSHELL = shutil.which("powershell.exe") if os.name == "nt" else None


def text(path):
    return path.read_text(encoding="utf-8")


def code(path):
    """Script text with comments stripped - header comments
    describe the design and must not trip the code scans."""
    body = re.sub(r"<#.*?#>", "", text(path), flags=re.S)
    return "\n".join(
        line for line in body.splitlines()
        if not line.lstrip().startswith("#"))


def function_code(path, name):
    marker = f"function {name}("
    return marker + code(path).split(marker, 1)[1].split("\n}", 1)[0] + "\n}"


class PackageShapeTests(unittest.TestCase):
    def test_files_exist(self):
        self.assertTrue(SCRIPT.is_file())
        self.assertTrue(BASE_CONFIG.is_file())
        self.assertTrue(DOC.is_file())
        self.assertTrue(RUNBOOK.is_file())

    def test_script_is_pure_ascii(self):
        # Windows PowerShell 5.1 reads a BOM-less .ps1 as ANSI; a
        # UTF-8 em dash once made install_dev_edition.ps1 fail to
        # parse at all on the rig (DEV-EDITION-1-RIGFIX-1).
        bad = [b for b in SCRIPT.read_bytes() if b > 127]
        self.assertEqual(bad, [])

    def test_no_force_push_no_installer_no_activation(self):
        body = code(SCRIPT)
        self.assertNotIn("--force", body)
        self.assertNotIn("reset --hard", body)
        self.assertNotIn("Register-ScheduledTask", body)
        self.assertNotIn("msiexec", body)
        # The launcher is not a second activator: it never moves
        # the tree and never writes the rig state.
        self.assertNotIn("'checkout'", body)
        self.assertNotIn("'pull'", body)
        self.assertNotIn("function Save-State", body)
        self.assertNotIn("Save-State", body)

    def test_exit_codes_are_not_mixed_with_stdout(self):
        native = function_code(SCRIPT, "Invoke-Native")
        capture = "$script:NativeOut = @(& $File @Arguments 2>&1)"
        self.assertLess(native.index("$ErrorActionPreference = 'Continue'"),
                        native.index(capture))
        self.assertIn("finally { $ErrorActionPreference = $prev }", native)
        self.assertLess(native.index("$exitCode = $LASTEXITCODE"),
                        native.index("Out-File"))
        self.assertIn("return $exitCode", native)

    def test_shared_lock_protocol(self):
        body = code(SCRIPT)
        # The rig's lock/state paths keep their athena-dev-* names:
        # the installed rig references them, and the cycle validates
        # the same state file. Renaming them is a rig migration,
        # not part of the app collapse.
        self.assertIn("athena-dev.lock", body)
        self.assertIn("[System.IO.File]::Open", body)
        self.assertIn("owner.json", body)


class PcIdentityTests(unittest.TestCase):
    def test_no_separate_dev_variant_remains(self):
        self.assertFalse(DEV_CONFIG.exists(),
                         "the Athena Dev identity config must not exist")
        self.assertFalse(OLD_SCRIPT.exists(),
                         "the dev-app launcher must not exist")
        self.assertFalse((APP / "src-tauri" / "src" / "dev_registry.rs").exists(),
                         "the dev-registry module must not exist")
        self.assertTrue((APP / "src-tauri" / "src" / "local_server.rs").is_file(),
                        "the local-server connection lives in the PC app")
        cargo = text(APP / "src-tauri" / "Cargo.toml")
        self.assertNotIn("dev-registry", cargo)
        scripts = json.loads(text(APP / "package.json"))["scripts"]
        self.assertNotIn("desktop:build:dev", scripts)
        for command in scripts.values():
            self.assertNotIn("dev-registry", command)
            self.assertNotIn("tauri.dev.conf.json", command)

    def test_build_uses_the_pc_identity(self):
        base = json.loads(text(BASE_CONFIG))
        self.assertEqual(base["productName"], "Athena Aegis Systems")
        self.assertEqual(base["identifier"], "com.kshot.athenaaegissystems")
        command = json.loads(text(APP / "package.json"))["scripts"]["desktop:build:app"]
        self.assertEqual(command,
                         "tauri build --no-bundle --features neural-voice")
        body = code(SCRIPT)
        self.assertIn("'run', 'desktop:build:app'", body)
        self.assertIn("release/athena-aegis-app.exe", body)
        # The rig's clone folder keeps its AthenaDev name (the
        # installed rig references it); the BINARY identity is what
        # collapsed - no AthenaDev.exe, no process check for it.
        self.assertNotIn("AthenaDev.exe", body)
        self.assertNotIn("Get-Process -Name 'AthenaDev'", body)
        self.assertNotIn("tauri.dev.conf.json", body)
        self.assertNotIn("tauri.release.conf.json", body)
        self.assertNotIn("signed-updates", body)


class GatingTests(unittest.TestCase):
    body = code(SCRIPT)

    def test_state_is_validated_like_the_dev_cycle(self):
        self.assertIn("function Test-StateValid", self.body)
        self.assertIn("$State.verified -isnot [bool]", self.body)
        self.assertIn("'^[0-9a-f]{40}$'", self.body)
        self.assertIn("$t.from -ne $State.current", self.body)
        self.assertIn("$t.from_verified -ne $State.verified", self.body)
        self.assertIn("fails schema validation", self.body)

    def test_unverified_or_wedged_rig_launches_nothing(self):
        self.assertIn("if ($state.unresolved)", self.body)
        self.assertIn("if ($state.transition)", self.body)
        self.assertIn("if (-not $state.verified)", self.body)
        self.assertIn("$head -ne $state.current", self.body)
        self.assertIn("Test-TreeClean $RepoPath", self.body)

    def test_gates_run_in_order_state_then_doctor_then_build(self):
        verified_at = self.body.index("if (-not $state.verified)")
        doctor_at = self.body.index("'-m', 'athena', 'doctor'")
        build_at = self.body.index("'run', 'desktop:build:app'")
        self.assertLess(verified_at, doctor_at)
        self.assertLess(doctor_at, build_at)

    def test_doctor_and_toolchain_are_expected_skips(self):
        self.assertIn("athena doctor is not green", self.body)
        self.assertIn("toolchain missing", self.body)
        self.assertIn("Install the Windows build prerequisites in docs/DEV_APP.md", self.body)
        self.assertIn("exit 2", self.body)
        self.assertIn("exit 3", self.body)

    def test_kokoro_is_proved_before_the_build_and_staged_beside_the_exe(self):
        # KOKORO-BOTH-APPS-1: pre-staged pinned files only (the
        # launcher never downloads or installs), verified before the
        # build, copied to voice/kokoro beside the exe and
        # re-verified there. Missing voice is a skip, never a launch
        # in the standard Windows voice.
        self.assertIn("[string]$VoicePath", self.body)
        self.assertIn("ATHENA_KOKORO_DIR", self.body)
        self.assertIn("kokoro-multi-lang-v1_0", self.body)
        self.assertIn("Get-FileHash", self.body)
        self.assertIn("never launches in the standard Windows voice",
                      self.body)
        self.assertLess(self.body.index("Test-VoiceDir $voiceDir"),
                        self.body.index("'run', 'desktop:build:app'"))
        self.assertIn("'voice/kokoro'", self.body)
        self.assertIn("Test-VoiceDir $voiceInstall", self.body)
        self.assertLess(self.body.index("'run', 'desktop:build:app'"),
                        self.body.index("Test-VoiceDir $voiceInstall"))
        for download in ("Invoke-WebRequest", "curl.exe", "Start-BitsTransfer"):
            self.assertNotIn(download, self.body)

    def test_build_leaves_no_lockfile_behind(self):
        self.assertIn("'--no-package-lock'", self.body)

    def test_lock_is_released_before_launch(self):
        launch_at = self.body.index("Start-Process -FilePath $exe")
        release_at = self.body.rindex("Exit-Lock $LockPath", 0, launch_at)
        self.assertLess(release_at, launch_at)

    def test_build_only_never_launches(self):
        build_only_at = self.body.index("if ($BuildOnly)")
        launch_at = self.body.index("Start-Process -FilePath $exe")
        self.assertLess(build_only_at, launch_at)
        self.assertIn("[switch]$BuildOnly", self.body)


@unittest.skipUnless(WINDOWS_POWERSHELL, "requires Windows PowerShell")
class WindowsPowerShellTests(unittest.TestCase):
    def run_probe(self, directory, script, *arguments):
        probe = directory / "probe.ps1"
        probe.write_text(script, encoding="ascii")
        result = subprocess.run(
            [WINDOWS_POWERSHELL, "-NoProfile", "-NonInteractive",
             "-ExecutionPolicy", "Bypass", "-File", str(probe), *map(str, arguments)],
            capture_output=True, text=True, errors="replace", timeout=30,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_native_stderr_preserves_exit_code(self):
        with tempfile.TemporaryDirectory(prefix="Athena PowerShell ") as temp:
            directory = Path(temp)
            fixture = directory / "fixture.py"
            fixture.write_text(
                "import sys\n"
                "print('native stderr marker', file=sys.stderr)\n"
                "sys.exit(int(sys.argv[1]))\n",
                encoding="ascii",
            )
            script = (
                "param($Python, $Fixture)\n"
                "$ErrorActionPreference = 'Stop'\n"
                "$script:NativeOut = @()\n"
                + function_code(SCRIPT, "Invoke-Native")
                + """
foreach ($expected in @(0, 7)) {
  $exitCode = Invoke-Native $Python @($Fixture, "$expected")
  if ($exitCode -ne $expected) { throw "Expected exit $expected, got $exitCode" }
  if ($ErrorActionPreference -ne 'Stop') { throw 'Error preference changed' }
}
"""
            )
            self.run_probe(directory, script, sys.executable, fixture)

    def test_state_validation_accepts_and_rejects_the_right_shapes(self):
        with tempfile.TemporaryDirectory(prefix="Athena PowerShell ") as temp:
            directory = Path(temp)
            script = (
                "$ErrorActionPreference = 'Stop'\n"
                + function_code(SCRIPT, "Test-StateValid")
                + """
$sha = 'a' * 40
$shaB = 'b' * 40
$good = @{ current = $sha; previous = $sha; last_failed = $null; verified = $true }
if (-not (Test-StateValid $good)) { throw 'valid state rejected' }
$bad = @{ current = $sha; previous = $sha; last_failed = $null; verified = 'true' }
if (Test-StateValid $bad) { throw 'string boolean accepted' }
$journal = @{ current = $sha; previous = $sha; last_failed = $null; verified = $false;
              transition = @{ from = $sha; to = $shaB; from_verified = $true } }
if (Test-StateValid $journal) { throw 'conflicting journal accepted' }
"""
            )
            self.run_probe(directory, script)


class RunbookTests(unittest.TestCase):
    def test_runbook_covers_the_operator_path(self):
        body = text(RUNBOOK)
        for needle in (
            "KYLE-ONLY",
            "install_dev_edition.ps1",
            "pc_dev_cycle.ps1",
            "-SkipIdleCheck",
            "-EnableOnly",
            "run_pc_app.ps1",
            "athena doctor",
            "athena-dev-cycle.log",
            "athena-dev-state.json",
            "ROLLBACK FAILED",
            "unresolved",
            "Disable-ScheduledTask",
            "Unregister-ScheduledTask",
            "one activator",
            "never pulls",
        ):
            self.assertIn(needle, body, f"runbook must cover {needle}")
        # Rollback is the cycle, not a second command, and previous
        # is not a target the operator should check out by hand.
        self.assertIn("no separate rollback command", body)
        self.assertIn("previous` is not a", body)
        # Enabling after a pause stays on the gated installer path.
        self.assertIn("EnableOnly", body)

class DocTests(unittest.TestCase):
    def test_doc_matches_the_design(self):
        body = text(DOC)
        for needle in ("no separate Dev app", "PC app", "Qwen3.5-4B",
                       "run_pc_app.ps1", "athena-aegis-app.exe",
                       "athena doctor", "not a second activator",
                       "Kokoro", "-VoicePath", "neural-voice",
                       "AUTO-UPDATE-1B", "--no-package-lock", "Exit codes"):
            self.assertIn(needle, body, f"docs must cover {needle}")


if __name__ == "__main__":
    unittest.main()
