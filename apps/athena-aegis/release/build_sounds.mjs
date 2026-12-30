/**
 * WORDS-MORE-1: turns the CMU Pronouncing Dictionary into the one small file the
 * Dictionary reads for rhymes, syllables and how a word is said.
 *
 *     node release/build_sounds.mjs <folder with cmudict.dict and LICENSE>
 *
 * Source: https://github.com/cmusphinx/cmudict. Kept are the words that the
 * Dictionary itself knows, the common ones first, so that the first rhymes are
 * words people use. "~" marks what is never offered as a rhyme: names, single
 * letters, short forms and rude words. The same source gives the same bytes.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { createBook } from "../ui/words-book.mjs";

const WANT = "81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22";
const from = process.argv[2], words = new URL("../ui/vendor/wordnet/", import.meta.url), target = new URL("../ui/vendor/cmudict/", import.meta.url);
const source = readFileSync(join(from, "cmudict.dict")), hash = createHash("sha256").update(source).digest("hex");
if (hash !== WANT) throw new Error(`Another cmudict.dict: ${hash}`);

/** Small words the book does not hold. They come first of all. */
const SMALL = "you who to too through me she he we they my your the and of for with from into than would could should what when where why how because if though although until since without within upon them him her his us our their this that these those mine yours hers ours theirs whose whom which shall might must whoever anyone everyone someone nobody everybody somebody anybody itself myself yourself himself herself ourselves themselves".split(" ");
/** Words people ask about that are missing or say it as hardly anyone does. Written for Athena. */
const OWN = {
  quinoa: ["K IY1 N W AA2"], acai: ["AA2 S AA0 IY1"], bruschetta: ["B R UW0 S K EH1 T AH0", "B R UW0 SH EH1 T AH0"], gif: ["G IH1 F", "JH IH1 F"], gnocchi: ["N Y OW1 K IY0"], charcuterie: ["SH AA0 R K UW2 T ER0 IY1"], gyro: ["Y IH1 R OW0", "JH AY1 R OW0"],
  croissant: ["K R AH0 S AA1 N T"], pho: ["F AH1"], segue: ["S EH1 G W EY2"], niche: ["N IY1 SH", "N IH1 CH"], worcestershire: ["W UH1 S T ER0 SH ER0"], sriracha: ["S IH0 R AA1 CH AH0"], hummus: ["HH AH1 M AH0 S"], ratatouille: ["R AE2 T AH0 T UW1 IY0"],
  "hors d'oeuvre": ["AO2 R D ER1 V"], paella: ["P AA0 EY1 AH0"], tzatziki: ["T S AA0 T S IY1 K IY0"], edamame: ["EH2 D AH0 M AA1 M EY0"], cache: ["K AE1 SH"], gouda: ["G UW1 D AH0"], mauve: ["M OW1 V"], macaron: ["M AE2 K ER0 AO1 N"], macaroon: ["M AE2 K ER0 UW1 N"],
  jalapeno: ["HH AA2 L AH0 P EY1 N Y OW0"], habanero: ["HH AA2 B AH0 N EH1 R OW0"], chipotle: ["CH IH0 P OW1 T L EY0"], turmeric: ["T ER1 M ER0 IH0 K"], almond: ["AA1 M AH0 N D"], chocolate: ["CH AO1 K L AH0 T", "CH AO1 K AH0 L AH0 T"], vegetable: ["V EH1 JH T AH0 B AH0 L", "V EH1 JH AH0 T AH0 B AH0 L"],
  comfortable: ["K AH1 M F T ER0 B AH0 L", "K AH1 M F ER0 T AH0 B AH0 L"], temperature: ["T EH1 M P R AH0 CH ER0", "T EH1 M P ER0 AH0 CH ER0"], mischievous: ["M IH1 S CH AH0 V AH0 S"], anemone: ["AH0 N EH1 M AH0 N IY0"], archipelago: ["AA2 R K AH0 P EH1 L AH0 G OW2"], boatswain: ["B OW1 S AH0 N"],
  onomatopoeia: ["AA2 N AH0 M AA2 T AH0 P IY1 AH0"], synecdoche: ["S IH0 N EH1 K D AH0 K IY0"], vinaigrette: ["V IH2 N AH0 G R EH1 T"], victual: ["V IH1 T AH0 L"], ennui: ["AA0 N W IY1"], entrepreneur: ["AA2 N T R AH0 P R AH0 N ER1"], pseudonym: ["S UW1 D AH0 N IH2 M"], quay: ["K IY1"], coyote: ["K AY0 OW1 T IY0", "K AY1 OW0 T"],
  tilapia: ["T AH0 L AA1 P IY0 AH0"], umami: ["UW0 M AA1 M IY0"], omelette: ["AA1 M L AH0 T"], omelet: ["AA1 M L AH0 T"], matcha: ["M AA1 CH AH0"], sashimi: ["S AA0 SH IY1 M IY0"], kombucha: ["K AH0 M B UW1 CH AH0"], foie: ["F W AA1"], fiancee: ["F IY2 AA0 N S EY1"], fiance: ["F IY2 AA0 N S EY1"], behemoth: ["B AH0 HH IY1 M AH0 TH"], lapis: ["L AE1 P AH0 S"],
  caramel: ["K EH1 R AH0 M AH0 L", "K AA1 R M AH0 L"], poem: ["P OW1 AH0 M"], real: ["R IY1 L"], cumin: ["K Y UW1 M AH0 N", "K AH1 M AH0 N"], endive: ["EH1 N D AY2 V", "AA1 N D IY2 V"], schedule: ["S K EH1 JH UW0 L"], english: ["IH1 NG G L IH0 SH"], solder: ["S AA1 D ER0"], read: ["R IY1 D", "R EH1 D"], lead: ["L IY1 D", "L EH1 D"], live: ["L IH1 V", "L AY1 V"], wind: ["W IH1 N D", "W AY1 N D"], wound: ["W UW1 N D", "W AW1 N D"], tear: ["T IH1 R", "T EH1 R"], close: ["K L OW1 Z", "K L OW1 S"], bass: ["B EY1 S", "B AE1 S"], bow: ["B OW1", "B AW1"], use: ["Y UW1 Z", "Y UW1 S"],
};
const RUDE = new Set(["vulgar", "offensive", "can be insulting"]);
const BLOCK = new Set("rape raped rapist molest sex sexy sexual anal anus penis vagina porn whore slut slutty hooker nude nudity orgasm heroin cocaine suicide kill killer fart crap damn hell".split(" "));

const files = new Map(), load = async name => { if (!files.has(name)) { const file = new URL(`${name}.bin`, words); files.set(name, existsSync(file) ? JSON.parse(gunzipSync(readFileSync(file))) : null); } return files.get(name); };
const book = createBook({ load, keep: 1000 }), sounds = new Map(Object.entries(OWN));
for (const line of source.toString("utf8").split("\n")) {
  const [, word, sound] = /^([^\s(]+)(?:\(\d+\))? ([A-Z0-2 ]+?)\s*(?:#.*)?$/.exec(line) ?? []; if (!word || Object.hasOwn(OWN, word) || !/^[a-z][a-z'-]*$/.test(word)) continue;
  const had = sounds.get(word) ?? []; if (!had.includes(sound)) had.push(sound); sounds.set(word, had);
}
const rows = [];
for (const [word, says] of sounds) {
  const small = SMALL.indexOf(word), found = await book.find(word); if (small < 0 && !found && !Object.hasOwn(OWN, word)) continue;
  const own = found?.parts.filter(part => part.w === found.word) ?? [], senses = own.flatMap(part => part.s), name = small < 0 && found && found.word !== found.word.toLowerCase();
  const hidden = name || small < 0 && !found || word.length < 2 || !/[aeiouy]/.test(word) || /['-]/.test(word) || BLOCK.has(word) || BLOCK.has(found?.word) || senses.some(sense => sense.l?.some(mark => RUDE.has(mark)));
  rows.push({ word, says: says.slice(0, 3), hidden, rank: small >= 0 ? 1e6 - small : senses.length * (found?.form ? 0.25 : 1) });
}
rows.sort((a, b) => b.rank - a.rank || a.word.length - b.word.length || (a.word < b.word ? -1 : 1));
const packed = gzipSync(rows.map(row => `${row.hidden ? "~" : ""}${row.word}|${row.says.join("|")}`).join("\n"), { level: 9 });
packed[9] = 255; // the byte that names the system it was made on
mkdirSync(target, { recursive: true }); writeFileSync(new URL("sounds.bin", target), packed); writeFileSync(new URL("LICENSE.txt", target), readFileSync(join(from, "LICENSE")));
console.log(`${rows.length} words, ${(packed.length / 1e3).toFixed(0)} KB, ${rows.filter(row => row.hidden).length} never a rhyme`);
