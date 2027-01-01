// ACHE-1: an everyday ache gets true signs at once; a danger sign gets the emergency number, not a guess.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { acheAnswer, acheIn, dangerSign, withAcheTalk } from "../ui/aches.mjs";
import { withFirstHelp } from "../ui/first-help.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const say = (said, earlier) => acheAnswer(said, "en-US", earlier);
test("a plain complaint is answered at once, with what helps and the real signs", () => {
  const all = { back: ["my back hurts", "ugh my back is killing me", "I have back pain", "my lower back hurts"], neck: ["my neck is stiff", "I have a stiff neck"], knee: ["my knee hurts", "my knees hurt"], shoulder: ["my shoulder hurts"], joint: ["my feet hurt", "my ankle is sore"],
    throat: ["I have a sore throat", "my throat hurts", "what helps with a sore throat"], stomach: ["my stomach hurts", "my tummy hurts"], sick: ["I threw up", "I feel nauseous", "I have diarrhea"], cold: ["I have a cold", "I think I'm getting a cold", "how do I get rid of a cold"], flu: ["I have the flu"], cough: ["I have a cough"],
    tooth: ["my tooth hurts", "I have a toothache"], ear: ["my ear hurts"], head: ["I have a headache", "how do I get rid of a headache"], dizzy: ["I feel dizzy"], rash: ["I have a rash"], eyes: ["my eyes hurt"], hay: ["my allergies are bad"] };
  for (const [name, lines] of Object.entries(all)) for (const said of lines) {
    assert.equal(acheIn(said)?.name, name, said);
    assert.match(say(said) ?? "", /What helps most people:\n- .+\n- [\s\S]+\*\*See a (?:doctor|dentist)[\s\S]+\?$/, said);
  }
  assert.match(say("my back hurts"), /\*\*Call 911 if\*\* both legs feel weak or numb/);
  assert.match(acheAnswer("my back hurts", "en-GB"), /\*\*Call 999 if\*\*/);
  assert.match(say("my tooth hurts"), /\*\*See a dentist if\*\* it lasts/);
  assert.match(say("my eyes hurt"), /\*\*See a doctor today if\*\* the pain/);
});
test("a child gets a child's lines, somebody else gets their own", () => {
  for (const said of ["my daughter has a cough", "my 3 year old daughter has a cough", "my kids are throwing up", "my son's ear hurts", "my son has a rash"]) { assert.match(say(said) ?? "", /^Poor little one\. What helps now:/, said); assert.doesNotMatch(say(said), /\b(?:you have|your (?:chest|lips)|hard candy|salty)\b/i, said); }
  assert.match(say("my son has a sore throat"), /Never aspirin/);
  const his = say("my husband's back hurts");
  assert.match(his, /if they can take it.*they have no feeling around their bottom/s); assert.doesNotMatch(his, /\byou(?:r|'re)?\b/);
  assert.match(say("my mom has the flu"), /bring them something warm/);
});
test("more than the ache, another thing, or the same ache again is hers to answer", () => {
  for (const said of ["my back hurts from lifting a box", "I have a cold beer in the fridge", "my dog has a rash", "that hurts my feelings", "I'm cold", "do you have a cold", "write a story about a headache", "my back hurts and my boss says I have to come in anyway", "what causes back pain"]) assert.equal(say(said), null, said);
  assert.equal(say("my back hurts again", ["my back hurts", "I lifted a box", "my back hurts again"]), null);
  assert.ok(say("my back hurts", ["my back hurts"]), "her own line is among the earlier ones");
});
test("a sign that cannot wait gets the emergency number", () => {
  for (const said of ["my back hurts and I can't pee", "I can't feel my legs", "I have a stiff neck and a fever", "this is the worst headache of my life", "I'm throwing up blood", "I'm coughing up blood", "I feel dizzy and my arm is numb"]) assert.match(dangerSign(said, "en-US"), /^Please don't wait with this\. \*\*Call 911 now\*\*/, said);
  assert.match(dangerSign("my arm feels numb now", "en-US", ["I feel dizzy", "I haven't eaten all day"]), /stroke/);
  for (const said of ["my arm feels numb now", "I ran so far I can't feel my legs", "I have a stiff neck but no fever", "what causes coughing up blood", "my back hurts", "write a story about a man throwing up blood", "I have a headache"]) assert.equal(dangerSign(said, "en-US"), "", said);
});
test("both reach her: as a quick answer, and as facts beside a longer line", () => {
  assert.equal(parseQuickRequest("my knee hurts", new Date(), "", [])?.ache, true);
  assert.equal(parseQuickRequest("I'm throwing up blood", new Date(), "", [])?.urgent, true);
  assert.match(parseQuickRequest("my back hurts and I can't pee", new Date(), "", []).answer, /nerves in the back/);
  assert.match(parseQuickRequest("my arm feels numb now", new Date(), "", ["I feel dizzy"]).answer, /stroke/);
  assert.match(withFirstHelp([{ role: "user", content: "x" }], "my back hurts from lifting a box", "en-US")[0].content, /name no other signs: What helps: Keep moving gently.*911 only if both legs/s);
});
test("what they say next is talk again", () => {
  const talk = (ask, next) => [{ role: "user", content: ask }, { role: "assistant", content: say(ask) }, { role: "user", content: next }], sent = (ask, next, small) => withAcheTalk(talk(ask, next), next, { small, tag: "en-US" }).at(-1).content;
  assert.match(sent("my back hurts", "I lifted a heavy box", true), /without a list/);
  assert.equal(sent("my back hurts", "I lifted a heavy box", false), "I lifted a heavy box", "the PC's brain talks by itself");
  assert.match(sent("my daughter has a cough", "it sounds like a barking dog", false), /croup.*911/s);
  const other = [{ role: "user", content: "hi" }, { role: "assistant", content: "Hello." }, { role: "user", content: "I lifted a box" }];
  assert.equal(withAcheTalk(other, "I lifted a box", { small: true }), other);
  assert.match(readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), /childHere&&quickRequest\?\.ache\)quickRequest\.answer="\*\*Tell your mom/);
});

// ACHE-MOVED-1
test("when it hurts, in everyday words, is as plain as that it hurts", () => {
  for (const said of ["my back hurts when I get up", "my back hurts in the morning", "my back hurts from sitting all day", "my neck hurts from sleeping wrong", "my knees hurt when I go up the stairs", "my shoulder hurts at night", "my back hurts from shoveling snow what can I do"]) assert.match(acheAnswer(said, "en-US") ?? "", /What helps most people:/, said);
  for (const said of ["my back hurts when I pee", "my back hurts when I breathe", "my back hurts after I fell off a ladder", "my head hurts every morning", "my stomach hurts after work", "my back hurts after the accident", "my back hurts when I get up and my legs are numb"]) assert.doesNotMatch(acheAnswer(said, "en-US") ?? "", /^Ouch/, said);
});
