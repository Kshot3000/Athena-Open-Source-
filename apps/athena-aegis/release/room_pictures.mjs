// ROOM-FACES-1: the pictures on the first page of Room planner, one for each kind of room,
// drawn by the room's own scene, furnished as the page furnishes it. Run again when a kind
// of room, its furniture or the scene changes:
//   NODE_PATH=$(npm root -g) node release/room_pictures.mjs <new folder>     then pack them:
//   python3 -c "import glob,os
//   from PIL import Image
//   for p in glob.glob('<new folder>/*.png'): i=Image.open(p); i=i.crop(i.getbbox()); i.thumbnail((400,330),Image.LANCZOS); i.save('ui/assets/rooms/'+os.path.basename(p)[:-4]+'.webp',quality=84,method=6)"
import { resolve } from "node:path";
import { launch } from "../tests/view-harness.mjs";
import { KINDS } from "../ui/roomplan-logic.mjs";

const folder = resolve(process.argv[2] ?? "room-pictures"), app = await launch(folder), { page, errors } = await app.open({ viewport: { width: 1080, height: 980 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
await page.evaluate(async () => {
  const S = await import("/roomplan-scene.mjs"), canvas = document.createElement("canvas"); canvas.id = "card"; canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:99999"; document.body.append(canvas);
  globalThis.card = await S.createRoomScene(canvas, { clear: true, motion: () => false }); card.start();
});
await page.addStyleTag({ content: "html, body { background: none !important } body > :not(#card) { visibility: hidden !important }" });
for (const kind of Object.keys(KINDS)) {
  await page.evaluate(async kind => { const L = await import("/roomplan-logic.mjs"), room = L.newRoom(kind); if (kind !== "empty") L.furnish(room); card.show(room); card.look("room"); }, kind);
  await page.waitForTimeout(3500); await page.locator("#card").screenshot({ path: resolve(folder, `${kind}.png`), omitBackground: true }); console.log(kind);
}
await app.close(); if (errors.length) throw new Error(errors.join("\n"));
process.exit();
