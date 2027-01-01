// PC-REAL-1: files and Windows, asked for the way people talk. Each sentence here went to her small model before, or got the wrong files.
import test from "node:test";
import assert from "node:assert/strict";
import { pcReal, phoneReal } from "../ui/pc-real.mjs";
import { countReply, describeFind, parsePcRequest, refineFind, runFind } from "../ui/pc-work.mjs";
import { parseOrder } from "../ui/pc-howto.mjs";
import { smallPc } from "./small-pc.mjs";

const now = new Date(2027, 0, 5, 13), pc = smallPc(now, { allowed: true });
const search = async description => runFind(async (command, args) => pc.native(command, args), { description }, now);
const names = found => found.files.map(f => f.name);
const lately = (found, sought, more = {}) => ({ found: found.files, all: found.files, file: null, sought, total: found.total, hidden: 0, add: false, read: false, ...more });
const asks = text => { const ask = parsePcRequest(text, {}, now); return ask?.action === "find" ? ask.description : ask?.action ?? null; };

test("a paper is found by the name people give it", async () => {
  for (const [said, file] of [["find the lease agreement", "Lease agreement.pdf"], ["I'm looking for the lease agreement", "Lease agreement.pdf"], ["find my tax return from 2024", "Tax return 2024.pdf"], ["find the letter to the landlord", "Boiler letter.txt"], ["find my boarding pass", "Boarding pass.pdf"]])
    assert.equal(names(await search(asks(said)))[0], file, said);
  for (const said of ["find the lease in Notion", "find me a template for a lease agreement", "find the missing letters", "what is a lease agreement"]) assert.equal(asks(said), null, said);
});

test("ages, sizes, feasts and before or after a day are read", async () => {
  assert.deepEqual(names(await search(asks("find photos from christmas"))).sort(), ["IMG_2041.jpg", "IMG_2042.jpg"]);
  assert.deepEqual(names(await search("files bigger than 100 mb")), ["Holiday clip.mp4", "setup.exe"]);
  assert.deepEqual(names(await search("downloads older than a year")).sort(), ["setup.exe", "song.mp3"]);
  assert.deepEqual(names(await search("tax returns before 2026")), ["Tax return 2024.pdf"]);
  const half = describeFind("files i haven't opened in 6 months", now); assert.equal(half.after, null); assert.equal(Math.round((now - half.before) / 864e5), 180); assert.deepEqual(half.words, []);
  const list = describeFind("the christmas list", now); assert.equal(list.after, null, "a christmas list is a name, not a day"); assert.equal(list.words.length, 2);
});

test("what is said after a search is about the files found", async () => {
  const found = await search("the lease agreement"), here = lately(found, "the lease agreement"), [first, second] = found.files, say = (text, more) => pcReal(text, { ...here, ...more }, now);
  assert.match(say("how big is it").reply, /Lease agreement\.pdf” is 240 KB/);
  assert.match(say("when did i last change the second one").reply, /Lease agreement 2022\.docx” .*2022/);
  assert.equal(say("the older one").file.name, second.name);
  assert.equal(say("how big is it", { file: second }).file.name, second.name, "“it” is the one just spoken of");
  assert.deepEqual(say("what does it say about pets").read, { path: first.path, question: "what does it say about pets" });
  assert.deepEqual(say("read it to me").read, { path: first.path, question: "read it to me" });
  for (const [said, answer] of [["delete it", /^I never delete files/], ["rename it to new lease", /^I can't rename files/], ["print it", /^I can't print/], ["email it to my landlord", /^I can't attach a file/]]) assert.match(say(said).reply, answer, said);
  // Narrower, another kind, another year: the search is made again.
  const narrowed = async said => { const told = say(said); return names({ files: told.file ? [told.file] : told.files ?? (await search(told.request.description)).files }); };
  assert.deepEqual(await narrowed("only the pdfs"), [first.name]); assert.deepEqual(await narrowed("no, the one from 2022"), [second.name]);
  // After nothing was found, a bare word is the next try, and only when no other tool knows it.
  const none = lately({ files: [], total: 0 }, "the heating paper"); assert.equal(pcReal("boiler", none, now), null);
  assert.deepEqual(names(await search(pcReal("boiler", none, now, true).request.description)), ["Boiler letter.txt"]);
});

test("sentences about something else stay with the other tools", async () => {
  const here = lately(await search("the lease agreement"), "the lease agreement");
  for (const said of ["what day is it", "call it a day", "i called mom", "remind me at 5", "it smells like gas in here", "it's raining", "thank you", "remove my name from the pdf", "add milk to my list", "how are you", "what time is it", "tell me a joke"]) {
    assert.equal(pcReal(said, here, now), null, said); assert.equal(pcReal(said, here, now, true), null, said); assert.equal(pcReal(said, null, now), null, said); assert.equal(phoneReal(said, now), "", said);
  }
});

test("how many, and a search said again", async () => {
  const many = pcReal("how many pdfs do i have", null, now).request; assert.equal(many.count, true);
  assert.match(countReply(await search(many.description)), /^5 files in /);
  assert.equal(countReply({ files: [], total: 0, looked: ["Downloads"], complete: true }), "None that I can see in Downloads.");
  assert.equal(refineFind("the pdfs in documents", "in downloads", "add", now), "the pdfs in downloads");
  assert.equal(refineFind("photos from christmas", "videos", "add", now).includes("photos"), false);
  assert.equal(refineFind("the", "the invoice from acme", "add", now), "the invoice from acme");
});

test("an order for Windows gets the way to do it, and never a claim that it was done", () => {
  for (const [said, way] of [["turn off wifi", /Wi-Fi/], ["turn on bluetooth", /Bluetooth/], ["take a screenshot", /Windows \+ Shift \+ S/], ["restart my computer", /Start/], ["empty the recycle bin", /Recycle Bin/]]) {
    const order = parseOrder(said); assert.match(order.answer, /^I can't press that for you\. This is the way:/, said); assert.match(order.answer, way, said);
  }
  for (const said of ["turn off the lights", "turn off notifications", "change the language", "restart the timer", "empty", "lock the door"]) assert.equal(parseOrder(said), null, said);
});

test("the phone says where its own files and switches are", () => {
  for (const [said, way] of [["take a screenshot", /power.*volume down/], ["turn on bluetooth", /Bluetooth/], ["restart my phone", /Restart/], ["delete my old photos", /Files/], ["free up some space on my phone", /Clean/]]) {
    const reply = phoneReal(said, now); assert.match(reply, way, said); assert.doesNotMatch(reply, /\b(?:done|I turned|I opened|I deleted)\b/i, said);
  }
});
