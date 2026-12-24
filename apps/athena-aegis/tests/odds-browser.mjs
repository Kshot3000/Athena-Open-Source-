// SPORTS-ODDS-1: drives the page with small made-up answers on a PC and a phone.
// node tests/odds-browser.mjs [folder] [desktop|phone]
import assert from "node:assert/strict";
import { launch, DESKTOP, PHONE } from "./view-harness.mjs";
import { answers } from "./odds-fixtures.mjs";
const [folder = "/tmp/odds", only = ""] = process.argv.slice(2), give = answers(Date.now()), asked = [];
let down = "";
const app = await launch(folder, { native: (command, { kind, query }) => { if (command !== "now_feed") throw new Error("Not in this stand-in"); asked.push(kind); if (kind === down) throw new Error("Polymarket did not answer. Check the internet connection."); return { text: JSON.stringify(give(kind, query)), fetched_at: Date.now(), stale: false, note: "" }; } });
for (const [name, size] of [["desktop", DESKTOP], ["phone", PHONE]].filter(([name]) => !only || name === only)) {
  const { page, errors, say, shot, lastReply, context } = await app.open(size, { storage: { "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "allow" }) } }), phone = name === "phone";
  const line = want => page.waitForFunction(text => document.querySelector("[data-sports=line]").textContent.includes(text), want), detail = page.locator("[data-sports=detail]");
  const fits = async at => { const wide = await page.evaluate(() => [...document.querySelectorAll("#sports .odds-card,#sports .odds-cell,#sports .now-match,#sports .odds-ends,#sports .sports-detail,#sports .odds-table")].filter(node => node.clientWidth && node.scrollWidth > node.clientWidth + 1).map(node => node.className)); assert.deepEqual(wide, [], `${name}: ${at} is cut off`); };
  await say("who is favored in the Texans game"); await line("ESPN's forecast says 71%");
  assert.match(await detail.innerText(), /All three favor the Texans/); assert.match(await detail.locator(".odds-view").nth(1).innerText(), /74%[\s\S]*26%/, "the two chances make 100%");
  assert.ok((await page.locator(".sports-detail .now-match").boundingBox()).height > 150, "the game is drawn whole"); await page.waitForSelector(".odds-history svg"); assert.match(await page.locator(".odds-history").innerText(), /\+/, "the favorite's own price, which rose"); await fits("a game"); await shot(`${name}-game`);
  // What it pays: the box, a pressed price, and a wrong amount.
  const pays = page.locator(".odds-pays"); await page.fill(".odds-form input", "30"); assert.match(await pays.innerText(), /\$40\.00/); await page.locator(".odds-cell").nth(3).click(); assert.match(await pays.innerText(), /\$102\.00/);
  await page.fill(".odds-form input", "zero"); assert.match(await pays.innerText(), /above zero/); await page.fill(".odds-form input", "30");
  await page.getByRole("button", { name: "Follow Texans" }).click(); assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("athena.sports.v1"))), { teams: [{ league: "nfl", id: "34", name: "Texans" }], format: "american", stake: 30 });
  if (phone) { await page.click("[data-format=decimal]"); assert.match(await detail.innerText(), /1\.33/, "on a phone the way prices are written stands with the prices"); await page.click("[data-format=american]"); await page.getByRole("button", { name: "All games" }).click(); assert.equal(await page.locator(".sports-list [data-large]").count(), 1, "the next game leads the list, large"); assert.equal(await page.locator(".odds-game:visible").count(), 2); }
  assert.match(await page.locator("[data-sports=list]").innerText(), /^Your teams/i); if (!phone) { await page.click("[data-format=decimal]"); assert.match(await page.locator("[data-sports=list]").innerText(), /1\.33/); await page.click("[data-format=american]"); } await shot(`${name}-list`);
  await page.locator(".odds-game", { hasText: "Broncos" }).click(); await line("had to win by more than 3.5"); assert.equal(await page.locator(".odds-slip").count(), 0, "no sum for a game that is over"); await page.waitForSelector(".odds-chart svg, svg.odds-chart"); await fits("a finished game"); await shot(`${name}-over`);
  if (phone) { await page.keyboard.press("Escape"); assert.equal(await page.locator("#sports[open]").count(), 1, "back goes to the list first"); }
  await page.click("[data-tab=title]"); await line("To win the Super Bowl"); assert.equal(await page.locator(".odds-runner").count(), 4); await page.locator(".odds-runner").nth(1).click(); assert.match(await detail.innerText(), /Buffalo Bills, over time/); await fits("the title race"); await shot(`${name}-title`);
  await page.click("[data-tab=table]"); await line("Bills"); await fits("the table"); assert.equal(await page.locator("[data-mine]").count(), 1); await shot(`${name}-table`);
  await page.click("#sports [data-tab=news]"); await line("Texans keep their quarterback"); await page.click("[data-sports=close]");
  assert.match(await lastReply(), /71%.*These are prices, not advice\.$/s);
  await say("how much does $20 on -150 pay"); await page.waitForFunction(() => /\$33\.33/.test(document.querySelector("#messages").textContent)); assert.equal(await page.locator("#sports[open]").count(), 0);
  // One source down: the rest stays, and the page says who did not answer.
  down = "betmarkets"; await say("odds on the Eagles game"); await line("The odds give them 72%"); assert.doesNotMatch(await detail.innerText(), /Polymarket/); down = "";
  assert.deepEqual(errors, []); await context.close();
  // A child never gets here, and an owner who said Ask is asked first.
  const ask = await app.open(size, { storage: { "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "ask" }) } }), before = asked.length;
  await ask.say("NFL odds"); await ask.page.waitForSelector("[data-sports=consent]:not([hidden])"); assert.equal(asked.length, before, "nothing is looked up before the yes"); await ask.page.click("[data-sports=agree]"); await ask.page.waitForSelector(".odds-game"); await ask.context.close();
  console.log(`${name}: ok`);
}
await app.close();
