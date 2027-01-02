/**
 * ACHE-1: "my back hurts", "I have a cold", "my daughter has an earache".
 *
 * Asked on the phone's real small brain (2026-12-31), sixteen everyday aches
 * got invented danger. "My knee hurts" and "my tooth hurts" were answered with
 * a sick daughter nobody had named and a call to 911, a cold with "call 911 if
 * you can't keep fluids down". A model that size does not know which signs are
 * real, so the first answer to a plain complaint is fixed, and the same facts
 * go along when somebody tells more. What follows is her own talk again.
 *
 * Facts only, in our own words, all read 2026-12-31. nhs.uk: back pain, neck
 * pain, shoulder pain, knee pain, joint pain, sore throat, cough, flu, stomach
 * ache, diarrhoea and vomiting, toothache, earache, eye pain, hay fever,
 * headaches, croup, rashes in babies and children. 111.wales.nhs.uk: common
 * cold, dizziness. aad.org: "Rash 101 in adults".
 */
import { RegExp } from "./kept-pattern.mjs";
import { numbersFor } from "./care.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?!, -]+/gu, " ").replace(/\s+/g, " ").trim();
const KID = "(?:son|daughter|kid|child|baby|toddler|little (?:one|boy|girl)|grandson|granddaughter|boy|girl)s?";
const ADULT = "(?:wife|husband|mom|mum|dad|mother|father|sister|brother|friend|partner|boyfriend|girlfriend|grandma|grandpa|grandmother|grandfather|boss|neighbor|roommate|coworker)";
const PILL = "The pain reliever you usually take, as its label says.", KID_PILL = "A children's pain reliever, by the label for their weight and age. Never aspirin.";
const COLD = "Something cold on it, like frozen peas in a towel, for up to 20 minutes every 2 to 3 hours.";
// A child fighting for air, nhs.uk on croup.
const AIR = "they fight for breath, the skin pulls in under the ribs, the lips turn blue or grey, or they are limp or hard to wake";

const hurts = part => `(?:${part}) (?:is |are |has |have |really |still |just |always |been |so )*(?:hurts?|hurting|aches?|aching|killing me|sore|stiff|acting up|throbbing)|(?:sore|stiff|bad|aching|achy) (?:${part})|(?:${part}) ?(?:aches?|pains?)|pains? in (?:my|his|her|the) (?:\\w+ )?(?:${part})`;
/** name, how it sounds, what helps, when to see a doctor, when to call at once, her question. `kid`: what differs for a child. */
const ACHES = [
  ["head", `${hurts("head")}|migraine|head is (?:pounding|splitting)`, "your head",
    ["Water, and something to eat if that was a while ago.", "Rest in a dim, quiet room, and a break from the screen.", PILL],
    "it keeps coming back, gets worse, or comes with vomiting or sore eyes",
    "it came suddenly and is the worst ever, it follows a blow to the head, or it comes with a stiff neck and fever, confusion, weakness, or trouble speaking or seeing", "Did you sleep badly, or has it been a long day?"],
  ["ear", hurts("ears?"), "your ear",
    ["A warm, damp cloth on the ear.", PILL, "Nothing into the ear: no cotton swabs, no water."],
    "it lasts more than 2 or 3 days, you have a fever, the ear is swollen or runs, or you hear less", "", "Is it one ear or both?",
    { doctor: "it lasts more than 2 or 3 days, they have a fever, the ear is swollen or runs, they hear less, or they are under 2 and both ears hurt" }],
  ["tooth", hurts("tooth|teeth|gums?"), "your tooth",
    ["A pain-relieving gel for the mouth from the drugstore, or the pain reliever you usually take, as its label says.", "Soft, lukewarm food, chewed on the other side.", "A soft brush, and no floss right around that tooth."],
    "**a dentist:** it lasts more than 2 days, comes with a fever, a bad taste or red gums, hurts when you bite, or your cheek is swollen",
    "the swelling reaches your eye or neck, or makes it hard to breathe, swallow or speak", "Is it there all the time, or only when you bite?",
    { help: [KID_PILL, "Soft, lukewarm food, chewed on the other side.", "A soft brush, and no floss right around that tooth."] }],
  ["throat", hurts("throat"), "your throat",
    ["Plenty of water, and cool or soft food.", "Gargle with warm salty water.", "Ice cubes or hard candy to suck, and no smoke around you."],
    "it's no better after a week, you have a high fever, or you pee much less than usual",
    "you can't swallow, you drool, your breath makes a high whistling sound, or breathing is hard", "Is it only the throat, or a cold too?",
    { help: ["Plenty to drink, in small sips.", "Cool or soft food, like yogurt or a popsicle.", KID_PILL], doctor: "they are under 5, it's no better after a week, they have a high fever, or they pee much less than usual", now: "they can't swallow, they drool, their breath makes a high whistling sound, or breathing is hard" }],
  ["stomach", hurts("stomach|tummy|belly"), "your stomach",
    ["Rest, and small sips of water.", "Plain food in small amounts when you feel like it.", "A pharmacist can say what helps if it's cramps, wind or heartburn."],
    "it suddenly gets much worse, you're pregnant, you see blood in the toilet, it keeps coming back, or vomiting or diarrhea goes on for days",
    "it came suddenly and is severe, you throw up blood or something green or like coffee grounds, your stool is black and sticky, you can't pee, or you can't pass stool or gas at all", "Where does it hurt, and since when?",
    { help: ["Rest, and small sips of water.", "Plain food in small amounts when they feel like it.", "Ask when they last went to the toilet. Often that is all it is."], doctor: "it gets worse, keeps coming back, there is blood in the toilet, or vomiting or diarrhea goes on for days" }],
  ["sick", "(?:im|i am|been|hes|shes|theyre|is|are|keeps?|i|he|she|have been|has been)(?: \\w+)? (?:throwing up|vomiting|puking|threw up)|threw up|(?:feel|feeling|im|hes|shes) (?:really |so |very |a bit |kind of )?(?:nauseous|nauseated|queasy)|(?:have|has|got) (?:the |a |bad )?(?:diarrhea|diarrhoea|stomach (?:bug|flu)|the runs)", "",
    ["Small sips of water, often, rather than a whole glass.", "Rest. Eat plain food when you feel like it again.", "Stay home, and wash your hands with soap, so the others don't get it."],
    "nothing stays down, you pee very little, there is blood in it, vomiting goes on for more than 2 days or diarrhea for more than 7",
    "you throw up blood, or something green or like coffee grounds, have a sudden bad headache or belly pain, a stiff neck, are confused, or struggle to breathe", "When did it start?",
    { help: ["Small sips of water, often, rather than a whole glass. Go on with the breast or the bottle for a baby.", "Rest, and plain food when they want it again.", "No juice or soda, and no medicine against diarrhea."], doctor: "they are under 1 year old, nothing stays down, they won't drink, there are few wet diapers, there is blood in it, vomiting goes on for more than 2 days or diarrhea for more than 7" }],
  ["flu", "(?:have|has|got|caught|rid of|treat|against|about|for) (?:the |a )?flu(?! shot)", "",
    ["Rest and sleep.", "Plenty of water.", "The pain reliever you usually take, as its label says. Many flu medicines already hold one, so never both."],
    "you are 65 or older, pregnant, or have a long illness, you feel very unwell or short of breath, or it's no better after 7 days",
    "you have sudden chest pain, can hardly breathe, or cough up blood", "Do you have somebody who can bring you something warm?",
    { help: ["Rest and sleep.", "Plenty to drink.", `${KID_PILL} Many flu medicines already hold one, so never both.`], doctor: "they seem very unwell, drink too little, or are no better after 7 days", now: AIR }],
  ["cold", "(?:have|has|got|caught|getting|catching|coming down with|rid of|treat|against|about) (?:a |an |this |another )?(?:\\w+ )?cold(?! (?!(?:and|but|since|again|now|today|so|for|with|from|that|this|ugh|what|really|right|all|can|any|help|or|because|too|also|i|im|athena)\\b)\\w)|(?:runny|stuffy|stuffed|blocked) nose|nose is (?:\\w+ )?(?:runny|running|stuffy|stuffed|blocked)", "",
    ["Plenty of rest.", "Lots to drink, warm if you like that.", "Warm salty water to gargle if the throat is sore."],
    "a fever lasts more than 3 days, you feel short of breath or your chest hurts, it's no better after 10 days, or a cough stays for more than 3 weeks", "", "Did you catch it from somebody, or is it just that time of year?",
    { help: ["Plenty of rest.", "Lots to drink.", "Warm soup, which counts as a drink too."], doctor: "a fever lasts more than 3 days, they drink too little, or it's no better after 10 days", now: AIR }],
  ["cough", "(?:have|has|got|rid of|treat|stop|against|about) (?:a |my |this )?(?:\\w+ )?cough|(?:cant|wont|keeps?|cannot) (?:stop )?coughing|(?:im|hes|shes) coughing", "",
    ["Rest.", "Plenty to drink, warm if it does you good.", "No smoke around you."],
    "it lasts more than 3 weeks, gets worse quickly, your chest hurts, or you feel very unwell",
    "you can hardly breathe, or cough up more than a few spots of blood", "Is it dry, or does something come up?",
    { help: ["Plenty to drink, in small sips.", "Keep them calm and sitting up.", "No smoke around them."], doctor: "it sounds like barking, gets worse quickly, or lasts more than 3 weeks", now: AIR }],
  ["dizzy", "(?:im|i am|feel|feeling|hes|shes|get|getting|is) (?:\\w+ )?(?:dizzy|light ?headed)|room is spinning", "",
    ["Lie down until it passes, then get up slowly.", "A big glass of water.", "No driving and no ladder until it's gone, and no alcohol or coffee."],
    "it doesn't go away, keeps coming back, you hear less or have ringing in your ears, or you fainted",
    "your face droops, an arm or leg goes weak or numb, you can't speak or see right, you have a sudden bad headache, or your chest hurts", "Did you eat and drink enough today?"],
  ["rash", "(?:have|has|got) (?:a |an |this )?(?:\\w+ )?(?:rash|hives)|rash on", "",
    ["Something cool and damp on it, and no scratching.", "Nothing with perfume on the skin for now.", "Think what is new since yesterday: food, soap, a plant, a medicine."],
    "it covers most of the body, spreads fast, hurts, blisters, comes with a fever, looks infected, or is on the eyes, lips or genitals",
    "breathing or swallowing gets hard, or your lips, tongue or eyes swell up", "Where is it, and does it itch?",
    { doctor: "they have a fever with it, it spreads fast, blisters or hurts", now: "the spots don't fade when you press a glass on them, or they have a stiff neck, mind the light, are confused or hard to wake, struggle to breathe, or their lips or tongue swell up" }],
  ["eyes", hurts("eyes?"), "your eyes",
    ["A break from the screen, and contact lenses out.", "Hands off, no rubbing."],
    "**today:** the pain is bad, light hurts, an eye is very red, or you see differently than before",
    "it came suddenly, you can't see, something is stuck in the eye or hit it, or it comes with a bad headache and nausea", "Was it a long day at the screen?"],
  ["hay", "allerg(?:y|ies) (?:is|are|has|have) (?:\\w+ )?(?:bad|terrible|awful|acting up|killing me|horrible|kicking in)|hay ?fever", "",
    ["Shower and change clothes when you come in, and keep the windows shut.", "A little petroleum jelly around the nostrils catches pollen.", "Ask at the drugstore for an allergy pill or spray that doesn't make you sleepy."],
    "what you get at the drugstore doesn't help, or it gets worse",
    "your lips, tongue or throat swell up, or breathing gets hard", "Is it pollen, or something in the house?"],
  ["back", hurts("(?:(?:lower|upper|whole|middle) )?back"), "your back",
    ["Keep moving gently. Long bed rest makes it slower to heal.", "Something cold or warm on it, wrapped in a towel.", "Ibuprofen often helps, if you can take it. Follow the label."],
    "it's no better after a few weeks, it gets worse quickly, or you feel feverish or unwell with it",
    "both legs feel weak or numb, you have no feeling around your bottom or between your legs, peeing or holding it is suddenly a problem, your chest hurts, or it came from a bad accident", "How did it start?",
    { help: ["Let them move gently, as much as they like.", "Something warm on it, wrapped in a towel.", KID_PILL], doctor: "it lasts more than a few days, wakes them at night, or they feel unwell with it" }],
  ["neck", hurts("neck"), "your neck",
    ["Keep it moving, slowly and gently.", "Something warm or cold on it, and a low, firm pillow tonight.", PILL, "No driving while you can't turn your head."],
    "it's no better after a few weeks, pain relievers do nothing, or you get pins and needles or a cold arm",
    "it comes with a fever and a bad headache, light hurts your eyes, you are confused, or it came from a fall or an accident", "Did you sleep on it wrong?",
    { help: ["Keep it moving, slowly and gently.", "Something warm on it.", KID_PILL], doctor: "it's no better tomorrow" }],
  ["shoulder", hurts("shoulders?"), "your shoulder",
    ["Keep using it, and move it gently.", "When you sit, a cushion behind your back and one under the arm.", PILL],
    "it's no better after 2 weeks. **Today** if the pain is sudden or very bad, it came from a fall, you can't move the arm, it is swollen, or it stays numb",
    "your chest hurts or feels tight too, or you're short of breath or sweating with it", "What were you doing when it started?"],
  ["knee", hurts("knees?"), "your knee",
    ["Take the weight off it, and don't stand for long.", COLD, PILL],
    "it's no better after a few weeks. **Today** if it's very painful or swollen, you can't bend it or stand on it, it locks or gives way, or it's hot and you have a fever",
    "", "Did you twist it, or did it come by itself?"],
  ["joint", hurts("foot|feet|ankles?|heels?|toes?|hips?|elbows?|wrists?|hands?|fingers?|thumbs?|joints?"), "",
    ["Rest it, but don't stop moving it completely.", COLD, PILL],
    "it's no better after 2 weeks. **Today** if it's swollen and hot, or you feel feverish or unwell",
    "after a fall or a knock you can't put weight on it, it looks out of place, or it tingles or feels numb", "Did something happen to it, or did it come by itself?"],
].map(([name, sounds, part, help, doctor, now, asks, kid]) => ({ name, sounds: new RegExp(`\\b(?:${sounds})\\b`), part, help, doctor, now, asks, kid }));

// Somebody else's words, a word for it, or a thing that hurts in another way.
const NOT = /\b(?:write|letter|essay|poem|story|song|movie|film|lyrics|spell|translate|define|meaning|word for|excuse|call in sick|text to|note to|remind me|cold (?:case|brew|front|war|feet|one)|dog|cat|puppy|kitten|horse|hamster|wallet|heart|feelings|(?:do|did|does|can|could) you (?:have|ever|get|feel|catch)|(?:movie|class|show) (?:was|is))\b/;
/** The ache somebody tells about, or null. */
export function acheIn(text) {
  const said = plain(text);
  if (!said || said.length > 300 || NOT.test(said)) return null;
  const ache = ACHES.find(each => each.sounds.test(said));
  return ache ? { ...ache, child: new RegExp(`\\bmy (?:\\w+ ){0,3}?${KID}\\b`).test(said), other: new RegExp(`\\bmy ${ADULT}s?\\b`).test(said) } : null;
}

// Signs that cannot wait, said beside an everyday ache. Her care comes before this for the chest and for breathing.
const LEGS = /\b(?:cant|cannot|can not|dont|no) (?:\w+ )?(?:feel(?:ing)?)\b.{0,24}\b(?:legs?|groin|bottom|butt|crotch|between my legs)\b|\b(?:legs?|groin|bottom|butt|crotch) (?:is|are|feels?|went|has gone|have gone|goes?) (?:\w+ )?numb\b/;
const DANGER = [
  [said => LEGS.test(said) && !/\b(?:ran|run|running|workout|gym|leg day|squats?|laugh\w*|hik\w+|walk\w*|cold|snow|freezing|sat|sitting|asleep|stairs|bike)\b/.test(said) || /\bback\b/.test(said) && /\b(?:cant|cannot|trouble|unable to|stopped) (?:\w+ )?(?:pee(?:ing)?|hold (?:my|it)|control my (?:bladder|bowels?))\b|\bpeed myself\b/.test(said), "No feeling in the legs or around the bottom, or sudden trouble with peeing, can mean that nerves in the back are being pressed. That has to be looked at within hours."],
  [said => /\bstiff neck\b|\bneck is (?:\w+ )?stiff\b/.test(said) && /\b(?:fever|temperature|light hurts|confused|rash)\b/.test(said) && !/\bno (?:fever|temperature|rash)\b/.test(said), "A stiff neck together with a fever can be meningitis, and that moves fast."],
  [said => /\b(?:worst head ?ache|worst migraine|thunderclap)\b/.test(said) || /\b(?:sudden|suddenly)\b.{0,40}\b(?:severe|terrible|horrible|worst|awful) head ?ache\b/.test(said), "The worst headache ever, and above all one that comes suddenly, can be a bleed in the head."],
  [said => /\b(?:throwing up|threw up|vomit\w*|puk\w+|cough(?:ing|ed)?(?: up)?|spit(?:ting)?(?: up)?)\b.{0,12}\bblood\b|\b(?:vomit\w*|threw up|throwing up|puk\w+)\b.{0,40}\bcoffee grounds\b/.test(said), "Blood that comes up needs a doctor at once."],
];
const ASKS_ABOUT = /^(?:what (?:does|is|are|causes?)|why (?:do|does)|can (?:a|you)|is it|how common|do people)\b/;
/** "My back hurts and I can't pee": what it may be and whom to call, or "". */
export function dangerSign(text, tag = globalThis.navigator?.language ?? "", earlier = []) {
  const said = plain(text); if (!said || said.length > 300 || NOT.test(said) || ASKS_ABOUT.test(said) || /\b(?:last year|years ago|used to|when i was|not (?:throwing|coughing))\b/.test(said)) return "";
  const spell = [...earlier.slice(-3), text].some(line => ["dizzy", "head"].includes(acheIn(line)?.name));
  const why = DANGER.find(([fits]) => fits(said))?.[1] ?? (spell && STROKE.test(said) ? "Dizzy or a headache, and then a numb or weak arm, leg or face, or trouble speaking or seeing, can be a stroke. There every minute counts, also when it goes away again." : "");
  if (!why) return "";
  const [emergency] = numbersFor("urgent", tag);
  return `Please don't wait with this. **Call ${emergency} now**, or let somebody drive you to the emergency room. Don't drive yourself.\n\n${why} It may turn out to be something harmless, but only a doctor can see that.\n\n- Say on the phone exactly what you told me.\n- Unlock the door, and don't stay alone if somebody is near.\n- Take along any medicine you use.`;
}

const START = /^(?:(?:hey|hi|ugh|ow|ouch|oh|so|athena|man|god|well|and|i think|i guess|it feels like)[,.! ]+)*/;
const TAIL = "(?:(?:,|\\.|!|\\?)? ?(?:again|today|tonight|now|right now|so (?:much|bad|badly)|(?:really |very )?bad(?:ly)?|a lot|like crazy|this morning|since (?:yesterday|this morning|last night|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|all day|ugh|what (?:should|can|do) i do(?: (?:about it|for it|for (?:him|her)|now))?|what helps|any (?:tips|ideas|advice)|(?:can you )?help(?: me)?|athena))*";
const ASKED = "(?:(?:how (?:do|can) i (?:get rid of|treat|stop|fix|help|ease)|how (?:do|can) i(?: get)?(?= (?:rid of|treat|stop))|what (?:helps|can i do|should i do|do i do|is good)(?:(?: with| against| for| about)|(?= (?:against|about)))|whats good (?:for|against)) (?:a |an |the |my |this )?)?";
const OWNER = `(?:(?:i (?:have|feel|got|am|think i have|think im getting|think i have)|im|ive got|ive been|my|i) ?(?:have |having |got |getting |feeling )?(?:a |an |the |some )?(?:really |very |bad |terrible |awful |so |such a |pretty )*)`;
const CHILDS = `(?:my (?:[\\w-]+ ){0,4}?${KID} ?(?:has|have|got|is|says|feels|keeps|says (?:his|her))? ?(?:a |an |the |his |her )?(?:really |very |bad |terrible )*)`;
const OTHERS = `(?:my ${ADULT}s? ?(?:has|have|got|is|says|feels|keeps|says (?:his|her))? ?(?:a |an |the |his |her )?(?:really |very |bad |terrible )*)`;
// ACHE-MOVED-1: "my back hurts when I get up" is as plain as "my back hurts"; "after I fell off a ladder" is not, and stays out.
const LIMBS = new Set(["back", "neck", "shoulder", "knee", "foot", "hip", "ankle", "muscle"]);
const DOING = "(?:get(?:ting)? (?:up|out of bed)|wak(?:e|ing) up|stand(?:ing)?(?: up)?|bend(?:ing)?(?: over| down)?|sit(?:ting)?(?: down)?|walk(?:ing)?|run(?:ning)?|driv(?:e|ing)|sleep(?:ing)?|go(?:ing)? (?:up|down)(?: the)? ?stairs|climb(?:ing)?(?: the)? stairs|us(?:e|ing) the stairs|work(?:ing)?|typ(?:e|ing)|garden(?:ing)?|shovel(?:ing)?|rak(?:e|ing)|clean(?:ing)?|paint(?:ing)?|mow(?:ing)?|danc(?:e|ing))";
const MOVED = `(?:(?:(?:when|whenever|if|every time|once) i(?:m)? ${DOING}|(?:after|from|while) (?:i )?(?:all (?:this|that|the) )?${DOING}|(?:after|from) (?:work|the gym|my run|my walk|a long (?:day|drive|flight|walk)|my shift|yard ?work))(?: (?:all day|too long|so long|so much|wrong|funny|snow|the snow|leaves|at (?:my|a|the) (?:desk|computer)|in bed|in the morning|(?:for )?(?:hours|a while)|yesterday|in the (?:yard|garden|car)))?|in the mornings?|every (?:morning|night|day)|at night|when it (?:rains|gets cold|is cold))`;
const BARE = ACHES.map(ache => new RegExp(`${START.source}${ASKED}(?:${OWNER}|${CHILDS}|${OTHERS})?(?:${ache.sounds.source})${LIMBS.has(ache.name) ? `(?: ${MOVED})?` : ""}${TAIL}[.!?]*$`));
const toThem = line => line.replace(/\b(bring|does|around|behind) you\b/g, "$1 them").replace(/\byou're\b/g, "they're").replace(/\byou have\b/g, "they have").replace(/\byou are\b/g, "they are").replace(/\byourself\b/g, "themselves").replace(/\byour\b/g, "their").replace(/\byou\b/g, "they");

/** "My back hurts": what helps, when to see a doctor, whom to call. Null when they say more than that. `earlier`: what they said before. */
export function acheAnswer(text, tag = globalThis.navigator?.language ?? "", earlier = []) {
  const ache = acheIn(text), said = plain(text);
  if (!ache || said.length > 120 || !BARE[ACHES.findIndex(each => each.name === ache.name)].test(said) || dangerSign(text, tag)) return null;
  // Told again a moment later: the same lines twice help nobody, so she answers it herself.
  if (earlier.some(line => line !== text && acheIn(line)?.name === ache.name)) return null;
  const [emergency] = numbersFor("urgent", tag), { help, doctor, now, asks } = factsOf(ache);
  const start = ache.child ? "Poor little one. What helps now:" : ache.part && !ache.other ? `Ouch, I'm sorry about ${ache.part}. What helps most people:` : "Oh no, I'm sorry. What helps most people:";
  const see = doctor.startsWith("**a dentist") ? doctor.replace(/^\*\*a dentist:\*\*/, "**See a dentist if** ") : doctor.startsWith("**today") ? doctor.replace(/^\*\*today:\*\*/, "**See a doctor today if** ") : `**See a doctor if** ${doctor}`;
  return `${start}\n${help.map(line => `- ${line}`).join("\n")}\n\n${see.replace(/ {2,}/g, " ")}.${now ? `\n\n**Call ${emergency} if** ${now}.` : ""}\n\n${ache.child ? "How long has it been, and how old are they?" : asks}`;
}
function factsOf(ache) {
  if (!ache.child && !ache.other) return ache;
  const kid = ache.child ? ache.kid : null;
  return { help: kid?.help ?? ache.help.map(line => ache.child && line === PILL ? KID_PILL : toThem(line)), doctor: kid?.doctor ?? toThem(ache.doctor), now: kid?.now ?? toThem(ache.now), asks: toThem(ache.asks) };
}

/** The same facts for her model, when they tell more than the ache itself, or "". */
export function acheFacts(text, tag = globalThis.navigator?.language ?? "") {
  const ache = acheIn(text); if (!ache) return "";
  const [emergency] = numbersFor("urgent", tag), { help, doctor, now } = factsOf(ache), bare = line => line.replace(/\*\*/g, "");
  return `What helps: ${help.map(bare).join(" ")} A doctor if ${bare(doctor)}.${now ? ` ${emergency} only if ${now}.` : ""}`;
}

// Any of these beside a dizzy spell or a headache, in the same line or a moment later, can be a stroke.
const STROKE = /\b(?:arms?|legs?|face|hand|side|mouth|lips?)\b.{0,24}\b(?:numb|weak|droop\w*|tingl\w+|hanging)\b|\b(?:numb|weak)\b.{0,16}\b(?:arms?|legs?|face|hand|side)\b|\b(?:slur\w*|cant (?:speak|talk right|see)|seeing double|double vision)\b/;
const CARD = /^(?:Ouch|Oh no|Poor little one|\*\*Tell your mom)[^\n]*(?:\n+[^\n]*)?What helps (?:most people|now):/;
/**
 * "I lifted a heavy box", right after her lines about a back. The phone's small brain (`small`) wrote both lists
 * again, or "call 911 if it gets worse" under everything; with this line beside it, it talks. The PC's needs none.
 */
export function withAcheTalk(messages, question, { small = false, tag = globalThis.navigator?.language ?? "" } = {}) {
  const last = messages.at(-1), at = messages.slice(0, -1).findLastIndex(m => m.role === "assistant" && typeof m.content === "string" && CARD.test(m.content));
  if (at < 1 || at < messages.length - 7 || last?.role !== "user" || typeof last.content !== "string" || String(question ?? "").length > 200) return messages;
  const ache = acheIn(messages[at - 1].content);
  if (!ache) return messages;
  const bark = ache.child && /\bbark/.test(plain(question));
  if (!bark && !small) return messages;
  const hint = bark ? `A cough like a barking dog is often croup. In three warm sentences: a doctor should hear it today, keep the child calm and sitting up, and ${numbersFor("urgent", tag)[0]} at once if breathing is a struggle.`
    : `Answer only this, the way a good friend would, in two or three warm, plain sentences without a list. They already know when to see a doctor or call for help, so say nothing about that.`;
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${hint})` }];
}
