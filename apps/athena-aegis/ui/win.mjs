/** WIN-3D-1: what a won game does. Leaves, ribbons and stars burst from the prize and rain down once (assets/win, release/abilities/pieces.py). */
const THINGS = ["leaf", "star", "blue", "leaf", "coral", "star"], STEPS = 9;

/** The way of one piece, in parts of the page: up and out, then down, slower than a stone because it is light. */
export function pathOf(k, { x, y, wide, high }) {
  const turn = k * 2.399, out = Math.cos(turn) * (.10 + (k * 29 % 17) / 17 * .46) * Math.max(wide, 520), up = (.34 + (k * 13 % 11) / 11 * .44) * Math.min(y, high * .62), spin = (k % 2 ? 1 : -1) * (160 + k * 53 % 340);
  return Array.from({ length: STEPS + 1 }, (_, at) => { const t = at / STEPS, sway = Math.sin(t * 7 + k) * 16 * t; return { x: x + out * (1 - (1 - t) ** 2.2) + sway, y: y - up * 4 * t * (1 - t) * 1.1 + (high - y + 60) * t ** 2.1, turn: spin * t, size: Math.min(1, .25 + t * 4) }; });
}

/** @param root the open page  @param from what it bursts from */
export function winRain(root, from, { many = 46 } = {}) {
  root.querySelector(":scope > .win-rain")?.remove(); const rain = root.ownerDocument.createElement("div"); if (!from || !rain.animate || globalThis.matchMedia?.("(prefers-reduced-motion:reduce)").matches) return null;
  const page = root.getBoundingClientRect(), box = from.getBoundingClientRect(), room = { x: box.left + box.width / 2 - page.left, y: box.top + box.height / 2 - page.top, wide: page.width, high: page.height }; if (!box.width) return null;
  rain.className = "win-rain"; rain.setAttribute("aria-hidden", "true"); root.append(rain);
  const flights = Array.from({ length: many }, (_, k) => {
    const piece = root.ownerDocument.createElement("img"); piece.alt = ""; piece.src = `./assets/win/${THINGS[k % THINGS.length]}.webp`; piece.style.setProperty("--big", String(.7 + k * 7 % 10 / 14)); rain.append(piece);
    return piece.animate(pathOf(k, room).map(({ x, y, turn, size }, at) => ({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${turn.toFixed(0)}deg) scale(${size.toFixed(2)})`, opacity: at ? at === STEPS ? 0 : 1 : 0 })), { duration: 2600 + k * 37 % 1100, delay: k * 9, fill: "both" }).finished;
  });
  const gone = Promise.allSettled(flights).then(() => rain.remove()); root.addEventListener("close", () => rain.remove(), { once: true }); return gone;
}
