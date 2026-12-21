"""Read-only source preflight; a green result is NOT release authorization."""
import base64
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = "apps/athena-aegis/"

# The model battery: athena.model_eval.routing_suites() plus its codefix
# half, each train/holdout. Spelled out here because this script runs
# standalone from a checkout; a test pins the routing names to
# routing_suites() (codefix and the split names stay spelled out).
# Naming the whole set proves the declaration covers the battery,
# not that the scores are true or fresh.
SCORE_KEYS = {f"{suite}/{split}"
              for suite in ("main", "semantic", "adversarial", "triage",
                            "codefix")
              for split in ("train", "holdout")}
# Website downloads land on Windows too, so its reserved device names
# are refused on every row, bare or before the first dot, any case.
RESERVED = ({"CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$"}
            | {f"{prefix}{n}" for prefix in ("COM", "LPT")
               for n in "0123456789\u00b9\u00b2\u00b3"})
# The customer Windows package is one signed MSIX (the NSIS build is
# separately configured) and the Android packages are APKs, per the
# app README. A delivery-format change is a reviewed commit changing
# this pin, not a silent pass.
EXTENSIONS = {"windows": ".msix", "android": ".apk",
              "android_lite": ".apk"}


def _shown(value) -> str:
    """A data-file value made safe for a BLOCKED line.

    The manifest and registry are hand-edited data files, so their
    platform keys, model ids and score keys are shown escaped in
    place: Cc/Cf/Cs/Zl/Zp characters become literal \\xNN / \\uNNNN
    text, so a value stays readable for diagnosis but can never
    inject terminal controls or forge a standalone BLOCKED line
    (LAUNCH-PREFLIGHT-TERMINAL-1, #312 - the _terminal_escaped
    treatment the athena package helpers already use). Clean values
    are byte-identical.
    """
    out = []
    for ch in str(value):
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp"):
            out.append(f"\\x{ord(ch):02x}" if ord(ch) <= 0xFF
                       else f"\\u{ord(ch):04x}")
        else:
            out.append(ch)
    return "".join(out)


def _digest_failure(label, value):
    if not isinstance(value, str) or not re.fullmatch(r"[0-9a-f]{64}", value):
        return f"{label} digest missing or malformed"
    if len(set(value)) == 1:
        return f"{label} digest is degenerate"
    return None


def inspect(root):
    def read(path):
        return (root / path).read_text(encoding="utf-8")

    manifest = json.loads(read(APP + "release/model-manifest.json"))
    registry = json.loads(read("athena/models.json"))
    failures = []
    models = {}
    for item in registry["models"]:
        if item["id"] in models:
            failures.append(
                f"registry: duplicate model id {_shown(item['id'])}")
        models[item["id"]] = item
    if manifest.get("release_ready") is not True:
        failures.append("Release manifest is not marked ready")
    if manifest.get("schema") != 1 or manifest.get("release_channel") != "website-direct":
        failures.append("Release manifest schema or channel is not the reviewed one")
    # Exactly these three rows, with these bundled models, are the
    # current website-direct lineup. Removing a row must not quietly
    # remove its release checks, an extra row must not ship unchecked,
    # and a row must not borrow another model's registry scores.
    expected = {"windows": "qwen3.5-4b", "android": "qwen3.5-4b",
                "android_lite": "qwen3.5-0.8b"}
    platforms = manifest["platforms"]
    for platform in sorted(set(platforms) - set(expected)):
        failures.append(f"{_shown(platform)}: unknown release entry")
    filenames = set()
    model_digests = {}
    model_revisions = {}
    for platform, model_id in expected.items():
        if platform not in platforms:
            failures.append(f"{platform}: required release entry missing")
            continue
        entry = platforms[platform]
        if entry.get("required") is not True or entry.get("bundled_model_required") is not True:
            failures.append(f"{platform}: not declared required with a bundled model")
        if entry.get("model_id") != model_id:
            failures.append(f"{platform}: model is not the pinned {model_id}")
        if platform == "windows":
            if entry.get("model_id") != registry["default"]:
                failures.append("Windows package model differs from registry default")
            failure = _digest_failure("windows: runtime",
                                      entry.get("runtime_sha256"))
            if failure:
                failures.append(failure)
        elif entry.get("developer_verification") != "verified":
            failures.append(f"{platform}: developer verification not recorded")
        if entry.get("license_review") != "approved by release operator":
            failures.append(f"{platform}: redistribution review not approved")
        model = models.get(entry.get("model_id"), {})
        scores = model.get("scores")
        if not isinstance(scores, dict) or not scores:
            failures.append(f"{platform}: pinned model has no registry scores")
        elif any(type(value) not in (int, float) or not 0 <= value <= 1
                 for value in scores.values()):
            failures.append(f"{platform}: malformed registry scores")
        elif set(scores) != SCORE_KEYS:
            failures.append(
                f"{platform}: registry scores do not name the full "
                f"battery (missing: "
                f"{', '.join(sorted(SCORE_KEYS - set(scores))) or 'none'}"
                f"; extra: "
                f"{', '.join(_shown(k) for k in sorted(set(scores) - SCORE_KEYS)) or 'none'})")
        failure = _digest_failure(f"{platform}: model",
                                  entry.get("model_sha256"))
        if failure:
            failures.append(failure)
        # Two rows pinning the same model must pin the same file:
        # a different digest under the same model id means one row
        # ships a different model than the lineup names. Only a
        # well-formed digest joins the comparison; a malformed one
        # is already blocked by the digest check above.
        digest = entry.get("model_sha256")
        if failure is None and isinstance(digest, str):
            if model_id in model_digests:
                other_platform, other_digest = model_digests[model_id]
                if digest != other_digest:
                    failures.append(
                        f"{platform}: model digest does not match the "
                        f"{other_platform} entry for {model_id}")
            else:
                model_digests[model_id] = (platform, digest)
        # Every row records where its model came from, pinned to an
        # exact upstream commit, so the shipped file can be traced
        # back to a reviewed source revision; rows for the same
        # model must cite the same revision.
        revision = entry.get("source_revision")
        match = (re.fullmatch(r"([A-Za-z0-9][A-Za-z0-9._/-]*)@([0-9a-f]{40})",
                              revision)
                 if isinstance(revision, str) else None)
        if match is None or len(set(match.group(2))) == 1:
            failures.append(f"{platform}: source revision missing or "
                            "malformed")
        elif model_id in model_revisions:
            other_platform, other_revision = model_revisions[model_id]
            if revision != other_revision:
                failures.append(
                    f"{platform}: source revision does not match the "
                    f"{other_platform} entry for {model_id}")
        else:
            model_revisions[model_id] = (platform, revision)
        if entry.get("signing_status") != "signed":
            failures.append(f"{platform}: signing not recorded")
        name = entry.get("release_filename")
        if not isinstance(name, str) or not name.strip():
            failures.append(f"{platform}: release filename missing")
        elif (name != name.strip() or name.endswith(".") or
              re.search(r'[\\/:*?"<>|\x00-\x1f]', name)):
            failures.append(f"{platform}: expected a release filename without a path")
        elif name.split(".", 1)[0].upper() in RESERVED:
            failures.append(f"{platform}: release filename is a "
                            "reserved device name")
        elif name.startswith("."):
            failures.append(f"{platform}: release filename must start "
                            "with a name, not a dot")
        elif not re.search(re.escape(EXTENSIONS[platform]) + r"\Z", name,
                           re.IGNORECASE | re.ASCII):
            failures.append(f"{platform}: release filename must end "
                            f"in {EXTENSIONS[platform]}")
        elif unicodedata.normalize("NFC", name).casefold() in filenames:
            failures.append(f"{platform}: duplicate release filename")
        else:
            filenames.add(unicodedata.normalize("NFC", name).casefold())
    keys = []
    for path in ("athena/license.py", APP + "ui/license.mjs"):
        matches = re.findall(r'^\s*(?:export const )?PRODUCTION_PUBLIC_KEY_B64\s*=\s*"([^"]*)"', read(path), re.M)
        keys.append(matches[0] if len(matches) == 1 else "")
    try:
        valid_key = bool(keys[0]) and keys[0] == keys[1] and len(base64.b64decode(keys[0], validate=True)) == 32
    except ValueError:
        valid_key = False
    if not valid_key:
        failures.append("Production public keys absent, malformed or inconsistent")
    return failures


def main():
    try:
        failures = inspect(ROOT)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        print(f"BLOCKED: invalid or missing source metadata ({type(exc).__name__})")
        return 2
    for failure in failures:
        print("BLOCKED:", failure)
    print("Source preflight only; signed artifact, device, security, and buyer-journey evidence still required.")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
