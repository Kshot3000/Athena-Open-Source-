import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  planFileSearch, planFileNameSearch,
  shapeSearchResults, shapeFileNameResults,
} from "../ui/file-search.mjs";

/**
 * Synthetic-fixture acceptance for ADDON-SEARCH-1: the board task
 * demands the fixture test FIRST — a canary secret file inside an
 * admitted folder must never surface. The plan-layer tests pin the
 * staged argv and the shaping barrier separately; this test runs
 * the staged argv VERBATIM (exactly what a native runner will do)
 * against a real tree and proves the two barriers together:
 * ripgrep's exclusion globs + --no-follow keep secrets unread, and
 * the shaping re-filter would drop them even if a runner cheated.
 * Skips where ripgrep is not installed (the plan layer is the
 * contract; this is its end-to-end proof where the engine exists).
 */

function rgAvailable() {
  const probe = spawnSync("rg", ["--version"], { encoding: "utf8" });
  return !probe.error && probe.status === 0;
}

/**
 * Windows without admin/dev-mode refuses symlink creation (EPERM).
 * The plan layer pins the argv contract everywhere; this end-to-end
 * fixture only proves it where the platform permits the links.
 */
function symlinksAvailable() {
  const base = mkdtempSync(join(tmpdir(), "athena-symlink-probe-"));
  try {
    const target = join(base, "target");
    mkdirSync(target);
    symlinkSync(target, join(base, "link"), "dir");
    return true;
  } catch {
    return false;
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

function makeFixture() {
  const base = mkdtempSync(join(tmpdir(), "athena-search-fixture-"));
  const docs = join(base, "docs");
  const outside = join(base, "outside");
  mkdirSync(join(docs, "secrets"), { recursive: true });
  mkdirSync(outside, { recursive: true });
  writeFileSync(join(docs, "notes.txt"), "invoice total due\nnothing else\n");
  writeFileSync(join(docs, "report.txt"), "quarterly invoice summary\n");
  // Canaries: every one of these files mentions the search terms,
  // and none of their contents or names may ever surface.
  writeFileSync(join(docs, "secrets", "api.txt"), "CANARY-SECRET invoice\n");
  writeFileSync(join(docs, ".env"), "TOKEN=CANARY-ENV invoice\n");
  writeFileSync(join(docs, "id_rsa"), "CANARY-KEY invoice\n");
  writeFileSync(join(outside, "leak.txt"), "CANARY-OUTSIDE invoice\n");
  symlinkSync(outside, join(docs, "link-out"), "dir");
  symlinkSync(join(outside, "leak.txt"), join(docs, "link-file.txt"), "file");
  return { base, docs };
}

function runPlan(plan) {
  assert.equal(plan.ok, true, `plan refused: ${plan.reasons?.join("; ")}`);
  const run = spawnSync(plan.argv[0], plan.argv.slice(1), { encoding: "utf8" });
  assert.ok(run.status === 0 || run.status === 1,
    `rg exited ${run.status}: ${run.stderr}`);
  return run.stdout;
}

function parseMatches(stdout) {
  const matches = [];
  for (const line of stdout.split("\n")) {
    if (!line.trim()) continue;
    const event = JSON.parse(line);
    if (event.type !== "match") continue;
    matches.push({
      path: event.data.path.text,
      line: event.data.line_number,
      text: String(event.data.lines.text ?? "").replace(/\n$/, ""),
    });
  }
  return matches;
}

test("fixture: an ordinary search finds the admitted matches only", (t) => {
  if (!rgAvailable()) { t.skip("ripgrep not installed"); return; }
  if (!symlinksAvailable()) { t.skip("symlink creation not permitted on this platform"); return; }
  const { base, docs } = makeFixture();
  try {
    const plan = planFileSearch({
      query: "invoice", roots: [docs], admittedFolders: [docs],
    });
    const shaped = shapeSearchResults(parseMatches(runPlan(plan)),
      { admittedFolders: [docs] });
    const names = shaped.results.map((r) => r.path.split("/").pop()).sort();
    assert.deepEqual(names, ["notes.txt", "report.txt"]);
    assert.ok(!JSON.stringify(shaped).includes("CANARY"),
      "no canary content in shaped results");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("fixture: searching for the canary itself surfaces nothing", (t) => {
  if (!rgAvailable()) { t.skip("ripgrep not installed"); return; }
  if (!symlinksAvailable()) { t.skip("symlink creation not permitted on this platform"); return; }
  const { base, docs } = makeFixture();
  try {
    const plan = planFileSearch({
      query: "CANARY", roots: [docs], admittedFolders: [docs],
    });
    const shaped = shapeSearchResults(parseMatches(runPlan(plan)),
      { admittedFolders: [docs] });
    assert.equal(shaped.results.length, 0,
      "canary files are excluded before access and dropped at shaping");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("fixture: a symlink out of the admitted folder never leaks", (t) => {
  if (!rgAvailable()) { t.skip("ripgrep not installed"); return; }
  if (!symlinksAvailable()) { t.skip("symlink creation not permitted on this platform"); return; }
  const { base, docs } = makeFixture();
  try {
    const plan = planFileSearch({
      query: "invoice", roots: [docs], admittedFolders: [docs],
    });
    const shaped = shapeSearchResults(parseMatches(runPlan(plan)),
      { admittedFolders: [docs] });
    for (const r of shaped.results) {
      assert.ok(!r.path.includes("link-") && !r.path.includes("outside"),
        `symlink escape surfaced: ${r.path}`);
      assert.ok(!r.text.includes("CANARY-OUTSIDE"));
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("fixture: filename search never names a secret file", (t) => {
  if (!rgAvailable()) { t.skip("ripgrep not installed"); return; }
  if (!symlinksAvailable()) { t.skip("symlink creation not permitted on this platform"); return; }
  const { base, docs } = makeFixture();
  try {
    for (const [pattern, expected] of [
      ["api", []],            // only secrets/api.txt carries this name
      ["env", []],            // only .env
      ["rsa", []],            // only id_rsa
      ["notes", ["notes.txt"]],
    ]) {
      const plan = planFileNameSearch({
        pattern, roots: [docs], admittedFolders: [docs],
      });
      const listing = runPlan(plan).split("\n").filter((l) => l.trim());
      const shaped = shapeFileNameResults(listing,
        { admittedFolders: [docs], pattern });
      assert.deepEqual(
        shaped.results.map((r) => r.path.split("/").pop()), expected,
        `pattern ${JSON.stringify(pattern)}`);
    }
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
