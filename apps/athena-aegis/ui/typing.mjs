// TYPED-1: people type "wats the weather tmrw" and "remnd me in 20 min". The
// app's own shortcuts read this tidier version; the chat, the notes and the
// model keep the owner's own words.

const WORDS = new Map(Object.entries({
  whats: "what's", wats: "what's", wat: "what", wut: "what", wht: "what", whos: "who's", hows: "how's", wheres: "where's", whens: "when's", whys: "why's", thats: "that's", theres: "there's", heres: "here's",
  im: "I'm", ive: "I've", dont: "don't", doesnt: "doesn't", didnt: "didn't", cant: "can't", couldnt: "couldn't", wouldnt: "wouldn't", shouldnt: "shouldn't", isnt: "isn't", arent: "aren't", wasnt: "wasn't", werent: "weren't", havent: "haven't", hasnt: "hasn't", youre: "you're", theyre: "they're", weve: "we've",
  u: "you", ur: "your", pls: "please", plz: "please", plese: "please", pleas: "please", thx: "thanks", abt: "about", bc: "because", rn: "right now", tho: "though",
  tmrw: "tomorrow", tmr: "tomorrow", tmw: "tomorrow", tomoro: "tomorrow", "2moro": "tomorrow", "2morrow": "tomorrow", tommorrow: "tomorrow", tommorow: "tomorrow", tonite: "tonight", tonigt: "tonight", "2nite": "tonight", "2day": "today", tody: "today",
  calender: "calendar", calander: "calendar", recieve: "receive", shedule: "schedule", febuary: "february", wensday: "wednesday", wednsday: "wednesday", thrusday: "thursday", saterday: "saturday", dentest: "dentist", alram: "alarm", timmer: "timer", spanis: "spanish", japaneese: "japanese", transalte: "translate",
}));
/** Words her shortcuts listen for; one slip inside such a word is put right. */
const KNOWN = ["remind", "reminder", "reminders", "weather", "tomorrow", "tonight", "calendar", "minutes", "translate", "temperature", "forecast", "appointment", "schedule", "spreadsheet", "presentation", "birthday", "wednesday", "thursday", "saturday", "earthquake", "earthquakes", "spreadsheets", "powerpoint", "invitation", "headlines", "snooze", "postpone", "reschedule"];
const REAL = new Set(["remainder", "remainders", "reminded", "remained", "whether"]);
/** a is b with two letters swapped, one dropped or one doubled or added, never at the ends. */
function slip(a, b) {
  if (a === b || a[0] !== b[0] || a.at(-1) !== b.at(-1) || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (a[i] === b[i]) i++;
  if (a.length === b.length) return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
  return a.length < b.length ? a.slice(i) === b.slice(i + 1) : a.slice(i + 1) === b.slice(i);
}
const known = new Map();
function mended(word) {
  const lower = word.toLowerCase(), swap = WORDS.get(lower);
  if (swap) return swap;
  if (lower.length < 5 || REAL.has(lower) || KNOWN.includes(lower)) return null;
  if (!known.has(lower)) { if (known.size > 500) known.clear(); known.set(lower, KNOWN.find(right => slip(lower, right)) ?? null); }
  return known.get(lower);
}

// "Remind me tomorrow at 730": three or four digits after "at" are a clock where
// a time is wanted, and 350 in a recipe is not.
const TIMED = /\b(?:remind|reminder|wake me|alarm|calendar|appointment|schedule|meeting|(?:move|change|push|make) (?:it|that))\b/i, OVEN = /\b(?:oven|bak(?:e|ing)|roast\w*|preheat|degrees)\b/i;
// "Remind me at 1130 to turn off the oven" is a clock, for all its oven.
const AWAKE = /^(?:(?:hey|ok|please|athena|can you|could you)[, ]+)*(?:remind me (?:\w+ ){0,2}at \d{3,4} (?:to|that|about)\b|remind me to (?:turn|switch|shut) (?:off )?the oven (?:off )?at \d{3,4}$|(?:set an? alarm|wake me))/i;
const CLOCK = /\b(at|by|to|around|for) (1[0-2]|[1-9])([0-5]\d)(?= ?(?:[ap]\.?m\b|$|[.!?,]|(?:to|on|for|in|about|that|tomorrow|tonight|today|and|instead|please|every|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b))/gi;
const clocks = text => (TIMED.test(text) && (!OVEN.test(text) || AWAKE.test(text)) ? text.replace(CLOCK, (all, word, hour, minute, at, whole) => (/^(?:by|to|for)$/i.test(word) && !(/^for$/i.test(word) && /\balarm for $/i.test(whole.slice(0, at + 4))) && !/^ ?[ap]\.?m\b/i.test(whole.slice(at + all.length)) && !/^(?:move|change|push|make)\b/i.test(whole) ? all : `${word} ${hour}:${minute}`)) : text);

/** The words as they were meant. Long texts, code, addresses and quotes stay as they are. */
export function asTyped(text) {
  const raw = String(text ?? "");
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
  return clocks(out).replace(/^(lets) (?=play|go|do|see|talk|make|start|try|have)/i, (all, word) => `${word.slice(0, 3)}'s `);
}
