// CARD-LIGHT-1: a card with a picture answers the pointer. A soft light lies
// where the pointer is, its edge shines there, and the picture moves a little
// against it, as if it stood behind glass. Only the card under the pointer is
// touched, only while it moves, so a page at rest costs nothing.
// The look is in olympus.css; `may` says whether things may move at all.

/** Where the pointer is on a card, and how far its picture steps aside: -1 to 1 each way. */
export function lightOn({ left, top, width, height }, x, y) {
  const across = Math.max(0, Math.min(1, (x - left) / (width || 1))), down = Math.max(0, Math.min(1, (y - top) / (height || 1)));
  return { x: `${(across * 100).toFixed(1)}%`, y: `${(down * 100).toFixed(1)}%`, aside: (1 - across * 2).toFixed(3), up: (1 - down * 2).toFixed(3) };
}

/** The whole card, with the words to try under it. */
const cardAt = node => node.closest?.(".ability-box,.oly-first") ?? node.closest?.(".ability-tall") ?? null;

export function lightCards(root, { may = () => true, frame = requestAnimationFrame } = {}) {
  let card = null, at = null, waiting = false;
  const leave = () => { card?.removeAttribute("data-lit"); card = null; };
  const show = () => {
    waiting = false;
    if (!card?.isConnected || !at) return;
    const light = lightOn(card.getBoundingClientRect(), at.x, at.y);
    card.style.setProperty("--light-x", light.x); card.style.setProperty("--light-y", light.y);
    card.style.setProperty("--aside", light.aside); card.style.setProperty("--up", light.up);
    if (card.dataset.lit !== "true") card.dataset.lit = "true";
  };
  root.addEventListener("pointermove", event => {
    // A finger covers what it touches: this is for a mouse or a pen.
    const next = event.pointerType === "touch" || !may() ? null : cardAt(event.target);
    if (next !== card) { leave(); card = next; }
    if (!card) return;
    at = { x: event.clientX, y: event.clientY };
    if (!waiting) { waiting = true; frame(show); }
  }, { passive: true });
  root.addEventListener("pointerleave", leave);
  return { leave };
}
