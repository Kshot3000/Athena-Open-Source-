// BOOKS-1 browser proof: a classic asked for in the chat, chapters, the place kept
// over a restart, a book of the owner's own with a script in it, a locked one, and
// her voice going through a chapter and into the next.
// Usage: NODE_PATH=$(npm root -g) node tests/books-browser.mjs [folder]
// ONLY=pc,phone,window,small,german,voice,child does some of them. KINDLE=<folder> opens the MOBI and AZW3 files in it too.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { crc32 } from "node:zlib";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { BOOKS_KEY } from "../ui/book-shelf.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/books"), files = join(folder, "files"); mkdirSync(files, { recursive: true });
/** A zip with nothing packed, enough for a small book. */
function zip(entries) {
  const parts = [], list = []; let at = 0;
  for (const [name, text] of Object.entries(entries)) {
    const title = Buffer.from(name), body = Buffer.from(text), head = Buffer.alloc(26); head.writeUInt16LE(20, 0); head.writeUInt16LE(0x21, 8); head.writeUInt32LE(crc32(body), 10); head.writeUInt32LE(body.length, 14); head.writeUInt32LE(body.length, 18); head.writeUInt16LE(title.length, 22);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10); parts.push(Buffer.from("PK\x03\x04", "latin1"), head, title, body); list.push(Buffer.from("PK\x01\x02\x14\0", "latin1"), head, tail, title); at += 30 + title.length + body.length;
  }
  const index = Buffer.concat(list), end = Buffer.alloc(22), many = Object.keys(entries).length; end.write("PK\x05\x06", "latin1"); end.writeUInt16LE(many, 8); end.writeUInt16LE(many, 10); end.writeUInt32LE(index.length, 12); end.writeUInt32LE(at, 16); return Buffer.concat([...parts, index, end]);
}
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const own = { mimetype: "application/epub+zip", "META-INF/container.xml": `<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="b/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`,
  "b/book.opf": `<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="i"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">x</dc:identifier><dc:title>The Lamp &amp; the Sea</dc:title><dc:creator>Ann Example</dc:creator><dc:language>en</dc:language></metadata><manifest><item id="n" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="e" href="empty.xhtml" media-type="application/xhtml+xml"/><item id="a" href="one.xhtml" media-type="application/xhtml+xml"/><item id="c" href="two.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="e"/><itemref idref="a"/><itemref idref="c"/></spine></package>`,
  "b/nav.xhtml": `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><body><nav epub:type="toc"><ol><li><a href="one.xhtml">The Lamp</a></li><li><a href="two.xhtml">The Sea</a><ol><li><a href="two.xhtml#deep">Deep water</a></li></ol></li></ol></nav></body></html>`,
  "b/empty.xhtml": `<html xmlns="http://www.w3.org/1999/xhtml"><body><p>\u00a0</p></body></html>`,
  "b/one.xhtml": `<html xmlns="http://www.w3.org/1999/xhtml"><head><script>window.bookRan=1</script><style>body{display:none}</style></head><body onload="window.bookRan=2"><h1>The Lamp</h1><div>Words in a plain box are a <i>paragraph</i> too.</div><p onclick="window.bookRan=3">The lamp stood <a href="javascript:window.bookRan=4">by the window</a>.<script>window.bookRan=5</script></p><p><img src="${PIXEL}" onload="window.bookRan=6" alt="A lamp"/><img src="https://example.com/spy.png" onerror="window.bookRan=7"/></p><iframe src="https://example.com/"></iframe><svg xmlns="http://www.w3.org/2000/svg" onload="window.bookRan=8"><script>window.bookRan=9</script></svg></body></html>`,
  // Not clean XML: read the way a browser reads a page.
  "b/two.xhtml": `<html><body><h1>The Sea</h1>${"<p>The sea was wide&nbsp;and blue, and it went on for a long way.<br>Nobody knew how far.</p>".repeat(40)}<h2 id="deep">Deep water</h2><p>Here it was dark.</p></body></html>` };
writeFileSync(join(files, "lamp.epub"), zip(own)); writeFileSync(join(files, "locked.epub"), zip({ ...own, "META-INF/rights.xml": "<rights/>" })); writeFileSync(join(files, "broken.epub"), Buffer.from("PK\x03\x04 nothing"));

const app = await launch(folder, { args: ["--autoplay-policy=no-user-gesture-required"], native: command => { if (command === "athena_voice_status") return { available: true, reason: "Test" }; if (command === "athena_voice_warm") return null; throw new Error("Not in this stand-in"); } });
/** A voice that makes a short tone for every passage, and writes down what it was given. */
const voice = () => { const { core } = globalThis.__TAURI__, invoke = core.invoke; globalThis.spoken = []; core.invoke = async (command, args) => {
  if (command !== "athena_speak") return invoke(command, args); globalThis.spoken.push(args.text);
  const rate = 8000, length = Math.round(rate * Math.max(.12, args.text.length * .003)), wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
  put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true); for (let i = 0; i < length; i++) wav.setInt16(44 + i * 2, Math.sin(i * .2) * 6000, true); return [...new Uint8Array(wav.buffer)];
}; };
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["german", { ...PHONE, viewport: { width: 360, height: 760 } }], ["voice", DESKTOP], ["child", DESKTOP]];
async function run(size, options) {
  const { page, errors, shot, say, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: size === "german" ? { "athena.language.v1": "de" } : {}, init: size === "voice" ? voice : size === "child" ? () => { const { core } = globalThis.__TAURI__, invoke = core.invoke; core.invoke = async (command, args) => command === "profile_list" ? { active: "aaaaaaaaaaaa", locked: false, people: [{ id: "owner", name: "Me", kind: "adult" }, { id: "aaaaaaaaaaaa", name: "Kid", kind: "child" }] } : invoke(command, args); } : undefined });
  const touch = !!options.isMobile, part = name => `#books [data-book=${name}]`, tap = to => touch ? page.tap(to) : page.click(to), press = name => tap(part(name)), text = name => page.textContent(part(name)), stage = () => page.getAttribute("#books", "data-stage");
  const ready = async () => { await page.waitForSelector("#books[data-stage=read] .book-line"); await page.waitForTimeout(350); }, kept = id => page.evaluate(([key, id]) => JSON.parse(localStorage.getItem(key) ?? "{}").books?.find(book => book.id === id || !id && book.own), [BOOKS_KEY, id]);
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#books *")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#books"); return root.scrollHeight - root.clientHeight; }), 0, `${size}, ${when}: the page itself does not scroll`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#books button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && node.checkVisibility() && (box.height < 43 || node.scrollWidth > node.clientWidth + 1); }).map(node => `${node.textContent} ${node.getBoundingClientRect().height}`)), [], `${size}, ${when}: buttons large enough for their words`);
  };
  if (size === "child") {
    await openAbility(page, "nav-books"); await page.waitForSelector(".book-pick"); assert.equal(await page.isVisible(part("add")), false); assert.equal(await page.isVisible(part("free")), false); await tap(".book-pick[data-book-id=alice]"); await ready(); assert.equal(await page.isVisible(part("ask")), false); assert.equal(await page.isVisible(part("aloud")), true);
    assert.deepEqual(errors, []); return context.close();
  }
  if (size === "voice") {
    await say("read me the wizard of oz"); await ready(); await page.waitForFunction(() => globalThis.spoken.length > 4, null, { timeout: 30000 }); const spoken = () => page.evaluate(() => globalThis.spoken);
    assert.equal(await text("aloud"), "Stop reading"); await page.waitForFunction(() => CSS.highlights.get("read-along-book")?.size === 1); await shot("voice-reading");
    const lit = await page.evaluate(() => [...CSS.highlights.get("read-along-book")][0].toString()); assert.ok((await spoken()).join(" ").replace(/\s+/g, " ").includes(lit.replace(/\s+/g, " ").slice(0, 25)), lit);
    // Another paragraph is pressed: she goes on from there.
    await page.evaluate(() => { globalThis.spoken.length = 0; }); const later = page.locator(".book-line").nth(4), words = (await later.innerText()).slice(0, 20); await later.scrollIntoViewIfNeeded(); await later.click(); await page.waitForFunction(words => globalThis.spoken.some(text => text.startsWith(words)), words);
    await press("aloud"); assert.equal(await text("aloud"), "Read aloud"); await page.waitForTimeout(400); const count = (await spoken()).length; await page.waitForTimeout(700); assert.equal((await spoken()).length, count, "quiet once she is stopped"); assert.ok((await kept("wizard-of-oz")).line >= 4);
    // From the end of a chapter she goes into the next one, and stops at the end of the book.
    await page.setInputFiles(part("file"), join(files, "lamp.epub")); await ready(); await page.evaluate(() => { globalThis.spoken.length = 0; }); await press("aloud"); await page.waitForFunction(() => /The Sea/.test(document.querySelector("#books [data-book=place]").textContent)); await page.waitForFunction(() => globalThis.spoken.join(" ").includes("Here it was dark"), null, { timeout: 45000 }); await page.waitForFunction(() => document.querySelector("#books [data-book=aloud]").textContent === "Read aloud", null, { timeout: 30000 });
    assert.equal((await kept()).done, 1); const all = (await spoken()).join(" "); assert.match(all, /The Lamp\..*plain box are a paragraph too/); assert.doesNotMatch(all, /bookRan/); assert.deepEqual(errors, []); return context.close();
  }
  // Asked for in the chat: the shelf, then a book.
  if (size === "german") { await openAbility(page, "nav-books"); await page.waitForSelector("#books[data-stage=find] [data-free]"); await press("toshelf"); } else await say("show me my books"); await page.waitForSelector(".book-pick"); await page.waitForFunction(() => [...document.querySelectorAll(".book-cover")].every(cover => cover.querySelector("img")?.naturalWidth)); await inside("shelf"); await shot(`${size}-shelf`); assert.equal(await page.locator(".book-pick").count(), 4);
  await tap(".book-pick[data-book-id=alice]"); await ready(); await inside("reading"); assert.match(await text("words"), /Alice was beginning to get very tired/); await page.waitForFunction(() => [...document.querySelectorAll("#books .books-words img")].some(node => node.naturalWidth > 100)); await shot(`${size}-reading`);
  if (size === "german") { await press("contents"); await inside("contents"); await shot("german-contents"); assert.deepEqual(errors, []); return context.close(); }
  await press("larger"); await press("larger"); await inside("larger"); await press("smaller"); await press("smaller");
  // The light page, kept for the next time; on a phone her two buttons stand under the page.
  await press("light"); assert.equal(await page.getAttribute(part("light"), "aria-pressed"), "true"); assert.ok(await page.evaluate(() => { const of = value => value.match(/[\d.]+/g).slice(0, 3).reduce((sum, one) => sum + Number(one), 0); return of(getComputedStyle(document.querySelector("#books .books-words")).color) < 200; }), "dark words"); await inside("light page"); await shot(`${size}-light`);
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("#books .books-foot [data-book=aloud]"))), Boolean(options.isMobile));
  // Contents, and the place kept over a restart.
  await press("contents"); await inside("contents"); await shot(`${size}-contents`); await page.locator("#books-side button", { hasText: "Mad Tea" }).click(); await page.waitForFunction(() => /There was a table set out/.test(document.querySelector("#books [data-book=words]").textContent)); assert.equal(await page.isVisible("#books-side"), false);
  await page.waitForTimeout(400); await page.evaluate(() => { document.querySelector("#books [data-book=paper]").scrollTop = 1500; }); await page.waitForTimeout(700); const place = await kept("alice"), line = await page.evaluate(at => document.querySelector(`[data-line="${at}"]`).textContent.slice(0, 40), place.line); assert.ok(place.line > 3 && place.done > .3 && place.done < .8, JSON.stringify(place));
  await press("close"); await page.waitForSelector("#books", { state: "hidden" }); await page.reload(); await page.waitForTimeout(1200); await say("keep reading my book"); await ready(); await page.waitForTimeout(500);
  const back = await kept("alice"); assert.equal(back.part, place.part); assert.ok(Math.abs(back.line - place.line) <= 1, `${back.line} / ${place.line}`); assert.ok(line);
  await press("next"); await page.waitForFunction(() => /Queen/.test(document.querySelector("#books [data-book=place]").textContent)); await press("before"); await page.waitForFunction(() => /Tea/.test(document.querySelector("#books [data-book=place]").textContent));
  // A book of one's own: nothing in it runs or loads, and the page before the first chapter is passed over.
  await press("back"); await page.waitForSelector(".book-pick"); assert.match(await page.textContent(".book-pick[data-book-id=alice]"), /\d+% read/); await page.setInputFiles(part("file"), join(files, "lamp.epub")); await ready();
  assert.equal(await text("title"), "The Lamp & the Sea"); assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#books .book-line")].map(node => node.textContent)), ["The Lamp", "Words in a plain box are a paragraph too.", "The lamp stood by the window."]); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => globalThis.bookRan), undefined); assert.equal(await page.locator("#books .books-words :is(a,script,style,iframe,svg,[onclick],[onload],[href])").count(), 0); assert.equal(await page.locator("#books .books-words img:not([hidden])").count(), 1, "the picture in the book is shown, the one on the internet is not"); await inside("own book");
  await press("contents"); await page.locator("#books-side button", { hasText: "Deep water" }).click(); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => { const line = [...document.querySelectorAll("#books .book-line")].find(node => node.textContent === "Deep water").getBoundingClientRect(); return line.top > 0 && line.bottom < innerHeight; }), true); assert.equal(await page.isVisible(part("onward")), false);
  // Asked about in the chat: the chapter goes along as a document.
  if (size === "pc") { await press("ask"); await page.waitForSelector("#books", { state: "hidden" }); await page.waitForFunction(() => /The Lamp & the Sea, The Sea/.test(document.querySelector("#main, body").innerText)); await shot("pc-ask"); await openAbility(page, "nav-books"); } else await press("back");
  // A lock and a broken file are said plainly. A second press removes a book and its file.
  await page.waitForSelector(".book-pick"); for (const [name, words] of [["locked.epub", /locked by the shop/], ["broken.epub", /something else, or it is damaged/]]) { await page.setInputFiles(part("file"), join(files, name)); await page.waitForFunction(words => new RegExp(words).test(document.querySelector("#books [data-book=status]").textContent), words.source); assert.equal(await stage(), "shelf"); } await inside("message"); await shot(`${size}-locked`);
  await page.waitForFunction(() => document.querySelectorAll(".book-gone").length === 1); await tap(".book-gone"); assert.match(await page.textContent(".book-gone"), /again/); await tap(".book-gone"); await page.waitForFunction(() => !document.querySelector(".book-gone")); assert.equal(await kept(), undefined);
  assert.equal(await page.evaluate(() => new Promise(done => { const open = indexedDB.open("athena-books"); open.onsuccess = () => { const all = open.result.transaction("files").objectStore("files").getAllKeys(); all.onsuccess = () => done(all.result.length); }; })), 0);
  if (process.env.KINDLE) for (const name of readdirSync(process.env.KINDLE).filter(name => /\.(?:mobi|azw3)$/.test(name))) { await page.setInputFiles(part("file"), join(resolve(process.env.KINDLE), name)); await ready(); await page.waitForTimeout(600); console.log(size, name, await text("title"), "|", await text("place"), "|", (await text("words")).slice(0, 90), "| contents", await page.locator("#books-side button").count()); await shot(`${size}-${name}`); await press("contents"); await page.locator("#books-side button").nth(3).click(); await page.waitForTimeout(700); console.log("  ", await text("place"), "|", (await page.locator("#books .book-line").first().innerText())); await press("back"); }
  assert.deepEqual(errors, []); await context.close();
}
try {
  const wanted = SIZES.filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
  for (const [size, options] of wanted) { await run(size, options); console.log(size, "ok"); }
  console.log(`Books: passes, pictures in ${folder}`);
} finally { await app.close(); }
