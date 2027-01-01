/**
 * BILLS-1: the page. On the left one month, each bill on its day with a circle to
 * press when it is paid; beside it what it all comes to and the year ahead, a
 * bar for each month to press. On a phone that stands under the list.
 */
import { MOST, aMonth, aYear, addUp, costOn, createBills, dateOf, dayNumber, turnDay } from "./bills-logic.mjs";
import { everyWords, priceText, sumText } from "./bills-source.mjs";
import { readAmount, typedAmount } from "./invoice-sums.mjs";
import { paidThing, showThing } from "./planned-things.mjs";

const SVG = "http://www.w3.org/2000/svg", TICK = "M5 12.500l4.500 4.500L19 7.500", LOOP = "M18.500 9.500A7 7 0 0 0 6 8.500M5.500 14.500A7 7 0 0 0 18 15.500M5.500 4.800v4h4M18.500 19.200v-4h-4", BACK = 12, AHEAD = 11;
const SIGNS = [["€", "EUR"], ["£", "GBP"], ["₹", "INR"], ["₩", "KRW"], ["₺", "TRY"]];

/** @param host.bills from createBills()  @param host.bell(bill) null, or how many days before she reminds of it  @param host.ring(bill, 0, 1 or null) sets or stops that and returns what to say when it can't */
export function createBillsView(root, host) {
  const document = root.ownerDocument, bills = host.bills ?? createBills(), words = host.translate ?? (text => text), locale = host.locale ?? "en-US";
  const ui = Object.fromEntries([...root.querySelectorAll("[data-bl]")].map(node => [node.dataset.bl, node]));
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const glyph = path => { const art = document.createElementNS(SVG, "svg"), line = document.createElementNS(SVG, "path"); art.setAttribute("viewBox", "0 0 24 24"); art.setAttribute("aria-hidden", "true"); line.setAttribute("d", path); art.append(line); return art; };
  const says = (day, how) => dateOf(day).toLocaleDateString(locale, how), price = bill => priceText(bill.cents, bill.money, locale), sum = rows => sumText(addUp(rows), locale), typed = day => { const date = dateOf(day); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; };
  const narrow = () => document.defaultView.innerWidth <= 820 || document.defaultView.innerHeight > document.defaultView.innerWidth;
  // editing: the bill the form changes, 0 for a new one. ahead: how many months from this one.
  let form = false, editing = 0, plan = {}, ahead = 0, lit = "";
  const say = (text = "") => { ui.said.textContent = text; };

  /* ---- a new bill, or a change of one ---- */
  function drawForm() {
    const old = bills.find(editing); ui.how.querySelector("[data-own]")?.remove(); if (![...ui.how.children].some(button => button.dataset.every === plan.every)) { const own = make("button", "", everyWords(plan.every)); own.type = "button"; own.dataset.every = plan.every; own.dataset.own = ""; ui.how.append(own); }
    for (const button of ui.how.children) button.setAttribute("aria-pressed", String(button.dataset.every === plan.every)); ui.auto.setAttribute("aria-pressed", String(plan.auto));
    for (const button of ui.bell.children) button.setAttribute("aria-pressed", String(button.dataset.early === String(plan.early ?? "")));
    ui.ask.textContent = old ? "Change this bill" : "What do you have to pay?"; ui.lead.hidden = ui.ideas.hidden = !!old; ui.save.textContent = old ? "Save" : "Add this bill"; ui.cancel.hidden = !bills.list.length; ui.drop.hidden = !old;
  }
  /** @param wish what is known of it already  */
  function fill(wish = {}) {
    const old = bills.find(wish.id); form = true; editing = old?.id ?? 0; plan = { every: wish.every ?? "month", auto: wish.auto === true, early: old ? host.bell?.(old) ?? null : null, money: wish.money ?? null, day: 0, more: old ? null : wish };
    plan.day = old && wish.first === old.first ? bills.current(old) : wish.first ?? 0; ui.name.value = wish.name ?? ""; ui.amount.value = wish.cents ? typedAmount(String(wish.cents / 100), locale) : ""; ui.amount.placeholder = priceText(0, plan.money ?? bills.home, locale); ui.date.value = plan.day ? typed(plan.day) : ""; ui.wrong.textContent = "";
    show(); pictured(); const next = !wish.name ? ui.name : !wish.cents ? ui.amount : ui.date; (narrow() ? root.querySelector("h2") : next).focus({ preventScroll: true });
  }
  /** Beside the name stands what it is for, while it is written. */
  function pictured() { const name = ui.name.value.trim(); if (name) showThing(ui.name, "", paidThing(name)); else delete ui.name.dataset.thing; }
  function wrong(text, field) { ui.wrong.textContent = text; field.focus(); }
  function save() {
    const old = bills.find(editing), name = ui.name.value.trim(), kept = readAmount(ui.amount.value, locale), cents = Math.round(Number(kept) * 100), [year, month, day] = ui.date.value.split("-").map(Number), sign = SIGNS.find(([sign]) => ui.amount.value.includes(sign))?.[1] ?? /\b[A-Z]{3}\b/.exec(ui.amount.value)?.[0];
    if (!name) return wrong("Write down what you pay for.", ui.name); if (!kept || !(cents > 0)) return wrong("Write down how much it is.", ui.amount); if (!year || !month || !day || year < 2000 || year > 2200) return wrong("Choose the day it is due next.", ui.date);
    if (!old && bills.full) return wrong(`${MOST} bills fit here. Delete one first.`, ui.name); const first = dayNumber(new Date(year, month - 1, day, 12));
    // The day is left as it was: the bill keeps its first day, and with it what was paid before.
    const wish = { name, cents, money: sign ?? plan.money ?? old?.money ?? bills.home, every: plan.every, auto: plan.auto, first: old && first === plan.day && plan.day === bills.current(old) && plan.every === old.every ? old.first : first, ...(plan.more?.whole && cents === plan.more.cents && { whole: plan.more.whole }), ...(plan.more?.turns ? { until: turnDay({ first, every: plan.every }, plan.more.turns - 1) } : plan.more?.until && { until: plan.more.until }) }, made = old ? bills.change(old.id, wish) && bills.find(old.id) : bills.add(wish);
    if (!made) return wrong(bills.list.some(bill => bill.id !== editing && bill.name.toLocaleLowerCase() === name.toLocaleLowerCase()) ? "You have a bill with this name already." : "Write down how much it is.", ui.name);
    const told = host.ring && (host.bell?.(made) ?? null) !== plan.early ? host.ring(made, plan.early) : null; form = false; ahead = 0; say(told ?? ""); show(); ui.list.querySelector(`[data-id="${made.id}"] .bl-open`)?.focus({ preventScroll: true });
  }

  /* ---- one month ---- */
  const when = (bill, day) => [says(day, { weekday: "short", month: "short", day: "numeric" }), words(everyWords(bill.every)), ...(bill.part?.day === day ? [words(`${priceText(bill.part.cents, bill.money, locale)} of ${priceText(costOn(bill, day), bill.money, locale)} paid`)] : bill.whole ? [words(`your part of ${priceText(bill.whole, bill.money, locale)}`)] : []), ...(bill.until ? [words(`the last one in ${says(bill.until, { month: "short", year: "numeric" })}`)] : [])].join(" · ");
  function row(bill, day, state) {
    const node = make("li", "bl-row"), open = make("button", "bl-open"), name = make("b", "", bill.name), line = make("small", "", when(bill, day)); node.dataset.id = bill.id; node.dataset.day = day; open.type = "button"; name.translate = line.translate = false; showThing(open, "", paidThing(bill.name));
    if (bill.auto || !state) { const mark = make("span", "bl-auto"); mark.append(bill.auto ? glyph(LOOP) : ""); if (bill.auto) mark.title = words("It pays itself"); node.append(mark); }
    else { const tick = make("button", "bl-tick"); tick.type = "button"; tick.append(glyph(TICK)); tick.setAttribute("aria-pressed", String(state.paid)); tick.setAttribute("aria-label", `Paid: ${bill.name}`); node.append(tick); }
    if (state) { node.toggleAttribute("data-paid", state.paid); node.toggleAttribute("data-late", state.late); node.toggleAttribute("data-lit", lit === `${bill.id} ${day}`); if (state.late) line.prepend(make("em", "", words("Late")), " · "); }
    const cost = make("strong", "", state ? priceText(state.cents, bill.money, locale) : price(bill)); cost.translate = false; open.append(name, cost, line); node.append(open); return node;
  }
  function drawMonth() {
    const { from, rows } = bills.month(ahead), open = rows.filter(({ paid }) => !paid), here = new Set(rows.map(({ bill }) => bill.id)), rest = bills.list.filter(bill => !here.has(bill.id)).map(bill => ({ bill, day: bills.current(bill) })).sort((a, b) => a.day - b.day);
    ui.which.textContent = says(from, { month: "long", year: "numeric" }); ui.earlier.disabled = ahead <= -BACK; ui.later.disabled = ahead >= AHEAD;
    ui.sum.textContent = !rows.length ? "Nothing to pay this month" : !open.length ? "Everything is paid" : `${sum(open)} still to pay`; const soon = !open.length && ahead === 0 && rest[0]; ui.all.textContent = rows.length ? `In all: ${sum(rows.map(({ bill, day, money }) => ({ money, cents: costOn(bill, day) })))}` : ""; ui.soon.hidden = !soon;
    if (soon) { const next = make("b", "", `${soon.bill.name}, ${price(soon.bill)}`), at = make("span", "", says(soon.day, { weekday: "long", month: "long", day: "numeric" })); next.translate = at.translate = false; ui.soon.replaceChildren(make("small", "", "Next"), next, at); } const part = rows.length ? 1 - open.length / rows.length : 0; ui.ring.style.setProperty("--bl-part", part); ui.ring.toggleAttribute("data-full", rows.length > 0 && !open.length);
    ui.list.replaceChildren(...rows.map(one => row(one.bill, one.day, one)), ...(rest.length ? [make("li", "bl-later", "Not in this month"), ...rest.map(({ bill, day }) => row(bill, day, null))] : [])); lit = ""; ui.add.disabled = bills.full; ui.undo.disabled = !bills.canUndo;
  }
  function drawYear() {
    const monthly = bills.list.map(bill => ({ money: bill.money, cents: aMonth(bill) })), yearly = bills.list.map(bill => ({ money: bill.money, cents: aYear(bill) })), selves = bills.list.filter(({ auto }) => auto).map(bill => ({ money: bill.money, cents: aMonth(bill) }));
    ui.amonth.textContent = sumText(addUp(monthly), locale); ui.ayear.textContent = sumText(addUp(yearly), locale); ui.selves.textContent = selves.length ? sumText(addUp(selves), locale) : "–";
    // A bar goes by the money most bills are in; its words name them all.
    const main = bills.home, months = Array.from({ length: AHEAD + 1 }, (_, at) => { const { from, to } = bills.month(at), rows = bills.between(from, to); return { from, rows, cents: rows.reduce((all, one) => all + (one.money === main ? one.cents : 0), 0) }; }), top = Math.max(1, ...months.map(({ cents }) => cents)), held = document.activeElement?.closest?.(".bl-bar")?.dataset.at;
    ui.year.replaceChildren(...months.map(({ from, rows, cents }, at) => { const button = make("button", "bl-bar"), bar = make("i"), name = make("span", "", says(from, { month: "narrow" })); button.type = "button"; button.dataset.at = at; button.style.setProperty("--bl-high", (cents / top).toFixed(3)); button.setAttribute("aria-pressed", String(at === ahead)); button.setAttribute("aria-label", `${says(from, { month: "long", year: "numeric" })}: ${rows.length ? sum(rows) : priceText(0, main, locale)}`); button.title = button.getAttribute("aria-label"); button.translate = false; button.append(bar, name); return button; }));
    if (held !== undefined) ui.year.querySelector(`[data-at="${held}"]`)?.focus({ preventScroll: true });
    const most = [...bills.list].filter(({ money }) => money === main).sort((a, b) => aYear(b) - aYear(a)).slice(0, 5), high = most.length ? aYear(most[0]) : 1; ui.most.replaceChildren(...most.map(bill => { const item = make("li"), name = make("b", "", bill.name), cost = make("span", "", priceText(aYear(bill), bill.money, locale)), bar = make("i"); item.translate = false; showThing(item, "", paidThing(bill.name)); bar.style.setProperty("--bl-long", (aYear(bill) / high).toFixed(3)); item.append(name, cost, bar); return item; }));
  }

  function show() { if (!bills.list.length) form = true; root.dataset.page = form ? "form" : "month"; ui.form.hidden = !form; ui.main.hidden = ui.side.hidden = form; if (form) return drawForm(); drawMonth(); drawYear(); }
  const turn = by => { ahead = Math.max(-BACK, Math.min(AHEAD, ahead + by)); say(); show(); };

  for (const button of ui.ideas.children) showThing(button, "", paidThing(button.textContent));
  ui.name.addEventListener("input", pictured);
  ui.form.addEventListener("submit", event => { event.preventDefault(); save(); });
  // The words on the button are in the owner's language, and so is the bill.
  ui.ideas.addEventListener("click", event => { const button = event.target.closest("button"); if (!button) return; ui.name.value = button.textContent.trim(); pictured(); ui.wrong.textContent = ""; if (!narrow()) ui.amount.focus(); });
  ui.how.addEventListener("click", event => { const every = event.target.closest("[data-every]")?.dataset.every; if (every) { plan.every = every; drawForm(); } });
  ui.auto.addEventListener("click", () => { plan.auto = !plan.auto; drawForm(); });
  ui.bell.addEventListener("click", event => { const button = event.target.closest("[data-early]"); if (button) { plan.early = button.dataset.early === "" ? null : Number(button.dataset.early); drawForm(); } });
  ui.cancel.addEventListener("click", () => { form = false; show(); root.querySelector("h2").focus({ preventScroll: true }); });
  ui.drop.addEventListener("click", () => { const { name } = bills.find(editing); bills.remove(editing); form = false; show(); if (form) { fill(); ui.back.hidden = false; } else { say(`Deleted: ${name}. Undo brings it back.`); ui.undo.focus({ preventScroll: true }); } });
  const undo = () => { if (!bills.undo()) return; form = false; ui.back.hidden = true; say(); show(); }; ui.undo.addEventListener("click", undo); ui.back.addEventListener("click", undo);
  ui.list.addEventListener("click", event => {
    const node = event.target.closest(".bl-row"); if (!node) return; const id = Number(node.dataset.id), day = Number(node.dataset.day); if (!event.target.closest(".bl-tick")) { if (event.target.closest(".bl-open")) fill(bills.find(id)); return; }
    const done = !bills.settled(bills.find(id), day); if (!bills.mark(id, day, done)) return; if (done) { lit = `${id} ${day}`; host.tone?.("place"); } say(); show(); ui.list.querySelector(`[data-id="${id}"][data-day="${day}"] .bl-tick`)?.focus({ preventScroll: true });
  });
  ui.earlier.addEventListener("click", () => turn(-1)); ui.later.addEventListener("click", () => turn(1));
  ui.year.addEventListener("click", event => { const button = event.target.closest(".bl-bar"); if (!button) return; ahead = Number(button.dataset.at); say(); show(); if (narrow()) { ui.main.scrollIntoView?.({ block: "start" }); } });
  ui.add.addEventListener("click", () => fill()); ui.close.addEventListener("click", () => root.close());
  // Left open over midnight, the page would still show yesterday.
  document.addEventListener("visibilitychange", () => { if (root.open && !document.hidden && !form) show(); });

  return {
    get isOpen() { return root.open; },
    /** Something was said while it is open. */
    refresh() { if (root.open && !form) show(); },
    forget() { bills.forget(); if (root.open) fill(); },
    /** @param wish {form} what is known of a bill to fill in, {id} one to stand on */
    open(wish = {}) { say(); ahead = 0; ui.back.hidden = bills.list.length > 0 || !bills.canUndo; if (!root.open) root.showModal(); if (wish.form || !bills.list.length) return fill(wish.form ?? {}); form = false; show(); (wish.id && ui.list.querySelector(`[data-id="${wish.id}"] .bl-open`) || root.querySelector("h2")).focus({ preventScroll: true }); },
  };
}
