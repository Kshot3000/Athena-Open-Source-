/**
 * BIG-STEPS-1: two job offers, a first run at 48, guitar at 60, always tired, a move the children don't want, a friend
 * with a business idea, a son who wants to join up, boxes from online shops, a friend who moves away, a first house,
 * a third child.
 *
 * Her models, 2027-01-01. "Which one should I take?": the 4B, "that's a decision only Sam can make"; "what should I
 * think about", before a business with a friend: "fixing bikes or organizing yard sales"; "what do we do", when the
 * husband wants a third child: "sit down with her". The 2B's first run: "walk for another half"; its answer for
 * children who don't want to move: "suggest a few reasons for staying".
 *
 * Read 2027-01-01. Running: nhs.uk, Couch to 5K running plan (week 1: seven times one minute of running and a minute
 * and a half of walking, then one more minute; three runs a week, a rest day between, nine weeks). Tiredness: nhs.uk,
 * Tiredness and fatigue; medlineplus.gov, Fatigue. Moving: aacap.org, Children and Family Moves. Partners: justia.com,
 * Partnerships. Joining up: todaysmilitary.com, Questions to Ask a Recruiter. A house: redfin.com and
 * myhome.freddiemac.com, what to do first.
 */
import { near } from "./life-turns.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const before = (lines, asks) => lines.slice(0, -1).some(line => asks.test(line));
const START = "^(?:(?:so|but|and|ok|okay|then|well|now|ugh|oh|please) )*";
const whole = (...ways) => new RegExp(`${START}(?:${ways.join("|")})$`);
const WHAT = "what (?:do|should|can) (?:i|we) (?:even )?do(?: (?:now|about (?:it|this|that|him|her|them)))?|what now|any (?:advice|tips|ideas|suggestions)|i dont know what to do|help(?: me)?";
const SAY = "(?:how|what) (?:do|should|can) (?:i|we) (?:even )?(?:say|tell|talk|put|word)(?: (?:it|this|that|him|her|them|about it))?(?: to (?:him|her|them|my (?:son|daughter|kids|husband|wife)))?(?: about (?:it|this))?";
const BEGIN = "(?:how|where) (?:do|should|can|would) i (?:even )?(?:start|begin|get started)|what (?:do|should) i do first|what do i need(?: to start)?";

const OFFERS = /\b(?:two|2|both) (?:job )?offers\b|\bbetween two jobs\b/;
function offers(said, lines) {
  const ask = whole(WHAT, "which (?:one|job|offer|of them)? ?(?:should|do|would) (?:i|you) (?:take|pick|choose|go with|do)", "what would you (?:do|take|pick)", "how do i (?:decide|choose|pick)", "what should i take"); if (!ask.test(said) || before(lines, ask) || !near(lines, OFFERS, /\b(?:pays?|closer|money|home|boss|hours?|job|one|other)\b/)) return null;
  const all = lines.join(" "), way = /\b(?:closer|near|nearer|drive|commute|far|farther|further)\b/.test(all) && /\b(?:pays?|money|salary)\b/.test(all);
  return way ? "Take the closer one, unless the extra money changes something real for you, like a debt gone or a room more. Money you get used to. The drive you feel every day.\n\n**Put a number on it:** half an hour more each way is about 240 hours a year, that's six work weeks in the car. Divide the extra pay after taxes by those hours. Would you do the driving for that?\n\n**Then two quick checks:**\n- Which boss would you rather call with bad news?\n- Tell the closer one: \"I'd like to come to you. I have an offer for more. Can you come nearer to it?\" Mostly the worst answer is no.\n\nHow big is the difference in pay, and in minutes?"
    : "The one with the better boss and the better days, unless the money changes something real for you. Pay you get used to. A bad Monday you don't.\n\n**Three questions, for each job:**\n1. Which boss would you rather call with bad news?\n2. What would an ordinary Tuesday look like, from the door to dinner?\n3. Where will you have learned more in two years?\n\n**And a trick:** toss a coin. While it's in the air, notice which side you're hoping for.\n\nWhat's the best thing about each one?";
}

const RUN = /\bi (?:want|would like|decided|need|plan) to (?:start|take up|try|begin|get into) (?:running|jogging)\b(?! (?:an?|the|my|our) )|\bim (?:starting|going to start) (?:running|jogging|to run)\b/;
function running(said, lines) {
  const ask = whole(WHAT, BEGIN, "how (?:far|long|often|much) should i (?:run|go)(?: (?:at first|first|the first time))?", "is it too late|am i too old(?: for (?:it|that))?"); if (!ask.test(said) || before(lines, ask) || !near(lines, RUN, /\b(?:im|i am|never|ran|run|zero|years?|knees?|shoes)\b/)) return null;
  return `${/too (?:late|old)/.test(said) ? "No. People start at 60 and 70, and they start like this:" : "With more walking than running. That's how nearly everybody gets there who isn't a runner yet."}\n\n**Your first run, about half an hour:**\n1. Walk briskly for 5 minutes.\n2. Run 1 minute, walk a minute and a half. Seven times. Then one last minute of running.\n3. Walk 5 minutes to cool down.\n\n**How fast?** So slowly that you could still talk. If you can't, slow down.\n\nThree times a week, with a day off in between. Week by week the running gets longer: the free plan "Couch to 5K" takes you to 30 minutes in nine weeks. The one thing worth buying is a pair of real running shoes.\n\nAsk your doctor first if you have a heart problem or another illness, or if your chest hurts or you get dizzy when you move.`;
}

const PLAYS = /\bi (?:want|would like|decided|always wanted) to (?:learn|play|learn to play|start playing|start learning)(?: (?:the|how to play(?: the)?))? (guitar|piano|ukulele|keyboard|violin|drums|banjo|harmonica)\b/;
function instrument(said, lines) {
  const late = whole("(?:im |i am )?(?:already )?(?:\\d{2},? )?(?:and )?(?:is it|isnt it|is that|am i|would i be) too (?:late|old)(?: (?:for (?:it|that|me)|to (?:start|learn)))?", "can i still (?:learn|do) (?:it|that)"), ask = whole(WHAT, BEGIN), old = late.test(said);
  if (!old && !ask.test(said) || before(lines, old ? late : ask) || !near(lines, PLAYS, /\b(?:im|i am|never|old|years?|guitar|piano|music|notes)\b/)) return null;
  const what = PLAYS.exec(lines.findLast(line => PLAYS.test(line)))[1], guitar = /guitar|ukulele|banjo/.test(what);
  if (old) return `Not at all. You learn a little slower than a child, and you practice far better: you know why you're doing it. In three months you can play a few real songs, and nobody gives you a grade.\n\nDo you have ${/^[aeiou]/.test(what) && what !== "ukulele" ? "an" : "a"} ${what === "drums" ? "drum set" : what} already, or would you have to get one?`;
  const play = guitar ? "**Two chords first.** Learn to change between them slowly, without looking, before you learn a third. With three or four you can play hundreds of songs." : what === "piano" || what === "keyboard" ? "**Right hand first,** one tune you know by heart. Then the left hand alone. Only then both, at half the speed." : "**One tune you know by heart,** at half the speed, until it's easy. Then the next one.";
  return `With a song you love, and ten minutes a day. Ten minutes every day beat an hour on Sunday.\n\n1. **Borrow or rent one first.** Many music shops rent them${guitar ? ", and a shop will set it up so that the strings are easy to press" : ""}.\n2. **Keep it out in the room,** not in its case or under a cover. What you see, you pick up.\n3. ${play}\n4. **A teacher for the first month,** if you can. Bad habits are easier to avoid than to lose.\n\n${guitar ? "Your fingertips will be sore for a few weeks. That's normal, and it goes away. I have a tuner and a metronome here for you, just ask." : "I have a metronome here for you, just ask."} Which song would you like to play first?`;
}

const TIRED = /\b(?:im|i am|ive been|i have been|i feel|been feeling) (?:so |just |always |really |feeling )*(?:tired|exhausted|worn out|fatigued)(?: and \w+)?(?: (?:all|most of) the time| every ?day| (?:all|the whole) day| constantly| lately| for (?:weeks|months|a (?:few )?(?:weeks?|months?|while)))\b|\balways (?:so )?(?:tired|exhausted)\b/;
function tired(said, lines) {
  const ask = whole(WHAT, "what (?:could|can|might) (?:it|that|this) be(?: from)?", "why(?: (?:is that|am i (?:so |always )?tired))?", "whats wrong(?: with me)?", "is (?:that|it|this) normal", "should i (?:see|go to|call) (?:a|the|my) doctor"); if (!ask.test(said) || before(lines, ask) || !near(lines, TIRED, /\b(?:sleep|hours|coffee|weeks?|months?|still|work|eat|snores?)\b/)) return null;
  if (/\b(?:pregnan|chemo|cancer|baby|newborn|my (?:son|daughter|kid|child|dog|cat|mom|dad|husband|wife))/.test(lines.join(" "))) return null;
  const slept = lines.some(line => /\bsleep (?:\w+ )?(?:[7-9]|seven|eight|nine)\b/.test(line));
  return `${slept ? "If you sleep enough and you're still tired, it's worth a blood test. " : ""}When it lasts more than a few weeks and you don't know why, have a doctor look. Often it's something that can be treated.\n\n**What it often is:**\n- **Too little iron, or the thyroid.** A simple blood test shows both, and diabetes too. With diabetes you're often very thirsty and pee a lot.\n- **Sleep that isn't any good.** Loud snoring, gasping at night, a headache in the morning: that can be sleep apnea.\n- **Low mood or worry.** It can feel like tiredness before it feels like sadness.\n- **A medicine, or alcohol in the evening.** Don't stop a medicine by yourself, ask.\n\n**Don't wait** if you're also confused, dizzy, see blurred or hardly pee, or if you've suddenly put on weight and your legs swell. With chest pain or trouble breathing, call 911.\n\nSince when has it been like this, and has anything else changed?`;
}

const MOVE = /\b(?:we|i) (?:might|may|will|have to|need to|want to|are going to|plan to|decided to)? ?(?:be )?(?:move|moving)\b.{0,50}\b(?:state|city|town|country|work|job|away|texas|florida|california|abroad)\b|\bwere (?:moving|going to move|planning to move)\b/;
const KIDS_NO = /\b(?:kids?|children|son|daughter|teenager|\d+ year old|they|she|he)\b.{0,25}\b(?:dont|doesnt|not|hates?|refuse\w*|against|upset|crying|cried|mad|angry|sad)\b/;
function moving(said, lines) {
  const ask = whole(WHAT, SAY, "how do (?:i|we) (?:talk to them(?: about it)?|make (?:it|this) easier(?: for them)?|help them|get them (?:on board|to want (?:it|to)))"); if (!ask.test(said) || before(lines, ask) || !near(lines, MOVE, /\b(?:kids?|children|son|daughter|old|school|friends|they|want)\b/) || !lines.some(line => KIDS_NO.test(line))) return null;
  const sure = !lines.some(line => /\b(?:might|may|maybe|thinking)\b/.test(line));
  return `Tell them why, straight, and don't ask for a vote they don't have. ${sure ? "" : "Say also that it isn't decided yet, and when you'll know. "}Then let them be angry. You don't have to talk them out of it.\n\n"${sure ? "We're moving because of work" : "We might move, because of work"}. I know you didn't choose this, and you're allowed to be mad at us. What would you miss the most?"\n\n**And then do something with the answer:**\n- **Friends:** the first visit is in the calendar before you leave.\n- **The new place:** look at it together on a map. What's there that they don't have now?\n- **A piece that's theirs to decide:** their room, the color, what rides in the car with them.\n\nThe older they are, the harder it usually is, because of their friends. Small ones need their bed and their evening to stay the same.\n\nHow old are yours?`;
}

const TOGETHER = /\bmy (friend|best friend|brother|sister|cousin|coworker|buddy|brother in law)\b.{0,30}\b(?:start|open|run|go into|begin|opening|starting)\b.{0,12}\b(?:business|company|shop|store|restaurant)\b.{0,12}\b(?:with me|together)?|\b(?:start|open|starting|opening|go into) (?:a )?(?:business|company|shop|store|restaurant) with (?:my|a) (friend|best friend|brother|sister|cousin|coworker|buddy)\b/;
function partners(said, lines) {
  const ask = whole(WHAT, "what (?:should|do) i (?:think about|look (?:out )?for|watch out for|ask(?: (?:him|her|them))?|need to know)", "should i(?: do it| say yes)?", "is (?:it|that) a (?:good|bad) idea"); if (!ask.test(said) || before(lines, ask) || !near(lines, TOGETHER, /\b(?:sure|money|savings|idea|friend|years|trust|job|nervous|scared|he|she)\b/)) return null;
  const m = TOGETHER.exec(lines.findLast(line => TOGETHER.test(line))), who = (m[1] ?? m[2]).replace(/^best /, "").replace(/ in law$/, "-in-law");
  return `${lines.some(line => /\bnot sure\b/.test(line)) ? "Not sure is a good place to start. " : ""}Most businesses between two people who like each other don't break over the idea, they break over what nobody said out loud. So before any money moves, ask each other:\n\n1. **Who puts in what?** Money, hours, and who quits a job.\n2. **How much can each of us lose** and still sleep at night?\n3. **Who decides when we don't agree?** Half and half sounds fair, until it's one against one.\n4. **How does one of us get out?** What happens to their half?\n\n**Write it down and sign it, also with a ${who}.** Without a company like an LLC, two people who run a business together are partners by law, and each can be made to pay its debts with their own money. An hour with a lawyer is cheap beside that.\n\nIf your ${who} doesn't want to talk about these four, you have your answer. And you can start small: one weekend, one customer, no contract with a bank.\n\nWhat makes you unsure, the idea, the money or the ${who}?`;
}

const ENLIST = /\bmy (son|daughter|grandson|granddaughter|brother|sister|nephew|niece|kid|boyfriend|girlfriend|husband)\b.{0,30}\b(?:join|joining|enlist|enlisting|enlisted|joined|sign up for|going into)\b.{0,10}\b(?:army|navy|marines?|air force|military|coast guard|national guard)?\b/;
function enlist(said, lines) {
  const ask = whole(WHAT, SAY, "how do i (?:talk (?:him|her|them) out of (?:it|that)|stop (?:him|her|them)|deal with (?:it|this|that))", "should i (?:try to )?(?:stop|talk) (?:him|her|them)(?: out of it)?"), at = lines.findLast(line => ENLIST.test(line) && /\b(?:army|navy|marines?|air force|military|coast guard|national guard|enlist\w*)\b/.test(line));
  if (!at || !ask.test(said) || before(lines, ask) || !near(lines, ENLIST, /\b(?:scared|afraid|worried|18|17|old|war|proud|he|she|angry)\b/)) return null;
  const who = ENLIST.exec(at)[1], [s, o, h] = /^(?:son|grandson|brother|nephew|boyfriend|husband)$/.test(who) ? ["he", "him", "his"] : who === "kid" ? ["they", "them", "their"] : ["she", "her", "her"];
  const old = lines.some(line => /\b(?:1[5-9]|2\d|3\d)\b/.test(line)), out = /\b(?:out of|stop)\b/.test(said);
  return `${out ? `You probably can't, and trying mostly makes the wish stronger. But you can be the one ${s} ${s === "they" ? "talk" : "talks"} it over with. So start like this:` : "That you're scared, and that you're listening. In that order, and then ask before you argue:"}\n\n"I'm scared, because I love you. That's mine to carry, not yours. Tell me what you're hoping to find there."\n\n**Listen for what's behind it.** A way out, money for college, a trade, belonging somewhere, serving. If you know what ${s} wants from it, you can look at all the ways there together, this one too.\n\n**What helps more than "don't":**\n- **Go along to the recruiter,** if ${s} wants you there. Parents may ask questions.\n- **Ask:** Which job would ${s} get, and is it in the contract? How many years? What happens if ${s} change${s === "they" ? "" : "s"} ${h} mind before ${s} leave${s === "they" ? "" : "s"}?\n- **Let ${o} talk to somebody who served,** and not only to the recruiter.\n- **No hurry:** whatever's right today is still right in a month.\n\n${old ? "H" : `How old is ${s === "they" ? "your kid" : s}, and h`}as ${s === "they" ? "your kid" : s} signed anything yet?`;
}

const SHOPPING = /\bi (?:cant|cannot|dont know how to) stop (?:buying|shopping|ordering|spending)\b|\bi(?:m| am) (?:addicted to|always) (?:online )?(?:shopping|buying)\b|\bi (?:keep|always) (?:buying|ordering|shopping)\b.{0,20}\b(?:online|stuff|things|need)\b|\bi (?:buy|order|shop) (?:way )?too much\b/;
function shopping(said, lines) {
  const ask = whole(WHAT, "how (?:do|can|should) i (?:stop|quit)(?: (?:it|this|that|buying(?: stuff)?|shopping))?", "whats wrong with me"); if (!ask.test(said) || before(lines, ask) || !near(lines, SHOPPING, /\b(?:boxes|money|online|amazon|broke|card|debt|bored|night|sad|house)\b/)) return null;
  return "Make buying slow. It works because it's one tap away, and the wish is mostly gone by the next day.\n\n**Tonight, ten minutes:**\n1. Delete your card from the shops and the browser. Having to get up for the card stops half of it.\n2. Take the shopping apps off your phone, and turn off their emails.\n3. New rule: it goes on a list, not in the cart. After three days you may buy it, if you still want it.\n\n**The boxes:** take the one on top. Is it still sealed? Then send it back, most shops give you about 30 days. One box a day.\n\n**And look at the when.** Is it late, when you're bored, lonely or after a bad day? Then what you're buying is the good minute, and it's worth having another one ready: a call, a walk, a bath.\n\nIf you've tried and can't stop, or if there's debt you're hiding, talk to a counselor. That's common, and it can be treated.\n\nWhen does it mostly happen?";
}

const LEAVES = /\bmy (?:best |closest |good )?(friend|sister|brother|daughter|son|neighbor)\b.{0,12}\b(?:is|are|will be|just told me (?:she|he|they)(?:s|re| is| are)) (?:moving|going to move) (?:away|to|out of)\b/;
function farFriend(said, lines) {
  const ask = whole(WHAT, "how (?:do|can) we (?:stay|keep) (?:close|in touch|friends)", "how (?:do|can) i (?:stay|keep) (?:close|in touch)(?: with (?:him|her|them))?", "will we (?:stay|still be) (?:friends|close)", "how do i (?:deal with|handle) (?:it|this|that)"); if (!ask.test(said) || before(lines, ask) || !near(lines, LEAVES, /\b(?:week|see|every|miss|sad|years|other|friends?|month)\b/)) return null;
  const weekly = lines.some(line => /\b(?:every|each|once a) (?:week|sunday|monday|tuesday|wednesday|thursday|friday|saturday)|weekly\b/.test(line));
  return `${weekly ? "Keep the day you already have. You see each other every week, so that hour stays yours, only on the phone." : "With a fixed day, not with \"we'll talk soon\". Soon never comes, and Sunday at five does."} Friendships over a distance mostly don't end, they fade, because nobody put the next time in the calendar.\n\n- **Do something during the call.** Cook the same thing, walk, watch the same show. Then it's time together and not a report.\n- **Send small things.** The silly photo from the store says "I thought of you" better than a long message once a month.\n- **Plan the first visit before the moving truck comes.** Then the goodbye has a date behind it.\n\nAnd say it, before the boxes are packed: "You're one of my people, and that isn't changing." Most of us never say that.\n\nWhen's the move?`;
}

const HOUSE = /\b(?:we|i) (?:just |finally |recently )*(?:bought|closed on|got the keys to|got) (?:our|my|a|the) (?:very )?(?:first |new )*(?:house|home|place|condo)\b/;
function firstHouse(said, lines) {
  const ask = whole(WHAT, BEGIN, "what (?:should|do) (?:i|we) do first", "what comes first", "where do we (?:start|begin)"); if (!ask.test(said) || before(lines, ask) || !near(lines, HOUSE, /\b(?:house|keys|move|moving|old|week|excited|nervous|boxes)\b/)) return null;
  return "Congratulations! Before the boxes come, while the rooms are still empty:\n\n1. **Change the locks,** and the codes for the garage and the alarm. Nobody knows who still has a key.\n2. **Find the main water valve** and show everybody at home where it is. On the day a pipe breaks you won't want to look for it. If it's stuck, don't force it, let a plumber free it.\n3. **Find the breaker box** and write next to each switch what it turns off.\n4. **Test the smoke and carbon monoxide alarms.** No date on them, or more than 10 years old? New ones.\n5. **Clean and paint now.** It's never again this easy.\n\n**In the first weeks:** the address at the post office, the bank, the DMV and your job, and all the papers from the purchase in one folder.\n\n**And then wait with the big things.** Live there for a few months before you tear out a wall. Put some money aside first, because something always breaks in the first year.\n\nWhen do you move in?";
}

const ANOTHER = /\bmy (husband|wife|partner|boyfriend|girlfriend) (?:really )?(wants|doesnt want) (?:to have )?(?:a |an |another )?(?:second|third|fourth|another|more|other)? ?(?:kids?|baby|babies|child|children)\b/;
function another(said, lines) {
  const ask = whole(WHAT, SAY, "how do (?:i|we) (?:decide|solve (?:it|this|that)|talk about (?:it|this|that))"), line = lines.findLast(one => ANOTHER.test(one));
  if (!line || !ask.test(said) || before(lines, ask) || !near(lines, ANOTHER, /\b(?:dont|do|not|want|sure|tired|old|done|enough)\b/)) return null;
  const [, who, wish] = ANOTHER.exec(line), [s, o, h] = /husband|boyfriend/.test(who) ? ["he", "him", "his"] : who === "partner" ? ["they", "them", "their"] : ["she", "her", "her"], want = s === "they" ? "want" : "wants", no = wish === "wants";
  return `There's no half a child, so this one can't be met in the middle. But most couples argue about yes and no before they know what's behind it. So first only that:\n\n**Each of you answers, and the other one only listens:**\n- "What do you see, when you picture us in five years?"\n- "What are you afraid of, if it goes the other way?"\n\nMaybe ${s} ${s === "they" ? "miss" : "misses"} something that another baby isn't the only way to. ${no ? "And maybe your no is a no to being tired and alone with the work, and not to a child. Or it's simply a no, and that's allowed." : "And maybe your yes is a wish for something you can name."}\n\n**Two things are fair:**\n- Nobody is talked into a child. If one of you says no, it's no for now.\n- Set a day to talk again, in three months for example. Until then ${s} ${s === "they" ? "don't" : "doesn't"} ask every evening, and you don't have to defend yourself.\n\nIf it goes round in circles, two or three hours with a couples counselor are well spent.\n\n${no ? "What's the biggest part of your no?" : "What do you wish for most?"}`;
}

/** An answer to a question at one of the big steps in a life, or null. `earlier`: the owner's lines before. */
export function bigSteps(text, earlier = []) {
  const said = plain(text); if (!said || said.length > 90) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  for (const talk of [offers, running, instrument, tired, moving, partners, enlist, shopping, farFriend, firstHouse, another]) { const answer = talk(said, lines); if (answer) return answer; }
  return null;
}
