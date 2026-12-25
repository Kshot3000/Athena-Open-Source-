/**
 * JIGSAW-1: one puzzle and where its pieces are, with no drawing. A piece is in
 * the tray, on the table, or home. On the table it is `x` and `y` away from its
 * home, so two pieces fit together exactly when they are equally far from home,
 * and pieces that hang together share a group.
 */
import { COUNTS, LONGEST, atRim, besides, chance, gridFor, shuffled } from "./jigsaw-logic.mjs";

export const JIGSAW_KEY = "athena.jigsaw.v1", JIGSAW_PHOTO_KEY = "athena.jigsaw.photo.v1";
const TRAY = "tray", TABLE = "table", HOME = "home", round = number => Math.round(number * 1e4) / 1e4;
const isIndex = (value, below) => Number.isInteger(value) && value >= 0 && value < below;

/** A puzzle as it was kept, or null when it is none. */
function revive(kept) {
  try {
    const { picture, cols, rows, tall, seed, tray, table, hints = 0 } = kept, count = cols * rows;
    if (typeof picture !== "string" || !COUNTS.includes(count) || !isIndex(cols, 151) || !(tall >= 1 / LONGEST - .01 && tall <= LONGEST + .01) || !isIndex(seed, 2 ** 32) || !Array.isArray(tray) || !Array.isArray(table)) return null;
    const pieces = Array.from({ length: count }, (_, id) => ({ id, where: HOME, x: 0, y: 0, group: id })), seen = new Set();
    for (const id of tray) { if (!isIndex(id, count) || seen.has(id)) return null; seen.add(id); pieces[id].where = TRAY; }
    for (const [id, x, y, group] of table) { if (!isIndex(id, count) || seen.has(id) || ![x, y].every(Number.isFinite) || !isIndex(group, count)) return null; seen.add(id); Object.assign(pieces[id], { where: TABLE, x, y, group }); }
    return { picture, cols, rows, tall, seed, pieces, tray: [...tray], hints: isIndex(hints, 1e6) ? hints : 0 };
  } catch { return null; }
}

/** @param storage where the open puzzle is kept  @param random for a new cut */
export function createJigsaw({ storage = null, random = Math.random } = {}) {
  let game = null, photo = "", won = 0, kept = true;
  try { const value = JSON.parse(storage?.getItem(JIGSAW_KEY) ?? "null"); won = isIndex(value?.won, 1e9) ? value.won : 0; game = revive(value?.games?.[0]); } catch { /* starts anew */ }
  if (game?.picture === "own") { try { photo = JSON.parse(storage?.getItem(JIGSAW_PHOTO_KEY) ?? "null")?.src ?? ""; } catch { photo = ""; } if (!/^data:image\/(?:jpeg|png|webp);base64,/.test(photo)) { game = null; photo = ""; } }

  const done = () => !!game && game.pieces.every(({ where }) => where === HOME);
  function save() {
    try {
      const { picture, cols, rows, tall, seed, tray, hints, pieces } = game ?? {}, open = game && !done();
      if (!open) storage?.removeItem(JIGSAW_PHOTO_KEY);
      storage?.setItem(JIGSAW_KEY, JSON.stringify({ v: 1, won, games: open ? [{ picture, cols, rows, tall, seed, hints, tray, table: pieces.filter(({ where }) => where === TABLE).map(({ id, x, y, group }) => [id, round(x), round(y), group]) }] : [] }));
      return true;
    } catch { return false; }
  }
  const held = group => game.pieces.filter(piece => piece.where === TABLE && piece.group === group);
  const near = id => besides(id, game.cols, game.rows).map(other => game.pieces[other]);
  function settle(pieces) { for (const piece of pieces) Object.assign(piece, { where: HOME, x: 0, y: 0, group: piece.id }); if (done()) { won += 1; photo = ""; } }

  return {
    get game() { return game; }, get done() { return done(); }, get won() { return won; }, get photo() { return photo; },
    /** False when this device had no room for the puzzle: it can be played, but is gone after closing. */
    get kept() { return kept; },
    get left() { return game ? game.pieces.filter(({ where }) => where !== HOME).length : 0; },
    get begun() { return !!game && !done() && game.pieces.some(({ where }) => where !== TRAY); },
    /** @param src the owner's photo as a data address, when `picture` is "own" */
    start({ picture, count, tall, src = "" }) {
      const seed = Math.floor(random() * 2 ** 32), { cols, rows } = gridFor(count, tall), ids = Array.from({ length: count }, (_, id) => id);
      game = { picture, cols, rows, tall, seed, hints: 0, tray: shuffled(ids, chance(seed ^ 0x5bd1e995)), pieces: ids.map(id => ({ id, where: TRAY, x: 0, y: 0, group: id })) }; photo = src; kept = true;
      try { if (picture === "own") storage?.setItem(JIGSAW_PHOTO_KEY, JSON.stringify({ src })); else storage?.removeItem(JIGSAW_PHOTO_KEY); } catch { kept = false; }
      if (kept) kept = save(); if (!kept) { try { storage?.removeItem(JIGSAW_PHOTO_KEY); storage?.setItem(JIGSAW_KEY, JSON.stringify({ v: 1, won, games: [] })); } catch { /* nothing is kept */ } }
    },
    save() { if (kept) kept = save(); return kept; },
    held,
    /** Out of the tray, this far from home. */
    take(id, x, y) { const piece = game.pieces[id]; if (piece.where !== TRAY) return null; game.tray.splice(game.tray.indexOf(id), 1); Object.assign(piece, { where: TABLE, x, y, group: id }); return id; },
    /** Back into the tray, before the piece that is `at` there now. Only a piece alone. */
    putBack(id, at = game.tray.length) { const piece = game.pieces[id]; if (piece.where !== TABLE || held(piece.group).length > 1) return false; Object.assign(piece, { where: TRAY, x: 0, y: 0, group: id }); game.tray.splice(Math.max(0, Math.min(game.tray.length, at)), 0, id); return true; },
    move(group, right, down) { for (const piece of held(group)) { piece.x += right; piece.y += down; } },
    /** Let go of: home when it is near enough to home, joined to what it fits, or null. */
    drop(group, reach) {
      const mine = held(group); if (!mine.length) return null; const [{ x, y }] = mine;
      if (Math.hypot(x, y) <= reach) { settle(mine); return HOME; }
      let joined = null;
      for (const piece of mine) for (const other of near(piece.id)) {
        if (other.where !== TABLE || other.group === piece.group || Math.hypot(other.x - x, other.y - y) > reach) continue;
        for (const more of held(other.group)) Object.assign(more, { x, y, group: piece.group }); joined = "joined";
      }
      return joined;
    },
    /** A piece worth playing next: one that touches what lies at home, else a corner, else the rim. */
    next() {
      const loose = game.pieces.filter(({ where }) => where !== HOME); if (!loose.length) return null;
      const worth = ({ id }) => near(id).filter(({ where }) => where === HOME).length * 4 + (4 - near(id).length) * 3; return loose.reduce((best, piece) => worth(piece) > worth(best) ? piece : best).id;
    },
    /** A hint that is played: the piece, and all that hangs on it, goes home. */
    solve(id) { const piece = game.pieces[id]; if (piece.where === HOME) return []; if (piece.where === TRAY) this.take(id, 0, 0); const mine = held(piece.group); game.hints += 1; settle(mine); return mine.map(one => one.id); },
    /** The open puzzle goes, what was finished still counts. */
    abandon() { game = null; photo = ""; save(); },
    isRim: id => atRim(id, game.cols, game.rows),
    forget() { game = null; photo = ""; won = 0; for (const key of [JIGSAW_KEY, JIGSAW_PHOTO_KEY]) storage?.removeItem(key); },
  };
}
