// HOME-TALK-1: what is said about the home after something was done there.
import assert from "node:assert/strict";
import test from "node:test";
import { createHome } from "../ui/home-control.mjs";
import { homeTalking } from "../ui/home-does.mjs";
import { backTo, homeTalk } from "../ui/home-talk.mjs";
import { homeThings } from "./fixtures/home.mjs";

const STATES = { unlock: "unlocked", lock: "locked", open: "open", close: "closed" };
/** A home and a chat: `say` gives [what was sent, what she says]. */
async function chat({ yes = true } = {}) {
  let things = homeThings(); const sent = [], asked = [], t = { messages: [] };
  const native = async (command, args) => {
    if (command === "status") return { linked: true, address: "http://ha/", at_home: true }; if (command === "things") return structuredClone(things); if (command !== "do") return null;
    const { ids, action, value } = args; sent.push([action, ...(value === null ? [] : [value]), ...ids].join(" "));
    for (const thing of things) if (ids.includes(thing.id)) { if (action === "level") Object.assign(thing, { level: value, state: "on" }); else if (action === "target") thing.target = value; else if (action === "mode") thing.state = value; else if (action === "color") thing.state = "on"; else if (action === "run") continue; else thing.state = STATES[action] ?? action; }
    return null;
  };
  const home = createHome({ native, wait: async () => {}, changed() {}, needs() { asked.push(home.card.verb); queueMicrotask(() => home.answer(yes)); } });
  await home.start(); let done = Promise.resolve(), words = null;
  const talking = homeTalking({ home, answer: (content, _t, _options, work) => { done = work().then(said => { words = said; }); } });
  return { home, sent, asked, t, other(source) { t.messages.push({ role: "user", content: "x" }, { role: "assistant", content: "y", source }); }, async say(content) {
    const from = sent.length; words = null; const heard = talking.hear(content, t, {}); if (heard) await done; else { const request = home.parse(content); if (!request) return null; words = await home.carryOut(request); }
    t.messages.push({ role: "user", content }, { role: "assistant", content: words, source: "home" }); return [sent.slice(from).join("; "), words];
  } };
}
const play = async (own, lines, options) => { const c = await chat(options); for (const [line, does, words] of lines) { const got = await c.say(line); if (does === null) { assert.equal(got, null, line); continue; } assert.ok(got, line); assert.equal(got[0], does, line); if (words) assert.match(got[1], words, line); } return own?.(c); };

test("lights: brighter, a color, half, off, and back again", () => play(null, [
  ["turn on the living room lights", "on light.sofa light.lr"], ["a little brighter", "level 65 light.sofa; level 100 light.lr"], ["too bright", "level 40 light.sofa; level 75 light.lr"], ["make it blue", "color blue light.sofa light.lr"],
  ["back to normal", "color white light.sofa light.lr", /can't see which color/], ["half", "level 50 light.sofa light.lr"], ["turn them off", "off light.sofa light.lr"], ["turn them back on", "level 50 light.sofa light.lr"], ["and the kitchen", "", /nothing like that in the kitchen/], ["turn off the lights except the bedroom", "off light.sofa light.lr"],
]));
test("several things in one order, all or none", () => play(null, [
  ["turn off the tv and the lights", "off media_player.tv; off light.sofa light.lr light.bed"], ["turn on the bedroom light and close the blinds", "on light.bed; close cover.lr", /blinds are closing/], ["turn on the sofa lamp to 50%", "level 50 light.sofa"], ["turn off the lights and tell me a joke", null],
]));
test("one of several is asked for, and the figure is kept", () => play(null, [["set the living room light to 30%", "", /Which one do you mean/], ["the sofa one", "level 30 light.sofa"], ["turn on the lamp", "", /Which one/], ["all of them", "on light.sofa light.lr light.bed"]]));
test("what is only told is an offer", () => play(null, [
  ["it's too cold in here", "", /Shall I set it to 72/], ["no", "", /left it as it is/], ["it's too cold in here", "", /Shall I set it to 72/], ["yes please", "target 72 climate.main"], ["a bit cooler", "target 71 climate.main"], ["by 3", "target 69 climate.main"], ["no 70", "target 70 climate.main"], ["its dark in here", "", /can't see where you are/],
]));
test("heating that was off comes back as it was", () => play(null, [["turn the ac off", "off climate.main"], ["turn the heating back on", "mode heat climate.main", /on again/]]));
test("a question changes nothing", () => play(c => assert.deepEqual(c.sent, []), [
  ["did i lock the front door", "", /Front door is locked/], ["is the front door open", "", /only see the lock/], ["did i leave the window open", "", /Kitchen window is open/], ["is the house locked up", "", /^Yes/], ["is everything off", "", /^No: Sofa lamp/], ["what can you control", "", /Lights: Sofa lamp/], ["is anyone home", "", /can't tell/],
]));
test("not later, no lamp that is not there, no scene taken back", () => play(null, [
  ["turn off the lights in 10 minutes", "", /remind me in 10 minutes/], ["turn on the porch light at sunset", "", /no porch light/], ["turn on the kitchen lights", "", /no kitchen lights/], ["start movie time", "run scene.movie"], ["undo that", "", /can't take back/],
]));
test("a door never opens without the yes, not by going back either", async () => {
  await play(c => { assert.deepEqual(c.sent, []); assert.deepEqual(c.asked, ["unlock", "open", "unlock"]); }, [["is everything locked", ""], ["unlock it", "", /left it as it is/], ["open the garage", "", /left it as it is/], ["unlock the front door", ""]], { yes: false });
  const c = await chat(); await c.say("unlock the front door"); await c.say("lock it again"); assert.deepEqual(c.asked, ["unlock"]); await c.say("undo that"); assert.deepEqual(c.asked, ["unlock", "unlock"], "going back to unlocked asks too");
});
test("after an answer of her own it is still about the home, after another tool it is not", async () => {
  const c = await chat(); await c.say("turn on the living room lights"); c.other(undefined); assert.equal(await c.say("blue"), null, "a bare word is no order then"); assert.equal((await c.say("turn them off"))[0], "off light.sofa light.lr");
  await c.say("it's too cold in here"); c.other(undefined); assert.equal(await c.say("yes"), null, "the yes was for her last question"); c.other("reminder"); assert.equal(await c.say("turn it off"), null);
});
test("nothing without a home, and other tools keep their sentences", () => {
  const things = homeThings(), last = { ids: ["light.sofa"], verb: "on", before: things }; assert.equal(homeTalk("make it blue", { things: [], last, near: true }), null);
  for (const text of ["go back", "turn the music off at 11", "remind me to lock the door", "what's the weather", "set a timer for 10 minutes", "thanks", "set up", "constructor"]) assert.equal(homeTalk(text, { things, last, near: true }), null, text);
  for (const text of ["warmer", "brighter", "make it blue", "it's hot in the server room", "turn it off", "40%", "undo"]) assert.equal(homeTalk(text, { things }), null, text);
  assert.deepEqual(backTo([{ ...things[1] }], things), [], "what did not change stays");
});
