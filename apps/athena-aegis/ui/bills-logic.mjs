/**
 * BILLS-1: what has to be paid again and again, when it is due, and what it all
 * comes to. A bill comes every week, every month or every year; one that pays
 * itself, like a subscription, is never waiting for its owner. Nothing here
 * draws and nothing here pays: these are only notes. Sums are whole cents, and
 * days are whole numbers counted from 1970 in the owner's own calendar.
 */
import { dateOf, dayNumber } from "./habits-logic.mjs";

export { dateOf, dayNumber };
export const BILLS_KEY = "athena.bills.v1", MOST = 60, NAME = 40, HIGHEST = 100_000_000;
/** How often a bill comes: so many weeks or months, and how many times in a year. */
export const EVERY = Object.freeze({ week: { weeks: 1, year: 52 }, fortnight: { weeks: 2, year: 26 }, month: { months: 1, year: 12 }, quarter: { months: 3, year: 4 }, half: { months: 6, year: 2 }, year: { months: 12, year: 1 } });
const PAID_KEPT = 400;

export const cleanName = name => { const text = [...String(name ?? "").replace(/\s+/g, " ").trim()].slice(0, NAME).join("").trim(); return text && (/^i\p{Lu}/u.test(text) ? text : text[0].toLocaleUpperCase() + text.slice(1)); };
const isDay = day => Number.isInteger(day) && day > 0 && day < 100_000, isCents = cents => Number.isInteger(cents) && cents > 0 && cents <= HIGHEST, isMoney = value => { try { return /^[A-Z]{3}$/.test(value) && !!new Intl.NumberFormat("en", { style: "currency", currency: value }); } catch { return false; } };

/** The day of one of its turns, counted from its first. The 31st is the last day of a shorter month, and the 31st again after it. */
export function turnDay({ first, every }, nr) {
  const { weeks, months } = EVERY[every]; if (weeks) return first + nr * weeks * 7;
  const start = dateOf(first), month = start.getMonth() + nr * months, size = new Date(start.getFullYear(), month + 1, 0).getDate();
  return dayNumber(new Date(start.getFullYear(), month, Math.min(start.getDate(), size), 12));
}
/** The number of its last turn on or before a day; -1 before its first. */
function turnBy(bill, day) {
  if (day < bill.first) return -1; const { weeks, months } = EVERY[bill.every]; if (weeks) return Math.floor((day - bill.first) / (weeks * 7));
  const a = dateOf(bill.first), b = dateOf(day), nr = Math.floor(((b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth()) / months); return turnDay(bill, nr) > day ? nr - 1 : nr;
}
/** Its days between two days, both counted in. */
export function turnsIn(bill, from, to) { const days = []; for (let nr = Math.max(0, turnBy(bill, from - 1) + 1); turnDay(bill, nr) <= to; nr++) days.push(turnDay(bill, nr)); return days; }
export const aYear = bill => bill.cents * EVERY[bill.every].year, aMonth = bill => Math.round(aYear(bill) / 12);
/** Sums, one for each money, the one with the most bills first: [{ money, cents }]. */
export function addUp(rows) { const sums = new Map(); for (const { money, cents } of rows) { const one = sums.get(money) ?? { money, cents: 0, many: 0 }; one.cents += cents; one.many++; sums.set(money, one); } return [...sums.values()].sort((a, b) => b.many - a.many).map(({ money, cents }) => ({ money, cents })); }

function read(kept) {
  const list = [], names = new Set();
  for (const each of Array.isArray(kept?.bills) ? kept.bills : []) {
    const name = cleanName(each?.name), key = name.toLocaleLowerCase(); if (!name || names.has(key) || list.length >= MOST || !isCents(each.cents) || !isDay(each.first)) continue; names.add(key);
    list.push({ id: list.length + 1, name, cents: each.cents, money: isMoney(each.money) ? each.money : "USD", every: Object.hasOwn(EVERY, each.every) ? each.every : "month", first: each.first, auto: each.auto === true, paid: [...new Set((Array.isArray(each.paid) ? each.paid : []).filter(isDay))].sort((a, b) => a - b).slice(-PAID_KEPT), bell: typeof each.bell === "string" ? each.bell.slice(0, 40) : "" });
  }
  return list;
}

/** @param storage where they are kept  @param now() the time  @param money the code of the money at home  @param changed(before, after) both lists, after every change */
export function createBills({ storage = null, now = () => new Date(), money = "USD", changed = () => {} } = {}) {
  let list = [], before = null, next = 1;
  try { list = read(JSON.parse(storage?.getItem(BILLS_KEY) ?? "null")); } catch { /* A broken store is no bills. */ }
  next = list.length + 1;
  const copy = () => list.map(bill => ({ ...bill, paid: [...bill.paid] }));
  const keep = () => { try { storage?.setItem(BILLS_KEY, JSON.stringify({ v: 1, bills: list.map(({ id, ...bill }) => bill) })); } catch { /* They last until Athena closes. */ } };
  const change = act => { before = copy(); act(); keep(); changed(before, list); };
  const today = () => dayNumber(now()), find = id => list.find(bill => bill.id === id) ?? null;
  const taken = (name, but) => list.some(bill => bill.id !== but && bill.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  /** A wish as it can be kept, or null. */
  const tidy = wish => { const name = cleanName(wish?.name); return name && isCents(wish.cents) && isDay(wish.first) && Object.hasOwn(EVERY, wish.every) ? { name, cents: wish.cents, money: isMoney(wish.money) ? wish.money : home(), every: wish.every, first: wish.first, auto: wish.auto === true } : null; };
  const home = () => addUp(list)[0]?.money ?? money;
  /** Done for that day: marked, or it paid itself by then. */
  const settled = (bill, day) => bill.auto ? day <= today() : bill.paid.includes(day);
  /** The turn it is about now: the last one while it is not paid, else the next one that is not. Older ones are let go. */
  function current(bill) {
    const at = turnBy(bill, today()); if (at >= 0 && !settled(bill, turnDay(bill, at))) return turnDay(bill, at);
    let nr = at + 1; while (settled(bill, turnDay(bill, nr))) nr++; return turnDay(bill, nr);
  }
  const row = (bill, day) => ({ bill, day, money: bill.money, cents: bill.cents, paid: settled(bill, day), late: !settled(bill, day) && day < today() });

  return {
    get list() { return list; }, get full() { return list.length >= MOST; }, get canUndo() { return before !== null; }, get home() { return home(); }, today, find, current, settled,
    /** The new bill, or null when something is missing, its name is taken, or the page is full. */
    add(wish) { const made = tidy(wish); if (!made || list.length >= MOST || taken(made.name)) return null; const bill = { id: next++, ...made, paid: [], bell: "" }; change(() => list.push(bill)); return bill; },
    change(id, wish) { const bill = find(id), made = bill && tidy({ ...bill, ...wish }); if (!made || taken(made.name, id)) return false; change(() => Object.assign(bill, made)); return true; },
    remove(id) { if (!find(id)) return false; change(() => { list = list.filter(bill => bill.id !== id); }); return true; },
    /** Marks one turn as paid or not. One that pays itself is not marked. */
    mark(id, day, done) { const bill = find(id); if (!bill || bill.auto || turnsIn(bill, day, day).length !== 1 || bill.paid.includes(day) === done) return false; change(() => { bill.paid = done ? [...bill.paid, day].sort((a, b) => a - b).slice(-PAID_KEPT) : bill.paid.filter(one => one !== day); }); return true; },
    /** Marks the turn each of these is about now, as one step, so one "Undo" takes them all back. */
    markAll(ids) { const all = ids.map(find).filter(bill => bill && !bill.auto).map(bill => ({ bill, day: current(bill) })); if (!all.length) return false; change(() => { for (const { bill, day } of all) bill.paid = [...bill.paid, day].sort((a, b) => a - b).slice(-PAID_KEPT); }); return true; },
    /** Which routine reminds of it. No step of its own, so "Undo" is for what the owner did last. */
    ring(id, bell) { const bill = find(id); if (bill) { bill.bell = bell; for (const was of before ?? []) if (was.id === id) was.bell = bell; keep(); } },
    /** What falls between two days, by day. `late` also brings what is still open from before. */
    between(from, to, { late = false } = {}) {
      return list.flatMap(bill => { const days = turnsIn(bill, from, to), open = current(bill); return [...(late && open < from ? [open] : []), ...days].map(day => row(bill, day)); }).sort((a, b) => a.day - b.day || b.cents - a.cents);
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
  const { weeks, months } = EVERY[every], from = Math.max(0, turnBy({ first, every }, today)), start = dateOf(turnDay({ first, every }, from) - early), day = dateOf(first).getDate();
  const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
  return { from: key, every: weeks ? { unit: "week", step: weeks, days: [start.getDay()] } : { unit: "month", step: months, on: [early ? day === 1 ? 31 : day - 1 : day] } };
}
