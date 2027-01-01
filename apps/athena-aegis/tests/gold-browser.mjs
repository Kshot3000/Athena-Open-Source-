// GOLD-1 browser proof: on each screen the main action of the state it is in is the gold button,
// and the others are not. Also TRANSLATE-HELLO-1: the Translator's empty sides greet.
// Usage: NODE_PATH=$(npm root -g) node tests/gold-browser.mjs [folder]
// The colours are read from the real page, so a rule that outweighs another one shows here.
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/gold");
try {
  const { page, errors, shot, context } = await app.open({ ...DESKTOP, reducedMotion: "reduce" }, {});
  const open = async (nav, id) => { await page.evaluate(nav => document.getElementById(nav).click(), nav); await page.waitForSelector(`#${id}[open]`); await page.waitForTimeout(250); };
  const shut = async () => { await page.evaluate(() => document.querySelectorAll("dialog[open]").forEach(each => each.close())); await page.waitForTimeout(150); };
  /** Whether a button is gold: its background is the design's gold. A button that is not in the page is made for the look and taken out again. */
  const gold = (view, selector, make = null) => page.evaluate(([view, selector, make]) => {
    const root = document.getElementById(view), probe = document.createElement("i"); probe.style.background = "var(--a-gold)"; root.append(probe); const want = getComputedStyle(probe).backgroundColor; probe.remove();
    let node = root.querySelector(selector), made = null;
    if (!node && make) { made = document.createElement("button"); made.className = make.className; made.type = "button"; Object.assign(made.dataset, make.data); made.textContent = "Probe"; root.querySelector(make.into).append(made); node = made; }
    const was = node.hidden; node.hidden = false; node.style.transition = "none"; const is = getComputedStyle(node).backgroundColor === want; node.hidden = was; node.style.transition = ""; made?.remove(); return is;
  }, [view, selector, make]);

  // Translator: Start listening is gold until it listens; the greeting stands in each empty side.
  await open("nav-translate", "translate");
  assert.equal(await gold("translate", "[data-translate=start]"), true, "Start listening"); assert.equal(await gold("translate", "[data-part=speak]"), false);
  const hello = await page.evaluate(() => [...document.querySelectorAll("#translate .translate-none")].map(none => [none.lang, none.firstChild.textContent, Math.round(none.getBoundingClientRect().height)]));
  assert.equal(hello.length, 2); for (const [lang, content, tall] of hello) { assert.match(content, /^\p{L}{2,}$/u, `${lang}: ${content}`); assert.ok(tall > 150, `${lang}: room for it`); }
  assert.notEqual(hello[0][1], hello[1][1], "each side in its own language"); await shot("translator"); await shut();

  // Right now: Brief me, not the field's Look up.
  await open("nav-now", "now"); assert.equal(await gold("now", "[data-now=brief]"), true, "Brief me"); assert.equal(await gold("now", ".pulse-form button[type=submit]"), false, "Look up"); await shut();
  // Wikipedia: Download, where there is nothing to search yet.
  await open("nav-wiki", "wiki"); assert.equal(await gold("wiki", ".wiki-gold", { className: "wiki-gold", into: ".wiki-offers", data: { pack: "x" } }), true, "Download"); await shut();
  // Lessons: Teach me on the first page; with a lesson open its next step is gold and Teach me is not.
  await open("nav-lessons", "lessons"); assert.equal(await gold("lessons", ".pulse-form button[type=submit]"), true, "Teach me");
  await page.evaluate(() => { document.getElementById("lessons").dataset.page = "lesson"; });
  assert.equal(await gold("lessons", ".lessons-gold", { className: "lessons-gold", into: ".pulse-bar" }), true, "Next step"); assert.equal(await gold("lessons", ".pulse-form button[type=submit]"), false, "Teach me, with a lesson open"); await shut();
  // Studio: Make on the first page; with a piece open Save is gold, and the side panel's Rewrite it is not a second one.
  await open("nav-studio", "studio"); assert.equal(await gold("studio", ".pulse-form button[type=submit]"), true, "Make");
  await page.evaluate(() => { document.getElementById("studio").dataset.kind = "document"; });
  assert.equal(await gold("studio", "[data-studio=tools] .studio-gold", { className: "studio-gold", into: "[data-studio=tools]" }), true, "Save"); assert.equal(await gold("studio", ".pulse-bar>.studio-gold", { className: "studio-gold", into: ".pulse-bar" }), false, "a second gold one");
  assert.equal(await gold("studio", ".pulse-form button[type=submit]"), false, "Make, with a piece open"); await shut();
  // Calendar: Add in the bar; with its panel open, the panel's Add it.
  await open("nav-calendar", "calendar"); assert.equal(await gold("calendar", ".pulse-form button[type=submit]"), true, "Add");
  await page.evaluate(() => { document.getElementById("calendar").dataset.panel = "true"; });
  assert.equal(await gold("calendar", ".jobs-main", { className: "jobs-main", into: ".pulse-bar" }), true, "Add it"); assert.equal(await gold("calendar", ".pulse-form button[type=submit]"), false, "Add, with the panel open"); await shut();
  // Meeting notes: Start taking notes, and never the question field's Ask: every state there has its own (Finish, Write notes, Save as Word).
  await open("nav-meeting", "meeting"); assert.equal(await gold("meeting", "[data-meeting=start]"), true, "Start taking notes"); assert.equal(await gold("meeting", ".pulse-form button[type=submit]"), false, "Ask about this meeting");
  assert.equal(await page.locator("#meeting .start-steps li").count(), 4, "what will happen, in four steps"); assert.equal(await page.locator("#meeting .start-steps").isVisible(), true); await shot("meeting"); await shut();
  // Maps: Download (PR 506), still gold.
  await open("nav-map", "map"); assert.equal(await gold("map", "[data-map=go]"), true, "Download a map"); await shut();
  assert.deepEqual(errors, []);
  await context.close();
  console.log("The main action is the gold button in Translator, Right now, Wikipedia, Lessons, Studio, Calendar, Meeting notes and Maps, one for each state, and the Translator's empty sides greet.");
} finally { await app.close(); }
