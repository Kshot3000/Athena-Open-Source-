// PASSWORD-REAL-1: new passwords as people ask for them, and the one on the
// page changed, judged and copied by saying so. No password is ever in an answer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { changedTo, passwordTalking } from "../ui/password-does.mjs";
import { judged, passwordReal, strongOf } from "../ui/password-real.mjs";

const words = { last: {} }, chars = { last: { kind: "characters", length: 20, signs: true } }, pin = { last: { kind: "pin", length: 4 } };

test("asked for in any words", () => {
  for (const [ask, wish] of [
    ["come up with a wifi password my guests can remember", { kind: "words", wifi: true }], ["give me 5 passwords", {}], ["can you think of a good password for my bank", {}], ["password ideas", {}], ["I need like 3 new passwords for work", {}],
    ["I need a code for the garage door", { kind: "pin" }], ["give me a 4 digit code for the gate", { kind: "pin", length: 4 }], ["make a passphrase with 4 words", { kind: "words", length: 4 }], ["what's a good password for Netflix", {}],
    ["make me a 16 character password with no symbols", { kind: "characters", length: 16, signs: false }], ["give me a strong password and put it in my notes", {}],
  ]) assert.deepEqual(passwordReal(ask)?.wish, wish, ask);
  assert.match(passwordReal("make a list of passwords").text, /one at a time/); assert.match(passwordReal("give me 5 passwords").text, /one at a time/); assert.match(passwordReal("give me a strong password and put it in my notes").text, /not in your notes/); assert.match(passwordReal("make me a wifi password").text, /QR code/);
});

test("another matter is left alone", () => {
  for (const ask of ["I forgot my password", "what's my netflix password", "change my wifi password", "show me my saved passwords", "what is a password manager", "should I change my passwords every month", "how do I put a password on my phone", "make a password protected zip", "write a poem about a password",
    "make a password generator in python", "find a pin", "I need a pin for my corkboard", "show me a pin on the map", "make me a code for a discount", "give me the code for the script", "what's the code for Germany", "is Denver a good city", "is pizza bad", "how long would it take to drive there", "copy it", "make it longer", "is it good", "how about 16",
    "I need a number for a plumber", "make me a sandwich", "is that ok", "why is that bad"]) assert.equal(passwordReal(ask), null, ask);
});

test("one that somebody thought of is judged, and is dots in the chat", () => {
  for (const [ask, hide, told] of [["is password123 a good password", "password123", /every list/], ["is hunter2 a strong password?", "hunter2", /too short/], ["is Fluffy2019 a good password", "Fluffy2019", /a year behind/], ["is 1234 a good pin", "1234", /first that anybody tries/], ["is 1987 a good pin", "1987", /birth year/], ["is kT9$wq2Lm!xZ4 a strong password", "kT9$wq2Lm!xZ4", /Nothing stands out/]]) {
    const hit = passwordReal(ask); assert.equal(hit?.hide, hide, ask); assert.match(hit.text, told, ask); assert.ok(!hit.text.includes(hide)); }
  assert.equal(passwordReal("what about Rex2015", { judge: true }).hide, "Rex2015"); assert.equal(passwordReal("what about Denver", { judge: true }), null); assert.match(passwordReal("how long would it take to crack", { judge: true }).text, /lists/); assert.deepEqual(passwordReal("ok make one", { judge: true }).wish, {});
  for (const bad of ["qwerty1", "aaaaaaaa", "Sunshine1", "Rex2015!", "7777", "4321", "121212", "letmein", "butterfly"]) assert.notEqual(judged(bad), "", bad);
});

test("the one on the page: what a site insists on", () => {
  const site = (ask, now) => passwordReal(ask, now);
  assert.match(site("it has to have a number and a capital letter", words).text, /already/); assert.match(site("at least 12 characters", words).text, /long enough/); assert.match(site("it must be at least 8 characters", chars).text, /long enough/);
  assert.deepEqual(site("they don't allow symbols", words).wish, { kind: "characters", signs: false, length: undefined }); assert.equal(site("it says it needs a special character", words).wish.signs, true); assert.equal(site("max 10 characters", chars).wish.length, 10); assert.equal(site("it has to be at least 25 characters", chars).wish.length, 25);
  assert.equal(site("no capital letters", words).wish.number, false); assert.equal(site("too easy", pin).wish.length, 6); assert.equal(site("I can't type that on my TV", chars).wish.kind, "words"); assert.equal(site("I can't type that on my TV", words).wish.length, 4);
});

test("the one on the page: kept, read, judged", () => {
  for (const [ask, told] of [["save it as netflix", /keep no passwords/], ["read it to me slowly", /never say/], ["what was the password", /never say/], ["put my dog's name in it", /on purpose/], ["no dashes", /just as strong/], ["in spanish", /English words/], ["what if I forget it", /on paper/]]) assert.match(passwordReal(ask, words).text, told, ask);
  assert.match(strongOf({}), /^Strong\. .*about 45 years/); assert.match(strongOf({ kind: "pin", length: 4 }), /^A PIN of 4 digits/); assert.ok(passwordReal("how strong is it", words).text.startsWith("Strong"));
  for (const [ask, key] of [["copy it", "copy"], ["make a QR code for it", "wifi"], ["add it to a QR code", "wifi"], ["go back to the last one", "back"], ["I liked the first one better", "back"]]) assert.equal(passwordReal(ask, words)[key], true, ask);
  for (const ask of ["what's the weather", "add milk", "remind me at 5", "write a poem", "how are you", "thanks", "read me the news", "set a timer for 10 minutes", "save my notes", "make a poster for my yard sale", "play some music", "is it going to rain"]) assert.equal(passwordReal(ask, words), null, ask);
});

test("her answer says what changed", () => {
  assert.equal(changedTo({}, { kind: "words", length: 6 }), "Here is a longer one, with 6 words."); assert.equal(changedTo({ length: 3 }, { kind: "words", length: 2 }), "Shorter than 3 words would not be safe. Here is another one."); assert.equal(changedTo({}, {}), "Here is another one.");
  assert.equal(changedTo({}, { kind: "pin" }), "Here is a PIN instead, with 6 digits."); assert.equal(changedTo({ kind: "characters" }, { kind: "characters", signs: false }), "Here is one with letters and numbers only.");
});

test("done on the page, with the password nowhere else", async () => {
  const lately = new WeakMap(), chat = { messages: [] }, opened = []; let copied = 0, open = false;
  const talk = passwordTalking({ lately, view: { get isOpen() { return open; }, copy: async () => { copied++; return true; }, before: () => true, toWifi: () => true, open: wish => { open = true; opened.push(wish); } }, answerLocally: (t, content, text) => t.messages.push({ role: "user", content }, { role: "assistant", content: text }) });
  const say = async text => await talk.hear(text, text, chat, {}) ? chat.messages.at(-1).content : null;
  await say("come up with a password"); assert.match(await say("longer and without symbols"), /letters and numbers only/); assert.equal(opened.at(-1).signs, false); assert.match(await say("copy it"), /^Copied/); assert.equal(copied, 1); assert.match(await say("shorter"), /^Here is a shorter one/);
  // Her model said something in between, and the page is still open.
  chat.messages.push({ role: "user", content: "hm" }, { role: "assistant", content: "Yes?" }); assert.match(await say("how strong is it"), /strong/i);
  open = false; assert.match(await say("copy it"), /page was closed/); assert.match(await say("make a QR code for it"), /page was closed/);
  await say("is “Fluffy2019” a good password"); assert.equal(chat.messages.at(-2).content, "is “••••••” a good password");
  chat.messages.push({ role: "user", content: "hm" }, { role: "assistant", content: "Yes?" }); assert.equal(await say("copy it"), null);
  for (const file of ["password-real.mjs", "password-does.mjs"]) assert.doesNotMatch(readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), /localStorage|deviceStorage|fetch\(|invoke|console\.|Math\.random/, file);
});
