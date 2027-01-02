/**
 * HABITS-1: what somebody wants to keep up, and the days they did it. A habit
 * is for every day, for chosen days of the week, or a number of times a week.
 * Nothing here draws. Days are whole numbers, counted from 1970 in the
 * owner's own calendar, so a change of the clock moves none of them.
 */
export const HABITS_KEY = "athena.habits.v1", MOST = 20, NAME = 40;
const DAYS_KEPT = 4_000, ALL = Object.freeze([0, 1, 2, 3, 4, 5, 6]);

export const dayNumber = when => { const date = new Date(when); return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 864e5; };
/** Noon of that day on this device's clock. */
export const dateOf = day => { const date = new Date(day * 864e5); return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12); };
/** 0 is Sunday. */
export const weekdayOf = day => (day + 4) % 7;
/** Whether a habit is meant for that day. */
export const dueOn = ({ days, times }, day) => !times && days.includes(weekdayOf(day));
/** The Monday a day's week began on. */
export const weekOf = day => day - (day + 3) % 7;

/** A name as it is shown: no spaces around it, and a capital in front. */
export const cleanName = name => { const text = [...String(name ?? "").replace(/\s+/g, " ").trim()].slice(0, NAME).join("").trim(); return text && text[0].toLocaleUpperCase() + text.slice(1); };
const isDay = day => Number.isInteger(day) && day > 0 && day < 100_000;
/** Every day, chosen days, or so many times a week; what makes no sense is every day. */
function tidyPlan({ days, times } = {}) {
  if (Number.isInteger(times) && times >= 1 && times <= 6) return { days: [...ALL], times };
  const on = ALL.filter(day => Array.isArray(days) && days.includes(day)); return { days: on.length ? on : [...ALL], times: 0 };
}
function read(kept) {
  const list = [], names = new Set();
  for (const each of Array.isArray(kept?.habits) ? kept.habits : []) {
    const name = cleanName(each?.name), key = name.toLocaleLowerCase(); if (!name || names.has(key) || list.length >= MOST) continue; names.add(key);
    const marks = [...new Set((Array.isArray(each.marks) ? each.marks : []).filter(isDay))].sort((a, b) => a - b).slice(-DAYS_KEPT);
    list.push({ id: list.length + 1, name, ...tidyPlan(each), start: isDay(each.start) ? each.start : marks[0] ?? 1, marks });
  }
  return list;
}

/** @param storage where they are kept  @param now() the time  @param changed(before, after) both lists, after every change */
export function createHabits({ storage = null, now = () => new Date(), changed = () => {} } = {}) {
  let list = [], before = null, next = 1;
  try { list = read(JSON.parse(storage?.getItem(HABITS_KEY) ?? "null")); } catch { /* A broken store is no habits. */ }
  next = list.length + 1;
  const copy = () => list.map(habit => ({ ...habit, days: [...habit.days], marks: [...habit.marks] }));
  const keep = () => { try { storage?.setItem(HABITS_KEY, JSON.stringify({ v: 1, habits: list.map(({ name, days, times, start, marks }) => ({ name, days, times, start, marks })) })); return true; } catch { return false; /* They last until Athena closes. */ } };
  const change = act => { before = copy(); act(); const kept = keep(); changed(before, list); return kept; };
  const today = () => dayNumber(now()), find = id => list.find(habit => habit.id === id) ?? null;
  const taken = (name, but) => list.some(habit => habit.id !== but && habit.name.toLocaleLowerCase() === name.toLocaleLowerCase());
  const inWeek = (habit, day) => { const from = weekOf(day); return habit.marks.filter(mark => mark >= from && mark < from + 7).length; };

  /** What stands behind each other: days, the chosen days, or whole weeks. Today and this week can still be done, so they end nothing. */
  function runs(habit) {
    const end = today(), marks = new Set(habit.marks), first = habit.marks[0]; if (first === undefined) return { run: 0, best: 0 };
    let run = 0, best = 0;
    if (habit.times) for (let week = weekOf(first); week <= end; week += 7) { if (inWeek(habit, week) >= habit.times) best = Math.max(best, ++run); else if (week !== weekOf(end)) run = 0; }
    else for (let day = first; day <= end; day++) { if (!dueOn(habit, day)) continue; if (marks.has(day)) best = Math.max(best, ++run); else if (day !== end) run = 0; }
    return { run, best };
  }

  return {
    get list() { return list; }, get full() { return list.length >= MOST; }, get canUndo() { return before !== null; }, today, find,
    /** The new habit, or null when the name is empty or taken, or the page is full. */
    add(wish) { return this.addAll([wish])[0] ?? null; },
    /** Several at once, and one Undo for all of them. Gives those that are new. */
    addAll(wishes) {
      const made = []; for (const wish of wishes) { const name = cleanName(wish?.name), same = name.toLocaleLowerCase(); if (!name || list.length + made.length >= MOST || taken(name) || made.some(habit => habit.name.toLocaleLowerCase() === same)) continue; made.push({ id: next++, name, ...tidyPlan(wish), start: today(), marks: [] }); }
      if (made.length) change(() => list.push(...made)); return made;
    },
    change(id, wish) { const habit = find(id), name = cleanName(wish?.name); if (!habit || !name || taken(name, id)) return false; change(() => Object.assign(habit, { name }, tidyPlan(wish))); return true; },
    remove(id) { if (!find(id)) return false; change(() => { list = list.filter(habit => habit.id !== id); }); return true; },
    /** Sets a day done or not done. Days to come can't be done. */
    mark(id, day, done) { const habit = find(id); if (!habit || !isDay(day) || day > today() || habit.marks.includes(day) === done) return false; change(() => { habit.marks = done ? [...habit.marks, day].sort((a, b) => a - b).slice(-DAYS_KEPT) : habit.marks.filter(mark => mark !== day); }); return true; },
    did(id, day = today()) { return !!find(id)?.marks.includes(day); },
    /** Waiting to be done today. One that is for a number of times a week waits for no day of its own. */
    due(id) { const habit = find(id), day = today(); return !!habit && dueOn(habit, day) && !habit.marks.includes(day); },
    week(id) { const habit = find(id); return habit ? inWeek(habit, today()) : 0; },
    stats(id) { const habit = find(id); return habit ? { ...runs(habit), total: habit.marks.length } : { run: 0, best: 0, total: 0 }; },
    /** How many of today's are done. */
    progress() { const done = list.filter(habit => habit.marks.includes(today())).length; return { done, all: done + list.filter(habit => this.due(habit.id)).length }; },
    /** One step back, and the same again brings it forward. */
    undo() { if (!before) return false; const was = copy(); list = before; before = was; keep(); changed(was, list); return true; },
    forget() { const was = list; list = []; before = null; try { storage?.removeItem(HABITS_KEY); } catch { /* Nothing was kept. */ } changed(was, list); },
  };
}
