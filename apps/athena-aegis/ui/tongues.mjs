/** The languages a sentence can name, by name and by country, and how a sentence about them is made plain. Read by say-in.mjs and tongue-real.mjs. Pure. */
export const KNOWN = { es: ["Spanish", "spanish|espanol|castilian|mexican"], fr: ["French", "french|francais"], de: ["German", "german|deutsch"], it: ["Italian", "italian|italiano"], pt: ["Portuguese", "brazilian portuguese|portuguese|brazilian|portugues"], nl: ["Dutch", "dutch|flemish"], ja: ["Japanese", "japanese"], zh: ["Chinese", "mandarin chinese|mandarin|chinese"], ko: ["Korean", "korean"], ru: ["Russian", "russian"], ar: ["Arabic", "arabic"], hi: ["Hindi", "hindi"] };
/** Her model knows something of these; the app holds no phrases of them. */
export const OTHERS = "Polish|Tagalog|Filipino|Greek|Turkish|Ukrainian|Swedish|Norwegian|Danish|Finnish|Hungarian|Czech|Slovak|Romanian|Bulgarian|Croatian|Serbian|Hebrew|Persian|Farsi|Urdu|Bengali|Punjabi|Tamil|Telugu|Vietnamese|Thai|Indonesian|Malay|Swahili|Latin|Irish|Welsh|Scottish Gaelic|Gaelic|Icelandic|Hawaiian|Catalan|Cantonese|Zulu|Afrikaans|Esperanto|Navajo|Cherokee|Haitian Creole|Somali|Amharic|Yoruba|Albanian|Armenian|Georgian|Lithuanian|Latvian|Estonian|Slovenian|Nepali|Khmer|Lao|Burmese|Mongolian|Maori|Samoan|Basque|Yiddish".split("|");
const ALL = [...Object.values(KNOWN).map(each => each[1]), ...OTHERS.map(name => name.toLowerCase())].join("|");
export const NAMES = `(${ALL})`;
/** The same without a group of its own. */
export const ANY = `(?:${ALL})`;
/** "How do Germans say it". */
const PEOPLE = { germans: "german", austrians: "german", italians: "italian", spaniards: "spanish", mexicans: "spanish", brazilians: "portuguese", russians: "russian", koreans: "korean", poles: "polish", greeks: "greek", turks: "turkish", swedes: "swedish", ukrainians: "ukrainian", "the dutch": "dutch", "the french": "french" };
export const FOLK = `(${Object.keys(PEOPLE).join("|")})`, spokenBy = folk => PEOPLE[folk] ?? "";
/** {code, name}: `code` is "" for a language the app holds no phrases of. */
export function tongue(said) {
  const code = Object.keys(KNOWN).find(each => new RegExp(`^(?:${KNOWN[each][1]})$`).test(said));
  return code ? { code, name: KNOWN[code][0] } : { code: "", name: OTHERS.find(name => name.toLowerCase() === said) };
}
export const plain = text => String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[‘’`´]/g, "'").replace(/["“”«»„¿¡]/g, "").replace(/\s+/g, " ").replace(/[\s?!.,;:。！？؟।…]+$/u, "").trim();
export const key = text => plain(text).replace(/['-]/g, "").replace(/[,!?.？！，、]/g, " ").replace(/\s+/g, " ").trim();

// Where people go, and what is spoken there first. Left out: "turkey" and "jordan" are also a meal and a name, and "naples" is a town in Florida.
const LANDS = {
  spanish: "spain|mexico|argentina|colombia|peru|chile|cuba|puerto rico|the dominican republic|dominican republic|costa rica|guatemala|ecuador|venezuela|honduras|el salvador|nicaragua|bolivia|uruguay|paraguay|madrid|barcelona|cancun|mexico city|tijuana|cabo|puerto vallarta",
  french: "france|paris", german: "germany|austria|berlin|munich|vienna", italian: "italy|rome|milan|venice|florence|sicily|tuscany", portuguese: "portugal|brazil|lisbon|rio|sao paulo", dutch: "the netherlands|netherlands|holland|amsterdam",
  japanese: "japan|tokyo|kyoto|osaka", chinese: "china|beijing|shanghai|taiwan", korean: "korea|south korea|seoul", russian: "russia|moscow", arabic: "egypt|cairo|morocco|saudi arabia|qatar|dubai", hindi: "india|delhi|new delhi|mumbai",
  polish: "poland|warsaw|krakow", greek: "greece|athens|crete|santorini", turkish: "istanbul", vietnamese: "vietnam|hanoi", thai: "thailand|bangkok|phuket", swedish: "sweden|stockholm", norwegian: "norway|oslo", danish: "denmark|copenhagen", finnish: "finland|helsinki", hungarian: "hungary|budapest", czech: "prague|the czech republic|czech republic", croatian: "croatia", indonesian: "indonesia|bali", ukrainian: "ukraine|kyiv", icelandic: "iceland", hebrew: "israel|tel aviv", romanian: "romania",
};
export const COUNTRY = `(${Object.values(LANDS).join("|")})`;
/** "mexico" is Spanish. */
export const spokenIn = land => Object.keys(LANDS).find(name => LANDS[name].split("|").includes(land)) ?? "";
