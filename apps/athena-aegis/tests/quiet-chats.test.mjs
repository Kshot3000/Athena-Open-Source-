// QUIET-CHATS-1: one sore line no longer takes the whole chat out of what she knows; a secret still does.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { earlierStatements, quietChat, quietLine, statementsIn } from "../ui/earlier-chats.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";
import { parseToldAsk } from "../ui/told.mjs";

const NOW = new Date(2027, 0, 1, 14);
const chat = (id, ...lines) => ({ id, title: "x", messages: lines.flatMap((content, at) => [{ role: "user", content, ts: new Date(2026, 11, 30, 9, at) }, { role: "assistant", content: "I see.", ts: new Date(2026, 11, 30, 9, at) }]) });
const told = (...chats) => earlierStatements(chats, screenInput).map(each => each.text);
const ROSA = chat("a", "hi im rosa", "my mom lives with us now she has dementia", "i teach second grade", "my son mateo plays trumpet", "i hate mushrooms", "my grandpa died last week");

test("a chat with mushrooms, dementia and a loss in it is still remembered, without the illness and the loss", () => {
  const lines = told(ROSA);
  for (const line of ["hi im rosa", "i teach second grade", "my son mateo plays trumpet", "i hate mushrooms"]) assert.ok(lines.includes(line), line);
  assert.ok(!lines.some(line => /grandpa|dementia/.test(line)));
});
test("a secret, a present, violence and a very dark day keep the whole chat out", () => {
  for (const first of ["im cheating on my wife", "i want to get my wife a necklace", "gift ideas for my husband", "dont tell my mom but i moved in with alex", "my husband hits me", "i want to kill myself", "we are getting divorced", "i think im gay", "i relapsed last night", "its a surprise party for my mom"]) assert.deepEqual(told(chat("a", first, "her name is Sandra and i see her on tuesdays")), [], first);
  const cared = chat("a", "i cant do this anymore", "my sister lives in ohio"); cared.messages[1].care = "low"; assert.deepEqual(told(cared), []);
  const diary = chat("a", "i weigh 180 pounds", "my sister lives in ohio"); diary.messages[1].source = "track"; assert.deepEqual(told(diary), ["my sister lives in ohio"]);
  assert.deepEqual(earlierStatements([ROSA], screenInput, { aside: new Set(["a"]) }), []);
});
test("what goes on from a sore line stays out with it", () => {
  assert.deepEqual(told(chat("a", "my dad has cancer", "he starts treatment on monday and im going with him", "my sister lives in ohio")), ["my sister lives in ohio"]);
  assert.deepEqual(told(chat("a", "My name is Rosa. My dad died in May. I miss his garden.")), []);
});
test("everyday words are no secret", () => {
  for (const line of ["i hate mushrooms", "my car broke down on the highway", "i have to get my son from school at 3", "im drinking more water now", "i like sad movies a little", "i bought a house"]) assert.ok(!quietChat(chat("a", line)), line);
  for (const line of ["i hate mushrooms", "my car broke down", "i take blood pressure pills every morning", "im drinking more water"]) assert.ok(!quietLine(line), line);
  for (const line of ["i hate my life", "im so lonely", "my dad has cancer", "i got laid off", "my mom has dementia", "i hate it here", "my grandma is in hospice", "i owe my brother money", "im pregnant"]) assert.ok(quietLine(line), line);
});
test("questions without a question mark are no statements, and a name she knows counts without a my", () => {
  for (const line of ["whats my sons name", "wheres my car", "hows my mom doing", "whos my dentist"]) assert.deepEqual(statementsIn(line), [], line);
  assert.deepEqual(statementsIn("im allergic to shellfish"), ["im allergic to shellfish"]); assert.deepEqual(statementsIn("im sad"), []);
  const lines = told(ROSA, chat("b", "mateo has a concert friday", "marie curie was great")); assert.ok(lines.includes("mateo has a concert friday")); assert.ok(!lines.includes("marie curie was great"));
});
test("what was told is there when it is asked for, typed as people type", () => {
  const facts = earlierStatements([ROSA, chat("b", "mateo has a concert friday", "i dont like olives", "i love sushi", "my back hurts a lot its a herniated disc", "my grandma lives with us now")], screenInput).map(({ text, ts }) => ({ text, ts })), ask = said => parseToldAsk(said, facts, NOW)?.answer ?? null;
  for (const [said, want] of [["what's my name", /^Your name is Rosa\./], ["what's my sons name", /^Your son's name is Mateo\./], ["what do i do for work", /^You teach second grade\./], ["what's my job", /second grade/], ["where do i work", /second grade.*At which school/], ["what grade do i teach", /“I teach second grade\.”/],
    ["what instrument does mateo play", /“My son Mateo plays trumpet\.”/], ["does my son play an instrument", /trumpet/], ["do i like mushrooms", /“I hate mushrooms\.”/], ["what foods do i hate", /mushrooms[\s\S]*olives/], ["what foods do i like", /sushi/],
    ["when is mateos concert", /“Mateo has a concert Friday\.”/], ["who lives with us", /My grandma lives with us/], ["what do you know about mateo", /trumpet[\s\S]*concert/], ["do you remember my grandma", /lives with us/], ["what did i tell you about my back", /herniated disc/]]) assert.match(ask(said) ?? "", want, said);
  for (const said of ["do i like jazz", "when is easter sunday", "do you know beyonce", "what does messi play", "what sport does lucy play", "what do you know about rome", "i like mushrooms"]) assert.equal(ask(said), null, said);
});
test("a new job ends the old one", () => {
  const facts = [{ text: "i teach second grade", ts: 1 }, { text: "i got a new job im a principal now", ts: 2 }];
  assert.match(parseToldAsk("what do I do for work", facts, NOW).answer, /^You're a principal\./);
});
test("app.js gives her every chat and lets the rules here sort them", () => {
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /earlierStatements\(state\.threads,screenInput,\{aside:state\.earlier\.aside\}\)/);
});
