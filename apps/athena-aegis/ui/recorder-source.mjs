/**
 * VOICE-NOTES-1: what a recording is and when one is asked for. A recording is
 * never cut for real: `cuts` are the parts that are passed over, in seconds, so
 * they can be brought back. No DOM, no microphone.
 */
import { RegExp } from "./kept-pattern.mjs";
export const RECORDINGS_KEY = "athena.recordings.v1";
export const LIMITS = Object.freeze({ recordings: 200, name: 80, first: 90, minutes: 60, cuts: 500, file: 40 * 1024 * 1024 });
/** Heights kept for each second of sound. */
export const PEAKS = 20;

const second = value => Number.isFinite(value) && value >= 0 ? Math.min(value, 864e2) : null;
const words = (value, most) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, most) : "";
/** Cuts in order, inside the sound, each once. */
export function tidyCuts(cuts, seconds) {
  const got = (Array.isArray(cuts) ? cuts : []).map(cut => [second(cut?.[0]), second(cut?.[1])]).filter(([a, b]) => a !== null && b !== null).map(([a, b]) => [Math.min(a, seconds), Math.min(b, seconds)]).filter(([a, b]) => b - a > .02).sort((x, y) => x[0] - y[0]), out = [];
  for (const [a, b] of got) { const last = out.at(-1); if (last && a <= last[1] + .02) last[1] = Math.max(last[1], b); else out.push([a, b]); }
  return out.slice(0, LIMITS.cuts);
}
/** The parts of `from`..`to` that are still heard. */
export function kept(cuts, from, to) {
  const out = []; let at = from;
  for (const [a, b] of cuts) { if (b <= at) continue; if (a >= to) break; if (a > at) out.push([at, a]); at = Math.max(at, b); }
  if (at < to) out.push([at, to]); return out;
}
export const lengthOf = (cuts, from, to) => kept(cuts, from, to).reduce((sum, [a, b]) => sum + b - a, 0);
/** Where playing goes on: past the cut that holds this moment, or the moment itself. */
export const past = (cuts, at) => cuts.find(([a, b]) => at >= a - .01 && at < b - .01)?.[1] ?? at;
/** 75 is "1:15", 3700 is "1:01:40". */
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds + 1e-6)), two = n => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}

/** What is stored, without what cannot be read. Newest first. */
export function readRecordings(raw) {
  let value; try { value = JSON.parse(raw ?? "null"); } catch { value = null; }
  const seen = new Set();
  return (Array.isArray(value?.recordings) ? value.recordings : []).filter(one => typeof one?.id === "string" && /^[a-z\d]{1,24}$/.test(one.id) && Number.isFinite(one.at) && !seen.has(one.id) && seen.add(one.id)).slice(0, LIMITS.recordings)
    .map(one => { const seconds = second(one.seconds) ?? 0; return { id: one.id, name: words(one.name, LIMITS.name), first: words(one.first, LIMITS.first), at: one.at, seconds, cuts: tidyCuts(one.cuts, seconds), ...(one.clean === true ? { clean: true } : {}) }; });
}
/** Its own name, else how it begins. Empty when nothing was said either: the page then says when it was made. */
export function titleOf({ name, first }) {
  if (name) return name; const all = first.split(" ").filter(Boolean), some = all.slice(0, 7).join(" ").replace(/[\s,;:.\-–]+$/, "");
  return some && all.length > 7 ? `${some}…` : some;
}
/** A file name both Windows and Android take. */
export const fileNameOf = (title, ending) => `${title.replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[.\s]+|[.…\s]+$/g, "").slice(0, 70).trim() || "Recording"}.${ending}`;
/** The words as somebody would paste them: a line for each stretch. */
export const wordsOf = lines => lines.map(line => line.text).filter(Boolean).join("\n");

// ── When it is asked for ──────────────────────────────────────
const NOTE = "(?:(?:quick|short|new|little) )?(?:(?:voice|audio|sound|spoken) ?(?:notes?|memos?|messages?|recordings?|clips?)|recordings?(?: of (?:my voice|myself|me))?)";
const NAMED = "(?: (?:called|named|titled) (?<name>.{1,80}?))?";
const START = new RegExp(`^(?:(?:record|make|take|start|begin|create|do|leave|capture) (?:a |an |another |my |the |me a )?${NOTE}|(?:(?:start|begin) )?record(?:ing)? (?:my voice|myself|me|my own voice|what i(?: a|')m saying|what i say|this for me|audio|sound)|(?:start|begin)(?: the)? (?:recording|voice recorder)|i (?:want|need|would like|'d like) to (?:record|make|leave|take) (?:a |an |another )?(?:${NOTE}|my voice|myself|something|audio))${NAMED}$`);
const LAST = new RegExp(`^(?:play|open|replay|listen to|hear|let me hear)(?: back)?(?: me)? (?:my |the )?(?:last|latest|newest|most recent) ${NOTE}$`);
const LIST = new RegExp(`^(?:(?:open|show|show me|see|find|go to|list|where are|play|listen to|hear|bring up|pull up) )?(?:all )?(?:of )?(?:my |the |your )?(?:(?:saved|old) )?(?:(?:voice|audio|sound) ?(?:notes|memos|recordings)|recordings)$|^(?:(?:open|show me|show|bring up|pull up|go to|i need|start) )?(?:the |a |your |my )?(?:voice|audio|sound) ?recorder$`);
const FILE = /^(?:transcribe|write down|write out|turn into text|convert to text|tell me what is said in|what does it say in) (?:an? |this |the |my |that )?(?:(?:whatsapp|telegram|signal) )?(?:(?:voice|audio|sound) ?(?:files?|messages?|notes?|memos?|recordings?|clips?)|mp3|m4a|wav)(?: (?:file|for me|to text|into text|i (?:got|have)|from (?:whatsapp|telegram|signal)))*$|^(?:turn|convert|change|make) (?:an? |this |the |my |that )?(?:(?:whatsapp|telegram) )?(?:(?:voice|audio|sound) ?(?:files?|messages?|notes?|memos?|recordings?)|mp3|m4a|wav)(?: file)? (?:in)?to (?:text|words|writing)$/;
// CLEAN-SOUND-1: the noise in one of them, or in a file somebody sent.
const SOUND = "(?:recordings?|(?:(?:whatsapp|telegram|signal) )?(?:voice|audio|sound) ?(?:notes?|memos?|messages?|recordings?|files?|clips?)|audio|mp3|m4a|wav)(?: file)?", OWN = `(?:(?:my|the|this|that|a|an|some) )?(?:(?:last|latest|newest|most recent|noisy|new) )?${SOUND}`;
const NOISE = "(?:(?:the|all|any|some|that) )*(?:(?:background|wind|traffic|fan|street|static|annoying) )*(?:noises?|static|hiss(?:ing)?|hum(?:ming)?|wind)";
const NOISY = new RegExp(`^(?:(?:remove|take|get|cut|clean|filter|clear|reduce|lower|cancel|delete|eliminate)(?: out)? ${NOISE}(?: out)? (?:from|in|of|on) ${OWN}|get rid of ${NOISE} (?:from|in|of|on) ${OWN}|remove (?:the )?background noise|(?:clean|clear)(?: up)? (?:the (?:sound|audio) (?:of|in|on) )?${OWN}(?: up)?|(?:denoise|de-noise|enhance) ${OWN}|make ${OWN} (?:sound )?(?:clear|clearer|cleaner|less noisy|easier to (?:hear|understand))|${OWN} (?:is|has) (?:too |very |so |really )*(?:noisy|much (?:background )?noise)|(?:there is|there's) (?:too much|so much|a lot of) ${NOISE} (?:in|on) ${OWN}|(?:background )?noise (?:removal|reduction|remover)(?: (?:for|in|on|from) ${OWN})?)$`);
/** Somebody else's sound is a file. One's own is the newest recording. */
const SENT = /(?<!\p{L})(?:files?|messages?|clips?|mp3|m4a|wav|whatsapp|telegram|signal|audio|mensaje|sprachnachricht|audiodatei|messaggio|mensagem|áudio)(?!\p{L}| (?:notes?|memos?|recordings?))/u;
const ELSEWHERE = [
  [/^(?:graba|grabar|haz|hacer|toma|quiero grabar) (?:una? )?(?:nota|grabación|mensaje|memo) de voz$|^graba(?:r)? mi voz$/u, /^(?:(?:abre|abrir|muestra|muéstrame) )?(?:la |mis )?(?:grabadora(?: de voz)?|notas de voz|grabaciones)$/u,
   /^(?:(?:quita|quitar|elimina|eliminar|reduce|reducir) (?:el )?ruido(?: de fondo)? (?:de(?:l)?|en) (?:(?:la|mi|una|un|esta|este|el) )?|limpiar? (?:la|mi|esta|este|el) )(?:última? )?(?:grabación|nota de voz|audio|mensaje de voz)$/u],
  [/^(?:enregistrer?|fais|faire|je veux enregistrer) (?:une? )?(?:note vocale|mémo vocal|message vocal|enregistrement)$|^enregistrer? ma voix$/u, /^(?:(?:ouvre|ouvrir|montre|montre-moi) )?(?:le |l'|mes )?(?:enregistreur(?: vocal)?|dictaphone|notes vocales|enregistrements)$/u,
   /^(?:(?:enlève|enlever|supprime|supprimer|retire|retirer|réduis|réduire) (?:le |les )?bruits?(?: de fond)? (?:de|du|dans|sur) (?:l'|(?:la|le|mon|ma|un|une|cet|cette|ce) )?|nettoie[r]? (?:l'|(?:la|le|mon|ma|cet|cette|ce) ))(?:dernière? )?(?:enregistrement|note vocale|mémo vocal|message vocal|audio)$/u],
  [/^(?:nimm|mach|mache|starte|ich (?:will|möchte)) (?:bitte )?(?:eine )?(?:sprachnotiz|sprachaufnahme|sprachnachricht|tonaufnahme|aufnahme)(?: auf| aufnehmen| machen)?$|^nimm (?:meine stimme|mich) auf$/u, /^(?:(?:öffne|zeig|zeige)(?: mir)? )?(?:den |das |die |meine )?(?:sprachrekorder|diktiergerät|sprachnotizen|sprachaufnahmen|aufnahmen)$/u,
   /^(?:(?:entferne|entfern|nimm|reduziere|filtere|mach|mache) (?:das |die |den )?(?:rauschen|hintergrundrauschen|hintergrundgeräusche|störgeräusche|geräusche|lärm) (?:aus|in|von) |(?:bereinige|entrausche) )(?:(?:der|die|meiner|meine|einer|eine|dieser|diese|dem|das|meinem) )?(?:letzten? )?(?:aufnahme|sprachnotiz|sprachaufnahme|sprachnachricht|audiodatei|audio)(?: heraus| raus| weg)?$/u],
  [/^(?:registra|registrare|fai|voglio registrare) (?:una? )?(?:nota vocale|memo vocale|messaggio vocale|registrazione)$|^registra la mia voce$/u, /^(?:(?:apri|mostra|mostrami) )?(?:il |le mie |le )?(?:registratore(?: vocale)?|note vocali|registrazioni)$/u,
   /^(?:(?:togli|togliere|rimuovi|elimina|riduci) (?:il )?rumore(?: di fondo)? (?:dalla|della|nella|dal|dall'|da una|da un|da questa|da questo) ?|(?:pulisci|ripulisci) (?:la|il|l'|questa|questo) ?)(?:mia |mio )?(?:ultima |ultimo )?(?:registrazione|nota vocale|memo vocale|messaggio vocale|audio)$/u],
  [/^(?:grav[ae]r?|faz|faça|quero gravar) (?:uma? )?(?:nota de voz|mensagem de voz|memo de voz|gravação)$|^grav[ae] (?:a )?minha voz$/u, /^(?:(?:abr[ae]|mostr[ae]) )?(?:o |as minhas |minhas |as )?(?:gravador(?: de voz)?|notas de voz|gravações)$/u,
   /^(?:(?:tir[ae]r?|remov[ae]r?|elimin[ae]r?|reduz(?:ir)?) (?:o )?(?:ruído|barulho)(?: de fundo)? (?:da|do|na|no|de uma|de um|desta|dessa|deste|desse) |limp[ae]r? (?:a|o|esta|essa|este|esse) )(?:minha |meu )?(?:última |último )?(?:gravação|nota de voz|memo de voz|mensagem de voz|áudio)$/u],
];
/** @returns {{ do: "record", name?: string } | { do: "open" | "last" | "file" | "clean" | "cleanFile" } | null} */
export function parseRecorderRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160 || /\n/.test(raw)) return null;
  const plain = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?(?:help me )?/i, "").replace(/,? (?:please|for me|now|right now|por favor|bitte|s'il te plaît|per favore)$/iu, ""), text = plain.toLowerCase();
  if (text === "/record") return { do: "open" };
  if (LAST.test(text)) return { do: "last" }; if (LIST.test(text)) return { do: "open" }; if (FILE.test(text)) return { do: "file" };
  if (NOISY.test(text) || ELSEWHERE.some(([, , noisy]) => noisy.test(text))) return { do: SENT.test(text) ? "cleanFile" : "clean" };
  const start = START.exec(text); if (start) { const said = start.groups.name, name = said ? plain.slice(plain.length - said.length).replace(/^["“']|["”']$/g, "").trim() : ""; return name ? { do: "record", name: name.slice(0, LIMITS.name) } : { do: "record" }; }
  for (const [record, look] of ELSEWHERE) { if (record.test(text)) return { do: "record" }; if (look.test(text)) return { do: "open" }; }
  return null;
}
/** @param any whether there is a recording at all */
export const recorderAnswer = (wish, any = true) => ({ clean: any ? "Here is your last recording. I'm taking the noise out of it, and the original stays." : "There is no recording yet. Press Open a sound file and pick one. I take the noise out, on this device.", cleanFile: "Press Open a sound file and pick it. I take the noise out, on this device.", record: "I'm recording. Press Done when you have said it all.", last: "Here is your last recording.", file: "Press Open a sound file and pick it. I write down what is said, on this device.", open: "Here are your recordings. Press Record to make a new one." })[wish.do];

/** Six 50 ms windows. The scale is dB relative to a full digital sample.
 * A full-scale peak warns of possible overload, not proof of distortion. */
export function peakLevel(bars) {
  let top = 0;
  for (const value of bars) top = Math.max(top, value);
  const peak = top / 255;
  const db = peak ? Math.max(-60, Math.round(20 * Math.log10(peak))) : null;
  return { peak, text: db === null ? "−∞ dB" : db + " dB", full: top === 255 };
}
