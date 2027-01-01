/**
 * WEATHER-ASK-1: the answer to the weather question that was asked.
 *
 * Pure module. "Will it rain?" starts with yes or no and says when; "how
 * windy is it" is about the wind. Every figure comes from the forecast. What
 * the forecast does not hold gives null, and the plain forecast is said.
 */
import { daysAsked, degrees, inDegrees, placeLabel, plainRain, placeTime, skyFor, usesFahrenheit, weatherWords, wind } from "./now-feeds.mjs";

import { dayAnswer, pairWords } from "./weather-days.mjs";

const DAY = 24, PARTS = { morning: [6, 12], afternoon: [12, 18], evening: [18, 23], night: [18, 30] };
const localHour = (h, w) => Math.round((h.time / 1000 + w.offset) / 3600), numbers = values => values.filter(v => v !== null && v !== undefined);
const percent = value => `${Math.round(value)}%`, chanceOf = value => `${/^(?:8|11$|18$)/.test(String(Math.round(value))) ? "an" : "a"} ${percent(value)} chance`;
const isWet = code => code >= 51, isSnow = code => (code >= 71 && code <= 77) || code === 85 || code === 86, isStorm = code => code >= 95;
const fits = (code, fall) => (fall === "snow" ? isSnow(code) : fall === "storm" ? isStorm(code) : isWet(code) && !isSnow(code));
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

/** The hours a question is about, and how to name them: { hours, name, day }. */
export function span(w, { when = "now", part = "", hour } = {}) {
  const all = w.ahead ?? w.hours, first = w.days[0]; if (!first || !all.length) return null;
  const midnight = Math.round((first.time / 1000 + w.offset) / 3600), of = (from, to) => all.filter(h => { const at = localHour(h, w) - midnight; return at >= from && at < to; });
  if (when === "week") return { hours: all, name: "in the next 7 days", day: null, many: true };
  const asked = daysAsked(w, when), many = asked.length > 1, i = asked[0] ?? 0;
  if (when !== "now" && !asked.length) return null;
  const dayName = when === "tomorrow" ? "tomorrow" : when === "weekend" ? "this weekend" : i ? `on ${placeTime(w.days[i].time, w.offset, { weekday: "long" })}` : "today", start = i * DAY;
  if (hour !== undefined && !many) { const at = Math.floor(hour), hit = of(start + at, start + at + 1); return hit.length ? { hours: hit, name: `${i ? `${dayName} ` : ""}at ${placeTime(hit[0].time, w.offset, { hour: "numeric" })}`, day: w.days[i], one: true } : null; }
  if (part === "hour") return { hours: all.slice(0, 2), name: "in the next hour", day: first, one: true };
  if (part === "soon") return { hours: all.slice(0, 4), name: "in the next few hours", day: first };
  if (part && !many) {
    const [from, to] = PARTS[part], hours = of(start + from, start + to);
    return hours.length ? { hours, name: i ? `${dayName} ${part}` : part === "night" ? "tonight" : `this ${part}`, day: w.days[i], part } : null;
  }
  return { hours: many ? of(start, start + 2 * DAY) : of(start, start + DAY), name: dayName, day: w.days[i], many };
}

/** What the wind is called, by the Beaufort scale in km/h. */
export const windWord = kmh => (kmh < 6 ? "almost calm" : kmh < 20 ? "a light breeze" : kmh < 39 ? "a fresh breeze" : kmh < 62 ? "strong" : "a gale");
/** The World Health Organization's names for the UV index. */
export const uvWord = uv => (uv < 3 ? "low" : uv < 6 ? "moderate" : uv < 8 ? "high" : uv < 11 ? "very high" : "extreme");
const depth = (mm, f, snow) => (f ? (inch => (inch < 0.1 ? "less than a tenth of an inch" : `about ${inch < 1 ? inch.toFixed(1) : Number(inch.toFixed(inch < 3 ? 1 : 0))} inch${Number(inch.toFixed(1)) === 1 ? "" : "es"}`))(mm / 25.4) : snow ? (mm < 5 ? "less than half a centimeter" : `about ${Number((mm / 10).toFixed(mm < 100 ? 1 : 0))} cm`) : mm < 1 ? "less than a millimeter" : `about ${Math.round(mm)} mm`);
const likely = p => (p >= 55 ? "likely" : p >= 30 ? "maybe" : p >= 15 ? "unlikely" : "no");
/** How pleasant an hour is to be outside in; lower is better. */
const bother = h => (h.rain ?? 0) + (isWet(h.code) ? 10 : 0) + Math.abs(h.temp - 19) * 2 + Math.max(0, (h.wind ?? 0) - 20);

/** The answer, or null when the forecast cannot give it. `said` is the request. */
export const weatherAnswer = (place, w, said) => inDegrees(plainRain(answerFor(place, w, said), w), place);
function answerFor(place, w, said) {
  const { about = "", fall = "rain", when = "now", part = "" } = said, where = placeLabel(place), f = usesFahrenheit(place), t = value => degrees(value, f), speed = value => wind(value, f);
  // WEATHER-ASK-2: which day, the next day of a kind, warmer or colder, above and below a number.
  const byDay = dayAnswer(place, w, said, span); if (byDay) return byDay;
  const at = span(w, said); if (!at) return null;
  const { hours, name, day } = at, today = when === "now", clock = h => placeTime(h.time, w.offset, { hour: "numeric" });
  const dayWord = h => { const n = Math.floor((localHour(h, w) - Math.round((w.days[0].time / 1000 + w.offset) / 3600)) / DAY); return n === 0 ? "" : n === 1 ? "tomorrow" : `on ${placeTime(h.time, w.offset, { weekday: "long" })}`; };
  const all = w.ahead ?? w.hours, label = h => `${clock(h)}${dayWord(h) ? ` ${dayWord(h)}` : ""}`;
  const moment = h => { const d = h === w.ahead?.[0] ? "" : dayWord(h); return `around ${clock(h)}${d && (at.many || today && !part) ? ` ${d}` : ""}`; };
  const chances = hours.filter(h => h.rain !== null), peak = chances.reduce((a, b) => (a && a.rain >= b.rain ? a : b), null);
  const temps = numbers(hours.map(h => h.temp)), top = temps.length ? Math.max(...temps) : null, bottom = temps.length ? Math.min(...temps) : null;
  const between = () => (top === null ? "" : t(top) === t(bottom) ? t(top) : `between ${t(bottom)} and ${t(top)}`), wet = peak ? `${percent(peak.rain)} chance of rain or snow` : "";
  const falling = isWet(w.code), it = { snow: "snow", storm: "thunderstorms", rain: "rain" }[fall];

  if (["rain", "falling", "start", "stop"].includes(about) && falling && today && !part && said.hour === undefined) {
    // It is coming down now: what matters is when it ends.
    const same = fits(w.code, fall), look = about === "stop" ? "" : same ? "Yes, " : fall === "rain" ? "" : `Not ${it} right now. `, now = `${look}${look.endsWith(", ") ? "the" : "The"} report has ${skyFor(w.code).label.toLowerCase()} in ${where} right now.`;
    const ends = all.findIndex((h, i) => i > 0 && [h, all[i + 1] ?? h].every(x => !isWet(x.code) && (x.rain ?? 0) < 40)), again = ends > 0 ? all.slice(ends).find(h => h.rain >= 50 && !dayWord(h)) : null;
    return `${now} ${ends > 0 ? `It should be over by ${label(all[ends])}.${again ? ` More is likely from about ${clock(again)}.` : ""}` : "The forecast shows no clear break yet."}`;
  }
  if (about === "stop" || about === "falling") {
    const next = all.find(h => (h.rain ?? 0) >= 50);
    if (!today || part || w.code === null) return null;
    return `${about === "falling" ? "No, the" : "The"} report has nothing falling in ${where} right now. ${next ? `The next likely rain or snow is around ${label(next)}, ${percent(next.rain)}.` : "No hour in the next 7 days reaches a 50% chance of rain or snow."}`;
  }
  if (about === "start") {
    const pool = today && !part ? all : hours, first = pool.find(h => (h.rain ?? 0) >= 50 && (fall === "rain" ? isWet(h.code) : fits(h.code, fall))), most = pool.reduce((a, b) => (!a || (b.rain ?? -1) > (a.rain ?? -1) ? b : a), null), span7 = today && !part ? "in the next 7 days" : name;
    if (first) return `${capital(isSnow(first.code) ? "snow" : isStorm(first.code) ? "thunderstorms" : "rain")} ${isStorm(first.code) ? "are" : "is"} likely in ${where} from about ${label(first)}, ${percent(first.rain)}.`;
    return most?.rain === null || !most ? null : fall === "rain" ? `No hour ${span7} reaches a 50% chance of rain in ${where}. The most is ${percent(most.rain)}, around ${label(most)}.` : `The forecast shows no likely ${it} in ${where} ${span7}.`;
  }
  if (about === "amount") {
    const snow = fall === "snow", days = when === "week" ? w.days : when === "weekend" ? daysAsked(w, when).map(i => w.days[i]) : [day], sums = numbers(days.map(d => (snow ? d?.snow : d?.wet))); if (!sums.length) return null;
    const mm = sums.reduce((a, b) => a + b, 0) * (snow ? 10 : 1), days7 = at.many ? name : when === "now" ? "today" : name.replace(/ (?:morning|afternoon|evening|night)$/, "").replace(/ at .*/, "");
    return mm <= 0 ? `The forecast shows no ${snow ? "snow" : "rain"} in ${where} ${days7}.` : `The forecast shows ${depth(mm, f, snow)} of ${snow ? "snow" : "rain and melted snow"} in ${where} ${days7}.`;
  }
  if (about === "rain") {
    if (!peak) return null;
    let how = likely(peak.rain);
    const kinds = hours.filter(h => (h.rain ?? 0) >= 30 && isWet(h.code)), coming = kinds.filter(h => fits(h.code, fall)), right = coming.reduce((a, b) => (a && a.rain >= b.rain ? a : b), null);
    // Asked about snow and rain is coming, or the other way round.
    if (!right && ["likely", "maybe"].includes(how)) {
      const other = kinds.find(h => isWet(h.code)), kind = other && (isSnow(other.code) ? "snow" : isStorm(other.code) ? "thunderstorms" : "rain");
      if (fall !== "rain") return `No ${it} in the forecast for ${where} ${name}${kind ? `, but there is ${chanceOf(peak.rain)} of ${kind}` : ""}.`;
      if (kind === "snow") return `It looks more like snow than rain in ${where} ${name}, ${percent(peak.rain)}${at.one ? "" : ` at its highest ${moment(peak)}`}.`;
    }
    if (fall !== "rain" && !right) return `No ${it} in the forecast for ${where} ${name}.`;
    // The chance of what was asked about, not of the rain on another day.
    const most = right ?? peak; how = likely(most.rain);
    const start = { likely: `Yes, ${it} ${fall === "storm" ? "are" : "is"} likely`, maybe: `Maybe. There is a chance of ${it}`, unlikely: "Probably not", no: `No ${it} expected` }[how], begins = coming.find(h => h.rain >= 50);
    const chance = at.one ? `${percent(most.rain)} chance` : how === "no" ? `the chance stays at ${percent(most.rain)} or less` : `${percent(most.rain)} at its highest, ${moment(most)}`;
    return `${start} in ${where} ${name}: ${chance}.${how === "likely" && begins && begins !== most && !at.one ? ` It could start ${moment(begins)}.` : ""}`;
  }
  if (about === "high" || about === "low") {
    if (part || about === "low" && today && said.hour === undefined && !at.many) {
      const night = part ? at : span(w, { when, part: "night" }), pool = night?.hours ?? [], pick = pool.reduce((a, b) => (!a || (about === "high" ? b.temp > a.temp : b.temp < a.temp) ? b : a), null);
      if (pick) return `${capital(night.name)} it ${about === "high" ? "gets up to" : "gets down to"} ${t(pick.temp)} in ${where}, ${moment(pick)}.`;
    }
    if (said.hour !== undefined) return null;
    if (at.many) { const days = when === "week" ? w.days : daysAsked(w, when).map(i => w.days[i]), pick = days.reduce((a, b) => (about === "high" ? (b.high > a.high ? b : a) : b.low < a.low ? b : a)); return `${capital(name)} it ${about === "high" ? "gets up to" : "gets down to"} ${t(pick[about])} in ${where}, on ${placeTime(pick.time, w.offset, { weekday: "long" })}.`; }
    return `The ${about} in ${where} ${name} is ${t(day[about])}, and the ${about === "high" ? "low" : "high"} is ${t(day[about === "high" ? "low" : "high"])}.`;
  }
  if (about === "freeze") {
    const look = today && !part && said.hour === undefined ? span(w, { when, part: "night" }) ?? at : at, pick = look.hours.reduce((a, b) => (!a || b.temp < a.temp ? b : a), null); if (!pick) return null;
    return `${pick.temp <= 0 ? "Yes, it drops to freezing or below" : pick.temp <= 3 ? "It stays just above freezing, so frost on the ground is possible" : "No, it stays above freezing"} in ${where} ${look.name}. The lowest is ${t(pick.temp)}, ${moment(pick)}.`;
  }
  if (about === "wind") {
    const speeds = numbers(hours.map(h => h.wind)), most = at.part || at.one ? (speeds.length ? Math.max(...speeds) : null) : numbers([day?.wind])[0] ?? (speeds.length ? Math.max(...speeds) : null), gusts = !at.part && !at.one && !at.many && day?.gusts > (most ?? 0) + 10 ? `, with gusts to ${speed(day.gusts)}` : "";
    if (today && !part && said.hour === undefined && w.wind !== null) return `The wind in ${where} is ${speed(w.wind)} right now, ${windWord(w.wind)}.${most !== null && most > w.wind + 8 ? ` It gets up to ${speed(most)} today${gusts}.` : gusts ? ` Today has${gusts.replace(", with", "")}.` : ""}`;
    return most === null || (at.many && !speeds.length) ? null : `The wind in ${where} ${name} ${at.one ? "should be" : "gets up to"} ${speed(at.many ? Math.max(...speeds) : most)}, ${windWord(at.many ? Math.max(...speeds) : most)}${gusts}.`;
  }
  if (about === "humidity") {
    if (today && !part && said.hour === undefined && w.humidity !== null) return `The humidity in ${where} is ${percent(w.humidity)} right now${w.feels !== null ? `, and it feels like ${t(w.feels)}` : ""}.`;
    const damp = numbers(hours.map(h => h.humidity)); if (!damp.length) return null; const [low, high] = [Math.min(...damp), Math.max(...damp)];
    return `The humidity in ${where} ${name} is ${percent(low) === percent(high) ? percent(low) : `between ${percent(low)} and ${percent(high)}`}.`;
  }
  if (about === "uv" || about === "sunscreen") {
    const days = when === "week" ? w.days : when === "weekend" ? daysAsked(w, when).map(i => w.days[i]) : [day], rays = numbers(days.map(d => d?.uv)); if (!rays.length) return null;
    const uv = Math.max(...rays), index = `the UV index in ${where} peaks at ${Math.round(uv)} ${at.many ? name : when === "now" ? "today" : name.replace(/ (?:morning|afternoon|evening|night)$/, "").replace(/ at .*/, "")}, which is ${uvWord(Math.round(uv))}`, set = today && w.days[0].sunset && all[0].time / 1000 > w.days[0].sunset - 3600;
    if (set && !w.day) return `The sun is down in ${where}, so there is no UV now. Today it peaked at ${Math.round(uv)}, which is ${uvWord(Math.round(uv))}.`;
    return about === "uv" ? `${capital(index)}.${Math.round(uv) >= 3 ? " Sun protection is advised from 3 up." : ""}` : `${Math.round(uv) >= 3 ? "Yes, wear sunscreen" : "You can most likely go without"}: ${index}.`;
  }
  if (about === "feels") return w.feels === null ? null : `It feels like ${t(w.feels)} in ${where}. The thermometer says ${t(w.temp)}.`;
  if (about === "hours") {
    const every = (today && !part ? all.slice(0, 16) : part ? hours : hours.slice(6)).filter((_, i) => i % 3 === 0).slice(0, 6); if (!every.length) return null;
    return `${where}${today ? "" : `, ${name.replace(/^on /, "")}`}: ${every.map(h => `${clock(h)} ${t(h.temp)}, ${skyFor(h.code).label.toLowerCase()}${(h.rain ?? 0) >= 20 ? `, ${percent(h.rain)} chance of rain or snow` : ""}`).join("; ")}.`;
  }
  if (about === "best") {
    const light = hours.filter(h => { const n = ((localHour(h, w) % DAY) + DAY) % DAY; return part ? true : n >= 7 && n < 21; }), pairs = light.slice(0, -1).map((h, i) => [h, light[i + 1]]).filter(([a, b]) => b.time - a.time === 3_600_000);
    const best = pairs.reduce((a, b) => (!a || bother(b[0]) + bother(b[1]) < bother(a[0]) + bother(a[1]) ? b : a), null); if (!best) return null;
    const day = dayWord(best[0]), rain = Math.max(best[0].rain ?? 0, best[1].rain ?? 0);
    return `The best stretch in ${where} ${at.many ? `is ${day || "today"}` : `${name} is`} from about ${clock(best[0])} to ${placeTime(best[1].time + 3_600_000, w.offset, { hour: "numeric" })}: ${t(best[0].temp)}, ${percent(rain)} chance of rain or snow.${rain >= 50 ? " It looks wet all the same." : ""}`;
  }
  if (about === "nice") {
    if (at.many || !peak && !day) return null;
    const awake = at.part || at.one ? hours : hours.filter(h => { const n = ((localHour(h, w) % DAY) + DAY) % DAY; return n >= 8 && n < 21; }), pool = awake.length ? awake : hours; if (!pool.length) return null;
    const rain = Math.max(...pool.map(h => h.rain ?? 0)), high = Math.max(...pool.map(h => h.temp)), blow = Math.max(0, ...numbers(pool.map(h => h.wind)));
    const against = [...(rain >= 50 ? ["rain or snow is likely"] : rain >= 30 ? ["it may rain or snow"] : []), ...(high >= 33 ? ["it gets very hot"] : high < 3 ? ["it stays very cold"] : high < 11 ? ["it stays cold"] : []), ...(blow >= 39 ? ["the wind is strong"] : [])];
    return `${against.length ? `Not ideal in ${where} ${name}: ${new Intl.ListFormat("en").format(against)}` : `Yes, it looks good in ${where} ${name}`}. Up to ${t(high)}, ${percent(rain)} chance of rain or snow${blow ? `, wind up to ${speed(blow)}` : ""}.`;
  }
  if (at.one) return `${capital(name)} in ${where} it should be ${t(hours[0].temp)}, ${skyFor(hours[0].code).label.toLowerCase()}${wet ? `, ${wet}` : ""}.`;
  // A part of a day, or its sky.
  if ((about === "sky" || part) && hours.length && !at.many) {
    const light = !part && !at.one ? hours.filter(h => { const n = ((localHour(h, w) % DAY) + DAY) % DAY; return n >= 7 && n < 20; }) : hours, pool = light.length ? light : hours, count = new Map(); for (const h of pool) count.set(h.code, (count.get(h.code) ?? 0) + 1);
    const common = [...count].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    return `${capital(name)} in ${where}: mostly ${skyFor(common).label.toLowerCase().replace(/^mostly /, "")}, ${between()}${wet ? `, ${wet}` : ""}.`;
  }
  return null;
}
/** Two towns: beside each other, or the same question answered for each. Both are [place, forecast]. */
export function bothWords(one, two, said) {
  if (!said.about && !said.wear && !said.part && said.hour === undefined) return plainRain(pairWords(one, two, said), one[1], two[1]);
  return [one, two].map(([place, w]) => weatherAnswer(place, w, said) ?? weatherWords(place, w, said.when, said.wear, said.hour)).join(" ");
}
