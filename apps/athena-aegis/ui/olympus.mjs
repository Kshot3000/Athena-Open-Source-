// OLYMPUS-APP-1: the constellation, Athena's only screen (owner, 2026-12-22:
// "This should be her only viewing mode"). The owner's real entities float as
// glass orbs around Athena and her core; the Find panel lists the same
// entities and the two always show the same selection (PR #59 behaviour).
//
// This file only draws and routes clicks. What exists and what may open is
// decided in olympus-entities.mjs; what opening does belongs to the host.

import { OLYMPUS_MAX_ORBS, OLYMPUS_TYPES, OLYMPUS_TYPE_IDS, filterOlympus, gateOlympusOpen,
  olympusCounts, olympusEntities, frontYaw, olympusLinks, olympusMark, olympusOrbits, projectOrbit } from "./olympus-entities.mjs";
import { createCosmos, createReach } from "./cosmos.mjs";
import { createWorlds, worldOf } from "./worlds.mjs";
import { createCore, createSky } from "./olympus-sky.mjs";
import { EARTH, createEarth } from "./earth-orb.mjs";
import { CORE_LOOKS, blendLook, olympusState } from "./olympus-state.mjs";
import { STATUE, createStatue, gestureOf, headPose, statuePlace, statuePose } from "./statue.mjs";
import { toneOf } from "./athena-head.mjs";
import { createScene } from "./answer-scene.mjs";
import { createFlight } from "./flight.mjs";
import { createTrails } from "./light-trails.mjs";
import { createDetail, createPace, IDLE_FPS } from "./pace.mjs";
import { rekindle } from "./kindle.mjs";
import { addToDraft, fileBudget, makeExcerpt, readUtf8 } from "./document-source.mjs";
import { isDocumentPath } from "./document-text.mjs";

const SPIN = .00009;          // radians per millisecond
const DRAG_THRESHOLD = 5;     // pixels before a press becomes a turn
const BLOOM = 1500;           // milliseconds for orbs to open out from the core
const GATHER = 3600;          // milliseconds for her stars to come together and form her
const GLIDE = 420;            // milliseconds the camera takes to turn
const ALONE = 120000;         // milliseconds without a move before she is drawn half as often
const ALONE_PHONE = 15000;    // the same on a phone, whose battery it is
const SETTLE = 260;           // milliseconds for the core to ease into a new state
const FOLDER_FILES = 400;     // files taken from one chosen folder
const MIN_FIELD = 240;        // the orbits never squeeze below this height
const NAMES = Object.freeze({ wide: 14, narrow: 5 });   // names shown at rest; pointing shows any
export const HORIZON = .62;          // the same as in olympus.css
const HOME = Object.freeze({ yaw: 0, pitch: .5 });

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

export function createOlympus(root, host) {
  const $ = id => root.querySelector("#oly-" + id);
  const stage = $("stage"), nodes = $("nodes"), list = $("matches");
  const search = $("search"), zoom = $("zoom"), pause = $("pause"), card = $("card"), status = $("status");
  const narrow = matchMedia("(max-width: 820px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let live = { entities: [], withheld: 0, disabled: 0 };
  let picked = [], shown = [], type = "all", selected = null, key = "", built = "";
  let paused = false, view = { ...HOME }, frame = 0, last = 0, stirred = performance.now(), drag = null, turned = false;
  let ticket = 0, statusTimer = 0;
  const places = new Map(), orbs = new Map(), rows = new Map(), filters = new Map();
  let wakes = [], orbits = [], seats = new Map(), links = [], time = 0, seconds = 0, aimed = null;
  // PHONE-ORB-1: a phone shows one orb, planet Earth, over a still picture of
  // Olympus, and nothing else (owner, 2026-12-23). What the other orbs open is
  // reached by asking, in Find and in the menu.
  const simple = host.platform === "android";
  root.dataset.simple = String(simple);
  const sky = simple ? null : createSky($("sky"), $("near")), makeCore = () => (simple ? createEarth : createCore)($("core").querySelector("canvas"));
  // The galaxy behind it all and the little worlds the orbs are (cosmos.mjs, worlds.mjs).
  const makeCosmos = () => createCosmos($("cosmos"));
  let core = makeCore(), cosmos = simple ? null : makeCosmos(), planets = simple ? null : createWorlds();
  const natures = new Map(), reached = createReach();
  /** Say which layers stand, once each is ready or has given up. */
  function layers() {
    $("core").dataset.still = String(!core || core.lost);
    $("cosmos").hidden = !cosmos || cosmos.lost;
    root.dataset.worlds = String(Boolean(planets) && !planets.lost);
  }
  layers();
  for (const layer of [core, cosmos, planets]) void layer?.ready.then(() => { layers(); if (!frame) draw(); });
  // A layer the graphics chip dropped comes back by itself.
  const settle = made => { layers(); void made?.ready.then(() => { layers(); if (!frame) draw(); }); };
  if (core) rekindle(core.canvas, () => { core.canvas.hidden = false; settle(core = makeCore()); });
  if (cosmos) rekindle(cosmos.canvas, () => settle(cosmos = makeCosmos()));
  const againWorlds = () => { settle(planets = createWorlds()); if (planets) rekindle(planets.canvas, againWorlds); };
  if (planets) rekindle(planets.canvas, againWorlds);
  // The core: the state decided in olympus-state.mjs, eased on screen.
  let mood = olympusState(), moodKey = "", ownRefusal = "", look = CORE_LOOKS.standby;
  let sound = 0, pulse = 0, heat = 0, working = [];
  // Light to whatever she is really using (light-trails.mjs).
  const trails = createTrails();
  // Her answer as a scene (answer-scene.mjs). It has the left of the stage and
  // she stands beside it; the conversation and a scene take turns.
  const scene = createScene($("scene"), $("weather"), { close: () => { showScene(null); host.focusAsk(); }, more: () => sceneMore(), talk: () => { showTalk(); $("talk-close").focus({ preventScroll: true }); } });
  let sceneMore = () => {}, told = 0, ribbon = null;
  // On a phone the orb itself is the button to talk to her.
  const touch = action("", () => host.touch(), "oly-touch");
  touch.append(make("span"));
  if (simple) { stage.setAttribute("aria-label", "Athena"); stage.append(touch); }
  // The conversation panel over the stage: open, tucked away or tall.
  const talk = $("talk"), talkOpen = $("talk-open"), talkSize = $("talk-size");
  let talking = "", talkShown = false, noticed = false;
  const brand = root.querySelector(".oly-brand"), consoleBox = talk.parentElement, side = root.querySelector(".oly-side"), panel = $("panel"), find = $("find");
  // The part of the stage Athena and the orbits have to themselves. It glides
  // when the conversation, the Find panel or a card takes some of the room.
  let field = null, bloom = 0, members = "";
  const portrait = root.querySelector(".oly-portrait"), painting = portrait.querySelector("img"), marble = $("statue");
  let statue = null, statueAt = -Infinity, form = 0;
  // Where her head and eyes are, on their way to where they are going.
  const face = headPose({}), glance = { until: 0 }, arms = [0, 0];
  // How the words she is saying feel, read again only when they change.
  let said = "", feels = 0, tone = 0;
  // Some of her own stars go to what she is using: where, and how many so far.
  const errand = { id: "", share: 0 };
  const pace = createPace(), detail = createDetail(cosmos?.software);
  marble.hidden = true;
  if (simple) for (const node of [portrait, $("sky"), $("near"), $("pause").parentElement, zoom.parentElement]) node.hidden = true;
  // The camera glides to one orb and keeps it in front: the tool she is
  // using, or the item picked from the list. Turning the stage lets go.
  let chase = null;
  const pointer = { x: 0, y: 0 }, sway = { x: 0, y: 0 };   // -1 to 1 across the window

  for (const id of ["all", ...OLYMPUS_TYPE_IDS]) {
    const button = action("", () => { type = id; ticket++; render(); }, "oly-filter");
    button.dataset.type = id;
    if (id !== "all") button.style.setProperty("--c", OLYMPUS_TYPES[id].color);
    const mark = make("i", "oly-glyph"), count = make("small");
    mark.setAttribute("aria-hidden", "true");
    button.append(mark, make("span", "", id === "all" ? "Everything" : OLYMPUS_TYPES[id].plural), count);
    filters.set(id, { button, count });
    $("filters").append(button);
  }

  // ── Data ────────────────────────────────────────────────────
  function refresh() {
    const sources = host.sources();
    const found = olympusEntities({ ...sources, files: picked });
    const next = JSON.stringify([found.entities.map(({ id, name, detail }) => [id, name, detail]), found.withheld, found.disabled]);
    if (next === key) return;
    // Something she has just written down gets a pulse of light from her.
    const known = key && new Set(live.entities.map(entity => entity.id));
    live = found; key = next;
    render();
    if (!known) return;
    const made = live.entities.filter(entity => entity.type === "memory" && !known.has(entity.id));
    if (made.length < 3) for (const { id } of made) { trails.give(id, performance.now()); host.tone("keep"); }
  }

  function render() {
    shown = filterOlympus(live.entities, { type, query: search.value });
    if (selected && !shown.some(entity => entity.id === selected)) clearSelection();
    const drawn = simple ? [] : shown.slice(0, OLYMPUS_MAX_ORBS);
    // Rebuild only when the visible set changes, so focus survives a refresh.
    const signature = JSON.stringify(shown.map(({ id, name, detail }) => [id, name, detail]));
    if (signature !== built) {
      const focused = document.activeElement?.dataset?.entity;
      const inList = list.contains(document.activeElement);
      built = signature;
      build(drawn);
      if (focused) (inList ? rows : orbs).get(focused)?.focus({ preventScroll: true });
    }
    for (const { type: id, count } of [{ type: "all", count: live.entities.length }, ...olympusCounts(live.entities)]) {
      const { button, count: label } = filters.get(id);
      label.textContent = String(count);
      button.setAttribute("aria-pressed", String(type === id));
    }
    $("count").textContent = `${shown.length} ${shown.length === 1 ? "item" : "items"}` +
      (!simple && shown.length > drawn.length ? ` · first ${drawn.length} shown as orbs` : "");
    renderEmpty();
    renderWithheld();
    syncSelection();
    draw();
    sync();
  }

  function build(drawn) {
    // A different set of orbs opens out from the core; one more or less does not.
    const ids = drawn.map(entity => entity.id), known = new Set(members.split("\n"));
    if (ids.filter(id => !known.has(id)).length > ids.length / 2 || known.size > ids.length * 2) bloom = Math.min(bloom, members ? .35 : 0);
    members = ids.join("\n");
    orbs.clear(); rows.clear(); natures.clear();
    for (const entity of drawn) natures.set(entity.id, { id: entity.id, color: OLYMPUS_TYPES[entity.type].color, ...worldOf(entity.type, olympusMark(entity), entity.id) });
    nodes.replaceChildren(...drawn.map(entity => {
      const orb = action("", () => { if (!turned) activate(entity.id, orb); }, "oly-orb");
      dress(orb, entity);
      const name = make("span", "oly-name", entity.name), glass = make("span", "oly-glass");
      glass.append(make("i", "oly-glyph"));
      name.setAttribute("aria-hidden", "true");
      glass.setAttribute("aria-hidden", "true");
      orb.append(glass, name);
      orb.tabIndex = orbs.size ? -1 : 0;
      orbs.set(entity.id, orb);
      return orb;
    }));
    list.replaceChildren(...shown.map(entity => {
      const row = make("li"), pick = action("", () => activate(entity.id, pick), "oly-row");
      dress(pick, entity);
      const mark = make("i", "oly-glyph"), copy = make("span", "oly-copy");
      mark.setAttribute("aria-hidden", "true");
      copy.append(make("strong", "", entity.name), make("small", "", `${OLYMPUS_TYPES[entity.type].label} · ${entity.detail}`));
      pick.append(mark, copy);
      rows.set(entity.id, pick);
      row.append(pick);
      return row;
    }));
    ({ orbits, seats } = olympusOrbits(drawn));
    links = olympusLinks(drawn);
    aimed = null;
    // Where the orbs sit on each ring: every one draws a wake of light behind it.
    wakes = orbits.map(() => []);
    for (const { orbit, phase } of seats.values()) wakes[orbit].push(phase);
  }

  function dress(node, entity) {
    node.dataset.entity = entity.id;
    node.dataset.type = entity.type;
    node.style.setProperty("--c", OLYMPUS_TYPES[entity.type].color);
    const mark = olympusMark(entity);
    if (mark) node.style.setProperty("--icon", `url("./assets/olympus/app-${mark}.svg")`);
    node.setAttribute("aria-label", `Open ${OLYMPUS_TYPES[entity.type].label.toLowerCase()}: ${entity.name}. ${entity.detail}`);
    node.setAttribute("aria-pressed", "false");
  }

  function renderEmpty() {
    const box = $("empty");
    box.hidden = shown.length > 0;
    if (shown.length) { box.replaceChildren(); return; }
    const searching = !!search.value.trim();
    const parts = [make("p", "", searching ? "Nothing matches this search."
      : type === "all" ? "Nothing here yet." : OLYMPUS_TYPES[type].empty)];
    if (searching) parts.push(action("Clear search", () => { search.value = ""; render(); search.focus(); }));
    else if (type === "file") parts.push(action("Choose files", () => $("file-input").click()));
    else if (type === "photo") parts.push(action("Choose photos", () => $("photo-input").click()));
    else if (type === "session") parts.push(action("Start a conversation", host.startConversation));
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
    if (message) statusTimer = setTimeout(() => { status.textContent = ""; }, 6000);
  }

  // Aegis appears only when he has really refused something here.
  function raiseBlock(reason) {
    ownRefusal = reason;
    host.playVerdict();
    sync();
  }

  // ── What Athena is doing ────────────────────────────────────
  const ACTIONS = {
    "dismiss-aegis": ["Dismiss", () => { ownRefusal = ""; host.dismissRefusal(); sync(); $("title").focus({ preventScroll: true }); }],
    "retry-model": ["Load her model", () => host.retryModel()],
    "set-up": ["Set up Athena", () => host.retryModel()],
    diagnostics: ["Open diagnostics", host.openDiagnostics],
    "edit-again": ["Edit and ask again", () => { host.dismissError(); host.focusAsk(); }],
    "dismiss-error": ["Dismiss", () => host.dismissError()],
  };

  function renderMood(signals) {
    mood = olympusState({ ...signals, refusal: ownRefusal || signals.refusal });
    const request = mood.actions.includes("allow") ? signals.approval : null;
    root.dataset.asks = String(Boolean(request));
    const before = working;
    working = signals.working.filter(id => simple ? live.entities.some(entity => entity.id === id) : orbs.has(id));
    if (working.some(id => !before.includes(id))) host.tone("reach");
    trails.work(working, performance.now(), signals.worked);
    for (const [id, orb] of orbs) orb.dataset.working = String(working.includes(id));
    const next = JSON.stringify([mood, request?.preview]);
    if (next === moodKey) return;
    moodKey = next;
    root.dataset.state = mood.state;
    const guarded = mood.state === "aegis", failed = mood.state === "error";
    $("presence").textContent = guarded ? "Aegis is on guard" : mood.label;
    const buttons = request
      ? [action("Allow once", () => host.decide(request.request, true)), action("Don't allow", () => host.decide(request.request, false))]
      : mood.actions.map(id => action(...ACTIONS[id]));
    const box = guarded ? $("aegis") : failed ? $("fault") : $("calm");
    for (const other of [$("aegis"), $("fault"), $("calm")]) other.hidden = other !== box || (!mood.detail && !buttons.length);
    box.querySelector("h3")?.replaceChildren(mood.label);
    box.querySelector("p").textContent = mood.detail;
    const tools = box.querySelector(".oly-actions");
    // Everything being approved is shown in full, exactly as the chat shows it.
    const preview = request?.preview ? [make("strong", "", request.preview.title), make("pre", "", request.preview.body)] : [];
    if (preview.length) preview[1].tabIndex = 0;
    if (guarded) $("aegis-preview").replaceChildren(...preview);
    tools.replaceChildren(...buttons);
  }

  // ── Her conversation ────────────────────────────────────────
  function showTalk(open = true) {
    talkShown = open;
    if (open && scene.open) showScene(null);
    renderTalk();
  }

  /** Put her answer in the space beside her, or take it away with null. */
  function showScene(view, words = "", more = () => {}) {
    if (!view && !scene.open) return;
    if (view) {
      renderTalk();
      talkShown = false;
      sceneMore = more;
      told = 0;
      scene.show(view, words);
      if (!panel.hidden) openFind(false);
    } else scene.hide();
    root.dataset.scene = view ? view.kind : "";
    renderTalk();
    draw();
  }

  function renderTalk() {
    const { id, title, count, live: writing, quiet } = host.talk();
    const filled = count > 0 || writing;
    // Something new in the conversation brings it forward. Hiding it holds
    // until the next message.
    const next = `${id}/${count}/${writing}`;
    if (next !== talking) {
      const [before, seen] = talking.split("/");
      if (filled && talking && (before !== id || writing || count > Number(seen))) {
        // A question whose answer is coming as a scene stays out of the way.
        talkShown = !quiet;
        if (scene.open) showScene(null);
      }
      talking = next;
    }
    // A phone has room for one of them: a refusal or a fault takes the
    // conversation's place until he opens it again. Approvals are asked in it.
    const notice = narrow.matches && root.dataset.asks !== "true" && !($("aegis").hidden && $("fault").hidden);
    if (notice && !noticed) talkShown = false;
    noticed = notice;
    const from = consoleBox.getBoundingClientRect(), wasOpen = !talk.hidden;
    talk.hidden = !filled || !talkShown;
    talkOpen.hidden = !filled || talkShown || scene.open;
    root.dataset.talk = talk.hidden ? "closed" : talkSize.getAttribute("aria-pressed") === "true" ? "tall" : "open";
    root.dataset.fresh = String(!filled);
    $("talk-title").textContent = title || "Conversation";
    // The Ask bar slides over to the conversation and back, never jumps.
    if (wasOpen === talk.hidden && !narrow.matches && running()) {
      const to = consoleBox.getBoundingClientRect(), shift = from.x + from.width / 2 - to.x - to.width / 2;
      if (shift) consoleBox.animate([{ transform: `translateX(${shift}px)` }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
  }

  // ── Selection and opening ───────────────────────────────────
  function syncSelection() {
    for (const group of [orbs, rows])
      for (const [id, node] of group) node.setAttribute("aria-pressed", String(id === selected));
  }

  function clearSelection() {
    selected = null; ticket++;
    card.hidden = true;
    card.replaceChildren();
  }

  function activate(id, from) {
    const entity = live.entities.find(item => item.id === id);
    if (!entity) return;
    selected = id;
    chase = from === rows.get(id) ? id : null;
    say("");
    if (orbs.has(id)) for (const [other, orb] of orbs) orb.tabIndex = other === id ? 0 : -1;
    syncSelection();
    draw();
    void openEntity(entity, from);
  }

  function showCard(entity, message, ...extra) {
    const head = make("div", "oly-card-head"), dismiss = action("×", () => {
      const focus = (panel.hidden ? orbs : rows).get(entity.id);
      clearSelection(); syncSelection(); draw();
      (focus ?? find).focus();
    }, "oly-close-card");
    dismiss.setAttribute("aria-label", "Close this item");
    head.append(make("small", "", OLYMPUS_TYPES[entity.type].label), dismiss);
    card.replaceChildren(head, make("h3", "", entity.name), make("p", "", message), ...extra);
    card.hidden = false;
  }

  async function openEntity(entity, from, approved = false) {
    const turn = ++ticket;
    const verdict = gateOlympusOpen(entity, { entities: live.entities, permissions: host.permissions(), toolIdFor: host.toolIdFor });
    if (verdict.decision === "deny") {
      showCard(entity, verdict.reason);
      if (verdict.security) raiseBlock(verdict.reason);
      return;
    }
    if (verdict.decision === "ask" && !approved) {
      const allow = action("Allow once", () => void openEntity(entity, from, true));
      showCard(entity, verdict.reason, allow);
      allow.focus();
      return;
    }
    const { ref } = entity;
    if (ref.kind === "file") { await readFile(entity, turn); return; }
    if (ref.kind === "helper") { clearSelection(); syncSelection(); draw(); host.openJob(ref.job); return; }
    if (ref.kind === "session" || ref.kind === "app") {
      const refusal = host.blocked(ref);
      if (refusal) { showCard(entity, refusal); return; }
      if (ref.kind === "session") { $("card").hidden = true; host.openSession(ref.thread); showTalk(); } else host.openApp(ref.app);
      return;
    }
    const refusal = ref.kind === "photo" ? host.openPhoto(ref.file, approved)
      : ref.kind === "memory" ? host.openMemory()
      : ref.kind === "folder" ? host.openFolder(ref.folder) : host.openTool(ref.tool);
    showCard(entity, refusal || entity.detail, action("Open again", () => void openEntity(entity, from)));
  }

  async function readFile(entity, turn) {
    const { file } = entity.ref;
    const ask = () => action("Ask about this", () => void host.attachDocument(file));
    if (isDocumentPath(file.name)) {
      showCard(entity, "Attach it to your conversation and ask anything about it. It stays on this device.", ask());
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
          catch (error) { say(error.message); }
        }), ask());
        if (passage.last < passage.total) tools.append(action("Next lines", () => {
          try { show(passage.last + 1); } catch (error) { say(error.message); }
        }));
        showCard(entity, `Lines ${passage.first}–${passage.last} of ${passage.total}`, page, tools);
      };
      show(1);
    } catch (error) {
      if (turn !== ticket) return;
      showCard(entity, error instanceof TypeError ? "This is not a UTF-8 text file, so Athena cannot show it."
        : error.name === "NotFoundError" || error.name === "NotReadableError"
          ? "This file was moved or changed. Choose it again to open it." : error.message);
    }
  }

  // ── Drawing ─────────────────────────────────────────────────
  /** The free part of the stage right now, in stage pixels. */
  function openField() {
    const width = stage.clientWidth, height = stage.clientHeight, shown = node => node.getClientRects().length > 0;
    const consoleTop = consoleBox.offsetTop, talkUp = !talk.hidden;
    if (narrow.matches) {
      const top = brand.offsetTop + brand.offsetHeight;
      const free = Math.max(MIN_FIELD, consoleTop - top);
      return { x: 0, y: top, width, height: scene.open ? Math.max(170, free * .38) : free };
    }
    const left = Math.max(0, ...[panel, talkUp && consoleBox].filter(box => box && shown(box)).map(box => box.offsetLeft + box.offsetWidth));
    const right = [...side.children].some(shown) ? side.offsetLeft : width;
    if (scene.open) { const from = Math.max(left, $("scene").offsetLeft + $("scene").offsetWidth); return { x: from, y: 0, width: Math.max(MIN_FIELD, right - from), height: Math.max(MIN_FIELD, consoleTop) }; }
    return { x: left, y: 0, width: Math.max(MIN_FIELD, right - left), height: Math.max(MIN_FIELD, talkUp ? height : consoleTop) };
  }

  // Nearest names win, and only a few at a time, so the screen stays calm. A
  // name waits when it would cover another name, Athena's face or the core,
  // hide behind a nearer orb or run off the field.
  function placeNames(spots, taken) {
    let left = narrow.matches ? NAMES.narrow : NAMES.wide;
    for (const { orb, x, y, depth, half, size } of spots.sort((a, b) => b.depth - a.depth)) {
      const top = y + (orb.dataset.low === "true" ? -26 - 34 * size : 36);
      const clear = left > 0 && depth > .3 && x > field.x + half && x < field.x + field.width - half &&
        taken.every(box => Math.abs(box.x - x) > box.half + half || Math.abs(box.top - top) > box.tall);
      orb.dataset.named = String(clear);
      taken.push({ x, top: y - 10, half: 26 * size, tall: 36 * size });
      if (clear) { left--; taken.push({ x, top, half, tall: 22 }); }
    }
  }

  function draw() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    // Held still, everything is drawn where it ends up. (`frame` is empty while
    // a step is drawing, so it cannot answer this.)
    const moving = running();
    if (!field || !moving) field = openField();
    if (!moving) told = scene.open ? 1 : 0;
    // Her stars let go of a line where it was, and return.
    if (scene.open || told < .01) ribbon = scene.ribbon(stage);
    scene.paint(performance.now());
    if (simple) { drawEarth(moving); return; }
    const { x: left, y: above, width, height } = field;
    const opened = 1 - (1 - (moving ? bloom : 1)) ** 3;
    const zoomed = Number(zoom.value) / 100;
    // Orbs shrink with the field, so a small one never crowds them.
    const fit = Math.max(.62, Math.min(1, Math.min(width, height) / 600));
    // A tall narrow field gets steeper orbits so they use its height.
    const tall = height > width * 1.05;
    // The orbits circle the core she holds, a little below the middle.
    const middle = { x: left + width / 2, y: above + height * (tall ? .57 : .61) };
    const reach = tall ? width * .47 : Math.min(width * .42, height * .62);
    // A low, wide field spreads the orbits sideways to keep orbs apart.
    const stretch = tall ? 1 : Math.max(1, Math.min(1.7, width * .42 / reach));
    const camera = { yaw: view.yaw - sway.x * .06, pitch: view.pitch + sway.y * .025, time, stretch, roll: tall ? .8 : 0,
      radius: opened * reach * zoomed };
    const names = [], worlds = [];
    places.clear();
    for (const [id, orb] of orbs) {
      const seat = seats.get(id), place = projectOrbit(orbits[seat.orbit], seat.phase, camera);
      const x = Math.max(left + 30, Math.min(left + width - 30, middle.x + place.x));
      const y = Math.max(above + 30, Math.min(above + height - 38, middle.y + place.y));
      places.set(id, { x, y, behind: place.depth < .5 });
      orb.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%)`;
      // Athena stands at layer 49 and the core at 50: orbs pass behind and in front.
      orb.style.zIndex = String(Math.round(place.depth * 100));
      orb.style.setProperty("--size", (place.scale * fit).toFixed(3));
      orb.style.setProperty("--near", place.depth.toFixed(3));
      orb.style.opacity = opened < 1 ? opened.toFixed(2) : "";
      orb.dataset.far = String(place.depth < .3);
      // Names flip above the orb near the bottom edge so they stay readable.
      orb.dataset.low = String(y > above + height - 80);
      const lit = id === aimed || id === selected || working.includes(id), behind = !lit && place.depth < .5;
      worlds.push({ ...natures.get(id), index: worlds.length, x, y, lit, behind, depth: lit ? 2 : place.depth, front: place.depth > .5,
        wide: 50 * place.scale * fit * (lit ? 1.16 : 1), alpha: opened * (lit ? 1 : (.5 + .5 * place.depth) * (scene.open ? .3 : 1)) });
      names.push({ orb, x, y, depth: place.depth, size: fit, half: Math.min(110, orb.textContent.length * 4.2 + 6) });
    }
    const heart = Math.min(width, height) * .12, stand = statuePlace({ x: left, y: above, width, height, zoom: zoomed });
    placeNames(names, [{ x: middle.x, top: middle.y - 10, half: heart, tall: heart + 10 },
      { x: middle.x, top: stand.top + stand.tall * .11, half: stand.tall * .06, tall: stand.tall * .1 }]);
    // While a tool runs, the core reaches for that tool's own orb.
    const focus = aimed ?? working[0] ?? selected;
    let light;
    if (moving) {
      const seen = trails.look(performance.now());
      light = seen.trails;
      if (seen.arrived) answered();
    } else light = trails.still();
    if (focus && !light.some(trail => trail.id === focus)) light = [...light, { id: focus, light: .6 }];
    if (planets && !planets.lost) planets.paint(worlds, { heart: middle, seconds, all: !moving, slow: detail.sharpness < .7 });
    else root.dataset.worlds = "false";
    cosmos?.draw({ width: stage.clientWidth, height: stage.clientHeight, x: middle.x, y: middle.y, reach: Math.max(width * .46, height * .62) * (.7 + .3 * zoomed), camera: { ...camera, yaw: view.yaw - sway.x * .10 },
      seconds, color: look.color, level: look.level + pulse * .4, heard: reached.heard, wake: moving ? .35 + .65 * form : 1, calm: 1 - .45 * told, sharpness: detail.sharpness, still: !moving });
    sky.draw({
      worlds, lay: planets && !planets.lost ? planets.lay : null, starry: !cosmos || cosmos.lost,
      width: stage.clientWidth, height: stage.clientHeight, x: middle.x, y: middle.y, camera, seconds, orbits, sharpness: detail.sharpness,
      litOrbit: seats.get(focus)?.orbit,
      links: links.map(([from, to]) => ({ a: places.get(from), b: places.get(to), color: OLYMPUS_TYPES[orbs.get(from).dataset.type].color })),
      quick: detail.sharpness < .7, wakes,
      beams: light.filter(({ id }) => places.has(id)).map(trail => ({ ...trail, ...places.get(trail.id), color: OLYMPUS_TYPES[orbs.get(trail.id).dataset.type].color })),
    });
    const size = Math.min(width, height) * (tall ? .5 : .42);
    $("core").style.width = $("core").style.height = size.toFixed(0) + "px";
    $("core").style.left = middle.x + "px";
    $("core").style.top = middle.y + "px";
    const level = look.level + sound * look.voice + pulse * .4;
    $("presence").style.setProperty("--level", Math.max(0, Math.min(1, .35 + level)).toFixed(3));
    core?.draw({ ...look, size, sharpness: detail.sharpness, seconds, heat, sound, level });
    if (working[0]) errand.id = working[0];
    if (!moving) errand.share = working[0] ? 1 : 0;
    const goal = errand.share > .01 ? places.get(errand.id) : null;
    drawAthena(stand, middle, level, goal && { ...goal, share: errand.share });
  }

  /** An answer that reaches her lifts her light. */
  function answered() { pulse = 1; host.tone("answer"); }

  /** The phone's whole picture: planet Earth in the free part of the screen. */
  function drawEarth(moving) {
    if (moving && trails.look(performance.now()).arrived) answered();
    const { x, y, width, height } = field, opened = moving ? 1 - (1 - form) ** 3 : 1;
    // The canvas also holds its light, which may run past the free part.
    // It hangs over the temple, whose roof is HORIZON down the screen.
    const above = Math.min(height, stage.clientHeight * HORIZON - y + 34), room = above > 150 ? above : height;
    const size = Math.round(Math.min(width * 1.2, room / EARTH.share * .94, 640)), core_ = $("core").style, left = x + width / 2, top = y + room / 2;
    core_.width = core_.height = size + "px";
    core_.left = left + "px";
    core_.top = top + "px";
    core_.opacity = opened < 1 ? opened.toFixed(2) : "";
    const reach = Math.round(size * EARTH.share);
    touch.style.cssText = `width:${reach}px;height:${reach}px;left:${left}px;top:${top}px`;
    const level = look.level + sound * look.voice + pulse * .4;
    $("presence").style.setProperty("--level", Math.max(0, Math.min(1, .35 + level)).toFixed(3));
    core?.draw({ ...look, size, sharpness: detail.sharpness, seconds, heat, sound, level });
  }

  function drawAthena({ tall, middle, fade }, star, level, goal) {
    const height = stage.clientHeight, whole = running() ? form : 1;
    // Her canvas is only as wide as she is, until her stars cross the screen.
    const roaming = goal || whole < 1 || told > .001, width = roaming ? stage.clientWidth : Math.min(stage.clientWidth, Math.ceil(tall * .92 / 64) * 64);
    const left = roaming ? 0 : middle.x - width / 2;
    if (!statue || statue.lost) {
      // The painting itself, in the same place.
      if (!marble.hidden) { marble.hidden = true; painting.hidden = false; }
      painting.style.cssText = `width:${tall * STATUE.aspect}px;left:${middle.x}px;top:${middle.y}px;--fade:${fade[0] * 100}%;--gone:${fade[1] * 100}%`;
      return;
    }
    const now = performance.now();
    statue.hear(sound, Math.max(0, now - statueAt) / 1000);
    statueAt = now;
    marble.style.cssText = `width:${width}px;height:${height}px;left:${left}px`;
    const inside = ({ x, y }) => ({ x: x - left, y });
    statue.draw({ width, height, tall, middle: inside(middle), star: inside(star), fade, seconds, look, energy: level, form: whole, face, arms, tone, state: acting(), voice: mood.state === "speaking" ? sound : 0, errand: goal && { ...goal, ...inside(goal) },
      ribbon: ribbon && told > .001 ? { ...ribbon, ...inside(ribbon), share: told } : null, sharpness: Math.max(.7, detail.sharpness), glowing: detail.sharpness > .7, fine: cosmos?.strong && detail.sharpness === 1 ? 1.5 : 1,
      pose: statuePose({ seconds, turn: sway.x * .2 + Math.sin(view.yaw) * .22, lift: sway.y * .05 + (view.pitch - HOME.pitch) * .12 }),
      // The key light drifts, and follows the pointer.
      light: { x: -.62 + .3 * Math.sin(seconds * .21) + sway.x * .9, y: .55 - sway.y * .5 } });
  }

  // Nothing stands in for her while her stars load: they are what forms her.
  // The painting takes her place only where the device cannot draw them.
  painting.hidden = true;
  const formHer = () => createStatue(marble, painting, cosmos?.strong ? { stars: 150000 } : {}).then(made => {
    statue = made;
    marble.hidden = !made;
    painting.hidden = Boolean(made);
    draw();
  });
  if (!simple) { rekindle(marble, formHer); void formHer(); }

  /** What she is doing, for her face and hands: using a tool shows as itself. */
  const acting = () => mood.state === "thinking" && working.length ? "tool" : mood.state;

  /** She looks at what she is using, at the orb he points to, or his pointer when it moves. */
  function lookAbout(now, elapsed) {
    const id = working[0] ?? aimed, place = id && places.get(id), reach = share => Math.max(-1, Math.min(1, share));
    const toward = place ? { x: reach((place.x - field.x - field.width / 2) / (field.width * .4)), y: reach((field.y + field.height * .2 - place.y) / (field.height * .7)) }
      : now < glance.until ? { x: pointer.x, y: reach(-pointer.y - .4) } : null;
    const next = headPose({ seconds, toward, listening: mood.state === "listening", thinking: mood.state === "thinking" });
    const share = 1 - Math.exp(-elapsed / 330), eyes = 1 - Math.exp(-elapsed / 90);   // her eyes arrive first
    for (const turn of ["yaw", "pitch", "roll"]) face[turn] += (next[turn] - face[turn]) * share;
    for (const axis of ["x", "y"]) face.gaze[axis] += (next.gaze[axis] - face.gaze[axis]) * eyes;
    face.lids = mood.state === "error" ? 0 : next.lids;
    const words = host.saying?.() ?? "";
    if (words !== said) { said = words; feels = toneOf(words); }
    tone += (feels - tone) * share;
    const lifted = gestureOf({ seconds, voice: mood.state === "speaking" ? sound : 0, state: acting(), toward: toward?.x ?? 0 });
    for (const side of [0, 1]) arms[side] += (lifted[side] - arms[side]) * (1 - Math.exp(-elapsed / 520));
  }

  const running = () => {
    const { motion } = document.documentElement.dataset;
    return !paused && !reduced.matches && !document.hidden && (motion === "running" || simple && motion === "resting");
  };
  // Full-screen views are places in her sky: opening one flies into its orb.
  const views = [...document.querySelectorAll("dialog:is(.pulse,.world)")];
  const flight = createFlight({ stage, views, around: [root.querySelector(".oly-header"), consoleBox, side, $("scene")], moving: () => !simple && running() && !pace.strained,
    place: id => { const orb = orbs.get(id), seat = orb && orb.style.transform.match(/translate3d\(([\d.-]+)px, ?([\d.-]+)px/); return seat ? { x: +seat[1], y: +seat[2] } : { x: field.x + field.width / 2, y: field.y + field.height * .6 }; },
    // A phone, and a PC that cannot keep up, open views at once.
    depart: closing => host.tone(closing ? "land" : "fly") });
  const resting = () => drag || stage.matches(":hover, [data-hand]") || stage.querySelector(":focus-visible");

  function step(now) {
    frame = 0;
    if (!running()) return;
    const { fps: usual, busy } = host.pace();
    // Behind an open panel half the frames look the same and leave the chip free.
    // The same after a while with nobody there and nothing going on.
    if (busy || mood.state !== "standby" || working.length || told > .001) stirred = now;
    const fps = document.querySelector("dialog[open]") || now - stirred > (simple ? ALONE_PHONE : ALONE) ? Math.min(usual, IDLE_FPS) : usual;
    if (!pace.due(now, fps, busy)) { frame = requestAnimationFrame(step); return; }
    if (pace.strained) root.dataset.strained = "true";
    if (!(busy && pace.strained)) detail.frame(now - last, fps);
    const passed = Math.min(160, now - last), elapsed = pace.strained ? passed : Math.min(50, passed);
    last = now;
    // A full-screen view needs the graphics chip; the orbits wait under it.
    if (flight.active || views.some(view => view.open)) { frame = requestAnimationFrame(step); return; }
    look = blendLook(look, CORE_LOOKS[mood.state], 1 - Math.exp(-elapsed / SETTLE));
    // A sound is met quickly and let go slowly, like a real meter.
    const heard = look.voice ? host.soundLevel() : 0;
    sound += (heard - sound) * (1 - Math.exp(-elapsed / (heard > sound ? 40 : 160)));
    pulse *= Math.exp(-elapsed / 320);
    reached.hear(sound, elapsed / 1000);
    const room = openField();
    for (const edge in room) field[edge] += (room[edge] - field[edge]) * (1 - Math.exp(-elapsed / SETTLE));
    bloom = Math.min(1, bloom + elapsed / BLOOM);
    const awake = simple || statue;
    if (awake && !form) host.tone("awaken");
    if (awake) form = Math.min(1, form + passed / GATHER);   // a slow PC forms her just as soon
    told = scene.open ? Math.min(1, told + elapsed / 1800) : told * Math.exp(-elapsed / 260);
    errand.share += ((working[0] ? 1 : 0) - errand.share) * (1 - Math.exp(-elapsed / GLIDE));
    heat += elapsed / 1000 * look.churn;
    seconds += elapsed / 1000 * (1 + look.swirl * .8 - look.fault * .85);
    if (!resting()) time += elapsed * SPIN;
    const seat = seats.get(working[0] ?? (chase === selected ? chase : null));
    if (seat && !drag) {
      const turn = frontYaw(orbits[seat.orbit], seat.phase, time) - view.yaw;
      view.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-elapsed / GLIDE));
    }
    // Depth follows the pointer a little, and holds still for a click.
    if (!aimed && !drag) for (const axis of ["x", "y"]) sway[axis] += (pointer[axis] - sway[axis]) * (1 - Math.exp(-elapsed / GLIDE));
    lookAbout(now, elapsed);
    draw();
    frame = requestAnimationFrame(step);
  }

  function sync() {
    const before = mood.state + working;
    renderMood(host.signals());
    renderTalk();
    const on = running();
    root.dataset.live = String(on);
    if (simple) {
      const does = host.touchLabel();
      if (touch.textContent !== does) { touch.firstChild.textContent = does; touch.setAttribute("aria-label", does || "Write to Athena"); }
    }
    if (on && !frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    if (!on && frame) { cancelAnimationFrame(frame); frame = 0; }
    // Held still, the core changes state at once instead of easing.
    if (!on && before !== mood.state + working) { look = CORE_LOOKS[mood.state]; sound = pulse = 0; draw(); }
  }

  /** How far her wait has come, 0 to 1, or null when nothing reports it. */
  function progress(share) {
    $("core").style.setProperty("--share", share ?? 0);
    $("core").dataset.share = String(share !== null);
  }
  /** One piece of her answer arrived. */
  function beat() { if (frame) pulse = Math.min(1, pulse + .3); }

  stage.addEventListener("pointerdown", event => {
    if (event.button || simple) return;
    turned = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, ...view };
  });
  stage.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!turned && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!turned) stage.setPointerCapture(event.pointerId);
    chase = null;
    turned = true;
    view = { yaw: drag.yaw - dx * .006, pitch: Math.max(.12, Math.min(1.3, drag.pitch + dy * .006)) };
    draw();
  });
  for (const name of ["pointerup", "pointercancel"]) stage.addEventListener(name, event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    // The click that ends a turn is delivered after pointerup.
    if (turned) setTimeout(() => { turned = false; });
  });
  for (const name of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(name, () => { stirred = performance.now(); }, { passive: true });
  root.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse") return;
    pointer.x = event.clientX / innerWidth * 2 - 1;
    pointer.y = event.clientY / innerHeight * 2 - 1;
    glance.until = performance.now() + 2500;
  });
  stage.addEventListener("wheel", event => {
    event.preventDefault();
    if (simple) return;
    zoom.value = String(Number(zoom.value) - Math.sign(event.deltaY) * 5);
    draw();
  }, { passive: false });
  // Pointing at or focusing an orb lights its orbit and the core reaches for it.
  const aim = event => {
    const id = event.target.closest?.("[data-entity]")?.dataset.entity ?? null;
    if (id === aimed || drag) return;
    aimed = id && orbs.has(id) ? id : null;
    draw();
  };
  for (const area of [nodes, list]) {
    area.addEventListener("pointerover", aim);
    area.addEventListener("focusin", aim);
    for (const name of ["pointerleave", "focusout"]) area.addEventListener(name, () => { aimed = null; draw(); });
  }
  nodes.addEventListener("keydown", event => {
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!move && event.key !== "Home" && event.key !== "End") return;
    const all = [...orbs.values()], at = all.indexOf(event.target);
    if (at < 0) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? all.length - 1 : (at + move + all.length) % all.length;
    all[at].tabIndex = -1;
    all[next].tabIndex = 0;
    all[next].focus();
  });

  /** Escape: put away one thing, nearest first. */
  function dismiss() {
    if (selected) { const from = panel.hidden ? orbs : rows, back = from.get(selected); clearSelection(); syncSelection(); draw(); back?.focus({ preventScroll: true }); }
    else if (!panel.hidden) openFind(false);
    else if (scene.open) showScene(null);
    else if (!talk.hidden) showTalk(false);
  }

  // ── Find: everything, as a list ─────────────────────────────
  function openFind(open) {
    panel.hidden = !open;
    root.dataset.find = String(open);
    find.setAttribute("aria-expanded", String(open));
    (open ? search : find).focus({ preventScroll: true });
    draw();
  }
  find.addEventListener("click", () => openFind(panel.hidden));
  $("panel-close").addEventListener("click", () => openFind(false));

  const choose = kind => $(kind + "-input").click();

  function pick(event) {
    const nameOf = file => file.webkitRelativePath || file.name;
    const all = [...event.target.files], added = all.slice(0, FOLDER_FILES), names = new Set(added.map(nameOf));
    event.target.value = "";
    if (!added.length) return;
    const before = live.withheld;
    // Choosing a file again replaces its old handle, so a moved file recovers.
    picked = [...picked.filter(file => !names.has(nameOf(file))), ...added];
    key = "";
    refresh();
    say(all.length > added.length ? `The first ${added.length} of ${all.length} files are shown. Choose a smaller folder to see the rest.`
      : "Your choices stay on this device and clear when the app closes.");
    if (live.withheld > before) raiseBlock("Aegis withheld a chosen file because its name looks like a credential. It was not opened.");
  }

  $("add-files").addEventListener("click", () => choose("file"));
  $("add-photos").addEventListener("click", () => choose("photo"));
  for (const kind of ["file", "folder", "photo"]) $(kind + "-input").addEventListener("change", pick);
  search.addEventListener("input", () => { ticket++; render(); });
  zoom.addEventListener("input", draw);
  pause.addEventListener("click", () => {
    paused = !paused;
    pause.setAttribute("aria-pressed", String(paused));
    pause.textContent = paused ? "Resume orbit" : "Pause orbit";
    sync();
  });
  $("talk-close").addEventListener("click", () => { showTalk(false); talkOpen.focus({ preventScroll: true }); });
  $("talk-new").addEventListener("click", host.startConversation);
  talkOpen.addEventListener("click", () => { showTalk(); $("talk-close").focus({ preventScroll: true }); });
  talkSize.addEventListener("click", () => {
    const tall = talkSize.getAttribute("aria-pressed") !== "true";
    talkSize.setAttribute("aria-pressed", String(tall));
    talkSize.textContent = tall ? "Shrink" : "Expand";
    renderTalk();
  });
  // The + menu closes once something in it is chosen, or on a press elsewhere.
  const more = $("more");
  document.addEventListener("click", event => {
    if (more.open && !event.target.closest(".oly-more > summary")) more.open = false;
  });
  more.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !more.open) return;
    event.preventDefault();
    more.open = false;
    more.querySelector("summary").focus();
  });
  $("reset").addEventListener("click", () => { view = { ...HOME }; chase = null; zoom.value = "100"; draw(); });
  reduced.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion"] });
  const shape = { width: 0, height: 0 };
  const fit = new ResizeObserver(() => {
    root.style.setProperty("--foot", consoleBox.offsetHeight + "px");
    root.style.setProperty("--brand", brand.offsetTop + brand.offsetHeight + "px");
    // Folding a phone open is a new screen: the orb is in its place at once.
    if (simple && (shape.width !== stage.clientWidth || shape.height !== stage.clientHeight)) {
      shape.width = stage.clientWidth; shape.height = stage.clientHeight; field = null;
    }
    draw();
  });
  for (const box of [stage, consoleBox, side, panel, brand, $("scene")]) fit.observe(box);

  refresh();
  sync();
  return { refresh, sync, beat, progress, showTalk, showScene, dismiss, choose };
}
