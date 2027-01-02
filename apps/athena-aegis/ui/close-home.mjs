/**
 * CLOSE-HOME-1: the day ahead and the people in the house.
 *
 * Her models, 2027-01-01. "He asked me who I was", a father with Alzheimer's: the phone's 2B, "do you need help finding
 * the right doctor". A bad night and a long day, "any advice": "I can't give you specific advice". "Something funny",
 * after a name for a boat: a joke about a boat at school; the 4B, a name for a daughter who loves horses. "Nobody helps
 * me" with the cooking: "ask your local food bank". Bears: "keep your tent away from trees where they might see you".
 *
 * Read 2027-01-01. Alzheimer's: alz.org (Memory Loss and Confusion). Bears: nps.gov (Camp in Bear Country). Bedtime:
 * healthychildren.org (Bedtime Trouble). A day after a bad night: sleepfoundation.org, wexnermedical.osu.edu.
 * Spanish: the hours of the US Foreign Service Institute, as lingobright.com lists them.
 */
import { RegExp } from "./kept-pattern.mjs";
import { near } from "./life-turns.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const before = (lines, asks) => lines.slice(0, -1).some(line => asks.test(line));
const START = "^(?:(?:so|but|and|ok|okay|then|well|now|ugh|oh) )*", WHAT = new RegExp(`${START}(?:what (?:do|should|can|could) i (?:even )?(?:do|say|tell (?:him|her|them))(?: (?:to (?:him|her|them)|first|now|about it|then))?(?: next time| when (?:he|she|they) (?:asks?|says?|does) (?:it|that|me)(?: again)?)?|what would you (?:do|say)|what now|any (?:advice|tips|ideas|suggestions)|i dont know what to (?:do|say|tell (?:him|her|them))(?: to (?:him|her|them))?|how (?:do|can|should) i (?:handle|deal with|survive|fix|help|stay calm|get through|answer)(?: with)?(?: (?:it|this|that|him|her|them|the day|today))?)$`);

// A bad night, and a day that doesn't care.
const AWAKE = /\b(?:didnt|did not|couldnt|hardly|barely) (?:really |even |get (?:much |any )?)?(?:sleep|slept)\b|\b(?:slept|sleep) (?:badly|terribly|horribly|awful\w*|like (?:crap|garbage)|(?:only )?(?!(?:[7-9]|1\d|seven|eight|nine|ten|eleven|twelve) )(?:\w+) hours)\b|\b(?:bad|rough|terrible|short) night\b|\bup all night\b|\bno sleep\b/;
function badNight(said, lines) {
  if (!WHAT.test(said) || /\b(?:him|her|them)\b/.test(said) || before(lines, WHAT) || !near(lines, AWAKE) || lines.some(line => /\b(?:baby|pain|weeks|months|every night|insomnia|all the time|always)\b/.test(line))) return null;
  return "Yes. You can't make up for the night, but you can steal a good day from it:\n1. **Go outside first thing**, ten minutes of daylight. Your body takes that as the sign to start.\n2. **Coffee early, none after three**, or tonight is ruined too.\n3. **Eat real food**, not sugar. Sugar lifts you up and drops you an hour later.\n4. **The hard thing before lunch**, the boring ones after.\n5. **Nap for 20 minutes** if you get the chance, with an alarm. Longer makes you groggy.\n\nAnd if your eyes get heavy at the wheel, don't drive. That's as bad as drinking.\n\nWhat's the one thing that has to get done today?";
}

// "Nobody helps me", right after a tired evening in the kitchen.
const KITCHEN = /\b(?:tired|sick|exhausted|fed up|done) (?:of|with|from) (?:always )?(?:cooking|cleaning|doing (?:everything|all)|the (?:housework|cooking|laundry|dishes)|housework|laundry)\b/, ALONE = /\b(?:nobody|no one|noone|none of them|my (?:husband|wife|kids|family|partner)) (?:\w+ )?(?:helps?|lifts? a finger|does anything|do anything|care\w*)\b|\bi (?:have to )?do (?:everything|it all)(?: (?:alone|myself|by myself))?\b/;
function noHelp(said, lines) {
  if (!lines.some(line => KITCHEN.test(line)) || lines.some(line => /\b(?:i live alone|live by myself)\b/.test(line))) return null;
  if (ALONE.test(said) && !before(lines, ALONE)) return "That's not about cooking, then. It's about being the only one who sees it.\n\nMost people at home don't notice, because it always gets done. So don't ask for \"help\", that makes it your job and their favor. Give something away for good: \"Tuesday and Thursday are yours. I don't care what it is.\" And then really let them, also if it's toast.\n\nWho's at home with you?";
  if (/^(?:(?:so|but|and) )*what (?:would you do|should i do|can i do|do i (?:do|say|tell them))$/.test(said) && before(lines, ALONE)) return "I'd say it on a calm day, not at the stove: \"I can't do every evening anymore. Let's split the week.\" Then put the days on the fridge, with names on them.\n\nThree rules make it last. Whoever cooks decides what there is. Whoever doesn't cook washes up. And on your day off you don't step in, not even when it smells burnt.\n\nThe first two weeks will be a lot of noodles. That's the price, and it's a good one.";
  return null;
}

// A mother-in-law for a week.
const VISIT = /\bmy (mother|father|mom|dad|parents|sister|brother)(?: |-)?(?:in(?: |-)laws?)?\b.{0,24}\b(?:coming|visit\w*|staying|stays?|moving in)\b|\b(?:in(?: |-)laws) (?:are )?(?:coming|visiting|staying)\b/, CARPS = /\b(?:critici\w*|judg\w*|nothing is (?:ever )?good enough|complain\w*|hates? (?:me|everything)|comments? on|bossy|finds? fault|never happy)\b/;
function visitor(said, lines) {
  if (!WHAT.test(said) || before(lines, WHAT) || !lines.slice(0, -1).some(line => CARPS.test(line)) || !near(lines, VISIT)) return null;
  const line = lines.findLast(one => VISIT.test(one)), many = /\b(?:parents|laws)\b/.test(line), him = /\b(?:father|dad|brother)\b/.test(line), [s, o] = many ? ["they", "them"] : him ? ["he", "him"] : ["she", "her"], es = many ? "" : "s";
  return `Decide now that you won't win ${o} over this week. That takes half the weight off.\n- **One sentence for everything:** "That's one way to do it." Say it kindly, then go on with what you're doing. No reasons, because reasons start a debate.\n- **Give ${o} a job** ${s} ${many ? "are" : "is"} good at: the soup, the garden, reading to the kids. People who are busy criticize less.\n- **An hour a day that's yours.** A walk, an errand, a long shower. Put it in the plan before ${s} arrive${es}.\n- **If ${s} ${many ? "are" : "is"} your partner's family, your partner says the hard things,** not you. Agree on that tonight.\n\nAnd find one person you can text "day 3" to. It helps to laugh about it while it's still going on.\n\nWhat does ${many ? "it" : s} start with, usually, the house, the food or the kids?`.replace(/What does it start with, usually/, "What do they start with, usually");
}

// An idea that somebody else takes to the meeting.
const THIEF = /\b(?:coworkers?|co-workers?|colleagues?|boss|manager|somebody at work|someone at work|guy at work)\b.{0,40}\b(?:steal\w*|stole|tak(?:es|ing) credit|took credit|copy\w*|copies)\b.{0,30}\b(?:ideas?|work|credit|projects?)\b|\btak(?:es|ing) credit for (?:my|all my)\b/, TELL_BOSS = new RegExp(`${START}(?:should i (?:tell|talk to|go to) (?:my |the )?(?:boss|manager|hr)(?: about (?:it|him|her|this))?|should i say something(?: to (?:him|her))?|what (?:do|should|can) i do(?: about it)?|how do i (?:stop (?:it|him|her)|handle (?:it|this)))$`);
function stolen(said, lines) {
  if (!TELL_BOSS.test(said) || before(lines, TELL_BOSS) || !near(lines, THIEF)) return null;
  const thief = lines.findLast(line => THIEF.test(line)); if (/\b(?:boss|manager)\b/.test(thief)) return null;
  const all = lines.join(" "), [o, s] = /\bshe\b|\bher\b/.test(all) ? ["her", "she"] : /\bhe\b|\bhim\b/.test(all) ? ["him", "he"] : ["them", "they"];
  return `Not yet, and not first. Do it in this order:\n1. **Make it visible.** From today, send your ideas in writing, to the boss and the team, before the meeting: "Here's what I'm thinking for Monday." A date on it beats every argument.\n2. **Take it back in the room,** friendly: "Glad you like it. When I sent that around on Tuesday, I also thought of ..."\n3. **Tell ${o} once, alone:** "Yesterday you brought up my idea as yours. Next time, please say where it's from."\n4. **Then the boss,** if it goes on, with two dates and what you had sent. Not "${s} steal${s === "they" ? "" : "s"} my ideas", but "I'd like my name on my work. How can we do that?"\n\nWhat was it today? Maybe the note can go out tonight.`;
}

// "I said something mean to my wife", "she won't talk to me".
const MEAN = /\bi (?:said|yelled|snapped|screamed|called (?:her|him|them)|was (?:so |really |very )?(?:mean|rude|awful|horrible|nasty|harsh))\b.{0,40}\b(?:mean|awful|horrible|terrible|hurtful|stupid|nasty|things?|at|to|names)\b.{0,10}\b(?:my )?(wife|husband|girlfriend|boyfriend|partner|mom|dad|sister|brother|daughter|son|friend|kids?)\b/, MEND = new RegExp(`${START}(?:how (?:do|can|should) i (?:fix (?:it|this|that)|make (?:it|this) (?:right|up(?: to (?:her|him|them))?|better)|(?:say sorry|apologi[sz]e)(?: to (?:her|him|them))?|get (?:her|him|them) to (?:talk to|forgive) me)|what (?:do|should|can) i (?:do|say)(?: to (?:her|him|them)| now)?)$`);
function mend(said, lines) {
  if (!MEND.test(said) || before(lines, MEND) || !near(lines, MEAN) || lines.some(line => /\b(?:hit|hurt (?:her|him)|pushed|scared of me)\b/.test(line))) return null;
  const who = MEAN.exec(lines.findLast(line => MEAN.test(line)))[1], [s, o] = /^(?:wife|girlfriend|mom|sister|daughter)$/.test(who) ? ["she", "her"] : /^(?:husband|boyfriend|dad|brother|son)$/.test(who) ? ["he", "him"] : ["they", "them"], z = s === "they" ? "" : "s";
  return `Go to ${o} today, without waiting until it has cooled off by itself. Three sentences, and each one matters:\n\n"What I said was mean, and it wasn't true. You didn't deserve it. I'm sorry."\n\nSay the thing you said, don't talk around it. And leave out two words: **"but"**, and **"if"**. "I'm sorry if you were hurt" makes it ${o === "her" ? "her" : o === "him" ? "his" : "their"} problem.\n\nThen give ${o} room. "You don't have to answer. I'm in the kitchen." ${s === "they" ? "They" : s === "she" ? "She" : "He"} may need a day, and asking "are we good?" every hour makes it longer.\n\nAnd once ${s} talk${z}, listen to the end, also if it stings. What were you two really fighting about?`;
}

// A father who asks who you are.
const FADING = /\b(?:alzheimers?|dementia)\b/, WHO = /\b(?:asked (?:me )?who i (?:was|am)|(?:doesnt|didnt|does not|did not|no longer|wont) (?:know|recogni[sz]e|remember) (?:me|who i am|my name|us)|forgot (?:who i (?:am|was)|my name|me)|thought i was (?:his|her|somebody|someone|a|my))\b/;
function fading(said, lines) {
  if (!lines.some(line => FADING.test(line))) return null;
  const all = lines.join(" "), [s, o, h] = /\b(?:mom|mum|mother|grandma|grandmother|wife|sister|aunt|she|her)\b/.test(all) ? ["she", "her", "her"] : /\b(?:dad|father|grandpa|grandfather|husband|brother|uncle|he|him)\b/.test(all) ? ["he", "him", "his"] : ["they", "them", "their"], name = /\b(mom|mum|dad|grandma|grandpa)\b/.exec(all)?.[1];
  if (WHO.test(said) && !before(lines, WHO)) return `Oh, that hurts like few other things. It's the illness talking, not ${o}. ${s === "they" ? "They haven't" : s === "she" ? "She hasn't" : "He hasn't"} stopped loving you, ${s} just can't find your name today. Many people with it still feel that somebody is dear to them, long after the name is gone.\n\nWhat did you say?`;
  if (WHAT.test(said) && !before(lines, WHAT) && before(lines, WHO)) return `Keep it short and light, as if it were nothing: "${name ? `Hi ${name[0].toUpperCase() + name.slice(1)}, it's` : "It's"} me," and your name, "I came to have coffee with you." Then go straight on to something nice, so ${s} ${s === "they" ? "don't" : "doesn't"} have to feel caught.\n- **Don't test ${o}.** No "don't you know who I am?" If ${s} take${s === "they" ? "" : "s"} you for somebody else, you don't have to correct it every time.\n- **Use what stays longest:** old songs, old photos, your hand on ${h}. Ask about way back, not about yesterday.\n- **Cry later, and do cry,** with somebody who knows you.\n\nIn the US, the Alzheimer's Association answers day and night at 1-800-272-3900, also when you only need to talk.\n\nWhat did ${s} love, before? Music, a garden, a team?`;
  return null;
}

// A small child who is awake at ten.
const BEDTIME = /\b(?:wont|will not|refuses to|doesnt want to|keeps? getting (?:up|out)|not) (?:go (?:to (?:bed|sleep)|down)|stay in bed|sleep|out of bed|of bed)\b|\bkeeps? getting (?:up|out of bed)\b/, TOT = /\b(?:my|our) (?:\w+ ){0,4}(?:son|daughter|kid|toddler|child|boy|girl|year old|grandson|granddaughter)\b|\b[2-7] ?(?:year|yr)s?[ -]?old\b/, LONG = new RegExp(`${START}(?:(?:its|it has|hes|shes|weve|ive|this has|theyve) been (?:(?:awake|up|at it|going on|doing this|fighting|trying) )?(?:for )?(?:over |almost |like )?(?:\\d|an?|one|two|three) (?:and a half )?hours?(?: now| already)?|(?:im|i am) (?:(?:so|just|about) )*(?:losing my mind|going crazy|tired|exhausted|at my limit|ready to scream|to lose it))$`);
function bedtime(said, lines) {
  const line = lines.findLast(one => BEDTIME.test(one) && TOT.test(one)); if (!line || lines.some(one => /\b(?:sick|fever|hurts?|cough\w*|baby|months? old|newborn|infant|1[0-9])\b/.test(one)) || line === said || !LONG.test(said)) return null;
  if (/\b(?:losing my mind|going crazy|at my limit|ready to scream|about to lose it)\b/.test(said)) return "Then you first. Your child is safe in that room, so close the door to the kitchen for five minutes, drink a glass of water, and breathe out slowly ten times. Nothing bad happens in five minutes. Is there anybody who can take the next round?\n\nAfter that, be as boring as you can. Small children don't stay awake against a boring wall for long. And it's one evening, you're not doing it wrong.";
  if (before(lines, LONG)) return null;
  return "Two hours is long. For tonight, be boring:\n1. Last round of everything now: water, toilet, teddy, a small light, the door open a crack.\n2. One sentence, always the same: \"It's sleeping time. I love you. Good night.\"\n3. Out of bed again? Take the hand, walk back, no talk, no anger, no new story. Ten times if it has to be. The eleventh is usually shorter.\n4. Your own light low, TV off. A house that sounds interesting is hard to leave.\n\nTomorrow: no long nap in the afternoon, and the same four things in the same order every evening, bath, teeth, book, light. In about a week it pays off.\n\nIs it being scared, or just not wanting to miss anything?".replace("Two hours is long", /\b(?:2|two) hours\b/.test(said) ? "Two hours is long" : "That's long");
}

// A language, for the third time.
const LEARN = /\b(?:learn(?:ing)?|study(?:ing)?) (spanish|french|italian|german|portuguese|japanese|chinese|korean|a (?:new )?language)\b/, QUIT = /\b(?:keep|always|kept) (?:giving up|quitting|stopping)\b|\b(?:cant stick|lose motivation|never stick)\b/, HOW_LONG = new RegExp(`${START}how long (?:will|does|would|is) (?:it|that|this) (?:usually |gonna |going to )?take(?: me)?(?: to (?:learn(?: it)?|be fluent|speak it|get good))?$`);
const HOURS = { spanish: 690, french: 690, italian: 690, portuguese: 690 };
function language(said, lines) {
  const what = lines.map(line => LEARN.exec(line)?.[1]).findLast(Boolean); if (!what) return null;
  const name = what[0].toUpperCase() + what.slice(1);
  if (QUIT.test(said) && !before(lines, QUIT)) return "Then the plan was too big, not you too weak. Make it so small that it's silly: five minutes a day, always right after something you do anyway, like the first coffee. Missing one day is nothing, just never miss two.\n\nAnd swap the lessons you hate for something you like: one song, one show with subtitles, a cook who talks too fast. What did you stop at last time, the grammar or the boredom?";
  if (!HOW_LONG.test(said) || !HOURS[what] || !near(lines, LEARN)) return null;
  return `For ordering food and small talk, about three to six months with half an hour a day. For real conversations, count on a year or two.\n\nTo put a number on it: the school for American diplomats plans about ${HOURS[what]} hours in class for ${name}, and that's one of the easier ones for English speakers. Half an hour a day is about 180 hours a year, so an hour a day gets you there twice as fast.\n\nBut the nice part starts early. Say *teach me ten words of ${name}*, and we begin now.`;
}

// Bears.
const CAMP = /\bcamping\b|\btent\b|\bbackpacking\b/, BEARS = new RegExp(`${START}(?:what about|how about|what if|are there|im (?:scared|afraid) of|what do i do (?:if|about|with)|should i worry about)\\b.{0,30}\\bbears?\\b`);
function bears(said, lines) {
  if (!BEARS.test(said) || !lines.some(line => CAMP.test(line)) || /\b(?:teddy|gummy|chicago|care)\b/.test(said)) return null;
  return "They want your food, not you. So nearly all of it is about smells:\n- **Nothing that smells in the tent.** No snacks, no toothpaste, no gum, and not the shirt you cooked in.\n- **Food, trash and cooler into the locked car**, or the metal box many campgrounds have. Not on the table, not even for an hour.\n- **Cook and eat well away from where you sleep.**\n- **Ask at the gate** whether there are bears, and which ones. Where there are grizzlies, carry bear spray and know how it opens.\n\nIf you meet one: don't run. Stand still, talk calmly, pick up small children, and back away slowly. If one comes into camp, go to the car and tell the ranger.\n\nMany first campsites never see one. Which park is it?";
}

// The first time in a tent.
const BRING = new RegExp(`${START}(?:what (?:all )?(?:do|should|will) (?:i|we) (?:all )?(?:need|bring|pack|take)(?: (?:to (?:bring|pack)|with (?:me|us)|first))?|what (?:do i|should i) (?:need|bring|pack) for (?:it|camping|the trip))$`);
function camp(said, lines) {
  if (!BRING.test(said) || before(lines, BRING) || !near(lines, CAMP)) return null;
  return `Less than the shop tells you. For one or two nights:\n- **Sleep:** tent, sleeping bag for colder than the forecast says, a pad under you. The ground is colder than the air.\n- **Light:** a headlamp for each person, and spare batteries.\n- **Clothes:** a warm layer, a rain jacket, dry socks only for the night, a hat.\n- **Food:** things that need one pot or none, a lighter, a pot, a knife, a cup, more water than you think.\n- **The small ones people forget:** toilet paper, trash bags, bug spray, sunscreen, a few bandages, your medicine, a can opener.\n\n**Put the tent up once at home.** That's the best tip of all. Every missing pole turns up in the yard and not in the dark. And borrow what you can, the first time is for finding out if you like it.\n\nWhere are you going, and who's coming along?`;
}

// Money out of nowhere, and the car.
const WON = /\b(?:i|we) (?:just )?(?:won|got|found|inherited) (?:a |an )?\$? ?(\d[\d,]*)\b(?: (?:dollars|bucks))?.{0,40}\b(?:scratch\w*|ticket|lottery|lotto|bingo|raffle|casino|slots?|bonus|refund|inheritance|back)\b/, SPEND = new RegExp(`${START}(?:what (?:(?:do|should|can) i|(?:would|should) you) do with (?:it|the money|that|all that)|what should i do|what would you do|how should i (?:spend|use) it|should i (?:save|spend) it)$`), FIXES = /\b(?:my|the|our) (?:\w+ )?(car|truck|van|brakes|tires?|roof|fridge|washer|furnace|tooth|teeth|bike) (?:needs?|need|is|are|has) (?:new )?(?:\w+ )?(brakes|tires?|fix\w*|repair\w*|work|broken|bad|leaking|done|replac\w*|a repair)\b/;
function windfall(said, lines) {
  const sum = lines.map(line => WON.exec(line)?.[1]).findLast(Boolean); if (!sum) return null; const amount = Number(sum.replace(/,/g, "")), money = `$${amount.toLocaleString("en-US")}`; if (!(amount >= 50 && amount <= 5000)) return null;
  const fix = /^(?:(?:but|well|and|actually) )*(?:my|the|our)\b/.test(said) && near(lines, WON, FIXES) && FIXES.exec(said);
  if (fix) return `Then the ${money} ${/brake|tire/.test(fix[0]) ? `already knows where to go. ${/brake/.test(fix[0]) ? "Brakes are" : "Tires are"} the one thing on a car you don't wait with` : "knows where to go"}, and now it doesn't have to come out of the month. That's the best thing luck can do.\n\nGet two prices before you say yes, and ask what has to be done now and what can wait. Whatever is left over is yours, for something you don't need at all. Take a little for that even if nothing is left.`;
  if (!SPEND.test(said) || before(lines, SPEND)) return null;
  return `Congratulations! Before it melts away:\n1. **Is something overdue, or broken and getting worse?** That first. It feels better than it sounds.\n2. **No? Then put most of it where you don't see it.** ${money} on the side turns the next bad surprise into a small one.\n3. **And take a slice for fun,** say ${`$${Math.max(10, Math.round(amount / 10 / 5) * 5).toLocaleString("en-US")}`}, today, with somebody you like. Luck wants to be celebrated.\n\nJust don't put it back into more tickets. Is there anything that's been waiting to be fixed?`;
}

// The new job starts on Monday.
const HIRED = /\b(?:got (?:the|a|that|my new) (?:\w+ )?job|(?:start|starting) (?:my |a |the )?(?:new )?(?:job|work)|first day (?:at|of) (?:work|my new job|the job)|got hired|i got hired)\b/, NERVES = new RegExp(`${START}(?:im|i am|i feel) (?:(?:so|really|a bit|a little|kind of|kinda|pretty|super|very) )*(?:nervous|scared|anxious|terrified|excited and nervous)(?: (?:though|about it|now|already))?$`);
// "What should I do this weekend to get ready": her model read a hidden list of outings aloud here (2027-01-02).
const READY = new RegExp(`${START}(?:(?:what (?:should|can|could|do) i (?:do|need to do)|how (?:do|can|should) i) (?:(?:this weekend|tonight|tomorrow|today|until then|before then|now|before (?:monday|i start|my first day)) )?(?:to )?(?:get ready|prepare|be (?:ready|prepared))(?: (?:for (?:it|that|monday|my first day|the first day|the job|my new job|work)(?: (?:at|of) (?:work|my new job|the (?:new )?job))?|this weekend|tonight|before (?:monday|then|i start)))*|what (?:should|can) i do (?:before (?:monday|then|i start|my first day)|until then))$`);
function newJob(said, lines) {
  if (READY.test(said) && !before(lines, READY) && (near(lines, HIRED) || /\b(?:first day|new job)\b/.test(said)))
    return "Less than you think. An hour or two is enough:\n- **Drive the way once,** at the time you'd really go, and see where you can park.\n- **Papers together:** ID, Social Security card or passport, and your bank details for the pay. Most places ask for them on the first day.\n- **Clothes laid out,** shoes you can stand in, and ask them if you don't know what people wear there.\n- **Read their page once.** What they do, and two or three names.\n- **Get up at the new time** a day or two before, that's the hardest part on day one.\n\nYou don't have to learn the job beforehand, that's what they'll show you. Is there something in it you've never done?";
  if (!NERVES.test(said) || before(lines, NERVES) || !near(lines, HIRED)) return null;
  return "Good. That means you want it. And remember, they saw the others and picked you.\n\nNobody expects you to be good in the first week. They look at three small things: whether you're on time, whether you ask, and whether you're kind. So:\n- **Drive the way once** before, or look up the bus. One worry less in the morning.\n- **A small notebook.** Write down names and how things are done, so you ask everything only once.\n- **One question is always right:** \"How do you like this done?\"\n- **Eat with the others** on the first day, even if you'd rather hide.\n\nAfter two weeks you'll be the one who knows where the coffee is. What is it that you'll be doing?";
}

// A name for a boat, and then "something funny".
const NAME_FOR = /\b(?:names?|call)\b.{0,24}\b(boat|dog|puppy|cat|kitten|wifi|wi-fi|trivia team|team|group chat)\b|\b(boat|dog|puppy|cat|kitten|wifi|wi-fi|trivia team|team|group chat) names?\b/, FUNNY = new RegExp(`${START}(?:(?:can (?:you|it|they) be |make (?:it|them) |give me |i want |maybe |how about )?(?:something |some |a |more )?(?:funny|funnier|silly)(?: (?:ones?|names?|one please|please))?)$`), MORE = new RegExp(`${START}(?:more|others?|another one|some more|a few more|what else|any others?|more please)$`), WISH = /\b(?:whats|what is|give me|need|think of|help me|suggest|ideas?|what should (?:i|we)|good|funny|best)\b/;
const NAMES = {
  boat: [["Second Wind", "Blue Hour", "Northern Star", "Slow Tide", "Evening Calm", "Wanderer"], ["Seas the Day", "Knot Working", "Pier Pressure", "Ship Happens", "Vitamin Sea", "Aboat Time", "Fishful Thinking", "Unsinkable II", "Nauti Buoy", "Sail La Vie", "The Codfather", "Yes, Dear"]],
  dog: [["Maple", "Juno", "Otis", "Scout", "Hazel", "Finn"], ["Chewbarka", "Sir Barks-a-Lot", "Bark Twain", "Mary Puppins", "Waffles", "Winnie the Poodle", "Doug", "Kevin", "Pickles", "Indiana Bones", "Meatball", "Deputy Dog"]],
  cat: [["Olive", "Jasper", "Luna", "Theo", "Willow", "Pepper"], ["Chairman Meow", "Cleocatra", "Purrlock Holmes", "Meowly Cyrus", "Catrick Swayze", "Fuzz Aldrin", "Kevin", "Mr. Whiskerson", "Cindy Clawford", "Pawdrey Hepburn", "Biscuit", "Steve"]],
  wifi: [["Blue House", "Maple Street", "Kitchen Table", "Third Floor", "Porch Light", "Garden Gate"], ["Pretty Fly for a Wi-Fi", "Drop It Like It's Hotspot", "The LAN Before Time", "Bill Wi the Science Fi", "Loading...", "Not Your Wi-Fi", "Wi Believe I Can Fi", "Abraham Linksys", "It Hurts When IP", "Get Off My LAN", "Nacho Wi-Fi", "Mom, Click Here"]],
  team: [["The Night Owls", "Corner Table", "The Long Shots", "Sunday Crew", "Loud Thinkers", "Last Call"], ["Quiz in My Pants", "Les Quizerables", "Agatha Quiztie", "The Smartinis", "I Thought This Was Speed Dating", "Let's Get Quizzical", "Quizzard of Oz", "Our Phones Are Off", "Third Place Again", "Trivia Newton John", "Risky Quizness", "Fact Hunters"]],
  "group chat": [["The Usual Suspects", "Front Porch", "Sunday Table", "The Inner Circle", "Home Base", "The Long Table"], ["Who Invited Mom", "Typing...", "Left on Read", "The Reply All", "Mostly Memes", "We Should Hang Out Soon", "Seen by Everyone", "Adults, Technically", "Sent from My Couch", "What Time Though", "No Context", "Cousins and Chaos"]],
};
function goodNames(said, lines) {
  const at = lines.findLastIndex(line => NAME_FOR.test(line) && WISH.test(line) && line.length < 80 && !/\b(?:my (?:dog|cat|team|boat)s? name|remember|whats the name of|name of (?:the|that|a) (?:movie|song))\b/.test(line)); if (at < 0) return null;
  const hit = NAME_FOR.exec(lines[at]), thing = (hit[1] ?? hit[2]).replace("puppy", "dog").replace("kitten", "cat").replace("wi-fi", "wifi").replace("trivia team", "team"), last = at === lines.length - 1, since = lines.slice(at);
  const [calm, funny] = NAMES[thing], row = list => list.map(one => `- ${one}`).join("\n"), laugh = since.some(line => /\b(?:funny|funnier|silly)\b/.test(line));
  if (last && /\b(?:girl|boy|female|male|black|white|brown|golden|german|for (?:my|our) (?:\w+ )?(?:son|daughter|dad|mom|boss|company)|starts? with|beginning with|after)\b/.test(said)) return null;
  if (last) return laugh ? `${row(funny.slice(0, 6))}\n\nWant six more?` : `${row(calm)}\n\nOr should it be something funny?`;
  if (FUNNY.test(said) && near(lines, NAME_FOR)) return `${row(since.slice(0, -1).some(line => /\b(?:funny|funnier|silly)\b/.test(line)) ? funny.slice(6) : funny.slice(0, 6))}\n\n${since.slice(0, -1).some(line => /\bfunn/.test(line)) ? "Which one makes you laugh?" : "Want six more?"}`;
  if ((MORE.test(said) || /^(?:yes|yeah|yep|sure|ok|okay|yes please)$/.test(said)) && near(lines, NAME_FOR)) { const asked = since.slice(1, -1).length + (/\bfunn|\bsilly/.test(since[0]) ? 1 : 0); return asked === 0 ? `${row(funny.slice(0, 6))}\n\nWant six more?` : asked === 1 ? `${row(funny.slice(6))}\n\nWhich one makes you laugh?` : null; }
  return null;
}

/** "Good morning" at a quarter past midnight: her model said "it is already Friday night". */
export function oddMorning(text, now = new Date()) {
  const hour = now.getHours(); if (!/^(?:(?:hi|hey|hello|athena) )*good morning(?: (?:athena|to you|sunshine|everyone))*$/.test(plain(text).replace(/,/g, "")) || hour >= 4 && hour < 15) return "";
  const time = `${hour % 12 || 12}:${String(now.getMinutes()).padStart(2, "0")}`;
  return hour < 4 ? `Good morning! It's ${time} at night by my clock. Are you up very early, or haven't you been to bed yet?` : `Good morning! My clock says ${time} ${hour < 18 ? "in the afternoon" : "in the evening"}, so you must have a day that runs the other way around. Just up, or off to a night shift?`;
}

/** An answer for a day or a house with trouble in it, or null. `earlier`: the owner's lines before, oldest first. */
export function closeHome(text, earlier = []) {
  const said = plain(text); if (!said || said.length > 160) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  return fading(said, lines) ?? badNight(said, lines) ?? noHelp(said, lines) ?? visitor(said, lines) ?? stolen(said, lines) ?? mend(said, lines) ?? bedtime(said, lines) ?? language(said, lines) ?? bears(said, lines) ?? camp(said, lines) ?? windfall(said, lines) ?? newJob(said, lines) ?? goodNames(said, lines);
}
