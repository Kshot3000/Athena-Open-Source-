// VIEW-ROOM-1, for the browser proofs: on a phone the card of a picture view and its buttons do not cover each other.
import assert from "node:assert/strict";

/** The card ends above the first row of buttons, and is tall enough to read. */
export async function roomBelow(page, id, least = 120) {
  await page.waitForTimeout(150);
  const { card, foot } = await page.evaluate(id => { const view = document.getElementById(id), card = [...view.querySelectorAll(":scope > :is(.pulse-side,.pulse-info)")].find(node => node.checkVisibility()).getBoundingClientRect(); return { card: { top: card.top, bottom: card.bottom }, foot: view.querySelector(":scope > .pulse-foot").getBoundingClientRect().top }; }, id);
  assert.ok(card.bottom <= foot, `${id}: the card ends at ${card.bottom}, the buttons begin at ${foot}`);
  assert.ok(card.bottom - card.top >= least, `${id}: the card is ${card.bottom - card.top} high`);
}
