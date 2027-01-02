// WORK-REAL-1: invoices and a resume, talked about the way people do. Every sum here was worked out by hand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { billStart, invoiceReal } from "../ui/invoice-real.mjs";
import { cleaned, createInvoices } from "../ui/invoice-store.mjs";
import { gotOf, leftOf, sumsOf } from "../ui/invoice-sums.mjs";
import { resumeOrder, resumeReal, resumeStart, asMine } from "../ui/resume-real.mjs";
import { resumeTalking } from "../ui/resume-does.mjs";
import { answerResumeTalk, parseResumeTalk } from "../ui/resume-talk.mjs";
import { createResume } from "../ui/resume-store.mjs";
import { readFileSync } from "node:fs";

const bill = (more = {}) => cleaned({ id: "a", number: "001", to: "Joan", date: "2027-01-02", lines: [{ what: "Cleaning", many: "", each: "120" }], ...more });
const real = (text, one = bill(), more = {}) => invoiceReal(text, { one, today: "2027-01-02", ...more });
const job = (role, at, when, did = "") => ({ role, at, when, did }), paper = (more = {}) => ({ name: "", title: "", email: "", phone: "", place: "", web: "", about: "", skills: "", languages: "", more: "", jobs: [], schools: [], ...more });
const told = (text, resume = paper({ jobs: [job("Cook", "Denny's", "2018 – 2022", "Cooked")] }), more = {}) => resumeReal(text, { resume, job: 0, today: new Date(2027, 0, 2), ...more });

/** A chat over a resume, as app.js has it. */
function chat() {
  const map = new Map(), resume = createResume({ storage: { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) } }), lately = new WeakMap(), t = { messages: [] }, view = { isOpen: false, pages: 1, open() { view.isOpen = true; }, refresh() {}, save() {}, better() {} };
  const talk = resumeTalking({ resume, view, lately, urgent: () => false, owner: () => "", awake: async () => true, answerLocally(chat, asked, text, source) { chat.messages.push({ role: "user", content: asked }, { role: "assistant", content: text, source }); } });
  return { resume, t, async say(text) { const had = t.messages.length, done = await talk.hear(text, text, t, {}, ""); if (!done) { const last = t.messages.at(-1), wish = last?.source === "resume" && parseResumeTalk(text, resume.now, lately.get(last) ?? {}); if (wish) { const got = answerResumeTalk(wish, resume, { lately: lately.get(last) }); t.messages.push({ role: "user", content: text }, { role: "assistant", content: got.text, source: "resume" }); lately.set(t.messages.at(-1), got.lately); return got.text; } } if (!done) t.messages.push({ role: "user", content: text }, { role: "assistant", content: "MODEL" }); assert.equal(t.messages.length, had + 2); return t.messages.at(-1).content; } };
}

test("a part that was paid is kept with the invoice, and one from an older version has none", () => {
  const old = bill(); assert.deepEqual(old.got, []); assert.equal(gotOf(old), 0n); assert.equal(leftOf(old), 12000n);
  const part = bill({ got: [{ on: "2027-01-02", sum: "50" }, { on: "2027-01-03", sum: "12.5" }, { on: "x", sum: "9" }, { on: "2027-01-03", sum: "a lot" }, null], tax: "8" }); assert.equal(part.got.length, 2, "nothing that is no day or no sum"); assert.equal(sumsOf(part).total, 12960n); assert.equal(gotOf(part), 6250n); assert.equal(leftOf(part), 6710n);
  const book = createInvoices({ storage: null, today: () => "2027-01-02" }); book.start({ to: "Joan", lines: [{ what: "x", many: "", each: "9" }] }); book.change({ got: [{ on: "2027-01-02", sum: "4" }] }); assert.deepEqual(book.start({ to: "Joan" }).got, [], "the next one begins with nothing paid");
});
test("over an invoice, said as people say it", () => {
  for (const [text, want] of [["she paid me 50 already", "got"], ["she gave me 60 so far", "got"], ["she's paying half now", "halves"], ["he pays half up front", "halves"], ["send her a reminder", "remind"], ["how late is it", "late"], ["what does it look like", "look"], ["my number is 555-0142", "set"]]) assert.ok(real(text, bill({ to: "Joan" }))?.[want], text);
  const hours = bill({ lines: [{ what: "Work, per hour", many: "4", each: "25" }] }); assert.deepEqual(real("and 2 more hours on saturday", hours).count, { at: 0, many: 6, unit: "" }); assert.equal(real("i was there 2 days", hours).count.unit, "day", "two days are no two hours: she asks");
  assert.equal(real("it's for jon not john").wish.to, "Jon"); assert.match(billStart("i babysat for the parkers 5 hours at 18 an hour, can you write up a bill").make.to, /Parkers/);
});
test("what is no part of a bill stays off it", () => {
  for (const text of ["i weigh 182 pounds", "I have a meeting at 3", "i lent mike 50 bucks", "my phone is at 20 percent", "my credit card was stolen", "The card is 4111 1111 1111 1111", "my card: 5500-0000-0000-0004", "i gained 20 pounds", "put a reminder for 5", "i go to bed at 11", "how much do i make if i work 32 hours at 17.50", "make a logo for my bakery", "write a note about the sea", "put 100 in savings", "I got a dog for 200 dollars"]) assert.equal(real(text), null, text);
});
test("a resume told from the first word to the last", async () => {
  const { say, resume } = chat(); assert.match(await say("make me a resume, i've never had a job"), /everybody starts there/);
  for (const [text, want] of [["i babysit for my neighbors", /Babysitter for neighbors/], ["i work at mcdonalds now", /McDonald's/], ["i'm a cashier", /Cashier at McDonald's/], ["since march 2024", /March 2024 – present/], ["i take orders and clean tables", /Take orders, Clean tables/], ["i took 12 tylenol", /^MODEL$/], ["i cut myself", /^MODEL$/], ["i made dinner tonight", /^MODEL$/], ["add a skill", /^Which ones\?/], ["spanish", /Spanish/], ["i can lift 50 pounds", /Lifting 50 pounds/], ["i left last month", /March 2024 – /], ["change mcdonalds to burger king", /Burger King/], ["should i put my age on it", /Leave the age off/], ["take the clean tables part out", /“Clean tables” is off/]]) assert.match(await say(text), want, text);
  assert.deepEqual(resume.now.jobs.filter(one => one.role).map(one => [one.role, one.at, one.did]), [["Cashier", "Burger King", "Take orders"], ["Babysitter", "For neighbors", ""]]); assert.doesNotMatch(JSON.stringify(resume.now), /tylenol|myself|dinner/i);
});
test("somebody else's resume", async () => {
  assert.equal(asMine("he also walks dogs"), "I also walk dogs"); assert.equal(asMine("he cuts grass and trims hedges"), "I cut grass and I trim hedges"); const { say, resume } = chat();
  for (const text of ["make a resume for my son", "jake", "he mows lawns in the summer", "for the neighbors", "he cuts grass and trims hedges", "he speaks spanish and a little french", "he goes to westfield high"]) assert.doesNotMatch(await say(text), /MODEL|\byour\b/, text);
  assert.deepEqual([resume.now.name, resume.now.jobs[0].role, resume.now.jobs[0].did, resume.now.languages, resume.now.schools[0].at], ["Jake", "Lawn care", "Cut grass\nTrim hedges", "Spanish, French (basic)", "Westfield High"]);
});
test("a job told before the resume was named", async () => { const { say } = chat(); await say("i worked at a daycare for 5 years"); assert.match(await say("i need to put that on my resume"), /^On your resume now: Daycare, 5 years\. What was your job there\?$/); });
test("what is no part of a resume stays off it", () => {
  for (const text of ["i took too many pills", "i twisted my ankle", "I make 22 an hour", "i met my wife at work", "I parked on level 3", "way louder", "photo editor", "stranger", "eggs, milk, bread", "i'm vegetarian", "im dying of laughter", "i use a wheelchair", "written warning", "update my resume", "I watered the lawn"]) assert.equal(told(text, undefined, { near: true }), null, text);
  for (const text of ["download my resume", "find a folder", "my son needs new shoes", "I want a job"]) assert.equal(resumeStart(text), null, text);
});
test("her model gets what the resume says for a cover letter, and the web gets none of it", () => {
  const resume = paper({ name: "Ana Park", title: "Manager", phone: "555-0142", email: "ana@example.com", skills: "Excel", jobs: [job("Cook", "Denny's", "2018 – 2022", "Cooked\nTrained two people")] }), order = resumeOrder("write a cover letter for it", resume, { near: true });
  assert.equal(order, "Write a cover letter from me for a job as a manager. This is what I did, and nothing else is known of me. My name is Ana Park. I worked as Cook at Denny's (2018 – 2022): Cooked, Trained two people. My skills: Excel. Keep it under 160 words and plain. Do not call me certified, licensed, fluent or an expert in anything unless it stands here."); assert.doesNotMatch(order, /555|@/, "no number and no address");
  assert.match(resumeOrder("write me a cover letter for a job at kroger", resume), /^Write a cover letter from me for a job at kroger\./); assert.equal(resumeOrder("write a cover letter for my brother", resume), null); assert.equal(resumeOrder("write a cover letter", resume, { own: false }), null, "the one of somebody else only when it was spoken of"); assert.equal(resumeOrder("write a cover letter", paper()), null);
  assert.equal(resumeOrder("what jobs could i get", resume), null); const fits = resumeOrder("what jobs could i get", resume, { near: true }); assert.match(fits, /^Name five kinds of jobs/); assert.doesNotMatch(fits, /\d/); const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"); assert.match(app, /workOrder&&\{ownOnly:true\}/); assert.match(app, /agentOn=!!readFile&&nativeAvailable\(\)\|\|!options\.ownOnly&&/, "her model alone: no tool and no search gets to see it");
});
test("an order for another tool is nothing that was done in the job", () => {
  const empty = paper({ jobs: [job("Cashier", "Target", "2018 – 2022", "")] }), did = text => resumeReal(text, { resume: empty, job: 0, today: new Date(2027, 0, 5), asked: "did", near: true });
  for (const text of ["plan a 12 by 15 foot bedroom with a queen bed and a desk", "draw a floor plan of my living room", "start a timer for 5 minutes"]) assert.notEqual(did(text)?.do, "did", text);
});
