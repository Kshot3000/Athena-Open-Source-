// ANSWER-SCENES-1: her answer, shown in the space around her. Owner,
// 2026-12-22: "How can we make her the most impressive GUI": he chose answers
// as scenes. A forecast changes the sky and floats beside her; a price draws
// its own line in her starlight.
//
// Every number and mark comes from the lookup that answered (now-view.mjs),
// with its source and time. The chart is a real, readable chart: her stars
// only light the line that is already there.

import { aheadLabel, changeText, curveOf, dayAhead, dayDetail, dayShort, daysAsked, degrees, direction, placeLabel, priceText, skyFor, skyAlone, stamp, usesFahrenheit, weatherDetail } from "./now-feeds.mjs";
import { AIR_SOURCE, airPicture } from "./air.mjs";
import { bothWays, figure, inWords, moneyName, sharedWords } from "./money-abroad.mjs";
import { lineChart, nowThing, skyMark, warmth, weatherSky } from "./now-draw.mjs";
import { LOCALE } from "./language.mjs";

export const RIBBON = 128;    // points of the line her stars follow
const TILES = 7;              // days shown

/** What a finished lookup looks like as a scene, or null when it has none. */
export function sceneOf({ kind, data, when = "now", tell = false, asked = {} } = {}) {
  const item = data?.items?.[0];
  if (!item) return null;
  const from = source => `${source} · ${data.stale ? "older copy from " : ""}${stamp(data.at)}`;
  if (kind === "weather") {
    const f = usesFahrenheit(data.place), ahead = dayAhead(item, when), asked = daysAsked(item, when), sky = skyFor((ahead ?? item).code);
    return {
      kind, tell, sky: { icon: sky.icon, day: !!ahead || item.day }, title: placeLabel(data.place), note: data.place.guess ? "Guessed from your time zone" : "",
      big: degrees(ahead ? ahead.high : item.temp, f), under: ahead ? aheadLabel(item, ahead, when) : skyAlone(item.code), way: "", facts: ahead ? dayDetail(data.place, item, ahead) : weatherDetail(data.place, item), source: from("Open-Meteo"),
      line: { ...curveOf(item, when), rest: 0, soft: true, tone: warmth, format: v => degrees(v, f) },
      days: item.days.slice(0, TILES).map((day, i) => ({ name: i ? dayShort(day.time, item.offset, LOCALE) : "Today", ...skyFor(day.code), label: skyAlone(day.code),
        high: degrees(day.high, f), low: degrees(day.low, f), rain: day.rain ? `${Math.round(day.rain)}%` : "", asked: !!i && asked.includes(i) })),
    };
  }
  if (kind === "air") {
    const look = airPicture(item, asked);
    return { kind, tell, sky: null, thing: asked.about === "pollen" ? "pollen" : "air", title: placeLabel(data.place), note: `${look.title}${data.place.guess ? " · Guessed from your time zone" : ""}`, big: look.big, word: look.word, under: look.under, way: look.way,
      facts: look.facts, source: from(AIR_SOURCE), line: look.line ?? { values: [] }, days: [] };
  }
  if (kind === "price") {
    const coin = item.kind === "coin", money = value => priceText({ ...item, price: value }), fact = (name, value) => value === null || value === undefined ? [] : [[name, money(value)]];
    const last = item.line.length - 1, way = by => !by ? "" : by > 0 ? "up" : "down";
    return {
      kind, tell, sky: null, thing: coin ? "coin" : { up: "up", down: "down" }[item.change === null ? "" : direction(item.change)] ?? "markets", title: item.name, note: item.type === "INDEX" || item.symbol === item.name ? "" : item.symbol, big: priceText(item),
      under: item.change === null ? "" : `${changeText(item.change)} ${coin ? "in 24 hours" : "from the previous close"}`, way: item.change === null ? "" : direction(item.change),
      facts: [...fact(coin ? "24-hour high" : "High", item.high), ...fact(coin ? "24-hour low" : "Low", item.low), ...fact("Previous close", item.before || null)],
      source: `${from(item.source)}. Prices can be delayed. Not financial advice.`,
      line: { way: way(coin ? item.line.at(-1) - item.line[0] : item.change), name: `${item.name}, ${item.span}`, values: item.line, rest: last, format: money,
        label: i => i === last ? "Latest" : coin ? `${((last - i) / last * 7).toFixed(1)} days ago` : "Latest session", ends: coin ? ["7 days ago", "Now"] : ["Latest session", ""] },
      days: [],
    };
  }
  if (kind === "fx") {
    return {
      kind, pairs: true, sky: null, thing: "fx", title: inWords(item.amount, item.from), note: "", big: figure(item.value, item.to), under: moneyName(item.to, item.value), way: "",
      facts: [...bothWays(item), ["As of", stamp(item.time)]], source: `${from(item.source)}.${sharedWords(item) || " Banks and card companies usually give a little less."}`,
      line: { name: `1 ${moneyName(item.one, 1)} in ${moneyName(item.other)}`, values: item.line, rest: item.line.length - 1, format: value => figure(value, item.other),
        label: i => i === item.line.length - 1 ? "Latest" : "Latest session", ends: [`1 ${moneyName(item.one, 1)} in ${moneyName(item.other)}, latest session`, ""] },
      days: [],
    };
  }
  return null;
}

/** The line as heights from 0 to 255 for her stars to follow, or null. */
export function ribbonOf(values) {
  if (!(values?.length > 1) || !values.every(Number.isFinite)) return null;
  const low = Math.min(...values), span = Math.max(...values) - low || 1;
  return Uint8Array.from({ length: RIBBON }, (_, i) => {
    const at = i / (RIBBON - 1) * (values.length - 1), before = Math.floor(at), after = Math.min(values.length - 1, before + 1);
    return Math.round((values[before] + (values[after] - values[before]) * (at - before) - low) / span * 255);
  });
}

export function createScene(box, sky, { close, more, talk }) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, run, className) => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", run); return node; };
  const degreesOf = day => { const both = make("span"); both.append(make("b", "", day.high), " ", make("span", "scene-low", day.low)); return both; };
  let chart = null, heights = null, paintSky = null, told = "";

  function show(scene, words) {
    const head = make("header"), shut = button("×", close, "oly-round"), big = make("p", "scene-big", scene.big), under = make("p", "scene-under", scene.under);
    shut.setAttribute("aria-label", "Close this answer");
    head.append(make("h2", "", scene.title), make("small", "", scene.note), shut);
    under.dataset.way = scene.way; big.toggleAttribute("data-word", !!scene.word); big.style.setProperty("--figures", scene.big.length); big.toggleAttribute("data-long", scene.big.length > 8);
    const facts = make("dl", "scene-facts"); facts.toggleAttribute("data-pairs", !!scene.pairs);
    for (const [name, value] of scene.facts) { const pair = make("div"); pair.append(make("dt", "", name), make("dd", "", value)); facts.append(pair); }
    // The big number says it; the full sentence is what she speaks. Asked when
    // the rain stops, only the sentence answers, so it stands there to read.
    const top = make("div", "scene-top"), about = make("div");
    about.append(under, facts);
    top.append(big, about);
    if (scene.sky || scene.thing) { const thing = scene.sky ? skyMark(scene.sky.icon, scene.sky.day) : nowThing(scene.thing); thing.classList.add("scene-thing"); big.before(thing); }
    const parts = [head, make("p", scene.tell ? "scene-said" : "sr-only", words), top];
    heights = ribbonOf(scene.line.values); chart = null;
    if (heights) {
      const ends = make("div", "scene-ends");
      ends.setAttribute("aria-hidden", "true");
      ends.append(...scene.line.ends.map(text => make("span", "", text)));
      chart = lineChart(scene.line.values, { ...scene.line, peaks: true });
      // Green or warm as the words above it, where the line tells the same time as they do.
      if (scene.line.way) chart.dataset.way = scene.line.way;
      parts.push(chart, ends);
    }
    if (scene.days.length) {
      const days = make("ul", "scene-days");
      scene.days.forEach((day, i) => {
        const tile = make("li");
        tile.style.setProperty("--i", i); tile.toggleAttribute("data-asked", !!day.asked);
        const name = make("span", "", day.name); name.translate = !i;
        tile.append(name, skyMark(day.icon), make("span", "sr-only", day.label), degreesOf(day), make("small", "", day.rain));
        days.append(tile);
      });
      parts.push(days);
    }
    const foot = make("footer");
    foot.append(make("small", "", scene.source), button("Back to the chat", talk, "oly-button"), button("More", more, "oly-button"));
    box.replaceChildren(...parts, foot);
    box.setAttribute("aria-label", `${scene.title}: her answer`);
    box.hidden = false;
    box.scrollTop = 0;
    paintSky = scene.sky ? weatherSky(sky, scene.sky.icon, scene.sky.day, { spread: 3, size: 1.8, sharpness: .6 }) : null;
    told = scene.sky?.icon ?? "";
    sky.dataset.on = String(Boolean(paintSky));
  }
  function hide() {
    box.hidden = true;
    box.replaceChildren();
    sky.dataset.on = "false";
    chart = heights = null;
  }
  return {
    show, hide,
    get open() { return !box.hidden; },
    /** WEATHER-3D-1: whether the sky is painted here, or Olympus behind it has the weather itself. */
    flat(here) { if (box.hidden) return false; const on = String(Boolean(paintSky) && here); if (sky.dataset.on !== on) sky.dataset.on = on; return here; },
    /** The name of the weather it shows, or "". */
    get weather() { return box.hidden ? "" : told; },
    /** The sky keeps falling while it fades out. */
    paint(ms) { if (paintSky && (box.hidden ? getComputedStyle(sky).opacity > .01 : true)) paintSky(ms); else if (box.hidden) paintSky = null; },
    /** Where the line is on `stage`, for her stars, as lineChart draws it. */
    ribbon(stage) {
      if (!chart) return null;
      const at = chart.getBoundingClientRect(), from = stage.getBoundingClientRect();
      return { x: at.x - from.x, y: at.y - from.y + at.height * .12, width: at.width, height: at.height * .8, heights };
    },
  };
}
