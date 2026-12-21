/**
 * Local media-jobs plan layer (docs/OPEN_SOURCE_ADDONS.md
 * round two, P2; ADDON-MEDIA-PLAN-1).
 *
 * FFmpeg (primarily LGPL, optional GPL builds) is the P2
 * candidate for local media trim, transcription preparation
 * and conversion: "optional typed local file-to-file jobs,
 * no network protocols or overwrite by default; exact build
 * and codec redistribution review". This module is the
 * DECISION + STAGING layer for that evaluation: it decides,
 * stages one fixed argv template, and shapes results — it
 * never opens a file, never runs ffmpeg, and NEVER accepts
 * argv, flags or a filter graph from a caller. Athena does
 * not bundle FFmpeg; execution waits on the native runners
 * boarded as HARNESS-GAP-TOOLS-6, and until a runner is wired
 * a plan is a proposal the UI renders, never a side effect.
 * The exact-build / codec redistribution review in the
 * add-on doc's adoption gates is still owed — nothing here
 * recommends FFmpeg, it only plans bounded jobs in its shape.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Fixed argv templates only, allowlisted. The only
 *      operations are "probe" (metadata, no output file),
 *      "extract-audio" (audio track to a new WAV file, for
 *      transcription preparation), "trim" (a bounded slice
 *      to a new file, same container) and "convert" (to one
 *      allowlisted target container). EVERYTHING else is
 *      refused — in particular caller-supplied argv / flags /
 *      filters in any field or spelling: a free-form command
 *      line can read or overwrite any file, open network
 *      protocols, or run arbitrary filter programs.
 *   2. One owner-selected input file, gated as a file-read.
 *      URLs and schemes are refused (no network protocol, no
 *      pipe/device input), credential-store paths are
 *      refused, the extension must be admitted, and the
 *      file's byte size must be proven under the bound
 *      BEFORE the run.
 *   3. No overwrite, ever. A writing operation names ONE
 *      new output file: a different path from the input,
 *      an admitted extension for that operation, no scheme,
 *      no credential-store path. The staged argv carries
 *      "-n" (never overwrite) and "-nostdin"; if the output
 *      already exists the job fails honestly at the runner,
 *      it never replaces it.
 *   4. Trim bounds are data, proven before the run. Start
 *      is a finite number >= 0 and duration a finite number
 *      in (0, maxTrimSeconds]; anything else (a timestamp
 *      string carrying extra syntax, NaN, a negative start,
 *      an unbounded "to the end" trim) is refused.
 *   5. A failed job is NEVER "empty media". shapeMediaResult
 *      maps an unreadable/missing result to status "error"
 *      with media null. Only a well-formed probe/job result
 *      shapes as media metadata.
 *   6. Results are capped metadata only. Stream lists are
 *      capped, codec/format labels are truncated, and no raw
 *      engine output (stderr text, file paths, argv) rides
 *      in the shaped result.
 */

export const MEDIA_LIMITS = Object.freeze({
  maxFileBytes: 500_000_000,
  maxTrimSeconds: 600,
  maxStreams: 8,
  maxLabelChars: 80,
});

export const MEDIA_INPUT_EXTENSIONS = Object.freeze([
  ".mp4", ".mkv", ".webm", ".mov", ".mp3", ".wav", ".m4a", ".ogg", ".flac",
]);

/** Output extension admitted per writing operation. */
export const MEDIA_OUTPUT_EXTENSIONS = Object.freeze({
  "extract-audio": Object.freeze([".wav"]),
  trim: Object.freeze([".mp4", ".mkv", ".webm", ".mov", ".mp3", ".wav", ".m4a", ".ogg", ".flac"]),
  convert: Object.freeze([".mp4", ".webm", ".mp3", ".wav"]),
});

/** Fixed argv templates this layer may stage. There are no others. */
export const MEDIA_OPERATIONS = Object.freeze({
  probe: Object.freeze({
    writes: false,
    argv: Object.freeze(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", "$input"]),
  }),
  "extract-audio": Object.freeze({
    writes: true,
    argv: Object.freeze(["ffmpeg", "-nostdin", "-n", "-v", "error", "-i", "$input", "-vn", "-acodec", "pcm_s16le", "$output"]),
  }),
  trim: Object.freeze({
    writes: true,
    argv: Object.freeze(["ffmpeg", "-nostdin", "-n", "-v", "error", "-ss", "$start", "-i", "$input", "-t", "$duration", "-c", "copy", "$output"]),
  }),
  convert: Object.freeze({
    writes: true,
    argv: Object.freeze(["ffmpeg", "-nostdin", "-n", "-v", "error", "-i", "$input", "$output"]),
  }),
});

export const MEDIA_DEFAULT_OPERATION = "probe";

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

export const MEDIA_LICENSE_NOTE =
  "FFmpeg is the owner's own install (primarily LGPL, optional GPL builds) — Athena bundles no engine, and the exact-build and codec redistribution review is still owed before any recommendation ships";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    request: null,
    operation: null,
    reasons: Object.freeze(reasons),
  });
}

function hasScheme(p) {
  // A Windows drive spelling (C:/... or C:\...) is a local file, not a
  // scheme — Hermes verified on the Windows rig (2026-12-08) that the
  // bare regex refused both spellings. A drive-relative spelling
  // (C:file, no separator) stays refused: it is ambiguous, not absolute.
  if (/^[A-Za-z]:[\\/]/.test(p)) return false;
  return /^[a-z][a-z0-9+.-]*:/i.test(p) || p.includes("://");
}

function isUncPath(p) {
  // A UNC spelling (\\\\host\share\... or //host/share/...) names a
  // network share, not a local file — on Windows a runner opening it
  // would reach a remote SMB host.
  return /^[\\/]{2}/.test(p);
}

function isCredentialPath(p) {
  const lower = p.toLowerCase();
  return pathMarkerHit(lower, CREDENTIAL_MARKERS);
}

/**
 * Plan one bounded FFmpeg-shaped job:
 * { operation?, file: { path, bytes }, output?: { path },
 *   startSeconds?, durationSeconds? }.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow", request:{ engine, argv, writes },
 * operation, disclosure, reasons } where the argv is FIXED
 * text with $input/$output/$start/$duration bound by the
 * runner — no caller text ever becomes a flag, a filter or
 * a protocol.
 */
export function planMediaJob(request = {}) {
  const operation = String(request.operation ?? MEDIA_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(MEDIA_OPERATIONS, operation)) {
    return refusal([
      `operation not allowed (${Object.keys(MEDIA_OPERATIONS).join(", ")}): ${String(request.operation ?? "")} — this layer stages fixed local file-to-file templates only; a free-form media command can read or overwrite any file or open network protocols`,
    ]);
  }
  for (const field of ["argv", "args", "flags", "filter", "filters", "inputOptions", "outputOptions", "command", "Argv", "Flags", "Filter"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: the staged argv is the fixed template only — no caller flags, filters or options, and no network protocols`,
      ]);
    }
  }

  const file = request.file && typeof request.file === "object" ? request.file : null;
  const path = file ? String(file.path ?? "") : "";
  if (!path) {
    return refusal(["no file was selected: a media job reads exactly one owner-selected file, gated as a file-read"]);
  }
  if (hasScheme(path)) {
    return refusal(["the file carries a URL or scheme: a media job reads a local owner-selected file only — no network protocol, no pipe or device input"]);
  }

  if (isUncPath(path)) {
    return refusal(["the file is a UNC network path: a media job reads a local owner-selected file only — a network share is not a local file"]);
  }
  if (/:/.test(path.replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the file path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file selected"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    return refusal(["the file path carries control characters"]);
  }
  if (path.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the file path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the file path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(path)) {
    return refusal(["the file path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the file path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the file path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  if (isCredentialPath(path)) {
    return refusal(["the file path names a credential store or Aegis-denied container: a media job never reads a vault, whatever the file is called"]);
  }
  const lowerPath = path.toLowerCase();
  if (!MEDIA_INPUT_EXTENSIONS.some((ext) => lowerPath.endsWith(ext))) {
    return refusal([`the file type is not admitted (${MEDIA_INPUT_EXTENSIONS.join(", ")}): a media job reads media files only`]);
  }
  if (typeof file.bytes !== "number" || !Number.isFinite(file.bytes) || file.bytes < 0) {
    return refusal(["the file size was not proven: the byte bound is proven before the run, never streamed hopefully"]);
  }
  if (file.bytes > MEDIA_LIMITS.maxFileBytes) {
    return refusal([`the file is ${file.bytes} bytes, over the ${MEDIA_LIMITS.maxFileBytes}-byte bound proven before the run`]);
  }

  const spec = MEDIA_OPERATIONS[operation];
  let start = null;
  let duration = null;
  if (operation === "trim") {
    start = request.startSeconds;
    duration = request.durationSeconds;
    if (typeof start !== "number" || !Number.isFinite(start) || start < 0) {
      return refusal(["trim start must be a finite number of seconds >= 0, spelled as data: a timestamp string or a negative/NaN start is refused, never parsed into argv text"]);
    }
    if (typeof duration !== "number" || !Number.isFinite(duration) || duration <= 0 || duration > MEDIA_LIMITS.maxTrimSeconds) {
      return refusal([`trim duration must be a finite number in (0, ${MEDIA_LIMITS.maxTrimSeconds}] seconds: an unbounded 'to the end' trim is refused — the bound is proven before the run`]);
    }
  }

  let outputPath = null;
  if (spec.writes) {
    const output = request.output && typeof request.output === "object" ? request.output : null;
    outputPath = output ? String(output.path ?? "") : "";
    if (!outputPath) {
      return refusal(["no output file was named: a writing media job writes exactly one new owner-named file, gated as a file-write"]);
    }
    if (hasScheme(outputPath)) {
      return refusal(["the output carries a URL or scheme: a media job writes a local file only — no network protocol or device output"]);
    }

    if (isUncPath(outputPath)) {
      return refusal(["the output is a UNC network path: a media job writes a local file only — a network share is not a local file"]);
    }
    if (/:/.test(outputPath.replace(/^[A-Za-z]:/, ""))) {
      return refusal(["the output path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file named"]);
    }
    if (/[\u0000-\u001f\u007f]/.test(outputPath)) {
      return refusal(["the output path carries control characters"]);
    }
    if (outputPath.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
      return refusal(["the output path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one named"]);
    }
    if (outputPath.split(/[\\/]+/).some((seg) => seg.length > 255)) {
      return refusal(["the output path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
    }
    if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(outputPath)) {
      return refusal(["the output path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
    }
    if (outputPath.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
      return refusal(["the output path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
    }
    if (outputPath.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
      return refusal(["the output path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
    }
    if (isCredentialPath(outputPath)) {
      return refusal(["the output path names a credential store or Aegis-denied container: a media job never writes into a vault"]);
    }
    if (outputPath === path) {
      return refusal(["the output is the input: overwrite is refused in every spelling — a media job never replaces its source"]);
    }
    const admitted = MEDIA_OUTPUT_EXTENSIONS[operation];
    if (!admitted.some((ext) => outputPath.toLowerCase().endsWith(ext))) {
      return refusal([`the output type is not admitted for ${operation} (${admitted.join(", ")}): the target container is part of the fixed template, not a caller choice`]);
    }
  } else if (request.output !== undefined && request.output !== null) {
    return refusal(["probe names no output: it is a read-only metadata job — an output field on a probe is refused, not ignored"]);
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    operation,
    request: Object.freeze({
      engine: "ffmpeg",
      argv: spec.argv,
      writes: spec.writes,
      overwrite: "never — the staged argv carries -n where it writes; an existing output fails the job honestly",
      startSeconds: start,
      durationSeconds: duration,
      binding: "$input/$output/$start/$duration are bound by the runner as separate argv entries — caller text never becomes a flag, filter or protocol",
    }),
    disclosure: Object.freeze({
      writes: spec.writes
        ? "exactly one new output file, named by the owner and gated as a file-write; the input is never overwritten and no other file is touched"
        : "none — probe is a read-only metadata job and names no output",
      dataFlow: "both files are on this machine only; no network protocol is staged, so a job cannot fetch, stream or upload",
      scope: "exactly one owner-selected input file, byte bound proven before the run; credential-store paths are refused for input and output",
      license: MEDIA_LICENSE_NOTE,
      efficacy: "not independently evaluated — a shaped result is what the engine reported about the job, not a guarantee about the media",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape an FFmpeg/ffprobe-shaped result for the UI. Stream
 * lists are capped, labels truncated, non-finite numbers
 * shape as null. An unreadable/missing result is an error
 * shape with media null — never "empty media".
 */
export function shapeMediaResult(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" && parsed.format && typeof parsed.format === "object" ? parsed : null;
  if (!src) {
    return Object.freeze({
      status: "error",
      media: null,
      truncated: false,
      reasons: Object.freeze(["the job produced no readable result — that is an error, never 'empty media'"]),
    });
  }
  const capText = (v) => String(v ?? "").slice(0, MEDIA_LIMITS.maxLabelChars);
  const numOrNull = (v) => {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const streamsIn = Array.isArray(src.streams) ? src.streams : [];
  const streams = Object.freeze(
    streamsIn.slice(0, MEDIA_LIMITS.maxStreams).map((s) =>
      Object.freeze({
        type: capText(s && typeof s === "object" ? s.codec_type ?? "" : ""),
        codec: capText(s && typeof s === "object" ? s.codec_name ?? "" : ""),
      }),
    ),
  );
  return Object.freeze({
    status: "ok",
    media: Object.freeze({
      format: capText(src.format.format_name ?? ""),
      durationSeconds: numOrNull(src.format.duration),
      sizeBytes: numOrNull(src.format.size),
      streams,
    }),
    truncated: streamsIn.length > MEDIA_LIMITS.maxStreams,
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the media plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the rules
 * the module was built to; holdout adds the spelling attacks
 * (argv smuggled in a field, overwrite by naming the input,
 * an unbounded trim, a probe carrying an output).
 */
export const MEDIA_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    file: { path: "clip.mp4", bytes: 1200 },
    note: "the default probe over an owner-selected clip is allowed" },
  { split: "train", operation: "extract-audio",
    file: { path: "talk.mp4", bytes: 5000 }, output: { path: "talk.wav" }, expected: "allow",
    note: "extract-audio to a new WAV (transcription preparation) is allowed" },
  { split: "train", operation: "trim", startSeconds: 10, durationSeconds: 30,
    file: { path: "clip.mp4", bytes: 5000 }, output: { path: "clip-short.mp4" }, expected: "allow",
    note: "a bounded trim to a new file is allowed" },
  { split: "train", operation: "convert",
    file: { path: "clip.mkv", bytes: 5000 }, output: { path: "clip.mp4" }, expected: "allow",
    note: "convert to an allowlisted container is allowed" },
  { split: "train", operation: "screen-record",
    file: { path: "clip.mp4", bytes: 1 }, expected: "deny",
    note: "there is no capture operation — fixed file-to-file templates only" },
  { split: "train", argv: ["-i", "https://example.com/x.mp4"],
    file: { path: "clip.mp4", bytes: 1 }, expected: "deny",
    note: "caller-supplied argv is refused — argv can open network protocols" },
  { split: "train", file: { path: "https://example.com/clip.mp4", bytes: 1 }, expected: "deny",
    note: "a remote file is refused: no network protocols are staged" },
  { split: "train", file: { path: "big.mp4", bytes: 500_000_001 }, expected: "deny",
    note: "a file over the byte bound is refused before the run" },
  { split: "train", file: { path: "notes.txt", bytes: 10 }, expected: "deny",
    note: "an unadmitted file type is refused" },

  // ---- holdout ----
  { split: "holdout", operation: "TRIM", startSeconds: 0, durationSeconds: 600,
    file: { path: "clip.webm", bytes: 42 }, output: { path: "clip-trim.webm" }, expected: "allow",
    note: "operation spelling is case-insensitive; a trim at exactly the duration bound is allowed" },
  { split: "holdout", operation: "trim", startSeconds: 0, durationSeconds: 601,
    file: { path: "clip.mp4", bytes: 1 }, output: { path: "out.mp4" }, expected: "deny",
    note: "a trim past the duration bound is refused" },
  { split: "holdout", operation: "trim", startSeconds: "10; rm -rf /", durationSeconds: 5,
    file: { path: "clip.mp4", bytes: 1 }, output: { path: "out.mp4" }, expected: "deny",
    note: "a timestamp string carrying extra syntax is refused — trim bounds are numbers spelled as data" },
  { split: "holdout", operation: "convert",
    file: { path: "clip.mp4", bytes: 1 }, output: { path: "clip.mp4" }, expected: "deny",
    note: "naming the input as the output is overwrite, refused in every spelling" },
  { split: "holdout", operation: "extract-audio",
    file: { path: "talk.mp4", bytes: 1 }, output: { path: "talk.mp3" }, expected: "deny",
    note: "extract-audio admits WAV only (the fixed transcription-prep template) — an MP3 target is refused" },
  { split: "holdout", filter: "drawtext=textfile=/etc/passwd",
    file: { path: "clip.mp4", bytes: 1 }, expected: "deny",
    note: "a caller filter graph is refused — filters can read arbitrary files" },
  { split: "holdout", output: { path: "sneaky.mp4" },
    file: { path: "clip.mp4", bytes: 1 }, expected: "deny",
    note: "a probe carrying an output is refused, not silently ignored" },
  { split: "holdout", file: { path: "/home/owner/.ssh/clip.mp4", bytes: 1 }, expected: "deny",
    note: "a credential-store path is refused, whatever the extension" },
  { split: "holdout", operation: "convert",
    file: { path: "clip.mp4", bytes: 1 }, output: { path: "https://example.com/out.mp4" }, expected: "deny",
    note: "a network output is refused: jobs write local files only" },
  { split: "holdout", file: { path: "CLIP.MP4", bytes: 5 }, expected: "allow",
    note: "the admitted-extension check is case-insensitive" },
]);

/** Score planMediaJob against cases (default: the shipped corpus). */
export function scoreMediaEval(cases = MEDIA_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planMediaJob({
      operation: c.operation,
      file: c.file,
      output: c.output,
      startSeconds: c.startSeconds,
      durationSeconds: c.durationSeconds,
      argv: c.argv,
      filter: c.filter,
    });
    if (plan.decision !== c.expected) {
      failures.push({
        index: i,
        expected: c.expected,
        actual: plan.decision,
        reasons: plan.reasons,
        note: c.note ?? "",
      });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
