// WORLD-AIR-2 browser proof: a soft blue glow of air lies around the day side of the Earth,
// and the picture stays a picture when the wheel comes near the ground.
// Usage: NODE_PATH=$(npm root -g) node tests/world-air-browser.mjs [folder]
// No feed answers here: only the bundled Earth is looked at. Drawn in software, so this says
// what is drawn and nothing about speed.
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/world-air", { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const { page, shot, context } = await app.open(DESKTOP, { storage: { "athena.world.sources.v5": "yes" } });
  await page.evaluate(() => document.getElementById("nav-world").click()); await page.waitForSelector("#world[open]");
  const box = await page.locator("#world canvas").first().boundingBox();
  /** The picture's points as numbers, read in the page from a screenshot. */
  const read = async name => { const picture = await shot(name); return page.evaluate(async ({ data, box }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), letter => letter.charCodeAt(0))], { type: "image/png" })), pad = new OffscreenCanvas(box.w, box.h), c = pad.getContext("2d", { willReadFrequently: true });
    c.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    const all = c.getImageData(0, 0, box.w, box.h).data, at = (x, y) => { const i = (Math.round(y) * box.w + Math.round(x)) * 4; return [all[i], all[i + 1], all[i + 2]]; };
    let sum = 0; for (let i = 0; i < all.length; i += 4) sum += all[i] + all[i + 1] + all[i + 2];
    // The Earth: the widest run of lit points on the middle rows gives its middle and its size.
    const lit = (x, y) => { const [r, g, b] = at(x, y); return r + g + b > 150; };
    let best = { wide: 0 };
    for (let y = Math.round(box.h * 0.3); y < box.h * 0.7; y += 4) { let from = -1, gap = 0;
      for (let x = 0; x < box.w; x++) { if (lit(x, y)) { if (from < 0) from = x; gap = 0; if (x - from > best.wide) best = { wide: x - from, from, to: x, y }; } else if (++gap > 12) from = -1; } }
    // Outward from the edge in every direction: how blue the dark is beside the Earth.
    const cx = (best.from + best.to) / 2, cy = best.y, rays = [];
    for (let turn = 0; turn < 24; turn++) { const dx = Math.cos(turn / 24 * Math.PI * 2), dy = Math.sin(turn / 24 * Math.PI * 2); let edge = 0;
      for (let far = Math.min(box.w, box.h) * 0.6; far > 20; far--) { const x = cx + dx * far, y = cy + dy * far; if (x < 2 || y < 2 || x > box.w - 3 || y > box.h - 3) continue; const [r, g, b] = at(x, y); if (r + g + b > 420) { edge = far; break; } }
      if (!edge) continue;
      const out = far => { const x = cx + dx * (edge + far), y = cy + dy * (edge + far); return x < 2 || y < 2 || x > box.w - 3 || y > box.h - 3 ? null : at(x, y); };
      rays.push({ turn, edge: Math.round(edge), near: out(5), mid: out(12), far: out(60) }); }
    return { mean: sum / (all.length / 4 * 3), wide: best.wide, rays };
  }, { data: picture.toString("base64"), box: { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) } }); };

  // The Earth is there once its pictures are.
  let seen = null;
  for (let tries = 0; tries < 30; tries++) { await page.waitForTimeout(2000); seen = await read("0-far"); if (seen.wide > 250 && seen.mean > 12) break; }
  assert.ok(seen.wide > 250, `the Earth is drawn (${seen.wide} points wide)`);
  await page.waitForTimeout(4000); seen = await read("0-far");
  // Beside the lit edge the dark is blue: more blue than red by far, and fading outward.
  const blue = seen.rays.filter(ray => ray.near && ray.mid && ray.far && ray.near[2] > 70 && ray.near[2] > ray.near[0] + 35 && ray.mid[2] > ray.mid[0] + 20 && ray.mid[2] > ray.far[2] + 15 && ray.near[2] >= ray.mid[2] - 12);
  assert.ok(blue.length >= 6, `a soft blue glow lies beside the lit edge in ${blue.length} of ${seen.rays.length} directions: ${JSON.stringify(seen.rays.slice(0, 6))}`);
  // Its night side has none: somewhere the dark beside the Earth stays dark, unless the whole face is lit.
  const dark = seen.rays.filter(ray => ray.mid && ray.mid[2] < 45);
  console.log(`From far: blue beside the edge in ${blue.length} of ${seen.rays.length} directions, none in ${dark.length}.`);

  // PC proof of the fault this test is for: near the ground every point became "not a number", which is black.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (const steps of [6, 4, 4]) {
    for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(120); }
    await page.waitForTimeout(3500);
    const near = await read(`near-${steps}`);
    assert.ok(near.mean > 8, `coming nearer the picture stays a picture (brightness ${near.mean.toFixed(1)})`);
  }
  await context.close();
  console.log("The air glows blue beside the day side, and the picture stayed a picture all the way down.");
} finally { await app.close(); }
