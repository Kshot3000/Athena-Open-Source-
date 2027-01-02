// SHOP-TALK-1: what is said about the last thing from the Workshop and the last website task.
import assert from "node:assert/strict";
import test from "node:test";
import { stillOn, nearTo } from "../ui/near-talk.mjs";
import { askSite, siteNamed, siteTalk, siteless, workshopNote, workshopTalk } from "../ui/shop-talk.mjs";

const app = (said, more) => workshopTalk(said, { kind: "app", name: "Tip Calculator", versions: 1, ...more }), script = said => workshopTalk(said, { kind: "python", name: "Photo renamer" });

test("a change is told in plain words and goes to the program", () => {
  for (const said of ["make the button bigger", "make it blue", "add a reset button", "it should remember my last tip", "can you add a dark mode", "make it print the total too", "remove the title"]) assert.ok(app(said)?.change, said);
  assert.equal(app("can you make the button bigger please").change, "make the button bigger"); assert.equal(app("dark mode").change, "Use dark mode");
  assert.match(app("the total is wrong when i type 20 percent").change, /^Fix this: the total is wrong/); assert.match(app("its too small").change, /too small/);
});
test("what belongs to another tool stays there", () => {
  for (const said of ["add milk to my list", "make a poster for my yard sale", "turn off the lights", "set a timer for 5 minutes", "add a timer for 5 minutes", "make the music louder", "remove the background from my photo", "set the table for dinner", "change the gate code to 5521", "delete everything", "well done", "thanks", "make it vegan", "delete the file", "what's the weather"]) assert.equal(app(said), null, said);
});
test("save, undo, open, run, the code and the whole window press what is on the page", () => {
  for (const [said, does] of [["save it", "save"], ["undo that", "undo"], ["i liked the old one better", "undo"], ["open it again", "open"], ["run it", "open"], ["show me the code", "code"], ["full screen", "big"]]) assert.equal(app(said)?.do, does, said);
  assert.equal(script("run it again").do, "run"); assert.match(app("undo that", { versions: 0 }).say, /first version/);
  assert.match(app("delete it").say, /Press Delete/, "deleting stays a press of the owner's");
});
test("it doesn't work: looked at when a fault is known, asked about when not", () => {
  assert.equal(app("it doesnt work", { state: "unsure" }).do, "retry"); assert.match(app("it doesn't work").say, /What did you press/); assert.match(script("it doesn't work").say, /What did you expect/);
});
test("the phone and the owner's own files: what is true", () => {
  assert.match(app("can you put it on my phone").say, /one file/); assert.match(script("can i use it on my files").say, /reaches no folder and no photo/);
});
test("while she builds, nothing is changed and the wait is told", () => {
  const busy = said => app(said, { busy: true, code: false, step: "I'm writing it" });
  assert.match(busy("how is it going").say, /^I'm writing it/); assert.equal(busy("stop").do, "stop"); assert.match(busy("make it blue").say, /once it is done/); assert.match(busy("save it").say, /once it is done/);
  assert.equal(app("how is it going").do, undefined); assert.equal(app("stop"), null, "nothing runs: stop is somebody else's");
});
test("her model gets the program with a question about it, as much as fits", () => {
  const note = workshopNote({ name: "Tip", kind: "app", ask: "a tip calculator", code: "<p>one</p>\n".repeat(900) }, 1000); assert.ok(note.length < 1900); assert.match(note, /The rest does not fit/); assert.match(note, /reaches none of the owner's files/);
});
test("a plan for a website: start, more sites, and no start without a site", () => {
  const plan = { state: "plan", sites: ["target.com"] };
  for (const said of ["start", "go ahead", "yes", "looks good"]) assert.equal(siteTalk(said, plan)?.do, "start", said);
  assert.equal(siteTalk("start", { state: "plan", sites: [] }).do, "show"); assert.deepEqual(siteTalk("also check bestbuy.com", plan).sites, ["https://bestbuy.com/"]);
  assert.match(siteTalk("which one is cheaper", plan).say, /not looked yet/); assert.equal(siteTalk("how much is a tesla", plan), null);
});
test("a card's yes is never taken from the chat", () => {
  for (const said of ["yes", "go ahead", "buy it", "ok do it", "no"]) { const got = siteTalk(said, { state: "asking", sites: ["a.com"], card: true }); assert.equal(got?.do, "show", said); assert.match(got.say, /only take from the card/); }
  assert.equal(siteTalk("stop", { state: "running" }).do, "stop"); assert.match(siteTalk("how is it going", { state: "running", sites: ["a.com", "b.com", "c.com"], last: "Opened a.com" }).say, /on a\.com, b\.com and c\.com\. Last step: Opened a\.com/);
});
test("an order that names no website asks which one, and buys nothing", () => {
  for (const said of ["order me a pizza", "find me a cheap flight to denver", "book a table for two at olive garden friday at 7", "buy me a new phone charger", "fill out this form for me"]) { const wish = siteless(said); assert.ok(wish, said); assert.match(askSite(wish), /not .*yet.*Which website\?/); assert.match(askSite(wish, true), /on your PC/); }
  assert.match(askSite(siteless("can you buy this for me")), /Tell me what it is/);
  for (const said of ["buy milk", "order more milk", "find a hotel in miami", "can you order food", "order the numbers", "buy me some time", "remind me to book a flight", "book a table in excel", "order a pan on target.com"]) assert.equal(siteless(said), null, said);
});
test("the answer to which website", () => {
  assert.deepEqual(siteNamed("dominos.com").sites, ["https://dominos.com/"]); assert.deepEqual(siteNamed("try amazon").sites, ["https://amazon.com/"]); assert.ok(siteNamed("you pick").none); assert.ok(siteNamed("never mind").off);
  assert.equal(siteNamed("olive garden").unsure, "olive garden"); assert.equal(siteNamed("what time is it"), null);
});
test("a talk is still on a thing after a thanks or a question about it, not after another subject", () => {
  const made = { role: "assistant", source: "workshop", content: "Done." }, t = (...said) => ({ messages: [made, ...said.flatMap(content => [{ role: "user", content }, { role: "assistant", content: "Words." }])] });
  assert.ok(stillOn(t("thanks"), made)); assert.ok(stillOn(t("what does it do"), made)); assert.ok(!stillOn(t("whats the capital of france"), made));
  assert.equal(nearTo(t("a", "b", "c"), ["workshop"]), null); assert.equal(nearTo(t("a", "b", "c"), ["workshop"], 8).message, made);
});
