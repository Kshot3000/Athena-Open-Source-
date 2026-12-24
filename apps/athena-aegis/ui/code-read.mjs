/**
 * READ-CODE-1: what a QR code or a barcode holds, in plain words, and when one
 * is to be read. Pure words, no DOM. A code can come from a stranger, so what
 * it holds is only ever shown: nothing here opens, saves or follows it.
 */
const LONGEST = 600;
// Letters that turn the direction of a line, or can't be seen, can make an address look like another.
const UNSEEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;
export const clean = text => String(text ?? "").replace(/\r\n?/g, "\n").replace(UNSEEN, "").trim();
const short = text => text.length > LONGEST ? `${text.slice(0, LONGEST - 1)}…` : text;

/** Services that hide the real address behind a short one. */
const SHORT = new Set("bit.ly tinyurl.com t.co goo.gl is.gd ow.ly buff.ly rebrand.ly cutt.ly t.ly shorturl.at rb.gy s.id qrco.de qr.io me-qr.com qr1.be tiny.cc bl.ink lnkd.in v.gd u.to".split(" "));
function link(text) {
  const said = /^(?:url(?:to)?:)?\s*((?:https?:\/\/|www\.)\S+|(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}(?:\/\S*)?)$/i.exec(text)?.[1]; if (!said) return null;
  let url; try { url = new URL(/^https?:\/\//i.test(said) ? said : `https://${said}`); } catch { return null; }
  const site = url.hostname.replace(/^www\./, "").replace(/\.$/, ""), hidden = !!(url.username || url.password);
  const warn = hidden ? "The first part of this address is only there to mislead. It leads to the site named here, so I don't open it."
    : /(?:^|\.)xn--/.test(site) ? "This address uses letters that can look like others. Make sure it is the site you mean."
    : /^\[|^\d+(?:\.\d+){3}$/.test(site) ? "This address is only a number, without a name. Open it only if you know it."
    : SHORT.has(site) ? "This is a short link. Where it really leads shows only after it is opened."
    : url.protocol === "http:" ? "This page is not encrypted. Don't type a password or a card number there." : "";
  return { kind: "link", main: site, lines: [["Whole address", url.href]], copy: url.href, open: hidden ? "" : url.href, warn };
}

/** "S:Blue\;House;P:x;" as its fields; a backslash keeps the next letter as it is. */
function fields(text) {
  const found = {}; let name = "", value = "", inName = true;
  const keep = () => { if (name && !inName) (found[name.trim().toUpperCase()] ??= []).push(value); name = value = ""; inName = true; };
  for (let i = 0; i < text.length; i++) {
    const kept = text[i] === "\\" && i + 1 < text.length, letter = kept ? text[++i] : text[i];
    if (!kept && letter === ";") keep(); else if (!kept && letter === ":" && inName) inName = false; else if (inName) name += letter; else value += letter;
  }
  keep(); return found;
}
function wifi(text) {
  const { S: [name = ""] = [], P: [password = ""] = [], T: [lock = ""] = [] } = fields(text.slice(5)); if (!name) return null;
  const open = !password || /^nopass$/i.test(lock);
  return { kind: "wifi", main: name, lines: open ? [] : [["Password", password]], copy: open ? name : password, copies: open ? "Copy" : "Copy password",
    warn: open ? "This network has no password, so others on it may see what you send." : /^wep$/i.test(lock) ? "This network uses an old lock that is easy to break." : "" };
}

const unfold = text => text.replace(/\n[ \t]/g, "").split("\n");
const bare = text => text.replace(/\\n/gi, ", ").replace(/\\(.)/g, "$1").replace(/;+/g, " ").replace(/\s+/g, " ").trim();
/** The lines of a contact card or an event: [name without its options, value]. */
const entries = text => unfold(text).map(line => /^(?:[\w-]+\.)?([\w-]+)(?:;[^:]*)?:(.*)$/.exec(line)).filter(Boolean).map(([, name, value]) => [name.toUpperCase(), value]);
const CARD = { TEL: "Phone number", EMAIL: "Email address", ORG: "Company", TITLE: "Job title", ADR: "Address", URL: "Web address", NOTE: "Note" };
function contact(text) {
  const all = /^mecard:/i.test(text) ? Object.entries(fields(text.slice(7))).flatMap(([name, values]) => values.map(value => [name, value])) : entries(text);
  const said = name => bare(all.find(([each]) => each === name)?.[1] ?? "");
  const turned = said("N") && bare((all.find(([each]) => each === "N")[1]).split(/[;,]/).slice(0, 2).reverse().join(" "));
  const lines = all.filter(([name, value]) => CARD[name] && bare(value)).map(([name, value]) => [CARD[name], bare(value).replace(/^tel:/i, "")]), main = said("FN") || turned || said("ORG") || lines[0]?.[1];
  return main ? { kind: "contact", main, lines, copy: [main, ...lines.map(([, value]) => value)].join("\n") } : null;
}
/** "20270314T183000Z" as a day and an hour here. */
function moment(value, locale) {
  const hit = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?$/.exec(value.trim()); if (!hit) return "";
  const [year, month, day, hour = 0, minute = 0] = hit.slice(1, 6).map(part => Number(part ?? 0)), when = hit[7] ? new Date(Date.UTC(year, month - 1, day, hour, minute)) : new Date(year, month - 1, day, hour, minute);
  return Number.isNaN(when.getTime()) ? "" : new Intl.DateTimeFormat(locale, { dateStyle: "full", ...(hit[4] && { timeStyle: "short" }) }).format(when);
}
function event(text, locale) {
  const inside = entries(/BEGIN:VEVENT\n([\s\S]*?)(?:\nEND:VEVENT|$)/i.exec(text)?.[1] ?? ""), said = name => inside.find(([each]) => each === name)?.[1] ?? "";
  const lines = [["Starts", moment(said("DTSTART"), locale)], ["Ends", moment(said("DTEND"), locale)], ["Place", bare(said("LOCATION"))], ["Note", bare(said("DESCRIPTION"))]].filter(([, value]) => value), main = bare(said("SUMMARY")) || lines[0]?.[1];
  return main ? { kind: "event", main, lines, copy: [main, ...lines.map(([, value]) => value)].join("\n") } : null;
}
const query = text => { try { return new URLSearchParams(text); } catch { return new URLSearchParams(); } };
const plain = text => { try { return decodeURIComponent(text); } catch { return text; } };
const some = lines => lines.filter(([, value]) => value);

/** What the numbers in brackets of a shop or medicine code stand for. Dates are YYMMDD. */
const PARTS = { "00": "Parcel number", "01": "Product number", 10: "Batch", 11: "Made on", 15: "Best before", 17: "Use by", 21: "Serial number" };
function day(value, locale) {
  const hit = /^(\d\d)(\d\d)(\d\d)$/.exec(value); if (!hit) return value;
  const [year, month, date] = hit.slice(1).map(Number); if (month < 1 || month > 12 || date > 31) return value;
  // Day 00 is the whole month.
  return new Intl.DateTimeFormat(locale, date ? { dateStyle: "long" } : { month: "long", year: "numeric" }).format(new Date(2000 + year, month - 1, date || 1));
}
function packed(text, locale) {
  const parts = [...text.matchAll(/\((\d{2,4})\)([^(]*)/g)].map(([, id, value]) => [id, value.trim()]), lines = parts.filter(([id, value]) => PARTS[id] && value).map(([id, value]) => [PARTS[id], ["11", "15", "17"].includes(id) ? day(value, locale) : value]);
  if (!lines.length) return null;
  const at = Math.max(0, lines.findIndex(([name]) => name === "Product number")), number = lines[at][1];
  return { kind: "product", main: number, lines: lines.filter((_, each) => each !== at), copy: number, ...(lines[at][0] === "Product number" && { look: number.replace(/^0+(?=\d{12,13}$)/, "") }) };
}

/**
 * What a code holds.
 * @param code {text, symbology, packed} from code-worker.mjs
 * @returns {{kind: string, main: string, lines: [string, string][], copy: string, copies?: string, open?: string, look?: string, warn?: string}}
 *   `open` is an address the owner may open, `look` a number to look up
 */
export function meaning({ text: raw, symbology = "QRCode", packed: gs1 = false }, locale = "en-US") {
  const text = clean(raw), rest = text.slice(text.indexOf(":") + 1); let made = null;
  if (gs1) made = packed(text, locale);
  else if (symbology === "EANUPC") {
    const number = text.length === 13 && text[0] === "0" ? text.slice(1) : text;
    made = /^97[89]/.test(number) && !/^9790/.test(number) && number.length === 13 ? { kind: "book", main: number, lines: [], copy: number, look: `ISBN ${number}` } : { kind: "product", main: number, lines: [], copy: number, look: number };
  } else if (/^wifi:/i.test(text)) made = wifi(text);
  else if (/^(?:begin:vcard|mecard:)/i.test(text)) made = contact(text);
  else if (/^begin:v(?:event|calendar)/i.test(text)) made = event(text, locale);
  else if (/^tel:/i.test(text)) made = { kind: "phone", main: plain(rest), lines: [], copy: plain(rest) };
  else if (/^(?:sms|smsto|mms|mmsto):/i.test(text)) { const [, to = "", body = ""] = /^([^:?]*)(?::([\s\S]*)|\?.*)?$/.exec(rest) ?? [], words = body || query(rest.split("?")[1] ?? "").get("body") || ""; made = { kind: "message", main: plain(to), lines: some([["Message", words]]), copy: plain(to), warn: "Some numbers cost money for each message. Write only to a number you know." }; }
  else if (/^mailto:/i.test(text)) { const [to, more = ""] = rest.split("?"), said = query(more); made = { kind: "email", main: plain(to), lines: some([["Subject", said.get("subject")], ["Message", said.get("body")]]), copy: plain(to) }; }
  else if (/^matmsg:/i.test(text)) { const { TO: [to = ""] = [], SUB: [subject] = [], BODY: [body] = [] } = fields(rest); made = { kind: "email", main: to, lines: some([["Subject", subject], ["Message", body]]), copy: to }; }
  else if (/^geo:/i.test(text)) { const at = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(rest); made = at && { kind: "place", main: `${at[1]}, ${at[2]}`, lines: [], copy: `${at[1]}, ${at[2]}` }; }
  // Whoever has the secret can sign in as the owner, so it is neither shown nor copied.
  else if (/^otpauth(?:-migration)?:/i.test(text)) made = { kind: "secret", main: plain(/^otpauth:\/\/\w+\/([^?]*)/i.exec(text)?.[1] ?? "").replace(/:/, ": ") || "Authenticator", lines: [], copy: "", warn: "Whoever has this code can make your sign-in numbers. Scan it with your sign-in app and show it to nobody." };
  else if (/^BCD\n/.test(text)) { const at = text.split("\n"); made = { kind: "money", main: at[5] || at[6] || "", lines: some([["Account", at[6]], ["Amount", at[7]?.replace(/^([A-Z]{3})(.+)$/, "$2 $1")], ["Message", at[10] || at[9]]]), copy: at[6] ?? "" }; }
  else if (/^(?:bitcoin|ethereum|litecoin|dogecoin|bitcoincash|solana|monero|cardano):/i.test(text)) { const [to, more = ""] = rest.split("?"); made = { kind: "money", main: to, lines: some([["Currency", text.slice(0, text.indexOf(":")).replace(/^./, letter => letter.toUpperCase())], ["Amount", query(more).get("amount")]]), copy: to }; }
  else if (/^upi:\/\/pay\?/i.test(text)) { const said = query(text.slice(text.indexOf("?") + 1)); made = { kind: "money", main: said.get("pn") || said.get("pa") || "", lines: some([["Account", said.get("pa")], ["Amount", said.get("am") && `${said.get("am")} ${said.get("cu") || "INR"}`]]), copy: said.get("pa") ?? "" }; }
  else made = link(text);
  if (made?.kind === "money") made.warn = "This asks you for money. Check who gets it before you pay.";
  made = made?.main ? made : { kind: "text", main: text, lines: [], copy: text };
  return { open: "", look: "", warn: "", copies: "Copy", ...made, main: short(clean(made.main)), lines: made.lines.map(([name, value]) => [name, short(clean(value))]) };
}
/** The heading over what was found. */
export const NAMES = Object.freeze({ link: "Web address", wifi: "Wifi network", contact: "Contact", event: "Event", phone: "Phone number", message: "Text message", email: "Email", place: "Place on the map", secret: "Sign-in code", money: "Payment", book: "Book number", product: "Product number", text: "Text" });

// ── When it is asked for ─────────────────────────────────────
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |help me (?:to )?|let's |let me |how (?:do|can|would) i |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|now))*[.?!\s]*$/i;
const CODE = "(?:(?:qr|q r|q\\.r\\.)[- ]?codes?|qr|bar[- ]?codes?)", ONE = "(?:(?:a|an|the|this|that|these|my|some|one) )?";
const SEEN = "(?: (?:(?:on|in|from|of) (?:my |the |this |that |a )?(?:computer |pc )?(?<seen>screen|display|monitor|window|photo|picture|pic|image|screenshot|camera|webcam)|(?:with|using) (?:my |the |your )?(?:phone's )?(?<by>camera|webcam)))?(?: (?:here|to me))?";
const ASKS = [
  `(?:scan|read|decode|check|identify|look at) ${ONE}${CODE}${SEEN}`,
  `what (?:does|do|is|are) (?:the|this|that|these|my) ${CODE}${SEEN}(?: (?:say|mean|do|hold|contain|for|open|link to|lead to|go to|point to|about))?`,
  `what(?:'s| is) (?:in|on|inside|behind) (?:the|this|that) ${CODE}${SEEN}`, `tell me what (?:the|this|that) ${CODE}${SEEN} (?:says|means|does|is|holds|opens)`,
  `where (?:does|will|would) (?:the|this|that) ${CODE}${SEEN} (?:go|lead|take me|link)(?: to)?`, `is (?:the|this|that) ${CODE}${SEEN} (?:safe|ok|okay|real|dangerous|a scam|legit)(?: to (?:scan|open|use))?`,
  `(?:(?:open|start|show|show me|use|launch|pull up) )?(?:the |your |a )?${CODE} (?:scanner|reader|scanning)`,
].map(form => new RegExp(`^${form}$`, "i"));
// The five other languages of the app, in their short forms.
const TONGUES = [
  /^(?:escanea|escanear|lee|leer) (?:el|un|este|mi) c[oó]digo (?:qr|de barras)$/i, /^qu[eé] dice (?:el|este) c[oó]digo (?:qr|de barras)$/i,
  /^(?:scanne|scanner|scannez|lis|lire|lisez) (?:le|un|ce) (?:code qr|qr code|code-barres)$/i, /^que dit (?:le|ce) (?:code qr|qr code|code-barres)$/i,
  /^(?:scanne|scan|lies|lese) (?:den|einen|diesen) (?:qr[- ]?code|barcode|strichcode)$/i, /^(?:den |einen |diesen )?(?:qr[- ]?code|barcode|strichcode) (?:scannen|lesen)$/i, /^was (?:sagt|steht in|ist) (?:der|dieser|diesem) (?:qr[- ]?code|barcode|strichcode)$/i,
  /^(?:scansiona|scansionare|leggi|leggere) (?:il|un|questo) (?:codice qr|qr code|codice a barre)$/i, /^cosa dice (?:il|questo) (?:codice qr|qr code|codice a barre)$/i,
  /^(?:escaneie|escanear|leia|ler) (?:o|um|este|esse) (?:c[oó]digo qr|qr code|c[oó]digo de barras)$/i, /^o que diz (?:o|este|esse) (?:c[oó]digo qr|qr code|c[oó]digo de barras)$/i,
];
/**
 * "scan this QR code", "what does the barcode on my screen say". Whole
 * sentences only: "how do I scan one with my iPhone" is for her model.
 * @returns {{from: "" | "screen" | "camera"} | null}
 */
export function parseCodeRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160 || !/\bqr|bar[- ]?code|codes?[- ](?:qr|a barre|de barras|barres)|c[oó]d|strichcode/i.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), said = text.replace(WISH, "");
  for (const form of ASKS) { const hit = form.exec(said); if (hit) { const seen = (hit.groups?.seen ?? hit.groups?.by ?? "").toLowerCase(); return { from: /screen$|display|monitor|window/.test(seen) ? "screen" : /cam/.test(seen) ? "camera" : "" }; } }
  return TONGUES.some(form => form.test(text)) ? { from: "" } : null;
}

const FOUND = Object.freeze({
  link: "That code opens a web page. The page here shows where it leads, and nothing opens until you say so.", wifi: "That code is for joining a wifi network. Its name and password are on the page here, not in this chat.", contact: "That code holds a contact. It is on the page here.", event: "That code holds an event. The page here shows what and when.",
  phone: "That code calls a phone number. The number is on the page here.", message: "That code writes a text message. The page here shows to whom.", email: "That code writes an email. The page here shows to whom.", place: "That code holds a place on the map. It is on the page here.",
  secret: "That code sets up a sign-in app. Show it to nobody: whoever has it can make your sign-in numbers.", money: "That code asks you for money. The page here shows who gets it. Check that before you pay.", book: "That is the number of a book. It is on the page here, and I can look it up.", product: "That is the number of a product. It is on the page here, and I can look it up.", text: "That code holds a text. It is on the page here.",
});
/** What she says. Whole sentences without the owner's words, so each has its translation. */
export function codeAnswer(found) {
  if (!found) return "Here is the reader. Choose a photo of the code, or hold the code in front of the camera. I tell you what it holds before anything opens.";
  if (!found.length) return "I found no code in that picture. Try one where the whole code is in view, sharp and close.";
  return found.length > 1 ? "I found more than one code. The page here shows what each of them holds." : FOUND[found[0].kind];
}
