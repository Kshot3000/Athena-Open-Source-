/**
 * LETTER-READY-1: the letters everybody writes sooner or later. "Write an email
 * to my landlord that the heater is broken" took her small model half a minute,
 * and it put in what nobody had told it: a wrong date for Friday, "I have
 * attached a copy of my receipt and the photos", a reason for the day off. These
 * stand at once, hold what was told and nothing else, and leave the rest in
 * brackets. Everything that is said about them afterwards ("my name is Dana",
 * "make it thursday", "less formal") works as on any other letter of hers
 * (letter-real.mjs). Fixed texts, English, nothing stored.
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { tidy } from "./speeches.mjs";
import { isFirstName, properName } from "./proper.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const up = text => text ? text[0].toUpperCase() + text.slice(1) : "";
const START = "(?:(?:hey|hi|ok|okay|so|and|now|athena|um|well|please) )*(?:(?:can|could|would|will) you (?:please )?|i (?:need|want|have|would like) (?:you )?(?:to )?|id like (?:you )?(?:to )?|help me (?:to |with )?|please )*(?:(?:write|draft|make|create|do|send|type|give)(?: up)?(?: me| back)? )?", KIND = "(?:(?:an?|the|some|short|quick|nice|polite|formal|little|strong|firm) )*(e ?mail|letter|note|message|complaint|apology|thank you (?:note|letter|email|message|card)|resignation letter|letter of resignation|excuse(?: note)?|sick note|notice)";
const ORDER = new RegExp(`^${START}${KIND}[ ,]+(?:to |for )?(.+)$`), DIRECT = new RegExp(`^${START.replace("type|give)", "type|give|write to|write)")}(?:e ?mail|write(?: back)?(?: to)?|message|reply to) (.+)$`);
const NOT = /\b(?:poem|story|song|speech|toast|card|resume|cover letter|recommendation|reference|love letter|santa|tooth fairy|congress\w*|senator|mayor|president|editor|court|judge|lawyer|attorney|immigration|visa|demand letter|in (?:spanish|german|french|italian|portuguese|chinese|japanese)|paragraphs?|pages?|words|funny|rhyme|list|code|reminder|died|death|funeral|passed away|cancer|lawsuit|sue|suing|police|word document|pdf|docx|print|and (?:then |also )?(?:remind|save|put|set|add|send|open|read))\b/;
// More was told than such a letter says: "and he doesn't answer my calls", "I need it by Monday". Then her model writes it, with all of it in.
const MORE = /\b(?:and (?:he|hes|she|shes|they|theyre|it|its|my|the|nobody|no one|im|i(?! cant| can not))\b|but|also|otherwise|or else|already|again|(?:he|she|they) (?:said|says|told|doesnt|dont|wont|promised|keeps?|never|ignores?)|i need (?:it|this|that)|by (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next|the)|angry|serious|sarcastic|threaten\w*|second time|third time)\b/;
/** @param {(to: any, said: string, raw: string) => string} type */
const plainly = type => (to, said, raw) => MORE.test(said) ? "" : type(to, said, raw);
const DAY = "(?:(?:this |next |on )*(?:mon|tues|wednes|thurs|fri|satur|sun)days?|tomorrow|today|tonight|next week|this week|the \\d{1,2}(?:st|nd|rd|th)|(?:on )?(?:january|february|march|april|may|june|july|august|september|october|november|december) \\d{1,2}(?:st|nd|rd|th)?)";
const day = text => String(text ?? "").replace(/\b(?:mon|tues|wednes|thurs|fri|satur|sun)days?\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/g, up);
const since = said => { const m = kept("\\b(since|for(?: the last| the past)?|the last|the past) (yesterday|last \\w+|\\w+day(?: (?:morning|night|evening))?|this morning|(?:a|an|two|three|four|five|six|\\d{1,2}|a few|several|about a) (?:days?|weeks?|months?|nights?|hours?))\\b").exec(said); return m ? `${/^since/.test(m[1]) ? "since" : "for"} ${day(m[2])}` : ""; };
const PERSON = "(boss|manager|supervisor|work|hr|landlord|land ?lady|property manager|rental office|super|teacher|school|principal|daycare|coach|professor|neighbou?rs?|coworkers?|co workers?|team|everyone|family|friends|aunt|uncle|grandma|grandmother|grandpa|grandfather|mom|mother|dad|father|sister|brother|cousin|friend|best friend|airline|restaurant|hotel|store|shop|company|gym|dentist|doctor|doctors office|dentists office|client|customer|wife|husband|girlfriend|boyfriend|partner|son|daughter)";
/** Who it goes to: { role, name, whose } */
function whom(rest) {
  const both = /^(?:to )?(?:my )?(?:mom and dad|dad and mom|parents)\b/.exec(rest); if (both) return { role: "parents", at: both[0].length };
  const child = kept("^(?:to )?(?:my )?(sons?|daughters?|kids?|childs?|grandsons?|granddaughters?) (?:\\w+ )?(teacher|school|coach|principal|daycare|professor)\\b").exec(rest); if (child) return { role: child[2], child: child[1].replace(/s$/, ""), at: child[0].length };
  const m = kept(`^(?:to |about |against )?(?:my |our |the |a |an |all )*(?:\\w+ )?${PERSON}s?\\b(?: ([a-z]{2,15})(?= (?:that|about|asking|saying|because|to|for)\\b))?`).exec(rest); if (m) return { role: m[1].replace("co worker", "coworker"), name: m[2] && !/^(?:office|manager|again|back|and|know|asking|saying|about|that)$/.test(m[2]) ? properName(m[2]) : "", at: m[0].length };
  return { role: "", at: 0 };
}
const HELLO = { boss: "Hi [boss's name]", manager: "Hi [manager's name]", supervisor: "Hi [supervisor's name]", landlord: "Dear [landlord's name]", landlady: "Dear [landlady's name]", "land lady": "Dear [landlady's name]", teacher: "Dear [teacher's name]", coach: "Hi [coach's name]", professor: "Dear Professor [last name]", principal: "Dear [principal's name]", neighbor: "Hi [neighbor's name]", neighbour: "Hi [neighbour's name]", coworkers: "Hi everyone", coworker: "Hi [name]", team: "Hi everyone", everyone: "Hi everyone", family: "Hi everyone", friends: "Hi everyone", aunt: "Dear Aunt [name]", uncle: "Dear Uncle [name]", grandma: "Dear Grandma", grandmother: "Dear Grandma", grandpa: "Dear Grandpa", grandfather: "Dear Grandpa", mom: "Dear Mom", mother: "Dear Mom", dad: "Dear Dad", father: "Dear Dad", parents: "Dear Mom and Dad" };
const hello = ({ role, name }) => name ? `${/^(?:aunt|uncle)$/.test(role) ? `Dear ${up(role)}` : /landlord|teacher|professor/.test(role) ? "Dear" : "Hi"} ${name}` : HELLO[role] ?? (/^(?:sister|brother|cousin|friend|best friend|client|customer|wife|husband|girlfriend|boyfriend|partner|son|daughter)$/.test(role) ? "Hi [name]" : "Hello");
const letter = (subject, to, body, close = "Thank you,", sign = "[your name]") => `Subject: ${subject}\n\n${hello(to)},\n\n${body.filter(Boolean).join("\n\n")}\n\n${close}\n${sign}`;
const BROKEN = /\b(?:my |our |the |a )?((?:bath(?:room|tub) |kitchen |front |back |bedroom |hot |window |garage |ceiling )?(?:heater|heating|heat|furnace|ac|a c|air conditioner|air conditioning|sink|faucet|toilet|shower|tub|drain|pipes?|ceiling|roof|window|door|lock|fridge|refrigerator|stove|oven|dishwasher|washer|dryer|water heater|hot water|water|lights?|outlets?|power|elevator|smoke detector|mold|mice|roaches|bugs|rats))\b(?: (?:(?:is|are|has|have|isnt|arent|doesnt|dont|wont|keeps?|just|still|been|stopped|not|s) ?)*((?:broken|leaking|leaks|dripping|drips|clogged|overflowing|out|broke|down|busted|not working|working|work|cracked|stuck|flickering|open|close|lock|turn on|flush|drain|running)?))?/;
const THIRD = { he: ["He", "him", "his"], she: ["She", "her", "her"] };

const TYPES = [
  // Something in the home is broken, to whoever has to fix it.
  plainly((to, said) => {
    if (!/^(?:landlord|land ?lady|property manager|rental office|super)$/.test(to.role)) return ""; const m = BROKEN.exec(said); if (!m || /\b(?:deposit|rent|lease|moving out|dog|pet)\b/.test(said)) return "";
    m[2] ??= ""; const thing = m[1].replace(/^a c$|^ac$/, "AC"), none = /\b(?:no|dont have(?: any)?|without) (?:hot water|water|heat|power)\b/.test(said), many = /s$|mice/.test(thing) && !/ac$/i.test(thing), pest = /^(?:mold|mice|roaches|bugs|rats)$/.test(thing), leak = /leak|drip|overflow|ceiling/.test(said), cold = /^(?:heat\w*|furnace)$/.test(thing), when = since(said);
    const state = pest ? "" : /leak/.test(m[2]) ? `${many ? "are" : "is"} leaking` : /drip/.test(m[2]) ? `${many ? "are" : "is"} dripping` : /clog|overflow|crack|stuck|flicker/.test(m[2]) ? `${many ? "are" : "is"} ${/flicker/.test(m[2]) ? "flickering" : m[2]}` : /out|down|broke$|broken|busted/.test(m[2]) ? `${many ? "are" : "is"} ${/out|down/.test(m[2]) ? m[2] : "broken"}` : /running/.test(m[2]) ? "keeps running" : /lock|close|open|drain|flush|turn on/.test(m[2]) && m[2] ? `won't ${m[2]}` : /\b(?:broken|busted)\b/.test(said) ? `${many ? "are" : "is"} broken` : /\bclogged\b/.test(said) ? `${many ? "are" : "is"} clogged` : /\bleak/.test(said) ? `${many ? "are" : "is"} leaking` : "isn't working";
    const lasting = when && /^(?:is|are|isn't) /.test(state) ? state.replace(/^isn't working/, "hasn't been working").replace(/^(?:is|are) /, many ? "have been " : "has been ") : state, lacks = none ? /hot water|water|heat|power/.exec(said)?.[0] : "";
    const fact = none ? `${when ? `We've had no ${lacks}` : `We have no ${lacks}`} at [your address]${when ? ` ${when}` : ""}.` : pest ? `There ${many ? "are" : "is"} ${thing} at [your address], in the [room]${when ? `, ${when}` : ""}.` : `The ${thing} at [your address] ${lasting}${when ? ` ${when}` : ""}.`;
    return letter(none ? `No ${/hot water|water|heat|power/.exec(said)?.[0]} at [your address]` : pest ? `${up(thing)} at [your address]` : `${up(thing)} ${state}, [your address]`, to, [fact, `${cold || none ? "It can't wait long, so please send somebody as soon as you can." : leak ? "Water does damage quickly, so please send somebody as soon as you can." : "Please have it looked at."} Which day and time would that be?`, "You can reach me at [your phone number]."]);
  }),
  // A day off.
  plainly((to, said) => {
    const m = kept(`\\b(?:for|to (?:take|have|get)|if i (?:can|could) (?:take|have|get)|can i (?:take|have|get)|(?:need|needing|want|taking|about|request(?:ing)?)) (?:off )?(?:(${DAY}(?: and ${DAY}| (?:to|through) ${DAY})?|a day|a few days|two days|three days|time|the day|the week|a week|the afternoon|the morning)) off\\b(?: (?:for|because|to) (.{3,60}))?`).exec(said) ?? kept(`\\b(?:for|request(?:ing)?|take) (vacation|(?:some )?time off|pto)()\\b`).exec(said); if (!m || !/^(?:boss|manager|supervisor|work|hr|)$/.test(to.role)) return "";
    const when = /vacation|time|pto/.test(m[1]) ? /\b(?:next|this) week\b/.exec(said)?.[0] ?? "" : day(m[1].replace(/^on /, "")), why = m[2] && !/^(?:me|my boss)/.test(m[2]) ? m[2] : "", vague = /^(?:next|this) week$/.test(when), ask = vague ? `Could I take some time off ${when}` : when ? `Could I take ${when.replace(/^(?:a day|the day)$/, "a day")} off` : "Could I take some time off";
    return letter(vague ? `Time off ${when}` : when && !/^(?:a|the|two|three) /.test(when) ? `${up(when)} off` : "Time off", to.role ? to : { role: "boss" }, [`${ask}${/^(?:a |two |three )/.test(when) || !when || vague ? ", [which days]" : ""}?${why ? ` It's for ${why.replace(/\b(son|daughter|mom|dad|wife|husband|sister|brother|kid|friend|grandson|granddaughter)s (?=[a-z])/g, "$1's ")}.`.replace(/for (?=(?:go|see|visit|take|help|be|move|pick)\b)/, "to ") : ""}`, "If anything has to be finished before then, tell me and I'll do it first."]);
  }),
  // Sick, not coming in.
  plainly((to, said) => {
    if (!/^(?:boss|manager|supervisor|work|hr|team|coworkers?|)$/.test(to.role) || !/\bim (?:\w+ )?(?:sick|ill|not feeling well)\b|\bi (?:am (?:\w+ )?(?:sick|ill)|have (?:the|a) (?:flu|cold|fever|stomach bug|migraine)|cant (?:come|make it) (?:in|to work))\b|\bcall(?:ing)? in sick\b|\bsick (?:note|day|leave)\b/.test(said) || /\b(?:son|daughter|kid|mom|dad|wife|husband|two weeks|surgery)\b/.test(said)) return "";
    const when = new RegExp(`\\b(${DAY})\\b`).exec(said)?.[1] ?? "today", ill = /\b(?:the|a) (?:flu|cold|fever|stomach bug|migraine)\b/.exec(said)?.[0];
    return letter(`Out sick ${day(when)}`, to.role ? to : { role: "boss" }, [`${ill ? `I have ${ill}` : "I'm sick"} and can't come in ${day(when)}.`, "I'll let you know how tomorrow looks. If something can't wait, send me a message."]);
  }),
  // They themselves won't be in class.
  (to, said) => {
    if (!/^(?:teacher|professor|school)$/.test(to.role) || to.child || !/\b(?:im|i am|i will|ill|i) (?:\w+ ){0,2}?(?:sick|ill|miss\w*|absent|cant come|cant make|wont be|late)\b/.test(said) || /\b(?:my (?:son|daughter|kid|child)|extension|grade)\b/.test(said)) return ""; const when = new RegExp(`\\b(${DAY})\\b`).exec(said)?.[1], sick = /\bsick\b|\bi am ill\b/.test(said), date = when ? day(when) : "[which day]";
    return letter(`Not in class ${date}`, to, [`${sick ? `I'm sick and can't come to class ${date}` : `I can't be in class ${date}${/\bbecause\b/.test(said) ? "" : ", because [the reason, in one sentence]"}`}. I'm in [course and section].`, "What will I miss, and what should I have done by the next time?"]);
  },
  // A child who was absent, stays home, or can't play.
  (to, said) => {
    if (!/^(?:teacher|school|principal|daycare|coach)$/.test(to.role)) return ""; const she = /\b(?:she|shes|shell|her|daughters?|granddaughters?)\b/.test(said), he = /\b(?:he|hes|hell|his|him|sons?|grandsons?)\b/.test(said), [S, o] = she ? THIRD.she : he ? THIRD.he : ["They", "them"], called = /\b(?:that |,)?([a-z]{3,12}) (?:will|is|was|wont|cant|has)\b/.exec(said)?.[1], kid = called && isFirstName(called) ? properName(called) : `[your ${to.child && !/kid|child/.test(to.child) ? to.child : she ? "daughter" : he ? "son" : "child"}'s name]`;
    if (!/\b(?:out|absent|miss(?:ing)?|sick|home|cant (?:come|play|make|be)|wont (?:be|play|come|make)|not (?:coming|be there|be in|going)|late)\b/.test(said) || /\b(?:bull\w*|grades?|homework|failing|meeting|conference)\b/.test(said)) return "";
    const was = /\b(?:was|were) (?:absent|out|sick|home)\b|\bmissed\b/.test(said), past = /\b(?:yesterday|last \w+day|on \w+day)\b/.exec(said)?.[0];
    const when = was ? past ?? "" : new RegExp(`\\b(${DAY})\\b`).exec(said)?.[1] ?? "", ill = /\b(?:a |the )(?:cold|flu|fever|stomach bug|cough|headache|ear infection|sore throat)\b/.exec(said)?.[0], late = /\blate\b/.test(said), appointment = /\b(?:a |an )?(doctors?|dentists?|dental) (?:appointment|visit)\b/.exec(said)?.[1], play = to.role === "coach", date = when && kept(`\\b(?:until|till?) ${DAY}`).test(said) ? `until ${day(when)}` : when ? day(when.replace(/^(?=(?:mon|tues|wednes|thurs|fri|satur|sun)day)/, "on ")) : "[which day]";
    if (was) return letter(`${kid} ${date.replace(/^on /, "")}`, to, [`Please excuse ${kid} for ${date.replace(/^on /, "")}. ${ill ? `${S} had ${ill}.` : appointment ? `${S} had a ${/doctor/.test(appointment) ? "doctor's" : "dentist"} appointment.` : /\bsick\b/.test(said) ? `${S} ${S === "They" ? "were" : "was"} sick.` : "[The reason, in one sentence.]"}`, `Could you send me what ${S.toLowerCase()} missed, so ${S.toLowerCase()} can catch up?`]);
    return letter(`${kid} ${date.replace(/^on /, "")}`, to, [`${kid} ${late ? "will be late" : play ? "can't play" : "won't be in school"} ${date}.${ill ? ` ${S} ${S === "They" ? "have" : "has"} ${ill}.` : appointment ? ` ${S} ${S === "They" ? "have" : "has"} a ${/doctor/.test(appointment) ? "doctor's" : "dentist"} appointment.` : /\bsick\b/.test(said) ? ` ${S}${S === "They" ? "'re" : "'s"} sick.` : ""}`, play || late ? "" : `Could you send me what ${o === "them" ? "they miss" : S.toLowerCase() + " misses"}, so ${S.toLowerCase()} can catch up?`]);
  },
  // The neighbors and the noise.
  plainly((to, said) => {
    if (!/^neighbou?r/.test(to.role)) return ""; const dog = /\bdogs?\b/.test(said), noise = /\b(?:bark\w*|loud|noise|noisy|music|parties|party|stomping)\b/.exec(said)?.[0]; if (!noise) return ""; const night = /\bnight|late|sleep|\d ?am\b/.test(said), dogs = /\bdogs\b/.test(said), music = /\bmusic\b/.test(said), party = /part/.test(said), many = dogs || party;
    return letter(dog ? "Your dog" : "A favor", to, [`I live next door, at [your house or apartment number]. ${dog ? `Your dog${dogs ? "s bark" : " barks"} a lot${night ? " at night. Maybe you don't hear it where you sleep." : ". Maybe you don't know, because it happens when you're out."}` : `${music ? "Your music" : party ? "Your parties" : "The noise from your place"} ${many ? "are" : "is"} loud here${night ? " at night" : ""}, probably louder than you think.`}`, `${night ? "It keeps us awake. " : ""}${dog ? `Could you have ${dogs ? "them" : "it"} inside ${night ? "at night" : "when you're out"}?` : `Could you turn it down${night ? " after ten" : ""}?`} If I'm ever too loud, tell me too.`, "My number is [your phone number]."], "Thanks, and no hard feelings,");
  }),
  // A bag that didn't arrive, a package that never came.
  plainly((to, said) => {
    const bag = /\b(?:(?:lost|missing|delayed) (?:my )?(?:bags?|luggage|suitcase|baggage)|(?:lost|missing) my (?:bags?|luggage|suitcase)|(?:bags?|luggage|suitcase) (?:is |was |got |never |didnt )(?:lost|missing|came|arrived?|come))\b/.test(said), parcel = /\b(?:package|parcel|order|delivery)\b.{0,16}\b(?:never|didnt|hasnt|not|missing|lost|late)\b/.test(said);
    if (bag) return letter("Missing bag, [flight number]", to.role ? to : { role: "airline" }, ["My bag didn't arrive.", "- Flight: [flight number], [from] to [to], on [date]\n- Bag tag: [number on the sticker]\n- It looks like this: [color, size, brand]\n- Report from the airport: [number, or \"none yet\"]\n- Bring it to: [address], [phone number]", "Where is it now, and when will I have it? Please also tell me how I get back what I have to buy until then."]);
    if (parcel) return letter("Order [order number] never arrived", { role: to.role || "company" }, ["My order hasn't arrived.", "- Order: [order number], from [date]\n- It should have been here on: [date]\n- Delivery address: [address]", "Please send it again, or give me my money back. Which of the two can you do, and by when?"]);
    return "";
  }),
  // A complaint: what they told, as their own sentence.
  (to, said, raw) => {
    if (!/\bcomplain\w*\b/.test(said) && !/^(?:restaurant|hotel)$/.test(to.role)) return ""; if (!/^(?:restaurant|hotel|store|shop|company|)$/.test(to.role)) return ""; const told = /(?:,|\bthat\b|\bbecause\b|\babout\b how|:)\s*((?:we|i|the|my|our|they|it|there)\b.{8,160})$/i.exec(raw)?.[1]; if (!told) return ""; const hotel = to.role === "hotel", place = to.role === "restaurant" ? "ate at your restaurant" : hotel ? "stayed at your hotel" : "was your customer", we = /\bwe\b/i.test(told);
    return letter(`My visit on [date]`, { role: "" }, [`On [date] ${we ? "we" : "I"} ${we ? place.replace("was your customer", "were your customers") : place}. ${tidy(told)}`, `That's not what ${we ? "we" : "I"} paid for. How do you want to make up for it? You can reach me at [email or phone number].`], "Regards,");
  },
  // More time for a paper.
  plainly((to, said) => {
    if (!/\bextension\b|\bmore time\b/.test(said) || !/^(?:professor|teacher|)$/.test(to.role)) return ""; const thing = /\b(?:on|for|with) (?:my |the |a |an )?((?:\w+ )?(?:paper|essay|assignment|project|homework|report|lab))\b/.exec(said)?.[1] ?? "", why = /\bbecause (.{5,80})$/.exec(said)?.[1];
    return letter(`Extension for ${thing ? `my ${thing}` : "[name of the assignment]"}`, to.role ? to : { role: "professor" }, [`I'm in [course and section]. I won't finish ${thing ? `my ${thing}` : "[name of the assignment]"} by [due date]${why ? "" : ", because [the reason, in one sentence]"}.${why ? ` ${tidy(why)}` : ""}`, "Could I hand it in by [new date]? [One sentence: how far you are.]"]);
  }),
  // Thank you.
  (to, said) => {
    if (!/\bthank(?:s|ing| you)?\b/.test(said)) return ""; if (/\binterview\b/.test(said)) return letter("Thank you for the conversation", { role: "" }, ["Thank you for your time [today]. It was good to hear how you work, above all about [one thing from the conversation].", "[One sentence: why this job suits you.] I'd like to do it.", "If you need anything else from me, write or call: [your phone number]."], "Best regards,").replace("Hello,", "Dear [name],"); const m = /\bfor (?:the |my |a |an |her |his |their |all (?:the |her |his |their )?)?((?!me\b|my\b|dinner invitation)[a-z ]{3,50}?)$/.exec(said.replace(/^.*?\bthank(?:s|ing| you)?\b(?: (?:note|letter|email|message|card))?/, "").replace(/^ (?:to|for) (?:my |our |the )?(?:\w+ )?(?:aunt|uncle|grandma|grandpa|grandmother|grandfather|mom|dad|sister|brother|cousin|friend|neighbor|teacher|coach|boss|coworkers?|team)s?\b/, "")) ?? (to.role && !/\bfor\b/.test(said.slice(-30)) ? ["", "[what they did, in your own words]"] : null); if (!m) return "";
    const doing = /^(?:helping|coming|watching|taking|driving|letting|having|being|hosting|bringing|cooking|picking|giving|teaching|sending|making|fixing|feeding|walking)\b/.test(m[1]), what = m[1].replace(/\bus\b/, "us"), kind = /^(?:sister|brother|cousin|friend|best friend|aunt|uncle|grandma|grandmother|grandpa|grandfather|mom|mother|dad|father|wife|husband|girlfriend|boyfriend|partner|son|daughter)$/.test(to.role);
    return `${hello(to)},\n\nThank you so much for ${doing ? what : what.startsWith("[") ? what : /^(?:help|support|advice|time|kindness|patience)$/.test(what) ? `your ${what}` : `the ${what}`}! ${doing || /\[|help|support|advice|time|kindness|patience/.test(what) ? "You didn't have to, and it made a real difference." : "You thought of me, and that's the best part of it."}\n\n[One sentence of your own: how you use it, or what it meant that day.]\n\n${kind ? "I hope we see each other soon.\n\nLove," : "Warm regards,"}\n[your name]`;
  },
  // Out of a membership or a subscription.
  plainly((to, said) => {
    const m = /\bcancel(?:l?ing)? (?:my |our |the )?((?:\w+ ){0,2}(?:membership|subscription|contract|account|plan|service|insurance|policy))\b/.exec(said); if (!m) return ""; const what = m[1];
    return letter(`Cancelling my ${what}, [member or account number]`, { role: "" }, [`Please cancel my ${what} at the earliest possible date.`, "- Name: [your full name]\n- Number: [member or account number]", "Please tell me in writing that it's cancelled and which day is the last one, and don't charge my card or my account after that day."]);
  }),
  // I'm sorry.
  (to, said) => {
    if (!/\b(?:apolog\w+|sorry)\b/.test(said)) return ""; const forgot = /\bforg(?:o|e)t(?:ting|ten)? (?:her|his|their|your|our|the|about (?:her|his|their|your|our|the)) ((?:\w+ ){0,2}\w+)$/.exec(said)?.[1], late = /\b(?:being|i was|im|was) (?:so )?late\b/.test(said), yelled = /\b(?:yell\w*|snapp\w*|shout\w*)\b/.test(said), missed = /\bmiss(?:ed|ing) (?:her|his|their|your|our|the) ((?:\w+ ){0,2}\w+)$/.exec(said)?.[1]; const what = forgot ? `I forgot your ${forgot}` : missed ? `I missed your ${missed}` : yelled ? "I yelled at you" : late ? "I was late" : ""; if (!what || /^(?:teacher|school|boss|manager|company|client|customer)$/.test(to.role) && !late) return "";
    return `${hello(to)},\n\n${what}, and I'm sorry.\n\n${yelled ? "You didn't deserve that, whatever the day was like. It was mine to handle, not yours." : late ? "You were waiting, and I should have told you right away." : "There's no good excuse, and I won't look for one. It wasn't because you don't matter to me. You do."}\n\n${/boss|manager|client|customer/.test(to.role) ? "It won't be the rule." : `I'd like to make it up to you. ${yelled ? "Can we talk, when you feel like it?" : "Do you have time for [dinner, coffee, a walk] this week? It's on me."}`}\n\n${/boss|manager|client|customer/.test(to.role) ? "Thank you for your patience," : "Love,"}\n[your name]`;
  },
  // Leaving a job.
  plainly((to, said) => {
    if (!/\b(?:resign\w*|resignation|quit(?:ting)?(?: my job)?|two weeks? notice|2 weeks? notice)\b/.test(said) || /\b(?:smok\w*|gym|school|team|club|subscription)\b/.test(said)) return ""; const last = new RegExp(`\\blast day (?:is|will be|would be) (?:on )?(${DAY})\\b`).exec(said)?.[1], two = /\b(?:two|2) weeks?\b/.test(said);
    return letter("My resignation", to.role && to.role !== "work" ? to : { role: "boss" }, [`I'm resigning from my job as [your position]. My last day will be ${last ? day(last) : two ? "[date, two weeks from today]" : "[date]"}.`, "I'll finish what I can until then and hand over the rest. Tell me who should take it.", "Thank you for the time here."], "Best regards,");
  }),
  // Money back from before: the deposit.
  plainly((to, said) => /\bdeposit\b/.test(said) && /^(?:landlord|land ?lady|property manager|rental office|)$/.test(to.role) && /\b(?:back|return\w*|refund|owes?|hasnt|havent|never)\b/.test(said) ? letter("My security deposit, [your old address]", to.role ? to : { role: "landlord" }, ["I moved out of [your old address] on [date] and gave back the keys that day. My deposit of [amount] hasn't come back to me yet.", "Please send it to [your new address] by [date, two weeks from today]. If you're keeping a part of it, please send me the list of what for, with the receipts.", "I have pictures of the home from the day I moved out: [yes, or take this line out]."]) : ""),
  // Moving out.
  plainly((to, said) => /\b(?:im|i am|we are|were|i will be|ill be) (?:moving out|leaving)\b|\bmove[- ]out notice\b|\bnot renew\w*\b/.test(said) && /^(?:landlord|land ?lady|property manager|rental office)$/.test(to.role) ? letter("Notice: moving out of [your address]", to, ["I'm giving notice for my home at [your address]. My last day there is [date].", "When can we walk through it together, and to whom do I give the keys? Please send the deposit to my new address: [address].", "Please write back that you got this letter."]) : ""),
  // An appointment that doesn't work.
  plainly((to, said) => {
    const m = /\b(reschedule|move|change|cancel)\b.{0,20}\b(?:appointment|visit|cleaning|checkup)\b/.exec(said); if (!m || /\b(?:reminder|calendar)\b/.test(said)) return ""; const off = m[1] === "cancel";
    return letter(`My appointment on [date]`, { role: "" }, [`I have an appointment on [date] at [time] and can't make it. ${off ? "Please cancel it." : "Do you have another one? [Two days or times that suit you] would be best."}`, "- Name: [your full name]\n- Born: [date of birth]\n- Phone: [your phone number]"]);
  }),
  // May I have a dog?
  plainly((to, said) => {
    const pet = /\b(?:get|have|adopt|keep) (?:a |an |another )(dog|cat|puppy|kitten|pet)\b/.exec(said)?.[1]; if (!pet || !/^(?:landlord|land ?lady|property manager|rental office)$/.test(to.role)) return "";
    return letter(`A ${pet} at [your address]?`, to, [`I'd like to have a ${pet} at [your address] and want to ask you first. [Breed or kind, age, size.]`, `Is that all right with you, and is there a pet agreement or an extra deposit? Please answer in writing, then it's clear for both of us.`]);
  }),
  // The rent comes late.
  plainly((to, said) => /\brent\b/.test(said) && /\b(?:late|cant pay|short|behind|more time)\b/.test(said) && /^(?:landlord|land ?lady|property manager|rental office)$/.test(to.role) ? letter("This month's rent, [your address]", to, [`The rent for [month] will be late. I can pay [amount] on [date] and the rest on [date].`, "Is that all right with you? A short yes in writing is enough, then we both know where we stand. I'm telling you now and not after the first, because I want this to stay in order."]) : ""),
  // More pay: a talk, not a letter with a number in it.
  plainly((to, said) => /\b(?:a|my|for) ?(?:pay )?raise\b/.test(said) && /^(?:boss|manager|supervisor|hr|)$/.test(to.role) ? letter("Fifteen minutes this week?", to.role ? to : { role: "boss" }, ["Could we sit down for fifteen minutes this week? I'd like to talk with you about my work and my pay.", "[One thing you did well this year, with a number if you have one.]", "[Two times that suit you.] Does one of them work?"]) : ""),
];
/** "Email my coworkers that the potluck is moved to thursday": their own sentence, with a greeting and a name. */
function told(to, said, raw) {
  if (!to.role || /^(?:airline|restaurant|hotel|store|shop|company|gym)$/.test(to.role)) return ""; const m = /\b(?:that|saying|to say|to tell (?:them|him|her)|and (?:say|tell (?:them|him|her)))(?: that)? ((?:i|im|i'm|i'll|i've|we|we're|we'll|the|my|our|there|it|it's|dinner|lunch|practice)\b.{6,180})$/i.exec(raw)?.[1]; if (!m || /\?|\b(?:he|she|him|her|his|they|them|their)\b|, (?:i|we|the|my|our|it)\b/i.test(m)) return "";
  const body = tidy(m), subject = up(m.replace(/^(?:the|my|our|there is|there's|it's|it is) /i, "").split(/,| (?:because|so|and|but|since) /)[0].split(" ").slice(0, 7).join(" ")).replace(/[.!]$/, "");
  return letter(tidy(subject).replace(/\.$/, ""), to, [body, /\b(?:moved|changed|cancel\w*|postponed)\b/.test(m) ? "If that doesn't work for you, please tell me." : ""], /^(?:coworkers?|team|everyone|family|friends?)$/.test(to.role) ? "See you," : "Thank you,");
}
/** A letter that stands at once, or "". `text` is the order as it was typed. */
export function readyLetter(text) {
  const raw = String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!]+$/, ""), said = plain(raw); if (said.length < 14 || said.length > 260 || NOT.test(said) || /^(?:how|what|why|when|who|should|is|are|did|does|do)\b/.test(said)) return "";
  const m = ORDER.exec(said), rest = m ? m[2] : DIRECT.exec(said)?.[1]; if (!rest || m && /^(?:note|notice|message)$/.test(m[1]) && /^(?:down|that|about|of)\b/.test(rest)) return "";
  const to = whom(rest), first = !to.role && (!m || /mail|message/.test(m[1])) && /^([a-z]{3,12}) (?:that|saying|and (?:say|tell))\b/.exec(rest)?.[1]; if (first && isFirstName(first)) { to.role = "friend"; to.name = properName(first); }
  const whole = m && !/^(?:e ?mail|letter|note|message|notice)$/.test(m[1]) ? `${m[1]} ${rest}` : rest;
  // "My son's teacher, Ms. Smith": a name with its title is never left to be filled in.
  const titled = /\b(mr|mrs|ms|miss|dr|coach|professor)\b\.? (?!(?:mrs?|ms|miss|dr)\b)([a-z][a-z'-]{1,20})\b/i.exec(raw), named = titled && !/^(?:that|who|and|about|because|to|for|is|at|in)$/i.test(titled[2]) ? `${up(titled[1].toLowerCase())}${/^(?:mrs?|ms|dr)$/i.test(titled[1]) ? "." : ""} ${/[A-Z]/.test(titled[2]) ? titled[2] : up(titled[2])}` : "";
  for (const type of TYPES) { const made = type(to, whole, raw); if (made) return named ? made.replace(/^((?:Dear|Hi) )(?:Professor )?(?:\[[a-z' ]*name\]|mrs?|ms|dr)(?=,$)/im, `$1${named}`) : made; }
  return told(to, whole, raw);
}
