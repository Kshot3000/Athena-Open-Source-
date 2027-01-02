/**
 * OFFLINE-2: street maps on this device. The world as a globe that comes down
 * to streets and buildings in the areas the owner downloaded. An area's exact
 * size is shown before anything of it is fetched. Drawn by MapLibre.
 * MAP-2: the way from here to there on foot, by bike and by car, worked out on
 * this device, house numbers, and how far ten minutes on foot reach.
 * NEAR-ME-1: "near me" counts from a spot the owner marked, or from the middle
 * of their town, and a question that needs a map first goes on once it is here.
 * MAP-REAL-1: `last` is what an answer was about, and the functions beside it
 * do what is said next (read in map-real.mjs, done in map-does.mjs).
 */
import { plainReason } from "./now-reach.mjs";
import { isLight } from "./light.mjs";
import { restAfter } from "./rest.mjs";
import { createEta, progressText, sizeText } from "./packs.mjs";
import { parseFind } from "./world-place.mjs";
import { inLanguage } from "./language.mjs";
import { MAP_HERE_KEY, apart, areaId, farText, kindName, mapGaps, mapStyle, mapUrgent, placeThing, readAreas, readHere, readLights, readPlaces, readReach, readRoute, stepAlong, stepWords, timeText } from "./map-source.mjs";

const HOME = new URL("./vendor/streets/", import.meta.url).href;
const SIZES = [[5, "Center", "about 5 km around"], [15, "City", "about 15 km around"], [40, "Region", "about 40 km around"]];
const TAPPED = ["pois", "places_locality", "places_subplace", "places_region", "places_country"];
// What people look for around them, and the word the search knows it by.
const KINDS = [["Food", "food", "restaurant"], ["Coffee", "coffee", "cafe"], ["Groceries", "grocery", "grocery"], ["Pharmacy", "pharmacy", "pharmacy"], ["ATM", "atm", "atm"], ["Toilets", "toilet", "toilets"], ["Parking", "parking", "parking"], ["Sights", "sight", "attraction"]];
const MODES = [["walk", "On foot", "./assets/toys/shoe.webp"], ["bike", "By bike", "./assets/map/bike.webp"], ["drive", "By car", "./assets/plan/car.webp"]], NONE = { type: "FeatureCollection", features: [] };

/** A piece of a wall at night: some windows lit, most of them dark. It repeats on every side of a house. */
/** Windows at night, drawn here: a few warm ones in a block of flats, whole floors in an office, a glass tower with many small ones. */
function litWindows(document, kind) {
  const side = 128, step = 16, canvas = Object.assign(document.createElement("canvas"), { width: side, height: side }), pen = canvas.getContext("2d");
  const warm = ["#ffd98a", "#ffc766", "#fff0c8", "#ffe2a4"];
  if (kind === "lit-floors") for (let y = 0, n = 11; y < side; y += 16) { n = n * 73 % 211; const on = n % 7; for (let x = 0, m = n; x < side; x += 12) { m = m * 91 % 227; if (on > 4 ? m % 9 : on > 1 ? m % 3 === 0 : m % 4) continue; pen.fillStyle = warm[(n + (m % 5 ? 0 : 1)) % 4] + "d0"; pen.fillRect(x + 1, y + 5, 10, 6); } }
  else if (kind === "lit-glass") for (let y = 0, n = 5; y < side; y += 10) for (let x = 0; x < side; x += 8) { n = (n * 75 + 74) % 65537; if (n % 11 > 4) continue; pen.fillStyle = n % 6 ? warm[n % 4] + (n % 2 ? "e6" : "90") : "#a9dcffb0"; pen.fillRect(x + 1.5, y + 2, 5, 6); }
  else for (let y = 0, n = 7; y < side; y += step) for (let x = 0; x < side; x += step) { n = n * 73 % 211; if (n % 5 > 1) continue; pen.fillStyle = n % 3 ? "#ffd98ae6" : "#fff1cce6"; pen.fillRect(x + 4, y + 4, 7, 8); }
  return pen.getImageData(0, 0, side, side);
}

export function createMap(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-map]")].map(node => [node.dataset.map, node]));
  const make = (tag, className = "", words) => { const node = document.createElement(tag); if (className) node.className = className; if (words !== undefined) node.textContent = words; return node; };
  const button = (words, act) => { const node = make("button", "", words); node.type = "button"; node.addEventListener("click", act); return node; };
  const withThing = (node, thing) => { node.style.setProperty("--thing", `url("${thing}")`); return node; };
  let areas = [], known = false, map = null, kit = null, loading = null, places = [], marks = [], turn = 0, rest = 0;
  let getting = false, target = null, km = 15, plan = null, busy = false, chosen = null, removing = "", street = "", spot = null, taps = 0;
  // Directions: both ends, how one travels, and the three ways once they are worked out.
  let going = false, ends = { from: null, to: null }, mode = "walk", ways = {}, plots = 0, flags = [], lit = null, reading = false;
  // NEAR-ME-1: the owner's own spot with its mark, a question waiting for its map, and the last place an answer showed.
  let own = null, ownMark = null, wish = null, shown = null, seen = null;
  try { own = readHere(JSON.parse(host.storage?.()?.getItem(MAP_HERE_KEY) ?? "null")); } catch { /* None kept. */ }
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  const wrong = error => plainReason(String(error?.message ?? error));
  // "2.9 km" is "2,9 km" in the five other languages she speaks.
  const miles = () => /^en-(?:US|GB|LR|MM)$/.test(host.language()), local = text => /^(?:de|es|fr|it|pt)\b/.test(host.language()) ? text.replace(".", ",") : text;
  const far = (a, b) => local(farText(apart(a, b), miles())), long = meters => local(farText(Math.max(meters, 10) / 1000, miles()));

  function keepHere(place) {
    own = place && readHere(place); try { const kept = host.storage?.(); if (own) kept?.setItem(MAP_HERE_KEY, JSON.stringify(own)); else kept?.removeItem(MAP_HERE_KEY); } catch { /* Kept until she closes. */ } markHere();
  }
  /** A small light where the owner is, never for a town's middle. */
  function markHere() { ownMark?.remove(); ownMark = null; if (!map || !own || own.town) return; const node = make("div", "map-me"); node.title = inLanguage("You are here"); ownMark = new kit.Marker({ element: node }).setLngLat([own.lon, own.lat]).addTo(map); }
  const covers = at => areas.some(area => apart(area, at) <= area.km), isHere = place => !!own && !own.town && apart(own, place) < 0.03;
  /** Where "me" is: the marked spot, else the town kept for the weather. A town guessed from the clock is no answer. */
  function whereMe() { if (own) return own; const town = host.home?.(); return town && !town.guess ? { name: town.name, region: town.region, lat: town.lat, lon: town.lon, town: true } : null; }

  function draw() {
    const pick = getting || !areas.length; root.dataset.stage = pick ? "get" : "map"; ui.get.hidden = !areas.length; ui.get.textContent = getting ? "Back to the map" : "Get another area"; ui.form.hidden = pick;
    ui.sizes.replaceChildren(...SIZES.map(([size, name, words]) => { const node = button("", () => { km = size; void measure(); }); node.append(make("strong", "", name), make("small", "", words)); node.setAttribute("aria-pressed", String(size === km)); node.disabled = busy; return node; }));
    ui.sizes.hidden = ui.go.hidden = !target; ui.go.textContent = busy ? "Stop" : plan ? `Download ${sizeText(plan.bytes)}` : "Download"; ui.go.disabled = !busy && !plan; ui.meter.hidden = !busy; ui.where.disabled = ui.look.disabled = busy;
    ui.target.textContent = target ? `${target.name}${target.region ? `, ${target.region}` : ""}` : "Which place would you like to keep?"; ui.how.hidden = !!target;
    ui.head.textContent = places.length ? "Places" : "On this device"; ui.side.hidden = pick; ui.route.hidden = pick || going; ui.kinds.hidden = ui.head.parentElement.hidden = ui.list.hidden = going; ui.way.hidden = !going;
    ui.list.replaceChildren(...(places.length ? places.map((p, i) => row(p.name, `${kindName(p.kind)} · ${far(p.from, p)} away`, p === chosen, () => choose(p), String(i + 1), placeThing(p.kind), !p.unnamed)) : areas.map(a => {
      const item = row(a.name, `${a.km} km around · ${sizeText(a.bytes)} · ${a.places.toLocaleString("en-US")} places`, false, () => fly(a), "", "./assets/signs/map.webp", true), gone = button(removing === a.id ? "Tap again to remove" : "Remove", () => void remove(a)); gone.className = "map-gone"; gone.setAttribute("aria-label", `${gone.textContent}: ${a.name}`); item.append(gone); return item;
    })));
    ui.clear.hidden = !places.length; ui.card.hidden = !chosen || pick;
    if (chosen) { withThing(ui.card, placeThing(chosen.kind)); ui.name.translate = !!chosen.unnamed; ui.name.textContent = chosen.name; ui.kind.textContent = chosen.unnamed ? "" : kindName(chosen.kind); ui.street.textContent = street; ui.point.textContent = `${Math.abs(chosen.lat).toFixed(4)}° ${chosen.lat < 0 ? "S" : "N"}, ${Math.abs(chosen.lon).toFixed(4)}° ${chosen.lon < 0 ? "W" : "E"}`; ui.reach.setAttribute("aria-pressed", String(lit === chosen)); ui.me.setAttribute("aria-pressed", String(isHere(chosen))); }
    if (going) drawWay();
  }
  /** The directions panel: three ways to travel with their times, then every turn. */
  function drawWay() {
    ui.modes.replaceChildren(...MODES.map(([id, name, thing]) => { const got = ways[id], node = withThing(button("", () => { mode = id; drawWay(); void line(); }), thing); node.append(make("strong", "", name), make("small", "", got?.steps ? timeText(got.seconds) : got ? "No way" : ends.from && ends.to ? "…" : "")); node.setAttribute("aria-pressed", String(id === mode)); node.disabled = !got?.steps; return node; }));
    const way = ways[mode]; ui.sum.dataset.tone = way?.error ? "error" : "";
    ui.sum.textContent = !ends.from || !ends.to ? "Type a place or an address, or tap the map and choose where to start and where to go." : !way ? "Working out the way…" : way.error ?? `${long(way.meters)} · ${timeText(way.seconds)}`;
    ui.steps.replaceChildren(...(way?.steps ?? []).map((step, at, all) => { const item = make("li"), look = button("", () => { const [lon, lat] = way.line[step.at]; root.removeAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", "false"); go(lat, lon, 16.6, 40); }); look.dataset.turn = step.turn.replace(" ", "-"); look.append(make("span", "", stepWords(step, all[at - 1])), ...stepAlong(step) ? [make("small", "", stepAlong(step))] : [], make("small", "", long(step.meters))); item.append(look); return item; }));
    if (way?.steps) ui.steps.append(make("li", "streets-arrive", `You arrive at ${ends.to.name}.`), make("li", "streets-caution", "Worked out on this device from the saved map. It knows no traffic, no closed roads and no turn bans, so go by the signs."));
    ui.steps.hidden = ui.listen.hidden = !way?.steps; ui.listen.textContent = reading ? "Stop reading" : "Read aloud"; ui.listen.hidden ||= !host.speak;
  }
  function row(title, words, on, act, mark, thing, named) { const item = make("li"), pick = withThing(button("", act), thing), name = make("strong", "", title); name.translate = !named; pick.className = "pulse-story"; if (mark) pick.dataset.mark = mark; pick.setAttribute("aria-pressed", String(on)); pick.append(name, make("small", "", words)); item.append(pick); return item; }

  async function refresh() {
    if (!host.native()) { known = true; draw(); return; }
    try { areas = readAreas(await host.invoke("map_areas")); known = true; } catch (error) { say(wrong(error), "error"); }
    draw();
  }

  /** Load MapLibre the first time a map is on the screen. */
  function show() {
    clearTimeout(rest); if (map) return Promise.resolve(map);
    return loading ??= (async () => {
      const [gl, base, lights] = await Promise.all([import("./vendor/streets/maplibre-gl.mjs"), import("./vendor/streets/basemaps.mjs"), host.invoke("map_lights").then(readLights, () => [])]); kit = gl; gl.setWorkerUrl(`${HOME}maplibre-gl-worker.mjs`);
      gl.addProtocol("athena-map", async ({ url }) => {
        const [z, x, y] = url.slice("athena-map://".length).split("/").map(Number), got = await host.invoke("map_tile", { z, x, y }), data = got instanceof ArrayBuffer ? got : new Uint8Array(got ?? []).buffer;
        // Not kept here: the map goes on showing the coarser square above it.
        if (!data.byteLength) throw Object.assign(new Error("Not on this device"), { status: 404 }); return { data };
      });
      const start = areas.at(-1);
      map = new gl.Map({ container: ui.canvas, style: mapStyle(base, HOME, lights, isLight()), center: [start?.lon ?? 0, start?.lat ?? 20], zoom: host.motion() ? 1.9 : 12, maxPitch: 75, attributionControl: false, pixelRatio: Math.min(isLight() ? 1.5 : 2, globalThis.devicePixelRatio || 1), fadeDuration: host.motion() ? 250 : 0, reduceMotion: !host.motion(), localIdeographFontFamily: "sans-serif" });
      map.on("error", () => {}); map.on("styleimagemissing", ({ id }) => { if (/^lit-/.test(id) && !map.hasImage(id)) map.addImage(id, litWindows(document, id), { pixelRatio: 2 }); }); map.on("click", tap); map.getCanvas().setAttribute("aria-label", "Map. Arrow keys move it, plus and minus zoom.");
      map.on("move", () => { ui.north.style.setProperty("--turn", `${-map.getBearing()}deg`); });
      await new Promise(done => map.once("load", done)); markHere(); return map;
    })().catch(error => { loading = null; say("The map could not be drawn here. This device may lack 3D graphics (WebGL 2).", "error"); throw error; });
  }
  function letGo() { if (root.open || !map) return; if (going) closeWay(); unmark(); drop(); map.remove(); map = loading = ownMark = null; }

  function go(lat, lon, zoom, pitch = 52) { if (map) map[host.motion() ? "flyTo" : "jumpTo"]({ center: [lon, lat], zoom, pitch, bearing: zoom > 12 ? -18 : 0, duration: 3200, essential: true, curve: 1.5 }); }
  const fly = area => { ui.side.removeAttribute("data-open"); go(area.lat, area.lon, area.km > 30 ? 12.5 : 14.4); };
  function unmark() { for (const mark of marks) mark.remove(); marks = []; }
  const pin = (place, words, act) => { const node = make("div", "map-pin"); node.append(make("span", "", words)); if (act) node.addEventListener("click", event => { event.stopPropagation(); act(); }); return new kit.Marker({ element: node, anchor: "bottom" }).setLngLat([place.lon, place.lat]).addTo(map); };
  const here = at => host.invoke("map_here", { lat: at.lat, lon: at.lon }).then(found => readPlaces([found])[0] ?? null, () => null);
  /** Nothing is chosen any more: its card, its pin and its ten minutes go. */
  function drop() { chosen = null; street = ""; spot?.remove(); spot = null; if (lit) { lit = null; map?.getSource("reach")?.setData(NONE); } }
  function choose(place, move = true) {
    if (lit && lit !== place) { lit = null; map?.getSource("reach")?.setData(NONE); } chosen = place; street = ""; marks.forEach((m, i) => m.getElement().toggleAttribute("data-on", places[i] === place)); spot?.remove(); spot = null;
    if (map && !places.includes(place)) { spot = pin(place, ""); spot.getElement().toggleAttribute("data-on", true); }
    if (move) go(place.lat, place.lon, Math.max(15.6, map?.getZoom() ?? 0)); root.removeAttribute("data-browse"); draw();
    // Its address, when the map knows one and it is not its name already.
    if (!/^address/.test(place.kind) && place.kind !== "minor_road") void here(place).then(found => { if (chosen === place && found && found.name !== place.name) { street = found.name; draw(); } });
  }
  function clear() { places = []; drop(); unmark(); draw(); }
  async function tap(event) {
    const mine = ++taps, [hit] = map.queryRenderedFeatures([[event.point.x - 8, event.point.y - 8], [event.point.x + 8, event.point.y + 8]], { layers: TAPPED.filter(id => map.getLayer(id)) }), own = hit && (hit.properties["name:en"] || hit.properties.name);
    if (own) { choose({ name: String(own), kind: String(hit.properties.kind_detail || hit.properties.kind || ""), lat: hit.geometry.coordinates?.[1] ?? event.lngLat.lat, lon: hit.geometry.coordinates?.[0] ?? event.lngLat.lng }, false); return; }
    // Any spot on a street: its address, so that a way can start or end there.
    const at = { lat: event.lngLat.lat, lon: event.lngLat.lng }, found = map.getZoom() < 13 ? null : await here(at); if (mine !== taps) return;
    if (found) choose(Object.freeze({ ...found, ...at }), false); else { drop(); draw(); }
  }
  const middle = () => { const at = map?.getCenter(), area = areas.at(-1); return at && map.getZoom() > 8 ? { lat: at.lat, lon: at.lng } : { lat: area?.lat ?? 0, lon: area?.lon ?? 0 }; };
  const search = async (words, at) => readPlaces(await host.invoke("map_find", { words, lat: at.lat, lon: at.lon }));

  /** Find places by name or kind, around the middle of the map, a place that is
   *  named, or a place that is already known. Returns the words for the conversation. */
  async function find(about, near = "", asked = null) {
    const mine = ++turn; ui.field.value = near && !near.town ? `${about} near ${near.name ?? near}` : about; say("Looking…");
    try {
      let from = middle(), near_ = null;
      if (near?.name) from = near_ = near;
      else if (near) { [near_] = await search(near, from); if (mine !== turn) return "I stopped looking."; if (!near_) { say(`“${near}” is not on the maps here.`); return `“${near}” is not on the maps on this device.`; } from = near_; }
      let found = await search(about, from); if (mine !== turn) return "I stopped looking.";
      const spot = { name: near_?.name ?? "", lat: from.lat, lon: from.lon, ...(near_?.town && { town: true }), ...(near_?.named && { named: true }) }; seen = { about, from: spot, label: near_ ? near_.town ? `the middle of ${near_.name}` : near_.name : "the middle of the map", places: [], at: 0, asked };
      if (!found.length) { clear(); say(`Nothing called “${about}” on the maps here.`); return `I found nothing called “${about}” on the maps on this device.`; }
      found = found.map(p => ({ ...p, from: { lat: from.lat, lon: from.lon } })); if (asked) { found.sort((a, b) => apart(from, a) - apart(from, b)); shown = found[0]; }
      // "Within a mile": what lies farther is left out, and with nothing that near the closest is named as what it is.
      const inReach = asked?.within ? found.filter(p => apart(from, p) <= asked.within) : found, none = !inReach.length; if (!none) found = inReach; seen = { ...seen, places: found }; if (going) closeWay(); places = found; drop(); await show(); if (mine !== turn) return "I stopped looking."; unmark();
      marks = found.map((p, i) => pin(p, String(i + 1), () => choose(p)));
      choose(found[0]); say(found[0].kind === "address_near" ? "The map does not know this house number. This is the nearest one on the street." : ""); const away = far(from, found[0]), label = near_ ? near_.town ? `the middle of ${near_.name}` : near_.name : "the middle of the map";
      if (none) return [mapUrgent(about), /* asked in English only */ `There is nothing that near. The closest is ${found[0].unnamed ? "" : `${found[0].name}, `}${away} from ${label} in a straight line.` /* for every language */].filter(Boolean).join(" ");
      if (asked) return [mapUrgent(about), found[0].unnamed ? `Here ${found.length === 1 ? "it is" : `are ${found.length} places`} on the map. The closest is ${away} from ${label} in a straight line.` : `${found[0].name} is the closest, ${away} from ${label} in a straight line.`, ...others(found, from), mapGaps(asked), near_?.town && !near_.named ? "I only know your town. Tap your own street on the map and press “I'm here”, and I count from there." : ""].filter(Boolean).join(" ");
      return found[0].unnamed ? `Here ${found.length === 1 ? "it is" : `are ${found.length} places`} on the map. The closest is ${away} from ${label} in a straight line.` : `${found.length === 1 ? "Here it is" : `Here are ${found.length} places`} on the map. ${found[0].name} is ${near_ || found.length > 1 ? "the closest, " : ""}${away} from ${label} in a straight line.`;
    } catch (error) { if (mine === turn) say(wrong(error), "error"); return wrong(error); }
  }

  /** The next two by name, so that the answer is a choice also for somebody who only listens. */
  function others(found, from) { const next = found.slice(1).filter((p, i, all) => !p.unnamed && p.name !== found[0].name && all.findIndex(q => q.name === p.name) === i).slice(0, 2).map(p => `${p.name} (${far(from, p)})`); return next.length === 2 ? [`Then come ${next[0]} and ${next[1]}.`] : next.length ? [`Then comes ${next[0]}.`] : []; }

  // --- Directions.
  const shape = lines => ({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: lines } });
  function unplot() { for (const flag of flags) flag.remove(); flags = []; map?.getSource("way")?.setData(NONE); }
  /** Draw the way that is chosen, with its two ends, and bring all of it into sight. */
  async function line() {
    const way = ways[mode], mine = plots; try { await show(); } catch { return; } if (mine !== plots) return; unplot(); if (!way?.steps) return;
    map.getSource("way").setData(shape([way.line])); flags = [[ends.from, "A"], [ends.to, "B"]].map(([place, letter]) => { const flag = pin(place, letter); flag.getElement().classList.add("map-end"); return flag; });
    const xs = way.line.map(p => p[0]), ys = way.line.map(p => p[1]), panel = ui.side.checkVisibility?.() && ui.side.offsetWidth < root.clientWidth * 0.6 ? ui.side.getBoundingClientRect().right - root.getBoundingClientRect().left : 0;
    map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { left: panel + 70, right: 90, top: 130, bottom: 90 }, pitch: 0, bearing: 0, maxZoom: 16.5, duration: host.motion() ? 1800 : 0, essential: true });
  }
  /** Work out all three ways between the two ends. Returns the one that is shown. */
  async function plot() {
    const mine = ++plots; ways = {}; unplot(); if (reading) host.hush?.(); drawWay(); const { from, to } = ends; if (!from || !to) return null;
    const got = await Promise.all(MODES.map(([id]) => host.invoke("map_route", { from: [from.lat, from.lon], to: [to.lat, to.lon], mode: id }).then(way => readRoute(way) ?? { error: "That way could not be read." }, error => ({ error: wrong(error) }))));
    if (mine !== plots) return null; MODES.forEach(([id], i) => { ways[id] = got[i]; }); if (!ways[mode].steps) mode = MODES.map(([id]) => id).find(id => ways[id].steps) ?? mode; drawWay(); await line(); return ways[mode];
  }
  /** Open the directions panel, with one end or both already known. */
  function openWay(change = {}) {
    going = true; ends = { ...ends, ...change }; if (ends.from && ends.to && apart(ends.from, ends.to) < 0.005) ends = { from: null, to: null, ...change };
    ui.from.value = ends.from?.name ?? ""; ui.to.value = ends.to?.name ?? ""; places = []; unmark(); drop(); root.setAttribute("data-browse", ""); ui.browse.setAttribute("aria-pressed", "true"); say(""); draw();
    if (ends.from && ends.to) return plot(); (ends.from ? ui.to : ui.from).focus(); return Promise.resolve(null);
  }
  function closeWay() { going = false; plots++; ways = {}; unplot(); if (reading) host.hush?.(); root.removeAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", "false"); draw(); }
  /** What was typed for an end becomes a place on the map. False when it is not there. */
  async function typed(which) {
    const words = ui[which].value.trim(); if (!words) { ends[which] = null; return true; } if (ends[which]?.name === words) return true;
    const [found] = await search(words, ends.from ?? ends.to ?? middle()); if (!found) { ui.sum.dataset.tone = "error"; ui.sum.textContent = `“${words}” is not on the maps here.`; return false; } ends[which] = found; ui[which].value = found.name; return true;
  }
  async function listen() {
    const way = ways[mode]; if (reading) { host.hush?.(); return; } if (!way?.steps || !host.speak) return; reading = true; drawWay();
    const said = [`${long(way.meters)}, ${timeText(way.seconds)}.`, ...way.steps.map((step, at, all) => `${inLanguage(stepWords(step, all[at - 1]))}, ${stepAlong(step) ? `${inLanguage(stepAlong(step))}, ` : ""}${long(step.meters)}.`), inLanguage(`You arrive at ${ends.to.name}.`)].join(" ");
    try { await host.speak(said); } finally { reading = false; if (going) drawWay(); }
  }
  /** Every street within ten minutes on foot of the chosen place, lit. */
  async function reach() {
    const place = chosen; if (!place || !map) return; if (lit === place) { lit = null; map.getSource("reach").setData(NONE); say(""); draw(); return; } say("Looking…");
    try {
      const bands = readReach(await host.invoke("map_reach", { from: [place.lat, place.lon], mode: "walk", minutes: 10 })); if (chosen !== place) return;
      map.getSource("reach").setData({ type: "FeatureCollection", features: bands.map((lines, band) => ({ type: "Feature", properties: { band }, geometry: { type: "MultiLineString", coordinates: lines } })) }); lit = place; say("Every street within 10 minutes on foot is lit."); go(place.lat, place.lon, 14.7, 0);
    } catch (error) { say(wrong(error), "error"); } draw();
  }
  /** Directions asked for in the conversation. Returns the words that stay there. */
  async function route(to, from, how, there = false) {
    const mine = ++turn, lost = name => `“${name}” is not on the maps on this device.`; if (how) mode = how;
    try {
      const me = whereMe(), start = !from && me && !me.town && covers(me) ? me : null, [b] = there && shown?.name === to ? [shown] : await search(to, start ?? (!from && me && covers(me) ? me : middle())); if (mine !== turn) return "I stopped looking."; if (!b) { say(lost(to)); return lost(to); }
      const [a] = from ? await search(from, b) : [start]; shown = b; if (mine !== turn) return "I stopped looking.";
      // The start is not on the map: the destination stands, and the start is asked for.
      if (from && !a) { seen = { places: [b], at: 0, ask: "start", to: b, mode: how ?? "" }; void openWay({ from: null, to: b }); say(lost(from)); return `${lost(from)} Type another place or an address under Starting point.`; }
      return await travel(a, b, mine);
    } catch (error) { if (mine === turn) say(wrong(error), "error"); return wrong(error); }
  }
  /** The way between two places that are known, drawn, and its words. Without a start it is asked for. */
  async function travel(a, b, mine = ++turn) {
    if (!a) seen = { places: [b], at: 0, ask: "start", to: b, mode };
    const way = await openWay({ from: a, to: b }); if (!a) return `Where do you start? Type a place or an address under Starting point, and I will work out the way to ${b.name}.`; if (mine !== turn || !way) return "I stopped looking."; if (!way.steps) return way.error; seen = { places: [b], at: 0, way: { from: a, to: b, mode, ways } };
    return `${{ walk: "On foot", bike: "By bike", drive: "By car" }[mode]} from ${a.name} to ${b.name} it is ${long(way.meters)}, about ${timeText(way.seconds)}. Every turn is listed beside the map. I worked it out from the saved map, which knows no traffic and no closed roads.`;
  }

  /** Look up a place to keep, and ask how much it needs. */
  async function look(words) {
    const name = words.trim(); if (!name || busy) return; ui.where.value = name; target = plan = null; draw(); const mine = ++turn;
    if (host.blocked()) { say("Web access is set to Deny in tool permissions, so I cannot look for places.", "error"); return; }
    say("Finding the place…");
    try { const found = parseFind((await host.invoke("world_feed", { id: "find", name })).text); if (mine !== turn) return; if (!found) { say(`I could not find “${name}”. Try the name of a town or city.`); return; } target = { name: found.title, region: found.region, lat: found.lat, lon: found.lon }; await measure(); } catch (error) { if (mine === turn) say(wrong(error), "error"); }
  }
  async function measure() {
    if (!target || busy) return; const mine = ++turn; plan = null; draw(); say("Measuring the download…");
    const area = { id: areaId(target.name, target.lat, target.lon, km), name: target.name, lat: target.lat, lon: target.lon, km, zoom: 15 };
    try { const bytes = await host.invoke("map_plan", { area }); if (mine !== turn) return; plan = { area, bytes }; say(wish ? "Then I go on with what you asked." : areas.some(a => a.id === area.id) ? "You already have this one. Downloading it again brings the newest map." : areas.length ? "" : "With the first area comes a simple map of the whole world."); } catch (error) { if (mine === turn) say(wrong(error), "error"); }
    draw();
  }
  async function download() {
    if (busy) { void host.invoke("map_stop"); say("Stopping…"); return; } if (!plan) return;
    const { area } = plan, eta = createEta(), channel = host.channel(); busy = true; ui.meter.value = 0; draw(); say("Starting the download…"); ui.go.focus();
    channel.onmessage = step => { if (busy && step?.total > 0) { const p = { done: step.done, total: step.total, phase: "downloading" }; ui.meter.value = p.done / p.total; say(p.done >= p.total ? "Making its places searchable…" : progressText(p, eta(p))); } };
    try { await host.invoke("map_download", { id: area.id, onProgress: channel }); busy = false; getting = false; const next = wish, town = { ...target, town: true }; wish = target = plan = null; say(""); map && unmark(); places = []; drop(); if (going) closeWay(); await refresh(); if (map) { map.remove(); map = loading = ownMark = null; } if (next) { await goOn(next, town); return; } await show(); fly(area); } catch (error) { busy = false; const words = wrong(error); say(words === "Stopped." ? "Stopped. Nothing was kept." : words, words === "Stopped." ? "" : "error"); draw(); }
  }
  /** The map a question waited for is here: now it is answered, on the map and in the conversation. */
  async function goOn({ request, later }, town) {
    const me = whereMe(); if (!me || !covers(me)) { if (!request.near) keepHere(town); }
    later?.(root.open ? await open(request) : `The map of ${town.name} is on this device now. Ask me again and I will show you.`);
  }
  /** Something was asked that needs a map which is not here. The town is filled in when it is known, its size is shown, and nothing downloads by itself. */
  async function mapFirst(request, later, me) {
    const first = words => [mapUrgent(request.about), words].filter(Boolean).join(" ");
    wish = { request, later }; getting = true; target = plan = null; draw(); seen = { ask: "town", request };
    if (!me) { ui.where.focus(); say("Which town are you in?"); return first("I look that up on a street map that is kept on this device, and there is none yet. Which town are you in? Type it in Maps. You will see its size before anything is downloaded."); }
    const town = me.area ?? me.name; ui.where.value = town; target = { name: town, region: me.region ?? "", lat: me.lat, lon: me.lon }; await measure(); if (plan) seen = { ask: "offer", request };
    return first(plan ? `For that I need the street map of ${town} on this device once, ${sizeText(plan.bytes)}. Press Download, and then I go on with what you asked. For another town, type its name.` : ui.status.textContent);
  }
  async function remove(area) { if (removing !== area.id) { removing = area.id; draw(); return; } removing = ""; try { await host.invoke("map_remove", { id: area.id }); if (going) closeWay(); clear(); if (map) { map.remove(); map = loading = ownMark = null; } await refresh(); if (areas.length) await show(); else ui.canvas.replaceChildren(); } catch (error) { say(wrong(error), "error"); draw(); } }

  ui.form.addEventListener("submit", event => { event.preventDefault(); const [, what, near] = /^(.+?)(?: near (.+))?$/i.exec(ui.field.value.trim()) ?? []; if (what) void find(what, near); });
  ui.pick.addEventListener("submit", event => { event.preventDefault(); void look(ui.where.value); }); ui.go.addEventListener("click", () => void download()); ui.clear.addEventListener("click", clear);
  ui.get.addEventListener("click", () => { getting = !getting; say(""); draw(); if (getting) ui.where.focus(); else void show().catch(() => {}); }); ui.browse.addEventListener("click", () => ui.browse.setAttribute("aria-pressed", String(root.toggleAttribute("data-browse"))));
  ui.in.addEventListener("click", () => map?.zoomIn()); ui.out.addEventListener("click", () => map?.zoomOut()); ui.north.addEventListener("click", () => map?.easeTo({ bearing: 0, pitch: map.getPitch() > 5 ? 0 : 52 })); ui.world.addEventListener("click", () => { const at = middle(); drop(); draw(); go(at.lat, at.lon, 1.9, 0); });
  ui.kinds.replaceChildren(...KINDS.map(([name, words, kind]) => withThing(button(name, () => void find(words)), placeThing(kind)))); ui.route.addEventListener("click", () => void openWay()); ui.done.addEventListener("click", closeWay); ui.listen.addEventListener("click", () => void listen());
  ui.toHere.addEventListener("click", () => { if (chosen) void openWay({ to: chosen, ...(!ends.from && own && !own.town && covers(own) && !isHere(chosen) && { from: own }) }); }); ui.fromHere.addEventListener("click", () => { if (chosen) void openWay({ from: chosen }); }); ui.reach.addEventListener("click", () => void reach());
  ui.me.addEventListener("click", () => { if (!chosen) return; const on = !isHere(chosen); keepHere(on ? { name: street || chosen.name, lat: chosen.lat, lon: chosen.lon, area: areas.find(area => apart(area, chosen) <= area.km)?.name } : null); say(on ? "“Near me” and directions start from here now. It stays on this device." : "This spot is forgotten."); draw(); });
  ui.swap.addEventListener("click", () => { ends = { from: ends.to, to: ends.from }; void openWay(); });
  ui.ends.addEventListener("submit", async event => { event.preventDefault(); const mine = ++plots; if (await typed("from") && await typed("to") && mine === plots) { if (ends.from && ends.to) void plot(); else { drawWay(); (ends.from ? ui.to : ui.from).focus(); } } });
  ui.ask.addEventListener("click", () => { if (chosen) { const { name } = chosen; root.close(); host.ask(name); } }); ui.nearby.addEventListener("click", () => { if (chosen) void find("food", chosen); });
  // Escape steps back first: out of the directions, or back from "Get another area" to the map.
  root.addEventListener("cancel", event => { if (going) { event.preventDefault(); closeWay(); ui.route.focus(); } else if (getting && areas.length && !busy) { event.preventDefault(); getting = false; say(""); draw(); void show().catch(() => {}); } });
  ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { turn++; removing = ""; if (!busy) wish = null; if (reading) host.hush?.(); clearTimeout(rest); rest = setTimeout(letGo, restAfter()); });

  /** Opens the view. Returns the words that stay in the conversation. */
  async function open(request = {}, later = null) {
    const { action = "open", about = "", near = "", mode: mode_ = "", there = false } = request;
    seen = null; if (!root.open) root.showModal(); if (!busy) say(""); await refresh(); if (!host.native()) return "Maps with no internet need the installed Athena app.";
    const needs = action === "find" || action === "route";
    if (busy) { if (needs) { wish = { request, later }; return "A map is being downloaded. When it is here, I go on with what you asked."; } return "A map is being downloaded. You can watch it here."; }
    wish = null; const me = needs && !near && !there ? whereMe() : null;
    if (needs && !near && !there && (me ? !covers(me) : !areas.length)) return mapFirst(request, later, me);
    if (action === "show" && areas.length) { const own = areas.find(a => a.name.toLowerCase() === about.toLowerCase()); getting = false; draw(); await show().catch(() => {}); if (own) { fly(own); seen = { ask: "kind" }; return `Here is ${own.name}, from the map on this device.`; } return find(about); }
    // With no town known, the middle of the newest area stands in for it.
    // "Hotels in Denver", with the map of Denver here: from the middle of it, not from a place called Denver.
    const city = near && areas.find(a => a.name.toLowerCase() === near.toLowerCase());
    if (action === "find" && areas.length) { getting = false; draw(); return find(about, city ? { name: city.name, lat: city.lat, lon: city.lon, town: true, named: true } : near || (me ?? { ...areas.at(-1), town: true }), request); }
    if (action === "route" && areas.length) { getting = false; draw(); await show().catch(() => {}); return [mapUrgent(about), await route(about, near, mode_, there)].filter(Boolean).join(" "); }
    if (action === "route") { wish = { request, later }; getting = true; draw(); ui.where.focus(); seen = { ask: "town", request }; return "Directions need a map on this device. Tell me which town or city to keep. You will see its size before anything is downloaded."; }
    if (action === "get" || action === "show" || !areas.length) { getting = true; draw(); seen = { ask: "town", request: null }; if (about) { await look(about); if (plan) seen = { ask: "offer", request: null }; return plan ? `I can keep ${plan.area.name} on this device: every street and ${km} km around, ${sizeText(plan.bytes)}. Pick a size and press Download when you want it.` : ui.status.textContent; } ui.where.focus(); return "Tell me which town or city to keep. You will see its size before anything is downloaded."; }
    getting = false; draw(); await show().catch(() => {}); fly(areas.at(-1)); seen = { ask: "kind" }; return "Your maps are open. They work with no internet.";
  }
  // --- MAP-REAL-1: what map-does.mjs does with the next sentence. Questions are answered without opening anything; what is to be seen opens the map.
  const opened = async () => { if (!root.open) root.showModal(); if (!busy) say(""); await refresh(); getting = false; draw(); await show().catch(() => {}); };
  const talk = Object.freeze({
    search, here, find: async (...ask) => { await opened(); return find(...ask); }, travel: async (a, b, how) => { await opened(); if (how) mode = how; return travel(a, b); }, far, long, keepHere, get me() { return whereMe(); }, covers, get middle() { const me = whereMe(); return me && covers(me) ? me : { ...areas.at(-1), town: true }; }, get areas() { return areas; }, get size() { return plan && { name: plan.area.name, km: plan.area.km, bytes: sizeText(plan.bytes) }; },
    /** The places of an answer on the map again, with one of them chosen. */
    async pick(list, at) { await opened(); if (going) closeWay(); places = list; drop(); unmark(); if (!map) return; marks = places.map((p, i) => pin(p, String(i + 1), () => choose(p))); choose(places[at]); shown = places[at]; },
    /** All three ways between two places, without opening the map. */
    ways: async (from, to) => Object.fromEntries(await Promise.all(MODES.map(async ([id]) => [id, await host.invoke("map_route", { from: [from.lat, from.lon], to: [to.lat, to.lon], mode: id }).then(way => readRoute(way) ?? { error: "That way could not be read." }, error => ({ error: wrong(error) }))]))),
    /** The town somebody is in, said in the conversation: its size is shown, and the question waits for its map. */
    async town(name, request, later) { if (!root.open) root.showModal(); getting = true; wish = request ? { request, later } : null; draw(); await look(name); seen = plan ? { ask: "offer", request } : { ask: "town", request }; return plan ? null : ui.status.textContent; },
    async resize(size, request, later) { if (!root.open) root.showModal(); getting = true; wish = request ? { request, later } : null; km = size; await measure(); return plan ? null : ui.status.textContent; },
    /** "Yes, download it": the press on Download, said. */
    async fetch(request, later) { if (host.blocked()) return "Web access is set to Deny in tool permissions, so I cannot look for places."; if (!root.open) root.showModal(); getting = true; wish = request ? { request, later } : null; if (!plan) await measure(); if (!plan) return ui.status.textContent; if (!busy) void download(); return null; },
    /** The list of saved maps, where each has its own Remove. */
    async list() { if (!root.open) root.showModal(); if (going) closeWay(); await refresh(); getting = false; clear(); root.setAttribute("data-browse", ""); ui.browse.setAttribute("aria-pressed", "true"); await show().catch(() => {}); },
  });
  draw(); return Object.freeze({ open, refresh, talk, get last() { return seen; }, get saved() { return known && areas.length > 0; }, get names() { return known ? areas.map(area => area.name) : []; }, get me() { return whereMe(); }, holds: covers, get found() { return areas.length ? shown : null; }, get drawing() { return map; } });
}
