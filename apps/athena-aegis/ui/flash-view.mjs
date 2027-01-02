/**
 * FLASH-CARDS-1: the Flash cards page. The sets, one card at a time to learn,
 * the cards of a set to read and change, and a list to paste.
 */
import { ghostLines } from "./ghost-lines.mjs";
import { factCards } from "./flash-facts.mjs";
import { deckThing } from "./flash-things.mjs";
import { FACTS, byHeart, readyFor, readyName, readySet, tonguesFor } from "./flash-ready.mjs";
import { MOST, USUAL, bornOut, cardsPrompt, makesSense, readCards, readList, wantsFacts } from "./flash-source.mjs";
import { GRADES, LIMITS, cleanCard, daysUntil, graded, loadPlanner, nextDay, practice, todays } from "./flash-store.mjs";

const MORE = 10, KEYS = Object.keys(GRADES), HAND = 9;
/** The last page names a card by the hardest answer it got. */
const WENT = { knew: "I knew it", hard: "It was hard", again: "Took a second try" };
const plural = (count, one, many) => count === 1 ? one : many;
/** When a card comes back, in a few words. */
export const dayWords = days => days < 1 ? "again today" : days === 1 ? "tomorrow" : days < 60 ? `in ${days} days` : `in ${Math.round(days / 30.4)} months`;

/** The hand on the last page: nine cards at most, each kind by its share, and none that is there left out. */
export function handOf(counts) {
  const all = counts.reduce((sum, count) => sum + count, 0), held = counts.map(count => all <= HAND ? count : count && Math.max(1, Math.round(HAND * count / all)));
  for (let over = held.reduce((sum, count) => sum + count, 0) - HAND; over > 0; over--) held[held.indexOf(Math.max(...held))]--;
  return held;
}

/**
 * @param host.flash the store, `host.now()` the time, `host.own` the app's language
 * @param host.ask(prompt, said) her model's answer, or null when she is busy; `host.stop()` ends it
 * @param host.about(topic) what an encyclopedia says about it, {title, text} or null
 * @param host.speaks() the languages she can say, `host.say(words, lang)` says them, `host.hush()` stops her
 * @param host.translate the app's language, `host.tone(name)` a small sound
 */
export function createFlashView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-fl]")].map(node => [node.dataset.fl, node])), { flash } = host, translate = host.translate ?? (words => words);
  let open = "", queue = [], sitting = [], card = null, turned = false, scheduler = null, done = 0, undo = null, asking = 0, voices = [], went = new Map(), dealt = [], prior = null;
  const make = (tag, name, words) => { const node = document.createElement(tag); if (name) node.className = name; if (words !== undefined) node.textContent = words; return node; };
  const button = (words, name, act) => { const node = make("button", name, words); node.type = "button"; node.addEventListener("click", act); return node; };
  /** Words of the owner, or in another language: never translated with the page. */
  const own = (node, words) => { node.translate = false; node.textContent = words; return node; };
  const set = () => flash.get(open), scope = () => sitting.map(id => flash.get(id)).filter(Boolean);

  function say(words = "", { tone = "", back = null } = {}) { ui.said.textContent = words; ui.said.parentElement.dataset.tone = tone; undo = back; ui.back.hidden = !back; }
  const noRoom = () => say("There is no room left to keep this. Delete a set you no longer need.", { tone: "error" });
  function show(page) { root.dataset.page = page; for (const name of ["home", "learn", "end", "edit", "paste"]) ui[name].hidden = name !== page; ui.all.hidden = page === "home"; host.hush?.(); }

  // ── The sets ──
  function home() {
    stop(); open = ""; card = null; show("home"); const now = host.now(), sets = flash.sets;
    ui.sets.replaceChildren(...sets.map(one => {
      const { due, fresh } = todays([one], now), today = due.length + fresh.length, row = make("li", "fl-set"), pile = own(make("div", "fl-deck"), ""), name = own(make("strong"), one.name), words = make("span", "fl-names"), size = own(make("small"), `${one.cards.length} ${translate(plural(one.cards.length, "card", "cards"))}`), learn = button("Learn", today ? "fl-gold" : "", () => begin([one.id])), look = button("Cards", "", () => edit(one.id));
      words.append(name, size, make("small", today ? "fl-today" : "", today ? `To learn today: ${today}` : one.cards.length ? "Done for today" : "Still empty"));
      learn.disabled = !one.cards.length; learn.setAttribute("aria-label", `${translate("Learn")}: ${one.name}`); look.setAttribute("aria-label", `${translate("Cards")}: ${one.name}`); learn.translate = look.translate = false; learn.textContent = translate("Learn"); look.textContent = translate("Cards");
      // DECK-3D-1: the set itself, as thick as it has cards, with its picture on the back of the top one. Pressing it is Learn, which has its own button for keys and readers.
      const state = today ? "due" : one.cards.some(card => card.front && card.back) ? "done" : "empty", seal = own(make("i", "fl-seal"), today ? String(today) : ""); pile.setAttribute("aria-hidden", "true"); pile.dataset.state = state; pile.style.setProperty("--thing", `url("${deckThing(one.name)}")`); pile.style.setProperty("--thick", String(Math.min(4, Math.ceil(one.cards.length / 12)))); pile.append(make("b"), seal); pile.addEventListener("click", () => one.cards.length ? begin([one.id]) : edit(one.id));
      row.append(pile, words, look, learn); return row;
    }));
    const { due, fresh } = todays(sets, now); ui.mine.hidden = !sets.length; ui.every.hidden = sets.length < 2 || !(due.length + fresh.length);
    root.dataset.any = String(!!sets.length);
  }
  function drawReady() {
    ui.tongue.replaceChildren(make("option", "", "A language"), ...tonguesFor(host.own).map(code => { const one = make("option", "", readySet(code, host.own).name.replace(/ phrases$/, "")); one.value = code; return one; })); ui.tongue.firstElementChild.value = "";
    // The lists are in English, so in another language only the state capitals stand here, as before.
    const lists = host.own === "en"; ui.capitals.hidden = lists; ui.facts.closest("label").hidden = !lists;
    ui.facts.replaceChildren(...[["", "Pick a list"], ["capitals", "US state capitals"], ...Object.entries(FACTS)].map(([id, name]) => { const one = make("option", "", name); one.value = id; return one; }));
  }
  /** A set that is ready is made once; asked for again, it is only opened. */
  function ready(id) {
    const { name, lang, cards } = id in FACTS ? { name: readyName(id), lang: "", cards: factCards(id) } : readySet(id, host.own), title = translate(name), here = flash.named(title); if (here) return begin([here.id]);
    const made = flash.add({ name: title, lang, cards }); return made ? begin([made.id]) : noRoom();
  }

  // ── Learning ──
  async function begin(ids, { more = 0, picked = null } = {}) {
    stop(); sitting = ids; done = 0; went = new Map(); say(); const now = host.now(), plan = todays(scope(), now, { more });
    queue = picked ? [...picked] : [...plan.due, ...plan.fresh]; dealt = [...queue]; prior = null; if (!queue.length) return finish();
    show("learn"); ui.grades.hidden = true; ui.turn.hidden = false; ui.setName.replaceChildren(...(sitting.length === 1 ? [own(make("span"), scope()[0].name)] : [make("span", "", "All your sets")]));
    const mine = queue; try { scheduler = await loadPlanner(); } catch { if (mine === queue) say("The cards could not be opened. Close the page and try again.", { tone: "error" }); return; }
    if (mine === queue && root.open && root.dataset.page === "learn") next(true);
  }
  const shown = () => card && flash.get(card.set)?.cards[card.at] ? { set: flash.get(card.set), one: flash.get(card.set).cards[card.at] } : null;
  const face = (node, words) => { const [first, ...rest] = words.split("\n"), lines = [own(make("span", "fl-big"), first)]; if (rest.length) lines.push(own(make("span", "fl-small"), rest.join("\n"))); node.replaceChildren(...lines); node.style.setProperty("--long", Math.max(4, ...first.split(/[\s-]+/).map(word => word.length))); node.dataset.long = first.length > 110 ? "2" : first.length > 36 ? "1" : "0"; };
  function next(still = false) {
    card = queue.shift() ?? null; const now = shown(); if (!now) return card ? next(still) : finish();
    turned = false; ui.card.dataset.still = "true"; ui.card.dataset.turned = "false"; ui.card.style.setProperty("--thing", `url("${deckThing(now.set.name)}")`); face(ui.front, now.one.front); face(ui.answer, now.one.back); ui.answer.setAttribute("aria-hidden", "true"); ui.front.removeAttribute("aria-hidden"); ui.front.lang = now.set.lang || "";
    void ui.card.offsetWidth; ui.card.dataset.still = String(still); ui.grades.hidden = true; ui.turn.hidden = false; ui.hear.hidden = !now.set.lang || !voices.includes(now.set.lang);
    const left = queue.length + 1; root.dataset.pile = String(Math.min(2, left - 1)); ui.left.textContent = `${left} ${plural(left, "card", "cards")} left`; ui.bar.max = done + left; ui.bar.value = done; ui.card.focus({ preventScroll: true });
  }
  function turn() {
    const now = shown(); if (!now) return; turned = !turned; ui.card.dataset.still = "false"; ui.card.dataset.turned = String(turned); ui.front.toggleAttribute("aria-hidden", turned); if (turned) ui.front.setAttribute("aria-hidden", "true"); if (turned) ui.answer.removeAttribute("aria-hidden"); else ui.answer.setAttribute("aria-hidden", "true");
    if (!ui.grades.hidden) return;
    ui.turn.hidden = true; ui.grades.hidden = false; const at = host.now(); for (const grade of KEYS) ui[grade].lastElementChild.textContent = dayWords(daysUntil(graded(scheduler, now.one, grade, at), at));
  }
  function grade(name) {
    const now = shown(); if (!now || ui.grades.hidden) return; const at = host.now(), after = graded(scheduler, now.one, name, at), mine = card; host.hush?.();
    if (!flash.card(mine.set, mine.at, after)) noRoom(); prior = { ...mine, card: now.one, name, front: now.one.front, back: now.one.back };
    const key = `${mine.set} ${mine.at}`, before = went.get(key)?.name; if (!before || GRADES[name] < GRADES[before]) went.set(key, { name, front: now.one.front, back: now.one.back, lang: now.set.lang });
    // Not known yet: it comes again after a few others, in the same sitting.
    if (daysUntil(after, at) === 0) queue.splice(Math.min(queue.length, name === "again" ? 3 : 6), 0, mine); else done++;
    next();
  }
  /** The cards as a hand, how many went how, and the ones that were not known to read once more (FLASH-END-1). */
  function drawWent() {
    const all = [...went.values()], of = name => all.filter(one => one.name === name), kinds = Object.keys(WENT), share = handOf(kinds.map(name => of(name).length)), held = all.length ? kinds.flatMap((name, at) => Array(share[at]).fill(name)) : ["knew", "knew", "knew"];
    ui.hand.style.setProperty("--many", held.length); ui.hand.replaceChildren(...held.map((name, at) => { const one = make("i"); one.dataset.went = name; one.style.setProperty("--at", at - (held.length - 1) / 2); return one; }));
    ui.tally.hidden = !all.length; ui.tally.replaceChildren(...kinds.map(name => { const line = make("li"), count = of(name).length, sign = make("i"); line.dataset.went = name; line.dataset.none = String(!count); sign.setAttribute("aria-hidden", "true"); line.append(sign, own(make("b"), String(count)), make("span", "", WENT[name])); return line; }));
    const missed = [...of("again"), ...of("hard")]; ui.once.hidden = !missed.length;
    ui.missed.replaceChildren(...missed.map(one => { const line = make("li"), front = own(make("strong"), one.front); line.dataset.went = one.name; if (one.lang) front.lang = one.lang; line.append(front, own(make("span"), one.back)); return line; })); ui.hand.parentElement.scrollTop = 0;
  }
  function finish() {
    card = null; show("end"); drawWent(); if (done) host.tone?.("keep"); const now = host.now(), sets = scope(), { waiting } = todays(sets, now), days = nextDay(sets, now);
    ui.result.textContent = !done ? "Nothing is due today." : done === 1 ? "You went over one card." : [...went.values()].every(one => one.name === "knew") ? `You knew all ${done} cards.` : `You went over ${done} cards.`;
    ui.next.textContent = days === null || days < 1 ? "" : `The next ones come back ${dayWords(days)}.`; ui.next.hidden = !ui.next.textContent; ui.further.hidden = !waiting; ui.further.textContent = `Learn ${Math.min(MORE, waiting)} new ones now`; ui.anyway.hidden = !practice(sets, now).length; (waiting ? ui.further : ui.leave).focus({ preventScroll: true });
  }

  // ── Learning, told by voice or in the chat (LEARN-REAL-1) ──
  const missedOnes = () => [...went].filter(([, one]) => one.name !== "knew").map(([key]) => ({ set: key.split(" ")[0], at: Number(key.split(" ")[1]) }));
  /** What the page shows: the card, how it goes, and the one before. */
  function stands() {
    const page = root.open ? root.dataset.page : "", now = page === "learn" && scheduler ? shown() : null, all = [...went.values()], of = name => all.filter(one => one.name === name).length;
    return { page, asking: !!asking, open: page === "edit" ? open : "", sitting, name: sitting.length === 1 ? flash.get(sitting[0])?.name ?? "" : "", card: now && { front: now.one.front, back: now.one.back, lang: now.set.lang, turned, key: `${card.set} ${card.at}`, backs: now.set.cards.map(each => each.back), fronts: now.set.cards },
      left: queue.length + (now ? 1 : 0), knew: of("knew"), hard: of("hard"), again: of("again"), before: prior, missed: all.filter(one => one.name !== "knew"), waiting: page ? todays(scope(), host.now()).waiting : 0, hears: !!now?.set.lang && voices.includes(now.set.lang) };
  }
  /** @returns false when it can't be done just now */
  async function does({ do: what, name, ids, said = "", tone = "" }) {
    if (!root.open && what !== "study") return false; const over = picked => begin(sitting, { picked });
    if (what === "study") { if (!root.open) root.showModal(); await begin(ids); }
    else if (what === "turn") { if (!shown()) return false; if (!turned) turn(); }
    else if (what === "grade") { if (!shown()) return false; if (ui.grades.hidden) turn(); grade(name); }
    else if (what === "skip") { if (!card) return false; queue.push(card); next(); }
    else if (what === "end") { queue = []; finish(); }
    else if (what === "over") { if (!dealt.length) return false; await over(dealt); }
    else if (what === "deal") { const some = missedOnes(); if (!some.length) return false; await over(some); }
    else if (what === "resume") { const { due, fresh, waiting } = todays(scope(), host.now()); if (!due.length && !fresh.length && !waiting) return false; await begin(sitting, due.length || fresh.length ? {} : { more: MORE }); }
    else if (what === "more") { if (!todays(scope(), host.now()).waiting) return false; await begin(sitting, { more: MORE }); }
    else if (what === "shuffle") { if (!card) return false; queue.push(card); for (let at = queue.length - 1; at > 0; at--) { const to = Math.floor(Math.random() * (at + 1)); [queue[at], queue[to]] = [queue[to], queue[at]]; } next(); }
    else if (what === "hear") { if (ui.hear.hidden || !shown()) return false; ui.hear.click(); }
    // "No, I had that wrong", about the card before: as if it had been said then.
    else if (what === "mend") {
      if (!prior || prior.name === name || !flash.get(prior.set)?.cards[prior.at]) return false; const at = host.now(), after = graded(scheduler, prior.card, name, at), same = one => one.set === prior.set && one.at === prior.at, due = daysUntil(after, at) === 0, was = went.get(`${prior.set} ${prior.at}`);
      if (!flash.card(prior.set, prior.at, after)) noRoom(); went.set(`${prior.set} ${prior.at}`, { ...was, name }); const waits = queue.some(same); if (due && !waits) { queue.splice(Math.min(queue.length, 3), 0, { set: prior.set, at: prior.at }); done = Math.max(0, done - 1); } else if (!due && waits) { queue = queue.filter(one => !same(one)); done++; }
      prior = { ...prior, name }; if (shown()) { const left = queue.length + 1; ui.left.textContent = `${left} ${plural(left, "card", "cards")} left`; ui.bar.max = done + left; ui.bar.value = done; }
    }
    if (said) say(said, { tone }); return true;
  }

  // ── The cards of a set ──
  function edit(id, { fresh = false } = {}) {
    stop(); open = id; if (!set()) return home(); show("edit"); ui.name.value = set().name; ui.check.hidden = !fresh; drawCards(); ui.cards.scrollTop = 0;
  }
  function drawCards() {
    const one = set(); ui.cards.replaceChildren(...one.cards.map((_, at) => row(at))); ui.start.disabled = !one.cards.some(card => card.front && card.back); ui.write.disabled = !flash.room(open);
  }
  function side(at, part, label) {
    const area = document.createElement("textarea"); area.rows = 1; area.maxLength = LIMITS.side; area.value = set().cards[at][part]; area.placeholder = translate(label); area.setAttribute("aria-label", `${translate(label)}, ${at + 1}`); area.translate = false; if (part === "front" && set().lang) area.lang = set().lang;
    area.addEventListener("input", () => { if (!flash.card(open, at, { ...set().cards[at], [part]: area.value })) noRoom(); ui.start.disabled = !set().cards.some(card => card.front.trim() && card.back.trim()); });
    return area;
  }
  function row(at) {
    const line = make("li", "fl-row"), out = button("×", "fl-out", () => { const was = set().cards; flash.change(open, { cards: was.filter((_, n) => n !== at) }); drawCards(); const id = open; say("The card is gone.", { back: () => { if (flash.get(id)) flash.change(id, { cards: was }); if (open === id) drawCards(); } }); (ui.cards.children[Math.min(at, was.length - 2)]?.querySelector("textarea") ?? ui.write).focus({ preventScroll: true }); });
    out.setAttribute("aria-label", `Remove card ${at + 1}`); line.append(side(at, "front", "Question or word"), side(at, "back", "Answer"), out); return line;
  }
  /** Leaving the page: half a card stays, an empty one goes. */
  function settle() { const one = set(); if (!one || root.dataset.page !== "edit") return; const cards = one.cards.map(cleanCard).filter(Boolean); if (!flash.change(open, { name: ui.name.value.replace(/\s+/g, " ").trim().slice(0, LIMITS.name) || one.name, cards })) noRoom(); }

  // ── Her model writes ──
  function stop() { settle(); if (asking) { asking = 0; host.stop?.(); } working(false); }
  function working(on) { root.dataset.busy = String(on); ui.home.querySelector(".ghost")?.remove(); if (on && !ui.home.hidden) ui.home.append(ghostLines(root.ownerDocument, "deck")); ui.ask.textContent = on ? "Stop" : "Write my cards"; ui.further10.textContent = on ? "Stop" : `Add ${MORE} more`; ui.topic.readOnly = on; }
  /** Where the facts are from, said over the cards. */
  function tellFrom(article) { ui.check.textContent = article ? `Her model wrote these from Wikipedia: ${article.title}. Read them through, and change or remove what is not right.` : "Her model wrote these and can be wrong. Read them through, and change or remove what is not right."; }
  async function write({ topic = "", count = USUAL, source = null, into = "", title = "" }) {
    const mine = asking = Date.now() + Math.random(), have = into ? flash.get(into).cards.map(one => one.front) : [], tell = words => say(words, { tone: "error" }); working(true); say("She is writing the cards. This can take a minute.");
    // READ-FIRST-1: she reads about it before she writes about it, where she can.
    let article = null; if (!source && wantsFacts(topic)) { article = await host.about?.(topic).catch(() => null) ?? null; if (asking !== mine) return; if (article) { source = { name: article.title, text: article.text, about: topic }; count = Math.min(count, Math.max(6, Math.floor(article.text.length / 140))); } }
    let answer = null, failed = ""; try { answer = await host.ask(cardsPrompt({ topic, count, source, have }), source ? source.text : topic); if (answer === null) failed = "She is busy, or still waking up. Try again in a moment."; } catch { failed = "She could not finish the cards. Try again."; }
    if (asking !== mine) return; asking = 0; working(false); if (failed) return tell(failed);
    const cards = readCards(answer, { have, most: Math.min(MOST, into ? flash.room(into) : MOST) }).filter(card => makesSense(card) && (!source || bornOut(card, source.text))); if (!cards.length || !into && cards.length < 2) return tell("That did not become cards. Say it in other words, or try again.");
    if (into) { settle(); if (!flash.change(into, { cards: [...flash.get(into).cards, ...cards] })) return noRoom(); say(); if (open === into) { tellFrom(article); ui.check.hidden = false; drawCards(); ui.cards.children[have.length]?.scrollIntoView({ block: "nearest" }); } return; }
    const made = flash.add({ name: title || topic.charAt(0).toUpperCase() + topic.slice(1), cards }); if (!made) return noRoom(); ui.topic.value = ""; say(); tellFrom(article); edit(made.id, { fresh: true }); ui.start.focus({ preventScroll: true });
  }

  // ── A pasted list ──
  function drawList() { const found = readList(ui.list.value).length; ui.found.textContent = !ui.list.value.trim() ? "" : found ? `${found} ${plural(found, "card", "cards")} found` : "No cards found yet. Put a comma or a tab between the two sides."; ui.take.disabled = !found; }

  ui.form.addEventListener("submit", event => {
    event.preventDefault(); if (asking) { stop(); return say("Stopped."); } const topic = ui.topic.value.replace(/\s+/g, " ").trim(); if (topic.length < 2) { say("What do you want to learn?"); return ui.topic.focus(); }
    const known = readyFor(topic, host.own); if (known && byHeart(known)) { ui.topic.value = ""; return ready(known); }
    if (flash.full) return noRoom(); void write({ topic });
  });
  ui.tongue.addEventListener("change", () => { const code = ui.tongue.value; ui.tongue.value = ""; if (code) ready(code); });
  ui.tables.addEventListener("click", () => ready("tables")); ui.capitals.addEventListener("click", () => ready("capitals"));
  ui.facts.addEventListener("change", () => { const id = ui.facts.value; ui.facts.value = ""; if (id) ready(id); });
  ui.toPaste.addEventListener("click", () => { stop(); say(); show("paste"); ui.list.value = ""; drawList(); ui.list.focus(); });
  ui.toOwn.addEventListener("click", () => { const made = flash.add({ name: translate("My cards") }); if (!made) return noRoom(); say(); edit(made.id); addRow(); });
  const addRow = () => { if (!flash.room(open)) return noRoom(); const cards = set().cards; if (!cards.length || cards.at(-1).front.trim() || cards.at(-1).back.trim()) flash.change(open, { cards: [...cards, { front: "", back: "", plan: null }] }); drawCards(); ui.cards.lastElementChild.querySelector("textarea").focus(); };
  ui.list.addEventListener("input", drawList);
  ui.take.addEventListener("click", () => { const cards = readList(ui.list.value), made = flash.add({ name: translate("My cards"), cards }); if (!made) return noRoom(); say(made.cards.length < cards.length ? "Not all of them had room." : ""); edit(made.id); ui.name.focus(); ui.name.select(); });
  ui.every.addEventListener("click", () => begin(flash.sets.map(one => one.id)));
  ui.all.addEventListener("click", () => { say(); home(); ui.title.focus({ preventScroll: true }); });
  ui.leave.addEventListener("click", () => { say(); home(); ui.title.focus({ preventScroll: true }); });
  ui.further.addEventListener("click", () => begin(sitting, { more: MORE }));
  ui.anyway.addEventListener("click", () => begin(sitting, { picked: practice(scope(), host.now()) }));
  ui.card.addEventListener("click", turn); ui.turn.addEventListener("click", () => { turn(); ui.card.focus({ preventScroll: true }); });
  for (const name of KEYS) ui[name].addEventListener("click", () => grade(name));
  ui.hear.addEventListener("click", () => { const now = shown(); if (now) void Promise.resolve(host.say([now.one.front.split("\n")[0]], now.set.lang)).catch(() => say("Her voice stopped working, so read the words instead.", { tone: "error" })); });
  ui.write.addEventListener("click", addRow); ui.start.addEventListener("click", () => { settle(); void begin([open]); });
  ui.further10.addEventListener("click", () => { if (asking) { stop(); return say("Stopped."); } settle(); if (flash.room(open)) void write({ topic: set().name, count: MORE, into: open }); else noRoom(); });
  ui.drop.addEventListener("click", () => { const back = flash.remove(open); open = ""; home(); say("The set is gone.", { back: () => { back(); home(); } }); ui.title.focus({ preventScroll: true }); });
  ui.back.addEventListener("click", () => { const back = undo; if (!back) return; back(); say("It is back."); });
  root.addEventListener("keydown", event => { if (root.dataset.page !== "learn" || event.ctrlKey || event.altKey || event.metaKey) return; const name = KEYS[Number(event.key) - 1]; if (name && !ui.grades.hidden) { event.preventDefault(); grade(name); } });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { stop(); queue = []; card = null; host.hush?.(); say(); });
  drawReady();

  return {
    get isOpen() { return root.open; }, get stands() { return stands(); }, does,
    /** How many wait today, over all sets. */
    due(now = host.now()) { const { due, fresh } = todays(flash.sets, now); return due.length + fresh.length; },
    /** The sets were changed from the chat while the page may be open. */
    refresh() { if (!root.open) return; const id = open, stay = root.dataset.page === "edit" && flash.get(id); if (stay) { ui.name.value = stay.name; drawCards(); } else home(); },
    forget() { flash.forget(); if (root.open) home(); },
    /** @param wish what parseFlashRequest found, `source` {name, text} for cards made from something open */
    open(wish = {}, source = null) {
      say(); if (!root.open) root.showModal(); home(); ui.title.focus({ preventScroll: true });
      void Promise.resolve(host.speaks?.()).then(can => { voices = can ?? []; const now = shown(); if (now) ui.hear.hidden = !now.set.lang || !voices.includes(now.set.lang); }, () => {});
      if (wish.action === "ready") return ready(wish.ready);
      if (wish.action === "study" && wish.ids) return begin(wish.ids, { picked: wish.picked });
      if (wish.action === "cards") return edit(wish.id);
      if (wish.action === "more") { edit(wish.id); return void write({ topic: flash.get(wish.id).name, count: wish.count, into: wish.id }); }
      if (wish.action === "study") { const wanted = wish.name.toLowerCase(), found = wanted ? flash.sets.filter(one => one.name.toLowerCase().includes(wanted)) : flash.sets; return found.length ? begin(found.map(one => one.id)) : undefined; }
      if (flash.full) return ["make", "from"].includes(wish.action) ? noRoom() : undefined;
      if (wish.action === "make") { ui.topic.value = wish.topic; void write(wish); } else if (wish.action === "from" && source) void write({ count: wish.count, source, title: source.title });
    },
  };
}
