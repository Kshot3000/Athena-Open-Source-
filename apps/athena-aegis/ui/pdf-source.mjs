/**
 * PDF-PAGES-1: when the PDF page is asked for, and what she says. Pure words,
 * no DOM. Whole sentences only: reading a PDF, finding one, or writing a new
 * one from an idea belongs to other screens and to her model.
 */
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |how (?:do|can|would) i |is there a way to |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|together|by hand|on my (?:phone|pc|computer)))*[.?!\s]*$/i;
const ANY = "(?:(?:a|an|one|the|my|our|this|that|these|those|some|all|both|two|three|four|five|several|multiple|many|few|couple|of|other|more|different|separate|scanned|\\d+) )*";
const PDFS = "(?:pdfs?|pdf['’]s)(?: (?:files?|documents?|forms?|contracts?|papers?))?", ONE = `${ANY}${PDFS}`;
const PART = `(?:${ANY}(?:blank |empty |last |first |second |third |upside[- ]down |sideways |extra |single |certain )*pages?(?: (?:\\d+|one|two|three))?(?: (?:(?:and|to|through|-) )?\\d+)*)`;
const IN = "(?:from|of|in|out of|on|inside|within)";
const PAPER = "(?:document|contract|lease|agreement|form|letter|paper|papers|paperwork|permission slip|waiver|offer letter)";
const PICTURES = `${ANY}(?:photos?|pictures?|images?|scans?|jpe?gs?|pngs?|screenshots?|photo files?)`;
const SAME = "(?: (?:in)?to (?:just )?(?:a|one|1|a single|the same|one single|one big)(?: (?:pdf|file|document|pdf file))?)?";
const ASKS = [
  // Photos first: "combine my photos into one PDF" is about photos.
  ["photos", `(?:turn|make|convert|change|put|combine|merge|join|save) ${PICTURES} (?:in(?:to)?|to|as) ${ANY}(?:single |new )?pdfs?(?: (?:file|document))?`],
  ["photos", `(?:make|create) (?:a|one) (?:single )?pdf (?:from|of|out of|with) ${PICTURES}`],
  ["photos", "(?:photos?|pictures?|images?|jpe?gs?) to pdf"],
  ["join", `(?:combine|merge|join|put|stitch|bind|attach|add) ${ONE}(?: (?:and|with|to) ${ANY}(?:${PDFS}|photos?|pictures?))?(?: together)?${SAME}`],
  ["join", `(?:pdf (?:merger|joiner|combiner)|merge pdfs?|combine pdfs?)`],
  ["join", `add (?:a |some |more |another )?(?:pages?|photos?|pictures?) to ${ONE}`],
  ["sign", `(?:e-?sign|sign|put my (?:signature|name) (?:on|in|under)|add (?:my|a) signature (?:to|on|in)) (?:${ONE}|(?:a|an|the|my|this|our|some) (?:\\w+ )?${PAPER})`],
  ["sign", `sign (?:a|the|this|my) (?:${PAPER}) (?:pdf|in pdf|as a pdf)`],
  ["fill", `(?:fill (?:in|out|up)|complete) ${ONE}`], ["fill", `fill ${ONE} (?:in|out)`],
  ["fill", `(?:write|type|add (?:some )?(?:text|words|a date|the date|a note|notes)|put (?:text|the date|a date|words)) (?:on|onto|in|into|to) ${ONE}`],
  ["pages", `(?:rotate|turn|flip|straighten)(?: around)? (?:${PART} ${IN} )?${ONE}(?: (?:around|over|upright|sideways|the right way up))?`],
  ["pages", `(?:delete|remove|take out|cut|drop|get rid of|move|reorder|rearrange|re-order|sort|swap|change the order of|extract|pull|pull out|take|save|keep|get|split off|split|separate) ${PART} (?:out )?${IN} ${ONE}`],
  ["pages", `(?:split|separate|reorder|rearrange|edit|reorganize|organize|tidy|cut|trim) (?:up )?${ONE}(?: (?:up|apart|into (?:pages|parts|separate (?:pages|files|pdfs)|two|two files)))?`],
  ["unlock", `(?:unlock|remove the password (?:from|on|of)|take the password off(?: of)?|get the password off(?: of)?) ${ONE}`],
  ["", `(?:open|show(?: me)?|go to|pull up|start|use) (?:the |your |my )?(?:pdf (?:pages?|editor|tools?|page|maker|screen)|pdf)`], ["", "pdf (?:pages|editor|tools?)"],
].map(([task, words]) => [task, new RegExp(`^${words}$`, "i")]);
// The five other languages of the app, in their short forms.
const TONGUES = [
  ["join", /^(?:une|unir|junta|juntar|combina|combinar|fusiona|fusionar) (?:(?:mis|estos|los|unos|dos|varios) )*(?:archivos )?pdfs?(?: en uno(?: solo)?)?$/i], ["sign", /^(?:firma|firmar|quiero firmar) (?:un|el|este|mi)(?: (?:archivo|documento))? pdf$/i],
  ["join", /^(?:fusionne|fusionner|combine|combiner|assemble|assembler|réunis|réunir) (?:(?:mes|ces|des|les|deux|plusieurs) )*(?:fichiers )?pdfs?(?: en un(?: seul)?)?$/i], ["sign", /^(?:signe|signer|je veux signer) (?:un|le|ce|mon)(?: (?:fichier|document))? pdf$/i],
  ["join", /^(?:füge |verbinde |vereine )?(?:(?:die|meine|diese|zwei|mehrere) )*pdfs?(?:-dateien)?(?: (?:zusammenfügen|zusammen|verbinden|vereinen|zusammenführen))$/i], ["sign", /^(?:unterschreibe |unterschreib |ich möchte |ich will )?(?:ein|eine|das|die|diese|dieses|mein|meine) pdf(?:-datei)?(?: unterschreiben| signieren)$/i],
  ["join", /^(?:unisci|unire|combina|combinare) (?:(?:i|miei|questi|due|più|dei) )*(?:file )?pdf(?: in uno(?: solo)?)?$/i], ["sign", /^(?:firma|firmare|voglio firmare) (?:un|il|questo|il mio)(?: (?:file|documento))? pdf$/i],
  ["join", /^(?:junte|juntar|una|unir|combine|combinar) (?:(?:meus|esses|estes|os|dois|vários) )*(?:arquivos )?pdfs?(?: em um(?: só)?)?$/i], ["sign", /^(?:assine|assinar|quero assinar) (?:um|o|este|esse|meu)(?: (?:arquivo|documento))? pdf$/i],
];

/** @returns {{task: ""|"photos"|"join"|"sign"|"fill"|"pages"|"unlock"} | null} */
export function parsePdfRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 200 || !/\bpdf|\bsign(?:ature)?\b/i.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  for (const [task, form] of ASKS) if (form.test(plain)) return { task };
  for (const [task, form] of TONGUES) if (form.test(text)) return { task };
  return null;
}

/** What she says. Whole sentences without the owner's words, so each has its translation. */
export const pdfAnswer = task => ({
  join: "Here is the page. Choose the PDFs and photos that belong together, put the pages in order, and save them as one.",
  photos: "Here is the page. Choose your photos, put them in order, and save them as one PDF.",
  sign: "Here is the page. Choose the PDF, then draw your signature or type your name, and move it to where it belongs.",
  fill: "Here is the page. Choose the PDF, then put words, a date or a tick where they belong.",
  pages: "Here is the page. Choose the PDF, then turn, move or remove its pages, or save only some of them.",
  unlock: "Here is the page. Choose the PDF and type its password there. What you save then has no password.",
})[task] ?? "Here is the page for your PDFs. Put several together, change their pages, fill one in or sign it. The files stay on this device.";
