/**
 * TRACK-1: what the owner keeps track of, on one calm screen. On the left the
 * kinds, in the middle what was written down, day by day, and on the right how
 * the last days went. The chart draws only what was written down: a day without
 * an entry is a gap, never a zero.
 */
import { HINTS, NAMES, TRACKED, TRACK_REFUSED, amount, asTable, bySort, cash, charted, chartedName, daily, hours, line, moveTotal, parseTrackRequest, readQuick, refusal, standing, total, urgent, waterTotal } from "./track.mjs";
import { trackTyped } from "./track-real.mjs";
import { movedThing, showThing, sortThing, spentThing } from "./planned-things.mjs";
import { dayStart, moneyOf } from "./track-words.mjs";

const SVG = "http://www.w3.org/2000/svg", PAD = { left: 46, right: 8, top: 26, bottom: 26 };
const TYPE = { money: "12.50 lunch", water: "2 glasses", weight: "180", pressure: "120 over 80", sugar: "105", medicine: "Vitamins", sleep: "7.5 hours", exercise: "30 minutes walk" };
const ADDS = new Set(["money", "water", "sleep", "exercise"]);

/** Round steps for an axis from `low` to `high`, three or four of them. */
export function steps(low, high) {
  const raw = (high - low || 1) / 3, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(n => n * power).find(n => n >= raw), from = Math.floor(low / step + 1e-9) * step, out = [];
  for (let at = from; ; at += step) { out.push(Math.round(at * 1000) / 1000); if (at >= high - 1e-9 || out.length > 8) return out; }
}

export function createTrackView(root, host) {
  const document = root.ownerDocument, book = () => host.book(), now = () => host.now?.() ?? new Date();
  const ui = Object.fromEntries([...root.querySelectorAll("[data-track]")].map(node => [node.dataset.track, node])), spans = [...root.querySelectorAll("[data-days]")];
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const own = node => { node.translate = false; return node; };
  /** TRACK-3D-1: the thing that stands for a kind, for the eye only. */
  const sign = each => Object.assign(make("img", "track-sign"), { src: `./assets/track/${each}.webp`, alt: "", decoding: "async", draggable: false });
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const part = (tag, set, className) => { const node = document.createElementNS(SVG, tag); for (const [key, value] of Object.entries(set)) node.setAttribute(key, value); if (className) node.setAttribute("class", className); return node; };
  const locale = host.locale ?? "en-US", clock = when => new Date(when).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const dayLabel = when => { const back = Math.round((dayStart(now()) - dayStart(when)) / 86_400_000), d = new Date(when); return back <= 0 ? "Today" : back === 1 ? "Yesterday" : d.toLocaleDateString(locale, back < 7 ? { weekday: "long" } : { month: "short", day: "numeric", ...(d.getFullYear() !== now().getFullYear() && { year: "numeric" }) }); };
  // On a narrow window the days are below the list, so the list starts short.
  const page = () => document.defaultView.innerWidth <= 1180 ? 8 : 60;
  let kind = "money", days = 30, shown = 0, writing = null, saying = 0;

  function say(text, { undo = false, tone = "" } = {}) {
    clearTimeout(saying); ui.said.textContent = text; ui.status.dataset.tone = tone; ui.undo.hidden = !undo || !text;
    if (text) saying = setTimeout(() => say(""), undo ? 12_000 : 7000);
  }
  const kept = () => { if (!book().saved) say("This device would not save that, so it is gone when Athena closes.", { tone: "error" }); };
  function refused(rows) { const why = refusal(rows.map(row => row.text), host.screen); if (why) say(TRACK_REFUSED[why], { tone: "error" }); return !!why; }

  function drawNames() {
    ui.names.replaceChildren(...TRACKED.map(each => {
      const row = make("li"), last = book().last(each), node = button("", () => choose(each), "track-kind"); row.dataset.kind = each;
      node.append(sign(each), make("span", "", NAMES[each]), make("small", "", last ? dayLabel(last.at) : "")); if (each === kind) node.setAttribute("aria-current", "true"); row.append(node); return row;
    }));
  }
  /** On a phone the names are one row that moves sideways: the open one stays in sight. */
  const nameInSight = () => { const node = ui.names.querySelector("[aria-current]"), row = node?.closest(".track-side"); if (row && row.scrollWidth > row.clientWidth) row.scrollLeft += node.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - node.offsetWidth) / 2; };
  function choose(next) { kind = next; shown = page(); writing = null; ui.limit.hidden = true; ui.care.hidden = true; say(""); render(); }

  // ── What was written down ───────────────────────────────────
  function field(item) {
    const long = kind === "journal", form = make("form", "track-write"), input = Object.assign(make(long ? "textarea" : "input"), { value: long ? item.text : kind === "money" ? `${amount(item)} ${item.text}`.trim() : line(item), maxLength: long ? 6000 : 120 }); let over = false;
    input.setAttribute("aria-label", "Change it"); form.append(input); if (long) { input.rows = Math.min(14, Math.max(4, Math.ceil(item.text.length / 60))); const done = make("button", "", "Done"); done.type = "submit"; form.append(done); }
    const finish = keep => {
      if (over) return; const said = input.value.trim(), read = keep && said ? readQuick(kind, said, now()) : null, rows = read?.length === 1 && read[0].kind === kind ? read : null;
      if (keep && said && !rows) { say(`She can't read that. Write it like “${TYPE[kind]}”.`, { tone: "error" }); return; } if (rows && refused(rows)) return;
      over = true; writing = null; if (rows && book().edit(item.id, { value: rows[0].value, text: rows[0].text, ...(rows[0].unit && { unit: rows[0].unit }), ...(kind === "pressure" && { low: rows[0].low, pulse: rows[0].pulse }) })) { say("Changed.", { undo: true }); kept(); } render(); focusOn(item.id);
    };
    form.addEventListener("submit", event => { event.preventDefault(); finish(true); }); if (!long) input.addEventListener("blur", () => { if (!over) { over = true; writing = null; queueMicrotask(render); } });
    input.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); finish(false); } }); return form;
  }
  function entry(item) {
    const row = make("li", "track-item"); row.dataset.item = item.id; if (writing === item.id) { row.append(field(item)); return row; }
    if (kind === "money" || kind === "exercise") showThing(row, "", (kind === "money" ? spentThing : movedThing)(item.text) || "none");
    const words = own(button(line(item), () => { writing = item.id; render(); const input = root.querySelector(".track-write :is(input,textarea)"); input?.focus(); if (kind !== "journal") input?.select(); }, "track-text"));
    const off = button("×", () => { const next = row.nextElementSibling ?? row.previousElementSibling, to = next?.dataset.item; book().remove([item.id]); say("Taken out.", { undo: true }); kept(); focusOn(to); }, "track-off"); off.setAttribute("aria-label", "Take it out");
    row.append(words, make("time", "", clock(item.at)), off); return row;
  }
  const focusOn = id => (id && root.querySelector(`[data-item="${id}"] .track-text`) || (kind === "journal" ? ui.page : ui.quick)).focus({ preventScroll: true });
  function sumOf(rows) { return kind === "money" ? total(rows) : kind === "water" ? waterTotal(rows) : kind === "sleep" ? hours(rows.reduce((a, r) => a + r.value, 0)) : kind === "exercise" ? moveTotal(rows) : ""; }
  function drawSheet() {
    const all = book().of(kind), rows = all.slice(-shown).reverse(), byDay = new Map(), long = kind === "journal";
    for (const row of rows) { const day = dayStart(row.at).getTime(); byDay.set(day, [...(byDay.get(day) ?? []), row]); }
    ui.name.textContent = NAMES[kind]; ui.sign.src = ui.art.src = `./assets/track/${kind}.webp`; ui.sign.hidden = !all.length; ui.save.hidden = !all.length; ui.more.hidden = all.length <= shown; ui.quick.hidden = long; ui.page.hidden = !long; ui.quick.placeholder = TYPE[kind] ?? ""; root.dataset.kind = kind;
    ui.entries.replaceChildren(...[...byDay].map(([day, own]) => {
      const block = make("section", "track-day"), head = make("h4", "", dayLabel(day)), list = make("ul"), sum = own.length > 1 ? sumOf(own) : ""; if (sum) head.append(make("span", "", sum)); list.append(...own.map(entry)); block.append(head, list); return block;
    }));
    ui.art.hidden = all.length > 0; ui.none.hidden = all.length > 0; ui.none.textContent = all.length ? "" : "Nothing here yet. Write the first one above, or just tell her:"; if (!all.length) ui.none.append(own(make("q", "", HINTS[kind])));
  }

  // ── The last days ───────────────────────────────────────────
  const short = when => new Date(when).toLocaleDateString(locale, { month: "short", day: "numeric" });
  function drawLook() {
    const from = dayStart(now(), 1 - days).getTime(), rows = book().of(kind, from); ui.look.hidden = kind === "journal" || kind === "medicine" || !book().of(kind).length && !(kind === "money" && book().limits.length); root.toggleAttribute("data-wide", ui.look.hidden); if (ui.look.hidden) return;
    for (const each of spans) each.setAttribute("aria-pressed", String(Number(each.dataset.days) === days));
    const newest = rows.at(-1), points = newest ? daily(book(), kind, days, now()) : [], full = points.filter(p => p.value !== null), of = charted(kind, rows), unit = of?.unit, adds = ADDS.has(kind), alone = !adds && rows.length === 1;
    const mean = key => full.reduce((sum, p) => sum + p[key], 0) / full.length;
    ui.sum.textContent = !newest ? "Nothing" : kind === "sleep" ? hours(mean("value")) : adds ? sumOf(rows) : kind === "pressure" ? `${Math.round(mean("value"))} over ${Math.round(mean("low"))}` : amount({ ...newest, value: mean("value") });
    ui.about.textContent = !newest ? `in the last ${days} days` : kind === "sleep" ? "a night, on average" : adds ? `in the last ${days} days` : alone ? `only one entry in the last ${days} days` : "on average";
    // One day of readings has no course to draw: the number says it all.
    ui.chart.replaceChildren(...(newest && (adds || full.length > 1) ? chart(points, full, unit, adds, of.text, chartedName(kind, rows)) : []));
    const signs = new Set(rows.map(r => r.unit)), sorts = kind === "money" && signs.size === 1 ? bySort(rows) : [];
    ui.sorts.replaceChildren(...(sorts.length > 1 ? [bars(sorts, unit)] : [])); drawBudgets();
  }
  // ── Budgets ─────────────────────────────────────────────────
  function drawBudgets() {
    ui.budgets.hidden = kind !== "money"; if (ui.budgets.hidden) return; const { limits } = book();
    ui.limits.hidden = !limits.length; ui.budget.hidden = !ui.limit.hidden;
    ui.limits.replaceChildren(...limits.map(limit => {
      const { spent, left } = standing(limit, book(), now()), row = make("li"), open = button("", () => writeBudget(limit), "track-text"), bar = make("i"), name = limit.what ? own(make("span", "", limit.what.charAt(0).toUpperCase() + limit.what.slice(1))) : make("span", "", "Everything");
      bar.style.width = `${Math.min(100, spent / limit.value * 100)}%`; row.toggleAttribute("data-over", left < 0); showThing(name, "", limit.what ? spentThing(limit.what) : "./assets/track/money.webp");
      open.append(name, make("strong", "track-value", cash(Math.abs(left), limit.unit)), make("small", "", `${cash(spent, limit.unit)} of ${cash(limit.value, limit.unit)}`), make("small", "track-value", `${left < 0 ? "over" : "left"} this ${limit.per}`));
      const off = button("×", () => { book().unlimit([limit]); say("Taken out.", { undo: true }); kept(); ui.budget.focus({ preventScroll: true }); }, "track-off"), room = make("div", "track-room"); off.setAttribute("aria-label", "Take it out"); room.append(bar); row.append(open, off, room); return row;
    }));
  }
  function writeBudget(limit) {
    const { what, value, per } = ui.limit.elements; ui.limit.hidden = false; what.value = limit?.what ?? ""; value.value = limit?.value ?? ""; per.value = limit?.per ?? "month"; ui.limit.dataset.was = limit?.what ?? ""; ui.limit.toggleAttribute("data-old", !!limit);
    drawBudgets(); (limit ? value : what).focus(); ui.limit.scrollIntoView({ block: "nearest" }); if (limit) value.select();
  }
  function shutBudget() { ui.limit.hidden = true; drawBudgets(); ui.budget.focus({ preventScroll: true }); }
  function setBudget(limit, old) {
    if (refused([{ text: limit.what }])) return false;
    if (!book().limit(limit, old)) { say("That is more budgets than she can keep. Take one out first.", { tone: "error" }); return false; }
    say("Budget set.", { undo: true }); kept(); return true;
  }
  const words = (value, unit, text) => kind === "money" ? cash(value, unit) : kind === "sleep" ? hours(value) : kind === "water" ? amount({ kind, unit: "glass", value }) : amount({ kind, unit, text, value: Math.round(value * 10) / 10 });
  let drawn = 0;
  function chart(points, full, unit, adds, text = "", name = "") {
    // TRACK-CHART-1: as wide as its card really is, so its letters keep their size and the days get all the room.
    drawn = ui.chart.clientWidth; const WIDE = Math.max(250, drawn / (parseFloat(getComputedStyle(ui.chart).fontSize) / 10) || 400), HIGH = Math.min(300, Math.max(210, WIDE * .8));
    const top = Math.max(...full.map(p => p.value)), least = Math.min(...full.map(p => p.low ?? p.value)), room = Math.max((top - least) * .15, top * .01), marks = adds ? steps(0, top) : steps(least - room, top + room), low = marks[0], high = marks.at(-1);
    const slot = (WIDE - PAD.left - PAD.right) / points.length, x = i => PAD.left + slot * (i + .5), y = value => PAD.top + (HIGH - PAD.top - PAD.bottom) * (1 - (value - low) / (high - low)), svg = part("svg", { viewBox: `0 0 ${WIDE} ${HIGH}`, role: "img", "aria-label": `${NAMES[kind]}, day by day. The same numbers are in the list.` });
    // Round glass: lit from the left, a light in each dot, and a soft glow under the line.
    const defs = part("defs", {}), fade = (tag, id, set, stops) => { const node = part(tag, { id, ...set }); for (const [offset, color, much = 1] of stops) node.append(part("stop", { offset, "stop-color": color, "stop-opacity": much })); defs.append(node); };
    fade("linearGradient", "track-glass", {}, [[0, "#3d9be8"], [.28, "#d2f3ff"], [.55, "#56b9f6"], [1, "#1c62c4"]]); fade("radialGradient", "track-ball", { fx: .34, fy: .28 }, [[0, "#ffffff"], [.45, "#8fe0ff"], [1, "#2f86e6"]]); fade("linearGradient", "track-under", { x2: 0, y2: 1 }, [[0, "#59c4ff", .42], [1, "#59c4ff", 0]]); svg.append(defs);
    for (const mark of marks) { const text = part("text", { x: PAD.left - 8, y: y(mark) + 4, "text-anchor": "end" }); text.textContent = kind === "money" ? cash(mark, unit) : mark.toLocaleString("en-US"); svg.append(part("line", { x1: PAD.left, x2: WIDE - PAD.right, y1: y(mark), y2: y(mark) }, "track-grid"), text); }
    for (const i of days === 7 ? [0, 3, 6] : [0, 10, 20, 29]) { const text = part("text", { x: x(i), y: HIGH - 6, "text-anchor": i === 0 && days > 7 ? "start" : i === points.length - 1 ? "end" : "middle" }); text.textContent = i === points.length - 1 ? "Today" : short(points[i].at); svg.append(text); }
    const wide = Math.min(24, Math.max(3, slot - 2)), seen = points.map((p, i) => ({ ...p, i })).filter(p => p.value !== null);
    if (adds) for (const p of seen) { const h = Math.max(1, y(low) - y(p.value)), r = Math.min(4, wide / 2, h), left = x(p.i) - wide / 2, y0 = y(low); svg.append(part("path", { d: `M${left} ${y0}v${-(h - r)}q0 ${-r} ${r} ${-r}h${wide - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }, "track-bar")); }
    else if (kind === "pressure") for (const p of seen) svg.append(part("rect", { x: x(p.i) - Math.min(4, wide / 2), width: Math.min(8, wide), y: y(p.value), height: Math.max(2, y(p.low) - y(p.value)), rx: 3 }, "track-bar"));
    else { svg.append(part("path", { d: `M${x(seen[0].i)} ${y(low)}${seen.map(p => `L${x(p.i)} ${y(p.value)}`).join("")}V${y(low)}z` }, "track-under")); svg.append(part("path", { d: seen.map((p, n) => `${n ? "L" : "M"}${x(p.i)} ${y(p.value)}`).join("") }, "track-glow")); for (const more of ["track-halo", "track-line"]) { const again = svg.lastChild.cloneNode(); again.setAttribute("class", more); svg.append(again); } for (const p of seen) svg.append(part("circle", { cx: x(p.i), cy: y(p.value), r: 5 }, "track-dot")); }
    // The most and the least say themselves.
    if (kind !== "pressure" && seen.length > 1) {
      const most = seen.reduce((a, b) => b.value > a.value ? b : a), fewest = seen.reduce((a, b) => b.value < a.value ? b : a);
      for (const [p, off] of most.value === fewest.value ? [] : adds ? [[most, -7]] : [[most, -13], [fewest, 22]]) {
        const near = x(p.i), peak = part("text", { x: near, y: y(p.value) + off, "text-anchor": near < PAD.left + 46 ? "start" : near > WIDE - 54 ? "end" : "middle" }, "track-peak"); peak.textContent = words(p.value, unit, text); svg.append(peak);
      }
    }
    const tip = make("p", "track-tip"), cross = part("line", { y1: PAD.top, y2: HIGH - PAD.bottom }, "track-cross"); tip.hidden = true; cross.setAttribute("visibility", "hidden"); svg.prepend(cross);
    // The nearest day with something on it, wherever the pointer is.
    const point = event => {
      const box = svg.getBoundingClientRect(), at = (event.clientX - box.left) / box.width * WIDE, p = seen.reduce((a, b) => Math.abs(x(b.i) - at) < Math.abs(x(a.i) - at) ? b : a);
      cross.setAttribute("x1", x(p.i)); cross.setAttribute("x2", x(p.i)); cross.setAttribute("visibility", "visible"); tip.hidden = false; tip.replaceChildren(make("strong", "", kind === "pressure" ? `${Math.round(p.value)} over ${Math.round(p.low)}` : words(p.value, unit, text)), make("span", "", dayLabel(p.at)));
      const share = x(p.i) / WIDE; tip.style.left = `${share * 100}%`; tip.style.translate = `${share < .25 ? 0 : share > .75 ? -100 : -50}% 0`;
    };
    svg.addEventListener("pointermove", point); svg.addEventListener("pointerdown", point); svg.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); });
    return [...(name ? [make("p", "track-of", name)] : []), svg, tip];
  }
  // Only a real change of its room draws it again.
  new ResizeObserver(() => { if (root.open && drawn && ui.chart.clientWidth && Math.abs(ui.chart.clientWidth - drawn) > 6) drawLook(); }).observe(ui.chart);
  function bars(sorts, unit) {
    const list = make("ul", "track-sorts"), most = sorts[0][1]; for (const [name, sum] of sorts) { const row = make("li"), bar = make("i"); if (kind === "money") showThing(row, "", sortThing(name)); bar.style.width = `${Math.max(1.5, sum / most * 100)}%`; row.append(make("span", "", name), make("span", "track-value", cash(sum, unit)), bar); list.append(row); } list.setAttribute("aria-label", "What it went to"); return list;
  }

  function render() {
    if (!root.open || writing && document.activeElement?.closest?.(".track-write")) return;
    const at = document.activeElement?.closest?.("[data-kind]")?.dataset.kind, side = ui.names.contains(document.activeElement);
    drawNames(); drawSheet(); drawLook(); if (side) ui.names.querySelector(`[data-kind="${at}"] button`)?.focus({ preventScroll: true });
  }
  ui.form.addEventListener("submit", event => {
    event.preventDefault(); const input = kind === "journal" ? ui.page : ui.quick, said = input.value.trim(); if (!said) return;
    // "Set a grocery budget of 400 a month" is no expense.
    const asked = kind === "money" && parseTrackRequest(said, now()); if (asked?.do === "limit") { if (setBudget(asked)) input.value = ""; render(); return; }
    const rows = trackTyped(kind, said, book(), now()) ?? readQuick(kind, said, now()); if (!rows) { say(`She can't read that. Write it like “${TYPE[kind]}”.`, { tone: "error" }); return; } if (refused(rows)) return;
    const added = book().add(rows); if (!added.length) { say("Her log is full. Take out what you no longer need first.", { tone: "error" }); return; }
    // What named another measure went there, and the page follows it.
    const moved = added[0].kind !== kind; if (moved) { kind = added[0].kind; shown = page(); writing = null; render(); nameInSight(); }
    input.value = ""; ui.care.textContent = urgent(added[0], now()).replaceAll("**", ""); ui.care.hidden = !ui.care.textContent; say(moved ? `Written down under ${NAMES[kind]}.` : "Written down.", { undo: true }); kept();
  });
  ui.page.addEventListener("keydown", event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); ui.form.requestSubmit(); } });
  ui.budget.addEventListener("click", () => writeBudget()); ui.unset.addEventListener("click", shutBudget);
  ui.limit.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); shutBudget(); } });
  ui.limit.addEventListener("submit", event => {
    event.preventDefault(); const { what, value, per } = ui.limit.elements, got = /^[\s\d.,$€£]+$/.test(value.value) ? moneyOf(value.value) : null, old = ui.limit.hasAttribute("data-old") ? book().limitFor(ui.limit.dataset.was) : null;
    if (!got) { say("She can't read that. Write it like “400”.", { tone: "error" }); value.focus({ preventScroll: true }); ui.limit.scrollIntoView({ block: "end" }); return; }
    if (setBudget({ what: what.value.trim(), ...got, unit: got.unit || old?.unit || "", per: per.value }, old)) shutBudget();
  });
  for (const each of spans) each.addEventListener("click", () => { days = Number(each.dataset.days); drawLook(); });
  ui.more.addEventListener("click", () => { shown += 60; render(); });
  ui.undo.addEventListener("click", () => { const back = book().undo(); if (back) kind = back.kind; say(""); render(); focusOn(); });
  ui.save.addEventListener("click", () => void Promise.resolve(host.save(`${NAMES[kind]}.csv`, new TextEncoder().encode(`\ufeff${asTable(book().of(kind))}`))).then(name => { if (name) say("Saved. Any spreadsheet opens it."); }, () => say("That could not be saved.", { tone: "error" })));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { writing = null; ui.limit.hidden = true; ui.care.hidden = true; say(""); });
  return { render, open(to) {
    // The page opens where something stands: on what was written down last, when the kind it shows is empty.
    if (to) kind = to; else if (!book().last(kind)) kind = TRACKED.filter(each => book().last(each)).sort((a, b) => book().last(b).at - book().last(a).at)[0] ?? kind;
    shown = page(); writing = null; if (!root.open) root.showModal(); render(); nameInSight(); if (to) focusOn(); }, get isOpen() { return root.open; } };
}
