/**
 * DICTIONARY-1: a dictionary and thesaurus with no internet. The words are
 * Open English WordNet, cut into small files by release/build_dictionary.py;
 * looking one up reads the file of its first two letters and nothing else.
 */
const FOLDER = new URL("./vendor/wordnet/", import.meta.url);
export const EDITION = "Open English WordNet 2026";
export const KINDS = Object.freeze({ n: "noun", v: "verb", a: "adjective", r: "adverb" });

/** The letters a word is kept under. */
export const keyOf = word => String(word ?? "").toLowerCase().replace(/[‘’`]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim();
export const sameKey = (a, b) => keyOf(a) === keyOf(b);
/** The file a word is in. Mirrors shard() in release/build_dictionary.py. */
export function shardOf(word) {
  const start = keyOf(word).replaceAll("é", "e").replace(/[^a-z]/g, "").slice(0, 2);
  return start.length === 2 ? start : "0";
}
async function fetchShard(name) {
  const answer = await fetch(new URL(`${name}.bin`, FOLDER)); if (!answer.ok) return null;
  return JSON.parse(await new Response(answer.body.pipeThrough(new DecompressionStream("gzip"))).text());
}

/** What a word may be a form of, likeliest first: "boxes", "running", "happier". */
export function stems(word) {
  const found = [], add = (end, ...tails) => { if (word.endsWith(end) && word.length - end.length >= 2) for (const tail of tails) found.push(word.slice(0, -end.length) + tail); };
  const twice = /^(.*[aeiou])([bdfgklmnprtvz])\2(?:ing|ed|er|est)$/.exec(word);
  add("'s", ""); add("ies", "y", "ie"); add("ves", "f", "fe", "ve"); for (const end of ["ses", "xes", "zes", "ches", "shes", "oes"]) add(end, end.slice(0, -2));
  add("men", "man"); if (!/(?:ss|us|is)$/.test(word)) add("s", "");
  if (twice) found.push(twice[1] + twice[2]);
  add("ied", "y"); add("ier", "y"); add("iest", "y"); add("ing", "", "e"); add("ed", "", "e"); add("est", "", "e"); add("er", "", "e");
  return [...new Set(found)];
}

/** How many letters apart two words are, up to `most`; swapped neighbours count once. */
export function apart(a, b, most = 2) {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before = [], row = Array.from({ length: b.length + 1 }, (_, at) => at);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1);
    }
    before = row; row = next;
  }
  return row[b.length];
}
const weigh = parts => parts.reduce((sum, part) => sum + (part.s?.length ?? 0), 0);

export function createBook({ load = fetchShard, keep = 24 } = {}) {
  const shards = new Map();
  /** One file, read once and kept while it is in use. A file that could not be read is tried again. */
  async function shard(name) {
    const had = shards.get(name); if (had) { shards.delete(name); shards.set(name, had); return had; }
    const coming = Promise.resolve(load(name)).then(words => words ?? {}); shards.set(name, coming); coming.catch(() => shards.delete(name));
    if (shards.size > keep) shards.delete(shards.keys().next().value);
    return coming;
  }
  const at = async key => { const words = await shard(shardOf(key)); return Object.hasOwn(words, key) ? words[key] : null; };
  /** The parts of a word, those written as typed first, then those in small letters. */
  const ordered = (parts, typed, key) => { const rank = part => part.w === typed ? 0 : part.w === key ? 1 : 2; return parts.filter(part => part.w).sort((a, b) => rank(a) - rank(b)); };

  async function find(typed) {
    const key = keyOf(typed); if (!key || key.length > 60) return null;
    for (const each of new Set([key, key.replaceAll(" ", "-"), key.replaceAll("-", " "), key.replace(/[ -]/g, "")])) {
      const parts = await at(each); if (!parts) continue;
      const own = ordered(parts, String(typed).trim(), each), of = parts.flatMap(part => part.of ?? []);
      if (own.length) return { word: own[0].w, parts: own, of };
      if (of.length) { const base = await at(keyOf(of[0])); if (base) return { word: of[0], parts: ordered(base, of[0], keyOf(of[0])), of: [], form: key }; }
    }
    if (!key.includes(" ")) for (const stem of stems(key)) { const parts = await at(stem), own = parts ? ordered(parts, stem, stem) : []; if (own.length) return { word: own[0].w, parts: own, of: [], form: key }; }
    return null;
  }
  return {
    /** @returns {Promise<{word: string, parts: object[], of: string[], form?: string} | null>} `form` is what was typed when the word is kept under another */
    find,
    /** Words that begin like this, the ones with the most meanings first. */
    async begins(typed, most = 7) {
      const key = keyOf(typed); if (key.replace(/[^a-zé]/g, "").length < 2) return [];
      return Object.entries(await shard(shardOf(key))).filter(([word, parts]) => word.startsWith(key) && parts[0].w).sort(([a, x], [b, y]) => (b === key) - (a === key) || weigh(y) - weigh(x) || a.length - b.length || (a < b ? -1 : 1)).slice(0, most).map(([, parts]) => ordered(parts, "", keyOf(parts[0].w))[0].w);
    },
    /** Words that look like a misspelled one. */
    async near(typed, most = 4) {
      const key = keyOf(typed); if (key.length < 4 || key.length > 30) return [];
      const far = key.length < 6 ? 1 : 2, swapped = key[1] + key[0] + key.slice(2), found = [];
      for (const name of new Set([shardOf(key), shardOf(swapped), ...(key[1] === key[2] || !/^[a-z]{2}/.test(key) ? [] : [shardOf(key[0] + key.slice(2))])])) for (const [word, parts] of Object.entries(await shard(name))) {
        const off = apart(key, word, far); if (off <= far) found.push({ word: parts.some(part => part.w === word) ? word : parts[0].w ?? word, off, weight: weigh(parts) });
      }
      return [...new Set(found.sort((a, b) => a.off - b.off || b.weight - a.weight).map(each => each.word))].slice(0, most);
    },
  };
}

// One for each day, for the first page. Every one is in the book (tests/words.test.mjs).
export const DAY_WORDS = Object.freeze("serendipity luminous ephemeral halcyon zenith gossamer mellifluous quixotic aurora resilient labyrinth solace wanderlust effervescent nebula eloquent reverie iridescent tranquil candor verdant kindle panacea odyssey ineffable twilight whimsical fortitude cascade ethereal sagacious equinox jubilant lucid nostalgia opulent paragon quintessence radiant sanguine tenacious umbra vivacious winsome zephyr alacrity benevolent conundrum diaphanous epiphany felicity gregarious harbinger incandescent juxtapose languid meander nonchalant oracle pristine rapport susurrus tapestry ubiquitous vestige wistful ardent brio crescendo dulcet empyrean fathom glimmer hearth intrepid lullaby magnanimous nimble penumbra resplendent stellar trove unfettered verve wonder aplomb beguile cosmos deft evanescent flourish grit hubris idyllic jovial".split(" "));
/** The same word all day, on every device. */
export const wordFor = (day, words = DAY_WORDS) => words[((Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86_400_000) * 37) % words.length + words.length) % words.length];
