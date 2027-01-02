// ATHENA-WORLD-1: the World view. Athena opens it when the owner asks what is
// going on in the world, turns the globe to each event and tells them about it.
//
// Nothing is fetched until the owner has allowed the listed sources once.
// Web access set to Deny in tool permissions always wins. Every feed line is
// screened by Aegis before it reaches the globe, the list, her voice or the
// model, and what was withheld is counted on screen.
import { restAfter } from "./rest.mjs";
import { DAY, GROUPS, LAYER, LAYERS, TIMELINE_DAYS, admit, ago, atTime, gpsCells, parseAircraft, parseAurora, parseDisasters, parseEvents, parseExploited, parseNews, parseOrbits, parseQuakes } from "./world-feeds.mjs";
import { countryCalled, countryCentres, countryNamed, outlines, spokenCountry } from "./world-places.mjs";
import { sunnySide, coordinates, countryShapes, distanceKm, eventsIn, eventsNear, newsFrom, parseAbout, parseFind, parseNearby, parseWeather, placeFacts, placeScript, placeTitle, countryAt, kilometres, quakeScript, quakesNear, townOf, whereIs, freeArea, standFor } from "./world-place.mjs";
import { createLabels } from "./world-labels.mjs";
import { crowd, GAMES, gamesScript, matchDays, parseGames, parseReports, stories, thin } from "./world-live.mjs";
import { parseLines } from "./world-lines.mjs";
import { BARS, CAMERAS, LEVELS, bars, cameraPlace, cameraPlaces, parseAdvice, parseCameras, parseHotspots, parseStability, safety, safetyScript } from "./world-watch.mjs";
import { parseWind, strongestWind, windScript } from "./world-wind.mjs";
import { liveClouds } from "./world-clouds.mjs";
import { isLight } from "./light.mjs";
import { citiesCalled, cityArticles, knownCity, titled, townInState } from "./world-cities.mjs";
import { regionCalled } from "./world-waters.mjs";
import { besideOthers, cutOff, cutShort } from "./now-reach.mjs";
import { HERE, TOLD, layerScript } from "./world-asks.mjs";
import { worldDoes } from "./world-does.mjs";
import { CONSENT_KEY, sourcesAllowed, briefingMessage, briefingScript, recentLayers, recentScript, parseGlobeAsk, parseWorldCommand, planBriefing, worldQuestion } from "./world-brief.mjs";

export { CONSENT_KEY };
const PARSE = { quakes: parseQuakes, events: parseEvents, disasters: parseDisasters, exploited: parseExploited };
const NAMES = { "news-un": "UN News", "news-bbc": "BBC News", "news-aljazeera": "Al Jazeera", quakes: "USGS", events: "NASA EONET", disasters: "GDACS", stations: "CelesTrak",
  reports: "NOAA", starlink: "CelesTrak", aurora: "NOAA", exploited: "CISA", military: "adsb.lol", aircraft: "adsb.lol",
  hotspots: "NASA", advice: "The State Department", stability: "The World Bank", "cameras-london": "London's cameras", "cameras-finland": "Finland's cameras", "cameras-la": "Los Angeles's cameras", "cameras-bay": "San Francisco Bay's cameras", "cameras-hongkong": "Hong Kong's cameras" };
// Asked only about a place the owner picked.
const LOOKUPS = { weather: ["Open-Meteo", parseWeather], nearby: ["Wikipedia", parseNearby], about: ["Wikipedia", parseAbout], find: ["Open-Meteo", parseFind] };
const LOOKUP_HOSTS = ["api.open-meteo.com", "geocoding-api.open-meteo.com", "en.wikipedia.org"];
// Articles whose title is not simply the country's name.
const ARTICLE = { Georgia: "Georgia (country)", Ireland: "Republic of Ireland", Congo: "Republic of the Congo", Micronesia: "Federated States of Micronesia" };
// Snapshots of this moment. They have no past, so the timeline hides them.
const LIVE_ONLY = new Set(["aircraft", "military", "gps", "aurora", "sports", "weather", "cameras", "safety"]);
// Lines from a file on this device: nothing is asked of anyone.
const LINES = new Set(["cables", "pipelines"]);
// What is always there is no event, and fires from space are too many to list.
const UNLISTED = new Set(["aircraft", "military", "hotspots", "safety", "cameras", "cables", "pipelines"]);
// Closer than this the single street cameras show, and not one mark for the city.
const STREETS = 1_200_000;
const ORBITS = new Set(["stations", "starlink"]);
const WINDS = new Set(["wind", "jet"]);
// What happens in the world: told as stories, and thinned out from far away.
const STORY = new Set(["news", "quakes", "disasters", "events", "sports", "weather"]);

export function createWorld(dialog, deps) {
  const $ = name => dialog.querySelector(`[data-w=${name}]`);
  const layers = new Map(LAYERS.map(l => [l.id, { on: false, state: "off", items: [], raw: null, note: "", at: 0, stale: [], failed: [], why: [], fresh: false, withheld: 0, timer: 0, run: 0 }]));
  const feeds = new Map();
  let resting = 0, globe = null, starting = null, centres = new Map(), shapes = new Map(), placing = 0, steer = null, riding = null, quiet = false, at = null, playing = 0, speed = 1, chosen = null, brief = 0, muted = false, asked = null, atlas = null, lastPaint = 0, tier = 2, looked = 0, offline = "", again = 0, streets = false, looking = 0, relay = null, asking = null;

  const motion = () => deps.motion();
  const consented = () => sourcesAllowed(deps.permissions()["web-fetch"], deps.storage);
  const told = e => e.when ?? ago(e.time, now());
  const blocked = () => deps.permissions()["web-fetch"] === "deny";
  const now = () => at ?? Date.now();
  const status = text => { $("status").textContent = text; };

  // ── The globe ────────────────────────────────────────────────────
  function ready() {
    return starting ??= (async () => {
      const answer = await fetch(new URL("./vendor/world-atlas/countries-50m.json", import.meta.url));
      atlas = await answer.json();
      centres = countryCentres(atlas); shapes = countryShapes(atlas);
      try {
        const { createGlobe } = await import("./world-globe.mjs");
        globe = await createGlobe($("globe"), { outlines: outlines(atlas), motion, busy: () => !!brief, onFrame: follow, onPick: (id, point) => { if (id) { stopBriefing(); caption(""); choose(id, { fly: false }); } else if (point) touch(point); else choose(null); } });
        globe.onLost(() => { $("no-globe").hidden = false; });
        globe.setTime(Date.now()); globe.home(sunnySide(Date.now()));
      } catch (error) {
        // The list, the briefing and her voice still work without 3D.
        globe = null; $("no-globe").hidden = false;
        console.warn("World globe unavailable", error);
      }
    })();
  }
  /** The ground was pressed. With the countries in colour, that asks about the country. */
  function touch(point) {
    const country = layers.get("safety").on && at === null && whereIs(shapes, point).country;
    if (country && find(`safety:${country}`)) { stopBriefing(); caption(""); choose(`safety:${country}`, { fly: false }); } else void place(point);
  }
  function follow(time) {
    const mark = $("reticle"), spot = chosen && globe && riding?.mode !== "cockpit" && (riding ? globe.whereabouts(riding.id) : position(chosen));
    const p = spot && globe.screen(spot.lat, spot.lon, riding || ORBITS.has(chosen.layer) ? spot.alt : undefined);
    mark.hidden = !p;
    if (p) mark.style.transform = `translate(${p.x}px,${p.y}px)`;
    const level = brief ? deps.voice.level() : 0;
    $("athena").style.setProperty("--voice", Math.min(1, level * 5).toFixed(3));
    // Somebody works in another window: a new picture each minute is enough, and a replay waits.
    const away = !document.hasFocus();
    if (playing) { if (away) lastPaint = time; else advance(time); } else if (at === null && time - lastPaint > (away ? 60_000 : riding ? 0 : 1000)) { lastPaint = time; globe.setTime(Date.now()); }
    if (time - looked > 500) {
      looked = time;
      const seen = crowd(globe.centre().height);
      const down = globe.centre().height < STREETS;
      if (down !== streets) { streets = down; if (layers.get("cameras").on) paint("cameras"); }
      if (seen !== tier) { tier = seen; for (const l of LAYERS) if (layers.get(l.id).on) paint(l.id); }
      labels.choose(wandering() ? stories(LAYERS.flatMap(l => (layers.get(l.id).on ? layers.get(l.id).items : []))) : [], motion());
    }
    labels.follow();
    if (riding && time - riding.told > 1000) { riding.told = time; renderRide(); }
  }
  /** Nothing is chosen, said or replayed: the world turns and stories surface. */
  const wandering = () => tier === 2 && at === null && !chosen && !riding && !brief && $("consent").hidden && !dialog.dataset.panel;
  const labels = createLabels($("labels"), {
    spot: e => globe?.screen(e.lat, e.lon) ?? null, centre: () => globe?.centre(), told, color: e => LAYER[e.layer].color, label: e => LAYER[e.layer].label,
    // Labels stay clear of the bar, the clock and her words.
    around: () => [dialog.querySelector(".w-bar"), dialog.querySelector(".w-tabs"), $("athena"), dialog.querySelector(".w-time")],
    pick: id => { stopBriefing(); caption(""); choose(id); },
  });
  /** Fly so that the place lands in the free part of the window, beside the
   *  card and above her words, not behind them. */
  async function sail({ lat, lon, height = 4_200_000 }) {
    // The card and the words for this place are put up in the same moment.
    await null;
    if (!globe) return;
    const all = $("globe").getBoundingClientRect(), taken = [".w-bar", ".w-time", ".w-card", ".w-panel.w-layers", ".w-panel.w-events", ".w-athena"].flatMap(name => {
      const el = dialog.querySelector(name), r = el?.getBoundingClientRect();
      if (!r?.width || !r.height) return [];
      // Her first words are short and a place's card fills in as answers come,
      // so the room they will need is kept from the start.
      const beside = r.width < all.width * 0.7, grown = !beside && dialog.dataset.place === "true" ? r.top + all.height * 0.44 : 0;
      return [{ left: r.left, right: r.right, bottom: el === $("card") ? (beside ? all.bottom : Math.max(r.bottom, grown)) : r.bottom, top: el === $("athena") ? Math.min(r.top, r.bottom - 180) : r.top }];
    });
    const free = freeArea(all, taken), off = { x: (free.left + free.right - all.left - all.right) / 2, y: (free.top + free.bottom - all.top - all.bottom) / 2 };
    // Cesium's view is 60 degrees across the longer side.
    const stand = standFor({ lat, lon }, off, height, Math.max(all.width, all.height) / 2 / Math.tan(Math.PI / 6));
    return globe.flyTo({ ...stand, height });
  }
  const position = e => (ORBITS.has(e.layer) ? globe?.satellite(e.id) : e.lat === null ? null : e);

  // ── Feeds and layers ─────────────────────────────────────────────
  /** A league's scoreboard, and for soccer the match days on either side. */
  async function slate(league) {
    const answer = await deps.invoke("now_feed", { kind: "scores", query: league });
    const days = await Promise.allSettled(matchDays(answer.text, league).map(day => deps.invoke("now_feed", { kind: "day", query: `${league}:${day}` })));
    return { ...answer, days: days.map(day => day.value?.text ?? null) };
  }
  async function read(id, point = null) {
    // The same scores "Right now" reads, through the same fixed table.
    if (id.startsWith("scores:")) return slate(id.slice(7));
    const args = { id };
    if (id === "aircraft") { const c = point ?? globe?.centre() ?? { lat: 50, lon: 5 }; args.latitude = c.lat; args.longitude = c.lon; }
    // Two layers may share a feed; one request serves both.
    const key = id === "aircraft" ? `${id}:${Math.round(args.latitude)}:${Math.round(args.longitude)}` : id;
    const running = feeds.get(key) ?? deps.invoke("world_feed", args).finally(() => setTimeout(() => feeds.delete(key), 5000));
    feeds.set(key, running);
    return running;
  }
  async function load(id) {
    const layer = layers.get(id), run = ++layer.run;
    clearTimeout(layer.timer);
    if (!layer.on) return;
    if (!LINES.has(id) && !consented()) { set(id, false); return; }
    layer.state = layer.at ? layer.state : "loading"; renderLayers();
    await ready();
    if (LINES.has(id)) {
      try {
        const rows = await (await fetch(new URL(`./vendor/lines/${LAYER[id].file}.json`, import.meta.url))).json();
        if (run !== layer.run || !layer.on) return;
        const screened = admit(parseLines(rows, id), deps.screen);
        Object.assign(layer, { items: screened.entities, withheld: screened.withheld, at: Date.now(), state: "ready" });
      } catch (error) { console.warn(`World could not read its ${id}`, error); if (run !== layer.run) return; Object.assign(layer, { state: "error", note: "This file could not be read on this device." }); }
      paint(id); renderLayers();
      // Most of what is mapped lies around the Atlantic, which may be out of sight.
      if (layer.turn && globe && tier === 2 && !chosen && !brief) void sail({ lat: 38, lon: id === "cables" ? -35 : 25, height: id === "cables" ? 12_000_000 : 9_500_000 });
      layer.turn = false; return;
    }
    // Pictures are fetched by the globe itself, tile by tile, as it needs them.
    if (id === "imagery") { layer.state = globe ? "ready" : "error"; layer.at = Date.now(); paint(id); renderLayers(); return; }
    if (id === "clouds") {
      try {
        const raw = await liveClouds(deps.invoke, { small: isLight() });
        if (run !== layer.run || !layer.on) return;
        // A picture is out within the hour; an older one is a kept copy.
        Object.assign(layer, { raw, at: Date.now(), state: "ready", why: [], fresh: true, failed: [], stale: Date.now() - raw.time > 4 * 3_600_000 ? ["NOAA"] : [], note: `Seen ${ago(raw.time)}.` });
      } catch (error) {
        if (run !== layer.run || !layer.on) return;
        Object.assign(layer, { state: layer.raw ? "ready" : "error", failed: ["NOAA"], why: [String(error?.message ?? error)], fresh: false, note: besideOthers(String(error?.message ?? error)) });
      }
      if (dialog.open) layer.timer = setTimeout(() => void load(id), (layer.raw ? LAYER[id].refresh : 120) * 1000);
      paint(id); renderLayers(); return;
    }
    if (WINDS.has(id)) {
      try {
        const field = parseWind(await deps.invoke("world_wind", { level: id }), id);
        if (run !== layer.run || !layer.on) return;
        // NOAA replaces a forecast every six hours; a much older one is a kept copy.
        const old = Date.now() - field.run > 18 * 3_600_000;
        Object.assign(layer, { raw: field, at: Date.now(), state: "ready", why: [], fresh: true, failed: [], stale: old ? ["NOAA"] : [], note: old ? `Showing the forecast made ${ago(field.run)}.` : "" });
      } catch (error) {
        if (run !== layer.run || !layer.on) return;
        Object.assign(layer, { state: layer.raw ? "ready" : "error", failed: ["NOAA"], why: [String(error?.message ?? error)], fresh: false, note: besideOthers(String(error?.message ?? error)) });
      }
      if (dialog.open) layer.timer = setTimeout(() => void load(id), (layer.raw ? LAYER[id].refresh : 120) * 1000);
      paint(id); renderLayers(); return;
    }
    const from = layer.from; layer.from = null;
    const spec = LAYER[id], sources = [...spec.feeds, ...(spec.scores ?? []).map(league => `scores:${league}`)], results = await Promise.allSettled(sources.map(async feed => ({ feed, answer: await read(feed, from) })));
    if (run !== layer.run || !layer.on) return;
    const items = [], failed = [], stale = [], notes = [], why = [], known = {};
    let raw = null, fetched = 0, withheld = 0, fresh = false;
    results.forEach((result, i) => {
      const feed = sources[i], name = feed.startsWith("scores:") ? "ESPN" : NAMES[feed];
      try {
        if (result.status === "rejected") throw new Error(String(result.reason?.message ?? result.reason));
        const { text, fetched_at: time, stale: old, note } = result.value.answer;
        if (id === "news") items.push(...parseNews(text, feed, centres));
        else if (id === "sports") {
          items.push(...[text, ...result.value.answer.days].flatMap(day => (day ? parseGames(day, feed.slice(7)) : [])));
          if (result.value.answer.days.includes(null)) notes.push(`Some ${GAMES[feed.slice(7)]} days could not be read.`);
        }
        else if (id === "weather") items.push(...parseReports(text, { fahrenheit: deps.fahrenheit() }));
        else if (id === "aircraft" || id === "military" || id === "gps") items.push(...parseAircraft(text, id === "gps" ? feed : id));
        else if (id === "hotspots") items.push(...parseHotspots(text));
        else if (id === "cameras") items.push(...parseCameras(text, feed.slice(8)));
        else if (id === "safety") known[feed] = (feed === "advice" ? parseAdvice : parseStability)(text, centres);
        else if (ORBITS.has(id)) raw = parseOrbits(text).filter(o => deps.screen(o.OBJECT_NAME).length === 0);
        else if (id === "aurora") raw = parseAurora(text);
        else items.push(...PARSE[id](text));
        fetched = Math.max(fetched, time);
        if (old) { stale.push(name); why.push(note); notes.push(`${besideOthers(note)} Showing the copy saved ${ago(time)}.`); }
        else fresh = true;
      } catch (error) { failed.push(name); why.push(error.message); notes.push(besideOthers(error.message)); }
    });
    if (id === "safety") items.push(...safety(known.advice, known.stability, centres));
    const screened = admit(items, deps.screen);
    withheld = screened.withheld;
    if (id === "gps") screened.entities = gpsCells(screened.entities);
    const unread = failed.length === sources.length;
    // A failed refresh keeps what is already shown and says so.
    if (!unread || !layer.at) Object.assign(layer, { items: screened.entities, raw });
    Object.assign(layer, { state: unread ? "error" : "ready", at: fetched || layer.at, failed: [...new Set(failed)], stale: [...new Set(stale)], withheld, why, fresh, note: [...new Set(notes)].join(" ") });
    if (dialog.open) layer.timer = setTimeout(() => void load(id), (layer.items.some(e => e.live) ? 90 : spec.refresh) * 1000);
    paint(id); renderLayers(); renderList();
  }
  function set(id, on) {
    const layer = layers.get(id);
    if (on && !LINES.has(id) && blocked()) { status("Web access is set to Deny in tool permissions, so live layers stay off."); renderLayers(); return Promise.resolve(); }
    if (on && !LINES.has(id) && !consented()) { renderLayers(); return consent(() => set(id, true)); }
    layer.on = on; layer.turn = on && LINES.has(id);
    // One set of streams at a time: two levels at once could not be told apart.
    if (on && WINDS.has(id)) for (const other of WINDS) if (other !== id && layers.get(other).on) void set(other, false);
    if (!on) {
      layer.run++; clearTimeout(layer.timer);
      Object.assign(layer, { state: "off", items: [], raw: null, at: 0, note: "", failed: [], stale: [], why: [], fresh: false, withheld: 0 });
      if (chosen?.layer === id) choose(null);
      paint(id); renderLayers(); renderList();
      return Promise.resolve();
    }
    renderLayers();
    return load(id);
  }
  const tile = (z, x, y) => deps.invoke("world_tile", { z, x, y });
  const showing = id => (at !== null && LIVE_ONLY.has(id) ? [] : at === null ? layers.get(id).items : atTime(layers.get(id).items, at));
  function paint(id) {
    if (!globe) return;
    const layer = layers.get(id), hide = at !== null && LIVE_ONLY.has(id);
    if (ORBITS.has(id)) { if (layer.painted !== layer.raw) { layer.painted = layer.raw; layer.count = globe.setSatellites(id, layer.raw ?? []); } }
    else if (WINDS.has(id)) {
      // Turning one level off must not clear the other one's streams.
      if (layer.on || ![...WINDS].some(other => layers.get(other).on)) {
        const field = hide || !layer.on ? null : layer.raw;
        if (field !== layer.drawn || !field) { layer.drawn = field; if (!globe.setWind(field)) layer.note = "This device could not draw the wind."; }
      }
    }
    else if (id === "clouds") {
      // Clouds of today do not belong over last Tuesday.
      const cover = at !== null ? false : layer.on ? layer.raw : null;
      if (cover !== layer.drawn) { layer.drawn = cover; void globe.setClouds(cover); }
      const live = cover && at === null;
      $("clouds-credit").textContent = at !== null ? "" : live ? "Clouds: NOAA satellites." : "Clouds: NOAA satellites, December 22, 2026, not live.";
    }
    else if (id === "imagery") globe.setImagery(layer.on ? tile : null, text => { if (layer.on && layer.note !== text) { layer.note = text; renderLayers(); } });
    else if (id === "aurora") globe.setAurora(hide ? null : layer.raw);
    else if (id === "gps") globe.setGps(showing(id));
    else if (id === "hotspots") globe.setDots(id, showing(id));
    else if (LINES.has(id)) globe.setLines(id, layer.items, chosen?.layer === id ? chosen.id : null);
    else if (id === "safety") globe.setCountries(showing(id).filter(e => e.level && shapes.has(e.country)).map(e => ({ css: LEVELS[e.level], polygons: shapes.get(e.country) })));
    else if (id === "cameras") streets ? globe.setDots(id, showing(id)) : globe.setEntities(id, cameraPlaces(showing(id)));
    // While a game is on the card, the other kinds step back to their few.
    else globe.setEntities(id, thin(id, showing(id), chosen?.layer === "sports" && id !== "sports" ? 2 : tier, chosen?.id));
    if (id === "events") globe.setTracks(showing(id).filter(e => /storm/i.test(e.kind) && e.track.length));
  }

  // ── Panels ───────────────────────────────────────────────────────
  /** OFFLINE-2: with no internet World says so once, over the globe, and not in every layer. */
  function reach() {
    const before = offline, on = LAYERS.filter(l => l.id !== "imagery" && !LINES.has(l.id) && layers.get(l.id).on).map(l => layers.get(l.id));
    // While some are still being asked, what was found before stands, unless one has just come through.
    if (on.some(l => l.fresh)) offline = "";
    else if (!on.some(l => l.state === "loading")) offline = cutOff(on.flatMap(l => l.why), navigator.onLine !== false);
    dialog.toggleAttribute("data-offline", !!offline); $("offline").hidden = !offline;
    if (offline) {
      const [title, more] = offline === "stay" ? ["I'm staying offline", "You asked me to in Privacy. The globe still works."]
        : ["No internet right now", on.some(l => l.at) ? "This is what I last saved. I look again every minute." : "The globe still works. I look again every minute."];
      // Said again only when it changes: a screen reader reads this line out.
      if ($("offline-title").textContent !== title) $("offline-title").textContent = title;
      if ($("offline-more").textContent !== more) $("offline-more").textContent = more;
    }
    if (offline !== before) renderList();
    clearTimeout(again); if (offline === "none" && dialog.open) again = setTimeout(retry, 60_000);
  }
  function retry() { if (dialog.open && offline) for (const l of LAYERS) if (l.id !== "imagery" && !LINES.has(l.id) && layers.get(l.id).on) void load(l.id); }
  function renderLayers() {
    reach();
    for (const spec of LAYERS) {
      const layer = layers.get(spec.id), row = $(`layer-${spec.id}`), box = row.querySelector("input"), count = row.querySelector("b"), note = row.querySelector("small");
      box.checked = layer.on;
      const total = ORBITS.has(spec.id) ? layer.count ?? layer.raw?.length : ["aurora", "imagery", "clouds", ...WINDS].includes(spec.id) ? null : showing(spec.id).length;
      count.textContent = !layer.on ? "" : layer.state === "loading" ? "…" : layer.state === "error" && !layer.at ? offline ? "" : "!" : at !== null && LIVE_ONLY.has(spec.id) ? "live only" : total === null ? "on" : (total ?? 0).toLocaleString("en-US");
      const asked = row.querySelector("button").getAttribute("aria-expanded") === "true", wrong = layer.on && layer.state === "error" && !offline;
      note.textContent = !asked && wrong ? layer.note : [spec.note, layer.on || !spec.hosts ? layer.note : `Source: ${spec.hosts}`, layer.withheld ? `Aegis withheld ${layer.withheld}.` : ""].filter(Boolean).join(" ");
      row.dataset.state = layer.state;
      // A layer that failed says why without being asked.
      note.hidden = !asked && !wrong;
    }
  }
  function visible() {
    return LAYERS.flatMap(l => (layers.get(l.id).on ? showing(l.id) : [])).sort((a, b) => b.weight - a.weight || (b.time ?? 0) - (a.time ?? 0));
  }
  function renderList() {
    // Aircraft pass by too fast to list, and mild weather is not an event.
    renderBars();
    const items = visible().filter(e => !UNLISTED.has(e.layer) && (e.layer !== "weather" || e.weight >= 0.7)), box = $("list");
    const focus = document.activeElement?.dataset?.id;
    box.replaceChildren(...items.slice(0, 80).map(e => {
      const row = document.createElement("button"), title = document.createElement("strong"), meta = document.createElement("small");
      row.type = "button"; row.dataset.id = e.id; row.style.setProperty("--c", LAYER[e.layer].color);
      row.setAttribute("aria-pressed", String(chosen?.id === e.id));
      title.textContent = e.title;
      meta.textContent = [e.source, e.time === null ? "" : told(e), e.layer === "news" && e.country ? spokenCountry(e.country).replace(/^the /, "") : "", e.lat === null ? "no location" : ""].filter(Boolean).join(" · ");
      row.append(title, meta);
      return row;
    }));
    if (focus) [...box.children].find(row => row.dataset.id === focus)?.focus({ preventScroll: true });
    const any = LAYERS.some(l => layers.get(l.id).on), loading = LAYERS.some(l => layers.get(l.id).state === "loading");
    $("empty").hidden = items.length > 0;
    $("empty").textContent = offline === "stay" ? "I'm set to stay offline, so there is nothing new to show." : offline ? "No internet right now, so there is nothing to list." : loading ? "Reading the sources…" : any ? "Nothing to list from the layers that are on." : "The globe is ready. Go live to see what is happening now.";
    $("count").textContent = items.length > 80 ? `Top 80 of ${items.length}` : items.length ? String(items.length) : "";
    $("live").hidden = LAYERS.every(l => !l.core || layers.get(l.id).on);
  }
  const find = id => LAYERS.flatMap(l => layers.get(l.id).items).find(e => e.id === id) ?? (id.startsWith("cameras:@") ? cameraPlaces(layers.get("cameras").items).find(e => e.id === id) : null) ?? null;
  function choose(id, { fly = true } = {}) {
    placing++; endRide();
    let e = id && find(id);
    if (id && !e && globe) {
      const s = globe.satellite(id), layer = id.split(":")[0];
      if (s && ORBITS.has(layer)) e = { id, layer, title: s.name, lat: s.lat, lon: s.lon, time: null, weight: 0.5, source: "CelesTrak", url: "",
        facts: [`${Math.round(s.alt / 1000).toLocaleString("en-US")} km up`, `Position computed from orbit data ${ago(s.epoch)}`] };
    }
    const before = chosen?.layer;
    chosen = e || null;
    if (chosen) talk.picked(chosen);
    clearTimeout(looking);
    if (chosen && STORY.has(chosen.layer)) paint(chosen.layer);
    for (const line of LINES) if (layers.get(line).on && (before === line || chosen?.layer === line)) paint(line);
    if ((before === "sports") !== (chosen?.layer === "sports")) for (const id of STORY) if (id !== "sports" && layers.get(id).on) paint(id);
    globe?.showOrbit(chosen && ORBITS.has(chosen.layer) ? chosen.id : null);
    for (const row of $("list").children) row.setAttribute("aria-pressed", String(row.dataset.id === chosen?.id));
    $("card").hidden = !chosen; dialog.dataset.card = String(!!chosen);
    // A small window holds a list or a card beside the globe, not both.
    if (chosen && dialog.dataset.panel && dialog.clientWidth < 1150) {
      if (document.activeElement?.closest(".w-panel")) $(`${dialog.dataset.panel}-tab`).focus();
      dialog.dataset.panel = ""; renderTabs();
    }
    dialog.dataset.place = "false"; $("card-more").replaceChildren();
    globe?.shade(chosen?.layer === "news" || chosen?.layer === "safety" ? shapes.get(chosen.country) : null);
    if (!chosen) { if (!brief) globe?.release(); return; }
    renderCard(chosen); renderRides(); renderWatch();
    // A city's cameras are only there to be seen from close by.
    if (id.startsWith("cameras:@")) { if (!layers.get("imagery").on) void set("imagery", true); void sail(chosen); }
    else if (fly && chosen.lat !== null) void sail({ ...(position(chosen) ?? chosen), ...(chosen.layer === "cameras" ? { height: 25_000 } : LINES.has(chosen.layer) || chosen.layer === "safety" ? { height: 7_000_000 } : {}) });
  }
  /** What a camera sees, or the way on from a country's colour to its card. */
  function renderWatch() {
    if (chosen?.layer === "safety") {
      const more = document.createElement("button"); more.type = "button"; more.dataset.country = chosen.country; more.textContent = `More about ${spokenCountry(chosen.country)}`;
      $("card-more").replaceChildren(more);
    }
    if (chosen?.layer !== "cameras" || !chosen.key) return;
    const { id, site, key, title } = chosen, box = document.createElement("figure"), picture = document.createElement("img"), words = document.createElement("figcaption");
    box.className = "w-camera"; picture.alt = `What the camera at ${title} sees`; picture.hidden = true; words.textContent = "Getting the picture…";
    box.append(picture, words); $("card-more").replaceChildren(box);
    const look = async () => {
      try {
        const bytes = new Uint8Array(await deps.invoke("world_camera", { site, key }));
        if (chosen?.id !== id || !dialog.open) return;
        // The page may show pictures only from itself, so the bytes go in as text.
        const url = await new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.onerror = fail; reader.readAsDataURL(new Blob([bytes], { type: "image/jpeg" })); });
        picture.src = url; picture.hidden = false;
        words.textContent = `The latest picture, fetched at ${new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(Date.now())}. A new one is fetched each minute.`;
      } catch (error) {
        if (chosen?.id !== id) return;
        words.textContent = `${besideOthers(String(error?.message ?? error))} I try again in a minute.`;
      }
      clearTimeout(looking);
      if (chosen?.id === id && dialog.open) looking = setTimeout(() => { if (!document.hidden) void look(); else looking = setTimeout(look, 60_000); }, 60_000);
    };
    void look();
  }
  function renderCard(c) {
    const layer = LAYER[c.layer] ?? { color: "#e6b85c", label: "Place" };
    $("card").hidden = false; dialog.dataset.card = "true";
    $("card").style.setProperty("--c", layer.color);
    $("card-kind").textContent = layer.label;
    $("card-title").textContent = c.title;
    $("card-facts").replaceChildren(...c.facts.map(f => { const li = document.createElement("li"); li.textContent = f; return li; }));
    $("card-source").textContent = [c.source, c.time === null ? "" : told(c)].filter(Boolean).join(", ") + (c.layer === "news" && c.country ? `. Placed at the centre of ${spokenCountry(c.country)}.` : "");
    $("card-url").title = c.url ?? ""; $("card-url").hidden = !c.url;
  }

  // ── Following something that moves ───────────────────────────────
  const MOVING = new Set([...ORBITS, "aircraft", "military"]);
  function endRide() {
    if (!riding) return;
    riding = null; dialog.dataset.ride = ""; globe?.ride(null, null); globe?.level();
  }
  function renderRides() {
    if (!globe || !chosen || !MOVING.has(chosen.layer) || !globe.whereabouts(chosen.id)) return;
    const box = document.createElement("div"); box.className = "w-rides";
    for (const [mode, label] of [["follow", "Follow"], ["cockpit", ORBITS.has(chosen.layer) ? "On board" : "Cockpit"], ...(riding ? [["", "Stop"]] : [])]) {
      const b = document.createElement("button"); b.type = "button"; b.dataset.ride = mode; b.textContent = label;
      if (mode) b.setAttribute("aria-pressed", String(riding?.mode === mode));
      box.append(b);
    }
    const focus = document.activeElement?.dataset?.ride;
    $("card-more").replaceChildren(box);
    if (focus !== undefined) ([...box.children].find(b => b.dataset.ride === focus) ?? box.firstChild).focus({ preventScroll: true });
  }
  const whole = n => Math.round(n).toLocaleString("en-US");
  const beneath = w => { const { country, sea } = whereIs(shapes, w); return country ? `over ${spokenCountry(country)}` : `over open water, nearest ${spokenCountry(sea.country)}`; };
  function renderRide() {
    const w = globe.whereabouts(riding.id, riding.entity);
    if (!w || (w.time !== null && Date.now() - w.time > 120_000)) {
      const name = chosen?.title; choose(null); caption(`I lost the signal from ${name}.`); return;
    }
    riding.entity = w.entity;
    const over = beneath(w), craft = w.time !== null;
    Object.assign(chosen, { lat: w.lat, lon: w.lon, facts: [`${over[0].toUpperCase()}${over.slice(1)}`, craft ? `${whole(w.alt / 0.3048)} ft` : `${whole(w.alt / 1000)} km up`, `${whole(w.speed * 3.6)} km/h (${whole(w.speed * 2.23694)} mph)`,
      ...(craft ? [`Last report ${Math.max(0, Math.round((Date.now() - w.time) / 1000))} seconds ago, position carried forward since`] : ["Position computed from its orbit"])] });
    renderCard(chosen);
  }
  async function ride(id, mode) {
    await ready();
    if (!globe || !dialog.open) return;
    stopBriefing();
    // Changing the view of the same craft moves straight from one to the other.
    if (riding?.id !== id) choose(id, { fly: false });
    const run = placing, w = chosen && globe.whereabouts(id);
    if (!w) { caption("It is not reporting where it is heading, so I can't follow it."); return; }
    const here = globe.centre();
    if (distanceKm(here, w) > 4000) { await globe.flyTo({ lat: w.lat, lon: w.lon, height: 5_000_000 }); if (run !== placing || !dialog.open) return; }
    riding = { id, mode, told: 0, entity: w.entity }; chosen = { ...chosen }; dialog.dataset.ride = mode;
    globe.ride(id, mode); renderRides(); renderRide();
    if (!riding) return;
    const name = id === "stations:25544" ? "the International Space Station" : id === "stations:48274" ? "the Tiangong space station" : chosen.title;
    const height = w.time === null ? `${whole(w.alt / 1000)} kilometres up` : `at ${whole(w.alt / 0.3048)} feet`;
    const words = `${mode === "cockpit" ? "This is the view from" : "I'm following"} ${name}, ${height} ${beneath(w)}, moving at ${whole(w.speed * 3.6)} kilometres an hour.`;
    const run2 = brief = Date.now() + Math.random();
    talk.said(words);
    turn(); caption(words, chosen.title); await tell(words, run2);
    if (run2 === brief) { brief = 0; turn(); }
  }
  /** Turn "the space station" or "a plane" into something on the globe. */
  async function rideTo({ target, mode }) {
    if (!target) { choose(null); caption(""); return; }
    if (target === "chosen") { if (chosen && MOVING.has(chosen.layer)) return ride(chosen.id, mode); target = "aircraft"; }
    const layer = target === "aircraft" ? "aircraft" : "stations";
    if (at !== null) setTime(null);
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't look up what is flying."); return; }
    if (!consented()) { await consent(() => rideTo({ target, mode })); return; }
    caption(layer === "stations" ? "Finding the space station…" : "Looking for an aircraft…");
    const run = ++placing;
    // Aircraft are read for the middle of the view, so ask again each time.
    if (layer === "aircraft" && layers.get(layer).on) await load(layer); else if (layers.get(layer).state !== "ready") await set(layer, true);
    if (run !== placing || !dialog.open) return;
    if (layer === "stations") {
      const id = target === "iss" ? "stations:25544" : "stations:48274";
      talk.meant({ id, layer: "stations", title: target === "iss" ? "International Space Station" : "Tiangong", lat: null, lon: null, time: null, facts: [], source: "CelesTrak", url: "" });
      if (globe?.satellite(id)) return ride(id, mode);
      caption("I could not read the space station's orbit just now."); return;
    }
    const here = globe?.centre(), near = here && layers.get(layer).items.filter(e => e.alt > 3000 && Number.isFinite(e.heading) && Number.isFinite(e.speed)).sort((a, b) => distanceKm(here, a) - distanceKm(here, b))[0];
    if (near) return ride(near.id, mode);
    caption(layers.get(layer).state === "error" ? "I could not reach adsb.lol just now." : "No aircraft is reporting near the middle of the view. Move the globe somewhere busier and ask again.");
  }

  // ── A place the owner picked ─────────────────────────────────────
  const lookups = new Map();
  function look(id, args) {
    const key = JSON.stringify([id, args]), [, parse] = LOOKUPS[id];
    if (!lookups.has(key)) {
      if (lookups.size > 60) lookups.delete(lookups.keys().next().value);
      const answer = deps.invoke("world_feed", { id, ...args }).then(({ text }) => {
        const found = parse(text), clean = item => !item?.facts || deps.screen([item.title, ...item.facts].join("\n")).length === 0;
        return Array.isArray(found) ? found.filter(clean) : clean(found) ? found : null;
      });
      lookups.set(key, answer);
      // A failure is not remembered; weather is asked again after ten minutes.
      answer.then(() => setTimeout(() => lookups.delete(key), 600_000), () => lookups.delete(key));
    }
    return lookups.get(key);
  }
  /** Everything known about one point, or about a whole country. */
  async function place(point, known = {}) {
    await ready();
    if (!dialog.open) return;
    stopBriefing(); choose(null);
    const run = ++placing, whole = !!known.whole, { country, sea } = known.country || (known.region && !known.land) ? { country: known.country ?? null, sea: null } : whereIs(shapes, point);
    const info = { point: whole ? null : point, country, sea, town: known.town ?? null, region: known.region ?? "", the: !!known.about?.the, population: known.population ?? null,
      weather: null, about: known.about ?? null, nearby: [], aircraft: null, missing: [] };
    const missed = id => { const name = id === "aircraft" ? "adsb.lol" : LOOKUPS[id][0]; if (!info.missing.includes(name)) info.missing.push(name); };
    const show = () => {
      if (run !== placing) return false;
      const all = LAYERS.flatMap(l => (layers.get(l.id).on ? showing(l.id) : []));
      info.title = placeTitle(info); info.events = whole ? eventsIn(all, shapes, country) : eventsNear(all, point); info.news = newsFrom(all, country);
      const used = [info.weather && "Weather: Open-Meteo", (info.about || info.nearby.length) && "Background: Wikipedia, CC BY-SA", finite(info.aircraft) && "Aircraft: adsb.lol"].filter(Boolean).join(". ");
      chosen = { id: "place", layer: "place", title: info.title, lat: point.lat, lon: point.lon, time: null, weight: 1, url: info.about?.url ?? "",
        facts: placeFacts(info), source: [used, info.missing.length && navigator.onLine === false ? "No internet right now" : info.missing.length ? `Could not reach ${info.missing.join(", ")}` : ""].filter(Boolean).join(". ") };
      renderCard(chosen); renderMore(info);
      return true;
    };
    dialog.dataset.place = "true"; dialog.dataset.panel = ""; renderTabs();
    show(); globe?.shade(country ? shapes.get(country) : null);
    talk.placed([point, known], info);
    // "Show me a map of Paris" wants streets, so the close-ups come on with it, unless they were switched off by hand.
    if (known.town && consented() && !layers.get("imagery").on && !layers.get("imagery").shut) void set("imagery", true);
    void sail({ ...point, height: whole ? heightFor(centres.get(country)) : known.height ?? approach(known.town) });
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can only show what is on the bundled map."); return; }
    if (!consented()) { await consent(() => place(point, known)); return; }
    caption(`Looking up ${info.title === "Open water" ? "this stretch of water" : info.title}…`);
    const fill = (id, args, use) => look(id, args).then(found => { if (found) use(found); }, () => missed(id)).then(show);
    const article = name => fill("about", { name }, about => { info.about = about; });
    // "Phoenix" is also a bird and "Portland" many towns: only an article about this very spot will do.
    const townArticle = async names => {
      for (const name of names) {
        const about = await look("about", { name }).catch(() => { missed("about"); return null; });
        if (about?.point && distanceKm(about.point, point) < 100) { info.about = about; break; }
      }
      return show();
    };
    await Promise.all(whole ? [article(ARTICLE[country] ?? spokenCountry(country).replace(/^the /, ""))] : [
      fill("weather", { latitude: point.lat, longitude: point.lon }, weather => { info.weather = weather; }),
      read("aircraft", point).then(({ text }) => { info.aircraft = parseAircraft(text, "aircraft").length; }, () => missed("aircraft")).then(show),
      // What lies in the middle of Texas or the Sahara says nothing about it.
      known.region ? (known.about ? null : article(known.article ?? known.town)) : fill("nearby", { latitude: point.lat, longitude: point.lon }, nearby => { info.nearby = nearby; }).then(() => {
        if (known.about) return null;
        // The town the owner asked for, or the one they clicked on.
        const town = known.town ? info.nearby.find(p => p.title.split(",")[0] === known.town) : townOf(info.nearby);
        info.town ??= town?.title.split(",")[0] ?? null;
        if (town?.summary) { info.about = town; return show(); }
        if (known.town && !info.missing.includes("Wikipedia")) return townArticle(known.articles ?? [known.town]);
        return country && !info.missing.includes("Wikipedia") ? article(ARTICLE[country] ?? spokenCountry(country).replace(/^the /, "")) : null;
      }),
    ]);
    if (!show()) return;
    const words = placeScript(info), run2 = brief = Date.now() + Math.random();
    talk.placed([point, known], info); talk.said(words);
    turn(); caption(words, info.title);
    await tell(words, run2);
    if (run2 === brief) { brief = 0; turn(); }
  }
  const finite = Number.isFinite;
  function renderMore({ about, nearby, events, news, heading }) {
    const head = text => { const h = document.createElement("h3"); h.textContent = text; return h; };
    const row = (tag, title, note, id) => { const el = document.createElement(tag), small = document.createElement("small"); if (id) { el.type = "button"; el.dataset.id = id; } small.textContent = note; el.append(title, small); return el; };
    const focus = document.activeElement?.closest?.("[data-w=card-more]") ? document.activeElement.dataset.id : null, parts = [];
    if (about) { const p = document.createElement("p"); p.textContent = about.summary; parts.push(head(about.title), p); }
    if (events.length) parts.push(head(heading ?? (events[0].km === null ? "Happening there" : "Happening nearby")), ...events.map(({ entity: e, km }) => row("button", e.title, `${km === null ? "" : `${kilometres(km)} km away · `}${told(e)} · ${e.source}`, e.id)));
    if (news.length) parts.push(head("In the news"), ...news.map(e => row("button", e.title, `${e.source} · ${ago(e.time, now())}`, e.id)));
    const spots = nearby.filter(p => p.title !== about?.title).slice(0, 5);
    if (spots.length) parts.push(head("Around here"), ...spots.map(p => row("p", p.title, [`${kilometres(p.km)} km`, p.kind].filter(Boolean).join(" · "))));
    $("card-more").replaceChildren(...parts);
    if (focus) [...$("card-more").children].find(el => el.dataset.id === focus)?.focus({ preventScroll: true });
  }

  // ── Consent ──────────────────────────────────────────────────────
  // Only the owner's own click on Allow records permission.
  function consent(then) {
    asked = then;
    $("consent-hosts").textContent = [...new Set(LAYERS.flatMap(l => l.hosts.split(", ")).concat(LOOKUP_HOSTS).filter(Boolean))].join(", ");
    $("consent").hidden = false; $("allow").focus();
    return Promise.resolve();
  }

  // ── Timeline ─────────────────────────────────────────────────────
  function setTime(value, jump = true) {
    if (riding && value !== null && !ORBITS.has(chosen?.layer)) choose(null);
    at = value === null || value >= Date.now() - 60_000 ? null : value;
    if (at === null) playing = 0;
    globe?.setTime(now(), jump);
    for (const l of LAYERS) if (!ORBITS.has(l.id) && layers.get(l.id).on) paint(l.id);
    renderTime(); renderLayers(); renderList();
  }
  /** When things happened: a bar for each three hours, in the colours of the layers. */
  let barred = "";
  function renderBars() {
    const canvas = $("bars"), groups = Object.fromEntries(["news", "events", "quakes", "disasters"].filter(id => layers.get(id).on).map(id => [id, layers.get(id).items]));
    const all = bars(groups), most = Math.max(4, ...all.map(b => b.total)), wide = Math.round(canvas.clientWidth * devicePixelRatio), high = Math.round(canvas.clientHeight * devicePixelRatio), now = `${wide}:${high}:${JSON.stringify(all)}`;
    if (!wide || now === barred) return;
    barred = now; canvas.width = wide; canvas.height = high;
    const c = canvas.getContext("2d"), step = wide / BARS;
    all.forEach((bar, i) => {
      let y = high;
      for (const [id, count] of Object.entries(bar.parts)) { const tall = Math.max(devicePixelRatio, count / most * high); c.fillStyle = LAYER[id].color; c.globalAlpha = 0.62; c.fillRect(i * step + step * 0.16, y - tall, step * 0.68, tall); y -= tall; }
    });
  }
  function renderTime() {
    const slider = $("time"), hours = at === null ? 0 : (at - Date.now()) / 3_600_000;
    if (document.activeElement !== slider || playing) slider.value = String(hours);
    const text = at === null ? "Live" : new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
    $("time-label").textContent = text; slider.setAttribute("aria-valuetext", text);
    $("play").textContent = playing ? "Pause" : "Replay"; $("play").setAttribute("aria-pressed", String(!!playing));
    $("now").hidden = at === null; $("speed").hidden = at === null;
  }
  function advance(time) {
    if (time - lastPaint < 200) return;
    const step = lastPaint ? Math.min(500, time - lastPaint) : 0; lastPaint = time;
    // At 1x, one second covers three hours.
    setTime((at ?? Date.now() - TIMELINE_DAYS * DAY) + step * 10_800 * speed, false);
  }

  // ── Briefing ─────────────────────────────────────────────────────
  const caption = (words, place = "") => { const text = cutShort(words); $("caption").textContent = text; $("place").textContent = place; $("athena").hidden = !text; };
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  // Her microphone waits while she talks; the app is told when that changes.
  const turn = () => queueMicrotask(deps.turn);
  function stopBriefing() {
    if (!brief) return;
    brief = 0; turn(); steer?.wake(); steer = null; $("steer").hidden = true; deps.voice.stop(); globe?.stopFlight();
    dialog.dataset.briefing = "false"; $("brief").textContent = "Brief me"; $("steps").replaceChildren();
  }
  async function tell(text, run) {
    // While she is only looking something up, her answer does the talking.
    if (run !== brief || quiet) return;
    // No voice, muted, or a failed synthesis: hold the words long enough to read.
    const from = performance.now(), spoken = !muted && deps.voice.available() ? await deps.voice.speak(text).catch(() => false) : false;
    if (run === brief && !spoken && !steer?.moved) await wait(Math.max(600, Math.min(16_000, 1800 + text.length * 52) - (performance.now() - from)));
  }
  /** Read the briefing's sources and choose its stops. */
  async function survey(country, run = null) {
    const wanted = ["news", "disasters", "quakes", "events"];
    // Scores can add a stop, but the briefing never waits for them.
    const games = layers.get("sports").on ? null : set("sports", true);
    void set("stations", true); void set("aurora", true);
    await ready();
    await Promise.all(wanted.map(id => (layers.get(id).on && layers.get(id).state === "ready" ? null : set(id, true))));
    await Promise.race([games, pause(1500)]);
    if (run !== null && run !== brief) return null;
    const all = wanted.map(id => layers.get(id)), failed = [...new Set(all.flatMap(l => l.failed))], stale = [...new Set(all.flatMap(l => l.stale))];
    const sources = [...new Set(wanted.flatMap(id => LAYER[id].feeds.map(feed => NAMES[feed])))].filter(name => !failed.includes(name));
    const stops = planBriefing({ entities: [...all.flatMap(l => l.items), ...layers.get("sports").items], country });
    if (stops.some(s => s.entity.layer === "sports")) sources.push("ESPN");
    // Judged by what the briefing reads: other layers may still be asking.
    const cut = all.some(l => l.fresh) ? "" : cutOff(all.flatMap(l => l.why), navigator.onLine !== false);
    const script = briefingScript({ stops, sources, failed, stale, country, offline: cut });
    return { stops, script };
  }
  async function startBriefing(country = null) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't check the world. Change it to Ask or Allow and ask me again."); return; }
    if (!consented()) { await consent(() => startBriefing(country)); return; }
    stopBriefing();
    const run = brief = Date.now() + Math.random();
    turn(); dialog.dataset.briefing = "true"; $("brief").textContent = "Stop";
    if (at !== null) setTime(null);
    choose(null); caption(country ? `Checking ${spokenCountry(country)}…` : "Checking the world…");
    const found = await survey(country, run);
    if (!found) return;
    const { stops, script } = found;
    deps.record(briefingMessage(script, stops));
    talk.listed("brief", stops.map(stop => stop.entity)); talk.said(script.opening);
    $("steps").replaceChildren(...stops.map(() => document.createElement("i")));
    caption(script.opening);
    if (country && centres.has(country)) void sail({ ...centres.get(country), height: heightFor(centres.get(country)) });
    await tell(script.opening, run);
    // Asked something else while she opened: Back and Next belonged to nothing then.
    if (run !== brief) return;
    steer = briefingWheel(); $("steer").hidden = !stops.length; renderSteer();
    for (let i = 0; i < stops.length;) {
      if (run !== brief) return;
      const { entity, text } = stops[i];
      steer.moved = false; steer.at = i; steer.to = null; steer.last = stops.length - 1; renderSteer();
      [...$("steps").children].forEach((dot, n) => { dot.dataset.state = n < i ? "done" : n === i ? "now" : ""; });
      choose(entity.id, { fly: false });
      caption(text, entity.layer === "news" ? spokenCountry(entity.country).replace(/^the /, "") : LAYER[entity.layer].label);
      const flight = sail({ lat: entity.lat, lon: entity.lon, height: entity.span ? heightFor(entity) : 6_500_000 });
      // She starts talking as the globe settles, not after it stops.
      await Promise.race([flight, pause(motion() ? 1700 : 0)]);
      await tell(text, run);
      if (run !== brief) return;
      if (!steer.moved) await wait(450);
      while (run === brief && steer.held && !steer.moved) await steer.changed();
      if (run !== brief) return;
      i = steer.to ?? i + 1;
    }
    $("steer").hidden = true;
    if (run !== brief) return;
    choose(null);
    if (script.closing) { caption(script.closing); globe?.home(globe.centre().lon); await tell(script.closing, run); }
    if (run === brief) { stopBriefing(); caption(script.closing || script.opening); }
  }
  /** Back, Pause and Next. A move cuts the sentence short and wakes the loop. */
  function briefingWheel() {
    let wake, change = new Promise(resolve => { wake = resolve; });
    return { at: 0, last: 0, to: null, held: false, moved: false, changed: () => change, wake() { const done = wake; change = new Promise(resolve => { wake = resolve; }); done(); } };
  }
  const wait = ms => (steer ? Promise.race([pause(ms), steer.changed()]) : pause(ms));
  function go(to) { if (!steer || to < 0) return; steer.to = to; steer.moved = true; steer.held = false; deps.voice.stop(); steer.wake(); renderSteer(); }
  function hold() {
    if (!steer) return;
    steer.held = !steer.held;
    // Going on again starts this stop from its beginning.
    if (steer.held) deps.voice.stop(); else { steer.to = steer.at; steer.moved = true; }
    steer.wake(); renderSteer();
  }
  function renderSteer() {
    $("back").disabled = !steer?.at; $("hold").textContent = steer?.held ? "Continue" : "Pause"; $("hold").setAttribute("aria-pressed", String(!!steer?.held));
    $("next").textContent = steer && steer.at >= steer.last ? "Finish" : "Next";
  }
  // With pictures on there is something to see from low down.
  function approach(town) {
    const height = globe?.centre().height ?? 4_000_000;
    // With no internet the ground is a blur from low down.
    if (!layers.get("imagery").on || offline || navigator.onLine === false) return Math.max(1_500_000, Math.min(4_000_000, height));
    return town ? 90_000 : Math.max(30_000, Math.min(4_000_000, height * 0.55));
  }
  const heightFor = centre => Math.max(6_000_000, Math.min(13_000_000, (centre.span ?? 10) * 300_000));

  /** Her answer: under the globe, aloud, and in the chat when it was asked there. */
  async function answer(text, title = "") {
    const pass = relay; relay = null; pass?.(text); talk.said(text);
    const run = brief = Date.now() + Math.random();
    turn(); caption(text, title); await tell(text, run);
    if (run === brief) { brief = 0; turn(); }
  }

  // ── Command line ─────────────────────────────────────────────────
  async function command(text, told = null) {
    relay = told;
    if (await talk.takes(text)) return;
    const plan = talk.command(text);
    if (plan) return perform(plan);
  }
  // WORLD-TALK-1: what is said about the thing that is on the globe already.
  const talk = worldDoes({ deps, layers, find, choose, sail, answer, caption, status, perform: plan => perform(plan), place, set, setLook, setTime, spotOf, look, go, hold, stop: stopBriefing, goLive: () => goLive(),
    globe: () => globe, chosen: () => chosen, steer: () => (brief ? steer : null), riding: () => riding, shapes: () => shapes, now, at: () => at, wide: () => dialog.clientWidth > 700, close: () => dialog.close(),
    turn: () => ++placing, still: run => run === placing && dialog.open, replay: () => { if (!playing) $("play").click(); }, mute: on => { if (muted !== on) $("mute").click(); } });
  async function perform(plan) {
    talk.fresh(plan);
    if (plan.action !== "stop" && plan.action !== "layer") stopBriefing();
    if (plan.action === "brief") return startBriefing(plan.country);
    if (plan.action === "stop") { stopBriefing(); if (riding) choose(null); caption(""); return; }
    if (plan.action === "zoom") { await ready(); caption(""); const at = await globe?.step(plan.closer, plan.far); if (at === "widest") caption("This is the whole Earth. I can't go farther out here. For the planets, say “show me the solar system”."); return; }
    if (plan.action === "look") { await ready(); return setLook(plan.look); }
    if (plan.action === "ride") return rideTo(plan);
    if (plan.action === "quakes") return tremors(plan);
    if (plan.action === "recent") return recent(plan);
    if (plan.action === "games") return games(plan);
    if (plan.action === "cameras" || plan.action === "layer" && plan.on && plan.layer === "cameras") return watch(plan);
    if (plan.action === "safety") return safe(plan);
    if (plan.action === "layer" && plan.on && TOLD.has(plan.layer)) return reveal(plan);
    if (plan.action === "wind" || plan.action === "layer" && plan.on && WINDS.has(plan.layer)) return blow(plan);
    if (plan.action === "live") { caption(""); return setTime(null); }
    if (plan.action === "home") { choose(null); caption(""); dialog.dataset.panel = ""; renderTabs(); globe?.home(globe.centre().lon); return; }
    if (plan.action === "layer") { status(`${LAYER[plan.layer].label} ${plan.on ? "on" : "off"}`); return set(plan.layer, plan.on); }
    await ready();
    if (plan.action === "fly") {
      const centre = centres.get(plan.country);
      if (centre) await place(centre, { country: plan.country, whole: true });
      return;
    }
    if (plan.action === "place") return place(plan);
    if (plan.action === "find") return seek(plan.name);
    if (plan.action === "quake") {
      await (layers.get("quakes").on && layers.get("quakes").state === "ready" ? null : set("quakes", true));
      const quake = [...layers.get("quakes").items].sort(plan.pick === "latest" ? (a, b) => b.time - a.time : (a, b) => b.mag - a.mag)[0];
      if (quake) choose(quake.id); else if ($("consent").hidden) status("No earthquakes could be read.");
      return;
    }
    await question(plan.text, visible());
  }
  /** A place the app knows by itself: [point, what place() should know], or null.
   *  "Show me Chicago" flies there at once, also with no internet. */
  function ownPlace(name) {
    const region = regionCalled(name);
    if (region) return [{ lat: region.lat, lon: region.lon }, { town: region.title, height: region.height, region: region.named, land: region.land, article: region.article }];
    const split = townInState(name), own = split ? citiesCalled(split.town, split.state)[0] : knownCity(name), town = split?.town ?? titled(name);
    return own ? [{ lat: own.lat, lon: own.lon }, { town, articles: split ? [`${town}, ${split.state}`, ...cityArticles(town, own)] : cityArticles(town, own) }] : null;
  }
  /** The same from the sources, null when neither has it, undefined when they
   *  could not be reached. Open-Meteo knows towns only, so "Eiffel Tower" was not
   *  found and "Tuscany" was a village: an article with a spot on the map is first. */
  async function searchedPlace(name) {
    const split = townInState(name), names = [...(split ? [`${split.town}, ${split.state}`] : []), titled(name)];
    let unread = false;
    for (const each of names) {
      const about = await look("about", { name: each }).catch(() => { unread = true; return null; });
      if (!about?.point) continue;
      const wide = about.wide >= 100, near = layers.get("imagery").on ? 20_000 : 1_500_000;
      return [about.point, { town: about.title, about, ...(wide ? { region: `${about.the ? "the " : ""}${about.title}`, land: true } : {}), ...(about.wide ? { height: Math.max(near, Math.min(3_000_000, about.wide * 7000)) } : {}) }];
    }
    // "Mount Washington" is a name, "Paris Texas" a town and its state.
    let found = await look("find", { name: names.at(-1) }).catch(() => undefined);
    if (found === null && split) found = await look("find", { name: names[0] }).catch(() => undefined);
    // Not found among the towns says little when Wikipedia did not answer.
    if (!found && unread) return undefined;
    return found ? [{ lat: found.lat, lon: found.lon }, { town: found.title, population: found.population, articles: [found.title, ...(found.region ? [`${found.title}, ${found.region}`] : [])] }] : found;
  }
  /** A town, landmark or region by name. */
  async function seek(name) {
    const own = ownPlace(name);
    if (own) return place(...own);
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can only find countries."); return; }
    if (!consented()) { await consent(() => seek(name)); return; }
    caption(`Looking for ${name}…`);
    const run = ++placing, found = await searchedPlace(name);
    if (run !== placing || !dialog.open) return;
    if (!found) { caption(found === null ? `I could not find a place called ${name}.` : "I could not reach the place search just now."); return; }
    await place(...found);
  }
  /** "Are there any wildfires right now?" */
  async function recent(plan) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't check the live sources."); return; }
    if (!consented()) { await consent(() => recent(plan)); return; }
    if (at !== null) setTime(null);
    choose(null); caption("Checking the live sources…");
    const run = ++placing, wanted = recentLayers(plan.kind).map(id => layers.get(id));
    await Promise.all([ready(), ...recentLayers(plan.kind).map(id => (layers.get(id).on && layers.get(id).state === "ready" ? null : set(id, true)))]);
    if (run !== placing || !dialog.open) return;
    const read = wanted.filter(layer => layer.state === "ready");
    if (!read.length) { caption("I could not reach the sources for that just now."); return; }
    const { list, text } = recentScript(plan, read.flatMap(layer => layer.items), now());
    if (list.length) { choose(list[0].id, { fly: false }); void sail({ lat: list[0].lat, lon: list[0].lon, height: 9_000_000 }); }
    talk.listed(plan.kind, list);
    await answer(text, list[0]?.title ?? "");
  }
  /** "Show me the cameras in London" */
  async function watch({ name = "" }) {
    const place = cameraPlace(name);
    if (name && !place) { caption(`I have no street cameras in ${name}. I can show London, Finland, Los Angeles, San Francisco Bay and Hong Kong.`); return; }
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't open street cameras."); return; }
    if (!consented()) { await consent(() => watch({ name })); return; }
    if (at !== null) setTime(null);
    choose(null); caption("Finding the street cameras…");
    const run = ++placing, layer = layers.get("cameras");
    await Promise.all([ready(), layer.on && layer.state === "ready" ? null : set("cameras", true)]);
    if (run !== placing || !dialog.open) return;
    const found = cameraPlaces(layer.items), here = place && found.find(e => e.site === place.id);
    talk.listed("cameras", []);
    if (here) { caption(""); choose(here.id); return; }
    caption(place || !found.length ? `I could not reach the street cameras${place ? ` in ${place.place}` : ""} just now.` : `Street cameras in ${found.map(e => CAMERAS.find(c => c.id === e.site).place).join(", ").replace(/, ([^,]+)$/, " and $1")}. Press one of the green marks.`);
    if (!place && found.length) globe?.home(globe.centre().lon);
  }
  /** "How safe is Mexico?" */
  async function safe({ country, town = "" }) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't read the travel advice."); return; }
    if (!consented()) { await consent(() => safe({ country, town })); return; }
    if (at !== null) setTime(null);
    choose(null); caption(`Checking the travel advice for ${spokenCountry(country)}…`);
    const run = ++placing, layer = layers.get("safety"); instead("safety");
    await Promise.all([ready(), layer.on && layer.state === "ready" ? null : set("safety", true)]);
    if (run !== placing || !dialog.open) return;
    const e = find(`safety:${country}`);
    if (!e) { caption(layer.state === "ready" ? `Neither list says anything about ${spokenCountry(country)}.` : "I could not reach the travel advice just now."); return; }
    choose(e.id); talk.judged(e);
    // "Is it safe to go to Cancun?" is answered for Mexico, and says so.
    await answer(town ? `${town} is in ${safetyScript(e).replace(/^The /, "the ")}` : safetyScript(e), e.title);
  }
  /** The next thing asked for takes the place of the last one, so the globe stays
   *  calm. What the owner switched on in Layers is theirs and stays. */
  function instead(id) {
    if (asking && asking !== id && layers.get(asking).on) void set(asking, false);
    asking = !LAYER[id].core && (asking === id || !layers.get(id).on) ? id : null;
  }
  /** A place in a question: { name, lat, lon, whole, country }, null when nobody
   *  knows it, undefined when the search could not be reached. */
  async function spotOf(name) {
    if (name === HERE) { const home = deps.home?.(); return home ? { name: home.name, lat: home.lat, lon: home.lon, country: null, guess: !!home.guess } : null; }
    const country = countryCalled(name);
    if (country && centres.has(country)) return { name: spokenCountry(country), ...centres.get(country), whole: true, country };
    const found = ownPlace(name) ?? (blocked() || !consented() ? undefined : await searchedPlace(name));
    return found ? { name: found[1].region || found[1].town || name, ...found[0], country: null, wide: !!found[1].region, height: found[1].height } : found;
  }
  /** WORLD-ASK-1: "show undersea cables", "what planes are over Chicago", "where are the northern lights". */
  async function reveal(plan) {
    const id = plan.layer, layer = layers.get(id), file = LINES.has(id), what = LAYER[id].label.toLowerCase();
    if (!file && blocked()) return answer("Web access is set to Deny in tool permissions, so I can't check the live sources.");
    if (!file && !consented()) { await consent(() => reveal(plan)); return; }
    if (at !== null) setTime(null);
    choose(null); caption(file ? `Opening the ${what}…` : "Checking the live sources…");
    const run = ++placing;
    await ready();
    let spot = plan.near ? await spotOf(plan.near) : null;
    if (run !== placing || !dialog.open) return;
    if (plan.near && !spot) return answer(plan.near === HERE ? "I don't know where you are. Name a town, for example Chicago, and I'll look there." : spot === null ? `I could not find a place called ${plan.near}.` : `I could not look up where ${plan.near} is just now.`);
    // Aircraft are heard around one point. From far out that is open sea more often than not.
    if (id === "aircraft" && !spot) {
      const here = globe?.centre(), home = await spotOf(HERE);
      spot = here && here.height < 4_000_000 ? { name: "the middle of your view", lat: here.lat, lon: here.lon } : home ?? { name: "London", ...knownCity("London") };
    }
    instead(id);
    if (id === "aircraft" || id === "gps") layer.from = spot;
    const pending = layer.on && layer.state === "ready" && !layer.from ? null : layer.on ? load(id) : set(id, true);
    layer.turn = false;
    await pending;
    if (run !== placing || !dialog.open) return;
    if (layer.state !== "ready") return answer(file ? "I could not read that file on this device." : `I could not reach ${[...new Set(LAYER[id].feeds.map(feed => NAMES[feed]))].join(" or ") || "NOAA"} just now.`);
    const { words, list = [], point = null } = layerScript(plan, { items: layer.items, raw: layer.raw, spot, over: beneath, ago: id === "clouds" ? ago(layer.raw?.time ?? null) : "",
      inside: p => !!spot?.country && countryAt(shapes, p.lat, p.lon) === spot.country });
    const first = list[0];
    talk.listed("layer", list, plan);
    // On a phone a card takes the place of her words, and here the words are the answer.
    if (first && dialog.clientWidth > 700) choose(first.id, { fly: false });
    if (spot?.whole) { globe?.shade(shapes.get(spot.country)); void sail({ ...spot, height: heightFor(spot) }); }
    else if (spot) void sail({ lat: spot.lat, lon: spot.lon, height: { aircraft: 900_000, military: 2_600_000, hotspots: 1_500_000 }[id] ?? Math.max(4_000_000, spot.height ?? 0) });
    else if (file) void sail({ lat: 38, lon: id === "cables" ? -35 : 25, height: id === "cables" ? 12_000_000 : 9_500_000 });
    else if (first ?? point) void sail({ lat: (first ?? point).lat, lon: (first ?? point).lon, height: 9_000_000 });
    else globe?.home(globe.centre().lon);
    await answer(spot?.guess ? `${words} I took ${spot.name} from your time zone; name a town to look elsewhere.` : words, spot ? spot.name.replace(/^the /, "").replace(/^./, letter => letter.toUpperCase()) : LAYER[id].label);
  }
  /** "Show me the NFL games" */
  async function games(plan) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't check the scores."); return; }
    if (!consented()) { await consent(() => games(plan)); return; }
    if (at !== null) setTime(null);
    choose(null); caption("Checking the scores…");
    const run = ++placing, layer = layers.get("sports");
    await Promise.all([ready(), layer.on && layer.state === "ready" ? null : set("sports", true)]);
    if (run !== placing || !dialog.open) return;
    if (layer.state !== "ready") { caption("I could not reach ESPN just now."); return; }
    const { list, text } = gamesScript(plan, layer.items), first = list.find(e => e.lat !== null);
    if (first) {
      choose(first.id, { fly: false }); void sail({ lat: first.lat, lon: first.lon, height: 6_500_000 });
      const more = list.filter(e => e !== first).slice(0, 6);
      if (more.length) renderMore({ about: null, nearby: [], news: [], events: more.map(entity => ({ entity, km: null })), heading: "More games" });
    }
    talk.listed("games", list);
    await answer(text, plan.name || "League games");
  }
  /** "Any earthquakes near Tokyo today?" */
  async function tremors({ name, hours }) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't check for earthquakes."); return; }
    if (!consented()) { await consent(() => tremors({ name, hours })); return; }
    if (at !== null) setTime(null);
    choose(null); caption(`Checking for earthquakes near ${name}…`);
    const run = ++placing, country = countryNamed(name), city = !countryCalled(name) || !!regionCalled(name);
    const [spot] = await Promise.all([city ? ownPlace(name) ?? searchedPlace(name) : null, ready(), layers.get("quakes").on && layers.get("quakes").state === "ready" ? null : set("quakes", true)]);
    if (run !== placing || !dialog.open) return;
    if (city && !spot) { caption(spot === null ? `I could not find a place called ${name}.` : "I could not reach the place search just now."); return; }
    if (layers.get("quakes").state !== "ready") { caption("I could not reach USGS just now."); return; }
    const found = spot && { ...spot[0], title: spot[1].town };
    const inside = city ? null : country, point = city ? found : centres.get(country);
    const list = quakesNear(layers.get("quakes").items, { point, shapes, whole: inside }, hours, now());
    const words = quakeScript({ title: found?.title, whole: inside, hours, found: list }, now()), title = found?.title ?? spokenCountry(country).replace(/^the /, "");
    if (list.length) {
      choose(list[0].entity.id, { fly: false });
      renderMore({ about: null, nearby: [], news: [], events: list.slice(1, 6) });
    }
    if (inside) globe?.shade(shapes.get(inside));
    void sail({ ...point, height: inside ? heightFor(point) : 2_600_000 });
    talk.listed("quakes", list.map(({ entity }) => entity));
    await answer(words, title);
  }
  /** Athena's own use of the globe while she answers in the chat. It shows
   *  what she asked for and hands her the facts, without speaking them. */
  async function present(what) {
    const plan = parseGlobeAsk(what);
    if (!plan) throw new Error("The globe cannot show that.");
    if (blocked()) throw new Error("Web access is set to Deny in tool permissions.");
    await open();
    if (!consented()) {
      await consent(() => perform(plan));
      return { text: "World is open and is asking the owner to allow its live sources. Nothing has been read yet. Tell the owner to press Allow and ask again.", summary: "World is waiting for permission", target: "" };
    }
    stopBriefing(); quiet = true; relay = null;
    try {
      // A place's card lists its events, so the live layers come first.
      const live = goLive();
      if (["fly", "place", "find"].includes(plan.action)) await Promise.race([live, pause(8000)]);
      if (plan.action === "brief") {
        choose(null); caption(plan.country ? `Checking ${spokenCountry(plan.country)}…` : "Checking the world…");
        const { stops, script } = await survey(plan.country);
        caption("");
        const first = stops[0]?.entity;
        if (first && dialog.open) { choose(first.id, { fly: false }); void sail({ lat: first.lat, lon: first.lon, height: 6_500_000 }); }
        return { text: [script.opening, ...stops.map(s => s.text), script.closing].filter(Boolean).join("\n"), summary: `Read ${stops.length} events from World's sources`, target: "" };
      }
      await perform(plan);
      const lines = [$("caption").textContent];
      if (chosen) lines.push(chosen.title, ...chosen.facts, $("card-source").textContent, chosen.url, ...[...$("card-more").querySelectorAll("h3,p,[data-id]")].map(el => (el.lastElementChild ? `${el.firstChild.textContent} (${el.lastElementChild.textContent})` : el.textContent)));
      return { text: [...new Set(lines.filter(Boolean))].join("\n"), summary: chosen ? `Showed ${chosen.title}` : "Looked on the globe", target: "" };
    } finally { quiet = false; }
  }
  /** Her finished answer, said beside what it is about. */
  async function say(text) {
    if (!dialog.open || !text) return false;
    const run = brief = Date.now() + Math.random();
    turn(); caption(text, chosen?.title ?? ""); await tell(text, run);
    if (run === brief) { brief = 0; turn(); }
    return true;
  }
  /** Turn the wind on, say what it shows and, when asked, go to its peak. */
  async function blow({ layer: id, strongest }) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't read the wind."); return; }
    if (!consented()) { await consent(() => blow({ layer: id, strongest })); return; }
    if (at !== null) setTime(null);
    choose(null); caption(id === "jet" ? "Reading the jet stream…" : "Reading the wind…");
    const run = ++placing, layer = layers.get(id);
    if (!layer.on || !layer.raw) await set(id, true);
    if (run !== placing || !dialog.open) return;
    if (!layer.raw) { caption("I could not reach NOAA's wind forecast just now."); return; }
    talk.listed("wind", [], { action: "wind", layer: id });
    const top = strongestWind(layer.raw), title = id === "jet" ? "Jet stream" : "Wind", words = windScript(layer.raw, top, beneath(top));
    if (strongest) {
      chosen = { id: "wind", layer: "place", title: `Strongest ${id === "jet" ? "jet stream wind" : "wind"}`, lat: top.lat, lon: top.lon, time: null, weight: 1, url: "", source: "NOAA GFS forecast",
        facts: [`${whole(top.speed * 3.6)} km/h (${whole(top.speed * 2.23694)} mph) from the ${top.from}`, coordinates(top), `Forecast for ${new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(layer.raw.time)}`] };
      renderCard(chosen); void sail({ ...top, height: 5_000_000 });
    } else if (globe && globe.centre().height < 6_000_000) globe.home(globe.centre().lon);
    await answer(words, title);
  }
  function setLook(look) {
    for (const button of $("look").children) button.setAttribute("aria-pressed", String(button.value === look));
    globe?.setLook(look);
    status(look === "thermal" ? "Thermal colours show how bright the picture is, not heat." : "");
  }
  async function question(text, items) {
    if (!deps.canAsk()) { caption("I can answer that as soon as I am awake. The briefing and the globe work already."); return; }
    caption("Thinking…");
    const reply = await deps.ask(worldQuestion(text, items, now(), 2600, talk.about()), text);
    if (!dialog.open) return;
    if (!reply) { caption("That question did not go through. The reason is in the chat."); return; }
    caption(reply);
    const run = brief = Date.now() + Math.random();
    turn();
    await tell(reply, run);
    if (run === brief) { brief = 0; turn(); }
  }

  // ── Wiring ───────────────────────────────────────────────────────
  $("layers").replaceChildren(...GROUPS.flatMap(([title, ids]) => { const head = document.createElement("h3"); head.textContent = title; return [head, ...ids.map(id => layerRow(LAYER[id]))]; }));
  function layerRow(spec) {
    const row = document.createElement("div"), label = document.createElement("label"), box = document.createElement("input"), dot = document.createElement("i"), name = document.createElement("span"), count = document.createElement("b"), more = document.createElement("button"), note = document.createElement("small");
    row.dataset.w = `layer-${spec.id}`; row.style.setProperty("--c", spec.color);
    box.type = "checkbox"; box.setAttribute("role", "switch"); box.addEventListener("change", () => { if (asking === spec.id) asking = null; layers.get(spec.id).shut = !box.checked; void set(spec.id, box.checked); });
    // One line for each layer. What it holds and where it comes from opens on ask.
    more.type = "button"; more.className = "w-info"; more.setAttribute("aria-label", "About this layer"); more.setAttribute("aria-expanded", "false"); note.hidden = true;
    more.addEventListener("click", () => { more.setAttribute("aria-expanded", String(more.getAttribute("aria-expanded") !== "true")); renderLayers(); });
    name.textContent = spec.label; label.append(box, dot, name, count); row.append(label, more, note);
    return row;
  }
  const goLive = () => { if (!consented() && !blocked()) return consent(goLive); return Promise.all(LAYERS.filter(l => l.core && !layers.get(l.id).on).map(l => set(l.id, true))); };
  $("live").addEventListener("click", () => void goLive());
  $("brief").addEventListener("click", () => (dialog.dataset.briefing === "true" ? stopBriefing() : void startBriefing()));
  $("list").addEventListener("click", event => { const row = event.target.closest("[data-id]"); if (row) { stopBriefing(); choose(row.dataset.id); } });
  $("look").addEventListener("click", event => { const button = event.target.closest("button"); if (button) setLook(button.value); });
  $("card-more").addEventListener("click", event => { const way = event.target.closest("[data-ride]"); if (way) { if (way.dataset.ride) void ride(chosen.id, way.dataset.ride); else { stopBriefing(); choose(null); caption(""); } return; } const land = event.target.closest("[data-country]"); if (land) { void perform({ action: "fly", country: land.dataset.country }); return; } const row = event.target.closest("[data-id]"); if (row) { stopBriefing(); caption(""); choose(row.dataset.id); } });
  $("back").addEventListener("click", () => go(steer.at - 1));
  $("next").addEventListener("click", () => go(steer.at + 1));
  $("hold").addEventListener("click", hold);
  $("card-close").addEventListener("click", () => { if (chosen?.layer === "place") { stopBriefing(); caption(""); } choose(null); });
  $("card-url").addEventListener("click", () => { if (chosen?.url) deps.page(chosen.url); });
  $("card-ask").addEventListener("click", () => { if (chosen) { const c = chosen; stopBriefing(); void question(`Tell me more about this: ${c.title}. ${c.facts.join(". ")}`, [c]); } });
  $("ask").addEventListener("submit", event => { event.preventDefault(); const text = $("input").value; $("input").value = ""; void command(text); });
  $("mute").addEventListener("click", () => { muted = !muted; if (muted) deps.voice.stop(); renderVoice(); });
  $("allow").addEventListener("click", () => {
    try { deps.storage()?.setItem(CONSENT_KEY, "allowed"); } catch { /* asked again next time */ }
    $("consent").hidden = true;
    const next = asked; asked = null;
    if (consented()) void next?.(); else status("This device would not save the permission. Set Web access to Allow to use live layers.");
  });
  $("refuse").addEventListener("click", () => { $("consent").hidden = true; asked = null; caption(""); status("Live sources stay off. The globe works offline."); });
  $("time").addEventListener("input", event => { playing = 0; stopBriefing(); setTime(Date.now() + Number(event.target.value) * 3_600_000); });
  $("play").addEventListener("click", () => { stopBriefing(); if (playing) playing = 0; else { playing = 1; lastPaint = 0; if (at === null) setTime(Date.now() - TIMELINE_DAYS * DAY); playing = 1; } renderTime(); });
  $("speed").addEventListener("change", event => { speed = Number(event.target.value) || 1; });
  $("now").addEventListener("click", () => setTime(null));
  $("close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", event => {
    const way = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 1, 0], ArrowDown: [0, -1, 0], "+": [0, 0, 1], "=": [0, 0, 1], "-": [0, 0, -1] }[event.key];
    if (!way || !globe || event.ctrlKey || event.metaKey || event.altKey || /^(?:INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    event.preventDefault(); stopBriefing(); globe.nudge(...way);
  });
  for (const name of ["layers", "events"]) $(`${name}-tab`).addEventListener("click", () => { dialog.dataset.panel = dialog.dataset.panel === name ? "" : name; renderTabs(); });
  const renderTabs = () => { for (const name of ["layers", "events"]) $(`${name}-tab`).setAttribute("aria-expanded", String(dialog.dataset.panel === name)); };
  // Closed while the Earth was still being made, it went on drawing for as long as the app was open.
  function still() { globe?.stop(); clearTimeout(resting); resting = setTimeout(() => { if (!dialog.open) globe?.rest(); }, restAfter()); }
  dialog.addEventListener("close", () => { placing++; if (riding) choose(null); stopBriefing(); deps.voice.stop(); playing = 0; still(); clearTimeout(again); clearTimeout(looking); for (const layer of layers.values()) clearTimeout(layer.timer); $("consent").hidden = true; asked = null; });
  globalThis.addEventListener("online", () => setTimeout(retry, 1500));
  document.addEventListener("visibilitychange", () => { if (!dialog.open) return; if (document.hidden) globe?.stop(); else globe?.start(); });
  function renderVoice() {
    const able = deps.voice.available();
    $("mute").textContent = !able ? "No voice" : muted ? "Voice off" : "Voice on";
    $("mute").disabled = !able; $("mute").setAttribute("aria-pressed", String(able && !muted));
  }

  /** World opens on the whole Earth as it is now. What she said last time, and
   *  the place she said it about, belong to the last visit. */
  function fresh() {
    talk.forget(); choose(null); caption(""); status(""); dialog.dataset.panel = "";
    if (at !== null) setTime(null);
    globe?.home(sunnySide(Date.now()));
  }
  async function open(keep = false) {
    if (!dialog.open) { if (!keep) fresh(); dialog.showModal(); if (isLight() && matchMedia("(pointer: coarse)").matches) { const title = dialog.querySelector("h1"); title.tabIndex = -1; title.focus({ preventScroll: true }); }  // On a phone the keyboard would cover the Earth.
 }
    renderVoice(); renderLayers(); renderList(); renderTime(); renderTabs();
    await ready();
    if (!dialog.open) { still(); return; }
    globe?.start();
    for (const l of LAYERS) if (layers.get(l.id).on) void load(l.id);
  }
  return {
    open: async () => { await open(); if (consented()) void goLive(); },
    brief: async country => { await open(); await startBriefing(country); },
    present, say, allowed: consented,
    /** `told` gets her answer in words, for the chat it was asked in. */
    show: async (text, told) => { await open(); if (dialog.open) await command(text, told); },
    /** In the chat, right after an answer of World's: null, { words } to say there, or { show } that opens the globe as it was left. */
    follow: text => { const next = talk.follow(text); return next?.show ? { show: async told => { await open(true); relay = told ?? null; if (dialog.open) await next.show(); } } : next; },
    /** Words the owner spoke while World is open; already screened. */
    hear: text => void command(text),
    /** The owner started talking over her. */
    hush: () => stopBriefing(),
    get isOpen() { return dialog.open; },
    get talking() { return !!brief; },
    close: () => dialog.close(),
  };
}
