// MAIL-TALK-1 browser proof: a talk about email in the chat, with a linked
// stand-in account. Nothing leaves without Send, and what she can't do is said.
// Usage: NODE_PATH=$(npm root -g) node tests/mail-talk-browser.mjs [output folder]. ONLY=desktop or phone runs one.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const at = h => Math.round(Date.now() / 1000) - h * 3600, LONG = `Dear parents,\n\n${"The heater on the second floor is broken. ".repeat(25)}\n\nBring cakes at 9 am.`;
const LETTERS = [
  { uid: 5, from: ["Sam Rivers", "sam@example.org"], subject: "Dinner on Friday?", hours: 0, unread: true, text: "Are you free for dinner on Friday at seven?" },
  { uid: 4, from: ["Oak Street School", "office@oakstreet.example"], subject: "School closed", hours: 0, unread: true, text: LONG },
  { uid: 3, from: ["Banana Shop", "news@banana.example"], subject: "Big sale", hours: 80, unread: false, text: "Everything must go." },
  { uid: 2, from: ["Ana Silva", "ana@example.org"], subject: "Photos from the lake", hours: 200, unread: false, text: "The one with the dog is the best!" },
];
let seen, sent, marks, linked;
const head = l => ({ folder: "INBOX", uid: l.uid, from: [{ name: l.from[0], address: l.from[1] }], to: [], subject: l.subject, when: at(l.hours), unread: l.unread && !seen.has(l.uid) });
const native = (command, args) => {
  if (command === "mail_accounts") return linked ? [{ id: "a1", name: "Kay", address: "kay@example.org" }] : [];
  if (command === "mail_list") { const f = args.find; if (f.since) assert.match(f.since, /^\d{1,2}-[A-Z][a-z]{2}-\d{4}$/); const has = l => (!f.unread || l.unread && !seen.has(l.uid)) && l.from.join(" ").toLowerCase().includes(f.from.toLowerCase()) && `${l.subject} ${l.text}`.toLowerCase().includes(f.words.toLowerCase()); return { heads: LETTERS.filter(has).map(head), unread: LETTERS.filter(l => l.unread && !seen.has(l.uid)).length, more: false }; }
  if (command === "mail_read") { const l = LETTERS.find(l => l.uid === args.uid); return { ...head(l), cc: [], replyTo: [], text: l.text, files: [], id: `${l.uid}@example.org`, thread: [], cut: false }; }
  if (command === "mail_mark") { marks.push([args.uid, args.seen]); args.seen ? seen.add(args.uid) : seen.delete(args.uid); return null; }
  if (command === "mail_send") { sent.push(args.letter); return ""; }
  if (command === "calendar_links") return [];
  throw new Error("Not in this stand-in");
};
const answer = prompt => /^Write an email/.test(prompt) ? `Subject: A note\n\nHi,\n\n${/What the owner wants to say: (.*)/.exec(prompt)[1]}\n\nKay` : /<letter>/.test(prompt) ? "The school is closed because of a broken heater." : "Old lighthouses kept warm socks and lamps.";
const app = await launch(process.argv[2] ?? "/tmp/mail-talk", { native, answer });
for (const [label, options] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([name]) => !process.env.ONLY || process.env.ONLY === name)) {
  seen = new Set(); sent = []; marks = []; linked = true;
  const { page, errors, shot, say, lastReply } = await app.open(options);
  const settled = async (pattern, text = "") => { await page.waitForFunction(p => new RegExp(p, "s").test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""), pattern.source).catch(async () => assert.fail(`${text}: ${await lastReply()}`)); return lastReply(); }, told = async (text, pattern) => { await say(text); return settled(pattern, text); };
  const value = nth => page.locator("#mail .mail-card input").nth(nth).inputValue(), card = async words => { await page.waitForSelector("#mail .mail-card"); await page.waitForFunction(w => document.querySelector("#mail textarea")?.value.includes(w), words); }, leave = async () => { const back = page.locator("#mail .mail-back"); if (label === "phone" && await back.isVisible()) await back.click(); await page.click("#mail [data-mail=close]"); await page.waitForSelector("#mail[open]", { state: "detached" }).catch(() => {}); };
  // Before anything is asked, "the second one" and "delete it" are ordinary words.
  const today = await told("who emailed me today?", /came today/); assert.match(today, /2 letters came today, all unread/); assert.doesNotMatch(today, /Banana/); await shot(`${label}-today`);
  await told("read it", /Which one\?/); await told("read the first one", /Are you free for dinner/); await told("next email", /School closed.*broken heater/);
  await told("read the whole thing", /Bring cakes at 9 am/); await told("mark it as read", /marked as read/); assert.deepEqual(marks, [[4, true]]);
  await told("delete it", /can't delete letters, so nothing was deleted/); await shot(`${label}-cannot`); await told("forward it to Bob", /can't forward/);
  // Ana, not Banana; and a letter from last week is no yes for today.
  const ana = await told("did Ana email me today?", /Nothing came from “Ana” today/); assert.match(ana, /Photos from the lake/); assert.doesNotMatch(ana, /Banana/); await told("read it", /The one with the dog/);
  await say("tell her I love them all"); await card("I love them all"); assert.equal(await value(0), "ana@example.org"); assert.equal(await value(2), "Re: Photos from the lake"); assert.equal(sent.length, 0); await shot(`${label}-reply`); await leave(); await settled(/did not send/);
  // An address she was told, and two people at once.
  await told("remember that mom's email is rosa@example.org", /./); await told("what's mom's email address?", /rosa@example\.org/);
  await say("email mom and Sam I'm running late"); await card("I'm running late"); assert.equal(await value(0), "rosa@example.org, sam@example.org"); await shot(`${label}-two`); assert.deepEqual(await tooWide(page, "#mail .mail-sheet, #mail .mail-card"), []);
  await page.locator("#mail button:visible", { hasText: "Send" }).first().click(); await page.waitForFunction(() => /Sent to/.test(document.querySelector("#mail [data-mail=status]").textContent)); assert.deepEqual(sent.map(l => l.to), [["rosa@example.org", "sam@example.org"]]); await leave();
  // Her own answer as a letter.
  await told("write me two sentences about old lighthouses", /warm socks/); await say("email this to Gwen"); await card("warm socks"); await page.waitForSelector("#mail .mail-people:not([hidden])"); await page.waitForTimeout(600); assert.match(await page.textContent("#mail .mail-people"), /no address for “Gwen”.*remember that/s); await shot(`${label}-answer`); await leave(); assert.equal(sent.length, 1);
  // With no email linked, these sentences stay with her.
  assert.deepEqual(errors, []); await page.context().close(); linked = false;
  const bare = await app.open(options); await bare.say("reply to Sarah that I'll be there"); await bare.page.waitForFunction(() => /Hi Sarah,[^]*I'll be there/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? "")); assert.equal(await bare.page.isVisible("#mail"), false); assert.deepEqual(bare.errors, []); await bare.page.context().close();
  console.log(`${label}: days, names, "the first one", "tell her", two people, an answer as a letter`);
}
await app.close(); console.log("Email talk: every check passed.");
