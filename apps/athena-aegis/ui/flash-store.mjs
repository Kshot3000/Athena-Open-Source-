/**
 * FLASH-CARDS-1: the sets of cards and the day each card comes back, kept on
 * this device only (`athena.flash.v1`). The days are worked out by ts-fsrs
 * (ui/vendor/fsrs, MIT), loaded when somebody first learns. No DOM.
 */
export const FLASH_KEY = "athena.flash.v1";
export const LIMITS = Object.freeze({ sets: 40, cards: 300, all: 4000, name: 60, side: 300 });
/** So many cards of one set that were never seen are begun in one day, unless more are asked for. */
export const NEW_A_DAY = 10;
/** What the learner says about a card, as the planner counts it. */
export const GRADES = Object.freeze({ again: 1, hard: 2, knew: 3 });
const DAY = 864e5, SOON = 3 * 36e5, STATUS = ["new", "learning", "review", "learning"];

const text = (value, most) => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[^\P{C}\n]/gu, "").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").trim().slice(0, most) : "";
const count = value => Number.isFinite(value) && value >= 0 ? value : null;
/** Where a card stands: [due, seen last, stability, its fast half, difficulty, state, step, times, slips, days, begun]. Null for one never seen, or one that cannot be read. */
const plan = value => Array.isArray(value) && value.length === 11 && value.every(one => count(one) !== null) && value[0] > 0 && value[1] > 0 && value[2] > 0 && value[4] >= 1 && value[4] <= 10 && Number.isInteger(value[5]) && value[5] > 0 && value[5] < 4 ? value : null;
export const cleanCard = value => { const front = text(value?.front, LIMITS.side), back = text(value?.back, LIMITS.side); return front || back ? { front, back, plan: plan(value?.plan) } : null; };
const cleanSet = value => {
  const name = text(value?.name, LIMITS.name).replace(/\n/g, " "), cards = (Array.isArray(value?.cards) ? value.cards : []).map(cleanCard).filter(Boolean).slice(0, LIMITS.cards);
  return typeof value?.id === "string" && value.id && name ? { id: value.id.slice(0, 40), name, lang: /^[a-z]{2}$/.test(value.lang) ? value.lang : "", cards } : null;
};
export function cleaned(value) {
  const seen = new Set(); let room = LIMITS.all;
  return (Array.isArray(value?.sets) ? value.sets : []).map(cleanSet).filter(set => set && !seen.has(set.id) && seen.add(set.id)).slice(0, LIMITS.sets).map(set => { const cards = set.cards.slice(0, room); room -= cards.length; return { ...set, cards }; });
}
export const whole = card => !!(card.front && card.back);
export const midnight = (now, days = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).getTime();

let planner;
/** The planner itself. Everything that needs a day waits for it once. */
export const loadPlanner = () => planner ??= import("./vendor/fsrs/fsrs.min.mjs").then(({ DefaultScheduler }) => DefaultScheduler({ maximumInterval: 365 })).catch(error => { planner = undefined; throw error; });
/** The card after an answer: when it comes back, as the planner says. */
export function graded(scheduler, card, grade, now) {
  const at = card.plan, before = at ? { cardId: "card", dueAt: new Date(at[0]), lastReviewAt: new Date(Math.min(at[1], now.getTime())), stability: at[2], stabilityFast: at[3], difficulty: at[4], state: at[5], scheduleStatus: STATUS[at[5]], learningStep: at[6], reps: at[7], lapses: at[8], scheduledDays: at[9] } : scheduler.newCard({ now, cardId: "card" });
  const next = scheduler.review({ card: before, grade: GRADES[grade], now }).card; let due = next.dueAt.getTime();
  // Either it is asked again in this sitting, or on another day; nobody comes back at ten at night for one card.
  // One that was not known always comes again in this sitting, also a minute before midnight.
  if (grade === "again") due = Math.min(due, now.getTime() + 10 * 6e4);
  due = due - now.getTime() > SOON ? Math.max(due, midnight(now, 1)) : Math.min(due, midnight(now, 1) - 1);
  return { ...card, plan: [due, now.getTime(), next.stability, next.stabilityFast, next.difficulty, next.state, next.learningStep, next.reps, next.lapses, next.scheduledDays, at?.[10] ?? now.getTime()] };
}
/** Days from today until a card comes back; 0 is today. */
export const daysUntil = (card, now) => card.plan ? Math.max(0, Math.round((midnight(new Date(card.plan[0])) - midnight(now)) / DAY)) : 0;

/** What there is to do in some sets today: the cards that are due, then new ones up to each set's share. `more` new ones go beyond it. */
export function todays(sets, now, { more = 0 } = {}) {
  const end = midnight(now, 1), start = midnight(now), due = [], fresh = [], later = []; let waiting = 0;
  for (const set of sets) {
    let share = NEW_A_DAY; const unseen = [];
    for (const [at, card] of set.cards.entries()) {
      if (!whole(card)) continue;
      if (!card.plan) unseen.push({ set: set.id, at }); else { if (card.plan[10] >= start) share--; if (card.plan[0] < end) due.push({ set: set.id, at, when: card.plan[0] }); }
    }
    fresh.push(...unseen.slice(0, Math.max(0, share))); later.push(...unseen.slice(Math.max(0, share))); waiting += unseen.length;
  }
  return { due: due.sort((a, b) => a.when - b.when).map(({ set, at }) => ({ set, at })), fresh: [...fresh, ...later.slice(0, Math.max(0, more - fresh.length))], waiting };
}
/** Cards to go over on a day with nothing due: those seen before that come back soonest. `all` takes every card, what is due and new ones first. */
export function practice(sets, now, { all = false, most = 20 } = {}) {
  const { due, fresh } = todays(sets, now, { more: Infinity }), taken = new Set(due.map(({ set, at }) => `${set} ${at}`));
  const seen = sets.flatMap(set => set.cards.map((card, at) => ({ set: set.id, at, card }))).filter(({ set, at, card }) => whole(card) && card.plan && !taken.has(`${set} ${at}`)).sort((a, b) => a.card.plan[0] - b.card.plan[0]).map(({ set, at }) => ({ set, at }));
  return all ? [...due, ...fresh, ...seen] : seen.slice(0, most);
}
/** The cards that were forgotten most, or that the planner counts as hard, worst first. */
export const hardest = sets => sets.flatMap(set => set.cards.map((card, at) => ({ set: set.id, at, card }))).filter(({ card }) => whole(card) && card.plan && (card.plan[8] > 0 || card.plan[4] >= 7)).sort((a, b) => b.card.plan[8] - a.card.plan[8] || b.card.plan[4] - a.card.plan[4]).map(({ set, at }) => ({ set, at }));
/** Days until the next card of these sets, or null when none is planned. */
export function nextDay(sets, now) { const days = sets.flatMap(set => set.cards).filter(card => card.plan && whole(card)).map(card => daysUntil(card, now)); return days.length ? Math.min(...days) : null; }

export function createFlash({ storage = null } = {}) {
  let sets; try { sets = cleaned(JSON.parse(storage?.getItem(FLASH_KEY) ?? "null")); } catch { sets = []; }
  const keep = next => { sets = next; try { if (sets.length) storage?.setItem(FLASH_KEY, JSON.stringify({ v: 1, sets })); else storage?.removeItem(FLASH_KEY); return true; } catch { return false; } };
  const size = () => sets.reduce((total, set) => total + set.cards.length, 0);
  return {
    get sets() { return sets; },
    get full() { return sets.length >= LIMITS.sets || size() >= LIMITS.all; },
    get: id => sets.find(set => set.id === id) ?? null,
    named: name => { const wanted = String(name).toLowerCase(); return sets.find(set => set.name.toLowerCase() === wanted) ?? null; },
    /** The new set, or null when there is no room for it. It stands first. */
    add({ name, lang = "", cards = [] }) {
      if (sets.length >= LIMITS.sets || size() >= LIMITS.all) return null;
      let id; do id = Math.random().toString(36).slice(2, 10); while (!id || sets.some(set => set.id === id));
      const set = cleanSet({ id, name: text(name, LIMITS.name) || "Flash cards", lang, cards: cards.slice(0, LIMITS.all - size()) }), was = sets;
      if (!keep([set, ...sets])) { keep(was); return null; }
      return set;
    },
    /** False when it could not be kept. Empty cards may stand while somebody writes; they are left out when it is read again. */
    change(id, change) { return keep(sets.map(set => set.id === id ? { ...set, ...change } : set)); },
    card(id, at, card) { return keep(sets.map(set => set.id === id ? { ...set, cards: set.cards.map((one, n) => n === at ? card : one) } : set)); },
    remove(id) { const was = sets; keep(sets.filter(set => set.id !== id)); return () => keep(was); },
    /** All sets as they were before, for "undo". False when they could not be kept. */
    restore(before) { const was = sets; if (keep(before)) return true; keep(was); return false; },
    room: id => Math.max(0, Math.min(LIMITS.cards - (sets.find(set => set.id === id)?.cards.length ?? 0), LIMITS.all - size())),
    forget() { sets = []; try { storage?.removeItem(FLASH_KEY); } catch { /* nothing was kept */ } },
  };
}
