// CALM-HOME-1: Athena's main screen, made new (owner, 2026-12-23: "Redesign the
// application the way you would to make it the most user friendly beautiful
// experience"). Tabs on the left, the orb you talk to in the middle with a few
// wide-spread orbs round it, and Athena herself small on the right. One thing
// at a time has the middle: the orb, the conversation, a page, or an answer
// shown as a picture. docs/GUI_BASE_DESIGN.md has the whole design.
//
// This file only draws and routes clicks. What exists and what may open is
// decided in olympus-entities.mjs; what opening does belongs to the host.

import { fillRows } from "./full-rows.mjs";
import { OLYMPUS_TYPES, OLYMPUS_TYPE_IDS, gateOlympusOpen, olympusCounts, olympusEntities, olympusMark } from "./olympus-entities.mjs";
import { CHATS_FIRST, findThings, isQuestion, rateCards } from "./find-things.mjs";
import { FIRST, ORB_GROUPS, STARS, TRY, groupOf } from "./groups.mjs";
import { dressSign } from "./signs.mjs";
import { ORB, createOrb } from "./light-orb.mjs";
import { keepOpening } from "./opening-place.mjs";
import { createFirstLight } from "./first-light.mjs";
import { lightCards } from "./card-light.mjs";
import { AWAKE, FAIR, createNight, drift, runOut, stillness, weatherOver } from "./night.mjs";
import { under } from "./skies.mjs";
import { createPhoneSky, stillOf } from "./phone-sky.mjs";
import { PLAIN, easeSky, moonSpot, readSky } from "./sky-hour.mjs";
import { CORE_LOOKS, blendLook, lookOf, olympusState } from "./olympus-state.mjs";
import { STATUE, createStatue, gestureOf, goddessFrame, headPose, owlPose, statuePose } from "./statue.mjs";
import { advanceSpeech, attentionOf, toneOf } from "./athena-head.mjs";
import { createScene } from "./answer-scene.mjs";
import { createTalkWords } from "./talk-words.mjs";
import { createDetail, createPace, graphicsLevel, skyPixels, IDLE_FPS, meetCard } from "./pace.mjs";
import { rekindle } from "./kindle.mjs";
import { createScrollCues, keepInSight } from "./scroll-cues.mjs";
import { addToDraft, fileBudget, makeExcerpt, readUtf8 } from "./document-source.mjs";
import { isDocumentPath } from "./document-text.mjs";
import { allowLook, fileThing, planLook } from "./pc-work.mjs";
import { plainTrouble } from "./trouble.mjs";

const GATHER = 2600;          // milliseconds for her stars to come together and form her
const ALONE = 120000;         // milliseconds without a move before everything is drawn half as often
const COVERED = 400;         // milliseconds between two looks whether a full page still covers her
const ALONE_PHONE = 15000;    // the same on a phone, whose battery it is
const SETTLE = 260;           // milliseconds for the orb to ease into a new state
const FLOAT = 3.6;            // how briskly the orb floats up beside her when a chat begins
const RETURN = 6.5;           // and how briskly it comes home, or leaves a page of cards
const SWELL = 300, EBB = 600; // the orb's light meets a voice this slowly, and lets it go
const PALE = .7;              // how much of its light the orb gives up while it crosses the words of a chat
const AURA = 900;             // her own light is slower than her voice, so she glows and never flickers
const FOLDER_FILES = 400;     // files taken from one chosen folder
const HOURS = 1400;            // milliseconds for the light in the sky to change
const MOON = 1.7;              // half the width of the Moon, in sizes of the type
const SUGGEST = 14000;        // milliseconds each idea stays on the home screen
const ASKS = "ask";           // the row that takes a search to her
const OWN = new Set(["file", "photo", "session", "memory"]);
export const HORIZON = .7;   // where the temple's roof is on a phone, the same as in olympus.css
/**
 * Where the stars stand beside the orb, as shares of the free space on the
 * left (the right mirrors it): three groups of one big star and two small.
 */
export const SKY = Object.freeze([
  { big: [.72, .13], small: [[.22, .03], [.20, .25]] },
  { big: [.22, .48], small: [[.68, .37], [.64, .60]] },
  { big: [.70, .84], small: [[.20, .72], [.26, .96]] },
]);
/** The same with the big ones alone, for a small window. */
export const FEW = Object.freeze([[.60, .10], [.25, .48], [.62, .86]]);

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function action(label, run, className = "oly-button") {
  const node = make("button", className, label);
  node.type = "button";
  node.addEventListener("click", run);
  return node;
}

/**
 * Where the orb and its ring go in a free space. Pure, so a test can prove that
 * nothing ever overlaps. `below` is the height of the words under the orb and
 * `u` the size of the type. `ring` holds the big stars and `small` the small
 * ones; both are empty where they would crowd the orb.
 */
export function placeHome({ width, height, below = 0, u = 16, phone = false }) {
  const free = height - below - u * 3, across = Math.max(u * 6, Math.min(free * (phone && width < 600 ? .86 : .74), width * (!phone ? .40 : width < 600 ? .74 : .6), u * 44));
  const x = width / 2, y = Math.max(u + across / 2, (height - across - below - u * 1.5) * .46 + across / 2);
  // The sky beside it: what is left of the orb, and nearly the whole height.
  const zone = x - across / 2 - u * 1.2, top = u * 2.8, deep = height - top - u * 4.2;
  const put = ([right, down], left) => ({ x: left ? u * .4 + right * zone : width - u * .4 - right * zone, y: top + down * deep });
  const both = pick => [true, false].flatMap(left => pick.map(at => put(at, left)));
  if (phone || zone < u * 9 || deep < u * 18.5) return { x, y, across, ring: [], small: [] };
  const roomy = zone >= u * 14.5 && deep >= u * 27;
  return { x, y, across, ring: both(roomy ? SKY.map(({ big }) => big) : FEW), small: roomy ? both(SKY.flatMap(({ small }) => small)) : [] };
}

/**
 * How much of the orb still lies over the words of a chat while it floats up to
 * its place above her: 1 a whole width away or more, 0 where it belongs.
 */
export const overWords = (spot, goal) => Math.max(0, Math.min(1, (goal.x - goal.across / 2 - spot.x + spot.across / 2) / Math.max(1, spot.across)));
/** The same on its way down into the Ask bar, on a phone and in a narrow window: how much of it still stands above its seat. */
export const aboveSeat = (spot, goal) => Math.max(0, Math.min(1, (goal.y - goal.across / 2 - spot.y + spot.across / 2) / Math.max(1, spot.across)));

export function createOlympus(root, host) {
  const $ = id => document.getElementById("oly-" + id);
  const stage = $("stage"), list = $("matches"), search = $("search"), card = $("card"), status = $("status"), panel = $("panel"), find = $("find");
  const middle = root.querySelector(".oly-middle"), consoleBox = root.querySelector(".oly-console"), talk = $("talk"), her = $("her"), seat = $("seat"), touch = $("touch"), core_ = $("core");
  const greeting = root.querySelector(".oly-under"), pages = root.querySelector(".oly-pages");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // A phone keeps to the orb over a still picture: no figure and no ring.
  const simple = host.platform === "android";
  root.dataset.simple = document.documentElement.dataset.simple = String(simple);
  let live = { entities: [], withheld: 0, disabled: 0 };
  let picked = [], found = [], shown = [], type = "all", selected = null, key = "", built = "";
  let ticket = 0, statusTimer = 0;
  const rows = new Map(), filters = new Map(), orbs = new Map(), tabs = new Map(), wires = new Map(), glow = new Map();
  let frame = 0, last = 0, floated = 0, stirred = performance.now(), seconds = 40 + Math.random() * 60, turn = 0;
  // What she is doing: decided in olympus-state.mjs, eased on screen.
  const talkWords = createTalkWords($("voice-words"), { telling: () => host.telling?.() ?? null });
  let mood = olympusState(), moodKey = "", ownRefusal = "", look = CORE_LOOKS.standby;
  let sound = 0, pulse = 0, murmur = 0, hum = 0, glint = 0, aura = 0, heat = 0, working = [], offered = "";
  // What has the middle of the screen.
  let view = "", paged = "", group = "", over = "", talking = "", talkShown = false, filled = false, voice = false, voiceLeft = false;
  const pace = createPace(), detail = createDetail();
  const scene = createScene($("scene"), $("weather"), { close: () => { showScene(null); host.focusAsk(); }, more: () => sceneMore(), talk: () => showTalk() });
  let sceneMore = () => {};
  createScrollCues({ document, pages, below: $("below"), still: () => reduced.matches || document.documentElement.dataset.motion !== "running" });
  keepInSight(window);

  // ── The orb ─────────────────────────────────────────────────
  const dawn = createFirstLight(root);
  const opening = keepOpening(core_, { home: () => root.dataset.view === "home" && root.dataset.orb === "home" });
  const makeCore = () => createOrb(core_.querySelector("canvas"));
  let core = makeCore();
  meetCard(core?.card);
  const settle = (made, back = false) => {
    // Back from a drop, its picture stays until the orb can be drawn again: Windows can take a second over that.
    core_.dataset.still = String(back || !made || made.lost);
    void made?.ready.then(() => { core_.dataset.still = String(made.lost); core_.dataset.lit = "true"; opening.lit(); dawn.lit(); draw(); });
  };
  settle(core);
  if (core) rekindle(core.canvas, () => { core.canvas.hidden = false; settle(core = makeCore(), true); });
  // BASE-BACK-1: the graphics chip can drop a drawing at any moment, when a big
  // brain takes its memory or a driver restarts. The still form stands in at
  // once; without it the middle of the screen was empty until the chip came back.
  core?.canvas.addEventListener("webglcontextlost", () => { core_.dataset.still = "true"; });
  // Where it is, and where it is going: its middle and width, in the middle part.
  const spot = { x: 0, y: 0, across: 0 }, goal = { x: 0, y: 0, across: 0 }, speed = { x: 0, y: 0, across: 0 };
  // PC test, 2026-12-23: on its way up beside her the orb lay behind the first words
  // of the answer and made them hard to read. It goes pale while it crosses them, and also on its way down into the Ask bar.
  let pale = 0;
  const flying = () => Math.hypot(spot.x - goal.x, spot.y - goal.y) > 1 || Math.abs(spot.across - goal.across) > 1;
  // The words and stars of the home screen wait until the orb has flown to its place.
  let arriving = false;
  function arrive(now = false) {
    const on = !now && view === "home" && Math.hypot(spot.x - goal.x, spot.y - goal.y) > goal.across * .3;
    if (on !== arriving) root.dataset.arriving = String(arriving = on);
  }
  const land = () => { Object.assign(spot, goal); Object.assign(speed, { x: 0, y: 0, across: 0 }); pale = 0; arrive(true); };

  // ── Olympus behind it ───────────────────────────────────────
  // ORB-TOUCH-1: where a mouse or finger is on the orb, in its own measure (its edge is 1), and the last press with its age.
  const hand = [0, 0, 0], poke = [0, 0, -1]; let near = null;
  function feel(event, press = false) {
    const box = middle.getBoundingClientRect(), half = spot.across / 2; if (!half || !running()) { near = null; return; }
    const x = (event.clientX - box.left - spot.x) / half, y = (box.top + spot.y - event.clientY) / half, off = Math.hypot(x, y);
    near = off < 1.5 && !event.target?.closest?.("dialog") ? { x, y, much: Math.min(1, (1.5 - off) * 2) } : null;
    if (!near) return;
    if (hand[2] < .02) { hand[0] = x; hand[1] = y; }   // it comes in where the hand is, not from where it left
    if (press && off < 1.05) { poke[0] = x; poke[1] = y; poke[2] = 0; }
  }
  const sky = $("night"), gaze = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  let night = null, painted = false;
  // WORLD-WAKES-1: how far the orb's light has run out over the world, in seconds, and when it was looked at last.
  let lit = 0, litAt = 0, quiet = 0, air = FAIR;
  /** What is here of her brain, 0 to 1; null when all of it is. Without it the edges of the world stay in the dark. */
  let brought = null;
  /** TALK-SCENE-1: the world goes quiet for a talk and comes back after it, slowly; at once where nothing moves. */
  function hushed(passed) {
    const wanted = stillness(view, mood.state), left = wanted - quiet; if (!left) return;
    quiet = Math.abs(left) < .004 || !Number.isFinite(passed) || graphicsNow() === "light" ? wanted : quiet + left * (1 - Math.exp(-passed / 620));
    painted = false;
  }
  /** WEATHER-3D-1: the weather of her answer comes over Olympus, and goes with it. Not where Olympus stands far back or still: there it stays flat. */
  const roomy = matchMedia("(min-width:1121px)");
  const weatherHere = () => night && !night.lost && roomy.matches && graphicsNow() !== "light" ? weatherOver(scene.weather) : null;
  function weathered(passed) {
    const wanted = weatherHere() ?? FAIR; if (air === wanted) return;
    air = drift(air, wanted, graphicsNow() === "light" ? Infinity : passed); painted = false; if (air.every((value, i) => value === wanted[i])) air = wanted;
  }
  function waking(graphics, now = performance.now()) {
    if (root.dataset.night !== "alive") return lit;
    const passed = litAt ? Math.min(.1, (now - litAt) / 1000) : 0; litAt = now;
    // Behind words, and for anyone who wants stillness, it is never left half way.
    const may = running() && graphics !== "light", next = runOut(lit, passed, { brought: may ? brought : null, seen: may && view === "home" });
    if (next !== lit && !(may && view === "home")) painted = false;
    return lit = next;
  }
  const wakeNight = () => {
    night = createNight(sky); painted = false;
    if (!night) root.dataset.night = "still";
    void night?.ready.then(() => { sky.hidden = night.lost; root.dataset.night = night.lost ? "still" : "alive"; if (!frame) draw(); });
  };
  if (simple) root.dataset.night = "still"; else { rekindle(sky, wakeNight); wakeNight(); }
  // SKY-HOUR-1: the light of the owner's real hour and tonight's Moon, read again every minute.
  let hour = PLAIN, hourNow = null, moon = null, skyAgain = () => {};
  const phoneSky = simple ? createPhoneSky(root) : null;
  function readHour(read) {
    if (phoneSky) return void phoneSky(stillOf(host.homeSky?.() ?? "outside", read()));
    hourNow = under(read(), host.homeSky?.() ?? "outside");
    // Without a running picture the sky changes at once, in one still frame.
    if (!running() || graphicsNow() === "light") { hour = hourNow; painted = false; if (!frame) draw(); }
    const words = `${hourNow.name[0].toUpperCase()}${hourNow.name.slice(1)}. See it up close`;
    if (moonlit.title !== words) { moonlit.title = words; moonlit.setAttribute("aria-label", words); }
  }
  // The Moon is a way in too: it opens Night sky with the Moon close up.
  const moonlit = action("", () => host.moon?.(), "oly-moon");
  moonlit.hidden = true;
  her.append(moonlit);
  void readSky({ place: host.skyPlace ?? (() => null) }).then(read => {
    readHour(read); skyAgain = () => readHour(read);
    const again = () => { if (!document.hidden) readHour(read); };
    setInterval(again, 60_000); document.addEventListener("visibilitychange", again);
  }, () => {});
  /** The Moon in the free sky above her, unless the orb is there. */
  function placeMoon() {
    const u = parseFloat(getComputedStyle(root).getPropertyValue("--a-u")) || 16, { width, tall, waist } = standing(u), radius = u * MOON;
    if (!hour.face || !width || root.clientWidth <= 820) return null;
    const left = her.offsetLeft, top = her.offsetTop;
    const at = moonSpot(hour, { left: left + u, right: left + width - u * 1.5, top: top + u * 2.5, bottom: top + waist - tall * .485 - u * 2 }, radius);
    const orb = Math.hypot(middle.offsetLeft + spot.x - at.x, middle.offsetTop + spot.y - at.y) - spot.across / 2 - radius;
    return { ...at, radius, shown: Math.max(0, Math.min(1, orb / (u * 4))) };
  }
  sky.addEventListener("webglcontextlost", () => { sky.hidden = true; root.dataset.night = "still"; });
  /** How much may be drawn: the owner's choice, his card and how it copes. */
  const graphicsNow = () => graphicsLevel({ choice: host.graphics?.() ?? "auto", card: core?.card, sharpness: detail.sharpness });

  // ── Tabs, orbs and pages ────────────────────────────────────
  for (const tab of document.querySelectorAll(".oly-tab[data-group]")) {
    tabs.set(tab.dataset.group, tab);
    tab.addEventListener("click", () => { host.closeMenu(); open(tab.dataset.group); });
  }
  // Which pair of stars comes first when the orb lights them: the upper one.
  const rank = index => String(index % (ORB_GROUPS.length / 2));
  if (!simple) for (const { id, name } of ORB_GROUPS) {
    const orb = action("", () => open(id), "oly-orb"), star = make("span", "oly-star"), turn = rank(orbs.size);
    orb.dataset.group = id;
    orb.style.setProperty("--rank", turn);
    star.setAttribute("aria-hidden", "true");
    orb.append(star, make("span", "oly-name", name));
    orbs.set(id, orb);
    $("nodes").append(orb);
    const wire = document.createElementNS("http://www.w3.org/2000/svg", "line");
    wire.dataset.group = id;
    wire.style.setProperty("--rank", turn);
    wires.set(id, wire);
    $("links").append(wire);
  }
  // A page with nothing on it, such as Files for a child, is not offered.
  for (const { id, abilities } of ORB_GROUPS) {
    const left = abilities.some(name => { const button = document.getElementById(name); return button && !button.hidden && !button.disabled; });
    if (left) continue;
    for (const node of [tabs.get(id), orbs.get(id)]) if (node) node.hidden = true;
    wires.get(id)?.setAttribute("visibility", "hidden");
    document.getElementById(`page-${id}`)?.setAttribute("data-empty", "true");
  }
  // Two small stars beside each: one press opens the thing itself. A thin
  // line joins them to theirs, as in a chart of the sky.
  const minor = simple ? [] : ORB_GROUPS.flatMap(({ id }, from) => STARS[id].map(target => {
    const button = document.getElementById(target), star = make("span", "oly-star"), line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const node = action("", () => button.click(), "oly-orb oly-minor");
    node.dataset.opens = target;
    star.setAttribute("aria-hidden", "true");
    for (const part of [node, line]) part.style.setProperty("--rank", rank(from));
    node.append(star, make("span", "oly-name", button.querySelector("b").textContent));
    $("nodes").append(node);
    $("links").append(line);
    return { from, button, node, line };
  }));

  // Show the family of a pointed or keyboard-focused star. The way to
  // the orb stays dark: it lights only for real work.
  if (!simple) ORB_GROUPS.forEach(({ id }, index) => {
    const children = minor.filter(item => item.from === index);
    const nodes = [tabs.get(id), orbs.get(id), ...children.map(item => item.node)].filter(Boolean);
    const lines = children.map(item => item.line);
    const trace = () => {
      const on = nodes.some(node => node.matches(":hover,:focus-visible"));
      for (const line of lines) line.toggleAttribute("data-trace", on);
      for (const node of nodes) node.toggleAttribute("data-trace", on);
    };
    for (const node of nodes) for (const event of ["pointerenter", "pointerleave", "focus", "blur"])
      node.addEventListener(event, trace);
  });

  // A card shows the screen it opens, or a small scene where that is mostly text
  // (release/abilities).
  for (const { abilities } of ORB_GROUPS) for (const id of abilities) {
    const ability = document.getElementById(id), look = make("span", "ability-look"), picture = make("img", "");
    look.setAttribute("aria-hidden", "true");
    Object.assign(picture, { alt: "", loading: "lazy", decoding: "async", width: 640, height: 400, src: `./assets/abilities/${id.slice(4)}.webp` });
    look.append(picture);
    ability.querySelector(".oly-glyph").remove();
    ability.classList.add("ability-tall");
    ability.prepend(look);
  }
  if (!simple) lightCards(root, { may: running });
  // Each card also offers words to try, so people learn that they can just ask.
  for (const [id, words] of Object.entries(TRY)) {
    const ability = document.getElementById(id);
    if (!ability || ability.hidden) continue;
    const box = make("div", "ability-box"), ask = action(words, () => host.ask(ask.textContent), "ability-try");
    ability.replaceWith(box);
    box.append(ability, ask);
  }

  // One thing large at the top of Explore, another each time it opens.
  const first = $("first"), [firstOpen, firstTry] = first.querySelectorAll("button");
  let turnOf = Math.floor(Date.now() / 86_400_000);
  function showFirst() {
    const ready = FIRST.map(id => document.getElementById(id)).filter(card => !card.hidden && !card.disabled), card = ready[turnOf++ % ready.length];
    first.hidden = !card;
    if (!card) return;
    first.querySelector("img").src = `./assets/abilities/wide/${card.id.slice(4)}.webp`;
    first.querySelector("h3").textContent = card.querySelector("b").textContent;
    first.querySelector("p").textContent = card.querySelector(".ability-line").textContent;
    firstTry.textContent = card.parentElement.querySelector(".ability-try").textContent;
    firstOpen.onclick = () => card.click();
  }
  firstTry.addEventListener("click", () => host.ask(firstTry.textContent));

  /** Something else takes the place of an open view, so there is no way back to its star (flight.mjs). */
  function closeViews() {
    for (const view of document.querySelectorAll("dialog:is(.pulse,.world)[open]")) (view.close.plain ?? view.close).call(view);
  }

  /** Open a page by its tab, "explore" for all of them, or "chat". */
  function open(id, part = "all") {
    closeViews();
    if (scene.open) showScene(null);
    voiceLeft = true; voice = false;
    group = id === "chat" ? "" : id;
    if (id === "chat") talkShown = true;
    // Settings is one short list; its two longer pages open from there.
    for (const node of parts) node.hidden = node.id !== `settings-${part}`;
    settings.dataset.part = part;
    show();
    if (group) { pages.scrollTop = 0; if (id === "explore") { showFirst(); explore.focus({ preventScroll: true }); } }
    if (part !== "all") document.getElementById(`${part}-title`).focus({ preventScroll: true });
  }
  const explore = $("explore"), allPages = [...pages.querySelectorAll(".oly-page")];
  const shelves = allPages.flatMap(page => [...page.querySelectorAll(".oly-abilities")].map(shelf => ({ page, shelf, cards: [...shelf.children] })));
  /** Only what stands elsewhere is moved: nothing, as long as the best stay where they are. */
  const inOrder = (nodes, before) => { let last = before; for (const node of nodes) { if (last ? last.nextElementSibling !== node : node.parentElement.firstElementChild !== node) last ? last.after(node) : node.parentElement.prepend(node); last = node; } };
  /** EXPLORE-FIND-1: a card is found by the words Find knows, and the best one stands first. */
  function filterCards() {
    const all = group === "explore", button = card => card.matches(".ability") ? card : card.firstElementChild, cards = shelves.flatMap(({ page, cards }) => cards.map(card => {
      const name = card.querySelector(".sidebar-link-label")?.textContent ?? "";
      return { card, page, id: button(card).id, name, line: `${page.querySelector("h2").textContent} ${card.textContent}` };
    }));
    const rates = all ? rateCards(cards, explore.value, host.ownWords?.()) : null, rate = new Map(), best = new Map(allPages.map(page => [page, 0]));
    let found = 0;
    for (const [at, { card, page }] of cards.entries()) {
      const worth = button(card).hidden ? 0 : rates ? rates[at] : 1;
      rate.set(card, worth); if (worth > best.get(page)) best.set(page, worth);
      card.classList.toggle("oly-away", !worth);
      if (worth) found++;
    }
    for (const page of allPages) page.hidden = all ? !best.get(page) : page.id !== `page-${group}`;
    for (const { shelf, cards: own } of shelves) if (own.length > 1 && own[0].parentElement === shelf) inOrder(rates ? own.toSorted((a, b) => rate.get(b) - rate.get(a)) : own, null);
    inOrder(rates ? allPages.toSorted((a, b) => best.get(b) - best.get(a)) : allPages, pages.firstElementChild);
    $("explore-none").hidden = !all || found > 0;
    first.classList.toggle("oly-away", explore.value.trim() !== "");
    fillAll();
  }
  function fillAll() { if (!pages.hidden) for (const { page, shelf } of shelves) if (!page.hidden) fillRows(shelf); }
  // Another width of the window has another number of columns.
  let across = 0; new ResizeObserver(() => { if (pages.clientWidth !== across) { across = pages.clientWidth; fillAll(); } }).observe(pages);
  // As in Find, Enter opens the best one.
  explore.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing || !explore.value.trim()) return;
    event.preventDefault();
    if ($("explore-none").hidden) { const card = pages.querySelector(".oly-page:not([hidden]) .oly-abilities>:not(.oly-away)"); (card?.matches(".ability") ? card : card?.firstElementChild)?.click(); } else findAll();
  });
  /** What Explore has no page for may still stand in a chat, or among the things she only answers. */
  function findAll() { search.value = explore.value; openFind(true); render(); }
  $("explore-all").addEventListener("click", findAll);
  explore.addEventListener("input", filterCards);
  const settings = document.getElementById("page-settings"), parts = [...settings.querySelectorAll(":scope>:is(.oly-settings,.oly-part)")];
  for (const back of settings.querySelectorAll(".oly-back")) back.addEventListener("click", () => {
    const from = settings.dataset.part === "models" ? "nav-model" : "nav-permissions";
    open("settings"); document.getElementById(from).focus({ preventScroll: true });
  });

  // Written only when it is another value: these stand on containers of the whole screen and are asked for with each word she
  // writes, and a browser works out its styles again even for a value that was there already.
  let told = "", titled = "";
  const mark = (node, name, value) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };
  const hide = (node, away) => { if (node.hidden !== away) node.hidden = away; };

  /** Give the middle to what should have it now. */
  function show() {
    const next = scene.open ? "scene" : group ? "group" : voice ? "voice" : filled && talkShown ? "chat" : "home";
    const tab = over || group || "chat", before = view;
    mark(root, "data-group", group);
    for (const [id, node] of tabs) if (id === tab) mark(node, "aria-current", "page"); else if (node.hasAttribute("aria-current")) node.removeAttribute("aria-current");
    hide(pages, next !== "group");
    if (next === "group" && paged !== group) filterCards();
    paged = next === "group" ? group : "";
    hide(talk, next !== "chat");
    hide($("talk-open"), !(filled && next === "home"));
    mark(root, "data-talk", talk.hidden ? "closed" : "open");
    mark(root, "data-fresh", String(!filled));
    mark(root, "data-view", view = next);
    if (before !== next) { arrange(); if (next === "chat") host.talkOpened?.(); }
  }

  // Close up, or her whole figure: `goddessFrame` in statue.mjs says where she
  // stands in both. The owner chose the close-up (2026-12-26, from pictures);
  // the round button under her changes it, and the app keeps that choice.
  let closePortrait = host.closeUp?.() ?? true, lensPosition = Number(closePortrait);
  let speech = advanceSpeech(null, null, 0);
  const standing = u => goddessFrame(her.clientWidth, her.clientHeight, u, closePortrait);
  /** The free sky above her head, when there is enough of it for the orb. */
  function aboveHer(u) {
    const { width, tall, waist } = standing(u), free = waist - tall * .485, across = Math.min(width * .74, free * .62, u * 24);
    if (simple || root.clientWidth <= 820 || across < u * 6) return false;
    // In the middle of that sky, and in a tall window no further from her than it is in a usual one.
    Object.assign(goal, { x: her.offsetLeft - middle.offsetLeft + width / 2, y: her.offsetTop - middle.offsetTop + Math.max(free * .47, free - across * 1.45), across });
    return true;
  }
  function seated(where) {
    root.dataset.orb = where;
    touch.hidden = where === "seat";
    if (!touch.hidden) touch.style.cssText = `width:${goal.across}px;height:${goal.across}px;left:${goal.x}px;top:${goal.y}px`;
  }

  /** Work out where the orb and the ring go. Runs when something changed size, never per frame. */
  function arrange() {
    const width = stage.clientWidth, height = stage.clientHeight, u = parseFloat(getComputedStyle(root).getPropertyValue("--a-u")) || 16;
    if (view === "home" || view === "voice") {
      if (!width || !height) return;
      const phone = root.clientWidth <= 820 || simple && height > width * 1.2;
      let home = placeHome({ width, height, u, phone, below: view === "home" ? greeting.offsetHeight + (phone ? u * 2.6 : 0) : u * 9 });
      // On a small phone her words and "Show the chat" need more room than that: the orb gives it, or the button lies under the Ask bar.
      const need = phone && view === "voice" ? $("voice").offsetHeight + u * 2.6 : 0; if (need && home.y + home.across * .52 + need > height) home = placeHome({ width, height, u, phone, below: need });
      const across = home.across * (view === "voice" ? 1.04 : 1);
      Object.assign(goal, { x: stage.offsetLeft + home.x, y: stage.offsetTop + home.y, across });
      stage.style.setProperty("--orb-x", home.x + "px");
      stage.style.setProperty("--orb-end", home.y + across / 2 + "px");
      seated("home");
      stage.dataset.ring = String(view === "home" && home.ring.length > 0);
      if (view === "home") home.ring.forEach(({ x, y }, i) => {
        const { id } = ORB_GROUPS[i], orb = orbs.get(id), wire = wires.get(id);
        if (!orb) return;
        orb.style.left = x + "px"; orb.style.top = y + "px";
        const far = Math.hypot(x - home.x, y - home.y), from = across / 2 + u * 1.3, to = far - u * 3.1;
        const at = reach => [home.x + (x - home.x) / far * reach, home.y + (y - home.y) / far * reach].map(value => value.toFixed(1));
        const [x1, y1] = at(from), [x2, y2] = at(to);
        for (const [name, value] of Object.entries({ x1, y1, x2, y2 })) wire.setAttribute(name, value);
        wire.style.setProperty("--long", (to - from).toFixed(1) + "px");
      });
      if (view === "home") minor.forEach(({ from, button, node, line }, i) => {
        const at = home.small[i], a = home.ring[from], shown = Boolean(at) && !button.hidden && !button.disabled;
        node.hidden = !shown;
        line.style.display = shown ? "" : "none";
        if (!shown) return;
        node.style.left = at.x + "px"; node.style.top = at.y + "px";
        // It leaves room for each star's rays, and for the name under the upper one.
        const far = Math.hypot(at.x - a.x, at.y - a.y), away = [(at.x - a.x) / far, (at.y - a.y) / far];
        const start = away[1] > .2 ? u * 4 : u * 2.6, end = far - (away[1] < -.2 ? u * 3.4 : u * 1.7);
        for (const [name, value] of Object.entries({ x1: a.x + away[0] * start, y1: a.y + away[1] * start, x2: a.x + away[0] * end, y2: a.y + away[1] * end })) line.setAttribute(name, value.toFixed(1));
        line.style.setProperty("--long", (end - start).toFixed(1) + "px");
      });
      // Her words stay between the two lower stars, also in a narrow window that has no small stars: there a long line ran under their rays.
      stage.style.setProperty("--under", home.ring.length > 2 ? Math.max(u * 17, 2 * (home.x - home.ring[2].x - u * 4)) + "px" : "100%");
    } else if (aboveHer(u)) {
      // It floats over her head and stays in sight while they talk.
      seated("above");
    } else {
      // It waits in the Ask bar, where the Talk button is.
      seated("seat");
      const box = seat.getBoundingClientRect(), from = middle.getBoundingClientRect();
      Object.assign(goal, { x: box.x - from.x + box.width / 2, y: box.y - from.y + box.height / 2, across: Math.min(box.width, box.height) * .84 });
      // Already there: when a button appears beside it, it steps aside at once and never lies on it.
      if (Math.abs(spot.y - goal.y) < goal.across * .5 && Math.abs(spot.across - goal.across) < goal.across * .3) land();
    }
    if (!running() || !spot.across) { land(); draw(); } else arrive();
  }

  for (const id of ["all", ...OLYMPUS_TYPE_IDS]) {
    const button = action("", () => { type = id; ticket++; render(); }, "oly-filter"), count = make("small");
    button.dataset.type = id;
    button.append(make("span", "", id === "all" ? "Everything" : OLYMPUS_TYPES[id].plural), count);
    filters.set(id, { button, count });
    $("filters").append(button);
  }

  // ── Data ────────────────────────────────────────────────────
  // FIND-RESTS-1: while Find is closed, what there is to find is gathered once, a moment after the last
  // change, and its list is only built when it opens. With years of notes in her every question did both, and so did the start.
  let waits = 0, old = false;
  function refresh(now = false) {
    clearTimeout(waits); waits = 0;
    if (panel.hidden && !now) { waits = setTimeout(refresh, key ? 400 : 3000, true); return; }
    const sources = host.sources();
    const found = olympusEntities({ ...sources, files: picked });
    const next = JSON.stringify([found.entities.map(({ id, name, detail }) => [id, name, detail]), found.withheld, found.disabled]);
    if (next === key) return;
    // Something she has just written down gets a pulse of light from her.
    const known = key && new Set(live.entities.map(entity => entity.id));
    live = found; key = next;
    if (panel.hidden) old = true; else render();
    if (!known) return;
    const made = live.entities.filter(entity => entity.type === "memory" && !known.has(entity.id));
    if (made.length < 3) for (const { id } of made) { glow.set(groupOf(id) ?? "", performance.now() + 1400); host.tone("keep"); }
  }

  function render() {
    old = false;
    const query = search.value.trim(), all = findThings(live.entities, query, host);
    let chats = 0;
    // Without a search the list begins with the chats used last; the rest of them stand under Chats.
    found = type !== "all" ? all.filter(({ entity }) => entity.type === type) : query ? all : all.filter(({ entity }) => entity.type !== "session" || ++chats <= CHATS_FIRST);
    shown = found.map(({ entity }) => entity);
    if (selected && !shown.some(entity => entity.id === selected)) clearSelection();
    // Rebuild only when the visible set changes, so focus survives a refresh.
    const asks = query.length > 1 && type === "all" ? query : "";
    const signature = JSON.stringify([asks, ...found.map(({ entity: { id, name, detail }, said }) => [id, name, detail, said])]);
    if (signature !== built) {
      const focused = document.activeElement?.dataset?.entity;
      built = signature;
      build(asks, found.findIndex(({ entity }) => entity.id === focused) >= AT_ONCE);
      if (focused) rows.get(focused)?.focus({ preventScroll: true });
    }
    // A number is worth reading only when it says how much was found.
    const matches = all.map(({ entity }) => entity);
    for (const { type: id, count } of [{ type: "all", count: matches.length }, ...olympusCounts(matches)]) {
      const { button, count: label } = filters.get(id);
      label.textContent = query ? String(count) : "";
      button.setAttribute("aria-pressed", String(type === id));
      button.hidden = !count && id !== "all" && type !== id;
    }
    $("count").textContent = `${shown.length} ${shown.length === 1 ? "item" : "items"}`;
    panel.dataset.kind = type;
    panel.toggleAttribute("data-idle", !query);
    renderEmpty();
    renderWithheld();
    syncSelection();
    sync();
  }

  // FIND-3D-1: a tool shows its own picture, as its card does (release/abilities/pack.py), and everything else its sign on a small plate.
  const pictured = new Set(ORB_GROUPS.flatMap(({ abilities }) => abilities));
  /** `name`: of a tool's button, of a setting's picture, or of a sign. `file`: a file's name, whose ending says what it is. */
  function thumbOf(target, name, file) {
    const look = make("span", "oly-look"); look.setAttribute("aria-hidden", "true");
    if (name === "her") { look.classList.add("oly-hers"); return look; }
    if (pictured.has(target)) look.append(Object.assign(make("img", ""), { alt: "", loading: "lazy", decoding: "async", width: 168, height: 105, src: `./assets/abilities/small/${target.slice(4)}.webp` }));
    else if (file) look.append(fileThing(document, file));
    else if (name?.startsWith("url(")) { const sign = make("i", name.includes("/signs/") ? "oly-sign" : "oly-glyph"); sign.style.setProperty("--icon", name); look.append(sign); }
    else look.append(dressSign(make("i", "oly-glyph"), name || "sessions"));
    return look;
  }

  /** FIND-FIRST-1: with years of notes in her the list has over a thousand rows, and Find stood still for a second on a phone until all were made.
   *  The first fill several screens; the rest follow while nobody is waiting. */
  const AT_ONCE = 90, free = globalThis.requestIdleCallback ? run => requestIdleCallback(run, { timeout: 250 }) : run => setTimeout(run, 16);
  let making = 0;
  function build(asks, whole = false) {
    rows.clear();
    const turn = ++making, rowOf = ({ entity, said }) => {
      const row = make("li"), pick = action("", () => activate(entity.id), "oly-row");
      dress(pick, entity);
      const mark = thumbOf(entity.ref.app?.target, entity.type === "say" ? "her" : entity.ref.setting?.icon ?? (entity.ref.kind === "folder" ? "folders" : olympusMark(entity)), /^(?:file|photo)$/.test(entity.ref.kind) && entity.name), copy = make("span", "oly-copy"), name = make("strong", "", entity.name), line = make("small", "", said ? "" : entity.detail);
      // What the owner wrote or named keeps its own words.
      if (OWN.has(entity.type)) name.translate = false;
      if (entity.type === "session") line.translate = false;
      if (said) line.append(said.before, make("mark", "", said.hit), said.after);
      copy.append(name, line);
      pick.append(mark, copy, make("small", "oly-kind", OLYMPUS_TYPES[entity.type].label));
      rows.set(entity.id, pick);
      row.append(pick);
      return row;
    };
    const lines = found.slice(0, whole ? Infinity : AT_ONCE).map(rowOf), rest = found.slice(lines.length); let last = null;
    if (asks) {
      // Nothing is a dead end: whatever was typed can also go to her.
      const row = make("li"), pick = action("", () => { const problem = host.askFound(asks); if (problem) say(problem); else { search.value = ""; openFind(false, false); render(); } }, "oly-row oly-to-her"), mark = thumbOf("", "her"), copy = make("span", "oly-copy"), words = make("small", "", asks);
      pick.dataset.type = "say"; pick.dataset.entity = ASKS;
      words.translate = false;
      copy.append(make("strong", "", "Ask Athena"), words);
      pick.append(mark, copy);
      rows.set(ASKS, pick);
      row.append(pick);
      if (isQuestion(asks)) lines.unshift(row); else lines.push(last = row);
    }
    list.replaceChildren(...lines);
    const more = () => {
      if (turn !== making) return;
      const some = document.createDocumentFragment(); some.append(...rest.splice(0, AT_ONCE).map(rowOf)); list.insertBefore(some, last);
      if (rest.length) free(more); else syncSelection();
    };
    if (rest.length) free(more);
  }

  function dress(node, entity) {
    node.dataset.entity = entity.id;
    node.dataset.type = entity.type;
    node.style.setProperty("--c", OLYMPUS_TYPES[entity.type].color);
    const mark = olympusMark(entity), icon = entity.ref.setting?.icon;
    if (icon) node.style.setProperty("--icon", icon);
    else if (mark) node.style.setProperty("--icon", `url("./assets/olympus/app-${mark}.svg")`);
    node.setAttribute("aria-label", entity.type === "say" ? `Just ask: ${entity.detail}` : `Open ${OLYMPUS_TYPES[entity.type].label.toLowerCase()}: ${entity.name}. ${entity.detail}`);
    node.setAttribute("aria-pressed", "false");
  }

  function renderEmpty() {
    const box = $("empty");
    box.hidden = shown.length > 0;
    if (shown.length) { box.replaceChildren(); return; }
    const searching = !!search.value.trim();
    // FIND-LOOK-2: a thing stands there, never an empty sheet.
    const thing = make("span", "oly-empty-thing"); thing.setAttribute("aria-hidden", "true"); thing.style.setProperty("--thing", `url("./assets/signs/${searching ? "search" : { file: "files", photo: "photos", session: "chats" }[type] ?? "search"}.webp")`);
    const parts = [thing, make("p", "", searching ? "Nothing matches this search."
      : type === "all" ? "Nothing here yet." : OLYMPUS_TYPES[type].empty)];
    if (searching && type !== "all") parts.push(action("Look in everything", () => { type = "all"; render(); search.focus(); }));
    else if (searching) { /* Her own row below takes it from here. */ }
    else if (type === "file") parts.push(action("Choose files", () => $("file-input").click()));
    else if (type === "photo") parts.push(action("Choose photos", () => $("photo-input").click()));
    else if (type === "session") parts.push(action("Start a chat", host.startConversation));
    box.replaceChildren(...parts);
  }

  function renderWithheld() {
    const { withheld, disabled } = live, notes = [];
    if (withheld) notes.push(`Aegis withheld ${withheld} chosen ${withheld === 1 ? "file" : "files"} that looked like credentials.`);
    if (disabled) notes.push(`${disabled} chosen ${disabled === 1 ? "file is" : "files are"} hidden because reading files is off in Tool permissions.`);
    $("withheld").hidden = !notes.length;
    $("withheld").textContent = notes.join(" ");
  }

  function say(message) {
    clearTimeout(statusTimer);
    status.textContent = message;
    // Over the field she is asked in, never on it. While Find is open that field rests, and Find's own buttons stay free.
    const field = message && document.getElementById("composer")?.getBoundingClientRect();
    if (field?.width) { status.style.left = `${field.left + field.width / 2}px`; status.style.bottom = `${Math.max(0, root.clientHeight - (panel.hidden ? field.top - 10 : field.bottom))}px`; }
    if (message) statusTimer = setTimeout(() => { status.textContent = ""; }, 6000);
  }

  // Aegis appears only when he has really refused something here.
  function raiseBlock(reason) {
    ownRefusal = reason;
    host.playVerdict();
    sync();
  }

  // ── What Athena is doing ────────────────────────────────────
  // FAULT-3D-1: what went wrong has its thing beside it, as every page has.
const FAULT_THINGS = { "Her brain stopped": "signs/stay", "She can't hear you": "signs/wake", "Her voice stopped": "signs/voice", "Not set up yet": "signs/models", "On her way": "signs/models", "Her download is paused": "signs/models" };
const ACTIONS = {
    "dismiss-aegis": ["Dismiss", () => { ownRefusal = ""; host.dismissRefusal(); sync(); host.focusAsk(); }],
    "retry-model": ["Wake her up", () => host.retryModel()],
    "set-up": ["Set up Athena", () => host.retryModel()],
    "see-downloads": ["Show downloads", () => host.retryModel()],
    "carry-on": ["Carry on", () => host.carryOn()],
    diagnostics: ["See what is wrong", host.openDiagnostics],
    "edit-again": ["Edit and ask again", () => { host.dismissError(); host.focusAsk(); }],
    "dismiss-error": ["Dismiss", () => host.dismissError()],
  };

  function renderMood(signals) {
    mood = olympusState({ ...signals, refusal: ownRefusal || signals.refusal });
    brought = signals.model?.missing ? signals.model.arriving?.share ?? 0 : null;
    const request = mood.actions.includes("allow") ? signals.approval : null;
    mark(root, "data-asks", String(Boolean(request)));
    // The tabs and orbs of what she is really using light up while she does.
    const before = working;
    working = [...new Set(signals.working.map(groupOf).filter(Boolean))];
    if (working.some(id => !before.includes(id))) host.tone("reach");
    if (before.length && !working.length && signals.worked) { pulse = 1; host.tone("answer"); }
    lightUp();
    renderVoice(signals);
    const next = JSON.stringify([mood, request?.preview, request?.said]);
    if (next === moodKey) return;
    moodKey = next;
    root.dataset.state = mood.state;
    const guarded = mood.state === "aegis", arrives = mood.light !== undefined, failed = mood.state === "error" || arrives;
    $("presence").textContent = guarded ? "Aegis is on guard" : mood.label;
    const buttons = request
      ? [action("Allow once", () => host.decide(request.request, true)), action("Don't allow", () => host.decide(request.request, false))]
      : mood.actions.map(id => action(...ACTIONS[id]));
    const box = guarded ? $("aegis") : failed ? $("fault") : $("calm");
    for (const other of [$("aegis"), $("fault"), $("calm")]) other.hidden = other !== box || (!mood.detail && !buttons.length);
    // Her greeting says it already, so the home screen has no second line for it and nothing moves.
    $("calm").toggleAttribute("data-greeted", !!mood.greeted);
    // The question itself is the headline of what she asks.
    box.querySelector("h3")?.replaceChildren(request?.preview?.look?.head || request?.preview?.title || mood.label);
    box.querySelector("p").textContent = request?.preview ? request.said ?? "" : mood.detail; // What was asked about the plan is answered on its card.
    const tools = box.querySelector(".oly-actions");
    // Everything being approved is shown in full, exactly as the chat shows it.
    const look = request?.preview?.look, preview = look ? [planLook(document, look)] : request?.preview ? [allowLook(document, request.preview)] : [];
    if (guarded) $("aegis-preview").replaceChildren(...preview);
    // Each percent is a new text, but the button someone is on stays.
    const same = JSON.stringify([mood.actions, !!request]);
    if (request || tools.dataset.same !== same) tools.replaceChildren(...buttons);
    tools.dataset.same = same;
    // A bar for the eye. A screen reader hears that it began, not every percent.
    if (!failed) return;
    box.classList.toggle("arrives", arrives);
    box.style.setProperty("--thing", `url("./assets/${FAULT_THINGS[mood.label] ?? "start/quiet"}.webp")`);
    box.style.setProperty("--share", mood.light ?? 0);
    if (arrives && mood.state === "standby") box.setAttribute("aria-live", "off"); else box.removeAttribute("aria-live");
  }

  /** Light the tabs, orbs and links of the groups she is using. */
  function lightUp() {
    const now = performance.now();
    for (const [id, until] of glow) if (until < now) glow.delete(id);
    for (const nodes of [tabs, orbs, wires]) for (const [id, node] of nodes) mark(node, "data-working", String(working.includes(id) || glow.has(id)));
    if (glow.size) setTimeout(lightUp, 1500);
  }

  /** While they talk aloud the orb has the middle, until he asks for the words. */
  function renderVoice({ voiceIn }) {
    const on = Boolean(voiceIn && voiceIn !== "off");
    if (!on && mood.state !== "speaking" && mood.state !== "thinking") voiceLeft = false;
    const next = !voiceLeft && !["aegis", "error"].includes(mood.state) && (on || voice && ["speaking", "thinking"].includes(mood.state));
    if (next && !voice) group = "";
    if (voice && !next) talkShown = true;
    voice = next;
  }

  // ── Her conversation ────────────────────────────────────────
  function showTalk(open = true) {
    talkShown = open;
    if (open) { group = ""; if (scene.open) scene.hide(); root.dataset.scene = ""; if (voice) { voice = false; voiceLeft = true; } }
    renderTalk();
  }

  /** Put her answer in the middle as a picture, or take it away with null. */
  function showScene(picture, words = "", more = () => {}) {
    if (!picture && !scene.open) return;
    if (picture) {
      renderTalk();
      talkShown = false; group = "";
      sceneMore = more;
      scene.show(picture, words);
      openFind(false, false);
    } else scene.hide();
    root.dataset.scene = picture ? picture.kind : "";
    renderTalk();
  }

  function renderTalk() {
    const { id, title, count, live: writing, quiet } = host.talk();
    filled = count > 0 || writing;
    // Something new in the conversation brings it forward. Hiding it holds
    // until the next message.
    const next = `${id}/${count}/${writing}`;
    if (next !== talking) {
      const [before, seen] = talking.split("/");
      if (filled && talking && (before !== id || writing || count > Number(seen))) {
        // A question whose answer is coming as a picture stays out of the way.
        talkShown = !quiet; group = "";
        if (scene.open) { scene.hide(); root.dataset.scene = ""; }
      } else if (before !== id && talking) group = "";
      talking = next;
    }
    if (titled !== (title || "Conversation")) $("talk-title").textContent = titled = title || "Conversation";
    show();
  }

  // ── Find: selection and opening ─────────────────────────────
  function syncSelection() { for (const [id, node] of rows) node.setAttribute("aria-pressed", String(id === selected)); }

  function clearSelection() {
    selected = null; ticket++;
    card.hidden = true;
    card.replaceChildren();
  }

  function activate(id) {
    const entity = live.entities.find(item => item.id === id);
    if (!entity) return;
    selected = id;
    say("");
    syncSelection();
    void openEntity(entity);
  }

  function showCard(entity, message, ...extra) {
    const head = make("div", "oly-card-head"), dismiss = action("×", () => {
      const back = rows.get(entity.id);
      clearSelection(); syncSelection();
      (back ?? search).focus();
    }, "oly-close-card");
    dismiss.setAttribute("aria-label", "Close this item");
    head.append(make("h3", "", entity.name), dismiss);
    card.replaceChildren(head, make("p", "", message), ...extra);
    card.hidden = false;
    if (panel.hidden) openFind(true);
  }

  async function openEntity(entity, approved = false) {
    const turn = ++ticket;
    const verdict = gateOlympusOpen(entity, { entities: live.entities, permissions: host.permissions(), toolIdFor: host.toolIdFor });
    if (verdict.decision === "deny") {
      showCard(entity, verdict.reason);
      if (verdict.security) raiseBlock(verdict.reason);
      return;
    }
    if (verdict.decision === "ask" && !approved) {
      const allow = action("Allow once", () => void openEntity(entity, true));
      showCard(entity, verdict.reason, allow);
      allow.focus();
      return;
    }
    const { ref } = entity;
    if (ref.kind === "file") { await readFile(entity, turn); return; }
    if (ref.kind === "say") { const problem = host.write(ref.say.ask); if (problem) showCard(entity, problem); else openFind(false, false); return; }
    const refusal = ref.kind === "session" || ref.kind === "app" ? host.blocked(ref) : "";
    if (refusal) { showCard(entity, refusal); return; }
    if (ref.kind !== "photo" && ref.kind !== "tool" && ref.kind !== "folder") openFind(false, false);
    if (ref.kind === "helper") host.openJob(ref.job);
    else if (ref.kind === "session") {
      const said = found.find(hit => hit.entity.id === entity.id)?.said;
      host.openSession(ref.thread); showTalk();
      if (said) host.toMessage(said.at);
    } else if (ref.kind === "app") host.openApp(ref.app);
    else if (ref.kind === "setting") host.openSetting(ref.setting.id);
    else if (ref.kind === "memory") host.openMemory();
    else {
      const problem = ref.kind === "photo" ? host.openPhoto(ref.file, approved) : ref.kind === "folder" ? host.openFolder(ref.folder) : host.openTool(ref.tool);
      if (problem) showCard(entity, problem); else openFind(false, false);
    }
  }

  async function readFile(entity, turn) {
    const { file } = entity.ref;
    const ask = () => action("Ask about this", () => void host.attachDocument(file));
    if (isDocumentPath(file.name)) {
      showCard(entity, "Attach it to your chat and ask anything about it. It stays on your own devices.", ask());
      return;
    }
    try {
      if (file.size > fileBudget) throw new Error("Athena can open UTF-8 text files up to 512 KB. This one is larger.");
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (turn !== ticket) return;
      const text = readUtf8(bytes);
      const show = start => {
        const passage = makeExcerpt(entity.name, text, start);
        const page = make("pre", "", passage.excerpt), tools = make("div", "oly-actions");
        page.tabIndex = 0;
        page.setAttribute("aria-label", `Text of ${entity.name}`);
        tools.append(action("Add to draft", () => {
          try { host.setDraft(addToDraft(host.getDraft(), passage.excerpt)); say("Added to your draft."); }
          catch (error) { say(plainTrouble(error)); }
        }), ask());
        if (passage.last < passage.total) tools.append(action("Next lines", () => {
          try { show(passage.last + 1); } catch (error) { say(plainTrouble(error)); }
        }));
        showCard(entity, `Lines ${passage.first}–${passage.last} of ${passage.total}`, page, tools);
      };
      show(1);
    } catch (error) {
      if (turn !== ticket) return;
      showCard(entity, error instanceof TypeError ? "This is not a UTF-8 text file, so Athena cannot show it."
        : error.name === "NotFoundError" || error.name === "NotReadableError"
          ? "This file was moved or changed. Choose it again to open it." : plainTrouble(error));
    }
  }

  // ── Drawing ─────────────────────────────────────────────────
  /** Put the orb where it is now. Costs next to nothing, so its way can be shown in every frame. */
  function place() {
    const size = spot.across / ORB.share;
    core_.style.width = core_.style.height = size.toFixed(1) + "px";
    core_.style.transform = `translate3d(${(spot.x - size / 2).toFixed(2)}px,${(spot.y - size / 2).toFixed(2)}px,0)`;
    core_.style.opacity = pale > .004 ? (1 - pale * PALE).toFixed(3) : "";
    return size;
  }
  function draw() {
    const { across } = spot;
    if (!across || !root.clientWidth) return;
    if (!running()) { hushed(Infinity); weathered(Infinity); }
    const size = place(), level = look.level + hum * look.voice + glint * .4;
    $("presence").style.setProperty("--level", Math.max(0, Math.min(1, .35 + level)).toFixed(3));
    const graphics = graphicsNow(), coarse = graphics === "light" ? .62 : detail.sharpness;
    // Its light takes the slow measure of a voice. Only the waves inside move with each sound.
    core?.draw({ ...look, size, sharpness: coarse, large: graphics === "ultra", phone: simple, seconds, heat, hand, poke, sound: hum, stir: sound, level });
    // Olympus rests while there are words to read, and on the light setting.
    const awake = view === "home" || view === "voice" || air.some(Boolean);
    moon = night ? placeMoon() : null;
    const there = Boolean(moon) && !night.lost && view === "home" && moon.shown * hour.moon > .3;
    if (moonlit.hidden === there) moonlit.hidden = !there;
    if (there) moonlit.style.cssText = `left:${(moon.x - her.offsetLeft).toFixed(1)}px;top:${(moon.y - her.offsetTop).toFixed(1)}px;width:${(moon.radius * 2.6).toFixed(1)}px`;
    const wake = night ? waking(graphics) : AWAKE;
    if (night && (!painted || (awake || flying()) && graphics !== "light" && (graphics === "ultra" || wake < AWAKE || turn % 2 === 0)))
      painted = night.draw({ width: root.clientWidth, height: root.clientHeight, seconds, level, tint: look.color, look: gaze, sharpness: graphics === "ultra" ? skyPixels(root.clientWidth, root.clientHeight, globalThis.devicePixelRatio) : .66 * coarse, sky: hour, moon, moving: running(), wake, quiet, air,
        // In a window without her column the greeting stands further right, so the temple steps aside for it.
        aside: her.clientWidth ? 0 : .2,
        orb: { x: middle.offsetLeft + spot.x, y: middle.offsetTop + spot.y, across: spot.across } });
    if (scene.flat(!weatherHere())) scene.paint(performance.now());
    // Preserve the full cadence of her lips and blinks when the card can keep up.
    const activeFace = !pace.strained && (lensPosition !== Number(closePortrait) || face.lids > 0 || mood.state === "speaking");
    if (!running() || turn++ % 2 === 0 || activeFace) drawAthena();
  }

  // ── Athena on the right ──────────────────────────────
  const portrait = her.querySelector(".oly-portrait"), painting = portrait.querySelector("img"), marble = $("statue");
  let statue = null, statueAt = -Infinity, form = 0;
  let attending = "", age = 0, focusHeight = 0;
  const lens = $("lens"), address = $("address");
  lens.parentElement.hidden = simple;
  lens.setAttribute("aria-pressed", String(closePortrait));
  // Controls follow the same voice path as the orb. No microphone starts
  // from hover, changing the camera or receiving keyboard focus.
  lens.addEventListener("click", () => {
    closePortrait = !closePortrait;
    host.keepCloseUp?.(closePortrait);
    if (!running()) lensPosition = Number(closePortrait);
    lens.setAttribute("aria-pressed", String(closePortrait));
    painted = false;
    arrange();
    draw();
  });
  address.addEventListener("click", () => host.touch());
  // Where her head and eyes are, on their way to where they are going.
  const face = headPose({}), owl = owlPose({}), glance = { until: 0, x: 0, y: 0 }, arms = [0, 0];
  let said = "", feels = 0, tone = 0;   // how the words she is saying feel, read again only when they change
  marble.hidden = true;
  painting.hidden = true;
  function drawAthena() {
    const viewScale = lensPosition * lensPosition * (3 - 2 * lensPosition);
    const { width, height, tall, waist, fade, zoom } = goddessFrame(her.clientWidth, her.clientHeight, parseFloat(getComputedStyle(root).getPropertyValue("--a-u")) || 16, viewScale);
    if (simple || !width || !height || !tall) return;
    if (!statue || statue.lost) {
      // Her painting takes her place where the device cannot draw her stars, and fades where she does.
      painting.style.cssText = `width:${tall * STATUE.aspect}px;left:${width / 2}px;top:${waist}px;--from:${fade[0] * 100}%;--to:${fade[1] * 100}%`;
      return;
    }
    const now = performance.now();
    statue.hear(sound * .3, Math.max(0, now - statueAt) / 1000);
    statueAt = now;
    marble.style.cssText = `width:${width}px;height:${height}px`;
    statue.draw({ width, height, tall, middle: { x: width / 2, y: waist }, star: { x: width / 2, y: waist - tall * .235 }, fade, seconds, look, energy: aura,
      form: running() ? form : 1, face, owl, arms, tone, speech, zoom, state: acting(), voice: mood.state === "speaking" ? sound : 0, sharpness: Math.max(.7, detail.sharpness), glowing: detail.sharpness > .7, fine: 1.5,
      pose: statuePose({ seconds, turn: -.06 + face.yaw * .23, lift: 0 }), light: { x: -.7 + .2 * Math.sin(seconds * .21), y: .5 } });
  }
  const formHer = () => createStatue(marble, painting, { stars: 90000 }).then(made => {
    statue = made;
    marble.hidden = !made;
    painting.hidden = Boolean(made);
    draw();
  });
  if (!simple) { rekindle(marble, formHer); void formHer(); }
  // Her painting stands where her stars were, once every layer knows they are gone.
  marble.addEventListener("webglcontextlost", () => setTimeout(() => { marble.hidden = true; painting.hidden = false; drawAthena(); }));

  /** What she is doing, for her face and hands: using a tool shows as itself. */
  const acting = () => mood.state === "thinking" && working.length ? "tool" : mood.state;

  /** She looks at the orb while they talk, at the words while she says them, and at his pointer when it moves. */
  function lookAbout(now, elapsed) {
    const state = acting(), task = working[0], key = state + ":" + (task ?? "");
    if (key !== attending) {
      attending = key;
      age = 0;
      const tab = tabs.get(task);
      const box = tab?.getBoundingClientRect();
      focusHeight = box?.height ? 1 - (2 * box.top + box.height) / innerHeight : 0;
    }
    age += elapsed / 1000;
    const intent = attentionOf(state, age, focusHeight);
    const toward = intent ?? (now < glance.until ? glance : null);
    const next = headPose({ seconds, toward, listening: mood.state === "listening", thinking: mood.state === "thinking", voice: mood.state === "speaking" ? hum : 0 });
    next.pitch += intent?.pitch ?? 0;
    next.roll += intent?.roll ?? 0;
    const share = 1 - Math.exp(-elapsed / (intent ? 195 : 330)), eyes = 1 - Math.exp(-elapsed / 90);   // her eyes arrive first
    for (const way of ["yaw", "pitch", "roll"]) face[way] += (next[way] - face[way]) * share;
    for (const axis of ["x", "y"]) face.gaze[axis] += (next.gaze[axis] - face.gaze[axis]) * eyes;
    face.lids = mood.asleep ? 1 : mood.state === "error" || mood.light !== undefined ? 0 : next.lids;   // asleep, her eyes are closed
    // Her owl turns its head in one go, as owls do. It watches the cranes that fly by (FLOCK-1).
    const crane = night?.leader == null ? null : { x: (night.leader - her.offsetLeft - her.clientWidth * .3) / (root.clientWidth * .22) };
    const eyeing = owlPose({ seconds, toward: now < glance.until ? glance : crane, listening: mood.state === "listening", speaking: mood.state === "speaking", asleep: Boolean(mood.asleep) });
    for (const way of ["yaw", "roll"]) owl[way] += (eyeing[way] - owl[way]) * (1 - Math.exp(-elapsed / 95));
    owl.lids = eyeing.lids;
    const words = host.saying?.() ?? "";
    if (words !== said) { said = words; feels = toneOf(words); }
    tone += ((state === "speaking" ? feels : 0) - tone) * share;
    const lifted = gestureOf({ seconds, voice: mood.state === "speaking" ? sound : 0, state: acting(), toward: toward?.x ?? 0 });
    for (const side of [0, 1]) arms[side] += (lifted[side] - arms[side]) * (1 - Math.exp(-elapsed / 520));
  }

  function running() {
    const { motion } = document.documentElement.dataset;
    return !reduced.matches && !document.hidden && (motion === "running" || simple && motion === "resting");
  }

  /**
   * The orb floats on: it sets off gently and lands gently. Its way has its own clock.
   * Into a chat it takes its time (the owner: "stay visible a little while going into a chat").
   * A page of cards or switches it leaves briskly, as it comes home: there it would hang over what is being read.
   */
  function float(now) {
    const time = Math.min(pace.strained ? 160 : 50, Math.max(0, now - floated)) / 1000, pull = root.dataset.orb === "above" && view === "chat" ? FLOAT : RETURN, left = Math.exp(-pull * time);
    floated = now;
    for (const edge in spot) {
      const away = spot[edge] - goal[edge], push = (speed[edge] + pull * away) * time;
      speed[edge] = (speed[edge] - pull * push) * left; spot[edge] = goal[edge] + (away + push) * left;
    }
    // The way down is the shorter one, so it gives its light up twice as fast.
    const { orb } = root.dataset, crossing = orb === "above" ? overWords(spot, goal) : orb === "seat" ? aboveSeat(spot, goal) : 0;
    pale += (crossing - pale) * (1 - Math.exp(-time / (orb === "seat" ? .08 : .16)));
    if (arriving) arrive();
  }

  // REST-1: between two pictures the whole screen rests. Asking for a picture 60
  // times a second and drawing only half of them kept the phone awake for nothing.
  let nap = 0;
  const dialogs = document.getElementsByTagName("dialog");
  // There are over a hundred windows, so they are asked a few times a second and not at each picture.
  let covers = null, asked = -Infinity;
  const topmost = now => {
    if (now - asked < 100 && !(covers && !covers.open)) return covers;
    asked = now; covers = null;
    for (const each of dialogs) if (each.open) { covers = each; break; }
    return covers;
  };
  // The orb itself fills the middle of its place; the glow around it is nothing behind a darkened screen.
  const hides = one => { const all = one.getBoundingClientRect(), orb = core_.getBoundingClientRect(), x = orb.width / 5, y = orb.height / 5; return orb.top + y >= all.top && orb.bottom - y <= all.bottom && orb.left + x >= all.left && orb.right - x <= all.right; };
  const again = () => { nap = 0; frame = requestAnimationFrame(step); };
  /** The next step comes in `ms`; a short wait is no rest. */
  const rest = ms => { if (ms > 20) { frame = -1; nap = setTimeout(again, ms); } else again(); };
  const wake = () => { asked = -Infinity; if (nap) { clearTimeout(nap); again(); } };
  // A page that covered her is gone: she moves again at once.
  document.addEventListener("close", wake, true);

  function step(now) {
    frame = 0;
    if (!running()) return;
    const { fps: usual, busy } = host.pace(core?.card);
    // After a while with nobody there and nothing going on, half the pictures do.
    if (busy || mood.state !== "standby" || working.length) stirred = now;
    const covered = topmost(now), alone = now - stirred > (simple ? ALONE_PHONE : ALONE);
    if (alone !== (root.dataset.alone === "true")) root.dataset.alone = String(alone);
    // In the first minute the window is only words under her orb, and the world that wakes is what there is to see (WELCOME-1).
    const fps = covered && covered.dataset.scene !== "on" || alone ? Math.min(usual, IDLE_FPS) : usual;
    // A full-screen view needs the graphics chip; this screen waits under it.
    const under = Boolean(covered?.matches(".pulse,.world"));
    if (under !== (root.dataset.covered === "true")) root.dataset.covered = String(under);
    // On a phone her orb is all that moves, and most windows hide it whole.
    if (under || simple && covered && covered.dataset.scene !== "on" && !flying() && hides(covered)) { floated = last = now; rest(COVERED); return; }
    // Between two pictures the orb still goes its way. Held to the few pictures
    // of a busy PC it flew into a chat in jerks (seen on the PC, 2026-12-23).
    if (!pace.due(now, fps, busy)) { if (flying()) { float(now); place(); } else floated = now; again(); return; }
    if (pace.strained) root.dataset.strained = "true";
    if (!(busy && pace.strained)) detail.frame(now - last, fps);
    const passed = Math.min(160, now - last), elapsed = pace.strained ? passed : Math.min(50, passed);
    last = now;
    hushed(elapsed); weathered(elapsed);
    look = blendLook(look, lookOf(offered ? { state: offered } : mood), 1 - Math.exp(-elapsed / SETTLE));
    // A sound is met quickly and let go slowly, like a real meter.
    const playback = !simple && mood.state === "speaking" ? host.speechFrame?.() : null;
    const heard = look.voice ? (playback?.voice ?? host.soundLevel()) : 0;
    if (!simple) {
      speech = advanceSpeech(speech, playback, passed);
      lensPosition = closePortrait ? Math.min(1, lensPosition + passed / 620) : Math.max(0, lensPosition - passed / 620);
    }
    sound += (heard - sound) * (1 - Math.exp(-elapsed / (heard > sound ? 40 : 160)));
    pulse *= Math.exp(-elapsed / 320);
    // The orb's light swells over a phrase and never with each syllable or word: on the PC it flickered with her voice.
    // Eased twice, so nothing of a syllable is left in it.
    murmur += (sound - murmur) * (1 - Math.exp(-elapsed / (sound > murmur ? SWELL : EBB)));
    hum += (murmur - hum) * (1 - Math.exp(-elapsed / (murmur > hum ? SWELL : EBB)));
    glint += (pulse - glint) * (1 - Math.exp(-elapsed / EBB));
    aura += (look.level * .6 + sound * look.voice * .2 - aura) * (1 - Math.exp(-elapsed / AURA));
    float(now);
    if (statue && !form) host.tone("awaken");
    if (statue) form = Math.min(1, form + passed / GATHER);   // a slow PC forms her just as soon
    heat += elapsed / 1000 * look.churn;
    if (hourNow && hour !== hourNow) hour = Math.abs(hour.moon - hourNow.moon) + Math.abs(hour.stars - hourNow.stars) + Math.abs(hour.low[0] - hourNow.low[0]) + Math.abs((hour.aurora ?? 0) - hourNow.aurora) + Math.abs((hour.river ?? 0) - hourNow.river) < .002 ? hourNow : easeSky(hour, hourNow, 1 - Math.exp(-elapsed / HOURS));
    seconds += elapsed / 1000 * (1 + look.swirl * .8 - look.fault * .85);
    if (!simple) lookAbout(now, elapsed);
    for (const [i, want] of [near?.x ?? hand[0], near?.y ?? hand[1], near?.much ?? 0].entries()) hand[i] += (want - hand[i]) * (1 - Math.exp(-elapsed / (i < 2 ? 130 : near ? 260 : 620)));
    if (poke[2] >= 0) poke[2] = poke[2] > 2.6 ? -1 : poke[2] + elapsed / 1000;
    for (const axis of ["x", "y"]) gaze[axis] += (aim[axis] - gaze[axis]) * (1 - Math.exp(-elapsed / 420));
    draw();
    // A picture asked for inside a screen refresh still belongs to that refresh, so the rest ends just at the next due one.
    rest(flying() || !(fps > 0) ? 0 : 1000 / fps - 1);
  }

  /**
   * The Talk screen under the orb: what she does and how to answer her, then
   * what she heard the owner ask, then her own words as she says them.
   */
  function renderTalking(hint) {
    const here = view === "voice", aloud = here && mood.state === "speaking", put = (node, words, own = false) => { if (node.textContent !== words) { node.translate = !own; node.textContent = words; } };
    const listens = mood.state === "listening", asked = here && !listens ? host.asked?.() ?? "" : "";
    mark($("voice"), "data-now", mood.state);
    put($("voice-does"), here ? mood.label : "");
    put($("voice-heard"), !here ? "" : listens ? mood.detail : asked ? host.quoted?.(asked) ?? `“${asked}”` : "", !listens);
    talkWords.follow(aloud);
    if (!aloud) put($("voice-words"), !here ? "" : listens ? hint : mood.detail);
  }

  function sync() {
    // Her light while she is brought here, and her sleep, are seen on the orb as well.
    const drawn = () => `${mood.state}${mood.light}${!!mood.asleep}${working}`, before = drawn();
    renderMood(host.signals());
    renderTalk();
    const on = running(), does = host.touchLabel();
    mark(root, "data-live", String(on));
    if (on && !simple) dawn.seen(view === "home" && stage.dataset.ring === "true");
    const label = does || "Write to Athena";
    const instruction = label.replace(/^Tap the orb to /, "") || label;
    // In another language these stand translated, so what was said last is remembered and not read back.
    if (label !== told) {
      told = label;
      touch.setAttribute("aria-label", label);
      address.title = instruction[0].toUpperCase() + instruction.slice(1);
      address.setAttribute("aria-label", address.title);
    }
    mark(address, "data-action", !does ? "write" : instruction.startsWith("send") ? "send" : /^(stop|end)/.test(instruction) ? "stop" : "talk");
    if (touch.dataset.does !== does) touch.dataset.does = does;
    renderTalking(does);
    if (on && !frame) { last = floated = performance.now(); again(); }
    const settling = !on && Boolean(frame);
    if (settling) {
      clearTimeout(nap);
      cancelAnimationFrame(frame);
      frame = nap = 0;
    }
    // Held still, the orb changes state at once instead of easing.
    if (!on) {
      land();
      if (settling || before !== drawn()) {
        // Avoid freezing a half blink or a vowel across a pause.
        face.lids = mood.asleep ? 1 : 0;
        lensPosition = Number(closePortrait);
        speech = advanceSpeech(null, null, 0);
        look = lookOf(mood);
        sound = pulse = murmur = hum = glint = 0;
        aura = look.level * .6;
        draw();
      }
    }
  }

  /** How far her wait has come, 0 to 1, or null when nothing reports it. */
  function progress(share) {
    core_.style.setProperty("--share", share ?? 0);
    core_.dataset.share = String(share !== null);
  }
  /** One piece of her answer arrived. */
  /** Something is held out to her: she listens up until it is given or taken away. */
  /** The orb looks as in another state for a while: ready to listen when a microphone is offered, or the one a tour names. */
  function expect(on) { offered = on === true ? "listening" : on || ""; if (!frame && !running()) { look = lookOf(offered ? { state: offered } : mood); aura = look.level * .6; draw(); } }
  function beat() { if (frame) pulse = Math.min(1, pulse + .3); }

  for (const name of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(name, () => { stirred = performance.now(); }, { passive: true });
  // A finger is there only while it touches, a mouse as long as it is in the window.
  root.addEventListener("pointermove", event => feel(event), { passive: true });
  root.addEventListener("pointerdown", event => feel(event, true), { passive: true });
  for (const name of ["pointerup", "pointercancel"]) addEventListener(name, event => { if (event.pointerType !== "mouse") near = null; }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { near = null; });
  if (!simple) root.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    lookAt(event.clientX, event.clientY, 2500);
    aim.x = event.clientX / innerWidth * 2 - 1; aim.y = event.clientY / innerHeight * 2 - 1;
  });
  // Keyboard navigation deserves the same glance as a pointer.
  if (!simple) root.addEventListener("focusin", event => {
    const node = event.target.closest(".oly-tab,.oly-orb,.ability");
    if (!node || !node.matches(":focus-visible") || !running()) return;
    const box = node.getBoundingClientRect();
    if (box.width && box.height) lookAt(box.left + box.width / 2, box.top + box.height / 2, 1900);
  });
  /** She looks at a point on the screen for a while, as at the pointer. */
  function lookAt(x, y, milliseconds = 6000) {
    const box = her.getBoundingClientRect(), reach = share => Math.max(-1, Math.min(1, share));
    glance.x = reach((x - box.x - box.width / 2) / (innerWidth * .5));
    glance.y = reach((box.y + box.height * .5 - y) / (innerHeight * .6));
    glance.until = performance.now() + milliseconds;
  }
  touch.addEventListener("click", () => host.touch());
  $("voice-close").addEventListener("click", () => { showTalk(); host.focusAsk(); });

  // One idea at a time under the greeting, to show what she can do.
  const ideas = Object.entries(TRY).filter(([id]) => { const node = document.getElementById(id); return node && !node.hidden; });
  let idea = Math.floor(Math.random() * ideas.length);
  const tryIt = $("try");
  tryIt.addEventListener("click", () => host.ask(tryIt.textContent));
  function suggest() {
    tryIt.hidden = !ideas.length;
    // The very first day starts with the way around.
    if (host.fresh?.()) { tryIt.hidden = false; tryIt.textContent = "Show me around"; return; }
    if (!ideas.length || tryIt.matches(":hover,:focus-visible") || tryIt.textContent && view !== "home") return;
    idea = (idea + 7) % ideas.length;
    tryIt.textContent = ideas[idea][1];
  }
  suggest();
  setInterval(() => { if (running()) suggest(); }, SUGGEST);

  /** Escape: put away one thing, nearest first. */
  function dismiss() {
    if (selected && !panel.hidden && !card.hidden) { const back = rows.get(selected); clearSelection(); syncSelection(); back?.focus({ preventScroll: true }); }
    else if (!panel.hidden) openFind(false);
    else if (scene.open) showScene(null);
    else if (group) { group = ""; show(); host.focusAsk(); }
    else if (voice) showTalk();
    else if (!talk.hidden) { showTalk(false); host.focusAsk(); }
  }

  // ── Find: everything, as a list ─────────────────────────────
  function openFind(open, focus = true) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    if (open) { if (waits) refresh(true); if (old) render(); }
    $("veil").hidden = !open; root.dataset.find = String(open);
    if (!open) clearSelection();
    for (const button of [find, $("find-top")]) button.setAttribute("aria-expanded", String(open));
    if (open) {
      // A view beside the tabs would stand in front of it.
      closeViews();
      host.closeMenu(); search.select();
    }
    if (focus) (open ? search : find.offsetParent ? find : $("find-top")).focus({ preventScroll: true });
  }
  for (const button of [find, $("find-top")]) button.addEventListener("click", () => openFind(panel.hidden));
  $("veil").addEventListener("click", () => openFind(false));
  $("panel-close").addEventListener("click", () => openFind(false));
  document.addEventListener("keydown", event => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "k" || document.querySelector("dialog:modal")) return;
    event.preventDefault();
    openFind(panel.hidden);
  });
  // Arrow keys walk from the search to the list and back.
  panel.addEventListener("keydown", event => {
    // Enter in the search takes the first line, which is the best match.
    if (event.key === "Enter" && event.target === search && !event.isComposing) { event.preventDefault(); if (search.value.trim()) list.querySelector(".oly-row")?.click(); return; }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const all = [...list.querySelectorAll(".oly-row")], at = all.indexOf(document.activeElement);
    if (at < 0 && document.activeElement !== search) return;
    event.preventDefault();
    (all[at + (event.key === "ArrowDown" ? 1 : -1)] ?? search).focus();
  });

  const choose = kind => $(kind + "-input").click();

  function pick(event) {
    const all = [...event.target.files];
    event.target.value = "";
    take(all, event.target === $("photo-input") ? "photo" : "file");
  }
  /** Files the owner chose or dropped join the list under Find. */
  function take(all, kind = "file") {
    const nameOf = file => file.webkitRelativePath || file.name;
    const added = all.slice(0, FOLDER_FILES), names = new Set(added.map(nameOf));
    if (!added.length) return;
    const before = live.withheld;
    // Choosing a file again replaces its old handle, so a moved file recovers.
    picked = [...picked.filter(file => !names.has(nameOf(file))), ...added];
    key = "";
    type = kind;
    search.value = "";
    refresh();
    openFind(true);
    say(all.length > added.length ? `The first ${added.length} of ${all.length} files are shown. Choose a smaller folder to see the rest.`
      : "Your choices stay on this device and clear when the app closes.");
    if (live.withheld > before) raiseBlock("Aegis withheld a chosen file because its name looks like a credential. It was not opened.");
  }

  $("add-files").addEventListener("click", () => choose("file"));
  $("add-photos").addEventListener("click", () => choose("photo"));
  for (const kind of ["file", "folder", "photo"]) $(kind + "-input").addEventListener("change", pick);
  // To the top first: afterwards the new list would have to be laid out for it at every letter.
  search.addEventListener("input", () => { ticket++; list.scrollTop = 0; render(); });
  // Her name always leads back to the orb.
  const home = () => { closeViews(); group = ""; if (scene.open) showScene(null); showTalk(false); };
  $("home").addEventListener("click", () => { host.closeMenu(); home(); host.focusAsk(); });
  $("talk-open").addEventListener("click", () => { showTalk(); host.focusAsk(); });
  // The + menu closes once something in it is chosen, or on a press elsewhere.
  const more = $("more");
  // The list stands over the Ask bar, however tall that is, and never leaves the window.
  more.querySelector("summary").addEventListener("click", () => { more.querySelector(".oly-more-list").style.maxHeight = `${Math.max(160, Math.round(more.closest("form").getBoundingClientRect().top - 28))}px`; });
  document.addEventListener("click", event => {
    if (more.open && !event.target.closest(".oly-more > summary")) more.open = false;
  });
  more.addEventListener("keydown", event => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && more.open) {
      const all = [...more.querySelectorAll("button")].filter(button => button.checkVisibility() && !button.disabled), at = all.indexOf(document.activeElement);
      event.preventDefault(); all[at < 0 ? step > 0 ? 0 : all.length - 1 : (at + step + all.length) % all.length]?.focus();
    }
    if (event.key !== "Escape" || !more.open) return;
    event.preventDefault();
    more.open = false;
    more.querySelector("summary").focus();
  });
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  const shape = { width: 0, height: 0 };
  const fit = new ResizeObserver(() => {
    arrange();
    // A new window size is a new screen: the orb is in its place at once.
    if (shape.width !== root.clientWidth || shape.height !== root.clientHeight) { shape.width = root.clientWidth; shape.height = root.clientHeight; painted = false; land(); }
    draw();
  });
  // The Ask box gives way when a button appears beside it, and the orb's seat moves with that.
  for (const box of [root, stage, consoleBox, her, greeting, seat, document.getElementById("prompt")]) fit.observe(box);

  refresh();
  sync();
  /** A full-screen view opened beside the tabs, or closed: the menu marks where it belongs. */
  function showView(id) {
    const card = id && document.querySelector(`.ability[aria-controls="${id}"]`);
    over = card ? groupOf(`app:${card.id}`) ?? "" : ""; show();
  }
  return { refresh, sync, beat, progress, showTalk, showScene, showView, dismiss, choose, open, home, lookAt, suggest, take, expect,
    /** Another sky was chosen (SKIES-1). */
    changeSky: () => skyAgain(), get hasSky() { return simple || Boolean(night) && !night.lost; } };
}
