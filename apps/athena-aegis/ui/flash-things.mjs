/**
 * DECK-3D-1: what a set of flash cards is about, as a picture on the back of
 * its top card (release/abilities/deck.py). Read with the page, not at start.
 */
import { foodThing, thingFor } from "./planned-things.mjs";

const TONGUES = "spanish|french|italian|portuguese|german|dutch|japanese|chinese|mandarin|korean|russian|arabic|hindi|english|latin|hebrew|turkish|polish|swedish|norwegian|danish|finnish|ukrainian|vietnamese|thai|vocab\\w*|languages?|verbs?|phrases?|grammar|idioms?|words|spanisch\\w*|franzosisch\\w*|italienisch\\w*|portugiesisch\\w*|deutsch\\w*|niederlandisch\\w*|japanisch\\w*|chinesisch\\w*|koreanisch\\w*|russisch\\w*|arabisch\\w*|englisch\\w*|vokabeln?|sprachen?|verben|satze|espanol\\w*|frances\\w*|italian[oa]s?|portugues\\w*|aleman\\w*|japones\\w*|chino|coreano|ruso|ingles\\w*|vocabulario|idiomas?|verbos?|frases?|espagnol\\w*|francais\\w*|allemand\\w*|anglais\\w*|japonais\\w*|chinois|vocabulaire|langues?|verbes?|spagnol\\w*|tedesc\\w*|inglese|vocaboli|lingue|parole|alemao|palavras";
// The first line that fits wins, and a language comes last: "German animals" are about animals.
const KINDS = [
  ["toys/cat", "animals?|zoo|tiere?|animal(?:es|i|aux)|animais|mammals?|pets?"], ["toys/apple", "fruits?|obst|frutas?|frutta"],
  ["deck/times", "times[- ]?tables?|multiplication\\w*|division|math\\w*|algebra|arithmetic|geometry|calculus|fractions?|equations?|statistics|einmaleins|mathe\\w*|matematicas?|matematica|tablas?|tabelline|tabuada"],
  ["deck/capitol", "us state \\w+|us states?|states? and capitals?|state capitals?|abbreviations|government|politics|civics|constitution|citizenship|naturalization|congress|amendments?|politik|regierung|politica|gobierno|politique|governo"],
  ["deck/hat", "(?:us )?presidents?|civil war|lincoln|american history|us history|prasidenten|presidentes|presidents|presidenti"],
  ["deck/globe", "capitals?(?: (?:of|cities).*)?|countries|country|geography|continents?|flags?|world|oceans?|rivers?|hauptstadte?|lander|erdkunde|geographie|capitales|paises|geografia|capitali|paesi|capitais"],
  ["deck/saturn", "planets?|solar system|space|astronomy|stars?|moons?|universe|galax\\w+|giant planets|planeten|weltall|sterne|planetas?|espacio|astronom\\w*|planetes?|espace|pianeti|spazio"],
  ["deck/flask", "chemi\\w*|elements?|periodic table|molecules?|acids?|reactions?|science|physics|lab\\w*|elemente|physik|quimica|elementos|fisica|chimi\\w*|physique|ciencias?|sciences?"],
  ["deck/bone", "bones?|skeleton|anatomy|muscles?|joints?|body|organs?|knochen|skelett|anatomie|muskeln|huesos|anatomia|corps|ossa|ossos|musculos"],
  ["deck/key", "morse.*|nato alphabet|phonetic alphabet|radio|aviation|codes?|signals?|funkalphabet"],
  ["deck/omega", "greek.*|griechisch\\w*|griego|grec|greco|grego"],
  ["deck/roman", "roman numerals?|romische zahlen|numeros romanos|chiffres romains|numeri romani"],
  ["deck/temple", "rom(?:e|an).*|ancient.*|histor\\w*|mytholog\\w*|philosoph\\w*|architecture|antike|geschichte|dates|wars?|world war.*|egypt|medieval|renaissance|storia|arquitectura"],
  ["deck/dna", "biolog\\w*|genetics?|dna|cells?|evolution|medicine|medical.*|nursing|diseases?|immun\\w*|genetik|zellen|celulas?|cellules?|medizin|medicina|medecine"],
  ["deck/peak", "mountains?|geolog\\w*|volcano\\w*|rocks?|minerals?|landforms?|berge|vulkane|montanas|montagnes?|montagne|montanhas|weather|climate"],
  ["deck/gavel", "law|legal.*|contracts?|torts?|bar exam|rights|recht|jura|gesetze?|derecho|leyes|droit|diritto|direito"],
  ["deck/mind", "psycholog\\w*|brain|memory|neuro\\w*|mind|sociolog\\w*|psicolog\\w*|gehirn|cerebro|cerveau|cervello"],
  ["deck/palette", "art|arts|colou?rs?|paint\\w*|artists?|design|kunst|farben|colores|arte|pintores|couleurs|peintres|colori|cores"],
  ["toys/leaf", "plants?|trees?|botan\\w*|leaves|leaf|pflanzen|baume|plantas|arboles|plantes|arbres|piante|alberi|arvores"], ["toys/bird", "birds?|vogel|pajaros|aves|oiseaux|uccelli|passaros"],
  ["music/piano", "music\\w*|notes|chords?|scales?|composers?|instruments?|musik\\w*|noten|musica|acordes|musique|accords|accordi"],
  ["toys/laptop", "computers?|programming|coding|python|javascript|java|html|css|sql|networks?|software|shortcuts?|algorithms?|excel|informatik|programacion|informatique|informatica"],
  ["deck/talk", TONGUES],
];
let made = null; const plain = words => String(words ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").toLowerCase().slice(0, 200);

/** Always a picture: an open book when the name says nothing else. */
export function deckThing(name) {
  made ??= KINDS.map(([thing, words]) => [thing, new RegExp(`(?<![\\p{L}\\d])(?:${words})(?![\\p{L}\\d])`, "u")]); const text = plain(name);
  const found = made.find(([, form]) => form.test(text))?.[0]; return found ? `./assets/${found}.webp` : foodThing(text, false) || thingFor(text) || "./assets/deck/book.webp";
}
/** Every picture it may name, for the test. */
export const deckThings = () => KINDS.map(([thing]) => thing);
