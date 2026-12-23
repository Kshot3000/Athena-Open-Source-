// LIVE-CLOUDS-1: works out the clouds beside the page, so the globe stays smooth.
import { cloudCover } from "./world-clouds.mjs";

addEventListener("message", async ({ data: { answer, small } }) => {
  try { const cover = await cloudCover(answer, small); postMessage(cover, { transfer: [cover.data.buffer] }); }
  catch (error) { postMessage({ error: String(error?.message ?? error) }); }
});
