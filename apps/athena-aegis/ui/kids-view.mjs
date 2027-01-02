/**
 * KIDS-1: the kids' corner. Letters, numbers and shapes to trace, colors,
 * pictures drawn in steps, and a game that asks for one of them. She says
 * everything aloud, for the children who come here cannot read yet; the same
 * words stand below the sheet.
 */
import { DRAWINGS } from "./kids-drawings.mjs";
import { createPad, node, sketch, wayOf } from "./kids-pad.mjs";
import { createKidsStars } from "./kids-source.mjs";
import { SHAPES, cleanName, pointsOf, strokesOf, strokesOfAll } from "./kids-strokes.mjs";
import { kidsWords, plainName } from "./kids-words.mjs";
import { plainTrouble } from "./trouble.mjs";

const PAINTS = ["#ff8a80", "#ffb45c", "#ffd84d", "#7fdc8c", "#6cc4ff", "#b79bff", "#ff9ccb"], INKS = [...PAINTS, "#ffffff"];
const THINGS = ["apple", "fish", "shape:star", "flower", "butterfly", "banana", "egg", "strawberry", "moon", "leaf"];
const TABS = ["letters", "numbers", "shapes", "colors", "draw"], ROUNDS = 5;
/** Letters that look alike are not asked for next to each other. */
const ALIKE = ["bdpq", "ilj", "mnhu", "ceo", "vwy", "ft"];
/** The picture of a toy by the name of a doodle, or "shape:star". */
export const toyOf = name => `./assets/toys/${name.replace(/\W/g, "_")}.webp`;
const lines = strokes => strokes.map(stroke => pointsOf(stroke));

/** @param host {storage, language, random, motion(), speak(text), hush(), tone(name), save(name, bytes) or null: a child's profile writes no files} */
export function createKidsView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-kids]")].map(each => [each.dataset.kids, each])), tabs = [...root.querySelectorAll("[data-kids-tab]")];
  const words = kidsWords(host.language), random = host.random ?? Math.random; let stars = createKidsStars(host.storage), tab = "letters", item = "", drawn = "", small = false, naming = null, step = 0, game = null, turn = 0;
  const make = (name, className = "", ...inside) => { const made = document.createElement(name); if (className) made.className = className; made.append(...inside); return made; };
  const any = list => list[Math.floor(random() * list.length)], wait = time => new Promise(done => setTimeout(done, time));
  const itemsOf = which => which === "letters" ? words.letters.map(each => each.letter) : which === "numbers" ? words.numbers.map((_, at) => String(at)) : Object.keys(which === "shapes" ? SHAPES : which === "colors" ? words.colors : DRAWINGS);
  const paintOf = (which, one) => which === "colors" ? words.colors[one].paint : PAINTS[Math.max(0, itemsOf(which).indexOf(one)) % PAINTS.length];
  const pad = createPad(ui.sheet, { stroke: () => host.tone("place"), done: finished, ink: tools });

  /** Whatever was being said or counted is over. */
  const fresh = () => { host.hush(); return ++turn; };
  async function say(text, { quiet = false } = {}) { const mine = fresh(); ui.said.textContent = text; if (!quiet) await host.speak(text); return mine === turn; }

  // ── The page of cards ───────────────────────────────────────
  function card(id, label, paint, ...inside) {
    const button = make("button", "kids-card", ...inside); button.type = "button"; button.style.setProperty("--paint", paint); button.setAttribute("aria-label", label); button.dataset.item = id;
    if (stars.has(`${tab}:${id}`)) { button.dataset.star = ""; button.append(sketch(document, lines(SHAPES.star), { wide: 9, className: "kids-star", fill: "currentColor" })); }
    button.addEventListener("click", () => open(id)); return button;
  }
  const glyph = (text, options) => sketch(document, lines(strokesOfAll(text)), { wide: 11, box: { x: -4, y: -28, w: 108 + 88 * ([...text].length - 1), h: 172 }, ...options });
  function cards() {
    if (tab === "letters") return [...words.letters.map(({ letter }) => card(letter, `${letter} ${letter.toLowerCase()}`, paintOf(tab, letter), glyph(letter), glyph(letter.toLowerCase())))];
    if (tab === "numbers") return words.numbers.map((name, at) => card(String(at), name, paintOf(tab, String(at)), glyph(String(at), { box: { x: -4, y: -12, w: 108 + 88 * (at > 9), h: 124 } })));
    if (tab === "shapes") return Object.entries(words.shapes).map(([id, { name }]) => card(id, plainName(name), paintOf(tab, id), picture(`shape:${id}`), make("span", "", plainName(name))));
    if (tab === "colors") return Object.entries(words.colors).map(([id, { name, paint }]) => card(id, plainName(name), paint, picture(`paint:${id}`), make("span", "", plainName(name))));
    const blank = card("free", words.say("free"), "#ffffff", make("i", "kids-blank"), make("span", "", words.say("free")));
    return [...Object.entries(DRAWINGS).map(([id, steps]) => card(id, plainName(words.pictures[id]), paintOf(tab, id), sketch(document, steps.flatMap(([, strokes]) => lines(strokes)), { wide: 3 }), make("span", "", plainName(words.pictures[id])))), blank];
  }
  function show(which) {
    for (const part of ["pick", "lesson", "game"]) ui[part].hidden = part !== which; root.dataset.part = which;
    for (const each of tabs) each.setAttribute("aria-pressed", String(each.dataset.kidsTab === tab));
  }
  function pick(to = tab) {
    fresh(); pad.stop(); tab = to; game = null; naming = null; ui.nameForm.hidden = true;
    ui.cards.dataset.tab = tab; ui.cards.replaceChildren(...cards()); ui.play.hidden = tab === "draw"; ui.nameOpen.hidden = tab !== "letters"; show("pick"); ui.pick.scrollTop = 0;
  }

  // ── One of them, large ──────────────────────────────────────
  /** TOYS-3D-1: every picture is a toy (release/abilities/toys.py). The name stands beside it, so it has no words of its own. */
  const picture = name => Object.assign(make("img", "kids-toy"), { src: toyOf(name), alt: "", draggable: false, decoding: "async" });
  function open(id) {
    item = id; naming = null; small = false; step = 0; show("lesson"); if (tab === "draw") { pad.draw({ fresh: true, again: id === drawn }); drawn = id; } lesson(); void introduce(); ui.sheet.focus({ preventScroll: true });
  }
  const letterOf = () => words.letters.find(each => each.letter === item), sign = () => naming ? naming[step] : small ? item.toLowerCase() : item;
  function lesson() {
    const paint = naming ? PAINTS[step % PAINTS.length] : paintOf(tab, item); root.style.setProperty("--paint", paint); delete root.dataset.won; ui.lesson.dataset.tab = tab;
    ui.sizes.hidden = tab !== "letters" || !!naming; ui.big.textContent = item; ui.small.textContent = item.toLowerCase(); ui.big.setAttribute("aria-pressed", String(!small)); ui.small.setAttribute("aria-pressed", String(small));
    ui.look.replaceChildren(); ui.look.dataset.many = ""; ui.word.textContent = ""; ui.mix.replaceChildren();
    if (naming) { ui.word.append(...[...naming].map((letter, at) => { const one = make("span", "", letter); if (at === step) one.dataset.now = ""; else if (at < step) one.dataset.done = ""; return one; })); pad.trace(strokesOf(sign()), { color: paint, lines: true, box: { x: -30, y: -34, w: 160, h: 180 } }); }
    else if (tab === "letters") { const { word, picture: name } = letterOf(); ui.look.append(picture(name)); ui.word.textContent = word; pad.trace(strokesOf(sign()), { color: paint, lines: true, box: { x: -30, y: -34, w: 160, h: 180 } }); }
    else if (tab === "numbers") {
      const count = Number(item), thing = THINGS[count % THINGS.length]; ui.look.dataset.many = count > 10 ? "20" : count > 4 ? "10" : "4"; ui.word.textContent = words.numbers[count];
      ui.look.append(...Array.from({ length: count }, (_, at) => { const one = make("button", "kids-thing", picture(thing), make("b", "", String(at + 1))); one.type = "button"; one.setAttribute("aria-label", String(at + 1)); one.addEventListener("click", () => { one.dataset.lit = ""; void say(plainName(words.numbers[ui.look.querySelectorAll("[data-lit]").length])); one.lastChild.textContent = ui.look.querySelectorAll("[data-lit]").length; }, { once: true }); return one; }));
      pad.trace(strokesOfAll(item), { color: paint, lines: true });
    } else if (tab === "shapes") { ui.look.append(picture(`shape:${item}`)); ui.word.textContent = plainName(words.shapes[item].name); pad.trace(SHAPES[item], { color: paint }); }
    else if (tab === "colors") {
      const { name, picture: like, mix } = words.colors[item]; ui.word.textContent = plainName(name);
      const image = (name, x, y, size) => node(document, "image", { href: toyOf(name), x, y, width: size, height: size });
      pad.still({ x: -8, y: -8, w: 116, h: 116 }, image(`paint:${item}`, -6, -6, 112), node(document, "ellipse", { class: "kids-shade", cx: 51, cy: 79, rx: 26, ry: 5 }), image(like, 18, 16, 66));
      if (mix) ui.mix.append(...[mix[0], "+", mix[1], "=", item].map(part => { if (part.length === 1) return make("span", "", part); return picture(`paint:${part}`); }));
    } else guide();
    ui.lesson.setAttribute("aria-label", ui.word.textContent); tools();
  }
  const drawing = () => tab === "draw" && item !== "free" ? DRAWINGS[item] : null, last = () => step >= (drawing()?.length ?? 1) - 1;
  function guide() {
    const steps = drawing(); if (!steps) { pad.guide([], []); return; }
    pad.guide(steps.slice(0, step).flatMap(([, strokes]) => strokes), root.dataset.won === undefined ? steps[step][1] : []);
    ui.word.append(...steps.map((_, at) => { const dot = make("i", "kids-dot"); if (at < step) dot.dataset.done = ""; if (at === step) dot.dataset.now = ""; return dot; }));
  }
  /** The buttons that go with what is on the sheet. */
  function tools() {
    const draws = tab === "draw", won = root.dataset.won !== undefined, traced = !draws && tab !== "colors", all = itemsOf(tab), at = all.indexOf(item);
    ui.how.hidden = ui.again.hidden = !traced; ui.undo.hidden = ui.clear.hidden = ui.paints.hidden = !draws; ui.undo.disabled = !pad.undoable; ui.clear.disabled = ui.keep.disabled = !pad.inked; ui.keep.hidden = !host.save || !draws || !!drawing() && !won;
    ui.count.hidden = tab !== "numbers" || item === "0"; ui.back.disabled = !naming && !draws && at <= 0; ui.back.hidden = !!naming || draws && (!drawing() || !step || won); ui.next.hidden = draws && !drawing();
    ui.next.textContent = naming ? step < naming.length - 1 ? "Next letter" : "Write it again" : draws ? won ? "Another picture" : last() ? "I'm done" : "Next step" : tab === "letters" && !small ? "Now the small one" : "Next";
    ui.back.textContent = draws ? "One step back" : "Before";
    // Gold once the letter is written; until then the way on is there, and quiet.
    ui.next.classList.toggle("kids-gold", draws || won || tab === "colors");
  }
  const sentence = () => {
    if (naming) return naming[step].toLocaleUpperCase() + "."; if (tab === "letters") return words.say("as", item, letterOf().word); if (tab === "numbers") return plainName(words.numbers[item]) + ".";
    if (tab === "shapes") return words.shapes[item].fact; if (tab === "colors") return words.colors[item].fact;
    return !drawing() ? words.say("free") : step >= drawing().length ? words.say("drew", words.pictures[item]) : step ? words.parts[drawing()[step][0]] + "." : `${words.say("letsDraw", words.pictures[item])} ${words.parts[drawing()[0][0]]}.`;
  };
  const introduce = () => say(sentence());
  function finished() {
    const first = naming ? naming.length - 1 === step && stars.add("letters:name") : stars.add(`${tab}:${sign()}`); root.dataset.won = ""; host.tone(first ? "answer" : "keep"); burst(); tools();
    const done = naming ? step === naming.length - 1 ? words.say("named", naming) : "" : tab === "letters" ? words.say("wrote", item) : tab === "numbers" ? words.say("counted", words.numbers[item]) : tab === "draw" ? words.say("drew", words.pictures[item]) : words.shapes[item].fact;
    void say([any(words.praise), done].filter(Boolean).join(" ")); ui.next.focus({ preventScroll: true });
  }
  function burst() {
    ui.stars.replaceChildren(); if (!host.motion()) return;
    ui.stars.append(...Array.from({ length: 14 }, (_, at) => { const one = sketch(document, lines(SHAPES.star), { wide: 6, fill: "currentColor" }), way = at / 14 * Math.PI * 2 + random() * .4, far = 24 + random() * 22; one.style.cssText = `--x:${Math.cos(way) * far}cqmin;--y:${Math.sin(way) * far}cqmin;--late:${random() * .18}s;color:${PAINTS[at % PAINTS.length]}`; return one; }));
  }
  function forward() {
    const won = root.dataset.won !== undefined;
    if (naming) { step = step < naming.length - 1 ? step + 1 : 0; lesson(); return void introduce(); }
    if (tab === "draw") { if (won) return pick(); if (last()) { step = drawing().length; ui.word.replaceChildren(); pad.guide([], []); return finished(); } step++; ui.word.replaceChildren(); guide(); tools(); return void introduce(); }
    if (tab === "letters" && !small) { small = true; lesson(); return void introduce(); }
    const all = itemsOf(tab); open(all[(all.indexOf(item) + 1) % all.length]);
  }
  function backward() {
    if (tab === "draw") { step--; ui.word.replaceChildren(); guide(); tools(); return void introduce(); }
    if (small) { small = false; lesson(); return void introduce(); } const all = itemsOf(tab); open(all[Math.max(0, all.indexOf(item) - 1)]);
  }
  /** One after the other lights up while she counts. */
  async function count() {
    const things = [...ui.look.children], mine = fresh(); for (const thing of things) delete thing.dataset.lit;
    for (const [at, thing] of things.entries()) {
      if (mine !== turn) return; thing.dataset.lit = ""; thing.lastChild.textContent = at + 1; const name = plainName(words.numbers[at + 1]) + "."; ui.said.textContent = name; await Promise.all([host.speak(name), wait(620)]);
    }
  }
  async function keep() {
    const canvas = pad.picture(); if (!canvas) return;
    try { const blob = await new Promise(done => canvas.toBlob(done, "image/png")); if (await host.save(`${item === "free" ? "drawing" : item}.png`, new Uint8Array(await blob.arrayBuffer()))) ui.said.textContent = "Saved as a picture."; } catch (error) { ui.said.textContent = plainTrouble(error); }
  }

  // ── The own name ────────────────────────────────────────────
  function askName() { ui.nameForm.hidden = false; ui.name.value = stars.name; ui.name.focus(); ui.name.select(); }
  function writeName(text) { const name = cleanName(text); if (!name) { ui.name.focus(); return; } stars.name = name; ui.nameForm.hidden = true; tab = "letters"; naming = name; step = 0; small = false; show("lesson"); lesson(); void introduce(); }

  // ── Find it ─────────────────────────────────────────────────
  function play() { const all = itemsOf(tab).filter(id => tab !== "numbers" || Number(id) > 0 && Number(id) <= 10), bag = [...all].sort(() => random() - .5); game = { all, ask: bag.slice(0, ROUNDS), round: 0 }; show("game"); round(); }
  function round() {
    const right = game.ask[game.round], alike = id => tab === "letters" && ALIKE.some(group => group.includes(id.toLowerCase()) && group.includes(right.toLowerCase())) || tab === "numbers" && Math.abs(id - right) === 1 && Number(right) > 5;
    const others = game.all.filter(id => id !== right && !alike(id)).sort(() => random() - .5).slice(0, 3), four = [right, ...others].sort(() => random() - .5); game.over = false;
    ui.tiles.dataset.tab = tab; ui.tiles.replaceChildren(...four.map(id => {
      const button = make("button", "kids-tile"); button.type = "button"; button.dataset.item = id; button.style.setProperty("--paint", tab === "colors" ? words.colors[id].paint : PAINTS[four.indexOf(id) * 2 % PAINTS.length]);
      // The small letter is looked for by its capital, a number by counting: pressing the same sign twice would teach nothing.
      if (tab === "letters") { button.append(glyph(id.toLowerCase())); button.setAttribute("aria-label", id.toLowerCase()); }
      else if (tab === "numbers") { const group = make("span", "kids-group", ...Array.from({ length: Number(id) }, () => picture(THINGS[game.round % THINGS.length]))); group.dataset.many = id; button.append(group); button.setAttribute("aria-label", words.numbers[id]); }
      else if (tab === "shapes") { button.append(picture(`shape:${id}`)); button.setAttribute("aria-label", plainName(words.shapes[id].name)); }
      else { button.append(picture(`paint:${id}`)); button.setAttribute("aria-label", plainName(words.colors[id].name)); }
      button.addEventListener("click", () => void answer(button, id, right)); return button;
    }));
    ui.round.replaceChildren(...game.ask.map((_, at) => { const dot = make("i", "kids-dot"); if (at < game.round) dot.dataset.done = ""; if (at === game.round) dot.dataset.now = ""; return dot; })); ui.more.hidden = true; ui.listen.hidden = false; void ask();
  }
  const question = id => tab === "letters" ? words.say("findLetter", id) : tab === "numbers" ? words.say("findNumber", words.numbers[id]) : tab === "shapes" ? words.say("find", words.shapes[id].name) : words.say("findColor", words.colors[id].name);
  async function tell(text) { const mine = fresh(); ui.ask.textContent = text; await host.speak(text); return mine === turn; }
  const ask = () => tell(question(game.ask[game.round]));
  async function answer(button, id, right) {
    if (!game || game.over || button.dataset.wrong !== undefined) return;
    if (id !== right) { button.dataset.wrong = ""; button.setAttribute("aria-disabled", "true"); return void tell(tab === "letters" ? words.say("thatLetter", id) : tab === "numbers" ? words.say("thatNumber", words.numbers[id]) : words.say("notThat")); }
    const mine = game; game.over = true; button.dataset.right = ""; host.tone("keep"); const end = game.round === ROUNDS - 1;
    const [went] = await Promise.all([tell(end ? words.say("all") : any(words.praise)), wait(1100)]); if (!went || game !== mine) return;
    if (end) { host.tone("answer"); ui.round.replaceChildren(...game.ask.map(() => { const dot = make("i", "kids-dot"); dot.dataset.done = ""; return dot; })); ui.listen.hidden = true; ui.more.hidden = false; ui.more.focus({ preventScroll: true }); } else { game.round++; round(); }
  }

  // ── Presses ─────────────────────────────────────────────────
  for (const each of tabs) each.addEventListener("click", () => pick(each.dataset.kidsTab));
  const press = (name, does) => ui[name].addEventListener("click", does);
  press("close", () => root.close()); press("all", () => pick()); press("leave", () => pick()); press("play", play); press("more", play); press("listen", () => void ask());
  press("big", () => { small = false; lesson(); void introduce(); }); press("small", () => { small = true; lesson(); void introduce(); });
  press("hear", () => void introduce()); press("how", () => { delete root.dataset.won; tools(); pad.show(); }); press("again", () => { delete root.dataset.won; pad.again(); tools(); ui.sheet.focus({ preventScroll: true }); });
  press("count", () => void count()); press("next", forward); press("back", backward); press("undo", () => { pad.undo(); tools(); }); press("clear", () => { pad.clear(); tools(); }); press("keep", () => void keep());
  press("nameOpen", askName); ui.nameForm.addEventListener("submit", event => { event.preventDefault(); writeName(ui.name.value); });
  ui.paints.append(...INKS.map((paint, at) => { const one = make("button", "kids-dip"); one.type = "button"; one.style.setProperty("--paint", paint); one.setAttribute("aria-label", plainName([words.colors.red, words.colors.orange, words.colors.yellow, words.colors.green, words.colors.blue, words.colors.purple, words.colors.pink, words.colors.white][at].name)); one.addEventListener("click", () => use(paint)); return one; }));
  function use(paint) { pad.paint = paint; for (const [at, one] of [...ui.paints.children].entries()) one.setAttribute("aria-pressed", String(INKS[at] === paint)); }
  use(INKS[2]);
  root.addEventListener("close", () => { fresh(); pad.stop(); });

  // ── Told by voice or in the chat (LEARN-REAL-1) ───────────────
  /* asked in English only */
  /** Does it, and gives the words for the chat. What the page says aloud itself is not said twice. */
  async function does({ do: what, whole = false, tab: to, to: page, item: one, name, small: little, paint: named, near: shown, say: told }) {
    if (!root.open) { root.showModal(); pick("letters"); } const aloud = text => ({ say: text, quiet: true });
    if (what === "page") { if (!(shown && root.dataset.part === "lesson")) pick(page); return told ?? { letters: "Here are the letters. Press one, or say it: “the letter B”.", numbers: "Here are the numbers. Press one, or say it.", shapes: "Here are the shapes. Press one, or say it.", colors: "Here are the colors. Press one, or say it.", draw: "Here are the pictures. Press one, or say it: “draw a cat”." }[page]; }
    if (what === "open") { const id = to === "letters" ? one.toUpperCase() : one; if (!itemsOf(to).includes(id)) return ""; tab = to; open(id); if (to === "letters" && one !== id) { small = true; lesson(); } return aloud(sentence()); }
    if (what === "play") { play(); return aloud(ui.ask.textContent); } if (what === "close") { root.close(); return "All right. The stars are kept."; }
    if (what === "askname") { if (stars.name) { writeName(stars.name); return aloud(`${stars.name}. Trace it letter by letter.`); } pick("letters"); askName(); return "Type the name once, or tell me: “the name is Mia”."; }
    if (what === "name") { const own = cleanName(name); if (!own) return "I can't write that name with these letters."; writeName(own); return aloud(`${own}. Trace it letter by letter.`); }
    if (what === "ask") { if (!game || game.over) return ""; void ask(); return aloud(question(game.ask[game.round])); }
    if (root.dataset.part !== "lesson") return "";
    if (what === "next") { if (ui.next.hidden) return ""; if (tab === "letters" && !naming && !small && !whole) { forward(); return aloud(`Now the small ${item.toLowerCase()}.`); } if (whole && tab === "letters" && !naming) small = true; forward(); return aloud(root.dataset.part === "lesson" ? ui.said.textContent : "Here are the pictures. Pick another one."); } if (what === "back") { if (ui.back.hidden || ui.back.disabled) return "This is the first one."; backward(); return aloud(ui.said.textContent); }
    if (what === "say") { void introduce(); return aloud(sentence()); } if (what === "how") { if (ui.how.hidden) return tab === "draw" ? "Follow the light, one line after the other." : ""; ui.how.click(); return "Watch the light. It goes the way the hand goes."; }
    if (what === "again") { if (tab === "draw") { if (pad.inked) { pad.clear(); tools(); } return "The sheet is empty again."; } if (ui.again.hidden) return ""; ui.again.click(); return "Once more. Follow the light."; }
    if (what === "undo") { if (ui.undo.hidden || !pad.undoable) return "There is nothing to take back."; const line = pad.inked; ui.undo.click(); return line ? "The last line is gone." : "Your drawing is back."; }
    if (what === "size") { if (ui.sizes.hidden) return ""; small = little; lesson(); void introduce(); return aloud(`Here is the ${little ? "small" : "big"} ${item}.`); }
    if (what === "count") { if (ui.count.hidden) return ""; void count(); return aloud("Count with me."); }
    if (what === "keep") { if (ui.keep.hidden || !pad.inked) return tab === "draw" ? host.save ? "Draw something first, and then I can save it." : "Pictures can't be saved in a child's profile." : "Only drawings are saved as pictures. The star for this one is kept."; await keep(); return ui.said.textContent; }
    if (what === "paint") { const at = ["red", "orange", "yellow", "green", "blue", "purple", "pink", "white"].indexOf(named); if (at < 0) return `There is no ${named} here. There are red, orange, yellow, green, blue, purple, pink and white.`; use(INKS[at]); return `Now you draw in ${named}.`; }
    return "";
  }

  /* for every language */
  return {
    get isOpen() { return root.open; }, does,
    get stands() { return { part: root.dataset.part, tab, item, naming: naming ?? undefined, asking: !ui.nameForm.hidden, stars: stars.count }; },
    forget() { stars.forget(); stars = createKidsStars(host.storage); if (root.open) pick(); },
    /** @param wish {tab, item, name} from parseKidsRequest */
    open({ tab: to = tab, item: one = "", name = false } = {}) {
      if (!root.open) root.showModal(); pick(TABS.includes(to) ? to : "letters"); if (name) return askName(); if (!one) return void ui.title.focus({ preventScroll: true });
      const id = tab === "letters" ? one.toLocaleUpperCase() : one; if (!itemsOf(tab).includes(id)) return; open(id); if (tab === "letters" && one !== id) { small = true; lesson(); }
    },
  };
}
