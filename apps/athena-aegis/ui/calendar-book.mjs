/**
 * CALENDAR-1: her own calendar and the linked ones as one book. It reads,
 * and it prepares a change; nothing in a linked calendar changes before
 * commit() is called, and only the owner's press on the card calls that.
 */
import { dayKey, moveAll, nextOnes, spread } from "./calendar-repeats.mjs";
import { restored } from "./take-back.mjs";
import { LIMITS, dayStart, eventWords, fixedReason, loadOwn, loadSettings, makeEvent, moment, saveOwn, saveSettings, within } from "./calendar-source.mjs";

/** What reads and writes a linked calendar's files: nobody without one needs it. */
const files = () => import("./calendar-files.mjs");

export function createCalendarBook(host) {
  let own = loadOwn(host.storage()), settings = loadSettings(host.storage()), links = [], linked = [], problems = [], span = null, reading = null, read = 0;
  const now = () => host.now(), newId = () => host.id();
  const first = at => dayStart(at, -31), last = at => dayStart(at, 190);
  function keepOwn(next) { if (!saveOwn(next, host.storage())) throw new Error("This device would not save that."); own = next; host.changed(); }

  /** Read the linked calendars again, wide enough for [from, to]. */
  async function refresh(from = null, to = null) {
    const wide = { from: new Date(Math.min(first(now()), from ?? Infinity, span?.from ?? Infinity)), to: new Date(Math.max(last(now()), to ?? 0, span?.to ?? 0)) };
    // Two years are enough in one go; beyond that only what was asked for.
    if (wide.to - wide.from > 800 * 86_400_000) Object.assign(wide, { from: dayStart(from ?? now(), -31), to: dayStart(to ?? now(), 62) });
    if (!host.native() || !links.length) { linked = []; problems = []; span = wide; return; }
    const mine = ++read;
    const work = (async () => {
      let batches, readBatch; try { ({ readBatch } = await files()); batches = await host.call("events", { from: moment(wide.from), to: moment(wide.to) }); } catch (error) { if (mine === read) { problems = [String(error?.message ?? error)]; host.changed(); } return; }
      if (mine !== read) return;
      const failed = new Set(batches.filter(b => b.problem).map(b => `${b.link}|${b.calendar}`));
      // A calendar that did not answer keeps what was last read from it.
      linked = [...batches.filter(b => !b.problem).flatMap(b => readBatch(b, wide.from, wide.to)), ...linked.filter(e => failed.has(`${e.link}|${e.at}`))].slice(0, LIMITS.shown * 2);
      problems = batches.filter(b => b.problem).map(b => `${b.name}: ${b.problem}`); span = wide; host.changed();
    })();
    reading = work; host.changed(); try { await work; } finally { if (reading === work) { reading = null; host.changed(); } }
  }
  async function need(from, to) { if (!span || from < span.from || to > span.to) await refresh(from, to); else if (reading) await reading; }
  async function open() {
    if (!host.native()) return;
    links = await host.call("links"); if (settings.target !== "own" && !writable().some(isTarget)) { settings = { ...settings, target: "own" }; }
    host.changed(); if (links.length) await refresh();
  }
  const writable = () => links.flatMap(link => link.calendars.filter(c => c.write).map(c => ({ link: link.id, href: c.href, name: c.name, account: link.name, color: c.color })));
  const isTarget = c => settings.target !== "own" && settings.target[0] === c.link && settings.target[1] === c.href;
  const target = () => writable().find(isTarget) ?? null;

  // Every question looks through the whole book several times, so it stands ready until something in it or the day changes.
  let whole = null;
  const events = (from = null, to = null) => {
    if (from) return within([...own.flatMap(e => spread(e, from, to ?? last(now()))), ...linked], from, to ?? last(now()));
    const since = first(now()), till = to ?? last(now()); if (whole?.own !== own || whole.linked !== linked || +whole.since !== +since || +whole.till !== +till) whole = { own, linked, since, till, rows: [...own.flatMap(e => spread(e, since, till)), ...linked].sort((a, b) => a.start - b.start) };
    return [...whole.rows];
  };
  const clashes = (when, but = null) => when.allDay ? [] : events(when.start, when.end).filter(e => !e.allDay && !e.free && e.id !== but && e.end > when.start);

  /** What stands in the way in the next weeks, each thing once. */
  function inTheWay(to, but) {
    if (!to.every) return clashes(to, but);
    const found = nextOnes(to, now(), 6).flatMap(one => clashes(one, but)); return found.filter((e, i) => found.findIndex(other => other.id === e.id) === i);
  }
  /**
   * A change made ready: what it is, where, and nothing done yet. One of a row
   * is changed by itself, unless `all` is set or the row itself was handed over.
   * `every` is the row's new rule, or null when it stops repeating.
   */
  function prepare(change) {
    if (change.kind !== "add") { const reason = fixedReason(change.event); if (reason) return { refused: reason }; }
    const place = change.kind === "add" ? (change.target ?? settings.target) : change.event.source === "own" ? "own" : [change.event.link, change.event.at];
    const { event } = change, row = event?.source === "own" && event.every ? own.find(e => e.id === event.id) ?? event : null, one = !!row && !!event.one && !change.all;
    const names = { title: change.title ?? event?.title, place: change.place ?? event?.place }, moved = row && !one && change.kind === "move" && change.every !== null ? moveAll({ ...row, every: change.every ?? row.every }, event, change.when) : null;
    const to = change.kind === "drop" ? null : makeEvent(moved ? { ...names, when: moved, every: moved.every, skip: moved.skip } : { ...names, when: change.when, every: one ? null : change.every }, one ? newId() : event?.id ?? newId());
    if (change.kind !== "drop" && !to) return { refused: "It needs a name and a time, with the end after the start." };
    if (change.kind === "add" && place === "own" && own.length >= LIMITS.own) return { refused: `Her own calendar holds ${LIMITS.own.toLocaleString("en-US")} events, and it is full. Remove some first.` };
    const where = place === "own" ? "Athena's own calendar" : writable().find(c => c.link === place[0] && c.href === place[1]);
    if (!where) return { refused: "That calendar can only be read here." };
    return { kind: change.kind, event: one ? event : row ?? event ?? null, row, one, to, place, where: typeof where === "string" ? where : `${where.name}, ${where.account}`, clash: to ? inTheWay(to, event?.id) : [] };
  }
  /** Do what was prepared. Called for her own calendar, or from the card. `ready.also` is what went along with it, in words. */
  async function commit(ready) { const done = await carryOut(ready); ready.also = ready.event ? host.along?.(ready.event, ready.to) ?? "" : ""; return done + ready.also; }
  async function carryOut(ready) {
    const { kind, event, row, one, to, place } = ready;
    if (place === "own") {
      // Taken out by hand first: an event dropped twice is simply gone.
      if (kind === "add") keepOwn([...own, to]); else { if (!own.some(e => e.id === event.id)) throw new Error("That event is no longer there.");
        // One day taken out of a row. A row with no day left is gone as well.
        if (one) { const rest = makeEvent({ ...row, when: row, skip: [...row.skip, dayKey(event.start)] }, row.id); keepOwn([...own.flatMap(e => e.id !== row.id ? [e] : spread(rest, rest.start, new Date(8.64e15), 1).length ? [rest] : []), ...(to ? [to] : [])]); return `${to ? "Changed" : "Removed"}: ${eventWords(to ?? event, now())}.`; }
        keepOwn(kind === "drop" ? own.filter(e => e.id !== event.id) : own.map(e => e.id === event.id ? to : e)); }
    } else {
      const at = { link: place[0], calendar: place[1] }, { movedFile, newFile } = await files();
      if (kind === "add") { const id = newId(); await host.call("save", { ...at, href: `${id}.ics`, etag: "", ics: newFile(to, id, now()) }); }
      else if (kind === "move") await host.call("save", { ...at, href: event.href, etag: event.etag, ics: movedFile(event, to, now(), to) });
      else await host.call("remove", { ...at, href: event.href, etag: event.etag });
      await refresh();
    }
    return `${{ add: "Added", move: "Changed", drop: "Removed" }[kind]}: ${eventWords(to ?? event, now())}.`;
  }
  return {
    open, refresh, need, events, clashes, prepare, commit, writable, target,
    get links() { return links; }, get problems() { return problems; }, get reading() { return !!reading; }, get settings() { return settings; }, get own() { return own; },
    set(change) { settings = { ...settings, ...change }; saveSettings(settings, host.storage()); host.changed(); },
    async link(args) { const made = await host.call("link", args); links = await host.call("links"); host.changed(); await refresh(); return made; },
    async unlink(id) { await host.call("unlink", { id }); links = links.filter(l => l.id !== id); linked = linked.filter(e => e.link !== id); if (settings.target !== "own" && settings.target[0] === id) settings = { ...settings, target: "own" }; saveSettings(settings, host.storage()); host.changed(); await refresh(); },
    /** Her own entries as they were before one change (see take-back.mjs). */
    takeBack(change) { keepOwn(restored(own, change)); },
    forget() { own = []; host.changed(); },
  };
}
