/** PULSE-TALK-1, SCAN-TALK-1: what is said about Last 30 days and beside the scanner. */
import assert from "node:assert/strict";
import test from "node:test";
import { pulseTalk } from "../ui/pulse-talk.mjs";
import { scanTalk } from "../ui/scan-talk.mjs";

const story = (id, title, date, points, comments, sources = ["lemmy"]) => ({ id, sources, items: sources.map(source => ({ id, title, source, date, url: `https://lemmy.world/post/${id}`, text: "", engagement: { points, comments } })) });
const MONTH = { topic: "ozempic", today: "2027-01-02", at: null, read: "", statuses: [], stories: [story("a", "Ozempic wins over doctors", "2027-01-01", 300, 20), story("b", "Ozempic causes hair loss", "2026-12-29", 200, 90, ["lemmy", "hackernews"]), story("c", "Ozempic price cut to $199", "2026-12-10", 90, 9)] }, month = (words, more) => pulseTalk(words, { ...MONTH, ...more });
test("the last 30 days: one story, a week, a source, and no claim about what people think", () => {
  assert.equal(month("what's the biggest one").show, "a"); assert.equal(month("the second one").show, "b"); assert.equal(month("next", { at: "a" }).show, "b"); assert.equal(month("the one about hair loss").show, "b"); assert.equal(month("which has the most comments").show, "b"); assert.equal(month("open it", { at: "b" }).url, "https://lemmy.world/post/b");
  assert.match(month("only this week").say, /^2 stories/); assert.equal(month("only hacker news").only, "hackernews"); assert.match(month("what about reddit").say, /I don't look on Reddit/); assert.match(month("is that true", { at: "a" }).say, /I can't tell.*nobody checked/); assert.match(month("do people like it").say, /I can't say how people feel/);
  assert.deepEqual(month("what about mounjaro"), { search: "mounjaro" }); assert.deepEqual(month("look at wegovy again"), { search: "wegovy" }); assert.deepEqual(month("search again"), { search: "ozempic" }); assert.match(month("which one is the biggest", { stories: [] }).say, /no public story about ozempic/);
  for (const other of ["what about 2 pm", "what about tomorrow", "i was on tiktok all day", "search the web for boots", "look up at the sky", "play it on youtube", "what time is it", "add milk to my list", "remind me to call mom"]) assert.equal(month(other), null, other);
});
test("the scanner: how, how many, what it reads, and nothing it cannot do", () => {
  const say = (words, on) => scanTalk(words, on); assert.match(say("how do i do this").say, /Lay the paper flat/); assert.equal(say("take the picture").press, "camera"); assert.equal(say("open my photos").press, "choose"); assert.match(say("it has 5 pages").say, /one PDF/); assert.match(say("it has 80 pages").say, /At most 60/); assert.match(say("can you read handwriting").say, /often not at all/);
  assert.match(say("can you read what it says").say, /Scan it first/); assert.equal(say("can you read what it says", { count: 1 }).press, "ask"); assert.match(say("how do i send it to my wife").say, /I don't send papers by myself/); assert.match(say("it came out crooked").say, /by myself/); assert.deepEqual(say("it came out crooked", { count: 1 }).said, { do: "edges" }); assert.match(say("do i need an app for this").say, /^No\./); assert.match(say("start over").say, /begin fresh/);
  for (const other of ["how high do I set the stove", "how far do I run on average", "what's the best way to cook rice", "turn it up", "what's the weather", "read my email"]) assert.equal(say(other), null, other);
});
