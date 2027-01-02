/**
 * SHEET-MUSIC-1: finding a song, reading what the owner asks for, and turning a
 * score into what the page shows. The scores are plain text in the ABC writing
 * for music (assets/songbook). No page, no sound.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { SONGS } from "./songbook-list.mjs";

export const KINDS = Object.freeze({ all: "All", christmas: "Christmas", hymns: "Hymns", songs: "Folk songs", children: "For children", classical: "Classical" });

/** What people call a song besides its title. */
const ALSO = {
  "ode-to-joy": ["beethovens ninth", "beethovens 9th"], "happy-birthday": ["happy birthday to you", "birthday song"], "auld-lang-syne": ["new years song", "old lang syne"], "when-the-saints-go-marching-in": ["when the saints", "oh when the saints", "oh when the saints go marching in"],
  "oh-my-darling-clementine": ["clementine", "my darling clementine"], "danny-boy": ["londonderry air"], "the-star-spangled-banner": ["national anthem", "american national anthem", "us national anthem", "american anthem"], "my-country-tis-of-thee": ["my country tis of thee", "america my country tis of thee"], "battle-hymn-of-the-republic": ["glory glory hallelujah", "battle hymn"],
  "jingle-bells": ["dashing through the snow"], "we-wish-you-a-merry-christmas": ["we wish you a merry xmas"], "o-christmas-tree": ["o tannenbaum", "oh tannenbaum", "tannenbaum"], "twinkle-twinkle-little-star": ["twinkle twinkle", "twinkle"], "row-row-row-your-boat": ["row your boat"], "frere-jacques": ["frere jacques", "are you sleeping", "brother john"], "london-bridge-is-falling-down": ["london bridge"], "old-macdonald-had-a-farm": ["old macdonald", "old mcdonald", "old mcdonald had a farm"], "the-itsy-bitsy-spider": ["incy wincy spider", "eensy weensy spider"], "lullaby": ["brahms lullaby", "brahms' lullaby", "lullaby and good night", "lullaby and goodnight"],
  "minuet-in-g": ["bach minuet", "bach minuet in g"], "canon-in-d": ["pachelbels canon", "pachelbel canon", "canon"], "in-the-hall-of-the-mountain-king": ["hall of the mountain king", "mountain king"],
  "silent-night": ["silent night holy night", "stille nacht"], "o-come-all-ye-faithful": ["adeste fideles"], "what-child-is-this": ["greensleeves"], "hark-the-herald-angels-sing": ["hark the herald"], "the-first-noel": ["the first nowell"], "angels-we-have-heard-on-high": ["gloria in excelsis deo"], "god-rest-ye-merry-gentlemen": ["god rest you merry gentlemen"],
  "it-is-well-with-my-soul": ["it is well"], "what-a-friend-we-have-in-jesus": ["what a friend"], "come-thou-fount-of-every-blessing": ["come thou fount"], "a-mighty-fortress-is-our-god": ["a mighty fortress"], "joyful-joyful-we-adore-thee": ["joyful joyful", "hymn of joy"], "christ-arose": ["up from the grave he arose", "low in the grave he lay"], "all-hail-the-power-of-jesus-name": ["all hail the power"], "beautiful-savior": ["fairest lord jesus"], "praise-god-from-whom-all-blessings-flow": ["the doxology", "doxology", "old hundredth"], "immortal-invisible-god-only-wise": ["immortal invisible"], "our-god-our-help-in-ages-past": ["o god our help in ages past"], "for-the-beauty-of-the-earth": ["beauty of the earth"], "the-lords-my-shepherd": ["the lord is my shepherd"], "blest-be-the-tie-that-binds": ["blessed be the tie that binds"], "nearer-my-god-to-thee": ["nearer my god"], "take-my-life-and-let-it-be": ["take my life"],
};
/** Letters, digits and single spaces: "O Come, All Ye Faithful" and "oh come all ye faithful" are one. */
export const flat = text => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/['’`]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").replace(/\b(?:oh|ohh|o)\b/g, "o").trim();
const NAMES = new Map(); for (const song of SONGS) for (const name of [song.title, ...ALSO[song.id] ?? []]) { const plain = flat(name); NAMES.set(plain, song); NAMES.set(plain.replace(/^(?:the|a|o) /, ""), song); }
export const songById = id => SONGS.find(song => song.id === id) ?? null;
/** The song a person means, or null. Only its name counts: a sentence that merely holds one is not the name. */
export function findSong(said) { const plain = flat(said).replace(/^(?:the )?(?:song|hymn|carol|christmas carol|christmas song|tune) (?:called )?/, "").replace(/ (?:song|hymn|carol|by (?:beethoven|bach|brahms|pachelbel|grieg|johannes brahms|ludwig van beethoven|john newton))$/, ""); return NAMES.get(plain) ?? NAMES.get(plain.replace(/^(?:the|a|o) /, "")) ?? null; }
/** Songs whose title, other name or kind holds every word of the search. */
export function searchSongs(words, songs = SONGS) { const wanted = flat(words).split(" ").filter(Boolean); return wanted.length ? songs.filter(song => { const text = ` ${flat([song.title, ...ALSO[song.id] ?? [], KINDS[song.kind] ?? ""].join(" "))}`; return wanted.every(word => text.includes(` ${word}`)); }) : songs; }

const SHEET = "(?:sheet ?music|music sheets?|sheets?|scores?|musical scores?|lead sheets?|music notes|musical notes|piano music|piano sheet music)", PART = "(?:notes|chords|guitar chords|tabs?|guitar tabs?|lyrics|words|music|melody|tune)", ASK = "(?:(?:can|could|may) i (?:see|have|get)|(?:show|get|find|give|bring|print|pull)(?: me| us| up)?|open(?: up)?|pull up|bring up|i (?:need|want|would like|'d like)(?: to see| to have)?|i'd like(?: to see)?|do you (?:have|know)|look up|what are|what's|let me see|see|read me|tell me|how do)";
const SETS = [["christmas", "(?:christmas|xmas|holiday)(?: (?:carols?|songs?|music))?|carols?"], ["hymns", "hymns?|hymn ?books?|hymnals?|church (?:songs?|music)|gospel songs?"], ["children", "(?:children'?s|kids'?|nursery) (?:songs?|rhymes?|music)"], ["classical", "classical(?: (?:pieces?|music))?"], ["songs", "folk(?: (?:songs?|music))?|patriotic songs?"]];
/**
 * What is asked of the page: { song, play, guitar, kind, missing }, or null.
 * Chords, words and notes are only taken for a song that is here ("notes for
 * the meeting" is something else); sheet music can only mean this page.
 */
export function parseSongbookRequest(content) {
  const raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/[“”"]/g, "").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ (?:please|for me|for us)$/, "");
  if (/^\/(?:sheet|songbook)$/.test(text)) return { song: "" };
  // "How do I read sheet music" is no song called "I Read".
  if (/^(?:how|why|what is|what's|where|who|when) .*\b(?:read|write|understand|learn|print|scan|make|buy|sell|find|hold|turn)\b/.test(text)) return null;
  if (kept(`^(?:${ASK} |go to )?(?:the |my |your |some |a |her )*(?:${SHEET}|song ?books?)(?: page| library| tool)?$`).test(text) && !/ ?\b(?:sheets?|(?<!musical )scores?)$/.test(text)) return { song: "" };
  for (const [kind, words] of SETS) if (kept(`^(?:${ASK} )?(?:the |my |your |some |a |all )*(?:${SHEET} (?:for|of|to) (?:the |some |a )?(?:${words})|(?:${words}) ${SHEET}${kind === "hymns" ? "|hymn ?books?|hymnals?|hymns" : ""})$`).test(text)) return { song: "", kind };
  const guitar = /\b(?:guitar|tabs?|chords)\b/.test(text), named = [
    [kept(`^(?:${ASK} )?(?:the |some |a |any )?(${SHEET}|${PART})(?: and (?:the )?${PART})? (?:for|to|of|from) (?:the )?(.+?)(?: (?:on|for) (?:the |my |a )?(?:piano|guitar|organ|flute|violin|cello|choir|recorder|trumpet|clarinet|ukulele|saxophone|sax|harmonica|keyboard|viola|harp|xylophone))?$`), 2, 1],
    [kept(`^(?:${ASK} )?(?:the |some )?(.+?)(?: (?:guitar|piano))? (${SHEET}|${PART})$`), 1, 2],
    [kept(`^(${SHEET}) (.+)$`), 2, 1],
    [/^how (?:do|does) (?:the )?(words|lyrics|melody|tune) (?:to|of) (.+?) go$/, 2, 1],
  ];
  for (const [pattern, name, what] of named) {
    const hit = pattern.exec(text); if (!hit) continue; const song = findSong(hit[name]);
    if (song) return guitar ? { song: song.id, guitar } : { song: song.id };
    // "Sheet music" is honest about a song that is not here; every other word goes on to her model.
    if (/sheet ?music|music sheet|lead sheet|piano music/.test(hit[what]) && !/^(?:my|the|a|some|any|it|this|that)$/.test(hit[name])) return { song: "", missing: titled(hit[name]) };
  }
  const sung = /^(?:let's |let us |i want to |i'd like to )?sing(?: me| along)?(?: with me| together)?(?: to)? (.+?)(?: (?:with me|together|with you))?$/.exec(text), song = sung && findSong(sung[1]); return song ? { song: song.id, play: true } : null;
}
const titled = name => name.replace(/(^|[\s(-])(\p{Ll})/gu, (_, before, letter) => before + letter.toUpperCase());
/** "Play Joy to the World": asked after the owner's own music files and the instruments, which come first. */
export function parseSongRequest(content) {
  const text = String(content ?? "").toLowerCase().replace(/[’]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ (?:please|for me|for us)$/, "");
  const hit = /^(?:play|let me hear|i want to hear|put on)(?: me| us)? (.+?)(?: on (?:the )?(piano|harp|guitar|xylophone|flute|cello))?$/.exec(text), song = hit && findSong(hit[1]);
  // "Play some hymns": the ones she has, to choose from.
  if (hit && !song) for (const [kind, words] of SETS) if ((kind === "hymns" || kind === "children") && new RegExp(`^(?:(?:some|a|an|the|old|nice|good|few|any) )*(?:${words}|(?:church )?hymn|nursery rhyme)$`).test(hit[1])) return { song: "", kind };
  return song ? { song: song.id, play: true, ...hit[2] ? { instrument: hit[2] } : {} } : null;
}
export function songbookAnswer({ song, play, guitar, kind, missing }) {
  if (missing) return `I don't have the sheet music for ${missing}. I keep ${SONGS.length} old songs that belong to everyone, and newer songs still belong to their writers. If you have it as an ABC file, press Open a file.`;
  const title = songById(song)?.title.replace(/\?$/, "");
  if (song) return play ? `Here is ${title}. The notes light up as I play.` : guitar ? `Here is ${title} with the strings and frets for guitar.` : `Here is ${title}. Press the gold button to hear it, or any note to begin there.`;
  return kind ? `Here are the ones I know. Press one to see its notes and hear it.` : `Here is my songbook: ${SONGS.length} old songs, hymns and carols. Press one to see its notes and hear it.`;
}
/** The song that is open when nobody asked for one. */
export const songOfDay = (now = new Date()) => now.getMonth() === 11 && now.getDate() < 27 ? "silent-night" : now.getMonth() === 11 || now.getMonth() === 0 && now.getDate() < 3 ? "auld-lang-syne" : "amazing-grace";

// --- A score as text.
export const splitTunes = text => String(text).replace(/\r\n?/g, "\n").split(/\n(?=X:)/).map(part => part.trim()).filter(part => /^X:/.test(part) && /^K:/m.test(part));
export const fieldOf = (abc, name) => new RegExp(`^${name}:[ \\t]*(.*)`, "m").exec(abc)?.[1].trim() ?? "";
/** Several parts that can be shown or left out: only scores written the way ours are. */
export const hasParts = abc => /^\[V:2\]/m.test(abc);
/** The lines of words under each line of notes: [[first verse, second, ...], ...]. */
const underlaid = lines => lines.reduce((all, line, at) => { if (/^w:/.test(line)) { if (!/^w:/.test(lines[at - 1] ?? "")) all.push([]); all.at(-1).push(at); } return all; }, []);
export const versesOf = abc => Math.max(0, ...underlaid(abc.split("\n")).map(group => group.length));
/**
 * The score as the page shows it. Title, writer and speed stand beside the notes, not in them.
 * @param verse "all", "none" or the number of one verse; a refrain has one line of words and always keeps it
 */
export function shape(abc, { all = true, verse = "all" } = {}) {
  const parts = hasParts(abc), lines = abc.split("\n"), gone = new Set();
  if (verse !== "all") for (const group of underlaid(lines)) { const keep = verse === "none" ? -1 : group[Math.min(verse, group.length) - 1]; for (const at of group) if (at !== keep) gone.add(at); }
  return lines.map((line, at) => gone.has(at) || /^(?:T|C|Q|N|O|R|S|Z|H|B|D|F|G|A|W):/.test(line) || parts && !all && /^(?:\[V:(?!1\])|%%(?:staves|score)|V:)/.test(line) ? null : parts && !all ? line.replace(/^\[V:1\]\s*/, "") : line).filter(line => line !== null)
    .map(line => verse === "all" ? line : line.replace(/^(w: *)\d+\.~?/, "$1")).join("\n");
}
/** Beats a minute as whole notes a second. "1/4=96", "3/8=76", "Slow" or nothing. */
export function wholesPerSecond(abc) { const hit = /(?:(\d+)\/(\d+)\s*=\s*)?(\d{2,3})\s*(?:"[^"]*")?$/.exec(fieldOf(abc, "Q").replace(/%.*/, "").trim()), beat = hit?.[1] ? hit[1] / hit[2] : 1 / 4; return beat * (hit ? Math.min(400, Math.max(20, Number(hit[3]))) : 100) / 60; }
/** Bars in a line, so that the last line is not one bar alone. */
export function barsInLine(bars, most) { for (let each = most; each > 1; each--) if (bars % each !== 1) return each; return most; }
export const barsOf = abc => abc.split("\n").filter(line => !/^(?:[A-Za-z]:|%%|\[V:(?!1\]))/.test(line)).join(" ").split(/\|+[\]:]?/).filter(part => /[A-Ga-g]/.test(part)).length;
const SYLLABLE = /(?:[^\s\-_*|]+-*|[-_*])\s*/g, NOT_NOTES = /"[^"]*"|![^!]*!|\{[^}]*\}/g, NOTE = /\[[A-Ga-g^_=][^\]]*\]|[A-Ga-g]/g;
/**
 * One tune written again with so many bars in a line, each with its own words:
 * the drawing of guitar strings is lost when abcjs breaks the lines itself.
 */
export function reline(abc, each) {
  const lines = abc.split("\n"), key = lines.findIndex(line => line.startsWith("K:")), body = lines.slice(key + 1).filter(line => line.trim() && !/^%/.test(line)); if (body.some(line => /^(?!w:)[A-Za-z]:|\[[A-Za-z]:|^s:/.test(line))) return abc;
  const verses = Math.max(0, ...underlaid(body).map(group => group.length)), bars = []; let open = null;
  for (let at = 0; at < body.length;) {
    const music = body[at++], words = []; while (/^w:/.test(body[at] ?? "")) words.push([...body[at++].slice(2).matchAll(SYLLABLE)].map(hit => hit[0].trim()));
    for (const piece of music.match(/[^|]+(?:\|[|\]:]*|$)|\|[|\]:]*/g) ?? []) {
      open ??= { music: "", words: Array.from({ length: verses }, () => []) }; const count = (piece.replace(NOT_NOTES, "").match(NOTE) ?? []).length; open.music += `${piece.trim()} `;
      // A refrain has one line of words; it goes under the first.
      for (let verse = 0; verse < verses; verse++) { const own = words[verse]?.splice(0, count) ?? []; open.words[verse].push(...own, ...Array(count - own.length).fill("*")); }
      if (piece.includes("|")) { bars.push(open); open = null; }
    }
  }
  if (open?.music.trim()) bars.push(open); const out = lines.slice(0, key + 1);
  for (let at = 0; at < bars.length; at += each) { const line = bars.slice(at, at + each); out.push(line.map(bar => bar.music).join("").trim()); for (let verse = 0; verse < verses; verse++) out.push(`w: ${line.flatMap(bar => bar.words[verse]).join(" ")}`); }
  return out.join("\n");
}
/** The letter of a written note with what the key does to it: F in G major sounds as F♯. */
export function letterOf(written, pitch) { const letter = /[A-Ga-g]/.exec(written)?.[0].toUpperCase(); if (!letter) return ""; if (!Number.isFinite(pitch)) return letter; const off = ((pitch - { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter]) % 12 + 18) % 12 - 6; return letter + ({ 1: "♯", "-1": "♭" }[off] ?? ""); }
/** Octaves that bring a tune into what an instrument can play. */
export function liftInto(pitches, { low, high }) { let up = 0; while (Math.min(...pitches) + up < low) up += 12; while (Math.max(...pitches) + up > high && Math.min(...pitches) + up - 12 >= low) up -= 12; return up; }
/** How large the lines of a song are drawn on paper: a little smaller when that saves a page with only a few bars on it. */
export function musicSize(lines, { top, edge, tall }) {
  const pages = k => { let count = 1, at = top; for (const line of lines) { if (at + line * k > tall - edge && at > edge) { count++; at = edge; } at += (line + 14) * k; } return count; }, now = pages(1);
  return now > 1 ? [.95, .9, .85, .8, .76].find(k => pages(k) < now) ?? 1 : 1;
}
