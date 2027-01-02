/**
 * AIR-POLLEN-1: how clean the air is and how much pollen is in it.
 *
 * Pure module: no DOM, no network, no model. The figures are Open-Meteo's,
 * from the Copernicus Atmosphere Monitoring Service (CAMS). Pollen is
 * forecast for Europe only, and only in its season: anywhere else the answer
 * says so instead of guessing.
 */
import { dayShort, daysAsked, placeLabel, placeTime } from "./now-feeds.mjs";
import { LOCALE } from "./language.mjs";
import { span } from "./weather-words.mjs";

const finite = value => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null);
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const joined = parts => new Intl.ListFormat("en").format(parts);
export const AIR_ASKS = Object.freeze(["air", "smoke", "pollen"]);
export const AIR_SOURCE = "Open-Meteo, CAMS";

/** The US Air Quality Index, with the advice AirNow gives for each step. */
/** The colours of the steps, as --tone-0 to --tone-5 in now.css. */
const STEP_COLOURS = ["#3fbf86", "#f0c94d", "#f2934a", "#e5565a", "#a468dc", "#a33a5e"];
const STEPS = [
  [50, "good", ""],
  [100, "moderate", "If you are unusually sensitive to air pollution, take it easier outside."],
  [150, "unhealthy for sensitive groups", "People with heart or lung conditions, older adults and children should cut back on long or hard exercise outside."],
  [200, "unhealthy", "Everyone should cut back on hard exercise outside. People with heart or lung conditions, older adults and children should avoid it."],
  [300, "very unhealthy", "Everyone should limit exercise outside. People with heart or lung conditions, older adults and children should avoid it completely."],
  [Infinity, "hazardous", "This is an emergency level for everyone. Stay inside if you can and avoid any exercise outside."],
];
const stepOf = aqi => STEPS.findIndex(([most]) => Math.round(aqi) <= most);
export const airWord = aqi => STEPS[stepOf(aqi)][1];
/** AIR-SCALE-1: where a figure stands on the scale, 0 to 1. Every step is as wide as the next, whatever it spans. */
const onScale = aqi => { const step = stepOf(aqi), from = step ? STEPS[step - 1][0] : 0, to = step < 5 ? STEPS[step][0] : 500; return Math.min(1, (step + Math.min(1, Math.max(0, (aqi - from) / (to - from)))) / STEPS.length); };
const POLLUTANTS = { pm2_5: "fine particles", pm10: "larger particles, such as dust", ozone: "ozone", nitrogen_dioxide: "nitrogen dioxide", carbon_monoxide: "carbon monoxide", sulphur_dioxide: "sulfur dioxide" };

/** Pollen steps of the US National Allergy Bureau: where moderate, high and very high begin. */
const TREE = [15, 90, 1500], GRASS = [5, 20, 200], WEED = [10, 50, 500], LEVELS = ["hardly any", "low", "moderate", "high", "very high"];
const PLANTS = { alder: TREE, birch: TREE, olive: TREE, grass: GRASS, mugwort: WEED, ragweed: WEED };
const GROUPS = { tree: ["alder", "birch", "olive"], weed: ["mugwort", "ragweed"] };
export const pollenLevel = (plant, grains) => (Math.round(grains) < 1 ? 0 : 1 + PLANTS[plant].filter(from => grains >= from).length);
/** The part of the world the pollen forecast covers. */
const covered = place => place.lat >= 30 && place.lat <= 72 && place.lon >= -25 && place.lon <= 45;

export function parseAir(text) {
  let raw; try { raw = JSON.parse(text); } catch { throw new Error("Open-Meteo sent something Athena cannot read."); }
  const now = raw?.current, hourly = raw?.hourly, offset = Number.isFinite(raw?.utc_offset_seconds) ? raw.utc_offset_seconds : 0;
  if (!finite(now?.time) || !Array.isArray(hourly?.time)) throw new Error("Open-Meteo changed its answer, so it cannot be read.");
  const all = hourly.time.map((time, i) => ({ time: time * 1000, aqi: finite(hourly.us_aqi?.[i]), pollen: Object.fromEntries(Object.keys(PLANTS).map(plant => [plant, finite(hourly[`${plant}_pollen`]?.[i])])) }));
  const days = [];
  for (const hour of all) {
    const key = Math.floor((hour.time / 1000 + offset) / 86400);
    if (days.at(-1)?.key !== key) days.push({ key, time: hour.time, hours: [] });
    days.at(-1).hours.push(hour);
  }
  // A day with less than half its hours says nothing about the day.
  const enough = values => (values.length >= 12 ? values : null);
  for (const day of days) {
    const air = enough(day.hours.map(h => h.aqi).filter(v => v !== null)); day.aqi = air && Math.max(...air); day.pollen = {};
    for (const plant of Object.keys(PLANTS)) { const grains = enough(day.hours.map(h => h.pollen[plant]).filter(v => v !== null)); if (grains) day.pollen[plant] = mean(grains); }
    delete day.hours; delete day.key;
  }
  while (days.length && days.at(-1).aqi === null && !Object.keys(days.at(-1).pollen).length) days.pop();
  const ahead = all.filter(h => h.time / 1000 > now.time - 3600 && h.aqi !== null), aqi = finite(now.us_aqi) ?? ahead[0]?.aqi ?? null;
  if (aqi === null || !days.length) throw new Error("Open-Meteo has no air quality figures for that place.");
  const parts = Object.keys(POLLUTANTS).map(id => [id, finite(now[`us_aqi_${id}`])]).filter(([, value]) => value !== null).sort((a, b) => b[1] - a[1]);
  return { aqi, main: parts[0]?.[0] ?? "", smoke: parts.find(([id]) => id === "pm2_5")?.[1] ?? null, fine: finite(now.pm2_5), ozone: finite(now.ozone), offset, hours: ahead.slice(0, 24), ahead, days };
}

const weekday = (w, day) => placeTime(day.time, w.offset, { weekday: "long" });
const tooFar = (w, when, what) => `The ${what} forecast reaches ${w.days.length} days, so it does not cover ${when === "weekend" ? "the weekend" : capital(when.replace(/\w+$/, capital))} yet.`.replace("cover Next", "cover next").replace("cover Tomorrow", "cover tomorrow");
/** The days asked about: today unless another was named; none when it is too far ahead. */
const asked = (w, when) => (when === "week" ? w.days : when === "now" ? w.days.slice(0, 1) : daysAsked(w, when).map(i => w.days[i]));

const SAFE = ["Yes, ", "Yes for most people: ", "Not for everyone: ", "No, ", "No, ", "No, "], BAD = ["No, ", "Not really: ", "For some people, yes: ", "Yes, ", "Yes, ", "Yes, "];
const lead = (way, step) => (way === "safe" ? SAFE[step] : way === "bad" ? BAD[step] : "");

function airWords(place, w, said) {
  const { when = "now", part = "", hour, way = "" } = said, where = placeLabel(place), clock = h => placeTime(h.time, w.offset, { hour: "numeric" });
  const tell = (step, text, care = step) => [capital(`${lead(way, step)}${text}`), STEPS[care][2]].filter(Boolean).join(" ");
  const days = asked(w, when).filter(day => day.aqi !== null);
  if (!days.length) return `${tooFar(w, when, "air quality")} ${airWords(place, w, {})}`;
  if (days.length > 1) {
    const worst = days.reduce((a, b) => (b.aqi > a.aqi ? b : a)), best = days.reduce((a, b) => (b.aqi < a.aqi ? b : a)), name = day => (day === w.days[0] ? "today" : weekday(w, day)), step = stepOf(worst.aqi);
    const over = when === "weekend" ? "this weekend" : `over the next ${days.length} days`;
    return stepOf(best.aqi) === step ? tell(step, `the air quality in ${where} should be ${STEPS[step][1]} ${over}. The highest is ${Math.round(worst.aqi)} on the US index, ${worst === w.days[0] ? "" : "on "}${name(worst)}.`)
      : `${capital(over)} the air in ${where} is cleanest ${best === w.days[0] ? "" : "on "}${name(best)}, ${airWord(best.aqi)} at ${Math.round(best.aqi)} on the US index, and worst ${worst === w.days[0] ? "" : "on "}${name(worst)}, ${airWord(worst.aqi)} at ${Math.round(worst.aqi)}. ${STEPS[step][2]}`.trim();
  }
  const timed = when !== "now" || part || hour !== undefined, at = span(w, said);
  if (!timed) {
    const step = stepOf(w.aqi), peak = (at?.hours ?? []).reduce((a, b) => (a && a.aqi >= b.aqi ? a : b), null), worse = peak && stepOf(peak.aqi) > step;
    const main = step && w.main ? ` Most of it is ${POLLUTANTS[w.main]}.` : "";
    return tell(step, `the air quality in ${where} is ${STEPS[step][1]} right now, ${Math.round(w.aqi)} on the US index.${worse ? ` Around ${clock(peak)} it gets up to ${Math.round(peak.aqi)}, ${airWord(peak.aqi)}.` : main}`, worse ? stepOf(peak.aqi) : step);
  }
  if (!at?.hours.length) return `I have no air quality forecast for that time. ${airWords(place, w, {})}`;
  const peak = at.hours.reduce((a, b) => (a.aqi >= b.aqi ? a : b)), step = stepOf(peak.aqi);
  return tell(step, `the air quality in ${where} ${at.name} should be ${STEPS[step][1]}, ${Math.round(peak.aqi)} on the US index${at.one ? "" : ` at its highest, around ${clock(peak)}`}.`);
}
function smokeWords(place, w) {
  const step = stepOf(w.aqi), much = `${Math.round(w.fine)} micrograms in a cubic meter`, where = placeLabel(place);
  const first = w.smoke <= 50 ? `No sign of smoke in ${where} right now: fine particles, the main part of smoke, are low at ${much}.` : `There could be smoke in ${where}. Fine particles, the main part of smoke, are at ${much}, but the figures don't say where they come from.`;
  return [first, `The air quality is ${STEPS[step][1]}, ${Math.round(w.aqi)} on the US index.`, STEPS[step][2], "Smoke from a fire close by may not show in these figures."].filter(Boolean).join(" ");
}

const plantsAsked = plant => GROUPS[plant] ?? (plant ? [plant] : Object.keys(PLANTS));
/** The pollen of one day, the worst first. */
const pollenOf = (day, plant) => plantsAsked(plant).filter(id => day?.pollen[id] !== undefined).map(id => ({ id, grains: day.pollen[id], level: pollenLevel(id, day.pollen[id]) })).sort((a, b) => b.level - a.level || b.grains - a.grains);
const hasPollen = (w, plant) => w.days.some(day => pollenOf(day, plant).length);
function pollenWords(place, w, said) {
  const { when = "now", way = "", plant = "" } = said, where = placeLabel(place), kind = plant ? `${plant} pollen` : "pollen";
  if (!hasPollen(w, plant)) {
    const why = covered(place) ? `The forecast has no ${kind} figures for ${where} right now. It gives them only in pollen season.` : `I can't look up ${kind} for ${where}: the forecast I use covers it for Europe only.`;
    return `${why} ${airWords(place, w, {})}`;
  }
  const reach = w.days.filter(day => pollenOf(day, plant).length), days = asked(w, when).filter(day => reach.includes(day));
  if (!days.length) return `${tooFar({ ...w, days: reach }, when, "pollen")} ${pollenWords(place, w, { plant })}`;
  const name = day => (day === w.days[0] ? "today" : day === w.days[1] ? "tomorrow" : `on ${weekday(w, day)}`);
  if (days.length > 1) return `${capital(kind)} in ${where}: ${days.map(day => { const [top] = pollenOf(day, plant); return `${name(day).replace("on ", "")} ${LEVELS[top.level]}${top.level && !plantsAsked(plant).every(id => id === top.id) ? ` (${top.id})` : ""}`; }).join(", ")}.`;
  const [top, ...rest] = pollenOf(days[0], plant), day = name(days[0]);
  if (!top.level) return `${way ? "No, there" : "There"} is hardly any ${kind} in ${where} ${day}.${plant ? "" : ` That covers ${joined(pollenOf(days[0]).map(p => p.id).sort())}.`}`;
  const more = rest.filter(p => p.level).map(p => `${p.id} is ${LEVELS[p.level]}`), yes = way ? (top.level > 2 ? "Yes, " : top.level === 1 ? "No, " : "") : "";
  return `${capital(`${yes}${top.id} pollen is ${LEVELS[top.level]} in ${where} ${day}, about ${Math.round(top.grains)} grain${Math.round(top.grains) === 1 ? "" : "s"} in a cubic meter of air`)}.${more.length ? ` ${capital(joined(more))}.` : ""}`;
}

/** The answer to a question about the air. `said` is the request. */
export const airAnswer = (place, w, said = {}) => (said.about === "pollen" ? pollenWords(place, w, said)
  : said.about === "smoke" && (said.when ?? "now") === "now" && !said.part && said.hour === undefined && w.smoke !== null && w.fine !== null ? smokeWords(place, w) : airWords(place, w, said));

/** What to draw for it, the same for her own screen and for Right now. */
export function airPicture(w, said = {}) {
  const { about = "air", when = "now", plant = "" } = said, days = asked(w, when), day = when === "now" || days.length !== 1 ? null : days[0], label = i => placeTime(w.hours[i].time, w.offset, { hour: "numeric" });
  const name = (d, i) => (i ? dayShort(d.time, w.offset, LOCALE) : "Today"), mark = d => d !== w.days[0] && when !== "now" && days.includes(d);
  if (about === "pollen" && hasPollen(w, plant)) {
    const shown = day && pollenOf(day, plant).length ? day : w.days.find(d => pollenOf(d, plant).length), all = pollenOf(shown, plant), [top] = all;
    return {
      title: "Pollen", big: capital(LEVELS[top.level]), word: true, under: `${top.level ? `${capital(top.id)} pollen` : plant ? `${capital(plant)} pollen` : "Pollen"}, ${shown === w.days[0] ? "today" : weekday(w, shown)}`, way: top.level > 2 ? "down" : top.level < 2 ? "up" : "",
      scale: { at: (top.level + .5) / LEVELS.length, tone: top.level, steps: LEVELS.length },
      facts: all.slice(0, 4).map(p => [capital(p.id), capital(LEVELS[p.level])]), line: null,
      days: w.days.flatMap((d, i) => { const [first] = pollenOf(d, plant); return first ? [{ at: (first.level + 1) / LEVELS.length, tone: first.level, name: name(d, i), value: String(Math.round(first.grains)), word: capital(LEVELS[first.level]), asked: mark(d) }] : []; }),
    };
  }
  const aqi = day?.aqi ?? w.aqi, step = stepOf(aqi);
  // The advice is for the worst that is still to come today, as she says it.
  const care = day ? step : Math.max(step, ...(span(w, {})?.hours ?? []).map(h => stepOf(h.aqi)));
  return {
    title: "Air quality", care: STEPS[care][2], big: String(Math.round(aqi)), word: false, under: `${day?.aqi != null ? `${weekday(w, day)}: ` : ""}${day?.aqi != null ? STEPS[step][1] : capital(STEPS[step][1])}`, way: step > 1 ? "down" : step ? "" : "up",
    scale: { at: onScale(aqi), tone: step, steps: STEPS.length },
    facts: [...(day?.aqi != null ? [["Right now", String(Math.round(w.aqi))]] : []), ...(w.fine !== null ? [["Fine particles", `${Math.round(w.fine)} µg/m³`]] : []), ...(w.ozone !== null ? [["Ozone", `${Math.round(w.ozone)} µg/m³`]] : [])],
    line: w.hours.length > 1 ? { name: "Air quality index, next 24 hours", values: w.hours.map(h => h.aqi), rest: 0, tone: v => STEP_COLOURS[stepOf(v)], format: v => String(Math.round(v)), label: i => `${label(i)}, ${airWord(w.hours[i].aqi)}`, ends: ["Now", label(w.hours.length - 1)] } : null,
    days: w.days.flatMap((d, i) => (d.aqi === null ? [] : [{ at: onScale(d.aqi), tone: stepOf(d.aqi), name: name(d, i), value: String(Math.round(d.aqi)), word: capital(airWord(d.aqi)), asked: mark(d) }])),
  };
}
