/**
 * DICTIONARY-1: the page of a word. Its neighbours stand around it like stars:
 * what is alike in blue, what is opposite in gold, what it is a kind of above.
 * A press on any of them goes there. Nothing is sent and nothing is kept.
 */
import { EDITION, KINDS, sameKey, wordFor } from "./words-book.mjs";
import { counts, saidAs } from "./words-sound.mjs";
import { seatForm, startPage } from "./start-page.mjs";

const FEW = 4;
/** A slip of the fingers never leads to a word with one of these marks. */
const RUDE = new Set(["vulgar", "offensive"]);
/** Letters of its longest piece, so that a word in large letters is never cut in two. */
const longest = word => Math.max(4, ...word.split(/[\s-]+/).map(piece => piece.length));
/** Where the stars stand, in hundredths of the map. The middle is the word's own. */
const SIDES = Object.freeze([[18, 38], [82, 38], [18, 62], [82, 62], [25, 22], [75, 22], [25, 78], [75, 78]]);

/**
 * The neighbours of one meaning, each with its place. Pure, so it can be tested.
 * @returns {{word: string, kind: "like" | "against" | "wide", x: number, y: number}[]}
 */
export function starsAround(word, sense, narrow = false) {
  const fits = each => each.length <= (narrow ? 15 : 20), seen = new Set([word.toLowerCase()]), fresh = words => (words ?? []).filter(each => fits(each) && !seen.has(each.toLowerCase()) && seen.add(each.toLowerCase()));
  const wide = fresh(sense.b).slice(0, 1), against = fresh(sense.o?.length ? sense.o : sense.f).slice(0, 1), like = fresh([...(sense.s ?? []), ...(sense.n ?? []), ...(sense.u ?? [])]).slice(0, SIDES.length);
  return [...wide.map(each => ({ word: each, kind: "wide", x: 50, y: 14 })), ...like.map((each, at) => ({ word: each, kind: "like", x: SIDES[at][0], y: SIDES[at][1] })), ...against.map(each => ({ word: each, kind: "against", x: 50, y: 86 }))];
}

/** Where two, three and four stars stand, so that a word with few neighbours has an even map as well. */
const FEW_SIDES = Object.freeze({ 2: [[50, 14], [50, 86]], 3: [[50, 14], [20, 70], [80, 70]], 4: [[50, 14], [18, 50], [82, 50], [50, 86]] });

/**
 * WORD-MAP-1: the map of a whole word. The first meaning with several neighbours, else the one with the most, and then
 * the words of its family join it. Pure, so it can be tested.
 */
export function mapOf(word, senses, family = [], narrow = false) {
  const maps = senses.map(sense => starsAround(word, sense, narrow)), best = maps.find(each => each.length > 2) ?? maps.reduce((most, each) => each.length > most.length ? each : most, maps[0] ?? []);
  if (best.length > 3) return best;
  const seen = new Set([word, ...best.map(star => star.word)].map(each => each.toLowerCase())), kin = family.filter(each => each.length <= (narrow ? 15 : 20) && !seen.has(each.toLowerCase()) && seen.add(each.toLowerCase())).slice(0, 4 - best.length);
  // "a kind of" stays on top and the opposite below everything else.
  const all = [...best.filter(star => star.kind === "wide"), ...best.filter(star => star.kind === "like"), ...kin.map(each => ({ word: each, kind: "family" })), ...best.filter(star => star.kind === "against")];
  return all.map((star, at) => { const [x, y] = FEW_SIDES[all.length]?.[at] ?? [50, star.kind === "wide" ? 14 : 86]; return { ...star, x, y }; });
}

/** Where the words nearly spelled like a lost one stand, for one of them, two, three and four. */
const NEAR_SIDES = Object.freeze([[[50, 20]], [[22, 30], [78, 30]], [[50, 18], [20, 68], [80, 68]], SIDES.slice(0, 4)]);

/**
 * WORD-LOST-1: a word cut where it differs from what was typed, so that the slip can be seen. Pure, so it can be tested.
 * @returns {{text: string, other: boolean}[]} joined, they are the word again
 */
export function slips(typed, word) {
  const a = [...typed.toLowerCase()], b = [...word.toLowerCase()], own = [...word], same = Array.from({ length: a.length + 1 }, () => new Uint8Array(b.length + 1)), out = [];
  if (own.length !== b.length) return [{ text: word, other: false }];
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) same[i][j] = a[i] === b[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
  for (let i = 0, j = 0; j < b.length;) {
    const hit = a[i] === b[j]; if (!hit && i < a.length && same[i + 1][j] >= same[i][j + 1]) { i++; continue; }
    if (out.at(-1)?.other === !hit) out.at(-1).text += own[j]; else out.push({ text: own[j], other: !hit }); j++; if (hit) i++;
  }
  return out;
}

/**
 * @param host.speak(text) says it aloud and resolves to "silent" when she has no voice here
 * @param host.ask(word) puts a question about it in the Ask bar
 */
export function createWordsView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-word]")].map(node => [node.dataset.word, node])), bar = root.querySelector(".pulse-bar");
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className) => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const link = word => { const node = button(word, () => void show(word), "word-link"); node.translate = false; return node; };
  let asked = 0, typed = 0, held = "", now = null, lost = "", saying = 0; const before = [];

  function say(text, tone = "", ...more) { ui.said.replaceChildren(text, ...more); ui.said.dataset.tone = tone; }
  function closeList() { typed++; ui.begins.hidden = true; ui.begins.replaceChildren(); }
  function stage(name) { root.dataset.stage = name; seatForm(ui.form, bar, name === "start" ? ui.start : null); if (name !== "start") bar.querySelector("h2").after(ui.form); }

  async function start() {
    const mine = ++asked, word = wordFor(host.now()); now = null; lost = ""; before.length = 0; stage("start"); say("");
    const idea = (title, line, act, tag) => ({ title, line, act, tag });
    const page = startPage(document, { picture: "words", title: "Find the right word", words: "What it means, other words for it, how it is said and what rhymes. With no internet.",
      ideas: [idea("A word for today", "", () => void show(word), word), idea("Other words for “happy”", "", () => void show("happy")), idea("The opposite of “brave”", "", () => void show("brave"))] });
    page.querySelector(".start-idea em").translate = false; ui.start.replaceChildren(page); seatForm(ui.form, bar, ui.start);
    // Each card shows a little of what it opens, when the word's file has been read.
    const read = each => host.book.find(each).then(found => found?.parts[0].s[0], () => null), cards = [...page.querySelectorAll(".start-idea")];
    const fill = (card, ...lines) => { if (mine === asked) (card.querySelector("strong, b")?.parentNode ?? card).append(...lines.map(([tag, text]) => { const line = make(tag, "", text); line.translate = false; return line; })); };
    const near = (sense, each, kind) => starsAround(each, sense, true).filter(star => star.kind === kind).map(star => star.word);
    await Promise.all([
      read(word).then(sense => { if (sense) fill(cards[0], ["small", sense.d]); }),
      read("happy").then(sense => { if (sense) fill(cards[1], ["em", near(sense, "happy", "like").slice(0, 3).join(", ")], ["small", sense.d]); }),
      read("brave").then(async sense => { const [far] = sense ? near(sense, "brave", "against") : [], meaning = far && await read(far); if (meaning) fill(cards[2], ["em", far], ["small", meaning.d]); }),
    ]);
  }

  function drawStars(word, stars) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", "0 0 100 100"); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
    for (const star of stars) for (const part of ["rod", "shine"]) { const line = document.createElementNS("http://www.w3.org/2000/svg", "path"); line.setAttribute("d", `M50 50L${star.x} ${star.y}`); line.dataset.kind = star.kind; line.dataset.part = part; svg.append(line); }
    ui.map.hidden = !stars.length; const self = make("strong", "word-self", word); self.dataset.long = String(word.length > 11); self.style.setProperty("--long", longest(word));
    ui.map.replaceChildren(svg, self, ...stars.map(star => {
      const node = button("", () => void show(star.word), "word-star"); node.dataset.kind = star.kind; node.dataset.side = star.y < 50 ? "above" : "below"; node.style.left = `${star.x}%`; node.style.top = `${star.y}%`;
      if (star.kind !== "like") { const small = make("small", "", { wide: "a kind of", family: "same family" }[star.kind] ?? "opposite"); node.append(small); }
      node.append(make("span", "", star.word)); return node;
    }));
  }
  const row = (label, words, tone = "") => { const line = make("p", "word-row"); line.dataset.tone = tone; line.append(make("span", "", label), ...words.map(link)); return line; };
  function meaning(sense) {
    const item = make("li"), said = make("p", "word-means", sense.d); said.translate = false; item.append(said);
    if (sense.l?.length) { const marks = make("p", "word-marks"); marks.append(...sense.l.map(each => make("span", "", each))); item.append(marks); }
    for (const each of sense.e ?? []) { const line = make("p", "word-says", `“${each}”`); line.translate = false; item.append(line); }
    const alike = [...(sense.s ?? []), ...(sense.n ?? [])].slice(0, 8);
    if (alike.length) item.append(row("Similar", alike)); if (sense.o?.length || sense.f?.length) item.append(row("Opposite", sense.o ?? sense.f, "against"));
    return item;
  }
  const goBack = () => { if (!before.length) return []; const back = button(`Back to ${before.at(-1)}`, () => { const last = before.pop(); if (last) void show(last, false); }); back.dataset.word = "back"; return [back]; };
  /** WORD-LOST-1: what was typed gets the page, never the word before it: what is spelled nearly like it, or how to go on. */
  function drawLost(word, close) {
    const head = make("header"), name = make("h3", "", word), line = make("p", "word-of", "This word is not in the dictionary."), acts = make("div", "word-acts"); name.id = "word-name"; name.style.setProperty("--long", longest(word)); name.tabIndex = -1; name.translate = false; line.id = "word-lost"; name.setAttribute("aria-describedby", line.id); head.append(name);
    acts.append(button("Ask Athena", () => { root.close(); host.ask(word); }), ...goBack());
    const list = make("ul", "word-close"); list.translate = false;
    list.append(...close.map(each => {
      const item = make("li"), go = button("", () => void show(each.word)), spelled = make("strong"); go.setAttribute("aria-label", `${each.word}. ${each.means}`);
      spelled.append(...slips(word, each.word).map(part => make(part.other ? "mark" : "span", "", part.text))); go.append(spelled, make("span", "word-means", each.means)); item.append(go); return item;
    }));
    ui.paper.replaceChildren(head, line, ...(close.length ? [make("h4", "", "Did you mean"), list] : [make("p", "word-of", "It may be a name, a new word or a word from another language.")]), acts);
    drawStars(word, close.map((each, at) => ({ word: each.word, kind: "like", x: NEAR_SIDES[close.length - 1][at][0], y: NEAR_SIDES[close.length - 1][at][1] })));
  }
  function draw(found) {
    const { word, parts, of, form } = found, head = make("header"), name = make("h3", "", word), sound = parts.find(part => part.i)?.i; name.id = "word-name"; name.style.setProperty("--long", longest(word)); name.tabIndex = -1; name.translate = false; head.append(name);
    if (sound) { const line = make("span", "word-sound", `/${sound}/`); line.translate = false; line.setAttribute("aria-hidden", "true"); head.append(line); }
    const hear = button("Hear it", async () => {
      const mine = ++saying; host.hush(); const how = await host.speak(`${word}. ${parts[0].s[0].d}.`);
      if (mine === saying && how === "silent" && now === found) say("Her voice is not available right now.", "error");
    }); hear.dataset.word = "hear"; const acts = make("div", "word-acts"); acts.append(hear); head.append(acts);
    acts.append(...goBack());
    const kinds = parts.flatMap(part => {
      const list = make("ol", "word-senses"), few = part.s.slice(0, FEW), rest = part.s.slice(FEW), title = make("h4"); title.append(make("span", "", KINDS[part.p])); if (part.w !== word) { const other = make("b", "", part.w); other.translate = false; title.prepend(other, " "); }
      list.append(...few.map(meaning)); if (part.s.length === 1) list.dataset.one = "";
      if (!rest.length) return [title, list];
      const more = button(rest.length === 1 ? "One more meaning" : `${rest.length} more meanings`, () => { const first = rest.map(meaning); list.append(...first); more.remove(); first[0].tabIndex = -1; first[0].focus({ preventScroll: true }); }, "word-more"); return [title, list, more];
    });
    const more = make("div", "word-more-of"); more.hidden = true;
    const family = [...new Set(parts.flatMap(part => part.s.flatMap(sense => sense.r ?? [])))].slice(0, 6), foot = [];
    if (family.length) foot.push(row("Same family", family)); if (of.length) foot.push(row("Also a form of", of));
    foot.push(make("p", "word-source", `${EDITION}, from Princeton's WordNet.`));
    ui.paper.replaceChildren(head, more, ...kinds, ...foot); void besides(found, more);
    drawStars(word, mapOf(word, parts[0].s, family, root.clientWidth < 760));
    if (form && form !== word.toLowerCase()) { say(""); const line = make("p", "word-of"); const own = make("b", "", form); own.translate = false; line.append(own, " ", make("span", "", "is a form of this word.")); head.after(line); }
  }
  /** WORDS-MORE-1: how it is said, its forms and what rhymes, once the sounds are read. Without them the page is as it was. */
  async function besides(found, place) {
    let says = null, forms = [], full = [];
    try { says = await host.sounds.says(found.word); forms = await host.forms(found, says, host.book); 
      // Only what the Dictionary has a page for: "him" rhymes with "swim", but leads nowhere.
      for (const each of says ? (await host.sounds.rhymes(found.word, 14))?.full ?? [] : []) if (full.length < 7 && now === found && await host.book.find(each.word)) full.push(each.word);
    } catch { /* the meanings are there */ }
    if (now !== found) return;
    const line = (label, ...values) => { const row = make("p", "word-row"), box = make("b"); box.translate = false; box.append(...values); row.append(make("span", "", label), box); return row; }, rows = [];
    if (says) { const can = counts(says); const ways = saidAs(says).join(" / "); if (ways.toLowerCase() !== found.word.toLowerCase()) rows.push(line("Say it", ways)); rows.push(line("Syllables", can.join(" / "))); }
    if (forms.length) rows.push(line("Forms", forms.map(([, words]) => words).join("; ")));
    if (full.length) rows.push(line("Rhymes", ...full.map(link)));
    place.replaceChildren(...rows); place.hidden = !rows.length;
  }
  /** Looks a word up and shows it. Shared by the box, a star, a link and the chat. */
  async function show(word, keep = true) {
    const mine = ++asked, was = now?.word; closeList(); saying++; host.hush(); word = word.trim(); if (!word) return;
    let found = null, close = [];
    try { found = await host.book.find(word) ?? await host.book.find(word.normalize("NFD").replace(/\p{M}/gu, "")); if (!found) for (const each of await host.book.near(word, 8)) { const sense = (await host.book.find(each))?.parts[0].s[0]; if (sense && close.length < 4 && !sense.l?.some(mark => RUDE.has(mark))) close.push({ word: each, means: sense.d }); } } catch { if (mine === asked) say("The dictionary did not load. Close this page and open it again.", "error"); return; }
    if (mine !== asked || !root.open) return;
    if (!found) {
      if (keep && was) { before.push(was); if (before.length > 30) before.shift(); }
      now = null; lost = word; say(""); stage("lost"); drawLost(word, close); ui.read.scrollTop = 0; ui.paper.querySelector("h3").focus({ preventScroll: true }); return;
    }
    if (keep && was && was !== found.word) { before.push(was); if (before.length > 30) before.shift(); }
    now = found; lost = ""; held = found.word; say(""); stage("read"); draw(found); ui.field.value = ""; ui.read.scrollTop = 0; ui.paper.querySelector("h3").focus({ preventScroll: true });
  }
  async function begins() {
    const mine = ++typed, text = ui.field.value, words = await host.book.begins(text).catch(() => []); if (mine !== typed) return;
    const some = words.filter(word => !sameKey(word, text)); ui.begins.hidden = !some.length;
    ui.begins.replaceChildren(...some.map(word => { const item = make("li"); item.append(button(word, () => void show(word))); return item; }));
  }

  ui.form.addEventListener("submit", event => { event.preventDefault(); void show(ui.field.value); });
  ui.field.addEventListener("input", () => void begins());
  ui.form.addEventListener("focusout", event => { if (!ui.form.contains(event.relatedTarget)) closeList(); });
  ui.form.addEventListener("keydown", event => {
    const all = [...ui.begins.querySelectorAll("button")], at = all.indexOf(document.activeElement); if (ui.begins.hidden) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeList(); ui.field.focus(); }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); const next = at + (event.key === "ArrowDown" ? 1 : -1); (all[next] ?? ui.field).focus(); }
  });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { asked++; saying++; closeList(); host.hush(); ui.field.value = ""; now = null; lost = ""; before.length = 0; });

  /* asked in English only */
  /** WORD-REAL-1: what was said in the chat over this page. @returns her words, or "" when it does not fit */
  async function does({ do: what, word = "" }) {
    if (!root.open) root.showModal();
    if (what === "look") { await show(word); return now?.word ?? ""; }
    if (what === "close") { root.close(); return "All right."; }
    if (what === "start") { await start(); return "Here is a word for today, and two more ideas."; }
    if (what === "back") { const last = before.pop(); if (!last) { await start(); return "This was the first word. Here is the first page."; } await show(last, false); return `Back to **${last}**.`; }
    if (what === "hear") { ui.paper.querySelector("[data-word=hear]")?.click(); return now ? "Listen." : ""; }
    if (what === "more") { const more = [...ui.paper.querySelectorAll(".word-more")]; for (const each of more) each.click(); return now ? more.length ? "All its meanings are open now." : "These are all the meanings there are." : ""; }
    return "";
  }
  /* for every language */

  return {
    does, get isOpen() { return root.open; }, get stands() { return { word: root.open && now ? now.word : "" }; },
    /** The word the chat spoke about last: the page opens at it. */
    hold(word) { held = word; },
    async open(word = held) { if (!root.open) root.showModal(); if (word) await show(word); if (!now && !lost) await start(); },
  };
}
