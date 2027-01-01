/**
 * FAIR-SHARE-1: money, rules and silences between people who belong together, and a wet phone.
 *
 * Read 2027-01-01. Talking about pay: nlrb.gov, "Your right to discuss wages". A first phone: healthychildren.org,
 * "Cell phones: what's the right age to start" (no fixed age, and the PhoneReady questions). A wet phone: the same as
 * in small-worries.mjs.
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
const GIRLS = /^(?:wife|girlfriend|daughter|granddaughter|mom|mum|mother|sister|niece|grandma|grandmother|aunt)$/, BOYS = /^(?:husband|boyfriend|son|grandson|dad|father|brother|nephew|grandpa|grandfather|uncle)$/;
const words = (who, lines) => GIRLS.test(who) ? SHE : BOYS.test(who) ? HE : lines.some(line => /\b(?:he|hes|him)\b/.test(line)) ? HE : lines.some(line => /\b(?:she|shes|her)\b/.test(line)) ? SHE : THEY;
const v = (s, many = "", one = "s") => s === "they" ? many : one, up = word => word[0].toUpperCase() + word.slice(1), does = s => s === "they" ? "do" : "does";

// A bad grade, and a lie on top of it.
const LIED = /\bmy (son|daughter|kid|child|teenager|\d+ year old)\b.{0,40}\b(?:lied|lying|hid|hiding|didnt tell me)\b/;
function lied(said, lines) {
  const ask = whole(WHAT, SAY, "how do i (?:handle|deal with) (?:it|this|that)", "should i (?:punish|ground) (?:him|her|them)", "do i (?:punish|ground) (?:him|her|them)"); if (!ask.test(said) || before(lines, ask) || !near(lines, LIED, /\b(?:found|paper|grade|test|teacher|bag|lie|angry|mad)\b/)) return null;
  const line = lines.findLast(one => LIED.test(one)), [s, o, h] = words(LIED.exec(line)[1], lines), grade = /\b(?:grade|test|report card|school|f)\b/.test(lines.join(" "));
  return `Not tonight with a hot head, and no trap. Don't ask "how was your test?" when you know it: that only teaches ${o} to lie better.\n\n**Say what you know, calmly:**\n"I found ${grade ? "the paper in your bag" : "out what happened"}. I'm not angry about ${grade ? "the grade" : "that"}. That you didn't tell me is what hurts. What were you afraid would happen?"\n\nThen wait. Mostly ${s} lied because ${s} ${s === "they" ? "were" : "was"} scared or ashamed, not because ${s} ${does(s)}n't care.\n\n**Two things, kept apart:**\n- **The lie** gets one small, clear consequence: for two weeks ${s} show${v(s)} you everything that comes back, without being asked. No month without a phone.\n- **${grade ? "The grade" : "The thing itself"}** gets help: ${grade ? `what didn't ${s} understand, and who can explain it, you, a friend, or the teacher after class?` : "what went wrong, and what makes it good again?"}\n\n**And say this:** "If you tell me yourself, you're never in as much trouble as when I find out." And then keep to it the next time. That's the hard part.\n\nIs it the first time, or does ${s} hide things more often?`;
}

// Advice nobody asked for.
const ADVICE = /\bmy (mom|mum|mother|dad|father|mother in law|father in law|sister|brother|friend|grandma|aunt)\b.{0,30}\b(?:advice|tells? me (?:how|what) to|telling me (?:how|what) to|criticiz\w+|comments? on)\b/;
function advice(said, lines) {
  const ask = whole(WHAT, SAY, "how do i (?:get (?:him|her|them) to stop|make (?:him|her|them) stop|stop (?:it|her|him))"); if (!ask.test(said) || before(lines, ask) || !near(lines, ADVICE, /\b(?:means well|love|loves|mean|always|every|kids|baby|annoy\w*|ask(?:ed)?)\b/)) return null;
  const who = ADVICE.exec(lines.findLast(one => ADVICE.test(one)))[1].replace(/ in law$/, ""), [s, o] = words(who, lines);
  return `With the good part first, because it's true. Then what you'd like instead. On a quiet day, not in the middle of it:\n\n"I know you say it because you love me. But when I get advice on everything, I hear that I'm doing it wrong. What I need is somebody who listens. If I want to know what you'd do, I'll ask you. Okay?"\n\n**And then it will happen again,** because habits do. Have one friendly sentence ready, always the same:\n- "Thanks, I've got this one."\n- "Listening ears, please, not the toolbox."\n\nNo explaining why you do it your way. Every reason is an invitation to discuss it.\n\n**What works wonders:** ask ${o} for advice once a week, on something where you really want it: a recipe, the garden, how it was when you were small. Then ${s} ${s === "they" ? "have" : "has"} a place for it.\n\nWhat was it about the last time?`;
}

// The new one earns more.
const UNDERPAID = /\b(?:im|i am|i feel|think im) (?:\w+ )?underpaid\b|\b(?:new (?:guy|girl|hire|person|one)|coworker|colleague|he|she)\b.{0,20}\b(?:makes?|earns?|gets?|is paid) more(?: money)? than (?:me|i do)\b/;
function underpaid(said, lines) {
  const ask = whole(WHAT, SAY, "how do i (?:ask for (?:a raise|more)|bring (?:it|this|that) up)", "should i (?:ask for (?:a raise|more)|quit|talk to my boss|say that i know)"); if (!ask.test(said) || before(lines, ask) || !near(lines, UNDERPAID, /\b(?:new|guy|makes|earns|more|years|paid|raise|boss)\b/)) return null;
  return `Ask for more money, but with your work as the reason, not with the colleague. "He makes more than me" gets you an excuse. "This is what I do, and this is what it's worth" gets you a number.\n\n**Three things before the talk:**\n1. **What's the job worth?** Look at the same job in your area: job ads with a salary, Glassdoor, the wage pages of the Bureau of Labor Statistics. Write down a range.\n2. **Three things you did this year,** with numbers if there are any: saved, sold, trained, covered for.\n3. **One number,** a little above what you'd be happy with.\n\n**Then ask for fifteen minutes,** not between two doors:\n"I'd like to talk about my pay. This year I did A, B and C. For this work people here get between X and Y. I'd like to come to Z."\n\nAnd then be quiet. The silence is not yours to fill.\n- **"No budget"?** "Then what would have to happen, and by when?" Get it in an email. Ask for days off, a title or training in the meantime.\n- **Still nothing in three months?** Apply somewhere else, quietly. That's mostly the biggest raise there is.\n\nBy the way: in the US most employees may talk about their pay with each other, and a boss can't forbid it. And if you think you get less because you're a woman, for your color or your age, write everything down and ask the EEOC, 1-800-669-4000.\n\nHow long have you been there, and when was your last raise?`;
}

// The friend who always cancels.
const FLAKY = /\bmy (?:\w+ )?(friend|sister|brother|cousin|boyfriend|girlfriend) (?:keeps|is always|always) (?:cancell?(?:ing|s)|bail(?:ing|s)|flak(?:ing|es)|standing me up|stands me up)\b/;
function flaky(said, lines) {
  const ask = whole(WHAT, SAY, "should i (?:just )?(?:give up|stop (?:asking|trying)|drop (?:him|her|them)|let (?:him|her|them) go)", "is (?:he|she|it|the friendship) (?:over|worth it)"); if (!ask.test(said) || before(lines, ask) || !near(lines, FLAKY, /\b(?:time|times|month|week|excuse|always|again|last minute)\b/)) return null;
  const [s, o] = words(FLAKY.exec(lines.findLast(one => FLAKY.test(one)))[1], lines);
  return `Not yet, but stop chasing. Ask once, honestly, and then look at what ${s} ${does(s)}, not at what ${s} ${s === "they" ? "say" : "says"}.\n\n"That's the third time now, and I'd been looking forward to it. Is everything okay with you? And do you still feel like meeting up?"\n\n- **Something's wrong at home, with money or with ${s === "they" ? "their" : s === "he" ? "his" : "her"} mood?** Then ${s} need${v(s)} a friend more than a dinner. Make it small: a walk, a call, you come by.\n- **"Sorry, so busy"?** Then it's ${s === "they" ? "their" : s === "he" ? "his" : "her"} turn: "No problem. You pick a day that works, and tell me." And then wait. Really wait.\n- **Nothing comes?** Then you have your answer, without a fight. You can like ${o} and still give the Friday evenings to somebody who shows up.\n\nUntil then plan things you'd do anyway, and where ${s} can join. Then nobody ruins your evening.\n\nWas it always like that, or only lately?`;
}

// Two people, one wallet.
const WALLET = /\bmy (wife|husband|partner|girlfriend|boyfriend) and i\b.{0,25}\b(?:agree|fight|argue)\b.{0,12}\bmoney\b|\bwe (?:always |keep )?(?:fight|fighting|argue|arguing) (?:about|over) money\b/;
function wallet(said, lines) {
  const ask = whole(WHAT, SAY, "how do we (?:stop|fix (?:it|this|that)|agree)"); if (!ask.test(said) || before(lines, ask) || !near(lines, WALLET, /\b(?:cheap|spends?|spending|save|saving|says|debt|bills?)\b/)) return null;
  const m = WALLET.exec(lines.findLast(one => WALLET.test(one)))[1] ?? "", cheap = lines.some(line => /\bcheap\b/.test(line));
  return `${cheap ? "\"Cheap\" mostly means: I don't feel free with you. And saving mostly means: I'm scared. " : ""}You're probably not arguing about money, but about what it stands for. So first the one question, without numbers:\n\n**"What was money like at your home when you were little?"** Both answer, nobody comments. That explains half of the fights.\n\n**Then make the fight unnecessary:**\n1. **Three pots.** One account together for rent, food, bills and savings. And each of you gets a sum of your own, the same for both or fitting your income, and nobody has to explain it.\n2. **One number** above which you ask each other first: $100, or whatever fits you.\n3. **One goal that you both want:** the trip, the cushion for emergencies, being free of debt. Saving for something feels different from not being allowed.\n4. **Twenty minutes once a month,** with coffee, not in bed and not in the store. What came in, what went out, what's next.\n\n**Words that help:** not "you always spend", but "I sleep badly when there's less than X in the account."\n\nIs one of you hiding debts or purchases? Then that has to be on the table first. A nonprofit credit counselor (nfcc.org) can sit down with you both.\n\nWhat was the last fight about, exactly?`;
}

// Years of silence.
const SILENT = /\bi havent (?:talked|spoken)(?: to| with)? my (brother|sister|dad|father|mom|mother|son|daughter|friend|best friend|cousin|uncle|aunt) (?:in|for) (?:\w+ )?(?:\w+|\d+) (?:years?|months)\b|\bmy (brother|sister|dad|father|mom|mother|son|daughter) and i (?:dont|havent) (?:talk|talked|speak|spoken)\b/;
function silent(said, lines) {
  const ask = whole(WHAT, SAY, "should i (?:call|text|write|reach out|contact)(?: to)?(?: (?:him|her|them))?(?: first)?", "what do i (?:write|text)(?: (?:him|her|them))?"); if (!ask.test(said) || before(lines, ask) || !near(lines, SILENT, /\b(?:sick|mom|dad|hospital|dying|wedding|funeral|miss|fight|years|christmas|birthday)\b/) || lines.some(line => /\b(?:abus\w*|hit me|beat me|hurt me|molest\w*|violent|threat\w*)\b/.test(line))) return null;
  const m = SILENT.exec(lines.findLast(one => SILENT.test(one))), [s, o] = words((m[1] ?? m[2]).replace("best ", ""), lines), sick = /\b(?:our|my) (mom|mum|mother|dad|father|grandma|grandpa)\b.{0,15}\b(?:sick|hospital|dying|cancer|stroke|not doing well)\b/.exec(lines.join(" "))?.[1];
  return `Yes. ${sick ? `Not to settle the old story, but because your ${sick} is sick and ${s} ${s === "they" ? "have" : "has"} a right to know it from you. That's the easiest first sentence you'll get in all these years.` : `If you think about ${o} this much, it isn't over. And somebody has to go first.`}\n\n**A short message is easier than a call,** for both of you. ${up(s)} can breathe before answering:\n\n${sick ? `"Hi, it's me. ${up(sick)} is sick, and I wanted you to hear it from me. I know we haven't talked in a long time. You don't have to sort anything out with me. If you want to call, I'm here tonight."` : `"Hi, it's me. I've been thinking about you. I don't want to go over the old story now, I'd just like to know how you are."`}\n\n**Leave out** who was right, "after everything you did", and how long ${s} didn't call either.\n\n- **${up(s)} answer${v(s)}?** Talk about ${sick ? `your ${sick}` : "today"} first. The old thing can wait for a better day.\n- **Silence?** Then you've done your part. Once more in a few weeks, and that's enough.\n- **${up(s)} ${s === "they" ? "are" : "is"} angry?** "I understand. I wanted you to know." And leave it there.\n\nWhat stood between you, back then? You can tell me, or not.`;
}

// The first phone.
const PHONE = /\bmy (son|daughter|kid|child|\d+ year old) (?:\w+ )?(?:wants?|is asking for|is begging for|keeps asking for) (?:a|an|his own|her own|their own) (?:smart ?|cell ?)?(?:phone|iphone)\b(?! (?:call|case|number|charger))/;
function firstPhone(said, lines) {
  const ask = whole(WHAT, SAY, "is (?:that|it|this|he|she) (?:too (?:young|early|soon)|ok|okay|old enough|normal)", "should i (?:get (?:him|her|them) one|say (?:yes|no)|allow it|let (?:him|her|them))", "what (?:age|is the right age)(?: is right)?"); if (!ask.test(said) || before(lines, ask) || !near(lines, PHONE, /\b(?:\d+|old|class|friends|everyone|everybody)\b/)) return null;
  const all = lines.join(" "), age = Number(/\b(?:is |shes |hes |turning |turned |just )?(\d{1,2})\b/.exec(all)?.[1] ?? 0), [s, o, h] = words(PHONE.exec(lines.findLast(one => PHONE.test(one)))[1], lines);
  return `${age && age < 11 ? `For a phone with everything on it, yes, at ${age} that's early. For being able to call you, no.` : age >= 13 ? `At ${age} many have one, and it can go well, if the rules come along with it.` : "There's no right age. It depends more on the child than on the birthday."}\n\n**Ask yourself what it's for.** Getting home alone, calling after practice? Then a simple phone or a watch that only calls and texts a few numbers does it, and that's a good first year.\n\n**${s === "they" ? "Are" : "Is"} ${s} ready? Look at today:**\n- ${up(s)} put${v(s)} things away when you say so, without a war every time.\n- ${up(s)} ${does(s)}n't lose everything.\n- ${up(s)} come${v(s)} to you when something is strange or scary.\n\n**If it's yes, then with a deal before it's unpacked:**\n1. It sleeps in the kitchen at night. Yours too.\n2. No phone at the table and during homework.\n3. New apps only together. No social media yet, most are for 13 and up anyway.\n4. You know the code, and ${s} know${v(s)} that you may look.\n5. Something mean or strange comes in? Show me, and you won't lose the phone for it.\n\nAnd "everybody has one"? Ask two other parents. It's often half.\n\nWhat ${does(s)} ${s} want it for most?`;
}

// The phone that fell into water, and what comes next.
const WET = /\b(?:phone|iphone|cell)\b.{0,30}\b(?:toilet|water|sink|pool|bath|tub|lake|puddle|washer|washing machine|got wet|is wet)\b/;
function wet(said, lines) {
  if (!lines.slice(-4, -1).some(line => WET.test(line) && !/\bphone number\b/.test(line))) return null;
  if (whole("(?:can|should|when can) i (?:charge|plug) it(?: in)?(?: now)?", "how long (?:do|should) i wait(?: to charge(?: it)?)?", "when can i (?:charge|use|turn on) (?:it|my phone)").test(said)) return "Not today. Only when it has been dry for a full day, and nothing comes out of the port when you tap it. Water and power together are what really kills it.\n\nNeed it sooner? If yours can, a wireless charger after about five hours is the gentler way.";
  if (whole("(?:can|should) i (?:put it in|use) rice", "what about rice", "does rice (?:work|help)").test(said)) return "No, leave the rice in the kitchen. The dust gets into the holes, and it dries no faster than air. In front of a fan, standing upright with the port down, is better.";
  if (whole("i (?:got|took|pulled) it (?:right |straight )?out (?:really |very |pretty )?(?:fast|quick(?:ly)?|right away|immediately)", "it (?:still works|still turns on|is still on|seems (?:fine|ok|okay)|works fine)", "its (?:still on|still working|working|fine)").test(said)) return "Good, that's half the battle. Still turn it off now, even if it looks fine: the water inside does the harm in the next hours. And no charger until it has been dry for a whole day.";
  if (whole(WHAT).test(said) && lines.length > 2 && !before(lines, whole(WHAT))) return "Off, if it isn't yet. Case off, wipe it, port down, and a few taps against your hand. Then put it upright in front of a fan until tomorrow.\n\nNo charger, no rice, no hair dryer, and don't try every hour whether it works.\n\nTomorrow: turn it on. Sound dull, camera foggy? Give it another day. Dead? A repair shop can often still save the photos.";
  return null;
}

/** An answer about what is fair between people, or null. `earlier`: the owner's lines before, oldest first. */
export function fairShare(text, earlier = []) {
  const said = plain(text); if (!said || said.length > 120 || !earlier.length) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  return lied(said, lines) ?? advice(said, lines) ?? underpaid(said, lines) ?? flaky(said, lines) ?? wallet(said, lines) ?? silent(said, lines) ?? firstPhone(said, lines) ?? wet(said, lines);
}
