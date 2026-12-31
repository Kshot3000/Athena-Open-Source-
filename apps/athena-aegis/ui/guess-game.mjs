/**
 * GUESS-WORD-1: the game itself, with no drawing. A hidden word, six tries,
 * and what each letter of a try tells. One word a day is the same on every
 * device, because it follows from the date alone.
 */
import { ANSWERS, SMALL_WORDS } from "./guess-words.mjs";

export const GUESS_KEY = "athena.guess.v1";
export const TRIES = 6, LENGTHS = Object.freeze([4, 5, 6]), DAY_LETTERS = 5;
/** "day" is the word of the day; the others are any number of words with that many letters. */
export const KINDS = Object.freeze(["day", "4", "5", "6"]);
/** How far the word of the day moves through the list each day; it shares no factor with the length of the list. */
export const STRIDE = 151;

export const dateOf = now => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
const dayNumber = date => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
export const dayWord = (date, words = ANSWERS[DAY_LETTERS]) => words[(dayNumber(date) * STRIDE % words.length + words.length) % words.length];

/** What a try tells, letter by letter: "right" place, "near" (in the word, elsewhere) or "no". A letter is counted as often as the word has it. */
export function marks(word, tried) {
  const out = Array(word.length).fill("no"), left = {};
  for (let at = 0; at < word.length; at++) if (tried[at] === word[at]) out[at] = "right"; else left[word[at]] = (left[word[at]] ?? 0) + 1;
  for (let at = 0; at < word.length; at++) if (out[at] === "no" && left[tried[at]] > 0) { out[at] = "near"; left[tried[at]]--; }
  return out;
}
/** The best thing known about each letter, for the keys. */
export function known(game) {
  const best = {}, worth = { no: 0, near: 1, right: 2 };
  for (const tried of game.tries) marks(game.word, tried).forEach((mark, at) => { const letter = tried[at]; if (!(worth[best[letter]] >= worth[mark])) best[letter] = mark; });
  return best;
}
export const solved = game => game.tries.at(-1) === game.word;
export const over = game => solved(game) || game.tries.length >= TRIES;
/** The result with no letter in it, to show a friend. */
export const shareText = game => game.tries.map(tried => marks(game.word, tried).map(mark => ({ right: "🟡", near: "🔵", no: "⚫" })[mark]).join("")).join("\n");

const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
const isDate = value => typeof value === "string" && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value));
function cleanGame(kind, game) {
  const letters = kind === "day" ? DAY_LETTERS : Number(kind), fits = word => typeof word === "string" && word.length === letters && /^[a-z]+$/.test(word);
  if (!game || !fits(game.word) || !Array.isArray(game.tries) || game.tries.length > TRIES || !game.tries.every(fits) || game.tries.slice(0, -1).includes(game.word) || kind === "day" && !isDate(game.date)) return null;
  return { word: game.word, tries: [...game.tries], hint: Number.isInteger(game.hint) && game.hint >= 0 && game.hint < letters ? game.hint : null, ...(kind === "day" && { date: game.date }) };
}
function load(storage) {
  let raw; try { raw = JSON.parse(storage?.getItem(GUESS_KEY) ?? "null"); } catch { raw = null; }
  const stats = raw?.stats ?? {}, seen = raw?.seen ?? {};
  return {
    kind: KINDS.includes(raw?.kind) ? raw.kind : "day",
    games: Object.fromEntries(KINDS.map(kind => [kind, cleanGame(kind, raw?.games?.[kind])])),
    // `days` in a row the word of the day was found, and the last such day.
    stats: { played: count(stats.played), found: Math.min(count(stats.found), count(stats.played)), days: isDate(stats.last) ? count(stats.days) : 0, last: isDate(stats.last) ? stats.last : null },
    // The words of late, so none comes back soon.
    seen: Object.fromEntries(LENGTHS.map(letters => [letters, Array.isArray(seen[letters]) ? seen[letters].filter(word => ANSWERS[letters].includes(word)) : []])),
  };
}

/**
 * @param book the dictionary of the app; a try has to be a word in it
 * @param now the time, for the word of the day
 */
export function createGuess({ storage, book, now = () => new Date(), random = Math.random }) {
  const state = load(storage);
  const save = () => { try { storage?.setItem(GUESS_KEY, JSON.stringify({ v: 1, ...state })); } catch { /* full: the game goes on, and is not there tomorrow */ } };
  function fresh(kind) {
    if (kind === "day") { const date = dateOf(now()); return { word: dayWord(date), tries: [], hint: null, date }; }
    const letters = Number(kind), all = ANSWERS[letters], seen = state.seen[letters], today = dayWord(dateOf(now()));
    const free = all.filter(word => !seen.includes(word) && word !== today), word = free[Math.floor(random() * free.length)];
    state.seen[letters] = [...seen, word].slice(-Math.floor(all.length / 2));
    return { word, tries: [], hint: null };
  }
  function game() {
    const { kind } = state, held = state.games[kind];
    if (!held || kind === "day" && held.date !== dateOf(now())) { state.games[kind] = fresh(kind); save(); }
    return state.games[kind];
  }
  function finish(played) {
    const won = solved(played), { stats } = state; stats.played++; if (won) stats.found++;
    if (played.date) { stats.days = won ? (stats.last && dayNumber(played.date) - dayNumber(stats.last) === 1 ? stats.days : 0) + 1 : 0; if (won) stats.last = played.date; }
  }
  return {
    get kind() { return state.kind; },
    get game() { return game(); },
    get stats() { const { days, last, ...rest } = state.stats; return { ...rest, days: last && dayNumber(dateOf(now())) - dayNumber(last) <= 1 ? days : 0 }; },
    choose(kind) { if (KINDS.includes(kind)) { state.kind = kind; save(); } },
    /** Another word of the same length; after the word of the day, one of five letters. */
    /** Another word was asked for in words, whether this one was found or not. */
    skip() { if (state.kind === "day") return this.another(); state.games[state.kind] = fresh(state.kind); save(); },
    another() { if (state.kind === "day") state.kind = String(DAY_LETTERS); if (!state.games[state.kind] || over(state.games[state.kind])) state.games[state.kind] = fresh(state.kind); save(); },
    /** @returns {Promise<"short" | "again" | "unknown" | "over" | "taken">} nothing but "taken" costs a try. Rejects when the dictionary could not be read. */
    async guess(typed) {
      const played = game(), tried = String(typed).toLowerCase(); if (over(played)) return "over";
      if (tried.length !== played.word.length || !/^[a-z]+$/.test(tried)) return "short"; if (played.tries.includes(tried)) return "again";
      if (tried !== played.word && !SMALL_WORDS.has(tried) && !ANSWERS[tried.length].includes(tried) && !await book.find(tried)) return "unknown";
      // The dictionary took a moment: the same try must not count twice.
      if (over(played) || played.tries.includes(tried)) return "over";
      played.tries.push(tried); if (over(played)) finish(played); save(); return "taken";
    },
    /** One letter in its place, once a game: the first that is not found yet. */
    hint() {
      const played = game(); if (over(played)) return null;
      if (played.hint === null) { played.hint = [...played.word].findIndex((letter, at) => !played.tries.some(tried => tried[at] === letter)); if (played.hint < 0) played.hint = 0; save(); }
      return { at: played.hint, letter: played.word[played.hint] };
    },
  };
}

/** The meaning to tell at the end: of the thing, unless the word is first of all how something is. */
export function meaningOf(found) {
  if (!found) return ""; const parts = found.parts.filter(part => part.w === found.word), part = parts[0]?.p === "a" ? parts[0] : parts.find(each => each.p === "n") ?? parts[0];
  const said = part?.s[0].d ?? "", short = said.split("; ")[0]; return said.length > 110 && short.length > 20 ? short : said;
}
