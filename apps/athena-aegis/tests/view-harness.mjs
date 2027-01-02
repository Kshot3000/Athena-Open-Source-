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

/** LARGE-TEXT-1. TEXT=130: a phone whose own text size is set to 130 percent. With LOOK_TEXT=<file>, any proof also writes down
 * for every picture it takes which words reach over the edge of their button or are torn apart. */
/** Words that reach over the edge of their button, and words that are torn apart. */
export const torn = page => page.evaluate(() => {
  const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body, found = new Set(), lines = []; const walk = document.createTreeWalker(root, 4), range = document.createRange();
  for (let node; (node = walk.nextNode());) {
    const parent = node.parentElement; if (!node.data.trim() || parent.closest(".sr-only,svg,option,script,style,[aria-hidden=true],[contenteditable],.pass-word") || !parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if ([parent, parent.parentElement, parent.parentElement?.parentElement].some(each => each?.getBoundingClientRect().width <= 1)) continue; // Only for a screen reader, such as the words of the arrow that leads back.
    const button = parent.closest("button,label,[role=button]"), box = button?.getBoundingClientRect();
    for (const { 0: word, index } of node.data.matchAll(/\p{L}[\p{L}\p{N}'’]+/gu)) {
      range.setStart(node, index); range.setEnd(node, index + word.length); const all = [...range.getClientRects()].filter(each => each.width > 0); if (!all.length) continue;
      if (getComputedStyle(parent).position !== "absolute") lines.push([parent, word, all[0]]);
      if (Math.max(...all.map(each => each.top)) - Math.min(...all.map(each => each.top)) > all[0].height / 2 && !/\u00ad/.test(node.data) && getComputedStyle(parent).hyphens !== "auto") found.add(`torn: ${word} in "${node.data.trim().slice(0, 30)}"`);
      if (box && box.width > 1 && (Math.max(...all.map(each => each.right)) > box.right + 1 || Math.min(...all.map(each => each.left)) < box.left - 1) && getComputedStyle(parent).textOverflow !== "ellipsis") found.add(`over the edge: ${word} of "${button.textContent.trim().slice(0, 30)}"`);
    }
    // Cut off with three dots, or by an edge: said once for each line of words.
    if (parent.clientWidth > 8 && parent.scrollWidth > parent.clientWidth + 2 && /hidden|clip/.test(getComputedStyle(parent).overflowX)) found.add(`cut off: "${node.data.trim().slice(0, 40)}"`);
  }
  // Two lines of different things on top of each other, as the sums of Bills were. What floats over a page on purpose is seen by where it is really hit.
  const seen = ([node, , box]) => { for (let each = node; each && each !== root; each = each.parentElement) if (getComputedStyle(each).overflowY !== "visible") { const edge = each.getBoundingClientRect(); if (box.top > edge.bottom - 3 || box.bottom < edge.top + 3) return false; } const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2); return top && (node.contains(top) || top.contains(node) && top !== root && getComputedStyle(top).overflowY === "visible"); }, here = lines.slice(0, 900).filter(seen);
  for (const [at, [a, one, x]] of here.entries()) for (const [b, two, y] of here.slice(at + 1)) {
    if (a === b || a.contains(b) || b.contains(a)) continue; const wide = Math.min(x.right, y.right) - Math.max(x.left, y.left), high = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
    if (wide > 4 && high > Math.min(x.height, y.height) * .5) found.add(`on top of each other: ${one} and ${two}`);
  }
  return [...found];
});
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
  if ((width < 500 || process.env.LOOK_ONLY === "phone") && was.width > 600) return; // A small phone is no size of a PC. LOOK_ONLY=phone with 800x1280: a tablet.
  await page.setViewportSize({ width, height }); await page.waitForTimeout(450);
  await page.screenshot({ path: join(out, `${name}-${size}.png`) }); await looked(page, `${name} ${size}`); if (process.env.LOOK_TEXT) for (const line of await torn(page)) appendFileSync(process.env.LOOK_TEXT, `${process.argv[1].split("/").at(-1)} ${name} ${size}: ${line}\n`);
  await page.setViewportSize(was); await page.waitForTimeout(250);
}
/** LOOK_OUT=<file>: on every picture a proof takes, buttons that lie under something, words that run out of their button or are cut off, and letters under 11 px. */
async function looked(page, name) {
  try {
    for (const line of await faults(page)) appendFileSync(process.env.LOOK_OUT, `${process.argv[1].split("/").at(-1)} ${name}: ${line}\n`);
  } catch (error) { console.error("look:", String(error).slice(0, 200)); }
}
/** The same list for a proof that checks it itself. */
export async function faults(page) {
    return page.evaluate(() => {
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
}
/** LOOK_CONTRAST=<file>: on every picture, the page in high contrast for a moment. Words that stand out from what really lies
 *  behind them by less than 4.5 (3 for large ones) are written down, and a picture is kept as <name>-contrast. */
async function strong(page, name, out) {
  try {
    const was = await page.evaluate(() => { const was = document.documentElement.dataset.contrast; const still = document.createElement("style"); still.id = "look-still"; still.textContent = "*,*::before,*::after{transition:none!important}"; document.head.append(still); document.documentElement.dataset.contrast = "more"; return was ?? ""; }); await page.waitForTimeout(350);
    const picture = await page.screenshot({ path: join(out, `${name}-contrast.png`), animations: "disabled" });
    const words = await page.evaluate(() => {
      const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body, found = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let node; node = walk.nextNode();) {
        const near = node.parentElement; if (!node.data.trim() || near.closest("svg,canvas,.sr-only,[inert],option,script,style,:disabled") || !near.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const look = getComputedStyle(near), range = document.createRange(); range.selectNodeContents(node); const box = range.getClientRects()[0]; if (!box || box.width < 6 || look.clipPath !== "none") continue;
        const x = box.left + Math.min(box.width, 200) / 2, y = box.top + box.height / 2, top = document.elementFromPoint(x, y); if (!top || !(near.contains(top) || top.contains(near))) continue;
        found.push({ x: box.left, y: box.top, w: Math.min(box.width, 300), h: box.height, color: look.webkitTextFillColor || look.color, large: parseFloat(look.fontSize) >= 24 || parseFloat(look.fontSize) >= 18.6 && Number(look.fontWeight) >= 700, called: `${near.tagName.toLowerCase()}.${[...near.classList].join(".")} in .${[...near.parentElement?.classList ?? []].join(".")}`, said: node.data.trim().replace(/\s+/g, " ").slice(0, 30) });
      }
      const hide = document.createElement("style"); hide.id = "look-hide"; hide.textContent = "*,*::before,*::after,::placeholder{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;transition:none!important}"; document.head.append(hide); return found;
    });
    const bare = await page.screenshot({ animations: "disabled" }); await page.evaluate(was => { document.getElementById("look-hide")?.remove(); document.getElementById("look-still")?.remove(); document.documentElement.dataset.contrast = was; }, was); void picture;
    const sheet = await page.context().browser().newPage(), low = await sheet.evaluate(async ({ bare, words, wide }) => {
      const image = new Image(); image.src = `data:image/png;base64,${bare}`; await image.decode(); const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height; const c = canvas.getContext("2d", { willReadFrequently: true }); c.drawImage(image, 0, 0); const scale = image.width / wide;
      const light = rgb => { const [r, g, b] = rgb.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
      return words.flatMap(word => {
        const x = Math.max(0, Math.round(word.x * scale)), y = Math.max(0, Math.round(word.y * scale)), w = Math.min(canvas.width - x, Math.round(word.w * scale)), h = Math.min(canvas.height - y, Math.round(word.h * scale)); if (w < 3 || h < 3) return [];
        const all = c.getImageData(x, y, w, h).data, sum = [0, 0, 0]; for (let i = 0; i < all.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += all[i + k]; const behind = sum.map(v => v / (all.length / 4));
        c.fillStyle = word.color; const probe = document.createElement("canvas").getContext("2d"); probe.fillStyle = word.color; probe.fillRect(0, 0, 1, 1); const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data; if (!a) return [];
        const mixed = [r, g, b].map((v, k) => v * a / 255 + behind[k] * (1 - a / 255)), [one, two] = [light(mixed), light(behind)].sort((m, n) => n - m), ratio = (one + .05) / (two + .05);
        return ratio < (word.large ? 3 : 4.5) ? [`${ratio.toFixed(1)} "${word.said}" ${word.called}`] : [];
      });
    }, { bare: bare.toString("base64"), words, wide: page.viewportSize().width }); await sheet.close();
    for (const line of [...new Set(low)].slice(0, 15)) appendFileSync(process.env.LOOK_CONTRAST, `${process.argv[1].split("/").at(-1)} ${name}: ${line}\n`);
  } catch (error) { console.error("contrast:", String(error).slice(0, 200)); }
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
      const address = new URL(route.request().url()), path = decodeURIComponent(address.pathname);
      // The Workshop's own frame, with the page and the policy the app serves it with. Python is not in it here: workshop-browser.mjs has that.
      if (address.hostname === "workshop.localhost") return path === "/" ? route.fulfill({ body: readFileSync(join(ui, "../src-tauri/src/workshop_frame.html")), contentType: "text/html", headers: { "content-security-policy": /POLICY: &str = "([^"]+)"/.exec(readFileSync(join(ui, "../src-tauri/src/workshop.rs"), "utf8"))[1], "access-control-allow-origin": "*" } }) : route.fulfill({ status: 404, body: "" });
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
      if (globalThis.origin !== "null") for (const [key, value] of Object.entries(storage)) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
      const status = { platform: /Android/.test(navigator.userAgent) ? "android" : "windows", model: "Qwen3.5-4B", state: "ready", local_only: true, context_tokens: 8192, ...extra };
      globalThis.__TAURI__ = { core: { Channel: class {}, invoke: async (command, args) => {
        if (command === "qwen_status" || command === "start_qwen") return status;
        const got = await globalThis.athenaNative(command, JSON.parse(JSON.stringify(args ?? {})));
        if (got.error) throw got.error;
        return got.ok;
      } } };
    }, [storage, status]);
    if (process.env.TEXT) await page.addInitScript(text => addEventListener("DOMContentLoaded", () => document.head.append(Object.assign(document.createElement("style"), { textContent: `html{-webkit-text-size-adjust:${text}%!important;text-size-adjust:${text}%!important}` }))), process.env.TEXT);
    if (init) await page.addInitScript(init);
    await page.goto("http://localhost/"); await page.waitForTimeout(1200);
    // Her instant answers are read after the home screen (FAST-START-1). On a busy machine a proof would ask before that.
    // Behind a locked profile nothing is read until the PIN is right (who.mjs), so there it would wait forever.
    await page.evaluate(() => document.querySelector(".who-door[open]") ? null : import(new URL("quick-answers.mjs", location.href).href).then(() => {}, () => {}));
    return { context, page, errors, calls, shot: async name => { const picture = await page.screenshot({ path: join(out, `${name}.png`) }); if (process.env.AXE) await heard(page, name); if (process.env.LOOK_TEXT) for (const line of await torn(page)) appendFileSync(process.env.LOOK_TEXT, `${process.argv[1].split("/").at(-1)} ${name}: ${line}\n`); if (process.env.LOOK_OUT) await sized(page, name, out); if (process.env.LOOK_CONTRAST) await strong(page, name, out); return picture; },
      say: async words => { await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(() => !document.querySelector("#composer").dataset.sent); },
      lastReply: () => page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? "") };
  };
  return { open, out, close: () => browser.close() };
}
/** Class names of anything wider than its box. */
/** A pressed button sinks and springs back for a third of a second (ui/press.mjs); its size is right only after that. */
export const risen = page => page.evaluate(async () => {
  const moving = () => [...document.querySelectorAll("button")].flatMap(node => node.getAnimations()).filter(move => move.effect.getTiming().iterations === 1 && move.playState === "running" && move.effect.getKeyframes().some(frame => "scale" in frame)), rest = ms => new Promise(done => setTimeout(done, ms));
  // After a short tap it sinks first and rises later, so it has to be still twice in a row.
  for (let calm = 0, turns = 0; calm < 2 && turns < 20; turns++) { calm = moving().length ? 0 : calm + 1; await rest(110); }
});
export const tooWide = (page, selector) => page.evaluate(selector => [...document.querySelectorAll(selector)].filter(node => node.checkVisibility() && node.clientWidth > 1 && node.scrollWidth > node.clientWidth + 1).map(node => node.className || node.id), selector);
