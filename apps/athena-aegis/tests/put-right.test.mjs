// TYPED-2, MEANT-1 and MEANT-2: a sentence with slips in it, and "no, I meant Tuesday".
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { asTyped, wellSpelled } from "../ui/typing.mjs";
import { rightedAsk, steadOf, turnedTo } from "../ui/quick-next.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { parseCalendarFollow } from "../ui/calendar-source.mjs";
import { parsePasswordNext, parseQrNext, qrLook } from "../ui/page-next.mjs";
import { parseTrackTalk } from "../ui/track-talk.mjs";
import { answerTrack, createTrack } from "../ui/track.mjs";

const now = new Date(2026, 11, 31, 10), read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("the slips of a phone's keyboard are read as they were meant", () => {
  for (const [typed, meant] of [["make an invioce for john", "make an invoice for john"], ["flip a cion", "flip a coin"], ["play chess agianst me", "play chess against me"], ["set a timwr for 5 minutes", "set a timer for 5 minutes"], ["add mlik to my shoping list", "add milk to my shopping list"],
    ["convert 5 miels to km", "convert 5 miles to km"], ["what time is it in tokoy", "what time is it in tokyo"], ["creat a password", "create a password"], ["show my spendign", "show my spending"], ["make it prple", "make it purple"], ["waht's 12 x 5", "what's 12 x 5"], ["stpo the timer", "stop the timer"]]) assert.equal(asTyped(typed), meant);
  assert.equal(asTyped("add chese to my list"), "add cheese to my list", "the likeliest word, not chess");
});
test("words that ran together, and a clock with no “at”", () => {
  for (const [typed, meant] of [["remindme to call mom", "remind me to call mom"], ["make a shoppinglist", "make a shopping list"], ["set alarm 630 am", "set alarm at 6:30 am"], ["wake me up 630", "wake me up at 6:30"], ["make a qr cod for my wifi", "make a QR code for my wifi"]]) assert.equal(asTyped(typed), meant);
  for (const text of ["play my playlist", "make a checklist", "welcome home", "a postcard", "alarm 900 people"]) assert.equal(asTyped(text), text);
});
test("everyday sentences that are right stay as they are", () => {
  const changed = ["requests", "daily-sums", "talks"].flatMap(file => read(`./everyday/${file}.txt`).split("\n")).map(line => line.replace(/^[a-z0-9, -]+ \| /, "").trim()).filter(text => text && text[0] !== "#").flatMap(text => { const fixed = wellSpelled(text).split(" "); return text.split(" ").filter((word, at) => word.replace(/['’]/g, "") !== fixed[at]?.replace(/['’]/g, "")); });
  assert.deepEqual([...new Set(changed)].sort(), "biger calender detecter im intrest potatos reciept remnd shoping snoze tomorow wats".split(" "), "only what is really mistyped in those lists");
  for (const text of ["call Tamer at 5", "a goose and a horse", "the chess club", "the capital of Texas", "my cat is called Milkk Jr.", "see im-notes.txt"]) assert.equal(wellSpelled(text), text);
  for (const text of ["Erinnere mich morgen um neun", "pon un temporizador de diez minutos", "rappelle-moi demain", "ricordami domani", "lembre-me amanhã"]) assert.equal(wellSpelled(text), text);
  assert.equal(wellSpelled("love u sis, hapy birthday"), "love u sis, happy birthday", "on a card, a short way of writing stays");
});
test("a wifi password is never put right", () => {
  const next = parseQrNext("change the password to sunshien", { kind: "wifi", fields: { name: "HomeNet" } }); assert.equal(next.fields.password, "sunshien");
  assert.match(read("../ui/app.js"), /parseQrNext\(content,[^;]*\?null:parseQrNext\(spelled/, "the owner's own letters first, and only those when a password is in the sentence");
});
test("the last question is asked again with one thing put right", () => {
  const answers = ask => parseQuickRequest(ask, now, "", [])?.answer ?? /^how do you say .+ in (?:spanish|french)$/i.test(ask), after = (ask, said) => rightedAsk(said, { ask, answer: String(answers(ask)) }, answers);
  for (const [ask, said, means] of [["convert 5 miles to km", "no i meant 50", /50 miles/], ["what's 15% of 80", "sorry 18%", /18% of 80/], ["how much is a 20% tip on 45", "54 not 45", /54/], ["how many cups in a gallon", "pints not cups", /pints in a gallon/], ["how old is someone born in 1985", "not 1985, 1958", /1958/],
    ["how do you say good morning in spanish", "no in french", /good morning in french/i], ["what time is it in tokyo", "i meant kyoto", /kyoto/], ["5 feet 10 in cm", "sorry 6 feet 1", /^6 feet 1 in cm/], ["what's 12 x 14", "no 12 x 15", /12 x 15/]]) assert.match(after(ask, said) ?? "", means, `${ask} / ${said}`);
  for (const said of ["no thanks", "no it's fine", "no", "sorry", "actually never mind", "i meant what i said", "no sound on my computer", "no I meant the other one"]) assert.equal(after("how do you say good morning in spanish", said), null, said);
  assert.equal(turnedTo("i meant dallas"), "in dallas"); assert.equal(turnedTo("no friday"), "what about friday"); assert.equal(turnedTo("no thanks"), "");
});
test("“emma, not anna” in the words each tool follows", () => {
  for (const [kind, said, means] of [["reminder", "at 4 not 3", "actually make it 4"], ["reminder", "i said wednesday", "actually make it wednesday"], ["calendar", "at 8 not 7", "no 8"], ["calendar", "it's with emma not anna", "rename it to Dinner with emma"], ["calendar", "i mean with emma", "rename it to Dinner with emma"], ["list", "not milk, oat milk", "change the milk to oat milk"],
    ["track", "dinner not lunch", "it was dinner not lunch"], ["track", "i meant 30", "no 30"], ["invoice", "it's for jon not john", "it's for Jon"], ["cards", "change emma to lisa", "it's for lisa"], ["poster", "sunday not saturday", "change saturday to sunday"]]) assert.equal(steadOf(said, kind, { title: "Dinner with anna" }), means, `${kind}: ${said}`);
  for (const kind of ["reminder", "calendar", "list", "track", "invoice", "cards", "poster"]) for (const said of ["my package says delivered but its not here", "why are you not talking", "change the language to Spanish", "what can i use instead of buttermilk", "it's not working", "no thanks", "i love you not him, obviously"]) assert.equal(steadOf(said, kind, { title: "Dinner with anna" }), "", `${kind}: ${said}`);
  assert.equal(steadOf("emma not anna", "exact"), "");
});
test("calendar, spending and invoices take what was put right", () => {
  const just = { id: "a", title: "Dinner", start: new Date(2027, 0, 1, 19), end: new Date(2027, 0, 1, 20), allDay: false }; assert.equal(parseCalendarFollow("no 8", now, [just], just).when.start.getHours(), 20);
  const track = createTrack({ now: () => now.getTime() }), [row] = track.add([{ kind: "money", value: 20, unit: "$", text: "lunch", at: now.getTime() }]), lately = { kind: "money", id: row.id, at: row.at, unit: row.unit };
  const wish = parseTrackTalk("it was dinner not lunch", now, { lately, book: track }); assert.deepEqual(wish, { do: "fix", text: "dinner" }); assert.match(answerTrack(wish, track, { now, lately }).reply, /dinner/); assert.equal(track.find(row.id).text, "dinner");
  for (const said of ["make an invoice for john for 200", "make an invoice for john 200"]) { const { to, lines } = parseInvoiceRequest(said); assert.deepEqual([to, Number(lines[0].each)], ["John", 200], said); }
});
test("a password without symbols, and the look of a QR code", () => {
  assert.equal(parsePasswordNext("no symbols", {}).signs, false); assert.match(qrLook("make it blue"), /black on white/); assert.match(qrLook("make it bigger"), /inch/); assert.equal(qrLook("make it for my shop"), null);
});
