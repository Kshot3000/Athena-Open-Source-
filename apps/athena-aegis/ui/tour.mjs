// TOUR-1: "Show me around". Athena walks a new owner through the real app, one
// place at a time, so the main screen can stay calm and nothing stays hidden.
//
// Every stop opens the real page and lights up the real thing. A stop whose
// thing is not on this device, or not for this person, is left out.

import { askButton } from "./signs.mjs";

const FORMS = [
  /^(?:(?:hey|hi|hello|ok|okay),? )?(?:athena,? )?(?:so,? )?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:show|walk|guide|take|lead) me (?:a)?(?:round|through)(?: (?:here|athena|(?:the|this|your) (?:app|application|program)))?|(?:give me|take|start|do|repeat|i want|i'd like) (?:a|the) (?:quick |short |little |guided )*tour(?: again)?(?: of (?:athena|(?:the|this|your) (?:app|application|program)))?|(?:i'm|i am) new here|how (?:do|can|should) i use (?:you|athena|(?:the|this|your) (?:app|application|program))|how does (?:athena|(?:the|this|your) (?:app|application|program)) work)(?:,? (?:please|athena|again))*$/i,
  // The same wish in the other five languages of the menus.
  /^(?:athena,? )?(?:enséñame (?:la app|la aplicación|cómo funciona(?: la app| esto)?)|muéstrame (?:la app|la aplicación|cómo funciona(?: la app| esto)?)|führ(?:e)? mich (?:hier )?(?:herum|rum)|zeig(?:e)? mir (?:die app|wie (?:die app|das hier) funktioniert)|(?:fais|faites)-moi (?:visiter|faire le tour)(?: l'application)?|montre[z]?-moi (?:l'application|comment ça marche)|(?:fammi|fammi fare) (?:vedere l'app|un giro)|mostrami (?:l'app|come funziona(?: l'app)?)|(?:me mostr[ea]|mostr[ea]-me) (?:o app|o aplicativo|como funciona(?: o app)?))(?:,? (?:por favor|bitte|s'il (?:te|vous) plaît|per favore))?$/iu,
];
const plain = content => String(content ?? "").replaceAll("’", "'").trim().replace(/\s+/g, " ").replace(/^¡/, "").replace(/[.!?]+$/, "");
/** "Show me around", in the words people use for it; null for anything else. */
export const parseTourRequest = content => { const said = plain(content); return said.length <= 90 && FORMS.some(form => form.test(said)) ? { action: "tour" } : null; };

const STEPS = [
  ["next", /^(?:(?:ok|okay|yes|yeah|great|nice|good|cool),? ?)?(?:next(?: one)?|go on|go ahead|continue|keep going|carry on|weiter|siguiente|suivant|avanti|próximo)(?:,? please)?$|^(?:ok|okay|yes|yeah)$/iu],
  ["back", /^(?:go )?(?:back|previous)(?: one)?$|^(?:zurück|atrás|retour|indietro|voltar)$/iu],
  ["stop", /^(?:(?:stop|end|skip|close|leave|quit|cancel)(?: (?:it|that|the tour|this))?|enough|that's enough|no thanks)$/i],
];
/** "Next", "back" or "stop", said or typed while the tour is on. */
export const tourStep = content => STEPS.find(([, form]) => form.test(plain(content)))?.[0] ?? null;

/**
 * at     where the stop is: "home", a page of the menu, or a full-screen view
 * light  what is lit up (the first of these that is on screen)
 * mark   what gets a gold ring besides: the way there, or the way back
 * needs  cards one of which must be here, else the stop is left out
 * beside where her words stand, first choice first
 * lift   room to leave under her words when they stand inside what is lit
 * phone  her words where nothing can be dropped on the window
 * free   whether presses on the lit thing itself are part of the tour
 */
export const STOPS = Object.freeze([
  { id: "home", at: "home", light: ["#oly-touch"], round: true, beside: ["below", "right"],
    title: "This is home", text: "The orb shows what I am doing. It lights up when I listen, think or speak." },
  { id: "ask", at: "home", light: ["#composer"], beside: ["above"],
    title: "Just ask", text: "Say what you want in your own words, typed or spoken. You can also drop a file or a photo on me and ask about it.",
    phone: "Say what you want in your own words, typed or spoken. You never need to know where something is." },
  { id: "stars", at: "home", light: ["#oly-stage"], seen: "#oly-nodes button", beside: [],
    title: "The stars are shortcuts", text: "Each star opens something I can do. Point at one to see what it is." },
  { id: "explore", at: "explore", light: [".oly-pages"], mark: '.oly-tab[data-group="explore"]', beside: [],
    title: "Everything is in Explore", text: "Write what you would like to do at the top, and the right card comes up. The menu holds the same cards, sorted by subject." },
  { id: "view", at: "solar", needs: ["nav-solar"], roomy: true, free: true, light: ["#solar"], mark: "#solar [data-frame=back]", beside: [], lift: 72,
    title: "Big things to see", text: "This is the solar system as it stands today. Turn it, press a planet and fly there. Back to chat brings you back." },
  { id: "day", at: "day", needs: ["nav-calendar"], light: [".oly-pages"], mark: '.oly-tab[data-group="day"]', beside: [],
    title: "Your day, in one place", text: "Your calendar, reminders and lists are here. Or just tell me: remind me at five to call Sam." },
  { id: "yours", at: "settings", needs: ["nav-permissions"], light: ["#nav-permissions"], mark: '.oly-tab[data-group="settings"]', beside: ["below", "above"],
    title: "You are in charge", text: "I think on this device, not in the cloud. I ask before I change a file. Here you choose what I may do and if chats are kept." },
  { id: "end", at: "home", light: ["#oly-touch"], round: true, beside: ["below", "right"],
    title: "That is all you need", text: "Say “show me around” whenever you want to see it again. Where would you like to start?" },
]);
export const TOUR_ASKS = Object.freeze(["What's going on in the world?", "Help me write a short thank-you note", "Teach me how the tides work"]);
export const TOUR_ASKS_CHILD = Object.freeze(["Tell me a story about a brave little star", "Let's play chess", "Teach me how the tides work"]);

const EDGE = 16, GAP = 18;
/** Where her words stand: on the first side with room for them, else low inside what is lit up. */
export function placeCard(spot, card, room, sides = [], lift = 0) {
  const within = (at, size, whole) => Math.max(EDGE, Math.min(at, whole - size - EDGE));
  const middleX = within(spot.x + spot.width / 2 - card.width / 2, card.width, room.width), middleY = within(spot.y + spot.height / 2 - card.height / 2, card.height, room.height);
  for (const side of sides) {
    if (side === "below" && spot.y + spot.height + GAP + card.height + EDGE <= room.height) return { x: middleX, y: Math.max(EDGE, spot.y + spot.height + GAP), side };
    if (side === "above" && spot.y - GAP - card.height >= EDGE) return { x: middleX, y: Math.min(room.height - EDGE, spot.y - GAP) - card.height, side };
    if (side === "right" && spot.x + spot.width + GAP + card.width + EDGE <= room.width) return { x: Math.max(EDGE, spot.x + spot.width + GAP), y: middleY, side };
    if (side === "left" && spot.x - GAP - card.width >= EDGE) return { x: Math.min(room.width - EDGE, spot.x - GAP) - card.width, y: middleY, side };
  }
  return { x: middleX, y: within(Math.min(spot.y + spot.height, room.height) - card.height - GAP - lift, card.height, room.height), side: "inside" };
}

const PRESSED = "button,a,input,textarea,select,summary,label,[role=switch],[role=button]";

/**
 * @param host.show    opens a place: "home", a page, or the view "solar"
 * @param host.ready   reads the view "solar" ahead, so it is there when its turn comes
 * @param host.roomy   whether a full-screen view stands beside the tabs
 * @param host.speak   says these texts and answers "done", "stopped" or "silent"
 * @param host.orb     gives the orb the look of "listening", "thinking" or "speaking" for a while, "" ends it
 * @param host.look    turns her eyes to a point on the screen
 */
export function createTour(root, host) {
  const $ = name => root.querySelector(`[data-tour=${name}]`), doc = root.ownerDocument, win = doc.defaultView;
  const light = $("light"), mark = $("mark"), card = $("card"), next = $("next"), back = $("back");
  let stops = [], at = -1, turn = 0, taken = false, timers = [];
  const visible = node => { const box = node?.getBoundingClientRect(); return !!box && box.width > 0 && box.height > 0 && node.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const lit = stop => stop.light.map(name => doc.querySelector(name)).find(visible) ?? null;
  const here = stop => (!stop.needs || stop.needs.some(id => { const node = doc.getElementById(id); return node && !node.hidden && !node.disabled; }))
    && (!stop.roomy || host.roomy()) && (!stop.seen || visible(doc.querySelector(stop.seen)));

  /** Light up the thing of this stop, wherever it stands by now. */
  function aim() {
    const stop = stops[at], node = stop && lit(stop);
    if (!node) return;
    const seen = node.getBoundingClientRect(), room = { width: root.clientWidth, height: root.clientHeight };
    // A page runs on behind the message box; its light ends above it.
    const box = { x: seen.x, y: seen.y, width: seen.width, height: node.matches(".oly-pages") ? Math.min(seen.bottom, doc.querySelector("#composer").getBoundingClientRect().top - 8) - seen.y : seen.height };
    const size = Math.min(box.width, box.height), wide = stop.beside.length > 0, margin = wide ? stop.round ? size * .02 : 10 : 0;
    const x = Math.max(0, stop.round ? box.x + (box.width - size) / 2 - margin : box.x - margin), y = Math.max(0, stop.round ? box.y + (box.height - size) / 2 - margin : box.y - margin);
    const width = Math.min(room.width - x, (stop.round ? size : box.width) + margin * 2), height = Math.min(room.height - y, (stop.round ? size : box.height) + margin * 2);
    Object.assign(light.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    light.dataset.shape = stop.round ? "round" : wide ? "card" : stop.free ? "view" : "page";
    const to = placeCard({ x, y, width, height }, { width: card.offsetWidth, height: card.offsetHeight }, room, stop.beside, stop.lift);
    Object.assign(card.style, { left: `${to.x}px`, top: `${to.y}px` });
    const way = stop.mark && doc.querySelector(stop.mark), ring = visible(way) ? way.getBoundingClientRect() : null;
    mark.hidden = !ring || ring.right <= 0;
    if (ring) Object.assign(mark.style, { left: `${ring.x - 3}px`, top: `${ring.y - 3}px`, width: `${ring.width + 6}px`, height: `${ring.height + 6}px` });
    host.look(x + width / 2, y + height / 2);
  }
  function follow() {
    for (const timer of timers) clearTimeout(timer);
    // A page settles and the orb flies home: the light goes with them.
    // Coming from a page it takes her longer than a second, so look on until it rests.
    let last = "", still = 0;
    const look = () => {
      aim();
      const box = stops[at] && lit(stops[at])?.getBoundingClientRect(), now = box ? [box.x, box.y, box.width, box.height].map(Math.round).join() : "";
      still = now === last ? still + 1 : 0; last = now;
      if (still >= 4 || ++looks > 30) clearInterval(looking);
    };
    let looks = 0;
    const looking = setInterval(look, 200);
    timers = [...[0, 120, 400, 900].map(wait => setTimeout(aim, wait)), looking];
  }
  /** ORB-SHOWS-1: where the tour says that the orb lights up as she listens, thinks and speaks, it does, one after the other. */
  let showing = 0;
  function showOrb(on) {
    clearTimeout(showing); const row = $("moods"); row.hidden = !on; host.orb?.("");
    const names = ["", "listening", "thinking", "speaking"], turnTo = i => { host.orb?.(names[i]); [...row.children].forEach((each, k) => { each.dataset.on = String(k === i - 1); }); showing = setTimeout(() => turnTo(i % 3 + 1), i ? 2600 : 900); };
    if (on) turnTo(0);
  }
  async function go(to, { alone = false } = {}) {
    const mine = ++turn, stop = stops[to], last = to === stops.length - 1, text = host.phone && stop.phone || stop.text;
    host.hush();
    at = to;
    const opening = host.show(stop.at);
    if (stop.beside.length) lit(stop)?.scrollIntoView({ block: "center", behavior: "instant" });
    root.dataset.stop = stop.id;
    $("title").textContent = stop.title;
    $("text").textContent = text;
    $("step").textContent = `Step ${to + 1} of ${stops.length}`;
    $("dots").replaceChildren(...stops.map((_, i) => { const dot = doc.createElement("i"); dot.dataset.on = String(i <= to); return dot; }));
    $("asks").hidden = !last;
    next.textContent = last ? "Done" : "Next";
    back.hidden = to === 0;
    $("skip").hidden = to > 0;
    mark.hidden = true; showOrb(stop.id === "home");
    follow();
    // A view takes the keyboard when it opens; the tour takes it back.
    next.focus({ preventScroll: true });
    // The first time, a view is read before it opens. Whoever went on meanwhile is not called back.
    if (opening?.then) void opening.then(() => {
      if (mine === turn) { follow(); next.focus({ preventScroll: true }); }
      else host.show(at < 0 ? "home" : stops[at].at);
    });
    if (!host.aloud()) return;
    const said = await host.speak([stop.title, text]);
    // While she speaks the tour goes on by itself, until someone takes over.
    if (mine === turn && said === "done" && !last && (alone || to === 0)) timers.push(setTimeout(() => { if (mine === turn) void go(to + 1, { alone: true }); }, 700));
  }
  function start() {
    host.show("home"); host.ready?.();
    if (!root.matches(":popover-open")) root.showPopover();
    root.dataset.on = doc.documentElement.dataset.touring = "";
    at = -1; taken = true;
    stops = STOPS.filter(here);
    const asks = host.child ? TOUR_ASKS_CHILD : TOUR_ASKS;
    $("asks").replaceChildren(...asks.map(text => {
      const button = askButton(doc, text); button.classList.add("oly-button");
      button.addEventListener("click", () => { const words = button.textContent; end(); host.ask(words); });
      return button;
    }));
    void go(0);
  }
  /** @param home whether to go back to the main screen, or stay where someone pressed */
  function end({ home = true } = {}) {
    if (at < 0) return;
    turn++; at = -1; showOrb(false);
    for (const timer of timers) clearTimeout(timer);
    timers = [];
    host.hush();
    delete root.dataset.on; delete doc.documentElement.dataset.touring;
    root.hidePopover();
    if (home) { host.show("home"); host.done(); }
  }
  const step = by => { const to = at + by; if (to >= stops.length) end(); else if (to >= 0) void go(to); };
  /** Words that arrive while the tour is on. True when they were for the tour. */
  function hear(content) {
    if (at < 0) return false;
    const asked = tourStep(content);
    if (asked === "next") step(1); else if (asked === "back") step(-1); else end({ home: asked === "stop" });
    return !!asked;
  }

  next.addEventListener("click", () => step(1));
  back.addEventListener("click", () => step(-1));
  for (const name of ["skip", "close"]) $(name).addEventListener("click", () => end());
  win.addEventListener("keydown", event => {
    if (at < 0 || event.isComposing) return;
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (event.key !== "Escape" && !(by && card.contains(doc.activeElement))) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (event.key === "Escape") end(); else if (at + by < stops.length) step(by);
  }, { capture: true });
  // Someone presses a real button: they know the way now, and stay there.
  doc.addEventListener("click", event => {
    if (at < 0 || !event.isTrusted || root.contains(event.target) || !event.target.closest?.(PRESSED)) return;
    if (stops[at].free && lit(stops[at])?.contains(event.target) && !event.target.closest("[data-frame]")) return;
    end({ home: false });
  }, { capture: true });
  doc.addEventListener("focusin", event => { if (at >= 0 && event.target.id === "prompt") end({ home: false }); });
  win.addEventListener("resize", () => { if (at >= 0) follow(); });
  return Object.freeze({ start, end, hear, get on() { return at >= 0; }, get taken() { return taken; } });
}
