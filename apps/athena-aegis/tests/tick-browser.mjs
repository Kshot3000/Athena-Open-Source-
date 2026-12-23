// TICK-1 browser proof: a box in her checklist is ticked with a press or the
// keyboard, stays ticked after a restart, and she is told. The lines of an
// answer go to the owner's Lists with one press.
// Usage: NODE_PATH=$(npm root -g) node tests/tick-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const PACK = `Here is what to bring:

**Clothes**

- [ ] Rain jacket
- [ ] Two warm sweaters, because the evenings by the river are colder than people think and the wind comes straight from the sea
- [x] Walking shoes

**Papers**

- [ ] Passport
  - [ ] a copy of it
- [ ] Tickets, see [the page](https://example.org/tickets)

\`\`\`
- [ ] not a box
\`\`\`

Would you like a shorter list?`;
const DINNER = "**Pancakes**\n\n**Ingredients**\n\n- 2 cups flour\n- 3 eggs\n- 1 cup milk\n- 2 tbsp butter, melted\n\n**Instructions**\n\n1. Mix it.\n2. Fry it.\n3. Eat it.";
const said = [], asked = [];
const app = await launch(process.argv[2] ?? "/tmp/tick", { bars: true, answer: (prompt, request) => { asked.push(request); return said.shift() ?? "Yes."; } });
const ask = async (page, words, answer) => { said.push(answer); const before = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length === n && document.querySelector("#cancel-chat").hidden, before + 2); };
const last = page => page.locator("#messages .message").last();
const ticks = page => page.$$eval("#messages .md-task > input", list => list.map(box => +box.checked).join(""));
try {
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { permissions: ["clipboard-read", "clipboard-write"], init: () => { localStorage.setItem("athena.keepConversations", "on"); } });
  await ask(page, "packing list for lisbon in spring", PACK); await shot("open");
  assert.equal(await ticks(page), "001000"); const box = name => page.getByRole("checkbox", { name, exact: true });
  assert.equal(await page.locator("#messages .md-task > input:disabled").count(), 0);
  await box("Passport").click(); await box("Rain jacket").focus(); await page.keyboard.press("Space"); assert.equal(await ticks(page), "101100");
  assert.ok(await box("Rain jacket").evaluate(node => node === document.activeElement), "the keyboard stays where it was"); await shot("ticked");
  // The box is easy to hit, and the words beside it are only words.
  const at = await box("a copy of it").boundingBox(); await page.mouse.click(at.x - 5, at.y + at.height + 5); assert.equal(await ticks(page), "101110");
  await page.locator(".md-task", { hasText: "Tickets" }).click({ position: { x: 60, y: 12 } }); assert.equal(await ticks(page), "101110");
  await box("Passport").click(); assert.equal(await ticks(page), "101010", "and it opens again");

  // What is copied, and what she is told with the next question.
  await last(page).locator(".message-action", { hasText: "Copy" }).click(); await page.waitForTimeout(150);
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /☑ Rain jacket[\s\S]*☐ Passport\n {3}☑ a copy of it/);
  await ask(page, "which of these matters most", "Your passport."); const history = asked.at(-1).messages.map(m => m.content).join("\n");
  assert.match(history, /- \[x\] Rain jacket/); assert.match(history, /- \[ \] Passport\n {2}- \[x\] a copy of it/); assert.match(history, /```\n- \[ \] not a box\n```/);
  assert.equal(await ticks(page), "101010"); await box("Tickets, see the page").click(); assert.equal(await ticks(page), "101011", "in an older answer too");
  // Asked in words, the list itself answers, and what the owner says is done gets its tick. Her model is not asked.
  const before = asked.length, says = async words => { const count = await page.locator("#messages .message").count(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message").length === n + 2, count); await page.waitForTimeout(150); return (await last(page).locator(".message-content").innerText()).replace(/\s+/g, " ").trim(); };
  assert.match(await says("what do i still have to pack"), /^2 of 6 are left: Two warm sweaters.* Passport$/); assert.match(await last(page).innerText(), /Your checklist · on this device/); await shot("asked");
  assert.equal(await says("i packed the passport"), "Ticked: Passport. One thing is left: Two warm sweaters."); assert.equal(await ticks(page), "101111"); await shot("said");
  assert.equal(await says("untick the passport"), "Open again: Passport."); assert.equal(await ticks(page), "101011"); assert.equal(asked.length, before);
  await page.waitForTimeout(400); await page.reload(); await page.waitForSelector("#messages .md-task, .oly-recent button, #thread-list button"); await page.waitForTimeout(800);
  if (!await page.locator("#messages .md-task").count()) await page.locator("button:visible", { hasText: "Packing list for Lisbon" }).first().click();
  await page.waitForSelector("#messages .md-task"); assert.equal(await ticks(page), "101011", "still ticked after a restart");

  // Onto the owner's own lists: what is left of it, under its name, with a way back.
  const keep = async n => { await page.waitForTimeout(300); const row = page.locator("#messages .message", { has: page.locator(".message-keep") }).nth(n); await row.hover(); await row.locator(".message-keep").click(); };
  assert.equal(await page.locator("#messages .message-keep").count(), 1); await box("Rain jacket").click(); await box("a copy of it").click(); await keep(0); await shot("ways"); await page.click("#answer-ways [data-way=list]"); await page.waitForSelector("#lists[open]"); await page.waitForTimeout(300); await shot("list");
  assert.equal(await page.textContent("#lists [data-lists=name]"), "Packing list for Lisbon in spring"); assert.deepEqual((await page.$$eval("#lists .lists-text", list => list.map(node => node.textContent.slice(0, 17)))), ["Rain jacket", "Two warm sweaters", "Passport", "A copy of it"]);
  assert.equal(await page.textContent("#lists [data-lists=said]"), "Put on this list from her answer."); await page.click("#lists [data-lists=undo]"); assert.equal(await page.locator("#lists .lists-name", { hasText: "Lisbon" }).count(), 0, "taken back"); await page.click("#lists [data-lists=close]");
  // Ingredients are for the shop.
  await ask(page, "pancake recipe", DINNER); await keep(1); await page.click("#answer-ways [data-way=list]"); await page.waitForSelector("#lists[open]"); assert.equal(await page.textContent("#lists [data-lists=name]"), "Shopping");
  assert.deepEqual(await page.$$eval("#lists .lists-text", list => list.map(node => node.textContent).sort()), ["1 cup milk", "2 cups flour", "2 tbsp butter", "3 eggs"]); await shot("shopping"); await page.click("#lists [data-lists=close]");
  assert.deepEqual(errors, []); await context.close();

  const phone = await app.open(PHONE); await ask(phone.page, "packing list for lisbon in spring", PACK); await phone.page.getByRole("checkbox", { name: "Passport", exact: true }).tap(); assert.equal(await ticks(phone.page), "001100"); await phone.shot("phone"); assert.deepEqual(await tooWide(phone.page, "#messages .md-task"), []); assert.deepEqual(phone.errors, []);
  console.log("Boxes in her checklists can be ticked and stay ticked, and a list she wrote becomes one of the owner's.");
} finally { await app.close(); }
