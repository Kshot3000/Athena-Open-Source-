// NEAR-SHARE-1 browser proof. The page: asked for in the chat, files chosen,
// sent, received, a code shown. The native side is a stand-in here; its own
// tests are in near_share_tests.rs. With ATHENA_NEAR_TEST naming the built Rust
// test program, a browser also fetches from and brings files to the real one.
// Usage: NODE_PATH=$(npm root -g) node tests/near-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german,real does some of them.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const folder = resolve(process.argv[2] ?? "/tmp/near"), only = process.env.ONLY?.split(",");
const NEAR = [{ id: "a", name: "Galaxy Z Fold7", kind: "phone" }, { id: "b", name: "ALIEN", kind: "pc" }, { id: "c", name: "Anna's phone with a rather long name", kind: "phone" }];
// Real photos for the page to show: the topic pictures of the app, as a phone would send them.
const PHOTOS = Object.fromEntries(["a", "b", "c", "1"].map((id, nr) => [id, [...readFileSync(new URL(`../ui/assets/${["topics/northern-lights", "olympus/phone-aurora", "topics/volcano", "topics/northern-lights"][nr]}.webp`, import.meta.url))]]));
let files = [], pieces = new Map(), end = "sent", hold = null, calls = [];
const app = await launch(folder, { async native(command, args) {
  if (!command.startsWith("near_")) throw new Error("Not in this stand-in"); calls.push([command, args]);
  switch (command) {
    case "near_open": files = []; return { name: "Living room PC", devices: [], files, on_wifi: true };
    case "near_pick": files = [{ id: "1", name: "Beach at sunset.jpg", size: 2_400_000 }, { id: "2", name: "Garden plan with all of the flower beds, second version.pdf", size: 81_000 }]; return files;
    case "near_add": { const id = args.id ?? `p${pieces.size + 1}`; const all = Buffer.concat([pieces.get(id)?.all ?? Buffer.alloc(0), Buffer.from(args.data, "base64")]); pieces.set(id, { all }); if (args.last) files = [...files, { id, name: args.name || "x", size: all.length }]; return id; }
    case "near_files": return files;
    case "near_look": if (!PHOTOS[args.id.at(-1)]) throw new Error("There is no picture to show."); return PHOTOS[args.id.at(-1)];
    case "near_remove": files = files.filter(({ id }) => id !== args.id); return files;
    case "near_send": return args.pin === undefined || args.pin === null ? await new Promise(done => { hold = () => done(end); }) : args.pin === "1234" ? "sent" : "pin";
    case "near_stop": hold && (end = "stopped", hold()); return null;
    case "near_answer": return true;
    case "near_link": return { address: "http://192.168.1.20:53318/", code: "K7QM2X" };
    default: return null;
  }
} });
const on = name => `#near [data-ns=${name}]`;
async function run([size, options]) {
  const german = size === "german", phone = !!options.isMobile; files = []; pieces = new Map(); end = "sent"; calls = [];
  const { page, errors, shot, say, context, lastReply } = await app.open(options, { ...(german && { storage: { "athena.language.v1": "de" } }), init: () => { const heard = {}; globalThis.__TAURI__.event = { listen: async (name, then) => { heard[name] = then; } }; globalThis.nearTell = payload => heard["near-share"]({ payload }); } });
  const press = name => phone ? page.tap(on(name)) : page.click(on(name)), text = name => page.textContent(on(name)), rest = (ms = 400) => page.waitForTimeout(ms), tell = payload => page.evaluate(p => globalThis.nearTell(p), payload), face = () => page.getAttribute("#near", "data-stage");
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#near *")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && box.width && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#near button")].filter(node => { const box = node.getBoundingClientRect(); return node.checkVisibility() && box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || !node.matches(".ns-device") && node.scrollHeight > node.clientHeight + 1); }).map(node => node.outerHTML.slice(0, 90))), [], `${size}, ${when}: every button can be pressed and read`);
    assert.deepEqual(await page.evaluate(() => { const all = [...document.querySelectorAll("#near .ns-device, #near .ns-me :is(img, b), #near .ns-around:not(:has([data-many=true])) + .ns-hint p")].filter(n => n.checkVisibility()).map(n => { const { left, right, top, bottom, width } = n.getBoundingClientRect(), glow = n.matches("img") ? width * .19 : 0; return { left: left + glow, right: right - glow, top: top + glow, bottom: bottom - glow }; }); return all.flatMap((a, i) => all.slice(i + 1).filter(b => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2).map(() => i)); }), [], `${size}, ${when}: nobody stands on another`);
  };
  await say(german ? "Schick die Fotos an mein Handy" : "send photos to my phone"); await page.waitForSelector("#near[open]"); await rest(); assert.match(await text("hint"), german ? /Suche nach/ : /Looking for/); await inside("new"); await shot(`${size}-new`);
  await rest(7000); assert.match(await text("hint"), german ? /LocalSend/ : /Nobody else yet/); await inside("alone");
  if (phone && size === "phone") assert.ok(await page.evaluate(() => document.querySelector("#near [data-ns=choose]").getBoundingClientRect().bottom <= innerHeight), "choosing files is in sight");
  await tell({ kind: "devices", devices: NEAR }); await rest(); await inside("found"); await shot(`${size}-found`);
  // Pressing a device with nothing chosen asks for the files, then sends them there.
  if (phone) { const chooser = page.waitForEvent("filechooser"); await page.tap("#near [data-id=a]"); await (await chooser).setFiles([{ name: "Holiday.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(1_900_001, 5) }]); } else await page.click("#near [data-id=a]");
  await page.waitForFunction(() => document.querySelector("#near").dataset.stage === "busy"); assert.match(await text("moving"), german ? /Galaxy Z Fold7/ : /Waiting for Galaxy Z Fold7 to say yes/);
  if (phone) assert.equal([...pieces.values()][0].all.equals(Buffer.alloc(1_900_001, 5)), true, "whole after its pieces");
  await tell({ kind: "going", done: 900_000, total: 2_481_000 }); await rest(); assert.equal(await text("much"), "900 KB / 2.5 MB"); await inside("going"); await shot(`${size}-going`);
  hold(); await page.waitForFunction(() => document.querySelector("#near").dataset.stage === "done"); assert.match(await text("ended"), german ? /Galaxy Z Fold7 hat alles/ : /Galaxy Z Fold7 has everything/); await rest(900); assert.equal(await page.locator("#near [data-ns=sign] canvas").count(), 1, "the photo that went is shown"); await inside("sent"); await shot(`${size}-sent`); await press("ok"); assert.equal(files.length, 0);
  if (german) { await tell({ kind: "ask", session: "s", name: "ALIEN", files: [{ id: "1", name: "a.exe", size: 5e6, program: true }], count: 3, total: 7e6 }); await rest(); await inside("ask"); await shot("german-ask"); await press("nope"); await press("take"); await rest(); await shot("german-link"); await inside("link"); await press("linkoff"); assert.doesNotMatch(await page.innerText("#near"), /\b(?:the|your|device|files|this|press|scan)\b/i); assert.deepEqual(errors, []); await context.close(); return console.log("german: passes"); }
  // Chosen first, one taken off, a device that wants its number, one that says no, and a stop.
  if (phone) await page.setInputFiles(on("input"), [{ name: "One.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(5000, 1) }, { name: "Two.mp4", mimeType: "video/mp4", buffer: Buffer.alloc(70_000, 2) }]); else await press("choose"); await page.waitForFunction(() => document.querySelectorAll("#near [data-ns=files] li").length === 2); await rest(); assert.match(await text("count"), /^2 files · /); await inside("chosen"); await shot(`${size}-chosen`);
  await page.locator("#near [data-off]").first().click(); await page.waitForFunction(() => document.querySelectorAll("#near [data-ns=files] li").length === 1);
  assert.equal(await page.$eval(on("choose"), node => node.classList.contains("ns-gold")), false, "with files chosen the devices are gold, not the button");
  end = "pin"; await page.locator("#near [data-id=b]").click(); await rest(); hold(); await page.waitForFunction(() => document.querySelector("#near").dataset.stage === "pin"); await inside("pin"); await page.fill(on("pin"), "1111"); await page.keyboard.press("Enter"); await rest(); assert.equal(await face(), "pin"); assert.equal(calls.filter(([c]) => c === "near_send").at(-1)[1].pin, "1111"); await press("pinoff");
  end = "no"; await page.locator("#near [data-id=b]").click(); await rest(); hold(); await rest(); assert.equal(await text("ended"), "ALIEN said no."); await press("ok"); assert.equal(files.length, 1, "still there for another try");
  await page.locator("#near [data-id=b]").click(); await rest(); await press("stop"); await rest(); assert.equal(await text("ended"), "Stopped."); await press("ok");
  // Somebody sends: nothing is taken before the yes.
  await tell({ kind: "ask", session: "s1", name: "Galaxy Z Fold7", files: [{ id: "1", name: "Setup.exe", size: 5e6, program: true }, { id: "2", name: "Beach.jpg", size: 2e6 }], count: 12, total: 48e6 }); await rest(); assert.equal(await text("asks"), "Galaxy Z Fold7 wants to send you 12 files."); assert.equal(await page.isVisible(on("program")), true); await inside("ask"); await shot(`${size}-ask`);
  await tell({ kind: "gone", session: "s1" }); await rest(); assert.equal(await face(), "near"); assert.equal(calls.some(([c]) => c === "near_answer"), false);
  await tell({ kind: "ask", session: "s2", name: "Galaxy Z Fold7", files: [{ id: "2", name: "Beach.jpg", size: 2e6 }], count: 1, total: 2e6 }); await rest(); assert.equal(await text("asks"), "Galaxy Z Fold7 wants to send you a file."); assert.equal(await page.isVisible(on("program")), false); await press("yes"); assert.deepEqual(calls.at(-1), ["near_answer", { session: "s2", yes: true }]);
  await tell({ kind: "coming", name: "Galaxy Z Fold7", done: 1e6, total: 2e6 }); assert.equal(await text("moving"), "Coming from Galaxy Z Fold7"); await tell({ kind: "came", name: "Galaxy Z Fold7", files: [{ id: "seen-a", name: "Beach.jpg", size: 2e6 }], failed: 0, stopped: false, link: false }); await rest(); assert.equal(await text("ended"), "1 file is here."); assert.equal(await text("where"), phone ? "In this phone's Downloads." : "In your Downloads folder."); await inside("came"); await page.waitForFunction(() => document.querySelectorAll("#near [data-ns=sign] canvas").length === 1 && document.querySelector("#near [data-ns=names] .ns-photo canvas")); await rest(600); await shot(`${size}-came`); await press("ok");
  // Many at once: three lie on the sheet, four are named, the rest are counted, and a file that is no photo keeps its sign.
  await tell({ kind: "came", name: "Galaxy Z Fold7", files: [["a", "Beach.jpg"], ["b", "Harbor at night with everybody.jpeg"], ["4", "Tickets.pdf"], ["c", "Dinner.png"], ["5", "Song.mp3"], ["6", "More.zip"]].map(([id, name]) => ({ id: `many-${id}`, name, size: 3e6 })), failed: 0, stopped: false, link: false }); await page.waitForFunction(() => document.querySelectorAll("#near [data-ns=sign] canvas").length === 3); await rest(800);
  assert.equal(await text("more"), "and 2 more"); assert.equal(await page.locator("#near [data-ns=names] li").count(), 4); assert.equal(await page.locator("#near [data-ns=names] .ns-photo").count(), 3); await inside("came, many"); await shot(`${size}-many`);
  const button = await page.locator(on("ok")).boundingBox(), high = page.viewportSize().height; assert.ok(button.y + button.height <= high, `${size}: Done is in sight, ${button.y + button.height} of ${high}`); await press("ok");
  // A photo that cannot be drawn: the parcel, as before.
  await tell({ kind: "came", name: "Galaxy Z Fold7", files: [{ id: "broken-9", name: "Odd.jpg", size: 2e6 }], failed: 0, stopped: false, link: false }); await rest(); assert.equal(await page.locator('#near [data-ns=sign] img[src$="good.webp"]').count(), 1); await press("ok");
  await tell({ kind: "message", name: "<b>x</b>", text: "https://example.com\n<img src=x>" }); assert.equal(await text("from"), "<b>x</b> sent you this."); assert.equal(await page.locator('#near [data-face=message] img, #near img:not([src="./assets/olympus/orb-still.webp"]):not([src^="./assets/near/"])').count(), 0); await inside("message"); await press("read");
  // Asked to give files with none chosen: they are chosen first, then the code is shown.
  for (const { id } of files) await page.click(`#near [data-off="${id}"]`); await page.waitForFunction(() => !document.querySelector("#near [data-ns=files] li"));
  if (phone) { const chooser = page.waitForEvent("filechooser"); await press("give"); await (await chooser).setFiles([{ name: "Three.jpg", mimeType: "image/jpeg", buffer: Buffer.alloc(5000, 3) }]); } else await press("give");
  await page.waitForFunction(() => document.querySelector("#near").dataset.stage === "link"); assert.equal(calls.findLast(([c]) => c === "near_link")[1].give, true); await press("linkoff"); await rest();
  // A code, and files that come through it.
  await press("take"); await rest(); assert.equal(await page.getAttribute(on("qr"), "data-content"), "http://192.168.1.20:53318/#K7QM2X"); await inside("link"); await shot(`${size}-link`);
  await tell({ kind: "came", name: "", files: [{ id: "x", name: "a.jpg", size: 1 }, { id: "y", name: "b.jpg", size: 1 }], failed: 1, stopped: false, link: true }); assert.match(await text("where"), /1 did not arrive\./); await press("ok"); assert.equal(await face(), "link", "the code is still good"); await press("linkoff"); await rest(); assert.equal(calls.at(-1)[0], "near_link_close");
  await tell({ kind: "devices", devices: Array.from({ length: 9 }, (_, nr) => ({ id: `n${nr}`, name: `Device ${nr}`, kind: "pc" })) }); await rest(); await inside("many"); await tell({ kind: "devices", devices: NEAR.slice(0, 1) }); await rest(); await shot(`${size}-one`);
  await press("close"); await rest(); assert.equal(calls.at(-1)[0], "near_close"); assert.match(await lastReply(), /Choose your files, then press the device/); await openAbility(page, "nav-near"); await rest(); assert.equal(await page.locator("#near .ns-device").count(), 0, "it starts anew");
  assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
}
/** A browser against the real native side. */
async function real(program) {
  const { chromium } = createRequire(import.meta.url)("playwright"), browser = await chromium.launch();
  for (const mode of ["give", "take"]) {
    const place = join(folder, `real-${mode}`); rmSync(place, { recursive: true, force: true }); mkdirSync(place, { recursive: true });
    const stand = spawn(program, ["near_share::tests::stand", "--ignored", "--exact"], { env: { ...process.env, ATHENA_NEAR: place, ATHENA_NEAR_MODE: mode }, stdio: "ignore" }), ended = new Promise(done => stand.on("exit", done)), now = () => JSON.parse(readFileSync(join(place, "open.json"), "utf8"));
    try {
      for (let wait = 0; !existsSync(join(place, "open.json")); wait++) { assert.ok(wait < 200, "it opened"); await new Promise(done => setTimeout(done, 100)); } await new Promise(done => setTimeout(done, 300));
      const { link } = now(), context = await browser.newContext({ ...PHONE, deviceScaleFactor: 2, acceptDownloads: true }), page = await context.newPage(), errors = []; page.on("pageerror", error => errors.push(String(error)));
      // Without the code nothing is shown; with it, everything.
      await page.goto(link.address); if (mode === "take") { await page.setInputFiles("#file", { name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("x") }); } await page.waitForSelector("#typed", { state: "visible" }); await page.fill("#typed", "ZZZZZZ"); await page.keyboard.press("Enter"); await page.waitForFunction(() => /did not match/.test(document.querySelector("#said").textContent)); assert.equal(await page.locator("a.file").count(), 0); await page.screenshot({ path: join(folder, `real-${mode}-wrong.png`) });
      await page.goto("about:blank"); await page.goto(`${link.address}#${link.code}`);
      if (mode === "give") { await page.waitForSelector("a.file"); assert.equal(await page.locator("a.file").count(), 2); await page.screenshot({ path: join(folder, "real-give.png") }); const coming = page.waitForEvent("download"); await page.tap("a.file >> nth=0"); const file = await coming; assert.equal(file.suggestedFilename(), "Beach at sunset.jpg"); assert.equal(readFileSync(await file.path()).equals(Buffer.alloc(2_400_000, 7)), true); }
      else { const bytes = Buffer.from(Array.from({ length: 900_000 }, (_, nr) => nr * 7 % 256)); await page.screenshot({ path: join(folder, "real-take.png") }); await page.setInputFiles("#file", [{ name: "Holiday.jpg", mimeType: "image/jpeg", buffer: bytes }, { name: "Notes.txt", mimeType: "text/plain", buffer: Buffer.from("milk") }]); await page.waitForFunction(() => /arrived/.test(document.querySelector("#said").textContent)); await new Promise(done => setTimeout(done, 400)); const { told, folder: downloads } = now(); assert.deepEqual(told.at(-1).files.map(({ name }) => name).toSorted(), ["Holiday.jpg", "Notes.txt"]); assert.equal(readFileSync(join(downloads, "Holiday.jpg")).equals(bytes), true); await page.screenshot({ path: join(folder, "real-take-done.png") }); }
      assert.deepEqual(errors, []); await context.close();
    } finally { writeFileSync(join(place, "end"), ""); await ended; }
    console.log(`real ${mode}: passes`);
  }
  await browser.close();
}
try {
  // One after another: the stand-in keeps one list of files.
  for (const each of [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", { ...PHONE, locale: "de-DE" }]]) if (!only || only.includes(each[0])) await run(each);
  if (process.env.ATHENA_NEAR_TEST && (!only || only.includes("real"))) await real(process.env.ATHENA_NEAR_TEST);
  console.log(`Send files: passes, pictures in ${folder}`);
} finally { await app.close(); }
