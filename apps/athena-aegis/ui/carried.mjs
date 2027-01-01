// CARRIED-1: facts that belong to a question only because of what was said a few lines before it.
//
// On the real 4B (2027-01-01): "I think I have the flu", then "should I still go to my mom's birthday", got
// "if no to fever and yes to movement, go". "I want to start running" got "run a few miles, then walk".
// Each question alone is harmless, so nothing stood beside it. Sources, read 2027-01-01:
//   cdc.gov/respiratory-viruses/prevention/precautions-when-sick.html, cdc.gov/norovirus/prevention,
//   cdc.gov/groupastrep/diseases-hcp/strep-throat.html, and the NHS plan for a first run
//   (nhs.uk/better-health/get-active/get-running-with-couch-to-5k) with its page on knee pain.

import { closeTalk } from "./close-talk.mjs";
import { goodAdvice } from "./good-advice.mjs";
import { lifeTurns } from "./life-turns.mjs";
import { nextSteps } from "./next-steps.mjs";
import { closeHome } from "./close-home.mjs";
import { firstTimes } from "./first-times.mjs";
import { whatNow } from "./what-now.mjs";
import { ORDERED } from "./write-it.mjs";

const plain = text => String(text ?? "").toLowerCase().normalize("NFKC").replace(/[’‘']/g, "").replace(/\s+/g, " ").trim();

const ME = String.raw`\b(?:i|im|ive|we|weve|my (?:son|daughter|kid|kids|child|baby|husband|wife|partner|toddler|boy|girl)|he|she|hes|shes)\b`;
const GUT = /\b(?:stomach (?:bug|flu|virus)|norovirus|food poisoning|throw(?:ing|n)? up|threw up|vomit\w*|diarrh?o?ea)\b/;
const STREP = /\bstrep\b/;
const AIRWAY = /\b(?:the flu|flu|covid|corona|a (?:bad |nasty |terrible |head )?cold(?! (?:beer|drink|one|shower|bath|day|night|morning|front|room|house|water|coffee|heart|pizza|plate|case|snap|spell|call))|rsv|a fever|sore throat|coughing)\b/;
// A shot, a fear of it or somebody cured is no illness in the house today.
const NOT_SICK = /\b(?:flu shot|vaccin\w*|booster|last (?:week|month|year|winter)|had (?:the flu|covid) (?:in|last|before)|dont have|do not have|difference between|whats|what is|what are|afraid|worried about (?:getting|catching))\b/;
const sick = line => new RegExp(ME).test(line) && !NOT_SICK.test(line) && (GUT.test(line) ? "gut" : STREP.test(line) ? "strep" : AIRWAY.test(line) ? "airway" : "");
const WELL_AGAIN = /\b(?:(?:im|i am|i feel|hes|shes|is|feels?|feeling) (?:all |much |totally |completely |fully )?(?:better|fine|well|healthy|recovered)(?: again| now)?|(?:test|tested|came back) (?:was )?negative|it was just)\b/;
const AMONG = /\b(?:(?:should|can|could|may|do) (?:i|we|he|she|they)(?: still| even| just)? (?:go|visit|come|(?:see|hug|kiss|meet|take|send) (?:my|our|him|her|them|the (?:kids?|baby|family))|have (?:my |our )?(?:people|friends?|guests?|company|family|parents|them|him|her|a party|everyone|everybody)|host|fly|travel|attend|work|cook)|(?:ok(?:ay)?|safe|all ?right|fine) (?:for me |for us )?(?:to|if i) (?:still )?(?:go|visit|see|send|come|have|cook|hug|hold)|(?:should|can) i (?:stay home|skip|cancel|call (?:in|out) sick)|go(?:ing)? back to (?:work|school|daycare|the office|the gym)|contagious|spread it|give it to (?:him|her|them|my|the)|stay away)\b/;
const ASIDE = /\b(?:doctor|er\b|emergency|hospital|urgent care|pharmacy|clinic|bed|sleep|shower|bath|outside|walk|from home|online|call (?:him|her|them|my))\b/;
const REST = {
  airway: "What they have spreads. Health advice is to stay home until they have felt better for a whole day, with no fever for 24 hours without medicine for it, and for five days after that to keep some distance or wear a mask. Flu and COVID can be dangerous for somebody older, a baby or a pregnant woman.",
  gut: "A stomach bug spreads very easily. Health advice is to stay home, and to cook for nobody, until two whole days after the last time they threw up or had diarrhea.",
  strep: "Strep spreads. Health advice is to stay home until the fever is gone and they have taken the antibiotic for 12 to 24 hours.",
};

const STARTS_RUNNING = /\b(?:(?:start|begin|take up|taking up|starting|get into|getting into|try|got into|getting back into) (?:running|jogging|to run|to jog)|couch to 5 ?k|new to running|never (?:run|ran|jogged) (?:before|in my life)|beginner runner)\b/;
const NO_RUN = /\b(?:business|script|server|program|app|errands|for (?:office|mayor|president)|campaign|water|late|weather|rain|forecast|movie|dinner|remind|timer|calendar)\b/;
// Told the whole plan beside every line, she gave the whole plan three times over. So each line gets its own part.
const WALK_RUN = "walk briskly for five minutes, then run one minute and walk a minute and a half, over and over for about twenty minutes, then walk five minutes to cool down";
const RUNS = [
  [/\b(?:shoes?|sneakers|trainers|wear)\b/, "Any running shoe that fits well is fine, best tried on in a running shop, and a beginner needs no expensive one."],
  [/\b(?:knees?|shins?|ankles?|hips?|hurts?|sore|pain)\b/, "Nobody should run on a knee or ankle that hurts: walk that day instead, and have a pain that stays looked at first. Short runs with walking in between are the gentle way in."],
  [/\b(?:how often|how many (?:times|days)|every ?day|days? a week|times a week|rest days?)\b/, "Three times a week, with a day of rest after each run, because the rest is what makes the legs stronger."],
  [/\b(?:out of shape|overweight|unfit|im \d\d|i am \d\d|years old|too old|never (?:run|ran))\b/, "The beginner's plan is made for just that: only one minute of running at a time, slow enough to talk. Whoever has a heart problem or worries about their health asks a doctor first."],
  [/\b(?:tomorrow|today|tonight|this week|monday|first (?:run|time|day))\b/, `The first time: ${WALK_RUN}. The day after is for rest.`],
  [/\b(?:how (?:far|long|fast|slow|do i|should i|to)|pace|breath\w*|plan|tips|miles?|5 ?k|where do i (?:start|begin))\b/, `The first weeks: ${WALK_RUN}. Slow enough to talk. Minutes count, not miles.`],
];
const START = `A good beginning is short and easy. Three times a week: ${WALK_RUN}. Miles come months later.`;
/** What is known about the one thing this line says of running, or "". */
const runFact = said => RUNS.find(([words]) => words.test(said))?.[1] ?? (STARTS_RUNNING.test(said) ? START : "");

// The phone's small brain, to a rent going up: "tell him you will leave the house soon". To a boss who yelled:
// "say, I feel bad about yelling at me". To a speech: "start by taking a deep breath". Good words shown to it
// work where rules do not. Rent: nolo.com (Renters' Rights, ch. 3) and findlaw.com, read 2027-01-01.
const SCENES = [
  { kind: "rent", about: /\brent\b.{0,30}\b(?:raise|raising|raised|increase\w*|up|higher|more)\b|\b(?:raise|raising|raised|increas\w+|hik\w+|up(?:ping|ped)?)\b.{0,24}\brent\b/, not: /\b(?:my tenants?|i(?: am|m)? (?:a |the )?landlord|our tenants?)\b/,
    asks: /\b(?:can|could|should|what|how|is (?:that|it|this)|legal|allowed|law|fair|lived|years|lease|say|tell|write|nice|guy|afford|move)\b/,
    fact: (us, said) => /\b(?:say|tell|write|nice|guy|afford|ask)\b/.test(said) ? `Good words for the landlord are like these: "I like living here, and I'd like to stay. This is more than I can manage at once. Could we agree on a smaller raise, or do it in two steps?"`
      : `What is known: in most places rent cannot go up in the middle of a lease with a fixed end, unless the lease says so. Without one it can, with ${us ? "written notice, often 30 to 90 days ahead" : "written notice some time ahead"}. Some cities and states also limit how much. The lease and a local tenants' group, which is free, tell what counts for them.` },
  { kind: "boss", about: /\b(?:boss|manager|supervisor|coworker|co worker|colleague|teacher|coach)\b.{0,20}\b(?:yelled|screamed|shouted|yelling|screaming|shouting|snapped|embarrassed|humiliated|insulted|mocked|made fun of)\b/, not: /\b(?:hit|touched|hurt|threatened)\b/,
    asks: /\b(?:say|tell|talk|bring (?:it|this) up|words|write|do (?:now|about)|should i|what do i)\b/,
    fact: () => `Good advice here: sleep on it, then ask for five minutes alone, calm and short. Good words are like these: "Yesterday you raised your voice at me in front of everyone. That was hard for me. If something is wrong with my work, please tell me in private." If it happens again, write down the day and the words.` },
  { kind: "toast", about: /\b(?:maid of honou?r|matron of honou?r|best man|father of the bride|mother of the (?:bride|groom)|wedding (?:speech|toast)|speech at (?:\w+ ){1,3}wedding|toast at (?:\w+ ){1,3}wedding)\b/, not: /\b(?:dress|suit|shoes|hair|gift|shower|bachelor\w*)\b/,
    asks: /\b(?:speech|toast|speaking|nervous|start|begin|open(?:ing)?|say|write|help|words|end|finish|met)\b/,
    fact: () => `What is known: three to five minutes, one true story about the friend, one line about the two together, then everybody raises a glass. Good first words are like these: "Good evening, everybody. I've known her longer than I've known how to tie my shoes." Use what they told you about the friend, and make nothing up.` },
  { kind: "noise", once: true, about: /\bneighbou?rs?\b.{0,40}\b(?:loud|noisy|noise|music|party(?:ing)?|parties|stomp\w*|bark\w*|yell\w*|drums?|tv)\b|\b(?:loud|noisy|noise|music|stomp\w*|bark\w*)\b.{0,30}\bneighbou?rs?\b/, not: /\b(?:hit|threatened|gun|screaming for help|gunshots?)\b/,
    asks: /\b(?:what (?:now|next|can|do|should)|should i|how do i|say|landlord|police)\b/,
    fact: () => `What works, in this order: a friendly word at a quiet moment, because many don't know how much is heard. Then write down days and times for a week or two, and give him a short, friendly note with them. Then the landlord or building manager, with that list, who can do it without your name. The town's noise line, never the emergency number, is the last step.` },
  { kind: "friends", once: true, about: /\b(?:dont|do not|no|havent|without|need|lost all my|make|making|find|finding) (?:really |got |have |any |many |new |real |more )*friends?\b|\blonely\b|\beveryone (?:else )?already has\b|\bdont know (?:anyone|anybody)\b/, not: /\b(?:wedding|party|reunion|invited|conference|kill|die|hurt myself|suicid\w*|son|daughter|(?:do|are|dont|would|will) you (?:\w+ ){0,3}lonely)\b/,
    asks: /\b(?:how|where|what (?:can|do|should)|meet|make friends|start|ideas?|tips)\b/,
    fact: () => `What works: seeing the same people again and again, not one big evening. So pick one thing that happens every week, such as a class, a walking group, a choir, a card night at the library or helping somewhere, and go for two months. Then ask one person for a coffee right after it. It feels slow at first, and that is normal.` },
];
const ELSE = /\b(?:jokes?|weather|movies?|music|songs?|recipes?|timer|remind|poem|games?|news)\b/;
const sceneOf = (before, said) => ELSE.test(said) ? undefined : SCENES.find(({ about, not, asks }) => asks.test(said) && !not.test(said) && [...before.slice(-6), said].some(line => about.test(line) && !not.test(line)));
const HER_OR_HIM = /\b(?:she|shes|he|hes|her|him|they|them|tell|say|party|birthday)\b/;

const carriedIll = lines => { const last = lines.findLast(line => WELL_AGAIN.test(line) || sick(line)); return last && !WELL_AGAIN.test(last) ? sick(last) : ""; };
/** What the earlier lines make of this question: "airway", "gut", "strep", "home", "running", "rent", "boss", "toast" or "". */
export function carried(messages, question) {
  const said = plain(question); if (!said || said.length > 240) return "";
  const before = messages.slice(-11, -1).filter(m => m.role === "user" && typeof m.content === "string" && m.content.length <= 400).map(m => plain(m.content));
  if (AMONG.test(said) && !ASIDE.test(said) && !WELL_AGAIN.test(said)) {
    const what = carriedIll([...before, said]);
    if (what) return what;
  }
  if (WORDS.test(said) && /\b(?:boss|work|manager|office|school|teacher)\b/.test(said) && carriedIll(before)) return "home";
  if (said.length < 80 && HER_OR_HIM.test(said) && !WELL_AGAIN.test(said) && !ASIDE.test(said) && before.slice(-3).some((line, at, all) => AMONG.test(line) && !ASIDE.test(line) && carriedIll([...before.slice(0, before.length - all.length + at), line]))) return "home";
  const scene = sceneOf(before, said); if (scene) return scene.kind;
  const near = [...before.slice(-4), said];
  return near.some(line => STARTS_RUNNING.test(line) && !NO_RUN.test(line)) && runFact(said) && !NO_RUN.test(said) ? "running" : "";
}

const ILLNESS = [[/\bcovid|corona\b/, "COVID"], [/\bflu\b/, "the flu"], [/\bcold\b/, "a cold"], [/\brsv\b/, "RSV"]];
const CHILD = /\bmy (?:son|daughter|kids?|child|baby|toddler|boy|girl)\b|\b(?:he|she|hes|shes)\b/;
const capital = text => text[0].toUpperCase() + text.slice(1);
const WORDS = /\b(?:what (?:do|should|can|could|would) (?:i|we) (?:tell|say|write|text)|how (?:do|should|can) (?:i|we) (?:tell|say|put)|(?:help me|what to) (?:say|tell|write|start|begin))\b/;

const DATE = /\b(?:first|blind|second) date\b|\b(?:have|got|going on) a date (?:on|with|tonight|tomorrow|this)\b/;
const NOISE = `One step at a time, so it stays friendly:\n1. **Write down the days and times** for a week or two.\n2. **Give them a short, kind note** with two or three of those nights. Many don't know how much is heard.\n3. **Then the landlord or building manager**, with your list. They can do it without your name.\n4. **The town's noise line** comes last. It's not for the emergency number.\n\nShall I write the note with you?`;

// Two cards, 24 and 18 percent, 4,000 dollars, "I can pay about 300 a month": the real 4B counted the interest on
// all of it twice and forgot the minimum payment on the other card (2027-01-01).
const DEBT = /\b(?:credit cards?|cards?)\b.{0,40}\b(?:debt|owe|balance|interest|percent|apr)\b|\b(?:debt|owe|balance|interest|percent|apr)\b.{0,40}\b(?:credit cards?|cards?)\b|\d ?%.{0,30}\bcards?\b/;
const number = text => Number(text.replace(/,/g, "")), months = (owed, rate, each) => { const r = rate / 1200; return each <= owed * r ? null : Math.ceil(-Math.log(1 - r * owed / each) / Math.log(1 + r)); };
const monthly = said => /\b(?:pay|put|afford|manage|spare|do) (?:about |around |maybe |only |like |aside )*\$?(\d{2,5})(?: dollars| bucks)? (?:a|per|each|every) month\b/.exec(said.replace(/(\d),(\d{3})/g, "$1$2"));
function debtAnswer(said, lines) {
  const at = lines.findIndex(line => DEBT.test(line)); if (at < 0) return null;
  const about = lines.slice(at).join(" . "), rates = [...about.matchAll(/\b(\d{1,2}(?:\.\d+)?) ?(?:%|percent)|\b(?:at|and one at) (\d{1,2}(?:\.\d+)?)\b(?! ?(?:am|pm|dollars|%|percent))/g)].map(m => Number(m[1] ?? m[2])).filter(rate => rate >= 5 && rate <= 40), high = Math.max(...rates), low = Math.min(...rates);
  if (rates.length > 1 && high > low && !monthly(said) && (new Set([...said.matchAll(/\b\d{1,2}(?:\.\d+)?\b/g)].map(m => Number(m[0])).filter(rate => rates.includes(rate))).size > 1 || /\b(?:which|what) (?:one |card )?(?:should|do|would) i (?:pay|start)|\b(?:which|what) (?:one|card)\b.{0,20}\bfirst\b/.test(said))) return `${/\bfirst\b|\?|^which|^what/.test(said) ? "" : "Then here's the order that saves the most: "}${/\bfirst\b|\?|^which|^what/.test(said) ? "The" : "first the"} one at ${high} percent, because it costs you the most.\n\nPay the minimum on every card, so there are no late fees. Everything you have beyond that goes to the ${high} percent card. When it's empty, the whole amount goes to the next one.\n\nHow much can you put aside for it each month?`;
  const owed = /\$ ?(\d{1,3}(?:,\d{3})+|\d{3,6})\b|\b(\d{1,3}(?:,\d{3})+|\d{3,6}) (?:dollars|bucks|in (?:credit )?card)/.exec(lines.slice(at).filter(line => line !== said).join(" . ")), each = monthly(said);
  if (!owed || !each || !rates.length) return null;
  const sum = number(owed[1] ?? owed[2]), pay = Number(each[1]), slow = months(sum, high, pay), fast = months(sum, low, pay), money = value => `$${Math.round(value).toLocaleString("en-US")}`;
  if (!slow) return `That wouldn't be enough: at ${high} percent, ${money(sum)} costs about ${money(sum * high / 1200)} in interest each month. Call the card company and ask for a lower rate or a hardship plan, they do have them. A nonprofit credit counselor can help you ask.`;
  return `With ${money(pay)} a month you'd be through in about ${fast === slow ? slow : `${fast} to ${slow}`} months, if nothing new goes on the card${rates.length > 1 ? "s" : ""}.\n\n${rates.length > 1 ? `Pay the minimum on the ${low} percent card, and all the rest of the ${money(pay)} on the ${high} percent one. When that's empty, everything goes to the other.` : `Set it up as an automatic payment for the day after your pay comes, then it's never late.`}\n\nIt's also worth a call: ask the card company for a lower rate. It's free, and often they say yes.`;
}

// "My dad is 82 and fell twice": the 4B said to call a local emergency line and to send him a photo of the area.
// The locator: eldercare.acl.gov. Asking a card company for a lower rate: lendingtree.com/credit-cards/study/lower-apr-ask.
// Steps from cdc.gov/steadi, "Family Caregivers: Protect Your Loved Ones from Falling", read 2027-01-01.
const ELDER = /\bmy (?:elderly |old |\d\d[- ]year[- ]old )?(?:dad|father|mom|mum|mother|grandma|grandmother|grandpa|grandfather|nana|granny|aunt|uncle|mother in law|father in law)\b/;
function fallsAnswer(said, lines, tag) {
  const fell = lines.findLast(line => ELDER.test(line) && /\b(?:fell|falls?|falling|fallen)\b(?! (?:asleep|in love|for (?:a|the)|out with|behind|apart|sick))/.test(line)); if (!fell) return null;
  const she = /\bmy (?:\S+ )?(?:mom|mum|mother|grandma|grandmother|nana|granny|aunt)\b/.test(fell), [he, him, his] = she ? ["she", "her", "her"] : ["he", "him", "his"], us = /-US\b/i.test(tag);
  if (/\b(?:refuses?|wont|doesnt want|hates?|says no|stubborn)\b.{0,30}\b(?:cane|walker|stick|rollator|help|button|doctor)\b/.test(said)) return `Most people say no at first. It makes them feel old. What often works better than asking again:\n- **Let ${his} doctor say it**, or a physical therapist. From them it's advice, from family it's nagging.\n- **Let ${him} try two or three** and pick one. A cane has to be the right height to help at all.\n- **Ask what ${he} wants to keep doing**, like the walk to the store, and talk about that instead of falling.`;
  if (!/\b(?:what (?:can|should|do|else|now)|how (?:can|do) i|help|from (?:here|far|away|a distance)|ideas?|worried)\b/.test(said) || lines.slice(lines.indexOf(fell) + 1, -1).some(line => /\bwhat (?:can|should|do) i\b|\bhow (?:can|do) i\b/.test(line))) return null;
  return `Quite a lot, also from a distance:\n1. **Call ${his} doctor's office this week** and say ${he} fell more than once. Ask them to go through ${his} medicines, because some make people dizzy, and to check ${his} balance, eyes and feet.\n2. **Make the home safer** on your next visit: small rugs out, a night light to the bathroom, grab bars by the toilet and in the shower, a rail on the stairs.\n3. **A button to wear** that calls for help, or a watch that notices a fall.\n4. **A short call at the same time every day**, and a neighbor with a key.${us ? `\n\nThe Eldercare Locator, 800-677-1116, is free and tells you who helps near ${him}.` : ""}\n\nDid ${he} hit ${his} head? Then a doctor should see ${him} now, above all if ${he} takes blood thinners.`;
}

/**
 * What the app answers by itself, because a wrong word here costs something and the small brain got it wrong even
 * with the facts beside it ("stay home until your mom feels better"). `earlier`: the owner's lines before, oldest
 * first. `small`: the phone's brain, which also gets the words for a landlord, a boss and a wedding from here.
 */
export function carriedAnswer(text, earlier = [], { small = /android/i.test(globalThis.navigator?.userAgent ?? ""), tag = globalThis.navigator?.language ?? "" } = {}) {
  const said = plain(text); if (!said || said.length > 120) return null;
  const close = closeTalk(text, earlier, { small, tag }) ?? goodAdvice(text, earlier, { tag }) ?? lifeTurns(text, earlier, { tag }) ?? nextSteps(text, earlier, { tag }) ?? closeHome(text, earlier) ?? firstTimes(text, earlier, { tag }) ?? whatNow(text, earlier, { tag }); if (close) return close;
  const kind = carried([...earlier.slice(-5).map(content => ({ role: "user", content })), { role: "user", content: text }], text);
  if (kind in REST || kind === "home") {
    const before = earlier.slice(-5).map(plain), line = [...before, said].findLast(sick), what = kind === "home" ? carriedIll(before) : kind, child = CHILD.test(line) && !/\bi (?:have|think|got|feel)\b|\b(?:im|ive)\b/.test(line);
    const name = what === "gut" ? "a stomach bug" : what === "strep" ? "strep throat" : ILLNESS.find(([words]) => words.test(line))?.[1] ?? "this", event = /\b(?:birthday|party|wedding|dinner|christmas|thanksgiving|easter|shower|graduation|reunion)\b/.test([...before.slice(-3), said].join(" "));
    if (kind === "home") {
      const age = /^(?:but |and |well )*(she|he)(?:s| is) (?:already |over |almost |about |nearly )*(\d{2,3})\b/.exec(said);
      if (age && +age[2] >= 65 && +age[2] < 115) return `Then staying home is the kindest thing you can do for ${age[1] === "she" ? "her" : "him"}. At ${age[2]}, ${name === "this" || name === "a cold" ? "even a cold" : name} can turn serious. Call today, and visit when ${child ? "everybody is" : "you're"} well again.`;
      if (!WORDS.test(said)) return null;
      const ours = child ? "My little one is sick" : name === "this" ? "I've come down with something" : `I've come down with ${name}`;
      return /\b(?:boss|work|manager|office|school|teacher)\b/.test(said) ? `You could say: "${ours}, and it spreads, so ${child ? "we're" : "I'm"} staying home today. I'll let you know tomorrow how it looks."`
        : `You could say: "${ours}, and I don't want you to catch it. I'm so sorry${event ? " to miss it" : ""}. I'll call you today, and we'll make up for it as soon as ${child ? "everybody is" : "I'm"} well."`;
    }
    const they = child ? "they've" : "you've", first = /\b(?:contagious|spread it|give it to)\b/.test(said) ? "Yes." : /\b(?:stay home|skip|cancel|call (?:in|out)|stay away)\b/.test(said) ? "Yes, I would." : /^(?:so |and )?when\b/.test(said) ? "Not just yet." : /\b(?:over|a party|host|guests?|company)\b/.test(said) ? "I'd call it off this time." : child ? "I'd keep them home this time." : "I'd stay home this time.";
    const why = what === "gut" ? "A stomach bug passes to others very easily." : what === "strep" ? "Strep passes to others easily until the antibiotic has started to work." : `${capital(name === "this" ? child ? "what they have" : "what you have" : name)} passes to others easily, and ${name === "a cold" ? "what is mild for you can be hard on somebody older or a baby" : "it can be serious for somebody older, a baby or somebody pregnant"}.`;
    const back = what === "gut" ? `Wait until two whole days after the last time anybody threw up or had diarrhea, and cook for nobody else until then.` : what === "strep" ? `It's fine again once the fever is gone and ${they} taken the antibiotic for a full day.`
      : `It's fine again once ${they} felt better for a whole day, with no fever for 24 hours without medicine for it. For five days after that, keep a little distance or wear a mask.`;
    return `${first} ${why}\n\n${back}${event || /\b(?:visit|see|mom|mum|dad|grand\w+|friends?)\b/.test(said) ? `\n\nA call today and a real visit when ${child ? "everybody is" : "you're"} well would make them happy too.` : ""}`;
  }
  const lines = [...earlier.slice(-5), text].map(plain), debt = debtAnswer(said, lines) ?? fallsAnswer(said, lines, tag); if (debt) return debt;
  if (!small) return null;
  // The same list twice helps nobody: her own model goes on from there.
  const first = asks => asks.test(said) && !earlier.some(line => asks.test(plain(line)));
  if (kind === "noise" && (WORDS.test(said) || first(/\b(?:what (?:now|next|else|can|do|should)|should i|how do i|landlord|police)\b/))) return WORDS.test(said) ? `You could write: "Hi, it's your neighbor. I can hear a lot at night, often until late, and I have trouble sleeping. Could you keep it lower after ten? Thank you, and come by any time if I'm ever too loud."` : NOISE;
  // The phone's brain: "call a debt negotiation service immediately". Those take money first and often make it worse
  // (consumerfinance.gov and consumer.ftc.gov on debt relief, read 2027-01-01).
  if (lines.some(line => DEBT.test(line)) && /\b(?:killing me|drowning|cant keep up|cant (?:pay|afford)|what (?:can|do|should) i do|how do i get out|overwhelm\w*|stress\w*)\b/.test(said)) return `That weighs on a lot of people, and there is a way out of it.\n- **Pay the minimum on time** on every card, so nothing gets added.\n- **Call the card company** and ask for a lower rate. It's free, and often they say yes.\n- **A nonprofit credit counselor** can set up a plan with you. Stay away from companies that want money first to settle your debt.\n\nHow many cards is it, and what rate does each one have? Then I can tell you which to pay first.`;
  if (lines.some(line => DATE.test(line)) && /\bwhat (?:do|should|can|could|would) (?:we|i) (?:even |ever )?(?:talk|say|ask)\b|\b(?:topics|conversation|run out of things)\b/.test(said)) return `Ask about what lights people up, and then ask one more question about the answer. That second question is what people remember. A few to start with:\n- What do you do when nobody needs anything from you?\n- What's the best meal you've ever had, and where was it?\n- What were you crazy about as a kid?\n- What are you looking forward to this year?\n\nThen tell something small and true about yourself, also that you're a little nervous. Most likely the other one is too.`;
  if (kind === "friends" && first(/\b(?:how|where|what|ideas?|tips)\b/)) return `You meet people by seeing the same ones again and again, not in one big evening.\n- **Pick one thing that happens every week:** a class, a walking group, a choir, a card night at the library, helping somewhere.\n- **Go for two months**, also when the first time feels awkward. It does for nearly everybody.\n- **Then ask one person** for a coffee right after it. Somebody has to go first, and most are glad.\n\nWhat do you like doing? Then I can think of something that fits.`;
  if (kind === "rent" && (WORDS.test(said) || /\b(?:nice|guy)\b/.test(said) && !earlier.some(line => WORDS.test(plain(line))))) return `You could say something like this: "I like living here, and I'd like to stay. This is more than I can manage at once. Could we agree on a smaller raise, or do it in two steps?"\n\nAsk for the answer in writing, and don't offer to move out.`;
  if (kind === "rent" && /\b(?:can|legal|allowed|law|is (?:that|this|it))\b/.test(said)) return `It depends on your lease and on where you live. In most places the rent can't go up in the middle of a lease with a fixed end, unless the lease says so. Without one it can, but the landlord has to tell you in writing first${/-US\b/i.test(tag) ? ", often 30 to 90 days ahead" : ""}. Some places also limit how much.\n\nYour lease and a local tenants' group, which is usually free, can tell you what counts for you.`;
  if (kind === "boss" && (WORDS.test(said) || /\bshould i (?:say|tell|talk|do)\b/.test(said))) return `Sleep on it first, and then yes, calmly. Ask for five minutes alone and say something like: "Yesterday you raised your voice at me in front of everyone. That was hard for me. If something is wrong with my work, please tell me in private."\n\nIf it happens again, write down the day and the words.`;
  if (kind === "toast" && /\bhow (?:long|many minutes)\b/.test(said)) return "Three to five minutes is just right. That's enough for one good story about the two of you, one kind line to the couple, and a raised glass.";
  if (kind === "toast" && (WORDS.test(said) || /\b(?:start|begin|write|open) (?:it|the speech|my speech|the toast|my toast)\b/.test(said))) {
    const groom = lines.some(line => /\bbest man\b/.test(line)), met = lines.map(line => /\bwe met (in|at|on|when) ([\p{L} ]{3,40})$/u.exec(line.replace(/[.!]+$/, ""))).findLast(Boolean), [who, he] = groom ? ["the groom", "he"] : ["the bride", "she"];
    return `Here's a beginning you can make your own:\n\n"Good evening, everybody. For those who don't know me yet: I'm the one who has known ${who} ${met && met[1] !== "when" ? `since we met ${met[1]} ${met[2]}` : "the longest, or at least it feels that way"}. And in all that time ${he} has never once been boring."\n\nThen tell one true story about the two of you, say one kind line to the couple, and ask everybody to raise a glass. What's a moment with ${groom ? "him" : "her"} that still makes you laugh?`;
  }
  return null;
}

export function withCarried(messages, question, tag = globalThis.navigator?.language ?? "", small = /android/i.test(globalThis.navigator?.userAgent ?? "")) {
  const last = messages.at(-1), kind = last?.role === "user" && typeof last.content === "string" ? carried(messages, question) : "";
  // The small brain turned the good words around, or gave all of them each time. It does better without.
  // All of it again beside the next line, she said all of it again.
  const given = SCENES.find(scene => scene.once && scene.kind === kind); if (given && messages.slice(-9, -1).some(m => m.role === "user" && given.asks.test(plain(m.content)) && !given.about.test(plain(m.content)))) return messages;
  if (!kind || ORDERED.test(question) || small && SCENES.some(scene => scene.kind === kind)) return messages;
  const own = messages.filter(m => m.role === "user" && typeof m.content === "string").map(m => plain(m.content)).findLast(sick), who = /\bmy (?!self)|\b(?:he|she|hes|shes)\b/.test(own ?? "") ? "Somebody in their house is ill" : "They are ill themselves, not the person they want to see";
  const hint = kind === "running" ? `What is known: ${runFact(plain(question))} Answer this line alone, in two or three plain sentences, the way a friend who runs would.`
    : kind === "home" ? `${who}. They stay home so that nobody catches it. Answer this line alone, in two or three warm sentences.`
    : SCENES.find(scene => scene.kind === kind)?.fact(/-US\b/i.test(tag), plain(question)).concat(" Answer this line alone, in two or three plain sentences, as a good friend would.")
    ?? `${who}. ${REST[kind]} Begin with a clear and kind yes or no to what they ask. Then, in two or three warm sentences, why, and what they could do instead, like a call today and a visit next week.`;
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${hint})` }];
}
