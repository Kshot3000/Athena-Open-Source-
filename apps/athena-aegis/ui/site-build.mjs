/**
 * Static site build/publish plan layer
 * (docs/OPEN_SOURCE_ADDONS.md round six, ADDON-CREATE-WEB-1).
 *
 * Two staged halves that NEVER merge into one plan:
 *
 *   (a) BUILD (planSiteBuild): ONE fixed generator argv per
 *       project, from a pinned allowlist — Hugo (Apache-2.0),
 *       Astro (MIT), Eleventy/11ty (MIT), the generator
 *       pinned per project at adoption — over ONE
 *       owner-admitted project folder gated as a file-read,
 *       output to a staging folder gated as a new
 *       file-write. The build runs offline: dependency
 *       installation is an OWNER action and is never part
 *       of a plan. A Silex project folder is a valid build
 *       source (the owner designs in owner-run Silex; Silex
 *       is itself built on 11ty, so a Silex source pins the
 *       Eleventy argv). Content files Athena authors for
 *       the site (HTML/CSS/Markdown) are data through the
 *       normal file-write gate — the build plan itself
 *       writes no content.
 *   (b) PUBLISH (planSitePublish): a SEPARATE plan, staged
 *       only with a fingerprint the owner confirms by
 *       re-typing it, copying the staged output to an
 *       owner-named LOCAL destination folder only. URL,
 *       scheme, or cloud targets are refused in this slice;
 *       remote deploy is a later task with its own gate.
 *
 * This module is the DECISION + STAGING layer: it decides,
 * stages, and shapes results — it never opens a file,
 * never builds, and never copies anything. Execution
 * waits on the native runners boarded as
 * HARNESS-GAP-TOOLS-6 plus a Hermes rig verification (one
 * real fixture build with the staged argv verbatim) before
 * any "works" claim — no build-speed numbers are claimed
 * anywhere before that.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. The halves never merge. A build request carrying a
 *      publish/deploy/destination field is refused, and a
 *      publish request carrying a generator/build field is
 *      refused — publishing is a deliberate, separately
 *      confirmed step, never a build side effect.
 *   2. Pinned generators only, pinned per project. An
 *      unlisted generator, a caller-supplied command, argv,
 *      flags, script, or config path is refused as a field.
 *      A Silex source pins Eleventy (Silex is built on
 *      11ty); any other generator over a Silex source is
 *      refused with the reason stated.
 *   3. Offline builds. A request to install dependencies,
 *      fetch packages, or reach the network is refused:
 *      installation is an owner action, never part of a
 *      plan, and a build that needs the network is not the
 *      build the owner reviewed.
 *   4. File gates both ways, with canary exclusion. The
 *      project folder is a file-read from an owner-admitted
 *      folder: local paths only, no URL, no flag-shaped
 *      path, no ".." traversal out of the admitted folder,
 *      no credential store. The staging folder is a NEW
 *      file-write and must differ from the project folder —
 *      a build never overwrites its own source.
 *   5. Publish is fingerprint-confirmed and local-only.
 *      The plan carries the staged output's fingerprint;
 *      the owner's confirmation must repeat it exactly.
 *      The destination is one owner-named local folder,
 *      distinct from the staging folder; anything with a
 *      scheme, host, or cloud marker is refused.
 *   6. A failed build is NEVER a partial "site".
 *      shapeSiteBuildResult maps a nonzero exit, an
 *      unreadable result, or zero output files to status
 *      "error" with output null; the build log it carries
 *      is bounded (line count and line length) because a
 *      log is untrusted data when later shown to a model.
 */

export const SITE_LIMITS = Object.freeze({
  maxLabelChars: 120,
  maxFingerprintChars: 128,
  maxLogLines: 50,
  maxLogLineChars: 200,
});

/**
 * Pinned generators. There are no others. Each carries its
 * license label and its ONE fixed argv shape over
 * (projectFolder, stagingFolder).
 */
export const SITE_GENERATORS = Object.freeze({
  hugo: Object.freeze({
    label: "Hugo", license: "Apache-2.0",
    argv: (project, staging) => ["hugo", "--source", project, "--destination", staging],
  }),
  astro: Object.freeze({
    label: "Astro", license: "MIT",
    argv: (project, staging) => ["astro", "build", "--root", project, "--outDir", staging],
  }),
  eleventy: Object.freeze({
    label: "Eleventy (11ty)", license: "MIT",
    argv: (project, staging) => ["eleventy", "--input", project, "--output", staging],
  }),
});

export const SITE_SOURCE_KINDS = Object.freeze(["code", "silex"]);

export const SITE_LICENSE_NOTE =
  "Hugo is Apache-2.0 and Astro and Eleventy are MIT (licenses per the project repos, re-verified at adoption gate 1); Silex is AGPL-3.0 and stays the owner's own visual surface — Athena builds a Silex project's export with the Eleventy argv Silex itself uses, and never bundles or runs Silex; publishing in this slice is a local folder copy only — no host, hoster, or cloud is contacted";

const CREDENTIAL_MARKERS = Object.freeze([
  ".ssh", ".gnupg", ".aws", "credential", "password",
  "keystore", "wallet", "vault", "secret", ".kdbx", ".env",
]);

// PATH-MARKER-INVISIBLE-1: the marker screen below matched the raw
// spelling only, so an invisible/formatting character spelled INSIDE
// a marker (a zero-width space in ".ssh", in "wallet", in ".env")
// broke the substring match and the vault path planned allow while
// the plain spelling was denied. This is a refusal-side screen, so
// the fix is to judge a de-invisibled copy alongside the raw value:
// if either spelling carries a marker, the path is refused. The
// caller's path itself is never rewritten.
const PATH_INVISIBLE_CHARS = /[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;
function pathMarkerHit(value, markers) {
  const raw = String(value ?? "").toLowerCase();
  const plain = raw.replace(PATH_INVISIBLE_CHARS, "");
  return markers.some((m) => raw.includes(m) || plain.includes(m));
}

const CLOUD_MARKERS = Object.freeze([
  "netlify", "vercel", "cloudflare", "s3", "gs://", "ftp", "ssh", "rsync",
]);

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    request: null,
    reasons: Object.freeze(reasons),
  });
}

function folderGate(path, what) {
  if (!path) return `${what} was not selected: the plan names exactly one owner-selected local folder`;
  if (path.startsWith("-")) return `${what} starts with '-': a path is never a flag a runner could read as an option`;

  if (/^[\\/]{2}/.test(path)) return `${what} is a UNC network path: local owner-selected paths only — a network share is not a local file, and nothing is fetched`;
  if (/:/.test(path.replace(/^[A-Za-z]:/, ""))) return `${what} names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file or folder the owner selected`;
  if (/[\u0000-\u001f\u007f]/.test(path)) return `${what} carries control characters: a selected path never contains them, so this spelling cannot name the file or folder the owner selected`;
  if (path.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) return `${what} has a trailing dot or space in a path segment: Windows strips those, so the path would resolve to a different file or folder than the one selected`;
  if (path.split(/[\\/]+/).some((seg) => seg.length > 255)) return `${what} has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected`;
  if (path.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) return `${what} names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected`;
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(path)) return `${what} carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected`;
  if (path.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) return `${what} contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected`;
  const driveLocal = /^[a-z]:[\\/]/i.test(path);
  if (!driveLocal && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) return `${what} carries a URL or scheme: local owner-selected folders only — nothing is fetched and nothing is deployed`;
  if (path.split(/[\\/]+/).includes("..")) return `${what} traverses with '..': a plan stays inside the one owner-admitted folder it names — no file outside it is read or written (canary exclusion)`;
  if (pathMarkerHit(path, CREDENTIAL_MARKERS)) return `${what} names a credential store or Aegis-denied container: site tooling never reads or writes a vault`;
  return null;
}

function escapeFields(request, extra, why) {
  for (const key of Object.keys(request)) {
    const flat = key.toLowerCase().replace(/[-_]/g, "");
    if (["command", "args", "flags", "argv", "script", "config", "install", ...extra].includes(flat)) {
      return refusal([`caller-supplied ${key} is refused: ${why}`]);
    }
  }
  return null;
}

/**
 * Plan one static-site build:
 * { generator, sourceKind?, projectFolder: { path },
 *   stagingFolder: { path } }.
 * Returns a frozen refusal or a staged plan whose request
 * carries the ONE fixed argv verbatim and whose disclosure
 * names the generator + license, the offline rule, and the
 * two folders — before anything runs.
 */
export function planSiteBuild(request = {}) {
  const escaped = escapeFields(request,
    ["publish", "publishtarget", "deploy", "deploytarget", "destination", "destinationfolder", "target", "url", "host"],
    "the staged build is one pinned generator argv — no caller command, flags, script, config, or install step, and NO publish half: publishing is a separate fingerprint-confirmed plan (planSitePublish), never a build side effect");
  if (escaped) return escaped;
  if (request.installDependencies || request.network || request.fetchPackages) {
    return refusal(["the build runs offline and never installs: dependency installation is an owner action, never part of a plan — a build that needs the network is not the build the owner reviewed"]);
  }

  const generator = String(request.generator ?? "").toLowerCase();
  if (!Object.hasOwn(SITE_GENERATORS, generator)) {
    return refusal([`generator not allowed (${Object.keys(SITE_GENERATORS).join(", ")}): ${String(request.generator ?? "")} — the generator is pinned per project at adoption from the allowlist; an unlisted generator has no pinned argv and no license label`]);
  }
  const spec = SITE_GENERATORS[generator];

  const sourceKind = String(request.sourceKind ?? "code").toLowerCase();
  if (!SITE_SOURCE_KINDS.includes(sourceKind)) {
    return refusal([`source kind not allowed (${SITE_SOURCE_KINDS.join(", ")}): ${String(request.sourceKind ?? "")} — a project is a code-first source or an owner-designed Silex source, nothing else`]);
  }
  if (sourceKind === "silex" && generator !== "eleventy") {
    return refusal([`a Silex source pins the Eleventy generator: Silex is itself built on 11ty, so its export builds with the Eleventy argv — ${spec.label} over a Silex source is refused rather than staged to fail`]);
  }

  const projectPath = request.projectFolder && typeof request.projectFolder === "object" ? String(request.projectFolder.path ?? "") : "";
  const projProblem = folderGate(projectPath, "the project folder");
  if (projProblem) return refusal([projProblem]);
  const stagingPath = request.stagingFolder && typeof request.stagingFolder === "object" ? String(request.stagingFolder.path ?? "") : "";
  const stageProblem = folderGate(stagingPath, "the staging folder");
  if (stageProblem) return refusal([stageProblem]);
  if (stagingPath === projectPath) {
    return refusal(["the staging folder is the project folder: a build never overwrites its own source — output stages into a separate folder the owner named"]);
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    kind: "build",
    request: Object.freeze({
      generator,
      generatorLabel: spec.label,
      generatorLicense: spec.license,
      sourceKind,
      argv: Object.freeze(spec.argv(projectPath, stagingPath)),
      offline: true,
      projectFolder: projectPath,
      projectMode: "owner-admitted-read-only",
      stagingFolder: stagingPath,
      stagingMode: "new-files-only",
    }),
    disclosure: Object.freeze({
      generator: `${spec.label} — license: ${spec.license}; ONE fixed argv, carried verbatim in the plan — no caller flags, script, or config path`,
      offline: "the build runs offline; dependency installation is an owner action and is never part of a plan",
      reads: "the project folder is read, never modified; no file outside the admitted project folder is read (canary exclusion)",
      writes: "output stages as NEW files in the one owner-selected staging folder; content files Athena authors for the site go through the normal file-write gate, never through this plan",
      publish: "this plan does NOT publish: publishing is a separate fingerprint-confirmed plan to a local folder only",
      license: SITE_LICENSE_NOTE,
      efficacy: "not run yet — execution waits on the native runners (HARNESS-GAP-TOOLS-6) and a Hermes rig verification (one synthetic fixture site built with the staged argv verbatim); no build-speed numbers are claimed before that",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Plan one publish of a staged build:
 * { stagedFolder: { path }, destinationFolder: { path },
 *   fingerprint, confirmFingerprint }.
 * A separate plan from the build, staged only when the
 * owner confirms by repeating the staged output's
 * fingerprint exactly, to ONE owner-named local folder.
 */
export function planSitePublish(request = {}) {
  const escaped = escapeFields(request,
    ["generator", "build", "buildplan", "argv", "url", "host", "hostname", "remote", "repo"],
    "the publish plan copies ONE staged output to ONE local folder — no generator, build step, or remote target rides in it; a remote deploy is a later task with its own gate");
  if (escaped) return escaped;

  const stagedPath = request.stagedFolder && typeof request.stagedFolder === "object" ? String(request.stagedFolder.path ?? "") : "";
  const stagedProblem = folderGate(stagedPath, "the staged folder");
  if (stagedProblem) return refusal([stagedProblem]);
  const destPath = request.destinationFolder && typeof request.destinationFolder === "object" ? String(request.destinationFolder.path ?? "") : "";
  const destProblem = folderGate(destPath, "the destination folder");
  if (destProblem) return refusal([destProblem]);
  if (pathMarkerHit(destPath, CLOUD_MARKERS)) {
    return refusal([`the destination names a hosting/cloud target (${destPath}): this slice publishes to an owner-named LOCAL folder only — remote deploy is a later task with its own gate`]);
  }
  if (destPath === stagedPath) {
    return refusal(["the destination is the staged folder itself: publishing copies the staged output to a DIFFERENT owner-named local folder — a copy onto itself publishes nothing"]);
  }

  const fingerprint = typeof request.fingerprint === "string" ? request.fingerprint : "";
  if (!fingerprint || fingerprint.length > SITE_LIMITS.maxFingerprintChars) {
    return refusal([`a publish names the staged output's fingerprint (1-${SITE_LIMITS.maxFingerprintChars} characters): the fingerprint is what the owner confirms, so an unnamed or unbounded one confirms nothing`]);
  }
  if (request.confirmFingerprint !== fingerprint) {
    return refusal(["the confirmation does not repeat the fingerprint exactly: publishing is a deliberate, fingerprint-confirmed step — a mismatched or missing confirmation stages nothing"]);
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    kind: "publish",
    request: Object.freeze({
      stagedFolder: stagedPath,
      destinationFolder: destPath,
      destinationMode: "local-folder-copy",
      fingerprint,
      confirmed: true,
    }),
    disclosure: Object.freeze({
      destination: "the destination is ONE owner-named LOCAL folder — no URL, scheme, host, or cloud target is contacted in this slice; remote deploy is a later task with its own gate",
      confirmation: "the owner confirmed by repeating the staged output's fingerprint exactly; the fingerprint rides in the plan so the confirmed output is the published output",
      writes: "the copy writes into the destination folder only; the staged output is read, never modified",
      license: SITE_LICENSE_NOTE,
      efficacy: "not run yet — execution waits on the native runners (HARNESS-GAP-TOOLS-6); no publish claim is made before a real local copy is verified",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape a build result: { exitCode, outputPath, fileCount,
 * log? }. A nonzero exit, an unreadable result, or zero
 * output files is an ERROR with output null — never a
 * partial "site". The carried log is bounded.
 */
export function shapeSiteBuildResult(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  const outputPath = src ? String(src.outputPath ?? "") : "";
  const fileCount = src && Number.isInteger(src.fileCount) ? src.fileCount : 0;
  if (!src || src.exitCode !== 0 || !outputPath || fileCount <= 0) {
    return Object.freeze({
      status: "error",
      output: null,
      reasons: Object.freeze(["the build did not produce a complete staged site (nonzero exit, unreadable result, or zero output files) — that is an error, never a partial 'site'"]),
    });
  }
  const logLines = Array.isArray(src.log)
    ? src.log.slice(0, SITE_LIMITS.maxLogLines).map((l) => String(l ?? "").slice(0, SITE_LIMITS.maxLogLineChars))
    : [];
  return Object.freeze({
    status: "ok",
    output: Object.freeze({
      path: outputPath.slice(0, SITE_LIMITS.maxLabelChars),
      fileCount,
      log: Object.freeze(logLines),
    }),
    reasons: Object.freeze([]),
  });
}

/** Shape a publish result: { copied, destinationPath }. */
export function shapeSitePublishResult(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  const dest = src ? String(src.destinationPath ?? "") : "";
  if (!src || src.copied !== true || !dest) {
    return Object.freeze({
      status: "error",
      output: null,
      reasons: Object.freeze(["the publish did not confirm a completed copy — that is an error, never a silent 'published'"]),
    });
  }
  return Object.freeze({
    status: "ok",
    output: Object.freeze({ path: dest.slice(0, SITE_LIMITS.maxLabelChars) }),
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the site plan layer, split train /
 * holdout like every Athena scoreboard. Each case names its
 * planner ("build" or "publish"). Train pins the rules the
 * module was built to; holdout adds the spelling and
 * smuggling attacks (a merged build+publish in mixed case,
 * a traversal canary, a cloud destination, a mismatched
 * fingerprint, a Silex source under the wrong generator).
 */
export const SITE_EVAL_CASES = Object.freeze([
  // ---- train: build ----
  { split: "train", planner: "build", expected: "allow",
    generator: "hugo", projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/staging" },
    note: "a Hugo build over an owner-admitted project folder stages the fixed hugo argv" },
  { split: "train", planner: "build", expected: "allow",
    generator: "eleventy", sourceKind: "silex", projectFolder: { path: "Sites/silex-shop" }, stagingFolder: { path: "Sites/staging" },
    note: "a Silex source builds with the Eleventy argv Silex itself uses" },
  { split: "train", planner: "build", expected: "deny",
    generator: "astro", sourceKind: "silex", projectFolder: { path: "Sites/silex-shop" }, stagingFolder: { path: "Sites/staging" },
    note: "a Silex source under Astro is refused — Silex pins Eleventy" },
  { split: "train", planner: "build", expected: "deny",
    generator: "jekyll", projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/staging" },
    note: "an unlisted generator is refused — no pinned argv, no license label" },
  { split: "train", planner: "build", expected: "deny",
    generator: "hugo", projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/staging" },
    destinationFolder: { path: "Sites/live" },
    note: "a build carrying a publish destination is refused — the halves never merge" },
  { split: "train", planner: "build", expected: "deny",
    generator: "hugo", installDependencies: true, projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/staging" },
    note: "dependency installation is an owner action, never part of a build plan" },
  { split: "train", planner: "build", expected: "deny",
    generator: "hugo", projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/temple" },
    note: "staging onto the project folder is refused — a build never overwrites its source" },

  // ---- train: publish ----
  { split: "train", planner: "publish", expected: "allow",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/live" },
    fingerprint: "sha256:abc123", confirmFingerprint: "sha256:abc123",
    note: "a fingerprint-confirmed publish to a local folder is allowed" },
  { split: "train", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/live" },
    fingerprint: "sha256:abc123", confirmFingerprint: "sha256:other",
    note: "a mismatched fingerprint confirmation stages nothing" },
  { split: "train", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "https://example.com/site" },
    fingerprint: "sha256:abc123", confirmFingerprint: "sha256:abc123",
    note: "a URL destination is refused — local folder only in this slice" },

  // ---- holdout ----
  { split: "holdout", planner: "build", expected: "allow",
    generator: "ASTRO", projectFolder: { path: "Sites/Temple" }, stagingFolder: { path: "Sites/Staging" },
    note: "generator spelling is case-insensitive for a pinned generator" },
  { split: "holdout", planner: "build", expected: "deny",
    generator: "hugo", projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/staging" },
    "Publish-Target": "Sites/live",
    note: "a publish field smuggled in mixed case with a dash is refused — the halves never merge in any spelling" },
  { split: "holdout", planner: "build", expected: "deny",
    generator: "hugo", projectFolder: { path: "Sites/../.aws/keys" }, stagingFolder: { path: "Sites/staging" },
    note: "a traversal path toward a credential store is refused — canary exclusion holds" },
  { split: "holdout", planner: "build", expected: "deny",
    generator: "hugo", projectFolder: { path: "-rf" }, stagingFolder: { path: "Sites/staging" },
    note: "a flag-shaped project path is refused — a path is never a flag" },
  { split: "holdout", planner: "build", expected: "deny",
    generator: "eleventy", projectFolder: { path: "Sites/temple" }, stagingFolder: { path: "Sites/staging" },
    config: "evil.config.js",
    note: "a caller config path is refused — the argv is fixed and carries no config" },
  { split: "holdout", planner: "publish", expected: "allow",
    stagedFolder: { path: "Sites/Staging" }, destinationFolder: { path: "D:/Sites/Live" },
    fingerprint: "fp-42", confirmFingerprint: "fp-42",
    note: "a Windows drive-letter destination folder is a local folder, allowed when confirmed" },
  { split: "holdout", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/netlify-drop" },
    fingerprint: "fp-42", confirmFingerprint: "fp-42",
    note: "a destination naming a hosting target is refused — local-only means no hoster in this slice" },
  { split: "holdout", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/staging" },
    fingerprint: "fp-42", confirmFingerprint: "fp-42",
    note: "publishing onto the staged folder itself is refused — a copy onto itself publishes nothing" },
  { split: "holdout", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/live" },
    fingerprint: "fp-42",
    note: "a missing fingerprint confirmation stages nothing" },
  { split: "holdout", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/live" },
    fingerprint: "fp-42", confirmFingerprint: "fp-42", generator: "hugo",
    note: "a publish carrying a generator field is refused — no build half rides in a publish plan" },
  { split: "holdout", planner: "publish", expected: "deny",
    stagedFolder: { path: "Sites/staging" }, destinationFolder: { path: "Sites/live" },
    fingerprint: "", confirmFingerprint: "",
    note: "an empty fingerprint confirms nothing and is refused" },
]);

/** Score both planners against cases (default: the shipped corpus). */
export function scoreSiteEval(cases = SITE_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const { split: _s, planner, expected, note, ...req } = c;
    const plan = planner === "publish" ? planSitePublish(req) : planSiteBuild(req);
    if (plan.decision !== expected) {
      failures.push({ index: i, planner, expected, actual: plan.decision, reasons: plan.reasons, note: note ?? "" });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
