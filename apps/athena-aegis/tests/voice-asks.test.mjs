// VOICE-ASKS-1: what is said to her voice while she reads, and what only sounds like it.
import assert from "node:assert/strict";
import test from "node:test";
import { PHONE_VOLUME, parseVoiceAsk, steersHerVoice } from "../ui/voice-asks.mjs";
import { createHandsFree, isStop, judgeOver } from "../ui/hands-free.mjs";
import { parseAppRequest } from "../ui/app-asks.mjs";
import { nextPace, paceReply, parseSettingAsk } from "../ui/settings-asks.mjs";
import { makeTranslator } from "../ui/language.mjs";

const MEANT = {
  "pace -1": ["slow down", "slow down a bit", "slower", "a little slower please", "Too fast!", "you’re talking too fast", "not so fast", "speak slower", "más despacio", "langsamer"],
  "pace 1": ["faster", "speed up", "too slow", "a bit faster", "plus vite"],
  "volume -1": ["turn it down", "turn that down a bit", "too loud", "quieter please", "that's too loud", "leiser"],
  "volume 1": ["turn it up", "speak up", "louder", "I can't hear you", "too quiet", "più forte"],
  wait: ["wait", "Wait a second.", "hold on", "one moment", "just a minute", "pause", "hang on, please", "un momento"],
  "on true": ["keep reading", "read on", "carry on from where you left off", "read me the rest"],
  "on false": ["go on", "Okay, go on.", "continue", "keep going", "weiter"],
};
const name = ask => ask && [ask.does, ask.to ?? ask.sure].filter(part => part !== undefined).join(" ");
test("what is said to her voice is understood, in the languages of her menus too", () => {
  for (const [want, said] of Object.entries(MEANT)) for (const text of said) assert.equal(name(parseVoiceAsk(text)), want, text);
  for (const text of ["continue the story", "the car is too fast", "slow cooker recipes", "pause the timer", "turn it off", "turn down the job", "louder music", "is it too loud", "hold the door", "go on a trip", "how do I slow down", "", null]) assert.equal(parseVoiceAsk(text), null, String(text));
});
test("over her voice the short ones reach her, and a nod or her own echo still does not", () => {
  const saying = "Birds find their way in three ways, and they use all of them.";
  for (const text of ["Slower.", "Speak slower.", "Too fast.", "Speak up.", "Louder", "One moment."]) { assert.ok(steersHerVoice(text), text); assert.equal(judgeOver(text, saying), "cut", text); }
  for (const text of ["go on", "yes, continue", "okay", "mm-hmm"]) assert.equal(judgeOver(text, saying), "aside", text);
  assert.equal(judgeOver("slow down", "Then slow down before the bend."), "echo"); assert.ok(isStop("shh")); assert.ok(isStop("Shhhh!"));
});
test("a short word over her voice takes the floor and is passed on whole", async () => {
  const log = [], free = createHandsFree({ restart: async () => {}, listen: async () => null, transcribe: async () => "Slower.", keepLast() {}, echo() {}, saying: () => "Birds find their way.", ending: () => false, soften() {}, floor: () => log.push("floor"), words: text => log.push(text), lost: text => log.push(text) });
  free.start("over"); free.speech(); await free.utterance(1); assert.deepEqual(log, ["floor", "Slower."]);
});
test("once more at another speed, and her voice back on", () => {
  for (const text of ["say that again slower", "can you repeat that, but slower", "say it again slowly please", "once more, slower", "read that again a bit slower"]) assert.deepEqual(parseAppRequest(text), { do: "again", pace: -1 }, text);
  assert.deepEqual(parseAppRequest("text mom"), { do: "textWho" }); assert.equal(parseAppRequest("text size"), null);
  assert.deepEqual(parseAppRequest("repeat that faster"), { do: "again", pace: 1 }); assert.deepEqual(parseAppRequest("say that again"), { do: "again" });
  for (const text of ["start talking again", "you can talk again", "unmute yourself"]) assert.deepEqual(parseSettingAsk(text), { set: "aloud", to: true }, text);
});
test("every line she shows for it has its translation", async () => {
  const lines = [PHONE_VOLUME, "I wait. Say or type “go on”, and I read on.", "I read on as soon as it is written.", ...[-1, 1].flatMap(step => [.75, 1, 1.3].map(rate => paceReply(nextPace(rate, step), step)))];
  for (const code of ["es", "fr", "de", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const line of lines) assert.notEqual(say(line), line, `${code}: ${line}`); }
});
