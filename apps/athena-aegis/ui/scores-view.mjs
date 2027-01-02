/**
 * SCORES-1: the page. Press a player, press the points, press Add; the turn
 * goes on to the next player, so a round is written without looking for names.
 * A keyboard does the same: digits, minus, Enter, and the arrows for the player.
 */
import { LARGEST, MOST, createScores, facesOf, isYou } from "./scores-game.mjs";
import { goalText, reachedText } from "./scores-source.mjs";
import { undoBeside } from "./undo-line.mjs";
import { winRain } from "./win.mjs";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "minus", "0", "back"], MEDALS = ["first", "second", "third"];

/** @param host.scores from createScores()  @param host.tone(name) a soft sound  @param host.translate(text)  @param host.listed(names) "Anna and Ben" */
// PLAYER-3D-1: everyone at the table has an animal of their own (assets/toys, release/abilities/toys.py), ten for ten players.
/** SEAT-1: the color each animal lights its card with. */
const TONES = ["#ffb347", "#cf8f58", "#4db4ff", "#ff8a3c", "#3fd07a", "#a9c2f0", "#ff9ecb", "#b06bff", "#ff7a4d", "#ffd83d"];
export const FACES = ["lion", "owl", "dolphin", "tiger", "dragon", "penguin", "rabbit", "octopus", "butterfly", "bee"];
const faced = (node, at) => { node.style.setProperty("--thing", `url("./assets/toys/${FACES[at % FACES.length]}.webp")`); node.style.setProperty("--tone", TONES[at % TONES.length]); return node; }, faceOf = at => faced(Object.assign(document.createElement("span"), { className: "sc-face", ariaHidden: "true" }), at);

export function createScoresView(root, host) {
  const document = root.ownerDocument, scores = host.scores ?? createScores(), words = host.translate ?? (text => text), listed = host.listed ?? (names => names.join(", "));
  const ui = Object.fromEntries([...root.querySelectorAll("[data-sc]")].map(node => [node.dataset.sc, node])), rules = [...root.querySelectorAll("[data-sc-low]")];
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  let setting = false, low = false, to = 0, chosen = 0, typed = "", minus = false, changed = -1;

  for (const key of KEYS) { const button = make("button", "sc-key", { minus: "−", back: "⌫" }[key] ?? key); button.type = "button"; button.dataset.key = key; if (key === "minus") button.setAttribute("aria-label", "Take points away"); if (key === "back") button.setAttribute("aria-label", "Take back a digit"); ui.keys.append(button); }

  /* ---- who is playing ---- */
  const rows = () => [...ui.names.children], gone = undoBeside(ui.gone, words), ungone = () => { ui.gone.textContent = ""; gone.off(); };
  function addRow(name = "", from = -1) {
    const row = make("div", "sc-row"), input = make("input"), out = make("button", "sc-out", "×"); row.dataset.from = from; input.type = "text"; input.maxLength = 28; input.value = name; input.autocomplete = "off"; input.spellcheck = false; input.setAttribute("autocapitalize", "words"); input.enterKeyHint = "next";
    out.type = "button"; out.addEventListener("click", () => { const at = rows().indexOf(row), { value } = input; row.remove(); number(); if (value.trim()) { ui.gone.textContent = `${value.trim()} is off the list.`; gone.offer(() => { ui.names.insertBefore(row, rows()[at] ?? null); ui.gone.textContent = ""; number(); input.focus(); }); } else ungone(); (rows()[Math.min(at, rows().length - 1)]?.querySelector("input") ?? ui.more).focus(); });
    // BY-HAND-1: "Anna, Ben and Cara" in one field are three players.
    const share = text => {
      const names = String(text).split(/\s*[,;\n]\s*(?:(?:and|&)\s+)?|\s+(?:and|&)\s+/i).map(each => each.trim()).filter(Boolean); if (names.length < 2) return false;
      let here = rows().indexOf(row); for (const [at, each] of names.entries()) { if (at) while (rows()[here]?.querySelector("input").value.trim()) here++; const field = rows()[here]?.querySelector("input") ?? (rows().length < MOST ? addRow() : null); if (!field) break; field.value = each.slice(0, 28); if (!at) here++; }
      number(); return true;
    };
    input.addEventListener("change", () => share(input.value)); input.addEventListener("paste", event => { if (!input.value && share(event.clipboardData?.getData("text/plain") ?? "")) event.preventDefault(); });
    // Enter goes on to the next name; after the last one it starts the game.
    input.addEventListener("keydown", event => { if (event.key !== "Enter" || event.isComposing) return; if (share(input.value)) { event.preventDefault(); ui.start.focus(); return; } const next = rows()[rows().indexOf(row) + 1]; if (next) { event.preventDefault(); next.querySelector("input").focus(); } });
    row.append(faceOf(0), input, out); ui.names.append(row); return input;
  }
  function number() {
    const had = facesOf(scores.players), faces = facesOf(rows().map(row => scores.players[row.dataset.from] ? { face: had[row.dataset.from] } : {}));
    for (const [at, row] of rows().entries()) { const input = row.querySelector("input"); input.placeholder = `Player ${at + 1}`; faced(row.querySelector(".sc-face"), faces[at]); input.setAttribute("aria-label", `Name of player ${at + 1}`); const out = row.querySelector("button"); out.setAttribute("aria-label", `Remove player ${at + 1}`); out.disabled = rows().length < 2; }
    ui.more.disabled = rows().length >= MOST;
  }
  function setup() {
    setting = true; ungone(); ui.names.replaceChildren(); low = scores.low; for (const [at, player] of scores.players.entries()) addRow(player.name, at); if (!scores.players.length) for (let at = 0; at < 2; at++) addRow(); number(); draw();
  }
  function start() {
    const all = rows().map((row, at) => ({ name: row.querySelector("input").value.trim() || words(`Player ${at + 1}`), from: Number(row.dataset.from) })); setting = false;
    if (scores.players.length) scores.change(all, low); else scores.begin(all.map(row => row.name), { low, to });
    chosen = Math.min(chosen, scores.players.length - 1); clear(); say(); draw(); ui.board.children[chosen]?.focus({ preventScroll: true });
  }

  /* ---- the game ---- */
  const say = (text = goalText(scores)) => { if (ui.said.textContent !== text) ui.said.textContent = text; }, clear = () => { typed = ""; minus = false; };
  /** 0 for who won; players with as many points share a place. */
  const placeOf = (who, order) => order.findIndex(one => scores.total(one) === scores.total(who));
  function draw() {
    const { players, done, marks } = scores, showing = !setting && players.length > 0; ui.setup.hidden = showing; ui.game.hidden = !showing; root.toggleAttribute("data-setting", !showing);
    for (const button of rules) button.setAttribute("aria-pressed", String((button.dataset.scLow === "true") === low)); ui.start.textContent = marks.length ? "Back to the game" : "Start"; if (!showing) return;
    const best = scores.best(), order = done ? scores.order : players.map((_, who) => who); root.dataset.many = players.length > 5 ? "" : "few"; if (players.length <= 5) delete root.dataset.many; if (done) root.dataset.done = ""; else delete root.dataset.done;
    const faces = facesOf(players); ui.board.replaceChildren(...order.map(who => {
      const { name, wins } = players[who], total = scores.total(who), card = make("button", "sc-player"), label = make("span", "sc-name"), called = make("b", "", name), sum = make("strong", "sc-total", String(total).replace("-", "−")), last = make("span", "sc-last"); card.type = "button"; card.dataset.who = who;
      const face = faceOf(faces[who]); faced(card, faces[who]); called.translate = sum.translate = last.translate = false; label.append(called);
      if (best.includes(who)) card.dataset.best = ""; const medal = MEDALS[done ? placeOf(who, order) : best.includes(who) ? 0 : 3];
      if (medal) { const coin = make("img", "sc-medal"); coin.src = `./assets/play/${medal}.webp`; coin.alt = ""; coin.width = coin.height = 160; face.append(coin); }
      last.textContent = marks.filter(([player]) => player === who).slice(-4).map(([, points]) => points < 0 ? `−${-points}` : `+${points}`).join("  "); const foot = make("span", "sc-foot"); foot.append(last); if (wins) foot.append(make("span", "sc-wins", wins === 1 ? "1 game won" : `${wins} games won`));
      if (who === changed) card.dataset.changed = ""; card.disabled = done; card.setAttribute("aria-pressed", String(!done && who === chosen)); card.setAttribute("aria-label", `${name}: ${total}`); card.append(face, label, sum, foot); return card;
    })); changed = -1;
    ui.pad.hidden = done; ui.end.hidden = !done; const { name } = players[chosen] ?? players[chosen = 0]; ui.who.textContent = name; ui.points.textContent = `${minus ? "−" : "+"}${typed || "0"}`; if (typed) ui.points.dataset.typed = ""; else delete ui.points.dataset.typed;
    ui.add.disabled = !Number(typed); ui.keys.querySelector("[data-key=minus]").setAttribute("aria-pressed", String(minus)); ui.undo.disabled = !scores.canUndo; ui.finish.hidden = done; ui.finish.disabled = !marks.length; ui.again.hidden = done || !marks.length;
    if (done) { ui.winner.textContent = best.length > 1 ? `A tie: ${listed(best.map(who => players[who].name))}` : isYou(players[best[0]]) ? "You win!" : `${players[best[0]].name} wins!`; }
  }
  function pick(who, focus = false) { chosen = (who + scores.players.length) % scores.players.length; say(); draw(); if (focus) ui.board.children[chosen].focus({ preventScroll: true }); }
  function press(key) { if (key === "minus") minus = !minus; else if (key === "back") { if (typed) typed = typed.slice(0, -1); else minus = false; } else if (typed.length < String(LARGEST).length) typed = `${typed}${key}`.replace(/^0+/, ""); say(); draw(); }
  function add() {
    const points = Number(typed) * (minus ? -1 : 1), who = chosen; if (!points) return; if (!scores.add(who, points)) return say("No more fits into this game. Finish it and start a new one.");
    changed = who; clear(); chosen = (who + 1) % scores.players.length; host.tone?.("place"); say(`${isYou(scores.players[who]) ? "You have" : `${scores.players[who].name} has`} ${scores.total(who)} now.${reachedText(scores, listed)}`); draw(); ui.board.querySelector(`[data-who="${chosen}"]`)?.scrollIntoView({ block: "nearest" });
  }
  function undo() { const back = scores.undo(); if (!back) return; clear(); if (back.kind === "points") { chosen = back.who; changed = back.who; } chosen = Math.min(chosen, scores.players.length - 1); say(back.kind === "points" ? `Taken back. ${isYou(scores.players[back.who]) ? "Your score" : `The score of ${scores.players[back.who].name}`}: ${scores.total(back.who)}.` : back.kind === "end" ? "Taken back. The game goes on." : back.kind === "players" ? "Taken back." : "Taken back. The last game is here again."); draw(); }
  function finish() { if (!scores.finish()) return; clear(); say(); host.tone?.("answer"); draw(); ui.replay.focus({ preventScroll: true }); winRain(root, ui.end); }
  function again() { scores.again(); chosen = 0; clear(); say("Everybody starts at zero. Undo brings the last game back."); draw(); }

  ui.more.addEventListener("click", () => { const input = addRow(); number(); input.focus(); });
  for (const button of rules) button.addEventListener("click", () => { low = button.dataset.scLow === "true"; draw(); });
  ui.setup.addEventListener("submit", event => { event.preventDefault(); start(); });
  ui.board.addEventListener("click", event => { const card = event.target.closest(".sc-player"); if (!card || scores.done) return; const who = Number(card.dataset.who); pick(who); ui.board.children[who].focus({ preventScroll: true }); });
  ui.keys.addEventListener("click", event => { const key = event.target.closest("[data-key]")?.dataset.key; if (key) press(key); });
  // The pressed button may be off now, so the keys go on from the player whose turn it is.
  for (const [button, act] of [[ui.add, add], [ui.undo, undo]]) button.addEventListener("click", () => { act(); if (!scores.done) ui.board.children[chosen]?.focus({ preventScroll: true }); });
   ui.finish.addEventListener("click", finish); for (const button of [ui.again, ui.replay]) button.addEventListener("click", again); ui.people.addEventListener("click", setup);
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("keydown", event => {
    if (setting || ui.game.hidden || scores.done || event.altKey || event.ctrlKey || event.metaKey) return; const { key } = event, button = event.target.closest?.("button"), card = button?.classList.contains("sc-player");
    if (/^\d$/.test(key)) press(key); else if (key === "-" || key === "+") { if (minus !== (key === "-")) press("minus"); } else if (key === "Backspace") press("back");
    else if (key === "Enter" && Number(typed) && (!button || card)) { add(); ui.board.children[chosen].focus({ preventScroll: true }); } else if (key === "ArrowDown" || key === "ArrowRight") pick(chosen + 1, true); else if (key === "ArrowUp" || key === "ArrowLeft") pick(chosen - 1, true); else return;
    event.preventDefault(); event.stopPropagation(); if (key !== "Enter" && card) ui.board.children[chosen].focus({ preventScroll: true });
  });

  return {
    get isOpen() { return root.open; },
    forget() { scores.forget(); to = 0; setting = false; chosen = 0; clear(); if (root.open) setup(); },
    /** @param wish {low, to} which score wins and how far it goes, where that was said */
    open(wish = {}) {
      clear(); say(); chosen = 0; if (!root.open) root.showModal(); if (scores.players.length) { setting = false; draw(); (scores.done ? ui.replay : ui.board.children[0]).focus({ preventScroll: true }); return; }
      to = wish.to ?? 0; setup(); if (wish.low !== undefined) { low = wish.low; draw(); } root.querySelector("h2").focus({ preventScroll: true });
    },
  };
}
