// SMOOTH-1: a closed view gives its graphics memory back.
//
// Each 3D view kept its whole drawing in graphics memory after it was closed:
// about 100 to 220 MB each on a full HD screen. The model needs that memory,
// and a browser also drops the oldest of more than 16 drawings, which is
// Athena herself. So a view that stays closed is let go, and drawn again the
// next time it opens.

import { isLight } from "./light.mjs";

export const KEEP = 20000;          // milliseconds closed before it is let go
/** A phone needs the memory for her next answer, so there it goes at once. */
export const restAfter = () => isLight() ? 400 : KEEP;
const resting = new WeakMap();      // canvas → its way back

/** Free everything the canvas holds on the graphics chip. */
export function letGo(canvas) {
  const gl = canvas.getContext("webgl2"), way = gl && !gl.isContextLost() && gl.getExtension("WEBGL_lose_context");
  if (!way) return false;
  // Without this the browser would never give the canvas back.
  canvas.addEventListener("webglcontextlost", event => event.preventDefault(), { once: true });
  resting.set(canvas, new Promise(done => canvas.addEventListener("webglcontextlost", () => setTimeout(() => done(way)), { once: true })));
  way.loseContext();
  canvas.width = canvas.height = 1;
  return true;
}

/** Make a rested canvas ready to be drawn on again. */
export async function takeBack(canvas) {
  const rest = resting.get(canvas);
  if (!rest) return;
  resting.delete(canvas);
  const way = await rest, back = new Promise(done => canvas.addEventListener("webglcontextrestored", done, { once: true }));
  way.restoreContext();
  await back;
}

/** Once `root` has been closed for a while, `free` puts its drawing away and
 *  says whether there was one. */
export function restWhenClosed(root, canvas, free, { keep } = {}) {
  let timer = 0;
  root.addEventListener("close", () => {
    clearTimeout(timer);
    // Closed while it was still loading, there is nothing to free yet: look again.
    const rest = tries => { timer = setTimeout(() => { if (root.open) return; if (free()) letGo(canvas); else if (tries) rest(tries - 1); }, keep ?? restAfter()); };
    rest(8);
  });
}
