// WAY-CARD-1: two clocks side by side for two places, an arc from one city to
// the other with the miles on it, a drive, a loan with the share that is
// interest, and how much sleep and water are enough. The words are hers, letter
// for letter; what fits no form is left to the other cards.
import { RegExp } from "./kept-pattern.mjs";
import { worth } from "./money-answer.mjs";
import { handsOf } from "./set-answer.mjs";
const part = (kind, text) => ({ kind, text }), CASH = "[$€£]\\d[\\d,]*(?:\\.\\d{2})?", FAR = "about [\\d,.]+ (?:miles?|kilometers?|km)(?: \\([\\d,.]+ (?:miles?|kilometers?|km)\\))?", LONG = "\\d+ (?:hours?|minutes?)(?:(?: and)? \\d+ minutes?)?", CLOCK = "\\d{1,2}:\\d{2} [AP]M", PLACE = "[^.,:]{2,60}?";
const line = (form, look) => [new RegExp(`^${form}$`, "su"), look], five = ([, ...all]) => ["lead", "mark", "most", "mark", "rest"].map((kind, at) => part(kind, all[at] ?? "")).filter(({ text }) => text);
const FORMS = [
  line(`(${PLACE} (?:is|are))( )(${LONG}|\\d+ hours?(?: and a half)?)( )((?:behind|ahead of) ${PLACE}\\.)( )(Right now it is )(${CLOCK}) (on \\p{L}+)( )((?:in )?${PLACE})( and )(${CLOCK}) (on \\p{L}+)( )((?:in )?${PLACE})(\\.)`, found => ({
    kind: "clocks", parts: five(found), gap: found[6] + found[7], stop: found[17],
    cells: [[part("name", found[11]), found[8], found[9], found[10]], [part("name", found[16]), found[13], found[14], found[15]]].map(([name, time, day, gap]) => ({ hands: handsOf(time.toLowerCase()), parts: [part("most", time), part("mark", " "), part("rest", day), part("mark", gap), name] })), join: found[12],
  })),
  line(`(${PLACE} to ${PLACE} is)( )(${FAR})( )(in a straight line\\..*)`, found => ({ kind: "arc", parts: five(found), flies: /direct flight takes/.test(found[5]) })),
  line(`([\\d,.]+ (?:miles|kilometers|km) are about)( )(${LONG})( )(of driving .+)`, found => ({ kind: "plain", thing: "plan/car", parts: five(found) })),
  line(`()()(About ${CASH} a month)( )(for [^.]{3,40}\\. Over that time you pay about (${CASH}), of which (${CASH}) is interest\\..*)`, found => ({ kind: "bar", thing: "signs/bills", parts: five(found), share: Math.min(1, worth(found[7]) / (worth(found[6]) || 1)) })),
  line(`(With (?:that|your) pay a house for)( )(about ${CASH})( )(would fit: .+)`, found => ({ kind: "plain", thing: "signs/home", parts: five(found) })),
  line("(\\p{Lu}[^.:]{2,60}? need)( )(\\d+ to \\d+ hours)( )(in 24.+)", found => ({ kind: "plain", thing: "track/sleep", parts: five(found) })),
  line("()()(About \\d+ to \\d+ cups of plain water a day)( )(is enough .+)", found => ({ kind: "plain", thing: "track/water", parts: five(found) })),
];
/** Her first paragraph as { kind, parts, … } or null. */
export function readWay(text) { if (text.length > 480 || text.includes("\n")) return null; for (const [form, look] of FORMS) { const found = form.exec(text); if (found) return look(found); } return null; }
/** All of it in the order she says it, to compare it with the sentence. */
export const wholeWay = ({ parts, gap = "", cells = [], join = "", stop = "" }) => parts.map(({ text }) => text).join("") + gap + cells.map(({ parts }) => parts.map(({ text }) => text).join("")).join(join) + stop;
/**
 * @param {Element} first the paragraph it stands in  @param {{ say?: (text: string) => string }} by the owner's language
 * @returns {boolean} whether it is a card now
 */
export function dressWay(first, { say = text => text } = {}) {
  if (first?.tagName !== "P" || [...first.children].some(({ tagName }) => tagName !== "STRONG")) return false; const text = first.textContent, read = readWay(text); if (!read || say(text) !== text || wholeWay(read) !== text) return false;
  const document = first.ownerDocument, make = (name, words = "") => { const made = document.createElement("span"); made.className = name; if (words) made.textContent = words; made.translate = false; return made; }, lay = parts => parts.map(({ kind, text }) => make(kind === "mark" ? "money-mark" : `figure-${kind}`, text));
  if (read.kind === "clocks") {
    const head = make("way-head"), cells = make("way-clocks"); head.append(...lay(read.parts));
    cells.append(...read.cells.flatMap(({ hands, parts }, at) => { const cell = make("way-clock"), words = make("way-words"), face = make("exact-clock"); face.setAttribute("aria-hidden", "true"); face.style.setProperty("--hour", `${hands[0]}deg`); face.style.setProperty("--minute", `${hands[1]}deg`); words.append(...lay(parts)); cell.append(face, words); return at ? [make("money-mark", read.join), cell] : [cell]; }));
    first.classList.add("way-card"); first.replaceChildren(head, make("money-mark", read.gap), cells, make("money-mark", read.stop)); return true;
  }
  first.classList.add("figure-card", "way-line"); first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 20); const pieces = lay(read.parts);
  if (read.kind === "arc") {
    const arc = make("way-arc"); arc.setAttribute("aria-hidden", "true"); first.dataset.arc = "true";
    arc.innerHTML = `<svg viewBox="0 0 320 64"><defs><linearGradient id="way-light"><stop offset="0" stop-color="#8fd0ff"/><stop offset="1" stop-color="#f3cf7a"/></linearGradient></defs><path d="M14 52Q160-22 306 52" fill="none" stroke="url(#way-light)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 7"/><circle cx="14" cy="52" r="10" fill="#8fd0ff" opacity=".22"/><circle cx="14" cy="52" r="5" fill="#8fd0ff"/><circle cx="306" cy="52" r="10" fill="#f3cf7a" opacity=".22"/><circle cx="306" cy="52" r="5" fill="#f3cf7a"/></svg>`; pieces.unshift(arc);
  } else first.style.setProperty("--thing", `url("./assets/${read.thing}.webp")`);
  if (read.share !== undefined) { const bar = make("sum-bar"); bar.setAttribute("aria-hidden", "true"); bar.dataset.cost = "true"; bar.style.setProperty("--part", String(read.share)); pieces.push(bar); }
  first.replaceChildren(...pieces); return true;
}
