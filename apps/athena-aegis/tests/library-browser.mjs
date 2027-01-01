// LIBRARY-1 browser proof: the free books found by asking and by looking, a kind, a
// language, a book brought in, read, and kept on the shelf; what happens without
// internet; and a child, who has no way in.
// Usage: BOOK=<an EPUB of Project Gutenberg, such as Moby Dick> NODE_PATH=$(npm root -g) node tests/library-browser.mjs [folder]
// ONLY=pc,phone,small,german,child does some of them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = process.argv[2] ?? "/tmp/library", moby = readFileSync(process.env.BOOK).toString("base64"); let offline = false;
const app = await launch(folder, { native: command => { if (command === "library_stop") return null; if (command === "library_book") { if (offline) throw new Error("The book did not arrive. Check the internet connection and try again."); return { book: moby }; } throw new Error("Not in this stand-in"); } });
/** The file as native code hands it over, and one step of progress. */
const hand = () => { const { core } = globalThis.__TAURI__, invoke = core.invoke; core.invoke = async (command, args) => { if (command !== "library_book") return invoke(command, args); args.onProgress.onmessage({ done: 5e5, total: 1e6 }); await new Promise(done => setTimeout(done, 500)); const { book } = await invoke(command, { id: args.id }); return Uint8Array.from(atob(book), letter => letter.charCodeAt(0)).buffer; }; };
const child = () => { const { core } = globalThis.__TAURI__, invoke = core.invoke; core.invoke = async (command, args) => command === "profile_list" ? { active: "aaaaaaaaaaaa", locked: false, people: [{ id: "owner", name: "Me", kind: "adult" }, { id: "aaaaaaaaaaaa", name: "Kid", kind: "child" }] } : invoke(command, args); };
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", PHONE], ["child", DESKTOP]];
async function run(size, options) {
  offline = false; const { page, errors, calls, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {}, init: size === "child" ? child : hand });
  const part = name => `#books [data-book=${name}]`, tap = to => options.isMobile ? page.tap(to) : page.click(to), text = name => page.textContent(part(name)), titles = () => page.$$eval("#books [data-free] strong", nodes => nodes.map(node => node.textContent)), stage = name => page.waitForSelector(`#books[data-stage=${name}]`);
  const found = () => page.waitForSelector("#books [data-free]");
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#books *:not(svg *)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && !node.closest("[data-book=sorts]") && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#books :is(button,select,input)")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && (box.height < 43 || node.matches("button:not(.book-pick)") && node.scrollWidth > node.clientWidth + 1); }).map(node => `${node.textContent} ${node.getBoundingClientRect().height}`)), [], `${size}, ${when}: large enough`);
  };
  if (size === "child") {
    await openAbility(page, "nav-books"); await page.waitForSelector(".book-pick"); assert.equal(await page.isVisible(part("tabs")), false); assert.equal(await page.isVisible(part("free")), false); await tap(part("close"));
    await say("find me a book about volcanoes"); await page.waitForTimeout(500); assert.equal(await page.isVisible("#books"), false); assert.ok(!calls.some(([command]) => command === "library_book")); assert.deepEqual(errors, []); return context.close();
  }
  // From the menu: nothing is being read yet, so the free books stand there.
  await openAbility(page, "nav-books"); await found(); await inside("start"); await shot(`${size}-start`); assert.equal((await titles()).length, 36); assert.ok(size === "german" || await page.locator("#books [data-free=g1342]").count(), "Pride and Prejudice is near the front");
  // The first search makes the whole list ready, in pieces.
  const looked = () => page.waitForFunction(() => !/Looking|Suche…/.test(document.querySelector("#books [data-book=count]").textContent));
  if (size === "german") { assert.match(await text("count"), /kostenlose/); assert.equal(await page.inputValue(part("tongue")), "de"); await page.fill(part("query"), "moby dick"); await page.press(part("query"), "Enter"); await looked(); await page.waitForTimeout(200); await shot("german-search"); assert.deepEqual(errors, []); return context.close(); }
  await tap(part("rest")); assert.equal((await titles()).length, 72);
  // Looking: a kind, a word, a word that has nothing.
  await page.locator("#books [data-book=kinds] button", { hasText: /^Fiction$/ }).click(); await inside("fiction"); await page.locator("#books [data-book=sorts] button", { hasText: "Mystery" }).click(); assert.match((await titles())[0], /Sherlock/); await inside("kind"); await shot(`${size}-mystery`);
  await page.fill(part("query"), "volcanoes"); await page.press(part("query"), "Enter"); await looked(); assert.match(await text("count"), /other kinds/); assert.match((await titles())[0], /Volcano/);
  await page.locator("#books [data-book=kinds] button", { hasText: "Everything" }).click(); await page.fill(part("query"), "harry potter"); await page.press(part("query"), "Enter"); await looked(); assert.match(await text("count"), /no free book like that/); await inside("nothing"); await shot(`${size}-nothing`);
  await tap(part("close"));
  // Asked in the chat.
  await say("find me a book about volcanoes"); await found(); await page.waitForFunction(() => document.querySelector("#books [data-book=query]").value === "volcanoes"); await shot(`${size}-asked`); await tap(part("close"));
  await say("show me poetry books"); await page.waitForFunction(() => /Poetry/.test(document.querySelector("#books [data-book=sorts] [aria-pressed=true]")?.textContent)); await tap(part("close")); assert.equal(calls.some(([command]) => command === "library_book"), false, "looking for a book sends nothing");
  // Without internet she says so, and nothing is kept.
  offline = true; await say("open Moby Dick"); await page.waitForFunction(() => /did not arrive/.test(document.querySelector("#books [data-book=status]").textContent)); assert.equal(await page.getAttribute("#books", "data-stage"), "find"); await inside("offline"); offline = false;
  // Pressed: it comes, opens behind the site's own preface, and stays on the shelf.
  await tap("#books [data-free=g2701]"); await page.waitForFunction(() => /50%/.test(document.querySelector("#books [data-book=status]").textContent)); await shot(`${size}-getting`); await stage("read"); await page.waitForTimeout(500); await shot(`${size}-reading`); assert.match(await text("title"), /Moby Dick/); await page.waitForFunction(() => document.querySelector("#books .books-words img")?.naturalWidth > 100); await tap(part("next")); await page.waitForTimeout(500); assert.deepEqual(calls.filter(([command]) => command === "library_book").at(-1), ["library_book", { id: "g2701" }]);
  const seen = await page.evaluate(() => { const top = document.querySelector("#books [data-book=paper]").getBoundingClientRect().top; return [...document.querySelectorAll("#books .book-line")].filter(node => node.getBoundingClientRect().bottom > top + 14).slice(0, 3).map(node => node.textContent).join(" "); }); assert.doesNotMatch(seen, /Project Gutenberg|use of anyone/i); assert.match(seen, /moby/i);
  await tap(part("back")); await stage("shelf"); await page.waitForFunction(() => document.querySelectorAll("#books .book-cover img").length === 5); await shot(`${size}-shelf`); await inside("shelf"); await tap(part("tofind")); await stage("find"); await found(); assert.match(await page.textContent("#books [data-free=g2701]"), /On your shelf/);
  // The second time it is here already, also after a restart.
  const before = calls.filter(([command]) => command === "library_book").length; await page.reload(); await page.waitForTimeout(1200); await say("open Moby Dick"); await stage("read"); assert.equal(calls.filter(([command]) => command === "library_book").length, before); await tap(part("close"));
  // "Next chapter" in the chat, before the book has come and after its page was closed.
  if (size === "pc") {
    const chapter = async () => { const before = await text("place"); await say("next chapter"); await page.waitForFunction(was => { const now = document.querySelector("#books [data-book=place]").textContent; return now && now !== was; }, before); await page.waitForTimeout(600); return text("place"); };
    await say("find books by Jane Austen"); await found(); await tap(part("close")); await say("open the first one"); await page.waitForTimeout(200); await tap(part("close"));
    const one = await chapter(), name = await text("title"); assert.match(await page.textContent(".message:last-of-type"), /Here is/); await tap(part("close")); assert.notEqual(await chapter(), one); assert.equal(await text("title"), name); await tap(part("close"));
  }
  // Something is being read now, so the menu opens the shelf.
  await openAbility(page, "nav-books"); await stage("shelf");
  // A textbook without a file opens its page.
  if (size === "pc") { await tap(part("tofind")); await page.fill(part("query"), "Accounting in the Finance World"); await page.press(part("query"), "Enter"); await looked(); assert.match(await page.textContent("#books [data-free=t4]"), /Opens as a web page/); await tap("#books [data-free=t4]"); await page.waitForTimeout(400); await shot("pc-textbook"); }
  assert.deepEqual(errors, []); await context.close();
}
try {
  const wanted = SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
  for (const [size, options] of wanted) { await run(size, options); console.log(size, "ok"); }
  console.log(`Library: passes, pictures in ${folder}`);
} finally { await app.close(); }
