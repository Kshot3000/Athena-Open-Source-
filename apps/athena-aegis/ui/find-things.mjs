/**
 * FIND-1: one search for everything. It reads names, lines and the other words
 * people use for a thing (groups.mjs), and every chat from its first word to
 * its last. The best match stands first, so Enter opens it. Pure logic, no DOM.
 */
import { WORDS, wordsOf } from "./groups.mjs";

/**
 * Things she does when she is asked, with no screen of their own: a name, words
 * to ask with, and other words people look for. Every one of them is answered
 * by the app itself (tests/find-things.test.mjs asks them all).
 */
export const SAYINGS = Object.freeze([
  ["Timer", "Set a timer for 10 minutes", "countdown clock egg alarm stopwatch pomodoro focus"],
  ["Calculator", "What is 15% of 240?", "math maths sum sums percent percentage add multiply divide calculate fraction fractions tax taxes average mean median"],
  ["Split a bill", "Split $86.40 with tip between 4", "tip restaurant share check dinner calculator"],
  ["Loans and mortgages", "Mortgage on 300000 at 6.5% for 30 years", "loan car house payment monthly borrow interest pay off credit card debt down calculator"],
  ["Savings that grow", "If I save 200 a month at 5% for 10 years, how much will I have?", "saving compound interest invest retirement goal money"],
  ["Sale prices", "20% off and another 10% off 120 dollars", "discount sale coupon percent off cheaper deal per ounce shopping"],
  ["Convert units", "How many cups in a liter?", "measure inches feet cm meters pounds kilos ounces celsius fahrenheit miles km conversion"],
  ["Currency", "What's 200 dollars in euros?", "money exchange rate euro dollar pound convert"],
  ["Days until", "How many days until July 4?", "date countdown weeks birthday age christmas weekday month business working days leap vacation trip"],
  ["Time in another city", "What time is it in Tokyo?", "zone world clock difference convert eastern pacific est pst utc gmt daylight saving clocks change"],
  ["Flip a coin, roll dice", "Flip a coin", "random draw number numbers lottery pick choose raffle names roll"],
  ["First aid", "What do I do for a burn?", "emergency cut choking cpr bleeding bite sting poison hurt injury fire"],
  ["Safe for a pet", "Is it OK to give my dog grapes?", "cat dog animal eat poison"],
  ["How long food keeps", "How long is leftover chicken good for?", "fridge freezer leftovers expired spoiled storage"],
  ["What to use instead", "What can I use instead of eggs?", "substitute substitution replace replacement butter milk buttermilk flour sugar baking without"],
  ["Cooking times", "How long does a 12 lb turkey take?", "oven bake roast thaw temperature meat ham chicken"],
  ["Stains", "How do I get wine out of a shirt?", "laundry wash clean carpet"],
  ["Around the house", "How do I get rid of ants?", "pests mice ants mold clogged drain tire jump start battery repair fix broken car home toilet plunger flat"],
  ["Feeling sick", "I have a fever", "doctor symptoms symptom sick ill fever cold flu cough headache pain health nurse"],
  ["When life feels too heavy", "I feel like giving up on life", "suicide suicidal depression depressed hopeless sad lonely alone self harm kill myself crisis hotline helpline therapist counselor grief"],
  ["Panic attack", "I am having a panic attack", "anxiety anxious calm breathe breathing scared stress"],
  ["Aches and small hurts", "I have a toothache", "tooth back neck knee ear sore pain hurts sunburn rash itch sprain"],
  ["Trouble sleeping", "I can't sleep", "sleep insomnia awake nap snoring bedtime tired"],
  ["A crying baby", "My baby is crying", "newborn infant cry soothe colic"],
  ["Gift ideas", "What is a good gift for dad?", "present presents idea christmas birthday mom dad friend"],
  ["Salary and hourly pay", "What is 25 dollars an hour a year?", "paycheck pay wage wages income job hourly yearly monthly"],
  ["Moon and eclipses", "When is the next full moon?", "moon phase phases eclipse new lunar solar"],
  ["Sunrise and sunset", "When is sunset?", "sun dusk dawn daylight dark light golden hour"],
  ["Air quality and pollen", "What is the air quality?", "pollution smog smoke aqi allergy allergies hay fever"],
  ["The space station", "When does the space station fly over?", "iss nasa satellite astronaut astronauts pass sky"],
  ["Places nearby", "Restaurants near me", "restaurant food cafe coffee shop shops store stores gas station pharmacy hospital hotel hotels motel bank atm gym parking closest nearest around near"],
  ["Holidays", "When is Easter?", "easter thanksgiving mother's father's labor memorial day public holiday bank"],
  ["Something to watch", "What should I watch tonight?", "movie movies film films tv show shows series netflix evening"],
  ["Fun fact", "Tell me a fun fact", "facts trivia interesting random bored did you know"],
  ["BMI", "What's my BMI at 180 lb and 5 foot 10?", "body mass index healthy weight overweight diet height"],
  ["Paint for a room", "How much paint do I need for a 12 by 14 room?", "wall walls painting tile tiles floor gallons renovate diy"],
  ["When to plant", "When do I plant tomatoes?", "garden gardening plants planting vegetables flowers seeds grow"],
  ["Tie a tie", "How do I tie a tie?", "necktie knot suit"],
  ["Gas for a trip", "How much is gas for 300 miles at 25 mpg and 3.20 a gallon?", "fuel gasoline cost mileage mpg drive road car"],
  ["Roman numerals and binary", "What is 2027 in roman numerals?", "number numbers convert hex hexadecimal"],
  ["Address an envelope", "How do I address an envelope?", "mail letter stamp post"],
  ["Iron, sew, fold", "How do I sew a button?", "ironing shirt sewing thread fitted sheet laundry clothes"],
  ["Write a check", "How do I write a check?", "cheque bank pay"],
  ["A joke", "Tell me a joke", "jokes funny laugh fun riddle bored"],
  ["Spelling", "Spell necessary", "word letters dictionary"],
  ["Something to remember", "Remember that Max is allergic to nuts", "note memo fact save keep"],
  ["What you talked about", "What did we talk about yesterday?", "earlier history past chats"],
  ["Read an answer aloud", "Read that to me", "voice listen speak loud hear"],
  ["Print this chat", "Print this chat", "paper printer pdf printing"],
  ["This chat as a Word file", "Save this chat as a Word file", "export document docx download save share send"],
  ["What Athena can do", "What can you do?", "help abilities features tools start how works guide manual"],
  ["Show me around", "Show me around", "tour tutorial help guide intro introduction learn begin start"],
  ["Microphone does not work", "My microphone is not working", "mic working hear hearing voice talk deaf listen"],
  ["No sound", "I hear no sound", "speaker speakers audio silent quiet hear working volume"],
  ["Report a problem", "How do I report a problem?", "bug feedback contact support idea wish broken wrong help"],
  ["Delete all my chats", "Delete all my chats", "clear erase remove history conversations reset everything wipe"],
  ["Settings", "Open Settings", "options preferences configuration menu"],
  ["Slow computer", "My computer is slow", "pc laptop lag laggy speed up faster freezes windows", "windows"],
  ["Check for a virus", "How do I check for a virus?", "viruses malware antivirus defender spyware hacked scan windows", "windows"],
  ["Record the screen", "How do I record my screen?", "recorder recording capture video snip windows", "windows"],
  ["Wallpaper in Windows", "How do I change my wallpaper?", "desktop background picture windows", "windows"],
  ["Emoji", "How do I type an emoji?", "emojis smiley smileys symbols heart keyboard windows", "windows"],
  ["Two windows side by side", "How do I split the screen?", "snap split screen half multitask windows", "windows"],
  ["A second monitor", "How do I connect a second monitor?", "display external tv hdmi screen dual windows", "windows"],
  ["Set up a printer", "How do I connect a printer?", "install add print wireless windows", "windows"],
  ["A frozen program", "How do I close a frozen program?", "stuck hangs not responding task manager force quit end windows", "windows"],
  ["Update Windows", "How do I update Windows?", "upgrade install windows", "windows"],
  ["Battery and storage of this PC", "How much storage do I have?", "ram memory disk space processor specs ip address battery left", "windows"],
  ["Screenshot", "How do I take a screenshot?", "snip capture screen picture windows", "windows"],
  ["Wi-Fi password", "What is my Wi-Fi password?", "wifi internet network router windows", "windows"],
  ["Screen brightness", "How do I make the screen brighter?", "bright dark dim display monitor windows", "windows"],
  ["Bluetooth", "How do I connect bluetooth?", "headphones earbuds speaker pair wireless windows", "windows"],
  ["Zip files", "How do I make a zip file?", "compress pack folder archive windows", "windows"],
  ["Recycle bin", "How do I empty the recycle bin?", "trash deleted files empty restore windows", "windows"],
  ["Copy and paste", "How do I copy and paste?", "clipboard cut keyboard windows", "windows"],
  ["Remove a program", "How do I uninstall a program?", "delete app software windows", "windows"],
  ["Free up space", "How do I free up space?", "disk drive full clean storage windows", "windows"],
].map(([name, ask, words, only = ""]) => Object.freeze({ name, ask, words, only })));

/** Other words for the settings that have no card of their own. */
const MORE = Object.freeze({ "reasoning-select": "think thinking longer harder reasoning slow deep careful", "quick-replies": "fast answers speed greeting", "drawer-sounds": "loud mute clicks beep quieter softer", "voice-pace": "talk talking speak speech quicker", "nav-voice": "loud louder quieter softer off stop aloud read", "drawer-motion": "save battery power", "drawer-graphics": "save battery power", "nav-access": "bigger text large zoom shortcuts keys keyboard" });

/** A word that means one thing first, whatever else has it in its name: "word" is Writer, not "Guess the word". */
const MEANT = Object.freeze({ "nav-writer": "word letter", "nav-sheet": "excel", "nav-books": "book", "nav-draw": "draw drawing", "nav-skies": "background wallpaper", "nav-home": "lights light", "nav-near": "phone", "nav-now": "news", "nav-memory": "name", "nav-privacy": "everything", "Something to remember": "note",
  "nav-chess": "game", "nav-solitaire": "game", "nav-guess": "game", "nav-sudoku": "game", "nav-crossword": "game", "nav-jigsaw": "game puzzle puzzles", "What Athena can do": "help", "Free up space": "storage", "Delete all my chats": "history", "Around the house": "car", "nav-photos": "camera", "nav-graphs": "pie", "nav-wake": "hands", "nav-updates": "update", "nav-reminders": "wake", "nav-calendar": "planner", "nav-track": "running run tracker", "nav-cook": "fryer", "Aches and small hurts": "pain", "nav-workshop": "code", "nav-solar": "mars", "Something to watch": "movies tv", "Places nearby": "restaurant", "Slow computer": "slow" });

// Every letter keeps its place, so a match in the folded text is one in the real text.
export const fold = text => String(text ?? "").normalize("NFC").replace(/[\u00C0-\u024F]/g, letter => letter.normalize("NFD")[0]).toLowerCase();
const plain = text => ` ${fold(text).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
// "how do i make my text bigger" is about "text bigger".
const ASIDE = new Set("make get change set turn put use where what's whats what are does it this be open show find go have more need see switch some any off out up".split(" "));
const telling = words => { const left = words.filter(word => !ASIDE.has(word)); return left.length ? left : words; };
/** In English, and until the words in the owner's language are read. */
const NONE = Object.freeze({ WORDS: {}, MEANT: {}, SMALL: "" });
const without = (words, small) => { const gone = small && new Set(plain(small).split(" ")), left = gone ? words.filter(word => !gone.has(word)) : words; return left.length ? left : words; };
export const termsOf = (query, small = "") => telling(without(wordsOf(fold(query)), small)).map(term => term.replace(/'s$/, "").replace(/'/g, " ").trim()).filter(Boolean);
/** "photos" also finds a photo. */
const forms = term => term.length > 3 && term !== "news" && /[^s]s$/.test(term) ? [term, term.slice(0, -1)] : [term];

function fits(term, { name, more, line, meant }) {
  for (const [at, word] of forms(term).entries()) {
    // "mars" is no "mar", which begins Markets: what is left without the s must be a word of its own when it is short.
    if (at && word.length < 4 && ![name, more, meant].some(text => text.includes(` ${word} `))) continue;
    const worth = name === ` ${word} ` || name === ` ${word}s ` ? 14 : meant.includes(` ${word} `) ? 13 : name.startsWith(` ${word} `) ? 12 : name.includes(` ${word} `) ? 10 : name.startsWith(` ${word}`) ? 9 : name.includes(` ${word}`) ? 8
      : more.includes(` ${word} `) ? 6 : more.includes(` ${word}`) ? 5 : line.includes(` ${word}`) ? 4 : word.length > 3 && name.includes(word) ? 3 : 0;
    if (worth) return worth - at + (worth < 7 && line.includes(` ${word}`) && more.includes(` ${word}`) ? .5 : 0);
  }
  return 0;
}

/** One letter too many, too few, wrong, or two the wrong way round. */
export function oneSlip(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return a === b;
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  const rest = (x, y) => a.slice(at + x) === b.slice(at + y);
  return rest(1, 1) || rest(1, 0) || rest(0, 1) || (a[at] === b[at + 1] && a[at + 1] === b[at] && rest(2, 2));
}
const nearly = (term, { name, more, line }) => term.length >= 4 && `${name}${more}${line}`.split(" ").some(word => word.length >= 4 && word[0] === term[0] && oneSlip(term, word)) ? 1 : 0;

const read = new WeakMap();
function wordsIn(message) {
  const kept = read.get(message);
  if (kept?.from === message.content) return kept;
  const flat = String(message.content ?? "").normalize("NFC").replace(/[*_`#>|]+/g, "").replace(/\s+/g, " ").trim(), made = { from: message.content, flat, text: fold(flat) };
  read.set(message, made);
  return made;
}
const LETTER = /[\p{L}\p{N}]/u;
/** Where a word that begins with `term` stands in `text`, or -1. */
function startOf(text, term) {
  for (let at = text.indexOf(term); at >= 0; at = text.indexOf(term, at + 1)) if (!at || !LETTER.test(text[at - 1])) return at;
  return -1;
}
/** The last message that says all of it: { at, before, hit, after }, or null. */
function saidIn({ messages }, terms) {
  for (let at = messages.length - 1; at >= 0; at--) {
    const { flat, text } = wordsIn(messages[at]);
    if (!terms.every(term => startOf(text, term) >= 0)) continue;
    const start = startOf(text, terms[0]);
    let end = start + terms[0].length;
    while (end < flat.length && LETTER.test(flat[end])) end++;
    const from = start > 30 ? flat.lastIndexOf(" ", start - 24) + 1 : 0;
    return { at, before: (from ? "…" : "") + flat.slice(from, start), hit: flat.slice(start, end), after: flat.slice(end, end + 90) };
  }
  return null;
}

const ORDER = ["helper", "file", "photo", "session", "app", "setting", "say", "memory", "tool"];
export const CHATS_FIRST = 5, MOST_FOUND = 120;
const wordsFor = ({ ref }, own) => { const id = ref.app?.target ?? ref.setting?.id; return ref.say?.words ?? `${WORDS[id] ?? ""} ${MORE[ref.setting?.id] ?? ""} ${own[id] ?? ""}`; };
const meantFor = ({ ref }, own) => { const id = ref.say?.name ?? ref.app?.target ?? ref.setting?.id; return `${MEANT[id] ?? ""} ${own[id] ?? ""}`; };

// FIND-CARD-1: what one thing is looked for by stays the same from letter to letter. With a thousand notes it was put together, and
// translated, again at each of them. A thing that changes comes as a new object.
const cards = new WeakMap(), same = text => text;
function cardOf(entity, chat, own, inLanguage) {
  const kept = cards.get(entity), title = chat?.title; if (kept?.own === own && kept.inLanguage === inLanguage && kept.title === title) return kept.card;
  const both = text => { const own = inLanguage(text); return own === text ? text : `${text} ${own}`; };
  const card = { name: plain(chat ? title : both(entity.name)), more: plain(wordsFor(entity, own.WORDS)), meant: plain(meantFor(entity, own.MEANT)), line: chat ? " " : plain(both(entity.detail)) };
  cards.set(entity, { own, inLanguage, title, card }); return card;
}

/**
 * What fits the search, the best first: [{ entity, said }]. `said` is the place
 * in a chat where the words stand. `inLanguage` gives a name in the owner's
 * language, so both names find it; `ownWords` the other words people who speak
 * it use (findwords/, FIND-OWN-1).
 */
export function findThings(entities, query = "", { inLanguage = same, ownWords = null } = {}) {
  const own = ownWords?.() ?? NONE, terms = termsOf(query, own.SMALL), rank = new Map(ORDER.map((type, at) => [type, at]));
  if (!terms.length) return entities.map(entity => ({ entity, said: null })).toSorted((a, b) => rank.get(a.entity.type) - rank.get(b.entity.type));
  const look = judge => entities.flatMap((entity, place) => {
    const chat = entity.ref.kind === "session" ? entity.ref.thread : null;
    const card = cardOf(entity, chat, own, inLanguage);
    const marks = terms.map(term => judge(term, card)), left = terms.filter((term, at) => !marks[at]);
    if (!left.length) return [{ entity, said: null, worth: marks.reduce((sum, mark) => sum + mark, 0) / marks.length - (entity.type === "tool" ? 7 : 0), place }];
    const said = chat && judge === fits ? saidIn(chat, left) : null;
    return said ? [{ entity, said, worth: left.length < terms.length ? 5 : 3.5, place }] : [];
  });
  const found = look(fits), close = found.length ? found : look((term, card) => fits(term, card) || nearly(term, card));
  // FIND-PART-1: "translate a photo" stands nowhere as it is. The things that one of its words means are nearer than nothing.
  // At least half of the words must fit, each a whole word, and a chat with half of them is not what was looked for.
  const MISS = -100, part = (term, card) => { const worth = fits(term, card); return worth >= 6 ? worth : MISS; };
  const all = close.length || terms.length < 2 ? close : look(part).filter(({ entity, worth }) => entity.type !== "session" && worth > MISS / 2 - 7);
  return all.sort((a, b) => b.worth - a.worth || rank.get(a.entity.type) - rank.get(b.entity.type) || a.place - b.place).slice(0, MOST_FOUND).map(({ entity, said }) => ({ entity, said }));
}

/**
 * EXPLORE-FIND-1: the cards of Explore by the same rules: for each card how well it fits, 0 for not at all, or null
 * without a search. `cards` are { id, name, line }, as they stand on the screen.
 */
export function rateCards(cards, query, own = null) {
  const words = own ?? NONE, terms = termsOf(query, words.SMALL);
  if (!terms.length) return null;
  const each = cards.map(({ id, name, line }) => ({ name: plain(name), line: plain(line), more: plain(`${WORDS[id] ?? ""} ${MORE[id] ?? ""} ${words.WORDS[id] ?? ""}`), meant: plain(`${MEANT[id] ?? ""} ${words.MEANT[id] ?? ""}`) }));
  const look = (judge, least) => each.map(card => { const marks = terms.map(term => judge(term, card)); return marks.filter(Boolean).length >= least ? marks.reduce((sum, mark) => sum + mark, 0) / marks.length : 0; });
  const whole = (term, card) => { const worth = fits(term, card); return worth >= 6 ? worth : 0; };
  let rates = look(fits, terms.length);
  if (!rates.some(Boolean)) rates = look((term, card) => fits(term, card) || nearly(term, card), terms.length);
  if (!rates.some(Boolean) && terms.length > 1) rates = look(whole, terms.length / 2);
  return rates;
}

/** Whole sentences and questions are for her, so they stand before what was found. */
export const isQuestion = query => /[?？]\s*$/.test(query) || query.trim().split(/\s+/).length > 3;

// Making one of these takes as long as writing a hundred dates with it, and each kept chat needs a date at every change.
const writers = new Map(), once = (key, make) => writers.get(key) ?? writers.set(key, make()).get(key);
const near = locale => once(locale, () => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }));
const dated = (locale, kind) => once(`${kind} ${locale}`, () => new Intl.DateTimeFormat(locale, kind === "week" ? { weekday: "long" } : { month: "short", day: "numeric", ...(kind === "ever" && { year: "numeric" }) }));
/** "today", "yesterday", "Monday", "Dec 3": when a chat was last used, in the owner's language. */
export function dayWords(when, now = new Date(), locale = "en-US") {
  const at = new Date(when);
  if (Number.isNaN(+at)) return "";
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  const words = days >= 0 && days < 2 ? near(locale).format(-days, "day")
    : dated(locale, days > 1 && days < 7 ? "week" : at.getFullYear() === new Date(now).getFullYear() ? "year" : "ever").format(at);
  return words.charAt(0).toLocaleUpperCase(locale) + words.slice(1);
}
