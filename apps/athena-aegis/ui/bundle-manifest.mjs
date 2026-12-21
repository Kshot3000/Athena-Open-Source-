// BUNDLE MANIFEST (UI copy) — the Tools Library's availability states come
// from here, never from hand-written copy. The canonical machine-readable
// manifest is athena/bundle_manifest.json (license audit, edition sets,
// packs, obligations); this module mirrors the fields the UI renders, and
// tests/tool-library.test.mjs pins the two files equal so they cannot
// drift. Design and audit: docs/BUNDLING.md (BUNDLE-DESIGN-1).
//
// A "bundled" state means the edition's package is DESIGNED to ship the
// tool's bits plus its license notices. It does not mean the bits are in
// this build, and it never means the tool can execute: execution still
// waits on the native-runner gate (HARNESS-GAP-TOOLS-6). No row may claim
// "bundled" unless its audit class is clean or obligations and the
// obligations are met by the packaging (BUNDLE-1).

export const BUNDLE_CLASSES = Object.freeze(["clean", "obligations", "not-bundleable"]);

export const EDITION_STATES = Object.freeze(["bundled", "pack", "owner-run", "none"]);

// The only availability words the Tools Library may print, per edition state.
export const AVAILABILITY_LABELS = Object.freeze({
  bundled: "Bundled",
  pack: "Downloadable pack",
  "owner-run": "Owner-run service",
  none: "Not installed",
});

export const BUNDLE_TOOLS = Object.freeze([
  { engine: "Kokoro / sherpa-onnx", class: "clean", licenseSpdx: "Apache-2.0", phone: "bundled", pc: "bundled" },
  { engine: "whisper.cpp", class: "clean", licenseSpdx: "MIT", phone: "pack", pc: "bundled" },
  { engine: "MarkItDown", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "bundled" },
  { engine: "Tesseract", class: "clean", licenseSpdx: "Apache-2.0", phone: "bundled", pc: "bundled" },
  { engine: "ripgrep", class: "clean", licenseSpdx: "MIT OR Unlicense", phone: "bundled", pc: "bundled" },
  { engine: "SQLite FTS5", class: "clean", licenseSpdx: "LicenseRef-SQLite-Public-Domain", phone: "bundled", pc: "bundled" },
  { engine: "FastEmbed", class: "clean", licenseSpdx: "Apache-2.0", phone: "pack", pc: "bundled" },
  { engine: "DuckDB", class: "clean", licenseSpdx: "MIT", phone: "pack", pc: "bundled" },
  { engine: "FFmpeg", class: "obligations", licenseSpdx: "LGPL-2.1-or-later", phone: "pack", pc: "bundled" },
  { engine: "Home Assistant", class: "not-bundleable", licenseSpdx: "Apache-2.0", phone: "owner-run", pc: "owner-run" },
  { engine: "Himalaya", class: "clean", licenseSpdx: "MIT OR Apache-2.0", phone: "pack", pc: "bundled" },
  { engine: "GitHub MCP server", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "bundled" },
  { engine: "dav-mcp", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "bundled" },
  { engine: "SearXNG", class: "not-bundleable", licenseSpdx: "AGPL-3.0", phone: "owner-run", pc: "owner-run" },
  { engine: "Stirling PDF", class: "not-bundleable", licenseSpdx: "NOASSERTION", phone: "owner-run", pc: "owner-run" },
  { engine: "Syncthing", class: "obligations", licenseSpdx: "MPL-2.0", phone: "none", pc: "bundled" },
  { engine: "Restic", class: "clean", licenseSpdx: "BSD-2-Clause", phone: "none", pc: "bundled" },
  { engine: "n8n", class: "not-bundleable", licenseSpdx: "LicenseRef-n8n-Sustainable-Use", phone: "owner-run", pc: "owner-run" },
  { engine: "Portmaster", class: "not-bundleable", licenseSpdx: "GPL-3.0", phone: "none", pc: "owner-run" },
  { engine: "Gitleaks", class: "clean", licenseSpdx: "MIT", phone: "bundled", pc: "bundled" },
  { engine: "Syft", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "bundled" },
  { engine: "Grype", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "bundled" },
  { engine: "ast-grep", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "bundled" },
  { engine: "Ruff", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "bundled" },
  { engine: "MCP filesystem", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "bundled" },
  { engine: "ClamAV", class: "obligations", licenseSpdx: "GPL-2.0", phone: "none", pc: "bundled" },
  { engine: "YARA-X", class: "clean", licenseSpdx: "BSD-3-Clause", phone: "bundled", pc: "bundled" },
  { engine: "Microsoft Defender", class: "not-bundleable", licenseSpdx: "LicenseRef-Proprietary-OS-Component", phone: "none", pc: "none" },
  { engine: "ComfyUI", class: "obligations", licenseSpdx: "GPL-3.0", phone: "none", pc: "pack" },
  { engine: "Wan 2.2", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "pack" },
  { engine: "Hugo", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "bundled" },
  { engine: "Silex", class: "obligations", licenseSpdx: "AGPL-3.0", phone: "none", pc: "pack" },
  { engine: "Webstudio", class: "obligations", licenseSpdx: "AGPL-3.0-or-later", phone: "none", pc: "none" },
  { engine: "Webstudio sdk-components-animation", class: "not-bundleable", licenseSpdx: "LicenseRef-Proprietary-EULA", phone: "none", pc: "none" },
  { engine: "Astro", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "pack" },
  { engine: "Eleventy", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "pack" },
  { engine: "GrapesJS", class: "clean", licenseSpdx: "BSD-3-Clause", phone: "none", pc: "none" },
  { engine: "Invoke", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "pack" },
  { engine: "FLUX.1 [schnell] weights", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "pack" },
  { engine: "FLUX.1 [dev] weights", class: "not-bundleable", licenseSpdx: "LicenseRef-FLUX1-dev-NonCommercial", phone: "none", pc: "none" },
  { engine: "SDXL weights", class: "not-bundleable", licenseSpdx: "NOASSERTION", phone: "none", pc: "none" },
  { engine: "Krita / GIMP / Inkscape", class: "obligations", licenseSpdx: "LicenseRef-GPL-Family", phone: "none", pc: "none" },
  { engine: "Upscayl", class: "obligations", licenseSpdx: "AGPL-3.0", phone: "none", pc: "pack" },
  { engine: "rembg", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "pack" },
  { engine: "CogVideoX weights", class: "not-bundleable", licenseSpdx: "NOASSERTION", phone: "none", pc: "none" },
  { engine: "Kdenlive / MLT", class: "obligations", licenseSpdx: "GPL-3.0", phone: "none", pc: "pack" },
  { engine: "Shotcut", class: "obligations", licenseSpdx: "GPL-3.0", phone: "none", pc: "none" },
  { engine: "OBS Studio", class: "obligations", licenseSpdx: "GPL-2.0", phone: "none", pc: "none" },
  { engine: "Playwright", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "pack" },
  { engine: "Lighthouse", class: "clean", licenseSpdx: "Apache-2.0", phone: "none", pc: "pack" },
  { engine: "Blender", class: "obligations", licenseSpdx: "GPL-3.0-or-later", phone: "none", pc: "pack" },
  { engine: "Godot", class: "clean", licenseSpdx: "MIT", phone: "none", pc: "pack" },
  { engine: "Penpot", class: "obligations", licenseSpdx: "MPL-2.0", phone: "owner-run", pc: "owner-run" },
  { engine: "Audacity / LMMS / MuseScore", class: "obligations", licenseSpdx: "LicenseRef-GPL-Family", phone: "none", pc: "none" },
  { engine: "Piper", class: "not-bundleable", licenseSpdx: "GPL-3.0-or-later", phone: "none", pc: "none" },
].map((row) => Object.freeze(row)));

const byEngine = new Map(BUNDLE_TOOLS.map((row) => [row.engine, row]));

export function bundleRowFor(engine) {
  return byEngine.get(engine) || null;
}

// One honest availability phrase for a catalog entry, derived only from the
// manifest: the edition labels when the editions agree, or both editions
// named when they differ. Never invents a state the manifest does not hold.
export function availabilityNote(engine) {
  const row = bundleRowFor(engine);
  if (!row) return AVAILABILITY_LABELS.none;
  const phone = AVAILABILITY_LABELS[row.phone];
  const pc = AVAILABILITY_LABELS[row.pc];
  if (row.phone === row.pc) return phone;
  return `${pc} on PC · ${phone} on phone`;
}
