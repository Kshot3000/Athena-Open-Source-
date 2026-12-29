// PROGRAMS-1 browser proof of Creative programs. Usage: NODE_PATH=$(npm root -g) node tests/programs-browser.mjs [folder]
// programs.rs is a stand-in here: nothing is installed.
import assert from "node:assert/strict";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const here = new Map([["gimp", true], ["opentoonz", false]]), calls = []; let shop = true, step = null, fail = "";
const app = await launch(process.argv[2] ?? "/tmp/programs", { native: async (command, args) => {
  if (command === "pack_list") return [];
  if (command === "program_list") return { shop, programs: ["krita", "gimp", "inkscape", "kdenlive", "audacity", "opentoonz"].map(id => ({ id, here: here.has(id), file: here.get(id) === true })) };
  if (command === "program_get") { calls.push([command, args.id]); await new Promise(r => { step = r; }); if (fail) { const said = fail; fail = ""; throw new Error(said); } here.set(args.id, true); return null; }
  if (command === "program_stop") { fail = "cancelled"; step(); return null; } if (command === "program_open") { calls.push([command, args.id, args.withFile]); return args.withFile ? "holiday.jpg" : ""; } if (command === "page_open") { calls.push([command, args.address]); return null; }
  throw new Error("Not in this stand-in");
} });
// The stand-in cannot carry a channel, so the page's own one is kept to speak through.
const init = () => { const wait = setInterval(() => { const core = globalThis.__TAURI__?.core; if (!core || core.kept) return; clearInterval(wait); const invoke = core.invoke; core.kept = true; core.invoke = (command, args) => { if (command === "program_get") globalThis.tell = event => args.onProgress.onmessage(event); return invoke(command, args); }; }, 5); };
async function go(size, options) {
  calls.length = 0; here.clear(); here.set("gimp", true); here.set("opentoonz", false); shop = true;
  const german = size === "german", { page, errors, shot, say, lastReply, context } = await app.open(options, { init, storage: german ? { "athena.language.v1": "de" } : {} }); await page.keyboard.press("Escape");
  const at = (id, key) => page.locator(`#programs [data-program=${id}] [data-do=${key}]`), said = re => page.waitForFunction(re => new RegExp(re).test(document.querySelector("#programs [data-prg=said]").textContent), re), rest = ms => page.waitForTimeout(ms);
  const inside = async () => assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#programs *")].filter(n => { const b = n.getBoundingClientRect(); return n.checkVisibility() && b.width && (b.right > innerWidth + 1 || b.left < -1 || n.tagName === "BUTTON" && (b.height < 43.5 || n.scrollWidth > n.clientWidth + 1)); }).map(n => n.outerHTML.slice(0, 100))), [], size);
  await say(german ? "Krita installieren" : "can you install Krita for me"); await page.waitForSelector("#programs[open]"); await at("krita", "get").waitFor(); assert.equal(calls.filter(([c]) => c === "program_get").length, 0, "asking installs nothing"); await rest(700); await inside(); await shot(`${size}-first`);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.do), "get");
  if (german) { assert.doesNotMatch(await page.innerText("#programs"), /\b(?:the|free|get it|page|draw|paint|on this)\b/i); assert.deepEqual(errors, []); await context.close(); return console.log("german: passes"); }
  await at("krita", "get").click(); await rest(100); await page.evaluate(() => tell({ phase: "downloading", done: 9e7, total: 18e7 })); await rest(100); assert.match(await page.textContent("#programs [data-program=krita] .prg-note"), /90.* of 180/); assert.equal(await at("gimp", "open").isDisabled(), true); await inside(); await shot(`${size}-getting`);
  await at("krita", "stop").click(); await said("^Stopped"); await at("krita", "get").click(); await rest(100); await page.evaluate(() => tell({ phase: "installing" })); await rest(100); assert.equal(await at("krita", "stop").count(), 0, "an installer is not cut off"); step(); await said("^Krita is on this PC now"); await shot(`${size}-here`);
  await at("krita", "file").click(); await said("holiday.jpg"); await at("opentoonz", "open").click(); assert.equal(await at("opentoonz", "file").count(), 0); await rest(200); assert.deepEqual(calls.slice(-2), [["program_open", "krita", true], ["program_open", "opentoonz", false]]);
  await at("kdenlive", "page").click(); await rest(100); assert.deepEqual(calls.at(-1), ["page_open", "https://kdenlive.org/"]);
  await at("audacity", "get").click(); await rest(100); fail = "The download did not work. Check the internet connection and try again."; step(); await said("^The download did not work");
  shop = false; await page.click("#programs [data-prg=close]"); await rest(500); assert.match(await lastReply(), /^Press Get it at Krita/); await openAbility(page, "nav-programs"); await at("kdenlive", "page").waitFor(); await rest(400); assert.equal(await at("kdenlive", "get").count(), 0, "no installer in this Windows: its page only");
  assert.deepEqual(errors, []); await context.close(); console.log(`${size}: passes`);
}
try {
  await go("pc", DESKTOP); await go("laptop", { viewport: { width: 1280, height: 680 } }); await go("narrow", { viewport: { width: 640, height: 900 } }); await go("german", DESKTOP);
  const { page, say, lastReply, errors } = await app.open(PHONE); await page.keyboard.press("Escape"); await say("get Krita"); await page.waitForTimeout(700); assert.match(await lastReply(), /Windows PC only/); assert.equal(await page.evaluate(() => document.querySelector("#programs").open || !document.querySelector("#nav-programs").hidden), false); assert.deepEqual(errors, []); console.log("phone: passes");
} finally { await app.close(); }
