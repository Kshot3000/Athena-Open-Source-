/**
 * STRONG-PASSWORD-1: when a new password is asked for, and what she says. The
 * password itself is on the page and never in her answer. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { LENGTHS } from "./password-make.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |help me (?:to )?|let's |let me |please )+/i;
const VERB = "(?:make|create|generate|give|suggest|pick|choose|invent|think of|come up with|think up|draw|get|find|show|do|i need|i want|i'd like|i would like|we need|can i have|can i get)(?: (?:me|us))?(?: up)?";
const COUNT = "\\d{1,3}|three|four|five|six|seven|eight|nine|ten|twelve|sixteen|twenty";
const KIND = `(?:(?:new|good|great|strong|stronger|secure|safe|safer|random|simple|easy|memorable|long|longer|short|really|very|super|unique|different|better|decent|solid|unguessable|uncrackable|easy to remember|easy-to-remember|numeric|wi-?fi|(?:${COUNT})[- ](?:characters?|letters?|digits?|numbers?|words?|chars?)(?:[- ]long)?),? )*`;
const NOUN = "(?:pass ?words?|pass ?phrases?|pass ?codes?|pins?(?: (?:codes?|numbers?))?)";
const REST = "(?:,? (?:for|with|without|of|that|which|using|made|from|at least|and|no|to|in|i can|only|longer|so|because|as|,)\\b.*)?";
const ASKED = new RegExp(`^(?:${VERB} )?(?:(?:a|an|another|some|one) )?(${KIND}${NOUN})(${REST})$`, "is");
const GOOD = new RegExp(`^what(?:'s| is| would be) (?:a|an) (${KIND}${NOUN})( (?:for|with|of) .+)$`, "is");
const PAGE = /^(?:(?:open|show(?: me)?|go to|pull up|start|use)(?: the| your| my| a)? )?(?:(?:strong |random |secure )?pass ?word (?:generator|maker|creator|tool|page)|strong passwords|pin (?:generator|maker))$|^\/password$/i;
// The five other languages of the app: "hazme una contraseña segura".
const ADJ = "(?:(?:nueva|segura|fuerte|buena|aleatoria|nouveau|bon|solide|sûr|fort|neues|sicheres|starkes|gutes|zufälliges|nuova|sicura|forte|buona|casuale|nova|segura|boa|aleatória) )*", TAIL = "(?: (?:segura|fuerte|nueva|aleatoria|solide|sûr|fort|aléatoire|sicura|forte|nuova|casuale|nova|aleatória))*(?: (?:para|pour|für|per|di|de|con|avec|mit|com) .+)?$";
const TONGUES = [
  `^(?:crea|créame|creame|haz|hazme|genera|génerame|quiero|necesito|dame|hacer|crear) una ${ADJ}contraseña${TAIL}`,
  `^(?:crée|cree|créer|fais|faire|génère|genere|donne|je veux|il me faut|propose)(?:-moi)? un ${ADJ}mot de passe${TAIL}`,
  `^(?:mach|mache|erstelle?|erzeuge?|generiere?|gib|ich brauche|ich möchte|ich will)(?: mir)?(?: bitte)? ein ${ADJ}(?:passwort|kennwort)${TAIL}`,
  `^(?:crea|creami|fai|fammi|genera|generami|voglio|vorrei|mi serve|dammi) una ${ADJ}password${TAIL}`,
  `^(?:crie|cria|faça|faz|gere|gera|quero|preciso de|me dê) uma ${ADJ}senha${TAIL}`,
].map(source => new RegExp(source, "is"));
/** A second thing in the same breath, a file to lock, a program to write or an account's own password: not this page. */
const OTHER = /\b(?:and|then) (?:then |also |please )?(?:add|remind|tell|write|send|email|explain|play|open|put|set|show me|search|translate|how|what|save|remember|log|sign|change)\b|\b(?:python|javascript|java|html|excel|script|function|regex|website|app that|generator|manager|reset|hint|protected|protection|policy)\b|\bpass ?words?,? (?:for|to|on|in) (?:this|that|the|my|a|an|it)?\s*(?:[\w-]+ )?(?:pdfs?|zip|document|file|folder|spreadsheet)\b|\bto (?:open|unlock|get into|log)\b|\b(?:poem|song|story|joke|game)\b/i;
const NUMBERS = { three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, sixteen: 16, twenty: 20 };
const WIFI = /\b(?:wi-?fi|wlan|router|(?:home |guest )network|réseau)\b/i;

function readWish(said) {
  const wish = {}, wifi = WIFI.test(said), at = new RegExp(`\\b(${COUNT})[- ](characters?|letters?|digits?|numbers?|words?|chars?|zeichen|buchstaben|caracteres|caractères|caratteri|wörter|wörtern|palabras|mots|parole|palavras|dígitos)\\b`, "i").exec(said);
  const count = at && (NUMBERS[at[1].toLowerCase()] ?? Number(at[1])), unit = at?.[2] ?? "";
  if (/\bpins?\b|\bnumeric\b|\b(?:only|just) (?:numbers|digits)\b|(?<!letters (?:and|or|&) )\b(?:numbers|digits) only\b|^(?:digits?|dígitos)$/i.test(said) || /^d[ií]git/i.test(unit)) wish.kind = "pin";
  else if (/^(?:words?|wörter|palabras|mots|parole|palavras)/i.test(unit) || /\bpass ?phrases?\b|\b(?:easy|simple|memorable)\b|\bcan (?:actually |easily )?(?:remember|type)\b|\b(?:of|with|from|using) (?:real |random |normal )?words\b/i.test(said)) wish.kind = "words";
  else if (count || /\bletters and (?:numbers|digits)\b|\bnumbers and letters\b|\brandom\b|\b(?:symbols?|signs?|special characters?|punctuation)\b/i.test(said)) wish.kind = "characters";
  if (count) wish.length = count;
  // "Six digits" beside a word that is no PIN: "a password with 2 numbers".
  if (wish.kind === "characters" && /^numbers?$/i.test(unit)) delete wish.length;
  const without = /\b(?:no|without(?: any)?|not?) (?:[\w ]{0,20}(?:and|or) )?(?:symbols?|signs?|special characters?|punctuation)\b|\b(?:only |just )?(?:letters and (?:numbers|digits)|numbers and letters)(?: only)?\b/i.test(said);
  if (wish.kind === "characters") wish.signs = !without;
  if (wifi) wish.wifi = true;
  return wish;
}
/**
 * "Make me a strong password", "a 16 character password without symbols",
 * "give me a 6 digit pin". Whole sentences only: what a good password is, or
 * one that was forgotten, is for the rest of the app.
 * @returns {{kind?: string, length?: number, signs?: boolean, wifi?: boolean} | null}
 */
export function parsePasswordRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 240 || !/pass|\bpins?\b|contraseña|mot de|kennwort|senha/i.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me))*[.?!\s]*$/i, "");
  if (PAGE.test(text)) return /\bpin\b/i.test(text) ? { kind: "pin" } : {};
  const plain = text.replace(WISH, "");
  for (const each of TONGUES) if (each.test(text)) return readWish(text);
  const hit = ASKED.exec(plain) ?? ASKED.exec(text) ?? GOOD.exec(text); if (!hit || OTHER.test(text)) return null;
  // "Password for netflix" alone asks for one that was saved, and "find a pin" on a map is none.
  const made = new RegExp(`^${VERB}\\b`, "i").test(plain) || GOOD.test(text), bare = /^(?:(?:a|an|another) )?(?:new|good|strong|secure|random|\d)/i.test(plain);
  if (!made && !bare) return null;
  if (/^(?:find|show|get)\b/i.test(plain) && !/\b(?:new|good|strong\w*|secure|random|safe|another)\b/i.test(plain)) return null;
  if (/\bpins?\b/i.test(hit[1]) && !/\bpin (?:codes?|numbers?)\b|\brandom\b|\bnew\b|\bdigits?\b|\bsecure\b|\bstrong\b|\bgood\b|\bsafe\b/i.test(plain) && !/^for (?:my|the|our|a) (?:new )?(?:phone|tablet|i?pad|laptop|computer|pc|card|bank|debit|credit|door|gate|garage|safe|locker|lock|alarm|suitcase|sim|account|app|tv|voicemail)\b/i.test(hit[2].trim()) && !/^(?:generate|create|make|suggest)(?: me)? (?:a )?pin$/i.test(plain)) return null;
  return readWish(text);
}

/** What she says. Whole sentences, so each has its translation; the password is not in them. */
export function passwordAnswer(wish) {
  const kind = wish.kind ?? "words", [least, most] = LENGTHS[kind], off = wish.length !== undefined && (wish.length < least || wish.length > most);
  const first = kind === "pin" ? "Here is a random PIN." : "Here is a strong password.";
  return `${first}${off ? " I kept its length within what makes sense." : ""} It is on the page and not in this chat. Copy it, and keep it in your password manager or on paper.`;
}
