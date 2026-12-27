// PROMPTER-1: what stands on the teleprompter, how long it takes, and which sentences are its own.
import assert from "node:assert/strict";
import test from "node:test";
import { PACE, PROMPTER_KEY, SIZES, clockText, createPrompter, linesOf, scriptFrom, secondsFor, tidyScript, wordsIn } from "../ui/prompter-logic.mjs";
import { hearPrompter, lastScript, parsePrompterRequest, prompterAnswer } from "../ui/prompter-source.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const store = value => { const map = new Map(value === undefined ? [] : [[PROMPTER_KEY, value]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };

test("words are counted as they are said, and notes are not", () => {
  assert.equal(wordsIn("Don't stop. [Wait for the laugh] It's 1,200 miles!"), 5); assert.equal(wordsIn("[only a note]"), 0); assert.equal(wordsIn(""), 0); assert.ok(wordsIn("今日は皆さん、ありがとうございます") > 3);
  assert.equal(secondsFor(130, 130), 60); assert.deepEqual([0, 59.6, 75, 3725].map(clockText), ["0:00", "1:00", "1:15", "62:05"]);
});
test("a script is cut into lines, breaths and notes", () => {
  assert.equal(tidyScript(" One\r\n\r\n\r\n\r\n two \u200b\tthree \n"), "One\n\ntwo three");
  assert.deepEqual(linesOf("Hello. [Smile] Welcome.\n\n[Raise glass]\nCheers"), [
    { parts: [{ text: "Hello. " }, { text: "Smile", cue: true }, { text: " Welcome." }], breath: false }, { parts: [{ text: "Raise glass", cue: true }], breath: true }, { parts: [{ text: "Cheers" }], breath: false }]);
  assert.deepEqual(linesOf("An open [ bracket"), [{ parts: [{ text: "An open [ bracket" }], breath: false }]); assert.deepEqual(linesOf(" \n "), []);
});
test("what she wrote comes without its signs and her question", () => {
  assert.equal(scriptFrom("Here is your speech:\n\n## Welcome\n\n**Dear all,** I am *glad*.\n\n---\n\n- First, thanks.\n1. Then [this](https://a.b/c).\n\n**[Pause]**\n\nWould you like it shorter?"), "Welcome\n\nDear all, I am glad.\n\nFirst, thanks.\n1. Then this.\n\n[Pause]");
  const chat = [{ role: "assistant", content: "Good evening." }, { role: "user", content: "thanks" }, { role: "assistant", source: "clock", content: "It is 5." }];
  assert.equal(lastScript(chat), "Good evening."); assert.equal(lastScript(chat, "A file."), "Good evening."); assert.equal(lastScript(chat, "A file.", true), "A file."); assert.equal(lastScript([], "A file."), "A file."); assert.equal(lastScript([]), "");
});
test("the words are kept, the ones before come back, and a broken store does no harm", () => {
  const storage = store(), one = createPrompter({ storage }), kept = KEPT.find(({ id }) => id === "prompter"); assert.deepEqual(kept.keys, [PROMPTER_KEY]); one.set({ pace: 150 }); assert.equal(countKept(kept, storage), 0);
  assert.equal(one.put("  "), false); one.put("First."); one.put("First."); assert.equal(one.before, ""); one.put("Second."); assert.equal(one.before, "First."); assert.equal(countKept(kept, storage), 2); one.bringBack(); assert.deepEqual([one.text, one.before], ["First.", "Second."]);
  one.clear(); assert.deepEqual([one.text, one.before], ["", "First."]); one.bringBack(); assert.deepEqual([one.text, one.before], ["First.", ""]);
  const again = createPrompter({ storage }); assert.deepEqual([again.text, again.pace], ["First.", 150]); again.set({ pace: 9999, size: -4 }); assert.deepEqual([again.pace, again.size], [PACE.most, 0]); again.set({ size: 99 }); assert.equal(again.size, SIZES.length - 1); again.forget(); assert.equal(storage.getItem(PROMPTER_KEY), null);
  for (const broken of ["{", "null", "[]", '{"text":3,"pace":"x","size":null,"mirror":1}']) { const bad = createPrompter({ storage: store(broken) }); assert.deepEqual([bad.text, bad.pace, bad.size, bad.mirror], ["", PACE.usual, 2, false], broken); }
  const full = createPrompter({ storage: { getItem: () => null, setItem() { throw new Error("full"); } } }); assert.equal(full.write("x"), false); assert.equal(full.text, "x"); assert.ok(CHILD_SCREENS.includes("nav-prompter"));
});
test("which sentences are about it", () => {
  for (const said of ["teleprompter", "Open the teleprompter, please", "I need a teleprompter for my speech", "use the autocue", "help me read my speech on camera", "read my toast from the teleprompter", "abre el teleprompter", "ouvre le prompteur", "öffne den Teleprompter", "apri il gobbo", "abra o teleprompter"]) assert.deepEqual(parsePrompterRequest(said), {}, said);
  for (const said of ["Great, put that on the teleprompter", "can you use this as my teleprompter script", "turn it into a teleprompter script", "scroll it while I read", "put the speech on the teleprompter"]) assert.deepEqual(parsePrompterRequest(said), { last: true }, said);
  assert.deepEqual(parsePrompterRequest("put this document on the teleprompter"), { last: true, file: true });
  assert.deepEqual(parsePrompterRequest("Teleprompter: Good evening, everybody.\nIt’s late!"), { text: "Good evening, everybody.\nIt’s late!" }); assert.deepEqual(parsePrompterRequest("put this on the teleprompter: thank you all"), { text: "thank you all" });
  for (const said of ["what is a teleprompter", "how much does a teleprompter cost", "write a speech for my teleprompter", "best teleprompter for youtube", "read a speech by Lincoln", "write a toast", "read it to me", "put that on my list", "scroll down", ""]) assert.equal(parsePrompterRequest(said), null, said);
  for (const said of ["open the teleprompter", "take me to the teleprompter", "put that on the teleprompter"]) assert.equal(routeOf(said), "prompter", said);
});
test("what may be said while it rolls", () => {
  for (const [said, want] of [["Pause.", { do: "stop" }], ["Athena, slower", { pace: -1 }], ["a little bit faster", { pace: 1 }], ["go on", { do: "go" }], ["from the top", { do: "top" }], ["make it bigger", { size: 1 }], ["back one line", { jump: -1 }], ["next paragraph", { jump: 1 }]]) assert.deepEqual(hearPrompter(said), want, said);
  for (const said of ["what's the weather", "stop the timer", "faster than light", ""]) assert.equal(hearPrompter(said), null, said);
});
test("she says what is on it and nothing more", () => {
  assert.match(prompterAnswer("", true), /^There is nothing to put/); assert.match(prompterAnswer("", false), /^Here is the teleprompter\. Paste/); assert.match(prompterAnswer("Hi", false), /what you had on it/); assert.match(prompterAnswer("Hi all", true), /^It is on the teleprompter\. /); assert.match(prompterAnswer("word ".repeat(650), true, 130), /about 5 minutes/);
});
