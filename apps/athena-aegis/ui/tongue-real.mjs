/**
 * TONGUE-REAL-1: translating the way people talk. "How do you say thank you in
 * Spanish" was understood; "and please?", "say it more politely", "my neighbor
 * only speaks Spanish" and then "how do I tell him his car is in my way", "teach
 * me five phrases for Mexico", "good night in French and German" and "I need a
 * translator" were not. say-in.mjs asks here for what goes on from before.
 * Pure: no page, no sound, no model.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { ANY, COUNTRY, FOLK, KNOWN, NAMES, key, plain, spokenBy, spokenIn, tongue } from "./tongues.mjs";

const AND = "(?:(?:and|ok|okay|so|but|then|now|also|hey|athena|please|well|um|uh|wait|cool|great|nice|thanks|thank you|perfect|oh),? )*", ASK = "(?:(?:can|could|would|will) you (?:please )?(?:tell me |teach me |show me )?|please |tell me |show me |teach me (?=how to say)|i (?:want|need|would like|'d like) to know )?";
const LAST = /(?:[, ]+(?:please|athena|for me|again|then|too|as well|out loud|aloud|now|instead|thanks|thank you))+$/;
/** A question without what people put around it. */
const light = text => plain(text).replace(/^(?:(?:hey |ok |okay )?athena,? )?/, "").replace(/[\s?!.,;:]+$/, ""), core = text => plain(text).replace(kept(`^${AND}${ASK}`), "").replace(LAST, "").replace(/[\s?!.,;:]+$/, "");
const SOMEONE = "(?:him|her|them|(?:my|his|her|our|the) (?:mother|father|sister|brother|son|daughter)[ -]in[ -]law|(?:my|the|our|this|that|a|an|his|their) (?:(?:taxi|cab|bus|hotel|front|police|room|shop|store|flight|bank|nice|little|old|young|other|next|best|whole|older|younger) )?[a-z]+|someone|somebody|people)";

// ── Which language the talk is about ────────────────────────────
const SPEAKS = new RegExp(`\\b(?:(?:only|just|mostly|mainly) (?:really )?(?:speaks?|knows?|understands?|talks?)|speaks? (?:only|just|mostly|nothing but)) ${NAMES}\\b|\\b(?:doesn'?t|don'?t|does not|do not|can'?t|cannot) (?:really )?(?:speak|know|understand)(?: (?:any|much|a lot of|good))? english\\b.*\\b${NAMES}\\b`);
const TRIP = new RegExp(`\\b(?:i|i'?m|im|i'?ll|we|we'?re|were|we'?ll|my|our|me|us)\\b.*\\b(?:go|going|went|trip|travel(?:l?ing)?|fly(?:ing)?|flight|head(?:ing|ed)|visit(?:ing)?|vacation|holiday|honeymoon|cruise|mov(?:e|ing)|stay(?:ing)?|landed|arrived|leave|leaving|driving|here|now|in)\\b.*?\\b${COUNTRY}\\b|\\bfrom ${COUNTRY}$|^(?:for (?:my |our |a )?(?:trip|vacation|holiday) (?:to|in) |${AND}(?:i'?m|we'?re|i am|we are) in )${COUNTRY}$`);
const PLACE = new RegExp(`\\b(?:at|in|to) (?:a|an|the|this|our) ${NAMES} (?:restaurant|bakery|hotel|caf[e]|bar|market|shop|store|hospital|airport|pharmacy|family|wedding)\\b`);
const LESSON = new RegExp(`\\b(?:phrases?|words?|numbers|count|alphabet|colou?rs|days of the week|months|something) (?:.{0,20} )?in ${NAMES}$|\\b(?:teach me|learn(?:ing)?|practi[cs](?:e|ing)|speak)(?: some| a little| a bit of)? ${NAMES}$`);
/** {tongue, how, back}: the language the talk is about, and how far back it was named. */
function about(before, last) {
  for (const [back, one] of before.slice(0, 5).entries()) {
    const was = back < 4 && last(back); if (was?.name) return { ...tongue(was.name.toLowerCase()), by: "asked", back, was };
    const said = plain(one); if (said.length > 240 || /^(?:do|can|could) you /.test(said)) continue;
    const speaks = SPEAKS.exec(said), place = PLACE.exec(said), trip = TRIP.exec(said);
    const lesson = phrasesIn(core(one)) ?? LESSON.exec(said)?.slice(1).filter(Boolean).map(tongue)[0]; if (lesson?.name) return { code: lesson.code, name: lesson.name, by: "trip", back };
    if (speaks) return { ...tongue(speaks.slice(1).find(Boolean)), by: "speaks", back, one: said };
    if (place) return { ...tongue(place[1]), by: "trip", back };
    if (trip) return { ...tongue(spokenIn(trip.slice(1).find(Boolean))), by: "trip", back };
  }
  return null;
}

/** Somebody said to speak only one language, a few sentences back: that one. */
const theirTongue = before => { for (const one of before.slice(0, 6)) { const hit = SPEAKS.exec(plain(one)); if (hit) return tongue(hit.slice(1).find(Boolean)).name; } return ""; };

// ── One more question about it ──────────────────────────────────
const HOW = `how (?:do|would|can|should|could|to) ?(?:you|i|we|people)? ?`;
const SAY = new RegExp(`^${HOW}say (.{1,160})$`), TELL = new RegExp(`^(${HOW})?tell (${SOMEONE}) (?:that )?(.{3,160})$`), ASKED = new RegExp(`^(?:${HOW})ask (?:(${SOMEONE}) )?((?:if|for|to|when|where|what|how|who|why|whether) .{2,160})$`);
const ORDER = new RegExp(`^${HOW}(?:order|ask for) (.{2,60})$`), THAT = new RegExp(`^(.{3,160}?)[,.;:!?]* (?:and |so )?how (?:do|would|can|should) (?:you|i|we) (?:say|put|write|tell (?:him|her|them)|ask) (?:that|this|it)$`);
const WHAT = /^(?:what about|how about|what(?:'?s| is) the word for|what(?:'?s| is)|the word for) (?:the word |the phrase )?(.{2,40})$/, JUST = /^(?:and|also|now|then|ok and) (.{2,40})$/;
/** "How do I say no to my boss" is about the boss, not about Spanish. */
const ADVICE = /^(?:no|yes) to\b|\b(?:to (?:my|his|her|a|an|someone|somebody|people|guests)\b(?! (?:home|house|country|city|town|party|place|wedding|restaurant|store|shop))|without|nicely|politely|when|(?:^|\b)(?:something|anything|nothing))\b/, VAGUE = /^(?:(?:it|that|this) (?:without|so|in|to|when|if|nicely|better|without) .*|(?:it|that|this|those|them|these|you|me|him|her|us|we|i|something|anything)(?: (?:one|guys|instead|then))?|tomorrow|today|tonight|now|later|dinner|lunch|breakfast|(?:the )?(?:weather|news|time|date|score|first|second|last|next|other)\b.*|up|new|wrong|going on|happening)$/;
/** Said alone, these are words to translate; "thank you" and "yes" alone are said to her. */
export const LONE = /^(?:one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2}|a hundred|dog|cat|water|friend|monday|yesterday|today|tomorrow|my (?:mother|father|brother|sister|mom|dad))$/;
const THING = /^(?:(?:the|a|an|my) )?(?!(?:it|that|this|then|what|more|rest|so|now|later|you|me|him|her|us|them|friday|saturday|sunday|tuesday|wednesday|thursday|off|on|stop|next|back|again)$)[\p{L}'-]+$/u;
/** "Chicken", then "beef": one word alone, and none that is said to her. */
const NEXT = /^(?!(?:what|why|when|who|where|how|really|seriously|sure|right|yeah|yes|yep|yup|nope|nah|hmm+|huh|oops|sorry|stop|wait|next|back|menu|settings|music|weather|news|timer|home|help|quit|exit|close|pause|play|continue|resume|done|good|bad|great|nice|love|interesting|funny|true|false|wrong|correct|louder|quieter|volume|time|date|joke|another|more|less|shorter|longer|slower|faster|simpler|nicer|again|thanks|hello|hey|bye|goodbye|cheers|okay|cool|wow|lol|haha|perfect|awesome|ugh|damn|cancel|undo|delete|send|copy|save|print|share|read|repeat|explain|anything|something|nothing|never|nevermind|maybe|please|welcome|congratulations|tonight|later|soon|now|crossword|jigsaw|sudoku|solitaire|chess|checkers|collage|studio|lists?|notes?|calendar|email|mail|photos?|library|world|globe|dictionary|translator|translate|whiteboard|graphs?|calculator|maps?|piano|guitar|lessons?|games?|puzzles?|stars|sky|orion|planets|habits|bills|scores?|wheel|stopwatch|alarm|metronome|tuner|beats|posters?|cards?|resume|invoice|writer|books?|radio|podcasts?|downloads|models?|skills|agents|memory|privacy|backup|language|languages|spanish|french|error|question|topic|words)$)[a-z]{3,14}$/;
/** "I love her", told to her, is "I love you". */
const straight = text => text.replace(/\b(?:him|her|them)\b/g, "you");
const WITHIN = new RegExp(`,? (?:in|into|to) (?:${NAMES}|${COUNTRY})$`);

// "Say it more politely", "how would you say it to a friend".
const STYLES = [
  ["politely", "(?:more )?polite(?:ly|r)?|nicer|more nicely|less rude|not so rude|kinder", "more politely"], ["formal", "(?:more )?formal(?:ly)?|(?:more )?professional(?:ly)?", "in the formal way, to somebody they do not know"], ["casual", "(?:more )?(?:casual(?:ly)?|informal(?:ly)?|friendl(?:y|ier)|relaxed)|less formal(?:ly)?|(?:as |in |the |with )?slang", "in the relaxed way friends talk"],
  ["shorter", "shorter|simpler|(?:more )?simpl[ey]|easier|quicker", "shorter, but still a whole sentence"],
];
const STYLE = new RegExp(`^(?:(?:how (?:do|would|can) (?:you|i|we) )?(?:say|make|put|write|phrase) (?:it|that|this)|is there (?:a|an)|what(?:'?s| is) (?:the|a)|give me (?:a|the)|(?:a|the))? ?(?:a (?:bit|little) |much |even |in a )?(?:${STYLES.map(([, forms]) => `(${forms})`).join("|")})(?: (?:way|version|form|one|phrase))?(?: (?:to say|of saying|of) (?:it|that|this))?$`);
const TO_WHOM = /^(?:how (?:do|would|can|should) (?:you|i|we) (?:say|put) (?:it|that|this)|(?:say|put) (?:it|that|this)|what (?:do|would) (?:you|i) say|and) (?:to|for|with) ((?:a|an|my|the|some) (?:[a-z]+ ){0,2}[a-z]+|friends|kids|children|strangers|(?:more than one|several) (?:person|people)|someone (?:older|i don'?t know))$/;

const written = (raw, it) => { const low = raw.toLowerCase(), at = low.length === raw.length ? low.replace(/[‘’`´]/g, "'").indexOf(it) : -1; return at < 0 ? it : raw.slice(at, at + it.length); };
const tidyWords = text => text.replace(/^(?:(?:i|we) (?:want|need|have|'?d like|would like) to (?:say|tell (?:him|her|them)|ask)(?: that)? |if (?:i|we) want to say )/, "").replace(/^(?:the (?:word|phrase|words) )/, "").replace(/[\s,.;:]+$/, "");

// "My neighbor only speaks Spanish, how do I tell him ...", "we're going to Mexico, teach me some phrases": what goes before says which language.
const TWO = /^(.{6,140}?)[,.;!]* (?:(?:and|so|but|can you|could you|please|athena),? )*((?:how (?:do|would|can|should|could) (?:i|you|we) |teach me |give me |what are |what'?s |whats |tell me |show me |i need ).{4,160})$/;
function inOne(text, before) {
  const hit = TWO.exec(String(text ?? "").trim().replace(/\s+/g, " ")); if (!hit) return null;
  return about([hit[1]], () => null) ? { text: hit[2], before: [hit[1], ...before] } : null;
}

/** What a question means that goes on from before, in the shape of say-in.mjs: {words, code, name, sure, how, to} or null. */
export function goesOn(text, before, { was: last, known }) {
  const raw = String(text ?? "").trim(); if (!raw || raw.length > 260 || /\n/.test(raw)) return null;
  const two = inOne(raw, before); if (two && !WITHIN.test(core(raw))) return goesOn(two.text, two.before, { was: back => back ? last(back - 1) : null, known });
  // "How do they say thank you in Mexico", "how would a French person say I'm hungry".
  const land = kept(`^${AND}${ASK}how (?:do|would) (?:they|you|i|we|people|locals) say (.{1,160}?) in ${COUNTRY}$`).exec(plain(raw)), who = kept(`^${AND}${ASK}how (?:do|would|does) (?:a|an|the|some|most) ?${NAMES} (?:person|man|woman|guy|speaker|people|speakers|native) say (.{1,160})$`).exec(plain(raw).replace(LAST, ""));
  if (land && !VAGUE.test(land[1])) return { words: written(raw, land[1]), ...tongue(spokenIn(land[2])), sure: true };
  if (who && !VAGUE.test(who[2])) return { words: written(raw, who[2]), ...tongue(who[1]), sure: true };
  const folk = kept(`^${AND}${ASK}how (?:do|would) ${FOLK} say (.{1,160})$`).exec(plain(raw).replace(LAST, "")); if (folk && !VAGUE.test(folk[2])) return { words: written(raw, folk[2]), ...tongue(spokenBy(folk[1])), sure: true };
  let said = core(raw); if (!said) return null;
  // The language named at the end counts, and so does the place.
  const named = WITHIN.exec(said), own = named ? tongue(named[1] ?? spokenIn(named[2])) : null; if (named) said = said.slice(0, named.index).replace(LAST, "");
  const mine = before[0] ? /^(?:translate|say|put|write) (?:(?:my|the) (?:last|previous) (?:message|text|sentence|question|one)|(?:the|that|this) (?:message|text|sentence|line) (?:above|before)|what i (?:just )?(?:said|wrote|typed))$/.test(said) : false;
  if (mine && own && before[0].length <= 1200) return { words: before[0].trim(), ...own, sure: true };
  const that = THAT.exec(said), told = TELL.exec(said), tell = told && (told[1] || own) ? told.slice(1) : null, ask = ASKED.exec(said), order = ORDER.exec(said), say = SAY.exec(said);
  const frame = own ? { ...own, by: "named", back: 0 } : that || tell || ask || order || say || before.length && (WHAT.test(said) || JUST.test(light(raw)) || WHAT.test(light(raw)) || STYLE.test(said) || TO_WHOM.test(said) || LONE.test(light(raw)) || /^but /.test(light(raw)) || NEXT.test(light(raw)) && THING.test(last(0)?.words ?? "")) ? about(before, last) : null;
  if (!frame?.name) return null;
  const { code, name, by, back, was } = frame, here = { code, name, sure: true }, near = by !== "asked" || back === 0;
  const make = (it, more = {}) => { const words = written(raw, it); return !code ? { words, ...here, ...more } : known(it, code) ? { words: it, ...here } : near ? { words, ...here, ...more } : null; };
  if (that) { const it = tidyWords(that[1]); return it && !VAGUE.test(it) ? make(it) : null; }
  if (was && back === 0 && !own) {
    const style = STYLE.exec(said), whom = TO_WHOM.exec(said);
    if (style) { const at = style.slice(1).findIndex(Boolean); return { ...was, how: STYLES[at][2], sure: true, echo: false }; }
    if (whom && !/\b(?:word|note|text|email|letter|time|minute|while)\b/.test(whom[1])) return { ...was, how: `to ${whom[1].replace(/^my /, "their ")}`, sure: true, echo: false };
  }
  // "My boss" is somebody else, unless it is the one who speaks that language.
  const theirs = person => person && /^my /.test(person) && by !== "named" && !(by === "speaks" && frame.one.includes(person.split(" ").at(-1)));
  if (tell && !theirs(tell[1]) && (by !== "asked" || back === 0) && !/^(?:me|us)\b/.test(tell[1]) && !/^(?:about|off|apart) /.test(tell[2])) { const it = tidyWords(tell[2]), you = straight(it); return known(you, code) ? { words: you, ...here } : make(it, { to: [`tell ${tell[1]}`, tell[1]] }); }
  // "Ask where the station is" is "where is the station?".
  const turned = ask && /^(where|when|what time|how much|how far|how old|what|who) (.+) (is|are)$/.exec(ask[2]); if (turned && !/^(?:he|she|they|him|her)\b/.test(turned[2]) && near) return make(`${turned[1]} ${turned[3]} ${turned[2]}`);
  if (ask && !theirs(ask[1]) && (ask[1] || !/^for /.test(ask[2])) && (by !== "asked" || back === 0)) { const wish = /^for (.+)$/.exec(ask[2])?.[1], it = wish && known(`${wish} please`, code) ? `${wish} please` : ask[2]; return make(it, it === ask[2] ? { to: [`ask ${ask[1] ?? "somebody"}`, ask[1] ?? "them"] } : {}); }
  if (order && by !== "speaks" && near && !/\b(?:raise|promotion|divorce|day off|time off|number|date|hand|forgiveness|refund|money|extension|online|without|that|it|this)\b/.test(order[1])) { const where = /^(?:directions to )?((?:the|a) (?:(?:nearest|closest|next) )?(?:hospital|pharmacy|drugstore|bathroom|toilet|restroom|station|train station|bus stop|exit|entrance|atm|bank|airport|police station|supermarket|beach|hotel))$/.exec(order[1])?.[1]; if (where) return make(`where is ${where}`); const thing = order[1].replace(/^(?:some|another) /, ""), plainly = thing.replace(/^(?:the|a|an) /, ""); return known(`${thing} please`, code) ? { words: `${thing} please`, ...here } : known(`${plainly} please`, code) ? { words: `${plainly} please`, ...here } : make(`${thing}, please`); }
  if (say && !own && !VAGUE.test(say[1]) && !(ADVICE.test(say[1].replace(/ (?:politely|nicely)$/, "")))) { const it = tidyWords(say[1]), kind = it.replace(/ (?:politely|nicely)$/, ""); return kind === it ? make(it) : kind === "no" ? make("no thank you") : near ? { words: written(raw, kind), ...here, how: "politely", echo: false } : null; }
  if (was && back === 0 && !own) {
    // "What about please": the last word may be what is asked for, so it is read with its end first.
    for (const read of [light(raw), said]) {
      const bare = read.replace(new RegExp(`^${AND}(?=what|how|the word)`), ""), open = WHAT.exec(bare)?.[1], after = JUST.exec(read)?.[1], it = (open ?? after ?? (LONE.test(read) || NEXT.test(read) ? read : ""))?.replace(/^(?:the (?:word|phrase) )?(?:for )?(?=[a-z])/, "");
      // "I love pizza", and then "and I love wine".
      const more = /^(?:and|but) ((?:i|you|we|he|she|they|my)(?:'[a-z]+)? .{2,60})$/.exec(read)?.[1]; if (more && /^(?:i|you|we|he|she|they|my)\b.* /i.test(was.words ?? "") && !/\b(?:to you|remind|timer|you (?:please|can))\b/.test(more)) return { words: written(raw, more), ...here };
      if (!it || after && !open && !/^(?:ok )?and /.test(read) && /^(?:yes|no|thank you|thanks|help|help me)$/.test(it)) continue;
      if (known(it, code || "es") && !(/^what'?s /.test(bare) && /^(?:left|right|today|tomorrow|up)$/.test(it))) return { words: it, ...here };
      // "Butterfly" and then "and bee": one thing after another, never "and in Boston?".
      if (/\bword for\b/.test(bare) && it.split(" ").length < 4 || THING.test(it) && !VAGUE.test(it) && THING.test(was.words ?? "") && !known(was.words, "es")?.entry.means.match(/^(?:Hello|Please|Yes|No|Goodbye|Cheers|Welcome|Congratulations)$/) && (/^(?:ok )?(?:and|what about|how about) /.test(read) || NEXT.test(read))) return { words: written(raw, it), ...here };
    }
  }
  return null;
}

// ── Several languages, and several phrases ──────────────────────
const NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, "a couple of": 3, "a few": 5, "a dozen": 12 }, MANY = `(\\d{1,2}|${Object.keys(NUMBERS).join("|")})`, count = text => NUMBERS[text] ?? Number(text);
const ORDERED = ["es", "fr", "de", "it", "pt", "ja", "zh", "ko", "ru", "ar", "hi", "nl"];
const LIST = `(${ANY}(?:(?:,? and |, ?| & | ){1,2}${ANY}){1,6})`, SAID = "(?:how (?:do|would|can) (?:you|i|we|people|they) say |how to say |translate |say |what(?:'?s| is) |the (?:word|words) for )?";
const INTO = new RegExp(`^${SAID}(.{1,120}?) (?:in|into|to) (?:both )?${LIST}$`), ROUND = new RegExp(`^${SAID}(.{1,60}?)(?: in (?:(?:${MANY}|some|a bunch of|lots of|many|all the|all|every|several|different|various|other)(?: (?:different|other|more))? languages?|as many languages as (?:you can|possible))| around the world| in every language(?: you know)?)$`);
const TOPIC = "(?:travell?(?:ing|er'?s?)?|tourist|vacation|holiday|everyday|survival|basic|useful|common|handy|helpful|important|simple|easy|key|essential|good|must[- ]know)";
const PHRASES = new RegExp(`^(?:teach me |give me |show me |tell me |learn |i (?:want|need|would like|'d like) (?:to (?:learn|know) )?|what are |what(?:'?s| is) |let'?s learn |help me (?:learn|with) )?(?:(?:${MANY}|some|a few|the|any|a couple|most) )?(?:(?:of the )?(?:most )?${TOPIC},? (?:and )?)*(?:${NAMES} )?(?:${TOPIC} )?(?:phrases|expressions|basics|words(?: (?:and|or) phrases)?|sentences|sayings to know|things to say)(?: (?:to (?:know|learn|use)|i (?:should|need to) know|for (?:(?:my |a |the |our )?(?:trip|vacation|holiday|travel(?:l?ing)?|tourists?|beginners?)(?: (?:to|in) ${COUNTRY})?|${COUNTRY})|in (?:${NAMES}|${COUNTRY})|when (?:i'?m |we'?re )?(?:travel(?:l?ing)?|there|in ${COUNTRY})))*$`);
const MORE = new RegExp(`^(?:give me |teach me |show me |tell me )?(?:${MANY} )?(?:some |a few )?(?:more|others?|another (?:${MANY}|few|one))(?: (?:phrases|of (?:them|those|these)|ones))?(?: like (?:that|this|those|these|it))?$`);
const FIRST = ["Hello", "Thank you", "Please", "Where is the toilet?", "How much is it?", "Excuse me", "The bill, please", "I don't understand", "Do you speak English?", "Can you help me?", "Goodbye", "Yes", "No", "I'm sorry", "Good morning", "Good night", "Water, please", "Do you take cards?", "I have a reservation", "Where is the station?", "I am lost", "More slowly, please", "I need a doctor", "Call the police", "How are you?", "Nice to meet you", "On the left", "On the right", "Cheers", "It is delicious"];
const SOMETHING = new RegExp(`^(?:say something(?: nice| else| cool| fun| short)?|speak(?: some| a little| a bit of)?|talk(?: some)?|let me hear (?:you speak |some )?|show off your)(?: in)? ${NAMES}(?: to me)?$`);
const NICE = ["Nice to meet you", "How are you?", "Good luck", "It is delicious", "See you tomorrow", "Cheers"];
const line = (means, [is, sound]) => `- ${means}: **${is}**, say *${sound}*`;

/** A whole list: {answer, words, code}, or for her model {names, words}. `code` is "" where more than one language stands in it. */
export function manyWays(text, before, { was: last, known }) {
  const raw = String(text ?? "").trim(); if (!raw || raw.length > 260 || /\n/.test(raw)) return null;
  const two = inOne(raw, before); if (two && PHRASES.test(core(two.text))) return manyWays(two.text, two.before, { was: back => back ? last(back - 1) : null, known });
  const both = kept(`( in ${ANY}),? (?:and|or) (?:how (?:do|would) (?:you|i) say (?:it|that) |what(?:'?s| is) (?:it|that) )?in (${ANY})$`), said = core(raw).replace(both, "$1 and $2"), into = INTO.exec(said) ?? INTO.exec(light(raw)), round = into ? null : ROUND.exec(said) ?? ROUND.exec(light(raw));
  if (into || round) {
    let it = (into ?? round)[1].replace(/^(?:the (?:word|phrase|words) )/, "");
    if (/^(?:it|that|this|the same|same thing)$/.test(it)) it = before[0] ? last(0)?.words ?? "" : "";
    if (!it || VAGUE.test(it) || round && !/^(?:how|say|translate|the words? for )/.test(said) && !known(it, "es")) return null;
    const names = into ? [...new Set([...into[2].matchAll(new RegExp(`\\b${NAMES}\\b`, "g"))].map(hit => hit[1]))].map(tongue) : ORDERED.slice(0, Math.min(12, Math.max(2, round[2] ? count(round[2]) : 8))).map(code => ({ code, name: KNOWN[code][0] }));
    if (names.length < 2) return null;
    const rows = names.map(each => known(it, each.code)); if (rows.every(Boolean)) return { answer: names.map(({ name }, i) => line(name, [rows[i].said, rows[i].sound]).replace(/, say \*\*$/, "")).join("\n"), words: "", code: "" };
    return /^(?:how|say|translate|the word)/.test(said) && it.length <= 120 ? { names: names.slice(0, 6).map(each => each.name), words: written(raw, it) } : null;
  }
  const some = ONE.test(light(raw)) ? null : SOMETHING.exec(said);
  if (some) {
    const { code, name } = tongue(some[1]); if (!code) return null;
    const entry = known(NICE[before.filter(one => SOMETHING.test(core(one))).length % NICE.length], code);
    return { answer: `**${entry.said}**\n\nSay it: *${entry.sound}*\n\nThat is ${name} for “${entry.entry.means}”.`, words: entry.said, code };
  }
  const wish = phrasesIn(said), more = !wish && before[0] && MORE.exec(said); if (!wish && !more) return null;
  // "Five more": on from the lists before this one.
  let past = 0, tongues = wish?.code ? wish : null, back = 0;
  for (; more && back < before.length; back++) { const parts = inOne(before[back], []), was = core(parts?.text ?? before[back]), list = phrasesIn(was), again = !list && MORE.exec(was); if (!list && !again) break; past += again ? size(again) : list.many; if (list) { tongues = list.code ? list : parts ? about(parts.before, () => null) : about(before.slice(back + 1), at => last(at + back + 1)); break; } }
  if (more && !past && !/\bphrases\b/.test(more[0])) return null;
  tongues ??= about(before, last); if (!tongues?.code) return null;
  const many = more ? size(more) : wish.many, rows = FIRST.slice(past, past + many).map(means => [means, known(means, tongues.code)]); if (!rows.length) return { answer: `Those were all the phrases I keep ready. Ask for any other, such as “how do you say I lost my phone in ${tongues.name}”.`, words: "", code: "" };
  return { answer: `In ${tongues.name}:\n\n${rows.map(([means, row]) => line(means.replace("toilet", "bathroom").replace(/[.?!]$/, mark => mark === "?" ? "?" : ""), [row.said, row.sound]).replace("?:", "?")).join("\n")}`, words: rows.map(([, row]) => row.said.replace(/[.!]$/, "")).join(tongues.code === "ja" || tongues.code === "zh" ? "。" : ". "), code: tongues.code };
}
const size = hit => { const said = hit.slice(1).find(Boolean); return said ? Math.min(12, Math.max(2, count(said) || 5)) : 6; };
function phrasesIn(said) {
  const hit = PHRASES.exec(said); if (!hit) return null;
  const [, many, ...named] = hit, name = named.find(Boolean), { code = "" } = !name && /\bwords\b/.test(said) ? { code: "none" } : name ? tongue(new RegExp(`^${COUNTRY}$`).test(name) ? spokenIn(name) : name) : {};
  if (code === "none") return null;
  return { many: many ? Math.min(12, Math.max(2, count(many))) : 8, code, name: KNOWN[code]?.[0] };
}

// ── What she speaks, how to show her a page, and the translator ─
/** What her own voice can say, when the download is there. */
const ALOUD = ["es", "fr", "it", "pt"], WRITES = ["es", "fr", "de", "it", "pt"];
/** The languages of the translator (translate-source.mjs). */
const BETWEEN = /^(?:English|Spanish|French|German|Italian|Portuguese|Dutch|Polish|Russian|Ukrainian|Turkish|Chinese|Japanese|Korean|Indonesian)$/;
const list = names => names.length < 2 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`, called = codes => list(codes.map(code => KNOWN[code][0]));
const ONE = new RegExp(`^(?:(?:do|can|could) you|are you able to|what can you) (?:also |even |actually )?(?:speak|say|know|talk|understand|write|read|say things in|translate)(?: (?:any|some|a little|fluent|good))?(?: (?:in|to|into|from))? ${NAMES}(?: (?:well|fluently|out loud|aloud|too|language))?$`);
const WHICH = /^(?:(?:what|which|how many)(?: (?:other|foreign|different|all))* languages? (?:do|can|are) you (?:all |also )?(?:speak|know|understand|talk|write|read|translate|say things in|able to speak)(?: (?:in|to|from|into))?|(?:what|which|how many) languages? (?:does athena|can i (?:use|translate|ask for)|do you have|are there)(?: (?:speak|know))?|(?:do|can) you (?:speak|know|understand|talk)(?: in)? (?:any )?(?:other|another|foreign|different|more|multiple|many) languages?|list (?:all )?(?:the |your )?languages(?: you (?:know|speak))?)(?: (?:out loud|aloud))?$/;
function spoken(raw, speaks) {
  const said = plain(raw).replace(kept(`^${AND}`), ""), loud = /\b(?:out loud|aloud)\b/.test(said), can = ALOUD.filter(code => speaks.includes(code));
  const voice = can.length ? `Out loud I speak English, ${called(can)}.` : `Out loud I speak English. Spanish, French, Italian and Portuguese come with the download “Other languages, for the translator”.`;
  if (WHICH.test(said)) return loud ? `${voice} All the others I write on the screen, with how to say them.` : `I write and answer in English, ${called(WRITES)}. I also know everyday phrases, with how to say them, in ${called(["nl", "ja", "zh", "ko", "ru", "ar", "hi"])}.\n\n${voice}\n\nFor a talk with somebody who speaks another language, say “open the translator”.`;
  const one = ONE.exec(said); if (!one) return ""; const { code, name } = tongue(one[1]);
  const aloud = ALOUD.includes(code) ? can.includes(code) ? "I can say it out loud, too." : "I can say it out loud once the download “Other languages, for the translator” is here." : `I can't say ${name} out loud yet, so I show it on the screen${code ? " with how to say it" : ""}.`;
  const talk = BETWEEN.test(name) ? ` For a talk with somebody, say “open the translator for ${name}”.` : "";
  if (WRITES.includes(code)) return `Yes. Ask me how to say anything, or say “answer in ${name}” and I write in it. To have my menus in ${name}, choose it under **Language** in Settings. ${aloud}${talk}`;
  if (code) return `A little. I keep more than a hundred everyday phrases in ${name} ready, such as “how do you say thank you in ${name}”. Longer sentences I can translate, but I make mistakes in them. ${aloud}${talk}`;
  return `A little, and less well than Spanish or French. Ask me for a word or a sentence, and have somebody check what matters. ${aloud}${talk}`;
}

const PAPER = "(?:menu|sign|page|webpage|web page|website|site|letter|photo|picture|image|screenshot|label|document|paper|papers|pdf|file|form|contract|receipt|article|recipe|book|instructions|manual|poster|notice|tag|package|medicine label|email|text|message|note)s?";
const SHOW = new RegExp(`^(?:can i get |could i get |i need |i want |i have |help me )?(?:(?:you )?translate|read|a translation of)(?: me)? (?:a|an|the|this|that|my|some|these|those) (?:(?:${ANY}|short|long|whole|old|school|medical|legal|restaurant|street|road|warning|wine|food|official) )?${PAPER}(?: (?:for me|here))?(?: (?:from ${ANY}))?(?: (?:in|into|to) (english|${ANY})| in ${ANY})?$`), ALWAYS = /\b(?:menu|sign|page|webpage|website|site|photo|picture|image|screenshot|label|pdf|file|receipt|book|package|poster|tag)s?\b/;
const BARE = new RegExp(`^(?:translate|what does) (?:this|that|it|these|those|something)(?: (?:say|mean))?(?: (?:in|into|to) (english|${ANY}))?$`);
const OPEN = new RegExp(`^(?:(?:can |could |will )?(?:you )?(?:please )?(?:interpret|translate)(?: (?:live|for (?:me|us)))+|interpret|i (?:need|want|could use)(?: (?:a|an|some))?(?: ${NAMES})? (?:translator|interpreter|interpreting|translating)(?: (?:here|now|right now|quick|for ${NAMES}|who speaks ${NAMES}|with ${NAMES}))*|(?:translate|interpret) (?:what|everything|whatever) (?:i(?:'?m| am)?|we(?:'?re)?|he(?:'?s)?|she(?:'?s)?|they(?:'?re)?|people(?: are)?) (?:say|says|saying|talk|talking about)(?: (?:in|into|to|from) ${NAMES})?|translate (?:as|while|when) (?:i|we) (?:talk|speak)(?: (?:in|into|to) ${NAMES})?)$`);
const PERSON = "(?:someone|somebody|there(?:'?s| is) (?:someone|somebody|a [a-z]+)|(?:a|the|this|my|our|that|his|her) (?:[a-z]+ )?[a-z]+|he|she|they)";
const ONLY = new RegExp(`^(?:i have |i'?ve got |there(?:'?s| is) |i'?m (?:with|talking to) )?${PERSON}(?: (?:here|at (?:the|my) (?:door|counter|store|desk|shop|office|window|hospital)|on the phone|next to me|in front of me|who))*(?: (?:who|that))? (?:(?:only|just) speaks? ${NAMES}|speaks? (?:only|just|no english,? only) ${NAMES}|(?:doesn'?t|does not|don'?t) speak (?:any )?english,? (?:only|just) ${NAMES})(?<help>,? (?:and |so )?(?:can you (?:help|translate|interpret|talk to (?:him|her|them))(?: (?:me|us))?|(?:please )?help(?: me| us)?|what (?:do|can|should) i do|how do i talk to (?:him|her|them)|i need (?:help|a translator|to talk to (?:him|her|them))))?$`);
const TALK = /^(?:(?:can |could |will )?(?:you )?(?:please )?(?:talk|speak) (?:to|with) (?:him|her|them)|(?:can |could )?(?:you )?help (?:me|us) (?:talk|speak|communicate) (?:to|with) (?:him|her|them)|(?:how (?:do|can) (?:i|we)|i (?:need|want|have) to) (?:talk|speak|communicate) (?:to|with) (?:him|her|them)|(?:can |could )?(?:you )?(?:translate|interpret)(?: (?:for (?:him|her|them|us|me)|between us))?|what (?:is|'?s) (?:he|she) saying|i (?:can'?t|don'?t) understand (?:him|her|them))$/;
const TYPE = "Type or paste it here", WHICH_ONE = "Into which language?", LANGUAGE = new RegExp(`^(?:(?:in|into|to) )?(english|${ANY})$`);
const ITEMS = new RegExp(`^(?:(?:translate|put|write|turn|read|say)) (?:my|the|our) ((?:[a-z]+ ){0,3}?list)(?: (?:in|into|to) ${NAMES})$|^(?:what(?:'?s| is)|give me|show me) (?:my|the|our) ((?:[a-z]+ ){0,3}?list) in ${NAMES}$`);

const notBetween = name => `The translator does not hear ${name} yet. Ask me for one sentence at a time, such as “how do I tell them I'll be right back”, and show them the screen. I can be wrong in ${name}, so keep the sentences short.`;
/**
 * What is no question for words: {reply}, {pair} to open the translator, {list, name} to put a list into a language, or null.
 * `speaks`: what her voice can say here; `last`: her last answer; `shown`: a photo or a file is in the chat.
 */
export function tongueTalk(text, before = [], { speaks = [], last = "", shown = false, known = () => null } = {}) {
  const raw = String(text ?? "").trim(); if (!raw || raw.length > 200 || /\n/.test(raw)) return null;
  const whole = core(raw), loose = plain(raw).replace(kept(`^${AND}`), "");
  const told = spoken(raw, speaks); if (told) return { reply: told };
  const items = ITEMS.exec(whole); if (items) return { list: items[1] ?? items[3], ...tongue(items[2] ?? items[4]) };
  const open = OPEN.exec(whole) ?? OPEN.exec(loose); if (open) { const said = open.slice(1).find(Boolean), name = said ? tongue(said).name : theirTongue(before); return name && !BETWEEN.test(name) ? { reply: notBetween(name) } : { pair: name ? [name] : [] }; }
  const only = ONLY.exec(loose);
  if (only) { const { name } = tongue(only.slice(1, 5).find(Boolean)); if (only.groups.help && BETWEEN.test(name)) return { pair: [name] }; return BETWEEN.test(name) ? { reply: `I can stand between you. Say “open the translator for ${name}” and just talk: each of you reads the other in your own language.\n\nOr ask me for one sentence, such as “how do I tell them I'll be right back”.` } : { reply: notBetween(name) }; }
  if (TALK.test(whole) && before.length) { const name = theirTongue(before); return !name ? null : BETWEEN.test(name) ? { pair: [name] } : { reply: notBetween(name) }; }
  if (shown) return null;
  const long = last.length > 160, show = /\bmy (?:notes?|messages?|texts?|emails?)\b/.test(whole) ? null : SHOW.exec(whole);
  if (show && (!long || /^(?:can |could |will |help |you |i )*(?:translate|read)(?: me)? (?:a|an|some) /.test(whole) || ALWAYS.test(whole) && !/\b(?:this|that) page\b/.test(whole))) { const to = show[1] ? show[1][0].toUpperCase() + show[1].slice(1) : "English"; if (/^(?:i have )?read\b/.test(whole) && !(/\b(?:menu|sign|label)\b/.test(whole) || new RegExp(`\\b${ANY}\\b`).test(whole))) return null; return { reply: `Yes. Take a photo of it or choose the file with the **+** beside the Ask bar, then say “translate this to ${to}”. You can also paste the words here.` }; }
  // "Translate this", with nothing to translate: she asks for it, and what comes next is it.
  const bare = BARE.exec(whole), asks = last.startsWith(TYPE), which = last.startsWith(WHICH_ONE), into = LANGUAGE.exec(whole)?.[1];
  if (bare && /^translate/.test(whole) && (!last || asks)) return { reply: `${TYPE}${bare[1] ? "." : ", and say into which language."} For a page or a sign, take a photo with the **+** beside the Ask bar.` };
  // "Translate good morning": an English phrase, and no language.
  if (/^translate .{2,60}$/.test(whole) && known(whole.slice(10), "es")) return { reply: `${WHICH_ONE} Say “Spanish”, for example.` };
  if ((asks || which) && !/^(?:never ?mind|stop|cancel|no|forget it|nothing)\b/.test(whole)) {
    const first = BARE.exec(core(before[0]))?.[1];
    if (which && into && before[0]) return { rewrite: `translate this to ${into}: ${before[0].trim().replace(/^(?:(?:can|could) you |please )*translate /i, "")}` };
    if (asks && first) return { rewrite: `translate this to ${first}: ${raw}` };
    if (asks && !into && !/^(?:what|how|can|open|show|set|play)\b.*\?$/.test(raw.toLowerCase()) && !new RegExp(`\\b(?:in|into|to) ${ANY}\\b`).test(whole)) return { reply: `${WHICH_ONE} Say “Spanish”, for example.` };
  }
  return null;
}
