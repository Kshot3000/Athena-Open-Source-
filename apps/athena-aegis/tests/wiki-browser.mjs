// OFFLINE-1 browser proof of the Wikipedia view: the offer, the download, the
// one-time preparation, search, reading, and her own look-up.
// Usage: NODE_PATH=$(npm root -g) node tests/wiki-browser.mjs <outdir>
// WIKI_SERVER=<program> answers the look-ups from Wikimedia's real file: one
// JSON line { c, args } in, one JSON line out.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { DESKTOP, PHONE, launch, tooWide } from "./view-harness.mjs";

const PAGES = [["Canberra", "Canberra is the capital city of Australia.\n\nHistory \nIt was started in 1913.\n\nPeople \nAbout 400,000 people live there."], ["Australia", "Australia is a country and a continent."]];
const page = id => ({ id, title: PAGES[id][0], url: `https://simple.wikipedia.org/wiki/${PAGES[id][0]}`, text: PAGES[id][1] });
let ask = (c, { id }) => c === "encyclopedia_article" ? page(id) : [0, 1].map(page).map(p => ({ ...p, snippet: p.text.slice(0, 60) }));
if (process.env.WIKI_SERVER) {
  const child = spawn(process.env.WIKI_SERVER, { stdio: ["pipe", "pipe", "inherit"] }), waiting = [];
  createInterface({ input: child.stdout }).on("line", line => waiting.shift()(JSON.parse(line)));
  ask = (c, args) => new Promise(done => { waiting.push(done); child.stdin.write(`${JSON.stringify({ c, args })}\n`); }); child.unref();
}
let here = false, searchable = false, all = false, allReady = false, hold = null;
const pack = () => ({ id: "wikipedia-simple", kind: "encyclopedia", title: "Wikipedia", model: null, starter: false, license: "CC BY-SA 3.0", state: here ? "ready" : "missing", bytes_done: here ? 156885218 : 0, bytes_total: 156885218, active: false });
const whole = () => ({ id: "wikipedia-full", kind: "encyclopedia", title: "The full English Wikipedia", model: null, starter: false, license: "CC BY-SA 4.0", state: all ? "ready" : "missing", bytes_done: all ? 19616510136 : 0, bytes_total: 19616510136, room: 8e9, active: false });
let phone = false;
const native = (command, args) => {
  if (command === "encyclopedia_state") return { downloaded: here, ready: here && searchable, building: false, full: allReady, waiting: here && !searchable || all && !allReady, articles: allReady ? 7183892 : searchable ? process.env.WIKI_SERVER ? 241787 : 2 : 0 };
  if (command === "pack_list") return phone ? [pack()] : [pack(), whole()];
  if (command === "pack_download") { if (args.id === "wikipedia-full") { return new Promise(done => { hold = () => { all = true; done(whole()); }; }); } here = true; return pack(); }
  if (command === "encyclopedia_prepare") { if (here && !searchable) searchable = true; else allReady = true; return null; }
  if (command.startsWith("encyclopedia_")) return ask(command, args);
  throw new Error("Not in this stand-in");
};
const app = await launch(process.argv[2] ?? "/tmp/wiki-browser", { native });
const calls = view => view.calls.map(c => c[0]);
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  here = searchable = all = allReady = false; phone = name === "phone";
  const view = await app.open(options), { page: p } = view;
  // A new PC sees the set-up window first; this owner leaves it for later.
  await p.waitForSelector("#first-run[open]"); await p.keyboard.press("Escape"); await p.waitForSelector("#first-run:not([open])", { state: "attached" });
  await view.say("look up the capital of Australia on wikipedia"); await p.waitForSelector("#wiki[open] [data-pack=wikipedia-simple]");
  assert.match(await p.innerText("[data-wiki=offers]"), /157 MB/); assert.equal(await p.locator("[data-pack=wikipedia-full]").count(), phone ? 0 : 1, "all of it is for a PC"); if (!phone) assert.match(await p.innerText("[data-wiki=offers]"), /7,183,892 articles[\s\S]*19\.6 GB to download, once\. It takes about 27\.6 GB/); assert.ok(!calls(view).includes("pack_download"), "nothing downloads by itself");
  await p.waitForTimeout(700); await view.shot(`${name}-get`);
  await p.click("[data-pack=wikipedia-simple]"); await p.waitForSelector("#wiki[data-stage=read]");
  await p.waitForTimeout(400); await view.shot(`${name}-first`);
  await p.fill("#wiki-field", "Canberra"); await p.press("#wiki-field", "Enter"); await p.waitForFunction(() => document.getElementById("wiki-article").textContent === "Canberra");
  assert.match(await p.innerText("[data-wiki=words]"), /capital city of Australia/); await view.shot(`${name}-read`);
  if (process.env.WIKI_SERVER) for (const words of ["black hole", "Ancient Egypt"]) { await p.fill("#wiki-field", words); await p.press("#wiki-field", "Enter"); await p.waitForTimeout(900); await view.shot(`${name}-${words.replace(" ", "-")}`); }
  // WIKI-LOOK-1: a short opening has no big letter, and Back leads to the topics.
  if (!process.env.WIKI_SERVER) assert.equal(await p.locator(".wiki-opening").count(), 0);
  while (await p.isVisible("[data-wiki=back]")) { await p.click("[data-wiki=back]"); await p.waitForTimeout(250); }
  await p.waitForSelector("#wiki[data-stage=start]:not([data-found])"); assert.equal(await p.isVisible("[data-wiki=browse]"), false); assert.equal(await p.isVisible("#wiki .pulse-side"), false);
  await p.waitForFunction(() => { const all = [...document.querySelectorAll(".wiki-topics img")]; return all.length === 8 && all.every(i => i.complete && i.naturalWidth === 640); }); await p.waitForTimeout(300); await view.shot(`${name}-topics`); assert.deepEqual(await tooWide(p, "#wiki, #wiki :not(.sr-only)"), []);
  if (!process.env.WIKI_SERVER) assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector(".wiki-page")).borderImageSource.includes("folder.webp")), true, "an article lies in its cover (PAGE-3D-1)");
  await p.click(".wiki-topics button"); await p.waitForSelector("#wiki[data-stage=read][data-found]"); assert.equal(await p.inputValue("#wiki-field"), "Black hole");
  if (name === "phone") { await p.click("[data-wiki=browse]"); await p.waitForTimeout(200); await view.shot("phone-results"); await p.click("#wiki .pulse-story"); await p.waitForTimeout(300); }
  assert.deepEqual(await tooWide(p, "#wiki, #wiki :not(.sr-only)"), []);
  await p.click("[data-wiki=ask]"); assert.match(await p.inputValue("#prompt"), /^About .+: $/); assert.equal(await p.evaluate(() => document.getElementById("wiki").open), false);
  await p.click("#nav-wiki", { force: true }).catch(() => p.evaluate(() => document.getElementById("nav-wiki").click())); await p.waitForTimeout(400); await p.keyboard.press("Escape");
  if (!phone) {
    await view.say("download the full English Wikipedia"); await p.waitForSelector("#wiki[open][data-stage=start] [data-pack=wikipedia-full]"); assert.equal(calls(view).filter(c => c === "pack_download").length, 1, "her words alone start nothing");
    await p.waitForTimeout(500); await view.shot("desktop-more"); assert.match(await p.evaluate(() => document.body.innerText), /19\.6 GB to download and takes about 27\.6 GB/);
    await p.click("[data-pack=wikipedia-full]"); await p.waitForSelector("[data-wiki=pause]"); await p.waitForTimeout(200); await view.shot("desktop-fetching");
    await p.fill("#wiki-field", "Canberra"); await p.press("#wiki-field", "Enter"); await p.waitForSelector("#wiki[data-stage=read]"); assert.match(await p.innerText("[data-wiki=words]"), /capital/, "the small one answers meanwhile");
    hold(); await p.waitForFunction(() => /7,183,892/.test(document.querySelector("[data-wiki=count]").textContent)); assert.equal(await p.locator("#wiki .wiki-offer").count(), 0); assert.deepEqual(await tooWide(p, "#wiki, #wiki :not(.sr-only)"), []);
    await p.keyboard.press("Escape");
  }
  assert.deepEqual(view.errors, []); await view.context.close();
}
await app.close(); console.log("Wikipedia view: offer, download, prepare, search, read and ask all work.");
process.exit(0);
