/**
 * GOOD-ADVICE-1: what a wise friend says when the trouble is people, a job, or a chair.
 *
 * Her models, 2027-01-01. "Invited to a wedding, I don't know anyone", "how do I survive it": both gave the advice
 * for finding friends, "one small group every week for two months". "My friend borrowed 200 dollars": the 2B, "tell
 * him you are okay with the debt". "I lost my job", "I don't know how to tell my wife", "she just quit hers": the 2B,
 * "ask for a temporary raise". Stretches for a back that sits all day: the 2B, "call 911 right away", and the 4B,
 * arms "like you're holding an invisible doorframe". "I looked at her phone": the 2B, "show you something on the screen".
 *
 * Read 2027-01-01. Stretches: communityhealth.mayoclinic.org (sitting stretches) and texashealth.org (simple office
 * stretches). Names: psychologytoday.com, "How to Remember Names". Coverage after a job: healthcare.gov.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const told = (lines, about, not) => lines.findLast(line => about.test(line) && !(not && not.test(line)));
/** The same advice twice helps nobody. */
const fresh = (lines, asks) => !lines.slice(0, -1).some(line => asks.test(line));

// Alone at a wedding or a party.
const EVENT = /\b(wedding|reunion|party|bbq|barbecue|baby shower|bridal shower|housewarming|gala|conference)\b/, ALONE = /\b(?:dont|do not|wont|will not|barely|hardly) (?:really )?know (?:anyone|anybody|a soul|many people|a single person)\b|\bknow (?:nobody|no one)\b|\b(?:going|go|be|invited)\b.{0,40}\b(?:alone|by myself|on my own)\b/;
const SURVIVE = /\b(?:how (?:do|can|will|am) i|what (?:do|can|should) i (?:do|say|talk about)|survive|nervous|dreading|awkward|any (?:tips|advice|ideas)|help|talk to)\b/, WEAR = /\bwhat (?:do|should|can|would) i (?:even )?wear\b|\bhow (?:do|should) i dress\b/;
function party(said, lines) {
  const event = lines.map(line => EVENT.exec(line)?.[1]).findLast(Boolean); if (!event || !lines.some(line => ALONE.test(line))) return null;
  if (WEAR.test(said) && event === "wedding") return "Look at the invitation first, it often says. If it doesn't, a suit or a jacket with a nice shirt, or a dress or jumpsuit you'd wear to a good restaurant, is right almost everywhere. Not white, that's the bride's. And shoes you can stand in for hours. Still not sure? Ask whoever invited you, nobody minds.";
  if (!SURVIVE.test(said) || WEAR.test(said) || ALONE.test(said) && !/\b(?:how|what|tips|advice|help)\b/.test(said) || !fresh(lines, /\b(?:how (?:do|can|will|am) i|what (?:do|can|should) i (?:do|say|talk)|any (?:tips|advice|ideas))\b/)) return null;
  const ask = event === "wedding" ? "How do you know the two of them?" : event === "conference" ? "What brought you here?" : event === "reunion" ? "Who do you belong to?" : "How do you know the host?";
  return `Better than you think, because at ${event === "wedding" ? "a wedding" : `a ${event}`} everybody has the same first question.\n- **Come early.** It's small then, and people still stand alone.\n- **Ask the easy one:** "${ask}" It works on everybody there.\n- **Look for whoever stands alone**, and go there first. You'll make their evening.\n${event === "wedding" ? "- **Your table does half the work.** Say your name once around, and ask your neighbor about the couple.\n" : "- **Find a small job**, like carrying things out. It gives your hands something to do.\n"}- **You may leave early.** Two hours and a warm goodbye is a full visit.`;
}

// Money lent to somebody close.
const LENT = /\b(?:borrowed|owes? me|owed me|lent|loaned|lend|wont pay (?:me )?back|hasnt paid (?:me )?back|never paid (?:me )?back)\b/, CLOSE = /\b(?:my|a) (?:\w+ )?(friend|buddy|brother|sister|cousin|coworker|roommate|neighbou?r|uncle|aunt|ex|nephew|niece|son|daughter|brother in law|sister in law)\b/, BANK = /\b(?:bank|credit card|student|mortgage|company|boss|employer|library|books?|my (?:car|truck|van)|dent\w*|scratch\w*|wreck\w*|totaled)\b/;
function owed(said, lines) {
  const line = told(lines, LENT, BANK), who = line && lines.map(one => CLOSE.exec(one)?.[1]).findLast(Boolean); if (!line || !who) return null;
  const words = /\bhow (?:do|can|should|would) i (?:say|ask|tell|bring|put|word|get (?:it|the money|my money|that|him|her|them|paid)(?! to))\b|\bwhat (?:do|should|can|would) i (?:say|tell|write|text)\b|\bwithout (?:losing|hurting|ruining)\b/, whether = /\bshould i (?:say|ask|bring|tell|let it go|forget|mention|just)\b|\bwhat (?:do|should|can) i do\b|\bis it (?:rude|ok|worth)\b/;
  const sum = /\$ ?(\d[\d,]*)|\b(\d[\d,]*) (?:dollars|bucks)/.exec(lines.filter(one => LENT.test(one)).join(" ")), money = sum ? `the $${sum[1] ?? sum[2]}` : "the money";
  const wanted = /^(?:yes|yeah|yep|sure|ok|okay|please|yes please|go ahead)$/.test(said) && whether.test(lines.at(-2) ?? "");
  // "He keeps making excuses": a light message was yesterday.
  if ((words.test(said) || wanted) && fresh(lines, words) && lines.some(line => /\b(?:excuses?|ignor\w*|avoid\w*|keeps? (?:saying|promising|telling)|promised|already asked|asked (?:him|her|them) (?:\w+ )?(?:times|already|before)|wont answer|refuses)\b/.test(line))) return `Then no more light hints, but one clear sentence, in writing, so you have it:\n\n"I need ${money} back. I know it isn't easy all at once. Can you pay ${+money.replace(/\D/g, "") >= 200 ? `$${Math.round(+money.replace(/\D/g, "") / 100) * 10} a month, starting on the first` : "half by Friday and the rest at the end of the month"}? Please tell me yes or no by Sunday."\n\n- **A small amount that really comes** is better than a big one that's promised. Have it sent by itself every month.\n- **Let it stand in writing:** how much, since when, how it comes back. An "ok" by text is enough.\n- **No more new money,** not even twenty, until this one's done.\n- **It stays silent?** Small claims court is there for that, without a lawyer. With family, ask yourself before: is it worth the Thanksgivings? If not, call it a gift in your own head, and never lend again. That's allowed too.\n\nDo you have anything in writing from back then?`;
  if ((words.test(said) || wanted) && fresh(lines, words)) return `Keep it light, in a message, with a day in it: "Hey, could you send me ${money} by Friday? It's a little tight here right now."\n\nA day makes it easy to answer. If it's too much at once: "Then half now and half next month?"\n\nThat won't cost you a good ${/^(?:friend|buddy)$/.test(who) ? "friend" : who}. Silence and a quiet grudge might.`;
  if (whether.test(said) && fresh(lines, whether)) return `Yes. The longer it waits, the more it stands between you two. Most people simply forgot, or feel bad and don't know how to start. Ask once, kindly, with a day in it. Want the words for it?`;
  return null;
}

// The job is gone, and somebody at home has to hear it.
const JOBLESS = /\b(?:i|ive|i just|i got|im) (?:just |got |been )*(?:lost my job|(?:got )?(?:fired|laid off)|let go|been let go)\b|\blost my job\b/, HOME = /\b(wife|husband|partner|girlfriend|boyfriend|family|parents|mom|dad|kids|fianc\w*)\b/;
function jobless(said, lines, us) {
  if (!lines.some(line => JOBLESS.test(line))) return null;
  if (/^(?:(?:so|well|hey|ugh|hi|athena) )*(?:i |ive |im )?(?:just |got )*(?:lost my job|(?:got |been |was )?(?:fired|laid off|let go))(?: (?:today|yesterday|this morning|last week|just now|from (?:my )?work|from my job))*$/.test(said) && lines.filter(line => JOBLESS.test(line)).length === 1) return "Oh no. I'm sorry. Did it come out of the blue, or did you feel it coming?\n\nNothing has to be solved tonight. When you're ready we'll take it one step at a time: unemployment first, then the bills.";
  const who = lines.map(line => HOME.exec(line)?.[1]).findLast(Boolean), him = /^(?:wife|girlfriend|mom)$/.test(who) ? ["her", "she"] : /^(?:husband|boyfriend|dad)$/.test(who) ? ["him", "he"] : ["them", "they"];
  const telling = /\b(?:how (?:do|can|should|am) i (?:going to |gonna |supposed to )?tell|how to tell|what (?:do|should) i (?:say|tell)|(?:afraid|scared|dread\w*|ashamed) (?:to|of) tell\w*|cant tell)\b/;
  if (who && telling.test(said)) return `Tonight, before anything else, and right in the first sentence: "I have bad news, and I need you with me. I lost my job today."\n\nThen stop, and let ${him[0]} take it in. You don't need a plan tonight, and it isn't a confession. It happened to both of you.\n\nFor tomorrow, so there's ground under your feet: file for unemployment right away${us ? ", and ask the company when your health coverage ends" : ""}. I can help you with both.`;
  const gone = /\b(?:she|he|my (?:wife|husband|partner)) (?:(?:also|just|too|recently|already) )*(?:quit|lost|left|gave up|got (?:fired|laid off))\b/.exec(said);
  if (gone && !/\b(?:smoking|drinking|keys|phone)\b/.test(said)) return `Oh, that's a lot at once. Then it's all the more important that ${him[1] === "they" ? "they hear" : `${him[1]} hears`} it from you, and tonight.\n\n${/quit|left|gave up/.test(gone[0]) ? `One thing to look at together tomorrow: if it was only just now, ${him[1]} could ask to stay on a few weeks longer, or to take it back. People do that, and a boss who'd have to search for somebody new often says yes.` : "You're in it together then, and you can both file for unemployment tomorrow."}${us ? "\n\nLosing coverage also lets you pick a new health plan on healthcare.gov. You have 60 days for that." : ""}\n\nHow are you holding up?`;
  return null;
}

// A parent who looked into a child's phone.
const SNOOPED = /\b(?:looked (?:at|in|into|through)|went through|read|checked|searched|snooped (?:in|through|on)) (?:her|his|their|my (?:\w+ )?(?:sons|daughters|kids|childs)) (?:phone|texts|messages|diary|journal|chats|tablet|room)\b/, YOUNG = /\bmy (?:\w+ )?(?:son|daughter|kid|teen\w*|child|boy|girl|stepson|stepdaughter)\b/;
function snooped(said, lines) {
  if (!lines.some(line => SNOOPED.test(line)) || !lines.some(line => YOUNG.test(line))) return null;
  const her = lines.some(line => /\b(?:daughter|girl|stepdaughter|her)\b/.test(line)), [o, s] = her ? ["her", "she"] : lines.some(line => /\b(?:son|boy|stepson|his)\b/.test(line)) ? ["him", "he"] : ["them", "they"], asks = /\b(?:was (?:that|it|i) (?:so )?(?:wrong|bad|ok|a mistake)|did i (?:mess|do)|what (?:do|should|can) i (?:do|say)|how (?:do|can) i (?:fix|make|get)|should i (?:say sorry|apologi\w+|tell))\b/;
  if (!asks.test(said) || !fresh(lines, asks)) return null;
  return `It cost you some of ${o === "her" ? "her" : o === "him" ? "his" : "their"} trust, and you probably did it because you were worried. Both are true, and it can be mended.\n\nSay it plainly: "I looked at your phone. I was worried, and I should have asked you instead. I'm sorry. I won't do it again behind your back, unless I think you're in danger."\n\nThen leave it there. No questions that evening. Be around, drive ${o} places, put food on the table. ${s[0].toUpperCase()}${s.slice(1)}'ll come when ${s === "they" ? "they're" : `${s}'s`} ready.\n\nDid you see something that frightened you? That would be different, and we should talk about it now.`;
}

// "My daughter won't talk to me", and then "she's 15". The 4B sat down with her "in the room where she plays".
const SILENT = /\bmy (?:\w+ )?(son|daughter|kid|teen\w*|child|boy|girl|stepson|stepdaughter) (?:\w+ )?(?:wont|doesnt|does not|will not|stopped|isnt|is not|refuses to|never|barely|hardly) (?:\w+ )?(?:talk(?:s|ing)?|speak(?:s|ing)?)\b(?! about)/, YEARS = /\b(?:shes|hes|theyre|she is|he is|is|just turned|turned|a|my) (?:only |just |almost )?(1[1-9])\b/;
function silent(said, lines) {
  const at = lines.findLastIndex(line => SILENT.test(line)); if (at < 0) return null;
  const who = SILENT.exec(lines[at])[1], [s, o] = /daughter|girl/.test(who) ? ["she", "her"] : /son|boy/.test(who) ? ["he", "him"] : ["they", "them"], age = lines.slice(at).map(line => YEARS.exec(line)?.[1]).findLast(Boolean), last = at === lines.length - 1;
  if (last && !age && !/\b(?:years?|toddler|\d)\b/.test(said)) return `That hurts. How old ${s === "they" ? "are" : "is"} ${s}, and did something happen, or did it come slowly?`;
  if (!age || !last && !YEARS.test(said)) return null;
  return `At ${age} that's hard to stand, and it's rarely meant the way it feels. What often helps:\n- **Side by side instead of face to face.** In the car, cooking, walking the dog. Talk comes when nobody looks at ${o}.\n- **One sentence, and no question:** "I'm here when you want me, and I won't push." Then really don't.\n- **Small things count.** A favorite dinner, a silly picture sent to ${o}.\n\nIf ${s} also stop${s === "they" ? "" : "s"} eating, sleeping or seeing friends for more than two weeks, talk to ${s === "they" ? "their" : s === "she" ? "her" : "his"} doctor. Did something happen between you two?`;
}

// Two jobs, one of them far away.
const TWO = /\b(?:between (?:two|2|these|the two|both) (?:jobs|offers|job offers)|(?:two|2) (?:job )?offers|two jobs|which job)\b/, FAR = /\b(?:an|one|1|(\d{2,3})|half an|two|2) (hours?|minutes?|mins?)(?: (?:and a half )?)? ?(?:away|drive|commute|each way|one way|from (?:home|here|my house))\b/;
const CHOOSE = /\b(?:what would you do|which (?:one|job)?|help me (?:decide|choose|pick)|what should i do|should i (?:take|pick|choose)|what do you think)\b/, MORE_PAY = /\$?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?: ?(k))?\b(?: dollars| bucks)?(?: more)?(?: (?:a|per) (month|year|week))?/;
function twoJobs(said, lines) {
  const at = lines.findIndex(line => TWO.test(line)); if (at < 0) return null;
  const far = lines.slice(at).map(line => FAR.exec(line)).findLast(Boolean); if (!far) return null;
  const minutes = /^min/.test(far[2]) ? Number(far[1]) : /^half/.test(far[0]) ? 30 : /^(?:two|2)/.test(far[0]) ? 120 : 60; if (!(minutes >= 20 && minutes <= 180)) return null;
  const hours = Math.round(minutes * 2 * 5 * 48 / 60 / 10) * 10, weekly = Math.round(minutes * 10 / 60 * 10) / 10, asks = CHOOSE.test(said);
  const more = /\bmore\b/.test(said) || lines.slice(0, -1).some(line => CHOOSE.test(line)) ? MORE_PAY.exec(said) : null;
  if (more && !FAR.test(said)) { const year = Number(more[1].replace(/,/g, "")) * (more[2] ? 1000 : 1) * ({ month: 12, week: 52 }[more[3]] ?? 1); if (year >= 500 && year < 500000) { const each = year / hours; return `$${Math.round(year).toLocaleString("en-US")} more a year, for about ${hours} hours on the road: that's **$${each.toFixed(2)} for each hour of driving**, before gas and taxes.\n\n${each < 15 ? "I wouldn't sell my evenings for that. I'd take the near one, and use the time." : each < 30 ? "That's close. I'd let the work decide then: which one would you still want on a rainy Monday in February?" : "That's real money. If the work is good too, I'd take it, and ask for a day or two a week from home."}`; } }
  if (!asks || !fresh(lines.slice(at), CHOOSE)) return null;
  return `I'd put a price on the road first. ${minutes === 60 ? "An hour" : `${minutes} minutes`} each way is ${weekly} hours a week, about ${hours} a year. Take what it pays more, minus gas, and divide it by ${hours}. That's what you'd earn for each hour in the car.\n\nThen ask which one you'd still want on a rainy Monday in February. ${lines.some(line => /\bboring\b/.test(line)) ? `A boring job near home leaves you ${weekly} hours a week for something that isn't.` : `The near one gives you ${weekly} hours a week back.`} A long drive doesn't get shorter.\n\nHow much more does it pay? Then I'll work it out.`;
}

// A back that sits all day.
const SITS = /\b(?:back|neck|shoulders?)\b.{0,40}\b(?:sitting|desk|chair|computer|office)\b|\b(?:sitting|sit|desk|chair|computer)\b.{0,40}\b(?:back|neck|shoulders?)\b/, STRETCH = /\b(?:stretch\w*|exercises?|moves?|what (?:can|should) i do)\b/;
function stretches(said, lines) {
  if (!lines.some(line => SITS.test(line))) return null;
  if (/\b(?:mat|floor|space|room)\b/.test(said) && /\b(?:dont|no|without|cant)\b/.test(said) && lines.slice(0, -1).some(line => STRETCH.test(line))) return "You don't need one. All of these work on your chair or standing at the desk, in the clothes you have on.";
  if (!STRETCH.test(said) || /\bstretch(?:ed|ing) (?:my|the) (?:budget|money)\b/.test(said) || !fresh(lines, STRETCH)) return null;
  return "These work right at the desk, slowly, and never into pain:\n1. **Twist:** sit tall, feet flat. One hand on the chair back, the other on the opposite knee, and turn. 10 to 15 seconds, then the other side.\n2. **Cat and cow:** hands on your knees. Breathe in and arch your back, breathe out and round it. Five or six times.\n3. **Long back:** stand with your feet apart, hands on the desk, and walk back until your arms and back are long. 15 to 30 seconds.\n4. **Side:** one arm up, lean over to the other side. 10 seconds each.\n\nWhat helps most is getting up every half hour, even if it's just for water. Say \"remind me every 30 minutes to stand up\", and I will.";
}

// "How do I get better at remembering names", "any tricks".
const NAMES = /\b(?:remember(?:ing)?|forget(?:ting)?|bad (?:at|with)|better (?:at|with)|good (?:at|with)) (?:\w+ )?(?:peoples? )?names\b/;
function names(said, lines) {
  if (!NAMES.test(said) || !/\b(?:how|tips?|tricks?|help|always|im (?:so |really )?bad|cant|keep)\b/.test(said) || !fresh(lines, NAMES)) return null;
  return "Mostly you didn't forget it, you never really heard it. So:\n1. **Listen to the name**, not to what you'll say next.\n2. **Say it back at once:** \"Nice to meet you, Victoria.\"\n3. **Make a silly picture.** Victoria on a throne with a crown. The sillier, the better it sticks.\n4. **Use it again** after a minute, and once when you say goodbye.\n5. **Go over them in the car** on the way home, and again the next day.";
}

/** Good advice for this line of the talk, or null. `earlier`: the lines before, oldest first. */
export function goodAdvice(text, earlier = [], { tag = "" } = {}) {
  const said = plain(text); if (!said || said.length > 160) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  return party(said, lines) ?? owed(said, lines) ?? jobless(said, lines, /-US\b/i.test(tag)) ?? snooped(said, lines) ?? silent(said, lines) ?? twoJobs(said, lines) ?? stretches(said, lines) ?? names(said, lines);
}
