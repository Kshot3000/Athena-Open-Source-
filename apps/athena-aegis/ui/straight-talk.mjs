/**
 * STRAIGHT-TALK-1: worries where a wrong word does harm, and one right sentence helps.
 *
 * The phone's 2B, 2027-01-01. "I hate my body": "it sounds like your body has been carrying a lot of weight lately".
 * "My landlord won't fix the heat, it's freezing": a gas leak nobody spoke of, "leave the house, call 911". "I think my
 * phone is listening to me": "call your local emergency services". Interview, "what should I wear": "you are not
 * wearing anything". A name for the baby: "how about Lily", the name of the daughter they have. The PC's 4B says an app
 * "tracked your voice and sold that data", as if that were known.
 *
 * Read 2026-12-31 and 2027-01-01. No heat: findlaw.com. Phones that listen: consumerreports.org. Hives after food:
 * acaai.org. Body: health.clevelandclinic.org. Sorry after years: time.com/6331325. Math: understood.org. Pans:
 * ulster.ac.uk. Names: nameberry.com. Interview clothes: work.chron.com. Permission to ask a hospital: medlineplus.gov.
 */
import { RegExp } from "./kept-pattern.mjs";
import { near } from "./life-turns.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const before = (lines, asks) => lines.slice(0, -1).some(line => asks.test(line));
const START = "^(?:(?:so|but|and|ok|okay|then|well|now|ugh|oh|please) )*";
const whole = (...ways) => new RegExp(`${START}(?:${ways.join("|")})$`);
const WHAT = "what (?:do|should|can) (?:i|we) (?:even )?do(?: (?:now|about (?:it|this|that)))?|what now|any (?:advice|tips|ideas|suggestions)|i dont know what to do|help(?: me)?";
const WHO = { wife: 1, girlfriend: 1, daughter: 1, granddaughter: 1, grandma: 1, grandmother: 1, mom: 1, mother: 1, aunt: 1, sister: 1, niece: 1, girl: 1, husband: 0, boyfriend: 0, son: 0, grandson: 0, grandpa: 0, grandfather: 0, dad: 0, father: 0, uncle: 0, brother: 0, nephew: 0, boy: 0 };
const HE = ["he", "him", "his"], SHE = ["she", "her", "her"], THEY = ["they", "them", "their"];
const words = (who, lines) => who in WHO ? (WHO[who] ? SHE : HE) : lines.some(line => /\b(?:he|hes|him)\b/.test(line)) ? HE : lines.some(line => /\b(?:she|shes|her)\b/.test(line)) ? SHE : THEY;
const up = word => word[0].toUpperCase() + word.slice(1);

// Somebody who can't stand their body. Hard signs (not eating, hurting themselves) belong to first-help.mjs and her.
const BODY = /^(?:(?:ugh|sometimes|honestly) )?i (?:really |just |absolutely )?(?:hate|cant stand) (?:my (?:body|belly|stomach|thighs|weight|looks|arms|legs)|how i look|the way i look|looking in the mirror|being (?:so )?fat)(?: (?:so much|right now|lately|today))?$/;
const FITS = /^(?:(?:and|because|cause) )?(?:nothing|none of my (?:clothes|pants|jeans)|my (?:clothes|pants|jeans)) (?:fits?|dont fit|doesnt fit)(?: me)?(?: (?:anymore|any more|right))?$/;
const HARD = /\b(?:starv\w*|purg\w*|throw(?:ing)? up|vomit\w*|cut(?:ting)? myself|hurt(?:ing)? myself|dont want to (?:live|be here)|kill|die|suicid\w*|anorexi\w*|bulimi\w*|eating disorder|pregnant|rape\w*|trans)\b/;
const BODY_ASKS = whole(WHAT, "how (?:do|can) i (?:stop(?: (?:hating (?:it|myself|my body)|feeling (?:like this|this way)))?|feel better(?: about (?:it|myself|my body))?|(?:learn to )?(?:like|love|accept) (?:it|myself|my body))");
function body(said, lines) {
  if (lines.some(line => HARD.test(line))) return null;
  if (BODY.test(said)) return before(lines, BODY) ? null : "That's a hard thing to carry around all day, and you can't even take it off in the evening. I'm glad you said it out loud.\n\nDid something happen today, or has it been building up?";
  if (!near(lines, BODY, FITS)) return null;
  if (FITS.test(said)) return before(lines, FITS) ? null : "A full closet, and nothing that closes. That can ruin a day before breakfast. But the clothes are wrong for you now, not you for the clothes.";
  if (!BODY_ASKS.test(said) || before(lines, BODY_ASKS)) return null;
  return "Get on your own side first. What you say to the mirror, you'd never say to a friend. So start with what makes it worse every day:\n- **Clothes that fit today.** Two pairs of pants and three tops in the size you are now, secondhand is fine. What pinches goes in a box, out of sight.\n- **Less to compare with.** Mute every account that leaves you feeling smaller. You'll notice it within a week.\n- **When the mean sentence comes, answer it** with something your body did today. It carried the groceries, it hugged somebody.\n- **Move for your mood,** not as a punishment. A walk, music in the kitchen.\n\nIf your weight changed fast and you don't know why, or a medicine is new, ask a doctor. And if it's on your mind most of the day, or you skip meals or eat in secret, tell a doctor or somebody you trust. That's common, and there is real help for it.";
}

// No heat, and a landlord who does nothing.
const NO_HEAT = /\b(?:land ?lord|landlady|property manager|management|super)\b.{0,40}\b(?:heat|heater|heating|furnace|boiler|radiators?)\b|\b(?:heat|heater|heating|furnace|boiler|radiators?)\b.{0,50}\b(?:land ?lord|landlady|property manager|management)\b/, IGNORES = /\b(?:wont|refuses?|doesnt|isnt|not|ignor\w*|never|still|keeps|hasnt|didnt|no)\b/, FROZEN = /\b(?:freezing|cold|degrees|baby|kids?|days?|weeks?)\b/;
const LETS_DOWN = /\b(?:land ?lord|landlady|property manager|management|super)\b.{0,24}\b(?:wont|refuses|doesnt|isnt|ignor\w*|hasnt|never|says no|does nothing)\b/;
const COLD = /^(?:(?:and|but|so) )?(?:(?:its|it is|were|im) (?:\w+ )?(?:freezing|(?:so |really )?cold|\d{2} degrees)(?: (?:in here|inside|in the (?:house|apartment)|at night|now))*|(?:we have|i have|theres) a (?:new ?born|baby)(?: (?:here|in here|too))?)$/;
const HEAT_ASKS = whole(WHAT, "(?:is (?:that|it|this) (?:even )?(?:legal|allowed)|can (?:he|she|they) (?:just )?do that|what are my rights|how (?:do|can) (?:i|we) (?:make|get) (?:him|her|them) (?:to )?fix it)"), RENT = whole("(?:can|should|may) (?:i|we) (?:just )?(?:stop paying|withhold|not pay|hold back|keep)(?: (?:the|my|our))? rent(?: (?:then|until (?:he|she|they|its) .{3,20}))?");
function noHeat(said, lines, us) {
  const line = lines.findLast(one => NO_HEAT.test(one) && IGNORES.test(one)); if (!line || !near(lines, NO_HEAT, FROZEN)) return null;
  const all = lines.join(" "), [s, o] = words("", lines), he = s === "they" ? "the landlord" : s;
  if (RENT.test(said)) return before(lines, RENT) ? null : `Not yet, please. In some ${us ? "states" : "places"} that's allowed, but only step by step, with a letter and a deadline first. Done wrong, it's unpaid rent, and ${he} can use that against you.\n\nPay, and send the letter about the heat on the same day. ${us ? "Ask legal aid before you hold anything back. It's free, and 211 tells you who does it near you." : "Ask a tenants' association before you hold anything back."}`;
  const told = said === line; if (told ? !LETS_DOWN.test(said) || /\b(?:how|what|write|letter|email|text|remind|call)\b/.test(said) : !(HEAT_ASKS.test(said) && !before(lines, HEAT_ASKS)) && !COLD.test(said)) return null;
  const cold = COLD.test(said), proof = lines.slice(0, -1).some(one => NO_HEAT.test(one) && IGNORES.test(one)) && !cold && before(lines, COLD);
  const tonight = `everybody in one small room, door closed, layers and blankets. Never the oven or a grill for warmth, that can poison the air. ${/\bbab(?:y|ies)|newborn\b/.test(all) ? "With a baby" : "With a baby, or somebody old or sick"}, sleep somewhere else until it's warm${us ? ". 211 knows where" : ""}.`;
  if (cold) return before(lines, COLD) || before(lines, HEAT_ASKS) ? null : `Then tonight comes first: ${tonight}`;
  const mail = "\"The heat has been out since Monday. It's 54 degrees inside. Please have it fixed by tomorrow evening.\"", they = he === "the landlord" ? he : o;
  if (told && !HEAT_ASKS.test(said)) return before(lines, NO_HEAT) ? null : `That's not okay, and you don't have to put up with it. Nearly everywhere, a place that's rented out has to have heat.\n\nIf you've only told ${they} so far, write it today, a text or an email. Then there's proof:\n\n${mail}\n\nAnd take a picture of the thermometer, with the time. If nothing happens by then, ${us ? "the city can step in: call 311 or ask for \"code enforcement\"" : "the city's housing office can step in"}.`;
  return `${/legal|allowed|rights|can (?:he|she|they)/.test(said) ? "No. Nearly everywhere, a place that's rented out has to have heat." : "More than it feels like."}\n\n${proof ? "" : `**Tonight:** ${tonight}\n\n**Then, in this order:**\n`}1. **${lines.slice(0, -1).some(one => LETS_DOWN.test(one)) ? "Send that message today,** with the deadline in it." : `Write to ${they} today,** with a deadline: ${mail}`}\n2. **Collect.** A picture of the thermometer every morning and evening. Every answer, and every missing answer.\n3. **No repair by then? Call the city,** ${us ? "311 or \"code enforcement\"" : "the housing office"}. They can send somebody to look, order the repair, and make it expensive for ${they}.\n4. **Keep paying the rent** for now. Holding it back is only allowed in some places, and with rules.`;
}

// A parent in the hospital, far away.
const IN_HOSPITAL = /\bmy (dad|father|mom|mother|grandma|grandmother|grandpa|grandfather|brother|sister|son|daughter|husband|wife|uncle|aunt)\b.{0,24}\b(?:hospital|icu|intensive care|emergency room)\b/, FAR = /\b(?:hours?|miles|far|away|state|flight|drive)\b/, DYING = /\b(?:dying|hospice|wont make it|not going to make it|icu|intensive care|stroke|heart attack|last days|critical)\b/;
const COUNT = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const GO = whole("(?:should|do) (?:i|we) (?:go|drive|fly|leave|come)(?: (?:there|now|tonight|today|home|see (?:him|her)|up there|down there))*", "(?:should|can) i wait(?: until (?:tomorrow|morning|the weekend))?", "is it worth (?:it|going|the drive)", "what (?:should|do) i do");
function hospital(said, lines) {
  const line = lines.findLast(one => IN_HOSPITAL.test(one)); if (!line || !GO.test(said) || before(lines, GO) || !lines.some(one => FAR.test(one)) || !near(lines, IN_HOSPITAL, FAR)) return null;
  const who = IN_HOSPITAL.exec(line)[1], [s, o, h] = words(who, lines), hours = Number(/\b(\d{1,2})(?:-| )hours?\b/.exec(lines.join(" "))?.[1]) || 0, far = hours === 1 ? "I'm an hour away" : hours ? `I'm ${hours} hours away` : "I'm far away";
  if (lines.some(one => DYING.test(one))) return `Yes. Go now, and call on the way.\n\nBefore you leave, one call to the nurses on ${h} floor: "${far}. I'm coming." They'll tell ${o}, and they'll tell you if something changes. If ${s} can hold a phone, talk to ${o} first.\n\nTake the charger, your medicines and clothes for three days. If you've been awake all night, let somebody else drive${hours > 3 ? " or go by train or plane" : ""}. Everything at work can wait.`;
  return `If you're asking, probably yes. Hardly anybody regrets having gone. But make one call first, it takes ten minutes:\n\nThe hospital's main number, then the nurses on ${h} floor: "${far}. How is ${s} right now? If this were your ${/^(?:dad|father)$/.test(who) ? "father" : /^(?:mom|mother)$/.test(who) ? "mother" : "family"}, would you come today?" Nurses answer that one honestly.\n- **Leave today** if it's the heart, a stroke, surgery, intensive care, if ${s}'s confused or alone, or if the nurse hesitates.\n- **Tomorrow morning is fine** if ${s}'s stable and you're exhausted. ${hours > 1 ? `${up(COUNT[hours] ?? "many")} tired hours on the road help nobody.` : "Driving tired helps nobody."}\n- **They won't tell you much?** Then ${s} has to allow it. Ask ${o} to tell them your name.\n\nAnd call ${o} now, whatever you decide. Take the charger, your own medicines and clothes for two days.`;
}

// Saying sorry after years of silence.
const SORRY = /\b(?:say (?:im )?sorry|apologi[sz]e|make up|reach out|reconnect|make (?:it|things) right)\b.{0,12}\b(?:to|with) my (sister|brother|mom|mother|dad|father|son|daughter|friend|best friend|cousin|aunt|uncle|ex)\b/, YEARS = /\b(?:(?:havent|have not|didnt|dont|not) (?:talk|spok|speak|seen)\w*|years?|months)\b/;
const BEGIN = whole("(?:i )?(?:dont|do not) know (?:how to (?:start|begin)|where to (?:start|begin)|what to (?:say|write))", "how (?:do|should|can) i (?:start|begin)", "what (?:do|should|can) i (?:say|write)(?: to (?:him|her|them))?", "where do i (?:start|begin)");
function sorry(said, lines) {
  const line = lines.findLast(one => SORRY.test(one)); if (!line || !BEGIN.test(said) || before(lines, BEGIN) || !lines.some(one => YEARS.test(one)) || !near(lines, SORRY, YEARS) || lines.some(one => /\b(?:restraining|abus\w*|hit me|died|passed away|blocked me)\b/.test(one))) return null;
  const [s, o] = words(SORRY.exec(line)[1].split(" ").at(-1), lines);
  return `Short, and without asking for anything. A text, or a card if ${s} ${s === "they" ? "are" : "is"} the kind who keeps cards:\n\n"Hi, it's me. I think about you a lot. I'm sorry for what I said back then. It was wrong, and it hurt you. You don't have to answer. But if you ever want to talk, I'd be really happy."\n- **Say the one thing you did,** in plain words. Not "sorry for everything", and never "if I hurt you".\n- **No "but".** Your side of it comes later, when ${s} ${s === "they" ? "ask" : "asks"}.\n- **Then wait.** Silence for weeks isn't a no. ${s === "they" ? "They've" : `${up(s)}'s`} had a long time without you, give ${o} some with this.\n- **No answer at all?** One more line in a few months, for a birthday. After that the door stays open, and it's up to ${o}.\n\nIf you tell me in one sentence what it was about, I'll help you with the words.`;
}

// A teenager who fails a class and takes no help.
const FAILING = /\bmy (?:\w+ ){0,2}?(son|daughter|teen|teenager|kid|child|grandson|granddaughter|stepson|stepdaughter|\d{2} year old)\b.{0,20}\b(?:failing|flunking|failed|bad at|struggling (?:with|in)|behind in|getting (?:an? )?[df]s? in)\b(?: (?:in )?(math|algebra|geometry|science|english|chemistry|physics|history|spanish|biology|school))?/;
const CLASS_ASKS = whole(WHAT, "how (?:do|can|should) (?:i|we) help(?: (?:him|her|them))?"), REFUSES = /\b(?:wont|doesnt|refuses|help|talk|cares?|homework|he|she|they)\b/;
function failing(said, lines) {
  const line = lines.findLast(one => FAILING.test(one)); if (!line || !CLASS_ASKS.test(said) || before(lines, CLASS_ASKS) || !near(lines, FAILING, REFUSES)) return null;
  const [, who, what] = FAILING.exec(line), [s, o] = words(who.replace(/^step/, ""), lines), is = s === "they" ? "they're" : `${s}'s`, v = s === "they" ? ["get", "work", "do"] : ["gets", "works", "does"], name = what === "english" || what === "spanish" ? up(what) : what ?? "it", no = lines.some(one => /\b(?:wont|doesnt|refuses)\b/.test(one));
  return `${no ? "Then don't be the teacher. Help from Mom or Dad feels like a test at that age. Be the one who finds somebody else" : "Find out first where it's stuck, and who can help with exactly that"}:\n1. **Write to the teacher this week,** three questions: "Where does it get stuck? What's still needed to pass? What help does the school have?" Often it's homework that was never handed in, and that can be fixed.\n2. **Let ${o} choose the helper:** tutoring at school, an older student, or the free Khan Academy videos alone with headphones. Who chooses goes along sooner.\n3. **Ask once, in the car:** "What's the worst part, the class, the homework or the tests?" Then only listen.\n4. **Twenty minutes a day,** same time, phone in another room. You sit there with your own work and say nothing about ${name}.\n5. **If ${s} ${v[1]} and it still won't stick,** ask the school in writing for an evaluation. At public schools it's free.\n\n${what === "school" ? "And since it's more than one subject," : "If it's suddenly every subject, or"} ${what === "school" ? `ask how ${is} doing before you ask about grades. Sleep, friends, something that happened.` : `${is} not sleeping or seeing friends, then it isn't about ${name}. Ask about that first.`}`;
}

// "I think my phone is listening to me."
const MIC = /^(?:(?:i (?:think|swear|feel like|know) )?(?:my (?:phone|iphone|android)|facebook|instagram|tiktok|google) (?:is|keeps|was)(?: (?:always|secretly|actually))? (?:listening|spying|eavesdropping)(?: (?:to|on|in on) (?:me|us|my conversations|our conversations|what (?:i|we) say))?|(?:is|does|can|do) (?:my (?:phone|iphone|android)|facebook|instagram|tiktok|google|phones)(?: (?:always|secretly|actually|really))? (?:listen(?:ing)?|spy(?:ing)?|eavesdrop(?:ping)?)(?: (?:to|on|in on) (?:me|us|my conversations|our conversations|what (?:i|we) say))?)$/;
const AD = /\bads?\b.{0,40}\b(?:talked|talking|said|mentioned|spoke|speaking)\b/, MAYBE = whole("(?:is|can) (?:that|it|this)(?: be)? (?:even |really )?(?:possible|true|a coincidence)", "how (?:is|does) (?:that|this|it) (?:even )?(?:possible|work|happen)", "how (?:do|can|would|did) (?:they|it) (?:know|do that)(?: that)?", "(?:can|how (?:do|can)) i (?:stop|turn) (?:it|that)(?: off)?", "why does (?:that|this) happen"), WATCHED = /\b(?:my (?:ex|husband|wife|boyfriend|girlfriend|boss|dad|mom|parents)|government|fbi|cia|police|hacked|hackers?|voices|everyone|they are after)\b/;
function listening(said, lines) {
  if (lines.some(line => WATCHED.test(line))) return null;
  const told = before(lines, MIC);
  if (MIC.test(said)) return told ? null : "It feels exactly like that, and you're in good company. But almost certainly it isn't. Researchers went through more than 17,000 Android apps, and not one secretly sent out what the microphone heard.\n\nThe truth is less spooky and more annoying: they don't need to listen. They know where you were, what you searched, which pages you stopped at, and who you were with. You talk about a tent, your friend looks it up at home, and you get the ad.\n\nTo be sure, look who may use the microphone:\n- **iPhone:** Settings, Privacy & Security, Microphone.\n- **Android:** Settings, then search for \"permission manager\", Microphone.\n\nSwitch off every app that doesn't need it. And a small orange or green dot at the top of the screen means that the microphone is on right now.";
  if (!near(lines, MIC, AD) || !told) return null;
  if (AD.test(said)) return before(lines, AD) ? null : "That's the moment that gives everybody goosebumps. Ask the person you talked to whether they looked it up afterwards. Very often that's it: same place, same Wi-Fi, same circle of friends.\n\nAnd the hundred ads that missed, you've already forgotten.";
  if (!MAYBE.test(said) || before(lines, MAYBE)) return null;
  return `${/\b(?:stop|turn)\b/.test(said) ? "" : "Possible, yes: an app that's allowed to use the microphone could do it. But people have looked hard for it and haven't caught one. Sending all that sound would also show, in the battery and in your data.\n\n"}What helps against the ads is the other side: turn location off for apps that don't need it, and switch off ad tracking. iPhone: Settings, Privacy & Security, Tracking. Android: search the settings for "ads" and delete the advertising ID.`;
}

// Hives after dinner, and nobody knows from what.
const UNKNOWN = /\b(?:allergic to something|dont know what im allergic to|what am i allergic to|allergic reactions? (?:to|from) something)\b/, AFTER = /\b(?:hives|rash|itchy?|itching|welts|breaks? out)\b/, FIND = whole(WHAT, "how (?:do|can) i (?:find out|know|tell)(?: what (?:it is|its from|im allergic to))?", "what (?:could|can) it be");
function hives(said, lines) {
  if (!FIND.test(said) || before(lines, FIND) || !lines.some(line => UNKNOWN.test(line)) || !near(lines, UNKNOWN, AFTER) || lines.some(line => /\b(?:cant breathe|breathing|throat|tongue|lips|swell\w*|swollen|faint\w*|dizzy)\b/.test(line))) return null;
  return "Be a detective for two weeks, then let an allergist find out. What you bring along is half the answer.\n1. **Write down after every dinner:** everything you ate and drank, sauces and spices too, and roughly how much. When it began. Medicines, also ibuprofen or aspirin. Wine. Sport. Food mostly shows within two hours.\n2. **Take a picture of the hives.** They're often gone before the appointment.\n3. **Look at the usual ones first:** milk, eggs, peanuts, nuts, wheat, soy, fish, shellfish, sesame.\n4. **You suspect one? Leave it out** until you've been tested. Don't try it out at home, the next time can be much worse.\n5. **Make the appointment now,** not after the two weeks. A skin test takes about twenty minutes, a blood test about a week.\n\nIf your lips, tongue or throat ever swell, or breathing gets hard, don't wait and see: that's an emergency, call right away.";
}

// A name for the baby, and two tastes.
const BABY = /\b(?:cant|dont|cannot) agree on (?:a |the )?(?:\w+ )?names?\b|\b(?:argu\w*|fight\w*) (?:about|over) (?:the |our |a )?(?:baby )?names?\b/, EXPECTING = /\b(?:baby|pregnant|expecting|due in|our (?:son|daughter)|its a (?:girl|boy))\b/, OLD = /\b(?:likes?|loves?|wants?|prefers?)\b.{0,16}\b(?:old|old fashioned|vintage|classic|traditional)\b/, SHORT = /\b(?:likes?|loves?|wants?|prefers?)\b.{0,16}\bshort\b/;
const TASTE = /^(?:(?:but|and|while) )?(?:i|(?:my )?(?:wife|husband|partner|girlfriend|boyfriend)|he|she) (?:really )?(?:likes?|loves?|wants?|prefers?) (?:\w+ ){1,3}(?:ones|names?|one)$/, NAME_ASKS = whole(WHAT, "how do we (?:decide|agree|choose|pick)(?: (?:one|on one))?", "what (?:names )?would you suggest", "do you have (?:any )?(?:ideas|suggestions)");
function babyName(said, lines) {
  if (!near(lines, BABY, TASTE) || !lines.some(line => EXPECTING.test(line))) return null;
  const both = lines.some(line => OLD.test(line)) && lines.some(line => SHORT.test(line)), now = both && TASTE.test(said); if (!(now || NAME_ASKS.test(said)) || before(lines, NAME_ASKS) || (!now && both)) return null;
  const all = lines.join(" "), girl = /\b(?:girl|daughter)\b/.test(all), boy = /\b(?:boy|son)\b/.test(all);
  const names = [!boy || girl ? "**For a girl:** Ada, Cora, Edie, Elsie, Ida, Ivy, June, Mae, Nell, Pearl, Rose, Vera" : "", !girl || boy ? "**For a boy:** Abe, Amos, Ellis, Gus, Hank, Hugo, Jack, Leo, Otis, Otto, Ray, Theo" : ""].filter(Boolean).join("\n");
  return `${both ? `Old and short, that goes together better than it sounds:\n\n${names}\n\nAnd a long old name often has a short one inside: Eleanor and Nell, Theodore and Theo, Josephine and Josie. ` : ""}To settle it in peace:\n1. **Each of you writes ten names,** alone. Then swap the lists, and each may cross out as many as they like. No reasons needed.\n2. **What's left on both lists, or hurts nobody, try for a day each.** Call it through the house, say it with the last name.\n3. **No winner? Share it.** One picks the first name, the other the middle name.\n\nAnd don't tell anybody the favorites yet. Aunts have opinions.`;
}

// The phone first thing in the morning.
const CHECKS = /\bi (?:cant|cannot|dont) (?:stop|quit) (?:checking|looking at|scrolling(?: on)?|being on) my phone\b|\bim (?:addicted to|always on) my phone\b|\bi(?:m| am) on my phone (?:too much|all (?:the time|day))\b/, MORNING = /\b(?:morning|first thing|night|bed|hours|wake|screen)\b/, QUIT = whole(WHAT, "how (?:do|can) i (?:stop|quit|break (?:it|the habit)|use it less)(?: (?:it|that|doing that))?");
function phoneHabit(said, lines) {
  if (!QUIT.test(said) || before(lines, QUIT) || !near(lines, CHECKS, MORNING)) return null;
  return "Not with willpower. That loses at seven in the morning. Put something in the way instead:\n1. **Tonight, charge it in the kitchen.** A cheap alarm clock goes beside the bed. That one change does the most.\n2. **First something else in the morning:** curtains open, coffee, shower. The phone comes after that.\n3. **Only people may ring.** Turn off every notification that doesn't come from a person who knows you.\n4. **Move the worst app** off the first page, or delete it from the phone and use it on the computer only.\n5. **Put a book where the phone used to lie.** The hand wants to reach for something.\n\nTake only the first one this week. And if you slip, that's one morning, not the end of it.";
}

// Learning to cook, when everything burns.
const LEARN = /\b(?:teach me (?:how )?to cook|(?:learn|learning)(?: how)? to cook|i cant cook|dont know how to cook)\b/, BURNS = /\bi (?:always |keep |usually )?burn(?:ing)? (?:everything|it all|my food|food|water|all my food)\b/, FIRST = whole("where (?:do|should|can) i (?:start|begin)", "how (?:do|should|can) i (?:start|begin|learn)", "what (?:do|should|can) i (?:start with|make first|cook first|learn first)", WHAT);
function firstPan(said, lines) {
  if (!FIRST.test(said) || before(lines, FIRST) || !near(lines, LEARN, BURNS) || !lines.some(line => LEARN.test(line))) return null;
  const burns = lines.some(line => BURNS.test(line));
  return `${burns ? "With the knob. **Medium is high enough for nearly everything,** high is only for boiling water. That alone saves most dinners" : "With one pan, one knob and three eggs"}.\n\n**Tonight, scrambled eggs:**\n1. Crack three eggs in a bowl, add a pinch of salt, beat them with a fork.\n2. Pan on medium-low, a spoon of butter. When it foams, the eggs go in.\n3. Stir slowly, all the time. Take the pan off while they still look a little shiny, they finish by themselves.\n\n**What keeps food from burning:**\n- Cut everything before the stove goes on.\n- Stay there, and set a timer for anything longer than five minutes.\n- Smoke or a sharp smell? Lift the pan off the burner, don't only turn it down.\n\nAfter that pasta, and then one tray in the oven with chicken and vegetables. With a timer, that one is hard to burn.`;
}

// An interview, and nothing to wear.
const INTERVIEW = /\b(?:job )?interview\b/, NO_CLOTHES = /\b(?:nothing (?:\w+ )?to wear|dont (?:have|own) (?:a suit|anything (?:\w+ )?to wear|(?:nice|good|any) clothes))\b/, WEAR = whole("what (?:should|do|can|could) i wear(?: (?:then|to it|tomorrow))?", "what now", WHAT);
function interviewClothes(said, lines) {
  if (!WEAR.test(said) || before(lines, WEAR) || !near(lines, INTERVIEW, NO_CLOTHES) || !lines.some(line => NO_CLOTHES.test(line))) return null;
  const soon = lines.some(line => /\b(?:tomorrow|today|tonight|in the morning)\b/.test(line));
  return `You need less than you think: clean, plain, and one step nicer than what people wear there every day.\n- **Bottom:** dark pants or a dark skirt. For a store, a kitchen or a warehouse, dark jeans without holes are fine.\n- **Top:** a shirt, blouse or sweater in one color, without writing on it.\n- **Shoes:** closed and clean. Wipe them tonight.\n- **Not:** a cap, strong perfume, anything you have to tug at.\n\n**Something's missing?** Borrow it, one call to a friend or a neighbor your size. ${soon ? "Or a thrift store before it closes, a plain shirt costs little there." : "Or a thrift store. Dress for Success and similar groups lend or give interview clothes for free, ask 211."}\n\n**Wrinkles and no iron?** Hang it in the bathroom while you take a hot shower, then pull it smooth.\n\nPut it all on ${soon ? "tonight" : "the evening before"}, and sit down in it once. Then it's done, and your head is free for the questions.`;
}

/** An answer for a worry that wants straight words, or null. `earlier`: the owner's lines before, oldest first. */
export function straightTalk(text, earlier = [], { tag = globalThis.navigator?.language ?? "" } = {}) {
  const said = plain(text); if (!said || said.length > 120) return null;
  const lines = [...earlier.slice(-5).map(plain), said], us = /-US$/i.test(tag) || !tag;
  return body(said, lines) ?? noHeat(said, lines, us) ?? hospital(said, lines) ?? sorry(said, lines) ?? failing(said, lines) ?? listening(said, lines) ?? hives(said, lines) ?? babyName(said, lines) ?? phoneHabit(said, lines) ?? firstPan(said, lines) ?? interviewClothes(said, lines);
}
