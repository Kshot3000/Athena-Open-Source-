// CARD-ARRIVE-1: an answer that has just come does not simply stand there. Its
// cards come up one after the other, what is pictured on them settles, rows
// follow in turn, bars and dials fill to where they are, and stars light one
// by one. Within a second everything stands still. Made with animations of
// its own (element.animate), so an answer looked at again later stays still.

const SHEETS = 6, ROWS = 12, OUT = "cubic-bezier(.2,.75,.25,1)", SPRING = "cubic-bezier(.3,1.45,.5,1)";
const ROW = ".money-row,.can-row,.game-row,.own-run,.letter-row,.live-item,.live-share,.time-line>li,.fact-rows>li,.pick-list>li";
/** What is moved, as [element, frames, options]: also what the test reads. */
export function movesOf(node) {
  // What the owner says rises from where it was written.
  if (node.parentElement?.closest(".message-user")) return [[node, { opacity: [0, 1], translate: ["0 26px", "0 0"], scale: [.94, 1] }, { duration: 340, delay: 0, easing: OUT }]];
  const moves = [], sheets = [...node.children].slice(0, SHEETS), from = new Map();
  for (const [nr, sheet] of sheets.entries()) { from.set(sheet, nr * 70); moves.push([sheet, { opacity: [0, 1], translate: ["0 14px", "0 0"] }, { duration: 360, delay: nr * 70, easing: OUT }]); }
  const after = (each, more) => { let up = each; while (up && up.parentElement !== node) up = up.parentElement; return (from.get(up) ?? SHEETS * 70) + more; };
  for (const card of node.querySelectorAll(".figure-card:not([data-throw])")) moves.push([card, { scale: [.55, 1], opacity: [0, 1] }, { duration: 560, delay: after(card, 60), easing: SPRING, pseudoElement: "::before" }]);
  for (const [nr, row] of [...node.querySelectorAll(ROW)].slice(0, ROWS).entries()) if (row.parentElement !== node) moves.push([row, { opacity: [0, 1], translate: ["-10px 0", "0 0"] }, { duration: 320, delay: after(row, 60 + nr * 45), easing: OUT }]);
  for (const each of node.querySelectorAll("[style*='--part']")) { const part = Number(each.style.getPropertyValue("--part")); if (part > 0) moves.push([each, { "--part": ["0", String(part)] }, { duration: 900, delay: after(each, 160), easing: OUT }]); }
  for (const row of node.querySelectorAll(".own-stars")) for (const [nr, star] of [...row.children].entries()) if (star.className) moves.push([star, { scale: [0, 1], opacity: [0, 1] }, { duration: 420, delay: after(row, 260 + nr * 75), easing: SPRING }]);
  return moves;
}
const since = new WeakMap(), LONG = 1700;
/**
 * @param {Element} node an answer as it was dressed  @param {object} of the message it belongs to: drawn anew while it
 * still arrives it goes on from there, and drawn anew later it stands still
 * @param {() => boolean} may whether things may move
 */
export function arrive(node, of, may) {
  const view = node.ownerDocument?.defaultView; if (!view?.requestAnimationFrame || !may()) return;
  const now = () => view.performance.now(), from = since.get(of) ?? now(); since.set(of, from); if (now() - from > LONG) return;
  // Before the next picture: by then the answer is in the page, and nobody has seen it at rest.
  view.requestAnimationFrame(() => { if (!node.isConnected) return; const gone = now() - from; for (const [each, frames, options] of movesOf(node)) { const moving = each.animate?.(frames, { ...options, fill: "backwards" }); if (moving && gone > 120) moving.currentTime = gone; } });
}
