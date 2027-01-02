/**
 * LIFE-TURNS-1: a stepchild, school at 41, an old dog, a neighbor's husband, eating at night, a week to plan.
 *
 * Her models, 2027-01-01. "He says I'm not his dad": the 2B, "if you are his dad, tell him the truth"; the 4B gave a
 * stepson of twelve the advice for finding friends, "a walking group, every week for two months". "How do I know when
 * it's time", about an old dog: the 2B, "it might be time to think about rehoming him". "I always wanted to be a
 * nurse": the same empty line three times. "I want to work out 3 times and see my mom", while planning a week, got
 * twenty minutes of squats. "I have to be at work in an hour", with a car that only clicks: spark plugs.
 *
 * Read 2027-01-01. Stepfamilies: helpguide.org, healthychildren.org (Some Advice for Stepparents). Nursing:
 * nursingworld.org (How Long Does It Take to Become a Nurse). Old dogs: vcahospitals.com (Quality of Life at the End
 * of Life for Your Dog). Eating at night: health.osu.edu (late-night eating).
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const before = (lines, asks) => lines.slice(0, -1).some(line => asks.test(line));

const NEW_TALK = /\b(?:my|i have an?|i need|i want|can you|could you|whats|what is|how (?:do|much|many|long)|remind|set|play|open|show|weather|write|make me)\b/;
/** Is the line of `topic` close enough for a bare "what do I do"? Nothing new may stand between. `same`: what still belongs to it. */
export function near(lines, topic, same = /^$/) {
  const at = lines.findLastIndex(line => topic.test(line)); if (at < 0 || at < lines.length - 5) return false;
  return lines.slice(at + 1, -1).every(line => !NEW_TALK.test(line) || same.test(line));
}

// A stepchild. What the child says to a stepparent is not about who they are.
const STEP = /\bstep ?(son|daughter|kid|child|kids|children)\b/, NOT_MINE = /\bnot (?:his|her|their|my) (?:real |actual )?(dad|father|mom|mum|mother|parent)\b/;
const CLOSER = /\b(?:make friends|get (?:along|closer|close)|bond\w*|connect|win (?:him|her|them) over|like me|get through to|build (?:a )?(?:relationship|trust))\b/, COLD = /\b(?:hates? me|(?:doesnt|dont|does not|wont) (?:like|talk to|listen to|respect|want) (?:me|us)|ignores? me|is (?:so )?(?:rude|mean|cold) to me)\b/;
function stepchild(said, lines) {
  const at = lines.findLastIndex(line => STEP.test(line)); if (at < 0) return null;
  const kind = STEP.exec(lines[at])[1], son = kind === "son", girl = kind === "daughter", [s, o, h] = son ? ["he", "him", "his"] : girl ? ["she", "her", "her"] : ["they", "them", "their"], says = s === "they" ? "they say" : `${s} says`;
  const you = NOT_MINE.exec(said);
  if (you && !/\bim (?:his|her|their) (?:real )?(?:dad|mom)\b/.test(said)) {
    const word = /dad|father/.test(you[1]) ? "dad" : /mom|mum|mother/.test(you[1]) ? "mom" : "parent";
    return `Ouch. Nearly every stepparent hears that one, and it's seldom about you. ${s === "they" ? "They're" : son ? "He's" : "She's"} telling you the place of ${h} ${word} is taken, and maybe asking whether you'll try to take it.\n\nSo agree with ${o}: "You're right, I'm not. Nobody can replace your ${word}, and I won't try. I'm just somebody who's on your side."\n\nAnd leave the rules to ${h} own parent for now. You can be the one who shows up, over and over. That's what counts later.`;
  }
  const cold = COLD.test(said), close = CLOSER.test(said) && /\b(?:him|her|them|like me|step ?\w+)\b/.test(said) && /\b(?:how|what|tips?|advice|ideas?|help|want to|trying to|cant)\b/.test(said);
  if (!close && !(cold && at === lines.length - 1) || before(lines, CLOSER)) return null;
  return `${cold ? "That hurts, and it's more common than people admit. " : ""}Slowly, and at ${h} pace. It often takes a year or more, and that's no sign you're doing it wrong.\n- **Do ${h} thing, not yours.** Ask ${o} to show you the game, the song, the trick. Being the one who knows more feels good.\n- **Small and regular** beats big: the same pancakes every Saturday, the drive to practice.\n- **Leave the discipline to ${h} own parent** until you two are close.\n- **Never a bad word about the other parent.**\n\nHow old ${s === "they" ? "are" : "is"} ${s}, and what ${s === "they" ? "do they" : `does ${s}`} like?`;
}

// "Is it too late to go back to school", "I'm 41", "I always wanted to be a nurse".
const SCHOOL = /\b(?:go(?:ing)? back to (?:school|college|university)|too (?:late|old) (?:to|for) (?:\w+ )?(?:study|learn|school|college|(?:change|switch|start) (?:\w+ )?(?:careers?|jobs)|become|be an?)|start(?:ing)? (?:over|college|school)|change careers?|career change)\b/, LATE = /\btoo (?:late|old)\b|\bshould i\b|\bcan i\b|\bthinking (?:about|of)\b|\bwant to\b/;
const AGE = /^(?:(?:well|but|because|so|and|already) )*(?:im|i am|ill be|i just turned|i turned) (?:already |almost |over |about )?(\d{2})(?: (?:years old|now|already|this year))?$/, NURSE = /\b(?:nurse|nursing)\b/, MINE = /\b(?:i(?:ve)? (?:always )?(?:want\w*|dream\w*|thinking|like|love)|become|be an?|study)\b/;
function school(said, lines, us) {
  const at = lines.findIndex(line => SCHOOL.test(line) && !/\b(?:my|the) (?:son|daughter|kids?|children)\b/.test(line)); if (at < 0 && !(NURSE.test(said) && /\b(?:become|be) an? (?:\w+ )?nurse\b/.test(said) && /\bhow\b|\btoo (?:old|late)\b/.test(said))) return null;
  const years = lines.slice(Math.max(at, 0)).map(line => +(/\b(?:im|i am|turned|ill be)(?: already| almost| over| about)? (\d{2})\b/.exec(line)?.[1] ?? /\bat (\d{2})\b/.exec(line)?.[1] ?? 0)).findLast(Boolean) || 0, grown = years >= 25 && years < 80 ? years : 0;
  if (NURSE.test(said) && MINE.test(said)) return `${/\balways\b/.test(said) ? "Then that wish has waited long enough. " : ""}${grown ? `At ${grown} it's` : "It's"} a good road, and nobody in a hospital asks how old you were when you started.\n\n${us ? `There are three ways in:\n- **Practical nurse (LPN):** about one year. You earn sooner, and you can go on from there.\n- **Registered nurse at a community college (ADN):** about two years, plus the classes they want first. Usually the cheapest way.\n- **Bachelor's (BSN):** four years, and many hospitals like it better. If you have another degree already, there are shorter programs.\n\nEach ends with one exam, the same one all over the country.` : "How long it takes depends on your country, usually two to four years, and many places have shorter ways for people who already have a job or a degree."}\n\nFirst step, this week: call the ${us ? "community college" : "nursing school"} nearest to you and ask what they need from you and what help there is with the cost. And if you want to be sure, ${us ? "take the short course for nursing assistants, a few weeks, and work as one" : "work a few weeks as a helper in a hospital or a care home"}. You'll know very fast.\n\nDo you have any college behind you, or another degree?`;
  const own = AGE.exec(said);
  if (own && at >= 0 && at < lines.length - 1 && grown) return `${grown < 60 ? `Then you have about ${Math.round((67 - grown) / 5) * 5} working years ahead of you. That's plenty for something you really want.` : "Then you get to do it for the best reason there is, because you want to."} You'll be ${grown + 3} in three years either way, with it or without it.\n\nAnd you bring something the young ones don't have yet: you know how to work, and why you're there. What would it be?`;
  if (at === lines.length - 1 && /\btoo (?:late|old)\b/.test(said)) return grown ? `No. ${grown < 60 ? `At ${grown} you have about ${Math.round((67 - grown) / 5) * 5} working years ahead of you.` : `At ${grown} you do it because you want to, and that's the best reason there is.`} Evening and online classes are full of people with jobs and kids. What would you like to do?` : "No, it isn't. Evening and online classes are full of people with jobs, kids and gray hair, and they know why they're there. " + (/\b(?:careers?|jobs)\b/.test(said) ? "What would you like to do instead?" : "What would you like to learn?");
  return null;
}

// An old or sick animal, and the question nobody wants to ask.
const PET = /\b(?:my|our|the) (?:(?:old|poor|sweet|little|\d+ year old|senior) )*(dog|cat|puppy|pup|kitty|horse|rabbit)\b/, FRAIL = /\b(?:getting (?:so |really |very )?old|(?:is|hes|shes) (?:so |really |very |pretty )?(?:old|sick|weak|dying)|old|senior|cancer|kidney|cant (?:\w+ )?(?:jump|walk|stand|get up|climb|see|hear)|(?:wont|doesnt|barely|stopped|not) (?:eat\w*|walk\w*)|arthritis|1[0-9] years old)\b/;
const TIME = /\bhow (?:do|will|would|can) (?:i|you|we) know (?:when|if|that)?(?: its| it is| the)? ?(?:\w+ )?time\b(?! (?:for|to (?!let|say|put)))|\bwhen (?:is it|its|is) (?:the right )?time\b(?! (?:for|to (?!let|say|put)))|\bis it time\b(?! (?:for|to (?!let|say|put)))|\bput(?:ting)? (?:him|her|it|them|(?:my|our) (?:dog|cat)) (?:down|to sleep)\b|\blet (?:him|her|them) go\b/;
function oldPet(said, lines) {
  const at = lines.findLastIndex(line => PET.test(line)), line = lines[at]; if (at < 0 || !lines.slice(at).some(one => FRAIL.test(one) || TIME.test(one) && /\bput/.test(one))) return null;
  const animal = PET.exec(line)[1].replace(/^pup(?:py)?$/, "dog").replace("kitty", "cat"), all = lines.slice(at).join(" "), his = /\b(?:he|him|his|hes)\b/.test(all), her = !his && /\b(?:she|her|shes)\b/.test(all), [s, o, h, be] = his ? ["he", "him", "his", "he's"] : her ? ["she", "her", "her", "she's"] : ["they", "them", "their", "they're"], es = his || her ? "s" : "";
  if (TIME.test(said) && /\b(?:how|when|is it|should|do i|do we|time to)\b/.test(said)) return `That's the hardest question there is with an animal, and asking it means you love ${o}.\n\nWhat vets look at: ${es ? "does" : "do"} ${s} still eat and drink, can ${s} get up and go out, is the pain under control, ${es ? "does" : "do"} ${s} still get happy about you. **When the bad days outnumber the good ones, it's time to talk about it.** A mark on the calendar every evening, good or bad, helps you see it clearly.\n\nIf ${s} struggle${es} to breathe, ${animal === "horse" ? "can't stand up" : "can't get up at all"} or ${his || her ? "is" : "are"} in pain that doesn't stop, call the vet today.\n\nYou don't have to decide this alone. Ask your vet: "What would you do if ${s} ${his || her ? "was" : "were"} yours?" They answer that honestly.\n\nHow is ${h === "their" ? "your " + animal : s} today?`;
  if (at < lines.length - 1 && /^(?:(?:and|but|now|well) )*(?:he|she|they|it|my (?:\w+ )?(?:dog|cat))\b/.test(said) && /\bcant (?:\w+ )?(?:jump|climb|get (?:up|on|in))\b/.test(said) && /\b(?:dog|cat)\b/.test(animal) && !before(lines, /\bcant (?:\w+ )?(?:jump|climb)\b/)) return `Oh, that's a hard thing to watch. It's often sore joints, and there's more to do about that than people think. Tell the vet, they have good medicine for it. Just don't give ${o} any of yours, some of those are poison for a ${animal}.\n\nAt home: a step or a small ramp to the couch, a rug where the floor is slippery, and a thick bed close to where you sit. Then ${be} still with you.\n\nHow old ${his || her ? "is" : "are"} ${s}?`;
  return null;
}

// Somebody else's loss: a neighbor, a coworker. What to bring, and what to say at the door.
const DIED = /\b(?:died|passed (?:away|on|last|yesterday|today|this)|passed$|lost (?:his|her|their) (?:mom|mum|mother|dad|father|husband|wife|son|daughter|brother|sister|baby|child|grandma|grandpa|partner)\b)/, KIN = /\b(mom|mum|mother|dad|father|husband|wife|son|daughter|brother|sister|baby|grandma|grandpa|grandmother|grandfather|partner)\b/, THEIRS = /\bmy (?:(?:old|next door|elderly|upstairs|downstairs|best|good) )*(friends? (?:lost (?:his|her|their) )?(?=(?:mom|mum|mother|dad|father|husband|wife|son|daughter|brother|sister|baby|grandma|grandpa|partner)\b)|neighbou?rs?|coworkers?|colleagues?|boss|landlord|teacher)(?:s)?\b/;
const TO = "(?: (?:to |for )?(?:him|her|them|the family|(?:his|her|their|the) (?:husband|wife|family|kids|parents|mom|dad|son|daughter)))?", GO_ON = "^(?:(?:so|but|and|ok|then|well) )*";
const BRING = new RegExp(`${GO_ON}(?:(?:should|can|could|do) i (?:even |maybe |still )?(?:bring|take|send|give|make|cook)(?: over)?${TO}(?: over)? ?(?:something|anything|some food|food|(?:some )?flowers|a (?:sympathy |condolence )?card|dinner|a (?:meal|casserole|plant|pie|cake|gift))?(?: over)?${TO}|what (?:do|should|can|could) i (?:bring|take|send|give|do)${TO}|should i (?:go over|stop by|visit|knock)${TO}(?: or not)?)$`);
const WORDS = new RegExp(`${GO_ON}(?:what (?:do|should|can|could|would) (?:i|you) (?:even |ever )?(?:say|write|tell)|how do i (?:even )?(?:say it|put it|start))${TO}(?: (?:in|on) (?:the|a) (?:\\w+ )?card| at the (?:door|funeral|service))?$`);
function theirLoss(said, lines) {
  if (!lines.some(line => DIED.test(line) && THEIRS.test(line) && !/\b(?:dog|cat|phone|battery|car|laptop)\b/.test(line))) return null;
  if (!near(lines, DIED, /\b(?:her|his|their|the) (?:husband|wife|family|kids|funeral)\b/) && (WORDS.test(said) || BRING.test(said))) return null;
  const all = lines.join(" "), line = lines.find(one => DIED.test(one) && THEIRS.test(one)), lost = KIN.exec(line.slice(THEIRS.exec(line).index + 3))?.[1] ?? (/\b(?:her|the) husband\b/.test(all) ? "wife" : /\b(?:his|the) wife\b/.test(all) ? "husband" : ""), sorry = lost ? `your ${lost}` : "your loss", to = /\b(?:her|the) husband\b/.test(all) && !/\blost her husband\b/.test(all) ? ["him", "he", "his"] : /\b(?:his|the) wife\b/.test(all) && !/\blost his wife\b/.test(all) ? ["her", "she", "her"] : ["them", "they", "their"];
  if (WORDS.test(said)) return `Short and true is best: "I'm so sorry about ${sorry}." If you remember one small thing, say it: "Your flowers were always the prettiest on the street." People hold on to those.\n\nYou don't have to find a reason for it, and nobody needs you to. Then stop, and let ${to[0]} talk if ${to[1]} want${to[1] === "they" ? "" : "s"} to.`;
  if (!BRING.test(said) || before(lines, BRING)) return null;
  if (/\b(?:flowers?|card|plant)\b/.test(said)) return `Yes, that's always right, and a few words in your own hand matter more than what it costs. "I'm so sorry about ${sorry}. I'm thinking of you." That's enough.\n\nSome families ask for a donation instead of flowers, so look at the notice first. And a meal at the door in the second or third week helps more than people think. By then the others have stopped coming.`;
  return `${/\bwhat\b/.test(said) ? "More than you think, and it's simple." : "Yes, I would."}${lines.some(one => /\bknow\b/.test(one)) ? ` You don't have to have known ${/\bhusband\b/.test(said) ? "her" : /\bwife\b/.test(said) ? "him" : "them"} well for that.` : ""}\n\nFood is the kindest thing, because nobody cooks in that week: soup, a casserole, bread and fruit. In a dish you don't need back, with a note on it, what it is and how to warm it up.\n\nAt the door, two sentences are enough: "I'm so sorry about ${sorry}. ${/neighb/.test(line) ? "I live right over there, and I" : "I"} brought you dinner." Don't go in unless ${to[1]} ask${to[1] === "they" ? "" : "s"} you.\n\nAnd come back in three weeks, when everybody else has stopped.`;
}

// Losing weight, and the evenings.
const WEIGHT = /\b(?:los(?:e|ing) (?:some |a little |\d+ )?(?:weight|pounds|lbs)|diet(?:ing)?|slim down)\b/, NIGHT = /\b(?:eat|eating|snack\w*|binge\w*|graz\w*)\b.{0,24}\b(?:at night|late|evenings?|before bed|after dinner)\b|\bnight(?:time)? (?:snack\w*|eating)\b/, SICKLY = /\b(?:anore\w*|bulimi\w*|throw(?:ing)? up|purg\w*|pregnant|starv\w*|hate my body|disgust\w*|son|daughter|dog|cat|insulin|diabet\w*)\b/;
function nights(said, lines) {
  if (!NIGHT.test(said) || lines.some(line => SICKLY.test(line)) || /\b(?:should i|is it (?:bad|ok)|can i)\b/.test(said)) return null;
  if (!lines.some(line => WEIGHT.test(line)) && !/\b(?:stop|quit|how|help|cant|keep)\b/.test(said) || before(lines, NIGHT)) return null;
  return `That's something you can work with, and it's seldom weak will. Most people who eat at night simply didn't eat enough during the day.\n- **Eat properly until dinner**, breakfast too, with something that fills you: eggs, yogurt, beans, chicken.\n- **Plan the snack** instead of forbidding it. One small bowl, at the table, not out of the bag.\n- **When it pulls at you, wait 15 minutes** and do something with your hands. It mostly passes.\n- **Eat in one place and watch TV in another.** Half of it is habit.\n- **Go to bed a little earlier.** Too little sleep makes you hungry.\n\nTake only the first one this week. What do you usually eat before three in the afternoon?`;
}

// "Can you help me plan my week", "I work 9 to 5", "I want to work out 3 times and see my mom".
const WEEK = /\bplan(?:ning)? (?:out )?(?:my|this|the|next) (?:\w+ )?week\b/, HOURS = /\bi work\b.{0,20}?\b(\d{1,2}) ?(?:am)? ?(?:to|until|till|-) ?(\d{1,2})\b/, TIMES = /\b(?:work ?out|exercise|go to the gym|hit the gym|gym|run|go running|jog|swim|lift|train|yoga)\b(?: \w+)?? ?\b(\d|once|twice|two|three|four|five)(?: times| x|x| days)\b|\b(?:work ?out|exercise|go to the gym|gym|run|jog|swim|lift|train|yoga) (once|twice)\b|\b(\d|two|three|four|five) (?:workouts|runs)\b/;
const COUNT = { once: 1, twice: 2, two: 2, three: 3, four: 4, five: 5 }, SEE = /\b(?:see|visit|call on|have dinner with|spend time with) (my (?:\w+ )?(?:mom|mum|mother|dad|father|parents|grandma|grandpa|grandmother|grandfather|sister|brother|friends?|son|daughter|kids))\b/;
const DONE = { run: "Run", "go running": "Run", jog: "Run", swim: "Swim", yoga: "Yoga", lift: "Lift" };
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], NO_DAY = /\b(?:cant|cannot|dont|not|no|never|except|busy|out)\b/;
/** The days for it: as far apart as they go, Saturday among them, Sunday and the days somebody can't left out. */
function spread(n, off) {
  const free = DAYS.slice(0, 6).filter(day => !off.includes(day)), sets = free.reduce((all, day) => [...all, ...all.map(set => [...set, day])], [[]]).filter(set => set.length === n);
  const gap = set => set.length < 2 ? 2 : Math.min(...set.slice(1).map((day, at) => DAYS.indexOf(day) - DAYS.indexOf(set[at])), DAYS.indexOf(set[0]) + 7 - DAYS.indexOf(set.at(-1)));
  return sets.sort((a, b) => gap(b) - gap(a) || b.includes("Saturday") - a.includes("Saturday"))[0];
}
function week(said, lines) {
  const at = lines.findLastIndex(line => WEEK.test(line)); if (at < 0 || lines.some(line => /\b(?:nights?|night shift|graveyard)\b/.test(line))) return null;
  const since = lines.slice(at), wish = since.findLast(line => TIMES.test(line));
  if (!wish && since.length === 2 && HOURS.test(said) && said.length < 50) return "Got it. And what do you want to fit in around that?";
  if (!wish) return since.length === 1 && /^(?:(?:hey|hi|athena|ok|please) )*(?:(?:can|could|will) you )?(?:please )?(?:help me )?plan(?:ning)? (?:out )?(?:my|this|the|next) (?:\w+ )?week(?: (?:please|for me))?$/.test(said) ? "Gladly. Tell me two things: what's already fixed, like your work hours, and what you'd like to fit in, like the gym three times or seeing your mom. Then I'll lay it out for you." : null;
  if (/\b(?:habits?|remind\w*|calendar|timer)\b/.test(said)) return null;
  const off = [...new Set(since.flatMap(line => NO_DAY.test(line) ? DAYS.filter(day => line.includes(day.toLowerCase())) : []))];
  if (wish !== said && !(NO_DAY.test(said) && said.length < 60 && DAYS.some(day => said.includes(day.toLowerCase())))) return null;
  const times = TIMES.exec(wish), see = since.map(line => SEE.exec(line)).findLast(Boolean), work = since.map(line => HOURS.exec(line)).findLast(Boolean), count = times[1] ?? times[2] ?? times[3], n = Number(COUNT[count] ?? count);
  const days = n >= 1 && n <= 5 && spread(n, off); if (!days) return null;
  const what = DONE[/\b(?:go running|run|jog|swim|yoga|lift)\b/.exec(wish)?.[0]] ?? "Workout", end = work ? (+work[2] % 12) || 12 : 0, early = work && (+work[2] <= 7 || +work[2] >= 13 && +work[2] <= 19), hour = early ? `, ${(end % 12) + 1} to ${(end % 12) + 2}` : "";
  const visit = see ? `See ${see[1].replace(/^my /, "your ")}, lunch or coffee` : "", meet = off.includes("Sunday") ? "Saturday" : "Sunday";
  const line = day => { const weekend = /^S/.test(day), mine = days.includes(day) ? [weekend ? `${what} in the morning` : `${what}${hour || " after work"}`] : [];
    if (visit && day === meet) mine.push(visit);
    return `| ${day} | ${mine.join(". ") || (off.includes(day) ? "Nothing extra" : day === "Friday" ? "Free evening" : day === "Sunday" ? "Nothing, on purpose" : weekend ? "Errands, then free" : "Free, or the day to catch up if you miss one")} |`; };
  return `${wish === said ? "Here's a week that should hold:" : `No problem. Without ${off.map(day => `${day}s`).join(" and ")}:`}\n\n| Day | ${work ? `Around work, ${work[1]} to ${work[2]}` : "Plan"} |\n| --- | --- |\n${DAYS.map(line).join("\n")}\n\n${wish !== said ? "Does that fit better?" : `${n > 1 && n < 4 ? "There's a day of rest in between, and a gap to move one into when a day goes wrong. " : ""}Put the bag by the door the night before, that's half of it.\n\nWhat else has to fit in, and is there a day that never works for you?`}`;
}

// A car that only clicks, and a clock that runs.
const DEAD = /\b(?:car|truck|van)\b.{0,20}\b(?:wont|doesnt|not|cant) (?:\w+ )?start\w*\b/, CLICK = /\bclick\w*\b/, SOON = /\b(?:work|job|school|airport|appointment|interview|shift|doctor)\b.{0,24}\bin (?:an?|half an|\d+|one|two) (?:hours?|minutes?|mins?)\b|\b(?:have to|need to|got to|gotta|supposed to) be (?:at|in) (?:\w+ )?(?:work|school|there|interview|airport|office)\b|\b(?:late|going to be late) for (?:work|school)\b/;
function carNow(said, lines, us) {
  if (!SOON.test(said) || said.length > 90 || !/^(?:(?:and|but|ugh|now|well|omg) )*(?:i|im|ill|my|were|we)\b/.test(said) || !lines.some(line => DEAD.test(line))) return null;
  const click = lines.some(line => CLICK.test(line)), work = /\b(?:work|job|shift|office)\b/.test(said);
  return `Then do two things at once.\n1. **Get yourself there first.** ${work ? "Text work now: \"My car won't start. I'm on it, and I may be a little late.\" Then ask" : "Ask"} a neighbor, a coworker or a ride app.\n2. **${click ? "Clicking is nearly always the battery." : "Try the battery."}** If a neighbor has cables and ten minutes, a jump start gets you going. Ask *how do I jump start a car* and I'll take you through it in the right order.\n\nIf it starts, don't turn it off on the way, and have the battery tested today.${us ? " Many car parts stores do that for free." : ""} If it doesn't start with cables, leave it for tonight.`;
}

// "I forgot my mom's birthday", "it was yesterday", "what do I do now": the day has gone, the call has not.
const FORGOT = /\b(?:forgot|forgotten|missed)\b.{0,16}\b(moms|dads|mothers|fathers|wifes|husbands|sisters|brothers|sons|daughters|girlfriends|boyfriends|friends|grandmas|grandpas)\b.{0,10}\b(?:birthday|bday)\b/, PAST = /\b(?:it was|that was) (?:yesterday|two days ago|last (?:week|\w+day)|on \w+day|a few days ago|\d+ days ago)\b/;
function forgotten(said, lines) {
  const at = lines.findLastIndex(line => FORGOT.test(line)); if (at < 0 || at === lines.length - 1) return null;
  const whose = FORGOT.exec(lines[at])[1].replace(/s$/, ""), she = /^(?:mom|mother|wife|sister|daughter|girlfriend|grandma)$/.test(whose), he = /^(?:dad|father|husband|brother|son|boyfriend|grandpa)$/.test(whose), o = she ? "her" : he ? "him" : "them", s = she ? "she" : he ? "he" : "they", home = /^(?:wife|husband)$/.test(whose);
  if (PAST.test(said)) return `Then today is the day. Late is a small thing. ${home ? "Saying nothing" : "A call that never comes"} is a big one.\n\n${home ? `Tell ${o} face to face, before ${s} has to bring it up.` : `Call ${o} now, don't text.`} "${/^(?:mom|dad)$/.test(whose) ? `${whose === "mom" ? "Mom" : "Dad"}, I` : "I"} missed your birthday, and I'm so sorry. ${/yesterday/.test(said) ? "Happy birthday, a day late" : "Happy belated birthday"}. When can I take you out?"`;
  if (/^(?:so |ok |and )*(?:what (?:do|should|can) i do(?: now| about it)?|what now|how (?:do|can) i (?:fix (?:it|this)|make (?:it|this) (?:up|right)(?: to (?:her|him|them))?))$/.test(said)) return `${home ? "Say it" : "Pick up the phone"}, before you plan anything else. Five honest minutes do more than flowers.\n\nThen one thing with a date on it: dinner this weekend, just the two of you, and you pay and you drive. ${s === "they" ? "They'll" : she ? "She'll" : "He'll"} remember that longer than a party.\n\nWant me to remind you next year, a week ahead? Tell me the day.`;
  return null;
}

// "My husband snores so loud", "he says he doesn't".
const SNORES = /\bsnor(?:e|es|ing)\b/, DENIES = /^(?:but |and |well )*(he|she|they) (?:(?:says?|said|swears?|claims?|insists?|thinks?) (?:that )?(?:he|she|they) (?:doesnt|dont|does not|didnt)|(?:doesnt|dont|wont) believe (?:me|it|that)|(?:denies|deny) it)\b/;
function snorer(said, lines) {
  const who = DENIES.exec(said)?.[1]; if (!who || !lines.slice(0, -1).some(line => SNORES.test(line) && !/\bdog\b/.test(line))) return null;
  const [s, o] = who === "he" ? ["he", "him"] : who === "she" ? ["she", "her"] : ["they", "them"], be = s === "they" ? "they're" : `${s}'s`;
  return `Of course ${s} ${s === "they" ? "do" : "does"}, ${be} asleep for it. Record a minute on your phone tonight and play it at breakfast, with a smile.\n\nListen to it yourself first. If it goes quiet and then ${s} gasp${s === "they" ? "" : "s"} for air, that's no joke anymore, and the recording is just what a doctor wants to hear.\n\nUntil then: earplugs, and you go to bed first. Somebody in this house should sleep.`;
}

/** An answer for a turn in somebody's life, or null. `earlier`: the owner's lines before, oldest first. */
export function lifeTurns(text, earlier = [], { tag = "" } = {}) {
  const said = plain(text); if (!said || said.length > 160) return null;
  const lines = [...earlier.slice(-5).map(plain), said], us = /-US\b/i.test(tag);
  return stepchild(said, lines) ?? school(said, lines, us) ?? oldPet(said, lines) ?? theirLoss(said, lines) ?? nights(said, lines) ?? week(said, lines) ?? carNow(said, lines, us) ?? snorer(said, lines) ?? forgotten(said, lines);
}
