/** STAGE-TALK-1: what is said to an open teleprompter and to the rep counter. */
import assert from "node:assert/strict";
import test from "node:test";
import { prompterTalk, repsTalk, speechAfter, speechNote } from "../ui/stage-talk.mjs";
import { parsePrompterRequest } from "../ui/prompter-source.mjs";

const SPEECH = "Good evening, everybody. We are here for Anna and Bob. Please raise your glasses.", on = { text: SPEECH, pace: 130, rolling: false, where: "", mirror: false }, blank = { ...on, text: "" };
const speak = words => prompterTalk(words, on), first = words => prompterTalk(words, blank);

test("the speech itself goes onto the empty teleprompter, and everyday sentences do not", () => {
  const words = "Hello everyone and welcome to my wedding. Thank you for coming."; assert.equal(first(words).text, words); assert.match(first(words).say, /11 words, about 5 seconds\. Press Start/);
  assert.equal(first("here's my speech: Dear friends, it is good to see you").text, "Dear friends, it is good to see you");
  for (const other of ["my name is John Smith", "remind me to call mom tomorrow at 9", "write a toast for my brother's wedding", "what's the weather", "split 86.40 between 3 but i had the wine for 12 so i pay that extra", "I would like to plan a trip for my family to the coast", "hello", "thank you so much"]) assert.equal(first(other), null, other);
  assert.match(first("how long will it take").say, /nothing on the teleprompter yet/); assert.equal(parsePrompterRequest("put my speech on the teleprompter: good evening friends, tonight we celebrate")?.text, "good evening friends, tonight we celebrate");
});
test("how long it takes, and the pace that fits the time", () => {
  assert.match(speak("how long will it take").say, /^14 words, about 6 seconds to say at 130 words a minute\.$/); assert.match(speak("how many words is it").say, /^14 words/);
  const script = Array.from({ length: 300 }, () => "word").join(" "), long = { ...on, text: script }; const fits = prompterTalk("i only have 2 minutes", long); assert.equal(fits.pace, 150); assert.match(fits.say, /150 words a minute now, so 300 words take about 2 minutes\./);
  assert.match(prompterTalk("can i say it in one minute", long).say, /too much for 1 minute: 300 words would need 300 words a minute.*Leave out about 150 words/); assert.match(prompterTalk("make it 20 minutes long", long).say, /short for that/);
});
test("the words are changed, and everything can be taken back", () => {
  assert.equal(speak("add God bless you all at the end").text, `${SPEECH}\n\nGod bless you all`); assert.equal(speak("take out the last sentence").text, "Good evening, everybody. We are here for Anna and Bob.");
  assert.equal(speak("change Bob to Ben").text, SPEECH.replace("Bob", "Ben")); assert.equal(speak("change Lisa to Ben"), null); assert.deepEqual([speak("take it off").press, speak("bring it back").press], ["clear", "back"]);
  assert.deepEqual(speak("the text is too small").adjust, { size: 1 }); assert.deepEqual(speak("mirror it").adjust, { mirror: true }); assert.equal(speak("it's going too fast").press, "slower"); assert.equal(speak("can you speed it up").press, "faster"); assert.equal(speak("read it to me").aloud, true);
  assert.match(speak("does it follow my voice").say, /^No, it rolls evenly/); assert.match(speechNote("make it a bit shorter", SPEECH), /^This is my speech/); assert.equal(speechNote("what's the weather", SPEECH), ""); assert.equal(first("bring it back").press, "back");
  for (const use of ["use that one", "that's better, put it on", "use the shorter one"]) assert.deepEqual(speechAfter(use, on), { last: true }, use); assert.equal(speechAfter("take it off", on).press, "clear"); for (const other of ["use less sugar", "put it on my list", "thanks", "what's the weather"]) assert.equal(speechAfter(other, on), null, other);
});
test("the rep counter changes the exercise and the goal, and says how far it is", () => {
  const at = { move: "pushup", goal: 0, count: 0, running: false, done: false }, say = (words, now = at) => repsTalk(words, now);
  assert.deepEqual(say("do squats instead").open, { move: "squat", goal: 0 }); assert.deepEqual(say("count to 20").open, { move: "pushup", goal: 20 }); assert.deepEqual(say("no, 15 lunges").open, { move: "lunge", goal: 15 }); assert.deepEqual(say("15 reps").open, { move: "pushup", goal: 15 });
  assert.match(say("how many did i do").say, /not counted any yet/); assert.match(say("how many so far", { ...at, running: true, count: 7 }).say, /^7 push-ups so far\.$/); assert.match(say("how many was that", { ...at, done: true, count: 12 }).say, /^12 push-ups\. Say “write it down”/);
  assert.match(say("it's not counting").say, /Turn on camera.*head to toe.*Lie sideways/); assert.match(say("am i doing it right").say, /I only count/); assert.equal(say("how many did i do yesterday"), "how many push-ups did i do yesterday"); assert.equal(say("save it"), null);
  for (const other of ["what's 20 plus 5", "tell me a joke", "how many calories in an egg", "i did my homework", "count the words", "what can you do"]) assert.equal(say(other), null, other);
});
