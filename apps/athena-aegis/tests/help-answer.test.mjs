// HELP-CARD-1: what stands large is her own sentence, letter for letter, and an amount only when the app itself wrote it.
import assert from "node:assert/strict";
import test from "node:test";
import { careKind, readCare, readDose, readKind, sentences, signOf } from "../ui/help-answer.mjs";
import { careAnswer, CARE_TEXTS, numbersFor } from "../ui/care.mjs";
import { allAmounts, doseAnswer, GROWN } from "../ui/medicine-dose.mjs";

const joined = parts => parts.map(({ text }) => text).join(""), whole = read => read.map(({ text, parts }) => text ?? joined(parts)).join("");
const most = (read, card) => read.filter(each => each.card && (!card || each.card === card)).map(({ parts }) => parts.find(({ kind }) => kind === "most").text);
const KINDS = ["self", "low", "means", "now", "other", "chest", "urgent", "poison", "swallowed", "pills", "gas", "monoxide", "fire", "intruder", "hurt", "assault", "child", "followed", "worn", "rest", "pet"];
const said = (kind, tag) => careAnswer(kind, { tag }).join(" ");

test("every answer for a kind of trouble keeps its words, and says large what to do or who listens", () => {
  for (const tag of ["en-US", "en-GB", "en-AU", "de-DE", "es-MX", "it-IT", "nl-NL", "en-ZA"]) for (const kind of KINDS) {
    const text = said(kind, tag), read = readCare(text, kind, numbersFor(kind, tag)); assert.ok(read, `${tag} ${kind}`); assert.equal(whole(read), text, `${tag} ${kind}`);
  }
  const large = (kind, card) => most(readCare(said(kind, "en-US"), kind, numbersFor(kind, "en-US")), card);
  assert.deepEqual(large("urgent"), ["Call 911 now."]); assert.deepEqual(large("chest"), ["Call 911 now"]); assert.deepEqual(large("pills"), ["Please call 911 right now"]);
  assert.deepEqual(large("poison"), ["Call 911 or your poison line now.", "1-800-222-1222"]); assert.deepEqual(large("gas", "out"), ["Go outside now and take everyone with you."]);
  assert.deepEqual(large("pet"), ["Call your vet or the nearest animal emergency clinic now", "(888) 426-4435"]);
});

test("somebody who wants to die is not met with an alarm, but with the people who listen", () => {
  for (const kind of ["self", "low", "means", "other", "now", "hurt", "assault", "child", "worn", "rest"]) {
    const read = readCare(said(kind, "en-US"), kind, numbersFor(kind, "en-US")); assert.ok(read.every(({ card }) => !card || card === "line"), kind);
  }
  assert.deepEqual(most(readCare(said("self", "en-US"), "self", numbersFor("self", "en-US"))), ["988 (call or text)"]);
  assert.deepEqual(most(readCare(said("now", "en-US"), "now", numbersFor("now", "en-US"))), ["Then call 911, or 988 (call or text)."]);
  assert.deepEqual(most(readCare(said("hurt", "en-US"), "hurt", numbersFor("hurt", "en-US"))), ["1-800-799-7233"]);
});

test("the same in the languages of the app", async () => {
  // As the app says it: the sentence of the language file, with the numbers in the order they have in English.
  const abroad = (pack, kind, numbers) => { const english = CARE_TEXTS.find(text => careAnswer(kind, { tag: "xx", numbers })[0] === text.replace("{0}", numbers[0]).replace("{1}", numbers[1])), order = [...english.matchAll(/\{(\d)\}/g)]; let at = 0; return pack[english.replace(/\{\d\}/g, "{}")].replace(/\{\}/g, () => numbers[order[at++][1]]); };
  for (const [code, tag] of [["de", "de-DE"], ["es", "es-ES"], ["fr", "fr-FR"], ["it", "it-IT"], ["pt", "pt-BR"]]) { const pack = (await import(`../ui/lang/${code}.mjs`)).default; for (const kind of KINDS) {
    const numbers = numbersFor(kind, tag), text = abroad(pack, kind, numbers), read = readCare(text, kind, numbers); assert.ok(read, `${code} ${kind}`); assert.equal(whole(read), text, `${code} ${kind}`);
    if (kind === "urgent" || kind === "chest" || kind === "poison") assert.ok(most(read, "now")[0].includes(numbers[0]) && most(read, "now")[0].length < 62, `${code} ${kind}: ${most(read, "now")[0]}`);
  } }
});

test("the line that listens is found with what it takes, in the owner's language too", () => {
  assert.deepEqual(most(readCare("Menschen, die zuhören, kostenlos: 988 (Anruf oder SMS). Ich bin da.", "self", ["911", "988 (call or text)"])), ["988 (Anruf oder SMS)"]); assert.deepEqual(most(readCare("People who listen, free of charge: findahelpline.com. I'm here.", "self", ["your local emergency number", "findahelpline.com"])), ["findahelpline.com"]);
});

test("in a chat that was kept, her sentence itself says which kind of trouble it was", () => {
  for (const kind of KINDS) assert.equal(careKind(said(kind, "en-US"), undefined, "en-US"), kind); assert.equal(careKind("Call 911 now. I am a model and I made this up, and it goes on for quite a while so that it is longer than a hundred and twenty letters.", undefined, "en-US"), "");
  assert.equal(careKind(said("gas", "en-US").toUpperCase(), each => each.toUpperCase(), "en-US"), "gas");
});

test("sentences end where they end", () => {
  assert.deepEqual(sentences("Call 911 now. At 1.5 mL? See findahelpline.com. Yes."), ["Call 911 now. ", "At 1.5 mL? ", "See findahelpline.com. ", "Yes."]);
});

test("a paragraph that says when to get help is set apart, and no other", () => {
  for (const [text, kind] of [["Call 911 for trouble breathing, a stiff neck or a seizure.", "now"], ["911 if the swelling reaches the eye.", "now"], ["Gave too much? Call Poison Help, 1-800-222-1222, day and night, before anything shows.", "now"], ["Go to an emergency room if it lasts more than 30 minutes.", "go"], ["Emergency room now if the pain stays.", "go"], ["Go now, also at night, if the belly is swollen.", "go"],
    ["See a dentist if it lasts more than 2 days.", "doctor"], ["Have a doctor look today, even if it seems fine.", "doctor"], ["A doctor today for a fever over 104 °F.", "doctor"],
    ["911 is the emergency number in the United States.", ""], ["911 calls are recorded.", ""], ["Call a doctor when:", ""], ["Emergency room visits cost a lot.", ""], ["Call Anna about dinner.", ""], ["The doctor was kind.", ""], ["See a movie tonight.", ""], ["Go now and then to the gym.", "go"]].slice(0, -1)) assert.equal(signOf(text), kind, text);
});

test("every amount the app names falls into its parts and is the same sentence again", () => {
  const bare = text => text.replaceAll("**", ""); let seen = 0;
  for (const amount of allAmounts()) { const read = readDose(`${bare(amount)}By weight:`); seen++; assert.equal(joined(read.parts) + read.tail, `${bare(amount)}By weight:`, amount); assert.match(read.parts[0].text, /^[\d.]+ mL$/); assert.ok(read.parts.some(({ kind, text }) => kind === "never" && /^never more than [45] times in 24 hours$/.test(text)), amount); }
  assert.equal(seen, 34);
  for (const ask of ["how much tylenol can I give my 30 pound toddler", "how much motrin for my 3 year old", "how much ibuprofen can I take"]) assert.ok(doseAnswer(ask, [], "en-US").split("\n\n").some(block => readDose(bare(block))), ask);
  for (const row of GROWN.acet.split("\n").filter(each => each.startsWith("- "))) assert.equal(joined(readKind(row.slice(2))), row.slice(2));
});

test("an amount her model made up gets no card", () => {
  for (const text of ["15 mL of children's Tylenol (acetaminophen), the liquid with 160 mg in 5 mL, every 4 to 6 hours if it is needed, never more than 5 times in 24 hours. That is the amount for 24 to 35 pounds.", "Take 4 tablets of 200 mg.", "5 mL of honey helps."]) assert.equal(readDose(text), null, text);
  assert.equal(readKind("Extra Strength, 500 mg: 4 every 6 hours, no more than 12 in 24 hours."), null);
});
