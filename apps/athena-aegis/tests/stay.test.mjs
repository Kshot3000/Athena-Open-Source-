// STAY-READY-1: what closing her window means, when she asks, and when her
// brain gives the memory back. The native half has its own tests in stay.rs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REST_MS, createStay, inOneLine, parseStayRequest, stayAnswer } from "../ui/stay.mjs";

const lib = name => readFileSync(new URL(`../src-tauri/src/${name}`, import.meta.url), "utf8");

test("staying, leaving and starting with Windows, in everyday words", () => {
  const said = {
    stay: ["stay ready when i close you", "keep running in the background", "Athena, stay open when I close the window", "don't quit when I close you", "minimize to the tray", "can you keep running when i close the window?", "stay by the clock", "don’t shut down when i close the window", "keep yourself running in the background", "never quit when i hit x"],
    leave: ["stop running in the background", "don't stay in the tray", "close completely when i close you", "quit when I close the window", "don't keep running when i close you", "turn off always ready"],
    login: ["start with windows", "start when my computer starts", "open automatically when i log in", "be ready when I turn on my pc", "start athena with windows", "can you start automatically when i turn on my pc?", "launch yourself at login"],
    nologin: ["don't start with windows", "stop opening when I turn on my computer", "stop launching at startup", "stop opening by yourself when i log in"],
    open: ["always ready", "Open Always ready", "do you start with windows?", "do you run in the background?", "what happens when i close the window?", "are you still running when i close you", "how do i make you start with windows"],
  };
  for (const [want, lines] of Object.entries(said)) for (const line of lines) assert.equal(parseStayRequest(line)?.do, want, line);
});

test("starting with Windows and staying by the clock are two questions", () => {
  const says = (line, is) => stayAnswer(parseStayRequest(line), { on: true, login: "off", ...is });
  for (const line of ["do you start with windows?", "do you open when I turn on my computer?", "how do i make you start with windows"]) { assert.match(says(line), /^No, I only start when you open me\. Say “start with Windows”/, line); assert.match(says(line, { login: "on" }), /^Yes\. I start with Windows/, line); }
  assert.match(says("do you start with windows?", { login: "blocked" }), /^Not at the moment\. Windows has me switched off/); assert.equal(says("do you start with windows?", { login: null }), "No. This version of me can't start with Windows.");
  for (const line of ["do you run in the background?", "what happens when i close the window?", "always ready"]) { assert.match(says(line, { login: "on" }), /^Yes\. When you close my window I stay by the clock/, line); assert.match(says(line, { on: false, login: "on" }), /^Not yet\. When you close/, line); }
});

test("other programs, other windows and other backgrounds are left alone", () => {
  for (const line of ["start spotify with windows", "stop steam from starting with windows", "how do i stop programs from starting with windows", "open chrome when i start my computer", "close the window", "open the window", "what's in the background of this photo", "blur the background", "play music in the background",
    "turn on the lights when i log in", "start my day with the news", "keep it short", "stay with me", "stop", "quit", "be ready at 8", "wake me up at 7", "start a timer", "go on", ""]) assert.equal(parseStayRequest(line), null, line);
});

test("a list of things reads as one line", () => {
  assert.equal(inOneLine(["dictation"]), "dictation");
  assert.equal(inOneLine(["Alt + Shift + Space", "dictation", "your routines"]), "Alt + Shift + Space, dictation and your routines");
  assert.equal(inOneLine(["Diktieren", "deine Abläufe"], "und"), "Diktieren und deine Abläufe");
});

/** A stand-in for Windows that keeps what stay.rs keeps. */
async function made(options = {}) {
  const calls = [], did = [], native = { on: false, asked: false, login: "off", hidden: false, quiet: false, ...options.native };
  const does = { uses: [], listens: false, free: true, idle: true, at: 1_000_000, ...options };
  let hear;
  const stay = createStay({
    now: () => does.at, listen: async (name, then) => { assert.equal(name, "stay"); hear = then; },
    async invoke(name, args) {
      calls.push([name, args]);
      if (does.refuses === name) throw new Error("Windows would not save that.");
      if (name === "stay_set") { Object.assign(native, { on: args.on, asked: true }); if (!args.on) native.login = "off"; }
      if (name === "stay_login") Object.assign(native, args.on ? { on: true, asked: true, login: "on" } : { login: "off" });
      return ["stay_state", "stay_set", "stay_login"].includes(name) ? { ...native } : null;
    },
    words: () => ({ open: "Open Athena", ask: "", quit: "Quit Athena", tip: "Athena is ready" }), uses: () => does.uses, listens: () => does.listens, free: () => does.free, idle: () => does.idle,
    quieten: () => did.push("quieten"), async rest() { did.push("rest"); if (does.stuck) throw new Error("still answering"); }, wake() { did.push("wake"); stay.up(); }, ask: () => did.push("ask"), shown: () => did.push("shown"),
  });
  await stay.start(); const settle = () => new Promise(done => setImmediate(done));
  return { stay, calls, did, does, native, event: async what => { hear({ payload: { do: what } }); await settle(); }, last: name => calls.filter(([command]) => command === name).at(-1)?.[1], settle };
}

test("she asks about closing only someone who uses her from outside her window, and once", async () => {
  const nobody = await made();
  assert.equal(nobody.last("stay_words").ask, false, "closing stays what it was");
  const some = await made({ uses: ["dictation"] });
  assert.equal(some.last("stay_words").ask, true);
  await some.event("close"); assert.deepEqual(some.did, ["ask"]); assert.equal(some.last("stay_close").how, "ask");
  await some.stay.answer("stay"); assert.equal(some.last("stay_close").how, "stay"); assert.equal(some.last("stay_set"), undefined, "Esc is not an answer");
  await some.stay.answer("end"); assert.deepEqual(some.last("stay_set"), { on: false }); assert.equal(some.last("stay_close").how, "end");
  some.stay.look(); await some.settle(); assert.equal(some.last("stay_words").ask, false, "never again");
  const yes = await made({ uses: ["dictation"] }); await yes.event("close"); await yes.stay.answer("hide");
  assert.ok(yes.stay.on && yes.did.includes("quieten")); assert.equal(yes.last("stay_close").how, "hide");
  const later = await made({ native: { asked: true }, uses: ["dictation"] }); assert.equal(later.last("stay_words").ask, false);
});

test("starting with Windows says that it needs “stay ready”, and gives it back when it goes off", async () => {
  // STAY-PAIR-1, found on a real PC: the second switch turned the first one on without a word, and off left it on.
  const h = await made({ native: { asked: true } });
  assert.equal(await h.stay.startWith(true), "lent"); assert.ok(h.stay.on && h.stay.login === "on");
  assert.equal(await h.stay.startWith(false), "back"); assert.ok(!h.stay.on && h.stay.login === "off", "both are as they were");
  assert.equal(await h.stay.startWith(false), "", "nothing to give back twice");
  // "Stay ready" was the owner's own choice: it stays.
  const own = await made({ native: { on: true, asked: true } });
  assert.equal(await own.stay.startWith(true), ""); assert.equal(await own.stay.startWith(false), ""); assert.ok(own.stay.on && own.stay.login === "off");
  // Switched on for it, then chosen by the owner: it stays too.
  const chosen = await made({ native: { asked: true } });
  await chosen.stay.startWith(true); await chosen.stay.turn(true);
  assert.equal(await chosen.stay.startWith(false), ""); assert.ok(chosen.stay.on);
  // Windows refuses: nothing is claimed.
  const no = await made({ native: { asked: true }, refuses: "stay_login" });
  await assert.rejects(no.stay.startWith(true), /would not save/); assert.ok(!no.stay.on);
});

test("when Windows will not keep the choice, her window stays open", async () => {
  const h = await made({ uses: ["dictation"], refuses: "stay_set" }); await h.event("close");
  await assert.rejects(h.stay.answer("hide"), /would not save/); assert.equal(h.last("stay_close").how, "stay");
  await h.stay.answer("end"); assert.equal(h.last("stay_close").how, "end", "but closing always closes");
});

test("closing puts her by the clock, or only down while the microphone works for the owner", async () => {
  const h = await made({ native: { on: true, asked: true } });
  await h.event("close"); assert.deepEqual(h.last("stay_close"), { how: "hide", free: true }); assert.deepEqual(h.did, ["quieten"]);
  h.does.free = false; await h.event("close"); assert.equal(h.last("stay_close").free, false, "an update waits");
  h.does.listens = true; await h.event("close"); assert.equal(h.last("stay_close").how, "small");
});

test("ten idle minutes by the clock, and her brain lets go of the memory until it is needed", async () => {
  const h = await made({ native: { on: true, asked: true } }), rests = () => h.did.filter(what => what === "rest").length;
  h.does.at += REST_MS * 5; h.stay.look(); assert.equal(rests(), 0, "never while her window is open");
  await h.event("hidden"); h.does.at += REST_MS - 1; h.stay.look(); assert.equal(rests(), 0);
  h.does.idle = false; h.does.at += REST_MS; h.stay.look(); assert.equal(rests(), 0, "a long job goes on");
  h.does.idle = true; h.does.at += REST_MS - 1; h.stay.look(); assert.equal(rests(), 0, "ten minutes after the job");
  h.does.at += 1; h.stay.look(); assert.ok(h.stay.resting && rests() === 1);
  h.does.at += REST_MS * 9; h.stay.look(); assert.equal(rests(), 1);
  h.stay.wake(); assert.ok(!h.stay.resting && h.did.at(-1) === "wake"); h.stay.wake(); assert.equal(h.did.filter(what => what === "wake").length, 1);
  h.does.at += REST_MS - 1; h.stay.look(); assert.equal(rests(), 1, "the ten minutes begin again");
  await h.event("shown"); assert.ok(!h.stay.hidden && h.did.includes("shown"));
});

test("a brain that will not let go is still hers", async () => {
  const h = await made({ native: { on: true, asked: true }, stuck: true }); await h.event("hidden");
  h.does.at += REST_MS; h.stay.look(); await h.stay.gone; assert.equal(h.stay.resting, false);
});

test("started by Windows, her brain waits for the first question", async () => {
  const h = await made({ native: { on: true, asked: true, login: "on", hidden: true, quiet: true } });
  assert.ok(h.stay.quiet && h.stay.resting && h.stay.hidden);
  await h.event("shown"); assert.ok(!h.stay.quiet && !h.stay.resting); assert.ok(h.did.includes("wake"));
});

test("the page and the native side agree on the commands", () => {
  const rust = lib("stay.rs"), app = lib("lib.rs"), page = readFileSync(new URL("../ui/stay.mjs", import.meta.url), "utf8");
  for (const name of ["stay_state", "stay_set", "stay_login", "stay_words", "stay_close"]) {
    assert.match(rust, new RegExp(`#\\[tauri::command\\]\\s+pub fn ${name}\\(`)); assert.ok(app.includes(`stay::${name},`), name); assert.ok(page.includes(`"${name}"`), name);
  }
  for (const how of ["ask", "stay", "small", "end", "hide"]) assert.ok(rust.includes(`"${how}"`) && page.includes(`"${how}"`), how);
});

test("every window of hers runs its browser the same way", () => {
  // Pages with one browser between them fail to open when these words differ.
  assert.match(lib("lib.rs"), /additional_browser_args = Some\(stay::BROWSER/);
  for (const name of ["quick_ask.rs", "dictate.rs", "obelisk_window.rs"]) assert.match(lib(name), /WebviewWindowBuilder::new\([^;]*?\.additional_browser_args\(crate::stay::BROWSER\)/, name);
  // The website she uses has a browser folder of its own.
  assert.match(lib("site_window.rs"), /\.data_directory\(/);
  const words = /BROWSER: &str = "([^"]+)"/.exec(lib("stay.rs"))[1];
  for (const word of ["msWebOOUI,msPdfOOUI,msSmartScreenProtection", "--autoplay-policy=no-user-gesture-required", "--disable-background-timer-throttling"]) assert.ok(words.includes(word), word);
});
