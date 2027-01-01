/**
 * WORDS-MORE-1: how a word sounds: its syllables, what rhymes with it, and how
 * to say it in plain letters. The sounds are the CMU Pronouncing Dictionary, cut
 * down by release/build_sounds.mjs; the one file is read when first needed.
 * American English. Pure but for that file, no DOM.
 */
const FILE = new URL("./vendor/cmudict/sounds.bin", import.meta.url);
const clean = word => String(word ?? "").toLowerCase().replace(/[‘’`]/g, "'").replace(/é/g, "e").replace(/ç/g, "c").replace(/ñ/g, "n").trim();
const isVowel = sound => /\d$/.test(sound), bareOf = sound => sound.replace(/\d$/, "");
/** Two ways to say a word that nobody hears apart are one. */
const heard = sounds => sounds.map(sound => (/^(?:AH0|IH0)$/.test(sound) ? "@" : bareOf(sound)));

async function fetchSounds() {
  const answer = await fetch(FILE); if (!answer.ok) throw new Error("The sounds did not load.");
  return new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).text();
}

// ---- Syllables -----------------------------------------------------------------
/** What an English syllable can begin with, besides one consonant. */
const STARTS = new Set("P R,P L,P Y,B R,B L,B Y,T R,T W,D R,D W,K R,K L,K W,K Y,G R,G L,G W,F R,F L,F Y,V Y,TH R,SH R,HH Y,HH W,M Y,S P,S T,S K,S M,S N,S L,S W,S F,S P R,S P L,S T R,S K R,S K W,S K Y,S P Y".split(",").map(each => each.replaceAll(" ", "-")));
/** A short vowel that is stressed keeps the next consonant: NES-uh-sair-ee. */
const SHORT = new Set(["AE1", "EH1", "IH1", "AH1", "UH1", "AE2", "EH2", "IH2", "AH2", "UH2"]);
/** @returns {{before: string[], vowel: string, after: string[]}[]} */
export function syllablesOf(said) {
  // An R before a vowel with weight begins that part: "juh-RAF", not "jer-AF".
  const sounds = said.flatMap((sound, i) => (sound === "ER0" && /[12]$/.test(said[i + 1] ?? "") ? ["AH0", "R"] : [sound]));
  const at = sounds.flatMap((sound, i) => (isVowel(sound) ? [i] : [])), parts = at.map(i => ({ before: [], vowel: sounds[i], after: [] })); if (!parts.length) return [];
  parts[0].before = sounds.slice(0, at[0]); parts.at(-1).after = sounds.slice(at.at(-1) + 1);
  for (let i = 0; i + 1 < at.length; i++) {
    const between = sounds.slice(at[i] + 1, at[i + 1]); let cut = between.length ? between.length - 1 : 0;
    while (cut > 0 && STARTS.has(between.slice(cut - 1).join("-"))) cut--;
    if (between[cut] === "NG") cut++;
    if (SHORT.has(parts[i].vowel) && cut === 0 && between.length) cut = 1;
    // "R" colours the vowel before it: "or-inj", "sair-ee".
    else if (cut === 0 && between[0] === "R" && between.length === 1 && /^(?:AO|AA|EH|IH|UH)/.test(parts[i].vowel)) cut = 1;
    parts[i].after = between.slice(0, cut); parts[i + 1].before = between.slice(cut);
  }
  return parts;
}
const LETTERS = { DH: "th", HH: "h", Y: "y", JH: "j", NG: "ng", ZH: "zh" };
const consonants = list => list.map(sound => LETTERS[sound] ?? sound.toLowerCase()).join("");
const OPEN = { AA: "ah", AE: "a", AO: "aw", AW: "ow", AY: "y", EH: "eh", ER: "ur", EY: "ay", IH: "ih", IY: "ee", OW: "oh", OY: "oy", UH: "uu", UW: "oo", AH: "uh" };
const WITH_R = { AA: "ar", AO: "or", EH: "air", IH: "eer", UH: "oor", AE: "air" };
function plain({ before, vowel, after }) {
  const kind = bareOf(vowel), start = consonants(before); let end = after, middle = OPEN[kind];
  if (kind === "ER" && vowel.endsWith("0")) middle = "er";
  if (after[0] === "R" && WITH_R[kind]) { middle = WITH_R[kind]; end = after.slice(1); }
  else if (after.length && kind === "EH") middle = "e"; else if (after.length && kind === "IH") middle = "i"; else if (kind === "AY" && !before.length) middle = "eye";
  // "Ice" is EYESS and "mice" MYSS: one S at the end reads as a Z.
  const tail = consonants(end); return `${start}${middle}${end.at(-1) === "S" && end.length === 1 && !/^(?:e|i|a|uh|uu)$/.test(middle) ? "ss" : tail}`;
}
/** "B AH0 N AE1 N AH0" in letters anyone can read: "buh-NAN-uh". */
export function respell(sounds) {
  const parts = syllablesOf(sounds); return parts.map(part => (part.vowel.endsWith("1") ? plain(part).toUpperCase() : plain(part))).join("-");
}

// ---- Rhymes ----------------------------------------------------------------------
/** From the last vowel with weight to the end: what has to be the same. */
function tailAt(sounds) { for (const weight of ["1", "2", "0"]) { const at = sounds.findLastIndex(sound => sound.endsWith(weight)); if (at >= 0) return at; } return -1; }
const CLASS = Object.fromEntries([["P T K", "p"], ["B D G", "b"], ["F TH S SH", "f"], ["V DH Z ZH", "v"], ["M N NG", "m"], ["CH JH", "c"]].flatMap(([list, name]) => list.split(" ").map(sound => [sound, name])));
/** The consonants a part begins with: "gl" in "glove", but only "h" in "unhappy". */
function onset(bare, at) { let from = at; while (from > 0 && !/^(?:@|[AEIOU][A-Z])$/.test(bare[from - 1]) && (from === at || STARTS.has(bare.slice(from - 1, at).join("-")))) from--; return bare.slice(from, at).join(" "); }
const loosely = list => list.map(sound => CLASS[sound] ?? sound).join(" ");

/**
 * @param load gives the text of the file
 */
export function createWordSounds({ load = fetchSounds } = {}) {
  let coming = null, table = null;
  const read = () => (coming ??= Promise.resolve().then(load).then(text => {
    const found = new Map(); for (const line of text.split("\n")) { const cut = line.indexOf("|"), name = cut < 0 ? line : line.slice(0, cut), hidden = name[0] === "~"; found.set(hidden ? name.slice(1) : name, { hidden, said: cut < 0 ? "" : line.slice(cut + 1) }); }
    return (table = found);
  }).catch(error => { coming = null; throw error; }));
  // Taken apart only for a word that is looked at: there are tens of thousands.
  const waysOf = ({ said }) => (said ? said.split("|") : []), saysOf = word => { const at = table.get(clean(word)); return at ? waysOf(at).map(each => each.split(" ")) : null; };
  return {
    /** Words chosen by their letters, the most used first. Names and rude words are left out. */
    async spelled(fits, most = 24) {
      await read(); const out = []; for (const [word, { hidden }] of table) if (!hidden && fits(word) && out.push(word) === most) break;
      return out;
    },
    /** Every way a word is said, the usual one first, or null when it is not known. */
    async says(word) { await read(); return saysOf(word); },
    /** @returns {Promise<{full: {word: string, count: number}[], close: {word: string, count: number}[]} | null>} the common words first */
    async rhymes(word, most = 60) {
      await read(); const own = saysOf(word); if (!own) return null;
      const name = clean(word), aims = own.slice(0, 2).map(sounds => { const at = tailAt(sounds), bare = heard(sounds), last = sounds.findLastIndex(isVowel); return { whole: bare.join(" "), before: onset(bare, at), tail: [bareOf(sounds[at]), ...bare.slice(at + 1)], end: bare.slice(last), many: last !== at, second: sounds[last].endsWith("2"), may: new RegExp(`(?:^|[ |])${/^(?:AH0|IH0)$/.test(sounds[last]) ? "(?:AH|IH)" : bareOf(sounds[last])}\\d(?: [A-Z]+){${sounds.length - 1 - last}}(?:$|\\|)`) }; });
      const full = [], close = [];
      for (const [other, entry] of table) {
        // Whatever rhymes, closely or not, ends in the same vowel with as many consonants after it. Asked of the text as it
        // is kept, this leaves a few hundred words to take apart instead of all of them.
        if (entry.hidden || other === name || !aims.some(aim => aim.may.test(entry.said))) continue;
        let fit = 0, count = 0;
        for (const [turn, text] of waysOf(entry).entries()) {
          const sounds = text.split(" "), bare = heard(sounds), whole = bare.join(" ");
          for (const aim of aims) {
            if (whole === aim.whole) { fit = -1; break; }
            const at = sounds.length - aim.tail.length; let now = 0;
            if (at >= 0 && isVowel(sounds[at]) && /[12]$/.test(sounds[at]) && bareOf(sounds[at]) === aim.tail[0]) {
              const rest = bare.slice(at + 1), same = rest.join(" ") === aim.tail.slice(1).join(" ");
              // "Unhappy" is "happy" again, not a rhyme of it.
              if (same && !((other.endsWith(name) || name.endsWith(other)) && onset(bare, at) === aim.before)) now = sounds[at].endsWith("1") && tailAt(sounds) === at ? 4 : 3;
              else if (!same && loosely(rest) === loosely(aim.tail.slice(1))) now = 2;
            }
            if (!now && aim.many && bare.slice(-aim.end.length).join(" ") === aim.end.join(" ") && (aim.end.length > 1 || aim.second && /[12]$/.test(sounds.at(-1)))) now = 1;
            // A second way to say it may not be how the reader does.
            if (now && turn) now -= 0.5;
            if (now > fit) { fit = now; count = sounds.filter(isVowel).length; }
          }
          if (fit < 0) break;
        }
        if (fit >= 2.5) full.push({ word: other, count, fit }); else if (fit > 0) close.push({ word: other, count, fit });
      }
      const sorted = list => list.map((each, at) => ({ ...each, at })).sort((a, b) => b.fit - a.fit || a.at - b.at).slice(0, most).map(({ word, count }) => ({ word, count }));
      return { full: sorted(full), close: sorted(close) };
    },
  };
}
/** How many syllables a word can have: [3] or [2, 3]. */
export const counts = says => [...new Set(says.map(sounds => sounds.filter(isVowel).length))].sort((a, b) => a - b);
/** The ways to say it that a listener hears apart, at most two, in plain letters. */
export function saidAs(says) {
  const seen = new Set(), found = [];
  for (const sounds of says) { const key = heard(sounds).join(" ").replace(/@ R\b/g, "ER"); if (!seen.has(key)) { seen.add(key); found.push(respell(sounds)); } }
  return [...new Set(found)].slice(0, 2);
}
