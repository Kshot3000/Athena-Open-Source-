/**
 * WORKOUT-1: which move comes when. Pure counting, no clock and no page. The
 * minutes asked for are the minutes it takes, rests and all; only the few
 * seconds for getting ready come on top.
 */
import { MOVES, kindById, movesFor } from "./workout-moves.mjs";

export const MINUTES = Object.freeze([3, 5, 7, 10, 15, 20]), LONGEST = 30, READY = 8;
export const usualMinutes = kind => ({ strong: 7, gentle: 10, chair: 5, stretch: 5 })[kind] ?? 7;
export const minutesFor = (asked, kind) => Number.isFinite(asked) ? Math.min(LONGEST, Math.max(MINUTES[0], Math.round(asked))) : usualMinutes(kind);

/** Steps of { move, go, seconds, from }: `go` is work, the others are the pause before `move`. */
export function planFor(id, minutes, parts = []) {
  const kind = kindById(id), between = movesFor(kind, parts), total = minutes * 60, count = Math.floor((total + kind.rest) / (kind.work + kind.rest)), over = total - count * kind.work - (count - 1) * kind.rest, first = Math.ceil(over / 2);
  const steps = []; let from = 0; const add = (move, go, seconds) => { steps.push(Object.freeze({ move: MOVES[move], go, seconds, from })); from += seconds; };
  for (let at = 0; at < count; at++) {
    const last = at === count - 1, move = at === 0 ? kind.warm : last ? kind.cool : between[(at - 1) % between.length];
    add(move, false, at ? kind.rest : READY); add(move, true, kind.work + (at === 0 ? first : last ? over - first : 0));
  }
  return Object.freeze({ kind, minutes, steps: Object.freeze(steps), count, seconds: from });
}
/** Where somebody is after some seconds, or null when it is over. */
export function placeIn(plan, seconds) {
  const at = plan.steps.findLastIndex(step => seconds >= step.from), step = plan.steps[Math.max(0, at)], into = Math.max(0, seconds - step.from);
  return into >= step.seconds ? null : { at: Math.max(0, at), step, into, left: Math.ceil(step.seconds - into), part: into / step.seconds };
}
/** The seconds to go on from after "Skip" or "Back": a pause belongs to the move after it. */
export function jumpFrom(plan, seconds, way) {
  const { at, step, into } = placeIn(plan, seconds) ?? { at: plan.steps.length - 1, step: plan.steps.at(-1), into: 0 }, own = step.go ? at - 1 : at;
  // Back goes to the start of this move first, like on a music player.
  const to = way > 0 ? own + 2 : step.go && into > 4 ? own : own - 2; if (to >= plan.steps.length) return plan.seconds; return plan.steps[Math.max(0, to)].from;
}
/** KEEP-WORK-1: a phone closes an app that was put away in the middle of a workout. For two hours it goes on from there. */
export const KEEPS = 2 * 3_600_000;
/** What was kept, read like a stranger's file: { kind, minutes, parts, at, done, aloud }, or null when it is too old or damaged. */
export function keptRun(was, now = Date.now()) {
  if (!was || !(now - was.when < KEEPS) || kindById(was.kind)?.id !== was.kind || !Number.isInteger(was.minutes) || was.minutes < MINUTES[0] || was.minutes > LONGEST || !Array.isArray(was.parts)) return null;
  const { kind, minutes, parts, at, done } = was; if (!parts.every(part => kindById(kind).parts[part]) || !(at >= 0) || !(done >= 0) || !placeIn(planFor(kind, minutes, parts), at)) return null;
  return { kind, minutes, parts, at, done, aloud: was.aloud === true };
}
/** The moves in the order they first come, for the list on the first page. */
export const movesIn = plan => [...new Set(plan.steps.filter(step => step.go).map(step => step.move))];
/** The minutes of work that were really done, pauses between them counted, skipped ones not. */
export const wholeMinutes = seconds => Math.max(1, Math.round(seconds / 60));
