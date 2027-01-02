// SCALE-CARD-1: a number from a cuff, a clip, a meter or a thermometer stands on
// its scale: where it should be is green, and a marker shows where it is. What
// the number means is said by body-numbers.mjs; here it is only drawn, and only
// when the scale says the same as her words. Blood pressure has two scales,
// because either of its numbers can be the high one. The BMI has one color with
// the healthy range in it: nobody is told off by a picture.
import { RegExp } from "./kept-pattern.mjs";
const part = (kind, text) => ({ kind, text });
// From where a zone starts and its tone; the last number is where the scale ends. The ticks are the borders between.
const UPPER = { name: "Upper", low: 70, end: 200, zones: [[70, "low"], [90, "good"], [120, "raised"], [130, "high"], [140, "more"], [180, "most"]], ticks: [90, 120, 140, 180] }, LOWER = { name: "Lower", low: 40, end: 130, zones: [[40, "low"], [60, "good"], [80, "high"], [90, "more"], [120, "most"]], ticks: [60, 80, 90, 120] };
const PULSE = { low: 30, end: 130, zones: [[30, "high"], [40, "low"], [60, "good"], [100.5, "raised"]], ticks: [40, 60, 100] }, OXYGEN = { low: 84, end: 101, zones: [[84, "most"], [88.5, "more"], [92.5, "raised"], [94.5, "good"]], ticks: [88, 92, 95, 100] };
const WARM = { low: 94, end: 106, zones: [[94, "low"], [96.9, "good"], [99.1, "raised"], [100.35, "high"], [102.9, "more"]], ticks: [97, 99, 100.4, 103] }, CELSIUS = { low: 34.4, end: 41.1, zones: [[34.4, "low"], [36.05, "good"], [37.25, "raised"], [37.97, "high"], [39.38, "more"]], ticks: [36.1, 37.2, 38, 39.4] };
const MEAL = { low: 40, end: 260, zones: [[40, "low"], [70, "good"], [130.5, "raised"], [180, "more"]], ticks: [70, 130, 180] }, EMPTY = { low: 50, end: 170, zones: [[50, "low"], [70, "good"], [99.5, "raised"], [125.5, "more"]], ticks: [70, 99, 125] }, BMI = { low: 14, end: 40, calm: true, zones: [[14, "calm"], [18.5, "good"], [25, "calm"]], ticks: [18.5, 25, 30] };
const MMOL = ({ zones, ticks, low, end, ...more }) => ({ ...more, low: low / 18, end: end / 18, zones: zones.map(([from, tone]) => [from / 18, tone]), ticks: ticks.map(tick => Number((tick / 18).toFixed(1))) });
/** Which tone a number has on a scale. */
export const toneOn = (scale, value) => scale.zones.findLast(([from]) => value >= from)?.[1] ?? scale.zones[0][1];
const WORSE = ["good", "raised", "high", "more", "most"];
const LEVELS = { normal: ["good"], "slightly raised": ["raised"], "a little high (stage 1)": ["high"], "high (stage 2)": ["more"], "very high": ["most"], "on the low side": ["low"] };
const FORMS = [
  [new RegExp("^(\\d{2,3} over \\d{2,3})( is )(normal|slightly raised|a little high \\(stage 1\\)|high \\(stage 2\\)|very high|on the low side)([.,] )(.+)$", "su"), ([, read, , level]) => {
    const [high, low] = read.split(" over ").map(Number), tones = [toneOn(UPPER, high), toneOn(LOWER, low)], worst = tones.includes("low") ? level === "on the low side" ? "low" : tones.find(tone => tone !== "low") : WORSE.findLast(tone => tones.includes(tone));
    return LEVELS[level].includes(worst) && { thing: "track/pressure", scales: [[UPPER, high], [LOWER, low]], tone: worst };
  }],
  [new RegExp("^((?:Yes, )?\\d{2,3} at rest)( is )(normal)(\\. | )(.+)$", "su"), ([, read]) => ({ thing: "now/heart", scales: [[PULSE, Number(/\d+/.exec(read)[0])]], tone: toneOn(PULSE, Number(/\d+/.exec(read)[0])) })],
  [new RegExp("^(\\d{3})( is )(fast)( )(if you have been sitting quietly.+)$", "su"), ([, read]) => ({ thing: "now/heart", scales: [[PULSE, Number(read)]], tone: "raised" })],
  [new RegExp("^(\\d{2,3})( is )(normal|a little under the usual 95 to 100|low)(\\. |, )(95 to 100 is where.+|unless you have a lung disease.+|Call your doctor now and say the number, unless.+)$", "su"), ([, read, , level]) => { const tone = toneOn(OXYGEN, Number(read)); return (level === "normal") === (tone === "good") && { thing: "track/pressure", scales: [[OXYGEN, Number(read)]], tone }; }],
  [new RegExp("^((?:Yes, )?\\d{2,3}(?:\\.\\d)?°)( is )(normal|a little warm, but no fever|a fever)(\\. )(.+)$", "su"), ([, read, , level]) => { const value = Number(/[\d.]+/.exec(read)[0]), scale = value < 45 ? CELSIUS : WARM, tone = toneOn(scale, value); return (level === "a fever") === (tone === "high" || tone === "more") && { thing: "house/temperature", scales: [[scale, value]], tone }; }],
  [new RegExp("^(With diabetes, the usual aim is .+? after it, so)( )(\\d{1,3}(?:\\.\\d)?(?: mmol/L)? is (?:fine at either time|fine after a meal, and a little high before one|above both))(\\. )(.+)$", "su"), ([, , , read]) => { const value = parseFloat(read), scale = /mmol/.test(read) ? MMOL(MEAL) : MEAL; return { thing: "track/sugar", scales: [[scale, value]], tone: toneOn(scale, value) }; }],
  [new RegExp("^(Before eating, without diabetes: .+? is due\\. So)( )(\\d{1,3}(?:\\.\\d)?(?: mmol/L)? is (?:normal|slightly raised|too high for an empty stomach))(\\. ?)(.*)$", "su"), ([, , , read]) => { const value = parseFloat(read), scale = /mmol/.test(read) ? MMOL(EMPTY) : EMPTY; return { thing: "track/sugar", scales: [[scale, value]], tone: toneOn(scale, value) }; }],
  [new RegExp("^(Your BMI is)( )(\\d{2}\\.\\d)(, )((?:under|in) the .+)$", "su"), ([, , , read]) => ({ thing: "track/weight", scales: [[BMI, Number(read)]], tone: "calm" })],
];
/** Her first paragraph as { parts, thing, scales: [[scale, value]], tone } or null. The reading stands above what it means. */
export function readScale(text) {
  if (text.length > 700) return null;
  for (const [form, look] of FORMS) {
    const found = form.exec(text), seen = found && look(found); if (!seen) continue;
    return { parts: ["lead", "mark", "most", "mark", "rest"].map((kind, at) => part(kind, found[at + 1])).filter(({ text }) => text), ...seen };
  }
  return null;
}
const where = ({ low, end }, value) => Math.min(1, Math.max(0, (value - low) / (end - low)));
/** One scale as pieces of 0 to 1: zones, ticks and the marker. */
export const layScale = (scale, value) => ({ name: scale.name ?? "", value, at: where(scale, value), zones: scale.zones.map(([from, tone], at) => ({ tone, from: where(scale, from), to: where(scale, scale.zones[at + 1]?.[0] ?? scale.end) })), ticks: scale.ticks.map(tick => ({ at: where(scale, tick), says: String(tick) })) });
/**
 * @param {Element} first the paragraph it stands in  @param {{ say?: (text: string) => string }} by the owner's language
 * @returns {boolean} whether it is a card now
 */
export function dressScale(first, { say = text => text } = {}) {
  if (first?.tagName !== "P" || [...first.children].some(({ tagName }) => tagName !== "STRONG")) return false; const text = first.textContent, read = readScale(text); if (!read || say(text) !== text) return false;
  const document = first.ownerDocument, make = (tag, name, words = "") => { const made = document.createElement(tag); made.className = name; if (words) made.textContent = words; made.translate = false; return made; };
  const board = make("span", "scale-board"); board.setAttribute("aria-hidden", "true");
  for (const [scale, value] of read.scales) {
    const { name, at, zones, ticks } = layScale(scale, value), row = make("span", "scale-row"), bar = make("span", "scale-bar"); if (name) row.dataset.name = name;
    bar.append(...zones.map(({ tone, from, to }) => { const zone = make("i", "scale-zone"); zone.dataset.tone = tone; zone.style.setProperty("--from", from); zone.style.setProperty("--to", to); return zone; }), ...ticks.map(({ at, says }) => { const tick = make("i", "scale-tick"); tick.dataset.says = says; tick.style.setProperty("--at", at); return tick; }));
    const mark = make("i", "scale-mark"); mark.dataset.tone = toneOn(scale, value); mark.dataset.says = String(value); mark.style.setProperty("--at", at); bar.append(mark); row.append(bar); board.append(row);
  }
  first.classList.add("figure-card", "scale-card"); first.dataset.tone = read.tone; first.toggleAttribute("data-long", read.parts.find(({ kind }) => kind === "most").text.length > 24); first.toggleAttribute("data-told", read.tone === "calm" || read.parts[0].text.length > 24); first.style.setProperty("--thing", `url("./assets/${read.thing}.webp")`);
  const pieces = read.parts.map(({ kind, text }) => make("span", kind === "mark" ? "money-mark" : `figure-${kind}`, text)), most = pieces.findIndex(({ className }) => className === "figure-most"); pieces.splice(most + 1, 0, board); first.replaceChildren(...pieces); return true;
}
