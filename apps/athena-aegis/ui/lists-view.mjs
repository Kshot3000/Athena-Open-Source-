/**
 * LISTS-1: her lists on one calm screen. The names are on the left, one list
 * is open, and each thing on it has a star to press. On the right the same
 * stars hang as a small constellation that fills with gold as things get done,
 * so how far along a list is can be seen without counting.
 */
import { createRowDrag } from "./drag-rows.mjs";
import { foodThing } from "./food-things.mjs";
import { inLanguage } from "./language.mjs";
import { AISLES, SHELVES } from "./list-aisles.mjs";
import { pastedLines, splitItems } from "./list-words.mjs";
import { showThing, todoThing } from "./planned-things.mjs";
import { FIRST, LAST, LIST_REFUSED, SHOPPING, TODO, refusal } from "./lists.mjs";

const STAR = "M12 1.6c.8 6.3 2.300 7.900 10.400 10.400-8.100 2.500-9.600 4.100-10.400 10.400-.8-6.300-2.300-7.900-10.400-10.400 8.100-2.500 9.600-4.100 10.400-10.400z";
const SVG = "http://www.w3.org/2000/svg", SKY = { wide: 300, high: 560, most: 24 };
/** How long a thing that was just crossed off stays where it was. */
const SETTLE = 800;

/** Where the stars of a list hang: one winding line from the top, the same every time. */
/** LISTS-FIRST-1: things to add with one press while a list is new. */
export const LIST_IDEAS = Object.freeze({ [SHOPPING]: ["Milk", "Eggs", "Bread", "Coffee", "Bananas", "Butter"], [TODO]: ["Call the dentist", "Pay the rent", "Water the plants"] });
/** Shown while fewer than this many things are on a list. */
const NEW = 4;
export function starsOf(id, many) {
  let seed = 7; for (const letter of String(id)) seed = seed * 31 + letter.charCodeAt(0) >>> 0;
  const next = () => (seed = seed * 48271 % 2147483647) / 2147483647; next();
  const turn = next() * 6.28, count = Math.min(many, SKY.most), step = SKY.high / (count + 1);
  return Array.from({ length: count }, (_, i) => ({ x: SKY.wide / 2 + Math.sin(turn + i * 1.75) * SKY.wide * .27 + (next() - .5) * SKY.wide * .22, y: step * (i + 1) + (next() - .5) * Math.min(step * .45, 40), size: 13 + next() * 9 }));
}

/** LISTS-DONE-1: the same stars lying on their side, over the temple, when everything on the list is done. */
const NIGHT = { wide: 420, high: 210, sky: 112 };
export function figureOf(id, many) {
  const stars = starsOf(id, many), step = (NIGHT.wide - 76) / Math.max(1, stars.length - 1), size = Math.max(15, Math.min(36, step * .8)), low = 16 + size / 2, room = NIGHT.sky - low;
  const across = stars.map(at => at.x), least = Math.min(...across), span = Math.max(...across) - least;
  // Many stars lie along one slow wave. Up and down at every star would be a saw, not a constellation.
  const high = (own, i) => stars.length < 9 ? own : .5 + Math.sin(stars[0].size + i / (stars.length - 1) * 9) * .36 + (own - .5) * .28;
  return stars.map((at, i) => ({ x: stars.length > 1 ? 38 + i * step : NIGHT.wide / 2, y: low + high(span ? (at.x - least) / span : .5, i) * room, size }));
}

export function createListsView(root, host) {
  const document = root.ownerDocument, book = () => host.book(), motion = () => host.motion?.() ?? true;
  const ui = Object.fromEntries([...root.querySelectorAll("[data-lists]")].map(node => [node.dataset.lists, node]));
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // The owner's own words: the page translation leaves them alone.
  const own = node => { node.translate = false; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const star = () => { const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", STAR); svg.append(path); return svg; };
  let pictured = false, list = SHOPPING, writing = null, settling = 0, timer = 0, saying = 0, open = "";

  function say(text, { undo = false, tone = "" } = {}) {
    clearTimeout(saying); ui.said.textContent = text; ui.status.dataset.tone = tone; ui.undo.hidden = !undo || !text;
    if (text) saying = setTimeout(() => say(""), undo ? 12_000 : 7000);
  }
  const kept = () => { if (!book().saved) say("This device would not save that, so it is gone when Athena closes.", { tone: "error" }); };

  // ── The names ───────────────────────────────────────────────
  function drawNames() {
    ui.names.replaceChildren(...book().names().map(each => {
      const row = make("li"); row.dataset.list = each.id; const node = button("", () => { list = each.id; writing = null; say(""); render(); }, "lists-name"), name = make("span", "", each.name); if (each.own) own(name);
      showThing(node, each.name, each.id === SHOPPING ? "./assets/shelves/produce.webp" : each.id !== TODO && todoThing(each.name) || "./assets/signs/lists.webp");
      node.append(name, make("small", "", each.left ? String(each.left) : "")); if (each.left) node.append(make("span", "sr-only", each.left === 1 ? "one thing left" : `${each.left} things left`));
      if (each.id === list) node.setAttribute("aria-current", "true"); row.append(node); return row;
    }));
  }
  /** One line to write in, in place of what is written there now. */
  function field(label, value, done, most) {
    const form = make("form", "lists-write"), input = Object.assign(make("input"), { type: "text", value, maxLength: most, autocomplete: "off", enterKeyHint: "done" }); let over = false;
    input.setAttribute("aria-label", label); form.append(input);
    const finish = keep => { if (over) return; over = true; writing = null; done(keep ? input.value.trim() : ""); };
    form.addEventListener("submit", event => { event.preventDefault(); finish(true); }); input.addEventListener("blur", () => finish(true));
    input.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(false); } });
    return form;
  }
  const write = what => { writing = what; render(); root.querySelector(".lists-write input")?.select(); };

  // ── The open list ───────────────────────────────────────────
  function thing(item, shelf) {
    const row = make("li", "lists-item"), box = button("", () => cross(item, row, box), "lists-star"), words = make("div", "lists-words");
    box.setAttribute("role", "checkbox"); box.setAttribute("aria-checked", String(!!item.done)); box.append(star(), own(make("span", "sr-only", item.text)));
    if (writing === item.id) words.append(field("Change it", item.text, text => { if (text && refused([text])) { render(); return; } if (text && book().edit(item.id, text)) kept(); render(); }, 160));
    else { const edit = own(button(item.text, () => write(item.id), "lists-text")); edit.title = ""; words.append(edit); const show = list === SHOPPING ? foodThing(item.text, false) || `./assets/shelves/${SHELVES[book().aisle(item)] ?? "other"}.webp` : pictured ? todoThing(item.text) || "none" : ""; showThing(words, "", show); }
    const off = button("×", () => { const next = row.nextElementSibling ?? row.previousElementSibling, at = next?.dataset.item; book().remove([item.id]); say("Taken off.", { undo: true }); kept(); focusOn(at); }, "lists-off"); off.setAttribute("aria-label", "Take it off");
    row.dataset.item = item.id; if (item.done) row.dataset.done = "true"; row.append(box, words);
    if (shelf) { const where = make("span", "lists-shelf", shelf); where.setAttribute("aria-hidden", "true"); row.append(where); }
    if (!item.done) { const grip = button("", () => {}, "lists-grip"); grip.setAttribute("aria-label", "Move it with the up and down keys"); row.append(grip); }
    row.append(off); return row;
  }
  const shelfName = aisle => AISLES[aisle]?.name ?? (aisle === FIRST ? "First" : aisle === LAST ? "Last" : "Other things");
  /** LISTS-6: put where the owner wants it. A new shelf is kept for next time. */
  function moved(id, spot) {
    const item = book().things(list).find(i => i.id === id), was = item && book().aisle(item); if (!item) return false;
    if (!book().place([id], spot)) { render(); return false; }
    const now = book().aisle(item); say(list === SHOPPING && now !== was && now !== FIRST && now !== LAST ? "Moved. It goes on this shelf from now on." : "Moved.", { undo: true }); kept(); return true;
  }
  /** One step with the keyboard, on to the next shelf at the end of one. */
  function step(id, up) {
    const all = book().walk(list), at = all.findIndex(i => i.id === id), next = all[at + (up ? -1 : 1)]; if (at < 0 || !next) return;
    const same = list !== SHOPPING || book().aisle(next) === book().aisle(all[at]); moved(id, { [up === same ? "before" : "after"]: next.id });
  }
  ui.open.addEventListener("keydown", event => {
    const id = event.target.closest("[data-item]")?.dataset.item, up = event.key === "ArrowUp"; if (!id || !up && event.key !== "ArrowDown" || event.ctrlKey || event.metaKey || event.shiftKey || !event.altKey && !event.target.closest(".lists-grip")) return;
    event.preventDefault(); settling = 0; step(id, up);
  });
  const drag = createRowDrag(root, {
    row: ".lists-item", grip: ".lists-grip", scroll: ui.open.parentElement, groups: () => [...ui.open.children], motion, words: row => row.querySelector(".lists-text").textContent,
    goal: node => { const row = node?.closest?.(".lists-side [data-list]"); return row && row.dataset.list !== list ? row : null; },
  }, {
    begin() { if (list === SHOPPING) for (const ul of ui.open.children) { const name = make("li", "lists-shelf-name", shelfName(+ul.dataset.aisle)); name.setAttribute("aria-hidden", "true"); ul.append(name); } },
    drop(row, goal) {
      const id = row.dataset.item, beside = node => node?.dataset?.item, next = beside(row.nextElementSibling), last = beside(row.previousElementSibling);
      if (goal) { const to = goal.dataset.list, name = book().nameOf(to); if (book().move([id], to)) { say(`Moved to ${name}.`, { undo: true }); kept(); } else { render(); say("That list is full.", { tone: "error" }); } return; }
      moved(id, next ? { before: next } : last ? { after: last } : { aisle: +row.parentElement.dataset.aisle });
    },
    cancel: () => render(),
  });
  const focusOn = id => (id && root.querySelector(`[data-item="${id}"] .lists-star`) || ui.quick).focus({ preventScroll: true });
  function cross(item, row, box) {
    const yes = box.getAttribute("aria-checked") !== "true", held = root.contains(document.activeElement);
    // The row stays put for a moment, so it can be seen and pressed again.
    settling = motion() ? Date.now() + SETTLE : 0;
    box.setAttribute("aria-checked", String(yes)); if (yes) row.dataset.done = "true"; else delete row.dataset.done;
    book().done([item.id], yes); if (yes) host.tone?.("keep"); kept();
    if (!settling && held) focusOn(item.id);
  }
  function refused(texts) { const why = refusal(texts, host.screen); if (why) say(LIST_REFUSED[why], { tone: "error" }); return !!why; }

  function drawSheet() {
    const all = book().things(list); pictured = list !== SHOPPING && all.some(item => todoThing(item.text)); const left = book().walk(list, all.filter(i => !i.done)), done = all.filter(i => i.done).sort((a, b) => b.done - a.done), mine = book().names().find(l => l.id === list).own;
    if (writing === "name") ui.name.replaceChildren(field("Name of this list", book().nameOf(list), text => { if (text && !refused([text]) && book().rename(list, text)) kept(); render(); }, 40));
    else { ui.name.textContent = book().nameOf(list); ui.name.translate = !mine; }
    ui.count.textContent = !all.length ? "" : !left.length ? "All done" : `${done.length} of ${all.length} done`;
    ui.rename.hidden = ui.remove.hidden = !mine; ui.copy.hidden = !left.length;
    // Shelves help once there is something to walk past.
    const aisle = i => book().aisle(i), shelves = list === SHOPPING && left.length > 4 && left.filter(i => aisle(i) !== -1).length > left.length / 2;
    const groups = list === SHOPPING ? [...left.reduce((map, i) => map.set(aisle(i), [...(map.get(aisle(i)) ?? []), i]), new Map())] : [[null, left]]; ui.open.toggleAttribute("data-shelves", shelves);
    ui.open.replaceChildren(...groups.map(([aisle, rows]) => { const ul = make("ul", "lists-items"), shelf = shelves ? shelfName(aisle) : ""; if (aisle !== null) ul.dataset.aisle = aisle; ul.append(...rows.map((row, i) => thing(row, i ? "" : shelf))); if (shelf) { ul.setAttribute("aria-label", shelf); ul.dataset.thing = SHELVES[aisle] ?? "other"; } return ul; }));
    ui.none.hidden = left.length > 0; ui.none.textContent = left.length ? "" : done.length ? "Everything here is done." : list === SHOPPING ? "Nothing to buy. Write it above, or tell her “we're out of milk”." : list === TODO ? "Nothing to do. Write it above, or tell her “add call Sam to my to-do list”." : "Nothing here yet. Write the first thing above.";
    // A new list: a picture while it is empty, and things many people need, one press each, until it has a few.
    const have = new Set(all.map(i => i.text.toLowerCase())), ideas = all.length < NEW ? (LIST_IDEAS[list] ?? []).map(inLanguage).filter(text => !have.has(text.toLowerCase())) : [];
    const whole = all.length > 0 && !left.length; drawFigure(all, whole);
    ui.art.hidden = all.length > 0; ui.ideas.hidden = whole || !ideas.length; ui.ideas.replaceChildren(...ideas.map(text => { const idea = own(make("button", "lists-idea", text)); idea.type = "button"; return idea; }));
    ui.hint.hidden = all.length > 0;
    ui.finished.hidden = !done.length; ui.tally.textContent = `Done: ${done.length}`; ui.done.replaceChildren(...done.map(row => thing(row)));
    ui.quick.placeholder = list === TODO ? "Call the plumber" : list === SHOPPING ? "Milk, eggs and bread" : "Write something to add";
  }

  /** LISTS-DONE-1: a finished list shows its own constellation, lit. It is drawn star by star only when the last thing was just done. */
  function drawFigure(all, whole) {
    ui.figure.toggleAttribute("hidden", !whole); ui.anew.hidden = !whole; root.toggleAttribute("data-finished", whole);
    const now = whole && open === list && motion(); open = whole ? "" : list; ui.figure.toggleAttribute("data-now", now); if (!whole) { ui.figure.replaceChildren(); return; }
    const part = (tag, set) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(set)) node.setAttribute(key, value); return node; }, stars = figureOf(list, all.length);
    ui.figure.setAttribute("viewBox", `0 0 ${NIGHT.wide} ${NIGHT.high}`); ui.figure.style.setProperty("--step", `${Math.round(1100 / stars.length)}ms`);
    const order = (node, i) => { node.style.setProperty("--i", i); return node; };
    const halo = part("radialGradient", { id: "lists-halo" }); halo.append(part("stop", { offset: .4, "stop-color": "#f0c86b", "stop-opacity": .5 }), part("stop", { offset: 1, "stop-color": "#f0c86b", "stop-opacity": 0 }));
    ui.figure.replaceChildren(halo, ...stars.slice(1).map((to, i) => order(part("line", { x1: stars[i].x, y1: stars[i].y, x2: to.x, y2: to.y, pathLength: 1 }), i + 1)), ...stars.map((at, i) => {
      const node = order(part("g", { transform: `translate(${at.x} ${at.y}) scale(${at.size / 36})` }), i), star = part("g", {});
      star.append(part("circle", { r: 34, fill: "url(#lists-halo)" }), part("image", { href: "./assets/play/glass.webp", x: -18, y: -18, width: 36, height: 36 }), part("path", { d: STAR, transform: "translate(-11 -11) scale(.917)" })); node.append(star); return node;
    }));
  }

  // ── The constellation ───────────────────────────────────────
  function drawSky() {
    // An empty list shows where its stars will be: five faint ones, waiting.
    const real = book().things(list), all = real.length ? real : Array.from({ length: 5 }, (_, at) => ({ id: `soon-${at}`, done: 0 })), stars = starsOf(list, all.length), shown = all.slice(-SKY.most), whole = all.length > 1 && all.every(i => i.done), part = (tag, set) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(set)) node.setAttribute(key, value); return node; };
    ui.sky.toggleAttribute("data-whole", whole); ui.sky.toggleAttribute("data-soon", !real.length); ui.sky.setAttribute("viewBox", `0 0 ${SKY.wide} ${SKY.high}`);
    // The same where there is no room for the stars at the side: a line under the name, as long as what is done.
    ui.way.hidden = real.length < 2 || whole; ui.way.style.setProperty("--done", real.length ? real.filter(i => i.done).length / real.length : 0);
    const old = new Map([...ui.sky.querySelectorAll("[data-star]")].map(node => [node.dataset.star, node]));
    const lines = stars.slice(1).map((to, i) => { const from = stars[i], line = part("line", { x1: from.x, y1: from.y, x2: to.x, y2: to.y }); line.toggleAttribute("data-lit", !!shown[i].done && !!shown[i + 1].done); return line; });
    const marks = stars.map((at, i) => {
      // A star that was there before keeps its node, so it glides and lights up.
      const node = old.get(shown[i].id) ?? part("g", { "data-star": shown[i].id }); if (!node.firstChild) node.append(part("circle", { r: 1.6 }), part("path", { d: STAR, transform: "translate(-12 -12)" }));
      node.style.transform = `translate(${at.x}px,${at.y}px) scale(${at.size / 12})`; node.toggleAttribute("data-lit", !!shown[i].done); return node;
    });
    ui.sky.replaceChildren(...lines, ...marks);
  }

  /** Draws again and leaves the keyboard where it was: another device can change a list at any moment. */
  function render() {
    if (!root.open || drag.busy) return;
    // Someone is writing here. It is drawn when they are done.
    if (writing && document.activeElement?.closest?.(".lists-write")) return;
    const at = document.activeElement, item = at?.closest?.("[data-item]")?.dataset.item, name = at?.closest?.("[data-list]")?.dataset.list, part = item && ["lists-star", "lists-text", "lists-grip", "lists-off"].find(each => at.classList.contains(each));
    draw();
    const back = !root.contains(at) && (part ? root.querySelector(`[data-item="${item}"] .${part}`) : name && root.querySelector(`[data-list="${name}"] button`)); if (back) back.focus({ preventScroll: true });
  }
  function draw() {
    if (!book().nameOf(list)) list = SHOPPING;
    drawNames(); drawSky();
    const wait = settling - Date.now(); clearTimeout(timer);
    if (wait > 0) { timer = setTimeout(() => { const at = document.activeElement?.closest?.("[data-item]")?.dataset.item; settling = 0; render(); if (at) focusOn(at); }, wait); return; }
    drawSheet();
  }

  ui.new.addEventListener("click", () => {
    if (ui.fresh.childElementCount) return; ui.new.hidden = true;
    ui.fresh.replaceChildren(field("Name of the new list", "", name => { ui.fresh.replaceChildren(); ui.new.hidden = false; if (!name || refused([name])) return; const made = book().start(name); if (!made.list) { say("That is as many lists as she can keep. Delete one first.", { tone: "error" }); return; } list = made.list; kept(); render(); ui.quick.focus(); }, 40)); ui.fresh.querySelector("input").focus();
  });
  /** IN-SIGHT-1: what was just added, or was there already, comes into view and lights up for a moment. A long list showed nothing of it. */
  function putOn(texts) {
    const was = new Map(book().things(list).map(i => [i.id, `${i.done}/${i.text}`])), put = book().add(list, texts), again = put.again.map(text => text.toLowerCase());
    const ids = book().things(list).filter(i => !i.done && (was.get(i.id) !== `${i.done}/${i.text}` || again.includes(i.text.toLowerCase()))).map(i => i.id);
    root.ownerDocument.defaultView.requestAnimationFrame(() => {
      const rows = ids.map(id => root.querySelector(`[data-item="${id}"]`)).filter(Boolean); rows.at(-1)?.scrollIntoView({ block: "nearest" }); rows[0]?.scrollIntoView({ block: "nearest" }); for (const row of rows) row.dataset.arrived = "";
    }); return put;
  }
  // BY-HAND-1: a list copied from a mail or a note came in as one long thing, because the field holds one line.
  ui.quick.addEventListener("paste", event => {
    const texts = pastedLines(event.clipboardData?.getData("text/plain")); if (texts.length < 2 || ui.quick.value.trim()) return;
    event.preventDefault(); if (refused(texts)) return; settling = 0; const put = putOn(texts), many = put.added?.length ?? 0;
    say(put.full ? "This list is full." : !many ? "Those were already on it." : many === 1 ? "Added one thing." : `Added ${many} things.`, { undo: many > 0 && book().canUndo, tone: put.full ? "error" : "" }); kept();
  });
  ui.form.addEventListener("submit", event => {
    event.preventDefault(); const texts = splitItems(ui.quick.value, list === SHOPPING); if (!texts.length || refused(texts)) return;
    settling = 0; const put = putOn(texts); ui.quick.value = "";
    say(put.full ? "This list is full." : put.again.length ? put.again.length === 1 ? "That was already on it." : "Those were already on it." : "", { tone: put.full ? "error" : "" }); kept();
  });
  ui.ideas.addEventListener("click", event => {
    const idea = event.target.closest(".lists-idea"); if (!idea) return;
    // In the words on the button, which are in her owner's language.
    settling = 0; const put = putOn([idea.textContent]); say(put.full ? "This list is full." : "", { tone: put.full ? "error" : "" }); kept(); (ui.ideas.querySelector(".lists-idea") ?? ui.quick).focus({ preventScroll: true });
  });
  ui.rename.addEventListener("click", () => write("name"));
  ui.remove.addEventListener("click", () => { book().drop(list); list = SHOPPING; writing = null; settling = 0; render(); say("The list is gone.", { undo: true }); kept(); ui.quick.focus({ preventScroll: true }); });
  const clear = () => { settling = 0; book().remove(book().things(list).filter(i => i.done).map(i => i.id)); say("Cleared.", { undo: true }); kept(); ui.quick.focus({ preventScroll: true }); };
  ui.clear.addEventListener("click", clear); ui.anew.addEventListener("click", clear);
  ui.undo.addEventListener("click", () => { settling = 0; const back = book().undo(); if (back?.list) list = back.list; say(""); render(); ui.quick.focus({ preventScroll: true }); });
  ui.copy.addEventListener("click", () => void host.copy(book().walk(list).map(i => i.text).join("\n")).then(ok => say(ok === false ? "This device would not copy it." : "Copied.")));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { clearTimeout(timer); settling = 0; writing = null; open = ""; say(""); });

  return {
    render,
    /**
     * @param {string} [to] the list to open; the last one otherwise
     * @param {string} [words] what was just put on it, with a way back
     */
    open(to, words) { if (to) list = to; writing = null; settling = 0; if (!root.open) root.showModal(); render(); if (words) { say(words, { undo: book().canUndo }); kept(); } },
    /** Says a line under the open list, with a way back. */
    tell(words) { if (root.open) say(words, { undo: book().canUndo }); },
    get isOpen() { return root.open; },
  };
}
