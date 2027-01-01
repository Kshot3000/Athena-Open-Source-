/**
 * WEATHER-ASK-2: answers that look across the days of the forecast.
 *
 * Pure module. "Which day is the warmest", "when is the next sunny day",
 * "will it be warmer tomorrow", "will it get above 80", and two towns side by
 * side. Every figure comes from the forecast; what it lacks gives null, and
 * the plain forecast is said instead.
 */
import { daysAsked, degrees, placeLabel, placeTime, skyFor, usesFahrenheit, wind } from "./now-feeds.mjs";

const DAY = 24, and = items => new Intl.ListFormat("en").format(items);
const capital = text => text.charAt(0).toUpperCase() + text.slice(1), percent = value => `${Math.round(value)}%`;
const have = value => value !== null && value !== undefined, numbers = values => values.filter(have);
const isWet = code => code >= 51, isSnow = code => (code >= 71 && code <= 77) || code === 85 || code === 86, isStorm = code => code >= 95;
const FITS = { rain: code => isWet(code) && !isSnow(code), snow: isSnow, storm: isStorm }, CALLED = { rain: "rain", snow: "snow", storm: "thunderstorms" };
const max = values => (numbers(values).length ? Math.max(...numbers(values)) : null), min = values => (numbers(values).length ? Math.min(...numbers(values)) : null);

/** The days as this file counts them: each with its own hours and its daylight. */
function calendar(w) {
  const all = w.ahead ?? w.hours, hourOf = ms => Math.round((ms / 1000 + w.offset) / 3600);
  return w.days.slice(0, 7).map((d, i) => {
    const start = Math.round((d.time / 1000 + w.offset) / 3600), hours = all.filter(h => { const n = hourOf(h.time) - start; return n >= 0 && n < DAY; });
    const light = hours.filter(h => { const n = hourOf(h.time) - start; return n >= 8 && n < 19; }), clear = light.filter(h => h.code !== null && h.code <= 2).length;
    // The night that follows the day: this morning's low is over by now.
    const night = all.filter(h => { const n = hourOf(h.time) - start; return n >= 18 && n < 30; });
    return { ...d, i, hours, light, night: i && night.length < 12 ? null : min(night.map(h => h.temp)), name: i === 0 ? "today" : i === 1 ? "tomorrow" : placeTime(d.time, w.offset, { weekday: "long" }), sunny: light.length >= 3 ? clear / light.length : null };
  });
}
/** "Tomorrow and on Thursday and Friday." */
const listDays = days => { const near = days.filter(d => d.i < 2).map(d => d.name), far = days.filter(d => d.i > 1).map(d => d.name); return and([...near, ...(far.length ? [`on ${and(far)}`] : [])]); };
const chanceOf = value => `${/^(?:8|11$|18$)/.test(String(Math.round(value))) ? "an" : "a"} ${percent(value)} chance`;
const onDay = d => (d.i < 2 ? d.name : `on ${d.name}`);
/** 1 when it is likely that day, .5 when it may, 0 when not, null when the forecast does not say. */
function chanceOn(d, want) {
  if (want === "sun") return d.sunny === null ? null : d.sunny >= .6 && (d.rain ?? 0) < 50 ? 1 : d.sunny >= .35 && (d.rain ?? 0) < 50 ? .5 : 0;
  if (!have(d.rain) && !d.hours.some(h => have(h.rain))) return null;
  // Before tonight, today's own figure can be about a shower that is over.
  const most = max(d.hours.map(h => h.rain)) ?? d.rain;
  if (want === "dry") return most < 30 ? 1 : most < 50 ? .5 : 0;
  const right = max(d.hours.filter(h => FITS[want](h.code)).map(h => h.rain)) ?? 0; return right >= 50 ? 1 : right >= 30 ? .5 : 0;
}
/** What speaks against being outside in these hours; empty is a good day. */
function against(hours) {
  const rain = max(hours.map(h => h.rain)) ?? 0, high = max(hours.map(h => h.temp)), blow = max(hours.map(h => h.wind)) ?? 0;
  return [...(rain >= 50 ? ["rain or snow is likely"] : rain >= 30 ? ["it may rain or snow"] : []), ...(high >= 33 ? ["it gets very hot"] : high < 3 ? ["it stays very cold"] : high < 11 ? ["it stays cold"] : []), ...(blow >= 39 ? ["the wind is strong"] : [])];
}
/** How unpleasant a day is by daylight; lower is better. */
const bother = d => { const pool = d.light.length ? d.light : d.hours; return pool.length ? pool.reduce((sum, h) => sum + (h.rain ?? 0) + Math.abs(h.temp - 19) * 2 + Math.max(0, (h.wind ?? 0) - 20), 0) / pool.length : null; };

/** The answer to a question about the days, or null. `span` finds the hours of a part of a day. */
export function dayAnswer(place, w, said, span) {
  const { about = "", want = "", when = "now", part = "" } = said, where = placeLabel(place), f = usesFahrenheit(place), t = value => degrees(value, f), shown = value => Math.round(f ? value * 9 / 5 + 32 : value);
  const all = calendar(w); if (!all.length) return null;
  const asked = daysAsked(w, when).map(i => all[i]).filter(Boolean), days = ["pick", "nice"].includes(about) && !said.night && !all[0].light.length ? all.slice(1) : all, pool = when === "week" ? days : asked.length ? asked : when === "now" ? [all[0]] : []; if (!pool.length) return null;
  const many = pool.length > 1, over = when === "week" ? `in the next ${pool.length} days` : when === "weekend" ? "this weekend" : onDay(pool[0]);
  const line = d => `high ${t(d.high)}, low ${t(d.low)}${have(d.rain) ? `, ${percent(d.rain)} chance of rain or snow` : ""}`;

  if (about === "alert") {
    const storm = all.find(d => chanceOn(d, "storm") >= .5), gale = all.find(d => (d.gusts ?? 0) >= 75);
    const seen = storm ? `The forecast does have thunderstorms in ${where} ${onDay(storm)}.` : gale ? `The forecast does have gusts to ${wind(gale.gusts, f)} in ${where} ${onDay(gale)}.` : `The forecast itself shows no thunderstorms in ${where} in the next ${all.length} days.`;
    return `I can't see official warnings, so I can't tell you whether one is out. ${place.code === "US" ? "Look at weather.gov or your phone's emergency alerts" : "Look at your national weather service"}. ${seen}`;
  }
  if (about === "pick") {
    const day = said.night ? "night" : "day", rules = {
      warm: [d => d.high, 1, "warmest", d => `up to ${t(d.high)}`], cold: [d => (said.night ? d.night : d.high), -1, "coldest", d => (said.night ? `down to ${t(d.night)}` : `no more than ${t(d.high)}`)],
      wind: [d => d.wind, 1, "windiest", d => `up to ${wind(d.wind, f)}`], rain: [d => d.rain, 1, "wettest", d => `${percent(d.rain)} chance of rain or snow`], dry: [d => d.rain, -1, "driest", d => `${percent(d.rain)} chance of rain or snow`],
      snow: [d => d.snow, 1, "snowiest", d => (f ? `about ${(d.snow / 2.54).toFixed(1)} inches` : `about ${Number(d.snow.toFixed(1))} cm`)], sun: [d => d.sunny, 1, "sunniest", d => `clear to partly cloudy for about ${percent(d.sunny * 100)} of the daylight, high ${t(d.high)}`],
    }, [value, sign, word, tell] = rules[want] ?? [];
    if (said.night && !["warm", "cold"].includes(want)) return null;
    if (said.night && want === "warm") return pickOf(d => d.night, 1, "warmest", d => `no lower than ${t(d.night)}`);
    return value ? pickOf(value, sign, word, tell) : null;
    function pickOf(value, sign, word, tell) {
      const known = pool.filter(d => have(value(d))).sort((a, b) => sign * (value(b) - value(a)) || a.i - b.i); if (known.length < 2) return null;
      if (want === "snow" && value(known[0]) <= 0) return `The forecast shows no snow in ${where} ${over}.`;
      if (want === "rain" && value(known[0]) < 30) return `No day stands out as wet in ${where} ${over}. The highest chance of rain or snow is ${percent(value(known[0]))}, ${onDay(known[0])}.`;
      // Days that read the same are named together, so the first of them is not made special.
      const same = known.filter(d => tell(d) === tell(known[0])), next = known.find(d => !same.includes(d) && (want !== "snow" || value(d) > 0)); if (!next && same.length === known.length) return `Every ${day} looks about the same in ${where} ${over}: ${tell(known[0])}.`;
      const called = d => (!said.night ? d.name : d.i ? `${d.name} night` : "tonight"), names = same.map(called);
      return `The ${word} ${day}${same.length > 1 ? "s" : ""} in ${where} ${over} ${same.length > 1 ? "are" : "is"} ${and(names)}: ${tell(known[0])}.${next ? ` Next comes ${called(next)}, ${tell(next)}.` : ""}`;
    }
  }
  if (about === "next") {
    const word = { sun: "sunny", dry: "dry", rain: "rainy", snow: "snowy" }[want]; if (!word) return null;
    const known = all.filter(d => chanceOn(d, want) !== null), now = known[0]?.i === 0 && chanceOn(known[0], want) === 1, hit = known.find(d => d.i > 0 && chanceOn(d, want) === 1); if (!known.length) return null;
    const maybe = known.filter(d => d.i > 0 && chanceOn(d, want) === .5)[0];
    if (hit) return `${now ? `Today already looks ${word} in ${where}. After that comes ${hit.name}` : `The next ${word} day in ${where} looks like ${hit.name}`}: ${line(hit)}.`;
    return `${now ? `Today looks ${word} in ${where}, but after that no clearly ${word} day shows up` : `No clearly ${word} day shows up in ${where}`} ${over}.${maybe ? ` ${capital(maybe.name)} comes closest: ${line(maybe)}.` : ""}`;
  }
  if (about === "days") {
    const known = pool.filter(d => chanceOn(d, want) !== null); if (!known.length) return null;
    const sure = known.filter(d => chanceOn(d, want) === 1), maybe = known.filter(d => chanceOn(d, want) === .5);
    if (want === "dry" && said.yes) {
      const wet = known.filter(d => chanceOn(d, "dry") === 0);
      return wet.length ? `No, rain or snow is likely in ${where} ${listDays(wet)}.${maybe.length ? ` It may also be wet ${listDays(maybe)}.` : ""}` : maybe.length ? `Mostly. In ${where} it may rain or snow ${listDays(maybe)}, and the rest of the time looks dry.` : `Yes, it looks dry in ${where} ${over}. The chance of rain or snow stays under 30%.`;
    }
    const good = ["dry", "sun"].includes(want), name = good ? (want === "dry" ? "dry" : "sunny") : CALLED[want], be = want === "storm" ? "are" : "is";
    const count = known.length > 1 && sure.length > 1 ? `, ${sure.length} of the ${known.length} days` : "";
    if (!sure.length) return `${good ? `No day looks clearly ${name}` : `No day has likely ${name}`} in ${where} ${over}.${maybe.length ? ` ${good ? "It may be partly so" : "There is a chance"} ${listDays(maybe)}.` : ""}`;
    return `${good ? `It looks ${name}` : `${capital(name)} ${be} likely`} in ${where} ${listDays(sure)}${count}.${maybe.length ? ` ${good ? "Less clear" : "There is also a chance"} ${listDays(maybe)}.` : ""}`;
  }
  if (about === "turn") {
    const warm = want === "warm", today = all[0], rest = all.slice(1), gap = d => (warm ? d.high - today.high : today.high - d.high), hit = rest.find(d => gap(d) >= 3); if (!rest.length) return null;
    const best = rest.reduce((a, b) => (gap(b) > gap(a) ? b : a));
    if (hit) return `It gets clearly ${warm ? "warmer" : "cooler"} in ${where} ${onDay(hit)}: a high of ${t(hit.high)}, against ${t(today.high)} today.${best.i !== hit.i && shown(best.high) !== shown(hit.high) ? ` The ${warm ? "warmest" : "coolest"} is ${best.name}, at ${t(best.high)}.` : ""}`;
    return `Not much changes in ${where} ${over}. Today's high is ${t(today.high)}, and the ${warm ? "warmest" : "coolest"} of the days after it is ${best.name}, at ${t(best.high)}.`;
  }
  if (about === "than") {
    const day = pool[0], today = all[0]; if (day.i === 0) return null;
    if (want === "wind") { if (!have(day.wind) || !have(today.wind)) return null; const more = Math.round(day.wind - today.wind); return `${more >= 5 ? "Yes, more wind" : more <= -5 ? "No, less wind" : "About the same wind"} in ${where} ${onDay(day)}: up to ${wind(day.wind, f)}, against ${wind(today.wind, f)} today.`; }
    const gap = shown(day.high) - shown(today.high), warm = want === "warm";
    return `${Math.abs(gap) < 2 ? "About the same" : (gap > 0) === warm ? `Yes, ${warm ? "warmer" : "colder"}` : `No, ${warm ? "colder" : "warmer"}`} in ${where} ${onDay(day)}: a high of ${t(day.high)}, against ${t(today.high)} today. The low is ${t(day.low)}, against ${t(today.low)}.`;
  }
  if (about === "limit") {
    const under = said.way === "under", unit = said.unit ?? (f ? "f" : "c"), limit = Math.round(unit === (f ? "f" : "c") ? said.limit : f ? said.limit * 9 / 5 + 32 : (said.limit - 32) * 5 / 9);
    const passes = value => (under ? (said.even ? value <= limit : value < limit) : said.even ? value >= limit : value > limit), side = `${said.even ? "to" : under ? "below" : "above"} ${limit}°`;
    if (said.still) return have(w.temp) ? `${passes(shown(w.temp)) ? "Yes" : "No"}, it is ${t(w.temp)} in ${where} right now.` : null;
    // "Will it get below 20 today": the night to come, not the morning that has gone.
    if (part || said.hour !== undefined || under && when === "now") {
      const at = span(w, part || said.hour !== undefined ? said : { ...said, part: "night" }), top = at && (under ? min : max)(at.hours.map(h => h.temp)); if (!at || !have(top)) return null;
      return `${passes(shown(top)) ? "Yes" : "No"}, ${at.one ? "it should be" : under ? "the lowest is" : "the highest is"} ${t(top)} in ${where} ${at.name}.`;
    }
    const value = d => shown(under ? (many && have(d.night) ? d.night : d.low) : d.high), night = d => (d.i ? `${onDay(d)} night` : "tonight"), hits = pool.filter(d => passes(value(d))), most = pool.reduce((a, b) => (under ? value(b) < value(a) : value(b) > value(a)) ? b : a), word = under ? "low" : "high";
    if (!many) return `${hits.length ? "Yes" : "No"}, the ${word} in ${where} ${over} is ${t(under ? most.low : most.high)}.`;
    return hits.length ? `Yes, it gets ${side} in ${where} ${hits.length === pool.length ? under ? "every night" : "every day" : under ? and(hits.map(night)) : listDays(hits)}. The ${under ? "lowest" : "highest"} is ${value(most)}°, ${under ? night(most) : onDay(most)}.` : `No, it does not get ${side} in ${where} ${over}. The ${under ? "lowest" : "highest"} is ${value(most)}°, ${under ? night(most) : onDay(most)}.`;
  }
  if (about === "between") {
    const pair = said.days.map(day => (day === "now" ? all[0] : all[daysAsked(w, day)[0]])), [a, b] = pair; if (!a || !b || a === b) return null;
    const score = { warm: d => -d.high, cold: d => d.high, wind: d => -(d.wind ?? 0), dry: d => d.rain ?? 0, sun: d => -(d.sunny ?? 0) }[want] ?? bother, [x, y] = pair.map(score); if (!have(x) || !have(y)) return null;
    const near = Math.abs(x - y) < ({ warm: 1, cold: 1, wind: 5, sun: .1 }[want] ?? 5), [first, second] = x <= y ? [a, b] : [b, a], word = { warm: "warmer", cold: "colder", wind: "windier", dry: "drier", sun: "sunnier" }[want] ?? "better";
    return `${near ? `There is little between them in ${where}` : `${capital(first.name)} looks ${word} in ${where}`}. ${[first, second].map(d => `${capital(d.name)}: ${skyFor(d.code).label.toLowerCase()}, ${line(d)}.`).join(" ")}`;
  }
  if (about === "water") {
    const two = all.slice(pool[0].i, pool[0].i + 2), mm = numbers(two.map(d => d.wet)).reduce((a, b) => a + b, 0), chance = max(two.map(d => d.rain)); if (!numbers(two.map(d => d.wet)).length || chance === null) return null;
    const days = and(two.map(d => d.name)), rain = f ? `${(mm / 25.4).toFixed(1)} inches` : `${Math.round(mm)} mm`;
    if (two[0].low <= 0) return `Better not in ${where}: it gets down to ${t(two[0].low)} ${onDay(two[0])}, so the water could freeze.`;
    return mm >= 5 && chance >= 50 ? `You can most likely skip it: about ${rain} of rain is forecast in ${where} for ${days}.` : `The sky won't do it for you: little or no rain is forecast in ${where} for ${days}${chance >= 30 ? `, though there is ${chanceOf(chance)} of some` : ""}. Water it if the soil is dry.`;
  }
  if (about === "clothes") {
    const at = span(w, said), hours = !at ? [] : at.part || at.one ? at.hours : at.hours.filter(h => pool.some(d => d.light.includes(h))), use = hours.length ? hours : at?.hours ?? []; if (!use.length) return null;
    const high = max(use.map(h => h.temp)), low = min(use.map(h => h.temp)), rain = max(use.map(h => h.rain)) ?? 0, snow = use.some(h => isSnow(h.code) && (h.rain ?? 0) >= 30), clear = use.filter(h => h.code !== null && h.code <= 2).length / use.length, range = shown(high) === shown(low) ? t(high) : `between ${t(low)} and ${t(high)}`;
    const verdict = { rain: rain >= 50 ? "Yes, rain or snow is likely" : rain >= 25 ? "It is worth taking, just in case" : "You can most likely go without", light: high >= 22 ? "Yes, it is warm enough" : high >= 17 ? "Only if you don't mind it cool" : "Better not, it is too cool", warm: low < 4 ? "Yes, wrap up warm" : low < 9 ? "It could be welcome" : "You can most likely go without",
      sun: clear >= .4 ? "Yes, take them" : "You can most likely go without", boots: snow ? "Yes, snow is in the forecast" : rain >= 50 ? "Yes, it is likely to be wet" : rain >= 30 ? "Perhaps, it may be wet" : "You can most likely go without" }[said.item];
    if (said.item === "jacket") {
      const late = at.part || at.one || many ? null : min(at.hours.filter(h => { const n = ((Math.round((h.time / 1000 + w.offset) / 3600) % DAY) + DAY) % DAY; return n >= 19; }).map(h => h.temp));
      const word = low < 7 ? "Yes, a warm one" : low < 15 ? "Yes, take one" : low < 19 ? "A light one is enough" : have(late) && late < 15 ? "Not by day, but take one for the evening" : "No, you can go without";
      return `${word}. In ${where} ${at.name} it is ${range}${have(late) && late < 15 && low >= 15 ? `, and ${t(late)} later in the evening` : ""}, with ${chanceOf(rain)} of rain or snow.`;
    }
    return verdict ? `${verdict}. In ${where} ${at.name} it is ${range}${said.item === "sun" ? `, and ${clear >= .4 ? "mostly clear for part of the day" : "mostly cloudy"}` : `, with ${chanceOf(rain)} of rain or snow`}.` : null;
  }
  // "Nice this weekend?" and "sunny all week?" have an answer for every day.
  if (about === "nice" && many) {
    const verdicts = pool.map(d => [d, against(d.light.length ? d.light : d.hours)]), good = verdicts.filter(([, list]) => !list.length).map(([d]) => d), bad = verdicts.filter(([, list]) => list.length);
    const reasons = [...new Set(bad.map(([, list]) => list[0]))].map(reason => `${capital(reason)} ${listDays(bad.filter(([, list]) => list[0] === reason).map(([d]) => d))}.`).join(" ");
    if (!good.length) return `No really good day in ${where} ${over}. ${reasons}`;
    return `${bad.length ? `It looks good in ${where} ${listDays(good)}` : `Yes, it looks good in ${where} ${over}`}, up to ${t(max(good.map(d => d.high)))}.${bad.length ? ` ${reasons}` : ""}`;
  }
  if (about === "sky" && many) return pool.some(d => d.code === null) ? null : `${capital(over)} in ${where}: ${pool.map(d => `${d.name} ${skyFor(commonest(d) ?? d.code).label.toLowerCase()}${have(d.rain) && d.rain >= 30 ? ` (${percent(d.rain)} chance of rain or snow)` : ""}`).join(", ")}.`;
  return null;
}
/** The sky of most of the daylight: a day's own code is its worst hour. */
function commonest(d) {
  const count = new Map(); for (const h of d.light) if (h.code !== null) count.set(h.code, (count.get(h.code) ?? 0) + 1);
  return count.size ? [...count].reduce((a, b) => (b[1] > a[1] ? b : a))[0] : null;
}

/** Two towns side by side, in the degrees of the first. Each is [place, forecast]. */
export function pairWords(one, two, said) {
  const { when = "now", want = "" } = said, f = usesFahrenheit(one[0]), t = value => degrees(value, f), shown = value => Math.round(f ? value * 9 / 5 + 32 : value);
  const far = when !== "now", rows = [one, two].map(([place, w]) => { const day = w.days[far ? daysAsked(w, when)[0] : 0]; return { place, w, day, name: placeLabel(place), temp: far ? day?.high : w.temp, code: far ? day?.code : w.code, wind: far ? day?.wind : w.wind }; }), [a, b] = rows;
  const day = when === "now" || when === "week" ? "" : when === "tomorrow" ? " tomorrow" : when === "weekend" ? " this weekend" : a.day ? ` on ${placeTime(a.day.time, a.w.offset, { weekday: "long" })}` : "";
  if (far && when !== "week" && rows.some(r => !r.day)) return `The forecast reaches 7 days, so it does not cover ${when.replace(/[a-z]+(?= \d|$)/, capital)} yet. Right now it's ${t(a.w.temp)} in ${a.name} and ${t(b.w.temp)} in ${b.name}.`;
  if (when === "week") for (const r of rows) { r.day = r.w.days.reduce((x, y) => (y.high > x.high ? y : x)); r.temp = max(r.w.days.map(d => d.high)); r.wind = max(r.w.days.map(d => d.wind)); }
  const lead = () => {
    if (want === "wind") {
      if (!have(a.wind) || !have(b.wind)) return "";
      const [x, y] = a.wind >= b.wind ? [a, b] : [b, a];
      return x.wind - y.wind < 3 ? `The wind is about the same in both${day}. ` : `${x.name} is windier${day}: ${wind(x.wind, f)}, against ${wind(y.wind, f)} in ${y.name}. `;
    }
    const gap = shown(a.temp) - shown(b.temp), word = want === "cold" ? "colder" : "warmer", first = (gap > 0) === (word === "warmer") ? a : b;
    return gap === 0 ? `It is ${t(a.temp)} in both ${a.name} and ${b.name}${day}. ` : `${first.name} is ${Math.abs(gap)}° ${word}${day || (when === "week" ? " at its warmest in the next 7 days" : " right now")}. `;
  };
  const part = r => {
    if (when !== "week") return `${r.name}: ${far ? "" : `${t(r.temp)}, `}${skyFor(r.code).label.toLowerCase()}, high ${t(r.day.high)}, low ${t(r.day.low)}${have(r.day.rain) ? `, ${percent(r.day.rain)} chance of rain or snow` : ""}.`;
    const wet = r.w.days.filter(d => (d.rain ?? 0) >= 50).map(d => placeTime(d.time, r.w.offset, { weekday: "long" }));
    return `${r.name}: highs from ${t(min(r.w.days.map(d => d.high)))} to ${t(r.temp)}, ${wet.length ? `rain or snow likely on ${and(wet)}` : "no day with likely rain or snow"}.`;
  };
  return `${lead()}${part(a)} ${part(b)}`;
}
