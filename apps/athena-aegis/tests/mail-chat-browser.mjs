// MAIL-CHAT-1 browser proof: letters in the chat look like letters, say the same words as before, and open at a press.
// Usage: NODE_PATH=$(npm root -g) node tests/mail-chat-browser.mjs [output folder]   (ONLY=desktop,phone,small,german,strong)
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const at = h => Math.round(Date.now() / 1000) - h * 3600;
const LETTERS = [
  { uid: 6, from: ["Sam Rivers", "sam@example.org"], subject: "Dinner on Friday?", hours: 26, unread: true, text: "Hi Kay,\n\nAre you free for dinner on Friday at seven? I booked a table for four at Luigi's on Main Street. Ann and Bo are coming too.\n\nCould you bring the board game?\n\nSam", sum: "Sam asks if you are free for dinner on Friday at seven at Luigi's, and to bring the board game." },
  { uid: 5, from: ["Bright Power", "billing@brightpower.example"], subject: "Your *December* bill (electricity): ready", hours: 27, unread: true, text: "Your bill is $84.20.", sum: "Your bill for December is $84.20. It is paid from your bank account on January 5." },
  { uid: 4, from: ["Oak Street School", "office@oakstreet.example"], subject: "School closed on Thursday", hours: 50, unread: true, text: "The school is closed on Thursday.", sum: "School is closed on Thursday because of a broken heater. The bake sale on Friday goes ahead: bring cakes by 9 am." },
  { uid: 3, from: ["", "a-very-long-address-without-any-name@mail.newsletters.example"], subject: "", hours: 400, unread: true, text: `${"A long letter. ".repeat(80)}`, sum: "It is a newsletter about gardens." },
];
const person = ([name, address]) => ({ name, address }), head = l => ({ folder: "INBOX", uid: l.uid, from: [person(l.from)], to: [], subject: l.subject, when: at(l.hours), unread: l.unread });
const native = (command, args) => {
  if (command === "mail_accounts") return [{ id: "a1", name: "Kay", address: "kay@example.org" }];
  if (command === "mail_list") { const f = args.find, found = LETTERS.filter(l => l.from.join(" ").toLowerCase().includes(f.from.toLowerCase())); return { heads: found.map(head), unread: 4, more: false }; }
  if (command === "mail_read") { const l = LETTERS.find(l => l.uid === args.uid); return { ...head(l), cc: [], replyTo: [], text: l.text, files: [], id: "x", thread: [], cut: false }; }
  if (command === "mail_mark") return null; if (command === "calendar_links") return []; throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/mail-chat", { native, answer: prompt => LETTERS.find(l => prompt.includes(l.from[1]))?.sum ?? "Understood." });
const only = process.env.ONLY?.split(",");
for (const [label, options, more = {}] of [["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["german", PHONE, { storage: { "athena.language.v1": "de" } }], ["strong", PHONE, { strong: true }]]) {
  if (only && !only.includes(label)) continue;
  const { page, errors, shot, say } = await app.open(options, { storage: more.storage ?? {} }), last = () => page.locator("#messages .message .message-content").last();
  if (more.strong) await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const rows = count => page.waitForFunction(count => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.querySelectorAll(".letter-list>.letter-row").length === count, count), dry = text => text.replace(/\s+/g, " ").trim();
  const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll(".letter-list,.letter-sheet")].flatMap(card => { const edge = card.getBoundingClientRect(); return [...card.querySelectorAll("strong,time,p,.letter-subject,.letter-gist")].filter(part => { const box = part.getBoundingClientRect(); return box.right > edge.right + .5 || box.left < edge.left - .5 || part.scrollWidth > part.clientWidth + 1 && getComputedStyle(part).display !== "inline"; }).map(part => part.textContent); })), [], "every word stands inside its card");
  await say("any new emails?"); await rows(4); await page.waitForTimeout(300); await shot(`${label}-new`); await inside();
  assert.equal(await last().locator("[data-unread]").count(), 4); assert.deepEqual(await last().locator(".letter-seal").evaluateAll(seals => seals.map(seal => seal.dataset.letter)), ["S", "B", "O", "A"]);
  await say("summarize my unread emails"); await page.waitForFunction(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.querySelectorAll(".letter-gist").length === 4); await page.waitForTimeout(400); await shot(`${label}-sum`); await inside();
  // The words are the same as before, in the same order, for copying and for her voice.
  if (label !== "german") assert.match(dry(await last().textContent()), /^Sam Rivers: Dinner on Friday\? \(\S+\): Sam asks .+ board game\.Bright Power: Your \*December\* bill \(electricity\): ready \(\S+\): Your bill for December is \$84\.20\./);
  else assert.match(await last().locator("time").first().textContent(), /Gestern|tag|woch/);
  // A letter she shows is a sheet of paper.
  await say("what does the email from Sam say?"); await page.waitForSelector("#messages .letter-sheet blockquote"); await page.waitForTimeout(300); await shot(`${label}-letter`); await inside();
  if (label !== "german") assert.match(dry(await last().textContent()), /^Sam Rivers: Dinner on Friday\? \(\S+\)Hi Kay, ?Are you free/);
  // A long one is its line and what it says, on one card.
  await say("read the email from a-very-long-address"); await page.waitForFunction(() => /garden/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.querySelector("div.letter-list")?.textContent ?? "")); await page.waitForTimeout(300); await shot(`${label}-long`); await inside();
  assert.deepEqual(await tooWide(page, "#messages"), []);
  // A press opens the letter, from the keyboard as well.
  const go = page.locator("#messages .letter-open").nth(1); assert.equal(await go.getAttribute("aria-label"), label === "german" ? "Die Nachricht von Bright Power öffnen" : "Open the letter from Bright Power");
  // Nothing of a row is hidden by the button that lies over it, in high contrast either.
  assert.equal(await go.evaluate(node => getComputedStyle(node).backgroundColor), "rgba(0, 0, 0, 0)");
  // The card begins at the edge of the answer: no room is kept for numbers.
  const edges = await page.evaluate(() => { const list = document.querySelector("#messages ol.letter-list"), at = node => node.getBoundingClientRect().left; return at(list.querySelector(".letter-seal")) - at(list); }); assert.ok(edges < 30, `${edges}`);
  if (label === "desktop") { await go.focus(); await page.keyboard.press("Enter"); } else await go.tap();
  await page.waitForSelector("#mail[open] .mail-letter"); assert.match(await page.textContent("#mail .mail-letter h3"), /December/); await page.evaluate(() => document.getElementById("mail").close()); assert.equal(await page.locator("#messages .letter-row").nth(1).getAttribute("data-unread"), null);
  assert.deepEqual(errors, []); console.log(`${label}: listed, summed up, shown, opened`);
}
await app.close(); console.log("Letters in the chat: every check passed.");
