/**
 * BILLS-1: what has to be paid again and again, when it is due, and what it all
 * comes to. A bill comes every week, every month or every year; one that pays
 * itself, like a subscription, is never waiting for its owner. Nothing here
 * draws and nothing here pays: these are only notes. Sums are whole cents, and
 * days are whole numbers counted from 1970 in the owner's own calendar.
 *
 * BILLS-REAL-1: a bill may also come every 2 months or every 10 days ("months-2",
 * "days-10"), and may hold, only where it was said: `whole`, the full price of one
 * that is split; `until`, its last day; `sums`, what single turns really cost;
 * `part`, what was paid of one turn; `then`, its price from a later day on.
 */
import { dateOf, dayNumber } from "./habits-logic.mjs";

export { dateOf, dayNumber };
export const BILLS_KEY = "athena.bills.v1", MOST = 60, NAME = 40, HIGHEST = 100_000_000;
/** How often a bill comes: so many weeks or months, and how many times in a year. */
export const EVERY = Object.freeze({ week: { weeks: 1, year: 52 }, fortnight: { weeks: 2, year: 26 }, month: { months: 1, year: 12 }, quarter: { months: 3, year: 4 }, half: { months: 6, year: 2 }, year: { months: 12, year: 1 } });
const TURNS = { days: 365, weeks: 52, months: 12 }, MOST_TURNS = { days: 366, weeks: 52, months: 60 };
/** The same for any of them: "months-2" is every 2 months. null for what is none. */
export function rhythmOf(every) { if (Object.hasOwn(EVERY, every)) return EVERY[every]; const [, unit, many] = /^(days|weeks|months)-(\d{1,3})$/.exec(String(every)) ?? [], n = Number(many); return n >= 2 && n <= MOST_TURNS[unit] ? { [unit]: n, year: TURNS[unit] / n } : null; }
/** "Every 2 months" as it is kept: the name of a usual rhythm, or its own. */
export function rhythmFor(many, unit) { const n = unit === "year" ? many * 12 : many, kind = unit === "year" ? "months" : `${unit}s`; for (const [name, each] of Object.entries(EVERY)) if (each[kind] === n) return name; const own = `${kind}-${n}`; return rhythmOf(own) ? own : null; }
const PAID_KEPT = 400;

export const cleanName = name => { const text = [...String(name ?? "").replace(/\s+/g, " ").trim()].slice(0, NAME).join("").trim(); return text && (/^i\p{Lu}/u.test(text) ? text : text[0].toLocaleUpperCase() + text.slice(1)); };
const isDay = day => Number.isInteger(day) && day > 0 && day < 100_000, isCents = cents => Number.isInteger(cents) && cents > 0 && cents <= HIGHEST, isMoney = value => { try { return /^[A-Z]{3}$/.test(value) && !!new Intl.NumberFormat("en", { style: "currency", currency: value }); } catch { return false; } };

/** The day of one of its turns, counted from its first. The 31st is the last day of a shorter month, and the 31st again after it. */
export function turnDay({ first, every }, nr) {
  const { days, weeks, months } = rhythmOf(every); if (!months) return first + nr * (days ?? weeks * 7);
  const start = dateOf(first), month = start.getMonth() + nr * months, size = new Date(start.getFullYear(), month + 1, 0).getDate();
  return dayNumber(new Date(start.getFullYear(), month, Math.min(start.getDate(), size), 12));
}
/** The number of its last turn on or before a day; -1 before its first. */
function turnBy(bill, day) {
  if (day < bill.first) return -1; const { days, weeks, months } = rhythmOf(bill.every); if (!months) return Math.floor((day - bill.first) / (days ?? weeks * 7));
  const a = dateOf(bill.first), b = dateOf(day), nr = Math.floor(((b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()) / months); return turnDay(bill, nr) > day ? nr - 1 : nr;
}
/** Its days between two days, both counted in. */
export function turnsIn(bill, from, to) { const days = []; if (bill.until) to = Math.min(to, bill.until); for (let nr = Math.max(0, turnBy(bill, from - 1) + 1); turnDay(bill, nr) <= to; nr++) days.push(turnDay(bill, nr)); return days; }
export const aYear = bill => Math.round(bill.cents * rhythmOf(bill.every).year), aMonth = bill => Math.round(bill.cents * rhythmOf(bill.every).year / 12);
/** What one of its turns costs: as it was said for that one, or its price on that day. */
export const costOn = (bill, day) => bill.sums?.[day] ?? (bill.then && day >= bill.then.from ? bill.then.cents : bill.cents);
/** What is still to pay of that turn, when some of it was paid. */
export const openOn = (bill, day) => costOn(bill, day) - (bill.part?.day === day ? bill.part.cents : 0);
/** How many turns are left of one that ends, from a day on. null for one that goes on. */
export const turnsLeft = (bill, from) => bill.until ? turnsIn(bill, from, bill.until).length : null;
const SUMS_KEPT = 60;
/** What a bill holds besides, as far as it can be true. */
function besides(each, cents) {
  const sums = Object.entries(each.sums && typeof each.sums === "object" ? each.sums : {}).filter(([day, sum]) => isDay(Number(day)) && isCents(sum)).sort(([a], [b]) => a - b).slice(-SUMS_KEPT);
  return { ...(isCents(each.whole) && each.whole > cents && { whole: each.whole }), ...(isDay(each.until) && { until: each.until }), ...(sums.length && { sums: Object.fromEntries(sums) }), ...(isDay(each.part?.day) && isCents(each.part?.cents) && { part: { day: each.part.day, cents: each.part.cents } }), ...(isDay(each.then?.from) && isCents(each.then?.cents) && { then: { from: each.then.from, cents: each.then.cents } }) };
}
/** Sums, one for each money, the one with the most bills first: [{ money, cents }]. */
export function addUp(rows) { const sums = new Map(); for (const { money, cents } of rows) { const one = sums.get(money) ?? { money, cents: 0, many: 0 }; one.cents += cents; one.many++; sums.set(money, one); } return [...sums.values()].sort((a, b) => b.many - a.many).map(({ money, cents }) => ({ money, cents })); }

function read(kept) {
  const list = [], names = new Set();
  for (const each of Array.isArray(kept?.bills) ? kept.bills : []) {
    const name = cleanName(each?.name), key = name.toLocaleLowerCase(); if (!name || names.has(key) || list.length >= MOST || !isCents(each.cents) || !isDay(each.first)) continue; names.add(key);
    list.push({ id: list.length + 1, name, cents: each.cents, money: isMoney(each.money) ? each.money : "USD", every: rhythmOf(each.every) ? each.every : "month", first: each.first, auto: each.auto === true, paid: [...new Set((Array.isArray(each.paid) ? each.paid : []).filter(isDay))].sort((a, b) => a - b).slice(-PAID_KEPT), bell: typeof each.bell === "string" ? each.bell.slice(0, 40) : "", ...besides(each, each.cents) });
  }
  return list;
}

/** @param storage where they are kept  @param now() the time  @param money the code of the money at home  @param changed(before, after) both lists, after every change */
export function createBills({ storage = null, now = () => new Date(), money = "USD", changed = () => {} } = {}) {
  let list = [], before = null, next = 1;
  try { list = read(JSON.parse(storage?.getItem(BILLS_KEY) ?? "null")); } catch { /* A broken store is no bills. */ }
  next = list.length + 1;
  const copy = () => list.map(bill => ({ ...bill, paid: [...bill.paid] }));
  /** A price from a later day on is the price once the turn it is about now has come to that day. */
  const roll = () => { for (const bill of list) if (bill.then && current(bill) >= bill.then.from) { const { cents, whole } = bill; bill.cents = bill.then.cents; if (whole) { if (whole > bill.cents) bill.whole = whole; else delete bill.whole; } for (const day of turnsIn(bill, bill.first, bill.then.from - 1).slice(-12)) if (bill.paid.includes(day) && !bill.sums?.[day]) bill.sums = { ...bill.sums, [day]: cents }; delete bill.then; } };
  const keep = () => { roll(); try { storage?.setItem(BILLS_KEY, JSON.stringify({ v: 1, bills: list.map(({ id, ...bill }) => bill) })); } catch { /* They last until Athena closes. */ } };
  const change = act => { before = copy(); act(); keep(); changed(before, list); };
  const today = () => dayNumber(now()), find = id => list.find(bill => bill.id === id) ?? null;
  const taken = (name, but) => list.some(bill => bill.id !== but && !over(bill) && bill.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  /** A wish as it can be kept, or null. */
  const tidy = wish => { const name = cleanName(wish?.name); return name && isCents(wish.cents) && isDay(wish.first) && rhythmOf(wish.every) ? { name, cents: wish.cents, money: isMoney(wish.money) ? wish.money : home(), every: wish.every, first: wish.first, auto: wish.auto === true } : null; };
  const home = () => addUp(list)[0]?.money ?? money;
  /** Done for that day: marked, or it paid itself by then. */
  const settled = (bill, day) => bill.auto ? day <= today() : bill.paid.includes(day);
  /** The turn it is about now: the last one while it is not paid, else the next one that is not. Older ones are let go. */
  function current(bill) {
    if (bill.until) { const days = turnsIn(bill, bill.first, bill.until), open = days.find((day, nr) => !settled(bill, day) && !(days[nr + 1] <= today())); return open ?? days.at(-1) ?? bill.first; }
    const at = turnBy(bill, today()); if (at >= 0 && !settled(bill, turnDay(bill, at))) return turnDay(bill, at);
    let nr = at + 1; while (settled(bill, turnDay(bill, nr))) nr++; return turnDay(bill, nr);
  }
  /** One that ended, with its last turn done. It stays in the month it ended in, and is no bill any more. */
  const over = bill => !!bill.until && settled(bill, current(bill));
  const row = (bill, day) => { const paid = settled(bill, day); return { bill, day, money: bill.money, cents: paid ? costOn(bill, day) : openOn(bill, day), paid, late: !paid && day < today() }; };
  roll();

  return {
    get list() { return list.some(over) ? list.filter(bill => !over(bill)) : list; }, get full() { return this.list.length >= MOST; }, get canUndo() { return before !== null; }, get home() { return home(); }, today, find, current, settled, over,
    /** The new bill, or null when something is missing, its name is taken, or the page is full. */
    add(wish) { const made = tidy(wish); if (!made || this.full || taken(made.name)) return null; const bill = { id: next++, ...made, paid: [], bell: "", ...besides(wish, made.cents) }, same = made.name.toLocaleLowerCase(); change(() => { list = [...list.filter(each => !over(each) || each.name.toLocaleLowerCase() !== same).slice(-(MOST - 1)), bill]; }); return bill; },
    change(id, wish) { const bill = find(id), made = bill && tidy({ ...bill, ...wish }); if (!made || taken(made.name, id)) return false; change(() => { const more = besides({ ...bill, ...wish }, made.cents); for (const key of ["whole", "until", "sums", "part", "then"]) delete bill[key]; Object.assign(bill, made, more, Array.isArray(wish.paid) && { paid: wish.paid }); }); return true; },
    remove(id) { if (!find(id)) return false; change(() => { list = list.filter(bill => bill.id !== id); }); return true; },
    /**
     * BILL-BEFORE-1. "The rent is due on the 1st", said on the 5th, is next on the 1st to come. "I paid the rent" a minute later
     * is this month's, which the bill does not know of. The turn before its first, or null when that is not what was meant.
     */
    turnBefore(id) {
      const bill = find(id); if (!bill || bill.auto || bill.paid.length || bill.until || bill.part) return null;
      const day = current(bill); return day === bill.first && (day - today()) * rhythmOf(bill.every).year > 240 ? turnDay(bill, -1) : null;
    },
    /** That turn is paid, and the bill goes back to it. */
    markBefore(id, cents) {
      const day = this.turnBefore(id), bill = find(id); if (day === null) return null;
      // From the 31st back to a short month it goes on to one that has a 31st, or it would be the 28th for good.
      let back = -1; while (rhythmOf(bill.every).months && dateOf(turnDay(bill, back)).getDate() !== dateOf(bill.first).getDate()) back--;
      const first = turnDay(bill, back), paid = turnsIn({ ...bill, first }, first, day); change(() => { Object.assign(bill, { first, paid }); if (cents) bill.sums = { ...bill.sums, [day]: cents }; }); return day;
    },
    /** Marks one turn as paid or not. One that pays itself is not marked. */
    mark(id, day, done) { const bill = find(id); if (!bill || bill.auto || turnsIn(bill, day, day).length !== 1 || bill.paid.includes(day) === done) return false; change(() => { bill.paid = done ? [...bill.paid, day].sort((a, b) => a - b).slice(-PAID_KEPT) : bill.paid.filter(one => one !== day); if (bill.part?.day === day) delete bill.part; }); return true; },
    /** Marks the turn each of these is about now, as one step, so one "Undo" takes them all back. */
    markAll(ids) { const all = ids.map(find).filter(bill => bill && !bill.auto).map(bill => ({ bill, day: current(bill) })); if (!all.length) return false; change(() => { for (const { bill, day } of all) { bill.paid = [...bill.paid, day].sort((a, b) => a - b).slice(-PAID_KEPT); if (bill.part?.day === day) delete bill.part; } }); return true; },
    /** Which routine reminds of it. No step of its own, so "Undo" is for what the owner did last. */
    ring(id, bell) { const bill = find(id); if (bill) { bill.bell = bell; for (const was of before ?? []) if (was.id === id) was.bell = bell; keep(); } },
    /** What falls between two days, by day. `late` also brings what is still open from before. */
    between(from, to, { late = false } = {}) {
      return list.flatMap(bill => { const days = turnsIn(bill, from, to), open = current(bill); return [...(late && open < from && !settled(bill, open) ? [open] : []), ...days].map(day => row(bill, day)); }).sort((a, b) => a.day - b.day || b.cents - a.cents);
    },
    /** A month's rows: 0 is this one, which also holds what is late. */
    month(ahead = 0) { const date = now(), from = dayNumber(new Date(date.getFullYear(), date.getMonth() + ahead, 1, 12)), to = dayNumber(new Date(date.getFullYear(), date.getMonth() + ahead + 1, 0, 12)); return { from, to, rows: this.between(from, to, { late: ahead === 0 }) }; },
    /** One step back, and the same again brings it forward. */
    undo() { if (!before) return false; const was = copy(); list = before; before = was; keep(); changed(was, list); return true; },
    forget() { const was = list; list = []; before = null; try { storage?.removeItem(BILLS_KEY); } catch { /* Nothing was kept. */ } changed(was, list); },
  };
}

/** The rule of a routine that rings on its days, or `early`, 0 or 1, days before them. The last day of a month is the 31st. */
export function bellRule({ first, every }, early, today) {
  const { days, weeks, months } = rhythmOf(every), from = Math.max(0, turnBy({ first, every }, today)), start = dateOf(turnDay({ first, every }, from) - early), day = dateOf(first).getDate();
  const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
  return { from: key, every: days ? { unit: "day", step: days } : weeks ? { unit: "week", step: weeks, days: [start.getDay()] } : { unit: "month", step: months, on: [early ? day === 1 ? 31 : day - 1 : day] } };
}
