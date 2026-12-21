import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MEDIA_EVAL_CASES,
  MEDIA_INPUT_EXTENSIONS,
  MEDIA_LIMITS,
  MEDIA_OPERATIONS,
  planMediaJob,
  scoreMediaEval,
  shapeMediaResult,
} from "../ui/media-tools.mjs";

const CLIP = { path: "clip.mp4", bytes: 1200 };

test("the corpus has both splits and scores 100% on each", () => {
  for (const split of ["train", "holdout"]) {
    const cases = MEDIA_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreMediaEval(MEDIA_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", file: CLIP, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreMediaEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the staged argv is the fixed template; caller text never becomes a flag", () => {
  const plan = planMediaJob({ file: CLIP });
  assert.equal(plan.ok, true);
  assert.equal(plan.request.engine, "ffmpeg");
  assert.equal(plan.request.writes, false);
  assert.deepEqual([...plan.request.argv], [...MEDIA_OPERATIONS.probe.argv]);
  assert.ok(!plan.request.argv.some((a) => String(a).includes("clip.mp4")), "the file path is bound by the runner, never inlined");
  const trim = planMediaJob({ operation: "trim", startSeconds: 5, durationSeconds: 10, file: CLIP, output: { path: "out.mp4" } });
  assert.equal(trim.request.startSeconds, 5);
  assert.match(trim.request.overwrite, /never/);
});

test("caller argv, flags and filters are refused in every spelling", () => {
  for (const extra of [
    { argv: ["-y"] },
    { args: ["-y"] },
    { flags: "-y" },
    { filter: "drawtext=textfile=/etc/passwd" },
    { inputOptions: ["-f", "lavfi"] },
    { operation: "stream" },
    { operation: "record" },
  ]) {
    const plan = planMediaJob({ file: CLIP, ...extra });
    assert.equal(plan.decision, "deny", JSON.stringify(extra));
    assert.equal(plan.request, null);
  }
});

test("the file gate: one local admitted file, sized under the bound, never a vault or a URL", () => {
  for (const file of [
    undefined,
    { path: "", bytes: 1 },
    { path: "https://example.com/x.mp4", bytes: 1 },
    { path: "pipe:1", bytes: 1 },
    { path: "/home/owner/.aws/x.mp4", bytes: 1 },
    { path: "notes.txt", bytes: 1 },
    { path: "clip.mp4" },
    { path: "clip.mp4", bytes: MEDIA_LIMITS.maxFileBytes + 1 },
    { path: "clip.mp4", bytes: -1 },
  ]) {
    assert.equal(planMediaJob({ file }).decision, "deny", JSON.stringify(file));
  }
  for (const ext of MEDIA_INPUT_EXTENSIONS) {
    assert.equal(planMediaJob({ file: { path: `media${ext}`, bytes: 0 } }).decision, "allow", ext);
  }
});

test("Windows drive paths are local files, not schemes (Hermes rig report, 2026-12-08)", () => {
  // Both drive spellings plan fine for input and output alike.
  for (const path of ["C:/Users/owner/clip.mp4", "C:\\Users\\owner\\clip.mp4", "d:/media/talk.wav"]) {
    assert.equal(planMediaJob({ file: { path, bytes: 1 } }).decision, "allow", path);
  }
  assert.equal(
    planMediaJob({ operation: "convert", file: { path: "C:\\media\\clip.mp4", bytes: 1 }, output: { path: "C:\\media\\out.webm" } }).decision,
    "allow",
  );
  // Real schemes/protocols stay refused, and a drive-relative spelling
  // (C:file, no separator) is ambiguous — refused, never widened.
  for (const path of ["http://example.com/x.mp4", "pipe:1", "C:clip.mp4"]) {
    assert.equal(planMediaJob({ file: { path, bytes: 1 } }).decision, "deny", path);
  }
  assert.equal(
    planMediaJob({ operation: "convert", file: CLIP, output: { path: "https://example.com/out.webm" } }).decision,
    "deny",
  );
});

test("no overwrite: the output is a new, admitted, local file — never the input, never a vault or URL", () => {
  const base = { operation: "convert", file: CLIP };
  for (const output of [
    undefined,
    { path: "" },
    { path: "clip.mp4" },
    { path: "https://example.com/out.mp4" },
    { path: "/home/owner/.ssh/out.mp4" },
    { path: "out.mkv" },
  ]) {
    assert.equal(planMediaJob({ ...base, output }).decision, "deny", JSON.stringify(output));
  }
  assert.equal(planMediaJob({ ...base, output: { path: "out.webm" } }).decision, "allow");
  assert.equal(planMediaJob({ operation: "extract-audio", file: CLIP, output: { path: "a.wav" } }).decision, "allow");
  assert.equal(planMediaJob({ operation: "extract-audio", file: CLIP, output: { path: "a.mp3" } }).decision, "deny");
  assert.equal(planMediaJob({ file: CLIP, output: { path: "x.mp4" } }).decision, "deny", "probe names no output");
});

test("trim bounds are numbers proven before the run", () => {
  const base = { operation: "trim", file: CLIP, output: { path: "out.mp4" } };
  for (const extra of [
    {},
    { startSeconds: -1, durationSeconds: 5 },
    { startSeconds: "10", durationSeconds: 5 },
    { startSeconds: 0, durationSeconds: 0 },
    { startSeconds: 0, durationSeconds: MEDIA_LIMITS.maxTrimSeconds + 1 },
    { startSeconds: 0, durationSeconds: NaN },
  ]) {
    assert.equal(planMediaJob({ ...base, ...extra }).decision, "deny", JSON.stringify(extra));
  }
  assert.equal(planMediaJob({ ...base, startSeconds: 0, durationSeconds: MEDIA_LIMITS.maxTrimSeconds }).decision, "allow");
});

test("the plan discloses writes, locality, scope, license and efficacy honestly", () => {
  const plan = planMediaJob({ operation: "convert", file: CLIP, output: { path: "out.mp4" } });
  assert.match(plan.disclosure.writes, /exactly one new output file/);
  assert.match(plan.disclosure.dataFlow, /no network protocol/);
  assert.match(plan.disclosure.scope, /byte bound proven before the run/);
  assert.match(plan.disclosure.license, /redistribution review is still owed/);
  assert.match(plan.disclosure.efficacy, /not independently evaluated/);
  const probe = planMediaJob({ file: CLIP });
  assert.match(probe.disclosure.writes, /none/);
});

test("a failed job shapes as an error, never as empty media; a well-formed probe shapes capped metadata", () => {
  for (const raw of [null, undefined, "not json", 42, { streams: [] }]) {
    const shaped = shapeMediaResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.media, null);
  }
  const shaped = shapeMediaResult({
    format: { format_name: "mov,mp4", duration: "12.5", size: "999" },
    streams: Array.from({ length: MEDIA_LIMITS.maxStreams + 3 }, () => ({ codec_type: "video", codec_name: "h264" })),
  });
  assert.equal(shaped.status, "ok");
  assert.equal(shaped.media.durationSeconds, 12.5);
  assert.equal(shaped.media.streams.length, MEDIA_LIMITS.maxStreams);
  assert.equal(shaped.truncated, true);
  const bad = shapeMediaResult({ format: { format_name: "mp4", duration: "n/a", size: "n/a" }, streams: [] });
  assert.equal(bad.media.durationSeconds, null, "a non-numeric duration is never presented as a value");
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planMediaJob({ file: { path: P + "clip.mp4", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "extract-audio", file: { path: "talk.mp4", bytes: 1000 }, output: { path: P + "talk.wav" } }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "media /clip.mp4", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "extract-audio", file: { path: "talk.mp4", bytes: 1000 }, output: { path: "out /talk.wav" } }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "media/nul.mp4", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "extract-audio", file: { path: "talk.mp4", bytes: 1000 }, output: { path: "out/CON.wav" } }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "media/nul .mp4", bytes: 1000 } }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "media/CONIN$.mp4", bytes: 1000 } }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "media/a*b.mp4", bytes: 1000 } }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "media:hidden/clip.mp4", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ file: { path: "media/clip.mp4:hidden", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "trim", startSeconds: 5, durationSeconds: 10, file: { path: "clip.mp4", bytes: 1200 }, output: { path: "out:hidden.mp4" } }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "med\u0001ia/clip.mp4", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "trim", startSeconds: 5, durationSeconds: 10, file: { path: "clip.mp4", bytes: 1200 }, output: { path: "ou\u0001t.mp4" } }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: `media/${"a".repeat(256)}.mp4`, bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "trim", startSeconds: 5, durationSeconds: 10, file: { path: "clip.mp4", bytes: 1200 }, output: { path: `${"a".repeat(256)}.mp4` } }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMediaJob({ file: { path: "%USERPROFILE%\\media\\a.mp4", bytes: 1000 } }).decision, "deny");
  assert.equal(planMediaJob({ operation: "trim", startSeconds: 5, durationSeconds: 10, file: { path: "clip.mp4", bytes: 1200 }, output: { path: "$HOME/out.mp4" } }).decision, "deny");
});
