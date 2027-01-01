// CHAT-ROW-1 browser proof: the "…" of a chat in the list, its name typed in
// place, what stays at the top, and a whole chat as Word and on paper.
// Usage: NODE_PATH=$(npm root -g) node tests/chat-row-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/chat-row", { answer: words => `About **${words}**.\n\n- one\n- two` });
const still = page => page.evaluate(() => { globalThis.printed = []; globalThis.print = () => { globalThis.printed.push([document.title, document.querySelector("#print-sheet").innerHTML]); }; for (const kind of [WebGLRenderingContext, WebGL2RenderingContext]) for (const name of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) kind.prototype[name] = () => {}; });
try {
  const { page, errors, shot, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage: { "athena.tour": "done", "athena.keepConversations": "on" } }); await still(page);
  const rows = () => page.$$eval("#threads .thread-row:not([hidden])", list => list.map(row => row.querySelector(".thread-title")?.textContent ?? `[${row.querySelector("input")?.value}]`));
  const said = () => page.locator("#messages .message-athena").count();
  const ask = async words => { const before = await said(); await page.fill("#prompt", words); await page.press("#prompt", "Enter"); await page.waitForFunction(n => document.querySelectorAll("#messages .message-athena").length > n && document.querySelector("#cancel-chat").hidden, before); await page.waitForTimeout(60); };
  const row = name => page.locator("#threads .thread-row", { hasText: name });
  const way = async (name, id) => { await row(name).hover(); await row(name).locator(".thread-more-ways").click(); await page.click(`#chat-ways [data-way=${id}]`); };
  await ask("a letter to my landlord"); await page.click("#new-chat"); await ask("a trip to Rome"); await page.click("#new-chat"); await ask("bread at home");
  assert.deepEqual((await rows()).slice(0, 2), ["Bread at home", "A trip to Rome"]);

  // CHATS-STAY-1: a chat that says the same keeps its row, also with the keyboard on it, while another one is written in.
  await page.evaluate(() => { globalThis.kept = document.querySelectorAll("#threads .thread-row:not([hidden])")[1]; });
  await ask("and rye"); assert.equal(await page.evaluate(() => globalThis.kept.isConnected), true);
  // The chat used last moves to the top.
  await row("A trip to Rome").locator(".thread").click(); await ask("and in winter?"); assert.equal((await rows())[0], "A trip to Rome");

  // Its name, typed where it stands. Nothing that happens meanwhile takes the field away.
  await way("Bread at home", "edit"); assert.equal(await page.evaluate(() => [document.activeElement.className, getSelection().toString() || document.activeElement.value].join()), "thread-name,Bread at home"); await shot("rename");
  await page.keyboard.type("Sunday bread"); await page.evaluate(() => dispatchEvent(new Event("pagehide"))); assert.equal(await page.inputValue(".thread-name"), "Sunday bread");
  await page.keyboard.press("Enter"); assert.ok((await rows()).includes("Sunday bread")); assert.equal(await page.evaluate(() => document.activeElement.textContent.includes("Sunday bread")), true);
  await page.keyboard.press("F2"); await page.keyboard.type("Nonsense"); await page.keyboard.press("Escape"); assert.ok((await rows()).includes("Sunday bread")); assert.ok(!(await rows()).includes("Nonsense"));
  await page.keyboard.press("F2"); await page.fill(".thread-name", "   "); await page.keyboard.press("Enter"); assert.ok((await rows()).includes("Sunday bread"), "an empty name is no name");

  // At the top it stays there, whatever else is used, and after a restart.
  await way("Sunday bread", "pin"); assert.equal((await rows())[0], "Sunday bread"); await page.click("#new-chat"); await ask("what do bees eat in spring"); assert.equal((await rows())[0], "Sunday bread"); await page.mouse.move(700, 300); await shot("pinned");
  await row("A trip to Rome").click({ button: "right" }); assert.ok(await page.isVisible("#chat-ways")); await shot("more");
  // Her answer moving in the middle of the window does not take the list away.
  await page.evaluate(() => { const box = document.querySelector("#workspace-body"); box.dispatchEvent(new Event("scroll")); }); assert.ok(await page.isVisible("#chat-ways")); await page.keyboard.press("Escape"); assert.equal(await page.isVisible("#chat-ways"), false);

  // The whole chat on paper: each question over its answer.
  await way("A trip to Rome", "print"); await page.waitForFunction(() => globalThis.printed.length === 1);
  const [title, paper] = (await page.evaluate(() => globalThis.printed))[0]; assert.equal(title, "A trip to Rome"); assert.match(paper, /<h2>A trip to Rome<\/h2>.*<strong>.*<li>.*one.*<h2>And in winter\?<\/h2>/s); assert.doesNotMatch(paper, /bread/);
  await page.evaluate(() => dispatchEvent(new Event("afterprint"))); assert.equal(await page.locator("#print-sheet").count(), 0);
  await way("A trip to Rome", "word"); await page.waitForSelector("#studio[open]"); assert.match(await page.textContent("#studio"), /And in winter\?/); await page.waitForTimeout(300); await shot("word"); await page.evaluate(() => document.querySelector("#studio").close());

  // The same by asking.
  await row("A trip to Rome").locator(".thread").click(); await page.fill("#prompt", "print this chat"); await page.press("#prompt", "Enter"); await page.waitForFunction(() => globalThis.printed.length === 2);
  await page.fill("#prompt", "rename this chat"); await page.press("#prompt", "Enter"); await page.waitForSelector(".thread-name"); await page.keyboard.type("Rome in winter"); await page.keyboard.press("Enter"); assert.ok((await rows()).includes("Rome in winter"));
  await page.fill("#prompt", "pin this chat"); await page.press("#prompt", "Enter"); await page.waitForSelector("#composer:not([data-sent])"); assert.deepEqual((await rows()).slice(0, 2).sort(), ["Rome in winter", "Sunday bread"]);
  await page.fill("#prompt", "unpin this chat"); await page.press("#prompt", "Enter"); await page.waitForSelector("#composer:not([data-sent])"); assert.equal((await rows())[0], "Sunday bread"); assert.equal(await said(), 2, "none of it became a message");

  // Delete, with the way back, from the keyboard too.
  await row("Rome in winter").locator(".thread").focus(); await page.keyboard.press("Delete"); assert.ok(!(await rows()).includes("Rome in winter")); await page.keyboard.press("Enter"); assert.ok((await rows()).includes("Rome in winter"));
  const before = await rows(); await page.reload(); await page.waitForTimeout(1000); assert.deepEqual(await rows(), before); assert.equal((await rows())[0], "Sunday bread"); assert.deepEqual(errors, []); await context.close();

  // On a phone the "…" is always there.
  const phone = await app.open(PHONE, { storage: { "athena.tour": "done" } }); await still(phone.page); await phone.page.fill("#prompt", "hello from the phone to you"); await phone.page.press("#prompt", "Enter"); await phone.page.waitForSelector("#messages .message-athena"); await phone.page.waitForTimeout(300);
  await phone.page.click("#mobile-menu"); await phone.page.waitForTimeout(400); await phone.page.locator(".thread-more-ways").first().click(); assert.equal(await phone.page.locator("#chat-ways [data-way=print]").count(), 0); await phone.shot("phone");
  await phone.page.click("#chat-ways [data-way=pin]"); await phone.page.waitForTimeout(200); await phone.shot("phone-pinned"); assert.deepEqual(phone.errors, []); await phone.context.close();
  console.log("chat row proof passed");
} finally { await app.close(); }
