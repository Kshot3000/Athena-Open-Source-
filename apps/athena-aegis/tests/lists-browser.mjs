// LISTS-1 browser proof: asked for in the chat, then done by hand on the screen.
// Usage: NODE_PATH=$(npm root -g) node tests/lists-browser.mjs [output folder]
// ONLY=desktop,wide,phone picks one part.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";
import { openAbility } from "./open-ability.mjs";

const RECIPE = "## Simple carbonara\n\n**Ingredients**\n- 200 g spaghetti\n- 2 large eggs\n- 100 g bacon\n\n**Instructions**\n1. Boil the pasta.\n2. Mix it all.";
const DINNERS = "Five easy dinners:\n\n- **Monday:** Tomato soup\n- **Tuesday:** Baked cod with rice\n\n## Shopping list\n- 6 tomatoes\n- 2 cod fillets\n- 1 bag of rice\n- 2 cups water";
let asked = [];
const { open, close, out } = await launch(process.argv[2] ?? "/tmp/lists-proof", { answer: (prompt, request) => { asked.push(request); return /carbonara/.test(prompt) ? RECIPE : /dinners for the week/.test(prompt) ? DINNERS : "Try an omelette with the milk and eggs."; } });
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem("athena.lists.v1") ?? "null"));
const left = async (page, list) => (await stored(page)).items.filter(i => i.list === list && !i.done).map(i => i.text);
const only = process.env.ONLY?.split(",");

const SIZES = [["desktop", { viewport: { width: 1396, height: 889 } }], ["wide", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]];
for (const [name, options] of SIZES.filter(([each]) => !only || only.includes(each))) {
  asked = [];
  const { context, page, errors, say, shot } = await open(options);
  const ui = key => `#lists [data-lists="${key}"]`;
  /** Says it and waits for her answer to it. */
  const tell = async (words, about) => {
    const before = await page.locator("#messages .message .message-content").count(); await say(words);
    await page.waitForFunction(([n, about]) => { const all = [...document.querySelectorAll("#messages .message .message-content")]; return all.length > n + 1 && new RegExp(about, "i").test(all.at(-1).textContent); }, [before, about]);
    return page.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].at(-1).textContent.replace(/\s+/g, " ").trim());
  };
  assert.match(await tell("Add milk to my shopping list", "shopping list"), /^I put milk on your shopping list\./);
  assert.match(await tell("and eggs", "eggs"), /^I put eggs on your shopping list/);
  assert.match(await tell("we're out of coffee", "coffee"), /^I put coffee on your shopping list/);
  assert.equal(asked.length, 0, "the model is not asked to keep a list");
  // A recipe is one press away from the list, and no more than one.
  await tell("how do I make carbonara for two?", "spaghetti");
  const shop = page.getByRole("button", { name: "Put on shopping list" }); await shop.waitFor(); await shot(`${name}-0-recipe`); await shop.click();
  await page.waitForFunction(() => /I put 200 g spaghetti, 2 large eggs and 100 g bacon on your shopping list/.test(document.querySelector("#messages").textContent)); assert.equal(await shop.count(), 0);
  assert.match(await tell("add the ingredients to my shopping list", "already on your shopping list"), /200 g spaghetti/);
  // LISTS-3: asked in one breath. Her model hears only the question, and the app keeps the list.
  const count = asked.length;
  assert.equal(await tell("ok now plan 2 dinners for the week and put what I need on my shopping list", "I put 6 tomatoes"), "I put 6 tomatoes, 2 cod fillets and 1 bag of rice on your shopping list.");
  assert.equal(asked.length, count + 1); const heard = asked.at(-1).messages.at(-1).content; assert.match(heard, /^plan 2 dinners for the week\n\n.*"Shopping list"/s); assert.doesNotMatch(heard, /my shopping list|what I need/);
  assert.ok(!asked.at(-1).views && !asked.at(-1).web_tools, "no view opens over it, and no search for what she knows"); assert.equal(await page.evaluate(() => [...document.querySelectorAll("#messages .message-user .message-content")].at(-1).textContent.trim()), "ok now plan 2 dinners for the week and put what I need on my shopping list"); await shot(`${name}-0-dinners`);
  assert.match(await tell("just add a lemon to the list then", "lemon"), /^I put a lemon|^I put lemon/); assert.match(await tell("nvm no lemon", "lemon"), /^I took lemon off/);
  assert.match(await tell("remove the rice from my shopping list", "rice"), /^I took 1 bag of rice off/); await tell("take the tomatoes and the cod off", "off your");
  // Nothing on a list when her answer holds none.
  assert.match(await tell("what should I cook tonight? put it on my shopping list", "no list in that answer"), /so I put nothing on your shopping list/);
  assert.match(await tell("I got the bacon", "Done"), /^Done: 100 g bacon/i);
  assert.match(await tell("add call the plumber to my to-do list", "to-do"), /“call the plumber”/);
  assert.match(await tell("what's on my shopping list?", "Milk"), /things/);
  await shot(`${name}-1-chat`);
  await tell("what can I cook with my shopping list?", "omelette");
  assert.match(JSON.stringify(asked.at(-1).messages.at(-1)), /Shopping list:[\s\S]*Milk/);

  // The screen.
  await openAbility(page, "nav-lists"); await page.waitForSelector("#lists[open]");
  const rows = () => page.$$eval('#lists [data-lists="open"] .lists-text', all => all.map(node => node.textContent));
  const row = text => page.locator("#lists .lists-item", { hasText: text }).first(), press = text => row(text).locator(".lists-star").click();
  const add = async text => { await page.fill(ui("quick"), text); await page.press(ui("quick"), "Enter"); };
  assert.ok((await rows()).includes("Milk"));
  await add("bread, 6 apples, toothpaste and batteries");
  for (const text of ["Bread", "6 apples", "Toothpaste", "Batteries"]) assert.ok((await rows()).includes(text), text);
  assert.ok(await page.locator("#lists .lists-shelf").count() > 3, "shelves");
  await page.waitForTimeout(700); await shot(`${name}-2-shopping`);
  // LISTS-PHONE-1: a narrow screen has the shelf over its things, so no word breaks; and only the list scrolls, never the whole window.
  const still = () => page.$eval("#lists", node => node.scrollHeight - node.clientHeight); assert.equal(await still(), 0);
  if (name === "phone") {
    assert.equal(await page.locator("#lists .lists-shelf").first().isVisible(), false, "nothing stands beside the words");
    assert.match(await page.$eval('#lists [data-lists="open"] ul', node => getComputedStyle(node, "::before").content), /Fruit and vegetables/);
    assert.ok(await page.$$eval('#lists [data-lists="open"] .lists-text', all => all.every(node => node.getBoundingClientRect().height < 50)), "one line each");
    await page.setViewportSize({ width: 360, height: 520 }); assert.equal(await still(), 0, "a short screen, or one with the keyboard open");
    assert.ok(await page.$eval('#lists [data-lists="open"]', node => node.parentElement.scrollHeight > node.parentElement.clientHeight)); await page.setViewportSize(PHONE.viewport);
  } else assert.equal(await page.locator("#lists .lists-shelf").first().isVisible(), true);
  await press("Milk"); await press("6 apples"); await page.waitForTimeout(1200);
  // LISTS-DONE-1: how far along it is, as a line under the name where there is no room for the stars at the side.
  const way = await page.$eval(ui("way"), node => ({ seen: node.getClientRects().length > 0, part: node.firstElementChild.getBoundingClientRect().width / node.getBoundingClientRect().width }));
  assert.equal(way.seen, name !== "wide", "the stars at the side, or the line"); if (way.seen) { const { items } = await stored(page), mine = items.filter(i => i.list === "shopping"); assert.ok(Math.abs(way.part - mine.filter(i => i.done).length / mine.length) < .02, String(way.part)); }
  assert.ok(!(await rows()).includes("Milk")); assert.ok(!(await left(page, "shopping")).includes("Milk"));
  // Change a thing by pressing on its words.
  await page.locator("#lists .lists-text", { hasText: "Coffee" }).click(); await page.fill("#lists .lists-write input", "Coffee beans"); await page.keyboard.press("Enter");
  assert.ok((await rows()).includes("Coffee beans"));
  // Take one off and bring it back.
  await row("Batteries").hover(); await row("Batteries").locator(".lists-off").click();
  assert.ok(!(await rows()).includes("Batteries")); await shot(`${name}-3-undo`);
  await page.click(ui("undo")); assert.ok((await rows()).includes("Batteries"));
  if (!await page.locator(ui("finished")).evaluate(node => node.open)) await page.click(`${ui("finished")} summary`);
  await page.waitForTimeout(500); await shot(`${name}-4-done`);
  // A list of their own.
  await page.click(ui("new")); await page.fill(`${ui("fresh")} input`, "Camping trip"); await page.keyboard.press("Enter");
  await add("tent, sleeping bags, a torch"); assert.deepEqual(await rows(), ["Tent", "Sleeping bags", "A torch"]);
  await page.click(ui("rename")); await page.fill("#lists .lists-head input", "Lake trip"); await page.keyboard.press("Enter");
  assert.equal(await page.textContent(ui("name")), "Lake trip");
  if (name === "phone") assert.equal(await page.$$eval("#lists .lists-head button", all => new Set(all.filter(node => !node.hidden).map(node => node.offsetTop)).size), 1, "one line of buttons");
  for (const text of ["Tent", "Sleeping bags", "A torch"]) await press(text);
  await page.waitForTimeout(1700); assert.equal(await page.textContent(ui("count")), "All done"); await shot(`${name}-5-whole`);
  assert.equal(await page.locator("#lists .lists-sky").evaluate(node => node.hasAttribute("data-whole")), true);
  // LISTS-DONE-1: its own stars over the temple, one for each thing, drawn because the last one was just done; and the way to a fresh list in sight.
  const figure = () => page.$eval(ui("figure"), node => ({ seen: node.getClientRects().length > 0, stars: node.querySelectorAll("image").length, lines: node.querySelectorAll("line").length, now: node.hasAttribute("data-now") }));
  assert.deepEqual(await figure(), { seen: true, stars: 3, lines: 2, now: true }); assert.equal(await page.textContent(ui("none")), "Everything here is done.");
  await page.click(ui("anew")); assert.deepEqual([(await rows()).length, (await figure()).seen, await page.locator(ui("anew")).isVisible()], [0, false, false]);
  await page.click(ui("undo")); assert.deepEqual(await figure(), { seen: true, stars: 3, lines: 2, now: false }, "what was done before is not drawn again");
  await page.click(ui("remove")); assert.equal((await stored(page)).lists.length, 0);
  await page.click(ui("undo")); assert.equal((await stored(page)).lists[0].name, "Lake trip");
  assert.deepEqual(await tooWide(page, "#lists, #lists *:not(.lists-side)"), []);
  await page.click(ui("close"));
  // Asked for in the chat, seen on the screen; and it is all there after a restart.
  await say("show my shopping list"); await page.waitForSelector("#lists[open]");
  assert.equal(await page.textContent(ui("name")), "Shopping"); await page.click(ui("close"));
  const before = await stored(page); await page.reload(); await page.waitForTimeout(1200); assert.deepEqual(await stored(page), before);
  assert.match(await tell("what's on my to-do list", "plumber"), /Call the plumber/);
  assert.deepEqual(errors, []); await context.close(); console.log(`${name}: ok`);
}
await close(); console.log(`Pictures in ${out}`);
