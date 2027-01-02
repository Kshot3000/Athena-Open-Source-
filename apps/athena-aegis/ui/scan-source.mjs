/**
 * SCAN-PAPER-1: when somebody wants to scan a paper, and what she says. Pure
 * words, no DOM. Whole sentences only, and a paper must be named: a code, a PC
 * and a text in a photo are scanned elsewhere.
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |(?:how (?:do|can|would) i|is there a way to) |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|with (?:my|the) (?:camera|phone|webcam)|(?:on|using) my (?:phone|camera|pc|computer)))*[.?!\s]*$/i;
const ANY = "(?:(?:a|an|the|my|our|this|that|these|those|some|both|all|two|three|four|five|several|few|couple|of|new|old|paper|signed|printed|school|tax|medical|insurance|bank|birth|marriage|rent|rental|doctor'?s) )*";
const PAPER = "(?:papers?|paperwork|documents?|docs?|letters?|receipts?|forms?|pages?|bills?|invoices?|contracts?|leases?|certificates?|notes?|handouts?|worksheets?|homework|permission slips?|statements?|drawings?|recipes?|sheets?(?: of paper)?|pieces? of paper)", THING = `${ANY}${PAPER}(?: and ${ANY}${PAPER})?`;
const INTO = "(?: (?:in(?:to)?|to|as)(?: (?:a|an|one|my|the))?(?: (?:single|new))? (?:pdfs?|files?|computer|pc|phone)(?: files?)?)?";
const ASKS = [
  `scan(?: in)? ${THING}(?: in)?${INTO}`, `(?:make|take|get|do) (?:a|some) (?:clean |good |pdf )?scans?(?: (?:of|from) ${THING})?${INTO}`,
  `(?:turn|make|convert) ${ANY}(?:papers?|paperwork|receipts?|letters?|paper (?:documents?|forms?|pages?|bills?)|pieces? of paper) (?:in)?to (?:a |one |some )?(?:pdfs?|files?)(?: files?)?`,
  `(?:straighten|flatten|clean up|crop|deskew) ${ANY}(?:photos?|pictures?|scans?) of ${THING}`,
  "scan (?:something|something in|a few things|to pdf|papers? with (?:the|my) camera)", "(?:document|paper|page|receipt|pdf|letter) scann(?:er|ing)(?: tool)?",
  "(?:open|start|use|show(?: me)?|go to|pull up) (?:the |your |my )?(?:(?:document|paper|page|receipt|pdf) )?scanner", "(?:open|show(?: me)?|go to|pull up) (?:the )?scan papers", "scan papers",
].map(words => new RegExp(`^${words}$`, "i"));
// With a photo in the chat, "scan this" is about that one.
const HERE = [/^(?:scan|straighten|flatten|deskew) (?:it|this|that|(?:this|that|the|my) (?:photo|picture|image))(?: out)?(?: (?:in)?to (?:a )?pdf)?$/i, /^(?:make|turn) (?:it|this|that|(?:this|that|the) (?:photo|picture|image)) (?:in)?to a (?:clean )?scan$/i];
// The five other languages of the app, in their short forms.
const TONGUES = [
  /^(?:escanea|escanear|escanéame|digitaliza|digitalizar|quiero escanear) (?:(?:un|una|unos|unas|el|la|los|las|mi|mis|este|esta|estos|estas) )?(?:documentos?|cartas?|recibos?|facturas?|formularios?|papel(?:es)?|hojas?|páginas?|contratos?)$/i,
  /^(?:scanne|scanner|scannez|numérise|numériser|je veux scanner) (?:(?:un|une|des|le|la|les|mon|ma|mes|ce|cet|cette|ces) )?(?:documents?|lettres?|reçus?|factures?|formulaires?|papiers?|feuilles?|pages?|contrats?|courriers?)$/i,
  /^(?:scanne?|ich möchte|ich will)(?: (?:ein|eine|einen|das|die|den|mein|meine|meinen|dieses|diese|diesen))? (?:dokumente?|briefe?|quittung(?:en)?|rechnung(?:en)?|formulare?|papiere?|seiten?|verträge?|vertrag|blatt|kassenbons?)(?: (?:ein|einscannen|scannen))?$/i, /^(?:dokumente?|briefe?|rechnung(?:en)?|papiere?|quittung(?:en)?) (?:ein)?scannen$/i,
  /^(?:scansiona|scansionare|scannerizza|scannerizzare|voglio scansionare) (?:(?:un|una|dei|delle|il|lo|la|i|le|questo|questa|questi|queste|un') ?)?(?:mi[oa] )?(?:document[oi]|letter[ae]|ricevut[ae]|fattur[ae]|modul[oi]|fogli[oa]?|pagin[ae]|contratt[oi]|scontrin[oi])$/i,
  /^(?:digitalize|digitalizar|escaneie|escanear|quero digitalizar|quero escanear) (?:(?:um|uma|uns|umas|o|a|os|as|meu|minha|meus|minhas|este|esta|estes|estas|esse|essa) )?(?:documentos?|cartas?|recibos?|faturas?|formulários?|papel|papéis|folhas?|páginas?|contratos?)$/i,
];

/** @param photo whether a photo is attached to the chat  @returns {{scan: true, here: boolean} | null} */
export function parseScanRequest(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 160) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  if (photo && HERE.some(form => form.test(plain))) return { scan: true, here: true };
  if (!ASKS.some(form => form.test(plain)) && !TONGUES.some(form => form.test(text))) return null;
  // "Scan this letter" beside a photo is that photo; "scan a letter" is one still on the table.
  return { scan: true, here: photo && /\b(?:this|that|photo|picture)\b/i.test(plain) };
}
/** What she says. `here` is true when the photo in the chat is on the page already. */
export const scanAnswer = here => here
  ? "Your photo is on the scanner. I look for the edges of the page, straighten it and clean the paper."
  : "Here is the scanner. Photograph each page or choose photos of them. I find the edges, straighten each page and clean the paper, and you save it all as one PDF. It stays on this device.";
