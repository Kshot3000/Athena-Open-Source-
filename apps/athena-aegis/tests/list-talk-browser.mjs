// LIST-TALK-1 browser proof, in the real page with a stand-in model: a talk about a list goes on sentence by sentence,
// her questions are answered with a word or a press, and talk that only sounds alike goes to her model.
// Usage: NODE_PATH=$(npm root -g) node tests/list-talk-browser.mjs [output folder]
// SHARP=1 takes the pictures twice as sharp.
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const PANCAKES = "## Fluffy pancakes\n\nServes 4\n\n**Ingredients**\n- 2 cups flour\n- 2 cups milk\n- 2 large eggs\n\n**Instructions**\n1. Whisk the flour in a bowl.\n2. Beat in the milk and eggs.\n3. Bake for 3 minutes.";
const asked = [], app = await launch(process.argv[2] ?? "/tmp/list-talk", { answer: said => { asked.push(said); return /pancake/i.test(said) ? PANCAKES : "Understood."; } });
const sharp = process.env.SHARP ? { deviceScaleFactor: 2 } : {}, storage = { "athena.sounds.v1": "off" };
/** One window, and how to talk in it. */
const room = async (options, more) => {
  const got = await app.open({ ...options, ...sharp }, { storage, ...more }), { page } = got;
  const answers = () => page.locator("#messages .message-athena").count(), next = async act => { const before = await answers(); await act(); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n, before); };
  const told = async (words, reply) => { const before = asked.length; await next(() => got.say(words)); assert.match(await got.lastReply(), reply, words); assert.equal(asked.length, before, `${words}: her model is not asked`); };
  const hers = async words => { const before = asked.length; await got.say(words); await page.waitForTimeout(600); assert.equal(asked.length, before + 1, `${words}: this one is for her model`); };
  const steps = () => page.$$eval("#messages .message:last-child .message-action-next", all => all.map(node => node.textContent)), press = async (name, reply) => { await next(() => page.getByRole("button", { name, exact: true }).click()); assert.match(await got.lastReply(), reply, name); };
  const left = list => page.evaluate(list => JSON.parse(localStorage.getItem("athena.lists.v1") ?? '{"items":[]}').items.filter(i => i.list === list && !i.done).map(i => i.text), list);
  return { ...got, told, hers, steps, press, left };
};

{
  const { context, page, errors, shot, told, hers, steps, press, left } = await room({ viewport: { width: 1396, height: 889 } });
  // Before any list: only what is surely about one.
  await hers("I need coffee"); await hers("make it pretty"); await hers("milk");
  await told("running low on dish soap", /^I put dish soap on your shopping list\.$/);
  await told("cheese", /^I put cheese on/); await told("milk eggs bread", /^I put milk, eggs and bread on/); await told("eggs", /^Eggs were already on your shopping list\.$/); await told("make that 3", /^I changed eggs to 3 eggs on/);
  await told("I meant oat milk", /^I changed milk to oat milk on/); assert.deepEqual(await left("shopping"), ["Dish soap", "Cheese", "Oat milk", "3 eggs", "Bread"]);

  // Her offer: a press, a word, or something else altogether.
  await told("did we put butter on the list already", /^No, butter is not on your shopping list\. Shall I put it there\?$/); assert.deepEqual(await steps(), ["Put it there"]); await shot("1-offer");
  await press("Put it there", /^I put butter on your shopping list\.$/); assert.deepEqual(await steps(), []); assert.match(await page.textContent("#messages .message-user:nth-last-child(2) .message-content"), /^Put it there$/);
  await told("is ham on my list?", /Shall I put it there\?$/); await told("yes", /^I put ham on/); await told("never mind the ham", /^I took ham off/); await told("is rice on my list?", /Shall I/); await hers("why is rice white?"); assert.deepEqual(await steps(), []);

  // Which of two is one press.
  await told("add almond milk to my shopping list", /^I put almond milk/); await told("remove milk from my shopping list", /^Which one is “milk”/); assert.deepEqual((await steps()).sort(), ["Almond milk", "Oat milk"]); await shot("2-which");
  await press("Almond milk", /^I took almond milk off your shopping list\.$/);

  // In the shop, and at home again.
  await told("got milk, eggs and bread", /^Done: oat milk, 3 eggs and bread\. 3 things left on your shopping list\.$/); await told("I got everything", /^Done: .+\. That was the last thing on your shopping list\.$/);
  await told("clear it out", /^Your shopping list is empty now\./); assert.deepEqual(await steps(), ["Put it back"]); await press("Put it back", /back on your shopping list\.$/);

  // A new list, one thing after another.
  await told("make a list", /^What shall I call it\?$/); await told("camping", /^Your Camping list is ready\. Tell me what to add\.$/); await page.waitForSelector("#lists[open]"); await page.keyboard.press("Escape"); await page.waitForSelector("#lists[open]", { state: "hidden" });
  await told("a tent", /^I put a tent on your Camping list\.$/); await told("two lamps and a rope", /^I put two lamps and a rope on/); await told("that's all", /^All right\. 3 things are on your Camping list\.$/); await shot("3-camping");

  // Things to do.
  await told("add mow the lawn, call mom and pay the electric bill to my to-do list", /to-do list/); await told("what should I do first", /^First on your to-do list: mow the lawn\. 2 things after that\.$/); await told("add apples", /^I put apples on your shopping list\.$/);
  await told("called mom", /^Done: call mom\./); await told("the electric bill is paid", /^Done: pay the electric bill\. 1 thing left/); await told("done with the lawn", /^Done: mow the lawn\. That was the last/);
  assert.deepEqual(await tooWide(page, "#messages *"), []); assert.deepEqual(errors, []);

  await context.close();
}
{
  // LIST-MEND-1: crossed off too early, which list, and from one list to another, also on a phone.
  for (const [name, options] of [["5-mend", { viewport: { width: 1396, height: 889 } }], ["6-mend-phone", PHONE]]) {
    const { context, page, errors, told, hers, left, shot } = await room(options);
    await told("add milk, eggs and bread to my shopping list", /^I put/); await told("start a list called Costco with paper towels and batteries", /^I started/); await told("I got the milk and eggs", /^Done: milk and eggs/);
    await told("they were out of milk", /^Milk: open again on your shopping list\.$/); assert.deepEqual(await left("shopping"), ["Milk", "Bread"]); await told("undo", /done again/);
    await told("what did I already buy?", /^2 of 3 things on your shopping list: milk and eggs\.$/); await told("which list are the batteries on?", /^Batteries are on your Costco list\.$/);
    await told("move everything from Costco to my shopping list", /^I moved paper towels and batteries from your Costco list to your shopping list\.$/); assert.deepEqual((await left("shopping")).sort(), ["Batteries", "Bread", "Paper towels"]);
    await shot(name); await hers("the store was out of patience"); assert.deepEqual(await tooWide(page, "#messages *"), []); assert.deepEqual(errors, []); await context.close();
  }
}
{
  // In the kitchen the recipe comes first, also right after a list.
  const { context, page, errors, say, told } = await room({ viewport: { width: 1396, height: 889 } }), ui = key => `#cook [data-cook="${key}"]`;
  await say("cook pancakes with me"); await page.waitForSelector("#cook[data-page=ready]"); if (await page.getAttribute(ui("voice"), "aria-pressed") === "true") await page.click(ui("voice")); await page.click(ui("next"));
  const type = async (words, reply) => { await page.fill(ui("question"), words); await page.press(ui("question"), "Enter"); await page.waitForFunction(source => new RegExp(source).test(document.querySelector("#cook .cook-said").textContent), reply.source); };
  await type("add milk to my shopping list", /^I put milk on your shopping list/); await type("how much milk do I need", /^2 cups milk\.$/); await type("we're out of butter", /^I put butter on your shopping list/);
  // Right after a recipe with eggs: what to take instead, and not "That did not work".
  await type("we're out of eggs", /^For 1 egg, take:\n/);
  assert.deepEqual(errors, []); await context.close();
}
{
  // Her brain is not started: a list needs none, and neither does "yes".
  const { context, page, errors, told, press } = await room({ viewport: { width: 1396, height: 889 } }, { status: { state: "stopped" } });
  await told("is milk on my shopping list?", /Shall I put it there\?$/); await told("yes please", /^I put milk on/); await told("is butter on my list?", /Shall I/); await press("Put it there", /^I put butter on/); assert.deepEqual(errors, []); await context.close();
}
{
  // In another language the press is in that language, and the owner's own words stay.
  const { context, errors, told, steps } = await room({ viewport: { width: 1396, height: 889 }, locale: "de-DE" }, { storage: { ...storage, "athena.language.v1": "de" } });
  await told("is milk on my shopping list?", /Shall I put it there\?$/); assert.deepEqual(await steps(), ["Dort hinzufügen"]); await told("yes", /milk auf deine Einkaufsliste/); await told("add milk chocolate and milk rolls to my shopping list", /milk rolls/); await told("clear my shopping list", /empty now/); assert.deepEqual(await steps(), ["Zurückholen"]); assert.deepEqual(errors, []); await context.close();
}
{
  const { context, page, errors, told, steps, shot } = await room(PHONE); await told("add oat milk and almond milk to my shopping list", /^I put/); await told("remove milk from my shopping list", /^Which one/); assert.equal((await steps()).length, 2);
  assert.deepEqual(await tooWide(page, "#messages *"), []); await shot("4-phone"); assert.deepEqual(errors, []); await context.close();
}
await app.close(); console.log("List talk: every check passed.");
