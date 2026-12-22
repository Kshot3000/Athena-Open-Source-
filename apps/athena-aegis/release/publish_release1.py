"""RELEASE-1: checksum, release-notes rendering, and GitHub Release upload.

GUI-independent prep for issue #136. This script does NOT build the
Windows package: the package is built from ``main`` only after
Claude's open Olympus GUI issues (#110, #150) have merged, and only
from the signed/unsigned decision recorded in the draft notes. The
existing ``build_pc_installer.py`` requires a signing certificate and
is the signed path; RELEASE-1 ships UNSIGNED with no CI test
certificates, so publishing stays separate from that builder.

What it does, in order:

1. Computes the SHA-256 of a built asset (streaming, constant memory)
   and writes the ``<asset>.sha256`` sidecar (``<hex>  <name>``).
2. Renders the draft notes in ``docs/RELEASE_1_NOTES_DRAFT.md`` by
   substituting ``{{TAG}}``, ``{{SOURCE_SHA}}``, ``{{ASSET_NAME}}``
   and ``{{SHA256}}``; refuses if any placeholder survives, if the
   rendered notes do not say UNSIGNED and Apache-2.0, or if the
   source SHA is not a full commit hash.
3. Dry-run by default: prints the exact ``gh release create``
   command and runs nothing. ``--publish`` runs it, but only with an
   explicit ``--confirm-gui-merged`` attestation that the GUI issues
   have merged; otherwise it refuses (exit 2) and uploads nothing.
"""
from __future__ import annotations

import argparse
import hashlib
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
DEFAULT_TEMPLATE = REPO / "docs" / "RELEASE_1_NOTES_DRAFT.md"
DEFAULT_REPO = "Kshot3000/Athena-Open-Source-"

_SHA256_RE = re.compile(r"[0-9a-fA-F]{64}")
_COMMIT_RE = re.compile(r"[0-9a-fA-F]{40}")
_TOKEN_RE = re.compile(r"\{\{[A-Z_]+\}\}")


def sha256_of(path: Path) -> str:
    """SHA-256 hex digest of ``path``, streamed in 1 MiB chunks."""
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        while chunk := stream.read(1024 * 1024):
            digest.update(chunk)
    return digest.hexdigest()


def write_sidecar(asset: Path, digest: str) -> Path:
    """Write ``<asset>.sha256`` in ``sha256sum -c`` format."""
    if not _SHA256_RE.fullmatch(digest):
        raise ValueError(f"Not a SHA-256 hex digest: {digest!r}")
    sidecar = asset.with_name(asset.name + ".sha256")
    sidecar.write_text(f"{digest.lower()}  {asset.name}\n", encoding="utf-8", newline="\n")
    return sidecar


def render_notes(template: Path, *, tag: str, source_sha: str,
                 asset_name: str, digest: str) -> str:
    """Substitute the publish-time values into the draft notes."""
    if not _COMMIT_RE.fullmatch(source_sha):
        raise ValueError(f"--source-sha must be a full 40-hex commit: {source_sha!r}")
    if not _SHA256_RE.fullmatch(digest):
        raise ValueError(f"Not a SHA-256 hex digest: {digest!r}")
    if not tag.strip() or not asset_name.strip():
        raise ValueError("Tag and asset name must be non-empty")
    rendered = template.read_text(encoding="utf-8")
    # The template carries a draft-status preamble above the first
    # ``---`` separator; only the final-notes section ships.
    if "\n---\n" in rendered:
        rendered = rendered.split("\n---\n", 1)[1].lstrip("\n")
    for token, value in (("{{TAG}}", tag), ("{{SOURCE_SHA}}", source_sha),
                         ("{{ASSET_NAME}}", asset_name), ("{{SHA256}}", digest.lower())):
        rendered = rendered.replace(token, value)
    leftover = sorted(set(_TOKEN_RE.findall(rendered)))
    if leftover:
        raise ValueError(f"Unfilled placeholders remain in release notes: {leftover}")
    if "UNSIGNED" not in rendered or "Apache-2.0" not in rendered:
        raise ValueError("Rendered notes must state UNSIGNED and Apache-2.0")
    return rendered


def create_command(*, repo: str, tag: str, notes_out: Path,
                   asset: Path, sidecar: Path) -> list[str]:
    return ["gh", "release", "create", tag, "--repo", repo,
            "--title", f"Athena {tag} — first public Windows release",
            "--notes-file", str(notes_out), str(asset), str(sidecar)]


def _default_source_sha() -> str:
    try:
        result = subprocess.run(["git", "-C", str(REPO), "rev-parse", "HEAD"],
                                capture_output=True, text=True, check=True)
        return result.stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return ""


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--asset", type=Path, required=True,
                        help="Built Windows package to checksum and upload")
    parser.add_argument("--tag", default="v0.1.0", help="Release tag (default: v0.1.0)")
    parser.add_argument("--source-sha", default=None,
                        help="Full commit the package was built from (default: current HEAD)")
    parser.add_argument("--template", type=Path, default=DEFAULT_TEMPLATE)
    parser.add_argument("--notes-out", type=Path, default=None,
                        help="Rendered notes path (default: <asset>.notes.md)")
    parser.add_argument("--repo", default=DEFAULT_REPO)
    parser.add_argument("--publish", action="store_true",
                        help="Run the gh release create command (default: dry-run)")
    parser.add_argument("--confirm-gui-merged", action="store_true",
                        help="Attest Claude's GUI issues (#110, #150) have merged into main")
    args = parser.parse_args(argv)

    try:
        if not args.asset.is_file() or args.asset.stat().st_size == 0:
            raise ValueError(f"Asset missing or empty: {args.asset}")
        if not args.template.is_file():
            raise ValueError(f"Notes template missing: {args.template}")
        source_sha = args.source_sha or _default_source_sha()
        if not source_sha:
            raise ValueError("Could not determine --source-sha (pass it explicitly)")
        digest = sha256_of(args.asset)
        notes_out = args.notes_out or args.asset.with_name(args.asset.name + ".notes.md")
        rendered = render_notes(args.template, tag=args.tag, source_sha=source_sha,
                                asset_name=args.asset.name, digest=digest)
        sidecar = write_sidecar(args.asset, digest)
        notes_out.write_text(rendered, encoding="utf-8", newline="\n")
        command = create_command(repo=args.repo, tag=args.tag, notes_out=notes_out,
                                 asset=args.asset, sidecar=sidecar)
    except (OSError, ValueError) as exc:
        parser.exit(2, f"RELEASE-1 publish prep failed: {exc}\n")

    print(f"SHA-256 {digest}")
    print(f"sidecar: {sidecar}")
    print(f"notes:   {notes_out}")
    if not args.publish:
        print("DRY RUN — nothing uploaded. Command that would run:")
        print(" ".join(command))
        return 0
    if not args.confirm_gui_merged:
        parser.exit(2, "Refusing to publish: --publish requires "
                       "--confirm-gui-merged (GUI issues #110 and #150 must "
                       "have merged into main first).\n")
    if shutil.which("gh") is None:
        parser.exit(2, "Refusing to publish: gh CLI not found on PATH.\n")
    try:
        subprocess.run(command, check=True)
    except (OSError, subprocess.CalledProcessError) as exc:
        parser.exit(2, f"gh release create failed: {exc}\n"
                       "If the release already exists, upload manually with "
                       "`gh release upload <tag> <asset> <asset>.sha256 --clobber`.\n")
    print("Published.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
