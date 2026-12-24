// CHAT-ORB-1, in a browser: beside her words in a chat stands the orb, on a PC
// and on a phone, and nowhere in the chat her face.
// node tests/chat-orb-browser.mjs <folder for pictures>
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const app = await launch(process.argv[2] ?? "/tmp/chat-orb", { answer: () => "A drop of oil on each hinge pin usually does it. Open and close the door a few times so it works its way in." });
for (const [name, size] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
  const { page, say, shot, errors, context } = await app.open({ ...size, reducedMotion: "reduce" }, { storage: { "athena.tour": "done" } });
  await page.waitForTimeout(1500);
  await say("How do I fix a squeaky door?");
  await page.waitForSelector(".message-athena:not(.message-pending)");
  await page.waitForTimeout(800);
  const seen = await page.evaluate(() => {
    const look = selector => getComputedStyle(document.querySelector(selector), "::before");
    const hers = look(".message-athena .message-heading"), mine = look(".message-user .message-heading");
    const pictures = [...document.querySelectorAll("#messages *")].flatMap(node => [undefined, "::before", "::after"].map(part => getComputedStyle(node, part)))
      .filter(style => style.display !== "none").map(style => style.backgroundImage);
    return { orb: hers.backgroundImage, wide: parseFloat(hers.width), high: parseFloat(hers.height), mine: mine.content, face: pictures.some(url => url.includes("face")) };
  });
  assert.match(seen.orb, /orb-small\.webp/, name);
  assert.ok(seen.wide >= 28 && seen.wide === seen.high, `${name}: the orb is round (${seen.wide} x ${seen.high})`);
  assert.equal(seen.mine, "none", `${name}: no picture beside the owner's words`);
  assert.equal(seen.face, false, `${name}: no face in the chat`);
  await shot(name);
  assert.deepEqual(errors, []);
  await context.close();
}
await app.close();
console.log("chat-orb: the orb stands beside her words on a PC and a phone");
