/**
 * DAY-BY-DAY-1: a call to the IRS, a hamster for a child, a visit after a birth.
 *
 * Her model, 2027-01-01: hamsters "live four to six years" (it's one and a half to three), "the last four digits" for
 * the IRS (they want the whole number), "a bottle of water, some snacks and a book" for a sister with a newborn.
 *
 * Read 2027-01-01. IRS: irs.gov, "Be ready to verify your identity when calling the IRS" and "Telephone assistance".
 * Hamsters: humaneworld.org, "Would a hamster make a good pet for you?".
 */
import { kept } from "./kept-pattern.mjs";
import { near } from "./life-turns.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const before = (lines, asks) => lines.slice(0, -1).some(line => asks.test(line));
const START = "^(?:(?:so|but|and|ok|okay|then|well|now|ugh|oh|please) )*";
const whole = (...ways) => kept(`${START}(?:${ways.join("|")})$`);
const WHAT = "what (?:do|should|can) (?:i|we) (?:even )?do(?: now)?|any (?:advice|tips|ideas|suggestions)|i dont know what to do";

const IRS = /\b(?:call|calling|phone|talk to|speak (?:to|with)|on the phone with) (?:the )?irs\b/;
function irs(said, lines) {
  const ask = whole(WHAT, "what (?:do|will|would|should) i (?:need|have ready|prepare|say|get ready)(?: (?:for (?:it|that|the call)|to (?:call|have)(?: them)?|ready|first))?", "what (?:do|will) they (?:ask|want|need)(?: (?:me|for|to know))?", "when (?:should|do|can) i call(?: them)?", "whats the (?:best time|number)(?: to call)?", "how (?:do|should) i (?:prepare|start)"); if (!ask.test(said) || before(lines, ask) || !near(lines, IRS, /./)) return null;
  return `Put this next to the phone, then it's a short call:\n\n1. **Social Security numbers and birth dates** of everybody on the tax return, the whole number.\n2. **Last year's tax return,** they ask for a number from it to be sure it's you.\n3. **Your filing status:** single, married filing jointly, and so on.\n4. **The letter or the return** it's about, if there is one.\n5. **Pen and paper.** Write down the name and the ID number of the person, the day, and what they say.\n\n**800-829-1040,** Monday to Friday, 7 to 7 in your time. Wednesday to Friday the wait is mostly shorter than on Monday. If they offer to call you back, take it.\n\n**One sentence to begin with:** "I got a letter about my return, and I'd like to understand what you need from me." Then you can just answer questions.\n\nAnd you call them, at that number. If somebody calls you, says they're the IRS and wants money right now or gift cards, that's a scam: hang up.\n\nWhat's it about? Maybe you can settle it on irs.gov without a call.`;
}

const HAMSTER = /\b(?:wants?|get|getting|buy|buying|have|asking for|begging for) (?:\w+ ){0,4}?hamsters?\b/, KID = /\b(?:son|daughter|kids?|child|children|\d+ year old|grandson|granddaughter)\b/;
function hamster(said, lines) {
  const live = whole("how long (?:do|does|will) (?:they|it|he|she|hamsters?|a hamster) (?:live|last)(?: for)?", "how old do (?:they|hamsters) get"), ask = whole(WHAT, "(?:is|are) (?:it|they|that|hamsters?) (?:a lot of work|hard(?: to (?:keep|take care of))?|easy|a good (?:idea|pet)|good pets?)(?: for (?:a )?(?:kid|child|him|her|kids))?", "how much work (?:is it|are they)", "what do (?:they|we|i) need", "should (?:i|we)(?: get (?:one|it))?");
  const old = live.test(said); if (!old && !ask.test(said) || before(lines, old ? live : ask) || !near(lines, HAMSTER, /./)) return null;
  if (old) return `Short: most live one and a half to three years. Tell your child that before you buy one, it will be a goodbye to practice too.`;
  const kid = lines.some(line => KID.test(line)), small = /\b(?:is|hes|shes|my) ?([2-7])\b/.test(lines.join(" "));
  return `Ten minutes a day and half an hour on the weekend. The work isn't the hard part, the hours are: a hamster sleeps all day and runs in its wheel all night.\n\n- **Every day:** fresh water, food, and take out the wet corner.\n- **Every week:** clean the whole cage, but leave a little of the old bedding in, so that it still smells like home.\n- **To start:** a big cage, 20 gallons or more, lots of paper bedding to dig in, a wheel and a hiding place. Most kinds have to live alone.\n\n${kid ? `**With a child:** ${small ? "under 8 it's really your pet." : "you're the one who'll remember the cleaning."} Small hands squeeze, and a hamster that's woken up bites. Not in the bedroom either, because of the wheel.\n\n**If it should be a pet to cuddle by day,** look at guinea pigs. They're awake when your child is, but they need a friend and more room.\n\nHow old is your child?` : "And not in the room where you sleep, because of the wheel.\n\nWhere would the cage stand?"}`;
}

/** What to bring to somebody with a newborn. `others`: older children are there. */
export const visitNewborn = others => `Dinner. The baby has enough clothes, and she hasn't eaten a warm meal since. Something that only needs the oven, in a dish you don't want back.\n\n- **Text first, and let her choose the time.** "I'm bringing lasagna. Today at five or tomorrow? I can leave it at the door."\n- **Something for her,** not for the baby: good hand cream, snacks she can eat with one hand.\n- ${others ? "**A small present for the big ones.** Everybody brings something for the baby, and they stand beside it. An hour with them at the playground is the best gift of all." : "**If there are older kids,** something small for them too. They see who gets all the presents."}\n- **While you're there:** wash your hands, stay half an hour, and do one thing without asking, like the dishes or the trash. She shouldn't be making you coffee.\n\nDon't go if you have a cold, not even a small one. For a newborn it isn't small.\n\nAnd ask how she is, before you ask about the baby. Nearly nobody does. Do you live close?`;
const BORN = /\bmy (sister|daughter|friend|best friend|cousin|niece|sister in law|daughter in law|coworker|neighbor|wifes sister) (?:just |finally )?(?:had|gave birth to|has) (?:a|her|the) (?:\w+ )?(?:baby|son|daughter|twins|boy|girl)\b/;
function newborn(said, lines) {
  const ask = whole(WHAT, "what (?:should|can|do) (?:i|we) (?:bring|get(?: (?:her|them))?|give (?:her|them)|take|buy)(?: (?:her|them|for (?:her|them|the baby)))?", "how (?:can|do|should) i help(?: her| them)?", "when (?:should|can) (?:i|we) visit(?: (?:her|them))?"); if (!ask.test(said) || before(lines, ask) || !near(lines, BORN, /\b(?:kids?|other|week|days|visit\w*|baby|boy|girl|home)\b/)) return null;
  const others = lines.some(line => /\b(?:other kids?|other children|siblings?|big (?:brother|sister)|second|third|two kids|already has)\b/.test(line));
  return visitNewborn(others);
}

/** An answer to a question of an ordinary day that leans on the lines before, or null. */
export function dayByDay(text, earlier = []) {
  const said = plain(text); if (!said || said.length > 90) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  for (const talk of [irs, hamster, newborn]) { const answer = talk(said, lines); if (answer) return answer; }
  return null;
}
