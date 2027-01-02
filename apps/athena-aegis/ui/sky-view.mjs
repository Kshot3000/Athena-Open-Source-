/**
 * SKY-APP-1: the "Night sky" view.
 *
 * Shows the sky for one place and moment (sky-math.mjs) in the dome
 * (sky-scene.mjs) and in a plain list that always works, and lets Athena
 * talk through it. Everything is worked out on the device, and there is no
 * location permission. The place starts as the city of the device's time
 * zone and says so. Only the space station needs the internet: its orbit
 * changes, so it is fetched through `host.station` when somebody asks for it.
 */
import { deviceStorage } from "./device-storage.mjs";
import { SKY_PLACE_KEY, keptSkyPlace, placeNames, admitPlace, altAz, clock, dateLabel, bestTime, comingUp, catalogueVector, eventText, facts, findPlace, findTarget, lookWords, openingAim, placeFromZone, riseSet, skyAt, skySummary, sunAltitude, targetById, tell, tourStops, upNow, whenLabel, whereText } from "./sky-math.mjs";
import { LORE } from "./sky-lore.mjs";
import { skyTalk } from "./sky-words.mjs";
import { createSkyScene, starColor } from "./sky-scene.mjs";
import { STARS } from "./vendor/sky/star-data.mjs";
import { FIRST_DAY, LAST_DAY } from "./solar-source.mjs";
import { AHEAD, TOO_OLD, long, orbitAge, passLine, passReminder, passWhen, shine, stationAnswer, stationOrbit } from "./station-pass.mjs";
import { notGot } from "./now-reach.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beside, wordsAside } from "./view-frame.mjs";

export { SKY_PLACE_KEY };
const MINUTE = 60000, SPAN = 1440, WEEK = 6 * 24 * 60 * MINUTE;
const STATION = /^(?:the )?(?:iss|(?:international )?space ?station)$/i, PASSING = 20, capital = text => text[0].toUpperCase() + text.slice(1);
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
/** The night after local noon of a day the owner named (given as noon UTC). */
const nightOf = (day, place) => ({ ...bestTime(new Date(day.getTime() - place.lon / 15 * 3600000), place), why: "picked" });
export function skyAnswer(request, place, now) {
  const told = request.ask && skyTalk(request, place, now); if (told) return told;
  const best = request.at ? { date: request.at, why: "later" } : request.night ? { ...bestTime(request.night, place), why: "later" } : request.day ? nightOf(request.day, place) : bestTime(now, place);
  if (request.coming) {
    const event = comingUp(now, place).find(e => request.coming === "eclipse" ? e.kind === "eclipse" : request.coming === "lunar" ? e.title.endsWith("Moon") && e.kind === "eclipse" : request.coming === "solar" ? e.title.endsWith("Sun") : e.kind === request.coming);
    return { best, event, text: event ? `Seen from ${place.name}: ${eventText(event, place, now)}` : `I found none you can see from ${place.name} in the next few years.` };
  }
  const target = targetById(request.target);
  if (!target) return { best, text: skySummary(skyAt(best.date, place), best.why, now) };
  // Asked for one thing: show it when it is up in the dark, if it ever is.
  let date = best.date, sky = skyAt(date, place);
  if (!request.at && target.kind !== "sun" && sky.at(target).alt < 5) {
    const { rise } = riseSet(target, date, place), later = rise && new Date(rise.getTime() + 60 * MINUTE);
    if (later && sunAltitude(later, place) < -6 && skyAt(later, place).at(target).alt > 0) { date = later; sky = skyAt(date, place); }
  }
  const at = whenLabel(date, place, now, true), look = request.near && sky.at(target).alt > 0 ? lookWords(sky, target.name) : "";
  // Asked at 8, or by day, and shown at 10: say why.
  const early = best.why === "tonight" && target.kind === "planet" ? skyAt(now, place).at(target).alt < 0 ? `${target.name} is not up yet. ` : `It is still too light outside to see ${target.name}. ` : best.why === "now" && date !== best.date ? `${target.kind === "moon" ? "The Moon" : target.name} is ${skyAt(best.date, place).at(target).alt < 0 ? "not up yet" : "still too low to see well"}. ` : "";
  const light = request.at && target.kind !== "sun" && sky.sunAlt > -3 && sky.at(target).alt > 0 && target.kind !== "moon" ? " It will be light then, so you will hardly see it." : "";
  return { near: Boolean(look), best: { date, why: date === best.date ? best.why : "later" }, target, text: `${early}From ${place.name} ${at}: ${tell(target, sky, now)}${light}${LORE[target.code] ? ` ${LORE[target.code].find}` : ""}${look ? ` ${look}` : ""}` };
}

const SVG = "http://www.w3.org/2000/svg";
function drawing(parts) {
  const node = document.createElementNS(SVG, "svg"); node.setAttribute("viewBox", "-18 -18 36 36"); node.setAttribute("aria-hidden", "true"); node.classList.add("sky-icon");
  for (const [tag, all] of parts) { const part = document.createElementNS(SVG, tag); for (const [name, value] of Object.entries(all)) part.setAttribute(name, value); node.append(part); }
  return node;
}
/** A constellation's own lines, north up, east on the left as in the sky. */
export function figurePaths({ lines, vector: [x, y, z] }) {
  const flat = Math.hypot(x, y) || 1, east = [-y / flat, x / flat, 0], north = [-z * x / flat, -z * y / flat, flat];
  const paths = lines.map(line => Array.from({ length: line.length / 2 }, (_, i) => { const v = catalogueVector(line[i * 2], line[i * 2 + 1]); return [-v[0] * east[0] - v[1] * east[1], -v[0] * north[0] - v[1] * north[1] - v[2] * north[2]]; })), all = paths.flat();
  const [left, top] = [0, 1].map(k => Math.min(...all.map(p => p[k]))), [right, low] = [0, 1].map(k => Math.max(...all.map(p => p[k]))), scale = 30 / Math.max(right - left, low - top, 0.01);
  return paths.map(path => path.map(([a, b]) => [(a - (left + right) / 2) * scale, (b - (top + low) / 2) * scale]));
}
/** The lit part of the Moon: half a circle, and the curved edge of the light. */
export function phasePath(degrees, radius = 13) {
  const turn = ((degrees % 360) + 360) % 360, waxing = turn < 180, bulge = Math.cos(turn * Math.PI / 180) * radius;
  return `M0 ${-radius}A${radius} ${radius} 0 0 ${waxing ? 1 : 0} 0 ${radius}A${Math.abs(bulge).toFixed(2)} ${radius} 0 0 ${(bulge > 0) === waxing ? 0 : 1} 0 ${-radius}Z`;
}
function iconOf(target, sky) {
  if (target.kind === "constellation") return drawing(figurePaths(target).flatMap(path => [["polyline", { points: path.map(p => p.map(n => n.toFixed(1)).join(",")).join(" "), class: "sky-lines" }], ...path.map(([cx, cy]) => ["circle", { cx: cx.toFixed(1), cy: cy.toFixed(1), r: 1.3, class: "sky-dots" }])]));
  if (target.kind === "moon") { const icon = drawing([["circle", { r: 13, class: "sky-dark" }], ["path", { d: phasePath(sky.moonPhase), class: "sky-lit" }]]); if (sky.place.lat < 0) icon.style.transform = "rotate(180deg)"; return icon; }
  if (target.kind === "star") { const [r, g, b] = starColor(STARS[Number(target.id.slice(5)) * 4 + 3]).map(n => Math.round(255 * n ** 0.6)), icon = drawing([["circle", { r: 9, fill: `rgb(${r} ${g} ${b} / .16)` }], ["circle", { r: 3.6, fill: `rgb(${r} ${g} ${b})` }]]); return icon; }
  const disc = document.createElement("i"), id = target.name.toLowerCase(); disc.className = "solar-disc"; disc.dataset.id = id; if (id !== "venus") disc.style.setProperty("--world", `url("./vendor/planets/${id}.webp")`); return disc;
}

export function createSky(root, host) {
  const $ = name => root.querySelector(`[data-sky="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "find", "names", "status", "place", "placeform", "city", "cities", "list", "events", "detail", "caption", "line", "time", "track", "stamp", "date", "light", "up", "soon", "now", "play", "figures", "tour", "back", "close", "facing"].map(name => [name, $(name)]));
  const now = host.now ?? (() => new Date());
  let place = null, date = null, why = "now", sky = null, selected = null, start = null, scene = null, pending = null, touring = false, tour = 0, near = 0, playing = 0, figures = true, following = false, visiting = false, timer = 0, settle = 0, station = null, asked = 0;

  ui.names.replaceChildren(...["Moon", "Venus", "Mars", "Jupiter", "Saturn", "Orion", "Ursa Major", "Cassiopeia", "Scorpius", "Lyra", "Cygnus", "Sirius", "Vega", "Polaris", ...(host.station ? ["Space station"] : [])].map(name => { const o = make("option"); o.value = name; return o; }));

  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const loadPlace = () => keptSkyPlace(deviceStorage);
  function openScene() {
    pending ??= takeBack(ui.canvas).then(() => createSkyScene(ui.canvas, { labels: ui.labels, phone: host.phone, onPick: target => { select(target, { byOwner: true }); }, onLook: ({ facing }) => { if (ui.facing.textContent !== `Facing ${facing}`) ui.facing.textContent = `Facing ${facing}`; } }))
      .then(made => { scene = made; panels(); scene.setFigures(figures); if (sky) { scene.setSky(sky); trackOf(); if (station) aimAt(station.answer?.pass, { instant: true }); else if (selected) scene.focus(selected, { instant: true, near }); else aim({ instant: true }); } wake(); return made; })
      .catch(() => { root.dataset.scene = "off"; });
    return pending;
  }
  function aim(options) { const { az, alt } = openingAim(sky); scene?.lookAt(az, alt, { ...options, bay: true }); }
  /** Tells the scene what the buttons and cards cover. */
  function panels() {
    const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"), foot = root.querySelector(".pulse-foot"), bar = root.querySelector(".pulse-bar");
    const left = side.offsetWidth + 18, aside = wordsAside(root, ui.caption), right = aside ? aside + 18 : selected || station ? beside(root, ui.detail) + 18 : 0; root.style.setProperty("--free-left", `${left + 18}px`); root.style.setProperty("--free-right", `${right + 18}px`);
    // Her words stand in the free part too, and the scene keeps clear of them.
    const low = ui.caption.hidden || aside ? foot : ui.caption; scene?.setPanels(wide ? { left, right, top: bar.offsetTop + bar.offsetHeight, bottom: root.clientHeight - low.offsetTop } : { left: 0, right: 0, top: bar.offsetTop + bar.offsetHeight, bottom: ui.caption.hidden ? 0 : Math.max(0, Math.min(ui.canvas.clientHeight - ui.caption.offsetTop, ui.canvas.clientHeight / 2)) });
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel, step }); }

  // --- Time
  let lastStep = 0;
  function step(at) {
    if (!playing) { lastStep = 0; return false; }
    const gone = lastStep ? Math.min(100, at - lastStep) : 0; lastStep = at;
    // The station crosses the sky in minutes, so it is followed at its own pace.
    if (playing === 2) { const end = station?.answer?.pass?.end.date; if (!end || date >= end) { stopPlaying(); return false; } setDate(new Date(Math.min(end, date.getTime() + gone * PASSING)), { quick: true }); return true; }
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
    ui.place.replaceChildren(make("strong", "", place.name)); if (place.guess) ui.place.append(make("small", "", "From your time zone"));
    ui.city.value = place.guess ? "" : place.name;
  }
  function renderWords() {
    const alt = sky.sunAlt;
    ui.light.textContent = alt > 0 ? "Daylight hides the stars." : alt > -6 ? "Twilight. Only the brightest show." : alt > -12 ? "Nearly dark." : sky.bodies.Moon.alt > 5 && sky.bodies.Moon.lit > 0.6 ? "Dark, with a bright Moon." : "Dark.";
    const rows = upNow(sky);
    ui.list.replaceChildren(...rows.map(target => {
      const row = make("li"), pick = button("", () => select(target, { byOwner: true })); pick.className = "pulse-story"; pick.dataset.target = target.id;
      pick.setAttribute("aria-pressed", String(selected?.id === target.id));
      const where = whereText(sky.at(target));
      const words = make("span"); words.append(make("strong", "", target.name), make("small", "", `${where[0].toUpperCase()}${where.slice(1)}`)); pick.append(iconOf(target, sky), words); row.append(pick); return row;
    }));
    renderDetail(); renderBar();
  }
  // The eclipses of years are worked out for it, so it is made when the list is looked at.
  let listed = false;
  const renderEvents = () => { listed = false; if (!ui.events.hidden) drawEvents(); };
  function drawEvents() {
    if (listed) return; listed = true;
    const way = [];
    if (host.station) { const row = make("li"), pick = button("", () => void openStation({ ask: "station" })), words = make("span"), next = station?.answer?.passes[0]; pick.className = "pulse-story"; words.append(make("strong", "", "Space station"), make("small", "", next ? capital(passWhen(next.start.date, place, now()).replace(/^on /, "")) : "When it passes over you")); pick.append(words); row.append(pick); way.push(row); }
    ui.events.replaceChildren(...way, ...comingUp(now(), place).slice(0, 5).map(event => {
      const row = make("li"), pick = button("", () => showEvent(event)); pick.className = "pulse-story";
      const words = make("span"); words.append(make("strong", "", event.title), make("small", "", whenLabel(event.date, place, now()))); pick.append(words); row.append(pick); return row;
    }));
  }
  let event = null;
  function renderDetail() {
    ui.detail.hidden = !selected && !station; ui.back.hidden = ui.detail.hidden;
    panels(); if (station) return renderStation(); if (!selected) return;
    const target = selected, { at, rise, lines } = facts(target, sky, now()), lore = LORE[target.code], parts = [make("h3", "", event ? event.title : target.name)];
    if (event) parts.push(make("p", "", eventText(event, place, now())));
    const where = at.alt < 0 ? "Below the horizon at this time" : `${whereText(at)}`;
    parts.push(make("p", "sky-where", `${where[0].toUpperCase()}${where.slice(1)}`));
    if (near) parts.push(make("p", "sky-lore", lookWords(sky, target.name, near)));
    if (target.kind === "constellation" && !event) { if (target.en !== target.name && !lore) parts.push(make("p", "sky-en", target.en)); if (lore) parts.push(make("p", "sky-lore", lore.line), make("p", "sky-find", lore.find)); }
    const table = make("dl", "sky-facts"); for (const [name, value] of lines) table.append(make("dt", "", name), make("dd", "", value)); parts.push(table);
    if (target.kind === "sun") parts.push(make("p", "sky-warning", "Never look straight at the Sun. It can blind you."));
    const actions = make("div", "pulse-actions");
    if (target.id.startsWith("body:") && at.alt > 0) { const step = (words, level) => { const node = button(words, () => { endTour(); closer(level); ui.detail.querySelector("[data-look]")?.focus({ preventScroll: true }); }); node.dataset.look = ""; actions.append(node); }; if (near < (target.name === "Jupiter" ? 2 : 1)) step("Look closer", near + 1); if (near) step("Step back", near - 1); }
    if (at.alt < 0 && rise) actions.append(button("Go to when it's up", () => { following = false; setDate(new Date(rise.getTime() + 60 * MINUTE)); scene?.focus(target); }));
    const what = event ? `look for the ${event.title}` : `look for ${target.kind === "moon" ? "the Moon" : target.name}`, due = event ? event.date : at.alt < 0 ? rise : date;
    const draft = due ? reminderDraft(what, due, now()) : "";
    if (draft && target.kind !== "sun") actions.append(button("Remind me", () => { close(); host.draft(draft); }));
    actions.append(button("Ask Athena about this", () => { close(); host.draft(`Tell me about ${target.kind === "moon" ? "the Moon" : target.kind === "constellation" ? `the constellation ${target.name}` : target.kind === "star" ? `the star ${target.name}` : target.name}`); }));
    parts.push(actions); ui.detail.replaceChildren(...parts);
  }

  // --- STATION-PASS-1: the space station. What is known of it stands in `station`:
  // { request, state: "ask"|"loading"|"lost"|"told", words, orbit, answer }.
  /** Its way over the sky with the times at both ends, or none. */
  function trackOf() { const path = station?.answer?.pass?.path; scene?.setTrack(path?.map((at, i) => ({ ...at, ...(i === 0 || i === path.length - 1 ? { time: clock(at.date, place) } : {}) })) ?? null); }
  /** Looks at the middle of its way, so most of it is in the picture. */
  function aimAt(pass, options) {
    if (!pass) return aim(options); const sum = [0, 0, 0]; for (const { dir } of pass.path) dir.forEach((n, k) => { sum[k] += n; });
    const { alt, az } = altAz(sum); scene?.lookAt(az, Math.min(58, Math.max(26, alt)), options);
  }
  function renderStation() {
    const parts = [make("h3", "", "Space station")], { state, answer, orbit, words } = station, actions = make("div", "pulse-actions"), pass = answer?.pass;
    if (state === "ask") { parts.push(make("p", "", "Its path changes, so it comes from the internet, from CelesTrak. Your place is not sent.")); actions.append(button("Look it up", () => void findStation())); }
    else if (state === "loading") parts.push(make("p", "", "Finding its path…"));
    else if (state === "lost") { parts.push(make("p", "", words)); actions.append(button("Try again", () => void findStation())); }
    else if (!pass) parts.push(make("p", "", answer.text.split("\n\n")[0]));
    else {
      parts.push(make("p", "sky-where", capital(passWhen(pass.start.date, place, now()))), make("p", "sky-lore", `You can see it for ${long(pass)}, ${shine(pass)}.`));
      const table = make("dl", "sky-facts"), spot = at => `${clock(at.date, place)}, ${whereText(at)}`;
      for (const [name, value] of [["Starts", spot(pass.start)], ...([pass.start, pass.end].some(at => Math.abs(at.date - pass.top.date) < 20_000) ? [] : [["Highest", spot(pass.top)]]), [pass.fades ? "Fades out" : "Ends", spot(pass.end)]]) table.append(make("dt", "", name), make("dd", "", value));
      parts.push(table); actions.append(button("Watch it pass", () => { endTour(); watchPass(); }));
      const due = passReminder(pass, place, now()), draft = due ? reminderDraft(due.text, due.due, now()) : "";
      if (draft) actions.append(button("Remind me", () => { close(); host.draft(draft); }));
    }
    if (actions.childElementCount) parts.push(actions);
    const others = answer?.passes.filter(each => each !== pass).slice(0, 6) ?? [];
    if (others.length) { const list = make("ul", "sky-passes"); list.append(...others.map(each => { const row = make("li"); row.append(button(passLine(each, place, now()), () => { endTour(); choosePass(each); })); return row; })); parts.push(make("h4", "", "Other times"), list); }
    if (orbit) parts.push(make("p", "sky-note", `From CelesTrak's orbit of ${dateLabel(orbit.epoch, place)}, for the next ${AHEAD} days. Clouds are not known here.`));
    ui.detail.replaceChildren(...parts);
  }
  function choosePass(pass) { stopPlaying(); following = false; why = "picked"; station = { ...station, answer: { ...station.answer, pass } }; setDate(pass.top.date); trackOf(); aimAt(pass); ui.detail.scrollTop = 0; }
  /** Plays the pass from its first light to its last, twenty times as fast. */
  function watchPass() { const pass = station?.answer?.pass; if (!pass) return; following = false; why = "picked"; setDate(host.motion() ? pass.start.date : pass.top.date); aimAt(pass); if (host.motion()) { playing = 2; wake(); } renderBar(); }
  /** The place that was asked about, else the owner's: the one kept here, the one kept for the weather, the city of the time zone. */
  async function stationPlace(request) {
    if (request.town) return findPlace(request.town, zone()) ?? host.station.place(request.town);
    const kept = place && !visiting && !place.guess ? place : loadPlace(); return kept.guess ? host.station.home() ?? kept : kept;
  }
  /** Already looked up in the last six hours: what follows needs no second yes from an owner who wants to be asked. */
  let path = null;
  const mayAnswer = request => host.station.allowed() || !!path && Math.abs(Date.now() - path.at) < 216e5 && (!request.town || !!findPlace(request.town, zone()));
  const orbitText = async () => { if (host.station.allowed() || !path || Date.now() - path.at >= 216e5) path = { text: (await host.station.orbit()).text, at: Date.now() }; return path.text; };
  /** The answer without a page: { text, pass, place, ... }. It throws in words for the owner. */
  async function askStation(request) {
    const [text, where] = await Promise.all([orbitText(), stationPlace(request)]), orbit = stationOrbit(text), when = now();
    if (orbitAge(orbit, when) > TOO_OLD) throw new Error(`The newest orbit I have is from ${dateLabel(orbit.epoch, where)}, and that is too old to tell when it comes. It needs the internet for a new one.`);
    const answer = stationAnswer(request, orbit, where, when);
    return { ...answer, orbit, reminder: ahead => answer.pass && passReminder(answer.pass, where, now(), ahead) };
  }
  const lostWords = error => { const text = String(error?.message ?? error).replace(/^Error: /, ""); return /^(?:The newest orbit|I could not find a place)/.test(text) ? text : notGot(error); };
  /** `more` stays with the card, so "Look it up" and "Try again" still answer in the chat where it was asked. */
  async function findStation() {
    const mine = ++asked, { request, more } = station, { aloud, talk, done } = more; station = { request, more, state: "loading" }; renderDetail();
    let answer = null, words = ""; try { answer = await askStation(request); } catch (error) { words = lostWords(error); }
    done?.(answer ?? { text: words, pass: null });
    // Somebody who went on to something else is not pulled back.
    if (mine !== asked || !root.open || !station) return;
    if (!answer) { station = { request, more, state: "lost", words }; renderDetail(); return; }
    visiting = true; usePlace(answer.place, { save: false });
    station = { request, more, state: "told", orbit: answer.orbit, answer }; renderEvents();
    following = false; why = "later"; setDate(answer.pass ? answer.pass.top.date : bestTime(now(), place).date); trackOf(); aimAt(answer.pass, { instant: !host.motion() });
    if (!talk) return;
    if (answer.pass && host.motion()) watchPass();
    const turn = ++tour; touring = true; caption(answer.said); renderBar();
    const spoken = aloud ? await host.speak(answer.said) : "silent"; if (spoken === "silent" && turn === tour) await host.wait(readingTime(answer.said)); if (turn === tour) { touring = false; caption(""); renderBar(); }
  }
  /** Opens its card and looks it up, or asks first where the owner wants to be asked. @returns what she says meanwhile */
  function openStation(request, { aloud = false, talk = false, done = null } = {}) {
    endTour(); stopPlaying(); selected = null; event = null; near = 0; scene?.setTrack(null); root.removeAttribute("data-lost");
    station = { request, more: { aloud, talk, done }, state: mayAnswer(request) ? "loading" : "ask" }; renderWords();
    if (station.state === "ask") return "I opened Night sky. Press Look it up there, and I'll get the space station's path.";
    void findStation(); return "Finding the space station's path…";
  }

  function renderBar() {
    ui.play.textContent = playing ? "Pause" : "Run the night"; ui.play.setAttribute("aria-pressed", String(!!playing));
    ui.figures.setAttribute("aria-pressed", String(figures));
    ui.tour.textContent = touring ? "Stop" : "Talk me through it"; ui.now.disabled = following;
  }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; panels(); };

  /** The look through a telescope, or back out of it. */
  function closer(level) { near = level; scene?.focus(selected, { instant: !host.motion(), near }); renderDetail(); }
  function select(target, { byOwner = false, for: shown = null, near: close = false } = {}) {
    if (byOwner) endTour();
    if (station) { asked++; station = null; if (playing === 2) stopPlaying(); scene?.setTrack(null); }
    selected = target; event = shown; near = Number(close && Boolean(target?.id.startsWith("body:")) && sky.at(target).alt > 0); panels(); root.removeAttribute("data-lost");
    if (target && sky.at(target).alt < 0) scene?.lookAt(sky.at(target).az, 28); else scene?.focus(target, { instant: !host.motion(), near });
    for (const node of ui.list.querySelectorAll("button")) { const on = node.dataset.target === target?.id; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest" }); }
    renderDetail();
  }
  function showEvent(next) {
    endTour(); stopPlaying(); following = false;
    // Meteors are best once their radiant is up, so look at the dark hours.
    setDate(next.kind === "meteors" ? new Date(barStart(next.date, place).getTime() + 14 * 60 * MINUTE) : next.date);
    select(targetById(next.target), { for: next, near: next.kind === "eclipse" });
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
      if (mine !== tour) return;
      if (!stop.look) continue;
      // Then in close, for what the eye alone cannot see.
      closer(1); caption(stop.look); const again = speaking ? await host.speak(stop.look) : "silent";
      if (mine !== tour) return;
      if (again === "stopped") break;
      if (again === "silent") await host.wait(readingTime(stop.look));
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
  function open(request = { target: null }, { aloud = host.autoSpeak(), tell: talk = false, done = null } = {}) {
    if (!ui.cities.childElementCount) ui.cities.replaceChildren(...placeNames().map(name => { const o = make("option"); o.value = name; return o; }));
    if (!root.open) root.showModal();
    endTour(); playing = 0;
    if (request.ask === "station") {
      if (!place || visiting) { usePlace(loadPlace(), { save: false }); visiting = false; } else renderEvents();
      const best = bestTime(now(), place); why = best.why; following = why === "now"; station = null; selected = null; event = null; near = 0; listing(false); setDate(best.date); openScene(); wake(); tick(); aim();
      return openStation(request, { aloud, talk, done });
    }
    if (station) { asked++; station = null; scene?.setTrack(null); }
    // A place that was only asked about is not kept as the owner's own.
    if (request.place) usePlace(request.place, { save: false }); else if (!place || visiting) usePlace(loadPlace(), { save: false }); else renderEvents();
    visiting = Boolean(request.place);
    const answer = skyAnswer(request, place, now());
    why = answer.best.why; following = why === "now"; selected = null; event = null; near = 0; listing(false);
    setDate(answer.best.date); openScene(); wake(); tick();
    if (answer.event) showEvent(answer.event);
    else if (answer.target) select(answer.target, { near: answer.near }); else aim();
    if (talk) {
      if (request.coming || answer.target || answer.words) { const words = answer.said ?? answer.text, mine = ++tour; touring = true; renderBar(); caption(words);
        void (async () => { const spoken = aloud ? await host.speak(words) : "silent"; if (spoken === "silent" && mine === tour) await host.wait(readingTime(words)); if (mine === tour) { touring = false; caption(""); renderBar(); } })(); }
      else void startTour({ aloud });
    }
    return answer.text;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => {
    e.preventDefault(); if (host.station && STATION.test(ui.find.value.trim())) { ui.find.value = ""; ui.find.blur(); void openStation({ ask: "station" }); return; }
    const target = findTarget(ui.find.value);
    if (!target) { root.dataset.lost = ""; ui.status.textContent = `I do not know "${ui.find.value.slice(0, 40)}". Try a planet, a bright star or a constellation.`; return; }
    ui.find.value = ""; ui.find.blur(); select(target, { byOwner: true });
  });
  ui.placeform.addEventListener("submit", e => {
    e.preventDefault(); const next = findPlace(ui.city.value, zone());
    if (!next) { root.dataset.lost = ""; ui.status.textContent = "Type a large city near you, or coordinates like 41.9, -87.6."; return; }
    endTour(); usePlace(next); visiting = false; ui.placeform.closest("details").open = false;
    // With the station out, its passes over the new place are what is wanted.
    if (station && station.state !== "ask") { void openStation({ ask: "station" }); return; }
    const best = bestTime(now(), place); why = best.why; following = why === "now"; setDate(best.date); select(null); aim();
  });
  function listing(soon) { ui.up.setAttribute("aria-pressed", String(!soon)); ui.soon.setAttribute("aria-pressed", String(soon)); ui.list.hidden = soon; ui.events.hidden = !soon; if (soon) drawEvents(); }
  ui.up.addEventListener("click", () => listing(false)); ui.soon.addEventListener("click", () => listing(true));
  // Another day, at the same time of day.
  const dayOf = when => new Intl.DateTimeFormat("en-CA", { timeZone: place.zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(when);
  ui.date.min = new Date(FIRST_DAY).toISOString().slice(0, 10); ui.date.max = new Date(LAST_DAY - 1).toISOString().slice(0, 10);
  ui.stamp.addEventListener("click", () => { ui.date.value = dayOf(date); try { ui.date.showPicker(); } catch { ui.date.focus(); } });
  ui.date.addEventListener("change", () => { const days = Math.round((Date.parse(ui.date.value) - Date.parse(dayOf(date))) / 86400000), next = new Date(date.getTime() + days * 86400000); if (!days || !(next >= FIRST_DAY && next < LAST_DAY)) return; endTour(); stopPlaying(); following = false; why = "picked"; setDate(next); });
  ui.time.max = String(SPAN - 1);
  ui.time.addEventListener("input", () => { endTour(); stopPlaying(); following = false; why = "picked"; setDate(new Date(start.getTime() + Number(ui.time.value) * MINUTE), { quick: true }); });
  ui.now.addEventListener("click", () => { endTour(); stopPlaying(); following = true; why = "now"; setDate(now()); });
  ui.play.addEventListener("click", () => { endTour(); following = false; why = "picked"; playing = playing ? 0 : 1; renderBar(); wake(); });
  ui.figures.addEventListener("click", () => { figures = !figures; scene?.setFigures(figures); renderBar(); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour({ aloud: true }));
  ui.back.addEventListener("click", () => select(null, { byOwner: true }));
  addEventListener("resize", panels);
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (near) { e.preventDefault(); endTour(); closer(near - 1); } else if (selected || station || touring) { e.preventDefault(); select(null, { byOwner: true }); } });
  root.addEventListener("keydown", e => {
    const by = { ArrowLeft: -12, ArrowRight: 12 }[e.key];
    if (by && !/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName)) { scene?.turnBy(by); e.preventDefault(); }
  });
  root.addEventListener("close", () => { endTour(); playing = 0; clearInterval(timer); clearTimeout(settle); scene?.stop(); });
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = null; return true; });
  return Object.freeze({ open, close, station: askStation, mayAnswer, lostWords, forgetPlace() { place = null; }, home: () => visiting || !place ? loadPlace() : place, get isOpen() { return root.open; }, get sky() { return sky; }, get place() { return place; }, get scene() { return scene; } });
}
