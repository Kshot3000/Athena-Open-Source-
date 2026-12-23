// Last 30 days browser proof: the wheel is a way in and a way out, names stay in the
// free part of the screen, and only the topic is searched.
// Usage: NODE_PATH=$(npm root -g) node tests/pulse-wheel-browser.mjs [folder]
// The posts are made up for this test and say so; no site is asked.
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const TODAY = new Date().toISOString().slice(0, 10), day = back => new Date(Date.parse(`${TODAY}T00:00:00Z`) - back * 86400000).toISOString().slice(0, 10);
const asked = [];
/** Thirty made-up posts a source, spread over the month, each with a long name. */
function feed(source, topic) {
  asked.push(topic);
  const items = source === "polymarket"
    ? [{ title: "Will a test tunnel open before 2027?", text: "Will a test tunnel open before 2027? Odds now: Yes 40%, No 60%.", url: "https://polymarket.com/event/test-tunnel", date: TODAY, live: true, engagement: { volume: 900, liquidity: 400 } }]
    : ["hackernews", "github", "lemmy"].includes(source) ? Array.from({ length: 30 }, (_, i) => ({
      title: `Test tunnel post ${source} number ${i}: a made-up headline long enough to need a third line on its card if nothing cut it`,
      text: "A made-up post about the test tunnel.", url: `https://${source === "github" ? "github.com" : source === "lemmy" ? "lemmy.world" : "news.ycombinator.com"}/item?id=${i}`,
      date: day(i % 29), engagement: source === "github" ? { stars: 900 - i * 20 } : { points: 800 - i * 20, comments: 300 - i * 5, upvotes: 500 - i * 10 } })) : [];
  return { source, from: day(29), to: TODAY, items, withheld: 0 };
}

const app = await launch(process.argv[2] ?? "/tmp/pulse-wheel", { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  native(command, args) { if (command === "research_feed") return feed(args.source, args.topic); throw new Error("Not in this stand-in"); } });
try {
  const { page, errors, shot, context } = await app.open(DESKTOP, {});
  await page.evaluate(() => document.getElementById("nav-pulse").click()); await page.waitForSelector("#pulse[open]");
  const $ = name => `#pulse [data-pulse="${name}"]`, whole = () => page.isVisible($("whole"));
  // Before the first search: topics to press beside the words on where a topic is sent, and the empty month has its days marked.
  await page.waitForFunction(() => [...document.querySelectorAll("#pulse .pulse-labels em")].some(node => node.textContent === "Today"), null, { timeout: 60000 }); await page.waitForTimeout(1200);
  assert.equal(await page.locator("#pulse [data-topic]:visible").count(), 6); assert.match(await page.textContent($("disclosure")), /^Your topic is sent to /); assert.deepEqual(asked, [], "nothing is asked by opening it"); await shot("0-first-page");
  const ring = await page.evaluate(() => { const tag = [...document.querySelectorAll("#pulse .pulse-labels em")].find(node => node.textContent === "Today").getBoundingClientRect(); return tag.bottom <= document.querySelector("#pulse .pulse-start").getBoundingClientRect().top; }); assert.ok(ring, "the month stands above the topics");
  await page.click('#pulse [data-topic="Electric cars"]'); await page.waitForFunction(() => /^Nothing public matched Electric cars/.test(document.querySelector("#pulse [data-pulse=status]").textContent), null, { timeout: 60000 });
  assert.ok(asked.length === 8 && asked.every(topic => topic === "Electric cars"), `a press searches that topic at the eight sources: ${asked}`); assert.equal(await page.locator("#pulse [data-topic]:visible").count(), 6, "nothing found: the topics are there again"); asked.length = 0;
  // Her own request for the view named the month along with the topic.
  await page.fill($("topic"), "test tunnel in the last 30 days"); await page.click($("go"));
  await page.waitForFunction(() => document.querySelector("#pulse").dataset.state === "ready", null, { timeout: 60000 }); assert.equal(await page.isVisible($("start")), false, "with stories the topics are gone");
  assert.equal(await page.inputValue($("topic")), "test tunnel", "the field shows the topic alone");
  assert.ok(asked.length && asked.every(topic => topic === "test tunnel"), `only the topic is searched: ${[...new Set(asked)]}`);
  if (await page.textContent($("tour")) === "Stop") await page.click($("tour"));
  if (await whole()) await page.click($("whole"));
  await page.waitForTimeout(3500);
  assert.equal(await whole(), false, "the whole month is what is seen");
  assert.match(await page.textContent($("hint")), /^Each bar is a day\. Click one or turn the wheel to fly in\./);
  assert.equal(await page.locator("#pulse .pulse-day[data-here]").count(), 0, "seen from outside, the eye is at no day");

  const canvas = await page.locator($("canvas")).boundingBox(), list = await page.locator("#pulse .pulse-side").boundingBox();
  const spot = { x: (list.x + list.width + canvas.x + canvas.width) / 2, y: canvas.y + canvas.height / 2 };
  await page.mouse.move(spot.x, spot.y);
  const wheel = async (dy, times) => { for (let i = 0; i < times; i++) await page.mouse.wheel(0, dy); await page.waitForTimeout(2500); };
  /** How much of the picture's middle is lit: the black sky with a few stars has almost nothing. */
  const lit = async name => { const picture = await shot(name); return page.evaluate(async ({ data, box }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))], { type: "image/png" })), pad = new OffscreenCanvas(box.w, box.h), c = pad.getContext("2d");
    c.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h); const all = c.getImageData(0, 0, box.w, box.h).data; let on = 0;
    for (let i = 0; i < all.length; i += 4) if (all[i] + all[i + 1] + all[i + 2] > 140) on++; return on / (all.length / 4);
  }, { data: picture.toString("base64"), box: { x: Math.round(spot.x - 220), y: Math.round(spot.y - 200), w: 440, h: 400 } }); };

  // PC test, round 8: turned up fast from the whole month, the wheel left only black sky.
  const before = await lit("0-whole");
  await wheel(-120, 8);
  assert.equal(await whole(), false, "turned up from the whole month, the wheel does nothing");
  const after = await lit("1-wheel-up-at-whole");
  assert.ok(after > before * 0.6 && after > 0.02, `the tunnel is still there (${before.toFixed(3)} before, ${after.toFixed(3)} after)`);

  await wheel(120, 3);
  assert.equal(await whole(), true, "turned down, the wheel goes in");
  assert.match(await page.textContent($("hint")), /^Turn the wheel to travel through the days\./);
  assert.equal(await page.locator("#pulse .pulse-day[data-here]").count(), 1, "inside, the bar of the day the eye is at is marked");
  assert.match(await page.locator("#pulse .pulse-day[data-here]").getAttribute("data-tip"), /^[A-Z][a-z]{2} \d{1,2} · \d+$/);
  await wheel(120, 12); await shot("2-inside");
  // Inside, no name lies under the list.
  const under = await page.evaluate(() => { const side = document.querySelector("#pulse .pulse-side").getBoundingClientRect();
    return [...document.querySelectorAll("#pulse .pulse-labels span:not([hidden])")].map(node => node.getBoundingClientRect()).filter(box => box.width && box.left < side.right && side.left < box.right && box.top < side.bottom && side.top < box.bottom).length; });
  assert.equal(under, 0, "no name under the list");
  // A card holds two lines and nothing of a third.
  const cut = await page.evaluate(() => [...document.querySelectorAll("#pulse .pulse-labels span b")].map(card => { const words = card.querySelector("bdi"), style = getComputedStyle(words);
    return { lines: words.getBoundingClientRect().height / parseFloat(style.lineHeight), cutInside: style.overflow === "hidden" && getComputedStyle(card).overflow !== "hidden" }; }));
  assert.ok(cut.length && cut.every(card => card.lines <= 2.05 && card.cutInside), `two lines, cut inside the padding: ${JSON.stringify(cut.slice(0, 3))}`);

  await wheel(-120, 60);
  assert.equal(await whole(), false, "turned back up, the wheel comes out through the mouth to the whole month");
  const out = await lit("3-out-again");
  assert.ok(out > before * 0.6, `the whole month is seen again (${out.toFixed(3)})`);

  // With a story open, the gold bar is that story's own day, not the day the eye stands at in front of it.
  for (const nth of [2, 7, 12]) {
    const story = page.locator("#pulse .pulse-story", { hasNotText: " · Live" }).nth(nth); if (!await story.count()) continue;
    const day = /· ([A-Z][a-z]{2} \d{1,2})\b/.exec((await story.locator("small").textContent()).replaceAll("\u00a0", " "))?.[1]; assert.ok(day, "the story says its day");
    await story.click(); await page.waitForTimeout(1600);
    assert.equal(await page.locator("#pulse .pulse-day[data-here]").count(), 1); const tip = await page.locator("#pulse .pulse-day[data-here]").getAttribute("data-tip");
    assert.equal(tip.split(" · ")[0], day, `story ${nth} is of ${day}, the marked bar says ${tip}`);
  }
  await shot("4-story-day");

  // A market whose question is the name of its event says it once.
  const market = page.locator("#pulse .pulse-story", { hasText: "Will a test tunnel open before 2027?" }).first();
  if (await market.count()) { await market.click(); await page.waitForTimeout(800);
    const card = await page.textContent($("detail")); assert.equal(card.split("Will a test tunnel open before 2027?").length, 2, `the question stands once on the card: ${card.slice(0, 200)}`); }
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`The wheel went in and came back out, the tunnel never left the picture (${before.toFixed(3)}, ${after.toFixed(3)}, ${out.toFixed(3)} of it lit), names kept clear of the list, and only the topic was searched.`);
} finally { await app.close(); }
