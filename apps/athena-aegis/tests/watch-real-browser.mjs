// WATCH-TALK-1 browser proof: pages to keep an eye on, asked for and talked
// about in the chat, in the real app with invented shops and a stand-in for her
// model that answers one fixed word, so a sentence that is lost is seen at once.
// Usage: NODE_PATH=$(npm root -g) node tests/watch-real-browser.mjs [folder]
// ONLY=desktop,phone does one of them. SHOW=1 prints what was said.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const wrong = [], wanted = name => !process.env.ONLY || process.env.ONLY.split(",").includes(name);
const shop = { price: 89, stock: false, hours: "Open 9 to 5", down: false };
const app = await launch(process.argv[2] ?? "/tmp/watch-real", { answer: () => "MODEL.", native(command, { url } = {}) {
  if (command !== "tool_read_page") throw new Error("Not in this stand-in");
  if (shop.down || url.includes("gone")) throw new Error("The site answered HTTP 404");
  const page = (title, text, offer = null) => ({ title, url, withheld: 0, links: [], offer, text });
  if (url.includes("kettle")) return page("Halden kettle, 1.7 liters", `Halden kettle\n$${shop.price}.00`, { price: shop.price, currency: "USD", in_stock: true });
  if (url.includes("concert")) return page("The Lanterns live", `The Lanterns live\n${shop.stock ? "Add to cart" : "Sold out"}`);
  if (url.includes("lamps")) return page("Lamps", "Desk lamp\n$59.99\nFloor lamp\n$120.00");
  return page("Public pool", `Public pool\n${shop.hours}`);
} });

async function talks(name, options) {
  Object.assign(shop, { price: 89, stock: false, hours: "Open 9 to 5", down: false });
  const { page, say, lastReply, errors, shot, context, calls } = await app.open(options), kept = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.watches.v1") ?? '{"watches":[]}').watches);
  /** Says it. `open`: whether the page of watched pages may lie open then. */
  const ask = async (words, want, open = false) => {
    await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); const before = await page.locator("#messages .message").count(); await say(words);
    await page.waitForFunction(([before, source, flags]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length >= before + 2 && new RegExp(source, flags).test(all.at(-1).querySelector(".message-content")?.textContent.replace(/\s+/g, " ") ?? ""); }, [before, want.source, want.flags], { timeout: 5_000 }).catch(() => {});
    const reply = (await lastReply()).replace(/\s+/g, " "), seen = await page.isVisible("#watch[open]"); if (process.env.SHOW) console.log(`> ${words}\n  ${reply.slice(0, 330)}${seen ? "   [page]" : ""}`);
    if (!want.test(reply)) wrong.push(`${name}, ${words} => ${reply.slice(0, 220)}`); if (seen !== open) wrong.push(`${name}, ${words}: the page is ${seen ? "open" : "closed"}`);
  };
  // No address yet: she asks for it, says how to get one, and keeps the wish.
  await ask("tell me when the price of this drops", /^I can do that for a page on the web\. Paste the address of a page that shows the price, and I tell you when it goes down\./);
  await ask("how do I get the address", name === "phone" ? /tap Share or the three dots, then Copy link/ : /Press Ctrl and C/); await ask("under $60", /^All right, when it is 60 or less\. Now paste the address of the page\.$/);
  await ask("https://shop.example/kettle", /^I'm watching “Halden kettle, 1\.7 liters” on shop\.example\. It costs \$89\.00 now, and I tell you when it is \$60 or less\. I look every 6 hours, while Athena is running\./); await shot(`${name}-1-begun`);
  assert.deepEqual((await kept()).map(({ kind, below, every }) => [kind, below, every]), [["price", 60, "six"]]);
  await ask("make it 50", /^All right: I tell you when it is \$50 or less\. It is \$89\.00 now\./); await ask("check it every 10 minutes", /^Once an hour is the most often I look\. I look at “Halden kettle.+every hour now/);
  await ask("has it dropped yet", /^No change: it is still \$89\.00\. That is still \$39 above your \$50\./); shop.price = 79; await ask("how much is it now", /^Yes, it went down, from \$89\.00 to \$79\.00\. That is still \$29 above/); await shot(`${name}-2-looked`);
  await ask("what was the lowest price", /^The lowest I saw was \$79\.00, .+ the highest \$89\.00/); await ask("20% off", /^All right: I tell you when it is \$63\.20 or less/); await ask("undo", /^As it was before: I tell you when it is \$50 or less/); await ask("under 100", /^It is \$79\.00 already, so there is nothing to wait for/); await ask("tell me when it goes up", /when it goes up\. It is \$79\.00 now/);
  await ask("does it work when my pc is off", /^Only while Athena is running/); await ask("will you email me", /^I say it here in the chat.+no email/); await ask("can you buy it when it drops", /^No, I only tell you/);
  shop.down = true; await ask("check it again", /404.+The last price I saw was \$79\.00/); shop.down = false;
  // More than one, by name.
  await ask("let me know when https://tickets.example/concert tickets go on sale", /^I'm watching “The Lanterns live” on tickets\.example\. It is not in stock now, and I tell you when it is in stock/); await ask("keep an eye on town.example/pool and tell me if anything changes", /^I'm watching “Public pool” on town\.example\. I tell you when something on the page changes/);
  await ask("what are you watching", /^I have an eye on 3 pages:.*Public pool.+The Lanterns live.+not in stock.+Halden kettle.+\$79\.00 now/); await shot(`${name}-3-list`);
  await ask("has the kettle dropped", /^No change: it is still \$79\.00/); shop.stock = true; await ask("are the lanterns tickets back in stock", /^Yes, it is in stock now\./); await ask("I got them", /^Good\. Shall I take “The Lanterns live” off the list\?/); await ask("yes", /^“The Lanterns live” is off the list/); assert.equal((await kept()).length, 2); await ask("undo", /is back, and I watch it as before/); assert.equal((await kept()).length, 3);
  await ask("tell me a joke", /./); await ask("stop watching it", /^Which one: “.+” or “.+”\? Or say “all of them”/); await ask("stop watching the pool", /^I stopped watching “Public pool”/); await ask("actually keep watching it", /^I'm watching “Public pool” again, every 6 hours/); shop.hours = "Open 10 to 4"; await ask("anything new", /^Yes, something on the page has changed/); await ask("what changed", /^2 lines are different, seen .+I opened the page/, true); await shot(`${name}-4-changed`);
  // A page with several prices, a shop with nothing said, what is there already, and a page that is gone.
  await ask("tell me when the price on lights.example/lamps drops", /^I see more than one price on “Lamps”: \$59\.99 or \$120\.00\. Which one do you mean\?/, true); await ask("the second one", /^I'm watching “Lamps” on lights\.example\. It costs \$120\.00 now/); await ask("delete it", /^“Lamps” is off the list/);
  await ask("watch https://shop.example/kettle2", /^I read “Halden kettle, 1\.7 liters” on shop\.example\. It costs \$79\.00 now\. What should I wait for\?/, true); await shot(`${name}-5-choose`); await ask("a lower price", /^I'm watching .+when it goes down/); await ask("tell me when https://shop.example/kettle3 is under $100", /^It is \$79\.00 right now, so there is nothing to wait for/); await ask("never mind", /^All right, I watch nothing new/);
  await ask("tell me when https://shop.example/gone is back in stock", /404.+So I am not watching it/);
  await ask("stop watching everything", /^I stopped watching all 4 pages/); assert.ok((await kept()).every(watch => watch.state === "paused")); await ask("delete all my price alerts", /^Take all 4 pages off\?/); await ask("yes", /^All 4 are off the list/); assert.equal((await kept()).length, 0);
  await ask("is shop.example legit", /MODEL/); assert.ok(calls.filter(([command]) => command === "tool_read_page").every(([, { url }]) => /^https:\/\/(?:shop|tickets|town|lights)\.example\//.test(url)), "only the addresses that were named");
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true); assert.deepEqual(errors, []); await context.close();
}
// The shops are shared, so one after the other.
if (wanted("desktop")) await talks("desktop", DESKTOP); if (wanted("phone")) await talks("phone", PHONE);
await app.close(); assert.deepEqual(wrong, []); console.log("Talk about watched pages: passes");
