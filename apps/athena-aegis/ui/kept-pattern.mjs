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
import { neededWords } from "./pattern-words.mjs";

const MOST = 3000, held = new Map(); let noted = null;

/**
 * NEEDED-WORDS-1: a long pattern is only built for a text that has the words it
 * can't do without (pattern-words.mjs). A file that puts patterns together says
 * `import { RegExp } from "./kept-pattern.mjs"` and changes nothing else.
 */
const SHORT = 120, build = globalThis.RegExp.prototype.exec;
let heard = "", small = "", proof = null;
function lean(pattern) {
  if (pattern.source.length < SHORT) return pattern;
  proof?.made(pattern); let needs = null;
  // test, match, replace and search all ask exec, so this one look serves them all.
  return Object.defineProperty(pattern, "exec", { value(text) {
    const said = String(text); needs ??= neededWords(pattern.source, pattern.flags);
    if (said !== heard) { heard = said; small = said.toLowerCase(); }
    for (const words of needs) if (!words.some(word => small.includes(word))) { proof?.skipped(pattern, said); if (pattern.global || pattern.sticky) pattern.lastIndex = 0; return null; }
    return build.call(pattern, said);
  } });
}
function LeanPattern(source, flags) { return lean(new globalThis.RegExp(source, flags)); }
LeanPattern.prototype = globalThis.RegExp.prototype;
export { LeanPattern as RegExp };
/** For the tests. @param {{ made(pattern: RegExp): void, skipped(pattern: RegExp, text: string): void }|null} hears of every long pattern, and of every text one was not built for */
export const provePatterns = hears => { proof = hears; };

/** The same pattern for the same words. @param {string} source @param {string} [flags] @returns {RegExp} */
export function kept(source, flags = "") {
  // These remember where they stopped, so nobody may share them.
  if (/[gy]/.test(flags)) return new LeanPattern(source, flags);
  const name = `${flags}/${source}`; let made = held.get(name);
  if (!made) { if (held.size >= MOST) held.clear(); held.set(name, made = new LeanPattern(source, flags)); }
  return made;
}

/** The same for patterns with a g, which remember where they stopped: only for replace, replaceAll, match and matchAll,
 *  which begin at the start each time. Never call exec or test on one. @param {string} source @param {string} flags */
export function keptAll(source, flags) {
  const name = `${flags}/${source}`; let made = held.get(name);
  if (!made) { if (held.size >= MOST) held.clear(); held.set(name, made = new LeanPattern(source, flags)); }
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
