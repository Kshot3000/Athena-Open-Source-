/**
 * HABITS-1: what is said about habits. "Start a habit of reading every day",
 * "I did my reading", "I meditated yesterday", "how are my habits", "what's my
 * reading streak". Fixed rules, no model. "I read today" counts only while
 * there is such a habit, and "I walked to the store" is still just talk.
 */
import { RegExp } from "./kept-pattern.mjs";
import { cleanName, dayNumber } from "./habits-logic.mjs";
import { isPast, stems } from "./list-words.mjs";
import { DAY_LIST, namedDays } from "./named-days.mjs";
import { numberOf, withoutDay } from "./track-words.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena))*[.!?\s]*$/i;
const WISH = /^(?:(?:can|could|would|will) you (?:please )?(?:help me (?:to )?)?|i(?:'d like| would like| want| wanna| need)(?: you)? to |help me (?:to )?|let's |let me |please )+/i;
const KIND = "(?:(?:new|good|healthy|better|daily|weekly|nightly|morning|evening|simple) )*habits?";
const MAKE = "(?:start|begin|add|create|make|set up|build(?: up)?|form|develop|establish|pick up|get (?:in|into)|keep up|keep track of|keep|give me|track|log)";
const OF = "(?: (?:called|named|of|to|for|where i))?[:,]? (?:to )?";
const NAMED = [new RegExp(`^${MAKE}(?: me)? (?:a|an|my|the|this|another) ${KIND}${OF}(.+)$`, "i"), new RegExp(`^(?:a |my |another )?new habit(?: is)?${OF}(.+)$`, "i"), /^(?:a )?habit: ?(.+)$/i,
  new RegExp(`^${MAKE} (?:my |a |an |the |new )?(.+?) (?:as )?(?:a |my )?(?:new |daily )?habit$`, "i"), /^(?:add|put) (.+?) (?:to|on|in) (?:my|the) (?:list of )?habits?(?: tracker| list)?$/i, /^(?:make|turn) (.+?) (?:into )?(?:a|my) (?:new |daily |regular )?habit$/i];
// HABITS-SEVERAL-1: "add habits: read, walk and floss". After "a habit to" it is two only when both parts are something to do: "drink water and read for 20 minutes", never "brush and floss".
const SEVERAL = [new RegExp(`^(?:${MAKE.replace("|give me", "")}(?: me)? )?(?:(?:some|my|these|the|new|two|three|four|five|six|a few|a couple of|\\d|daily|weekly|morning|evening) )*habits(?: (?:called|named|of|for|to|are))?[:,]? (?:to )?(.+)$`, "i"), new RegExp(`^${MAKE} (.+(?:,| and ).+?) (?:as|(?:to|on|in) (?:my|the)(?: list of)?) (?:new |daily |my )*habits(?: list| tracker)?$`, "i")];
const TO_DO = /^(?:to )?(?:walk|run|jog|read|write|drink|eat|cook|stretch|exercise|work ?out|train|lift|swim|bike|cycle|ride|hike|dance|practi[cs]e|play|study|learn|meditate|breathe|journal|draw|paint|sing|floss|brush|clean|tidy|make|do|go|get|wake|sleep|call|text|visit|take|walk|water|feed|plan|save|track|log|pack|review|listen|spend|stop|put|check)\b/i;
const severalOf = (text, loose) => { const parts = text.split(/,? and (?:to )?|, (?:to )?/i).map(part => part.trim()).filter(Boolean); return parts.length > 1 && (loose || parts.every(part => TO_DO.test(part) && part.includes(" "))) ? parts : null; };
const EMPTY = new RegExp(`^(?:${MAKE}(?: me)? (?:a|an|another|some) ${KIND}|(?:add |a )?new habit|${MAKE} (?:new|good|better|healthy) habits)$`, "i");
const PAGE = "(?:my |the |a |your )?(?:daily )?habits?(?: ?(?:tracker|list|page|log|chart))?(?: app)?";
const OPEN = new RegExp(`^(?:(?:open|show(?: me)?|see|bring up|pull up|go to|look at|check|track|keep track of|start tracking|use|get|give me|i need|make(?: me)?|start|create)(?: me)? )?${PAGE}$`, "i");
const TELL = /^(?:how(?:'s| is| are|'re) (?:my|the) habits?(?: tracker)?(?: (?:doing|going|looking|coming along))?(?: today| this week)?|how am i doing (?:with|on) (?:my|the) habits?(?: today| this week)?|(?:what|which)(?: of my)? habits? (?:do i (?:still )?have|are|is|have i)(?: (?:still )?(?:left|open|to do|not done))+(?: (?:for )?today)?|what(?:'s| is) left of my habits(?: today)?|did i do (?:all )?(?:of )?my habits(?: today)?|(?:tell me|what are|read me) (?:about )?my habits)$/i;
const STREAK = [/^(?:what(?:'s| is| are)|how long (?:is|are)|how are|tell me|show me) my (?:current |longest |best )?(?:habit )?streaks?(?: (?:for|on|with|of|in) (?:my )?(.+?))?$/i, /^(?:(?:what(?:'s| is)|how long is|tell me|show me) )?my (?:current |longest |best )?(.+?) streak$/i, /^how many (?:days|times|weeks)(?: in a row| straight| running)? (?:have|did|do) i (?:do |done |keep up )?(?:my )?(.+?)(?: in a row| straight| running)?$/i];
const REMOVE = [/^(?:stop tracking|delete|remove|drop|get rid of|take (?:off|out)|end|cancel) (?:my |the )?(.+?) (?:habit|from (?:my |the )?habits?(?: tracker| list)?)$/i, /^(?:stop tracking|delete|remove|drop|get rid of|end|cancel) (?:my |the )?habit (?:of |called |named |for |to )?(.+)$/i];
// Said of one thing: "done" may stand in front or behind.
const DONE = [/^(?:i(?:'ve| have)? )?(?:just |already |finally )?(?:did|done|finished|completed|kept up) (?:with )?(?:my |the |today's )?(.+?)(?: habit)?$/i, /^(?:mark|check|tick|cross)(?: off)? (?:my |the )?(.+?)(?: habit)?(?: off)?(?: as)?(?: (?:done|complete|completed|finished))?$/i, /^(?:my |the )?(.+?)(?: habit)?(?: is|'s|:|,)? (?:done|completed?|finished|check)$/i, /^(?:i|we)(?:'ve| have)? (?:just |already |finally )?(.+)$/i];
const NOT = [/^(?:untick|uncheck|unmark) (?:my |the )?(.+?)(?: habit)?$/i, /^(?:mark|set) (?:my |the )?(.+?)(?: habit)? (?:as )?(?:not done|undone|open|missed|skipped)$/i, /^i(?: actually)? (?:did not|didn't|have not|haven't)(?: actually| really)?(?: do| done)? (?:my )?(.+?)(?: after all| yet)?$/i, /^i (?:missed|skipped|forgot(?: to do)?|forgot to) (?:my )?(.+)$/i];
const DID = /^(?:did|have) i (?:already |actually )?(?:do |done |finish |finished |complete |completed )?(?:my )?(.+?)(?: yet| already)?$/i;
const TONGUES = /^(?:(?:abre|abrir|muéstrame|muestra|ver) )?(?:mis |los |el seguimiento de )?hábitos$|^(?:(?:ouvre|ouvrir|montre-moi|affiche) )?(?:mes habitudes|le suivi des habitudes)$|^(?:(?:öffne|zeig(?:e)?(?: mir)?) )?(?:meine gewohnheiten|(?:den )?gewohnheits-?tracker)$|^(?:(?:apri|aprire|mostrami|mostra) )?(?:le mie abitudini|abitudini)$|^(?:(?:abra|abre|abrir|mostre|mostra) )?(?:os )?meus hábitos$/i;
const BEGIN_TONGUES = /^(?:nuevo hábito|nouvelle habitude|neue gewohnheit|nuova abitudine|novo hábito) ?: ?(.+)$/i;

const NUMBER = "\\d|one|two|three|four|five|six|seven", MANY = `(?:(once|twice|(?:${NUMBER}) (?:times|days))(?: an?| per| every| each)[ -](week|day))`;
const PART = "(?:morning|afternoon|evening|night|day)";
const WHEN = new RegExp(`(?:${MANY}|\\b(?:(?:every|each) (?:single )?${PART}|daily|nightly)\\b|\\b(?:(?:every|each) (?:week|work) ?day|(?:on |during )?(?:the )?(?:week|work) ?days)\\b|\\b(?:(?:every|each) weekend|on (?:the )?weekends?)\\b|\\b(?:on |every |each )(?:every )?(${DAY_LIST}))`, "i");
/** "Read every weekday" as the thing and its days. */
export function readPlan(text) {
  const hit = WHEN.exec(text); if (!hit) return { rest: text.trim(), plan: null };
  const rest = `${text.slice(0, hit.index)} ${text.slice(hit.index + hit[0].length)}`.replace(/\s+/g, " ").replace(/^[\s,:-]+|[\s,:-]+$|\s+(?=,)/g, "").trim(), said = hit[0].toLowerCase(), all = { days: [0, 1, 2, 3, 4, 5, 6] };
  if (hit[1]) { const count = /^once/i.test(hit[1]) ? 1 : /^twice/i.test(hit[1]) ? 2 : numberOf(hit[1].split(" ")[0]); return { rest, plan: /week/i.test(hit[2]) && count < 7 ? { times: count } : all }; }
  if (hit[3]) return { rest, plan: { days: namedDays(hit[3]) } };
  return { rest, plan: /(?:week|work) ?day/.test(said) ? { days: [1, 2, 3, 4, 5] } : /weekend/.test(said) ? { days: [0, 6] } : all };
}
const AIMLESS = /^(?:it|this|that|these|those|them|one|good|healthy|better|new|bad|old|tracker|trackers|app|list|page|for (?:me|kids|adhd|beginners)|stick|last|work|happen|breaker|loop)$/i;
/** A name somebody would give a habit, not half a sentence. */
function nameOf(text) {
  const name = text.replace(/^(?:to |of |my |the habit of |i )/i, "").replace(/^['"“]|['"”]$/g, "").trim();
  return !name || AIMLESS.test(name) || name.length > 40 || name.split(" ").length > 7 || /[?\n;]|\b(?:because|but|that i|when i|if i|so that)\b/i.test(name) ? "" : cleanName(name);
}

// What was done is the thing itself; "went", "did" and "time" only carry it.
const CARRY = new Set(stems("go went do have had been time session exercise some again today little bit of done")), LIKE = new Map(Object.entries({ drank: "drink", drunk: "drink", slept: "sleep", woke: "wake", sang: "sing", rode: "ride", meditation: "meditate", meditations: "meditate", workout: "work out", workouts: "work out", stretches: "stretch" }));
const saysOf = text => { const words = stems(String(text).toLowerCase().replace(/[\p{L}']+/gu, word => LIKE.get(word) ?? word)), own = words.filter(word => !CARRY.has(word)); return own.length ? own : words; };
/** The habits somebody may mean: the one that says exactly this, or all that begin with it. */
export function meant(text, list) {
  const said = saysOf(text); if (!said.length) return [];
  const all = list.map(habit => ({ habit, own: saysOf(habit.name) })), exact = all.filter(({ own }) => own.join(" ") === said.join(" ")); if (exact.length) return [exact[0].habit];
  // "I drank water" is "Drink water before bed"; "I drank a beer" is not.
  return all.filter(({ own }) => said.every(word => own.includes(word)) && (said.includes(own[0]) || said.length > 1)).map(({ habit }) => habit);
}
const pastTense = text => { const [word] = text.toLowerCase().split(" "); return isPast(word) || word === "been" || LIKE.has(word) && !/^(?:meditations?|workouts?|stretches)$/.test(word); };
const first = (forms, text) => { for (const form of forms) { const hit = form.exec(text); if (hit) return hit[1]?.trim() ?? ""; } return null; };

/** @param habits from createHabits(), or null where none are known */
export function parseHabitRequest(content, habits = null, now = new Date()) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 200 || /\n/.test(raw)) return null;
  const text = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(START, "").replace(END, ""), plain = text.replace(WISH, ""), list = habits?.list ?? [];
  if (TONGUES.test(text)) return { do: "open" };
  if (/^(?:how (?:do|can|should|to|long does)|why|what (?:is a|are (?:some|good))|give me (?:ideas|tips))\b/i.test(text)) return null;
  if (/^(?:what|which|how many) habits (?:do i have|have i got|am i (?:tracking|keeping|working on|doing))(?: now| here)?$/i.test(plain)) return { do: "all" };
  if (TELL.test(plain)) return { do: "tell" };
  if (EMPTY.test(plain)) return { do: "new" };
  if (OPEN.test(plain)) return { do: "open" };
  const gone = first(REMOVE, plain); if (gone !== null) { const found = meant(gone, list); return found.length ? { do: "remove", ids: found.map(({ id }) => id) } : null; }

  const { rest, plan } = readPlan(plain), many = first(SEVERAL, rest), several = many === null || /^(?:how|what|which|do|did|are|is)\b/i.test(plain) ? null : /^(?:my |new |some |these )*habits (?:of|for|to)\b/i.test(rest) ? null : severalOf(many, true)?.map(nameOf);
  if (several?.every(Boolean)) return { do: "add", name: several[0], names: several, plan };
  const begin = first([BEGIN_TONGUES, ...NAMED], rest);
  if (begin !== null && !/^(?:stop|quit|break|kick)\b/i.test(plain) && !/\b(?:break|kick|stop|bad)\b.*\bhabit/i.test(plain)) { const name = nameOf(begin), two = severalOf(begin)?.map(nameOf); return two?.every(Boolean) ? { do: "add", name: two[0], names: two, plan } : name ? { do: "add", name, plan } : null; }
  if (!list.length) return null;

  // "Change my reading habit to 20 pages", "make reading 3 times a week": a new name or a new rhythm.
  const other = /^(?:rename|change|turn|make|set|switch) (?:my |the )?(.+?)( habit)?(?: to| into|(?= (?:every|on|once|twice|daily|weekdays?|weekends?|\d|one|two|three|four|five|six)\b)) ?(.+)$/i.exec(plain);
  if (other && (other[2] || /^(?:rename|make)/i.test(plain) && /\b(?:times|once|twice) a week\b/i.test(other[3]))) {
    const found = meant(other[1], list), { rest: left, plan: days } = readPlan(other[3].replace(/,? (?:only|instead|now)$/i, "")), [habit] = found; if (found.length > 1) return { do: "change", ids: found.map(({ id }) => id) };
    if (habit) { const count = /^(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten) (\p{L}+)$/iu.exec(left), same = count && new RegExp(`\\b\\d+ ${count[2].replace(/s$/i, "")}s?\\b`, "i"), name = same?.test(habit.name) ? habit.name.replace(same, left) : left ? nameOf(left) : habit.name; if (name) return { do: "change", ids: [habit.id], name, plan: days }; }
  }
  const streak = first(STREAK, plain); if (streak !== null) { if (!streak) return { do: "streak", ids: [] }; const found = meant(streak, list); return found.length ? { do: "streak", ids: found.map(({ id }) => id) } : null; }
  if (/\?\s*$/.test(raw) && !/^(?:did|have) i\b/i.test(plain) || /^(?:remind|tell|show|what|when|where|who|which|how)\b/i.test(plain)) return null;
  const spoken = withoutDay(text, now); if (spoken.at === null) return null; const day = dayNumber(spoken.at);
  const asked = DID.exec(spoken.rest); if (asked) { const found = meant(asked[1], list); return found.length === 1 ? { do: "did", ids: [found[0].id], day } : null; }
  const not = first(NOT, spoken.rest); if (not !== null) { const found = meant(not, list); return found.length ? { do: "not", ids: found.map(({ id }) => id), day } : null; }
  for (const form of DONE) {
    const hit = form.exec(spoken.rest); if (!hit) continue;
    // "I meditated" is done; "I stretch" and "I want to read" are not.
    if (form === DONE.at(-1) && !pastTense(hit[1])) continue;
    const whole = meant(hit[1], list); if (whole.length) return { do: "done", ids: whole.map(({ id }) => id), sure: whole.length === 1, day };
    // "I read and meditated": each has to be a habit, or it is a story.
    const parts = hit[1].split(/,? and |, /i).map(part => part.replace(/^(?:i |did |my )+/i, "").trim()).filter(Boolean); if (parts.length < 2) continue;
    const each = parts.map(part => meant(part, list)); if (each.every(found => found.length === 1)) return { do: "done", ids: [...new Set(each.map(([{ id }]) => id))], sure: true, day };
  }
  return null;
}

const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "Every day", "3 times a week", "Monday, Friday". @param words turns a text into the owner's language */
export function planWords({ days, times }, words = text => text) {
  if (times) return words(times === 1 ? "Once a week" : `${times} times a week`);
  return days.length === 7 ? words("Every day") : days.join() === "1,2,3,4,5" ? words("Every weekday") : days.join() === "0,6" ? words("Every weekend") : [1, 2, 3, 4, 5, 6, 0].filter(day => days.includes(day)).map(day => words(WEEKDAY[day])).join(", ");
}
/** "12 days in a row", or "" for none. */
export function runWords(habit, run) {
  if (!run) return ""; if (habit.times) return run === 1 ? "1 week in a row" : `${run} weeks in a row`;
  return habit.days.length === 7 ? run === 1 ? "1 day in a row" : `${run} days in a row` : run === 1 ? "1 time in a row" : `${run} times in a row`;
}

/** Does what was said. @param words turns a text into the owner's language  @returns {{text, open, id, form}} */
export function answerHabit(wish, habits, { words = text => text, listed = names => names.join(", ") } = {}) {
  const today = habits.today(), name = id => habits.find(id).name, all = ids => listed(ids.map(name)), sum = id => { const habit = habits.find(id), { run } = habits.stats(id), said = runWords(habit, run); return habit.times ? `${habits.week(id)} of ${habit.times} this week.${run > 1 ? ` ${said}.` : ""}` : run > 1 ? `${said}.` : ""; };
  const tail = text => text ? ` ${text}` : "", which = ids => ({ open: true, text: `Which one do you mean: ${all(ids)}?` });
  const left = habits.list.filter(({ id }) => habits.due(id)).map(({ id }) => id);
  if (wish.do === "add") {
    if (wish.names) {
      const made = habits.addAll(wish.names.map(each => ({ name: each, ...(wish.plan ?? {}) }))); if (!made.length) return { open: true, text: habits.full ? "Your page of habits is full. Delete one first." : "Those are habits of yours already." };
      return { open: true, id: made[0].id, text: made.length === 1 ? `Your new habit: ${made[0].name}. ${planWords(made[0], words)}. Tell me when you did it, or press its circle.` : `Your new habits: ${listed(made.map(habit => habit.name))}. ${planWords(made[0], words)}. Tell me when you did one, or press its circle.` };
    }
    const said = saysOf(wish.name).join(" "), there = habits.list.find(habit => habit.name.toLocaleLowerCase() === wish.name.toLocaleLowerCase() || said && saysOf(habit.name).join(" ") === said); if (there) return { open: true, id: there.id, text: `${there.name} is one of your habits already.${tail(sum(there.id))}` };
    if (habits.full) return { open: true, text: "Your page of habits is full. Delete one first." };
    const habit = habits.add({ name: wish.name, ...(wish.plan ?? {}) }); return { open: true, id: habit.id, text: `Your new habit: ${habit.name}. ${planWords(habit, words)}. Tell me when you did it, or press its circle.` };
  }
  if (wish.do === "open" || wish.do === "new") return { open: true, form: wish.do === "new", text: habits.list.length && wish.do === "open" ? "Here are your habits." : "What would you like to keep up?" };
  if (!habits.list.length) return { open: true, form: true, text: "You have no habits here yet. What would you like to keep up?" };
  if (wish.do === "change") {
    if (wish.ids.length > 1) return which(wish.ids); const [id] = wish.ids, was = habits.find(id), { times, days } = was, name = `${wish.name[0].toUpperCase()}${wish.name.slice(1)}`;
    if (!habits.change(id, { ...(times ? { times } : { days }), ...(wish.plan && { times: undefined, days: undefined, ...wish.plan }), name })) return { open: true, text: `There is a habit called ${name} already.` };
    return { open: false, id, text: `Changed: ${habits.find(id).name}. ${planWords(habits.find(id), words)}. The days you did it stay.` };
  }
  if (wish.do === "all") return { open: false, text: `You have ${habits.list.length === 1 ? "1 habit" : `${habits.list.length} habits`}:\n\n${habits.list.map(habit => `- ${habit.name}: ${planWords(habit, words)}`).join("\n")}` };
  if (wish.do === "tell") { const { done, all: many } = habits.progress(); return { open: false, text: !many ? "No habit is waiting today." : !left.length ? "All of today's habits are done." : `${done} of ${many} done today. Still open: ${all(left)}.` }; }
  if (wish.do === "remove") { if (wish.ids.length > 1) return which(wish.ids); const gone = name(wish.ids[0]); habits.remove(wish.ids[0]); return { open: true, text: `I deleted your habit: ${gone}. Undo brings it back.` }; }
  if (wish.do === "streak") {
    const ids = wish.ids.length ? wish.ids : habits.list.map(({ id }) => id), rows = ids.map(id => ({ id, ...habits.stats(id) })).filter(({ run }) => run).sort((a, b) => b.run - a.run);
    if (!rows.length) return { open: false, text: ids.length === 1 ? `${name(ids[0])}: no days in a row right now. Today is a good day to start.` : "No days in a row right now. Today is a good day to start." };
    if (ids.length === 1) { const [{ id, run, best }] = rows; return { open: false, text: `${name(id)}: ${runWords(habits.find(id), run)}.${best > run ? ` Your best: ${best}.` : run > 1 ? " That is your best so far." : ""}` }; }
    return { open: false, text: rows.slice(0, 5).map(({ id, run }) => `${name(id)}: ${runWords(habits.find(id), run)}.`).join(" ") };
  }
  if (wish.ids.length > 1 && !wish.sure) return which(wish.ids);
  const [id] = wish.ids, { day } = wish, past = day === today ? "" : day === today - 1 ? "yesterday" : "that day";
  if (wish.do === "did") return { open: false, text: habits.did(id, day) ? `Yes, you did: ${name(id)}.${tail(sum(id))}` : past ? `No, not done ${past}: ${name(id)}.` : `Not yet. Still open today: ${name(id)}.` };
  if (wish.do === "not") { habits.mark(id, day, false); return { open: false, text: past ? `I wrote it down, not done ${past}: ${name(id)}.` : `That is all right. Still open today: ${name(id)}.` }; }
  const fresh = wish.ids.filter(each => habits.mark(each, day, true)), rest = habits.list.filter(each => habits.due(each.id)).length;
  if (wish.ids.length > 1) return { open: false, text: `${past ? `Done ${past}` : "Done"}: ${all(wish.ids)}.${!past && !rest ? " That was the last one for today." : ""}` };
  if (!fresh.length) return { open: false, text: `Written down already: ${name(id)}.${tail(sum(id))}` };
  return { open: false, text: `${past ? `Done ${past}` : "Done"}: ${name(id)}.${tail(sum(id))}${!past && !rest && habits.list.length > 1 ? " That was the last one for today." : ""}` };
}
