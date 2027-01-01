// VALID-STYLES-1: every style that uses one of the app's own values is one the browser understands once the
// value stands in it. One that is not is dropped without a word, and a picture or a motion is missing.
// Usage: NODE_PATH=$(npm root -g) node tests/styles-valid-browser.mjs
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { launch } from "./view-harness.mjs";

const ui = new URL("../ui/", import.meta.url), sheets = readdirSync(ui).filter(name => name.endsWith(".css")).map(name => [name, readFileSync(new URL(name, ui), "utf8")]);
const app = await launch("/tmp/styles-valid", {});
try {
  const { page } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { storage: { "athena.tour": "done" } });
  const { looked, bad } = await page.evaluate(sheets => {
    const top = getComputedStyle(document.documentElement), bad = []; let looked = 0;
    /** `text` with every var() filled in, or null when one is only known on the page. */
    const filled = (text, own, deep = 0) => {
      let out = "", at = 0;
      for (let start; (start = text.indexOf("var(", at)) >= 0;) {
        let open = 0, end = start + 3; for (; end < text.length; end++) if (text[end] === "(") open++; else if (text[end] === ")" && !--open) break;
        const inside = text.slice(start + 4, end), comma = inside.indexOf(","), name = (comma < 0 ? inside : inside.slice(0, comma)).trim();
        const value = own[name] ?? (top.getPropertyValue(name).trim() || (comma < 0 ? null : inside.slice(comma + 1))), full = value === null || deep > 9 ? null : filled(value, own, deep + 1);
        if (full === null) return null; out += text.slice(at, start) + full; at = end + 1;
      }
      return out + text.slice(at);
    };
    const walk = (rules, file) => { for (const rule of rules) {
      if (rule.style) {
        const own = {}; for (const name of rule.style) if (name.startsWith("--")) own[name] = rule.style.getPropertyValue(name);
        for (const [, name, said] of rule.cssText.matchAll(/[{;]\s*([a-z-]+):\s*([^;]*var\([^;]*)/g)) { const value = filled(said.replace(/!important/, "").trim(), own); if (value === null) continue; looked++; if (!CSS.supports(name, value)) bad.push(`${file}: ${rule.selectorText} { ${name}: ${said} }`); }
      }
      if (rule.cssRules) walk(rule.cssRules, file);
    } };
    for (const [file, text] of sheets) { const sheet = new CSSStyleSheet(); sheet.replaceSync(text); walk(sheet.cssRules, file); }
    return { looked, bad };
  }, sheets);
  assert.ok(looked > 8000, `${looked}`); assert.deepEqual(bad, []);
  // The covers of Music set theirs in the page: there is a picture on every one.
  await page.evaluate(() => document.querySelector("#nav-music").click()); await page.waitForSelector("#music .music-cover[data-thing]");
  const covers = await page.$$eval("#music .music-cover[data-thing]", all => all.map(node => getComputedStyle(node).backgroundImage)); assert.ok(covers.length > 9, `${covers.length}`); assert.ok(covers.every(image => /^url\(/.test(image)), "a picture on every cover");
  console.log(`styles: ok, ${looked} looked at, ${covers.length} covers`);
} finally { await app.close(); }
