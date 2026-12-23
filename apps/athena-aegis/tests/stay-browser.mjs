// STAY-READY-1 in a real browser: her window closes, she stays by the clock, and
// everything that works from there works while no frame is drawn. The stand-in
// decides about the X the way src-tauri/src/stay.rs does.
//   NODE_PATH=$(npm root -g) node tests/stay-browser.mjs <folder>     (ONLY=desktop,small,phone)
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const only = (process.env.ONLY ?? "desktop,small,phone").split(","), sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {};
const strings = value => typeof value === "string", flags = value => typeof value === "boolean";
/** What Windows and Athena's native half keep. */
function windows() {
  const kept = { on: false, asked: false, login: "off", hidden: false, quiet: false }, seen = { asks: false, words: null, closed: 0, small: 0, brain: [], shown: null, how: "" };
  let page, asking = false, answered = true;
  const tell = what => page.evaluate(what => globalThis.heard.stay?.({ payload: { do: what } }), what);
  const sight = on => page.evaluate(on => globalThis.outOfSight(!on), on);
  const os = {
    kept, seen, set page(value) { page = value; }, tell,
    async x() {
      const again = asking; asking = false;
      if (!kept.on && (!seen.asks || again)) { seen.closed++; return; }
      answered = false; await tell("close"); for (let i = 0; i < 60 && !answered; i++) await page.waitForTimeout(25); assert.ok(answered, "she says what closing means");
    },
    async click() { if (kept.hidden) { kept.hidden = kept.quiet = false; await sight(true); await tell("shown"); } },
    async native(command, args = {}) {
      const need = (...tests) => { if (!tests.every(Boolean)) throw new Error(`Rust refuses this: ${command} ${JSON.stringify(args)}`); };
      if (command === "stay_state") return { ...kept };
      if (command === "stay_words") { need(["open", "ask", "quit", "tip"].every(key => strings(args.words?.[key])), flags(args.ask)); seen.words = args.words; seen.asks = args.ask && !kept.on && !kept.asked; return null; }
      if (command === "stay_set") { need(flags(args.on)); kept.on = args.on; kept.asked = true; seen.asks = false; if (!args.on) kept.login = "off"; return { ...kept }; }
      if (command === "stay_login") { need(flags(args.on)); if (args.on) { kept.on = kept.asked = true; kept.login = os.blocked ? "blocked" : "on"; } else kept.login = "off"; return { ...kept }; }
      if (command === "stay_close") {
        need(strings(args.how), flags(args.free)); answered = true; seen.how = args.how; seen.free = args.free;
        if (args.how === "ask") asking = true; else if (args.how === "stay") asking = false; else if (args.how === "small") seen.small++; else if (args.how === "end") seen.closed++; else { kept.hidden = true; await sight(false); await tell("hidden"); }
        return null;
      }
      if (command === "stop_qwen") { seen.brain.push("rests"); return null; }
      if (command === "quick_ask_keys") return args.keys[0] ?? "";
      if (command === "quick_ask_show") { seen.shown = args.state; return null; }
      if (command === "pc_settings") { seen.page = args.page; return null; }
      if (command === "set_reminder_notices_enabled") return args.enabled;
      if (command === "schedule_reminder_notices") return { scheduled: args.notices.length, permission: "granted", whenClosed: true };
      throw new Error("Not in this stand-in");
    },
  };
  return os;
}
// Tuesday, December 22 2026, 07:20. The page's clock can be moved on, its window
// taken out of sight, and her brain takes a moment to wake.
const init = () => {
  const Real = Date; let shift = new Real(2026, 11, 22, 7, 20).getTime() - Real.now(); globalThis.skip = ms => { shift += ms; };
  globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + shift])); } static now() { return Real.now() + shift; } };
  globalThis.heard = {}; globalThis.__TAURI__.event = { listen: async (name, then) => { globalThis.heard[name] = then; return () => {}; } };
  let hidden = false, held = []; const frame = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = then => { if (!hidden) return frame(then); held.push(then); return -held.length; };
  for (const [name, value] of [["hidden", () => hidden], ["visibilityState", () => hidden ? "hidden" : "visible"]]) Object.defineProperty(document, name, { get: value, configurable: true });
  const focus = document.hasFocus.bind(document); document.hasFocus = () => !hidden && focus();
  globalThis.outOfSight = out => { hidden = out; document.dispatchEvent(new Event("visibilitychange")); dispatchEvent(new Event(out ? "blur" : "focus")); if (!out) { const late = held; held = []; for (const then of late) frame(then); } };
  const every = globalThis.setInterval; globalThis.setInterval = (then, ms, ...more) => { if (ms === 30_000) (globalThis.looks ??= []).push(then); return every(then, ms, ...more); };
  const { invoke } = globalThis.__TAURI__.core; let brain = globalThis.startsAsleep ? "not_installed" : "ready"; globalThis.starts = 0;
  globalThis.__TAURI__.core.invoke = async (command, args) => {
    if (command === "start_qwen" && brain !== "ready") { globalThis.starts++; brain = "starting"; setTimeout(() => { brain = "ready"; }, 900); }
    const got = await invoke(command, args); if (command === "stop_qwen") brain = "not_installed";
    return command === "qwen_status" || command === "start_qwen" ? { ...got, state: brain } : got;
  };
};
let os;
const h = await launch(process.argv[2] ?? "/tmp/p-stay", { native: (command, args) => os[command === "look" ? "x" : "native"](command, args), answer: prompt => /capital/i.test(prompt) ? "Paris." : "Understood." });
const start = async (options, extra = {}) => { os = windows(); const open = await h.open({ ...options, ...sharp }, { init, ...extra }); os.page = open.page; return open; };
const until = async (page, test, what, ms = 12_000) => { for (const end = Date.now() + ms; Date.now() < end; await page.waitForTimeout(50)) if (await test()) return; throw new Error(what); };
const looks = page => page.evaluate(() => { for (const look of globalThis.looks) look(); });
const bar = (page, what, words) => page.evaluate(([what, words]) => globalThis.heard["quick-ask"]({ payload: { do: what, words } }), [what, words]);
const words = page => page.$$eval("#messages .message .message-content", nodes => nodes.map(node => node.textContent.trim()));

if (only.includes("desktop")) {
  const { page, errors, shot, say, lastReply } = await start({ viewport: { width: 1396, height: 889 } });
  // Somebody who only uses her window: closing is closing.
  assert.equal(os.seen.asks, false); await os.x(); assert.equal(os.seen.closed, 1); os.seen.closed = 0;
  assert.deepEqual(os.seen.words, { open: "Open Athena", ask: "Ask something", quit: "Quit Athena", tip: "Athena is ready" });
  // Once the key was used, closing asks. Esc is not an answer.
  await bar(page, "shown"); await until(page, () => os.seen.asks, "the X asks now"); await bar(page, "hidden");
  await os.x(); await page.waitForSelector("#stay-ask[open]"); await page.waitForTimeout(400);
  assert.equal(await page.textContent("#stay-ask [data-stay=uses]"), "Alt + Shift + Space"); assert.deepEqual(await tooWide(page, "#stay-ask, #stay-ask *"), []); await shot("1-question");
  await page.keyboard.press("Escape"); await until(page, () => os.seen.how === "stay", "Esc leaves her window open"); assert.ok(!os.kept.asked && !os.seen.closed);
  // Again, and yes.
  await say("what is the capital of france"); await until(page, async () => await lastReply() === "Paris.", "she answers");
  await os.x(); await page.click("#stay-ask [data-stay=stay]"); await until(page, () => os.kept.hidden, "she goes to the clock"); assert.ok(os.kept.on && !os.seen.closed);
  // Asked from the bar while no frame is drawn.
  await bar(page, "shown"); await bar(page, "ask", "what is the capital of france"); await until(page, () => os.seen.shown?.phase === "done" && os.seen.shown.text === "Paris.", "the bar gets its answer"); await bar(page, "hidden");
  // Ten idle minutes, and her brain rests. The key wakes it before the question is there.
  await page.evaluate(() => skip(11 * 60_000)); await looks(page); await until(page, () => os.seen.brain.length === 1, "her brain rests");
  await bar(page, "shown"); await until(page, () => page.evaluate(() => globalThis.starts === 1), "the key wakes her");
  await bar(page, "ask", "what is the capital of italy"); await until(page, () => /waking up/.test(os.seen.shown?.note ?? ""), "she says that she is waking up"); await until(page, () => os.seen.shown?.phase === "done" && os.seen.shown.text === "Paris.", "the question went out by itself"); await bar(page, "hidden");
  // A routine comes due while she rests: she wakes, and it runs without a window.
  await say("every weekday at 8:15 tell me my calendar and a joke"); await page.waitForTimeout(400);
  await page.evaluate(() => skip(11 * 60_000)); await looks(page); await until(page, () => os.seen.brain.length === 2, "she rests again");
  await page.evaluate(() => skip(40 * 60_000)); await until(page, async () => { const all = await words(page), at = all.indexOf("Tell me a joke"); return at > 0 && all[at + 1]?.length > 20; }, "the routine ran by the clock", 40_000);
  assert.ok((await words(page)).some(text => /Nothing is on your calendar today/.test(text)));
  // Back in her window, everything is there.
  await os.click(); await page.waitForTimeout(700); assert.match((await words(page))[0], /Here is your routine: your calendar and a joke/); await shot("2-back");
  // In plain words, and in Settings.
  await say("don't run in the background"); await until(page, async () => /I close too\.$/.test(await lastReply()), "she closes with her window again"); assert.ok(!os.kept.on); await os.x(); assert.equal(os.seen.closed, 1, "and does not ask again");
  await say("start when my computer starts"); await until(page, async () => /I start with Windows from now on/.test(await lastReply()), "she starts with Windows"); assert.ok(os.kept.on && os.kept.login === "on");
  await say("do you start with windows?"); await page.waitForSelector("#stay[open]"); await page.waitForTimeout(400); assert.equal(await page.textContent("#stay-state"), "On"); assert.deepEqual(await tooWide(page, "#stay, #stay *"), []); await shot("3-settings");
  await page.click("#stay [data-stay=on]"); await until(page, () => !os.kept.on, "one switch turns both off"); assert.deepEqual(await page.$$eval("#stay [role=switch]", all => all.map(one => one.getAttribute("aria-checked"))), ["false", "false"]);
  // STAY-PAIR-1: "Start with Windows" needs the switch above it, says so, and gives it back when it goes off again.
  const switches = () => page.$$eval("#stay [role=switch]", all => all.map(one => one.getAttribute("aria-checked"))), told = () => page.textContent("#stay [data-stay=status]");
  assert.match(await told(), /no longer starts with Windows either/, "and says that the second one went with it");
  await page.click("#stay [data-stay=login]"); await until(page, async () => /“Stay ready” is on too/.test(await told()), "she says why both are on"); assert.deepEqual(await switches(), ["true", "true"]); assert.deepEqual(await tooWide(page, "#stay, #stay *"), []); await shot("3b-both-on");
  await page.click("#stay [data-stay=login]"); await until(page, async () => /off again, as it was before/.test(await told()), "and gives it back"); assert.deepEqual(await switches(), ["false", "false"]); assert.ok(!os.kept.on && os.kept.login === "off");
  // Windows' own list has her off.
  os.blocked = true; await page.click("#stay [data-stay=login]"); await page.waitForSelector("#stay [data-stay=startup]"); await shot("4-blocked"); await page.click("#stay [data-stay=startup]"); await until(page, () => os.seen.page === "startup", "that list opens");
  await page.click("#stay [data-stay=close]"); assert.deepEqual(errors, []); console.log("desktop: asked once, by the clock, rested, woke, ran a routine, came back");
}
if (only.includes("small")) {
  // Windows started her: no brain in memory until somebody comes.
  os = windows(); Object.assign(os.kept, { on: true, asked: true, login: "on", hidden: true, quiet: true });
  const ready = os, open = await h.open({ viewport: { width: 850, height: 610 }, ...sharp }, { init: `globalThis.startsAsleep=true;(${init})();globalThis.outOfSight(true);`, storage: { "athena.language.v1": "de" } }); ready.page = open.page;
  const { page, errors, shot } = open; assert.equal(await page.evaluate(() => globalThis.starts), 0, "quiet"); await os.click(); await until(page, () => page.evaluate(() => globalThis.starts === 1), "opening her window wakes her");
  await page.evaluate(() => document.querySelector("#nav-stay").click()); await page.waitForTimeout(400); assert.deepEqual(await tooWide(page, "#stay, #stay *"), []); await shot("5-german");
  assert.deepEqual(errors, []); console.log("small: started quietly, woke when opened");
}
if (only.includes("phone")) {
  const { page, errors } = await start(PHONE); assert.equal(await page.evaluate(() => document.querySelector("#nav-stay").hidden), true); assert.equal(os.seen.words, null);
  assert.deepEqual(errors, []); console.log("phone: nothing of it");
}
await h.close(); console.log("Always ready: every check passed.");
