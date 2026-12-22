// Codified headless CDP launch-UI probe (P4): the Playwright-free twin of
// check-launch-ui.py for environments where Playwright is not installed.
//
//   node scripts/check-launch-ui-cdp.mjs [--browser=<path>] [--ui=<dir>]
//                                        [--self-test-broken] [--keep-temp]
//
// No new dependencies: Node's built-in WebSocket/fetch drive Chromium over
// the DevTools protocol. The ui/ tree is copied whole (data and assets
// included, readable permissions) into a unique directory under the user
// cache -- off any small shared tmpfs, and readable by a sandboxed renderer
// that cannot read restrictive checkout modes -- and loaded over file://,
// which local-network-access checks allow where loopback navigation is
// blocked. Every size and check is named with its own verdict; a known
// limit is reported as a known limit, never counted as a pass.
//
// Exit codes: 0 = every check passed (known limits listed separately),
// 1 = an app check failed, 2 = harness failure (missing browser/page,
// incomplete layout, unsettled navigation) -- never a pass or silent skip.
//
// This is browser-preview evidence only. It does not prove native Android
// or Windows behavior, model readiness, keyboard-open layout, thermals,
// Kokoro audio, or device quality.
import { spawn } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SIZES = [
  [320, 568], [360, 740], [390, 844], [412, 915],
  [740, 360], [768, 1024], [850, 610], [1440, 900],
];
// Recorded 2026-12-15: at 740x360 the mic control's centre hit point is
// covered. Asserted as a known limit; if a design fix removes it, this
// expectation -- and only this one -- must flip, so a resolved limit fails
// loudly instead of silently joining the green total.
export const KNOWN_LIMIT = { width: 740, height: 360, control: "mic-motion" };
export const DRAWER_MAX_WIDTH = 820; // ui/app.js mobileLayout matchMedia
export const STORE_KEY = "athena.conversations.v1";
export const KEEP_KEY = "athena.keepConversations";
export const NEWER_STORE = '{"v":99}';

export function parseArgs(argv) {
  const args = { broken: false, keepTemp: false, browser: null, ui: null };
  for (const arg of argv) {
    if (arg === "--self-test-broken") args.broken = true;
    else if (arg === "--keep-temp") args.keepTemp = true;
    else if (arg.startsWith("--browser=")) args.browser = arg.slice(10);
    else if (arg.startsWith("--ui=")) args.ui = arg.slice(5);
    else throw new Error(`unknown argument: ${arg}`);
  }
  return args;
}

// Split a PATH value on both platform separators, preserving Windows
// drive-letter colons. Splitting on /[:;]/ alone shattered "C:\Tools"
// into "C" and "\Tools", so a PATH lookup could never succeed on a real
// Windows machine; path.delimiter alone cannot be used either, because
// this must also be exercised by POSIX CI with a Windows-shaped PATH.
// A colon is a separator unless it is a drive-letter colon: a single
// letter at the start of an entry, followed by "\" or "/".
export function splitPathList(value) {
  const parts = [];
  for (const semi of String(value || "").split(";")) {
    let entryStart = 0;
    for (let i = 0; i < semi.length; i++) {
      if (semi[i] !== ":") continue;
      const isDrive = i - 1 === entryStart && /^[A-Za-z]$/.test(semi[i - 1]) && /^[\\/]$/.test(semi[i + 1] || "");
      if (!isDrive) {
        parts.push(semi.slice(entryStart, i));
        entryStart = i + 1;
      }
    }
    parts.push(semi.slice(entryStart));
  }
  return parts.filter(Boolean);
}

// Explicit --browser / CHROMIUM_PATH / CHROME_PATH wins and is never
// silently replaced; otherwise PATH, then a Puppeteer browser cache.
export function resolveBrowser({ explicit, env = process.env, home = homedir(), exists = existsSync, list = readdirSync } = {}) {
  const named = explicit || env.CHROMIUM_PATH || env.CHROME_PATH;
  if (named) return exists(named) ? { path: named, source: "explicit" } : { path: null, reason: `browser-missing: ${named}` };
  for (const name of ["chrome-headless-shell", "chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "chrome"]) {
    // PATH is ";"-separated on Windows and ":"-separated on POSIX;
    // splitPathList handles both and preserves drive-letter colons.
    for (const dir of splitPathList(env.PATH)) {
      if (exists(join(dir, name))) return { path: join(dir, name), source: "PATH" };
    }
  }
  const cache = join(home, ".cache", "puppeteer");
  const layouts = [
    ["chrome-headless-shell", "chrome-headless-shell-linux64", "chrome-headless-shell"],
    ["chrome", "chrome-linux64", "chrome"],
  ];
  for (const [kind, sub, bin] of layouts) {
    let versions = [];
    try { versions = list(join(cache, kind)).sort().reverse(); } catch { /* no cache */ }
    for (const version of versions) {
      const candidate = join(cache, kind, version, sub, bin);
      if (exists(candidate)) return { path: candidate, source: "puppeteer-cache" };
    }
  }
  return { path: null, reason: "browser-missing: no --browser/CHROMIUM_PATH, PATH, or Puppeteer-cache Chromium" };
}

// Local files index.html references (src/href, query stripped); a copied
// tree missing any of them is a harness failure, not an app defect.
export function referencedLocalFiles(html) {
  const files = new Set();
  for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    const ref = match[1].split(/[?#]/)[0];
    if (ref && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) files.add(ref.replace(/^\.\//, ""));
  }
  return [...files].sort();
}

export function missingLayoutFiles(uiDir, exists = existsSync, read = readFileSync) {
  const index = join(uiDir, "index.html");
  if (!exists(index)) return ["index.html"];
  return referencedLocalFiles(read(index, "utf8")).filter(ref => !exists(join(uiDir, ref)));
}

// Verdict for one size's geometry. Hit point = control centre, as in the
// Playwright original. Height >= 560 must be fully on-screen/unobscured
// with no horizontal overflow; the one recorded short-window coverage is
// a known limit, and its disappearance (or any other short-window change)
// fails by name so the expectation gets updated deliberately.
export function geometryVerdict(width, height, geo) {
  const problems = [];
  if (geo.stars !== 6) problems.push(`stars=${geo.stars} (expected 6)`);
  if (!geo.mic) problems.push("mic-motion missing");
  if (geo.docScrollW > geo.innerW) problems.push(`h-overflow docScrollW=${geo.docScrollW} > innerW=${geo.innerW}`);
  if (geo.innerW !== width || geo.innerH !== height) problems.push(`viewport=${geo.innerW}x${geo.innerH} (expected ${width}x${height})`);
  const known = width === KNOWN_LIMIT.width && height === KNOWN_LIMIT.height;
  if (height >= 560) {
    if (geo.obscured.length) problems.push(`obscured=[${geo.obscured.join(", ")}]`);
    if (geo.offscreen.length) problems.push(`offscreen=[${geo.offscreen.join(", ")}]`);
    return problems.length ? { status: "fail", problems } : { status: "pass", problems };
  }
  if (!known) return { status: "fail", problems: [...problems, `unrecorded short size ${width}x${height}`] };
  const micObscured = geo.obscured.some(name => name.startsWith(KNOWN_LIMIT.control));
  const others = geo.obscured.filter(name => !name.startsWith(KNOWN_LIMIT.control));
  if (others.length) problems.push(`obscured beyond known limit=[${others.join(", ")}]`);
  if (geo.offscreen.length) problems.push(`offscreen=[${geo.offscreen.join(", ")}]`);
  if (!micObscured) problems.push("known-limit-resolved: mic-motion centre is no longer covered at 740x360; flip the P4-03 expectation deliberately");
  return problems.length ? { status: "fail", problems } : { status: "known-limit", problems };
}

export function summarize(records) {
  const counts = { pass: 0, fail: 0, "known-limit": 0, harness: 0 };
  for (const record of records) counts[record.status] += 1;
  const exitCode = counts.harness ? 2 : counts.fail ? 1 : 0;
  return { counts, total: records.length, exitCode };
}

const sleep = ms => new Promise(done => setTimeout(done, ms));

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve: ok, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`));
        else ok(message.result);
      } else if (message.method) {
        for (const listener of this.listeners.get(message.method) || []) listener(message.params);
      }
    });
  }
  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((ok, reject) => {
      socket.addEventListener("open", ok, { once: true });
      socket.addEventListener("error", () => reject(new Error(`CDP socket failed: ${url}`)), { once: true });
    });
    return new Cdp(socket);
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((ok, reject) => {
      this.pending.set(id, { resolve: ok, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  on(method, listener) {
    this.listeners.set(method, [...(this.listeners.get(method) || []), listener]);
  }
  async evaluate(expression) {
    const { result, exceptionDetails } = await this.send("Runtime.evaluate", {
      expression, awaitPromise: true, returnByValue: true,
    });
    if (exceptionDetails) throw new Error(`evaluate failed: ${exceptionDetails.exception?.description || exceptionDetails.text}`);
    return result.value;
  }
}

function makeReadable(dir) {
  chmodSync(dir, 0o755);
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) makeReadable(path);
    else chmodSync(path, 0o644);
  }
}

async function waitFor(label, probe, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await probe();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(label);
    await sleep(100);
  }
}

const GEOMETRY = `(() => {
  const controls = [...document.querySelectorAll('.star-shortcut'), document.getElementById('mic-motion')].filter(Boolean);
  const obscured = [], offscreen = [];
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    const name = el.id || el.title || el.className;
    if (!r.width || !r.height || x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) { offscreen.push(name); continue; }
    const hit = document.elementFromPoint(x, y);
    if (!hit || !el.contains(hit)) obscured.push(name + ' hit=' + (hit ? hit.tagName + (hit.id ? '#' + hit.id : '') : 'null'));
  }
  return { stars: document.querySelectorAll('.star-shortcut').length, mic: Boolean(document.getElementById('mic-motion')), obscured, offscreen,
    docScrollW: document.documentElement.scrollWidth, innerW: innerWidth, innerH: innerHeight,
    scrollY: window.scrollY };
})()`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const records = [];
  const record = (name, status, detail) => {
    records.push({ name, status });
    console.log(`${status.toUpperCase()} ${name}${detail ? ` ${detail}` : ""}`);
  };
  console.log("Athena launch UI CDP probe — browser preview only; no native/device/Windows/keyboard-open claim");
  const uiDir = args.ui ? resolve(args.ui) : join(dirname(fileURLToPath(import.meta.url)), "..", "ui");
  const browser = resolveBrowser({ explicit: args.browser });
  if (!browser.path) {
    record("P4-10 harness", "harness", browser.reason);
    return finish(records);
  }
  const missing = missingLayoutFiles(uiDir);
  if (missing.length) {
    record("P4-10 harness", "harness", `page/layout missing under ${uiDir}: ${missing.join(", ")}`);
    return finish(records);
  }
  console.log(`browser=${browser.path} (${browser.source}) ui=${uiDir}${args.broken ? " BROKEN-FIXTURE" : ""}`);

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const work = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "athena-cdp-probe", `${stamp}-${process.pid}`);
  const copiedUi = join(work, "ui");
  mkdirSync(work, { recursive: true });
  cpSync(uiDir, copiedUi, { recursive: true });
  makeReadable(work);
  const copiedMissing = missingLayoutFiles(copiedUi);
  if (copiedMissing.length) {
    record("P4-10 harness", "harness", `incomplete copied layout: ${copiedMissing.join(", ")}`);
    if (!args.keepTemp) rmSync(work, { recursive: true, force: true });
    return finish(records);
  }
  const pageUrl = pathToFileURL(join(copiedUi, "index.html")).href;
  const chrome = spawn(browser.path, [
    "--headless", "--disable-gpu", "--no-sandbox", "--allow-file-access-from-files",
    "--force-prefers-reduced-motion", "--remote-debugging-port=0",
    `--user-data-dir=${join(work, "profile")}`, pageUrl,
  ], { env: { ...process.env, TMPDIR: work }, stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  chrome.stderr.on("data", chunk => { stderr += chunk; });
  const exceptions = [];
  let phase = "launch";
  try {
    const port = await waitFor("browser did not announce a DevTools port", () =>
      Number(stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//)?.[1]) || null);
    // Pick the page target by URL prefix: omnibox popups also report "page".
    const target = await waitFor("app page target never appeared", async () => {
      const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      return targets.find(t => t.type === "page" && t.url.startsWith(pageUrl)) || null;
    });
    const cdp = await Cdp.connect(target.webSocketDebuggerUrl);
    cdp.on("Runtime.exceptionThrown", ({ exceptionDetails }) =>
      exceptions.push(`${phase}: ${exceptionDetails.exception?.description?.split("\n")[0] || exceptionDetails.text}`));
    await cdp.send("Runtime.enable");
    await cdp.send("Page.enable");

    const settle = async label => {
      await waitFor(`unsettled navigation (${label}): readyState`, async () =>
        (await cdp.evaluate("document.readyState")) === "complete" || null);
      await cdp.evaluate("document.fonts.ready.then(() => true)");
      await waitFor(`unsettled navigation (${label}): star shortcuts`, async () =>
        (await cdp.evaluate("document.querySelectorAll('.star-shortcut').length")) > 0 || null);
      // Two frames so layout/scroll are the settled ones geometry judges.
      await cdp.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))");
    };
    const load = async (width, height, label) => {
      phase = label;
      await cdp.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await cdp.send("Page.navigate", { url: pageUrl });
      await settle(label);
      if (args.broken) {
        // P4-09 fixture: cover every control centre at every size.
        await cdp.evaluate(`(() => { const d = document.createElement('div'); d.id = 'cdp-broken-fixture';
          d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:transparent';
          document.body.append(d); return true; })()`);
      }
    };

    for (const [width, height] of SIZES) {
      const label = `${width}x${height}`;
      await load(width, height, label);
      const geo = await cdp.evaluate(GEOMETRY);
      const verdict = geometryVerdict(width, height, geo);
      const check = height >= 560 ? "P4-01/P4-02" : "P4-01/P4-03";
      record(`${check} ${label}`, verdict.status,
        `${JSON.stringify(geo)}${verdict.problems.length ? ` problems: ${verdict.problems.join("; ")}` : ""}` +
        (verdict.status === "known-limit" ? " (recorded 740x360 mic-centre coverage; not a pass)" : ""));
      if (width <= DRAWER_MAX_WIDTH) {
        const opened = await cdp.evaluate(`(() => { document.getElementById('mobile-menu').click();
          return { focus: document.activeElement.id, scrollTop: document.getElementById('workspace-menu').scrollTop,
            label: document.getElementById('mobile-menu').getAttribute('aria-label'),
            open: document.body.classList.contains('menu-open') }; })()`);
        record(`P4-04 drawer ${label}`,
          opened.focus === "nav-all-objects" && opened.scrollTop === 0 && opened.label === "Close workspace menu" && opened.open ? "pass" : "fail",
          JSON.stringify(opened));
        await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
        await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
        const closed = await cdp.evaluate(`({ focus: document.activeElement.id,
          open: document.body.classList.contains('menu-open'),
          label: document.getElementById('mobile-menu').getAttribute('aria-label') })`);
        record(`P4-05 escape ${label}`,
          closed.focus === "mobile-menu" && !closed.open && closed.label === "Open workspace menu" ? "pass" : "fail",
          JSON.stringify(closed));
      } else {
        console.log(`N/A P4-04/P4-05 drawer ${label} (width > ${DRAWER_MAX_WIDTH}px mobile layout)`);
      }
    }

    // Offline browser preview: no native model, so ordinary Ask must stay
    // disabled while local memory/reminder commands run and clear.
    await load(390, 844, "offline-ask");
    const type = text => cdp.evaluate(`(() => { const p = document.getElementById('prompt');
      p.value = ${JSON.stringify(text)}; p.dispatchEvent(new Event('input', { bubbles: true }));
      return document.getElementById('send-button').disabled; })()`);
    const runCommand = async text => {
      const disabled = await type(text);
      if (!disabled) await cdp.evaluate("document.getElementById('send-button').click()");
      await sleep(300);
      return { enabled: !disabled, promptAfter: await cdp.evaluate("document.getElementById('prompt').value") };
    };
    const ordinaryDisabled = await type("Ordinary chat");
    const memory = await runCommand("Remember that I prefer short updates.");
    const reminder = await runCommand("Remind me in 20 minutes to review the checklist.");
    const messages = await cdp.evaluate("document.querySelectorAll('#messages .message').length");
    const offline = { ordinaryDisabled, memory, reminder, messages };
    record("P4-06 offline-ask",
      ordinaryDisabled && memory.enabled && memory.promptAfter === "" &&
      reminder.enabled && reminder.promptAfter === "" && messages === 4 ? "pass" : "fail",
      JSON.stringify(offline));

    phase = "v99-protection";
    await cdp.evaluate(`(() => { localStorage.setItem(${JSON.stringify(KEEP_KEY)}, 'on');
      localStorage.setItem(${JSON.stringify(STORE_KEY)}, ${JSON.stringify(NEWER_STORE)}); return true; })()`);
    await cdp.send("Page.navigate", { url: pageUrl });
    await settle("v99-protection");
    const store = await cdp.evaluate(`(() => { window.dispatchEvent(new Event('pagehide'));
      return localStorage.getItem(${JSON.stringify(STORE_KEY)}); })()`);
    record("P4-07 v99-protection", store === NEWER_STORE ? "pass" : "fail",
      `store=${JSON.stringify(store)} (expected byte-for-byte ${JSON.stringify(NEWER_STORE)})`);

    record("P4-08 page-exceptions", exceptions.length ? "fail" : "pass",
      exceptions.length ? exceptions.join(" | ") : "[] (explicitly empty)");
  } catch (error) {
    record("P4-10 harness", "harness", `${phase}: ${error.message}`);
  } finally {
    chrome.kill("SIGKILL");
    if (!args.keepTemp) rmSync(work, { recursive: true, force: true });
    else console.log(`kept temp: ${work}`);
  }
  return finish(records);
}

function finish(records) {
  const { counts, total, exitCode } = summarize(records);
  console.log(`counts (derived): ${total} records, ${counts.pass} pass, ${counts.fail} fail, ` +
    `${counts["known-limit"]} known-limit, ${counts.harness} harness-failure`);
  console.log(`exit reason: ${exitCode === 0 ? "all checks passed (known limits separate)" : exitCode === 1 ? "app check failure" : "harness failure"}`);
  process.exitCode = exitCode;
  return exitCode;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`HARNESS P4-10 ${error.message}`); process.exitCode = 2; });
}
