// PAGE-WATCH-1 and SITE-READ-1 browser proof, on a PC, a phone and in German:
// a price is watched, drops, and she says so; a whole (invented) website is
// read and then asked about; a reading is stopped.
// Usage: NODE_PATH=$(npm root -g) node tests/watch-browser.mjs [folder]
// ATHENA_LLM=http://127.0.0.1:8099 lets the real model answer from the website.
import assert from "node:assert/strict";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch, llm, tooWide } from "./view-harness.mjs";

const SITE = {
  "/": ["Kettle Help", "Menu\nWelcome to the help of the Halden kettle.\nPick a topic."],
  "/descale": ["Descaling", "Menu\nFill the kettle with equal parts water and white vinegar.\nLet it stand for 30 minutes, then boil it once and rinse it twice."],
  "/reset": ["Reset", "Menu\nHold the lid button for 9 seconds until the ring blinks blue.\nThe kettle then forgets its temperatures."],
  "/warranty": ["Warranty", "Menu\nThe Halden kettle has a warranty of 3 years.\nKeep the receipt."],
  "/staff": ["Staff only", "Menu\nThe secret word is marzipan."],
};
let price = 89, slow = 0;
const native = async (command, { url } = {}) => {
  if (command === "tool_read_page") {
    if (url.includes("gone")) throw new Error("The site answered HTTP 404");
    return { title: "Halden kettle, 1.7 liters", url, withheld: 0, links: [], offer: { price, currency: "USD", in_stock: true }, text: `Halden kettle, 1.7 liters\nBoils in three minutes.\n$${price}.00\nFree delivery over $50` };
  }
  if (command === "tool_site_map") return { pages: ["https://help.halden.example/warranty", "https://help.halden.example/staff"], closed: ["/staff"] };
  if (command === "tool_read_site_page") {
    await new Promise(done => setTimeout(done, slow));
    const path = new URL(url).pathname, page = SITE[path]; if (!page) throw new Error("The site answered HTTP 404");
    return { title: page[0], url, withheld: 0, offer: null, text: page[1], links: path === "/" ? ["https://help.halden.example/descale", "https://help.halden.example/reset", "https://help.halden.example/staff", "https://elsewhere.example/"] : [] };
  }
  if (command === "watch_notice") return true;
  throw new Error("Not in this stand-in");
};
const asked = [];
const app = await launch(process.argv[2] ?? "/tmp/watch", { native, answer: prompt => { asked.push(prompt); return "Hold the lid button for 9 seconds, as the Reset page says."; } });
const SIZES = [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", { ...PHONE, locale: "de-DE" }]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
try {
  for (const [size, options] of SIZES) {
    price = 89; slow = 0;
    const { page, errors, calls, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {} });
    const fits = async when => {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#watch :is(button,input,select,label,p)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size} ${when}: inside the window`);
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#watch :is(button,select)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && box.height < 43.5; }).map(node => `${node.textContent} ${node.getBoundingClientRect().height}`)), [], `${size} ${when}: large enough to touch`);
    };
    const press = async name => page.locator("#watch").getByRole("button", { name, exact: true }).click();
    // 1. The first page, then a page to watch.
    await openAbility(page, "nav-watch"); await page.waitForSelector("#watch[open]"); await page.waitForTimeout(400); await fits("first page"); await shot(`${size}-1-first`);
    await page.fill("#watch-address", "https://shop.example/gone"); await page.press("#watch-address", "Enter"); await page.waitForFunction(() => /404/.test(document.querySelector("[data-watch=status]").textContent));
    await page.fill("#watch-address", "https://shop.example/kettle"); await page.press("#watch-address", "Enter"); await page.waitForSelector("#watch .watch-kind"); await page.click("#watch input[value=price]"); await fits("choice"); await shot(`${size}-2-choose`);
    if (size === "german") { const left = await page.evaluate(() => document.querySelector("#watch").innerText); assert.doesNotMatch(left, /\b(?:She|What should|Watch it|Any change|How often|page)\b/, "no English is left"); }
    await press(size === "german" ? "Beobachten" : "Watch it"); await page.waitForSelector("#watch .watch-facts"); await fits("watched"); await shot(`${size}-3-watched`);
    // 2. Same price: nothing. A lower one: news, kept over a restart.
    const look = () => press(size === "german" ? "Jetzt nachsehen" : "Look now");
    await look(); await page.waitForFunction(() => /Nothing new\.|Nichts Neues\./.test(document.querySelector("[data-watch=status]").textContent));
    price = 69; await look(); await page.waitForSelector("#watch .watch-price"); assert.match(await page.textContent("#watch .watch-price"), /89.*→.*69/); await fits("news"); await shot(`${size}-4-news`);
    assert.equal(calls.filter(([name]) => name === "watch_notice").length, 1);
    // 3. By the clock, with the page closed: she says it in the chat.
    await page.click("[data-watch=close]"); price = 59;
    await page.evaluate(() => { const kept = JSON.parse(localStorage.getItem("athena.watches.v1")); kept.watches[0].looked = "2020-01-01T00:00:00.000Z"; localStorage.setItem("athena.watches.v1", JSON.stringify(kept)); });
    if (size === "pc") {
      await page.addInitScript(() => { const every = globalThis.setInterval; globalThis.setInterval = (act, ms, ...rest) => every(act, ms === 30000 ? 1000 : ms, ...rest); });
      await page.reload(); await page.waitForFunction(() => /went down from \$69\.00 to \$59\.00/.test(document.querySelector("#messages").textContent)); await page.waitForTimeout(400); await shot(`${size}-5-told`);
      await page.getByRole("button", { name: "See what is new" }).last().click(); await page.waitForSelector("#watch[open] .watch-price"); await page.click("[data-watch=close]");
    }
    if (size === "german") { assert.deepEqual(errors, []); await context.close(); continue; }
    // 4. A whole website, and a question about it in the same breath.
    slow = 150; await say("Read the whole website help.halden.example and tell me how to reset the kettle");
    await page.waitForFunction(() => /I have read 4 pages of help\.halden\.example/.test(document.querySelector("#messages").textContent), null, { timeout: 15000 });
    await page.waitForFunction(() => /9 seconds/.test([...document.querySelectorAll("#messages .message-athena")].at(-1).textContent), null, { timeout: 240000 }); await page.waitForTimeout(500); await shot(`${size}-6-site`);
    if (!llm) { assert.match(asked.at(-1), /help\.halden\.example/); assert.match(asked.at(-1), /Hold the lid button/); assert.doesNotMatch(asked.at(-1), /marzipan/); }
    else { await say("How long is the warranty?"); await page.waitForFunction(() => /3[ -]year|three[ -]year/i.test([...document.querySelectorAll("#messages .message-athena")].at(-1).textContent), null, { timeout: 240000 }); await shot(`${size}-7-warranty`); }
    assert.ok(!calls.some(([, args]) => /staff|elsewhere/.test(args?.url ?? "")), "nothing closed and no other site");
    // 5. Stopped at once: what was read until then is kept, and she says so.
    slow = 700; await say("read the whole site help.halden.example"); await page.waitForSelector("#attached-document .attached-ask"); await page.waitForTimeout(900); await shot(`${size}-8-reading`);
    await page.click("#attached-document .attached-ask"); await page.waitForFunction(() => /I stopped (?:after|reading)/.test([...document.querySelectorAll("#messages .message-athena")].at(-1).textContent));
    assert.deepEqual(await tooWide(page, "body, #messages"), [], "no sideways scrolling"); assert.deepEqual(errors, []); await context.close(); console.log(`${size}: ok`);
  }
} finally { await app.close(); }
