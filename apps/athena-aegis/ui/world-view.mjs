// ATHENA-WORLD-1: the World view. Athena opens it when the owner asks what is
// going on in the world, turns the globe to each event and tells them about it.
//
// Nothing is fetched until the owner has allowed the listed sources once.
// Web access set to Deny in tool permissions always wins. Every feed line is
// screened by Aegis before it reaches the globe, the list, her voice or the
// model, and what was withheld is counted on screen.
import { DAY, LAYER, LAYERS, TIMELINE_DAYS, admit, ago, atTime, gpsCells, parseAircraft, parseAurora, parseDisasters, parseEvents, parseExploited, parseNews, parseOrbits, parseQuakes } from "./world-feeds.mjs";
import { countryCentres, outlines, spokenCountry } from "./world-places.mjs";
import { briefingMessage, briefingScript, parseWorldCommand, planBriefing, worldQuestion } from "./world-brief.mjs";

export const CONSENT_KEY = "athena.world.sources.v1";
const PARSE = { quakes: parseQuakes, events: parseEvents, disasters: parseDisasters, exploited: parseExploited };
const NAMES = { "news-un": "UN News", "news-bbc": "BBC News", "news-aljazeera": "Al Jazeera", quakes: "USGS", events: "NASA EONET", disasters: "GDACS", stations: "CelesTrak",
  starlink: "CelesTrak", aurora: "NOAA", exploited: "CISA", military: "adsb.lol", aircraft: "adsb.lol" };
// Snapshots of this moment. They have no past, so the timeline hides them.
const LIVE_ONLY = new Set(["aircraft", "military", "gps", "aurora"]);
const ORBITS = new Set(["stations", "starlink"]);

export function createWorld(dialog, deps) {
  const $ = name => dialog.querySelector(`[data-w=${name}]`);
  const layers = new Map(LAYERS.map(l => [l.id, { on: false, state: "off", items: [], raw: null, note: "", at: 0, stale: [], failed: [], withheld: 0, timer: 0, run: 0 }]));
  const feeds = new Map();
  let globe = null, starting = null, centres = new Map(), at = null, playing = 0, speed = 1, chosen = null, brief = 0, muted = false, asked = null, atlas = null, lastPaint = 0;

  const motion = () => deps.motion();
  const consented = () => {
    const permission = deps.permissions()["web-fetch"];
    if (permission === "deny") return false;
    try { return permission === "allow" || deps.storage()?.getItem(CONSENT_KEY) === "allowed"; } catch { return permission === "allow"; }
  };
  const blocked = () => deps.permissions()["web-fetch"] === "deny";
  const now = () => at ?? Date.now();
  const status = text => { $("status").textContent = text; };

  // ── The globe ────────────────────────────────────────────────────
  function ready() {
    return starting ??= (async () => {
      const answer = await fetch(new URL("./vendor/world-atlas/countries-50m.json", import.meta.url));
      atlas = await answer.json();
      centres = countryCentres(atlas);
      try {
        const { createGlobe } = await import("./world-globe.mjs");
        globe = await createGlobe($("globe"), { outlines: outlines(atlas), motion, onFrame: follow, onPick: id => (id ? choose(id, { fly: false }) : choose(null)) });
        globe.onLost(() => { $("no-globe").hidden = false; });
        globe.setTime(Date.now()); globe.home(-30);
      } catch (error) {
        // The list, the briefing and her voice still work without 3D.
        globe = null; $("no-globe").hidden = false;
        console.warn("World globe unavailable", error);
      }
    })();
  }
  function follow(time) {
    const mark = $("reticle"), spot = chosen && globe && position(chosen);
    const p = spot && globe.screen(spot.lat, spot.lon);
    mark.hidden = !p;
    if (p) mark.style.transform = `translate(${p.x}px,${p.y}px)`;
    const level = brief ? deps.voice.level() : 0;
    $("athena").style.setProperty("--voice", Math.min(1, level * 5).toFixed(3));
    if (playing) advance(time); else if (at === null && time - lastPaint > 1000) { lastPaint = time; globe.setTime(Date.now()); }
  }
  const position = e => (ORBITS.has(e.layer) ? globe?.satellite(e.id) : e.lat === null ? null : e);

  // ── Feeds and layers ─────────────────────────────────────────────
  async function read(id) {
    const args = { id };
    if (id === "aircraft") { const c = globe?.centre() ?? { lat: 50, lon: 5 }; args.latitude = c.lat; args.longitude = c.lon; }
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
    if (!consented()) { set(id, false); return; }
    layer.state = layer.at ? layer.state : "loading"; renderLayers();
    await ready();
    const spec = LAYER[id], results = await Promise.allSettled(spec.feeds.map(async feed => ({ feed, answer: await read(feed) })));
    if (run !== layer.run || !layer.on) return;
    const items = [], failed = [], stale = [], notes = [];
    let raw = null, fetched = 0, withheld = 0;
    results.forEach((result, i) => {
      const feed = spec.feeds[i], name = NAMES[feed];
      try {
        if (result.status === "rejected") throw new Error(String(result.reason?.message ?? result.reason));
        const { text, fetched_at: time, stale: old, note } = result.value.answer;
        if (id === "news") items.push(...parseNews(text, feed, centres));
        else if (id === "aircraft" || id === "military" || id === "gps") items.push(...parseAircraft(text, id === "gps" ? feed : id));
        else if (ORBITS.has(id)) raw = parseOrbits(text).filter(o => deps.screen(o.OBJECT_NAME).length === 0);
        else if (id === "aurora") raw = parseAurora(text);
        else items.push(...PARSE[id](text));
        fetched = Math.max(fetched, time);
        if (old) { stale.push(name); notes.push(`${note} Showing the copy saved ${ago(time)}.`); }
      } catch (error) { failed.push(name); notes.push(error.message); }
    });
    const screened = admit(items, deps.screen);
    withheld = screened.withheld;
    if (id === "gps") screened.entities = gpsCells(screened.entities);
    const unread = failed.length === spec.feeds.length;
    // A failed refresh keeps what is already shown and says so.
    if (!unread || !layer.at) Object.assign(layer, { items: screened.entities, raw });
    Object.assign(layer, { state: unread ? "error" : "ready", at: fetched || layer.at, failed: [...new Set(failed)], stale: [...new Set(stale)], withheld, note: [...new Set(notes)].join(" ") });
    if (dialog.open) layer.timer = setTimeout(() => void load(id), spec.refresh * 1000);
    paint(id); renderLayers(); renderList();
  }
  function set(id, on) {
    const layer = layers.get(id);
    if (on && blocked()) { status("Web access is set to Deny in tool permissions, so live layers stay off."); renderLayers(); return Promise.resolve(); }
    if (on && !consented()) { renderLayers(); return consent(() => set(id, true)); }
    layer.on = on;
    if (!on) {
      layer.run++; clearTimeout(layer.timer);
      Object.assign(layer, { state: "off", items: [], raw: null, at: 0, note: "", failed: [], stale: [], withheld: 0 });
      if (chosen?.layer === id) choose(null);
      paint(id); renderLayers(); renderList();
      return Promise.resolve();
    }
    renderLayers();
    return load(id);
  }
  const showing = id => (at !== null && LIVE_ONLY.has(id) ? [] : at === null ? layers.get(id).items : atTime(layers.get(id).items, at));
  function paint(id) {
    if (!globe) return;
    const layer = layers.get(id), hide = at !== null && LIVE_ONLY.has(id);
    if (ORBITS.has(id)) { if (layer.painted !== layer.raw) { layer.painted = layer.raw; layer.count = globe.setSatellites(id, layer.raw ?? []); } }
    else if (id === "aurora") globe.setAurora(hide ? null : layer.raw);
    else if (id === "gps") globe.setGps(showing(id));
    else globe.setEntities(id, showing(id));
  }

  // ── Panels ───────────────────────────────────────────────────────
  function renderLayers() {
    for (const spec of LAYERS) {
      const layer = layers.get(spec.id), row = $(`layer-${spec.id}`), box = row.querySelector("input"), count = row.querySelector("b"), note = row.querySelector("small");
      box.checked = layer.on;
      const total = ORBITS.has(spec.id) ? layer.count ?? layer.raw?.length : spec.id === "aurora" ? null : showing(spec.id).length;
      count.textContent = !layer.on ? "" : layer.state === "loading" ? "…" : layer.state === "error" && !layer.at ? "!" : at !== null && LIVE_ONLY.has(spec.id) ? "live only" : total === null ? "on" : (total ?? 0).toLocaleString("en-US");
      note.textContent = [spec.note, layer.on ? layer.note : `Source: ${spec.hosts}`, layer.withheld ? `Aegis withheld ${layer.withheld}.` : ""].filter(Boolean).join(" ");
      row.dataset.state = layer.state;
    }
  }
  function visible() {
    return LAYERS.flatMap(l => (layers.get(l.id).on ? showing(l.id) : [])).sort((a, b) => b.weight - a.weight || (b.time ?? 0) - (a.time ?? 0));
  }
  function renderList() {
    const items = visible().filter(e => e.layer !== "aircraft" && e.layer !== "military"), box = $("list");
    const focus = document.activeElement?.dataset?.id;
    box.replaceChildren(...items.slice(0, 80).map(e => {
      const row = document.createElement("button"), title = document.createElement("strong"), meta = document.createElement("small");
      row.type = "button"; row.dataset.id = e.id; row.style.setProperty("--c", LAYER[e.layer].color);
      row.setAttribute("aria-pressed", String(chosen?.id === e.id));
      title.textContent = e.title;
      meta.textContent = [e.source, e.time === null ? "" : ago(e.time, now()), e.layer === "news" && e.country ? spokenCountry(e.country).replace(/^the /, "") : "", e.lat === null ? "no location" : ""].filter(Boolean).join(" · ");
      row.append(title, meta);
      return row;
    }));
    if (focus) [...box.children].find(row => row.dataset.id === focus)?.focus({ preventScroll: true });
    const any = LAYERS.some(l => layers.get(l.id).on), loading = LAYERS.some(l => layers.get(l.id).state === "loading");
    $("empty").hidden = items.length > 0;
    $("empty").textContent = loading ? "Reading the sources…" : any ? "Nothing to list from the layers that are on." : "The globe is ready. Go live to see what is happening now.";
    $("count").textContent = items.length > 80 ? `Top 80 of ${items.length}` : items.length ? String(items.length) : "";
    $("live").hidden = LAYERS.every(l => !l.core || layers.get(l.id).on);
  }
  const find = id => LAYERS.flatMap(l => layers.get(l.id).items).find(e => e.id === id) ?? null;
  function choose(id, { fly = true } = {}) {
    let e = id && find(id);
    if (id && !e && globe) {
      const s = globe.satellite(id), layer = id.split(":")[0];
      if (s && ORBITS.has(layer)) e = { id, layer, title: s.name, lat: s.lat, lon: s.lon, time: null, weight: 0.5, source: "CelesTrak", url: "",
        facts: [`${Math.round(s.alt / 1000).toLocaleString("en-US")} km up`, `Position computed from orbit data ${ago(s.epoch)}`] };
    }
    chosen = e || null;
    globe?.showOrbit(chosen && ORBITS.has(chosen.layer) ? chosen.id : null);
    for (const row of $("list").children) row.setAttribute("aria-pressed", String(row.dataset.id === chosen?.id));
    $("card").hidden = !chosen;
    if (!chosen) { if (!brief) globe?.release(); return; }
    const c = chosen;
    $("card").style.setProperty("--c", LAYER[c.layer].color);
    $("card-kind").textContent = LAYER[c.layer].label;
    $("card-title").textContent = c.title;
    $("card-facts").replaceChildren(...c.facts.map(f => { const li = document.createElement("li"); li.textContent = f; return li; }));
    $("card-source").textContent = [c.source, c.time === null ? "" : ago(c.time, now())].filter(Boolean).join(", ") + (c.layer === "news" && c.country ? `. Placed at the centre of ${spokenCountry(c.country)}.` : "");
    $("card-url").textContent = c.url; $("card-url").hidden = !c.url;
    if (fly && c.lat !== null) void globe?.flyTo(position(c) ?? c);
  }

  // ── Consent ──────────────────────────────────────────────────────
  // Only the owner's own click on Allow records permission.
  function consent(then) {
    asked = then;
    $("consent-hosts").textContent = [...new Set(LAYERS.flatMap(l => l.hosts.split(", ")))].join(", ");
    $("consent").hidden = false; $("allow").focus();
    return Promise.resolve();
  }

  // ── Timeline ─────────────────────────────────────────────────────
  function setTime(value, jump = true) {
    at = value === null || value >= Date.now() - 60_000 ? null : value;
    if (at === null) playing = 0;
    globe?.setTime(now(), jump);
    for (const l of LAYERS) if (!ORBITS.has(l.id) && layers.get(l.id).on) paint(l.id);
    renderTime(); renderLayers(); renderList();
  }
  function renderTime() {
    const slider = $("time"), hours = at === null ? 0 : (at - Date.now()) / 3_600_000;
    if (document.activeElement !== slider || playing) slider.value = String(hours);
    const text = at === null ? "Live" : new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
    $("time-label").textContent = text; slider.setAttribute("aria-valuetext", text);
    $("play").textContent = playing ? "Pause" : "Replay"; $("play").setAttribute("aria-pressed", String(!!playing));
    $("now").hidden = at === null;
  }
  function advance(time) {
    if (time - lastPaint < 200) return;
    const step = lastPaint ? Math.min(500, time - lastPaint) : 0; lastPaint = time;
    // At 1x, one second covers three hours.
    setTime((at ?? Date.now() - TIMELINE_DAYS * DAY) + step * 10_800 * speed, false);
  }

  // ── Briefing ─────────────────────────────────────────────────────
  const caption = (text, place = "") => { $("caption").textContent = text; $("place").textContent = place; $("athena").hidden = !text; };
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  // Her microphone waits while she talks; the app is told when that changes.
  const turn = () => queueMicrotask(deps.turn);
  function stopBriefing() {
    if (!brief) return;
    brief = 0; turn(); deps.voice.stop(); globe?.stopFlight();
    dialog.dataset.briefing = "false"; $("brief").textContent = "Brief me"; $("steps").replaceChildren();
  }
  async function tell(text, run) {
    if (run !== brief) return;
    // No voice, muted, or a failed synthesis: hold the words long enough to read.
    const from = performance.now(), spoken = !muted && deps.voice.available() ? await deps.voice.speak(text).catch(() => false) : false;
    if (run === brief && !spoken) await pause(Math.max(600, Math.min(16_000, 1800 + text.length * 52) - (performance.now() - from)));
  }
  async function startBriefing(country = null) {
    if (blocked()) { caption("Web access is set to Deny in tool permissions, so I can't check the world. Change Fetch a web page to Ask or Allow and ask me again."); return; }
    if (!consented()) { await consent(() => startBriefing(country)); return; }
    stopBriefing();
    const run = brief = Date.now() + Math.random();
    turn(); dialog.dataset.briefing = "true"; $("brief").textContent = "Stop";
    if (at !== null) setTime(null);
    choose(null); caption(country ? `Checking ${spokenCountry(country)}…` : "Checking the world…");
    const wanted = ["news", "disasters", "quakes", "events"];
    void set("stations", true); void set("aurora", true);
    await ready();
    await Promise.all(wanted.map(id => (layers.get(id).on && layers.get(id).state === "ready" ? null : set(id, true))));
    if (run !== brief) return;
    const all = wanted.map(id => layers.get(id)), failed = [...new Set(all.flatMap(l => l.failed))], stale = [...new Set(all.flatMap(l => l.stale))];
    const sources = [...new Set(wanted.flatMap(id => LAYER[id].feeds.map(feed => NAMES[feed])))].filter(name => !failed.includes(name));
    const stops = planBriefing({ entities: all.flatMap(l => l.items), country });
    const script = briefingScript({ stops, sources, failed, stale, country });
    deps.record(briefingMessage(script, stops));
    $("steps").replaceChildren(...stops.map(() => document.createElement("i")));
    caption(script.opening);
    if (country && centres.has(country)) void globe?.flyTo({ ...centres.get(country), height: heightFor(centres.get(country)) });
    await tell(script.opening, run);
    for (const [i, { entity, text }] of stops.entries()) {
      if (run !== brief) return;
      [...$("steps").children].forEach((dot, n) => { dot.dataset.state = n < i ? "done" : n === i ? "now" : ""; });
      choose(entity.id, { fly: false });
      caption(text, entity.layer === "news" ? spokenCountry(entity.country).replace(/^the /, "") : LAYER[entity.layer].label);
      const flight = globe?.flyTo({ lat: entity.lat, lon: entity.lon, height: entity.span ? heightFor(entity) : 6_500_000 });
      // She starts talking as the globe settles, not after it stops.
      await Promise.race([flight, pause(motion() ? 1700 : 0)]);
      await tell(text, run);
      await pause(450);
    }
    if (run !== brief) return;
    choose(null);
    if (script.closing) { caption(script.closing); globe?.home(globe.centre().lon); await tell(script.closing, run); }
    if (run === brief) { stopBriefing(); caption(script.closing || script.opening); }
  }
  const heightFor = centre => Math.max(6_000_000, Math.min(13_000_000, (centre.span ?? 10) * 300_000));

  // ── Command line ─────────────────────────────────────────────────
  async function command(text) {
    const plan = parseWorldCommand(text);
    if (!plan) return;
    if (plan.action !== "stop" && plan.action !== "layer") stopBriefing();
    if (plan.action === "brief") return startBriefing(plan.country);
    if (plan.action === "stop") { stopBriefing(); caption(""); return; }
    if (plan.action === "live") return setTime(null);
    if (plan.action === "home") { choose(null); globe?.home(globe.centre().lon); return; }
    if (plan.action === "layer") { status(`${LAYER[plan.layer].label} ${plan.on ? "on" : "off"}`); return set(plan.layer, plan.on); }
    await ready();
    if (plan.action === "fly") {
      const centre = centres.get(plan.country);
      if (centre) { choose(null); status(spokenCountry(plan.country).replace(/^the /, "")); await globe?.flyTo({ ...centre, height: heightFor(centre) }); }
      return;
    }
    if (plan.action === "quake") {
      await (layers.get("quakes").on && layers.get("quakes").state === "ready" ? null : set("quakes", true));
      const quake = [...layers.get("quakes").items].sort(plan.pick === "latest" ? (a, b) => b.time - a.time : (a, b) => b.mag - a.mag)[0];
      if (quake) choose(quake.id); else if ($("consent").hidden) status("No earthquakes could be read.");
      return;
    }
    await question(plan.text, visible());
  }
  async function question(text, items) {
    if (!deps.canAsk()) { caption("I can answer that once my model has finished loading. The briefing and the globe work without it."); return; }
    caption("Thinking…");
    const reply = await deps.ask(worldQuestion(text, items, now()));
    if (!dialog.open) return;
    if (!reply) { caption("That question did not go through. The reason is in the chat."); return; }
    caption(reply);
    const run = brief = Date.now() + Math.random();
    turn();
    await tell(reply, run);
    if (run === brief) { brief = 0; turn(); }
  }

  // ── Wiring ───────────────────────────────────────────────────────
  $("layers").replaceChildren(...LAYERS.map(spec => {
    const row = document.createElement("label"), box = document.createElement("input"), dot = document.createElement("i"), name = document.createElement("span"), count = document.createElement("b"), note = document.createElement("small");
    row.dataset.w = `layer-${spec.id}`; row.style.setProperty("--c", spec.color);
    box.type = "checkbox"; box.setAttribute("role", "switch"); box.addEventListener("change", () => void set(spec.id, box.checked));
    name.textContent = spec.label; row.append(box, dot, name, count, note);
    return row;
  }));
  const goLive = () => { if (!consented() && !blocked()) return consent(goLive); return Promise.all(LAYERS.filter(l => l.core && !layers.get(l.id).on).map(l => set(l.id, true))); };
  $("live").addEventListener("click", () => void goLive());
  $("brief").addEventListener("click", () => (dialog.dataset.briefing === "true" ? stopBriefing() : void startBriefing()));
  $("list").addEventListener("click", event => { const row = event.target.closest("[data-id]"); if (row) { stopBriefing(); choose(row.dataset.id); } });
  $("card-close").addEventListener("click", () => choose(null));
  $("card-ask").addEventListener("click", () => { if (chosen) { const c = chosen; stopBriefing(); void question(`Tell me more about this: ${c.title}. ${c.facts.join(". ")}`, [c]); } });
  $("ask").addEventListener("submit", event => { event.preventDefault(); const text = $("input").value; $("input").value = ""; void command(text); });
  $("mute").addEventListener("click", () => { muted = !muted; if (muted) deps.voice.stop(); renderVoice(); });
  $("allow").addEventListener("click", () => {
    try { deps.storage()?.setItem(CONSENT_KEY, "allowed"); } catch { /* asked again next time */ }
    $("consent").hidden = true;
    const next = asked; asked = null;
    if (consented()) void next?.(); else status("This device would not save the permission. Set Fetch a web page to Allow to use live layers.");
  });
  $("refuse").addEventListener("click", () => { $("consent").hidden = true; asked = null; caption(""); status("Live sources stay off. The globe works offline."); });
  $("time").addEventListener("input", event => { playing = 0; stopBriefing(); setTime(Date.now() + Number(event.target.value) * 3_600_000); });
  $("play").addEventListener("click", () => { stopBriefing(); if (playing) playing = 0; else { playing = 1; lastPaint = 0; if (at === null) setTime(Date.now() - TIMELINE_DAYS * DAY); playing = 1; } renderTime(); });
  $("speed").addEventListener("change", event => { speed = Number(event.target.value) || 1; });
  $("now").addEventListener("click", () => setTime(null));
  $("close").addEventListener("click", () => dialog.close());
  for (const name of ["layers", "events"]) $(`${name}-tab`).addEventListener("click", () => { dialog.dataset.panel = dialog.dataset.panel === name ? "" : name; renderTabs(); });
  const renderTabs = () => { for (const name of ["layers", "events"]) $(`${name}-tab`).setAttribute("aria-expanded", String(dialog.dataset.panel === name)); };
  dialog.addEventListener("close", () => { stopBriefing(); deps.voice.stop(); playing = 0; globe?.stop(); for (const layer of layers.values()) clearTimeout(layer.timer); $("consent").hidden = true; asked = null; });
  document.addEventListener("visibilitychange", () => { if (!dialog.open) return; if (document.hidden) globe?.stop(); else globe?.start(); });
  function renderVoice() {
    const able = deps.voice.available();
    $("mute").textContent = !able ? "No voice" : muted ? "Voice off" : "Voice on";
    $("mute").disabled = !able; $("mute").setAttribute("aria-pressed", String(able && !muted));
  }

  async function open() {
    if (!dialog.open) dialog.showModal();
    renderVoice(); renderLayers(); renderList(); renderTime(); renderTabs();
    await ready();
    if (!dialog.open) return;
    globe?.start();
    for (const l of LAYERS) if (layers.get(l.id).on) void load(l.id);
  }
  return {
    open: async () => { await open(); if (consented()) void goLive(); },
    brief: async country => { await open(); await startBriefing(country); },
    /** Words the owner spoke while World is open; already screened. */
    hear: text => void command(text),
    get isOpen() { return dialog.open; },
    get talking() { return !!brief; },
    close: () => dialog.close(),
  };
}
