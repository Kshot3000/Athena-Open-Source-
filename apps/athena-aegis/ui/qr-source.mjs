/**
 * QR-CODE-1: what goes into a QR code, and when one is asked for. Pure words,
 * no DOM. A wifi password that was said in the chat is read here once and never
 * written down: hideSecret() is what the chat keeps.
 */
import { MOST_BYTES } from "./qr-code.mjs";

export const KINDS = Object.freeze(["wifi", "link", "phone", "contact", "text"]);
const bytes = text => new TextEncoder().encode(text).length;
const guard = text => text.replace(/[\\;,:"]/g, "\\$&"), card = text => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
const need = {}, problem = text => ({ problem: text });
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

/** "555 123 4567" as a phone dials it, or "". */
export const dialled = text => { const whole = String(text ?? "").trim(), inner = /\s*(?:,|;)?\s*(?:ext\.?|extension|x|durchwahl)\s*:?\s*(\d{1,6})$/i.exec(whole); if (inner) { const main = dialled(whole.slice(0, inner.index)); return main && `${main},${inner[1]}`; } /* a comma waits, then dials the rest */ const said = whole; if (!/^\+?[\d\s().*#/-]+$/.test(said)) return ""; const number = said.replace(/[^\d*#+]/g, ""); return number.replace(/\D/g, "").length >= 3 && number.length <= 24 ? number : ""; };
/** A web address with its https://, or "". */
export function address(text) {
  const said = String(text ?? "").trim(); if (!said || /\s/.test(said)) return "";
  try { const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(said) ? said : `https://${said}`); return /^https?:$/.test(url.protocol) && !url.username && !url.password && /^(?:[^.]+\.)+[^.]{2,}$|^\d+(?:\.\d+){3}$/.test(url.hostname) ? url.href.replace(/^(https?:\/\/[^/]+)\/$/, "$1") : ""; } catch { return ""; }
}

/**
 * What the code will say. {payload, does, name}, {problem} when what was typed
 * can't work, or an empty object while something is missing.
 * @param fields only the ones of this kind are read
 */
export function qrContent(kind, fields = {}) {
  const at = name => String(fields[name] ?? "").trim(); let made = need;
  if (kind === "wifi") {
    // A space at the end of a password can be real, so a password is not trimmed.
    const name = at("name"), password = String(fields.password ?? "");
    if (!name) return need;
    if (bytes(name) > 32) return problem("A network name has at most 32 letters.");
    if (!fields.open && !password) return need;
    if (!fields.open && (password.length < 8 || bytes(password) > 63 && !/^[\da-f]{64}$/i.test(password))) return problem("A wifi password has 8 to 63 letters or numbers.");
    made = { payload: `WIFI:T:${fields.open ? "nopass" : "WPA"};S:${guard(name)};${fields.open ? "" : `P:${guard(password)};`}${fields.hidden ? "H:true;" : ""};`, does: "Joins the wifi network {}", name };
  } else if (kind === "link") {
    if (!at("link")) return need;
    const link = address(at("link")); if (!link) return problem("That is not a web address yet. One looks like example.com.");
    made = { payload: link, does: "Opens {}", name: link.replace(/^https?:\/\//, "") };
  } else if (kind === "phone") {
    if (!at("phone")) return need;
    const number = dialled(at("phone")); if (!number) return problem("That is not a phone number yet.");
    made = { payload: `tel:${number}`, does: "Calls {}", name: at("phone") };
  } else if (kind === "contact") {
    const full = at("full"), number = at("phone") && dialled(at("phone")), email = at("email"), words = full.split(/\s+/);
    if (!full || !at("phone") && !email) return need;
    if (at("phone") && !number) return problem("That is not a phone number yet.");
    if (email && !EMAIL.test(email)) return problem("That is not an email address yet.");
    const last = words.length > 1 ? words.pop() : "";
    made = { payload: ["BEGIN:VCARD", "VERSION:3.0", `N:${card(last)};${card(words.join(" "))}`, `FN:${card(full)}`, ...(number ? [`TEL:${number}`] : []), ...(email ? [`EMAIL:${card(email)}`] : []), "END:VCARD"].join("\n"), does: "Saves {} as a contact", name: full };
  } else if (kind === "text") {
    if (!at("text")) return need;
    made = { payload: at("text"), does: "Shows your text", name: "" };
  }
  return made.payload && bytes(made.payload) > MOST_BYTES ? problem("That is too long for one code. Make it shorter, or put it on a page and use its link.") : made;
}

// ── When it is asked for ─────────────────────────────────────
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |help me |let's |let me |how (?:do|can) i |please )+/i;
const QR = "(?:qr|q r|q\\.r\\.)[- ]?codes?", KIND = "(?:(?:new|simple|quick|little|small|big|printable|guest|wi-?fi|scannable|free) )*";
const VERB = "(?:make|create|generate|build|draw|design|produce|give|print|show|do|set up|i need|i want|i'd like|can i have|can i get|i would like|we need|get)(?: (?:me|us|my guests))?(?: up)?";
const JOIN = "(?: ?[:,]| for| of| to| with| that| which| so| linking| pointing| saying| containing)";
const ASKED = new RegExp(`^(?:${VERB} )?(?:(?:a|an|the|my|our|some|one|another) )?(${KIND})${QR}(?:(${JOIN}) ?(.+))?$`, "is");
const TURN = new RegExp(`^(?:turn|make|convert|change|put) (.+?) (?:in)?to (?:a |an )?(${KIND})${QR}$`, "is");
const PAGE = new RegExp(`^(?:open|show(?: me)?|go to|pull up)(?: the| your| my)? (?:${QR}|qr)(?: (?:page|tool|maker|screen))?$|^/qr$`, "i");
const SHARE = /^(?:share (?:my|our|the) wi-?fi(?: (?:password|network))?(?: with (?:my |our |the |some )?(?:guests?|friends?|visitors?|family|someone|people|neighbou?rs?))?|let (?:my |our |the )?(?:guests?|friends?|visitors?|family|people|someone) (?:join|on|onto|use|connect to|get on) (?:my|our|the) wi-?fi)$/i;
// The five other languages of the app: "haz un código QR para mi wifi".
const TONGUES = [
  /^(?:crea|créame|creame|haz|hazme|genera|génerame|quiero|necesito|dame|hacer|crear)(?: un| el)? c[oó]digo qr(?: (?:para|de|con|que) (.+))?$/is,
  /^(?:crée|cree|créer|fais|fais-moi|faire|génère|genere|donne-moi|je veux|il me faut|j'ai besoin d')(?:-moi)?(?: ?un| le)? (?:code qr|qr code)(?: (?:pour|de|avec|qui) (.+))?$/is,
  /^(?:mach|mache|erstelle?|erzeuge?|generiere?|zeig|gib|ich brauche|ich möchte|ich will)(?: mir)?(?: bitte)?(?: einen| den)? qr[- ]?code(?: (?:für|mit|zu|von) (.+))?$/is,
  /^(?:crea|creami|fai|fammi|genera|generami|voglio|vorrei|mi serve|dammi)(?: un| il)? (?:codice qr|qr code)(?: (?:per|con|di|che) (.+))?$/is,
  /^(?:crie|cria|faça|faz|faça-me|gere|gera|quero|preciso de|me dê)(?: um| o)? (?:c[oó]digo qr|qr code)(?: (?:para|com|de|do|da|que) (.+))?$/is,
];
/** A second thing in the same breath, or a job for a programmer, is for her model. */
const MORE = /[ ,](?:and|then) (?:then |also |please )?(?:add|remind|tell|write|send|email|explain|play|open|put|set|show me|search|translate|how|what)\b|^(?:python|javascript|java|html|excel|code|a script)\b/i;
const WIFI = /\b(?:wi-?fi|wlan|wireless|(?:home |guest )?network|internet|réseau|rete|rede|red)\b/i;
const LINK = /(?:https?:\/\/[^\s"”]+|(?<![@\w.])(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s"”]*)?)/i, NUMBER = /\+?\d[\d ().-]{5,}\d/;
const CONTACT = /\b(?:contact|business card|vcard|visitenkarte|contacto|contatto|contato)\b/i, TEL = /\b(?:phone|telephone|mobile|cell|number|téléfono|telefono|téléphone|telefon|handynummer|telefone)\b/i;
const SAYS = /^(?:that |which )?(?:says?|reads?|saying|containing|the (?:words?|text|message)|(?:this |the )?(?:text|message|words?|note)(?: that says| saying)?)\s*:?\s+(.+)$/is;
const quoted = text => /^["“'](.+)["”']$/s.exec(text)?.[1] ?? "";
const bare = text => quoted(text) || text;
const SECRET = /\b(?:password|passcode|passphrase|pass ?word|wi-?fi key|contraseña|clave|mot de passe|passwort|kennwort|senha)(?:\s+(?:is|are|es|est|ist|è|é)\b|\s*[:=])?\s+["“]?(.+?)["”]?\s*$/i;
const OPEN = /\b(?:no|without(?: a| any)?) (?:password|passcode)\b/i;
const NAMED = /\b(?:named|called|name is|network is(?: (?:called|named))?|ssid(?: is)?|llamad[ao]|appelé|namens|chiamat[ao]|chamad[ao]|(?:wi-?fi|network|wlan)(?= ["“]))\s*:?\s*["“]?(.+?)["”]?(?=\s*(?:,|\band\b|\bwith\b|\by\b|\bet\b|\bund\b|\be\b|\bcon\b|\bavec\b|\bmit\b|\bcom\b)\s.*\b(?:pass|contraseña|clave|mot de|kennwort|senha)|\s*,?\s*(?:password|passcode)\b|\s*$)/i;

/** The wifi password in a sentence, or "". "The password" alone, or "without a password", is none. */
function secretIn(text) {
  if (OPEN.test(text)) return "";
  const said = SECRET.exec(String(text ?? "").replace(/[.?]\s*$/, ""))?.[1] ?? "";
  return !said || /^(?:for|to|of|on|in|so|with|please|too|and|is|as well)\b/i.test(said) ? "" : said;
}
/** The sentence as the chat keeps it: dots in place of a wifi password. */
export function hideSecret(text) {
  const whole = String(text ?? ""), said = secretIn(whole), at = said ? whole.lastIndexOf(said) : -1;
  return at < 0 ? whole : `${whole.slice(0, at)}••••••${whole.slice(at + said.length)}`;
}

export function readRest(rest, wifi) {
  const said = rest.trim(), says = SAYS.exec(said)?.[1];
  if (says) return { kind: "text", fields: { text: bare(says) } };
  if (quoted(said) && !wifi) { const link = address(quoted(said)); return link ? { kind: "link", fields: { link: quoted(said) } } : { kind: "text", fields: { text: quoted(said) } }; }
  const link = LINK.exec(said)?.[0].replace(/[),.!?]+$/, "") ?? "";
  if (wifi || !link && WIFI.test(said)) {
    const password = secretIn(said), open = OPEN.test(said);
    // A name in quotes is that name, whatever words are in it.
    const before = password ? said.slice(0, said.lastIndexOf(password)) : said, name = /["“]([^"”]+)["”]/.exec(before)?.[1].trim() ?? NAMED.exec(said)?.[1]?.trim() ?? /\b(?:network|wi-?fi) (?:is )?((?!(?:name|and|with|at|in|for|so|to|guest|password|is)\b)\S+(?: \S+){0,3}?),? (?:and |with )?(?:the )?(?:password|passcode)\b/i.exec(said)?.[1]?.trim() ?? "";
    return { kind: "wifi", fields: { ...(name && { name: /["“]/.test(before) ? name : name.replace(/[,;]+$/, "") }), ...(password && { password }), ...(open && { open }) } };
  }
  const email = /[^\s@<>"“]+@[^\s@<>]+\.[a-z]{2,}/i.exec(said)?.[0];
  if (link && !email) return { kind: "link", fields: { link } };
  const number = NUMBER.exec(said)?.[0] ?? "";
  if (CONTACT.test(said) || email) return { kind: "contact", fields: { ...(number && { phone: number }), ...(email && { email }) } };
  if (number && (TEL.test(said) || number === said || /\bcalls?\b/i.test(said))) return { kind: "phone", fields: { phone: number } };
  if (TEL.test(said)) return { kind: "phone", fields: {} };
  if (/^(?:(?:some|my|a|this|plain) )*(?:text|note|message|words)$/i.test(said)) return { kind: "text", fields: {} };
  // "My menu", "my Instagram": those have an address, which only the owner knows.
  return { kind: "link", fields: {} };
}
/**
 * "Make a QR code for my wifi", "turn example.com into a QR code". Whole
 * sentences only: what a QR code is, or how to scan one, is for her model.
 * @returns {{kind: string, fields: object} | null}
 */
export function parseQrRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 1500 || !/\bqr\b|\bq\.? ?r\.? ?code|wi-?fi/i.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/(?:[,\s]+(?:please|thanks|thank you|athena))?[.?\s]*$/i, "").replace(/(codes?)!+$/i, "$1").replace(/^qr\b/i, "QR");
  if (PAGE.test(text)) return { kind: "", fields: {} };
  const plain = text.replace(WISH, "");
  if (SHARE.test(plain)) return /^how\b/i.test(text) && !/guest|friend|visitor|people|someone/i.test(plain) ? null : { kind: "wifi", fields: {} };
  const hit = ASKED.exec(plain) ?? ASKED.exec(text), turned = hit ? null : TURN.exec(plain);
  const [wifi, joint, rest] = hit ? [/wi-?fi|guest/i.test(hit[1]), hit[2] ?? "", hit[3] ?? ""] : turned ? [false, "", turned[1]] : [false, "", null];
  if (rest !== null) {
    // "How do I make a QR code" with nothing named is a question about them, and so is one that asks.
    if (MORE.test(` ${rest}`) || MORE.test(rest)) return null;
    if (!rest) return { kind: wifi ? "wifi" : "", fields: {} };
    return readRest(/that|which/i.test(joint) && /^(?:says?|reads?)\b/i.test(rest) ? `that ${rest}` : /saying|containing/i.test(joint) ? `saying ${rest}` : rest, wifi);
  }
  for (const each of TONGUES) { const said = each.exec(text); if (said) return said[1] ? readRest(said[1], false) : { kind: "", fields: {} }; }
  return null;
}

/** What she says. Whole sentences without the owner's words, so each has its translation. */
export function qrAnswer({ kind, fields }) {
  const made = kind && qrContent(kind, fields);
  if (made?.payload) return kind === "wifi" ? fields.open ? "Here is the code for your wifi. Guests point their phone's camera at it and can join." : "Here is the code for your wifi. Guests point their phone's camera at it and can join. I left the password out of this chat."
    : "Here is your code. Point a phone's camera at it to try it, then save or print it.";
  if (kind === "wifi") return fields.password ? "Here is the page. Check the name of your network and the password there. I left the password out of this chat."
    : "Here is the page. Type the name of your network and its password, and the code is there at once. Both stay on this device, and I don't keep them.";
  if (kind === "link") return "Here is the page. Paste the web address the code should open.";
  if (kind === "phone") return "Here is the page. Type the phone number the code should call.";
  if (kind === "contact") return "Here is the page. Fill in the name and a number or an email address, and one scan saves the contact.";
  if (kind === "text") return "Here is the page. Write the words the code should show.";
  return "Here is the page for QR codes. Choose what yours should do: join your wifi, open a link, call you, save a contact or show a text.";
}
