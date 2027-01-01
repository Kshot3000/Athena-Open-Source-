/**
 * WHEEL-1: what is on the wheel, who was already picked, and where it stops.
 * The pick is drawn first, from the device's secure random numbers, and the
 * turn is then worked out to end there: a wide or a narrow slice, a long or a
 * short spin, nothing changes the chances. Nothing here draws.
 */
import { randomBelow } from "./chance.mjs";

export const WHEEL_KEY = "athena.wheel.v1", MOST = 60, LONGEST = 60, TURNS = 5;

/** One entry as it is shown: no spaces around it, a capital in front. */
export const cleanEntry = text => { const said = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, LONGEST).trim(); return said && said[0].toLocaleUpperCase() + said.slice(1); };
/** What was written in the field: one to a line, or one line with commas. */
export function entriesOf(text) {
  const rows = String(text ?? "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  // BY-HAND-1: a pasted list leaves its dots and its numbers behind, "1. Anna" is Anna. Numbers alone stay what they are.
  const numbered = rows.length > 1 && rows.every((line, at) => new RegExp(`^${at + 1}[.)] ?\\S`).test(line)), lines = rows.map(line => (numbered ? line.replace(/^\d{1,2}[.)] ?/, "") : line.replace(/^(?:[-*•–] ?(?=\D)|[☐☑✓]\s*)/u, "")).trim()).filter(Boolean);
  return (lines.length === 1 ? lines[0].split(/[,;]/) : lines).map(cleanEntry).filter(Boolean);
}
/** The entries still on the wheel: each one picked takes one of its name away. */
export function stillOn(items, gone) {
  const taken = [...gone]; return items.filter(item => { const at = taken.indexOf(item); if (at < 0) return true; taken.splice(at, 1); return false; });
}

const part = value => (value % 360 + 360) % 360;
/** Which slice is at the pointer, on the right, after a turn of so many degrees. */
export const sliceAt = (turned, count) => Math.min(count - 1, Math.floor(part(-turned) / (360 / count)));
/** Where a turn ends so that slice `at` is at the pointer. `spot`, 0 to 1, is the place inside the slice. */
export const turnTo = (from, at, count, spot = .5, turns = TURNS) => from + turns * 360 + part(-(at + .12 + .76 * spot) * 360 / count - from);
/** Fast at first and then slower and slower. @param t 0 to 1 */
export const eased = t => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3.4;

const list = kept => (Array.isArray(kept) ? kept : []).filter(item => typeof item === "string").map(cleanEntry).filter(Boolean).slice(0, MOST);
/** Only somebody who is on the wheel can have been picked from it. */
const fits = (items, gone) => { const free = [...items]; return gone.filter(item => { const at = free.indexOf(item); if (at < 0) return false; free.splice(at, 1); return true; }); };
const readWheel = kept => { const items = list(kept?.items); return { items, gone: fits(items, list(kept?.gone)) }; };

/** @param storage where the wheel is kept  @param below(n) a random whole number under n */
export function createWheel({ storage = null, below = randomBelow } = {}) {
  let wheel = { items: [], gone: [] }, before = null, taking = false;
  try { const kept = JSON.parse(storage?.getItem(WHEEL_KEY) ?? "null"); wheel = readWheel(kept); taking = kept?.taking === true; const old = readWheel(kept?.before); before = old.items.length ? old : null; } catch { /* A broken store is an empty wheel. */ }
  const keep = () => { try { storage?.setItem(WHEEL_KEY, JSON.stringify({ ...wheel, taking, ...(before ? { before } : {}) })); } catch { /* It lasts until Athena closes. */ } };
  return {
    get items() { return wheel.items; }, get gone() { return wheel.gone; }, get left() { return stillOn(wheel.items, wheel.gone); },
    get taking() { return taking; }, set taking(on) { taking = on === true; if (!taking) wheel.gone = []; keep(); },
    get hasBefore() { return !!before; },
    /** Written in the field: the same wheel with other entries. */
    edit(items) { const all = list(items); wheel = { items: all, gone: fits(all, wheel.gone) }; keep(); return all.length; },
    /** Another wheel. The one before is set aside and can come back. */
    put(items) { const all = list(items); if (wheel.items.length && wheel.items.join("\n") !== all.join("\n")) before = wheel; wheel = { items: all, gone: [] }; keep(); return all.length; },
    swap() { if (!before) return false; [wheel, before] = [before, wheel.items.length ? wheel : null]; keep(); return true; },
    back() { wheel.gone = []; keep(); },
    mix() { const all = [...wheel.items]; for (let at = all.length - 1; at > 0; at--) { const other = below(at + 1); [all[at], all[other]] = [all[other], all[at]]; } wheel.items = all; keep(); },
    /** Draws one of those still on it. @returns {{ at, name, spot }} or null */
    draw() { const left = stillOn(wheel.items, wheel.gone); if (!left.length) return null; const at = below(left.length); return { at, name: left[at], spot: below(1000) / 999 }; },
    /** The wheel stopped: the one it stopped at goes, where that was wanted. */
    stopped(name) { if (taking && stillOn(wheel.items, wheel.gone).includes(name)) { wheel.gone.push(name); keep(); } },
    forget() { wheel = { items: [], gone: [] }; before = null; taking = false; try { storage?.removeItem(WHEEL_KEY); } catch { /* Nothing was kept. */ } },
  };
}
