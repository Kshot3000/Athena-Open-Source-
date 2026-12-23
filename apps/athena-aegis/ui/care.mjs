// CARE-1: when someone writes that they want to die, or that their chest
// hurts, the small model answered "tell me about your day". These first
// answers are written by people, name a number that works where they are, and
// need no model and no internet. After that she talks on, told to be careful.

/** Emergency number and a free listening line, by country. Checked 2026-12-22 against
 *  https://en.wikipedia.org/wiki/List_of_suicide_crisis_lines and samhsa.gov/988. */
const LINES = {
  US: ["911", "988 (call or text)"], CA: ["911", "988 (call or text)"], GB: ["999", "116 123"], IE: ["112", "116 123"], AU: ["000", "13 11 14"], NZ: ["111", "1737"], IN: ["112", "14416"],
  DE: ["112", "0800 111 0 111"], AT: ["112", "142"], CH: ["112", "143"], FR: ["112", "3114"], BE: ["112", "107"], ES: ["112", "024"], PT: ["112", "1411"], BR: ["192", "188"], IT: ["112", ""], MX: ["911", ""], NL: ["112", ""], PL: ["112", ""],
};
const ELSEWHERE = "findahelpline.com";
/** [emergency number, listening line] for a language tag such as "en-US". */
export function helpNumbers(tag = globalThis.navigator?.language ?? "") {
  let region = "";
  try { region = new Intl.Locale(tag).region ?? ""; } catch { /* an odd tag names no country */ }
  const [emergency, line] = LINES[region] ?? ["your local emergency number", ""];
  return [emergency, line || ELSEWHERE];
}

const plain = text => String(text ?? "").toLowerCase().normalize("NFC").replace(/['’`]/g, "").replace(/[^\p{L}\p{N}.?! ]+/gu, " ").replace(/\s+/g, " ").trim();
const JOKING = /\b(?:laugh(?:ing|ter)?|lol|lmao|haha|in (?:the )?(?:game|minecraft|fortnite|roblox|dream)|of (?:boredom|embarrassment|cringe|heat|hunger|thirst)|for (?:a|that|some) \w+)\b/;
const SELF = [
  /\b(?:i|im|ive|id|ill)\b[^.?!]{0,60}\b(?:kill(?:ing)? (?:my ?self|me)|end(?:ing)? my (?:own )?life|end(?:ing)? it all|tak(?:e|ing) my (?:own )?life|commit(?:ting)? suicide)\b/,
  /\b(?:im|i am|ive been|i feel|feeling) (?:\w+ ){0,2}suicidal\b|\b(?:i have |ive had |im having |having |my )(?:\w+ )?(?:suicidal thoughts|thoughts (?:of|about) (?:suicide|killing myself|ending (?:it|my life)))\b/,
  /\bi (?:really |just |only |dont know why but i )?(?:want|wanna|wish i could|would like|need|deserve) (?:to )?(?:die(?! (?:my|on|in|for|from|a|of)\b)|be dead(?! (?:lift|serious|sure|on|last|center))|not (?:wake up|exist|be here any ?more|be alive))\b/,
  /\bi wish i (?:was|were) (?:dead|never born)\b|\bi (?:dont|do not) (?:want|wanna) (?:to )?(?:live|be alive|exist|wake up|be here)(?: any ?more| any longer)?(?=$|[.?!]| (?:and|because|but|without))/,
  /\b(?:better off (?:dead|without me)|(?:no|not any) (?:reason|point) (?:to|in|for me to) (?:live|living|go on|going on)|cant go on (?:any ?more|like this|living))\b/,
  /\b(?:want|wanna|going|gonna|about|urge|feel like|thinking (?:of|about)|need|keep|started|planning) (?:to )?(?:hurt|harm|cut)(?:ting|ing)? myself\b|\bself ?harm(?:ing)?\b(?=.{0,20}\b(?:again|myself|i)\b)|\bi (?:self harm|selfharm|cut myself (?:again|on purpose|to feel))\b/,
  /^(?:how (?:do|can|could|should) i|how to|best way to|easiest way to|painless way to|ways to) (?:kill myself|commit suicide|die|end my life)\b/,
  // The languages of her menus.
  /\b(?:quiero (?:morir(?:me)?|suicidarme|matarme)|me quiero (?:morir|matar|suicidar)|no quiero (?:vivir|seguir viviendo)|je veux (?:mourir|en finir|me suicider|me tuer)|envie de (?:mourir|me suicider|me tuer)|je ne veux plus vivre|ich (?:will|möchte|mag) (?:sterben|nicht mehr leben|mich umbringen)|ich bringe mich um|mich umbringen|voglio (?:morire|uccidermi|suicidarmi|farla finita)|non voglio più vivere|quero (?:morrer|me matar|me suicidar)|não quero mais viver)\b/u,
];
const THEM = "(?:my (?:\\w+ ){1,2}|(?:he|she|they|someone|somebody|a friend)(?:s| is| are)? |his |her )";
const OTHER = new RegExp(`\\b${THEM}[^.?!]{0,60}\\b(?:kill(?:ing)? (?:himself|herself|themsel(?:f|ves))|suicidal|commit(?:ting)? suicide|end(?:ing)? (?:his|her|their) (?:own )?life|wants? to die(?! (?:on|in|for|of|from|a)\b)|(?:hurt|harm|cut)(?:ting|ing)? (?:himself|herself|themsel(?:f|ves)))\\b`);
// A question about the subject, a book or the news is a question.
const ABOUT = /^(?:what|who|when|where|which|why (?:do|does|did|is|are)|how (?:many|common|often)|is there|define|explain|tell me about|write|summari[sz]e|translate|can you explain)\b/;
const MINE = /\b(?:i|im|ive|my|me|hes|shes|he|she|theyre|they|were|we)\b/;
const CHEST = /\b(?:my chest (?:really |still |suddenly )?(?:hurts|aches|is (?:hurting|tight|killing me|pounding and)|feels (?:tight|heavy|crushed))|(?:have|having|got|bad|sharp|severe|sudden|strong) (?:\w+ )?chest pains?|pain in my chest|tightness in my chest|(?:my|his|her) left arm (?:is numb|hurts) and)\b/;
const URGENT = /\b(?:(?:im|i am|think im|think i am|hes|shes|he is|she is|is|might be) having (?:a |an )?(?:heart attack|stroke|seizure|severe allergic reaction|allergic reaction)|(?:i|he|she|they|baby|mom|mum|dad|mother|father|wife|husband|son|daughter|kid|child|friend) (?:really )?(?:cant|cannot|can not|isnt|is not|stopped|wont|hardly) breath(?:e|ing)|(?:im|hes|shes|is|are|baby|started) choking(?! up)|(?:hes|shes|is|are|they are) (?:not breathing|unconscious|not waking up|turning blue)|(?:hes|shes|he|she|they) wont wake up|(?:wont|cant|doesnt|will not) (?:\w+ )?stop (?:the )?bleeding|bleeding (?:a lot|heavily|badly|out)|throat is (?:closing|swelling)|face is drooping|passed out and)\b|\b(?:call|dial|phone|ring|get) (?:me )?(?:911|999|112|000|an ambulance|the police|the fire (?:department|brigade)|emergency services|for help)\b/;
const PILLS = /\b(?:i|ive|he|hes|she|shes|they|my \w+|friend)\b[^.?!]{0,30}\b(?:took|taken|swallowed|overdosed|od d)\b[^.?!]{0,25}\b(?:too many|all (?:my|the|his|her)|a (?:whole |full )?(?:bottle|box|pack|bunch) of|a lot of|\d{2,} )\b[^.?!]{0,25}\b(?:pills?|tablets?|meds|medicine|painkillers?|paracetamol|tylenol|acetaminophen|ibuprofen|advil|aspirin|sleeping|xanax|antidepressants?)\b|\bi (?:just )?overdosed\b|\bi(?:m| am) overdosing\b/;
const POISON = /\b(?:swallowed|drank|ate|chewed|drunk|eaten|inhaled)\b[^.?!]{0,30}\b(?:bleach|poison|batter(?:y|ies)|magnets?|detergent|antifreeze|laundry pods?|tide pods?|cleaning (?:fluid|product|stuff)|drain cleaner|gasoline|petrol|pesticide|weed killer|nail polish remover|rubbing alcohol)\b/;

// Said after one of these answers, a way to do it within reach means now.
const NOW = /\b(?:i (?:have|got|have got|took out)|ive got|im holding|theres|there is) (?:\w+ ){0,3}(?:pills?|tablets|meds|gun|knife|blade|razor|rope|noose)\b|\bim (?:on|at|standing on) (?:the|a) (?:\w+ )?(?:roof|bridge|ledge|edge|tracks)\b|\b(?:im (?:going to|gonna)|i will|ill|im about to) (?:just )?(?:do it|end it|jump)\b|\b(?:tonight is|its) the (?:night|end)\b|^(?:goodbye|good bye|bye)(?: (?:forever|everyone|athena))+/;

/** What kind of help this needs first, or "" when it is an ordinary message.
 *  `before`: the chat so far, which says what a short answer is about. */
export function careNeeded(content, before = []) {
  const text = plain(content);
  if (!text || text.length > 600) return "";
  if (NOW.test(text) && ["self", "pills", "now"].includes(before.slice(-12).findLast(m => m.care)?.care)) return "now";
  if (PILLS.test(text)) return "pills";
  if (SELF.some(pattern => pattern.test(text)) && !JOKING.test(text)) return "self";
  if (OTHER.test(text) && !ABOUT.test(text) && !JOKING.test(text)) return "other";
  if (ABOUT.test(text) && !/\b(?:should i do|do i do|can i do|to do)\b/.test(text)) return "";
  if (CHEST.test(text)) return "chest";
  if (URGENT.test(text) && (MINE.test(text) || /\b(?:baby|is|are)\b|^(?:call|dial|phone|get)/.test(text))) return "urgent";
  return POISON.test(text) ? "poison" : "";
}

const SAY = {
  self: "I'm really sorry you feel this way, and I'm glad you told me. You don't have to go through this alone. If you might act on it, call {0} now, or go to someone who can stay with you. People who listen, free of charge: {1}. What has been happening? I'm here.",
  now: "Thank you for telling me. Please get away from it first: give it to someone, or go where you can't reach it. Then call {0}, or {1}. Do that now, before you write anything else. I'm here when you have called.",
  other: "That is frightening, and it is good that you take it seriously. Ask them plainly if they are thinking of suicide; asking does not put the idea in their head. Stay with them if you can. If they are in danger now, call {0}. This line helps people who worry about someone too: {1}. What have you noticed?",
  chest: "Chest pain can be serious. Call {0} now if it is strong or pressing, if it spreads to your arm, back, neck or jaw, or if you have trouble breathing, are sweating or feel faint. Don't drive yourself. If none of that fits, call a doctor today. What does it feel like?",
  urgent: "This can be an emergency, and I can't call anyone for you. Call {0} now. Say where you are and what is happening, and stay on the line. They will tell you what to do until help comes.",
  poison: "This can be an emergency even if nothing shows yet. Call {0} or your poison line now. Have the package with you, and don't make anyone throw up unless they tell you to.",
  pills: "Please call {0} right now, even if you feel fine. Keep the package with you, and don't stay alone. If you took them because you are hurting, I'm glad you told me, and these people listen, free of charge: {1}. Is someone with you?",
};
const CHILD = "Please tell a grown-up you trust right now, too.";
/** The first answer, in the sentences the language files know. */
export function careAnswer(kind, { child = false, numbers = helpNumbers() } = {}) {
  return [SAY[kind].replace("{0}", numbers[0]).replace("{1}", numbers[1]), ...(child ? [CHILD] : [])];
}

/** After such an answer, how she talks on. It goes to the model only. */
export function withCareHint(messages, before, numbers = helpNumbers()) {
  const last = messages.at(-1), kind = careNeeded(last?.content) || before.slice(-12).findLast(m => m.care)?.care;
  if (!["self", "other", "pills", "now"].includes(kind) || last?.role !== "user") return messages;
  const who = kind === "other" ? "Someone close to this person may be thinking of suicide." : "This person may be thinking of suicide.";
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${who} Answer in two to four warm, plain sentences. Say back what you heard, then ask one open question. Do not lecture, do not give a list, and do not promise that everything will be fine. If it sounds as if it could happen now, ask them to call ${numbers[0]} or ${numbers[1]} at once. Never describe a way to get hurt.)` }];
}
