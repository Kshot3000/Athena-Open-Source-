/**
 * HABITS-1: the page. On the left today's habits, each with a circle to press;
 * beside them the one that is chosen, with its month to press in and every
 * done day as a star. On a phone the chosen one takes the list's place.
 */
import { MOST, createHabits, dateOf, dayNumber, dueOn, weekOf, weekdayOf } from "./habits-logic.mjs";
import { planWords, runUnit, runWords } from "./habits-source.mjs";

const SVG = "http://www.w3.org/2000/svg", TICK = "M5 12.500l4.500 4.500L19 7.500";
/** A star a little off its place, always the same for the same day. */
const shift = (day, salt) => { const wave = Math.sin(day * 12.9898 + salt * 78.233) * 43758.5453; return wave - Math.floor(wave) - .5; };

/** Keep the delivery warning separate from the saved time and form errors. */
export function habitNotice({ native, enabled, permission, whenClosed }) {
  if (!native) return "This preview shows reminders in chat only.";
  if (!enabled || permission === "off") return "Notifications are off. Turn them on in Reminders or keep Athena open for reminders in chat.";
  if (permission === "denied") return "This device is blocking notifications. Allow notifications for Athena in device settings or keep Athena open for reminders in chat.";
  if (permission !== "granted") return "I can’t confirm notifications on this device. Keep Athena open for reminders in chat.";
  return whenClosed ? "" : "Keep Athena running to receive reminders.";
}

/** @param host.habits from createHabits()  @param host.reminder(habit) its reminder's time in minutes, or null  @param host.remind(habit, minutes or null) sets or stops it and returns what to say when it can't */
export function createHabitsView(root, host) {
  const document = root.ownerDocument, habits = host.habits ?? createHabits(), words = host.translate ?? (text => text), locale = host.locale ?? "en-US";
  const ui = Object.fromEntries([...root.querySelectorAll("[data-hb]")].map(node => [node.dataset.hb, node]));
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const draw = (tag, given) => { const node = document.createElementNS(SVG, tag); for (const [name, value] of Object.entries(given)) node.setAttribute(name, value); return node; };
  const says = (day, how) => dateOf(day).toLocaleDateString(locale, how), narrow = () => (document.defaultView.innerWidth <= 820 || document.defaultView.innerHeight > document.defaultView.innerWidth);
  // page: "form" for a new or changed habit, "list", or "one" for the chosen one on a phone.
  let page = "list", chosen = 0, editing = 0, plan = { days: [0, 1, 2, 3, 4, 5, 6], times: 0 }, month = 0, lit = 0;
  const say = (text = "") => { ui.said.textContent = text; };

  /* ---- a new habit, or a change of one ---- */
  for (const day of [1, 2, 3, 4, 5, 6, 0]) { const button = make("button", "", dateOf(weekOf(20_000) + (day + 6) % 7).toLocaleDateString(locale, { weekday: "short" })); button.type = "button"; button.dataset.day = day; button.setAttribute("aria-label", dateOf(weekOf(20_000) + (day + 6) % 7).toLocaleDateString(locale, { weekday: "long" })); ui.days.append(button); }
  for (let times = 1; times <= 6; times++) { const button = make("button", "", String(times)); button.type = "button"; button.dataset.times = times; ui.times.append(button); }
  function drawForm() {
    const how = plan.times ? "times" : plan.some || plan.days.length < 7 ? "days" : "daily", old = habits.find(editing);
    for (const button of ui.how.children) button.setAttribute("aria-pressed", String(button.dataset.how === how)); ui.days.hidden = how !== "days"; ui.times.hidden = how !== "times";
    for (const button of ui.days.children) button.setAttribute("aria-pressed", String(plan.days.includes(Number(button.dataset.day)))); for (const button of ui.times.children) button.setAttribute("aria-pressed", String(Number(button.dataset.times) === plan.times));
    ui.ask.textContent = old ? "Change this habit" : "What would you like to keep up?"; ui.lead.hidden = ui.ideas.hidden = !!old; ui.start.textContent = old ? "Save" : "Start this habit"; ui.cancel.hidden = !habits.list.length;
  }
  function form(habit = null) { page = "form"; editing = habit?.id ?? 0; plan = { days: [...(habit?.days ?? [0, 1, 2, 3, 4, 5, 6])], times: habit?.times ?? 0 }; ui.name.value = habit?.name ?? ""; ui.wrong.textContent = ""; show(); (narrow() && !habit ? root.querySelector("h2") : ui.name).focus({ preventScroll: true }); }
  function save() {
    const name = ui.name.value.trim(), old = habits.find(editing); if (!name) { ui.wrong.textContent = "Write down what you want to keep up."; ui.name.focus(); return; }
    if (!old && habits.full) { ui.wrong.textContent = `${MOST} habits fit here. Delete one first.`; return; }
    const made = old ? habits.change(old.id, { name, ...plan }) : habits.add({ name, ...plan }); if (!made) { ui.wrong.textContent = "You have a habit with this name already."; ui.name.focus(); return; }
    chosen = old?.id ?? made.id; page = "list"; say(); show(); ui.list.querySelector(`[data-id="${chosen}"] .hb-tick`)?.focus({ preventScroll: true });
  }

  /* ---- today ---- */
  function drawList() {
    const today = habits.today(), { done, all } = habits.progress(); ui.today.textContent = says(today, { weekday: "long", month: "long", day: "numeric" }); ui.sum.textContent = !all ? "Nothing is waiting today" : done === all ? "All done for today" : `${done} of ${all} done today`;
    ui.ring.style.setProperty("--hb-part", all ? done / all : 0); ui.ring.toggleAttribute("data-full", all > 0 && done === all); ui.add.disabled = habits.full; ui.undo.disabled = !habits.canUndo;
    ui.list.replaceChildren(...habits.list.map(habit => {
      const row = make("li", "hb-row"), tick = make("button", "hb-tick"), open = make("button", "hb-open"), name = make("b", "", habit.name), line = make("small"), did = habits.did(habit.id), { run } = habits.stats(habit.id), week = make("span", "hb-week"), art = draw("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" });
      row.dataset.id = habit.id; row.toggleAttribute("data-done", did); row.toggleAttribute("data-lit", lit === habit.id); row.toggleAttribute("data-chosen", habit.id === chosen); art.append(draw("path", { d: TICK })); tick.append(art); tick.type = open.type = "button"; tick.setAttribute("aria-pressed", String(did)); tick.setAttribute("aria-label", `Done today: ${habit.name}`);
      name.translate = false; line.textContent = habit.times ? `${habits.week(habit.id)} of ${habit.times} this week` : run > 1 ? runWords(habit, run) : planWords(habit, words); open.append(name, line); open.setAttribute("aria-current", String(habit.id === chosen));
      // The last seven days, the oldest first. Days it is not meant for are only a hint.
      week.setAttribute("aria-hidden", "true"); for (let day = today - 6; day <= today; day++) { const dot = make("i"); dot.toggleAttribute("data-on", habit.marks.includes(day)); dot.toggleAttribute("data-off", !habit.times && !dueOn(habit, day)); week.append(dot); }
      row.append(tick, open, week); return row;
    })); lit = 0;
  }

  /* ---- one of them ---- */
  function drawOne() {
    const habit = habits.find(chosen); if (!habit) return; const today = habits.today(), { run, best, total } = habits.stats(chosen); ui.called.textContent = habit.name; ui.plan.textContent = planWords(habit, words);
    ui.run.textContent = run; ui.best.textContent = best; ui.total.textContent = total; ui.unit.textContent = runUnit(habit, run);
    // Its month, a week to a row, from Monday.
    const shown = new Date(dateOf(today).getFullYear(), dateOf(today).getMonth() - month, 1, 12), first = dayNumber(shown), last = dayNumber(new Date(shown.getFullYear(), shown.getMonth() + 1, 0, 12)), held = ui.month.contains(document.activeElement) ? Number(document.activeElement.dataset.day) : 0; ui.which.textContent = shown.toLocaleDateString(locale, { month: "long", year: "numeric" }); ui.later.disabled = month === 0; ui.earlier.disabled = month >= 24;
    ui.month.replaceChildren(...[0, 1, 2, 3, 4, 5, 6].map(at => { const head = make("span", "hb-head", dateOf(weekOf(first) + at).toLocaleDateString(locale, { weekday: "short" })); head.setAttribute("aria-hidden", "true"); return head; }), ...Array.from({ length: first - weekOf(first) }, () => make("span")), ...Array.from({ length: last - first + 1 }, (_, at) => {
      const day = first + at, button = make("button", "hb-day", String(at + 1)), did = habit.marks.includes(day); button.type = "button"; button.dataset.day = day; button.disabled = day > today; button.setAttribute("aria-pressed", String(did)); button.setAttribute("aria-label", says(day, { weekday: "long", month: "long", day: "numeric" })); if (day === today) button.dataset.today = ""; button.toggleAttribute("data-off", !habit.times && !habit.days.includes(weekdayOf(day)));
      button.tabIndex = day === (held || (month ? first : today)) ? 0 : -1; return button;
    })); if (held) ui.month.querySelector(`[data-day="${held}"]`)?.focus({ preventScroll: true });
    drawSky(habit, today); drawReminder(habit);
  }
  /** Half a year, or what a phone has room for, a week to a column. A done day is a star, and days that follow each other hang together. */
  function drawSky(habit, today) {
    const step = 20, WEEKS = narrow() && root.clientWidth < 620 ? 17 : 26, from = weekOf(today) - (WEEKS - 1) * 7, marks = new Set(habit.marks), place = day => { const at = day - from; return [Math.floor(at / 7) * step + step / 2 + shift(day, 1) * 9, at % 7 * step + step / 2 + shift(day, 2) * 7]; }, dim = draw("g", { class: "hb-dim" }), lines = draw("g", { class: "hb-lines" }), stars = draw("g", { class: "hb-stars" }), names = draw("g", { class: "hb-names" }); let count = 0, named = -9;
    for (let day = from; day <= today; day++) {
      const [x, y] = place(day), week = Math.floor((day - from) / 7), date = dateOf(day);
      if (marks.has(day)) { count++; const size = 2.6 + (shift(day, 3) + .5) * 1.5; stars.append(draw("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: (size * 2.5).toFixed(1), class: "hb-halo" }), draw("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: size.toFixed(1) })); if (day > from && marks.has(day - 1) && weekdayOf(day) !== 1) { const [a, b] = place(day - 1); lines.append(draw("path", { d: `M${a.toFixed(1)} ${b.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}` })); } }
      else dim.append(draw("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 1.1 }));
      if (date.getDate() <= 7 && weekdayOf(day) === 1 && week - named > 2 && week < WEEKS - 1) { named = week; const name = draw("text", { x: week * step + 4, y: 7 * step + 15 }); name.textContent = date.toLocaleDateString(locale, { month: "short" }); names.append(name); }
    }
    ui.sky.setAttribute("viewBox", `-4 -4 ${WEEKS * step + 8} ${7 * step + 26}`); ui.sky.replaceChildren(dim, lines, stars, names); ui.stars.textContent = count === 1 ? `1 star in the last ${WEEKS} weeks` : `${count} stars in the last ${WEEKS} weeks`;
  }
  const clock = minutes => new Date(2026, 0, 1, 0, minutes).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  function drawReminder(habit) { const at = host.reminder?.(habit) ?? null; ui.bell.hidden = !host.remind; ui.at.hidden = at === null; ui.at.textContent = at === null ? "" : `I remind you at ${clock(at)}.`; ui.quiet.hidden = at === null; if (at !== null) ui.time.value = `${String(Math.floor(at / 60)).padStart(2, "0")}:${String(at % 60).padStart(2, "0")}`; ui.remind.textContent = at === null ? "Remind me" : "Change the time"; }

  function show() {
    if (!habits.list.length) page = "form"; if (!habits.find(chosen)) { chosen = habits.list[0]?.id ?? 0; if (page === "one") page = "list"; } root.dataset.page = page; ui.form.hidden = page !== "form"; ui.main.hidden = ui.one.hidden = page === "form"; if (page === "form") return drawForm(); drawList(); drawOne();
  }
  function mark(id, day, at) {
    const done = !habits.did(id, day); if (!habits.mark(id, day, done)) return; if (done && day === habits.today()) { lit = id; host.tone?.("place"); }
    const { done: did, all } = habits.progress(); say(done && day === habits.today() && all > 1 && did === all ? "That was the last one for today." : ""); show(); at?.();
  }
  function choose(id, forward = true) { chosen = id; month = 0; say(); if (forward) page = "one"; show(); if (narrow() && forward) { ui.one.scrollTop = 0; ui.back.focus({ preventScroll: true }); } else ui.list.querySelector(`[data-id="${id}"] .hb-open`)?.focus({ preventScroll: true }); }

  ui.form.addEventListener("submit", event => { event.preventDefault(); save(); });
  ui.how.addEventListener("click", event => { const how = event.target.closest("[data-how]")?.dataset.how; if (!how) return; plan = how === "times" ? { days: [0, 1, 2, 3, 4, 5, 6], times: plan.times || 3 } : { days: how === "days" ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6], times: 0, some: how === "days" }; drawForm(); });
  ui.days.addEventListener("click", event => { const button = event.target.closest("[data-day]"); if (!button) return; const day = Number(button.dataset.day), on = plan.days.includes(day); if (on && plan.days.length === 1) return; plan.days = on ? plan.days.filter(each => each !== day) : [...plan.days, day].sort(); drawForm(); });
  ui.times.addEventListener("click", event => { const button = event.target.closest("[data-times]"); if (button) { plan.times = Number(button.dataset.times); drawForm(); } });
  // The words on the button are in the owner's language, and so is the habit.
  ui.ideas.addEventListener("click", event => { const button = event.target.closest("button"); if (button) { ui.name.value = button.textContent.trim(); ui.wrong.textContent = ""; if (!narrow()) ui.name.focus(); } });
  ui.cancel.addEventListener("click", () => { page = editing ? "one" : "list"; show(); });
  ui.list.addEventListener("click", event => { const row = event.target.closest(".hb-row"); if (!row) return; const id = Number(row.dataset.id); if (event.target.closest(".hb-tick")) { if (!narrow()) chosen = id; mark(id, habits.today(), () => ui.list.querySelector(`[data-id="${id}"] .hb-tick`)?.focus({ preventScroll: true })); } else choose(id); });
  ui.month.addEventListener("click", event => { const button = event.target.closest(".hb-day"); if (button) mark(chosen, Number(button.dataset.day)); });
  ui.month.addEventListener("keydown", event => { const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key], here = event.target.closest(".hb-day"); if (!by || !here) return; event.preventDefault(); const next = ui.month.querySelector(`[data-day="${Number(here.dataset.day) + by}"]:not(:disabled)`); if (next) { here.tabIndex = -1; next.tabIndex = 0; next.focus(); } });
  const turn = by => { month = Math.max(0, Math.min(24, month + by)); drawOne(); }; ui.earlier.addEventListener("click", () => turn(1)); ui.later.addEventListener("click", () => turn(-1));
  ui.add.addEventListener("click", () => form()); ui.edit.addEventListener("click", () => form(habits.find(chosen))); ui.back.addEventListener("click", () => { page = "list"; show(); ui.list.querySelector(`[data-id="${chosen}"] .hb-open`)?.focus({ preventScroll: true }); });
  ui.drop.addEventListener("click", () => { const { name } = habits.find(chosen); habits.remove(chosen); page = "list"; show(); if (page === "form") { ui.wrong.textContent = ""; ui.back2.hidden = false; root.querySelector("h2").focus({ preventScroll: true }); } else { say(`Deleted: ${name}. Undo brings it back.`); ui.undo.focus({ preventScroll: true }); } });
  const undo = () => { if (!habits.undo()) return; page = "list"; ui.back2.hidden = true; say(); show(); }; ui.undo.addEventListener("click", undo); ui.back2.addEventListener("click", undo);
  ui.remind.addEventListener("click", () => { const [hour, minute] = ui.time.value.split(":").map(Number); if (!Number.isInteger(hour) || !Number.isInteger(minute)) { ui.time.focus(); return; } const wrong = host.remind(habits.find(chosen), hour * 60 + minute); drawReminder(habits.find(chosen)); ui.told.textContent = wrong ?? ""; });
  ui.quiet.addEventListener("click", () => { host.remind(habits.find(chosen), null); ui.told.textContent = ""; drawReminder(habits.find(chosen)); ui.remind.focus({ preventScroll: true }); });
  ui.close.addEventListener("click", () => root.close());
  // Left open over midnight, the page would still show yesterday.
  document.addEventListener("visibilitychange", () => { if (root.open && !document.hidden && page !== "form") show(); });

  return {
    get isOpen() { return root.open; },
    /** Something was said while it is open. */
    refresh() { if (root.open && page !== "form") show(); },
    forget() { habits.forget(); if (root.open) form(); },
    /** @param wish {id} one to show, {form} for a new one  */
    open(wish = {}) {
      say(); ui.told.textContent = ""; ui.back2.hidden = habits.list.length > 0 || !habits.canUndo; month = 0; if (wish.id) chosen = wish.id; if (!root.open) root.showModal(); if (wish.form || !habits.list.length) return form(); page = "list"; show(); (wish.id ? ui.list.querySelector(`[data-id="${wish.id}"] .hb-tick`) : root.querySelector("h2"))?.focus({ preventScroll: true });
    },
  };
}
