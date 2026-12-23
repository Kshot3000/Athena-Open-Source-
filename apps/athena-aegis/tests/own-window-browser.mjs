// OWN-WINDOW-1: her window is an app, not a page in a browser. In a browser:
// the right mouse button, the browser's keys, and what the mouse can mark.
// node tests/own-window-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const ANSWER = "The sea keeps its own slow time.\n\nRead more at [the tide tables](https://tidesandcurrents.noaa.gov/tide_predictions.html).";
const app = await launch(process.argv[2] ?? "/tmp/own-window", { answer: () => ANSWER });
const { page, errors, shot, say } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { permissions: ["clipboard-read", "clipboard-write"] });
await page.waitForTimeout(2500);

// What the last press of the right button did: whether the browser's list was kept away, and her own entries.
await page.evaluate(() => { window.pressed = []; for (const name of ["contextmenu", "keydown"]) window.addEventListener(name, event => { window.pressed.push({ name, key: event.key, kept: event.defaultPrevented }); }); });
const right = async (target, position) => {
  await page.evaluate(() => { window.pressed.length = 0; });
  if (typeof target === "string") await page.click(target, { button: "right", position }); else await page.mouse.click(target.x, target.y, { button: "right" });
  await page.waitForTimeout(250);
  return page.evaluate(() => ({ browsers: !window.pressed.find(each => each.name === "contextmenu").kept, own: [...document.querySelectorAll("#own-ways:popover-open button")].map(row => row.textContent) }));
};
const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
const open = () => page.evaluate(() => !!document.querySelector("#own-ways:popover-open"));

// The home screen: the sky, the orb, a star, the menu. Nothing to do there, so no list, and not the browser's either.
for (const [name, at] of Object.entries({ sky: { x: 900, y: 300 }, orb: { x: 702, y: 280 }, menu: { x: 120, y: 620 }, her: { x: 1280, y: 640 } }))
  assert.deepEqual(await right(at), { browsers: false, own: [] }, name);
assert.deepEqual(await right(".oly-orb"), { browsers: false, own: [] }, "a star");
// A field for typing keeps the system's list with paste.
assert.deepEqual(await right("#prompt"), { browsers: true, own: [] });
await page.keyboard.press("Escape");

await say("write two lines about the sea");
await page.waitForFunction(() => document.querySelectorAll("#messages .message").length === 2 && !document.querySelector(".message-pending"));
await page.waitForTimeout(1500);
const words = "#messages .message:nth-child(2) .message-content p";

// On an answer: copy it. The list closes with Esc, and Esc does nothing else: the chat stays open.
assert.deepEqual(await right(words, { x: 40, y: 8 }), { browsers: false, own: ["Copy answer"] });
assert.equal(await page.evaluate(() => document.activeElement.id), "own-ways", "opened with the mouse, no entry is ringed");
await page.keyboard.press("ArrowDown"); assert.equal(await page.evaluate(() => document.activeElement.textContent), "Copy answer");
await page.keyboard.press("Escape"); assert.equal(await open(), false); assert.equal(await page.getAttribute("#olympus", "data-view"), "chat");
await right(words, { x: 40, y: 8 }); await page.click("#own-ways button"); await page.waitForTimeout(200);
assert.equal(await open(), false);
assert.match(await clipboard(), /^The sea keeps its own slow time\.\s+Read more at the tide tables/);

// On my own words: copy them.
assert.deepEqual(await right("#messages .message-user .message-content"), { browsers: false, own: ["Copy message"] });
await page.click("#own-ways button"); await page.waitForTimeout(200); assert.equal(await clipboard(), "write two lines about the sea");

// On a link: open it the way a press does (she asks first), or copy where it leads.
assert.deepEqual(await right(".md-link"), { browsers: false, own: ["Open link", "Copy link"] });
await shot("link");
await page.click('#own-ways [data-way="link"]'); await page.waitForTimeout(200); assert.equal(await clipboard(), "https://tidesandcurrents.noaa.gov/tide_predictions.html");
await right(".md-link"); await page.click('#own-ways [data-way="open"]'); await page.waitForSelector("#open-page[open]");
assert.match(await page.textContent("#open-page"), /tidesandcurrents\.noaa\.gov/);
await page.keyboard.press("Escape"); await page.waitForTimeout(300);

// On marked words: copy just those. Her bar for marked words stands beside it as before.
await page.locator(words).first().dblclick({ position: { x: 40, y: 8 } }); await page.waitForTimeout(400);
const marked = await page.evaluate(() => String(getSelection()));
assert.ok(marked.trim(), "a double click marks a word");
assert.deepEqual(await right(words, { x: 40, y: 8 }), { browsers: false, own: ["Copy"] });
await page.waitForTimeout(250); assert.equal(await page.isVisible("#ask-part"), true);
await shot("marked");
await page.click("#own-ways button"); await page.waitForTimeout(200); assert.equal(await clipboard(), marked);
await page.evaluate(() => getSelection().removeAllRanges());

// A second press somewhere else moves the list; scrolling and a press outside close it.
await right(words, { x: 40, y: 8 }); const first = await page.evaluate(() => document.querySelector("#own-ways").getBoundingClientRect().left);
await right("#messages .message-user .message-content"); assert.notEqual(await page.evaluate(() => document.querySelector("#own-ways").getBoundingClientRect().left), first);
await page.mouse.click(900, 700); await page.waitForTimeout(150); assert.equal(await open(), false);
// At the window's edge the list stays whole.
const edge = await right("#messages .message-user .message-content", { x: 2, y: 2 });
assert.deepEqual(edge.own, ["Copy message"]);
assert.equal(await page.evaluate(() => { const box = document.querySelector("#own-ways").getBoundingClientRect(); return box.left >= 8 && box.top >= 8 && box.right <= innerWidth - 8 && box.bottom <= innerHeight - 8; }), true);
await page.keyboard.press("Escape");

// The chat in the column keeps its own list.
assert.equal((await right("#threads .thread")).own.length, 0);
assert.equal(await page.isVisible("#chat-ways"), true); await page.keyboard.press("Escape");

// The browser's keys: the page is not loaded again and the chat is still there.
await page.evaluate(() => { window.stillHere = true; window.pressed.length = 0; });
for (const key of ["F5", "Control+r", "Control+Shift+r", "F7", "Control+s", "Control+o", "Control+u"]) { await page.keyboard.press(key); await page.waitForTimeout(80); }
const keys = await page.evaluate(() => window.pressed.filter(each => each.name === "keydown" && !["Control", "Shift"].includes(each.key)));
assert.equal(keys.length, 7); assert.ok(keys.every(each => each.kept), JSON.stringify(keys));
assert.equal(await page.evaluate(() => window.stillHere === true && document.querySelectorAll("#messages .message").length), 2);
// Copying with the keyboard is the system's and stays.
await page.evaluate(() => { window.pressed.length = 0; }); await page.keyboard.press("Control+c");
assert.equal(await page.evaluate(() => window.pressed.find(each => each.key === "c").kept), false);

// Ctrl+P prints the open chat: the sheet for paper holds it.
await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
await page.keyboard.press("Control+p"); await page.waitForTimeout(600);
assert.equal(await page.evaluate(() => window.printed), 1);
assert.match(await page.evaluate(() => document.querySelector("#print-sheet").textContent), /The sea keeps its own slow time/);

// Dragging the mouse over Settings marks nothing: its rows are buttons, not text.
await page.click('.oly-tab[data-group="settings"]'); await page.waitForTimeout(1200);
await page.mouse.move(280, 130); await page.mouse.down(); await page.mouse.move(680, 420, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200);
assert.equal(await page.evaluate(() => String(getSelection()).trim()), "");
await shot("settings-dragged");
// ... and over the menu and the home screen.
await page.keyboard.press("Escape"); await page.waitForTimeout(600); await page.click("#oly-home"); await page.waitForTimeout(900);
await page.mouse.move(300, 60); await page.mouse.down(); await page.mouse.move(1100, 700, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(200);
assert.equal(await page.evaluate(() => String(getSelection()).trim()), "");
// What she says can still be marked, and so can what is typed.
await page.click("#threads .thread"); await page.waitForSelector(words); await page.waitForTimeout(900);
await page.locator(words).first().click({ clickCount: 3, position: { x: 40, y: 8 } }); await page.waitForTimeout(300);
assert.match(await page.evaluate(() => String(getSelection())), /The sea keeps its own slow time\./);
await page.fill("#prompt", "one two"); await page.focus("#prompt"); await page.keyboard.press("Control+a");
assert.equal(await page.evaluate(() => { const field = document.querySelector("#prompt"); return field.value.slice(field.selectionStart, field.selectionEnd); }), "one two");

assert.deepEqual(errors ?? [], []);
await page.context().close();

// A phone keeps its own bar for marked words: a finger held on an answer is left alone.
const phone = await app.open({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
await phone.page.waitForTimeout(1500);
assert.equal(await phone.page.evaluate(() => { const event = new PointerEvent("contextmenu", { bubbles: true, cancelable: true, pointerType: "touch" }); document.querySelector("#olympus").dispatchEvent(event); return event.defaultPrevented; }), false);
assert.deepEqual(phone.errors ?? [], []);
await phone.page.context().close();
await app.close();
console.log("own-window: ok");
