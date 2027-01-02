/**
 * PAGE-WATCH-1: the "Page watch" screen. Paste an address, she reads the page
 * once, and the owner says what to wait for. Layout is jobs.css.
 */
import { lossWords } from "./now-reach.mjs";
import { dressSign } from "./signs.mjs";
import { EVERY as SPANS, WATCH_LIMITS, amount, inKind, inStock, nameOf, pageAddress, pathOf, pricesOn, siteOf, waitsFor } from "./watch-source.mjs";
import { LOCALE, inLanguage } from "./language.mjs";
import { seatForm, startPage } from "./start-page.mjs";

const EVERY = [["hour", "Every hour"], ["six", "Every 6 hours"], ["day", "Once a day"]];
const IDEAS = [
  { title: "Wait for a lower price", line: "She tells you when it drops", icon: "price", kind: "price" },
  { title: "Wait until it is back in stock", line: "For what is sold out today", icon: "stock", kind: "stock" },
  { title: "Notice any change", line: "News, rules, open jobs, opening hours", icon: "read", kind: "any" },
];
const SIGNS = { any: "read", price: "price", stock: "stock", says: "search" };
const STEPS = ["You paste an address", "She looks at the page now and then", "She compares it word by word", "She tells you what is new"];

export function createWatchView(root, host) {
  const $ = name => root.querySelector(`[data-watch="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  // The page's own words: never translated, never markup.
  const theirs = (tag, text, className = "") => { const node = make(tag, className, text); node.translate = false; return node; };
  const ui = Object.fromEntries(["form", "address", "status", "list", "body", "close", "new", "back"].map(name => [name, $(name)]));
  const bar = root.querySelector(".pulse-bar"), narrow = root.ownerDocument.defaultView.matchMedia("(max-width:760px)"), runner = () => host.runner();
  let selected = null, draft = null, asked = 0, drawn = "", confirming = "", wished = {}, clock = 0;
  const waited = watch => Math.min(1, Math.max(0, (Date.now() - Date.parse(watch.looked)) / SPANS[watch.every]));
  const picked = () => runner().watches.find(watch => watch.id === selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };

  function renderList() {
    ui.list.replaceChildren(...runner().watches.map(watch => {
      const row = make("li"), pick = button("", () => select(watch.id), "jobs-pick"), words = make("span", "watch-row"), sign = make("i", "start-glyph"), small = make("small");
      pick.dataset.state = watch.state === "paused" ? "paused" : "running"; pick.dataset.unread = String(watch.unread); pick.setAttribute("aria-pressed", String(watch.id === selected));
      dressSign(sign, SIGNS[watch.kind]);
      if (watch.kind === "price") small.append(theirs("b", watch.said), " ");
      small.append(make("span", "", watch.unread ? "Something new" : watch.state === "paused" ? "Paused" : waitsFor(watch)));
      words.append(theirs("strong", watch.name), small); pick.append(sign, words); row.append(pick);
      return row;
    }));
  }

  /** The page was read once. Now the owner says what to wait for. */
  function renderDraft() {
    const { page } = draft, all = pricesOn(page), stock = inStock(page), box = make("section", "jobs-sheet"), choices = make("fieldset", "watch-kinds"), problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    if (draft.kind === "price" && !all.length) draft.kind = "any";
    choices.append(make("legend", "", "What should she wait for?"));
    const more = {};
    const choice = (kind, title, line, off = false) => {
      const row = make("label", "watch-kind"), radio = make("input"), words = make("span"); radio.type = "radio"; radio.name = "watch-kind"; radio.value = kind; radio.checked = draft.kind === kind; radio.disabled = off;
      radio.addEventListener("change", () => { draft.kind = kind; problem.textContent = ""; for (const [name, node] of Object.entries(more)) node.hidden = name !== kind; });
      words.append(make("strong", "", title), make("small", "", line)); row.append(radio, words); choices.append(row); return row;
    };
    const extra = (kind, ...nodes) => { const row = make("div", "watch-more"); row.hidden = draft.kind !== kind; row.append(...nodes); more[kind] = row; choices.append(row); };
    const field = (label, node) => { const box = make("label", "sites-field"); box.append(make("span", "", label), node); return box; };
    choice("any", "Any change", "New or different words on the page");
    choice("price", "A lower price", all.length ? "She follows one price on the page" : "I see no price on this page", !all.length);
    if (all.length) {
      const which = make("select"), below = make("input"); which.translate = false;
      all.forEach((each, i) => { const option = make("option", "", each.line && each.line !== each.said ? `${each.said} · ${each.line}` : each.said); option.value = String(i); which.append(option); });
      which.value = String(draft.pick); which.addEventListener("change", () => { draft.pick = Number(which.value); });
      below.type = "text"; below.inputMode = "decimal"; below.placeholder = "Any lower price"; below.value = draft.below || ""; below.addEventListener("input", () => { draft.below = below.value.replace(/[^\d.,]/g, ""); problem.textContent = ""; });
      extra("price", field("Which price?", which), field("Only when it is this much or less", below));
    }
    choice("stock", "Back in stock", stock === null ? "The page does not say whether it is in stock" : stock ? "The page says it is in stock now" : "It is not in stock now", stock === null);
    choice("says", "Certain words", "She tells you when they appear");
    const wanted = make("input"); wanted.maxLength = WATCH_LIMITS.words; wanted.value = draft.words; wanted.placeholder = "Applications open"; wanted.addEventListener("input", () => { draft.words = wanted.value; problem.textContent = ""; });
    extra("says", field("The words", wanted));
    const often = make("select"); for (const [value, label] of EVERY) { const option = make("option", "", label); option.value = value; often.append(option); }
    often.value = draft.every; often.addEventListener("change", () => { draft.every = often.value; });
    const actions = make("div", "pulse-actions");
    actions.append(button("Watch it", () => {
      const got = runner().add(page, { ...draft, ...(draft.below && { above: 0, move: "" }), below: draft.below ? Number(String(draft.below).replace(/,(?=\d{3}\b)/g, "").replace(",", ".")) : 0 });
      if (got.problem) { problem.textContent = got.problem; return; }
      draft = null; ui.address.value = ""; say(""); select(got.watch.id); ui.body.focus();
    }, "jobs-main"), button("Cancel", () => { draft = null; select(null); }));
    box.append(theirs("h3", nameOf(page)), theirs("p", siteOf(page.url), "jobs-lead"), choices, field("How often?", often), problem, actions,
      make("p", "pulse-note", `She opens this one address and nothing else, while Athena is running. The site sees a visit like any other. Nothing about you is sent.`));
    return box;
  }

  /** The prices she has read as steps, each holding until the next one. */
  function priceLine(watch) {
    const path = pathOf(watch), from = Date.parse(path[0].at), to = Date.parse(watch.looked);
    if (!(to > from)) return null;
    const values = path.map(step => step.value), all = watch.below ? [...values, watch.below] : values, low = Math.min(...all), high = Math.max(...all), room = high - low || high * .2;
    const x = at => 100 * (Date.parse(at) - from) / (to - from), y = value => high === low ? 50 : 14 + 68 * (high - value) / room;
    const box = make("figure", "watch-line-of-prices"), plot = theirs("div", undefined, "watch-plot"), SVG = "http://www.w3.org/2000/svg", draw = (tag, rest) => { const node = root.ownerDocument.createElementNS(SVG, tag); for (const [name, value] of Object.entries(rest)) node.setAttribute(name, value); return node; };
    const line = path.map((step, i) => i ? `H${x(step.at).toFixed(2)}V${y(step.value).toFixed(2)}` : `M0 ${y(step.value).toFixed(2)}`).join("") + "H100", svg = draw("svg", { viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" });
    svg.append(draw("path", { d: `${line}V100H0Z`, class: "under" }), draw("path", { d: line, class: "over" })); plot.append(svg);
    const put = (className, left, top, text) => { const node = make("span", className, text); node.style.left = `${left}%`; node.style.top = `${top}%`; plot.append(node); return node; };
    plot.setAttribute("role", "img"); plot.setAttribute("aria-label", path.map(step => `${step.said} · ${host.when(new Date(step.at))}`).join(", "));
    const lowest = values.lastIndexOf(Math.min(...values)), highest = values.indexOf(Math.max(...values)), side = left => left < 12 ? "start" : left > 88 ? "end" : "middle";
    if (watch.below) { const mark = put("watch-wanted", 0, y(watch.below), inKind(watch.said, watch.below)); mark.dataset.side = x(path[lowest].at) < 45 ? "end" : "start"; }
    path.forEach((step, i) => { const left = x(step.at), dot = put("watch-dot", left, y(step.value)); dot.title = `${step.said} · ${host.when(new Date(step.at))}`; if (i !== highest && i !== lowest) return; const said = put("watch-said", left, y(step.value), step.said); said.dataset.side = side(left); said.dataset.under = String(i === lowest && lowest !== highest); });
    put("watch-dot", 100, y(values.at(-1))).dataset.now = "true";
    const foot = theirs("figcaption"); foot.append(make("span", "", host.when(new Date(from))), make("span", "", host.when(new Date(to)))); box.append(plot, foot);
    return box;
  }
  /** What she waits for as it is now: [label, words, whether they are the page's own, a line under them, good news]. */
  function asItIs(watch) {
    const tells = watch.state === "paused" ? "" : "She tells you in the chat when there is news, and with a notice when Athena is in the background.";
    if (watch.kind === "price") {
      const [first] = pathOf(watch), off = watch.price - first.value;
      const said = watch.below && watch.price > watch.below ? `Still ${inKind(watch.said, watch.price - watch.below)} above your price` : watch.below ? "Your price is reached" : first.at !== watch.created || !off ? tells : off < 0 ? `${inKind(watch.said, -off)} less than at first` : `${inKind(watch.said, off)} more than at first`;
      return ["Price now", watch.said, true, said, watch.below ? watch.price <= watch.below : off < 0];
    }
    if (watch.kind === "stock") return ["Now", watch.stock ? "In stock" : watch.stock === false ? "Not in stock" : "The page does not say", false, tells, !!watch.stock];
    if (watch.kind === "says") return ["Now", watch.had ? "On the page now" : "Not on the page yet", false, tells, watch.had];
    const how = watch.lines.length > 1 ? `She compares ${watch.lines.length} lines of it, word by word.` : tells;
    // A date breaks after its comma, never inside "Dec 30".
    return watch.events.length ? ["Last change", host.when(new Date(watch.events[0].at)).split(", ").map(part => part.replace(/ /g, "\u00a0")).join(", "), true, how, false] : ["So far", "Nothing has changed", false, how, false];
  }
  /** Her eye, with a ring that fills until she looks again. */
  function eye(state) {
    const box = make("div", "watch-eye"), words = make("p"); box.dataset.state = state; box.append(make("i"), words);
    if (state === "looking") words.append(make("strong", "", "Looking now")); else if (state === "paused") words.append(make("strong", "", "Paused")); else words.append(make("small", "", "Next look"), theirs("strong", ""));
    return box;
  }
  const near = new Intl.RelativeTimeFormat(LOCALE);
  function turn() {
    const watch = picked(), box = ui.body.querySelector(".watch-eye[data-state=on]");
    if (!watch || !box) return;
    const left = Date.parse(watch.looked) + SPANS[watch.every] - Date.now(), minutes = Math.ceil(left / 60_000), words = box.querySelector("strong");
    box.style.setProperty("--done", Math.max(.015, waited(watch)).toFixed(3));
    words.textContent = minutes < 1 ? inLanguage("Any moment now") : minutes < 90 ? near.format(minutes, "minute") : near.format(Math.round(minutes / 60), "hour");
  }

  function renderWatch(watch) {
    const box = make("section", "jobs-sheet"), stage = make("section", "watch-stage"), actions = make("div", "pulse-actions watch-actions"), looking = runner().looking === watch.id, paused = watch.state === "paused", off = runner().off(watch);
    box.append(theirs("h3", watch.name), theirs("p", siteOf(watch.address), "jobs-lead"));
    const [label, now, own, line, good] = asItIs(watch), said = make("div", "watch-now"); said.dataset.good = String(good); said.dataset.long = String(now.length > 9);
    said.append(make("small", "", label), own ? theirs("strong", now) : make("strong", "", now)); if (line) said.append(make("p", "", line)); stage.append(said, eye(looking ? "looking" : paused || off ? "paused" : "on"));
    if (paused || off || watch.reason) {
      const why = make("div", "watch-why");
      if (paused) why.append(make("p", "", watch.reason ? "She stopped, because the page could not be read several times in a row." : "Paused. She does not look at it."));
      if (off) why.append(make("p", "", off)); if (watch.reason) why.append(make("p", "pulse-note", watch.reason)); stage.append(why);
    }
    const chart = watch.kind === "price" && priceLine(watch); if (chart) stage.append(chart);
    const facts = make("dl", "watch-facts"), fact = (label, value) => { const row = make("div"); row.append(make("dt", "", label), make("dd", "", value)); facts.append(row); };
    fact("Waits for", waitsFor(watch)); fact("How often", EVERY.find(([value]) => value === watch.every)[1]); fact("Last look", looking ? "Looking now" : host.when(new Date(watch.looked)));
    stage.append(facts); box.append(stage);
    const open = button("Open the page", () => host.page(watch.address), paused ? "" : "jobs-main"), rest = button(paused ? "Go on watching" : "Pause", () => runner().pause(watch.id, !paused), paused ? "jobs-main" : "");
    if (paused) actions.append(rest, open);
    else { const now = button("Look now", () => { say(""); void Promise.resolve(runner().lookNow(watch.id)).then(news => { if (selected === watch.id && !news && !watch.reason) say("Nothing new."); }); }); now.disabled = !!runner().looking; actions.append(open, now, rest); }
    actions.append(button(confirming === watch.id ? "Yes, delete it" : "Delete", () => { if (confirming !== watch.id) { confirming = watch.id; render(); return; } confirming = ""; runner().remove(watch.id); select(null); say("Deleted."); }, "watch-delete"));
    box.append(actions);
    if (watch.events.length) {
      const list = make("ol", "watch-events");
      for (const event of watch.events) {
        const item = make("li"); item.append(make("small", "", host.when(new Date(event.at))));
        if (event.was) {
          const row = make("p", "watch-drop"), step = theirs("span", undefined, "watch-price"), off = amount(event.was) - amount(event.is);
          step.append(make("s", "", event.was), " → ", make("strong", "", event.is)); row.append(step); if (off > 0) row.append(theirs("em", `−${inKind(event.is, off)}`)); item.append(row);
        } else if (watch.kind === "stock") item.append(make("p", "watch-back", "In stock"));
        for (const [name, lines, mark] of [["ins", event.added, "New"], ["del", event.removed, "Gone"]]) for (const line of lines) { const row = make("p", "watch-line"); row.append(make("b", "watch-mark", mark), theirs(name, line)); item.append(row); }
        if (event.more) item.append(make("p", "pulse-note", `And ${event.more} more lines.`));
        list.append(item);
      }
      box.append(make("h4", "watch-what", "What was new"), list);
    }
    return box;
  }
  const waiting = () => { const box = make("section", "jobs-sheet"); box.append(make("div", "jobs-planning"), make("p", "pulse-note", "Reading the page once.")); return box; };
  const empty = () => startPage(root.ownerDocument, { picture: "watch", title: "Let her keep an eye on it", words: "Paste the address of a page. She looks at it now and then, and tells you when there is something new.", steps: STEPS,
    ideas: IDEAS.map(idea => ({ ...idea, act: () => { wished = { kind: idea.kind }; say(inLanguage("Now paste the address of the page.")); ui.address.focus(); } })) });

  function render() {
    root.dataset.unread = String(runner().watches.some(watch => watch.unread));
    if (!root.open) return;
    const watch = picked();
    if (watch?.unread && !runner().looking) runner().read(watch.id);
    renderList(); root.dataset.any = String(runner().watches.length > 0 || !!draft);
    const key = draft ? draft.key : watch ? JSON.stringify([watch, confirming, runner().looking, runner().off(watch)]) : "none";
    if (key === drawn) return;
    drawn = key;
    const page = draft ? draft.page ? renderDraft() : waiting() : watch ? renderWatch(watch) : empty(), held = ui.body.contains(root.ownerDocument.activeElement);
    ui.body.replaceChildren(page); seatForm(ui.form, bar, draft || watch || narrow.matches && runner().watches.length ? null : page); turn();
    if (held) ui.body.focus({ preventScroll: true });
  }
  function select(id) { if (id !== selected || draft) { confirming = ""; ui.body.scrollTop = 0; } if (id) { draft = null; asked++; } selected = id; drawn = ""; root.dataset.picked = String(!!id || !!draft); render(); }

  const drafted = (page, wish) => {
    draft = { key: `draft ${asked}`, page, kind: wish.kind ?? "any", every: wish.every ?? "six", below: wish.below || "", above: wish.above, move: wish.move, called: wish.called, words: wish.words ?? "", pick: 0 };
    if (draft.kind === "stock" && inStock(page) === null) draft.kind = "any";
    root.dataset.picked = "true"; drawn = ""; render(); ui.body.focus();
  };
  /** WATCH-TALK-1: a page that was read in the chat already, to choose from. */
  function choose(page, wish) { asked++; selected = null; if (!root.open) open(); drafted(page, wish); }
  /** What was chosen in the chat stands on the page too, if that lies open. */
  function chosen(id) { if (!draft && !root.open) return; draft = null; say(""); select(id ?? null); }
  /** Read the page once and show what can be waited for. */
  async function begin(typed, wish = wished) {
    const address = pageAddress(typed), mine = ++asked;
    if (!address) { say("Paste the whole address of the page, starting with https.", "error"); return; }
    say(""); selected = null; draft = { key: `reading ${mine}`, page: null }; root.dataset.picked = "true"; drawn = ""; render();
    try {
      const page = await runner().see(address);
      if (mine !== asked) return;
      wished = {};
      drafted(page, wish);
    } catch (error) { if (mine !== asked) return; draft = null; select(null); ui.address.value = typed; say(lossWords(error, new URL(address).hostname.replace(/^www\./, "")), "error"); }
  }
  function open(id) {
    if (!root.open) root.showModal();
    clearInterval(clock); clock = setInterval(turn, 20_000);
    say(host.problem());
    if (!draft) select(id ?? runner().watches.find(watch => watch.unread)?.id ?? selected ?? (narrow.matches ? null : runner().watches[0]?.id) ?? null);
    if (!selected && !draft) ui.address.focus();
  }
  ui.form.addEventListener("submit", event => { event.preventDefault(); void begin(ui.address.value); });
  ui.close.addEventListener("click", () => root.close());
  ui.back.addEventListener("click", () => { draft = null; asked++; select(null); }); ui.new.addEventListener("click", () => { draft = null; asked++; select(null); ui.address.focus(); });
  root.addEventListener("close", () => { clearInterval(clock); if (draft && !draft.page) { draft = null; asked++; } }); narrow.addEventListener("change", () => { drawn = ""; render(); });
  return Object.freeze({ open, begin, choose, chosen, render, close: () => { if (root.open) root.close(); }, get isOpen() { return root.open; } });
}
