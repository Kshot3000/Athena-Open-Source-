// SONG-3D-1: every song in Sheet music has its own small thing before its
// name (release/abilities/tunes.py, and pieces the app has already). Pure, no
// DOM. First the songs with a picture everyone knows, then what the title
// speaks of, then the kind. The owner's own files get the song book.
const OWN = {
  "ode-to-joy": "music/trumpet", "happy-birthday": "plan/cake", "auld-lang-syne": "plan/toast", "when-the-saints-go-marching-in": "sounds/funk", "oh-susanna": "sounds/banjo", "oh-my-darling-clementine": "tunes/pickaxe",
  "danny-boy": "tunes/shamrock", "scarborough-fair": "food/herbs", "america-the-beautiful": "tunes/wheat", "the-star-spangled-banner": "tunes/flag", "my-country-tis-of-thee": "tunes/torch", "battle-hymn-of-the-republic": "tunes/drum", "yankee-doodle": "tunes/tricorn",
  "jingle-bells": "tunes/bells", "deck-the-halls": "tunes/wreath", "we-wish-you-a-merry-christmas": "tunes/gift", "o-christmas-tree": "tunes/tree",
  "twinkle-twinkle-little-star": "tunes/star", "mary-had-a-little-lamb": "tunes/lamb", "row-row-row-your-boat": "toys/canoe", "frere-jacques": "tunes/bell", "london-bridge-is-falling-down": "tunes/bridge", "old-macdonald-had-a-farm": "toys/cow", "the-itsy-bitsy-spider": "tunes/spider", "lullaby": "toys/moon",
  "fur-elise": "music/rose", "minuet-in-g": "music/fan", "canon-in-d": "sounds/violin", "in-the-hall-of-the-mountain-king": "tunes/mountain",
};
const SPEAKS = [
  ["tunes/bell", /\bbells?\b/i], ["music/rose", /\brose\b/i], ["tunes/snowflake", /winter/i], ["tunes/village", /\btown\b|\bmanger\b/i], ["music/harp", /\bangels?\b|\btongues\b|\bsing\b/i], ["tunes/star", /\bnoel\b|\bmidnight\b/i],
  ["tunes/candle", /\bsilent\b|\bnight\b|\babide\b|\bevening\b|\bsilence\b/i], ["tunes/castle", /\bfortress\b|\bfoundation\b/i], ["deck/peak", /\brock\b/i], ["tunes/lamb", /\bshepherd\b|\bleadeth\b/i], ["tunes/dove", /\bwings\b|\bpeace\b|\bgrace\b/i], ["toys/crown", /\bcrown\b|\bking\b|\breign\b/i], ["tunes/wheat", /\bgather\b|\bharvest\b/i], ["toys/flower", /\bbeauty\b|\bbeautiful\b/i], ["music/trumpet", /\bjoy\b|\bjoyful\b|\broll\b|\bglory\b/i],
];
const KIND = { christmas: ["tunes/candle", "tunes/star", "tunes/tree", "tunes/bells"], hymns: ["tunes/organ", "tunes/hymnal", "tunes/window"], children: ["toys/ball"], classical: ["sounds/violin"], songs: ["tunes/hymnal"] };
const sum = words => [...words].reduce((all, letter) => all + letter.codePointAt(0), 0);

/** The file of a song's thing under ui/assets, such as "tunes/lamb". */
export function tuneThing({ id = "", title = "", kind = "" } = {}) {
  if (Object.hasOwn(OWN, id)) return OWN[id];
  const pool = KIND[kind]; if (!pool) return "tunes/hymnal";
  return SPEAKS.find(([, words]) => words.test(title))?.[0] ?? pool[sum(id) % pool.length];
}
