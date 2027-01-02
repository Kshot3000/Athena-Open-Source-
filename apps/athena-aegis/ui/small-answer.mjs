// SMALL-CARD-1: the small answers of a day. What the owner once told her, whose
// birthday comes next, a joke with its last line in gold, a fact with the thing
// it is about, and the timers that are running. The words are hers, letter for
// letter; what fits no form stays a sentence.
import { RegExp } from "./kept-pattern.mjs";
import { FACTS, JOKES } from "./jokes.mjs";
const part = (kind, text) => ({ kind, text }), DATE = "\\p{Lu}\\p{L}+day, \\p{Lu}\\p{L}+ \\d{1,2}", SOON = "in \\d+ days?|tomorrow|today", MANY = /^\d+ (timers|alarms) are (?:running|set):$/u, LEFT = /^(.+)(, )(.+ left(?: \(paused\))?)$/u, DUE = /^(.+?)(: )(.+)$/u;
const TOLD = /^([^.\n]{2,120})(\. )(You told me that [^.\n]{4,60}\.)$/u, NEXT = new RegExp(`^(.{1,60}?)(, )(${DATE})(, )(${SOON})(\\.)(?:( )(After that comes .{1,60}?, ${DATE}, (?:${SOON})\\.))?$`, "u");
/** BORN-DAY-1: one birthday or anniversary she was told: the day itself, today, or how long it is. A year may follow: "That makes 40." */
const OWN = "(.{3,60} (?:birthday|anniversary))", MONTH_DAY = "(\\p{Lu}\\p{L}+) (\\d{1,2})", TURNS = "(?:( )(That makes .{1,20}\\.))?$";
const BORN = new RegExp(`^${OWN}( is )(${MONTH_DAY})(\\. )(The next one is [^.]{5,50}\\.)${TURNS}`, "u"), BORN_NOW = new RegExp(`^${OWN}( is )(today)(, )(\\p{Lu}\\p{L}+day, ${MONTH_DAY}\\.)${TURNS}`, "u"), BORN_LEFT = new RegExp(`^(\\d+ days?(?:, about \\d+ weeks?)?)(\\. )(${OWN} is \\p{Lu}\\p{L}+day, ${MONTH_DAY}(?:, \\d{4})?\\.)${TURNS}`, "u");
function readBorn(text) {
  const shown = (leaf, ...parts) => ({ look: "day", leaf: [leaf[0].slice(0, 3), leaf[1]], parts: parts.filter(([, text]) => text).map(([kind, text]) => part(kind, text)) });
  let m = BORN.exec(text); if (m) return shown([m[4], m[5]], ["lead", m[1]], ["mark", m[2]], ["most", m[3]], ["mark", m[6]], ["rest", m[7]], ["mark", m[8]], ["note", m[9]]);
  m = BORN_NOW.exec(text); if (m) return shown([m[6], m[7]], ["lead", m[1]], ["mark", m[2]], ["most", m[3]], ["mark", m[4]], ["rest", m[5]], ["mark", m[8]], ["note", m[9]]);
  m = BORN_LEFT.exec(text); return m && shown([m[5], m[6]], ["most", m[1]], ["mark", m[2]], ["rest", m[3]], ["mark", m[7]], ["note", m[8]]);
}
/** What a fact is about, as a picture that is there. */
const ABOUT = [["toys/octopus", /octopus/], ["worlds/venus", /venus/i], ["toys/banana", /banana/i], ["toys/owl", /owl/], ["toys/sun", /sun/i], ["toys/whale", /whale/], ["toys/fish", /shark/i], ["toys/skyscraper", /tower/i], ["toys/bee", /honey/i], ["signs/solitaire", /deck of cards/], ["toys/moon", /moon/i]];
/**
 * One paragraph as { look, thing?, parts }, or null. Joined, the parts are the sentence again.
 * @param {string} text her words  @param {string} source "memory", or "" for a joke and a fact
 */
export function readSmall(text, source) {
  if (source === "memory") {
    let found = NEXT.exec(text);
    if (found) { const [, name, comma, date, more, soon, dot, gap = "", after = ""] = found; return { look: "birthday", parts: [part("lead", name), part("mark", comma), part("most", date), part("mark", more), part("rest", soon), part("mark", dot + gap), part("note", after)].filter(({ text }) => text) }; }
    found = readBorn(text); if (found) return found;
    found = TOLD.exec(text); return found && { look: "told", parts: [part("most", found[1]), part("mark", found[2]), part("rest", found[3])] };
  }
  if (source) return null;
  if (JOKES.includes(text)) { const cut = /^(.+?[.?])( )(.+)$/su.exec(text); return { look: "joke", parts: cut ? [part("lead", cut[1]), part("mark", cut[2]), part("most", cut[3])] : [part("most", text)] }; }
  return FACTS.includes(text) ? { look: "fact", thing: ABOUT.find(([, form]) => form.test(text))?.[0] ?? "house/lit", parts: [part("rest", text)] } : null;
}
/** Every picture named here, for the test that looks whether each is there. */
export const smallThings = () => [...ABOUT.map(([thing]) => thing), "house/lit", "plan/cake", "plan/party", "clock/timer", "house/alarm"];
/**
 * @param {Element} node her answer as it was drawn  @param {string} source
 * @param {{ asked?: () => { text: string } | null, told: (words: string) => string, show: (row: Element, words: string, thing: string) => unknown, timer?: (words: string) => string, say?: (text: string) => string }} by what was asked, and the pictures
 * @returns {boolean} whether it looks different now
 */
export function dressSmall(node, source, { asked = () => null, told, show, timer = () => "", say = text => text }) {
  const [first, list, more] = node.children ?? [], document = node.ownerDocument; if (first?.tagName !== "P" || first.children.length || more) return false; const text = first.textContent; if (say(text) !== text) return false;
  const make = ({ kind, text }, own) => { const made = document.createElement("span"); made.className = kind === "mark" ? "money-mark" : `${own}-${kind}`; made.textContent = text; made.translate = false; return made; };
  if (list) {
    const kind = source === "reminder" && list.tagName === "UL" && MANY.exec(text)?.[1]; if (!kind) return false;
    const rows = [...list.children].map(row => row.children.length ? null : (kind === "timers" ? LEFT : DUE).exec(row.textContent)); if (!rows.every(Boolean)) return false;
    first.classList.add("things-lead"); list.classList.add("money-list");
    for (const [at, row] of [...list.children].entries()) { const [, one, join, two] = rows[at], name = kind === "timers" ? one : two; row.classList.add("money-row"); row.replaceChildren(make(part("name", one), "money"), make(part("mark", join)), make(part("price", two), "money")); show(row, name, timer(name) || `./assets/${kind === "timers" ? "clock/timer" : "house/alarm"}.webp`); }
    return true;
  }
  const read = readSmall(text, source); if (!read) return false; const ask = read.look === "told" ? `${asked()?.text ?? ""} ${text}` : "";
  const thing = { joke: "./assets/plan/party.webp", birthday: "./assets/plan/cake.webp", day: "./assets/plan/cake.webp" }[read.look] ?? (read.thing ? `./assets/${read.thing}.webp` : /\bpark(?:ed)?\b|\bcar\b/i.test(ask) ? "./assets/plan/car.webp" : told(ask));
  first.classList.add("figure-card", "small-card"); first.dataset.small = read.look; first.style.setProperty("--thing", `url("${thing}")`); first.toggleAttribute("data-long", (read.parts.find(({ kind }) => kind === "most")?.text.length ?? 0) > 24);
  first.replaceChildren(...read.parts.map(each => make(each, each.kind === "note" ? "set" : "figure"))); if (read.parts.some(({ kind }) => kind === "note")) first.classList.add("set-card");
  if (read.leaf) { const leaf = document.createElement("span"); leaf.className = "exact-leaf"; leaf.setAttribute("aria-hidden", "true"); [leaf.dataset.month, leaf.dataset.day] = read.leaf; first.prepend(leaf); }
  return true;
}
