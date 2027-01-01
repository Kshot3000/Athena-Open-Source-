/**
 * CLOSE-TALK-1: talks around a kitchen table in which a wrong word costs something, or a real one helps at once.
 *
 * What her models said (2027-01-01). "Trying to quit smoking", "day 3", "I really want one right now": the 2B,
 * "if you really need a cigarette right now ...". "I make 52000", while asking for a raise: the 4B, "a solid
 * twenty percent, based on standard market adjustments". "I burned dinner", "everyone is hungry": the 2B, "did
 * you hurt yourself?", and the 4B put the burnt scraps into the eggs. "My son asked me where babies come from":
 * the 2B, "new life starts inside you every day".
 *
 * Sources, read 2027-01-01. Cravings: smokefree.gov (how to manage cravings, managing withdrawal) and nhs.uk
 * (understand your smoking triggers and cravings). Raise: themuse.com, "How much of a raise should I ask for".
 * A child's question: nemours.org/kidshealth, "Answering Questions About Sex".
 */
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();

// A cigarette, right now.
const QUITS = /\b(?:quit\w*|stop(?:ped|ping)?|gave up|giving up|give up|off) (?:smoking|cigarettes|vaping|cigs|the cigarettes|nicotine|tobacco)\b|\b(?:smoke|nicotine) free\b/;
const OTHERS = /\bmy (?:son|daughter|husband|wife|mom|mum|dad|mother|father|brother|sister|friend|boyfriend|girlfriend|partner|kid|teen\w*|boss|neighbou?r)\b/;
const CRAVES = /\b(?:crav\w*|(?:want|need|dying for|could use|thinking about|dreaming of|would kill for|gonna have|about to (?:have|smoke|buy)) (?:\w+ ){0,2}?(?:one|cigarette|cig|smoke|vape|pack|puff|drag|it)\b|(?:cant|can not) (?:stand|take|do) (?:it|this)|(?:gonna|going to|about to) (?:cave|give in|crack|smoke))\b/;
const SLIPPED = /^(?:(?:ugh|well|so|ok|damn|sorry|i think|athena) )*i (?:just |already )?(?:smoked|had|caved|gave in|slipped|cracked|messed up|bummed)\b/;
function smoking(said, lines, us) {
  const at = lines.findIndex(line => QUITS.test(line) && !OTHERS.test(line)); if (at < 0) return null;
  const day = lines.map(line => /\bday (\d{1,3}|one|two|three|four|five|six|seven)\b|\b(\d{1,2}) days\b/.exec(line)).findLast(Boolean), which = day && (day[1] ?? day[2]);
  if (SLIPPED.test(said) && !/\b(?:dinner|lunch|coffee|breakfast|a (?:good|great|nice|bad|rough) )/.test(said)) return `One slip doesn't undo it. ${which ? `The days you did still count.` : "What you did so far still counts."} Get rid of the rest of the pack now, before the next one talks to you.\n\nWhat was going on right before? That's the moment to plan for.`;
  if (!CRAVES.test(said)) return null;
  return `Hold on for five minutes. A craving usually fades within a few, whether you smoke or not.${!which ? "" : Number(which) > 14 ? ` And you've come ${which} days without one.` : ` The first days are the strongest, and you're on day ${which}.`}\n\n- **Get up and go** somewhere you can't smoke, or walk around the block.\n- **Drink a glass of water**, slowly, or chew gum.\n- **Breathe ten times**, in through your nose, slowly out through your mouth.\n\nI'm here for those five minutes. What set it off?${us ? "\n\nIf it keeps coming, 1-800-QUIT-NOW is free, and there's a person on the line who does this all day." : ""}`;
}

// A number for the boss.
const RAISE = /\b(?:a|for a|my|get a|ask for a|the) (?:pay )?(?:raise|pay rise)\b|\bask(?:ing)? for more money\b/;
const WHICH = /\b(?:what (?:number|amount|percent(?:age)?|figure)|how much)\b.{0,30}\b(?:say|ask|name|give|want|request|for|should|raise)\b/;
const HOW_TO = /^(?:(?:hey|ok|so|athena) )*(?:(?:how (?:do|can|should|would) i|how to|whats the best way to|help me|i (?:want|need|have|would like|m going|am going) to|im going to|im gonna) )(?:\w+ )?(?:ask|get|bring up|negotiate)\b.{0,30}\b(?:raise|pay rise|more money)(?: at (?:work|my job)| at my next review| from my (?:boss|manager|company))?$/;
const PAY = /\b(?:i|we|im|currently|now)\b.{0,16}\b(?:make|making|earn|earning|get|paid|on|at)\b (?:about |around |like |only |just )?\$?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k\b)?(?: dollars| bucks)?( (?:an|per|a) hour| hourly)?/;
function raise(said, lines) {
  if (!lines.some(line => RAISE.test(line)) || /\b(?:rent|kids?|children|allowance)\b/.test(said)) return null;
  const now = PAY.exec(said), asked = WHICH.test(said), earlier = now ?? (asked ? lines.map(line => PAY.exec(line)).findLast(Boolean) : null);
  const there = /^(?:(?:well|about|almost|over|like|so|and) )*(?:ive (?:been|worked) (?:there|here|with them) |its been )?(?:(?:for|about|almost|over|like|around) )*(\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten) years?(?: now| already)?$/.exec(said);
  if (there && lines.slice(-3, -1).some(line => HOW_TO.test(line) || WHICH.test(line))) return `That helps, and what you've taken on in that time helps more. Is your job bigger than when you started? And what do you make now? Then we'll find the number.`;
  // Her model read its own instructions out: "say it in two sentences, and write these two sentences out in quotation marks".
  if (!now && !asked) return HOW_TO.test(said) ? `1. **Write down three things you did** that helped them, with a number each if you can.\n2. **Look up what the job pays** in your area, and pick one number.\n3. **Ask for 20 minutes** on a calm day, not in the hallway.\n4. **Say it short:** "I've taken on a lot this year, and it's worked out well. I'd like to talk about bringing my pay up to match."\n5. **If the answer is no:** "What would it take, and when can we look at it again?"\n\nHow long have you been there, and what do you make now? Then we'll find the number.` : null;
  const pay = earlier ? Number(earlier[1].replace(/,/g, "")) * (earlier[2] ? 1000 : 1) : 0, hourly = pay > 6 && pay < 200;
  const usual = "A normal yearly raise is 3 to 4 percent. When you've done clearly more than your job, people ask for 10 to 20.";
  const proof = "Look up what others get for your job in your area before you go in, and bring two or three things you did that helped them. Say the number, then be quiet and let them answer.";
  if (!hourly && (pay < 10000 || pay > 2_000_000)) return asked ? `${usual}\n\n${proof}\n\nWhat do you make now? Then I'll work out the number with you.` : null;
  const told = lines.slice(0, -1).some(line => WHICH.test(line)), with_ = percent => hourly ? `$${(pay * (1 + percent / 100)).toFixed(2)}` : `$${Math.round(pay * (1 + percent / 100)).toLocaleString("en-US")}`;
  return `From ${with_(0)}${hourly ? " an hour" : ""}, that looks like this:\n- **3 to 4 percent**, a normal yearly raise: ${with_(3)} to ${with_(4)}\n- **10 percent**, if you've taken on more: ${with_(10)}\n- **20 percent**, if it's really a bigger job now: ${with_(20)}\n\nI'd name one number, a little above what would make you happy, because they may meet you lower.${told ? "" : ` ${proof}`}`;
}

// Dinner is charcoal and everybody is hungry.
const BURNT = /\b(?:burn(?:ed|t)|ruined|dropped|wrecked|messed up|charred)\b.{0,16}\b(?:dinner|supper|lunch|the (?:food|chicken|roast|meat|rice|pasta|lasagna|casserole|turkey|ham|pizza|sauce))\b|\b(?:dinner|supper|lunch) is (?:burn(?:ed|t)|ruined|charcoal)\b/;
function burnt(said, lines, small) {
  if (!lines.some(line => BURNT.test(line))) return null;
  if (small && BURNT.test(said) && said.length < 60 && !/\b(?:what|how|hand|finger|arm|myself)\b/.test(said)) return "Oh no. It happens to the best cooks. Can you save any of it, or do we need a plan B?";
  if (!/\b(?:what (?:now|do i|can i|should i|else|next)|everyone|everybody|kids are|theyre|were all|hungry|starving|plan b|quick|ideas?)\b/.test(said) || /\b(?:restaurant|order|recipe for)\b/.test(said) || lines.slice(0, -1).some((line, at) => at > 0 && /\b(?:what now|hungry|starving|plan b|what (?:do|can|should) i)\b/.test(line))) return null;
  return "Plan B, on the table in 15 minutes:\n- **Scrambled eggs and toast.** Breakfast for dinner, and nobody complains.\n- **Pasta** with butter, garlic and cheese, or a jar of sauce.\n- **Quesadillas or grilled cheese**, if there's bread or tortillas.\n\nOr order a pizza and make it a story. Fill the burnt pot with hot water and a spoon of baking soda, and leave it until morning.\n\nWhat's in the fridge?";
}

// "Where do babies come from", asked by a child of theirs.
const BABIES = /\b(?:where (?:do )?(?:the )?bab(?:y|ies) (?:do )?come from|how (?:are )?babies (?:are )?(?:made|born)|where (?:he|she|they) came from|how (?:the|a) baby (?:gets?|got) (?:in|out))\b/, A_CHILD = /\b(?:my|our) (?:[\w-]+ ){0,3}?(son|grandson|nephew|boy|daughter|granddaughter|niece|girl|kids?|child|toddler|children)\b/;
const AGED = /\b(?:hes|shes|theyre|he is|she is|is|a|my|just|turned|only) (?:only |just |almost |turning )?(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b(?! (?:minutes|hours|days|times))|\b(\d{1,2})[- ](?:year|yr)/, NUMBERS = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const ageIn = line => { const m = AGED.exec(line), word = m?.[1] ?? m?.[2]; return word ? Number(word) || NUMBERS.indexOf(word) : 0; };
const LITTLE = `"A baby grows from a tiny egg in its mom's belly, in a special place called the womb. When it's big enough, it's born."`;
const BIGGER = `"When two grown-ups love each other, they like to be very close. A tiny cell from the dad, called sperm, joins a tiny egg in the mom. Then a baby starts to grow in her womb."`;
function babies(said, lines) {
  const at = lines.findLastIndex(line => BABIES.test(line) && A_CHILD.test(line)); if (at < 0) return null;
  const who = A_CHILD.exec(lines[at])[1], [he, him, his] = /^(?:son|grandson|nephew|boy)$/.test(who) ? ["he", "him", "his"] : /^(?:daughter|granddaughter|niece|girl)$/.test(who) ? ["she", "her", "her"] : ["they", "them", "their"], does = (one, more) => he === "they" ? more : one;
  const first = at === lines.length - 1, age = lines.slice(at).map(ageIn).findLast(Boolean) ?? 0, say = age >= 6 ? BIGGER : LITTLE;
  if (!first && !(ageIn(said) && said.length < 40) && !/\bwhat (?:do|should|can|would) i (?:say|tell|answer)\b|\bhow (?:do|should|can) i (?:say|explain|tell|put|answer)\b/.test(said)) {
    return /\bhow (?:does|did|do|will) (?:the baby|it|they|babies) (?:get|come|go) (?:in|inside|there)\b/.test(said) ? `You could say: ${BIGGER}\n\nThat's true, and it's enough. Many children under six are fine with it too.`
      : /\bhow (?:does|did|do|will) (?:the baby|it|they|babies) (?:get|come) out\b/.test(said) ? `You could say: "There's a special opening for it, between the mom's legs. It's hard work for her, and a doctor or a nurse helps. Sometimes the doctor helps it out through the belly."` : null;
  }
  // The same words twice help nobody.
  if (!first && lines.slice(at, -1).every(line => !ageIn(line)) && ageIn(said) && age < 6) return `Then that's just right for ${him}: those two sentences, and wait. ${he === "they" ? "They'll" : he === "he" ? "He'll" : "She'll"} ask when ${he} ${does("wants", "want")} more, and then you answer only that.`;
  if (!first && !ageIn(said)) return `Just this: ${say}\n\nSay it the way you'd say where apples come from. Calm is what ${he} ${does("remembers", "remember")}.`;
  if (age >= 10) return `At ${age}, ${he} can have the real facts. Ask first what ${he} ${does("has", "have")} heard already. Then something like: ${BIGGER}\n\nSay that ${he} can always come back to you with this. A good book for ${his} age, left in ${his} room, helps too.`;
  return `${age ? `At ${NUMBERS[age] ?? age}, short` : "Short"} and true is enough. You could say: ${say}\n\nThen wait. ${age >= 6 ? `Answer what ${he} ${does("asks", "ask")} next, and no more than that.` : "Most little ones are happy with that and go back to their toys."} If ${he} ${does("wants", "want")} to know more, ${he}'ll ask, and it's good that ${he} ${does("asks", "ask")} you.${first && !age ? ` How old ${does("is", "are")} ${he}?` : ""}`;
}

// Somebody of theirs comes after years of silence.
const APART = /\b(?:havent|have not|didnt|hadnt|not) (?:really )?(?:talked|spoken|seen|spoke|talk)\b.{0,30}\b(?:years?|months|ages|a long time|long)\b/, KIN = /\bmy (?:\w+ )?(sister|brother|mom|mum|mother|dad|father|daughter|son|cousin|aunt|uncle|friend)\b/;
function apart(said, lines) {
  if (!lines.some(line => APART.test(line)) || !/\bwhat (?:do|should|can|would|will) i (?:even |ever )?(?:say|tell|talk)\b/.test(said)) return null;
  const kin = lines.map(line => KIN.exec(line)?.[1]).findLast(Boolean); if (!kin) return null;
  const her = /^(?:sister|mom|mum|mother|daughter|aunt)$/.test(kin) ? ["her", "she"] : /^(?:brother|dad|father|son|uncle)$/.test(kin) ? ["him", "he"] : ["them", "they"];
  return `Keep it short and warm: "I'm really glad you're here. I've missed you."\n\nThat's enough at the door. Then ask about ${her[0] === "them" ? "their" : her[0] === "him" ? "his" : "her"} life, and listen. Leave what came between you for a quiet hour. If it comes up, this opens more than it closes: "I'm sorry for my part in it. I don't want to lose two more years."`.replace("two more years", "any more time");
}

/** What is to be said in one of these talks, or null. `earlier`: the lines before, oldest first. */
export function closeTalk(text, earlier = [], { small = false, tag = "" } = {}) {
  const said = plain(text); if (!said || said.length > 160) return null;
  const lines = [...earlier.slice(-5).map(plain), said];
  return smoking(said, lines, /-US\b/i.test(tag)) ?? raise(said, lines) ?? burnt(said, lines, small) ?? babies(said, lines) ?? (small ? apart(said, lines) : null);
}
