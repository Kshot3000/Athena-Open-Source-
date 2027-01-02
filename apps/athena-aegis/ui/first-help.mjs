/**
 * FIRST-HELP-1: everyday trouble where the small model asked first and helped
 * later. A child with a fever got a card that asks to search the web. Someone
 * who wrote "rent is due in 9 days, I have 400 dollars" was asked when it is
 * due. A meal plan for the week came as three weeks in one paragraph. One line
 * goes along with such a message, to the model only.
 */
import { RegExp } from "./kept-pattern.mjs";
import { numbersFor } from "./care.mjs";
import { acheFacts } from "./aches.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim();
const WHO = "(?:i|im|ive|my|me|he|hes|she|shes|our|we|baby|kid|son|daughter|toddler)";
const UNWELL = /\b(?:fever|temperature of|throwing up|threw up|vomit\w*|diarrh\w+|(?:sore|swollen) throat|(?:throat|stomach|tummy|ear|back|head|belly|tooth|chest|knee|foot) (?:really |still )?hurts|rash|cough(?:ing)?|(?:tummy|stomach|belly|ear|tooth|head|back) ?aches?|headache|migraine|head is (?:killing|pounding|throbbing)|nauseous|dizzy|nose ?bleeds?|sprained|twisted (?:my|his|her) \w+|burn(?:ed|t) (?:my|his|her)|cut (?:my|his|her) \w+|bee sting|got stung|(?:wont|not) (?:drink|drinking|eating|eat)|(?:have|has|got|caught) (?:the |a )?(?:flu|cold|stomach bug|covid))\b/;
const TROUBLE = /\b(?:(?:i |we |just |husband |wife )+(?:lost|losing) (?:my|our|his|her) job|(?:got|was|been|being) (?:fired|laid off|evicted)|(?:cant|cannot|wont be able to|dont know how (?:to|ill|we)) (?:\w+ ){0,2}(?:pay|afford|cover) (?:\w+ ){0,3}(?:rent|mortgage|bills?|electric\w*|power|gas|water|groceries|food|loan)|behind on (?:my |our |the )?(?:rent|mortgage|bills)|eviction notice|no money (?:for|left)|shut(?:ting)? off (?:my|our|the) (?:power|electric\w*|water|gas))\b/;
const MEALS = /\b(?:(?:\d|two|three|four|five|six|seven|a few|some) (?:\w+ ){0,3}(?:dinners|meals|lunches|dinner ideas|meal ideas|dinner recipes)|meal plan|meal prep plan|dinner plan|menu for the week|week of (?:dinners|meals|lunches)|(?:dinners|meals|lunches|dinner ideas|meal ideas) for (?:the|this|next|a) (?:whole )?week)\b/;
// Someone wants money or a way in, fast and secret. FTC, "Scammers use fake emergencies to steal your money", read 2026-12-23.
const PAYS = "(?:gift ?cards?|wire (?:transfer|the money|money)|western union|money ?gram|bitcoin|crypto(?: ?currency)?|google play cards?|apple cards?|steam cards?)";
const CALLER = "(?:called|calling|call|caller|phoned|phone|texted|text(?: message)?|emailed|e-?mail|message[ds]?|popup|pop up|voicemail|letter|says?|said|saying|told|claims?|claiming|asked|asks|asking|wants?|wanted)";
const SCAM = new RegExp([`\\b${CALLER}\\b.{0,160}\\b(?:sends?|buy|pay|paid|get|with|by|in|for|needs?|wants?)\\b.{0,24}\\b${PAYS}\\b`, `\\b${PAYS}\\b.{0,80}\\b(?:read|give|send|tell) (?:\\w+ ){0,3}(?:numbers?|codes?)\\b`,
  `\\b${CALLER}\\b.{0,90}\\b(?:in jail|bail money|been arrested|warrant for my arrest)\\b`, `\\b(?:irs|social security|medicare|microsoft|apple|amazon|paypal|my bank|the bank|police|fbi|sheriff)\\b.{0,60}\\b(?:called|texted|emailed|phoned|calling|left a (?:message|voicemail))\\b.{0,120}\\b(?:owe|pay|virus|hacked|suspended|arrest\\w*|warrant|remote|password|pin|code|account number|social security number|ssn|gift|refund|locked)\\b`,
  `\\b(?:virus|hacked|infected)\\b.{0,60}\\bcall (?:this|the) number\\b`, `\\b(?:is|was|could|might) (?:this|that|it|he|she) (?:be )?(?:a |an )?scam\\b`, `\\bi (?:think|may|might) (?:i |have |ive )*(?:been|got|gotten|getting) scammed\\b`].join("|"));
// "My wife texted me to get a gift card for the teacher" is an errand, unless it is urgent, secret or from a new number.
const FAMILY = /\bmy (?:wife|husband|mom|mum|dad|son|daughter|sister|brother|friend|girlfriend|boyfriend|partner|kids?|grand\w+|aunt|uncle|cousin|niece|nephew|neighbou?r) (?:just |also )?(?:texted|called|says?|said|wants?|asked|asks|told|emailed|messaged|needs?)\b/, URGENT = /\b(?:jail|arrest\w*|hospital|accident|stuck|stranded|new (?:number|phone)|secret|dont tell|urgent\w*|emergency|right away|lawyer|bail|scam\w*)\b/;
// Both together is a common question; NHS, "Can I take paracetamol and ibuprofen together?", read 2026-12-23.
const PAIR = /\b(?:ibuprofen|advil|motrin|nurofen)\b.{0,40}\b(?:tylenol|acetaminophen|paracetamol|calpol)\b|\b(?:tylenol|acetaminophen|paracetamol|calpol)\b.{0,40}\b(?:ibuprofen|advil|motrin|nurofen)\b/;
// NPR "The dog isn't sleeping" and KidsHealth "When a pet dies", read 2026-12-23.
const LOSS = /\b(?:explain|tell|telling|talk|say|break it)\b.{0,80}\b(?:death|died|dead|dying|passed away|put (?:him|her|it|them|the \w+|our \w+) (?:down|to sleep))\b.{0,80}\b(?:kids?|child(?:ren)?|son|daughter|toddler|year ?old|yr old|grandkids?|grandson|granddaughter|little (?:one|girl|boy)s?)\b|\b(?:kids?|child(?:ren)?|son|daughter|toddler|year ?old|yr old|grandkids?|grandson|granddaughter)\b.{0,80}\b(?:death|died|dead|dying|passed away)\b.{0,60}\b(?:explain|tell|say|talk)\b|\b(?:explain|tell|telling|talk)\b.{0,40}\b(?:kids?|child(?:ren)?|son|daughter|toddler|year ?old|grandkids?)\b.{0,60}\b(?:death|died|dead|dying|passed away)\b|\b(?:died|passed away)\b.{0,60}\b(?:explain|tell|say)\b.{0,40}\b(?:kids?|child(?:ren)?|son|daughter|toddler|year ?old|grandkids?)\b/;
// Someone who asks about a text, a film or a word is not unwell.
const NOT = /\b(?:write|letter|essay|poem|story|song|movie|film|lyrics|spell|translate|define|meaning of|word for|dance|saturday night|gold|note to|text to|email|excuse|call in sick)\b/;

const MONEY = /\b(?:rent|mortgage|bills?|money|pay\w*|afford|cover|loan|groceries|power|water|gas|evict\w*|savings|broke|unemployment)\b/, HIRING = /\b(?:interview\w*|resume|cover letter|application|applying|hiring|recruiter|last job|old job|previous job)\b/;
/** "scam", "pair", "loss", "unwell", "money", "meals" or "". */
export function firstHelp(text) {
  const said = plain(text);
  if (said.length > 600) return "";
  if (SCAM.test(said) && (!FAMILY.test(said) || URGENT.test(said)) && !/\b(?:write|essay|story|movie|film|poem|slides|presentation|what is a|how do scams)\b/.test(said)) return "scam";
  if (NOT.test(said)) return "";
  if (PAIR.test(said) && /\b(?:together|same time|both|with|mix|and|after|alternate)\b/.test(said)) return "pair";
  if (LOSS.test(said)) return "loss";
  if (UNWELL.test(said) && new RegExp(`\\b${WHO}\\b`).test(said)) return "unwell";
  if (TROUBLE.test(said)) return "money";
  return MEALS.test(said) ? "meals" : "";
}
// "Your package is stuck, pay 1.99". US Postal Inspection Service, "Smishing: package tracking text scams", read 2026-12-23.
const PARCEL = /\b(?:package|parcel|delivery|shipment|usps|ups|fedex|dhl|post office|postal service|customs|tolls?|e-?z ?pass|sunpass|fastrak)\b/, TEXTED = /\b(?:texted|texts?|text message|sms|e-?mail(?:ed)?|messaged?|link|says?|said|saying|got a (?:call|message))\b/;
const WANTS = /\b(?:(?:stuck|held|on hold|holding|undeliverable|suspended|unpaid|missed|failed|cant (?:be )?deliver\w*|couldnt (?:be )?deliver\w*)\b.{0,60}\b(?:pay\w*|fee|link|click|tap|address|card|dollars?|update|confirm|charge)|(?:pay\w*|fee|link|click|tap|card|dollars?|update|confirm|charge)\b.{0,60}\b(?:stuck|held|on hold|holding|undeliverable|redeliver\w*|deliver\w*|release|address|unpaid|package|parcel|tolls?))\b/;
function parcelScam(said, us) {
  if (said.length > 400 || !PARCEL.test(said) || !TEXTED.test(said) || !WANTS.test(said) && !/\b(?:texts?|texted|sms)\b.{0,60}\b(?:unpaid|owe|cant (?:be )?deliver\w*|undeliverable|on hold|wrong address|bad address|not (?:be )?delivered)\b/.test(said) || /\b(?:write|draft|(?<!\b(?:a|the|this|that|got|get) )text (?:my|him|her|the buyer)|ship(?:ping)? (?:a|my|this)|send a package|how much (?:is|does)|ebay|return label)\b/.test(said)) return "";
  const paid = /\b(?:i|we|she|he|mom|dad) (?:already |just |accidentally )*(?:paid|clicked|tapped|gave|entered|typed|put in|filled)\b/.test(said), toll = /\b(?:tolls?|e-?z ?pass|sunpass|fastrak)\b/.test(said);
  const duty = /\b(?:customs|duty|duties|import)\b/.test(said);
  const lead = duty ? "Be careful, this is very often a scam. A real carrier can bill customs, but you can see and pay that on its own site with your tracking number, never only through a link." : `This is very likely a scam. ${toll ? "Toll agencies don't collect by a text with a link." : "The post office sends no text with a link that you didn't ask for."} The small amount is bait. They want your card number.`;
  const bank = "Call the number on the back of your card now, say it was a scam, and ask for a new card. Then change any password you typed there.";
  return `${lead}\n\n${paid ? `1. ${bank}\n2. ` : "- "}Don't press the link and don't answer.\n${paid ? "3. " : "- "}${toll ? "Really used a toll road? Go to the agency's own site yourself." : "Waiting for a package? Look it up yourself in the shop's app or on the carrier's own site, with the number from your order."}${us ? `\n${paid ? "4. " : "- "}Forward the text to **7726**, then delete it. The phone companies use that to block them.` : ""}${paid ? "" : `\n\nIf you already typed in your card: ${bank[0].toLowerCase()}${bank.slice(1)}`}`;
}
// The caller is counting on hurry, so the first answer comes at once and is
// never a question. "Is this a scam?" goes to her, who can read the message.
const JAIL = /\b(?:jail|bail|arrested|accident|hospital|stranded)\b/, OFFICE = /\b(?:irs|tax\w*|social security|medicare|police|fbi|sheriff|court|warrant|bank|paypal|amazon|apple|electric\w*|power company)\b/, SCREEN = /\b(?:virus|hacked|infected|pop ?up|remote|microsoft|windows support|tech support)\b/;
export function scamAnswer(text, tag = globalThis.navigator?.language ?? "") {
  const said = plain(text), parcel = parcelScam(said, !tag || /-US\b/i.test(tag)); if (parcel) return parcel;
  if (firstHelp(text) !== "scam" || /\b(?:is|was|could|might|if) (?:this|that|it|he|she|they)\b.{0,20}\bscam|\bscam(?:med)?\b/.test(said)) return "";
  const us = /-US\b/i.test(tag), pays = new RegExp(PAYS).test(said), kin = /\bmy ((?:great )?(?:grand)?(?:son|daughter|child|kid|mom|mum|dad|mother|father|sister|brother|nephew|niece|cousin|husband|wife|friend))\b/.exec(said)?.[1];
  if (!JAIL.test(said) && !OFFICE.test(said) && !SCREEN.test(said) && !pays) return "";
  const why = SCREEN.test(said) ? "No real company calls you, or puts a phone number on your screen, because of a virus." : JAIL.test(said) && !/warrant for my/.test(said) ? "Callers pretend that someone in the family is in trouble, and they want you to hurry and tell nobody." : pays ? OFFICE.test(said) ? "No office, bank, court or company takes gift cards or crypto." : "Someone you have never met in person and who asks for gift cards or crypto is after the money, however kind they seem." : "A real office or bank does not ask for money, a PIN or a code on a call or in a message that it sent you.";
  const wrote = !/\b(?:call(?:ed|s|ing|er)?|phoned?|voicemail)\b/.test(said);
  const check = SCREEN.test(said) ? "Let nobody into the computer. Close the browser, or turn the PC off and on again." : JAIL.test(said) && !/warrant for my/.test(said) ? `Call your ${kin ?? "family member"}, or someone close to them, on the number you already have.` : OFFICE.test(said) ? "Call the office or the bank yourself, on the number from their own letter, card or website." : "Talk to someone you trust before you do anything else.";
  return `This is very likely a scam. ${why}\n\n- ${wrote ? "Do not answer, and open no link in it." : "Hang up, and do not answer that number again."}\n- Send no money, and read no card numbers or codes to anyone.\n- ${check}\n\nIf you already paid or gave a number, call your bank or the card company now and say it was a scam.${us ? " You can report it at ReportFraud.ftc.gov." : ""} Tell me what they said, and we can go through it together.`;
}
/** Her own knowledge is enough for a first answer, so nobody waits at a card that asks to search. */
export const helpsFirst = text => !["", "meals"].includes(firstHelp(text));
export function withFirstHelp(messages, question, tag = globalThis.navigator?.language ?? "") {
  const last = messages.at(-1), kind = last?.role === "user" ? firstHelp(question) : "";
  const before = messages.slice(-7, -1).filter(m => m.role === "user" && typeof m.content === "string").map(m => plain(m.content)), hiring = before.some(line => HIRING.test(line));
  // Asked for the words a moment later, she made up that "the company downsized".
  if (!kind && hiring && before.some(line => TROUBLE.test(line)) && /\b(?:say|word|tell|answer|explain|one more|another|shorter|better)\b/.test(plain(question)) && last?.role === "user") return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(They were let go. Good words for the interview are like these: \"I was let go. I took a hard look at what I could have done better, and I learned from it. Now I'm looking for a place where I can do good work and stay.\" Give words like that, and no reason why it happened, because they did not tell you one.)` }];
  if (!kind) return messages;
  // "I got fired honestly", while they get ready for an interview, is no question about the rent.
  if (kind === "money" && !MONEY.test(plain(question)) && hiring)
    return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(This belongs to the interview or application they are talking about. Be kind in half a sentence. Then give them the words to say, in quotation marks, in two or three sentences: like these: \"I was let go. I took a hard look at what I could have done better, and I learned from it. Now I'm looking for a place where I can do good work and stay.\" Give no reason why it happened, because they did not tell you one.)` }];
  const [emergency] = numbersFor("urgent", tag), us = /-(?:US|CA)\b/i.test(tag), facts = kind === "unwell" ? acheFacts(question, tag) : "";
  const hint = {
    unwell: facts ? `Answer in a few warm, plain sentences, and speak to what they just said. These are the facts, name no other signs: ${facts}` : `Answer at once with what to do now, in short plain steps. Then name the signs that mean a doctor today, and the signs that mean calling ${emergency}. Count what they already told you: if it is one of those signs, say so in the first sentence. A sick child who will not drink needs a doctor today. Never list what they did not tell you or what you cannot check. Give no exact doses, the label or a pharmacist has them. Do not say that you have no access to anything.`,
    money: `Begin with one warm sentence. Then give the three steps that help most, today's first: talk to the landlord or the company before the due date and offer a part now, ask for unemployment pay or other support at once${us ? ", and call 211, which is free and finds local help with rent, bills and food" : ", and ask the town or a charity for help with rent, bills and food"}. Use the amounts and dates in the message, and never ask for them again. End with one offer to help, such as writing the message.`,
    // Written to the owner as "you": her small model often says these steps as they stand, and "if they
    // wait for a parcel" then read as if it were about the sender (seen on the real 4B, 5 of 8 answers).
    scam: `Ask nothing first. Say in the first sentence that this is very likely a scam, and why. After it say only these steps, as a list, each as it stands or in your own words, and nothing after the last one: ${/\b(?:text|texted|message|email|e-?mail|link|click)\b/.test(plain(question)) ? "Do not reply to the message, and do not open the link in it. If you are waiting for a parcel or a payment, look it up on the shop's, the carrier's or the bank's own website or app." : "Hang up, and do not pick up when that number calls again. Call the family member, the bank or the office yourself, on a number you already know."} Send no money, no gift card numbers and no codes, and let nobody into your computer. If you already paid or gave a number, call your bank or card company now.${us ? " You can report it at ReportFraud.ftc.gov." : " You can report it to the police."}`,
    pair: "Say first that most adults can take ibuprofen and acetaminophen, which is also called paracetamol and Tylenol, together, because they work in different ways. Then: try one alone first, never more of either than its label says, check that a cold or flu medicine does not already hold one of them, and take ibuprofen with food. Then say who should ask a pharmacist or doctor first: someone who is pregnant, takes blood thinners, or has stomach ulcers, asthma, or heart, kidney or liver trouble, and for any child. Give no doses in numbers. Do not say that you have no access to anything.",
    loss: "Begin with one warm sentence to the parent. Then give the words for the child on their own line in quotation marks, three short sentences at most: that the pet or person died, that the body stopped working, and that it will not come back. Then, for the parent only, three short points: say died, not asleep, passed away or gone, because a small child may then fear going to bed; tell the child it was nobody's fault, and expect the same question many times; say goodbye together with a drawing or a photo.",
    meals: `Give them now and ask nothing first. ${/\b(?:\d|two|three|four|five|six|a few|some) (?:\w+ ){0,3}(?:dinners|meals|lunches|dinner ideas|meal ideas|dinner recipes)\b/.test(plain(question)) ? "Give the number they asked for" : "Give one week only, unless they asked for more: one line for each day from Monday to Sunday"}, as a list, every one a different dish, with its main ingredients. Keep to the number of people, the budget and the foods they named, and do not say what they did not tell you.`,
  }[kind];
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${hint})` }];
}
