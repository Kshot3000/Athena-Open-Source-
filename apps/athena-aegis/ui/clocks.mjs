/**
 * CLOCKS-1: a timer counted down out of sight, ended without a sound while
 * Athena was open, and could not be paused. "Start a stopwatch" went looking
 * for a program of that name. This holds what is behind the row of running
 * clocks: the figures, the stopwatch, a paused timer and the bell. Pure logic:
 * no DOM, no model, and `now` is always given. The row is in clocks-view.mjs.
 */
import { RegExp } from "./kept-pattern.mjs";
import { timerOrder } from "./timer-words.mjs";

const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const two = n => String(n).padStart(2, "0");
/** "9:58", "1:02:03". A timer shows the second that has begun, a stopwatch the one that is over. */
export function figures(ms, { up = false } = {}) {
  const s = Math.max(0, up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000)), hours = Math.floor(s / 3600), minutes = Math.floor(s % 3600 / 60);
  return hours ? `${hours}:${two(minutes)}:${two(s % 60)}` : `${minutes}:${two(s % 60)}`;
}
/** "2 minutes and 14 seconds", "1 hour and 5 minutes" */
export function lasted(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), say = (n, unit) => (n ? `${n} ${unit}${n === 1 ? "" : "s"}` : "");
  const parts = [say(Math.floor(s / 3600), "hour"), say(Math.floor(s % 3600 / 60), "minute"), say(s % 60, "second")].filter(Boolean);
  return parts.length ? parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : "0 seconds";
}
/** "your pasta timer" is called "Pasta"; "your timer" has no name of its own. */
export function nameOf(text) {
  const name = flat(text).replace(/^(?:your|my|the|a|an) /i, "").replace(/ ?\btimer$/i, "").replace(/^\d+(?:[ -](?:second|minute|hour)s?)+$/i, "").trim();
  return name ? name[0].toUpperCase() + name.slice(1) : "";
}

// ---- the stopwatch ----
// { from: when it was last started or 0, kept: what ran before that, laps: [ms] }
export const elapsed = (watch, now) => watch.kept + (watch.from ? now - watch.from : 0);
const LEAD = /^(?:(?:hey|ok|okay|so|and|now|then|alright|athena|please)[, ]+)*(?:(?:can|could|would|will) you |i need (?:you )?to |let's )?(?:please )?/i, TAIL = /(?:,? (?:please|pls|now|again|for me|thanks|thank you))+$/i;
const WATCH = "(?:stop ?-?watch)", THE = "(?:the |my |a |an |your |that |this |another |new )*";
const START = new RegExp(`^(?:(?:start|begin|run|set|give me|i need|use|turn on)(?: up)? ${THE}${WATCH}|${WATCH}(?: (?:start|on|go))?|(?:start )?(?:time|timing) (?:me|us|this)(?: (?:while|as|for|when|on) .{2,40})?|start (?:timing|counting up))$`, "i");
// "What's the time" asks for the clock on the wall.
const READ = new RegExp(`^(?:how long (?:has it been|have i been (?:going|at it|running)|has it been (?:going|running))(?: (?:so far|now|running|going))?|how much time (?:has passed|has gone by)(?: so far)?|(?:what does|what's|what is|how's|check|read|show(?: me)?) (?:the |my )${WATCH}(?: (?:say|at|on|now|time))*|(?:what's|what is|what was) my (?:final |last )?time|(?:what|which) time did i (?:get|have|make)|(?:what's|what is) (?:my|the) time (?:so far|on ${THE}${WATCH})|how long (?:did|has|was|is) ${THE}${WATCH}(?: (?:run|been running|running|go|been going|on))?|what(?:'s| is| does it say) on ${THE}${WATCH})$`, "i");
const HALT = new RegExp(`^(?:(?:stop|pause|halt|end|finish|hold|freeze) (?:${THE}${WATCH}|timing(?: (?:me|us|this))?|the clock|counting)|${WATCH} (?:stop|off|pause))$`, "i"), NAMED = new RegExp(WATCH, "i");
const LAP = /^(?:(?:mark |take |that's |that is |record |add )?(?:a |the |another |new |next )*(?:lap|split)(?: time)?|(?:next|new) (?:one|round))$/i;
const GO_ON = new RegExp(`^(?:(?:resume|continue|unpause|keep running) ${THE}${WATCH}|(?:continue|resume|keep) timing(?: (?:me|us|this))?)$`, "i"), RESET = new RegExp(`^(?:(?:reset|restart|zero) ${THE}${WATCH}|(?:start|begin) ${THE}${WATCH} (?:over|from zero|from scratch)|(?:start|begin) (?:again )?from zero|${WATCH} reset)$`, "i");
const AWAY = new RegExp(`^(?:cancel|clear|close|delete|remove|hide|dismiss|get rid of|turn off|put away) ${THE}${WATCH}$`, "i");
/**
 * What a sentence does with the stopwatch: "start", "read", "stop", "lap", "go",
 * "reset" or "away", else null. Without one running, only what names it counts.
 * `lately`: her last answer was about it, so "stop" and "reset it" mean it.
 */
export function parseStopwatchAsk(content, watch = null, lately = false) {
  const said = flat(content).replace(/[.!?]+$/, ""); if (!said || said.length > 80) return null;
  const text = said.replace(LEAD, "").replace(TAIL, "");
  // "Time me for 5 minutes" names its end, so it is a timer.
  if (START.test(text)) return timerOrder(text) ? null : "start";
  if (!watch && !NAMED.test(text)) return null;
  if (lately) { const it = /^(?:(stop|done|time|halt|pause)|(go(?: on)?|resume|continue)|(reset|restart|start over|again))(?: it)?$/i.exec(text); if (it) return it[1] ? "stop" : it[2] ? "go" : "reset"; if (/^(?:and )?how long(?: is it| was it| was that| so far)?$/i.test(text)) return "read"; }
  return RESET.test(text) ? "reset" : GO_ON.test(text) ? "go" : HALT.test(text) ? "stop" : AWAY.test(text) ? "away" : READ.test(text) ? "read" : LAP.test(text) ? "lap" : null;
}
/** Carries it out: { watch, reply }. */
export function planWatch(watch, what, at) {
  const now = +at, fresh = { from: now, kept: 0, laps: [] }, time = watch ? lasted(elapsed(watch, now)) : "";
  if (what === "start") {
    if (!watch) return { watch: fresh, reply: "Go. The stopwatch is running." };
    return watch.from ? { watch, reply: `It is running already: ${time} so far. Say “reset the stopwatch” to begin at zero.` } : { watch: { ...watch, from: now }, reply: `Going on from ${time}. Say “reset the stopwatch” to begin at zero.` };
  }
  if (!watch) return { watch, reply: "No stopwatch is running. Say “start a stopwatch”, and I will." };
  if (what === "reset") return { watch: fresh, reply: "Back to zero, and running." };
  if (what === "away") return { watch: null, reply: `The stopwatch is gone. It was at ${time}.` };
  if (what === "go") return watch.from ? { watch, reply: `It is running: ${time} so far.` } : { watch: { ...watch, from: now }, reply: `Going on from ${time}.` };
  if (what === "stop") return { watch: watch.from ? { ...watch, from: 0, kept: elapsed(watch, now) } : watch, reply: `${watch.from ? "Stopped at" : "It stands at"} ${time}.${lapWords(watch)}` };
  if (what === "lap") {
    if (!watch.from) return { watch, reply: `It stands at ${time}. Say “resume the stopwatch” for another lap.` };
    const all = elapsed(watch, now), lap = all - watch.laps.reduce((sum, each) => sum + each, 0), laps = [...watch.laps, lap];
    return { watch: { ...watch, laps }, reply: `Lap ${laps.length}: ${lasted(lap)}.${laps.length > 1 ? ` ${lasted(all)[0].toUpperCase()}${lasted(all).slice(1)} in all.` : ""}` };
  }
  return { watch, reply: watch.from ? `${time[0].toUpperCase()}${time.slice(1)} so far.` : `It stands at ${time}.` };
}
const lapWords = ({ laps }) => laps.length ? `\n${laps.map((lap, at) => `- Lap ${at + 1}: ${lasted(lap)}`).join("\n")}` : "";

// ---- a paused timer ----
/** "4 minutes and 12 seconds"; from ten minutes on, whole minutes. */
export const roughly = ms => lasted(ms < 600_000 ? Math.ceil(ms / 1000) * 1000 : Math.round(ms / 60_000) * 60_000);
/** What is left of a timer, taken out of the time that runs: { left, total }. */
export function pausedAt(reminder, now) {
  const left = Math.max(1000, Date.parse(reminder.due) - now); return { left, total: Math.max(left, Date.parse(reminder.due) - Date.parse(reminder.set ?? reminder.due)) };
}
/**
 * A paused timer stands among the reminders as one that would go off if it went
 * on now, with `paused`: { left, total }. So "cancel", "restart" and "add five
 * minutes" need no rules of their own.
 */
export function withPaused(reminders, paused, now) {
  if (!paused.length) return reminders;
  return [...reminders, ...paused.map(({ id, text, left, total }) => Object.freeze({ id, text, due: new Date(+now + left).toISOString(), set: new Date(+now + left - total).toISOString(), paused: { left, total } }))].sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
}
/** Takes the two apart again: { reminders, paused }. */
export const splitPaused = list => ({ reminders: list.filter(each => !each.paused), paused: list.filter(each => each.paused).map(({ id, text, paused }) => ({ id, text, ...paused })) });

// ---- the bell ----
/** How long it rings: a timer a minute, an alarm three, and a quarter of a minute where her window is away. */
export const RINGS = Object.freeze({ timer: 60_000, alarm: 180_000, away: 15_000, every: 3200 });
/**
 * Rings until somebody touches something. `strike` plays it once, `still` says
 * that it has to wait (she is speaking, or a meeting is on), `away` that her window is not in front.
 */
export function createBell({ strike, still, away, now = () => Date.now(), wait = (act, ms) => setTimeout(act, ms), clear = clearTimeout }) {
  let began = 0, long = 0, beat = 0;
  function again() {
    const rang = now() - began; if (!began || rang >= (away() ? Math.min(long, RINGS.away) : long)) return stop();
    if (!still()) strike();
    beat = wait(again, RINGS.every);
  }
  function stop() { const was = began > 0; began = 0; clear(beat); return was; }
  return Object.freeze({ ring(kind) { clear(beat); began = now(); long = RINGS[kind] ?? RINGS.timer; again(); }, stop, get ringing() { return began > 0; } });
}
