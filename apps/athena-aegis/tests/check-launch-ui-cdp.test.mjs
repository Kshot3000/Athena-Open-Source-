// P4 contract tests for the codified CDP launch-UI probe's pure logic.
// Importing the script must never launch a browser; the two spawned cases
// are the harness failures that must exit nonzero before any launch.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  SIZES, geometryVerdict, missingLayoutFiles, parseArgs,
  referencedLocalFiles, resolveBrowser, splitPathList, summarize,
} from "../scripts/check-launch-ui-cdp.mjs";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "scripts", "check-launch-ui-cdp.mjs");
const clean = (width, height, extra = {}) => ({
  stars: 6, mic: true, obscured: [], offscreen: [], docScrollW: width,
  innerW: width, innerH: height, scrollY: 0, ...extra,
});

test("P4-01 the eight recorded sizes are the contract", () => {
  assert.deepEqual(SIZES, [[320, 568], [360, 740], [390, 844], [412, 915],
    [740, 360], [768, 1024], [850, 610], [1440, 900]]);
});

test("P4-02 height >= 560 fails on obscured, offscreen, overflow, star count", () => {
  assert.equal(geometryVerdict(390, 844, clean(390, 844)).status, "pass");
  for (const extra of [{ obscured: ["mic-motion hit=DIV"] }, { offscreen: ["Tools"] },
    { docScrollW: 391 }, { stars: 5 }, { mic: false }, { innerW: 389 }]) {
    const verdict = geometryVerdict(390, 844, clean(390, 844, extra));
    assert.equal(verdict.status, "fail", JSON.stringify(extra));
    assert.ok(verdict.problems.length);
  }
});

test("P4-03 740x360 mic coverage is a known limit, never a pass", () => {
  const verdict = geometryVerdict(740, 360, clean(740, 360, { obscured: ["mic-motion hit=BUTTON#send-button"] }));
  assert.equal(verdict.status, "known-limit");
});

test("P4-03 a resolved or widened known limit fails by name", () => {
  const resolved = geometryVerdict(740, 360, clean(740, 360));
  assert.equal(resolved.status, "fail");
  assert.match(resolved.problems.join(" "), /known-limit-resolved/);
  const widened = geometryVerdict(740, 360,
    clean(740, 360, { obscured: ["mic-motion hit=BUTTON", "Tools hit=DIV"] }));
  assert.equal(widened.status, "fail");
  assert.match(widened.problems.join(" "), /beyond known limit/);
  assert.equal(geometryVerdict(740, 360, clean(740, 360, { mic: false, obscured: ["mic-motion hit=BUTTON"] })).status, "fail");
  assert.equal(geometryVerdict(740, 360, clean(740, 360, { docScrollW: 741, obscured: ["mic-motion hit=BUTTON"] })).status, "fail");
});

test("counts derive from records; harness outranks app failure", () => {
  assert.deepEqual(summarize([{ status: "pass" }, { status: "known-limit" }]),
    { counts: { pass: 1, fail: 0, "known-limit": 1, harness: 0 }, total: 2, exitCode: 0 });
  assert.equal(summarize([{ status: "fail" }]).exitCode, 1);
  assert.equal(summarize([{ status: "fail" }, { status: "harness" }]).exitCode, 2);
});

test("P4-10 explicit missing browser is never silently replaced", () => {
  const found = resolveBrowser({ explicit: "/nope/chrome", env: { PATH: "/usr/bin" }, exists: p => p === "/usr/bin/chromium" });
  assert.equal(found.path, null);
  assert.match(found.reason, /browser-missing: \/nope\/chrome/);
  assert.equal(resolveBrowser({ env: { CHROMIUM_PATH: "/opt/chrome" }, exists: () => true }).path, "/opt/chrome");
  // join() uses "\" on Windows; compare separator-normalized paths.
  const norm = p => p.replace(/\\/g, "/");
  assert.equal(resolveBrowser({ env: { PATH: "/usr/bin" }, exists: p => norm(p) === "/usr/bin/chromium" }).source, "PATH");
  const cache = resolveBrowser({
    env: { PATH: "" }, home: "/home/x",
    exists: p => norm(p).endsWith("chrome-headless-shell-linux64/chrome-headless-shell"),
    list: () => ["linux-1"],
  });
  assert.equal(cache.source, "puppeteer-cache");
  assert.equal(resolveBrowser({ env: { PATH: "" }, exists: () => false, list: () => { throw new Error("none"); } }).path, null);
});

test("P4-10 Windows-shaped PATH keeps drive-letter entries intact", () => {
  // Regression: splitting PATH on /[:;]/ turned "C:\\Windows;C:\\Tools"
  // into ["C", "\\Windows", "C", "\\Tools"], so a browser at
  // "C:\\Tools\\chrome" could never be found on a real Windows machine.
  // The test must pass on POSIX CI too, so the splitter cannot rely on
  // path.delimiter alone (":" on Linux).
  assert.deepEqual(splitPathList("C:\\Windows;C:\\Tools"), ["C:\\Windows", "C:\\Tools"]);
  assert.deepEqual(splitPathList("C:/Windows;C:/Tools"), ["C:/Windows", "C:/Tools"]);
  assert.deepEqual(splitPathList("/usr/bin:/bin"), ["/usr/bin", "/bin"]);
  assert.deepEqual(splitPathList(""), []);
  assert.deepEqual(splitPathList(undefined), []);
  const norm = p => p.replace(/\\/g, "/");
  const found = resolveBrowser({
    env: { PATH: "C:\\Windows;C:\\Tools" },
    exists: p => norm(p) === "C:/Tools/chrome",
  });
  assert.deepEqual({ path: norm(found.path), source: found.source }, { path: "C:/Tools/chrome", source: "PATH" });
});

test("P4-10 layout check names missing referenced files, skips externals", () => {
  const html = '<script src="./app.js"></script><img src="./assets/a.webp?v=1">' +
    '<a href="https://example.com/x">x</a><a href="#top">t</a>';
  assert.deepEqual(referencedLocalFiles(html), ["app.js", "assets/a.webp"]);
  assert.deepEqual(missingLayoutFiles("/ui", p => !p.endsWith("a.webp"), () => html), ["assets/a.webp"]);
  assert.deepEqual(missingLayoutFiles("/ui", () => false), ["index.html"]);
});

test("arguments parse strictly", () => {
  assert.deepEqual(parseArgs(["--self-test-broken", "--browser=/b", "--ui=/u"]),
    { broken: true, keepTemp: false, browser: "/b", ui: "/u" });
  assert.throws(() => parseArgs(["--skip-everything"]), /unknown argument/);
});

test("P4-10 spawned: missing browser and missing page exit 2, named", () => {
  const browser = spawnSync(process.execPath, [script, "--browser=/nonexistent/chromium"], { encoding: "utf8" });
  assert.equal(browser.status, 2);
  assert.match(browser.stdout, /HARNESS P4-10 .*browser-missing/);
  const page = spawnSync(process.execPath,
    [script, `--browser=${process.execPath}`, "--ui=/nonexistent/ui"], { encoding: "utf8" });
  assert.equal(page.status, 2);
  assert.match(page.stdout, /HARNESS P4-10 .*index\.html/);
});
