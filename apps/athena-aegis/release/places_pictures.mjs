// The small pictures in the list of Real places, taken in the places themselves
// from where you first stand. Run again after a place is added:
//   NODE_PATH=$(npm root -g) node release/places_pictures.mjs <new folder>     then pack each PNG there as
//   ui/assets/places/<id>.webp, 240 x 180 (pillow: resize with LANCZOS, WEBP quality 82)
import { resolve } from "node:path";
import { launch } from "../tests/view-harness.mjs";
import { openAbility } from "../tests/open-ability.mjs";
import { PLACES } from "../ui/places-source.mjs";

const folder = resolve(process.argv[2] ?? "places-pictures"), app = await launch(folder), { page, errors } = await app.open({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
await openAbility(page, "nav-places"); await page.waitForTimeout(6000);
for (const { id } of PLACES) {
  await page.click(`#places [data-id="${id}"]`); await page.waitForFunction(() => !document.querySelector("#places").hasAttribute("data-busy"), null, { timeout: 60_000 }); await page.waitForTimeout(9000);
  // Everything that lies over the place steps aside for the picture.
  const aside = await page.addStyleTag({ content: '#places > :not([data-places=canvas]), body > :not(#places), .oly-side { visibility: hidden !important }' }); await page.waitForTimeout(400); await page.screenshot({ path: resolve(folder, `${id}.png`), clip: { x: 420, y: 200, width: 640, height: 480 } }); await aside.evaluate(node => node.remove());
}
await app.close(); if (errors.length) throw new Error(errors.join("\n"));
