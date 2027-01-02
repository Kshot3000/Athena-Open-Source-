/**
 * VISITS-APART-1: "I have a 9:30 with Dana and a 2pm with the design team today".
 *
 * Two things on one day became one entry, "Meeting with Dana and the dentist at
 * 3", and where a clock stood first nothing was written down at all. Here each
 * gets a sentence of its own, with the day and the half of the day.
 */
import { RegExp } from "./kept-pattern.mjs";
const CLOCK = "(?:\\d{1,2}(?::[0-5]\\d)? ?(?:[ap]\\.?m\\.?)?|noon)", DAY = "(?:today|tomorrow|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)";
const WHOLE = new RegExp(`^(?:(?:ok|okay|so|hey|athena|well|oh)[, ]+)*(?:(${DAY}),? )?(?:i|we)(?:'ve got| have got| have| got) (.{6,140}?)(?: (${DAY}))?$`, "i");
const WITH = new RegExp(`^(?:an? |my |the )?(${CLOCK}) (?:(meeting|call|appointment|interview|lunch|one on one|1 on 1|zoom) )?with (.{2,40})$`, "i"), FIRST = new RegExp(`^(?:an? |my |the )(${CLOCK}) ([a-z][a-z' ]{2,40})$`, "i"), LAST = new RegExp(`^((?:an? |my |the )?[a-z][\\p{L}' .]{1,50}?) at (${CLOCK})$`, "iu");
/** A day's work lies between seven in the morning and six in the evening; who means another hour says am or pm. */
function half(clock, name) { if (/\b(?:dinner|supper|games?|practice|movies?|concert|party|drinks|rehearsal|recital|club|choir|date)\b/i.test(name)) return clock.trim();  const m = /^(\d{1,2})(:\d{2})?$/.exec(clock.trim()); return !m ? clock.trim() : +m[1] > 12 || +m[1] < 1 ? "" : `${m[1]}${m[2] ?? ""} ${+m[1] >= 7 && +m[1] < 12 ? "am" : "pm"}`; }
/** @returns {string[]|null} a sentence for each */
export function visitsApart(text) {
  const all = WHOLE.exec(String(text ?? "").trim().replace(/[.!]+$/, "")), day = (all?.[1] ?? all?.[3] ?? "").toLowerCase(); if (!day || /\?/.test(text)) return null;
  const pieces = all[2].split(/(?:,? and (?:then )?|, )(?=(?:an? |my |the )|\d|[a-z' ]{2,50} at (?:\d|noon))/i), out = [];
  for (const piece of pieces) {
    const by = WITH.exec(piece) ?? null, first = !by && FIRST.exec(piece), last = !by && !first && LAST.exec(piece); if (!by && !first && !last) return null;
    const name = by ? `${by[2] ?? "meeting"} with ${by[3]}` : first ? first[2] : last[1].replace(/^(?:an?|my|the) /i, ""), at = half((by ?? first ?? [])[1] ?? last[2], name);
    if (!at || /\b(?:minutes?|hours?|miles?|people|kids|dollars|until|off|free|break)\b|\b(?:at|from) \d/i.test(name)) return null;
    out.push(`add ${name} to my calendar ${day} at ${at}`);
  }
  // One thing that names itself first is read by the calendar as it stands.
  return out.length > 1 || WITH.test(pieces[0]) ? out : null;
}
