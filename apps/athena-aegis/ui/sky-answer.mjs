// SKY-CARD-1: what she says about the Sun, the Moon and the planets has its
// world beside it. A figure stands large on a card, like a sum or a night's
// sleep does (exact-answer.mjs). Two worlds she compares lie side by side in
// true proportion, the Moon shows as much light as her sentence says, and a
// longer story has its world at its side.
// She says the same words as before, letter for letter: the parts are read
// from her own line, and what fits no form stays as it was.
// The pictures: assets/worlds, release/abilities/worlds.py.
import { RegExp } from "./kept-pattern.mjs";
import { planetOf } from "./planet-answers.mjs";
import { BODIES, bodyById } from "./solar-source.mjs";
import { phasePath } from "./moon-shape.mjs";

const NAMES = BODIES.map(({ name }) => name).join("|"), WORLD = `(?:[Tt]he )?(?:${NAMES})`, N = "\\d[\\d.,]*", part = (kind, text) => ({ kind, text });
const one = form => new RegExp(`^${form}$`, "us"), idOf = name => name.toLowerCase();
/** Every world a text names, in its order. */
export const worldsIn = text => [...new Set([...text.matchAll(new RegExp(`(?<![\\p{L}])(${NAMES})(?![\\p{L}])`, "gu"))].map(hit => idOf(hit[1])))];

// Each form gives the lead, the figure, what joins it to the rest, and the rest. The first that fits wins.
const FORMS = [
  `(${WORLD} is (?:about )?)(${N}(?: [mb]illion)? miles)( )(\\(.+)`, `()(About ${N} miles a second)( )(\\(.+)`,
  `(${WORLD} is )(about ${N} billion years old)(, |)(.*\\.)`,
  `(The temperature on ${WORLD})(?<colon>: )((?:about )?−?${N} °F)( )(\\(−?${N} °C\\).*)`,
  `(One (?:year|day) on ${WORLD} lasts )(${N} (?:hours|days|years|Earth days)(?: \\d+ minutes)?)( ?)(.*\\.)`,
  `(${WORLD} has )((?:no|one|two|five|about ${N}|more than ${N}|${N} known)(?: known)? moons?)(, |)(.*\\.)`,
  `(Things on ${WORLD} weigh )(a sixth|about ${N} (?:times|percent))( )(.+)`,
  `(Right now it is )(${WORLD})(, )(.+)`, "()(On July 20, 1969)(, )(.+)",
].map(one);
// "Saturn, with more than 280.", "About three days. That is how long the Apollo crews took.": what comes first is the answer.
const FIRST = one("(.{2,34}?)(\\. |, )(.+)"), SEVERAL = one(`((?:${NAMES}), (?:(?:${NAMES}), )*(?:${NAMES}) and (?:${NAMES}))(\\. )(.+)`), IN_ORDER = one(`(Eight)(\\. )(From the Sun outward)(: )((?:(?:${NAMES}), )+(?:${NAMES}) and (?:${NAMES}))(\\.)`);
const YES = one("(Yes|No|Almost)(\\. |, )(.+)"), TIMES = new RegExp(`^(${WORLD}) is (?:a little wider than|${N} times as wide as) (${WORLD})\\.$`, "u");

/** The Moon in her words: how far it is through its month in degrees, or null. */
export function moonIn(text) {
  const found = /(?<!\p{L})(waxing|waning|new|full|first quarter|last quarter)(?: (?:crescent|gibbous))?(?: Moon)?, (\d+) percent lit/u.exec(text);
  if (found) { const lit = Math.min(1, found[2] / 100), turn = Math.acos(1 - 2 * lit) * 180 / Math.PI; return /^(?:waning|last)/.test(found[1]) ? 360 - turn : turn; }
  const next = /^The next (new|full|first quarter|last quarter)(?: Moon)? is/.exec(text)?.[1] ?? /^The next (?:super|blue M)/.exec(text) ? /^The next (new|first quarter|last quarter)/.exec(text)?.[1] ?? "full" : "";
  return next ? { new: 0, "first quarter": 90, full: 180, "last quarter": 270 }[next] : null;
}
const SKY = [
  `(The next (?:new Moon|full Moon|first quarter|last quarter|supermoon|blue Moon) is (?:on )?)((?:today )?(?:at )?[^,.]{4,40}?)(, |\\. )(.+)`,
  `((?:[A-Z][\\w ]{2,40}?) the Moon is )((?:a )?[a-z][a-z ]+, \\d+ percent lit)(, |\\. )(.+)`,
].map(one);

const clean = parts => parts.filter(({ text }) => text).map(({ kind, text }) => part(kind !== "mark" && /^[.\s]*$/.test(text) ? "mark" : kind, text));
/**
 * Her answer as { parts, worlds | pair | moon, most? } or null. Joined the parts are the sentence again.
 * @param {string} text one paragraph
 * @param {string} about the world she was asked about, where her answer does not name it
 */
export function readPlanet(text, about = "") {
  const named = worldsIn(text), worlds = [about || named[0]].filter(Boolean); if (!worlds.length && !/ light |^(?:Twelve|On July)|miles a second/.test(text)) return null;
  const order = IN_ORDER.exec(text);
  if (order) { const [, most, stop, lead, colon, list, end] = order; return { parts: [part("most", most), part("mark", stop), part("lead", lead), part("mark", colon)], list: list.split(/(, | and )/), end, worlds: [] }; }
  const answered = YES.exec(text), both = answered && TIMES.exec(answered[3]);
  if (both) return { parts: [part("most", answered[1]), part("mark", answered[2]), part("rest", answered[3])], pair: [both[2], both[1]].map(name => idOf(name.replace(/^the /i, ""))) };
  const several = SEVERAL.exec(text); if (several) return { parts: [part("most", several[1]), part("mark", several[2]), part("rest", several[3])], worlds: worldsIn(several[1]), many: true };
  for (const form of FORMS) {
    const found = form.exec(text); if (!found) continue; const rest = found.groups?.colon ? [found[1], found[2], found[3], found[4], found[5]] : [found[1], "", found[2], found[3], found[4]];
    // What she says of light itself has the Sun beside it.
    return { parts: clean([part("lead", rest[0]), part("mark", rest[1]), part("most", rest[2]), part("mark", rest[3]), part("rest", rest[4])]), worlds: worlds.length && !/miles a second/.test(text) ? worlds : ["sun"] };
  }
  const first = answered ?? FIRST.exec(text); if (!first) return null;
  return { parts: [part("most", first[1]), part("mark", first[2]), part("rest", first[3])], worlds: worlds.length ? worlds : ["moon"], capital: true };
}
// METEOR-CARD-1: a shower or an eclipse: which one, its day large, and the sight itself beside it.
const EVENTS = [
  `(Seen from [^:]{2,80}: )?((?:Total|Partial|Annular) eclipse of the (?:Moon|Sun)|[A-Z][\\w ]{3,30} meteor shower)(, )([^.]{4,60}?)(\\. )(.+)`,
  `()(The next total eclipse of the (?:Moon|Sun)(?: you can see from .{2,80}?)?)( is (?:on )?)([^.]{4,60}?)(\\. )(.+)`,
].map(one), TONIGHT = one("(Yes|No big one [a-z ]{3,24})(, |\\. )(.*(?:shooting stars|They peak|[Nn]ext shower).*)");
/** A meteor shower or an eclipse in her words as { parts, worlds }, or null. */
export function readEvent(text) {
  for (const form of EVENTS) {
    const found = form.exec(text); if (!found) continue; const [, from = "", event, join, when, stop, more] = found, [, sort, world] = /(total|partial|annular) eclipse of the (Moon|Sun)/i.exec(event) ?? [];
    return { parts: [part("lead", from), part("event", event), part("mark", join), part("most", when), part("mark", stop), part("rest", more)].filter(({ text }) => text), worlds: [sort ? `${world}-${sort}`.toLowerCase() : "meteors"] };
  }
  const said = TONIGHT.exec(text); return said ? { parts: [part("most", said[1]), part("mark", said[2]), part("rest", said[3])], worlds: ["meteors"], capital: true } : null;
}
/** The same for a line out of the Night sky. Only the Moon has figures there, all others keep their sentence. */
export function readSky(text) {
  const event = readEvent(text); if (event) return event;
  const moon = moonIn(text); if (moon === null && !/^(?:From [^:]+: )?The Moon\b/.test(text)) { const id = /^(?:From [^:]{2,80}: )?(?:The |This is |That steady light[\w ]* is )?/.test(text) ? worldsIn(text)[0] : ""; return id ? { parts: [part("rest", text)], worlds: [id] } : null; }
  for (const form of SKY) { const found = form.exec(text); if (found) return { parts: clean([part("lead", found[1]), part("most", found[2]), part("mark", found[3]), part("rest", found[4])]), worlds: ["moon"], moon, capital: true }; }
  const said = YES.exec(text); return said ? { parts: [part("most", said[1]), part("mark", said[2]), part("rest", said[3])], worlds: ["moon"], moon, capital: true } : { parts: [part("rest", text)], worlds: ["moon"], moon };
}

/** How wide the two are drawn, in em: the smaller first. True to each other, however large the other one gets. */
export function pairWidths([small, large]) {
  const ratio = bodyById(large).km / bodyById(small).km, most = large === "saturn" ? 4.6 : 6.4, least = ratio > 150 ? .32 : .6, width = Math.max(least, most / ratio);
  return [width, width * ratio];
}
const SVG = "http://www.w3.org/2000/svg", url = id => `url("./assets/worlds/${id}.webp")`;

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source "sky", "solar" or nothing
 * @param {{ asked?: () => { text: string, earlier: string[], at: Date } | null, south?: () => boolean, say?: (text: string) => string }} by
 * @returns {boolean} whether it looks different now
 */
export function dressSky(node, source, { asked = () => null, south = () => false, say = text => text } = {}) {
  const document = node.ownerDocument, blocks = [...node.children ?? []], [first, second] = blocks, own = source === "sky" || source === "solar"; if (!first || first.tagName !== "P") return false;
  const make = (name, text = "", tag = "span") => { const made = document.createElement(tag); if (name) made.className = name; made.textContent = text; made.translate = false; return made; };
  const ball = (id, moon = null) => {
    const made = make("sky-world"); made.setAttribute("aria-hidden", "true"); made.dataset.world = id; made.style.setProperty("--world", url(id));
    if (id === "moon" && moon !== null) { const shape = document.createElementNS(SVG, "svg"), dark = document.createElementNS(SVG, "path"); shape.setAttribute("viewBox", "-13 -13 26 26"); dark.setAttribute("d", phasePath(moon + 180, 13.2)); shape.append(dark); made.append(shape); if (south()) made.dataset.south = "true"; }
    return made;
  };
  const words = ({ kind, text }, capital) => { // "and shrinking" goes on from the line above it
    const made = make(kind === "mark" ? "money-mark" : `figure-${kind}`, text); if (kind === "rest" && capital && !/^and /.test(text)) made.dataset.capital = "true"; return made; };
  const text = first.textContent, plain = place => !place.children.length;
  if (own) {
    if (!plain(first) || say(text) !== text) return false;
    // "From Chicago you can see four planets ...:" and each of them with when and where.
    if (second?.tagName === "UL") {
      const items = [...second.children], rows = items.map(item => plain(item) ? one(`(${WORLD})(: )(.+)`).exec(item.textContent) : null); if (!rows.length || rows.includes(null)) return false;
      second.classList.add("money-list", "sky-list"); rows.forEach(([, name, join, when], at) => { items[at].classList.add("money-row"); items[at].dataset.thing = "true"; items[at].style.setProperty("--thing", url(idOf(name.replace(/^the /i, "")))); items[at].replaceChildren(make("money-name", name), make("money-mark", join), make("money-when", when)); }); return true;
    }
    if (second || text.length > 420) return false;
  }
  let read = null;
  if (own) read = readSky(text);
  else {
    const ask = blocks.every(block => block.tagName === "P" && plain(block)) && blocks.length < 4 ? asked() : null; if (!ask) return false;
    const about = planetOf(blocks.map(block => block.textContent).join("\n\n"), ask.text, ask.earlier, ask.at); if (about === null) return false;
    read = second ? null : readPlanet(text, about);
    // A story has its world at its side.
    if (!read) { const id = about || worldsIn(text)[0]; if (!id) return false; const aside = ball(id); aside.classList.add("sky-aside"); node.classList.add("sky-told"); node.prepend(aside); return true; }
  }
  if (!read) return false;
  const most = read.parts.find(({ kind }) => kind === "most")?.text ?? "";
  first.classList.add("figure-card", "sky-card"); first.toggleAttribute("data-long", most.length > 22); first.replaceChildren(...read.parts.map(each => words(each, read.capital)));
  if (read.list) { const row = make("sky-row sky-order"); for (let at = 0; at < read.list.length; at += 2) { const each = make("sky-each"); each.append(ball(idOf(read.list[at])), make("sky-name", read.list[at])); row.append(each); const join = read.list[at + 1]; if (join) row.append(make("money-mark", join)); } first.append(row, make("money-mark", read.end)); first.dataset.pieces = "true"; }
  else if (read.pair) { const row = make("sky-pair"), wide = pairWidths(read.pair); row.setAttribute("aria-hidden", "true"); read.pair.forEach((id, at) => { const made = ball(id); made.style.setProperty("--wide", `${wide[at].toFixed(3)}em`); row.append(made); }); first.prepend(row); first.dataset.pieces = "true"; }
  else if (read.many) { const row = make("sky-row"); row.setAttribute("aria-hidden", "true"); row.append(...read.worlds.map(id => ball(id))); first.prepend(row); first.dataset.pieces = "true"; }
  else first.prepend(ball(read.worlds[0], read.moon ?? null));
  return true;
}
