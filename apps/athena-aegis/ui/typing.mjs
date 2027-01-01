// TYPED-1: people type "wats the weather tmrw" and "remnd me in 20 min". The
// app's own shortcuts read this tidier version; the chat, the notes and the
// model keep the owner's own words.
import { asSaid } from "./spoken.mjs";

const WORDS = new Map(Object.entries({
  whats: "what's", wats: "what's", wat: "what", wut: "what", wht: "what", whos: "who's", hows: "how's", wheres: "where's", whens: "when's", whys: "why's", thats: "that's", theres: "there's", heres: "here's",
  im: "I'm", ive: "I've", dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't", youre: "you're", theyre: "they're", weve: "we've",
  u: "you", ur: "your", pls: "please", plz: "please", plese: "please", pleas: "please", thx: "thanks", abt: "about", bc: "because", becuz: "because", b4: "before", ppl: "people", wen: "when", bday: "birthday", mins: "minutes", hrs: "hours", recipie: "recipe", receipe: "recipe", resturant: "restaurant", restarant: "restaurant", kichen: "kitchen", potatos: "potatoes", tomatos: "tomatoes", definately: "definitely", rn: "right now", tho: "though",
  tmrw: "tomorrow", tmr: "tomorrow", tmw: "tomorrow", tomoro: "tomorrow", "2moro": "tomorrow", "2morrow": "tomorrow", tommorrow: "tomorrow", tommorow: "tomorrow", tonite: "tonight", tonigt: "tonight", "2nite": "tonight", "2day": "today", tody: "today",
  calender: "calendar", calander: "calendar", recieve: "receive", shedule: "schedule", febuary: "february", wensday: "wednesday", wednsday: "wednesday", thrusday: "thursday", saterday: "saturday", dentest: "dentist", alram: "alarm", timmer: "timer", spanis: "spanish", japaneese: "japanese", transalte: "translate",
}));
/** Words her shortcuts listen for; one slip inside such a word is put right. */
const KNOWN = ("remind reminder reminders weather tomorrow tonight calendar minutes minute seconds translate temperature forecast appointment appointments schedule spreadsheet spreadsheets presentation birthday wednesday thursday saturday tuesday monday friday sunday earthquake earthquakes powerpoint invitation headlines snooze postpone reschedule shopping grocery groceries kitchen detector bigger smaller brighter darker louder quieter receipt receipts weekly monthly percent percentage interest measure convert synonym recipe recipes degrees fahrenheit celsius delete remove cancel doctor dentist meeting christmas thanksgiving halloween valentines january february march april august september october november december morning afternoon evening midnight breakfast dinner lunch password wallpaper screenshot bluetooth printer browser volume brightness keyboard molecule molecules physics piano guitar metronome planets jupiter saturn mercury neptune uranus constellation telescope satellite hurricane tornado volcano wildfire traffic directions restaurant hospital pharmacy airport flight address definition dictionary calculate calculator multiply divided subtract fraction average exercise workout medicine prescription vacation anniversary graduation wedding letter resignation complaint paragraph summary summarize document documents folder folders downloads picture pictures photo photos camera microphone language spanish french german italian portuguese chinese japanese turkey potatoes potato tomatoes tomato chicken casserole stuffing cranberry defrost thermometer tablespoons tablespoon teaspoons teaspoon ounces pounds gallon gallons quarts between split total credit payment mortgage refund package delivery passport luggage checklist packing batteries laundry dishwasher vacuum toilet furnace thermostat breaker garage question answer explain because should could would please thanks remember favorite daughter husband brother sister grandma grandpa neighbor settings privacy voice whisper dictate translator lesson lessons practice flashcards story riddle music second").split(" "), LISTENED = new Set(KNOWN);
/** Real words that stand one slip away from those above, so they stay. Found by comparing with the SCOWL word lists, sizes 10 to 60. */
const REAL = new Set("passwort remained whether germain urbanus marsha marcia marta francis afternoons airports answers averaged averages beaker birthdays bleaker blighter bother breakers breakfasts brighten brothel brothers browner browse browsed browsers browses bugger butteries calculated calculates calculators calendars cameras cancels cancer casseroled casseroles chancel checklists chickens chines complain complains complaints compliant concert constellations convent converts covert credits danker darer darken darner darter daughters decrees defector definitions defrosts degree deleted deletes deliver delivers dentists deplete detectors dictated dictates diner dinned dinners direction dishwashers divide dividend divider divides divined doctors download dunner evenings exercised exerciser exercises exorcise explains faction favorites favourite fight flashcard flights flighty fodder fodders folded fonder forecasts foremast fractions friction fright furnaces galleon galleons gallop gallops gallows garaged garages garbage germane gradation graduations grandam grandmas grandpas grocer grocers guitars headline headlined headliner headliners hospitals hurricanes husbands interests invitations joked joker jokes jokey keyboards kitchens languages latter launch lefter lesion lesions lessen lessens lessor lessors letters litter loader louver lurch lynch marsh match measured measures medicines meetings melting meting metronomes microphones minuet minuets minuses minuted minuter minutest moaning mooning mornings mortgaged mortgagee mortgages mourning multiple neighbors neighbour ounce ovens pacing packaged packager packages painter paragraphs parking passports passwords payments pecking percentages percents photon photons physic physios pianos picking pictured planers planes planet plants pleas pleased pleases pocking pointer ponds postponed postpones pound practiced practices practise prescriptions presentations primacy printed printers proscription quarks quart quarto quartos quartz questions quieted quieten quilter quirts quitter rebind recite recites refunds remainder remainders remand remembers reminded reminds remote removed remover removes rescheduled reschedules resignations restaurants rewind rewove riddled riddles satellited satellites scheduled scheduler schedules screenshots scuffing setting shipping sifter sisters sitter sittings slopping snoozed snoozes snuffing sopping spilt splat splint splits staffing stiffing stony stopping store storey stork storm stormy stuffings subtracts summarise summarized summarizes summery sundae sundry synonyms synonymy tanks telescoped telescopes temperatures thanes thank thanksgivings thermometers thermostats thinks toiled toiler toilets tomorrows tonal totals traffics translated translates translators turkeys turnkey vacations vacuums valentine vocation voiced voices voile volumes volute wadding wallpapers weakly weathers weddings wedging weeding welding wending whimper whipper whisker whispers wildfires workouts world woulds wound".split(" "));
/** a is b with one letter dropped, added, doubled or swapped, never at the ends. In long words also one wrong letter, or the last one missing ("shoppin"). */
function slip(a, b) {
  if (a === b || a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false;
  if (a.at(-1) !== b.at(-1)) return a.length > 6 && a === b.slice(0, -1);
  let i = 0; while (a[i] === b[i]) i++;
  if (a.length === b.length) return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2) || a.length > 6 && a.slice(i + 1) === b.slice(i + 1);
  return a.length < b.length ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
}
const known = new Map();
function mended(word) {
  const lower = word.toLowerCase(), swap = WORDS.get(lower);
  if (swap) return swap;
  if (lower.length < 5 || REAL.has(lower) || LISTENED.has(lower)) return null;
  if (!known.has(lower)) { if (known.size > 500) known.clear(); known.set(lower, KNOWN.find(right => slip(lower, right)) ?? null); }
  return known.get(lower);
}

// "Remind me tomorrow at 730": three or four digits after "at" are a clock where
// a time is wanted, and 350 in a recipe is not.
const TIMED = /\b(?:remind|reminder|wake me|alarm|calendar|appointment|schedule|meeting|(?:move|change|push|make) (?:it|that))\b/i, OVEN = /\b(?:oven|bak(?:e|ing)|roast\w*|preheat|degrees)\b/i;
// "Remind me at 1130 to turn off the oven" is a clock, for all its oven.
const AWAKE = /^(?:(?:hey|ok|please|athena|can you|could you)[, ]+)*(?:remind me (?:\w+ ){0,2}at \d{3,4} (?:to|that|about)\b|remind me to (?:turn|switch|shut) (?:off )?the oven (?:off )?at \d{3,4}$|(?:set an? alarm|wake me))/i;
const CLOCK = /\b(at|by|to|around|for) (1[0-2]|[1-9])([0-5]\d)(?= ?(?:[ap]\.?m\b|$|[.!?,]|(?:to|on|for|in|about|that|put|add|with|tomorrow|tonight|today|and|instead|please|every|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b))/gi;
const clocks = text => (TIMED.test(text) && (!OVEN.test(text) || AWAKE.test(text)) ? text.replace(CLOCK, (all, word, hour, minute, at, whole) => (/^(?:by|to|for)$/i.test(word) && !(/^for$/i.test(word) && /\balarm for $/i.test(whole.slice(0, at + 4))) && !/^ ?[ap]\.?m\b/i.test(whole.slice(at + all.length)) && !/^(?:move|change|push|make)\b/i.test(whole) ? all : `${word} ${hour}:${minute}`)) : text);

// "Milk n eggs", but not "solve for n" or "the n th".
const AND = /((?<![\p{L}\p{N}])(?!(?:for|of|if|let|where|when|is|with|find|solve|and|or|the|an?|letter|integer|number|than) )[\p{L}\p{N}'’]{2,},? )n(?= (?!(?:is|equals|factorial|th|times|plus|minus|squared|and|or|to)\b)[\p{L}\p{N}]{2,})/giu;

/** The words as they were meant. Long texts, code, addresses and quotes stay as they are. */
export function asTyped(text) {
  const raw = asSaid(text);
  if (raw.length > 200 || /[\n\r`{}<>"“”]|:\/\/|^\//.test(raw)) return raw;
  const out = raw.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (word, at) => {
    const near = raw.slice(Math.max(0, at - 1), at) + raw.charAt(at + word.length);
    // Part of an address, a file name or a code such as "u.s." or "im-7".
    if (/[@._/\\-]/.test(near.charAt(0) || "") || /[@_/\\-]/.test(raw.charAt(at + word.length)) || /^\.[\p{L}\p{N}]/u.test(raw.slice(at + word.length))) return word;
    // "UR" and "IM" in capitals are names of things more often than words.
    if (word.length > 1 && word === word.toUpperCase() && /\p{L}/u.test(word) && raw !== raw.toUpperCase()) return word;
    const right = mended(word);
    if (!right) return word;
    return /^\p{Lu}/u.test(word) ? right.charAt(0).toUpperCase() + right.slice(1) : right;
  });
  return clocks(out).replace(AND, "$1and").replace(/ w\/? (?=(?:me|us|my|a|an|\p{L}{3,})\b)/giu, " with ").replace(/^(lets) (?=play|go|do|see|talk|make|start|try|have)/i, (all, word) => `${word.slice(0, 3)}'s `);
}
