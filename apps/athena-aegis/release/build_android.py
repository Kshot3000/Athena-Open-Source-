"""Build a signed ARM64 APK using local reviewed inputs and Android SDK tools.

PHONE-SMALL-1: with --small the package carries only the app and its engines,
and the app downloads her brain, voice, hearing and memory on first open
(src-tauri/packs.json). That is the public phone download. Without it the
package is the full offline one, with everything inside."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import re
import struct
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from unittest.mock import patch
from zipfile import ZIP_STORED, ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hearing_files import HEARING_FILES, check_hearing_dir  # noqa: E402
from meaning_files import MEANING_FILES, check_meaning_dir  # noqa: E402

APP = Path(__file__).resolve().parents[1]
PROJECT = APP / "src-tauri/gen/android"
PREFIX = "assets/athena-qwen/"
# PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST: "Make 4B
# Hexagon the phone Athena"; "We can offer the 0.8b option also for
# slower phones"): one binary, two packaged variants, chosen with
# --variant (default standard). The packer writes the variant word
# into the signed asset assets/athena-qwen/phone-variant and
# re-verifies it in the finished APK; the app only lets that word
# select a model pinned in src-tauri/src/phone_variant.rs, never a
# hash or path. Standard: Qwen3.5-4B Q4_K_M
# (unsloth/Qwen3.5-4B-GGUF@e87f176479d0855a907a41277aca2f8ee7a09523)
# on Hexagon HTP0 or a reason-coded error, never CPU; the CPU runners
# stay packaged because bundle verification requires them, exactly as
# in the Fold7-proven test build. Lite: Qwen3.5-0.8B Q4_K_M
# (unsloth/Qwen3.5-0.8B-GGUF@6ab461498e2023f6e3c1baea90a8f0fe38ab64d0)
# on the bundled fast/generic CPU runner, no Hexagon libraries:
# stage() clears stale Hexagon staging and pack() rejects any. The
# same pins live in phone_variant.rs and the manifest's android /
# android_lite rows; tests pin them equal.
VARIANTS = {
    "standard": {"model": "Qwen3.5-4B", "bytes": 2740937888,
                 "sha": "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4"},
    "lite": {"model": "Qwen3.5-0.8B", "bytes": 532517120,
             "sha": "bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517"},
}
# The default (standard) pin, named for the checks that predate variants.
MODEL_BYTES = VARIANTS["standard"]["bytes"]
MODEL_SHA = VARIANTS["standard"]["sha"]
# Native-library name markers that must never ride in the Lite APK
# (the Hexagon/HTP/JNI set). The runner and the app library carry
# none of them.
FORBIDDEN_LIB_MARKERS = ("hexagon", "htp", "jni")
# Official ggml-org/llama.cpp b13171 Snapdragon build, pinned by the
# release tarball SHA-256 and again per library (pack re-verifies the
# base APK against these, so a swapped jniLib cannot ride in).
# libggml-opencl.so is deliberately NOT taken from the tarball: it
# hard-links vendor libOpenCL.so; release/android/opencl_stub.c
# replaces it (see that file). The JNI shim is jni_llama.c.
HEXAGON_TAG = "b13171"
HEXAGON_ASSET = f"llama-{HEXAGON_TAG}-bin-android-arm64-snapdragon.tar.gz"
HEXAGON_URL = f"https://github.com/ggml-org/llama.cpp/releases/download/{HEXAGON_TAG}/{HEXAGON_ASSET}"
HEXAGON_TARBALL_SHA = "6196a7780f2f0b417e900720a1621b05ad2ffc4529c6077a2ebab49b8ec1ef3c"
HEXAGON_LIB_SHA = {
    "libllama-server-impl.so": "d6f2df6354f817b0607877334be79bbd3218118fd0e6455664c0e27a3084d4d4",
    "libllama-common.so": "89e6b9e766c82cc54d93de1d26b7817e4cae107c304e95575054b77421ba6007",
    "libmtmd.so": "396732d06d000d0c053ea8ec5f55ece55aba4aa30385f6392628df4e0f03eff0",
    "libllama.so": "0da05d307b714f59191a68ee30fc8d86899f42bb104e1a06375925d77122413b",
    "libggml.so": "19831e808e448247eb5ec4e7abdc474894ca66c7dcfd408827f544831cbb2e17",
    "libggml-cpu.so": "deba284f759e32ecb98b623dd46bd7a407075d98625f89d360cea32c1077f3d0",
    "libggml-rpc.so": "248a4e2430e9925e7183cbf86f86105ce6066c328aa4a00f0ccb51f60c1d88ad",
    "libggml-hexagon.so": "1f55e761f36b9747de3b7b29951a525ded14f4dd755ab8c16a31c9befcc82507",
    "libggml-base.so": "deab029353b205d471e1eecde413270bd3c86389a0ba601376d88ab537960752",
    "libggml-htp-v73.so": "dd9c0615e62a05f7c1d6910e65566e2a77aa986db614c30a3522a6c7934aeea1",
    "libggml-htp-v75.so": "06f3ea02e9250a97dcb71b1c7ebc69ff3b58e68da7a70afebd89dd7362a73880",
    "libggml-htp-v79.so": "0db7e48b7e28826fbd962bacced6a48d7b9845ba1f7de1409854b54784b8c89c",
    "libggml-htp-v81.so": "3e1a3106d8730cf1f27f2b58277d0230b41988576bf6ed1bd69edf46754a0c2d",
    "libggml-htp-v85.so": "153a696da236ad63daf4b5a1628088b54c4806c2a4c38a19d6afd9a3e20b3cf2",
}
HEXAGON_COMPILED = ("libggml-opencl.so", "libathena_hexagon_jni.so")
PART = 256 * 1024 * 1024
RUNNER = "lib/arm64-v8a/libathena_runner.so"
# PHONE-SPEED-1: the fast armv8.6-a+dotprod+fp16+i8mm runner beside
# the generic one; the app spawns it only when every core reports
# the features (android_bundle.rs), so older phones never SIGILL.
RUNNER_FAST = "lib/arm64-v8a/libathena_runner_fast.so"
VOICE_PREFIX = "assets/athena-voice/"
HEARING_ASSETS = "assets/athena-hearing/"
MEANING_ASSETS = "assets/athena-meaning/"
# PHONE-VOICE-BUNDLE-1: the five Kokoro files (sherpa-onnx
# kokoro-multi-lang-v1_0), pinned by size and SHA-256. The same pins
# live in src-tauri/src/android_bundle.rs (VOICE_FILES), which
# verifies every file again on the device before installing it;
# tests/test_cross_platform_app.py pins the two copies equal.
VOICE_FILES = {
    "model.onnx": (325560556, "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11"),
    "voices.bin": (28200960, "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29"),
    "tokens.txt": (687, "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425"),
    "lexicon-gb-en.txt": (6366635, "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7"),
    "lexicon-us-en.txt": (5956885, "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14"),
}

# KOKORO-BOTH-APPS-1 (Kyle, 2026-12-12: Kokoro in both apps, "KOKORO
# must work"): the voice files are dead weight without the engine.
# These are the native libraries observed in Kyle's Fold7-proven
# Athena-HEXAGON-VOICE2-1fdc563.apk (zip listing, 2026-12-12);
# sherpa-onnx-sys 2.0.3's build.rs copies the Android .so set into
# the Tauri project's jniLibs when the neural-voice feature is on
# (copy_to_tauri_android_jnilibs), so a base APK without them was
# built without the feature and pack() refuses it for BOTH variants.
VOICE_LIBS = ("libonnxruntime.so", "libsherpa-onnx-c-api.so",
              "libsherpa-onnx-cxx-api.so")
# SHERPA-JNI-PACK-1 (found building Kyle's close-up APK, 2026-12-13):
# sherpa-onnx-sys also copies its Java/Kotlin JNI bridge into the
# generated jniLibs, during the native build -- after stage() has
# run, so staging cannot prune it. Athena calls sherpa from Rust
# through the C/C++ APIs above, and the Fold7-proven VOICE2 APK
# carried no sherpa JNI library, but the bridge's name carries the
# forbidden "jni" marker, so a clean pack refused it as an unpinned
# Hexagon/JNI library in BOTH variants. pack() drops exactly this
# one known unused entry; every other JNI/HTP/Hexagon library,
# including look-alike names and other ABIs, stays refused, and the
# required engine libraries above stay required.
UNUSED_SHERPA_JNI = "lib/arm64-v8a/libsherpa-onnx-jni.so"

def check_voice_libs(archive, where="Base APK"):
    """Return {lib: sha256} for the Kokoro engine libraries, or refuse."""
    sizes = {i.filename: i.file_size for i in archive.infolist()}
    digests = {}
    for name in VOICE_LIBS:
        member = f"lib/arm64-v8a/{name}"
        if not sizes.get(member):
            raise ValueError(
                f"{where} is missing the Kokoro neural-voice native "
                f"library {name}: build with --features neural-voice "
                "(voice files alone do not give her a voice)")
        with archive.open(member) as f:
            digests[name] = sha(f)
    return digests

def check_voice_dir(voice_dir):
    """Return {name: Path} after verifying every pinned voice file."""
    files = {}
    for name, (size, digest) in VOICE_FILES.items():
        path = voice_dir / name
        if not path.is_file():
            raise ValueError(f"Voice file missing: {name}")
        if path.stat().st_size != size:
            raise ValueError(f"Voice file size mismatch: {name}")
        with path.open("rb") as f:
            if sha(f) != digest:
                raise ValueError(f"Voice file identity mismatch: {name}")
        files[name] = path
    return files

def sha(stream):
    return hashlib.file_digest(stream, "sha256").hexdigest()

def forbidden_libs(names):
    """Native libraries in `names` carrying a forbidden marker."""
    return [n for n in names if n.startswith("lib/")
            and any(m in n.rsplit("/", 1)[-1].lower()
                    for m in FORBIDDEN_LIB_MARKERS)]

def clear_stale_hexagon(src, activity):
    """Lite: a reused generated project may still hold standard Hexagon
    staging (jniLibs, LlamaService, R8 keeps, manifest service,
    gradle keeps). Remove exactly that set so the next build cannot
    silently repackage it; pack() still rejects any survivor."""
    jni_libs = src / "jniLibs/arm64-v8a"
    if jni_libs.is_dir():
        for path in jni_libs.iterdir():
            if any(m in path.name.lower() for m in FORBIDDEN_LIB_MARKERS) \
                    or path.name in ("libllama.so", "libllama-common.so",
                                     "libllama-server-impl.so", "libmtmd.so",
                                     "libggml.so", "libggml-base.so",
                                     "libggml-cpu.so", "libggml-rpc.so",
                                     "libggml-opencl.so"):
                path.unlink()
    for stale in (activity.parent / "LlamaService.kt",
                  PROJECT / "app/athena-hexagon.pro"):
        stale.unlink(missing_ok=True)
    manifest = src / "AndroidManifest.xml"
    if manifest.is_file():
        text = manifest.read_text()
        cleaned = re.sub(r"\s*<!-- PHONE-HEXAGON-INTEGRATION-1:.*?-->", "",
                         text, flags=re.S)
        cleaned = re.sub(r"\s*<uses-native-library[^>]*libcdsprpc[^>]*/>", "",
                         cleaned)
        cleaned = re.sub(r"\s*<service[^>]*LlamaService[^>]*/>", "", cleaned)
        if cleaned != text:
            manifest.write_text(cleaned)
    build = PROJECT / "app/build.gradle.kts"
    if build.is_file():
        lines = build.read_text().splitlines(keepends=True)
        kept = [l for l in lines if "Athena Hexagon libraries" not in l
                and not ("keepDebugSymbols" in l and "hexagon" in l.lower())]
        if kept != lines:
            build.write_text("".join(kept))

def fetch_hexagon(cache):
    """Return the verified b13171 tree, downloading only on a miss."""
    cache.mkdir(parents=True, exist_ok=True)
    tarball = cache / HEXAGON_ASSET
    if not tarball.is_file() or sha(tarball.open("rb")) != HEXAGON_TARBALL_SHA:
        urllib.request.urlretrieve(HEXAGON_URL, tarball)
    if sha(tarball.open("rb")) != HEXAGON_TARBALL_SHA:
        raise ValueError("llama.cpp Snapdragon tarball identity mismatch")
    root = cache / f"llama-{HEXAGON_TAG}"
    if not (root / "lib" / "libllama-server-impl.so").is_file():
        with tarfile.open(tarball) as t:
            t.extractall(cache, filter="data")
    for name, digest in HEXAGON_LIB_SHA.items():
        path = root / "lib" / name
        if not path.is_file() or sha(path.open("rb")) != digest:
            raise ValueError(f"Hexagon library identity mismatch: {name}")
    return root

def patch_manifest(text):
    """Idempotently add the Hexagon service + FastRPC grant."""
    if "LlamaService" not in text:
        if "</application>" not in text:
            raise ValueError("Generated Android manifest has no application element")
        text = text.replace("</application>", """    <!-- PHONE-HEXAGON-INTEGRATION-1: optional vendor FastRPC library
             Hexagon dlopens at runtime (required=false: non-Snapdragon
             phones install and get a reason-coded error), and llama in a
             zygote app process, where that grant applies. -->
        <uses-native-library android:name="libcdsprpc.so" android:required="false" />
        <service android:name=".LlamaService" android:exported="false"
            android:process=":llama" />
    </application>""", 1)
    return text

def stage_hexagon(src, activity):
    """Stage b13171 libs/skels, the compiled stub+JNI, LlamaService,
    the manifest patch, R8 keeps, and no-strip packaging."""
    cache = Path(os.environ.get(
        "ATHENA_HEXAGON_CACHE",
        Path.home() / ".cache/athena-qwen4-test/build-cache"))
    llama = fetch_hexagon(cache)
    jni_libs = src / "jniLibs/arm64-v8a"
    jni_libs.mkdir(parents=True, exist_ok=True)
    for name in HEXAGON_LIB_SHA:
        shutil.copyfile(llama / "lib" / name, jni_libs / name)
    # Compile the OpenCL stub and JNI shim with the NDK the Tauri
    # build itself uses (NDK_HOME, else the newest under ANDROID_HOME).
    ndk = os.environ.get("NDK_HOME")
    roots = [Path(ndk)] if ndk else sorted(
        (Path(os.environ.get("ANDROID_HOME", "")) / "ndk").glob("*"))
    clangs = [c for r in roots for c in
              r.glob("toolchains/llvm/prebuilt/*/bin/aarch64-linux-android28-clang*")
              if c.suffix in ("", ".cmd", ".exe") and "clang++" not in c.name]
    if not clangs:
        raise ValueError("No NDK aarch64-linux-android28-clang (set NDK_HOME)")
    java_home = Path(os.environ.get("JAVA_HOME", ""))
    if not (java_home / "include/jni.h").is_file():
        raise ValueError("JAVA_HOME must point at a JDK with include/jni.h")
    reviewed = APP / "release/android"
    subprocess.run([str(clangs[-1]), "-shared", "-fPIC", "-O2",
                    "-Wl,-soname,libggml-opencl.so",
                    "-o", str(jni_libs / "libggml-opencl.so"),
                    str(reviewed / "opencl_stub.c")], check=True)
    includes = [f"-I{java_home / 'include'}"] + [
        f"-I{java_home / 'include' / sub}" for sub in ("linux", "win32", "darwin")
        if (java_home / "include" / sub).is_dir()]
    subprocess.run([str(clangs[-1]), "-shared", "-fPIC", "-O2", *includes,
                    "-Wl,-soname,libathena_hexagon_jni.so",
                    "-o", str(jni_libs / "libathena_hexagon_jni.so"),
                    str(reviewed / "jni_llama.c"), "-ldl"], check=True)
    shutil.copyfile(reviewed / "LlamaService.kt",
                    activity.parent / "LlamaService.kt")
    manifest = src / "AndroidManifest.xml"
    manifest.write_text(patch_manifest(manifest.read_text()))
    # Rust calls LlamaService over JNI by name; R8 must not rename or
    # strip it. The generated build includes every *.pro beside it.
    (PROJECT / "app/athena-hexagon.pro").write_text(
        "-keep class com.kshot.athenaaegissystems.LlamaService { *; }\n"
        "-keep class com.kshot.athenaaegissystems.MainActivity { *; }\n")
    build = PROJECT / "app/build.gradle.kts"
    config = build.read_text()
    marker = "// Athena Hexagon libraries (unstripped: digest-pinned)"
    if marker not in config:
        keeps = "; ".join(
            f'keepDebugSymbols.add("**/{name}")'
            for name in (*HEXAGON_LIB_SHA, *HEXAGON_COMPILED))
        build.write_text(config + "\n" + marker +
                         "\nandroid.packaging.jniLibs { " + keeps + " }\n")

def hexagon_digests(base):
    """Verify the base APK's Hexagon libraries; return the signed
    digest list the device re-verifies before any Hexagon start.
    Tarball libraries must match their pins exactly; the two compiled
    libraries are recorded as built."""
    lines = []
    for name in (*HEXAGON_LIB_SHA, *HEXAGON_COMPILED):
        try:
            with base.open(f"lib/arm64-v8a/{name}") as f:
                digest = sha(f)
        except KeyError:
            raise ValueError(f"Base APK is missing Hexagon library {name}")
        if name in HEXAGON_LIB_SHA and digest != HEXAGON_LIB_SHA[name]:
            raise ValueError(f"Packaged Hexagon library differs from its pin: {name}")
        lines.append(f"{digest}  {name}")
    return "\n".join(lines) + "\n"

def check_runner(runtime):
    with runtime.open("rb") as f:
        head = f.read(20)
    if head[:6] != b'\x7fELF\x02\x01' or head[16:20] != b'\x03\x00\xb7\x00':
        raise ValueError("Expected an ARM64 Android PIE executable")

def stage_icon(src):
    """PHONE-ICON-1, APP-ICON-1: her orb on the phone's home screen. Tauri generates
    its own logo; remove every size of it, so none of them wins on some screen.
    The pictures come from release/draw_app_icon.mjs."""
    res = src / "res"
    for path in res.glob("mipmap-*/ic_launcher*"):
        path.unlink()
    art = APP / "release/android/icon"
    adaptive = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/athena_icon_sky" />
    <foreground android:drawable="@drawable/athena_icon" />
    <monochrome android:drawable="@drawable/athena_icon_line" />
</adaptive-icon>
"""
    for folder in ("mipmap-xxxhdpi", "mipmap-anydpi-v26", "drawable-nodpi", "drawable"):
        (res / folder).mkdir(parents=True, exist_ok=True)
    shutil.copyfile(art / "ic_launcher.png", res / "mipmap-xxxhdpi/ic_launcher.png")
    for layer in ("athena_icon.webp", "athena_icon_sky.webp"):
        shutil.copyfile(art / layer, res / "drawable-nodpi" / layer)
    # One color: tinted home screens, and the small mark beside a reminder.
    for line in ("athena_icon_line.xml", "athena_notice.xml"):
        shutil.copyfile(art / line, res / "drawable" / line)
    (res / "mipmap-anydpi-v26/ic_launcher.xml").write_text(adaptive)

# PHONE-FOLD-1: Android restarts an app for any of these it does not list, and
# a restart loses the window. Folding a phone changes the density too.
CONFIG_CHANGES = ("density", "fontScale", "layoutDirection", "navigation", "touchscreen",
                  "colorMode", "fontWeightAdjustment")

def patch_activity(text):
    """Stay open through folding and text size changes; resize for the keyboard."""
    found = re.search(r'android:configChanges="([^"]*)"', text)
    if not found:
        raise ValueError("Generated Android activity lists no configChanges")
    kept = found.group(1).split("|")
    both = "|".join([*kept, *(c for c in CONFIG_CHANGES if c not in kept)])
    text = text.replace(found.group(0), f'android:configChanges="{both}"', 1)
    if "windowSoftInputMode" not in text:
        text = text.replace("<activity", '<activity android:windowSoftInputMode="adjustResize"', 1)
    return text

def stage_theme(src):
    """PHONE-START-1: her night colour from the first frame, in light mode too,
    so the moment before the page is drawn is never a white or empty screen."""
    names = {path.name for path in src.glob("res/values*/themes.xml")}
    theme = re.search(r'android:theme="@style/([^"]+)"', (src / "AndroidManifest.xml").read_text())
    if not names or not theme:
        return
    for path in src.glob("res/values*/themes.xml"):
        path.unlink()
    items = '        <item name="android:windowBackground">@color/athena_night</item>\n'
    splash = '        <item name="android:windowSplashScreenBackground">@color/athena_night</item>\n'
    for folder, extra in (("values", ""), ("values-v31", splash)):
        (src / "res" / folder).mkdir(parents=True, exist_ok=True)
        (src / "res" / folder / "themes.xml").write_text(
            f'<resources>\n    <style name="{theme.group(1)}" parent="Theme.Material3.Dark.NoActionBar">\n'
            f'{items}{extra}    </style>\n</resources>\n')
    (src / "res/values/athena_night.xml").write_text(
        '<resources>\n    <color name="athena_night">#070e1c</color>\n</resources>\n')

# ANDROID-RELEASE-1: a test copy has an app id of its own, so it never sits in
# the place of the public app, which only the owner's key may update.
TEST_ID = '\nandroid.defaultConfig.applicationIdSuffix = ".qa"\n'


def set_test_copy(config, on):
    config = config.replace(TEST_ID, "\n").rstrip("\n") + "\n"
    if "applicationIdSuffix" in config:
        raise ValueError("The generated Android project sets an app id suffix of its own; remove it by hand")
    return config + (TEST_ID if on else "")


def stage(runtime, runtime_fast=None, variant="standard", test_copy=False, store=False):
    if variant not in VARIANTS:
        raise ValueError(f"Unknown phone variant: {variant}")
    check_runner(runtime)
    if runtime_fast:
        check_runner(runtime_fast)
    src = PROJECT / "app/src/main"
    activity, = src.glob("java/**/MainActivity.kt")
    if "package com.kshot.athenaaegissystems" not in activity.read_text():
        raise ValueError("Unexpected generated Android application identity")
    # Both variants support optional mic motion and hand control. A reused or manually
    # modified project may already declare RECORD_AUDIO without declaring
    # microphone hardware optional, or declare the feature required
    # (explicitly, or by Android's required=true default when absent).
    # Comments are masked (same length, so positions still map to the
    # original) so commented-out elements never count or receive inserts.
    manifest = src / "AndroidManifest.xml"
    xml = manifest.read_text()

    def masked(text):
        return re.sub(r"<!--.*?-->", lambda m: " " * len(m.group(0)),
                      text, flags=re.S)

    if not re.search(r"<application(?=[\s/>])", masked(xml)):
        raise ValueError("Missing Android application element")
    if 'xmlns:android="http://schemas.android.com/apk/res/android"' not in masked(xml):
        raise ValueError("Android manifest lacks the android namespace")
    additions = []
    # The microphone is for Talk and mic motion, the camera for hand control.
    # Both are optional: a phone without one still installs the app.
    for permission, hardware in (("RECORD_AUDIO", "microphone"), ("CAMERA", "camera")):
        elements = [m.group(0) for m in re.finditer(
            r'<uses-permission\b[^>]*android:name\s*=\s*(["\'])'
            rf'android\.permission\.{permission}\1[^>]*>', masked(xml))]
        if len(elements) > 1 or any("tools:node" in e or "android:maxSdkVersion" in e
                                    for e in elements):
            raise ValueError(f"Existing {permission} declaration is not a plain "
                             "effective permission; fix the manifest by hand")
        if not elements:
            additions.append(f'<uses-permission android:name="android.permission.{permission}" />')
        feature = re.search(r'<uses-feature\b[^>]*android:name\s*=\s*(["\'])'
                            rf'android\.hardware\.{hardware}\1[^>]*>', masked(xml))
        if not feature:
            additions.append(f'<uses-feature android:name="android.hardware.{hardware}" android:required="false" />')
        elif "tools:node" in feature.group(0):
            raise ValueError(f"Existing {hardware} feature is not a plain "
                             "declaration; fix the manifest by hand")
        else:
            element = feature.group(0)
            if re.search(r'android:required\s*=\s*(["\'])[^"\']*\1', element):
                fixed = re.sub(r'android:required\s*=\s*(["\'])[^"\']*\1',
                               'android:required="false"', element, count=1)
            else:
                fixed = re.sub(r'\s*(/?)>$', r' android:required="false" \1>',
                               element)
            xml = xml[:feature.start()] + fixed + xml[feature.end():]
    # PHONE-MIC-1: Tauri's WebView asks Android for RECORD_AUDIO together with
    # this one, and refuses the page the microphone unless both are given. Android
    # never gives a permission the manifest does not name, so without this line
    # Talk, the translator, dictation and meeting notes got no sound at all.
    if "android.permission.MODIFY_AUDIO_SETTINGS" not in masked(xml):
        additions.append('<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />')
    # REMIND-CLOSED-1: a reminder or timer rings on the minute with Athena
    # closed. Android 13+ gives calendar and reminder apps the first one;
    # Android 12 knows only the second. Without them it can be minutes late.
    # PLAY-ALARM-1: Google Play keeps the first for apps whose main purpose is an
    # alarm clock or a calendar, so the store's copy asks the owner for the second
    # (MainActivity.askExactAlarms).
    xml = re.sub(r'\s*<uses-permission\b[^>]*android\.permission\.(?:USE|SCHEDULE)_EXACT_ALARM["\'][^>]*>', "", xml)
    if store:
        additions.append('<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />')
    else:
        additions.append('<uses-permission android:name="android.permission.USE_EXACT_ALARM" />')
        additions.append('<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" android:maxSdkVersion="32" />')
    # PLAY-1: the template also offers the app to televisions, which Google Play
    # reviews apart and only with a banner. She was never made for one.
    xml = re.sub(r'\s*(?:<!--[^>]*TV[^>]*-->\s*)?<uses-feature\b[^>]*android\.software\.leanback["\'][^>]*>', "", xml)
    xml = re.sub(r'\s*(?:<!--[^>]*TV[^>]*-->\s*)?<category\b[^>]*android\.intent\.category\.LEANBACK_LAUNCHER["\'][^>]*>', "", xml)
    # MEMORY-SHARE-1: "no cloud" has to hold for Android's own backup too,
    # which would copy the owner's notes and this phone's sharing key to
    # their Google account. An existing answer is replaced, not doubled.
    opening = re.search(r"<application(?=[\s/>])[^>]*>", masked(xml))
    element = re.sub(r'\s+android:allowBackup\s*=\s*(["\'])[^"\']*\1', "", xml[opening.start():opening.end()])
    element = element.replace("<application", '<application android:allowBackup="false"', 1)
    xml = xml[:opening.start()] + element + xml[opening.end():]
    if additions:
        # Re-find: normalizing an existing feature may have shifted it.
        at = re.search(r"<application(?=[\s/>])", masked(xml)).start()
        xml = xml[:at] + "\n    ".join([*additions, ""]) + xml[at:]
    if "<activity" in masked(xml):
        xml = patch_activity(xml)
    manifest.write_text(xml)
    shutil.copyfile(APP/"release/android/MainActivity.kt", activity)
    stage_icon(src)
    stage_theme(src)
    dest = src/"jniLibs/arm64-v8a/libathena_runner.so"
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(runtime, dest)
    fast_dest = src/"jniLibs/arm64-v8a/libathena_runner_fast.so"
    if runtime_fast:
        shutil.copyfile(runtime_fast, fast_dest)
    else:
        fast_dest.unlink(missing_ok=True)
    build = PROJECT/"app/build.gradle.kts"
    config = build.read_text()
    marker = "// Athena offline native executable"
    if marker not in config:
        config += '\n'+marker+'\nandroid.packaging.jniLibs { useLegacyPackaging = true; keepDebugSymbols.add("**/libathena_runner.so") }\n'
    if "libathena_runner_fast.so" not in config:
        config += 'android.packaging.jniLibs { keepDebugSymbols.add("**/libathena_runner_fast.so") }\n'
    # Android 17 blocks the home network for apps that target it unless they
    # ask at runtime (ACCESS_LOCAL_NETWORK), which would stop sharing memory
    # with the PC without a word. Until Athena asks, target Android 16.
    config = re.sub(r"targetSdk = 3[7-9]\b", "targetSdk = 36", config)
    config = set_test_copy(config, test_copy)
    # Copied in by sherpa-onnx-sys during the build and never used (see UNUSED_SHERPA_JNI).
    if "libsherpa-onnx-jni.so" not in config:
        config += 'android.packaging.jniLibs { excludes.add("**/libsherpa-onnx-jni.so") }\n'
    if config != build.read_text():
        build.write_text(config)
    # Only a bundle carries these from the start; pack() refuses to find them.
    shutil.rmtree(bundle_assets(src), ignore_errors=True)
    if variant == "standard":
        stage_hexagon(src, activity)
    else:
        clear_stale_hexagon(src, activity)

# PLAY-1: Google Play takes a bundle (.aab) and makes the phone's packages out of
# it, so nothing can be put in afterwards the way pack() does. What pack() adds is
# laid into the project before the build, and checked in the finished bundle.
BUNDLE_NOTICES = "licenses/"

def bundle_assets(src):
    return src / "assets" / PREFIX.removeprefix("assets/").rstrip("/")

def stage_bundle(src, notices, variant="standard"):
    """Lay the variant word, the digests and the licences into the project."""
    libs, dest = src / "jniLibs/arm64-v8a", bundle_assets(src)
    shutil.rmtree(dest, ignore_errors=True)
    (dest / BUNDLE_NOTICES).mkdir(parents=True)
    def digest(name):
        with (libs / name).open("rb") as f:
            return sha(f)
    (dest / "phone-variant").write_text(variant + "\n")
    (dest / "runtime.sha256").write_text(digest("libathena_runner.so"))
    if (libs / "libathena_runner_fast.so").is_file():
        (dest / "runtime-fast.sha256").write_text(digest("libathena_runner_fast.so"))
    if variant == "standard":
        names = (*HEXAGON_LIB_SHA, *HEXAGON_COMPILED)
        for name in HEXAGON_LIB_SHA:
            if digest(name) != HEXAGON_LIB_SHA[name]:
                raise ValueError(f"Staged Hexagon library differs from its pin: {name}")
        (dest / "hexagon.sha256").write_text("".join(f"{digest(name)}  {name}\n" for name in names))
    for i, notice in enumerate(notices):
        shutil.copyfile(notice, dest / BUNDLE_NOTICES / f"{i}-{notice.name}")

def page_size(data):
    """The smallest alignment of a 64-bit ARM library's parts, from its ELF header."""
    if data[:6] != b"\x7fELF\x02\x01" or data[18:20] != b"\xb7\x00":
        return None  # The Hexagon processor's own files: no phone processor loads them.
    at, size, count = struct.unpack_from("<Q", data, 32)[0], *struct.unpack_from("<HH", data, 54)
    return min(struct.unpack_from("<Q", data, at + i * size + 48)[0] for i in range(count)
               if struct.unpack_from("<I", data, at + i * size)[0] == 1)

def check_bundle(path, variant="standard"):
    """What pack() proves about a package, for a finished bundle."""
    with ZipFile(path) as bundle:
        names = bundle.namelist()
        def read(name):
            try:
                return bundle.read("base/" + name)
            except KeyError:
                raise ValueError(f"The bundle lacks {name}")
        if any(re.fullmatch(r"META-INF/.+\.(SF|RSA|EC|DSA)", n) for n in names):
            raise ValueError("The bundle is signed already; only the owner's key signs it")
        libs = [n for n in names if re.match(r"base/lib/", n)]
        if other := [n for n in libs if not n.startswith("base/lib/arm64-v8a/")]:
            raise ValueError("The bundle carries another processor's libraries: " + ", ".join(other))
        if f"base/{UNUSED_SHERPA_JNI}" in names:
            raise ValueError("The bundle carries the unused sherpa JNI bridge")
        for name in VOICE_LIBS:
            read(f"lib/arm64-v8a/{name}")
        if read(PREFIX + "phone-variant") != (variant + "\n").encode():
            raise ValueError("The bundle does not name its phone variant")
        def same(asset, lib):
            if hashlib.sha256(read(lib)).hexdigest() != read(asset).decode().strip():
                raise ValueError(f"The bundle's {lib} is not the staged one")
        same(PREFIX + "runtime.sha256", RUNNER)
        if f"base/{RUNNER_FAST}" in names:
            same(PREFIX + "runtime-fast.sha256", RUNNER_FAST)
        if variant == "standard":
            listed = dict(reversed(line.split("  ")) for line in read(PREFIX + "hexagon.sha256").decode().splitlines())
            if set(listed) != set(HEXAGON_LIB_SHA) | set(HEXAGON_COMPILED):
                raise ValueError("The bundle's Hexagon list is not whole")
            for name, digest in listed.items():
                if hashlib.sha256(read(f"lib/arm64-v8a/{name}")).hexdigest() != digest or HEXAGON_LIB_SHA.get(name, digest) != digest:
                    raise ValueError(f"The bundle's Hexagon library is not the staged one: {name}")
        if not any(n.startswith("base/" + PREFIX + BUNDLE_NOTICES) for n in names):
            raise ValueError("The bundle carries no licences")
        # Google Play refuses libraries that phones with 16 KB pages cannot load.
        small = [n for n in libs if (page_size(bundle.read(n)) or 1 << 14) < 1 << 14]
        if small:
            raise ValueError("Not made for 16 KB pages: " + ", ".join(small))
        manifest = read("manifest/AndroidManifest.xml")
        for word in (b"USE_EXACT_ALARM", b"LEANBACK", b"REQUEST_INSTALL_PACKAGES", b"com.kshot.athenaaegissystems.qa"):
            if word in manifest:
                raise ValueError(f"The bundle's manifest says {word.decode()}")

def reports_go_somewhere():
    """Google Play wants a way to report an answer; src/report.rs needs its form."""
    source = (APP / "src-tauri/src/report.rs").read_text(encoding="utf-8")
    return all(re.search(rf'pub const {name}: &str = "[\w-]+";', source) for name in ("FORM", "ENTRY"))

def make_bundle(args):
    if args.out.exists():
        raise ValueError("Choose a new output filename")
    if not args.without_reports and not reports_go_somewhere():
        raise ValueError("Google Play asks for a way to report an answer: fill in FORM and ENTRY in src-tauri/src/report.rs, or use --without-reports for a trial that is never uploaded")
    cli = APP/"node_modules/.bin"/("tauri.cmd" if os.name=="nt" else "tauri")
    if not PROJECT.exists():
        subprocess.run([str(cli),"android","init","--ci"],cwd=APP,check=True)
    stage(args.runtime, args.runtime_fast, args.variant, store=True)
    stage_bundle(PROJECT/"app/src/main", args.notice, args.variant)
    more = ["--config", json.dumps({"bundle": {"android": {"versionCode": args.version_code}}})] if args.version_code else []
    built = PROJECT/"app/build/outputs/bundle/universalRelease/app-universal-release.aab"
    built.unlink(missing_ok=True)
    subprocess.run([str(cli),"android","build","--ci","--aab","--target","aarch64","--features","neural-voice,google-play",*more],cwd=APP,check=True)
    check_bundle(built, args.variant)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(built, args.out)
    with args.out.open("rb") as f:
        print(json.dumps({"bundle_sha256": sha(f), "bundle_bytes": args.out.stat().st_size, "variant": args.variant,
                          "reports": reports_go_somewhere()}))

def write_model(archive, source, expected_bytes, expected_digest, chunk_size):
    digest = hashlib.sha256()
    total = 0
    for index in range((expected_bytes + chunk_size - 1)//chunk_size):
        remaining = min(chunk_size, expected_bytes-total)
        with archive.open(PREFIX+f"model-{index:02}", "w") as out:
            while remaining:
                data = source.read(min(1024*1024, remaining))
                if not data:
                    raise ValueError("Qwen weights truncated")
                out.write(data)
                digest.update(data)
                total += len(data)
                remaining -= len(data)
    if source.read(1) or digest.hexdigest() != expected_digest:
        raise ValueError("Qwen model identity mismatch")

def pack(args):
    variant = getattr(args, "variant", "standard")
    if variant not in VARIANTS:
        raise ValueError(f"Unknown phone variant: {variant}")
    pin = VARIANTS[variant]
    small = getattr(args, "small", False)
    if small:
        extra = [name for name in ("model", "voice", "hearing", "meaning") if getattr(args, name, None)]
        if extra:
            raise ValueError("A small package carries no large files: leave out --" + ", --".join(extra))
    elif not args.model:
        raise ValueError(f"The full package needs --model with the pinned {pin['model']} file, or use --small")
    elif args.model.stat().st_size != pin["bytes"]:
        raise ValueError(f"Expected the pinned {pin['model']} Q4_K_M model for the {variant} variant")
    if not small and not getattr(args, "voice", None):
        raise ValueError("Kokoro voice is required: supply --voice with the five pinned kokoro-multi-lang-v1_0 files (both variants; there is no system-voice APK)")
    voice_files = {} if small else check_voice_dir(args.voice)
    hearing = getattr(args, "hearing", None)
    hearing_files = check_hearing_dir(hearing) if hearing else {}
    meaning = getattr(args, "meaning", None)
    meaning_files = check_meaning_dir(meaning) if meaning else {}
    if args.out.exists():
        raise ValueError("Choose a new output filename")
    args.out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.out.parent) as tmp:
        root = Path(tmp)
        unsigned, aligned, signed = [root/(s+".apk") for s in ("unsigned","aligned","signed")]
        with args.runtime.open("rb") as f:
            runtime_hash = sha(f)
        runtime_fast_hash = None
        if getattr(args, "runtime_fast", None):
            with args.runtime_fast.open("rb") as f:
                runtime_fast_hash = sha(f)
        # Android APKs use ZIP32 unsigned offsets. Python defaults to a conservative
        # signed 2 GiB limit; the model fits inside ZIP32's actual 4 GiB boundary.
        with patch.object(zipfile, "ZIP64_LIMIT", 0xfffffffe), ZipFile(args.base) as base, ZipFile(unsigned,"w",allowZip64=False) as out:
            with base.open(RUNNER) as f:
                if sha(f) != runtime_hash:
                    raise ValueError("Packaged runtime differs from the staged binary")
            if runtime_fast_hash:
                with base.open(RUNNER_FAST) as f:
                    if sha(f) != runtime_fast_hash:
                        raise ValueError("Packaged fast runtime differs from the staged binary")
            elif RUNNER_FAST in base.namelist():
                raise ValueError("Base carries a fast runtime this pack did not stage")
            # Both variants prove the Kokoro engine is in the base
            # before any voice file is packed (KOKORO-BOTH-APPS-1).
            voice_libs = check_voice_libs(base)
            # Standard proves its Hexagon set against the pins; Lite
            # must carry none of it.
            hexagon_list = None
            known = set(HEXAGON_LIB_SHA) | set(HEXAGON_COMPILED)
            # The one pruned entry (see UNUSED_SHERPA_JNI) is neither
            # judged here nor copied below; all other names are.
            names = [n for n in base.namelist() if n != UNUSED_SHERPA_JNI]
            if variant == "standard":
                hexagon_list = hexagon_digests(base)
                stray = [n for n in forbidden_libs(names)
                         if n.rsplit("/", 1)[-1] not in known]
                if stray:
                    raise ValueError(
                        "Standard base APK carries unpinned Hexagon/HTP/JNI libraries: "
                        + ", ".join(stray))
            else:
                stray = forbidden_libs(names) + [
                    n for n in names if n.startswith("lib/")
                    and n.rsplit("/", 1)[-1] in known
                    and n not in forbidden_libs(names)]
                if stray:
                    raise ValueError(
                        "Lite base APK carries Hexagon/HTP/JNI libraries: "
                        + ", ".join(stray))
            for entry in base.infolist():
                name = entry.filename
                if name.startswith(PREFIX):
                    raise ValueError("Base already contains a Qwen bundle")
                if name.startswith((VOICE_PREFIX, HEARING_ASSETS)):
                    raise ValueError("Base already contains a voice bundle")
                if name.upper().startswith("META-INF/") and name.upper().endswith((".RSA",".EC",".SF",".DSA","/MANIFEST.MF")):
                    continue
                if name == UNUSED_SHERPA_JNI:
                    continue
                with base.open(entry) as src, out.open(entry,"w") as dst:
                    shutil.copyfileobj(src,dst,1024*1024)
            for name, path in voice_files.items():
                out.write(path, VOICE_PREFIX+name, compress_type=ZIP_STORED)
            for name, path in hearing_files.items():
                out.write(path, HEARING_ASSETS+name, compress_type=ZIP_STORED)
            for name, path in meaning_files.items():
                out.write(path, MEANING_ASSETS+name, compress_type=ZIP_STORED)
            out.writestr(PREFIX+"phone-variant",variant+"\n",compress_type=ZIP_STORED)
            if hexagon_list:
                out.writestr(PREFIX+"hexagon.sha256",hexagon_list,compress_type=ZIP_STORED)
            out.writestr(PREFIX+"runtime.sha256",runtime_hash,compress_type=ZIP_STORED)
            if runtime_fast_hash:
                out.writestr(PREFIX+"runtime-fast.sha256",runtime_fast_hash,compress_type=ZIP_STORED)
            for i, notice in enumerate(args.notice):
                out.write(notice,PREFIX+f"licenses/{i}-{notice.name}",compress_type=ZIP_STORED)
            if not small:
                with args.model.open("rb") as src:
                    write_model(out,src,pin["bytes"],pin["sha"],PART)
        def run(tool,*argv):
            exe = args.build_tools/(tool+(".bat" if os.name=="nt" and tool=="apksigner" else ".exe" if os.name=="nt" else ""))
            subprocess.run([str(exe),*map(str,argv)],check=True)
        run("zipalign","-P","16","-f","4",unsigned,aligned)
        unsigned.unlink()
        # Signed later by the owner, on their own PC: every check below still
        # runs, and release/prepare_android.py compares the signed file with this one.
        if args.keystore is None:
            aligned.replace(signed)
        else:
            run("apksigner","sign","--ks",args.keystore,"--ks-key-alias",args.alias,
                "--ks-pass","env:ATHENA_STORE_PASSWORD","--key-pass","env:ATHENA_KEY_PASSWORD","--out",signed,aligned)
            aligned.unlink()
            run("apksigner","verify","--verbose",signed)
        run("zipalign","-c","-P","16","4",signed)
        digest=hashlib.sha256()
        with ZipFile(signed) as final:
            if final.read(PREFIX+"phone-variant") != (variant+"\n").encode():
                raise ValueError("Signed APK did not preserve the phone variant")
            if (PREFIX+"hexagon.sha256" in final.namelist()) != (variant == "standard"):
                raise ValueError("Signed APK Hexagon digest list does not match its variant")
            large = [n for n in final.namelist()
                     if n.startswith((PREFIX+"model-", VOICE_PREFIX, HEARING_ASSETS, MEANING_ASSETS))]
            if small and large:
                raise ValueError("Signed small APK carries large files: " + ", ".join(large))
            for i in range(0 if small else (pin["bytes"]+PART-1)//PART):
                with final.open(PREFIX+f"model-{i:02}") as part:
                    for data in iter(lambda:part.read(1024*1024),b""):
                        digest.update(data)
        if not small and digest.hexdigest()!=pin["sha"]:
            raise ValueError("Signed APK did not preserve the verified model")
        with ZipFile(signed) as final:
            for name in voice_files:
                expected = VOICE_FILES[name][1]
                try:
                    part = final.open(VOICE_PREFIX+name)
                except KeyError:
                    raise ValueError(f"Signed APK is missing the Kokoro voice file: {name}")
                with part:
                    if sha(part) != expected:
                        raise ValueError(f"Signed APK did not preserve the verified voice file: {name}")
            for name in hearing_files:
                with final.open(HEARING_ASSETS+name) as part:
                    if sha(part) != HEARING_FILES[name][1]:
                        raise ValueError(f"Signed APK did not preserve the speech recognition file: {name}")
            for name in meaning_files:
                with final.open(MEANING_ASSETS+name) as part:
                    if sha(part) != MEANING_FILES[name][1]:
                        raise ValueError(f"Signed APK did not preserve the recall by meaning file: {name}")
            if check_voice_libs(final, "Signed APK") != voice_libs:
                raise ValueError("Signed APK did not preserve the Kokoro native libraries")
            if UNUSED_SHERPA_JNI in final.namelist():
                raise ValueError("Signed APK carries the unused sherpa JNI bridge")
        with signed.open("rb") as f:
            receipt={"apk_sha256":sha(f),"apk_bytes":signed.stat().st_size,"variant":variant,"small":small,"model_sha256":pin["sha"],"runtime_sha256":runtime_hash,"runtime_fast_sha256":runtime_fast_hash,
                     "voice_sha256":{n: VOICE_FILES[n][1] for n in voice_files},
                     "hearing_sha256":{n: HEARING_FILES[n][1] for n in hearing_files},
                     "meaning_sha256":{n: MEANING_FILES[n][1] for n in meaning_files},
                     "voice_native_lib_sha256":voice_libs}
        signed.replace(args.out)
        print(json.dumps(receipt))

def main(argv=None):
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest="action",required=True)
    stage_p=sub.add_parser("stage")
    stage_p.add_argument("--runtime",type=Path,required=True)
    stage_p.add_argument("--runtime-fast",type=Path,required=False,default=None)
    stage_p.add_argument("--test-copy",action="store_true",help="An app id of its own (.qa), beside the public app")
    stage_p.add_argument("--variant",choices=sorted(VARIANTS),default="standard")
    for action in ("build", "pack"):
        command=sub.add_parser(action)
        for name in ("runtime","build-tools","out"):
            command.add_argument("--"+name,type=Path,required=True)
        command.add_argument("--keystore",type=Path,help="Required unless --sign-later")
        command.add_argument("--sign-later",action="store_true",
                             help="Leave the package unsigned for the owner's key (release/prepare_android.py kit)")
        if action=="build":
            command.add_argument("--test-copy",action="store_true",help="An app id of its own (.qa), beside the public app")
        command.add_argument("--small",action="store_true",
                             help="Carry no model, voice, hearing or memory files; the app downloads them on first open")
        command.add_argument("--model",type=Path,
                             help="The pinned model file; required unless --small")
        if action=="pack":
            command.add_argument("--base",type=Path,required=True)
        command.add_argument("--voice",type=Path,
                             help="Directory holding the five pinned Kokoro voice files; required for both variants unless --small")
        command.add_argument("--hearing",type=Path,
                             help="Directory holding the pinned speech recognition files (src-tauri/voice/hearing.json); optional")
        command.add_argument("--meaning",type=Path,
                             help="Directory holding the pinned recall by meaning files (src-tauri/meaning/model.json); optional")
        command.add_argument("--runtime-fast",type=Path,required=False,default=None)
        command.add_argument("--variant",choices=sorted(VARIANTS),default="standard")
        command.add_argument("--alias",help="The key inside the keystore")
        command.add_argument("--notice",type=Path,action="append",required=True)
    bundle_p=sub.add_parser("bundle",help="The unsigned .aab for Google Play")
    for name in ("runtime","out"):
        bundle_p.add_argument("--"+name,type=Path,required=True)
    bundle_p.add_argument("--runtime-fast",type=Path)
    bundle_p.add_argument("--variant",choices=sorted(VARIANTS),default="standard")
    bundle_p.add_argument("--notice",type=Path,action="append",required=True)
    bundle_p.add_argument("--version-code",type=int,help="Google Play takes each number once; default: from the version")
    bundle_p.add_argument("--without-reports",action="store_true",help="A trial build before the report form exists; never upload it")
    args=parser.parse_args(argv)
    if args.action=="stage":
        stage(args.runtime, args.runtime_fast, args.variant, args.test_copy)
    elif args.action=="bundle":
        make_bundle(args)
    else:
        if args.sign_later == bool(args.keystore and args.alias):
            parser.error("give --keystore and --alias, or --sign-later")
        if args.sign_later:
            args.keystore = None
        if not args.small and not (args.model and args.voice):
            parser.error("the full package needs --model and --voice; the small one takes --small")
        if args.action=="build":
            # Refuse a bad voice directory before the long native build.
            if args.voice:
                check_voice_dir(args.voice)
            if args.hearing:
                check_hearing_dir(args.hearing)
            if args.meaning:
                check_meaning_dir(args.meaning)
            cli = APP/"node_modules/.bin"/("tauri.cmd" if os.name=="nt" else "tauri")
            if not PROJECT.exists():
                subprocess.run([str(cli),"android","init","--ci"],cwd=APP,check=True)
            stage(args.runtime, args.runtime_fast, args.variant, args.test_copy)
            subprocess.run([str(cli),"android","build","--ci","--apk","--target","aarch64","--features","neural-voice"],cwd=APP,check=True)
            files = sorted((PROJECT/"app/build/outputs/apk").glob("**/release/*.apk"))
            if len(files)!=1:
                parser.error("Expected one ARM64 release APK, found "+str(files))
            args.base = files[0]
        pack(args)
if __name__=="__main__":
    main()
