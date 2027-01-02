// ANY-PRESS-1: presses, types and keys at random on every page. Fails on an error of the page, a page that no longer
// answers and a page that got wider than its window, and names the last four steps.
// Usage: NODE_PATH=$(npm root -g) node tests/any-press-browser.mjs   SEED=1  SIZE=desktop|phone  PART=1/3 (a third of the pages)  STEPS=40 on each page  ONLY=nav-chess  STORE=<a .json with what is kept>  CODE=de  SLOW=800 (also names presses that take longer than that, in ms)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { launch, DESKTOP, PHONE } from "./view-harness.mjs";

const size = process.env.SIZE ?? "desktop", [part, parts] = (process.env.PART ?? "1/1").split("/").map(Number), steps = Number(process.env.STEPS ?? 40);
let seed = Number(process.env.SEED ?? 1) * 7919 + part; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = list => list[Math.floor(rnd() * list.length)];
const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), only = process.env.ONLY?.split(","), ids = [...new Set([...html.matchAll(/id="(nav-[\w-]+)"/g)].map(m => m[1]))].filter((id, at) => only ? only.includes(id) : at % parts === part - 1);
const WORDS = ["zeta", "12", "-5", "0", "1e9", "", "  ", "Anna Smith", "<b>x</b>", "3/0", "tomorrow at 5", "milk, eggs", "ß ü 漢字 🙂", "a".repeat(400), "99999999999999", "2027-13-45", "'; \"\\", "5:61 pm", "http://", "x = y"];
const app = await launch(`/tmp/any-press-${process.pid}`, { answer: () => "Sure, here it is." }), { page, errors } = await app.open({ ...(size === "phone" ? PHONE : DESKTOP), reducedMotion: "reduce" }, { storage: { ...process.env.STORE ? JSON.parse(readFileSync(process.env.STORE, "utf8")) : {}, ...process.env.CODE ? { "athena.language.v1": process.env.CODE } : {} }, init: `new PerformanceObserver(list=>{for(const one of list.getEntries())window.__slow=Math.max(window.__slow??0,Math.round(one.duration))}).observe({entryTypes:["longtask"]});for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays","drawElements","drawArraysInstanced","drawElementsInstanced"]) kind.prototype[name] && (kind.prototype[name] = () => {});window.print=()=>{};window.addEventListener("unhandledrejection",e=>{(window.__un??=[]).push(String(e.reason?.stack??e.reason).slice(0,400))});` });
const con = []; page.on("console", m => { if (m.type() === "error" && !/Blocked autofocus|404|Failed to load resource|net::/.test(m.text())) con.push(m.text().slice(0, 300)); }); page.on("dialog", d => d.dismiss().catch(() => {}));
page.on("filechooser", () => {}); await page.waitForTimeout(1500);
const wrong = [], note = line => { wrong.push(line); console.error(line); }; let seen = 0;
for (const id of ids) {
  await page.evaluate(id => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); document.getElementById(id)?.click(); }, id); await page.waitForTimeout(500); const log = [];
  for (let step = 0; step < steps; step++) {
    const r = rnd(), k = rnd(), w = pick(WORDS);
    const did = await Promise.race([page.evaluate(([r, k, w]) => {
      const root = [...document.querySelectorAll("dialog[open]")].at(-1) ?? document.body, all = [...root.querySelectorAll("button,input,textarea,select,[role=button],summary,a[href],canvas,[contenteditable=true]")].filter(e => !e.disabled && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest("[inert]") && e.dataset.frame !== "back" && !/delete all|uninstall|restart|quit/i.test(e.textContent) && !(e.matches("a[href]") && /^https?:/.test(e.href)));
      if (!all.length) return "nothing"; const e = all[Math.floor(k * all.length)], name = `${e.tagName.toLowerCase()}#${e.id || e.getAttribute("aria-label") || e.dataset[Object.keys(e.dataset)[0]] || ""} "${(e.textContent || e.placeholder || "").trim().slice(0, 24)}"`;
      if (e.matches("input[type=file]")) return "file"; if (e.matches("input[type=range]")) { e.value = Number(e.min || 0) + r * (Number(e.max || 100) - Number(e.min || 0)); e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); return `range ${name}`; }
      if (e.matches("select")) { e.selectedIndex = Math.floor(r * e.options.length); e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); return `select ${name} ${e.value}`; }
      if (e.matches("input:not([type=checkbox],[type=radio],[type=color],[type=date],[type=time]),textarea")) { e.focus(); e.value = e.maxLength > 0 ? w.slice(0, e.maxLength) : w; e.dispatchEvent(new InputEvent("input", { bubbles: true, data: w })); e.dispatchEvent(new Event("change", { bubbles: true })); if (r < .7) { const key = { key: "Enter", code: "Enter", bubbles: true, cancelable: true }; if (e.dispatchEvent(new KeyboardEvent("keydown", key)) && e.form && e.tagName === "INPUT") e.form.requestSubmit?.(); } return `type ${name} ← ${w.slice(0, 30)}`; }
      const b = e.getBoundingClientRect(), at = { bubbles: true, cancelable: true, clientX: b.x + b.width * r, clientY: b.y + b.height * k, pointerId: 1, isPrimary: true, button: 0 };
      e.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 })); e.dispatchEvent(new PointerEvent("pointerup", at)); e.click(); return `press ${name}`;
    }, [r, k, w]).catch(e => `LEFT ${String(e).slice(0, 80)}`), new Promise(done => setTimeout(done, 9000, "FROZEN"))]);
    log.push(did); if (r > .93) { await page.keyboard.press(pick(["Escape", "Tab", "ArrowDown", "ArrowLeft", "Delete", "Backspace", "Enter", "z"])); log.push("key"); }
    await page.waitForTimeout(25); const un = await page.evaluate(() => { const u = window.__un ?? []; window.__un = []; return u; }).catch(() => []);
    // What she made runs in a frame of its own; the harness has no address for it and shows the app there instead.
    for (const e of [...errors.slice(seen), ...con, ...un].filter(e => !/The document is sandboxed/.test(String(e)))) note(`${size} ${id} #${step}: ${String(e?.stack ?? e).split("\n").slice(0, 3).join(" | ")}\n    after: ${log.slice(-4).join("  ·  ")}`); seen = errors.length; con.length = 0;
    const slow = process.env.SLOW ? await page.evaluate(() => { const took = window.__slow ?? 0; window.__slow = 0; return took; }).catch(() => 0) : 0; if (slow > Number(process.env.SLOW)) note(`${size} ${id} #${step}: ${slow} ms after ${did}`);
    if (did === "FROZEN") { note(`${size} ${id} #${step}: FROZEN after ${log.slice(-4).join(" · ")}`); break; }
    if (await page.evaluate(() => !document.querySelector("dialog[open]"))) { await page.evaluate(id => document.getElementById(id)?.click(), id); await page.waitForTimeout(250); }
  }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); if (wide) note(`${size} ${id}: page wider than the window after ${log.slice(-3).join(" · ")}`);
}
await app.close(); assert.deepEqual(wrong, []); console.log(`Any press, ${size}, seed ${process.env.SEED ?? 1}, ${ids.length} pages with ${steps} steps each: passes`);
