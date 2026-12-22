import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MCPFS_EVAL_CASES,
  MCPFS_MODES,
  planMcpFsGrant,
  scoreMcpFsEval,
  shapeMcpFsResult,
} from "../ui/mcp-fs-plan.mjs";

const GRANT = { roots: [{ path: "/home/owner/Documents" }] };

test("the corpus has both splits and scores 100% on each split", () => {
  for (const split of ["train", "holdout"]) {
    const cases = MCPFS_EVAL_CASES.filter((c) => c.split === split);
    assert.ok(cases.length >= 5, `${split} has ${cases.length} cases`);
    for (const c of cases) assert.ok(c.note.length > 0, "every case states what it teaches");
    const { passed, total, failures } = scoreMcpFsEval(MCPFS_EVAL_CASES, { split });
    assert.equal(passed, total, `${split} failures: ${JSON.stringify(failures)}`);
  }
  assert.deepEqual(Object.keys(MCPFS_MODES), ["read", "read-write"]);
});

test("the scorer can fail: a wrong expectation is reported, not smoothed over", () => {
  const rigged = [{ split: "train", expected: "deny", ...GRANT, note: "deliberately wrong" }];
  const { passed, total, failures } = scoreMcpFsEval(rigged);
  assert.equal(total, 1);
  assert.equal(passed, 0);
  assert.equal(failures[0].actual, "allow");
});

test("the plan stages ONE fixed argv rendered from the admitted roots only", () => {
  const plan = planMcpFsGrant({
    roots: [
      { path: "/home/owner/Projects", mode: "read-write" },
      { path: "/home/owner/Reference" },
    ],
  });
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.request.argv, ["mcp-server-filesystem", "/home/owner/Projects", "/home/owner/Reference"]);
  assert.equal(plan.request.roots[0].mode, "read-write");
  assert.equal(plan.request.roots[1].mode, "read");
});

test("delete is granted in no mode, and the plan says so", () => {
  for (const mode of Object.keys(MCPFS_MODES)) {
    assert.ok(!MCPFS_MODES[mode].operations.includes("delete"), mode);
    assert.ok(!MCPFS_MODES[mode].operations.includes("remove"), mode);
  }
  const plan = planMcpFsGrant(GRANT);
  assert.equal(plan.request.deleteGranted, false);
  assert.match(plan.disclosure.modes, /Delete is granted in NO mode/);
});

test("caller command-shaping fields are refused in every spelling", () => {
  for (const extra of [{ command: "x" }, { ArGs: ["/"] }, { "server-command": "x" }, { env: {} }, { shell: "bash" }]) {
    const plan = planMcpFsGrant({ ...GRANT, ...extra });
    assert.equal(plan.ok, false, JSON.stringify(extra));
    assert.equal(plan.decision, "deny");
  }
});

test("traversal, glob, nested, duplicate and credential roots are refused", () => {
  const bad = [
    [{ path: "/home/owner/../etc" }],
    [{ path: "/home/owner/*" }],
    [{ path: "/home/owner" }, { path: "/home/owner/Projects" }],
    [{ path: "/home/owner/Projects" }, { path: "/home/owner/Projects" }],
    [{ path: "/home/owner/.ssh", mode: "read" }],
    [{ path: "relative/path" }],
  ];
  for (const roots of bad) {
    assert.equal(planMcpFsGrant({ roots }).ok, false, JSON.stringify(roots));
  }
});

test("a result with no readable summary shapes as an error, never an empty success", () => {
  for (const raw of [null, "", "not json", {}, { roots: [] }, { roots: [{ reads: 1 }] }]) {
    const shaped = shapeMcpFsResult(raw);
    assert.equal(shaped.status, "error", JSON.stringify(raw));
    assert.equal(shaped.output, null);
  }
  const ok = shapeMcpFsResult({ roots: [{ path: "/home/owner/Documents", reads: 3, writes: 0, denied: 1 }] });
  assert.equal(ok.status, "ok");
  assert.deepEqual(ok.output.roots[0], { path: "/home/owner/Documents", reads: 3, writes: 0, denied: 1 });
});

test("UNC network paths are refused in both spellings (UNC-SWEEP-1, 2026-12-08)", () => {
  for (const P of ["\\\\evilhost\\share\\", "//evilhost/share/"]) {
  assert.equal(planMcpFsGrant({ roots: [{ path: P + "Documents" }] }).decision, "deny");
  }
});

test("trailing dot/space path segments are refused (TRAILING-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner/Documents." }] }).decision, "deny");
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner /Documents" }] }).decision, "deny");
});

test("Windows reserved device names are refused (RESERVED-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner/NUL" }] }).decision, "deny");
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner/com9.txt" }] }).decision, "deny");
});

test("Windows reserved device names padded with spaces before the extension are refused (RESERVED-SPACE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner/com9 .txt" }] }).decision, "deny");
});
test("Windows console device names CONIN$/CONOUT$ are refused (RESERVED-CONSOLE-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner/CONIN$.txt" }] }).decision, "deny");
});
test("Windows-forbidden filename characters in a path segment are refused (INVALID-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/Users/owner/a*b.txt" }] }).decision, "deny");
});

test("NTFS alternate data stream paths are refused in any segment (ADS-SWEEP-2, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/owner/Documents:hidden" }] }).decision, "deny");
  assert.equal(planMcpFsGrant({ roots: [{ path: "/home/owner/Documents:hidden" }] }).decision, "deny");
});

test("paths carrying control characters are refused (CONTROL-CHARS-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "C:/owner/Docu\u0001ments" }] }).decision, "deny");
});

test("a path segment longer than 255 characters is refused (SEGMENT-LENGTH-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: `C:/owner/${"a".repeat(256)}` }] }).decision, "deny");
});

test("an expansion spelling in a path is refused (ENV-EXPANSION-SWEEP-1, 2026-12-08)", () => {
  assert.equal(planMcpFsGrant({ roots: [{ path: "~/owner/docs" }] }).decision, "deny");
  assert.equal(planMcpFsGrant({ roots: [{ path: "%APPDATA%\\x" }] }).decision, "deny");
});
