// STRONG-PASSWORD-1: the password is really drawn at random, its strength is
// counted and not guessed, and it stays out of the chat and the storage.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { KINDS, LENGTHS, TRIES, draw, fit, makePassword, strength } from "../ui/password-make.mjs";
import { parsePasswordRequest, passwordAnswer } from "../ui/password-source.mjs";
import { WORDS } from "../ui/password-words.mjs";
import { routeOf } from "./everyday/route.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
/** Random numbers in the order given. */
const given = numbers => ({ getRandomValues: into => { assert.ok(numbers.length, "asked for more numbers"); into[0] = numbers.shift(); return into; } });

test("every number is as likely as the next, and comes from the secure source", () => {
  // 2^32 is 7776 * 552336 + 2560: the last 2560 are thrown away.
  assert.equal(draw(7776, given([2 ** 32 - 1, 2 ** 32 - 2560, 2 ** 32 - 2561])), 7775);
  assert.equal(draw(1, given([5])), 0); for (const wrong of [0, -1, 1.5, 2 ** 33]) assert.throws(() => draw(wrong));
  const seen = Array(10).fill(0); for (let at = 0; at < 50000; at++) seen[draw(10)]++;
  for (const count of seen) assert.ok(Math.abs(count - 5000) < 500, String(seen));
  for (const file of ["password-make.mjs", "password-view.mjs"]) assert.doesNotMatch(read(file), /Math\.random/);
});

test("the word list is whole", () => {
  assert.equal(WORDS.length, 7679); assert.equal(new Set(WORDS).size, 7679); for (const word of ["autism", "amniotic", "squatting", "racism"]) assert.ok(!WORDS.includes(word), word); assert.ok(WORDS.every(word => /^[a-z-]{3,9}$/.test(word)));
  assert.equal(WORDS[0], "abacus"); assert.equal(WORDS.at(-1), "zoom");
});

test("words: as many as asked, with what sites insist on", () => {
  assert.equal(makePassword({ kind: "words", length: 3 }, WORDS, given([0, 7678, 1, 7])).text, "Abacus-zoom-abdomen7");
  assert.deepEqual(makePassword({ kind: "words", length: 3, number: false }, WORDS, given([0, 7678, 1])), { text: "abacus-zoom-abdomen", bits: 3 * Math.log2(WORDS.length) });
  for (let at = 0; at < 200; at++) assert.match(makePassword({}, WORDS).text, /^[A-Z][a-z]*(?:-[a-z]+){4,}\d$/);
  assert.throws(() => makePassword({ kind: "words" }, []));
});

test("characters: one of every kind in each, and nothing that looks alike unless wanted", () => {
  for (const length of [8, 20, 64]) for (const signs of [true, false]) for (let at = 0; at < 100; at++) {
    const { text } = makePassword({ kind: "characters", length, signs });
    assert.equal(text.length, length); for (const kind of [/[a-z]/, /[A-Z]/, /\d/]) assert.match(text, kind);
    assert.equal(/[^A-Za-z\d]/.test(text), signs); assert.doesNotMatch(text, /[Il1O0o]/);
  }
  assert.ok(Array.from({ length: 60 }, () => makePassword({ kind: "characters", length: 64, alike: true }).text).some(text => /[Il1O0o]/.test(text)));
});

test("the strength is counted: how many others there could have been", () => {
  const near = (value, wanted) => assert.ok(Math.abs(value - wanted) < .01, `${value} ${wanted}`);
  near(makePassword({ kind: "words" }, WORDS).bits, 5 * 12.9067 + 3.322); near(makePassword({ kind: "pin", length: 6 }).bits, 19.932);
  // 8 of 62 letters and digits with all three kinds in it: 62^8 - 52^8 - 2*36^8 + 2*26^8 + 10^8.
  near(makePassword({ kind: "characters", length: 8, signs: false, alike: true }).bits, Math.log2(62 ** 8 - 52 ** 8 - 2 * 36 ** 8 + 2 * 26 ** 8 + 10 ** 8));
  assert.deepEqual(strength("words", 45), { level: 0, name: "Weak", text: "A thief with a strong computer could have it within a day.", n: 0 });
  // Half of all of them, at the tries named, in years.
  const five = 5 * Math.log2(WORDS.length) + Math.log2(10), said = strength("words", five);
  assert.equal(said.name, "Strong"); assert.equal(said.n, Number((WORDS.length ** 5 * 10 / 2 / TRIES / 31557600).toPrecision(2)));
  assert.equal(strength("words", 81).name, "Very strong"); assert.match(strength("characters", 95).text, /million years/); assert.match(strength("characters", 125).text, /universe/); assert.match(strength("words", 55).text, /days/);
  assert.match(strength("pin", 20).text, /wrong tries/);
  assert.deepEqual([fit("words", 1), fit("words", 99), fit("characters", NaN), fit("pin", 6.4)], [3, 10, 20, 6]);
  for (const kind of KINDS) { const [least, most, usual] = LENGTHS[kind]; assert.ok(least < usual && usual < most); }
});

test("asked for in plain words", () => {
  for (const [ask, wish] of [
    ["make me a strong password", {}], ["I need a new password for netflix", {}], ["strong password please", {}], ["what's a good password for my email", {}], ["give me another password", {}], ["create a strong password for my bank account", {}],
    ["Can you generate a random password?", { kind: "characters", signs: true }], ["a 16 character password without symbols", { kind: "characters", length: 16, signs: false }], ["make me a password with letters and numbers only", { kind: "characters", signs: false }],
    ["I want a password at least 12 characters long", { kind: "characters", length: 12, signs: true }], ["come up with a secure password that's easy to remember", { kind: "words" }], ["give me a six word passphrase", { kind: "words", length: 6 }],
    ["suggest a password for my wifi", { wifi: true }], ["make a password for my wifi that I can remember", { kind: "words", wifi: true }], ["give me a random 6 digit pin", { kind: "pin", length: 6 }], ["generate a 4 digit pin code", { kind: "pin", length: 4 }], ["make a pin for my phone", { kind: "pin" }],
    ["hazme una contraseña segura", {}], ["crée-moi un mot de passe solide pour mon wifi", { wifi: true }], ["Erstelle mir ein sicheres Passwort", {}], ["creami una password sicura", {}], ["crie uma senha forte", {}],
  ]) { assert.deepEqual(parsePasswordRequest(ask), wish, ask); // The tidying of hurried English makes "Passport" of the German word, so the app reads the owner's own letters too.
    if (!/passwort/i.test(ask)) assert.equal(routeOf(ask), "password", `${ask}: ${routeOf(ask)}`); }
  assert.match(read("app.js"), /parsePasswordRequest\(said\)\?\?parsePasswordRequest\(content\)/);
  for (const ask of ["open strong passwords", "password generator", "open the password maker"]) assert.ok(["password", "screenname"].includes(routeOf(ask)), `${ask}: ${routeOf(ask)}`);
});

test("a saved, forgotten or built one is another matter", () => {
  for (const ask of ["what makes a password strong", "I forgot my password", "what's my wifi password", "change my password", "password for netflix", "is hunter2 a good password", "remember my password is x", "put a password on this pdf", "make a password for this pdf", "find a pin", "show me a pin on the map",
    "I need a pin for my corkboard", "draw a pin", "make a password protected zip", "I need a password manager", "make a password generator in python", "make a list of passwords", "I need a password to open this file", "my password doesn't work", "write a poem about a password", "make a strong password and remind me to change it",
    "make a QR code for my wifi with password hunter22"]) assert.equal(parsePasswordRequest(ask), null, ask);
});

test("the password stays out of the chat, the storage and the net", () => {
  for (const file of ["password-view.mjs", "password-make.mjs", "password-source.mjs"]) assert.doesNotMatch(read(file), /localStorage|deviceStorage|fetch\(|invoke|console\./, file);
  assert.match(read("app.js"), /answerLocally\(pt,content,passwordAnswer\(passwordWish\),"password",options\)/);
  assert.match(passwordAnswer({}), /not in this chat/); assert.match(passwordAnswer({ kind: "characters", length: 200 }), /kept its length/); assert.doesNotMatch(passwordAnswer({ kind: "characters", length: 16 }), /kept its length/); assert.match(passwordAnswer({ kind: "pin" }), /random PIN/);
  assert.match(/<p class="pass-text"[^>]*>/.exec(read("index.html"))[0], /translate="no"/);
});

test("everything she and the page say has its translation", () => {
  const page = /<dialog id="password"[\s\S]*?<\/dialog>/.exec(read("index.html"))[0], texts = new Set([...page.matchAll(/(?:>|aria-label=")([A-Z][^<"]+)(?=[<"])/g)].map(([, text]) => text));
  for (const [, text] of (read("password-make.mjs") + read("password-view.mjs")).matchAll(/"((?:[A-Z]|\{\} )[^"]{3,})"/g)) if (!/^[A-Z]+$/.test(text)) texts.add(text);
  for (const wish of [{}, { kind: "pin" }, { kind: "words", length: 99 }]) for (const text of passwordAnswer(wish).split(/(?<=\.) /)) texts.add(text);
  assert.ok(texts.size > 35, String(texts.size));
  for (const code of ["de", "es", "fr", "it", "pt"]) { const pack = read(`lang/${code}.mjs`); for (const text of texts) assert.ok(pack.includes(`\n  ${JSON.stringify(text)}:`), `${code}: ${text}`); }
});
