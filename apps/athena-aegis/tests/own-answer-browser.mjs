// OWN-CARD-1: a timer that is over, what came due, habits, a password's verdict and the score, on a PC, a phone and a
// small one: a card each, and the same words.
// Usage: NODE_PATH=$(npm root -g) [ONLY=desktop,phone,small,strong] node tests/own-answer-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/own-answer"), only = process.env.ONLY?.split(",");
const init = `{const real=Date,skip={by:0};globalThis.skipTime=minutes=>{skip.by+=minutes*6e4;};globalThis.Date=class extends real{constructor(...a){super(...(a.length?a:[real.now()+skip.by]));}static now(){return real.now()+skip.by;}};}`;
await Promise.all([["desktop", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 320, height: 568 } }], ["strong", PHONE]].filter(([label]) => !only || only.includes(label)).map(async ([label, options]) => {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce", timezoneId: "America/Chicago" }, { init, storage: { "athena.sounds.v1": "off", "athena.tour": "done" } });
  if (label === "strong") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  const last = () => page.evaluate(() => { const node = [...document.querySelectorAll("#messages .message .message-content")].at(-1), card = node.querySelector(".own-card,.game-score"); return { text: node.textContent.trim(), own: card?.dataset.own ?? card?.className, most: card?.querySelector(".figure-most")?.textContent, lit: card?.querySelectorAll(".own-lit").length, of: card?.querySelectorAll(".own-stars>i").length, thing: /([\w-]+)\.webp/.exec((card?.querySelector(".set-dial,.game-row") ?? card)?.style.getPropertyValue("--thing") || card?.style.getPropertyValue("--thing") || "")?.[1] }; });
  const asks = async (words, want, rest) => {
    const before = await page.evaluate(() => document.querySelectorAll("#messages .message").length); await say(words); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length > n + 1, before); await page.waitForTimeout(350);
    if (await page.evaluate(() => Boolean(document.querySelector("dialog[open]")))) { await page.evaluate(() => document.querySelector("dialog[open]").close()); await page.waitForTimeout(250); }
    const got = await last(); assert.match(got.text, want, `${label}: ${words}`); for (const [name, value] of Object.entries(rest)) assert.equal(got[name], value, `${label}: ${words}: ${name} (${got.text})`);
  };
  const comes = async (minutes, want, rest) => { await page.evaluate(by => skipTime(by), minutes); await page.waitForFunction(form => new RegExp(form).test([...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent), want.source, { timeout: 30000 }); await page.waitForTimeout(350); const got = await last(); for (const [name, value] of Object.entries(rest)) assert.equal(got[name], value, `${label}: ${want}: ${name} (${got.text})`); };
  await say("set a pasta timer for 9 minutes"); await page.waitForTimeout(500); await comes(9.1, /pasta timer (?:is|was) done/, { own: "over", thing: "pasta" });
  await say("remind me in 20 minutes to call mom"); await page.waitForTimeout(500); await comes(20.1, /You asked me to remind you.*: Call mom\./, { own: "due", most: "Call mom" }); await shot(`${label}-due`);
  await asks("start a habit of reading every day", /^Your new habit: Reading\. Every day\./, { own: "habit", most: "Reading" });
  await asks("I read yesterday", /^Done yesterday: Reading\./, { own: "habit", most: "Reading" }); await asks("I read today", /^Done: Reading\. 2 days in a row\./, { own: "habit", lit: 2, of: 2 });
  await asks("what's my reading streak", /^Reading: 2 days in a row\. That is your best so far\./, { most: "2 days in a row", lit: 2 }); await shot(`${label}-habits`); await asks("how are my habits", /^All of today's habits are done\./, { most: "done", thing: "habits" });
  await asks("start a habit of running every day", /^Your new habit: /, { own: "habit" }); await asks("I ran today", /^Done: /, { own: "habit" }); await asks("what are my streaks", /^Reading: 2 days in a row\. .+: 1 day in a row\.$/, { own: "runs", lit: 3 }); await shot(`${label}-runs`);
  await asks("is hunter22 a good password", /^Not a good one\. /, { own: "lock", most: "Not a good one", lit: 1, of: 4, thing: "lock-weak" });
  await asks("is t7#Lq9!vRz2&m a good password", /^Nothing stands out as weak in it\. /, { own: "lock", lit: 2, thing: "lock-fair" }); await shot(`${label}-lock`); assert.doesNotMatch(await page.evaluate(() => document.querySelector("#messages").textContent), /hunter22|t7#Lq9/);
  await asks("keep score for Anna, Ben and me", /./, {}); await asks("Anna 12 points", /./, {}); await asks("Ben 20 points", /./, {}); await asks("what's the score", /The score: Ben 20, Anna 12/, { thing: "owl" }); await shot(`${label}-score`);
  assert.deepEqual(await tooWide(page, ".message-content,.own-card,.own-card>*:not(.money-mark),.game-row>*:not(.money-mark)"), [], `${label}: nothing is wider than the page`);
  assert.deepEqual(errors, []); await context.close();
}));
await app.close(); console.log("OWN-CARD-1 proof passed");
