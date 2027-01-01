// Shared by the browser proofs of the full-screen views: serves the real app
// page, stands in for the native layer, and collects page errors.
// ATHENA_LLM=http://127.0.0.1:8099 sends her questions to a real llama.cpp
// server holding the app's own model, so wording can be proved for real.
import { createRequire } from "node:module";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const ui = fileURLToPath(new URL("../ui/", import.meta.url));
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".wasm": "application/wasm", ".ogg": "audio/ogg", ".bin": "application/octet-stream" };
// Tauri sends the policy with pages only, so a worker is not held to it.
const csp = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8")).app.security.csp;
const system = /"athena" => Ok\(\s*"([\s\S]*?)"\),/.exec(readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8"))[1].replace(/\\\n\s*/g, "");
const editor = /EDITOR_PROMPT: &str = "([\s\S]*?)";/.exec(readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8"))[1].replace(/\\\n\s*/g, "");
// ATHENA_SHARP=1 draws the 3D views with every pixel, as a strong graphics card
// does, however slow the machine that runs the proof is.
const sharp = process.env.ATHENA_SHARP === "1", served = (file, body) => sharp && file.endsWith("pace.mjs") ? String(body).replace("get sharpness() { return SHARPNESS[step]; }", "get sharpness() { return 1; }").replaceAll("return SHARPNESS[step];", "return 1;") : body;
export const llm = process.env.ATHENA_LLM;
export const DESKTOP = { viewport: { width: 1440, height: 860 } }, PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, userAgent: "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36" };

/** AXE=<axe.min.js> AXE_OUT=<file>: every picture a proof takes is a page in use, and each is looked at for screen readers and contrast too. */
async function heard(page, name) {
  try {
    await page.evaluate(readFileSync(process.env.AXE, "utf8"));
    const found = await page.evaluate(async () => (await axe.run([...document.querySelectorAll("dialog[open]")].at(-1) ?? document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] })).violations.flatMap(({ id, impact, nodes }) => nodes.slice(0, 4).map(node => `${impact} ${id}: ${node.target.join(" ")} ${(node.any[0]?.message ?? "").slice(0, 150)}`)));
    for (const line of found) appendFileSync(process.env.AXE_OUT ?? "/tmp/axe.txt", `${process.argv[1].split("/").at(-1)} ${name}: ${line}\n`);
  } catch (error) { console.error("axe:", String(error).slice(0, 200)); }
}
/** LOOK_SIZE=844x390 beside LOOK_OUT: the page is turned to that size for the look, a picture of it is kept as <name>-844x390, and the proof goes on as it was. */
async function sized(page, name, out) {
  const size = process.env.LOOK_SIZE; if (!size) return looked(page, name);
  const [width, height] = size.split("x").map(Number), was = page.viewportSize();
  await page.setViewportSize({ width, height }); await page.waitForTimeout(450);
  await page.screenshot({ path: join(out, `${name}-${size}.png`) }); await looked(page, `${name} ${size}`);
  await page.setViewportSize(was); await page.waitForTimeout(250);
}
/** LOOK_OUT=<file>: on every picture a proof takes, buttons that lie under something, words that run out of their button or are cut off, and letters under 11 px. */
async function looked(page, name) {
  try {
    const found = await page.evaluate(() => {
      const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body, out = [], called = node => `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""}.${[...node.classList].join(".")} "${(node.getAttribute("aria-label") || node.textContent).trim().replace(/\s+/g, " ").slice(0, 50)}"`;
      const held = node => { const box = node.getBoundingClientRect(), at = [box.left + box.width / 2, box.top + box.height / 2]; for (let up = node.parentElement; up; up = up.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(up).overflow)) { const room = up.getBoundingClientRect(); if (at[0] < room.left || at[0] > room.right || at[1] < room.top || at[1] > room.bottom) return null; } return at[0] > 0 && at[1] > 0 && at[0] < innerWidth && at[1] < innerHeight ? at : null; };
      for (const node of root.querySelectorAll("button,a[href],input,select,textarea,summary,[role=button]")) {
        if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || node.closest("[inert],.sr-only,svg")) continue;
        const at = held(node); if (!at || node.matches("input[type=file],input[type=range]")) continue; const top = document.elementFromPoint(...at);
        if (top && !node.contains(top) && !top.contains(node) && !node.labels?.[0]?.contains(top) && getComputedStyle(node).pointerEvents !== "none" && !node.disabled) out.push(`under: ${called(node)} lies under ${called(top)}`);
      }
      for (const node of root.querySelectorAll("*")) {
        const words = [...node.childNodes].filter(each => each.nodeType === 3 && each.data.trim()); if (!words.length || node.closest("svg,.sr-only,option,script,style") || !node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || !held(node)) continue;
        const look = getComputedStyle(node), box = node.getBoundingClientRect(); if (box.width < 5) continue; if (parseFloat(look.fontSize) < 11) out.push(`small: ${parseFloat(look.fontSize).toFixed(1)} px ${called(node)}`);
        if (/hidden|clip/.test(look.overflowX) && node.scrollWidth > node.clientWidth + 2) out.push(`cut: ${called(node)}`);
        const button = node.closest("button,a"), edge = button?.getBoundingClientRect(); if (edge) for (const word of words) { const range = document.createRange(); range.selectNodeContents(word); const is = range.getBoundingClientRect(); if (look.textOverflow !== "ellipsis" && (is.right > edge.right + 2 || is.left < edge.left - 2 || is.bottom > edge.bottom + 4)) out.push(`out: ${called(node)}`); }
      }
      // Words that lie over other words: a page that grew taller than its window, a card over a list.
      const lines = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node; node = walk.nextNode();) {
        const near = node.parentElement; if (!node.data.trim() || near.closest("svg,canvas,.sr-only,[aria-hidden=true],[inert],option,script,style") || !near.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || getComputedStyle(near).clipPath !== "none") continue;
        let left = 0, top = 0, right = innerWidth, bottom = innerHeight;
        for (let up = near; up && up !== document.documentElement; up = up.parentElement) { const look = getComputedStyle(up); if (/auto|scroll|hidden|clip/.test(look.overflowX + look.overflowY)) { const room = up.getBoundingClientRect(); left = Math.max(left, room.left); top = Math.max(top, room.top); right = Math.min(right, room.right); bottom = Math.min(bottom, room.bottom); } }
        const range = document.createRange(); range.selectNodeContents(node);
        for (const box of range.getClientRects()) { const line = { left: Math.max(left, box.left), top: Math.max(top, box.top), right: Math.min(right, box.right), bottom: Math.min(bottom, box.bottom), near, said: node.data.trim().replace(/\s+/g, " ").slice(0, 30) }; if (line.right - line.left > 4 && line.bottom - line.top > 6) lines.push(line); }
      }
      if (lines.length < 900) for (let i = 0; i < lines.length; i++) for (let k = i + 1; k < lines.length; k++) {
        const a = lines[i], b = lines[k]; if (a.near === b.near || a.near.contains(b.near) || b.near.contains(a.near)) continue;
        if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 4 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6) out.push(`over: "${a.said}" and "${b.said}" lie over each other`);
      }
      return [...new Set(out)].slice(0, 12);
    });
    for (const line of found) appendFileSync(process.env.LOOK_OUT, `${process.argv[1].split("/").at(-1)} ${name}: ${line}\n`);
  } catch (error) { console.error("look:", String(error).slice(0, 200)); }
}
/** One non-thinking answer with the app's own system prompt and limits. */
export async function realAnswer(messages, max = 768, edit = false) {
  const reply = await fetch(`${llm}/v1/chat/completions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: [{ role: "system", content: edit ? editor : system }, ...messages], max_tokens: max, temperature: edit ? .2 : .65, chat_template_kwargs: { enable_thinking: false } }) });
  return (await reply.json()).choices[0].message.content;
}
/**
 * @param {string} folder where captures go
 * @param {(command: string, args: object) => any} native answers every other native command
 * @param {(prompt: string) => string|object|Promise<string|object>} answer the
 *   stand-in model: words, or the whole reply when it calls a tool
 * @param {boolean} bars draws the scroll bars a computer has
 */
export async function launch(folder, { native = () => { throw new Error("Not in this stand-in"); }, answer = () => "Understood.", args = [], bars = false } = {}) {
  const out = resolve(folder); mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args, ignoreDefaultArgs: bars ? ["--hide-scrollbars"] : [] });
  const open = async (options = DESKTOP, { init, storage = {}, permissions = [], status = {} } = {}) => {
    const context = await browser.newContext({ acceptDownloads: true, permissions, ...options });
    await context.route("**/*", async route => {
      const path = decodeURIComponent(new URL(route.request().url()).pathname);
      try { const file = path === "/" ? "index.html" : path; await route.fulfill({ body: served(file, await readFile(join(ui, file))), headers: { "content-type": TYPES[extname(file)] ?? "application/octet-stream", ...(file.endsWith(".html") && { "content-security-policy": csp }) } }); }
      catch { await route.fulfill({ status: 404, body: "" }); }
    });
    const page = await context.newPage(), errors = [], calls = [];
    page.setDefaultTimeout(llm ? 900_000 : 15_000);
    page.on("pageerror", error => errors.push(String(error)));
    page.on("console", line => { if (/Content Security Policy/.test(line.text())) errors.push(line.text()); });
    await page.exposeFunction("athenaNative", async (command, args) => {
      calls.push([command, args]);
      try {
        if (/^qwen_chat/.test(command)) { const said = llm ? await realAnswer(args.request.messages, 768, args.request.edit) : await answer(args.request.messages.at(-1).content, args.request); return { ok: typeof said === "object" ? said : { content: said } }; }
        return { ok: await native(command, args) ?? null };
      } catch (error) { return { error: String(error?.message ?? error) }; }
    });
    await page.addInitScript(([storage, extra]) => {
      for (const [key, value] of Object.entries(storage)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
      const status = { platform: /Android/.test(navigator.userAgent) ? "android" : "windows", model: "Qwen3.5-4B", state: "ready", local_only: true, context_tokens: 8192, ...extra };
      globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
        if (command === "qwen_status" || command === "start_qwen") return status;
        const got = await globalThis.athenaNative(command, JSON.parse(JSON.stringify(args ?? {})));
        if (got.error) throw got.error;
        return got.ok;
      } } };
    }, [storage, status]);
    if (init) await page.addInitScript(init);
    await page.goto("http://localhost/"); await page.waitForTimeout(1200);
    // Her instant answers are read after the home screen (FAST-START-1). On a busy machine a proof would ask before that.
    await page.evaluate(() => import(new URL("quick-answers.mjs", location.href).href).then(() => {}, () => {}));
    return { context, page, errors, calls, shot: async name => { const picture = await page.screenshot({ path: join(out, `${name}.png`) }); if (process.env.AXE) await heard(page, name); if (process.env.LOOK_OUT) await sized(page, name, out); return picture; },
      say: async words => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); },
      lastReply: () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? "") };
  };
  return { open, out, close: () => browser.close() };
}
/** Class names of anything wider than its box. */
export const tooWide = (page, selector) => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(node => node.checkVisibility() && node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1).map(node => node.className || node.id), selector);
