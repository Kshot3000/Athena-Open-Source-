/**
 * SOLITAIRE-1: the page. A card is dragged where it should go, or only pressed
 * and goes to its best place. The arrows walk over the open cards, Enter plays
 * one, H gives a hint: it lights up a move first, and pressed again plays it.
 */
import { SOLITAIRE_KEY, createSolitaire, faceOf } from "./solitaire-game.mjs";
import { HOME, PACK, PILES, RANKS, allowed, bestPlace, topOf } from "./solitaire-logic.mjs";
import { winRain } from "./win.mjs";

const SIGNS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"], NAMES = { 0: "Ace", 10: "Jack", 11: "Queen", 12: "King" }, SUIT_NAMES = ["spades", "hearts", "clubs", "diamonds"];
const TALL = 1.42, SVG = "http://www.w3.org/2000/svg";

/** @param host.storage where games are kept  @param host.tone(name) a soft sound */
export function createSolitaireView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-sol]")].map(node => [node.dataset.sol, node])), tabs = [...root.querySelectorAll("[data-sol-turn]")];
  let play = null, hint = null, asked = false, looking = false, finishing = 0, drag = null, dragged = false, size = null, dealing = false, focus = null;
  const slots = new Map(), at = new Map();
  let aloft = 0;
  const still = () => globalThis.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
  const drawing = id => { const svg = document.createElementNS(SVG, "svg"), use = document.createElementNS(SVG, "use"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); use.setAttribute("href", `#sol-${id}`); svg.append(use); return svg; };

  const court = rank => { const img = document.createElement("img"); img.src = `./assets/play/${{ 10: "jack", 11: "queen", 12: "king" }[rank]}.webp`; img.alt = ""; img.draggable = false; return img; };
  for (const place of ["pack", PACK, ...Array(4).fill(HOME).map((home, suit) => home + suit), ...Array(PILES).keys()]) { const slot = document.createElement("div"); slot.className = "sol-slot"; slot.dataset.place = place; slots.set(place, slot); ui.table.append(slot); }
  const cards = Array.from({ length: 52 }, (_, card) => {
    const node = document.createElement("div"), face = document.createElement("div"); node.className = "sol-card"; node.dataset.card = card; face.className = "sol-face"; face.translate = false; node.append(face); ui.table.append(node); return node;
  });
  const pack = document.createElement("div"); pack.className = "sol-pack"; pack.setAttribute("role", "button"); pack.append(document.createElement("span")); ui.table.append(pack);
  const cup = document.createElement("img"); cup.className = "sol-cup"; cup.src = "./assets/play/cup.webp"; cup.alt = ""; cup.draggable = false; ui.table.append(cup);

  const say = (text = "") => { ui.said.textContent = text; ui.rule.hidden = !!text; };
  const flag = (node, name, on) => { if (on) node.dataset[name] = ""; else delete node.dataset[name]; };
  /** The faces of a new game: which suit a card shows is part of the deal. */
  function paint() {
    // Each home shows in gold which suit goes there.
    for (let suit = 0; suit < 4; suit++) { const slot = slots.get(HOME + suit), shown = faceOf(suit * RANKS, play.twist).suit; if (slot.dataset.suit !== String(shown)) { slot.dataset.suit = shown; slot.replaceChildren(drawing(shown)); } }
    for (const [card, node] of cards.entries()) {
      const { suit, rank, red } = faceOf(card, play.twist), shown = `${suit}-${rank}`; if (node.dataset.shown === shown) continue; node.dataset.shown = shown; flag(node, "red", red);
      const corner = document.createElement("span"), big = document.createElement("span"); corner.className = "sol-corner"; corner.append(SIGNS[rank], drawing(suit)); big.className = "sol-big"; if (rank > 9) { flag(big, "court", true); big.append(court(rank), drawing(suit)); } else big.append(drawing(suit));
      node.firstChild.replaceChildren(corner, big); node.dataset.name = `${NAMES[rank] ?? SIGNS[rank]} of ${SUIT_NAMES[suit]}`;
    }
  }
  function measure() {
    const wide = ui.table.clientWidth, high = ui.table.clientHeight; if (!wide || !high) return false;
    const gap = Math.max(4, Math.min(wide * .014, 18)), w = Math.floor(Math.min((wide - gap * 6) / 7, high / 3.5 / TALL, Math.max(156, high * .15))), h = Math.round(w * TALL), left = (wide - w * 7 - gap * 6) / 2, tall = Math.max(1, Math.min(1.7, high / h / 3.6)), open = Math.max(28, h * .27 * tall);   // a tall phone has room to lay them further apart
    size = { wide, high, w, h, step: w + gap, left, open, shut: Math.max(7, h * .1 * tall), second: h + Math.max(12, h * .13 * tall) };
    ui.table.style.setProperty("--w", `${w}px`); ui.table.style.setProperty("--h", `${h}px`); ui.table.style.setProperty("--sign", `${Math.min(open * .72, w * .42)}px`); return true;
  }
  const column = place => size.left + place * size.step;
  const spot = place => place === "pack" ? [column(0), 0] : place === PACK ? [column(1), 0] : place >= HOME ? [column(place - HOME + 3), 0] : [column(place), size.second];
  function put(card, [x, y], level, { up = true, live = null } = {}) {
    const node = cards[card], old = at.get(card), here = `${x.toFixed(1)},${y.toFixed(1)}`;
    at.set(card, { x, y, up, ...live });
    if (old && `${old.x.toFixed(1)},${old.y.toFixed(1)}` !== here && !still()) { node.dataset.moving = ""; clearTimeout(node.away); node.away = setTimeout(() => { delete node.dataset.moving; node.style.zIndex = node.level; }, 260); }
    node.style.transform = `translate(${x}px,${y}px)`; node.level = level; node.style.zIndex = level + ("moving" in node.dataset ? 100 : 0); flag(node, "faced", up); flag(node, "new", up && old && !old.up); flag(node, "live", live);
    if (live) { node.setAttribute("role", "button"); node.setAttribute("aria-label", node.dataset.name); node.removeAttribute("aria-hidden"); } else { node.removeAttribute("role"); node.removeAttribute("aria-label"); node.setAttribute("aria-hidden", "true"); }
    node.tabIndex = -1; if (!live) node.removeAttribute("tabindex");
  }
  function draw() {
    if (!play || !root.open || !size && !measure()) return;
    const { table, turn, done } = play; paint();
    for (const [place, slot] of slots) { const [x, y] = spot(place); slot.style.transform = `translate(${x}px,${y}px)`; }
    const [px, py] = spot("pack"), shown = Math.min(turn, table.at), fan = size.w * .34;
    for (let card = table.at; card < table.deck.length; card++) { const under = Math.min(3, table.deck.length - 1 - card); put(table.deck[card], [px + (3 - under) * .8 - 1.6, py - (3 - under) * .8], table.deck.length - card, { up: false }); }
    for (let card = 0; card < table.at; card++) { const place = Math.max(0, card - (table.at - shown)); put(table.deck[card], [column(1) + place * fan, 0], card + 1, { live: card === table.at - 1 ? { from: PACK, count: 1 } : null }); }
    for (const [suit, count] of table.homes.entries()) for (let rank = 0; rank < count; rank++) put(suit * RANKS + rank, spot(HOME + suit), rank + 1, { live: rank === count - 1 && !done ? { from: HOME + suit, count: 1 } : null });
    for (const [place, { down, up }] of table.piles.entries()) {
      const [x, top] = spot(place), room = size.high - top - size.h, need = down.length * size.shut + Math.max(0, up.length - 1) * size.open, tight = Math.min(1, room / Math.max(need, 1)); let y = top, level = 1;
      for (const card of down) { put(card, [x, y], level++, { up: false }); y += size.shut * tight; }
      for (const [index, card] of up.entries()) { put(card, [x, y], level++, { live: { from: place, count: up.length - index } }); y += size.open * tight; }
    }
    if (done) wreathe();
    const left = table.deck.length - table.at; pack.style.transform = `translate(${px}px,${py}px)`; flag(pack, "empty", !left); flag(pack, "gone", !table.deck.length); pack.setAttribute("aria-label", !table.deck.length ? "The pack is used up" : left ? "Turn the pack" : "Turn the pack over"); pack.firstChild.dataset.left = left || "";
    // What a hint speaks of: the card in light, and where it goes in gold.
    const move = hint?.move, gold = move && move !== "turn" ? (move.to < PILES ? topOf(table.piles[move.to]) : table.homes[move.to - HOME] ? (move.to - HOME) * RANKS + table.homes[move.to - HOME] - 1 : -1) : -1;
    for (const [card, node] of cards.entries()) { const live = at.get(card); flag(node, "lit", move && move !== "turn" && live?.from === move.from && live.count <= move.count); flag(node, "goal", card === gold); }
    for (const [place, slot] of slots) flag(slot, "goal", move && move !== "turn" && gold < 0 && place === move.to); flag(pack, "lit", move === "turn");
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(Number(tab.dataset.solTurn) === turn));
    const ready = play.playsItself; ui.undo.disabled = !play.moves || !!finishing; ui.hint.hidden = ready; ui.finish.hidden = !ready; ui.finish.disabled = !!finishing; ui.hint.disabled = looking;
    ui.hint.lastElementChild.textContent = !hint ? "Hint" : hint.back ? "Go back" : "Play it";
    ui.keys.hidden = done; ui.end.hidden = !done; flag(root, "done", done); ui.rule.hidden = done || !!ui.said.textContent;
    if (done) { const { hints, won, moves } = play; ui.stats.textContent = [`It took ${moves} moves.`, hints === 1 ? "You used one hint." : hints ? `You used ${hints} hints.` : "You did it without a hint.", won > 1 ? `You have won ${won} games.` : ""].filter(Boolean).join(" "); }
    walkTo(focus, false);
  }
  /** Won: the cards lie as a wreath, open at the foot, and the cup stands in it. */
  function wreathe() {
    const far = Math.min(size.wide, size.high) / 2, tall = Math.min(size.h, far * .46), big = tall / size.h, mid = far - tall / 2, left = size.wide / 2, top = Math.min(size.high / 2, far * 1.12);
    for (const [card, node] of cards.entries()) { const turn = -150 + (card + .5) / cards.length * 300, rad = turn * Math.PI / 180; node.level = node.style.zIndex = card + 1; node.style.transform = `translate(${(left + Math.sin(rad) * mid - size.w / 2).toFixed(1)}px,${(top - Math.cos(rad) * mid - size.h / 2).toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scale(${big.toFixed(3)})`; }
    cup.style.cssText = `left:${left}px;top:${top + far * .1}px;width:${far * .84}px`;
  }
  /** One thing on the table takes the focus; the arrows hand it on. */
  function rows() {
    const { table } = play, top = [pack]; if (table.at) top.push(cards[table.deck[table.at - 1]]); for (const [suit, count] of table.homes.entries()) if (count) top.push(cards[suit * RANKS + count - 1]);
    return { top, columns: table.piles.map(({ up }) => up.map(card => cards[card])) };
  }
  function walkTo(node, take = true) {
    if (!node || node !== pack && !("live" in node.dataset)) node = pack; const held = ui.table.contains(document.activeElement);
    pack.tabIndex = -1; if (focus && focus !== pack && "live" in focus.dataset) focus.tabIndex = -1; focus = node; node.tabIndex = 0; if (take || held && document.activeElement !== node) node.focus({ preventScroll: true });
  }
  function walk(key) {
    const { top, columns } = rows(), side = key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0, inTop = top.indexOf(focus), col = columns.findIndex(list => list.includes(focus)), across = node => node === pack ? 0 : Math.round((at.get(Number(node.dataset.card)).x - size.left) / size.step);
    if (side && inTop >= 0) return walkTo(top[Math.max(0, Math.min(top.length - 1, inTop + side))]);
    if (side) { for (let next = col + side; next >= 0 && next < PILES; next += side) if (columns[next].length) return walkTo(columns[next].at(-1)); return; }
    if (inTop >= 0) { if (key === "ArrowUp") return; const from = across(focus), near = columns.map((list, place) => ({ list, far: Math.abs(place - from) })).filter(({ list }) => list.length).sort((a, b) => a.far - b.far)[0]; return near && walkTo(near.list[0]); }
    const list = columns[col], next = list?.indexOf(focus) + (key === "ArrowUp" ? -1 : 1); if (list?.[next]) walkTo(list[next]); else if (key === "ArrowUp") walkTo(top.reduce((best, node) => Math.abs(across(node) - col) < Math.abs(across(best) - col) ? node : best));
  }
  function shake(nodes) { for (const node of nodes) { flag(node, "no", false); void node.offsetWidth; flag(node, "no", true); setTimeout(() => flag(node, "no", false), 340); } }
  /** Something was played: what a hint lit up is over. */
  function after(text = "") {
    hint = null; asked = false; looking = false; say(text); draw();
    if (play.done) { finishing = 0; host.tone?.("answer"); measure(); draw(); fly(); ui.another.focus({ preventScroll: true }); }
  }
  const go = move => { if (finishing || !play.play(move)) return false; after(play.playsItself && move !== "turn" ? "Every card is open. Press Finish and the rest goes home by itself." : ""); return true; };
  function press(node) {
    if (finishing || play.done) return;
    if (node === pack) { if (!go("turn")) shake([pack]); return; }
    const { from, count } = at.get(Number(node.dataset.card)) ?? {}; if (from === undefined) return;
    const to = bestPlace(play.table, from, count); if (to === null || from >= HOME) { shake(held(from, count)); return say("No place for that one just now."); }
    go({ from, to, count });
  }
  ui.table.addEventListener("focusin", event => { if (event.target !== focus && event.target.closest(".sol-pack,.sol-card[data-live]")) walkTo(event.target); });
  const held = (from, count) => cards.filter((_, card) => { const live = at.get(card); return live?.from === from && live.count <= count; });

  /* Dragging: the cards follow the finger, and land on the nearest place that takes them. */
  ui.table.addEventListener("pointerdown", event => {
    const node = event.target.closest(".sol-card[data-live]"); dragged = false; if (!node || event.button || finishing || play.done || drag) return; walkTo(node, !event.pointerType || event.pointerType === "mouse");
    const { from, count } = at.get(Number(node.dataset.card)); drag = { id: event.pointerId, node, from, count, x: event.clientX, y: event.clientY, nodes: held(from, count), moving: false };
  });
  ui.table.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return; const right = event.clientX - drag.x, down = event.clientY - drag.y;
    if (!drag.moving) { if (Math.hypot(right, down) < 7) return; drag.moving = true; ui.table.setPointerCapture?.(drag.id); for (const node of drag.nodes) { flag(node, "held", true); node.style.zIndex = 200 + node.level; } }
    for (const node of drag.nodes) { const { x, y } = at.get(Number(node.dataset.card)); node.style.transform = `translate(${x + right}px,${y + down}px)`; }
    const over = target(right, down); for (const [place, slot] of slots) flag(slot, "over", place === over);
  });
  function target(right, down) {
    const { x, y } = at.get(Number(drag.node.dataset.card)), left = x + right, top = y + down; let best = null, near = size.w * .95;
    for (const place of [...Array(PILES).keys(), HOME, HOME + 1, HOME + 2, HOME + 3]) {
      if (!allowed(play.table, { from: drag.from, to: place, count: drag.count })) continue; const [px, py] = spot(place), last = place < PILES ? topOf(play.table.piles[place]) : -1, foot = last < 0 ? py : at.get(last).y;
      const off = Math.hypot(left - px, top < py ? py - top : top > foot + size.h ? top - foot - size.h : 0); if (off < near) { near = off; best = place; }
    }
    return best;
  }
  function drop(event, cancelled) {
    if (event.pointerId !== drag?.id) return; const { nodes, moving, from, count, x, y } = drag, to = moving && !cancelled ? target(event.clientX - x, event.clientY - y) : null; drag = null; if (!moving) return;
    dragged = true; for (const node of nodes) flag(node, "held", false); for (const slot of slots.values()) flag(slot, "over", false);
    if (to === null || !go({ from, to, count })) draw();
  }
  ui.table.addEventListener("pointerup", event => drop(event, false)); ui.table.addEventListener("pointercancel", event => drop(event, true));
  // A finger is held by the card first and then by the table: only when the table loses it is the drag over.
  ui.table.addEventListener("lostpointercapture", event => { if (event.target === ui.table) drop(event, true); });
  ui.table.addEventListener("click", event => { if (dragged) { dragged = false; return; } const node = event.target.closest(".sol-pack,.sol-card[data-live]"); if (node) press(node); });

  // Or the browser takes the end of a drag for a flick, and eats the next press while it lasts.
  ui.table.addEventListener("touchmove", event => { if (event.cancelable) event.preventDefault(); }, { passive: false });

  async function help() {
    if (looking || finishing || play.done) return;
    if (hint?.back) { play.undo(hint.back); return after(); } if (hint) { const { move } = hint; go(move); return; }
    looking = true; asked = false; draw(); const slow = setTimeout(() => { if (looking) say("Looking for a way…"); }, 250), mine = play, found = await play.hint(); clearTimeout(slow);
    if (mine !== play || !found || !root.open) { looking = false; return; } looking = false; hint = found; const { move } = found;
    if (found.back) say(`I see no way to win from here. ${found.back === 1 ? "Go back one move and there is one." : `Go back ${found.back} moves and there is one.`}`);
    else if (move === "turn") say(play.table.at < play.table.deck.length ? "Turn the pack." : "Turn the pack over and go through it again.");
    else { const { to, from } = move; say(`${from >= HOME ? "Take this card back down. Another one needs it." : to >= HOME ? "This card can go home." : play.table.piles[to].up.length ? "Put it on the card with the gold edge." : "Put the king in the empty column."}${found.opens ? " That turns over a hidden card." : ""}`); }
    draw(); if (move) walkTo(move === "turn" ? pack : held(move.from, move.count).sort((a, b) => a.level - b.level)[0], ui.table.contains(document.activeElement));
  }
  function finish() {
    const mine = ++finishing; say(""); hint = null; const next = () => { if (mine !== finishing || !root.open) return; if (!play.finish()) { finishing = 0; return draw(); } if (play.done) return after(); draw(); setTimeout(next, still() ? 0 : 75); }; next();
  }
  function another() {
    // A game that was begun is thrown away only on a second press.
    if (!play.done && play.moves && !asked) { asked = true; hint = null; draw(); return say("Your game will be lost. Press New game again to deal another."); }
    asked = false; hint = null; finishing = 0; play.another(); say(""); arrive();
  }
  /** The cards come from the pack, one after another. */
  function arrive() {
    measure(); draw(); if (still() || !size) return; const [x, y] = spot("pack"); let turn = 0; dealing = true; for (const node of cards) for (const flight of node.getAnimations?.() ?? []) flight.cancel();
    for (let row = 0; row < PILES; row++) for (let place = row; place < PILES; place++) { const { down, up } = play.table.piles[place], card = [...down, ...up][row]; if (card === undefined) continue; const to = at.get(card); cards[card].animate?.([{ transform: `translate(${x}px,${y}px)` }, { transform: `translate(${to.x}px,${to.y}px)` }], { duration: 260, delay: turn++ * 22, easing: "cubic-bezier(.2,.7,.3,1)", fill: "backwards" }); }
    dealing = false;
  }
  /** Won: the cards leave the homes, whirl through the night and come down as the wreath. */
  function fly() {
    if (still()) return; flag(root, "flying", true); clearTimeout(aloft); aloft = setTimeout(() => flag(root, "flying", false), 2350);
    for (const [card, node] of cards.entries()) {
      const [x, y] = spot(HOME + Math.floor(card / RANKS)), turn = card * 2.399, far = .35 + (card * 37 % 52) / 110, round = (more, size_) => `translate(${size.wide / 2 - size.w / 2 + Math.cos(turn + more) * size.wide * far}px,${size.high / 2 - size.h / 2 + Math.sin(turn + more) * size.high * far}px) rotate(${Math.round(Math.cos(turn) * 120 * (1 + more))}deg) scale(${size_})`;
      node.animate?.([{ transform: `translate(${x}px,${y}px)` }, { transform: round(0, .8), offset: .4 }, { transform: round(.7, .6), offset: .62 }, { transform: node.style.transform }], { duration: 2100, delay: card % RANKS * 18 + Math.floor(card / RANKS) * 30, easing: "cubic-bezier(.3,.1,.3,1)", fill: "backwards" });
    }
    setTimeout(() => { if (root.open && play?.done) winRain(root, cup); }, 2300);
  }

  root.addEventListener("keydown", event => {
    if (event.altKey || event.isComposing || !play) return; const { key } = event, here = ui.table.contains(event.target);
    if (event.ctrlKey || event.metaKey) { if (key.toLowerCase() !== "z") return; if (!ui.undo.disabled && !play.done) back(); }
    else if (key.startsWith("Arrow") && key.length > 5 && (here || !event.target.closest?.("button"))) { if (!play.done) walk(key); }
    else if ((key === "Enter" || key === " ") && here) { if (!event.repeat) press(focus); }
    else if (/^h$/i.test(key)) { if (!ui.hint.hidden) void help(); } else return;
    event.preventDefault(); event.stopPropagation();
  });
  const back = () => { if (play.undo()) after(); };
  for (const tab of tabs) tab.addEventListener("click", () => { const turn = Number(tab.dataset.solTurn); if (turn === play.turn) return; finishing = 0; play.choose(turn); hint = null; asked = looking = false; say(""); at.clear(); if (play.moves) draw(); else arrive(); });
  ui.undo.addEventListener("click", back); ui.hint.addEventListener("click", () => void help()); ui.finish.addEventListener("click", finish); ui.fresh.addEventListener("click", another); ui.another.addEventListener("click", another); ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { hint = null; asked = looking = false; finishing = 0; drag = null; say(""); });
  if (globalThis.ResizeObserver) new ResizeObserver(() => { if (root.open && play && !dealing && measure()) draw(); }).observe(ui.table);

  return {
    get isOpen() { return root.open; },
    /* asked in English only */
    /** GAMES-REAL-1: what was said about the cards in the chat. Resolves to what she says to it. */
    async does({ do: what, turn, down, rank, suit }) {
      if (!root.open) this.open(); const home = play.table.homes.reduce((sum, count) => sum + count, 0);
      if (what === "ease") { if (down === (play.turn === 1)) return down ? "You draw one card at a time, which is the easiest way already. Say “hint” whenever you are stuck." : "You draw three cards at a time, which is the hardest way already."; what = "turn"; turn = down ? 1 : 3; }
      if (what === "turn") { if (turn === play.turn) return turn === 3 ? "You draw three cards at a time already." : "You draw one card at a time already."; const kept = play.moves > 0; this.open({ turn }); return `${turn === 3 ? "Now you draw three cards at a time, which is the harder game." : "Now you draw one card at a time, which is the easier game."}${kept ? " Your other game is kept." : ""}`; }
      if (what === "won") { const { won } = play; return `${won ? `You have won ${won === 1 ? "one game" : `${won} games`}.` : "None yet. This could be the first."}`; }
      if (play.done) return what === "state" ? "Yes, you won. All 52 cards are home." : "This game is won. Say “new game” for the next.";
      if (what === "state") return !home ? "Not yet. No card is home so far." : `Not yet. ${home === 1 ? "One card is" : `${home} of the 52 cards are`} home.`;
      if (what === "pack") { const { length } = play.table.deck; return length ? `${length === 1 ? "One card is" : `${length} cards are`} left in the pack.` : "The pack is used up. Every card is on the table."; }
      if (what === "where") {
        const { table } = play, name = card => `the ${cards[card].dataset.name}`, seen = [...table.piles.flatMap((pile, from) => pile.up.map((card, at) => ({ card, from, count: pile.up.length - at }))), ...(table.at ? [{ card: table.deck[table.at - 1], from: PACK, count: 1 }] : [])].filter(({ card }) => card % RANKS === rank && (!suit || name(card).endsWith(suit)));
        if (!seen.length) return "That one doesn't lie open yet."; const spots = seen.flatMap(({ card, from, count }) => [...table.piles.keys(), HOME + Math.floor(card / RANKS)].filter(to => allowed(table, { from, to, count }) && !(to < PILES && !table.piles[to].up.length && from < PILES && !table.piles[from].down.length && count === table.piles[from].up.length)).map(to => `${name(card)} can go ${to >= HOME ? "home" : table.piles[to].up.length ? `on ${name(topOf(table.piles[to]))}` : "into the empty column"}`));
        return spots.length ? `Yes: ${spots.join(", and ")}.` : seen.length > 1 ? "None of them fits anywhere just now." : `${name(seen[0].card)[0].toUpperCase()}${name(seen[0].card).slice(1)} can't go anywhere just now.`;
      }
      if (what === "draw") { const from = play.table.at, over = from >= play.table.deck.length; if (!play.table.deck.length) return "The pack is used up. Every card is on the table."; go("turn"); const { deck, at: now } = play.table; return over || !now ? "I turned the pack over. Say “draw” for the next card." : `That is the ${cards[deck[now - 1]].dataset.name}.`; }
      if (what === "finish") { if (!play.playsItself) return "Not yet. I can finish it once every card lies open. Until then, say “hint” and I show you each move."; finish(); return "I'm bringing the rest home."; }
      if (what === "undo") { if (!play.moves) return "There is nothing to take back yet."; back(); return "Taken back."; }
      if (what === "another") { another(); return asked ? ui.said.textContent : "Here is a new game."; }
      // A hint that stands there already is played first, so the next one is a new one. In words the cards have names.
      if (what === "hint") {
        if (hint) await help(); await help(); const { move, opens } = hint ?? {}; if (!move || move === "turn") return ui.said.textContent || "I found nothing. Try taking a move back.";
        const name = card => `the ${cards[card].dataset.name}`, { from, to, count } = move, { piles } = play.table, moved = from >= HOME ? null : from === PACK ? play.table.deck[play.table.at - 1] : piles[from].up.at(-count), on = to < PILES ? piles[to].up.at(-1) : undefined; if (moved === null || moved === undefined) return ui.said.textContent;
        return `${to >= HOME ? `Bring ${name(moved)} home.` : on !== undefined ? `Put ${name(moved)} on ${name(on)}.` : `Put ${name(moved)} in the empty column.`}${opens ? " That turns over a hidden card." : ""} Say “do it” and I play it.`;
      }
      if (what === "play") { if (!hint) await help(); await help(); return play.done ? "That was the last one. You won." : "Done. Say “hint” for the next one."; }
      return null;
    },
    /* for every language */
    /** Privacy deleted the games: the next opening starts from what is stored then. */
    forget() { play = null; host.storage?.removeItem(SOLITAIRE_KEY); },
    /** @param wish {turn} from parseSolitaireRequest */
    open({ turn } = {}) {
      play ??= createSolitaire({ storage: host.storage, random: host.random }); if (turn) play.choose(turn); if (play.done) play.another();
      hint = null; asked = false; say(""); const first = !root.open; if (first) root.showModal(); at.clear(); if (play.moves || !first) { measure(); draw(); } else arrive(); walkTo(pack);
    },
  };
}
