/**
 * REST-KEEPS-1: search patterns that are put together while a question is read.
 *
 * `new RegExp(...)` in a function is cheap only as long as the browser still
 * remembers the same pattern. It forgets after a minute or two (at its third big
 * tidying up), and then builds all of them again while the owner waits: the first
 * question after a rest stood still for a second on a slow phone. Kept here, a
 * pattern is built once. For patterns made of the app's own words; one made of
 * what somebody typed belongs in `new RegExp`.
 */
const MOST = 3000, held = new Map(); let noted = null;

/** The same pattern for the same words. @param {string} source @param {string} [flags] @returns {RegExp} */
export function kept(source, flags = "") {
  // These remember where they stopped, so nobody may share them.
  if (/[gy]/.test(flags)) return new RegExp(source, flags);
  const name = `${flags}/${source}`; let made = held.get(name);
  if (!made) { if (held.size >= MOST) held.clear(); held.set(name, made = new RegExp(source, flags)); }
  return made;
}

/** The same for patterns with a g, which remember where they stopped: only for replace, replaceAll, match and matchAll,
 *  which begin at the start each time. Never call exec or test on one. @param {string} source @param {string} flags */
export function keptAll(source, flags) {
  const name = `${flags}/${source}`; let made = held.get(name);
  if (!made) { if (held.size >= MOST) held.clear(); held.set(name, made = new RegExp(source, flags)); }
  return made;
}

/**
 * The same, for a long pattern: it is only built once `cue`, a short look for a
 * word none of its sentences does without, finds something (CUE-FIRST-1).
 */
export function keptFor(cue, source, flags = "i") {
  noted?.push([cue, new RegExp(source, flags)]);
  return { exec: text => cue.test(text) ? kept(source, flags).exec(text) : null };
}
/** For tests/cue-first.test.mjs: every pair of cue and pattern used from now on goes into this list. */
export const noteCues = list => { noted = list; };
