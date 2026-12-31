// PC-BRAIN-1 browser proof: the switches on a PC and a phone, a phone that
// thinks with the PC and one that leaves the house in the middle of a question.
// The native link is stood in for (src/pc_brain.rs has its own test).
// Usage: node tests/pc-brain-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const out = process.argv[2] ?? "/tmp/pc-brain";
const until = async (what, check) => { for (let i = 0; i < 80; i++) { if (await check()) return; await new Promise(done => setTimeout(done, 100)); } assert.fail(what); };
/** The harness answers qwen_status itself; here it follows the link. */
const init = () => {
  globalThis.heard = {}; globalThis.__TAURI__.event = { listen: async (name, handler) => { globalThis.heard[name] = handler; return () => {}; } };
  const invoke = globalThis.__TAURI__.core.invoke;
  globalThis.__TAURI__.core.invoke = async (command, args) => {
    if (command !== "qwen_status" && command !== "start_qwen") return invoke(command, args);
    const got = await globalThis.athenaNative(command, {}); if (got.error) throw got.error; return got.ok;
  };
};
async function side(name, options) {
  const phone = name === "phone", it = { lends: false, from: null, near: true, own: phone ? "not_installed" : "ready", fail: false, starts: 0 };
  const status = () => ({ devices: [{ id: "k1", name: phone ? "Studio PC" : "Phone", last_shared_ms: Date.now(), problem: null }], code: null, problem: null,
    lends_brain: it.lends, brain_from: it.from, brain_problem: it.from && !it.near ? "Your PC was not reached, so she thinks on this device. The PC must be on, with Athena open, on the same Wi-Fi." : null });
  const base = { platform: phone ? "android" : "windows", local_only: true, context_tokens: 8192, vision: false, photos_off: false };
  const brain = () => it.from && it.near ? { ...base, model: "Muse Glimmer 1.5 30B", state: "ready", brain_on: "Studio PC", context_tokens: 32768, vision: true, description: "Thinking on Studio PC" }
    : { ...base, model: "Qwen3.5-2B", state: it.own, description: it.own === "ready" ? "Loaded" : "Qwen is not running." };
  const app = await launch(`${out}/${name}`, { answer: () => { if (it.fail && it.from && it.near) { it.near = false; throw new Error("Local model response interrupted"); } return `Answered by ${brain().model}.`; }, native: async (command, args) => {
    if (command === "qwen_status") return brain();
    if (command === "start_qwen") { it.starts++; if (!(it.from && it.near)) it.own = "ready"; return brain(); }
    if (command === "memory_share_lend_brain") { it.lends = args.on; return status(); }
    if (command === "memory_share_borrow_brain") { it.from = args.id || null; return status(); }
    if (/^memory_share_(?:status|set_notes)$/.test(command)) return status();
    throw new Error("Not in this stand-in");
  } });
  return Object.assign(it, await app.open(options, { init }), { app });
}
const memory = page => page.evaluate(() => { document.querySelector("#memory-dialog").open || document.querySelector("#nav-memory").click(); document.querySelector("#share-brain").scrollIntoView({ block: "center" }); });
const [pc, phone] = await Promise.all([side("pc", { viewport: { width: 1396, height: 889 } }), side("phone", PHONE)]);

// The PC: off at first, switched on by its owner, and it stays on.
await pc.say("let my phone use my PC's brain"); assert.match(await pc.lastReply(), /Switch on “Let my other devices use her brain on this PC” here/);
await memory(pc.page); const lend = pc.page.getByLabel("Let my other devices use her brain on this PC");
assert.equal(await lend.isChecked(), false); await lend.click(); await until("lent", () => pc.lends); assert.ok(await lend.isChecked());
assert.match(await pc.page.locator("#share-brain").innerText(), /This PC keeps nothing of it/); await pc.shot("lend");

// The phone thinks for itself until its owner picks the PC.
await until("its own brain is up", () => phone.own === "ready"); await phone.say("hello there, how are you doing today my friend"); await until("answered here", async () => /Qwen3.5-2B/.test(await phone.lastReply()));
await phone.say("use my PC's brain"); assert.match(await phone.lastReply(), /Switch on the brain of your PC here/);
await memory(phone.page); const borrow = phone.page.getByLabel("Think with the brain on Studio PC"); assert.equal(await borrow.isChecked(), false); await phone.shot("off"); await borrow.click();
await until("she says where she thinks", async () => /thinking on Studio PC now/.test(await phone.page.locator("#share-brain").innerText())); await phone.shot("on");
assert.ok((await phone.page.locator("#share-brain .memory-keep").boundingBox()).height >= 44, "easy to press");
await phone.page.keyboard.press("Escape"); await phone.say("tell me something about the oldest trees in the world"); await until("the PC's brain answered", async () => /Glimmer/.test(await phone.lastReply()));
await phone.page.evaluate(() => document.getElementById("nav-about").click()); await until("About says so too", async () => /thinking on/.test(await phone.page.locator("#about-runtime").textContent()));
assert.match(await phone.page.locator("#about-runtime").textContent(), /thinking on Studio PC\. Your words go only there/); await phone.page.keyboard.press("Escape");

// Out of the door in the middle of a question: the phone's own brain wakes and answers it.
phone.own = "not_installed"; phone.fail = true; const starts = phone.starts;
await phone.say("and which of them can I visit in the summer"); await until("the same question is answered on the phone", async () => /Qwen3.5-2B/.test(await phone.lastReply())); assert.equal(phone.starts, starts + 1);
await phone.shot("away"); await memory(phone.page); await until("why, in words", async () => /was not reached/.test(await phone.page.locator("#share-brain").innerText())); await phone.shot("away-memory");
// Home again: the PC thinks for it once more, by itself.
phone.fail = false; phone.near = true; await until("home again", async () => /thinking on Studio PC now/.test(await phone.page.locator("#share-brain").innerText()) || (await phone.page.waitForTimeout(200), false));

for (const it of [pc, phone]) assert.deepEqual(it.errors, []);
await Promise.all([pc.app.close(), phone.app.close()]); console.log("The phone thinks with the PC's brain: every check passed.");
