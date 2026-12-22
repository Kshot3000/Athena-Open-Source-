/**
 * SKY-APP-1: the "Night sky" view.
 *
 * Shows the sky for one place and moment (sky-math.mjs) in the dome
 * (sky-scene.mjs) and in a plain list that always works, and lets Athena
 * talk through it. Everything is worked out on the device: there is no
 * network call here and no location permission. The place starts as the
 * city of the device's time zone and says so.
 */
import { deviceStorage } from "./device-storage.mjs";
import { PLACE_NAMES, admitPlace, bestTime, comingUp, eventText, facts, findPlace, findTarget, placeFromZone, riseSet, skyAt, skySummary, sunAltitude, targetById, tell, tourStops, upNow, whenLabel, whereText } from "./sky-math.mjs";
import { LORE } from "./sky-lore.mjs";
import { PLANET_COLORS, createSkyScene } from "./sky-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";

export const SKY_PLACE_KEY = "athena.sky.place.v1";
const MINUTE = 60000, SPAN = 1440, WEEK = 6 * 24 * 60 * MINUTE;
const readingTime = text => Math.max(3200, text.split(/\s+/).length * 330);
/** The solar noon before a moment, so a day on the bar runs noon to noon
 * with the night in the middle. */
export function barStart(date, place) {
  const shift = (12 - place.lon / 15) * 3600000, day = 86400000;
  return new Date(Math.floor((date.getTime() - shift) / day) * day + shift);
}
/** Words the reminder parser understands, or "" when it is too far off. */
export function reminderDraft(what, due, now) {
  const ahead = due - now;
  if (ahead < 2 * MINUTE || ahead > WEEK) return "";
  const midnight = new Date(now); midnight.setHours(24, 0, 0, 0);
  const days = due < midnight ? 0 : Math.floor((due - midnight) / 86400000) + 1;
  const day = days === 0 ? "today" : days === 1 ? "tomorrow" : `on ${due.toLocaleDateString("en-US", { weekday: "long" })}`;
  return `Remind me ${day} at ${due.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, " ").toLowerCase()} to ${what}`;
}
export function skyAnswer(request, place, now) {
  const best = bestTime(now, place), next = comingUp(now, place);
  if (request.coming) {
    const event = next.find(e => request.coming === "eclipse" ? e.kind === "eclipse" : request.coming === "lunar" ? e.title.endsWith("Moon") && e.kind === "eclipse" : request.coming === "solar" ? e.title.endsWith("Sun") : e.kind === request.coming);
    return { best, event, text: event ? `Seen from ${place.name}: ${eventText(event, place, now)}` : `I found none you can see from ${place.name} in the next few years.` };
  }
  const target = targetById(request.target);
  if (!target) return { best, text: skySummary(skyAt(best.date, place), best.why, now) };
  // Asked for one thing: show it when it is up in the dark, if it ever is.
  let date = best.date, sky = skyAt(date, place);
  if (target.kind !== "sun" && sky.at(target).alt < 5) {
    const { rise } = riseSet(target, date, place), later = rise && new Date(rise.getTime() + 60 * MINUTE);
    if (later && sunAltitude(later, place) < -6 && skyAt(later, place).at(target).alt > 0) { date = later; sky = skyAt(date, place); }
  }
  const at = whenLabel(date, place, now);
  return { best: { date, why: date === best.date ? best.why : "later" }, target, text: `From ${place.name} at ${at}: ${tell(target, sky, now)}${LORE[target.code] ? ` ${LORE[target.code].find}` : ""}` };
}

export function createSky(root, host) {
  const $ = name => root.querySelector(`[data-sky="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "find", "names", "status", "place", "placeform", "city", "cities", "list", "events", "detail", "caption", "line", "time", "track", "stamp", "now", "play", "figures", "tour", "back", "close", "facing"].map(name => [name, $(name)]));
  const now = host.now ?? (() => new Date());
  let place = null, date = null, why = "now", sky = null, selected = null, start = null, scene = null, pending = null, touring = false, tour = 0, playing = 0, figures = true, following = false, timer = 0, settle = 0;

  ui.names.replaceChildren(...["Moon", "Venus", "Mars", "Jupiter", "Saturn", "Orion", "Ursa Major", "Cassiopeia", "Scorpius", "Lyra", "Cygnus", "Sirius", "Vega", "Polaris"].map(name => { const o = make("option"); o.value = name; return o; }));
  ui.cities.replaceChildren(...PLACE_NAMES.map(name => { const o = make("option"); o.value = name; return o; }));

  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  function loadPlace() {
    try { const kept = admitPlace(JSON.parse(deviceStorage().getItem(SKY_PLACE_KEY))); if (kept) return kept; } catch { /* Start from the time zone. */ }
    return placeFromZone(zone());
  }
  function openScene() {
    pending ??= takeBack(ui.canvas).then(() => createSkyScene(ui.canvas, { labels: ui.labels, phone: host.phone, onPick: target => { select(target, { byOwner: true }); }, onLook: ({ facing }) => { if (ui.facing.textContent !== `Facing ${facing}`) ui.facing.textContent = `Facing ${facing}`; } }))
      .then(made => { scene = made; scene.setFigures(figures); if (sky) { scene.setSky(sky); if (selected) scene.focus(selected, { instant: true }); else scene.lookAt(place.lat < 0 ? 0 : 180); } wake(); return made; })
      .catch(() => { root.dataset.scene = "off"; });
    return pending;
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel, step }); }

  // --- Time
  let lastStep = 0;
  function step(at) {
    if (!playing) { lastStep = 0; return false; }
    const gone = lastStep ? Math.min(100, at - lastStep) : 0; lastStep = at;
    // A minute of real time is one whole day.
    setDate(new Date(date.getTime() + gone * SPAN), { quick: true });
    return true;
  }
  function setDate(next, { quick = false } = {}) {
    date = next; sky = skyAt(date, place); scene?.setSky(sky);
    const from = barStart(date, place);
    if (from.getTime() !== start?.getTime()) { start = from; paintTrack(); }
    const minutes = Math.round((date - start) / MINUTE);
    ui.time.value = String(minutes); ui.time.setAttribute("aria-valuetext", whenLabel(date, place, now()));
    ui.stamp.textContent = whenLabel(date, place, now());
    clearTimeout(settle);
    if (quick) settle = setTimeout(renderWords, 140); else renderWords();
  }
  function paintTrack() {
    const stops = Array.from({ length: 49 }, (_, i) => {
      const alt = sunAltitude(new Date(start.getTime() + i * 30 * MINUTE), place), lit = Math.max(0, Math.min(1, (alt + 14) / 20));
      const colour = alt > 6 ? "#4d8fb8" : alt > -4 ? "#d99a5b" : lit > 0 ? "#2b4a78" : "#0a1830";
      return `${colour} ${(i / 48 * 100).toFixed(1)}%`;
    });
    ui.track.style.background = `linear-gradient(90deg,${stops.join(",")})`;
  }
  function stopPlaying() { if (playing) { playing = 0; renderBar(); } }
  function tick() {
    clearInterval(timer);
    timer = setInterval(() => { if (root.open && following && !playing) { setDate(now(), { quick: true }); } }, 20000);
  }

  // --- Words
  function renderPlace() {
    ui.place.textContent = place.guess ? `${place.name}, from your time zone` : place.name;
    ui.city.value = place.guess ? "" : place.name;
  }
  function renderWords() {
    const alt = sky.sunAlt, moment = whenLabel(date, place, now());
    ui.status.textContent = `${following ? "Right now" : moment}. ${alt > 0 ? "The Sun is up, so the stars are hidden." : alt > -6 ? "Twilight. Only the brightest show." : alt > -12 ? "Nearly dark." : sky.bodies.Moon.alt > 5 && sky.bodies.Moon.lit > 0.6 ? "Dark, with a bright Moon." : "Dark."}`;
    const rows = upNow(sky);
    ui.list.replaceChildren(...rows.map(target => {
      const row = make("li"), pick = button("", () => select(target, { byOwner: true })); pick.className = "pulse-story"; pick.dataset.target = target.id;
      pick.style.setProperty("--source", PLANET_COLORS[target.name] ?? (target.kind === "sun" ? "#ffd27a" : target.kind === "moon" ? "#f2efe6" : target.kind === "star" ? "#ffffff" : "#62e5ff"));
      pick.setAttribute("aria-pressed", String(selected?.id === target.id));
      const where = whereText(sky.at(target));
      pick.append(make("strong", "", target.name), make("small", "", `${where[0].toUpperCase()}${where.slice(1)}`)); row.append(pick); return row;
    }));
    renderDetail(); renderBar();
  }
  function renderEvents() {
    ui.events.replaceChildren(...comingUp(now(), place).slice(0, 5).map(event => {
      const row = make("li"), pick = button("", () => showEvent(event)); pick.className = "pulse-story"; pick.style.setProperty("--source", "#f3d08a");
      pick.append(make("strong", "", event.title), make("small", "", whenLabel(event.date, place, now()))); row.append(pick); return row;
    }));
  }
  let event = null;
  function renderDetail() {
    ui.detail.hidden = !selected; ui.back.hidden = !selected;
    if (!selected) return;
    const target = selected, { at, rise, lines } = facts(target, sky, now()), lore = LORE[target.code], parts = [make("h3", "", event ? event.title : target.name)];
    if (event) parts.push(make("p", "", eventText(event, place, now())));
    const where = at.alt < 0 ? "Below the horizon at this time" : `${whereText(at)}`;
    parts.push(make("p", "sky-where", `${where[0].toUpperCase()}${where.slice(1)}`));
    if (target.kind === "constellation" && !event) { if (target.en !== target.name && !lore) parts.push(make("p", "sky-en", target.en)); if (lore) parts.push(make("p", "sky-lore", lore.line), make("p", "sky-find", lore.find)); }
    const table = make("dl", "sky-facts"); for (const [name, value] of lines) table.append(make("dt", "", name), make("dd", "", value)); parts.push(table);
    if (target.kind === "sun") parts.push(make("p", "sky-warning", "Never look straight at the Sun. It can blind you."));
    const actions = make("div", "pulse-actions");
    if (at.alt < 0 && rise) actions.append(button("Go to when it's up", () => { following = false; setDate(new Date(rise.getTime() + 60 * MINUTE)); scene?.focus(target); }));
    const what = event ? `look for the ${event.title}` : `look for ${target.kind === "moon" ? "the Moon" : target.name}`, due = event ? event.date : at.alt < 0 ? rise : date;
    const draft = due ? reminderDraft(what, due, now()) : "";
    if (draft && target.kind !== "sun") actions.append(button("Remind me", () => { close(); host.draft(draft); }));
    actions.append(button("Ask Athena about this", () => { close(); host.draft(`Tell me about ${target.kind === "moon" ? "the Moon" : target.kind === "constellation" ? `the constellation ${target.name}` : target.kind === "star" ? `the star ${target.name}` : target.name}`); }));
    parts.push(actions); ui.detail.replaceChildren(...parts);
  }
  function renderBar() {
    ui.play.textContent = playing ? "Pause" : "Run the night"; ui.play.setAttribute("aria-pressed", String(!!playing));
    ui.figures.setAttribute("aria-pressed", String(figures));
    ui.tour.textContent = touring ? "Stop" : "Talk me through it"; ui.now.disabled = following;
  }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; };

  function select(target, { byOwner = false, for: shown = null } = {}) {
    if (byOwner) endTour();
    selected = target; event = shown;
    if (target && sky.at(target).alt < 0) scene?.lookAt(sky.at(target).az, 12); else scene?.focus(target, { instant: !host.motion() });
    for (const node of ui.list.querySelectorAll("button")) { const on = node.dataset.target === target?.id; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest" }); }
    renderDetail();
  }
  function showEvent(next) {
    endTour(); stopPlaying(); following = false;
    // Meteors are best once their radiant is up, so look at the dark hours.
    setDate(next.kind === "meteors" ? new Date(barStart(next.date, place).getTime() + 14 * 60 * MINUTE) : next.date);
    select(targetById(next.target), { for: next });
  }

  function endTour() { if (!touring) return; tour++; touring = false; host.hush(); caption(""); renderBar(); }
  async function startTour({ aloud }) {
    endTour(); stopPlaying();
    const mine = ++tour, stops = tourStops(sky, following ? "now" : why, now());
    touring = true; renderBar();
    let speaking = aloud;
    for (const stop of stops) {
      if (mine !== tour) return;
      select(stop.target ? targetById(stop.target) : null); caption(stop.text);
      const spoken = speaking ? await host.speak(stop.text) : "silent";
      if (mine !== tour) return;
      if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(stop.text)); }
    }
    if (mine !== tour) return;
    touring = false; caption(""); select(null); renderBar();
  }

  function usePlace(next, { save = true } = {}) {
    place = next; start = null;
    if (save) try { deviceStorage().setItem(SKY_PLACE_KEY, JSON.stringify(admitPlace(next))); } catch { /* It lasts until the app closes. */ }
    renderPlace(); renderEvents();
  }
  /** Open on a request from parseSkyRequest; returns the words that stay
   * in the conversation. */
  function open(request = { target: null }, { aloud = host.autoSpeak(), tell: talk = false } = {}) {
    if (!root.open) root.showModal();
    endTour(); playing = 0;
    if (!place) usePlace(loadPlace(), { save: false }); else renderEvents();
    const answer = skyAnswer(request, place, now());
    why = answer.best.why; following = why === "now"; selected = null; event = null;
    setDate(answer.best.date); openScene(); wake(); tick();
    if (answer.event) showEvent(answer.event);
    else if (answer.target) select(answer.target); else scene?.lookAt(place.lat < 0 ? 0 : 180);
    if (talk) {
      if (request.coming || answer.target) { const mine = ++tour; touring = true; renderBar(); caption(answer.text);
        void (async () => { const spoken = aloud ? await host.speak(answer.text) : "silent"; if (spoken === "silent" && mine === tour) await host.wait(readingTime(answer.text)); if (mine === tour) { touring = false; caption(""); renderBar(); } })(); }
      else void startTour({ aloud });
    }
    return answer.text;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); const target = findTarget(ui.find.value);
    if (!target) { ui.status.textContent = `I do not know "${ui.find.value.slice(0, 40)}". Try a planet, a bright star or a constellation.`; return; }
    ui.find.value = ""; ui.find.blur(); select(target, { byOwner: true });
  });
  ui.placeform.addEventListener("submit", e => {
    e.preventDefault(); const next = findPlace(ui.city.value, zone());
    if (!next) { ui.status.textContent = "Type a large city near you, or coordinates like 41.9, -87.6."; return; }
    endTour(); usePlace(next); ui.placeform.closest("details").open = false;
    const best = bestTime(now(), place); why = best.why; following = why === "now"; setDate(best.date); select(null);
  });
  ui.time.max = String(SPAN - 1);
  ui.time.addEventListener("input", () => { endTour(); stopPlaying(); following = false; why = "picked"; setDate(new Date(start.getTime() + Number(ui.time.value) * MINUTE), { quick: true }); });
  ui.now.addEventListener("click", () => { endTour(); stopPlaying(); following = true; why = "now"; setDate(now()); });
  ui.play.addEventListener("click", () => { endTour(); following = false; why = "picked"; playing = playing ? 0 : 1; renderBar(); });
  ui.figures.addEventListener("click", () => { figures = !figures; scene?.setFigures(figures); renderBar(); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour({ aloud: true }));
  ui.back.addEventListener("click", () => select(null, { byOwner: true }));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (selected || touring) { e.preventDefault(); select(null, { byOwner: true }); } });
  root.addEventListener("keydown", e => {
    const by = { ArrowLeft: -12, ArrowRight: 12 }[e.key];
    if (by && !/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)) { scene?.turnBy(by); e.preventDefault(); }
  });
  root.addEventListener("close", () => { endTour(); playing = 0; clearInterval(timer); clearTimeout(settle); scene?.stop(); });
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, forgetPlace() { place = null; }, get isOpen() { return root.open; }, get sky() { return sky; }, get place() { return place; }, get scene() { return scene; } });
}
