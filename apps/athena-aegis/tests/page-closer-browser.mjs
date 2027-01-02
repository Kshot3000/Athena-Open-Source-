// PAGE-CLOSER-1 browser proof: the finished invoice and resume come up to a size that reads, where they are pressed,
// by button, mouse, two fingers and Ctrl with the wheel; Escape and Android's back show the whole page first.
// Usage: NODE_PATH=$(npm root -g) node tests/page-closer-browser.mjs [folder]     ONLY=pc,phone,small,low,german
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/page-closer", { native: () => { throw new Error("Not in this stand-in"); } });
const SIZES = [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["low", { ...PHONE, viewport: { width: 844, height: 390 } }], ["german", { ...PHONE, viewport: { width: 360, height: 740 } }]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
async function proof([size, options]) {
  const german = size === "german", { page, errors, shot, context } = await app.open({ ...options, reducedMotion: "reduce" }, german ? { storage: { "athena.language.v1": "de" } } : {}), phone = !!options.isMobile, narrow = options.viewport.width <= 820, press = to => phone ? page.tap(to) : page.click(to);
  for (const [id, part] of [["invoice", "iv"], ["resume", "rs"]]) {
    const stage = `#${id} .page-stage`, button = `#${id} .page-closer`, words = text => page.locator(`${stage} svg text`, { hasText: text }).first();
    const look = () => page.evaluate(([stage, button]) => { const node = document.querySelector(stage), page = node.querySelector("svg"), box = node.getBoundingClientRect(); return { near: node.closest("dialog").hasAttribute("data-near"), pressed: document.querySelector(button).getAttribute("aria-pressed"), times: page.getBoundingClientRect().width / node.clientWidth, left: node.scrollLeft, top: node.scrollTop, over: node.scrollWidth - node.clientWidth, cut: [...node.querySelectorAll("text")].filter(text => { const at = text.getBoundingClientRect(); return at.bottom > box.top && at.top < box.bottom && at.left < box.left && at.right > box.left; }).length, acts: new Set([...document.querySelector(button).parentElement.children].filter(one => one.getClientRects().length).map(one => Math.round(one.getBoundingClientRect().top))).size }; }, [stage, button]);
    const inSight = async text => { const at = await words(text).boundingBox(), box = await page.locator(stage).boundingBox(); assert.ok(at.x >= box.x && at.y >= box.y && at.y + at.height <= box.y + box.height, `${size}, ${id}: “${text}” is in sight from its beginning`); return at; };
    const isWhole = async when => { const now = await look(); assert.deepEqual([now.near, now.pressed, now.over], [false, "false", 0], `${size}, ${id}, ${when}: the whole page`); assert.ok(now.times > .9 && now.times < 1.02, `${size}, ${when}: ${now.times}`); }, isNear = async when => { const now = await look(); assert.deepEqual([now.near, now.pressed], [true, "true"], `${size}, ${id}, ${when}: up close`); return now; };

    if (id === "invoice") { await page.evaluate(() => document.getElementById("nav-invoice").click()); await page.waitForSelector("#invoice[open]"); await page.fill("#invoice [data-iv-field=to]", "Sarah Lee"); for (const [at, text] of ["Gardening, per hour", "3", "40"].entries()) await page.locator("#invoice .iv-card input").nth(at).fill(text); await page.fill("#invoice [data-iv-field=from]", "Ann's Garden Care"); }
    else {
      await page.evaluate(() => document.getElementById("nav-resume").click()); await page.waitForSelector("#resume[open]"); for (const [name, text] of [["name", "Maria Santos"], ["title", "Cashier"], ["about", "Friendly cashier with six years at busy counters, quick with figures and calm when the line is long."], ["skills", "Cash register, Spanish, Inventory, Customer service"]]) await page.fill(`#resume [data-rs-field=${name}]`, text);
      for (const [at, text] of ["Cashier", "Corner Market", "2021 – 2026"].entries()) await page.locator("#resume [data-rs=jobs] input").nth(at).fill(text); await page.locator("#resume [data-rs=jobs] textarea").first().fill("Served about 200 customers a day\nTrained four new cashiers\nClosed the register without a difference");
    }
    const text = id === "invoice" ? "Gardening" : "Served about"; if (narrow) await press(`#${id} [data-${part}-way=see]`); await words(text).waitFor(); await page.waitForTimeout(500); await isWhole("at first"); assert.equal((await look()).acts, 1, `${size}, ${id}: the buttons share one line`); await shot(`${size}-${id}-whole`);

    // Pressed on its words: they are large enough to read, and they begin in sight.
    await words(text).evaluate(node => node.scrollIntoView({ block: "center" })); const before = await words(text).boundingBox(), on = { x: before.x + before.width * .8, y: before.y + before.height / 2 }; phone ? await page.touchscreen.tap(on.x, on.y) : await page.mouse.click(on.x, on.y);
    const now = await isNear("pressed"), after = await inSight(text); assert.ok(after.height / before.height > 1.45 && after.height >= 11.5, `${size}, ${id}: ${before.height} px high became ${after.height}`); assert.equal(now.cut, 0, `${size}, ${id}: no line begins outside`); await shot(`${size}-${id}-near`);
    // One step back at a time.
    if (phone) assert.equal(await page.evaluate(() => globalThis.athenaBack()), true); else await page.keyboard.press("Escape"); await isWhole("one step back"); assert.ok(await page.isVisible(`#${id}[open]`));
    // By its button it begins at the top left, where reading begins.
    await page.evaluate(stage => { document.querySelector(stage).scrollTop = 0; }, stage); await press(button); await isNear("by button"); await inSight(id === "invoice" ? "Ann's Garden" : "Maria Santos"); await press(button); await isWhole("by button again");

    if (!phone) {
      // What is written shows at once, and the page stays where it is. The mouse drags it, and that is no press.
      await page.mouse.click(on.x, on.y); const held = await look(); await page.fill(id === "invoice" ? "#invoice [data-iv-field=to]" : "#resume [data-rs-field=title]", "Somebody else"); await words("Somebody else").waitFor(); assert.deepEqual([(await look()).left, (await look()).top], [held.left, held.top]);
      const box = await page.locator(stage).boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 60, y - 40, { steps: 4 }); await page.mouse.up(); const moved = await isNear("dragged"); assert.ok(moved.left > held.left && moved.top > held.top, "the page follows the mouse");
      await page.keyboard.down("Control"); for (let n = 0; n < 12; n++) await page.mouse.wheel(0, 60); await page.keyboard.up("Control"); await page.waitForTimeout(150); await isWhole("Ctrl and the wheel"); await page.keyboard.down("Control"); await page.mouse.wheel(0, -60); await page.keyboard.up("Control"); await page.waitForTimeout(150); await isNear("Ctrl and the wheel"); await press(button); await page.mouse.move(x, y); await page.keyboard.down("Control"); for (let n = 0; n < 20; n++) await page.mouse.wheel(0, -3); await page.keyboard.up("Control"); await page.waitForTimeout(150); await isNear("many small steps of a touchpad"); await press(button); await isWhole("again");
    } else {
      // Two fingers set any size, and a closed pair is the whole page again.
      const cdp = await context.newCDPSession(page), box = await page.locator(stage).boundingBox(), y = box.y + box.height * .4, x = box.x + box.width / 2, fingers = (type, apart) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x - apart / 2, y, id: 1 }, { x: x + apart / 2, y, id: 2 }] });
      const pinch = async (from, to) => { await fingers("touchStart", from); for (let n = 1; n <= 5; n++) await fingers("touchMove", from + (to - from) * n / 5); await fingers("touchEnd"); await page.waitForTimeout(80); };
      await pinch(80, 160); const now = await isNear("two fingers"); assert.ok(Math.abs(now.times - 2) < .1, `twice as far apart, twice as large: ${now.times}`); await pinch(200, 60); await isWhole("two fingers together");
      // Another part of the tool, and the page is whole when one comes back.
      if (narrow) { await press(button); await press(`#${id} [data-${part}-way=write]`); await press(`#${id} [data-${part}-way=see]`); await isWhole("come back to"); } if (german) assert.equal((await page.textContent(button)).trim(), "Näher");
    }
    await press(button); await page.evaluate(id => document.getElementById(id).close(), id); await page.waitForTimeout(100); await page.evaluate(id => document.getElementById(`nav-${id}`).click(), id); await page.waitForSelector(`#${id}[open]`); assert.equal((await look()).near, false, "opened again it is whole"); await page.evaluate(id => document.getElementById(id).close(), id);
  }
  assert.deepEqual(errors, []); await context.close();
}
try { await Promise.all(SIZES.map(proof)); console.log(`A finished page up close: passes, pictures in ${app.out}`); } finally { await app.close(); }
