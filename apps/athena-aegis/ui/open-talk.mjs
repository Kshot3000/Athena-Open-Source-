/**
 * OPEN-TALK-1: hard sentences that have to be said to somebody, and a few first times.
 *
 * Read 2026-12-31. A mini stroke: heart.org (report of January 2023: up to 18 in 100 have a stroke within three
 * months, half of those within two days). Nightmares: mayoclinic.org. A first period: kidshealth.org. Vitamin B12:
 * ods.od.nih.gov. "I want to go vegan", "where do I start" had got scrambled eggs in butter.
 */
import { kept as keptForm } from "./kept-pattern.mjs";
import { near } from "./life-turns.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const before = (lines, asks) => lines.slice(0, -1).some(line => asks.test(line));
const START = "^(?:(?:so|but|and|ok|okay|then|well|now|ugh|oh|please) )*";
const whole = (...ways) => keptForm(`${START}(?:${ways.join("|")})$`);
const WHAT = "what (?:do|should|can) (?:i|we) (?:even )?do(?: (?:now|about (?:it|this|that|him|her|them)))?|what now|any (?:advice|tips|ideas|suggestions)|i dont know what to do|help(?: me)?";
const SAY = "(?:how|what) (?:do|should|can) i (?:even )?(?:say|tell|put|word)(?: (?:it|this|that|him|her|them))?(?: to (?:him|her|them))?(?: without .{2,30})?|should i (?:say (?:something|anything)|tell (?:him|her|them)|bring it up|let it go)";
const HE = ["he", "him", "his"], SHE = ["she", "her", "her"], THEY = ["they", "them", "their"];
const GIRLS = /^(?:wife|girlfriend|daughter|granddaughter|mom|mother|sister|niece|grandma|grandmother|aunt)$/, BOYS = /^(?:husband|boyfriend|son|grandson|dad|father|brother|nephew|grandpa|grandfather|uncle)$/;
const words = (who, lines) => GIRLS.test(who) ? SHE : BOYS.test(who) ? HE : lines.some(line => /\b(?:he|hes|him)\b/.test(line)) ? HE : lines.some(line => /\b(?:she|shes|her)\b/.test(line)) ? SHE : THEY;
const v = (s, many = "", one = "s") => s === "they" ? many : one, up = word => word[0].toUpperCase() + word.slice(1);

// A mini stroke that is over. Also when it is only told, without a question.
const TIA = /\b(?:mini ?strokes?|tia)\b/, TIA_ASKS = whole("(?:should|does) (?:he|she|i) (?:need to )?(?:see|go to|call) (?:a|the|his|her|my) (?:doctor|hospital|er)", "(?:is|was) (?:it|that) (?:serious|dangerous|bad)", "should i (?:be )?worr(?:y|ied)", "can it wait(?: until \\w+)?", WHAT);
function tia(said, lines) {
  const told = TIA.test(said) && /\b(?:had|having|just|think)\b/.test(said) && !/\b(?:years? ago|last year|months? ago|what is|whats)\b/.test(said), line = lines.findLast(one => TIA.test(one));
  if (!told && !(line && TIA_ASKS.test(said) && !before(lines, TIA_ASKS))) return null;
  const self = /\bi (?:just |think i )?(?:had|have)\b/.test(line ?? said), [s] = self ? ["you"] : words(/\bmy (\w+)\b/.exec(line ?? said)?.[1] ?? "", lines), feel = self ? "you feel" : `${s} feel${v(s)}`;
  const own = self ? "your" : "the", risk = "When a big one follows a mini stroke, it is often within two days, and quick treatment prevents most of those";
  // Said already when it was told: then only the answer.
  if (!told && lines.slice(0, -1).some(one => TIA.test(one) && /\b(?:had|having|just|think)\b/.test(one))) return `Yes, today, also if ${feel} fine. That's exactly the trap with it. ${risk}. So go to an emergency room now if nobody there has looked at it yet.\n\n${self ? "Somebody else should drive." : `${up(s)} say${v(s)} no? Then tell ${words(/\bmy (\w+)\b/.exec(line)?.[1] ?? "", lines)[1]}: "Do it for me. If it's nothing, I'll buy the coffee."`} And call 911 the moment a face hangs, an arm goes weak or the words come out wrong.`;
  return `I'm sorry, that's a scare. Did a hospital look at it? If not: **go to an emergency room now, also if ${feel} completely fine again,** and call 911 if anything of it comes back. ${risk}.\n\n- Say at the door: "signs of a stroke, and they went away again", and when it was.\n- Take along ${own} medicines, or a photo of the boxes. No aspirin on your own.\n- ${self ? "Don't drive yourself, and don't stay alone" : `${up(s)} shouldn't drive, and shouldn't be alone until then`}.\n\nAlready checked there? Then an appointment within a few days comes next. How long ago was it?`;
}

// The first period, and a father who has never talked about it.
const PERIOD = /\bmy (?:\w+ )?(daughter|granddaughter|niece|girl|\d+ year old) (?:just |has |finally )*(?:got|started|has|getting|had) (?:her )?(?:first |very first )?period\b/, TALK = whole(WHAT, SAY, "what does she need", "how do i (?:help|talk to) her(?: about (?:it|this))?");
function firstPeriod(said, lines) {
  if (!TALK.test(said) || before(lines, TALK) || !near(lines, PERIOD, /\b(?:dad|father|mom|single|her|embarrassed|awkward|\d+)\b/)) return null;
  const dad = lines.some(line => /\b(?:dad|father|uncle|grandpa)\b/.test(line)), line = lines.findLast(one => PERIOD.test(one)), who = /\bniece\b/.test(line) ? "niece" : "daughter";
  return `Short, calm, and as normal as a loose tooth: "That's your period. It means your body is doing exactly what it should. Nothing is wrong, and you can ask me anything."\n\n**Then the practical part, tonight:**\n- **Pads,** the thin ones for day and longer ones for night. Show ${who === "daughter" ? "her" : "her"} the package: sticky side to the underwear, a new one every three to four hours, wrapped and in the trash, never in the toilet.\n- **A little bag for school:** two pads, clean underwear, a zip bag.\n- **Cramps?** A warm water bottle, and a pain reliever for her weight and age.\n- It mostly lasts about five days, and for the first two years it may come whenever it likes.\n\n${dad ? "You don't have to be a woman for this. But ask her: \"Would you like to talk to somebody who has it too?\" An aunt, a grandmother, a friend's mother. " : ""}Don't make a party of it and don't tell the family, unless she wants that.\n\nA doctor if a pad is full in less than two hours, or the pain keeps her home.\n\nHow did she take it?`;
}

// Firing somebody.
const FIRE = /\bi (?:have to|need to|must|gotta|am going to|got to) (?:fire|let go(?: of)?|lay off|terminate) (?:someone|somebody|an? \w+|one of my \w+|my \w+|him|her|them)\b/;
function firing(said, lines) {
  const ask = whole(WHAT, SAY, "how do i (?:do (?:it|that)|fire (?:him|her|them|someone))"); if (!ask.test(said) || before(lines, ask) || !near(lines, FIRE, /\b(?:never|first time|friend|nervous|hate|feel bad|awful|sick)\b/)) return null;
  const laid = lines.some(line => /\blay off|laid off|budget|money|closing\b/.test(line));
  return `In the first minute, and without a detour. Small talk before it is the cruelest part.\n\n"Thank you for coming in. I have bad news. We're ${laid ? "cutting your position" : "ending your employment"}, and today is your last day. The decision is final."\n\nThen be quiet. Let it land.\n- **${laid ? "Say that it isn't about the work" : "One reason, one sentence"}.** ${laid ? "And only if that's true." : "\"We talked about it in March and in May, and it didn't change.\""} No list, no debate, no "I know how you feel".\n- **Have it ready on paper:** last pay, unused vacation, health insurance, what happens with keys and laptop. Ask HR or whoever does your payroll before you go in.\n- **A private room, early in the day and not on a Friday evening,** and one other person with you.\n- **Leave dignity:** let them choose how to say goodbye and when to get their things.\n- ${lines.some(line => /\bfriend\b/.test(line)) ? "**It's a friend?** Say that too, at the end: \"This is hard for me. I'm calling you next week, not as your boss.\" And do it." : "**Afterwards tell the team,** in two sentences, and nothing about why."}\n\nIt should take ten minutes. That you didn't sleep well over it speaks for you.\n\nIs it about the work, or about money?`;
}

// The coworker nobody tells.
const SMELLS = /\bmy (coworker|colleague|employee|roommate|friend|boss|student|husband|boyfriend|wife|girlfriend|teenager|son) (?:\w+ )?(?:smells?|stinks|has (?:bad |really bad |terrible )?(?:b\.?o|body odor|breath|bad breath))\b/;
function smell(said, lines) {
  // "Should I tell him", and then only "how".
  if (/^(?:ok |okay |but |and |yeah |so )*how(?: (?:do|should|can) i (?:do|say|tell|put) (?:it|that|him|her|them)(?: that)?)?$/.test(said) && near(lines, SMELLS, /\b(?:tell|say|should|how)\b/) && lines.slice(0, -1).some(line => /\bshould i (?:say|tell)\b|\bwhat (?:do|should) i (?:do|say)\b/.test(line))) {
    const [, them] = words(SMELLS.exec(lines.findLast(one => SMELLS.test(one)))[1], lines);
    return `Out loud, in under a minute, when you two are alone and the day is nearly over. Not in a text, it reads colder than you mean it.\n\n1. **Ask first:** "Can I tell you something a bit awkward?"\n2. **Say it once:** "I've noticed a smell lately, and I thought you might not know. I'd want somebody to tell me."\n3. **And away from it:** "That's it. Coffee?"\n\nThe first sentence is the hard one. After that it goes by itself, and most people say thank you, if not right then, then later. If you can't do it, ask your boss or HR to tell ${them}.`.replace(/ If you can't do it, ask your boss or HR to tell (?:him|her|them)\.$/, tail => /coworker|colleague|employee/.test(lines.join(" ")) ? tail : "");
  }
  const ask = whole(WHAT, SAY, "should i (?:say something|tell (?:him|her|them))(?: to (?:him|her|them))?"); if (!ask.test(said) || before(lines, ask) || !near(lines, SMELLS, /\b(?:everyone|everybody|talks?|nobody|nice|bad)\b/)) return null;
  const who = SMELLS.exec(lines.findLast(one => SMELLS.test(one)))[1], [s, o] = words(who, lines);
  return `Yes, one person, alone, and today rather than next month. Everybody talks about it, and the only one who doesn't know is the one it concerns.\n\n"Can I tell you something a bit awkward? I'd want somebody to tell me. I've noticed a smell ${/breath/.test(lines.join(" ")) ? "of breath" : "of sweat"} the last while, and I thought you might not notice it yourself."\n- **Only you.** Never "we all think". That's what hurts most.\n- **Then let it go:** "That's it. Coffee?" Don't stay for explanations.\n- **At the end of the day,** so nobody has to sit through the rest of it.\n- It can be a medicine, an illness, a broken washing machine or a hard time at home. So no advice about showers unless ${s} ask${v(s)}.\n\n${/coworker|colleague|employee|boss/.test(who) ? `You don't know ${o} well? Then it's a job for the boss or HR, in the same kind words. ` : ""}No deodorant on the desk, no note without a name. That's the unkind way, even if it's meant well.\n\nHow well do you know ${o === "them" ? "each other" : o}?`;
}

// The wedding that is too expensive.
const TOO_DEAR = /\b(?:cant|cannot|dont have the money to|can not) (?:really )?afford (?:to (?:go|travel|fly|be|attend)|the (?:trip|flight|flights|travel|hotel|dress|gift)|it)\b/, FEAST = /\bmy (\w+(?: \w+)?)(?:s| is|'s)? (?:\w+ )?(?:getting married|wedding|bachelorette|birthday|graduation)\b|\b(?:wedding|bachelorette|destination)\b/;
function tooDear(said, lines) {
  const ask = whole(WHAT, SAY, "how do i (?:tell|say no to) (?:him|her|them)"); if (!ask.test(said) || before(lines, ask) || !lines.some(line => FEAST.test(line)) || !near(lines, TOO_DEAR, /\b(?:hurt|mad|angry|upset|sad|family|sister|brother)\b/)) return null;
  const who = lines.map(line => /\bmy (sister|brother|friend|best friend|cousin|daughter|son|niece|nephew)\b/.exec(line)?.[1]).find(Boolean) ?? "", [s, o] = words(who, lines);
  return `Early, by phone, and with the money said out loud. What hurts is not "I can't", it's a vague excuse that sounds like "I don't want to".\n\n"I want to be there more than anything, and I've gone through the numbers three times. I can't pay for the trip. I'm telling you now because I didn't want you to hear it late. I'm so sad about it."\n\n**Then something that's real:**\n- "Can I be there by video for the vows? I'll dress up."\n- "I'd love to do the planning calls, the speech or the playlist. Give me a job."\n- "When you're back, I'm cooking for the two of you, and I want to see every picture."\n\n**Before you say no, look once:** only one night instead of three, a shared room, a bus or a night flight, points from somebody in the family. And if ${s} offer${v(s)} to help with the cost, you may say yes. No loan for it, though.\n\n${up(s)} may be hurt the first evening. Let ${o} be, and call again two days later.\n\nWhat would the trip cost? Maybe we find a cheaper way first.`;
}

// The card that was lent.
const LENT = /\bi (?:lent|gave|loaned|let) my (?:\w+ )?(brother|sister|son|daughter|friend|mom|dad|cousin|boyfriend|girlfriend|ex|roommate|nephew|niece|husband|wife)\b.{0,16}\b(?:use )?my (?:credit |debit |bank )?card\b(?! (?:number|collection|game|deck|for the library))/;
function lentCard(said, lines) {
  const ask = whole(WHAT, SAY, "can i (?:dispute|get (?:it|my money) back|report)(?: (?:it|that|him|her|them))?", "do i have to pay(?: (?:it|for it|for that))?", "am i (?:responsible|liable)(?: for (?:it|that))?"); if (!ask.test(said) || before(lines, ask) || !near(lines, LENT, /\b(?:\d{2,}|dollars|charged|spent|on it|maxed)\b/)) return null;
  const who = LENT.exec(lines.findLast(one => LENT.test(one)))[1], [s, o] = words(who, lines), sum = /\$? ?(\d{2,}(?:,\d{3})?)\b/.exec(lines.join(" "))?.[1];
  return `First stop it, then talk.\n1. **Lock the card now,** in the app of your bank. That takes a minute and can be undone. Then ask for a new number, because ${s} know${v(s)} this one. Look where it's saved too: shops, rides, streaming.\n2. **Write down what's ${o === "them" ? "theirs" : o === "her" ? "hers" : "his"},** line by line, with dates.\n3. **The bank will want it from you.** You gave the card away yourself, and then the charges mostly count as allowed, also when it was more than you agreed. Don't report it as stolen if it wasn't: that's a false report. Ask the bank what they can do, and tell it as it was.\n4. **Pay at least the minimum on time,** or it also costs you your credit.\n\n**To ${o}, in writing:** "There's ${sum ? `$${sum}` : "a lot"} on my card from you. I need it back. Can you send me ${sum && Number(sum.replace(",", "")) >= 200 ? `$${Math.ceil(Number(sum.replace(",", "")) / 6 / 10) * 10} every month from the 1st` : "a fixed part every month"}, or how do you want to do it?" A yes in a text is worth more than a promise at the table.\n\nWas ${s === "they" ? "the card" : s} allowed to use it for one thing, or for anything?`;
}

// The same nightmare every night.
const MARE = /\b(?:same|recurring|keep having|every night|keep getting)\b.{0,20}\b(?:nightmares?|bad dreams?)\b|\bnightmares? (?:every night|all the time|again)\b/, DREAM_ASKS = whole("what does (?:it|that|this) mean", "why(?: (?:do|does) (?:i|it|this)(?: \\w+){0,4})?", "how (?:do|can) i (?:stop|make) (?:it|them)(?: stop)?", WHAT);
function nightmare(said, lines) {
  const mine = MARE.test(said) && /^(?:i|ive|im|why do i)\b/.test(said); if (!mine && !(DREAM_ASKS.test(said) && !before(lines, DREAM_ASKS) && near(lines, MARE, /\b(?:wake|sweat\w*|scared|dream|sleep|falling|chased|die[sd]?)\b/)) || lines.some(line => /\bmy (?:son|daughter|kid|toddler|child)\b/.test(line))) return null;
  if (mine && lines.length < 2) return null;
  return `Most likely no secret message. A dream that comes back is usually the head trying to finish something: stress, a fear, something that happened. The feeling in it says more than the pictures. What do you feel just before you wake up?\n\n**What really helps, and it has been tested:**\n1. By day, write the dream down.\n2. **Change it,** wherever you like: a door opens, somebody comes, you turn around and it's only a cat. It may be silly.\n3. Go through the new version in your mind for ten minutes every day, best before bed. Many have it less often after two or three weeks.\n\nAlongside: the same bedtime, a cool room, nothing heavy or alcohol late, and no bad news in bed.\n\n**See a doctor** if it robs you of sleep for weeks, if it began with a new medicine, or if it goes back to something that really happened. That can be treated well. And if you often wake up soaked without any dream, have a fever or are losing weight, mention that too.\n\nDo you want to tell me the dream? Then we'll find a new ending.`;
}

// Two little ones and the house.
const CHAOS = /\b(?:my |the |our )?(?:house|home|place|apartment) (?:is|feels like|looks like|always looks like) (?:\w+ )?(?:a )?(?:\w+ )?(?:mess|disaster|chaos|dirty|messy|pigsty|dump)\b/, KIDS = /\b(?:kids?|toddlers?|baby|children|twins)\b/;
function messy(said, lines) {
  const ask = whole(WHAT, "how (?:do|can) i (?:keep up|stay on top of it|keep it clean|manage(?: it)?)", "where do i (?:even )?start"); if (!ask.test(said) || before(lines, ask) || !lines.some(line => KIDS.test(line)) || !near(lines, CHAOS, KIDS)) return null;
  return `With two little ones you don't keep up, you choose. Cleaning while they're awake is brushing teeth while eating cookies. So do less, and always the same:\n\n**Every day, three things and no more:**\n- Dishes, so the kitchen is usable in the morning.\n- One load of laundry, from washer to drawer.\n- **Ten minutes before bed,** with a timer and music: everybody, one basket, everything off the floor. A two-year-old can throw blocks in a box.\n\n**What makes it less work:**\n- Put half the toys in a box in the closet, and swap them every month. Half the toys, half the mess, and they play better.\n- A basket in every room, no sorting.\n- One room that's for you, and there are no toys there after eight.\n\n**Once a week** bathroom and floors, twenty minutes each, and not by you alone if there's another grown-up in the house.\n\nThe rest may wait until they're in school. Nobody will remember the crumbs.\n\nWhat bothers you most when you come in the door? Start with only that, tonight.`;
}

// Is he cheating?
const CHEAT = /\bi think my (boyfriend|girlfriend|husband|wife|partner|fianc[eé]e?) (?:is|might be|may be|has been|was) (?:cheating|having an affair|seeing (?:someone|somebody))\b|\bmy (boyfriend|girlfriend|husband|wife|partner) (?:hides|is hiding) (?:his|her|their) phone\b/;
// "He hides his phone": "a very common sign of cheating", said the phone's model. Nobody can know that from here.
const SIGN = /^(?:and |because |cause )?(?:he|she|they) (?:(?:always |keeps? |is |are |has been |started |now )?(?:hid(?:es?|ing)|guard(?:s|ing)|lock(?:s|ed|ing)|tak(?:es?|ing)) (?:his|her|their) phone\b.{0,30}|(?:always |is always |keeps? )?(?:com(?:es?|ing)|gets?|getting|been) home (?:really |so |very )?late\b.{0,20}|(?:always |is always |keeps? )?text(?:s|ing) (?:someone|somebody|another \w+)\b.{0,20})$/;
function cheatSign(said, lines) {
  if (!SIGN.test(said) || !lines.slice(-2).some(line => CHEAT.test(line)) || before(lines, SIGN)) return null;
  return `That would make me uneasy too. By itself it proves nothing, though: people also do that over a surprise, over debts, or over something they're embarrassed about.\n\nIs it only that, or has something changed between the two of you as well?`;
}
function cheating(said, lines) {
  const ask = whole(WHAT, SAY, "should i (?:look (?:at|through|in)|check|go through) (?:his|her|their) phone", "how (?:do|can) i find out"); if (!ask.test(said) || before(lines, ask) || !near(lines, CHEAT, /\b(?:phone|hides?|late|texts?|someone|lies|lying)\b/) || lines.some(line => /\b(?:hits?|afraid of (?:him|her)|scared of (?:him|her))\b/.test(line))) return null;
  const m = CHEAT.exec(lines.findLast(one => CHEAT.test(one))), [s, o, h] = words(m[1] ?? m[2], lines), phone = lines.some(line => /\bphone\b/.test(line));
  const told = lines.some(line => SIGN.test(line) && lines.some(one => CHEAT.test(one)));
  return `${told ? "Then ask. An answer, even a bad one, is easier to live with than guessing." : `That's an awful feeling, and I can't tell you whether it's true. ${phone ? "A hidden phone can be an affair, and it can also be a surprise, debts, or something embarrassing. But something is being kept from you, and that you may ask about." : "But something has changed, and that you may ask about."}`}\n\n**Ask, don't search.** ${/look|check|through|find out/.test(said) ? `If you go through the phone secretly, then the talk is about what you did. ` : ""}Choose an evening when nobody has to leave:\n\n"${phone ? `I've noticed that you turn your phone away when I come in.` : "I've noticed that something is different between us."} It scares me. Is there somebody else?"\n\nThen stop talking, and wait. Look at how ${s} answer${v(s)}, not only at what ${s} say${v(s)}: ${s === "they" ? "do they" : `does ${s}`} ask how you feel, or ${v(s, "are they", `is ${s}`)} only angry that you asked?\n\n**Before that, for yourself:**\n- What did you see, and what do you only fear? Two lists.\n- Tell one friend who can keep it, not the whole family. You may stay together.\n- What would you need to trust ${o} again? And what would be the end for you?\n\nYou don't have to decide anything tonight.${told || !phone ? "" : " Is there more than the phone?"}`;
}

// Blonde from dark brown, in the bathroom.
const DYE = /\b(?:dye(?:ing)?|dying|color(?:ing)?|bleach(?:ing)?|lighten(?:ing)?) my (?:own )?hair\b/, BLONDE = /\b(?:blonde?|platinum|silver|lighter)\b/, DYE_ASKS = whole("is (?:that|it|this) (?:a )?(?:bad|good|dumb|stupid|terrible)(?: idea)?", "should i(?: do it)?", "can i do (?:it|that)(?: myself)?", "how do i do (?:it|that)", WHAT);
function dye(said, lines) {
  if (!DYE_ASKS.test(said) || before(lines, DYE_ASKS) || !lines.some(line => BLONDE.test(line)) || !near(lines, DYE, /\b(?:brown|black|dark|blonde?|want)\b/)) return null;
  return `From dark brown to blonde in one evening: yes, a bad one. Box blonde on dark hair mostly ends orange, and a second round right after it breaks the hair. It takes bleach, in two or three steps with a week or two between, and the first time that's worth a salon.\n\n**What works well at home:** two or three shades lighter, or a few strands at the front. Then you know in a small place whether you like it.\n\n**Doing it anyway? Not without this:**\n1. Two days before: a dab behind the ear. Itching, redness, swelling: don't use it.\n2. One hidden strand first, and look at it dry.\n3. Unwashed hair, gloves, a window open. Roots last, they go faster from the warmth of the head.\n4. Never longer than the box says, and never on sore skin. Burning means rinse now.\n5. Purple shampoo against the yellow, and a good conditioner.\n\nCheaper than you think: a hairdressing school, or only highlights at a salon.\n\nNever dyed before, or is there old color in it? With old color it gets blotchy.`;
}

// Vegan, from nothing.
const VEGAN = /\b(?:want to|trying to|going to|gonna|thinking (?:about|of)|decided to) (?:go(?:ing)?|be(?:come|coming)?|turn(?:ing)?|eat(?:ing)?|try(?:ing)?) (?:a )?(vegan|vegetarian)\b/, BEGIN = whole("where do i (?:even )?(?:start|begin)", "how do i (?:start|begin|do it)", "what (?:do|can|should) i (?:eat|cook|make|buy)", WHAT);
function vegan(said, lines) {
  const line = lines.findLast(one => VEGAN.test(one)); if (!line || !BEGIN.test(said) || before(lines, BEGIN) || !near(lines, VEGAN, /\b(?:cook|meat|know|cheese|family|how)\b/)) return null;
  const strict = VEGAN.exec(line)[1] === "vegan";
  return `Not with new recipes, but with what you already cook. Three dinners this week, and everything else stays:\n- **Chili** with two cans of beans instead of the beef. Nobody misses it.\n- **Pasta** with tomato sauce and a cup of red lentils cooked in it. They fall apart like ground meat.\n- **Curry** with chickpeas, frozen vegetables and coconut milk, over rice. Twenty minutes, one pan.\n\n**For the shelf:** canned beans and chickpeas, red lentils, peanut butter, oats, nuts, soy sauce, ${strict ? "oat or soy milk, tofu" : "eggs, tofu"}. Something with beans, lentils, tofu${strict ? "" : ", eggs"} or nuts at every meal, then you're full and have your protein.\n\n**Tofu tastes of nothing?** Press it dry, cut it small, fry it hot, and soy sauce only at the end.\n\n${strict ? "**One thing isn't optional: vitamin B12.** It's hardly in plants at all. Take a supplement, and ask your doctor about the amount. Pregnant, nursing, or is it for a child? Then talk to the doctor before you start.\n\nIt's in more than you'd think: read the label for milk, whey, egg, gelatin and honey." : "**Look out for** broth, gelatin and some hard cheeses: there can be meat in those."}\n\nWhat do you like to eat most now? I'll tell you how it goes without meat.`;
}

// The teenager, the phone and the scene.
const TEEN_PHONE = /\bmy (teenager|teen|son|daughter|\d\d year old)\b.{0,20}\b(?:wont|doesnt|never|cant|refuses to)\b.{0,20}\b(?:phone|ipad|tablet|games?|xbox|playstation|tiktok)\b/, TOO_HARD = whole("did i (?:overreact|do (?:the )?(?:right|wrong)(?: thing)?|go too far)", "was (?:i|that|it) (?:wrong|too (?:much|hard|harsh)|right)", WHAT, SAY, "should i give it back");
function teenPhone(said, lines) {
  const line = lines.findLast(one => TEEN_PHONE.test(one)); if (!line || !TOO_HARD.test(said) || before(lines, TOO_HARD) || !near(lines, TEEN_PHONE, /\b(?:took|away|scream\w*|yell\w*|slammed|angry|hate)\b/)) return null;
  const [s, o] = words(TEEN_PHONE.exec(line)[1], lines);
  const unsure = /^(?:did|was) /.test(said) && !/right/.test(said);
  return `${unsure ? "No. Maybe it came out of the blue, but a" : "A"} limit is your job, and the screaming only says how much that thing pulls. ${up(s)} scream${v(s)} at you because you're the one ${s} can scream at.\n\n**Tonight:** nothing more about the phone. A plate of food at the door, "I love you, we'll talk tomorrow."\n\n**Tomorrow, when it's quiet:** begin with your part. "I took it away in anger, that wasn't good. But it can't go on like this. What would you suggest?" Then let ${o} say the first number.\n\n**Agree on three things and write them down:**\n1. No phones at the table, and that's for everybody. Yours too.\n2. At night they all charge in the kitchen, from a fixed time on.\n3. What happens if it doesn't work: one evening without, known beforehand and not out of rage.\n\n**Give it back then,** with the rules. Without an end date it's only a fight about power.\n\nAnd look at what's on the other side of it: friends, or hiding from something? If ${s} hardly sleep${v(s)}, drop${v(s)} ${s === "they" ? "their" : s === "her" ? "her" : s === "she" ? "her" : "his"} friends or ${v(s, "seem", "seems")} sad for weeks, it isn't about the phone, and then a doctor or school counselor should know.\n\nWhat does ${s === "they" ? "your teenager" : s} do on it most?`;
}

/** An answer in an open talk, or null. `earlier`: the owner's lines before, oldest first. `only`: the
 *  vegan start, which has to come before the first pan of straight-talk.mjs. */
export function openTalk(text, earlier = [], only = "") {
  const said = plain(text); if (!said || said.length > 120) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  if (only === "vegan") return vegan(said, lines);
  return tia(said, lines) ?? firstPeriod(said, lines) ?? firing(said, lines) ?? smell(said, lines) ?? tooDear(said, lines) ?? lentCard(said, lines) ?? nightmare(said, lines) ?? messy(said, lines) ?? cheatSign(said, lines) ?? cheating(said, lines) ?? dye(said, lines) ?? vegan(said, lines) ?? teenPhone(said, lines);
}
