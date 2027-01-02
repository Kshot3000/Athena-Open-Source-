/**
 * TICK-2: the boxes in her own answer, asked about in words. "What do I still
 * have to pack?" is read off the list, never guessed: her small model said it
 * did not know, with the ticked list right above. "I packed the passport"
 * ticks that box. Pure logic, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { boxesOf } from "./markdown.mjs";
import { flat, stems } from "./list-words.mjs";

const VERB = "pack|buy|get|do|bring|prepare|finish|clean|cook|make|book|check|take|sort|pay|call|fix|set up|tidy|wash|order";
const DONE = "packed|bought|gotten|got|done|did|brought|prepared|finished|cleaned|cooked|made|booked|checked|taken|took|sorted|paid|called|fixed|set up|tidied|washed|ordered|ticked(?: off)?|checked off|crossed off";
const LIST = "(?: (?:on|from|of) (?:it|(?:the|my|our|this|that|your) (?:[\\w'-]+ ){0,2}(?:list|checklist)))?";
const only = form => new RegExp(`^(?:(?:so|ok|okay|and|now|hey)[, ]+)*(?:athena[, ]+)?(?:${form})(?:[, ]+(?:athena|please|now|then|again))*$`, "i");
// What is still open. The first group is what there is to do with it.
const LEFT = [
  `what(?: else| all)? (?:do|should|must) (?:i|we) (?:still |yet )?(?:have|need)(?: left| still| yet)?(?: to (${VERB}))?(?: yet| still)?${LIST}`,
  `what(?: else)? (?:have|did) (?:i|we) not (${DONE})(?: yet)?${LIST}`, `what(?: else)? (?:haven't|didn't) (?:i|we) (${DONE})(?: yet)?${LIST}`,
  `what(?:'s| is| else is| things are|'re| are)(?: still)? (?:left|open|missing|not done|not packed|not ticked)(?: to (${VERB}))?(?: yet)?${LIST}`,
  `(?:which|how many)(?: ones| things| items| boxes)? (?:are|do i have)(?: still)? (?:left|open|missing|not done|not ticked)(?: to (${VERB}))?(?: yet)?${LIST}`,
  `how (?:many|much)(?: things| items)? (?:is|are) (?:left|open)(?: to (${VERB}))?${LIST}`,
  `(?:did|have) (?:i|we) (${VERB}|${DONE}|have|has) everything(?: yet| already)?${LIST}`, `(?:am i|are we) done(?: with)? ?(packing|shopping|cleaning|it all|everything)?${LIST}`, `is (?:everything|it all) (${DONE})(?: yet| already)?${LIST}`,
].map(only);
const READY = [
  `what(?: all| things)? (?:have|did) (?:i|we) (?:already )?(${VERB}|${DONE})(?: already| so far)?${LIST}`,
  `what(?:'s| is| things are) (?:already )?(${DONE})(?: already| so far)?${LIST}`, `(?:which|how many)(?: ones| things| items| boxes)? (?:are|have i|did i) (?:already )?(${DONE})(?: already| so far)?${LIST}`,
].map(only);
const HAS = [`(?:did|have) (?:i|we) (?:already )?(?:${VERB}|${DONE}|have) (.{2,60}?)(?: already| yet)?`, `(?:is|are) (.{2,60}?) (?:already )?(?:${DONE})(?: already| yet)?`].map(only);
const TICK = [
  `(?:please )?(?:tick|check|cross|mark)(?: off)? (.{2,80}?)(?: off| as done| as packed| done)?${LIST}`,
  `(?:i|we)(?:'ve| have)?(?: already| just| now)? (?:${DONE}) (.{2,80}?)(?: already| now)?`, `(.{2,80}?) (?:is|are) (?:already |now )?(?:${DONE})(?: already| now)?`,
].map(only);
const OPEN = [`(?:please )?(?:untick|uncheck|un-tick) (.{2,80}?)${LIST}`, `(?:i|we) (?:haven't|didn't|have not|did not)(?: actually)? (?:${VERB}|${DONE}) (.{2,80}?)(?: yet| after all)?`, `(.{2,80}?) (?:isn't|aren't|is not|are not) (?:${DONE})(?: yet| after all)?`].map(only);
// Another day or another list is not this one.
const ELSEWHERE = /\b(?:today|tonight|tomorrow|yesterday|this (?:week|weekend|month|year|morning|afternoon|evening)|next|calendar|schedule|reminders?|shopping list|grocer(?:y|ies)|to-?do list|for (?:a )?living|with my life)\b/i;
const first = (forms, said) => { for (const form of forms) { const m = form.exec(said); if (m) return m.slice(1).find(Boolean) ?? ""; } return null; };

/** What was asked about the ticks: { do: "left" | "done" | "has" | "tick" | "open", what }, or null. */
export function parseTickAsk(text) {
  const said = flat(text).replace(/[’]/g, "'").replace(/[.!? ]+$/, "");
  if (said.length < 6 || said.length > 120 || ELSEWHERE.test(said) || /^what have i done$/i.test(said)) return null;
  for (const [what, forms] of [["left", LEFT], ["done", READY], ["has", HAS], ["open", OPEN], ["tick", TICK]]) {
    const found = first(forms, said);
    if (found !== null) return { do: what, what: found.toLowerCase() };
  }
  return null;
}

/** The newest answer with boxes in a chat: { message, boxes, ago }, where `ago` counts the answers after it. */
export function tickedList(messages) {
  let ago = 0;
  for (const message of messages.toReversed()) {
    if (message.role !== "assistant") continue;
    if (/\[[ xX]\]/.test(message.content) && !message.care) { const boxes = boxesOf(message.content); if (boxes.length > 1) return { message, boxes, ago }; }
    ago += 1;
  }
  return null;
}
const headOf = word => stems(word)[0] ?? "";
const KINDS = ["pack bring take suitcase luggage", "buy get shop shopping order grocery groceries", "clean cleaning tidy wash"].map(words => new Set(words.split(" ").map(headOf)));
const GENERAL = new Set(["", ..."do finish check tick sort make have prepare off everything".split(" ").map(headOf)]);
/**
 * Whether a list is for packing, buying … by its own words, the question before
 * it and the chat's name. Null when the question names nothing special.
 */
export function fits(verb, about) {
  const word = headOf(verb); if (GENERAL.has(word)) return null;
  const words = new Set(stems(about));
  return [...KINDS.find(kind => kind.has(word)) ?? [word]].some(each => words.has(each));
}

/** The boxes meant by "the passport" or "the socks and the charger", and whether that is certain. */
export function boxesNamed(boxes, what) {
  const all = boxes.map(box => stems(box.text));
  const find = name => {
    const words = stems(name), hits = words.length ? all.flatMap((have, n) => words.every(word => have.includes(word)) ? [n] : []) : [];
    // The whole name wins over a longer line that has the word too.
    const exact = hits.filter(n => all[n].length === words.length);
    return exact.length ? exact : hits;
  };
  const whole = find(what); if (whole.length) return { found: whole, sure: whole.length === 1 };
  const parts = flat(what).split(/,? and |, | & /).map(find);
  return parts.length > 1 && parts.every(part => part.length === 1) ? { found: [...new Set(parts.flat())], sure: true } : { found: [], sure: false };
}

const short = text => `**${flat(text).replace(/ ?\([^)]*\)|(?:, | [–—-] |: ).*$/g, "") || flat(text)}**`, lines = boxes => boxes.map(box => `- ${flat(box.text)}`).join("\n");
const near = (list, answers) => !!list && list.ago <= answers;

/**
 * What she answers from the list itself: { head: sentences, reply: the lines, ticks: [[n, done]], list, chat }, or null
 * when this is not about a list.
 * @param {{messages: object[], title: string}} chat the open one
 * @param {{messages: object[], title: string}[]} others earlier ones, newest first
 */
export function answerTicks(text, chat, others = []) {
  const ask = parseTickAsk(text); if (!ask) return null;
  const about = (list, from) => `${from.title} ${from.messages[from.messages.indexOf(list.message) - 1]?.content ?? ""} ${list.message.content.replace(/^.*\[[ xX]\].*$/gm, "")}`;
  let list = tickedList(chat.messages), from = chat;
  if (ask.do === "left" || ask.do === "done") {
    const right = list && fits(ask.what, about(list, chat));
    if (!(right || right === null && near(list, 3))) {
      list = null;
      // The next morning, in a new chat: "what do I still have to pack?"
      for (const other of others) { const theirs = tickedList(other.messages); if (theirs && fits(ask.what, about(theirs, other))) { list = theirs; from = other; break; } }
    }
    if (!list) return null;
    const open = list.boxes.filter(box => !box.done), done = list.boxes.filter(box => box.done), all = list.boxes.length;
    const say = (head, rows = []) => ({ head: [head], reply: rows.length ? lines(rows) : "", ticks: [], list, chat: from });
    if (ask.do === "done") return done.length ? say(`${done.length} of ${all} are ticked:`, done) : say("Nothing is ticked yet.");
    return !open.length ? say(`Everything on the list is ticked, all ${all}.`) : open.length === 1 ? say(`One thing is left: ${short(open[0].text)}.`)
      : say(done.length ? `${open.length} of ${all} are left:` : `Nothing is ticked yet, so all ${all} are left:`, open);
  }
  if (!near(list, 8)) return null;
  const { found, sure } = boxesNamed(list.boxes, ask.what), named = found.map(n => short(list.boxes[n].text)).join(", ");
  if (!found.length) return null;
  const say = (head, ticks = []) => ({ head, reply: "", ticks, list, chat });
  if (ask.do === "has") return sure ? say([list.boxes[found[0]].done ? `Yes, ${named} is ticked.` : `Not yet. ${named} is still open.`]) : null;
  if (!sure) return say([`More than one thing fits: ${named}.`, "Say the whole name, or press the box."]);
  const done = ask.do === "tick", ticks = found.filter(n => list.boxes[n].done !== done).map(n => [n, done]);
  if (!done) return say([`Open again: ${named}.`], ticks);
  if (!ticks.length) return say([`Already ticked: ${named}.`]);
  const left = list.boxes.filter((box, n) => !box.done && !found.includes(n));
  return say([`Ticked: ${named}.`, !left.length ? "That was the last one." : left.length === 1 ? `One thing is left: ${short(left[0].text)}.` : `${left.length} of ${list.boxes.length} are left.`], ticks);
}
