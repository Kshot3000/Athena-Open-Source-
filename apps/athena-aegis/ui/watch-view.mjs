/**
 * PAGE-WATCH-1: the "Page watch" screen. Paste an address, she reads the page
 * once, and the owner says what to wait for. Layout is jobs.css.
 */
import { WATCH_LIMITS, inStock, nameOf, pageAddress, pricesOn, siteOf, waitsFor } from "./watch-source.mjs";
import { inLanguage } from "./language.mjs";
import { seatForm, startPage } from "./start-page.mjs";

const EVERY = [["hour", "Every hour"], ["six", "Every 6 hours"], ["day", "Once a day"]];
const IDEAS = [
  { title: "Wait for a lower price", line: "She tells you when it drops", icon: "markets", kind: "price" },
  { title: "Wait until it is back in stock", line: "For what is sold out today", icon: "lists", kind: "stock" },
  { title: "Notice any change", line: "News, rules, open jobs, opening hours", icon: "read", kind: "any" },
];
const STEPS = ["You paste an address", "She looks at the page now and then", "She compares it word by word", "She tells you what is new"];

export function createWatchView(root, host) {
  const $ = name => root.querySelector(`[data-watch="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  // The page's own words: never translated, never markup.
  const theirs = (tag, text, className = "") => { const node = make(tag, className, text); node.translate = false; return node; };
  const ui = Object.fromEntries(["form", "address", "status", "list", "body", "close", "new", "back"].map(name => [name, $(name)]));
  const bar = root.querySelector(".pulse-bar"), narrow = root.ownerDocument.defaultView.matchMedia("(max-width:760px)"), runner = () => host.runner();
  let selected = null, draft = null, asked = 0, drawn = "", confirming = "", wished = {};
  const picked = () => runner().watches.find(watch => watch.id === selected);
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };

  function renderList() {
    ui.list.replaceChildren(...runner().watches.map(watch => {
      const row = make("li"), pick = button("", () => select(watch.id), "jobs-pick"), words = make("span");
      pick.dataset.state = watch.state === "paused" ? "paused" : "running"; pick.dataset.unread = String(watch.unread); pick.setAttribute("aria-pressed", String(watch.id === selected));
      pick.style.setProperty("--done", watch.state === "paused" ? 0 : 1);
      words.append(theirs("strong", watch.name), make("small", "", watch.unread ? "Something new" : watch.state === "paused" ? "Paused" : waitsFor(watch))); pick.append(make("i", "jobs-dial"), words); row.append(pick);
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
      const got = runner().add(page, { ...draft, below: draft.below ? Number(String(draft.below).replace(/,(?=\d{3}\b)/g, "").replace(",", ".")) : 0 });
      if (got.problem) { problem.textContent = got.problem; return; }
      draft = null; ui.address.value = ""; say(""); select(got.watch.id); ui.body.focus();
    }, "jobs-main"), button("Cancel", () => { draft = null; select(null); }));
    box.append(theirs("h3", nameOf(page)), theirs("p", siteOf(page.url), "jobs-lead"), choices, field("How often?", often), problem, actions,
      make("p", "pulse-note", `She opens this one address and nothing else, while Athena is running. The site sees a visit like any other. Nothing about you is sent.`));
    return box;
  }

  function renderWatch(watch) {
    const box = make("section", "jobs-sheet"), actions = make("div", "pulse-actions"), looking = runner().looking === watch.id;
    box.append(theirs("h3", watch.name), theirs("p", siteOf(watch.address), "jobs-lead"));
    const facts = make("dl", "watch-facts"), fact = (label, value, own = false) => { const row = make("div"); row.append(make("dt", "", label), own ? theirs("dd", value) : make("dd", "", value)); facts.append(row); };
    fact("Waits for", waitsFor(watch));
    if (watch.kind === "price") fact("Price now", watch.said, true);
    if (watch.kind === "stock" && watch.stock !== null) fact("Now", watch.stock ? "In stock" : "Not in stock");
    fact("How often", EVERY.find(([value]) => value === watch.every)[1]); fact("Last look", looking ? "Looking now" : host.when(new Date(watch.looked)));
    box.append(facts);
    if (watch.state === "paused") box.append(make("p", "jobs-flag", watch.reason ? "She stopped, because the page could not be read several times in a row." : "Paused. She does not look at it."));
    if (watch.reason) box.append(make("p", "pulse-note", watch.reason));
    actions.append(button("Open the page", () => host.page(watch.address), "jobs-main"));
    if (watch.state === "on") { const now = button("Look now", () => { say(""); void Promise.resolve(runner().lookNow(watch.id)).then(news => { if (selected === watch.id && !news && !watch.reason) say("Nothing new."); }); }); now.disabled = !!runner().looking; actions.append(now); }
    actions.append(button(watch.state === "paused" ? "Go on watching" : "Pause", () => runner().pause(watch.id, watch.state !== "paused")),
      button(confirming === watch.id ? "Yes, delete it" : "Delete", () => { if (confirming !== watch.id) { confirming = watch.id; render(); return; } confirming = ""; runner().remove(watch.id); select(null); say("Deleted."); }));
    box.append(actions);
    if (watch.events.length) {
      const list = make("ol", "watch-events");
      for (const event of watch.events) {
        const item = make("li"); item.append(make("small", "", host.when(new Date(event.at))));
        if (event.was) item.append(theirs("p", `${event.was} → ${event.is}`, "watch-price")); else if (watch.kind === "stock") item.append(make("p", "", "In stock"));
        for (const [name, lines, mark] of [["ins", event.added, "New"], ["del", event.removed, "Gone"]]) for (const line of lines) { const row = make("p", "watch-line"); row.append(make("b", "", mark), theirs(name, line)); item.append(row); }
        if (event.more) item.append(make("p", "pulse-note", `And ${event.more} more lines.`));
        list.append(item);
      }
      box.append(make("h4", "watch-what", "What was new"), list);
    } else box.append(make("p", "pulse-note", "Nothing new so far. She tells you in the chat when there is, and with a notice when Athena is in the background."));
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
    const key = draft ? draft.key : watch ? JSON.stringify([watch, confirming, runner().looking]) : "none";
    if (key === drawn) return;
    drawn = key;
    const page = draft ? draft.page ? renderDraft() : waiting() : watch ? renderWatch(watch) : empty(), held = ui.body.contains(root.ownerDocument.activeElement);
    ui.body.replaceChildren(page); seatForm(ui.form, bar, draft || watch || narrow.matches && runner().watches.length ? null : page);
    if (held) ui.body.focus({ preventScroll: true });
  }
  function select(id) { if (id !== selected || draft) { confirming = ""; ui.body.scrollTop = 0; } if (id) { draft = null; asked++; } selected = id; drawn = ""; root.dataset.picked = String(!!id || !!draft); render(); }

  /** Read the page once and show what can be waited for. */
  async function begin(typed, wish = wished) {
    const address = pageAddress(typed), mine = ++asked;
    if (!address) { say("Paste the whole address of the page, starting with https.", "error"); return; }
    say(""); selected = null; draft = { key: `reading ${mine}`, page: null }; root.dataset.picked = "true"; drawn = ""; render();
    try {
      const page = await runner().see(address);
      if (mine !== asked) return;
      wished = {};
      draft = { key: `draft ${mine}`, page, kind: wish.kind ?? "any", every: wish.every ?? "six", below: wish.below || "", words: wish.words ?? "", pick: 0 };
      if (draft.kind === "stock" && inStock(page) === null) draft.kind = "any";
      drawn = ""; render(); ui.body.focus();
    } catch (error) { if (mine !== asked) return; draft = null; select(null); ui.address.value = typed; say(String(error?.message ?? error), "error"); }
  }
  function open(id) {
    if (!root.open) root.showModal();
    say(host.problem());
    if (!draft) select(id ?? runner().watches.find(watch => watch.unread)?.id ?? selected ?? (narrow.matches ? null : runner().watches[0]?.id) ?? null);
    if (!selected && !draft) ui.address.focus();
  }
  ui.form.addEventListener("submit", event => { event.preventDefault(); void begin(ui.address.value); });
  ui.close.addEventListener("click", () => root.close());
  ui.back.addEventListener("click", () => { draft = null; asked++; select(null); }); ui.new.addEventListener("click", () => { draft = null; asked++; select(null); ui.address.focus(); });
  root.addEventListener("close", () => { if (draft && !draft.page) { draft = null; asked++; } }); narrow.addEventListener("change", () => { drawn = ""; render(); });
  return Object.freeze({ open, begin, render, close: () => { if (root.open) root.close(); }, get isOpen() { return root.open; } });
}
