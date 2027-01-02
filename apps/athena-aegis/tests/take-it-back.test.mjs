// UNDO-1, NOTE-BACK-1, START-OVER-1 and FORGET-KIND-1: nothing is lost to one sentence, and she never says "done" to what she did not do.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { chatsMentioning } from "../ui/earlier-chats.mjs";
import { startsOver } from "../ui/page-next.mjs";
import { steadOf } from "../ui/quick-next.mjs";
import { KEPT, countKept, parseForgetKind } from "../ui/privacy.mjs";
import { answerResumeTalk, parseResumeTalk, tellResume } from "../ui/resume-talk.mjs";
import { createResume } from "../ui/resume-store.mjs";
import { answerTrack, createTrack } from "../ui/track.mjs";
import { parseTrackRequest } from "../ui/track-words.mjs";
import { parseInvoiceRequest } from "../ui/invoice-source.mjs";
import { answerFlash, parseFlashRequest } from "../ui/flash-talk.mjs";
import { createFlash } from "../ui/flash-store.mjs";
import { createFamily } from "../ui/family-tree.mjs";
import { familyReal } from "../ui/family-real.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), app = read("../ui/app.js");
const shelf = () => { const kept = new Map(); return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => { kept.set(key, String(value)); }, removeItem: key => { kept.delete(key); } }; };
const everyday = readdirSync(new URL("./everyday/", import.meta.url)).filter(file => file.endsWith(".txt")).flatMap(file => read(`./everyday/${file}`).split("\n")).map(line => line.replace(/^[a-z0-9, -]+ \| /, "").trim()).filter(text => text && text[0] !== "#");

test("what she is told to forget is forgotten in the chats too, however it was said", () => {
  const chat = (id, content) => ({ id, messages: [{ role: "user", content, ts: 1 }] });
  for (const said of ["note that the gate code is 4412", "my gate code is 4412", "The gate code is 4412."]) for (const query of ["the gate code", "gate code", "The gate code is 4412."].filter(one => !/4412/.test(one) || /the gate/i.test(said))) assert.deepEqual(chatsMentioning([chat("a", said), chat("b", "my dog is called Rex")], query), ["a"], `${said} / ${query}`);
  assert.deepEqual(chatsMentioning([chat("a", "note that the gate code is 4412")], "it"), []);
});
test("“start over” is about the page, and only when that is all that is said", () => {
  for (const text of ["start over", "let's start over", "start from scratch", "Clear it.", "clear the card", "delete this poster", "throw it away", "ok start again", "clear everything", "start all over again", "delete my resume", "clear out the room"]) assert.ok(startsOver(text), text);
  for (const text of ["start over the top", "clear my calendar", "delete the last one", "clear the title", "start the timer over", "delete my reminders", "clear the snow", "is it over", "start again at 5", "delete this chat"]) assert.ok(!startsOver(text), text);
  assert.deepEqual(everyday.filter(startsOver), []);
  assert.equal(steadOf("start over", "invoice"), "delete this invoice"); assert.equal(steadOf("clear it", "draw"), "clear the whiteboard"); assert.equal(steadOf("start over", "reminder"), "");
});
test("“delete all my bills” leads to the button that does it", () => {
  for (const [said, kind] of [["delete all my bills", "bills"], ["Delete my invoices please", "invoices"], ["clear my spending log", "track"], ["delete my journal", "track"], ["delete all my appointments", "calendar"], ["delete the family tree", "family"], ["remove all page watches", "watches"], ["erase all of my meeting notes", "meetings"], ["delete all my lists", "lists"], ["delete everything", "all"], ["factory reset", "all"], ["delete my account", "all"]]) assert.equal(parseForgetKind(said)?.kind, kind, said);
  for (const said of ["delete my last expense", "delete the netflix bill", "delete all my emails", "delete my ex's number", "clear my head", "remove the stain from my shirt", "delete all my photos", "how do I delete my bills"]) assert.equal(parseForgetKind(said), null, said);
  for (const kind of ["bills", "habits", "invoices", "lists", "calendar", "family", "track", "watches", "meetings", "resume", "flash"]) assert.ok(KEPT.some(({ id }) => id === kind), kind);
  const store = shelf(); store.setItem("athena.bills.v1", JSON.stringify({ v: 1, bills: [{}, {}] })); assert.equal(countKept(KEPT.find(({ id }) => id === "bills"), store), 2);
  assert.ok(app.indexOf("parseForgetKind(said)") > app.indexOf("parseReminderCommand(said"), "a tool that can do it itself comes first");
});
test("the resume: a name typed small, a whole breath taken back, and a start from nothing", () => {
  const resume = createResume({ storage: shelf() }), told = tellResume("i'm mike and i worked at home depot for 3 years", resume, {});
  assert.equal(resume.now.name, "Mike"); assert.match(told.text, /Home Depot/);
  const back = parseResumeTalk("undo that", resume.now, told.lately); assert.deepEqual(back, { do: "undo" }); answerResumeTalk(back, resume, { lately: told.lately }); assert.equal(resume.now.name, "");
  tellResume("i'm mike and i worked at home depot for 3 years", resume, {});
  const over = parseResumeTalk("start over", resume.now, { ask: "role", job: 0 }); assert.deepEqual(over, { do: "fresh" }, "no job title");
  const empty = answerResumeTalk(over, resume, {}); assert.equal(resume.now.name, ""); answerResumeTalk({ do: "undo" }, resume, { lately: empty.lately }); assert.equal(resume.now.name, "Mike");
  assert.equal(parseResumeTalk("i'm tired", resume.now, {}), null);
});
test("spending: once changed or brought back, “delete that” is the whole of it", () => {
  const now = new Date(2027, 0, 1, 10), book = createTrack({ storage: (store => () => store)(shelf()), now: () => now.getTime() }); let lately = null;
  const say = text => { const got = answerTrack(parseTrackRequest(text, now, { raw: text, lately, book }), book, { now, lately }); lately = got.lately; return got.reply; };
  say("i spent 20 on gas"); say("make it 25"); assert.match(say("undo that"), /\$20 again/); assert.match(say("delete that"), /^Taken out: \$20 for gas/); assert.equal(book.size, 0);
  assert.match(say("undo that"), /^It is back/); say("make it 30"); assert.match(say("delete that"), /^Taken out: \$30/); assert.equal(book.size, 0);
});
test("flash cards: one card by its word, and back again", () => {
  const flash = createFlash({ storage: shelf() }); flash.add({ name: "My cards", cards: [["dog", "perro"], ["cat", "gato"], ["house", "casa"]].map(([front, back]) => ({ front, back })) });
  const set = flash.sets[0].id; let lately = { set };
  const say = text => { const wish = parseFlashRequest(text, "en", { flash, lately }), got = answerFlash(wish, flash); lately = got.lately; return wish.do; };
  for (const text of ["delete dog", "delete the dog card", "remove the card dog", "take dog out", "delete perro"]) { assert.equal(say(text), "dropcard", text); assert.equal(flash.sets[0].cards.length, 2, text); assert.equal(say("undo that"), "undo"); assert.equal(flash.sets[0].cards.length, 3); }
  assert.equal(say("delete the set"), "drop"); assert.equal(say("undo that"), "undo"); assert.equal(flash.sets.length, 1);
});
test("an invoice for john for mowing is John's, and “delete rose” is nobody's name", () => {
  const made = parseInvoiceRequest("make an invoice for john for mowing for $200"); assert.match(made.to, /^john$/i); assert.match(JSON.stringify(made.lines), /mowing/i); assert.match(JSON.stringify(made.lines), /200/);
  assert.equal(parseInvoiceRequest("make an invoice for mowing for $200").to || "", "");
  const family = createFamily({ storage: shelf() }); let lately = { person: "" }; const say = said => { const told = familyReal(said, family, lately, { owner: "" }); lately = told.lately; return told.text; };
  say("add my grandmother rose to my family tree"); assert.match(say("delete rose"), /^I found nobody called Rose/); assert.ok(!family.tree.people.some(one => /delete/i.test(one.first)), "no name with delete in it");
});
test("where nothing can be taken back, she says so", () => {
  assert.match(app, /There is nothing here that I can take back\./);
  const movie = read("../ui/movie-view.mjs"); assert.match(movie, /Press Start over once more to take everything out\./, "one press never takes a whole film");
});
