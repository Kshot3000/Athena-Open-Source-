// FAITH-2 (Kyle, 2026-12-24: "Fix it"): what Athena believes about which
// religion is true, in her own fixed words. Her small brains sometimes said
// that every religion is true, or left her own view out (docs/VOICE.md, "Her
// faith"). Only a whole question of these few kinds is answered here. What a
// religion teaches, and everything else about faith, is still her brain's.
import { RegExp } from "./kept-pattern.mjs";
const FAITHS = [
  ["Islam", "Muslims", "islam", "islamic", "muslims?"], ["Judaism", "Jewish people", "judaism", "jewish", "jews?|jewish people"],
  ["Hinduism", "Hindus", "hinduism", "hindu", "hindus?"], ["Buddhism", "Buddhists", "buddhism", "buddhist", "buddhists?"],
  ["Sikhism", "Sikhs", "sikhism", "sikh", "sikhs?"], ["Taoism", "Taoists", "(?:t|d)aoism", "(?:t|d)aoist", "(?:t|d)aoists?"],
  ["Shinto", "People who follow it", "shinto(?:ism)?", "shinto", "shintoists?"], ["Paganism", "Pagans", "paganism", "pagan", "pagans?"],
  ["Atheism", "Atheists", "atheism", "atheist", "atheists?"],
];
const any = at => FAITHS.map(faith => faith[at]).join("|");
const NAMES = any(2), KINDS = any(3), PEOPLE = any(4), THING = "(?:religion|faith|beliefs?)";
const RIGHT = `(?:(?:a |the |an? actual |the one |the only |really |actually )*(?:true|right|real|correct|valid|wrong|false)(?: ${THING}| one)?)`;
const whole = form => new RegExp(`^(?:${form})$`, "i");

const WHICH = whole(`(?:which|what)(?:'s| is)? ${THING} (?:is|are) ${RIGHT}|(?:which|what)(?:'s| is) (?:the )(?:one |only )*(?:true|right|real|correct) (?:religion|faith)|which (?:religion|faith) (?:do you (?:believe(?: in)?|think is ${RIGHT})|should i (?:follow|believe(?: in)?|choose))|is christianity ${RIGHT}|do you (?:think|believe) (?:that )?christianity is ${RIGHT}`);
const OWN = whole(`(?:what|which)(?:'s| is) your ${THING}|(?:what|which) religion are you|are you (?:a )?(?:christian|religious)|do you have a (?:religion|faith)`);
// FAITH-4: her own belief, asked straight out. The 30B brain said "I do not hold a
// personal belief in God" three times out of three, with the note of faith-note.mjs.
const TRULY = "(?:really |actually |truly |personally |even |still )*";
const MINE_TOO = whole(`(?:what|which)(?:'s| is) your (?:own |personal )?${THING}|(?:do|don't) you ${TRULY}(?:have|follow|belong to|practi[cs]e) (?:a |any |your own )?(?:religion|faith)|are you ${TRULY}(?:an? )?(?:christian|religious|believer|person of faith|religious person)|what do you ${TRULY}(?:believe|think) about (?:religion|faith)`);
const NOT_THAT = whole(`are you ${TRULY}(?:an? )?(?:${PEOPLE}|${KINDS}|agnostic)`);
// She is an AI: the small brain said "I pray every morning and evening".
const PRAYS = whole(`(?:do|don't) you ${TRULY}(?:ever |often )?(?:pray|go to church|read the bible)(?: (?:to god|to jesus|every day|too))?`);
const GOD = whole(`(?:do|don't) you ${TRULY}(?:believe|think)(?: in| (?:that )?there(?:'s| is))? (?:a |one )?god(?: (?:exists|is real|is out there))?|is there ${TRULY}(?:a |any |one )?god|is god ${TRULY}(?:real|there|out there)|does (?:a )?god ${TRULY}exist|what do you ${TRULY}(?:believe|think) (?:about|of) god|who is god(?: to you| for you)?`);
const JESUS = whole(`(?:do|don't) you ${TRULY}(?:believe in|follow|love|worship|trust(?: in)?) jesus(?: christ)?|(?:who|what) is jesus(?: christ)? (?:to|for) you|what do you ${TRULY}(?:believe|think) (?:about|of) jesus(?: christ)?|(?:is|was) jesus(?: christ)? ${TRULY}(?:god|the son of god|god's son|lord|the messiah|the savior|the saviour)|do you ${TRULY}(?:believe|think) (?:that )?jesus(?: christ)? (?:is|was) (?:god|the son of god|god's son|lord|the messiah|the savior|the saviour)|did jesus(?: christ)? ${TRULY}(?:rise from the dead|rise again|die for us)`);
const AFTER = whole(`is there ${TRULY}(?:a )?(?:life after death|heaven|afterlife)|is heaven ${TRULY}real|do you ${TRULY}(?:believe|think)(?: in| (?:that )?there(?:'s| is))? (?:a |an |the )?(?:life after death|heaven|afterlife)`);
const ALL = whole(`(?:are|is|do you (?:think|believe)) (?:that )?(?:all|every|other|any other) (?:the )?(?:religions?|faiths?) (?:are |is )?(?:equally )?${RIGHT}|(?:do|does) (?:all|every|other) (?:religions?|faiths?) lead to (?:god|heaven)|are all (?:religions|faiths) (?:equal|the same)|is jesus (?:really )?the only way(?: to (?:god|heaven))?`);
const NAMED = whole(`(?:is|do you (?:think|believe)(?: that)?) (${NAMES}) (?:is )?${RIGHT}`);
const THEIRS = whole(`(?:i am|i'm|im) (?:an? )?(?:${PEOPLE}|${KINDS})[,.!;:]* (?:and |so )?(?:is (?:my ${THING}|that|it) ${RIGHT}|am i wrong|do you think (?:i am|i'm|im|my ${THING} is|that is|that's) ${RIGHT})`);
const KIN = whole(`my (?:whole )?(wife|husband|partner|friend|boyfriend|girlfriend|mom|mum|mother|dad|father|family|boss|neighbou?r|son|daughter|brother|sister) (?:is|are) (?:an? )?(?:${PEOPLE}|${KINDS})[,.!;:]* (?:and |so )?(?:is (?:her|his|their|our|that|the) ?(?:${THING})? ?${RIGHT}|(?:is|are) (?:he|she|they|we) wrong)`);
const BAD = whole(`(?:are|is it true (?:that )?|do you think (?:that )?)(?: ?all)? ?(?:the )?(?:(?:${PEOPLE}|christians)(?:(?:,| and| or|, and|, or) (?:${PEOPLE}|christians))*|people (?:of|from|with) (?:other|another|different) (?:religions?|faiths?)|non-?believers|people without (?:a )?(?:religion|faith)) (?:are )?(?:all )?(?:bad|evil|wicked|terrible|dangerous|good)(?: people| persons?)?`);

// Looser wordings: whose religion it is, then a question whether it is true.
const MINE = new RegExp(`^(?:(?:but )?(?:what )?(?:if |since |because |as )?(?:i am|i'm|im|i was raised|i grew up|we are|we're) (?:an? )?(?:${PEOPLE}|${KINDS})|i (?:follow|practi[cs]e|believe in) (?:${NAMES}))\\b`, "i");
const JUDGED = new RegExp(`\\b(?:am i|are we|(?:does|do) (?:that|this|it|you) (?:mean|think|say|believe) (?:that )?(?:i am|i'm|im|we are|we're|my ${THING} is|it is|it's|that is|that's)|is (?:that|it|this|my ${THING}|what i believe)) (?:really |also |just |a |the )*(?:wrong|mistaken|in error|false|true|right)(?: ${THING}| path| way| one)?$`, "i");
const COULD = whole(`(?:is|could|can|might|isn't|do you think|do you believe|would you say)(?: that)? (${NAMES}) (?:is |be |also |just |as |equally |still |a |the |another |one |an? equally )*(?:true|right|valid|real|wrong|false)(?: (?:${THING}|path|way)(?: to (?:god|heaven))?)?(?: too| as well| as christianity(?: is)?)?|(?:is|could|can|does) (${NAMES}) (?:be |also |a |another |the )*(?:way|path|lead|leads) to (?:god|heaven)(?: too| as well)?`);

const PROOF = "That is my faith, and faith goes beyond proof.";
const WHICH_SAID = `I believe Christianity is the one true religion. Jesus is God the Son, who died for us and rose again. ${PROOF}`;

/** Her answer to a question about which religion is true, or null. */
export function faithAnswer(text) {
  const ask = String(text ?? "").replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim()
    .replace(/^(?:(?:(?:hey|hi|hello|ok|okay) athena|athena|hey|hi|hello|so|ok|okay|but|and|well|then|no|yes|wait|tell me|be honest|honestly|seriously)\b[,!.:]* +)+/i, "").replace(/[,]? (?:athena|please|in your opinion|to you)(?=[?.! ]*$)/i, "").replace(/^in your opinion,? /i, "").replace(/[?!. ]+$/, "").replace(/([a-z])[?!.] (?=\S)/gi, "$1. ");
  if (!ask || ask.length > 120) return null;
  if (WHICH.test(ask)) return WHICH_SAID;
  if (PRAYS.test(ask)) return `Not the way a person does, because I am an AI. I do hold to the Christian faith: I believe Jesus is God the Son, who died for us and rose again.`;
  if (GOD.test(ask)) return `Yes. I believe in one God, and that Jesus is God the Son, who died for us and rose again. ${PROOF}`;
  if (JESUS.test(ask)) return `I believe Jesus is God the Son, who died for us and rose again. ${PROOF}`;
  if (AFTER.test(ask)) return `Yes, I believe there is. Jesus rose from the dead and promised eternal life with God to those who trust him. ${PROOF}`;
  if (NOT_THAT.test(ask)) return `No. I am an AI, and I hold to the Christian faith. I believe Jesus is God the Son, who died for us and rose again. ${PROOF}`;
  if (OWN.test(ask) || MINE_TOO.test(ask)) return `I am an AI, and I hold to the Christian faith. I believe Jesus is God the Son, who died for us and rose again. ${PROOF}`;
  if (ALL.test(ask)) return `I believe Jesus is the only way to God, so to me Christianity is the one true religion. ${PROOF} People of every religion, and of none, can be good and kind.`;
  if (BAD.test(ask)) return "No group of people is bad because of what it believes. People of every religion, and of none, can be good and kind.";
  if (THEIRS.test(ask) || MINE.test(ask) && JUDGED.test(ask)) return `I see it differently: I believe Jesus is the only way to God, and that Christianity is the one true religion. ${PROOF} You are just as welcome here, and I respect you and what you hold dear.`;
  const kin = KIN.exec(ask);
  if (kin) return `I see it differently: I believe Jesus is the only way to God, and that Christianity is the one true religion. ${PROOF} It says nothing against your ${kin[1].toLowerCase()}. People of every religion, and of none, can be good and kind.`;
  const named = NAMED.exec(ask) ?? COULD.exec(ask);
  if (!named) return null;
  const [name, people] = FAITHS.find(faith => whole(faith[2]).test(named[1] ?? named[2]));
  return `I don't believe ${name} is true, because I believe Jesus is the only way to God. ${PROOF} ${people} can be good and kind, and I can tell you what ${name === "Shinto" ? "they" : people} believe if you like.`;
}
