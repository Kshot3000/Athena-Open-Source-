/**
 * ROUTINE-REAL-1: does what was said about her routines. routine-real.mjs reads
 * it, and the handlers of ui/app.js change, pause and end them as before, so a
 * change, an "undo" and a refusal look the same whichever way it was said.
 */
import { routineReal } from "./routine-real.mjs";
import { parseMendAsk } from "./reminder-mend.mjs";
import { planRoutine, putSteps, routineLine, whatWords, whenWords } from "./routines.mjs";

/** So many of her answers ago, "pause it" may still be about the routine. */
const BACK = 3;
/** Answers with nothing to pause, move or switch off in them. */
const QUIET = /^(?:routine|weather|now|news|markets|odds|track|ticks|water|wiki|memory|exact|words|task)$/;

/**
 * @param app {routines(), save(routines), about: WeakMap message -> id, lately(), was(message), answer(content, reply, {about, routine, was}, chat, options), command, mend, brief (each (request, content, chat, options)), gone(routines, words, content, chat, options), undo(content, chat, options), refuse(plan, chat, options), closed(steps), childAnswer(content, chat, options), reach(), android}
 */
export function routineTalking(app) {
  const listedIn = new WeakMap(), before = new WeakMap(), UNDO = /^(?:(?:no|oh|ok|wait|sorry)[, ]+)*(?:undo(?: (?:it|that|this))?|take (?:it|that) back|put (?:it|that|them) back|never ?mind)[.!]?$/i;
  return {
    /** @returns {boolean} whether it was about what she does by herself */
    hear(content, said, chat, options) {
      const routines = app.routines(), last = chat.messages.at(-1), byId = id => routines.find(each => each.id === id) ?? null; let one = last ? byId(app.about.get(last)) : null, back = false, busy = false;
      if (!one && !listedIn.has(last)) for (const each of chat.messages.filter(({ role }) => role === "assistant").slice(-BACK).reverse()) { one = byId(app.about.get(each)); if (one) { back = true; break; } if (each.source && !QUIET.test(each.source)) busy = true; }
      const lately = app.lately(), listed = listedIn.get(last) ?? (lately?.kind === "until" && lately.ids.length > 1 ? lately.ids : lately?.kind === "dropped" && lately.routines?.length ? routines.map(({ id }) => id) : null) ?? (/^You have \d+ routines?, kept on this device:/.test(last?.content ?? "") ? routines.map(({ id }) => id) : null);
      // She asked something of her own about a reminder: the answer is for that.
      if (lately?.open || lately?.kind === "open" || lately?.kind === "until" && parseMendAsk(content, new Date(), { lately, repeats: routines })?.off) return false;
      // Several at once, or one made into two: put back together.
      const was = before.get(last); if (was && UNDO.test(content)) { app.save([...app.routines().filter(each => !was.made.includes(each.id) && !was.rows.some(({ id }) => id === each.id)), ...was.rows]); app.answer(content, `As it was:\n\n${was.rows.map(each => `- ${routineLine(each)}`).join("\n")}`, { routine: was.rows.length === 1 ? was.rows[0] : null }, chat, options); if (was.rows.length > 1) listedIn.set(chat.messages.at(-1), was.rows.map(({ id }) => id)); return true; }
      const ctx = { routines, one: one ?? (listed?.length === 1 && lately?.kind !== "dropped" ? byId(listed[0]) : null), back, busy, lately: listed && !lately ? { kind: "routines_all" } : lately, listed, now: new Date(), was: app.was(last), reach: app.reach(), android: app.android }, told = !!lately?.told;
      // Right after one rang, "stop" and "make it 5" are about that one time: its own reader knows them.
      if (told && !/\b(?:every|each|all|routines?|always|from now on|too|also)\b|^(?:when|why|did|how|what)\b/i.test(content)) return false;
      const hit = routineReal(content, ctx) ?? (said && said !== content ? routineReal(said, ctx) : null); if (!hit) return false;
      const tell = (reply, more = {}) => app.answer(content, reply, more, chat, options);
      if (hit.undo) { app.undo(content, chat, options); return true; }
      if (hit.command) { if (hit.command.steps?.length && app.closed(hit.command.steps)) app.childAnswer(content, chat, options); else app.command(hit.command, content, chat, options); return true; }
      if (hit.mend) { app.mend(hit.mend, content, chat, options); const ids = hit.mend.ids ?? [], now = app.routines(); if (ids.length > 1) { listedIn.set(chat.messages.at(-1), ids); if (now !== routines) before.set(chat.messages.at(-1), { rows: routines.filter(each => ids.includes(each.id)), made: [] }); } return true; }
      if (hit.split) {
        const one = byId(hit.split.id), now = new Date(), days = one.days.filter(day => !hit.split.days.includes(day)), rest = { ...one, days, last: now.toISOString() }, plan = planRoutine(routines.map(each => (each === one ? rest : each)), { action: "add", kind: one.kind, text: one.text, steps: [...one.steps], days: hit.split.days, times: hit.split.times, ...(one.until ? { until: one.until } : {}) }, { now });
        if (!plan.ok) { tell(plan.reply, { routine: one }); return true; } app.save(plan.routines); tell(`All right, ${whatWords(one)}:\n\n- ${whenWords(rest)}\n- ${whenWords(plan.routine)}`, { routine: plan.routine }); const message = chat.messages.at(-1); listedIn.set(message, [one.id, plan.routine.id]); before.set(message, { rows: [one], made: [plan.routine.id] }); return true;
      }
      if (hit.brief) { app.brief(hit.brief, content, chat, options); return true; }
      if (hit.drop) { const rows = hit.drop.map(byId).filter(Boolean); app.gone(rows, rows.length === 1 ? `Cancelled. I will no longer ${rows[0].kind === "say" ? "remind you" : "do this"} ${whenWords(rows[0])}: ${whatWords(rows[0])}.` : `Cancelled: ${rows.length} of them. Say “undo” to have them back.`, content, chat, options); return true; }
      if (hit.put) {
        const routine = byId(hit.id), steps = [...routine.steps, ...hit.put.filter(step => !routine.steps.some(({ ask }) => ask === step.ask))]; if (app.closed(hit.put)) { app.childAnswer(content, chat, options); return true; }
        if (steps.length === routine.steps.length) { tell(`That is in it already: ${whatWords(routine)}.`, { routine }); return true; } if (steps.length > 5) { tell("One routine can hold 5 things. Leave one out first, or make a second routine.", { routine }); return true; }
        const plan = putSteps(routines, routine, steps, new Date()); if (["aegis", "secret"].includes(plan.reason)) { app.refuse(plan, chat, options); return true; } if (plan.ok) app.save(plan.routines); tell(plan.reply, { routine: plan.routine, was: plan.ok ? routine : null }); return true;
      }
      tell(hit.say, { about: hit.about ?? null, routine: hit.one ?? null }); if (hit.listed) listedIn.set(chat.messages.at(-1), hit.listed); return true;
    },
  };
}
