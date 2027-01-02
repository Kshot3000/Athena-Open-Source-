/**
 * TUNER-1: the instruments and their strings, and when tuning is asked for.
 * A string is a pitch, 69 is the A above middle C.
 */
import { RegExp } from "./kept-pattern.mjs";
const kind = (id, name, strings, more) => Object.freeze({ id, name, strings: strings && Object.freeze(strings), ...more });
export const TUNINGS = Object.freeze([
  kind("guitar", "Guitar", [40, 45, 50, 55, 59, 64]),
  // Two other ways to tune a guitar. They stand below it, not beside the instruments.
  kind("dropd", "Drop D", [38, 45, 50, 55, 59, 64], { of: "guitar" }),
  kind("half", "Half step down", [39, 44, 49, 54, 58, 63], { of: "guitar", flats: true }),
  kind("bass", "Bass", [28, 33, 38, 43]),
  kind("ukulele", "Ukulele", [67, 60, 64, 69]),
  kind("violin", "Violin", [55, 62, 69, 76]),
  kind("viola", "Viola", [48, 55, 62, 69]),
  kind("cello", "Cello", [36, 43, 50, 57]),
  kind("banjo", "Banjo", [67, 50, 55, 59, 62]),
  kind("mandolin", "Mandolin", [55, 62, 69, 76]),
  kind("any", "Any note", null),
]);
const SHARPS = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"], FLATS = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
export const letterOf = (pitch, flats = false) => (flats ? FLATS : SHARPS)[pitch % 12];
export const tuningById = id => TUNINGS.find(each => each.id === id) ?? TUNINGS[0];

const NAMED = [["bass", "(?:electric |acoustic )?bass(?: guitar)?"], ["ukulele", "uk[ue]lele|uke|ukelele"], ["guitar", "(?:(?:acoustic|electric|classical|steel|nylon)[- ])?guitar"], ["violin", "violin|fiddle"], ["viola", "viola"], ["cello", "(?:violon)?cello"], ["banjo", "banjo"], ["mandolin", "mandolin"]];
const TOOL = NAMED.map(([, words]) => words).join("|"), OWN = "(?:(?:the|my|a|an|your|our|his|her|this|(?:my|our) (?:son|daughter|kid|child|wife|husband|friend|brother|sister|mom|mum|dad)'?s) )?(?:old |new |little )?";
const HOW = "(?: (?:to|in|into) (?:standard(?: tuning)?|drop[- ]d(?: tuning)?|e ?flat(?: tuning)?|eb(?: tuning)?|(?:a )?half[- ](?:a )?step (?:down|lower)))?", DOWN = "(?: (?:(?:a )?half[- ](?:a )?step (?:down|lower)))?";
const SAID = [
  `(?:tune|retune|re-tune)(?: up)? ${OWN}(?:${TOOL})(?: strings?)?(?: up)?${HOW}${DOWN}`,
  `(?:help(?: me)?(?: to)?|let'?s|let us|i (?:need|want|have|would like) to|i'd like to|i wanna|time to|how (?:do|can|should) (?:i|you|we)|show me how to|teach me (?:how )?to|get) (?:tune|retune|re-tune) ${OWN}(?:${TOOL})${HOW}${DOWN}`,
  `(?:help(?: me)? with )?tuning ${OWN}(?:${TOOL})${HOW}`,
  `(?:is|are) ${OWN}(?:${TOOL}) (?:in|out of) tune`, `(?:check|see|tell me|listen)(?: and tell me)? (?:if|whether) ${OWN}(?:${TOOL}) is (?:in|out of) tune`,
  `${OWN}(?:${TOOL}) (?:is|sounds|seems)(?: (?:a (?:bit|little)|so|really|completely|all))? (?:out of tune|off[- ]key)`,
  `(?:(?:i need|give me|start|use|find me) (?:a |an |the |your |my )?)(?:(?:${TOOL})[- ])?tuner`, `(?:${TOOL})[- ]tuner`, `(?:instrument |chromatic )tuner`,
].map(form => new RegExp(`^(?:${form})$`));
const LOOK = new RegExp(`^(?:(?:open|show me|show|bring up|pull up|go to|take me to) )?(?:the |your |my |a )?(?:instrument |chromatic )?tuner$`);
const NOTE = /^(?:what|which) (?:note|pitch|tone|key) (?:is (?:this|that|it)|am i (?:playing|singing|humming|hitting|whistling)|(?:do|can) you hear|did i (?:just )?(?:play|sing|hum))(?: (?:now|right now))?$|^(?:tell me|name) (?:what|which|the) (?:note|pitch) (?:i am|i'm|this is|i) ?(?:playing|singing|humming|play|sing)?$/;
// The other languages say it with fewer words; the instrument is found in the sentence.
const ELSEWHERE = [
  /^(?:(?:ayúdame a|quiero|necesito) )?(?:afinar?|afina) (?:(?:mi|la|el|una?) )?(guitarra|bajo|ukelele|violín|viola|violonchelo|chelo|banjo|mandolina)$|^(?:(?:abre|abrir) (?:el )?)?afinador(?: de (guitarra|bajo|ukelele|violín|viola|violonchelo|chelo|banjo|mandolina))?$/u,
  /^(?:(?:aide-moi à|je veux|je voudrais) )?accorder? (?:(?:ma|mon|la|le|une?) )?(guitare|basse|ukulélé|violon|alto|violoncelle|banjo|mandoline)$|^(?:(?:ouvre|ouvrir) (?:l'))?accordeur(?: (?:de|pour) (guitare|basse|ukulélé|violon|alto|violoncelle|banjo|mandoline))?$/u,
  /^(?:(?:hilf mir,?|ich (?:will|möchte|muss)) )?(?:stimme? )?(?:(?:meine?n?|die|den|das|eine?n?) )?(gitarre|bass|ukulele|geige|violine|bratsche|cello|banjo|mandoline)(?: (?:zu )?stimmen)$|^stimme? (?:(?:meine?n?|die|den|das) )?(gitarre|bass|ukulele|geige|violine|bratsche|cello|banjo|mandoline)$|^(?:öffne (?:das )?)?(?:(gitarren)[- ]?)?stimmgerät$/u,
  /^(?:(?:aiutami ad?|voglio|vorrei|devo) )?accordare? (?:(?:la mia|il mio|la|il|una?) )?(chitarra|basso|ukulele|violino|viola|violoncello|banjo|mandolino)$|^accorda (?:(?:la mia|il mio|la|il) )?(chitarra|basso|ukulele|violino|viola|violoncello|banjo|mandolino)$|^(?:apri (?:l'))?accordatore(?: per (chitarra|basso|ukulele|violino|viola|violoncello))?$/u,
  /^(?:(?:me ajud[ae] a|quero|preciso) )?(?:afinar|afine|afina) (?:(?:o meu|a minha|meu|minha|o|a|uma?) )?(violão|guitarra|baixo|ukulele|violino|viola|violoncelo|banjo|bandolim)$|^(?:abr[ae] (?:o )?)?afinador(?: de (violão|guitarra|baixo|ukulele|violino|viola|violoncelo))?$/u,
];
const ABROAD = [["guitar", /^(?:guitarra|guitare|gitarren?|chitarra|violão)$/u], ["bass", /^(?:bajo|basse|bass|basso|baixo)$/u], ["ukulele", /^(?:ukelele|ukulélé|ukulele)$/u], ["violin", /^(?:violín|violon|geige|violine|violino)$/u], ["viola", /^(?:viola|alto|bratsche)$/u], ["cello", /cello$|celo$|celle$|chel[oe]$/u], ["banjo", /^banjo$/u], ["mandolin", /^(?:mandolin[aeo]|bandolim)$/u]];
/** @returns {{ tuning: string, look?: boolean } | null} `look` opens the page with the microphone off. */
export function parseTunerRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 90 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?/, "").replace(/,? (?:please|for me|with me|now|por favor|bitte|s'il te plaît|per favore)$/u, "");
  if (LOOK.test(text) || text === "/tuner") return { tuning: "guitar", look: true };
  if (NOTE.test(text)) return { tuning: "any" };
  if (SAID.some(form => form.test(text))) {
    const named = NAMED.find(([, words]) => new RegExp(`\\b(?:${words})\\b`).test(text))?.[0] ?? "any";
    return { tuning: named !== "guitar" ? named : /drop[- ]d/.test(text) ? "dropd" : /half[- ](?:a )?step|flat|\beb\b/.test(text) ? "half" : "guitar" };
  }
  const abroad = ELSEWHERE.map(form => form.exec(text)).find(Boolean); if (!abroad) return null;
  const word = abroad.slice(1).find(Boolean); return word ? { tuning: ABROAD.find(([, form]) => form.test(word))?.[0] ?? "guitar" } : { tuning: "guitar", look: true };
}
const LOWER = { dropd: "Drop D: only the thickest string changes, from E down to D. ", half: "Half a step down: every string a little lower, E♭ A♭ D♭ G♭ B♭ E♭. " };
export const tunerAnswer = ({ tuning, look }) => look ? "Here is the tuner. Pick your instrument and press Start listening."
  : LOWER[tuning] ? `${LOWER[tuning]}Play one string at a time, and I tell you which way to turn.`
  : tuning === "any" ? "Play or sing one note, and I name it. The sound is only measured on this device, never kept."
    : "Play one string at a time, and I tell you which way to turn. The sound is only measured on this device, never kept.";
/** What to do about a string, or about a note where there is nothing to turn. */
export const adviceFor = ({ cents, right }, near, any = false) => right ? "In tune"
  : any ? cents < 0 ? Math.abs(cents) <= near ? "A little low" : "Too low" : Math.abs(cents) <= near ? "A little high" : "Too high"
    : cents < 0 ? Math.abs(cents) <= near ? "Tighten a little" : "Tighten the string" : Math.abs(cents) <= near ? "Loosen a little" : "Loosen the string";
