// FULL-PAGES-1: the pages with a lot on them, asked about in the chat.
import assert from "node:assert/strict";
import test from "node:test";
import { createFamily } from "../ui/family-tree.mjs";
import { answerFamily, parseFamilyRequest } from "../ui/family-source.mjs";
import { layWords } from "../ui/poster-logic.mjs";
import { parsePosterRequest } from "../ui/poster-source.mjs";
import { asksHowLong, howLong } from "../ui/prompter-source.mjs";
import { parseResumeTalk, answerResumeTalk } from "../ui/resume-talk.mjs";
import { cleaned } from "../ui/resume-store.mjs";
import { ROUTINE_LIMITS, parseRoutineCommand } from "../ui/routines.mjs";
import { createScores } from "../ui/scores-game.mjs";
import { answerScore, parseScoreRequest } from "../ui/scores-source.mjs";
import { offWheel, wheelTold } from "../ui/wheel-source.mjs";

test("a long wish for a poster is a poster", () => {
  const got = parsePosterRequest("make a poster for the 27th annual Springfield neighborhood summer block party and potluck dinner on saturday june 19 from 11 am to 9 pm, bring a chair, a dish to share and a friend");
  assert.equal(got?.design, "event"); assert.match(got.texts.title, /^27th annual .* potluck dinner$/); assert.match(got.texts.details, /chair/);
});
test("the hour on a poster stays on one line", () => { const { lines } = layWords({ w: 11, h: 100, size: 1, font: "bold" }, "From 11 AM to 9 PM", text => text.length); assert.ok(lines.length > 1 && lines.every(line => !/^PM/.test(line)), lines.join("|")); });
test("who stands last, and who has the fewest points", () => {
  const scores = createScores({}), say = said => { const wish = parseScoreRequest(said, scores); return wish && answerScore(wish, scores).text; };
  scores.begin(["Anna", "Ben", "Mr. Featherstonehaugh"]); scores.add(0, 9); scores.add(1, 4); scores.add(2, 7);
  assert.match(say("who has the fewest points"), /^Fewest points: Ben, 4\./); assert.match(say("who's in last place"), /^Last place: Ben, 4\./); assert.match(say("who's winning"), /^Anna leads/);
  scores.lowest(true); assert.match(say("who is losing"), /^Last place: Anna, 9\./); assert.match(say("who has the lowest score"), /^Fewest points: Ben, 4\./);
});
test("how many are in the family tree, and two with one name", () => {
  const family = createFamily({}), ask = said => { const wish = parseFamilyRequest(said, family); return wish && answerFamily(wish, family).text; };
  const me = family.start({ first: "Kim", last: "Park" }); void me;
  for (const said of ["how many people are in my family tree", "how big is my family tree"]) assert.equal(ask(said), "There is one person in your family tree.", said);
});
test("what is on the wheel", () => {
  assert.equal(wheelTold("what's on the wheel?", ["Pizza", "Tacos"]), "On the wheel: Pizza, Tacos."); assert.equal(wheelTold("how many names are on the wheel", ["A", "B"]), "There are 2 things on the wheel.");
  assert.equal(wheelTold("who's on the wheel", Array.from({ length: 30 }, (_, n) => `N${n}`)).match(/^- /gm).length, 30); assert.equal(wheelTold("what's on the wheel", []), null); assert.equal(wheelTold("what's on tv", ["A"]), null);
  assert.deepEqual(offWheel("take pizza off the wheel"), { out: "Pizza" }); assert.equal(offWheel("take the wheel"), null); assert.equal(offWheel("take out the trash"), null);
});
test("how long the speech is", () => {
  for (const said of ["how long is my speech?", "how long does my toast take", "how many words are in my speech"]) assert.ok(asksHowLong(said), said);
  for (const said of ["how long is the Gettysburg address", "how long is a speech in congress", "how long should my speech be"]) assert.ok(!asksHowLong(said), said);
  assert.equal(howLong("one two three ".repeat(130)), "On the teleprompter: 390 words, about 3:00 to say at 130 words a minute.");
});
test("a full resume is told in lines one can read, and skills go on and off by name", () => {
  const did = "Led a team of 12.\nKept the books.", jobs = n => Array.from({ length: n }, () => ({ role: "Cook", at: "Joe's", when: "2020", did })); let now = cleaned({ name: "Maria", skills: "Excel", jobs: jobs(1) });
  const store = { get now() { return now; }, keep: next => { now = cleaned({ ...now, ...next }); return true; } }, tell = () => answerResumeTalk({ do: "tell" }, store).text;
  assert.match(tell(), /Cook at Joe's, 2020: Led a team of 12\. Kept the books\.$/m); now = cleaned({ name: "Maria", jobs: jobs(12).map(job => ({ ...job, did: did.repeat(4) })) }); assert.ok(!tell().includes("Led a team")); assert.match(tell(), /open my resume/);
  const full = cleaned({ name: "Maria", skills: "Excel" }); assert.deepEqual(parseResumeTalk("add forklift driving to my skills", full, null), { do: "list", list: "skills", items: ["Forklift driving"] }); assert.equal(parseResumeTalk("take excel off my skills", full, null).do, "out");
  assert.equal(parseResumeTalk("add forklift driving to my skills", cleaned(null), null), null); assert.equal(parseResumeTalk("add milk to my shopping list", full, null), null);
});
test("forty routines, and what comes every week", () => { assert.equal(ROUTINE_LIMITS.routines, 40); assert.equal(parseRoutineCommand("what do i have to do every week", new Date(2026, 11, 31))?.action, parseRoutineCommand("what are my routines", new Date(2026, 11, 31)).action); });
