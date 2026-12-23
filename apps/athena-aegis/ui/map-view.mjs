/**
 * OFFLINE-2: street maps on this device. The world as a globe that comes down
 * to streets and buildings in the areas the owner downloaded. An area's exact
 * size is shown before anything of it is fetched. Drawn by MapLibre.
 */
import { isLight } from "./light.mjs";
import { restAfter } from "./rest.mjs";
import { createEta, progressText, sizeText } from "./packs.mjs";
import { parseFind } from "./world-place.mjs";
import { apart, areaId, farText, kindName, mapStyle, readAreas, readLights, readPlaces } from "./map-source.mjs";

const HOME = new URL("./vendor/streets/", import.meta.url).href;
const SIZES = [[5, "Center", "about 5 km around"], [15, "City", "about 15 km around"], [40, "Region", "about 40 km around"]];
const TAPPED = ["pois", "places_locality", "places_subplace", "places_region", "places_country"];

export function createMap(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-map]")].map(node => [node.dataset.map, node]));
  const make = (tag, className = "", words) => { const node = document.createElement(tag); if (className) node.className = className; if (words !== undefined) node.textContent = words; return node; };
  const button = (words, act) => { const node = make("button", "", words); node.type = "button"; node.addEventListener("click", act); return node; };
  let areas = [], known = false, map = null, kit = null, loading = null, places = [], marks = [], turn = 0, rest = 0;
  let getting = false, target = null, km = 15, plan = null, busy = false, chosen = null, removing = "";
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };
  const wrong = error => String(error?.message ?? error);
  const far = (a, b) => farText(apart(a, b), /^en-(?:US|GB|LR|MM)$/.test(host.language()));

  function draw() {
    const pick = getting || !areas.length; root.dataset.stage = pick ? "get" : "map"; ui.get.hidden = !areas.length; ui.get.textContent = getting ? "Back to the map" : "Get another area"; ui.form.hidden = pick;
    ui.sizes.replaceChildren(...SIZES.map(([size, name, words]) => { const node = button("", () => { km = size; void measure(); }); node.append(make("strong", "", name), make("small", "", words)); node.setAttribute("aria-pressed", String(size === km)); node.disabled = busy; return node; }));
    ui.sizes.hidden = ui.go.hidden = !target; ui.go.textContent = busy ? "Stop" : plan ? `Download ${sizeText(plan.bytes)}` : "Download"; ui.go.disabled = !busy && !plan; ui.meter.hidden = !busy; ui.where.disabled = ui.look.disabled = busy;
    ui.target.textContent = target ? `${target.name}${target.region ? `, ${target.region}` : ""}` : "Which place would you like to keep?";
    ui.head.textContent = places.length ? "Places" : "On this device"; ui.side.hidden = pick;
    ui.list.replaceChildren(...(places.length ? places.map((p, i) => row(p.name, `${kindName(p.kind)} · ${far(p.from, p)} away`, p === chosen, () => choose(p), String(i + 1))) : areas.map(a => {
      const item = row(a.name, `${a.km} km around · ${sizeText(a.bytes)} · ${a.places.toLocaleString("en-US")} places`, false, () => fly(a)), gone = button(removing === a.id ? "Tap again to remove" : "Remove", () => void remove(a)); gone.className = "map-gone"; gone.setAttribute("aria-label", `${gone.textContent}: ${a.name}`); item.append(gone); return item;
    })));
    ui.clear.hidden = !places.length; ui.card.hidden = !chosen || pick;
    if (chosen) { ui.name.textContent = chosen.name; ui.kind.textContent = kindName(chosen.kind); ui.point.textContent = `${Math.abs(chosen.lat).toFixed(4)}° ${chosen.lat < 0 ? "S" : "N"}, ${Math.abs(chosen.lon).toFixed(4)}° ${chosen.lon < 0 ? "W" : "E"}`; }
  }
  function row(title, words, on, act, mark) { const item = make("li"), pick = button("", act); pick.className = "pulse-story"; if (mark) pick.dataset.mark = mark; pick.setAttribute("aria-pressed", String(on)); pick.append(make("strong", "", title), make("small", "", words)); item.append(pick); return item; }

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
      map = new gl.Map({ container: ui.canvas, style: mapStyle(base, HOME, lights), center: [start?.lon ?? 0, start?.lat ?? 20], zoom: host.motion() ? 1.9 : 12, maxPitch: 75, attributionControl: false, pixelRatio: Math.min(isLight() ? 1.5 : 2, globalThis.devicePixelRatio || 1), fadeDuration: host.motion() ? 250 : 0, reduceMotion: !host.motion(), localIdeographFontFamily: "sans-serif" });
      map.on("error", () => {}); map.on("click", tap); map.getCanvas().setAttribute("aria-label", "Map. Arrow keys move it, plus and minus zoom.");
      map.on("move", () => { ui.north.style.setProperty("--turn", `${-map.getBearing()}deg`); });
      await new Promise(done => map.once("load", done)); return map;
    })().catch(error => { loading = null; say("The map could not be drawn here. This device may lack 3D graphics (WebGL 2).", "error"); throw error; });
  }
  function letGo() { if (root.open || !map) return; unmark(); map.remove(); map = loading = null; }

  function go(lat, lon, zoom, pitch = 52) { if (map) map[host.motion() ? "flyTo" : "jumpTo"]({ center: [lon, lat], zoom, pitch, bearing: zoom > 12 ? -18 : 0, duration: 3200, essential: true, curve: 1.5 }); }
  const fly = area => { ui.side.removeAttribute("data-open"); go(area.lat, area.lon, area.km > 30 ? 12.5 : 14.4); };
  function unmark() { for (const mark of marks) mark.remove(); marks = []; }
  function choose(place, move = true) { chosen = place; marks.forEach((m, i) => m.getElement().toggleAttribute("data-on", places[i] === place)); if (move) go(place.lat, place.lon, Math.max(15.6, map?.getZoom() ?? 0)); root.removeAttribute("data-browse"); draw(); }
  function clear() { places = []; chosen = null; unmark(); draw(); }
  function tap(event) {
    const [hit] = map.queryRenderedFeatures([[event.point.x - 8, event.point.y - 8], [event.point.x + 8, event.point.y + 8]], { layers: TAPPED.filter(id => map.getLayer(id)) }); if (!hit) { chosen = null; draw(); return; }
    const own = hit.properties["name:en"] || hit.properties.name; if (own) choose({ name: String(own), kind: String(hit.properties.kind_detail || hit.properties.kind || ""), lat: hit.geometry.coordinates?.[1] ?? event.lngLat.lat, lon: hit.geometry.coordinates?.[0] ?? event.lngLat.lng }, false);
  }
  const middle = () => { const at = map?.getCenter(), area = areas.at(-1); return at && map.getZoom() > 8 ? { lat: at.lat, lon: at.lng } : { lat: area?.lat ?? 0, lon: area?.lon ?? 0 }; };
  const search = async (words, at) => readPlaces(await host.invoke("map_find", { words, lat: at.lat, lon: at.lon }));

  /** Find places by name or kind. Returns the words for the conversation. */
  async function find(about, near = "") {
    const mine = ++turn; ui.field.value = near ? `${about} near ${near}` : about; say("Looking…");
    try {
      let from = middle(), spot = null;
      if (near) { [spot] = await search(near, from); if (mine !== turn) return "I stopped looking."; if (!spot) { say(`“${near}” is not on the maps here.`); return `“${near}” is not on the maps on this device.`; } from = spot; }
      let found = await search(about, from); if (mine !== turn) return "I stopped looking.";
      if (!found.length) { clear(); say(`Nothing called “${about}” on the maps here.`); return `I found nothing called “${about}” on the maps on this device.`; }
      found = found.map(p => ({ ...p, from: { lat: from.lat, lon: from.lon } })); places = found; chosen = null; await show(); if (mine !== turn) return "I stopped looking."; unmark();
      marks = found.map((p, i) => { const pin = make("div", "map-pin"); pin.append(make("span", "", String(i + 1))); pin.addEventListener("click", event => { event.stopPropagation(); choose(p); }); return new kit.Marker({ element: pin, anchor: "bottom" }).setLngLat([p.lon, p.lat]).addTo(map); });
      choose(found[0]); say(""); const away = far(from, found[0]), label = spot ? spot.name : "the middle of the map";
      return `${found.length === 1 ? "Here it is" : `Here are ${found.length} places`} on the map. ${found[0].name} is ${spot || found.length > 1 ? "the closest, " : ""}${away} from ${label} in a straight line.`;
    } catch (error) { if (mine === turn) say(wrong(error), "error"); return wrong(error); }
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
    try { const bytes = await host.invoke("map_plan", { area }); if (mine !== turn) return; plan = { area, bytes }; say(areas.some(a => a.id === area.id) ? "You already have this one. Downloading it again brings the newest map." : areas.length ? "" : "With the first area comes a simple map of the whole world."); } catch (error) { if (mine === turn) say(wrong(error), "error"); }
    draw();
  }
  async function download() {
    if (busy) { void host.invoke("map_stop"); say("Stopping…"); return; } if (!plan) return;
    const { area } = plan, eta = createEta(), channel = host.channel(); busy = true; ui.meter.value = 0; draw(); say("Starting the download…"); ui.go.focus();
    channel.onmessage = step => { if (busy && step?.total > 0) { const p = { done: step.done, total: step.total, phase: "downloading" }; ui.meter.value = p.done / p.total; say(p.done >= p.total ? "Making its places searchable…" : progressText(p, eta(p))); } };
    try { await host.invoke("map_download", { id: area.id, onProgress: channel }); busy = false; getting = false; target = plan = null; say(""); map && unmark(); places = []; chosen = null; await refresh(); if (map) { map.remove(); map = loading = null; } await show(); fly(area); } catch (error) { busy = false; const words = wrong(error); say(words === "Stopped." ? "Stopped. Nothing was kept." : words, words === "Stopped." ? "" : "error"); draw(); }
  }
  async function remove(area) { if (removing !== area.id) { removing = area.id; draw(); return; } removing = ""; try { await host.invoke("map_remove", { id: area.id }); if (map) { map.remove(); map = loading = null; } clear(); await refresh(); if (areas.length) await show(); else ui.canvas.replaceChildren(); } catch (error) { say(wrong(error), "error"); draw(); } }

  ui.form.addEventListener("submit", event => { event.preventDefault(); const [, what, near] = /^(.+?)(?: near (.+))?$/i.exec(ui.field.value.trim()) ?? []; if (what) void find(what, near); });
  ui.pick.addEventListener("submit", event => { event.preventDefault(); void look(ui.where.value); }); ui.go.addEventListener("click", () => void download()); ui.clear.addEventListener("click", clear);
  ui.get.addEventListener("click", () => { getting = !getting; say(""); draw(); if (getting) ui.where.focus(); else void show().catch(() => {}); }); ui.browse.addEventListener("click", () => ui.browse.setAttribute("aria-pressed", String(root.toggleAttribute("data-browse"))));
  ui.in.addEventListener("click", () => map?.zoomIn()); ui.out.addEventListener("click", () => map?.zoomOut()); ui.north.addEventListener("click", () => map?.easeTo({ bearing: 0, pitch: map.getPitch() > 5 ? 0 : 52 })); ui.world.addEventListener("click", () => { const at = middle(); chosen = null; draw(); go(at.lat, at.lon, 1.9, 0); });
  ui.ask.addEventListener("click", () => { if (chosen) { const { name } = chosen; root.close(); host.ask(name); } }); ui.nearby.addEventListener("click", () => { if (chosen) void find("restaurant", chosen.name); });
  ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { turn++; removing = ""; clearTimeout(rest); rest = setTimeout(letGo, restAfter()); });

  /** Opens the view. Returns the words that stay in the conversation. */
  async function open({ action = "open", about = "", near = "" } = {}) {
    if (!root.open) root.showModal(); if (!busy) say(""); await refresh(); if (!host.native()) return "Maps with no internet need the installed Athena app.";
    if (busy) return "A map is being downloaded. You can watch it here.";
    if (action === "show" && areas.length) { const own = areas.find(a => a.name.toLowerCase() === about.toLowerCase()); getting = false; draw(); await show().catch(() => {}); if (own) { fly(own); return `Here is ${own.name}, from the map on this device.`; } return find(about); }
    if (action === "find" && areas.length) { getting = false; draw(); return find(about, near); }
    if (action === "get" || action === "show" || !areas.length) { getting = true; draw(); if (about) { await look(about); return plan ? `I can keep ${plan.area.name} on this device: every street and ${km} km around, ${sizeText(plan.bytes)}. Pick a size and press Download when you want it.` : ui.status.textContent; } ui.where.focus(); return "Tell me which town or city to keep. You will see its size before anything is downloaded."; }
    getting = false; draw(); await show().catch(() => {}); fly(areas.at(-1)); return "Your maps are open. They work with no internet.";
  }
  draw(); return Object.freeze({ open, refresh, get saved() { return known && areas.length > 0; }, get drawing() { return map; } });
}
