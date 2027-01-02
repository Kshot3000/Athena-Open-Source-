/**
 * CALENDAR-1: the week as seven columns of sky, night at the edges and
 * daylight between, with what is planned lying in it at its hour. The panel
 * holds one event, a change waiting for the owner's yes, or the linked
 * calendars.
 */
import { showThing } from "./planned-things.mjs";
import { lossWords } from "./now-reach.mjs";
import { LOCALE, language } from "./language.mjs";
import { everyWords, moveAll, ruleKind, simpleRule, untilWords } from "./calendar-repeats.mjs";
import { parseEntryAsk } from "./calendar-add.mjs";
import { clockWords, dayName, dayStart, eventWords, fixedReason, movedTo, parseCalendarRequest, sameDay, timeWords } from "./calendar-source.mjs";
import { plainTrouble } from "./trouble.mjs";

const HOUR_PX = 60, DAY_MIN = 1440;
const SERVICES = Object.freeze([
  { id: "icloud", name: "iCloud", address: "https://caldav.icloud.com", user: "Your Apple Account email", steps: ["Open account.apple.com and sign in.", "Open “App-Specific Passwords” and make one named Athena.", "Paste it here. Your normal password will not work."] },
  { id: "google", name: "Google", ics: true, steps: ["Open Google Calendar on a computer, then Settings.", "Pick your calendar on the left, then “Integrate calendar”.", "Copy the “Secret address in iCal format” and paste it here.", "She can read it, but not change it. Google allows changes only to apps registered with them."] },
  { id: "outlook", name: "Outlook", ics: true, steps: ["Open Outlook on the web, then Settings, Calendar, Shared calendars.", "Under “Publish a calendar”, pick yours and “Can view all details”.", "Copy the ICS link and paste it here. She can read it, but not change it."] },
  { id: "fastmail", name: "Fastmail", address: "https://caldav.fastmail.com", user: "Your Fastmail address", steps: ["In Fastmail, open Settings, then Privacy & Security.", "Make an app password that may use calendars, and paste it here."] },
  { id: "yahoo", name: "Yahoo", address: "https://caldav.calendar.yahoo.com", user: "Your Yahoo address", steps: ["Open your Yahoo account's Security page.", "Make an app password named Athena, and paste it here."] },
  { id: "other", name: "Nextcloud or other", address: "", user: "User name", steps: ["Any calendar that speaks CalDAV works. Paste its address, and an app password if it offers one."] },
]);
const REPEATS = Object.freeze({ none: "Does not repeat", day: "Every day", weekday: "Every weekday", week: "Every week", week2: "Every 2 weeks", month: "Every month", year: "Every year" });
const two = n => String(n).padStart(2, "0");
const dateValue = d => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`, timeValue = d => `${two(d.getHours())}:${two(d.getMinutes())}`;
const fromInputs = (date, time = "00:00") => { const [y, m, d] = date.split("-").map(Number), [h, n] = time.split(":").map(Number); return new Date(y, m - 1, d, h, n); };
const sound = color => /^#[0-9a-f]{6}/i.test(color ?? "") ? color.slice(0, 7) : "#62e5ff";

/** Events of one day side by side where they overlap: [event, lane, lanes]. */
export function lanes(events) {
  const out = []; let group = [], ends = [], until = 0;
  const close = () => { for (const [event, lane] of group) out.push([event, lane, ends.length]); group = []; ends = []; };
  for (const event of [...events].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (event.start >= until) close();
    let lane = ends.findIndex(end => end <= event.start.getTime()); if (lane < 0) lane = ends.length;
    ends[lane] = event.end.getTime(); until = Math.max(...ends); group.push([event, lane]);
  }
  close(); return out;
}

/** What starts at least this long after another entry leaves that one's name in sight above it. */
const NAME_MIN = 30, INSETS = [0, .14, .26, .36];
/**
 * CAL-WHOLE-1: entries that share an hour, laid so that their names have room. What starts at about the same time
 * stands side by side; what starts later lies a little inward over the earlier one.
 * @returns {{ part: object, left: number, width: number, of: number, edge: boolean, room: number }[]} `left` and `width` as parts of
 *   the column, `of` how many share the hour, `edge` whether it would hide the right edge of the one it lies on, `room` the minutes until something else covers it
 */
export function cascade(parts) {
  const rows = [], laid = lanes(parts), shared = new Map(laid.map(([part, , of]) => [part, of]));
  for (const [part] of laid) {
    const last = rows.at(-1);
    if (last && part.start < last.until && part.start - last.from < NAME_MIN * 60_000) { last.parts.push(part); last.until = Math.max(last.until, part.end); continue; }
    const under = rows.filter(row => row.until > part.start).map(row => row.depth);
    rows.push({ from: part.start.getTime(), until: part.end.getTime(), depth: under.length ? Math.max(...under) + 1 : 0, parts: [part] });
  }
  return rows.flatMap((row, at) => {
    const inset = INSETS[Math.min(row.depth, INSETS.length - 1)];
    return lanes(row.parts).map(([part, lane, of]) => {
      const width = (1 - inset) / of, left = inset + lane * width;
      const over = rows.slice(at + 1).find(next => next.from < part.end.getTime() && INSETS[Math.min(next.depth, INSETS.length - 1)] < left + width);
      return { part, left, width, of: shared.get(part), edge: row.depth > 0 && lane === of - 1, room: ((over?.from ?? part.end) - part.start) / 60_000 };
    });
  });
}

export function createCalendarView(root, host) {
  const document = root.ownerDocument, book = () => host.book(), now = () => host.now();
  const ui = Object.fromEntries([...root.querySelectorAll("[data-cal]")].map(node => [node.dataset.cal, node]));
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // Somebody's own words: the page translation leaves them alone.
  const own = node => { node.translate = false; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const field = (label, node, note) => { const box = make("label", "sites-field"); box.append(make("span", "", label), node); if (note) box.append(make("small", "", note)); return box; };
  const input = (type, value, more = {}) => Object.assign(make("input"), { type, value, autocomplete: "off", ...more });
  let start = null, chosen = null, panel = null, busy = false, back = null;

  const monday = day => dayStart(day, -((day.getDay() + 6) % 7));
  // What was just done stays readable until the owner goes on; behind it,
  // whether the linked calendars answered.
  let note = ["", ""];
  function say(text, tone = "") { note = [text, tone]; paint(); }
  function paint() { const [problem] = book().problems, [text, tone] = note[0] ? note : problem ? [problem, "error"] : [book().reading ? "Reading your linked calendars." : "", ""]; if (ui.status.textContent !== text) ui.status.textContent = text; ui.status.dataset.tone = tone; }

  // ── The week ────────────────────────────────────────────────
  // A narrow window shows one day of the week at a time (CAL-LOOK-1).
  const narrow = document.defaultView.matchMedia("(max-width: 760px)"); narrow.addEventListener("change", () => render());
  function render() {
    if (!root.open) return;
    const days = Array.from({ length: 7 }, (_, i) => dayStart(start, i)), end = dayStart(start, 7), here = now(), month = d => d.toLocaleDateString(LOCALE, { month: "long" });
    const year = days[6].getFullYear() === here.getFullYear() ? "" : `, ${days[6].getFullYear()}`;
    ui.range.textContent = narrow.matches ? chosen.toLocaleDateString(LOCALE, { day: "numeric", month: "long", ...(chosen.getFullYear() !== here.getFullYear() && { year: "numeric" }) }) : language !== "en" ? new Intl.DateTimeFormat(LOCALE, { day: "numeric", month: "long", ...(year && { year: "numeric" }) }).formatRange(days[0], days[6]) : `${month(days[0])} ${days[0].getDate()} to ${month(days[0]) === month(days[6]) ? "" : `${month(days[6])} `}${days[6].getDate()}${year}`;
    const events = book().events(start, end);
    ui.days.replaceChildren(...days.map((day, at) => {
      const head = button("", () => { chosen = day; render(); scrollToHour(); ui.days.children[at].focus({ preventScroll: true }); }, "cal-day"), count = events.filter(e => e.start < dayStart(day, 1) && e.end > day).length;
      head.append(make("span", "", day.toLocaleDateString(LOCALE, { weekday: "short" })), make("strong", "", String(day.getDate())), make("i", count ? "cal-has" : ""));
      head.append(make("span", "sr-only", `${month(day)}, `), make("span", "sr-only", count ? `${count} planned` : "Nothing planned")); head.setAttribute("aria-pressed", String(sameDay(day, chosen)));
      if (sameDay(day, here)) head.dataset.today = "true"; return head;
    }));
    // An entry over several days is one bar across them; on a phone it stands once on each of its days.
    const whole = events.filter(e => e.allDay && e.start < end && e.end > start).map(event => ({ event, start: event.start < start ? start : event.start, end: event.end > end ? end : event.end }));
    ui.allday.replaceChildren(...lanes(whole).map(([part, lane]) => {
      const bar = pill(part.event), held = days.flatMap((day, at) => part.start < dayStart(day, 1) && part.end > day ? [at + 1] : []);
      bar.style.gridArea = `${lane + 1} / ${held[0]} / auto / ${held.at(-1) + 1}`; bar.dataset.chosen = String(held.some(at => sameDay(days[at - 1], chosen))); return bar;
    }));
    ui.allday.hidden = !whole.some(({ event }) => !narrow.matches || covers(event, chosen));
    ui.columns.replaceChildren(...days.map(day => {
      const column = make("div", "cal-column"); mark(column, day); column.dataset.past = String(dayStart(day, 1) <= here);
      column.addEventListener("click", event => { if (event.target !== column) return; const minutes = Math.floor(event.offsetY / HOUR_PX * 2) * 30; const from = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, Math.min(minutes, 1410)); edit({ kind: "add", title: "", place: "", when: { start: from, end: new Date(from.getTime() + 3_600_000), allDay: false } }); });
      const next = dayStart(day, 1);
      const parts = events.filter(e => !e.allDay && e.start < next && e.end > day).map(e => ({ event: e, start: e.start < day ? day : e.start, end: e.end > next ? next : e.end }));
      // A very short event still gets a height one can read and press.
      column.append(...cascade(parts.map(p => ({ ...p, end: new Date(Math.max(p.end.getTime(), p.start.getTime() + 28 * 60_000)) }))).map(({ part, left, width, of, edge, room }) => {
        const block = pill(part.event, true), from = part.start.getHours() * 60 + part.start.getMinutes(), long = Math.min((part.end - part.start) / 60_000, DAY_MIN - from);
        const high = Math.max(long / 60 * HOUR_PX - 3, 25), seen = Math.min(high, room / 60 * HOUR_PX);
        block.style.top = `${from / 60 * HOUR_PX}px`; block.style.height = `${high}px`; block.style.left = `calc(${left * 100}% + 3px)`; block.style.width = `calc(${width * 100}% - ${edge ? 10 : 6}px)`; if (long < 45) block.dataset.short = "true"; if (of > 1) block.dataset.lanes = String(of);
        // The words keep to the part that nothing lies on.
        block.dataset.seen = String(seen); if (block.dataset.thing) block.dataset.thing = seen >= 100 ? "large" : seen >= 50 ? "middle" : "small"; block.style.setProperty("--under", `${high - seen}px`); return block;
      }));
      if (sameDay(day, here)) { const line = make("div", "cal-now"); line.style.top = `${(here.getHours() * 60 + here.getMinutes()) / 60 * HOUR_PX}px`; line.setAttribute("aria-hidden", "true"); column.append(line); }
      return column;
    }));
    // A day on which entries share an hour gets more of the week's width.
    root.style.setProperty("--cols", [...ui.columns.children].map(column => `minmax(0,${column.querySelector("[data-lanes]") ? 1.4 : 1}fr)`).join(" "));
    wholeLines();
    ui.free.hidden = events.some(event => !narrow.matches || covers(event, chosen)) || !!panel;
    ui.none.textContent = narrow.matches ? "Nothing is planned on this day." : "Nothing is planned this week.";
    // Nothing here: what comes next, in the four weeks after, is one press away.
    const after = ui.free.hidden ? null : new Date(Math.max(here, narrow.matches ? chosen : start)), next = after && book().events(after, dayStart(after, 28)).filter(e => e.start > after).sort((a, b) => a.start - b.start)[0]; ui.soon.hidden = !next;
    if (next) {
      // NEXT-LEAF-1: the day it falls on, as a leaf of a calendar.
      const leaf = make("i", "cal-leaf"); leaf.setAttribute("aria-hidden", "true"); leaf.dataset.month = new Intl.DateTimeFormat(document.documentElement.lang || "en", { month: "short" }).format(next.start).replace(/\.$/, ""); leaf.dataset.day = next.start.getDate();
      ui.soon.replaceChildren(leaf, make("span", "", "Next"), own(make("strong", "", eventWords({ ...next, one: true }, here))));
      ui.soon.onclick = () => go(next.start);
    }
    ui.links.textContent = book().links.length ? `Linked (${book().links.length})` : "Link a calendar";
    paint();
    // The scroll bar takes room from the columns only, so the days above leave the same room free.
    root.style.setProperty("--bar", `${ui.grid.offsetWidth - ui.grid.clientWidth}px`);
    if (panel?.live) renderPanel();
    outOfSight();
  }
  /** Only whole lines are drawn: a name takes as many as its entry has room for, and a time that does not fit is left out (calendar.css). */
  function wholeLines() {
    const blocks = [...ui.columns.querySelectorAll(".cal-event")]; if (!blocks.length) return;
    const line = parseFloat(getComputedStyle(blocks.find(block => block.checkVisibility()) ?? blocks[0]).lineHeight) || 18;
    for (const block of blocks) {
      const lines = Math.max(1, Math.floor((Number(block.dataset.seen) - 8) / line)); block.style.setProperty("--lines", String(lines)); block.toggleAttribute("data-one", lines === 1); block.toggleAttribute("data-long", Number(block.dataset.seen) >= 120);
      if ("long" in block.dataset) block.style.setProperty("--name", `${block.querySelector("strong").offsetHeight}px`);
      // A name that no longer fits beside its picture comes first.
      if (/^(?:small|cut)$/.test(block.dataset.thing) && !block.dataset.kept) { const name = block.querySelector("strong"); block.dataset.thing = "small"; if (name.scrollWidth > name.clientWidth) block.dataset.thing = "cut"; }
      else if (block.dataset.kept) { block.dataset.thing = block.dataset.kept; delete block.dataset.kept; }
    }
    // A picture in the corner never lies under the words: in a narrow day the last line can reach it.
    const row = document.createRange(), under = blocks.filter(block => {
      if (!/^(?:middle|large)$/.test(block.dataset.thing) || !block.offsetParent) return false; const large = block.dataset.thing === "large", box = block.getBoundingClientRect(), side = large ? Math.min(46, box.width / 2) + 4 : 31, foot = box.bottom - (parseFloat(block.style.getPropertyValue("--under")) || 0) - (large ? 48 : 30);
      return [...block.querySelectorAll("strong,span:not(.sr-only)")].some(part => { const at = part.getBoundingClientRect(); if (!at.height || at.left >= box.right) return false; row.selectNodeContents(part); return [...row.getClientRects()].some(({ right, bottom }) => Math.min(right, at.right) > box.right - side && Math.min(bottom, at.bottom) > foot + 3); });
    });
    for (const block of under) { block.dataset.kept = block.dataset.thing; block.dataset.thing = "cut"; }
  }
  document.defaultView.addEventListener("resize", () => { if (root.open) wholeLines(); });
  /** CAL-MORE-1: what lies above or below the hours in sight, by its number. Pressed, the nearest of them comes into sight. */
  function outOfSight() {
    ui.above.style.setProperty("--over", `${ui.grid.offsetTop + 10}px`); const top = ui.grid.scrollTop, bottom = top + ui.grid.clientHeight, all = [...ui.columns.querySelectorAll(".cal-event")].filter(node => node.offsetParent), ahead = all.filter(node => !node.dataset.over), rows = ahead.length ? ahead : all;
    for (const [node, word, hidden] of [[ui.above, "Earlier", rows.filter(each => each.offsetTop + each.offsetHeight <= top + 6).sort((a, b) => b.offsetTop - a.offsetTop)], [ui.below, "Later", rows.filter(each => each.offsetTop >= bottom - 6).sort((a, b) => a.offsetTop - b.offsetTop)]]) {
      const count = panel || !ui.grid.clientHeight ? 0 : hidden.length; if (node.hidden === !count && node.dataset.count === String(count)) { node.goal = hidden[0]; continue; }
      node.hidden = !count; node.dataset.count = count; node.goal = hidden[0]; node.title = word; node.replaceChildren(make("span", "sr-only", word), make("b", "", String(count)));
    }
  }
  for (const node of [ui.above, ui.below]) node.addEventListener("click", () => { const at = node.goal; if (at) ui.grid.scrollTo({ top: Math.max(0, at.offsetTop - 30), behavior: document.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  ui.grid.addEventListener("scroll", outOfSight, { passive: true });
  const covers = (event, day) => event.start < dayStart(day, 1) && event.end > day;
  function mark(node, day) { node.dataset.chosen = String(sameDay(day, chosen)); if (sameDay(day, now())) node.dataset.today = "true"; }
  /** "9:30 to 10:30 am": a day of the week is narrow, and half of it needs no second am. */
  const inShort = words => words.replace(/^(\d{1,2}(?::\d\d)?) ([ap]m) to (\d{1,2}(?::\d\d)? \2)$/, "$1 to $3");
  function pill(event, timed = false) {
    const node = button("", () => look(event), "cal-event"); node.style.setProperty("--of", event.source === "own" ? "#62e5ff" : sound(event.color)); if (event.end <= now()) node.dataset.over = "true";
    node.append(own(make("strong", "", event.title))); if (timed) node.append(make("span", "", inShort(timeWords(event)))); if (timed && event.place) node.append(own(make("span", "", event.place)));
    node.append(make("span", "sr-only", dayName(event.start, now()))); if (panel?.event?.id === event.id) node.setAttribute("aria-current", "true"); showThing(node, event.title); return node;
  }
  // CAL-SHARED-1: entries that share an hour stand beside or over each other, and a narrow or short one has no room for all its words.
  // Under the mouse or the keyboard's focus the whole name and time stand above it, without covering its neighbour.
  let tip = null;
  function tell(block) {
    tip?.remove(); tip = null; if (!block?.isConnected) return;
    const name = block.querySelector("strong"), time = block.querySelector("strong ~ span:not(.sr-only)"), cut = name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 1 || time.offsetLeft >= block.clientWidth || block.dataset.short === "true";
    if (!cut) return;
    tip = make("div", "cal-tip"); tip.setAttribute("aria-hidden", "true"); tip.style.setProperty("--of", block.style.getPropertyValue("--of"));
    tip.append(...[...block.children].filter(part => !part.classList.contains("sr-only")).map(part => { const copy = make(part.tagName.toLowerCase(), "", part.textContent); if (part.translate === false) copy.translate = false; return copy; }));
    const column = block.parentElement, above = block.offsetTop - ui.grid.scrollTop > 96; column.append(tip);
    if (above) tip.style.bottom = `${column.clientHeight - block.offsetTop + 4}px`; else tip.style.top = `${block.offsetTop + block.offsetHeight + 4}px`;
  }
  ui.columns.addEventListener("pointerover", event => { if (event.pointerType === "mouse") tell(event.target.closest?.(".cal-column .cal-event")); });
  ui.columns.addEventListener("pointerleave", () => tell(null));
  ui.columns.addEventListener("focusin", event => { const block = event.target.closest?.(".cal-column .cal-event"); if (block?.matches(":focus-visible")) tell(block); });
  ui.columns.addEventListener("focusout", () => tell(null));
  /** The day's first entry near the top; today, what is on now or comes next. A little above the hour, so its name is not cut. */
  function scrollToHour() {
    const day = chosen ?? now(), today = sameDay(day, now()), rest = !today || narrow.matches ? [] : book().events(start, dayStart(start, 7)).filter(e => !e.allDay && e.end > now()); if (rest.length && !rest.some(e => sameDay(e.start, day) || e.start < now())) { ui.grid.scrollTop = Math.max(0, (Math.min(...rest.map(e => e.start.getHours())) - 1) * HOUR_PX - 14); return outOfSight(); }
    const first = book().events(start, dayStart(start, 7)).find(e => !e.allDay && sameDay(e.start, day) && (!today || e.end > now()));
    ui.grid.scrollTop = Math.max(0, (Math.min(first ? first.start.getHours() : 24, today ? now().getHours() : 8) - 1) * HOUR_PX - 14); outOfSight();
  }
  function go(day) { note = ["", ""]; chosen = dayStart(day); start = monday(day); render(); scrollToHour(); void book().need(start, dayStart(start, 7)).then(render, () => {}); }

  // ── The panel ───────────────────────────────────────────────
  function show(next) { note = ["", ""]; if (!panel) back = document.activeElement; panel = next; renderPanel(); render(); root.dataset.panel = "true"; ui.panel.hidden = false; ui.panel.focus({ preventScroll: true }); ui.panel.scrollTop = 0; }
  function shut() { const waited = panel?.waiting; panel = null; delete root.dataset.panel; ui.panel.hidden = true; ui.panel.replaceChildren(); if (waited) host.answered(null); render(); if (root.open) (back?.isConnected ? back : ui.quick).focus({ preventScroll: true }); }
  function renderPanel() { const body = panel.draw(); ui.panel.replaceChildren(button("×", shut, "pulse-close"), body); ui.panel.firstChild.setAttribute("aria-label", "Close this panel"); }

  function look(event) {
    show({ event, draw() {
      const box = make("section", "cal-sheet"), actions = make("div", "pulse-actions"), fixed = fixedReason(event); showThing(box, event.title);
      box.append(own(make("h3", "", event.title)), make("p", "cal-when", `${sentence(dayName(event.start, now()))}, ${timeWords(event)}`)); if (event.every) box.append(make("p", "cal-every", repeating(event))); if (event.place) box.append(own(make("p", "", event.place)));
      box.append(make("p", "cal-where", event.source === "own" ? "Athena's own calendar, on this device" : event.calendar));
      if (fixed) box.append(make("p", "pulse-note", fixed));
      else actions.append(button("Change", () => edit({ kind: "move", event, title: event.title, place: event.place, when: { start: event.start, end: event.end, allDay: event.allDay } }), "jobs-main"), button("Remove", () => card({ kind: "drop", event })));
      box.append(actions); return box;
    } });
  }
  const sentence = text => (text = text.replace(/^on /, ""), text[0].toUpperCase() + text.slice(1));

  /** "Every Tuesday until May 4". In another language the plain choice, such as "Every week". */
  const repeating = event => language === "en" ? sentence(everyWords(event) + untilWords(event, now())) : REPEATS[ruleKind(event)] ?? "It repeats";

  /** The event as fields; what stands in them is what will be saved. */
  function edit(change, waiting = false) {
    const values = { ...change }, choices = [{ value: "own", label: "Athena's own calendar" }, ...book().writable().map(c => ({ value: JSON.stringify([c.link, c.href]), label: `${c.name} (${c.account})`, to: [c.link, c.href] }))];
    const box = make("section", "cal-sheet"), form = make("form", "cal-form"), problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    const title = input("text", values.title ?? "", { maxLength: 120, required: true }), place = input("text", values.place ?? "", { maxLength: 160 }), all = input("checkbox", ""), lastDay = values.when.allDay ? dayStart(values.when.end, -1) : values.when.end;
    const day = input("date", dateValue(values.when.start), { required: true }), until = input("date", dateValue(lastDay < values.when.start ? values.when.start : lastDay), { required: true }), noon = values.when.allDay ? ["09:00", "10:00"] : [timeValue(values.when.start), timeValue(values.when.end)], from = input("time", noon[0], { required: true }), to = input("time", noon[1], { required: true });
    all.checked = values.when.allDay; const where = make("select"); for (const c of choices) where.append(Object.assign(make("option", "", c.label), { value: c.value }));
    const wanted = book().settings.target; where.value = wanted === "own" ? "own" : JSON.stringify(wanted); if (!where.value) where.value = "own";
    const times = make("div", "cal-times"), fromField = field("Starts", from), toField = field("Ends", to), untilField = field("Last day", until), allField = make("label", "cal-check"); allField.append(all, make("span", "", "All day"));
    const sync = () => { fromField.hidden = toField.hidden = all.checked; untilField.hidden = !all.checked; from.required = to.required = !all.checked; until.required = all.checked; }; all.addEventListener("change", sync); sync();
    // The end follows when the start or the day is moved.
    let length = values.when.end - values.when.start, dayLength = lastDay - dayStart(values.when.start);
    from.addEventListener("change", () => { if (from.value && !values.when.allDay) to.value = timeValue(new Date(fromInputs(day.value, from.value).getTime() + length)); }); to.addEventListener("change", () => { if (from.value && to.value) { length = fromInputs("2000-01-01", to.value) - fromInputs("2000-01-01", from.value); if (length <= 0) length += 86_400_000; } });
    day.addEventListener("change", () => { if (day.value) until.value = dateValue(new Date(fromInputs(day.value).getTime() + Math.max(0, dayLength) + 43_200_000)); });
    times.append(field("Day", day), fromField, toField, untilField); form.append(field("What", title), times, allField, field("Where (if you like)", place));
    // How often it comes back. A linked event that is already there keeps its own rule.
    const row = change.event?.source === "own" && change.event.every ? change.event : null, rule = change.every ?? row?.every ?? null, first = { every: rule, start: values.when.start }, kind = ruleKind(first), repeats = make("select"), stop = input("date", rule?.until ? dateValue(rule.until) : "");
    for (const [value, label] of Object.entries({ ...REPEATS, ...(kind === "same" ? { same: repeating(first) } : {}) })) repeats.append(Object.assign(make("option", "", label), { value })); repeats.value = kind;
    const repeatsField = field("Repeats", repeats), stopField = field("Until (if you like)", stop), which = make("select"), whichField = field("Which ones", which), again = make("div", "cal-times cal-again");
    for (const [value, label] of [["one", "Only this one"], ["all", "All of them"]]) which.append(Object.assign(make("option", "", label), { value })); which.value = change.all || !change.event?.one ? "all" : "one";
    const canRepeat = !change.event || change.event.source === "own", syncAgain = () => { const one = row && which.value === "one"; whichField.hidden = !row?.one; repeatsField.hidden = !canRepeat || !!one; stopField.hidden = repeatsField.hidden || repeats.value === "none"; again.hidden = whichField.hidden && repeatsField.hidden; };
    which.addEventListener("change", syncAgain); repeats.addEventListener("change", syncAgain); syncAgain(); again.append(whichField, repeatsField, stopField); times.after(allField); allField.after(again);
    /** The rule as the fields have it now: undefined leaves a row's own, null ends it. */
    function chosenRule(when) {
      if (!canRepeat || row && which.value === "one") return undefined; if (repeats.value === "none") return row ? null : undefined;
      const until = stop.value ? fromInputs(stop.value) : null, same = repeats.value === kind;
      // Untouched, a row moves with its own days. Else the day in the form is the first one.
      if (same && row && String(until ?? "") === String(rule.until ?? "")) return undefined;
      return same ? { ...moveAll({ ...first, allDay: when.allDay }, first, when)?.every ?? rule, until } : simpleRule(repeats.value, when.start, until);
    }
    if (change.kind === "add" && choices.length > 1) form.append(field("Calendar", where)); else if (change.event) form.append(make("p", "cal-where", change.event.source === "own" ? "Athena's own calendar" : change.event.calendar));
    const send = make("button", "jobs-main", change.kind === "add" ? "Add it" : "Save the change"); send.type = "submit"; const actions = make("div", "pulse-actions"); actions.append(problem, send, button("Not now", shut)); form.append(actions);
    form.addEventListener("submit", event => {
      event.preventDefault(); let when;
      if (all.checked) when = { start: fromInputs(day.value), end: dayStart(fromInputs(until.value), 1), allDay: true };
      else { when = { start: fromInputs(day.value, from.value), end: fromInputs(day.value, to.value), allDay: false }; if (when.end <= when.start) when.end = new Date(when.end.getFullYear(), when.end.getMonth(), when.end.getDate() + 1, when.end.getHours(), when.end.getMinutes()); }
      const target = choices.find(c => c.value === where.value)?.to ?? "own"; if (change.kind === "add" && choices.length > 1) book().set({ target });
      const every = chosenRule(when), ready = book().prepare({ ...change, title: title.value, place: place.value, when, target, every, all: which.value === "all" }); if (ready.refused) { problem.textContent = ready.refused; return; }
      void act(ready, send, problem);
    });
    const clash = change.when ? book().clashes(change.when, change.event?.id) : [];
    box.append(make("h3", "", change.kind === "add" ? "Add this?" : "Change this?")); if (clash.length && change.title) box.append(make("p", "cal-clash", `At the same time: ${clash.slice(0, 3).map(e => `${e.title}, ${timeWords(e)}`).join("; ")}.`)); box.append(form);
    show({ event: change.event, waiting, draw: () => box }); if (!change.title) title.focus();
  }
  /** Removing waits for a yes with the whole event in sight. */
  function card(change, waiting = false) {
    const ready = book().prepare(change); if (ready.refused) { say(ready.refused, "error"); return; }
    const box = make("section", "cal-sheet cal-card"), e = ready.event, problem = make("p", "jobs-problem"), actions = make("div", "pulse-actions"), yes = button(ready.one ? "Only this one" : ready.row ? "All of them" : "Remove it", () => void act(ready, yes, problem), "cal-remove"); problem.setAttribute("role", "alert");
    box.append(make("h3", "", "Remove this?"), own(make("p", "cal-title", e.title)), make("p", "cal-when", `${sentence(dayName(e.start, now()))}, ${timeWords(e)}`)); if (e.every) box.append(make("p", "cal-every", repeating(e))); if (e.place) box.append(own(make("p", "", e.place)));
    box.append(make("p", "cal-where", `From ${ready.where}`), problem); actions.append(yes); if (ready.one) { const all = button("All of them", () => void act(book().prepare({ ...change, all: true }), all, problem), "cal-remove"); actions.append(all); } actions.append(button("Keep it", shut)); box.append(actions); show({ event: e, waiting, draw: () => box });
  }
  async function act(ready, press, problem) {
    if (busy) return; busy = true; press.disabled = true; problem.textContent = ""; say("Saving.");
    try { const done = await book().commit(ready); busy = false; const waiting = panel?.waiting; if (panel) panel.waiting = false; shut(); if (ready.to) go(ready.to.start); say(done); if (waiting) host.answered(done); }
    catch (error) { busy = false; press.disabled = false; say(""); problem.textContent = lossWords(error); }
  }

  // ── Linked calendars ────────────────────────────────────────
  function linking(service = null) {
    let sure = "";
    show({ live: !service, draw() {
      const box = make("section", "cal-sheet");
      if (service) return draft(box, service);
      box.append(make("h3", "", "Linked calendars"));
      if (!host.native()) { box.append(make("p", "", "Linking a calendar needs the installed Athena app. Her own calendar works here.")); return box; }
      for (const link of book().links) {
        const row = make("div", "cal-link"), words = make("div"); words.append(make("strong", "", link.name), make("small", "", `${link.place}. ${link.calendars.some(c => c.write) ? "She asks before each change." : "She can only read it."}`));
        const names = make("ul"); for (const c of link.calendars) { const li = own(make("li", "", c.name)); li.style.setProperty("--of", sound(c.color)); names.append(li); } if (link.calendars.length > 1) words.append(names);
        row.append(words, button(sure === link.id ? "Yes, unlink" : "Unlink", () => { if (sure !== link.id) { sure = link.id; renderPanel(); return; } void book().unlink(link.id).then(() => say(`${link.name} is no longer linked. Nothing in it was changed.`), error => say(plainTrouble(error), "error")); })); box.append(row);
      }
      box.append(make("p", "", book().links.length ? "Link another one:" : "Athena can show the calendar you already use, and add to it when you say yes. Which one is it?"));
      const grid = make("div", "cal-services"); for (const each of SERVICES) grid.append(button(each.name, () => linking(each))); box.append(grid);
      const lead = make("select"); for (const [value, label] of [[0, "No notice"], [5, "5 minutes before"], [15, "15 minutes before"], [30, "30 minutes before"], [60, "1 hour before"]]) lead.append(Object.assign(make("option", "", label), { value: String(value) })); lead.value = String(book().settings.lead);
      lead.addEventListener("change", () => book().set({ lead: Number(lead.value) })); box.append(field("Tell me when something is about to start", lead, "Uses the same notices as your reminders."), make("p", "pulse-note", "Your events go only between this device and your calendar service. Her answers about them are worked out on this device."));
      return box;
    } });
  }
  function draft(box, service) {
    const form = make("form", "cal-form"), steps = make("ol", "cal-steps"), problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert"); for (const step of service.steps) steps.append(make("li", "", step));
    const address = input("text", service.address ?? "", { maxLength: 2000, required: true, inputMode: "url", spellcheck: false }), user = input("text", "", { maxLength: 200, required: true, spellcheck: false }), password = input("password", "", { maxLength: 500, required: true, autocomplete: "new-password" });
    if (service.ics) form.append(field("Private address of your calendar", address)); else { if (!service.address) form.append(field("Address", address)); form.append(field(service.user, user), field("App password", password)); }
    const send = make("button", "jobs-main", "Link it"); send.type = "submit"; const actions = make("div", "pulse-actions"); actions.append(send, button("Back", () => linking())); form.append(problem, actions);
    form.addEventListener("submit", async event => {
      event.preventDefault(); send.disabled = true; problem.textContent = ""; busy = true; say(`Asking ${service.name} for your calendars.`);
      try { const made = await book().link({ address: address.value.trim(), user: service.ics ? "" : user.value.trim(), password: service.ics ? "" : password.value }); password.value = ""; busy = false; linking(); say(`${made.name} is linked: ${made.calendars.map(c => c.name).join(", ")}.`); }
      catch (error) { busy = false; send.disabled = false; say(""); problem.textContent = lossWords(error); }
    });
    box.append(make("h3", "", `Link ${service.name}`), steps, form, make("p", "pulse-note", service.ics ? "Anyone who has this address can read the calendar, so she keeps it on this device only and never shows it." : "The password is kept on this device only. The chat and her model never see it.")); return box;
  }

  // ── The bar ─────────────────────────────────────────────────
  ui.prev.addEventListener("click", () => go(narrow.matches ? dayStart(chosen, -1) : dayStart(chosen, -7))); ui.next.addEventListener("click", () => go(narrow.matches ? dayStart(chosen, 1) : dayStart(chosen, 7)));
  ui.today.addEventListener("click", () => go(now())); ui.links.addEventListener("click", () => linking()); ui.close.addEventListener("click", () => root.close());
  ui.form.addEventListener("submit", event => {
    event.preventDefault(); const text = ui.quick.value.trim(); if (!text) return;
    const asked = [parseEntryAsk(text, now()), parseCalendarRequest(text, now()), parseCalendarRequest(`add ${text} to my calendar`, now())].find(each => each?.do === "add" && each.when && each.title); if (!asked) { say("Tell me what and when, like “Dentist Friday at 3 pm”.", "error"); return; }
    ui.quick.value = ""; edit({ kind: "add", title: asked.title, place: asked.place, when: asked.when, every: asked.every });
  });
  root.addEventListener("cancel", event => { if (panel) { event.preventDefault(); shut(); } });
  root.addEventListener("close", () => { if (panel) shut(); host.closed?.(); });
  ui.hours.replaceChildren(...Array.from({ length: 23 }, (_, i) => { const node = make("span", "", clockWords(new Date(2000, 0, 1, i + 1))); node.style.top = `${(i + 1) * HOUR_PX}px`; return node; }));

  return {
    render, get isOpen() { return root.open; },
    open(day = null) { if (!root.open) root.showModal(); go(day ?? now()); ui.title.focus({ preventScroll: true }); if (book().links.length) void book().refresh().catch(() => {}); },
    /** A change asked for in the chat, shown and waiting for a yes. */
    ask(change) { this.open(change.when?.start ?? change.event.start); if (change.kind === "drop") card(change, true); else edit({ ...change, title: change.title ?? change.event.title, place: change.place ?? change.event?.place ?? "" }, true); },
    move(event, when) { this.ask({ kind: "move", event, when: movedTo(event, when) }); }, link(id = "") { this.open(); linking(SERVICES.find(each => each.id === id) ?? null); },
    tick() { if (root.open && !panel) render(); },
  };
}
