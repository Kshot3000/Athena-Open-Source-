// FAST-START-1 browser proof: every page whose code waits until it is needed
// opens from its button and once more after that, on a PC and on a phone, and
// the orb stands on the home screen before her program is read.
// Usage: NODE_PATH=$(npm root -g) node tests/later-browser.mjs [folder]   (ONLY=start leaves the pages out)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const code = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8"), app = await launch(process.argv[2] ?? "/tmp/later");
const names = [...code.matchAll(/^const (\w+)=pageLater\(/gm)].map(match => match[1]);
const pages = names.flatMap(name => { const nav = new RegExp(`^\\$\\("(nav-[\\w-]+)"\\)\\??\\.addEventListener\\("click",.*\\b${name}\\.(?:open|library)\\(`, "m").exec(code)?.[1]; return nav ? [[name, nav]] : []; });
const only = process.env.ONLY ?? "";
try {
  assert.ok(pages.length >= 50, String(pages.length));
  await Promise.all([["pc", DESKTOP], ["phone", PHONE]].filter(() => only !== "start").map(async ([size, options]) => {
    const { page, errors, context } = await app.open(options), slow = [];
    page.on("pageerror", error => console.log(size, error.stack));
    for (const [name, nav] of pages) {
      if (size === "phone" && ["places", "room"].includes(name)) continue;
      const open = () => page.evaluate(async nav => {
        const at = performance.now(); document.getElementById(nav).click();
        while (performance.now() - at < 8000) { const shown = [...document.querySelectorAll("dialog[open]")]; if (shown.length === 1) return [shown[0].id, performance.now() - at]; await new Promise(requestAnimationFrame); }
        return [[...document.querySelectorAll("dialog[open]")].map(each => each.id).join(), Infinity];
      }, nav);
      const [id, first] = await open(); assert.ok(Number.isFinite(first), `${size} ${name} did not open (${id})`);
      const shut = () => page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); });
      await shut(); const [again, second] = await open(); assert.equal(again, id); assert.ok(Number.isFinite(second)); await shut();
      slow.push([Math.round(first), Math.round(second), name]); assert.deepEqual(errors, [], `${size} ${name}`);
    }
    console.log(size, "slowest the first time (ms, then the second time):", slow.sort((a, b) => b[0] - a[0]).slice(0, 8).map(each => each.join(" ")).join(", "));
    await context.close();
  }));
  // The second start: her program is held back, and the home screen stands there all the same.
  const { page, context, shot } = await app.open(PHONE); await page.waitForFunction(() => localStorage.getItem("athena.opening.v1"));
  const orb = () => page.evaluate(() => { const box = document.querySelector("#oly-core").getBoundingClientRect(); return [box.x, box.y, box.width].map(Math.round); }), was = await orb();
  await page.route("**/app.js", route => route.abort()); await page.reload(); await page.waitForTimeout(400); await shot("before-her-program");
  assert.deepEqual(await orb(), was); assert.match(await page.evaluate(() => getComputedStyle(document.querySelector("#oly-core")).backgroundImage), /orb-still/);
  await page.unroute("**/app.js"); await page.reload(); await page.waitForFunction(() => document.querySelector("#oly-core").dataset.lit === "true" && !("opening" in document.documentElement.dataset));
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#oly-core")).backgroundImage), "none", "the picture is gone once she is there"); await context.close();
  // DRESS-LATER-1: a page pressed in the first moment is seen only once its looks are read, and the home screen needs none of them.
  for (const size of [DESKTOP, PHONE]) {
    const bare = await app.open(size, { reach: false }); let held = 0, go; const gate = new Promise(done => { go = done; });
    await bare.page.route("**/lists.css", async route => { held++; await gate; await route.fallback(); });
    await bare.page.reload(); await bare.page.waitForSelector("#prompt"); await bare.page.evaluate(() => document.getElementById("nav-lists").click()); await bare.page.waitForSelector("#lists[open]", { state: "attached" });
    const seen = () => bare.page.evaluate(() => [getComputedStyle(document.querySelector("#lists")).opacity, "dressing" in document.documentElement.dataset]);
    assert.deepEqual(await seen(), ["0", true]); go(); await bare.page.waitForFunction(() => !("dressing" in document.documentElement.dataset)); assert.equal(held, 1);
    await bare.page.waitForFunction(() => getComputedStyle(document.querySelector("#lists")).opacity === "1"); await bare.page.evaluate(() => document.querySelector("#lists").close());
    const needed = await bare.page.evaluate(() => [...document.styleSheets].filter(sheet => sheet.ownerNode.hasAttribute("data-page")).flatMap(sheet => {
      const rules = list => [...list].flatMap(rule => rule.selectorText ? [rule.selectorText] : rule.cssRules ? rules(rule.cssRules) : []);
      return rules(sheet.cssRules).filter(name => { try { return [...document.querySelectorAll(name.replace(/::?(?:before|after|placeholder|backdrop|marker|selection|cue|-webkit-[a-z-]+)/g, ""))].some(node => !node.closest("dialog, [popover], html > head") && !/^(?:HTML|BODY)$/.test(node.tagName)); } catch { return false; } }).map(name => `${sheet.href.split("/").pop()} ${name}`);
    }));
    assert.deepEqual(needed, [], "such a stylesheet may not wait: take `disabled` away in index.html"); await bare.context.close();
  }
  // A question sent before her instant answers are read waits for them, is asked once and never goes past them.
  const early = await app.open(DESKTOP, { reach: false }); await early.page.route("**/quick-answers.mjs", async route => { await new Promise(go => setTimeout(go, 2500)); await route.fallback(); });
  await early.page.reload(); await early.page.waitForSelector("#prompt"); await early.page.fill("#prompt", "what is 12 times 12"); await early.page.press("#prompt", "Enter"); await early.page.press("#prompt", "Enter");
  await early.page.waitForFunction(() => /\b144\b/.test(document.querySelector("#messages")?.innerText ?? ""), null, { timeout: 15_000 }); assert.equal((await early.page.evaluate(() => document.querySelector("#messages").innerText)).match(/what is 12 times 12/gi).length, 1); await early.context.close();
  console.log(`${pages.length} pages open when they are asked for, and the orb is there first.`);
} finally { await app.close(); }
