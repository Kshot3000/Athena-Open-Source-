/**
 * STATION-PASS-1: when the space station can be seen from one place.
 *
 * Three things have to come together: it stands over the houses, the sky is
 * dark there, and the Sun still shines on it up there. Where it is comes from
 * CelesTrak's orbit, the same one the World globe uses, through satellite.js;
 * the Sun comes from astronomy-engine. All of it is worked out on the device:
 * nobody is told the place.
 *
 * Pure: no DOM, no network, no model. `now` is always given.
 */
import * as A from "./vendor/sky/astronomy.min.js";
import { json2satrec } from "./vendor/satellite/io.js";
import { gstime, propagate } from "./vendor/satellite/propagation.js";
import { ecfToLookAngles, eciToEcf } from "./vendor/satellite/transforms.js";
import { clock, compass, dateLabel, direction, observerAt, whereText } from "./sky-math.mjs";
import { parseOrbits } from "./world-feeds.mjs";

const RAD = Math.PI / 180, SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR, EARTH = 6378;
const ISS = "25544";
/** How far ahead a pass is told. The station is pushed a little higher now and then, so later times would be guesses. */
export const AHEAD = 10;
/** Over the houses, high enough to be worth going out for, and dark enough for a bright light. */
const LOW = 10, WORTH = 15, DUSK = -6, SHORTEST = MINUTE;
const capital = text => text[0].toUpperCase() + text.slice(1);

/** The station's orbit out of CelesTrak's list, or an error in words for the owner. */
export function stationOrbit(text) {
  const row = parseOrbits(text).find(each => each.NORAD_CAT_ID === ISS); if (!row) throw new Error("CelesTrak's list came without the space station.");
  const rec = json2satrec(row), epoch = new Date(`${row.EPOCH.slice(0, 23)}Z`);
  if (rec.error || !Number.isFinite(epoch.getTime())) throw new Error("The space station's orbit could not be read.");
  return { rec, epoch };
}
/** Days between the orbit and now. Past two weeks it says nothing any more. */
export const orbitAge = (orbit, now) => Math.abs(now - orbit.epoch) / DAY;
export const TOO_OLD = 14;

/** Where the Sun stands, without the bend of the air. */
function sunAt(date, observer) { const at = A.Equator(A.Body.Sun, date, observer, true, true), hor = A.Horizon(date, observer, at.ra, at.dec); return { alt: hor.altitude, dir: direction(hor.altitude, hor.azimuth) }; }
/** The station from one place: how high, which way, how far, and whether the Sun shines on it. */
export function stationAt(orbit, date, place, observer = observerAt(place)) {
  const p = propagate(orbit.rec, date)?.position; if (!p || !Number.isFinite(p.x)) return null;
  const look = ecfToLookAngles({ latitude: place.lat * RAD, longitude: place.lon * RAD, height: 0 }, eciToEcf(p, gstime(date))), alt = look.elevation / RAD, az = (look.azimuth / RAD + 360) % 360, dir = direction(alt, az);
  return { date, alt, az, dir, km: look.rangeSat, get sun() { return sunAt(date, observer); } };
}
/** In the Earth's shadow? Measured from the middle of the Earth, with the owner's place as up. */
function inShadow(at, sun) {
  const from = [at.dir[0] * at.km, at.dir[1] * at.km + EARTH, at.dir[2] * at.km], along = from.reduce((n, v, k) => n + v * sun.dir[k], 0);
  return along < 0 && Math.hypot(...from.map((v, k) => v - along * sun.dir[k])) < EARTH;
}
/** Its brightness, as of a star: -1.8 at 1,000 km when half of it is lit. */
function magnitude(at, sun) {
  const angle = Math.acos(Math.max(-1, Math.min(1, -at.dir.reduce((n, v, k) => n + v * sun.dir[k], 0)))), turned = Math.PI - angle;
  return -1.8 + 5 * Math.log10(at.km / 1000) - 2.5 * Math.log10(Math.max(0.02, Math.sin(turned) + (Math.PI - turned) * Math.cos(turned)));
}
/**
 * Every time it crosses the sky between two moments. `seen` are the ones the
 * eye can follow, each as { start, top, end, path, mag, fades, appears };
 * `missed` counts the others by what hides them.
 */
export function passesBetween(orbit, place, from, to) {
  const observer = observerAt(place), seen = [], missed = { day: 0, shadow: 0 }, step = 30 * SECOND; let up = null;
  const close = () => {
    const path = [], begin = up.getTime() - step; up = null; let any = false, dark = false;
    for (let t = begin; t < begin + 20 * MINUTE; t += 5 * SECOND) {
      const at = stationAt(orbit, new Date(t), place, observer); if (!at) break; if (at.alt < LOW) { if (any) break; continue; }
      any = true; const sun = sunAt(at.date, observer), lit = !inShadow(at, sun); dark ||= sun.alt < DUSK;
      if (sun.alt < DUSK && lit) path.push({ date: at.date, alt: at.alt, az: at.az, dir: at.dir, km: at.km, mag: magnitude(at, sun) }); else if (path.length) break;
    }
    if (!any) return;
    const top = path.reduce((best, at) => (!best || at.alt > best.alt ? at : best), null);
    if (!top || top.alt < WORTH || path.at(-1).date - path[0].date < SHORTEST) { missed[dark ? "shadow" : "day"]++; return; }
    seen.push({ start: path[0], top, end: path.at(-1), path, mag: Math.min(...path.map(at => at.mag)), appears: path[0].alt > LOW + 3, fades: path.at(-1).alt > LOW + 3 });
  };
  for (let t = from.getTime(); t <= to.getTime(); t += step) {
    const p = propagate(orbit.rec, new Date(t))?.position; if (!p || !Number.isFinite(p.x)) break;
    const high = ecfToLookAngles({ latitude: place.lat * RAD, longitude: place.lon * RAD, height: 0 }, eciToEcf(p, gstime(new Date(t)))).elevation / RAD;
    if (high >= LOW) up ??= new Date(t);
    else { if (up) close(); // The next one is at least a good hour away, and far below the horizon nothing comes up soon.
      if (high < -35) t += 8 * MINUTE; }
  }
  if (up) close();
  return { seen, missed };
}

// ---- Words -------------------------------------------------------------------
const key = (date, place) => new Intl.DateTimeFormat("en-CA", { timeZone: place.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const daysTo = (date, place, now) => Math.round((Date.parse(key(date, place)) - Date.parse(key(now, place))) / DAY);
const weekday = (date, place) => new Intl.DateTimeFormat("en-US", { timeZone: place.zone, weekday: "long" }).format(date);
const hourOf = (date, place) => Number(new Intl.DateTimeFormat("en-US", { timeZone: place.zone, hour: "numeric", hourCycle: "h23" }).format(date));
/** "tonight at 6:12 PM", "tomorrow at 5:40 AM", "on Sunday at 6:12 PM", "on January 9 at 6:12 PM". */
export function passWhen(date, place, now) {
  const days = daysTo(date, place, now), at = clock(date, place);
  return days === 0 ? `${hourOf(date, place) >= 17 ? "tonight" : "today"} at ${at}` : days === 1 ? `tomorrow at ${at}` : days < 7 ? `on ${weekday(date, place)} at ${at}` : `on ${dateLabel(date, place)} at ${at}`;
}
/** The moment a day starts in that place, `days` from today. */
function dayStart(now, place, days) {
  const [y, m, d] = key(now, place).split("-").map(Number), wall = Date.UTC(y, m - 1, d + days); let at = wall;
  for (let i = 0; i < 2; i++) { const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: place.zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(new Date(at)).map(({ type, value }) => [type, Number(value)])); at += wall - Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute); }
  return new Date(at);
}
/** "tonight", "tomorrow", "on Friday", "this week", as the question had it. */
function dayWord({ days, span, part }, place, now) {
  if (span > 2) return "this week"; if (span) return "this weekend";
  const date = new Date(dayStart(now, place, days).getTime() + 12 * HOUR), base = days === 0 ? "tonight" : days === 1 ? "tomorrow" : days < 7 ? `on ${weekday(date, place)}` : `on ${dateLabel(date, place)}`;
  return part === "morning" ? days === 0 ? "this morning" : `${base} morning` : part === "evening" && days ? `${base} evening` : base;
}
export const long = pass => { const minutes = Math.round((pass.end.date - pass.start.date) / MINUTE); return minutes < 2 ? "about a minute" : `about ${minutes} minutes`; };
export const shine = pass => pass.mag < -2 ? "brighter than any star" : pass.mag < -0.5 ? "as bright as the brightest stars" : "about as bright as the stars of the Big Dipper";
/** The way it takes, in the order one sees it. */
function wayWords(pass, place) {
  const { start, top, end } = pass, first = pass.appears ? `It lights up ${whereText(start)}` : `It comes up in the ${compass(start.az)}`;
  const middle = top.date - start.date > 40 * SECOND && end.date - top.date > 25 * SECOND ? `, is highest at ${clock(top.date, place)}, ${whereText(top)},` : "";
  return `${first}${middle} and ${pass.fades ? `fades out ${whereText(end)}, in the Earth's shadow,` : `goes down in the ${compass(end.az)}`} at ${clock(end.date, place)}.`;
}
const LOOKS = pass => `Look for a light ${shine(pass)} that glides along without blinking.`;
/** Short or low: worth telling, and worth saying that a better one comes. */
const poor = pass => pass.top.alt < 30 || pass.end.date - pass.start.date < 2 * MINUTE, fine = pass => pass.top.alt >= 40 && pass.end.date - pass.start.date >= 2.5 * MINUTE;
/** One line of a list: "Sunday, January 3, 6:12 PM: 6 minutes, high in the south". */
export const passLine = (pass, place, now) => `${capital(passWhen(pass.start.date, place, now).replace(/^on /, ""))}, ${long(pass).replace("about ", "")}, ${whereText(pass.top)}`;

/**
 * The answer to parseStationAsk.
 * @returns {{text, said, pass, passes, date}} `pass` is the one that is told, null when there is none
 */
export function stationAnswer(request, orbit, place, now) {
  const from = new Date(now.getTime() - 12 * MINUTE), all = passesBetween(orbit, place, from, new Date(now.getTime() + AHEAD * DAY)), passes = all.seen.filter(pass => pass.end.date > now);
  const old = orbitAge(orbit, now) > 3 ? `\n\nThe newest orbit I have is from ${dateLabel(orbit.epoch, place)}, so the times can be off by a minute or more.` : "";
  // The note about the place belongs to the first answer, not to each one that follows it.
  const first = !request.after && !request.at, done = (text, pass = null, list = []) => ({ text: `${text}${list.length ? `\n\n${list.map(line => `- ${line}`).join("\n")}` : ""}${first ? guess : ""}${old}`, said: text.replace(/ [^.!?:]+:$/, ""), pass, passes, place, date: pass ? pass.top.date : now });
  const guess = place.guess ? `\n\nI took ${place.name}, the city of your time zone. If you are somewhere else, say “what about Denver” with your own town.` : "";
  const here = `from ${place.name}`, next = passes[0];
  const told = pass => `You can see it for ${long(pass)}. ${wayWords(pass, place)} ${LOOKS(pass)}`;
  const betterThan = pass => (poor(pass) && passes.find(each => each !== pass && fine(each))) || null, better = pass => { const good = betterThan(pass); return good ? ` A better one comes ${passWhen(good.start.date, place, now)}: ${long(good)}, ${whereText(good.top)}.` : ""; };
  const nothing = () => {
    const reach = all.seen.length + all.missed.day + all.missed.shadow;
    return !reach ? `The space station never comes high enough over ${place.name}: its path reaches only to 52 degrees north and south.`
      : `The space station can't be seen ${here} in the next ${AHEAD} days. It does pass over, but ${all.missed.day >= all.missed.shadow ? "while the sky is too light" : "in the Earth's shadow, where it is dark"}. That changes from week to week, so ask me again in a few days.`;
  };
  // The pass she told a moment ago, and the one after it.
  if (request.after) { const later = passes.find(pass => pass.start.date.getTime() > request.after + 10 * MINUTE); return later ? done(`The one after that is ${passWhen(later.start.date, place, now)}. ${told(later)}`, later) : done(`I know of no later one ${here}. I look ${AHEAD} days ahead, because the station's orbit is changed a little now and then.`); }
  const same = request.at ? passes.find(pass => Math.abs(pass.start.date - request.at) < 10 * MINUTE) : null;
  if (request.about) {
    const pass = same ?? next; if (!pass) return done(nothing()); const when = passWhen(pass.start.date, place, now);
    if (request.about === "where") return done(`${capital(when)} look ${pass.appears ? whereText(pass.start) : `to the ${compass(pass.start.az)}, just above the houses`}. ${wayWords(pass, place)} ${LOOKS(pass)}`, pass);
    if (request.about === "long") return done(`For ${long(pass)}, from ${clock(pass.start.date, place)} to ${clock(pass.end.date, place)}.`, pass);
    if (request.about === "bright") return done(`It will be ${shine(pass)}. Your own eyes are all you need: a telescope can hardly follow it.`, pass);
    return done(`It starts ${when}. Go out a few minutes earlier, so your eyes get used to the dark.`, pass);
  }
  if (request.remind && same) return done(`It comes ${passWhen(same.start.date, place, now)}. ${told(same)}`, same);
  if (next && next.start.date <= now) {
    const here_ = stationAt(orbit, now, place);
    return done(`${request.now || "days" in request ? "Yes, right now!" : "Right now!"} Look ${whereText(here_)}: it moves toward the ${compass(next.end.az)}, and you can see it until ${clock(next.end.date, place)}.`, next);
  }
  if (!next) return done(nothing());
  if (request.now) return done(`Not at the moment. You can next see it ${here} ${passWhen(next.start.date, place, now)}. ${told(next)}`, next);
  if ("days" in request) {
    const begin = dayStart(now, place, request.days), early = request.part === "morning", late = request.part === "evening", start = late ? begin.getTime() + 15 * HOUR : begin.getTime(), last = early ? begin.getTime() + 12 * HOUR : begin.getTime() + (request.span ?? 1) * DAY + 4 * HOUR, word = dayWord(request, place, now);
    if (start > now.getTime() + AHEAD * DAY) return done(`That is too far ahead: the station's orbit is changed a little now and then, so I look only ${AHEAD} days ahead. The next time ${here} is ${passWhen(next.start.date, place, now)}.`, next);
    const then = passes.filter(pass => pass.start.date >= start && pass.start.date < last);
    if (!then.length) { const over = request.span ? null : passesBetween(orbit, place, new Date(Math.max(start, now)), new Date(last)).missed; return done(`Not ${word}.${over?.day && !over.shadow ? " It does pass over, but while the sky is too light." : over?.shadow ? " It does pass over, but in the Earth's shadow, where it can't be seen." : ""} The next time you can see it ${here} is ${passWhen(next.start.date, place, now)}. ${told(next)}`, next); }
    const best = request.span ? then.toSorted((a, b) => b.top.alt - a.top.alt)[0] : then[0], rest = then.filter(pass => pass !== best);
    return done(`${request.span && rest.length ? `You can see the space station ${here} ${then.length} times ${word}. The best is ${passWhen(best.start.date, place, now)}.` : `You can see the space station ${here} ${passWhen(best.start.date, place, now)}.`} ${told(best)}${rest.length ? request.span ? " The others:" : " It comes around once more:" : ""}`, best, rest.slice(0, 6).map(pass => passLine(pass, place, now)));
  }
  const rest = passes.slice(1, 5).filter(pass => pass !== betterThan(next)).slice(0, 3);
  return done(`You can next see the space station ${here} ${passWhen(next.start.date, place, now)}. ${told(next)}${better(next)}${rest.length ? " Other times:" : ""}`, next, rest.map(pass => passLine(pass, place, now)));
}
/** What a reminder before a pass says, and when: { text, due }, or null when it is too late for one. */
export function passReminder(pass, place, now, ahead = 10) {
  const due = new Date(pass.start.date.getTime() - ahead * MINUTE); if (due <= now) return null;
  return { text: `go out and see the space station at ${clock(pass.start.date, place)}, ${pass.appears ? whereText(pass.start) : `low in the ${compass(pass.start.az)}`}`, due };
}
