/**
 * INVOICE-1: the invoices and estimates, kept on this device only
 * (`athena.invoices.v1`). Each one carries its own copy of everything on it, so
 * an old one never changes when the owner's address does. No DOM.
 */
import { isNumber } from "./invoice-sums.mjs";

export const INVOICES_KEY = "athena.invoices.v1";
export const LIMITS = Object.freeze({ line: 90, number: 24, block: 400, lines: 40, invoices: 300 });
/** Days until it is to be paid, or how long an estimate holds. 0 is at once. These stand on the page; told in words it may be any number up to a year. */
export const DAYS = Object.freeze([0, 7, 14, 30, 60]);

const text = (value, most) => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[^\P{C}\n\t]/gu, "").slice(0, most) : "";
const number = value => isNumber(value) ? String(value) : "";
const isDay = value => /^\d{4}-\d\d-\d\d$/.test(value ?? "") && new Date(`${value}T12:00:00Z`).toJSON()?.slice(0, 10) === value;
const isMoney = value => { try { return /^[A-Z]{3}$/.test(value) && !!new Intl.NumberFormat("en", { style: "currency", currency: value }); } catch { return false; } };
export const newLine = value => ({ what: text(value?.what, LIMITS.line), many: number(value?.many), each: number(value?.each) });
export const dayOf = when => `${String(when.getFullYear()).padStart(4, "0")}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}`;
export const dayAfter = (day, days) => { const when = new Date(`${day}T12:00:00Z`); when.setUTCDate(when.getUTCDate() + days); return when.toJSON().slice(0, 10); };

export const isDays = value => Number.isInteger(value) && value >= 0 && value <= 365;
/** BILL-REAL-1: what was paid of it before the rest, each with its day: [{ on, sum }]. An invoice of an older Athena has none. */
const gotten = value => (Array.isArray(value) ? value : []).filter(one => isDay(one?.on) && isNumber(one?.sum) && Number(one.sum) > 0).slice(0, 24).map(({ on, sum }) => ({ on, sum: String(sum) }));
/** Whatever was kept, as an invoice with every field in it. */
export const cleaned = (value, { today = dayOf(new Date()), money = "USD" } = {}) => ({
  id: text(value?.id, 40), kind: value?.kind === "estimate" ? "estimate" : "invoice", number: text(value?.number, LIMITS.number), date: isDay(value?.date) ? value.date : today, days: isDays(value?.days) ? value.days : 14,
  from: text(value?.from, LIMITS.line), reach: text(value?.reach, LIMITS.block), to: text(value?.to, LIMITS.line), toReach: text(value?.toReach, LIMITS.block),
  money: isMoney(value?.money) ? value.money : money, lines: (Array.isArray(value?.lines) ? value.lines : []).slice(0, LIMITS.lines).map(newLine),
  taxName: text(value?.taxName, 30), tax: number(value?.tax), pay: text(value?.pay, LIMITS.block), note: text(value?.note, LIMITS.block), paid: isDay(value?.paid) ? value.paid : "", got: gotten(value?.got),
});
/** What goes on from one invoice to the next. */
const STAYS = ["from", "reach", "money", "taxName", "tax", "pay", "note", "days"];
/** How one job is paid in parts is no word for the next. */
const HALVES = /^Half .{0,60}(?:now|up front|when it is done)/i;
export const lineWritten = line => !!(line.what.trim() || line.many || line.each);
export const isOpen = invoice => invoice.kind === "invoice" && !invoice.paid;
export const dueDay = invoice => dayAfter(invoice.date, invoice.days);

export function createInvoices({ storage = null, money = "USD", now = () => new Date(), id = () => globalThis.crypto.randomUUID() } = {}) {
  const today = () => dayOf(now()), clean = value => cleaned(value, { today: today(), money });
  let all = [], at = "", back = null;
  const load = () => { try { const kept = JSON.parse(storage?.getItem(INVOICES_KEY) ?? "null"), seen = new Set(); all = (Array.isArray(kept?.invoices) ? kept.invoices : []).map(clean).filter(one => one.id && !seen.has(one.id) && seen.add(one.id)).slice(0, LIMITS.invoices); at = all.some(one => one.id === kept?.at) ? kept.at : all.at(-1)?.id ?? ""; } catch { all = []; at = ""; } };
  load();
  const find = id => all.find(one => one.id === id) ?? null, before = id => all.filter(one => one.id !== id).at(-1);
  /** Nothing was written yet that is not in the one before it as well. */
  const blank = one => !one.to.trim() && !one.toReach.trim() && !one.lines.some(lineWritten) && ["from", "reach", "pay", "note", "tax"].every(field => { const was = before(one.id)?.[field] ?? ""; return !one[field].trim() || one[field] === was; });
  function keep() {
    const kept = all.filter(one => !blank(one));
    try { if (kept.length) storage?.setItem(INVOICES_KEY, JSON.stringify({ invoices: kept, at })); else storage?.removeItem(INVOICES_KEY); return true; } catch { return false; }
  }
  /** One more than the last of its kind, written as that one was: "2026-014" goes on with "2026-015". */
  function nextNumber(kind, except = "") {
    const taken = new Set(all.filter(one => one.id !== except && one.kind === kind).map(one => one.number.trim())), last = all.filter(one => one.id !== except && one.kind === kind && /\d/.test(one.number)).at(-1)?.number.trim(); let next = last ?? (kind === "estimate" ? "E-000" : "000");
    do { const [, front, digits, end] = /^(.*?)(\d+)(\D*)$/s.exec(next); next = `${front}${String(BigInt(digits) + 1n).padStart(digits.length, "0")}${end}`; } while (taken.has(next));
    return next.slice(0, LIMITS.number);
  }
  // The owner's name and an empty line are filled in by the page itself, so they are no change of theirs.
  const essence = one => one ? JSON.stringify({ ...one, from: "", lines: one.lines.filter(lineWritten) }) : "";
  const tidy = () => { all = all.filter(one => one.id === at || !blank(one)); };
  return {
    get list() { return all.filter(one => !blank(one)).reverse(); },
    get now() { return find(at); },
    get begun() { return all.some(one => !blank(one)); },
    get full() { return this.list.length >= LIMITS.invoices; },
    get unpaid() { return this.list.filter(isOpen); },
    get today() { return today(); },
    isBlank: blank, find, nextNumber,
    twin: one => all.find(other => other.id !== one.id && other.kind === one.kind && one.number.trim() && other.number.trim() === one.number.trim() && !blank(other)) ?? null,
    isLate: one => isOpen(one) && dueDay(one) < today(),
    /** The newest invoice to somebody of this name, for the address. */
    lastTo: name => all.filter(one => one.id !== at && one.to.trim().toLowerCase() === String(name).trim().toLowerCase() && one.toReach.trim()).at(-1) ?? null,
    get people() { return [...new Set(this.list.map(one => one.to.trim()).filter(Boolean))]; },
    /** A new one, with the owner's own lines from the last. Null when there is no room for more. */
    start(fields = {}) {
      if (this.full) return null;
      const last = all.filter(one => !blank(one)).at(-1), kind = fields.kind === "estimate" ? "estimate" : "invoice"; at = ""; tidy();
      const one = clean({ ...Object.fromEntries(STAYS.map(field => [field, last?.[field]])), ...fields, kind, id: id(), number: nextNumber(kind), date: today(), paid: "", got: [] }); if (fields.note === undefined) one.note = one.note.split("\n").filter(line => !HALVES.test(line)).join("\n"); if (!one.toReach && one.to) one.toReach = this.lastTo(one.to)?.toReach ?? ""; all.push(one); at = one.id; keep(); return one;
    },
    /** False when there was no room to keep it. */
    change(fields, id = at) { all = all.map(one => one.id === id ? clean({ ...one, ...fields }) : one); return keep(); },
    pick(id) { if (find(id)) { at = id; tidy(); keep(); } return find(at); },
    remove(id) { const where = all.findIndex(one => one.id === id), [one] = where < 0 ? [] : all.splice(where, 1); if (at === id) at = ""; keep(); return one ? { one, where } : null; },
    putBack({ one, where }) { all.splice(where, 0, one); at = one.id; tidy(); return keep(); },
    /** Does something that "undo that" can take back. */
    act(run) {
      const before = all, was = at; all = [...all]; const done = run(), touched = before.map((one, where) => ({ id: one.id, one, where })).filter(({ id, one }) => find(id) !== one && !(blank(one) && !find(id)));
      for (const { id } of all) if (!before.some(one => one.id === id)) touched.push({ id, one: null }); back = { was, touched: touched.map(each => ({ ...each, then: essence(find(each.id)) })) }; return done;
    },
    /** The ids of what "undo that" would bring back as it was. */
    get taken() { return new Set((back?.touched ?? []).filter(({ one }) => one).map(({ id }) => id)); },
    /** The id of what is there again, null when there is nothing to take back, false when it was changed since. */
    undo() {
      const last = back; back = null; if (!last?.touched.length) return null; if (last.touched.some(({ id, then }) => essence(find(id)) !== then)) return false;
      for (const { id, one, where } of last.touched) { const here = all.findIndex(other => other.id === id); if (here >= 0) all.splice(here, 1, ...(one ? [one] : [])); else if (one) all.splice(where, 0, one); }
      const [{ id }] = last.touched; at = [id, last.was, all.at(-1)?.id].find(find) ?? ""; keep(); return at;
    },
    forget() { all = []; at = ""; back = null; try { storage?.removeItem(INVOICES_KEY); } catch { /* nothing was kept */ } },
  };
}
