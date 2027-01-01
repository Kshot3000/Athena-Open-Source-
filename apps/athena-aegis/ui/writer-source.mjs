/**
 * WRITER-1: when the page for Word files is asked for, and what she says. Whole
 * sentences only. A document about something ("a Word document about Rome") is
 * written by the Studio, a letter to somebody by herself, and "open lease.docx" on a
 * PC is a file to look for. PDF-WORD-1: a PDF whose words are to be changed opens
 * here too, as a Word document; signing, joining and turning pages stay with the
 * page for PDFs.
 */
import { OTHER_TOOLS } from "./studio-talk.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|today|now|real quick|quickly|here))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?(?:help me )?(?:to )?|(?:i|we)(?:'d like| would like| want| wanna| need|'d love| have)(?: you)?(?: to)? |help me (?:to )?|let's |let us |let me |how (?:do|can|would) i |please )+/i;
const FILE = "(?:(?:ms |microsoft )?word (?:file|document|doc)|docx(?: file)?|docx? file)", ONE = "(?:(?:a|an|the|my|this|that|another|one of my|some) )?";
const ASKS = [
  [`(?:open|edit|change|view|look at|load|import|work on|show me|see) ${ONE}${FILE}s?(?: (?:in|with) (?:you|athena))?`, "file"],
  [`(?:open|edit|change|view|save|use|write|make) ${ONE}${FILE}s? without (?:word|microsoft|office|microsoft office|microsoft word)`, "file"],
  [`(?:find(?: and replace)?|search for|look for|replace|change) (?:an? |some |the |certain )?(?:words?|names?|text|something) (?:in|inside) ${ONE}${FILE}s?`, "find"],
  [`(?:(?:make|create|start|begin|open|give|get|write)(?: (?:me|us))? )?(?:a |an |the )?(?:new |blank |empty |plain |fresh )+(?:${FILE}|document|text document|page to write(?: on)?)`, "fresh"],
  [`(?:make|create|start|begin)(?: (?:me|us))? (?:a |an )?${FILE}`, "fresh"],
  ["(?:open|start) (?:a |the |your )?(?:word processor|text editor|writer|writing page)", "file"],
  ["(?:(?:make|create|start|open|give)(?: me| us)? )?(?:a |an |the )?(?:blank|empty|new) letter|(?:(?:open|start|give me|show me|use) )?(?:a |the )?letter template", "letter"],
].map(([words, to]) => [new RegExp(`^${words}$`, "i"), to]);
/** With a Word file in the chat, "it" is that file. */
const HERE = /^(?:(?:open|edit|change) (?:it|this|that|this file|that file|the file|this document|the document|my document)(?: (?:in|with) (?:the )?writer)?|(?:let me |i want to )?(?:edit|change) (?:it|this|the document|the file) myself|make changes(?: (?:to|in) (?:it|this|the document|the file))?)$/i;
// WORD-PDF-1: the other way round is Print, which saves as a PDF as well.
const PDF_OUT = "(?:(?:a|an) )?pdf(?: (?:file|document|format))?", TO_PDF = [`(?:turn|convert|change|make|transform|export|save|print|get|put) ${ONE}${FILE}s? (?:in(?:to)?|to|as) ${PDF_OUT}`, `(?:make|create|get)(?: me)? ${PDF_OUT} (?:from|out of|of) ${ONE}${FILE}s?`, "(?:word|docx?) (?:to|into) pdf(?: converter)?"].map(words => new RegExp(`^${words}$`, "i"));
const TONGUES = [
  /^(?:quiero |puedes |podrías )?(?:abre|abrir|edita[r]?) (?:una?|el|mi) (?:documento|archivo) (?:de )?word$/iu, /^(?:je veux |peux-tu |tu peux )?(?:ouvre|ouvrir|modifie[r]?) (?:une?|le|mon) (?:document|fichier) word$/iu,
  /^(?:ich möchte |kannst du |bitte )?(?:öffne|bearbeite)? ?(?:eine?|die|das|mein|meine) word-?(?:datei|dokument)(?: (?:öffnen|bearbeiten))$/iu, /^(?:öffne|bearbeite) (?:eine?|die|das|mein|meine) word-?(?:datei|dokument)$/iu,
  /^(?:voglio |puoi )?(?:apri(?:re)?|modifica(?:re)?) (?:un|il|il mio) (?:documento|file) (?:di )?word$/iu, /^(?:quero |você pode |pode )?(?:abra|abrir|abre|edita[r]?|edite) (?:um|o|meu) (?:documento|arquivo) (?:do |de )?word$/iu,
];
const PDF = "(?:(?:a|an|the|my|this|that|these|one of my|some) )?(?:scanned |whole |old )?pdfs?(?: (?:files?|documents?))?", WORD = "(?:(?:a|an) )?(?:(?:editable|changeable) )?(?:(?:ms |microsoft )?word|docx?)(?: (?:file|document|doc|format))?";
const TO_WORD = [
  `(?:turn|convert|change|make|transform|export|save|open|get|put|import|edit) ${PDF} (?:in(?:to)?|to|as|with) ${WORD}`, `(?:pdf|scan(?:ned pdf)?) (?:to|into) (?:word|docx?)(?: converter)?`,
  `(?:make|create|get)(?: me)? ${WORD} (?:from|out of|of) ${PDF}`, `(?:make|get) ${PDF} (?:so (?:that )?i can (?:edit|change) it|editable|changeable)`, `(?:open|edit|change) ${PDF} (?:in|with) (?:the )?writer`,
  `(?:edit|change|correct|fix|rewrite|replace) (?:the |some |a few |some of the )?(?:text|words?|wording|sentences?|paragraphs?|typos?|spelling|mistakes?) (?:in|of|on|inside) ${PDF}`,
  `(?:get|copy|extract|pull|take) (?:out )?(?:all )?(?:of )?(?:the |some )?(?:text|words) (?:out )?(?:of|from|out of|in) ${PDF}`,
].map(words => new RegExp(`^${words}$`, "i"));
/** With a PDF just put into the chat, "convert it to Word" is about that one. */
const THIS_TO_WORD = new RegExp(`^(?:turn|convert|change|make|export|save|open) (?:it|this|that|(?:this|that|the|my) (?:file|document|scan|attachment)) (?:in(?:to)?|to|as) ${WORD}$`, "i");
const PDF_TONGUES = [
  /^(?:quiero |puedes |podrías )?(?:convierte|convertir|pasa|pasar|cambia|cambiar) (?:un|el|este|mi) (?:archivo )?pdf (?:a|en) (?:un (?:documento|archivo) (?:de )?)?word$/iu, /^(?:je veux |peux-tu |tu peux )?(?:convertis|convertir|transforme[r]?|change[r]?) (?:un|le|ce|mon) (?:fichier )?pdf en (?:(?:un )?(?:document|fichier) )?word$/iu,
  /^(?:kannst du |bitte |ich möchte )?(?:wandle |mach |mache |konvertiere )?(?:ein|eine|das|die|dieses|diese|mein|meine) pdf(?:-datei)? (?:in|zu|als) (?:(?:ein |eine )?word(?:-?(?:datei|dokument))?)(?: um| umwandeln| konvertieren)?$/iu,
  /^(?:voglio |puoi )?(?:converti(?:re)?|trasforma(?:re)?) (?:un|il|questo|il mio) (?:file )?pdf in (?:(?:un )?(?:documento|file) )?word$/iu, /^(?:quero |você pode |pode )?(?:converta|converter|converte|transforme|transformar|passe|passar) (?:um|o|este|esse|meu) (?:arquivo )?pdf (?:em|para) (?:(?:um )?(?:documento|arquivo) (?:do )?)?word$/iu,
];
/**
 * @param here whether a Word file is in this chat  @param pdf whether a PDF is, "new" when nothing was said since it came
 * @returns {{fresh?: true, letter?: true, here?: true, pdf?: true, find?: true} | null} an empty one opens the page
 */
export function parseWriterRequest(content, { here = false, pdf = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /\n/.test(raw)) return null; const text = raw.replace(START, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  if (here && (HERE.test(text) || HERE.test(plain))) return { here: true };
  if (pdf === "new" && THIS_TO_WORD.test(plain)) return { pdf: true, here: true };
  if (TO_PDF.some(form => form.test(plain))) return here && !/\b(?:an?|another|one of my|some) (?:\w+ )?(?:word|docx?)/i.test(text) ? { out: true, here: true } : { out: true };
  if (TO_WORD.some(form => form.test(plain)) || PDF_TONGUES.some(form => form.test(text))) return pdf && !/\b(?:an?|another|some|one of my|un|ein|eine|um) (?:\w+ )?pdf/i.test(text) ? { pdf: true, here: true } : { pdf: true };
  const to = ASKS.find(([form]) => form.test(plain))?.[1] ?? (TONGUES.some(form => form.test(text)) ? "file" : null); return !to ? null : to === "find" ? { find: true, ...here && { here: true } } : to === "file" ? here ? { here: true } : {} : { [to]: true };
}
/** @param open whether a document is already there */
export function writerAnswer({ fresh, letter, here, pdf, out, find } = {}, { open = false, phone = false } = {}) {
  if (out && phone) return "I can't make a PDF on the phone. In Athena on a PC, open the Word file here and press Print: there you save it as a PDF.";
  if (out) return here ? "Here it is. Press Print, and in the window that opens choose to save it as a PDF." : "Choose your Word file. Then press Print, and in the window that opens choose to save it as a PDF.";
  if (pdf) return here ? "I'm making a Word document of your PDF. You can change it here and save it as Word. The PDF itself stays as it is." : "Choose the PDF, and I make a Word document of it that you can change. The PDF itself stays as it is.";
  if (find) return open || here ? "Here it is. Type the word at the top, and below it what should stand there instead." : "Choose your Word file. Then type the word, and beside it what should stand there instead.";
  if (here) return "Here it is, to change as you like. Your own file stays as it is until you save over it.";
  if (letter) return "Here is a letter to fill in. Write over the parts in brackets. It saves as a Word file.";
  if (fresh) return open ? "Here is an empty page. What you had open is under Open another." : "Here is an empty page. It saves as a Word file."; return open ? "Here is what you had open. Open another takes a different file." : "Choose your Word file, and you can change it here. It stays on this device.";
}

const TITLED = { bold: "bold", italic: "italic", italics: "italic", underlined: "underline", underline: "underline" };
/**
 * WRITER-TALK-1: the next sentence to the document on the page: "add a heading Desserts", "write: ...",
 * "make it bold", "replace Tom with Dana", "save it". What to write is taken as it was typed.
 * @returns {{ do: string, text?: string, to?: string, of?: string } | null}
 */
export function writerNext(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 1200) return null; if (OTHER_TOOLS.test(raw) && !/[:“"]|^(?:please )?(?:write|type) /i.test(raw) || / (?:on|onto|over|in|to) (?:my|the|this) (?:photo|picture|card|poster|collage|video)s?[.! ]*$/i.test(raw)) return null; const typed = raw.replace(START, "").replace(/[‘’]/g, "'").replace(WISH, ""), plain = typed.replace(/\s+/g, " ").replace(END, ""), text = plain.toLowerCase(); let m; const IT = "(?:it|this|that|the (?:document|letter|file|page|text))", bare = words => words.trim().replace(/^["“'](.*)["”']$/s, "$1").trim();
  if (new RegExp(`^(?:save|download|keep|export)(?: ${IT})?(?: as (?:an? )?${FILE})?$|^(?:i'm |i am )?(?:done|finished)$`).test(text)) return { do: "save" }; if (new RegExp(`^print(?: ${IT})?(?: out)?$|^(?:save|export|download|make|turn)(?: ${IT})? (?:as|in(?:to)?|to) ${PDF_OUT}$`).test(text)) return { do: "print" };
  if (/^(?:undo(?: (?:it|that|the last (?:one|change|thing)))?|(?:take|put) (?:it|that) back)$/.test(text)) return { do: "undo" }; if (/^(?:redo(?: (?:it|that))?)$/.test(text)) return { do: "redo" }; if (/^how (?:many (?:words|pages)|long)(?: (?:are there|does it have|is (?:it|this)|are in (?:it|this|there)|so far))*$/.test(text)) return { do: "count" };
  if (m = /^(?:add|put|insert|write|make|start)(?: in)? (?:an?|the|another|a new) (heading|headline|title|subheading|section|chapter)(?: (?:called|named|that says|saying|for|with))?[: ]+(.{1,120}?)(?: (?:at the (?:top|end|bottom)))?$/i.exec(typed.replace(/[.\s]+$/, ""))) return { do: m[1].toLowerCase() === "title" ? "title" : "heading", text: bare(m[2]) };
  if (m = new RegExp(`^(?:call|name|rename) ${IT}(?: to)? (.{1,80})$`, "i").exec(plain)) return { do: "name", text: bare(m[1]) };
  if (m = /^(?:make|add|put(?: in)?|insert|write|start) (?:an? |the )?(?:(bullet(?:ed)?|numbered|to-?do|check) )?(?:list|bullet points?|bullets)(?: (?:of|with|for|saying))?[: ]+(.{3,500})$/is.exec(typed.replace(/[.\s]+$/, ""))) { if (/^(?:called|named|about|the \S+$|things|everything|what|where|who|how)\b/i.test(m[2]) || !/[,;\n]| and /i.test(m[2])) return null; return { do: "list", of: /^num/i.test(m[1] ?? "") ? "ordered" : "bullet", text: bare(m[2]) }; }
  if (m = /^(?:write|type|put|add|insert)(?: in| down)?(?: (?:at the (?:end|bottom)|below(?: that)?|underneath|after that|next))?(?: (?:the|a|another) (?:words?|text|line|sentence|paragraph|note))?(?: (?:that says|saying))?(?:: ?|, ?| (?=["“]))(.{1,1100})$/is.exec(typed)) return { do: "write", text: bare(m[1]) };
  if (m = /^(?:write|type|put|add|insert)(?: in)? (?:the|a|another) (?:words?|text|line|sentence|paragraph)(?: (?:that says|saying))? (?!(?:about|for|on|of|to|with|from|in)\b)(.{2,1100})$/is.exec(typed)) return { do: "write", text: bare(m[1]) }; if (m = /^(?:write|type) ((?:dear|hi|hello|thank you|thanks|to whom|i |we |my |our |best regards|sincerely|love,|yours).{0,1000})$/is.exec(typed)) if (!/^.{0,60}\b(?:an?|the) (?:letter|e-?mail|message|note|poem|story|song|speech|toast|review|essay|text)\b/i.test(m[1])) return { do: "write", text: bare(m[1]) };
  // WRITER-FIND-1: "change every Tom to Dana", "take out the word very".
  if (m = /^(?:find and )?(?:replace|change|swap)(?: out)? (?:(?:all|every|each)(?: (?:of )?the)? (?:(?:instances?|occurrences?|mentions?) of |words? )?|all (?:the )?)?(?:the (?:words?|name|date) )?["“']?(.{1,80}?)["”']? (?:with|to|for|by) (?:the (?:words?|name) )?["“']?(.{1,120}?)["”']?(?: (?:everywhere|throughout|in (?:the|this|my) (?:whole |entire )?(?:document|letter|file|text|page|contract|lease)))*$/i.exec(plain)) if (!/^(?:it|this|that|everything|the (?:font|size|color|colour|text|title|language).*)$/i.test(m[1])) return { do: "replace", of: m[1], text: m[2] };
  if (m = /^(?:delete|remove|take out|erase|cut(?: out)?|get rid of) (?:(?:every|each|all(?: (?:of )?the)?) )?(?:(?:the )?(?:words?|name|phrase) ["“']?(.{1,80}?)["”']?|["“](.{1,80}?)["”])(?: (?:everywhere|throughout|in (?:the|this|my) (?:whole |entire )?(?:document|letter|file|text|page|contract|lease)))*$/i.exec(plain)) return { do: "replace", of: m[1] ?? m[2], text: "" };
  const PART = "(?:it|this|that|everything|all(?: of it)?|the (?:whole (?:thing|text|document)|text|words|title|heading|first line|last (?:line|paragraph)|letters))", part = words => /title|heading|first/.test(words) ? "title" : /last/.test(words) ? "last" : /every|all|whole|text|words|letters/.test(words) ? "all" : "it";
  if (m = new RegExp(`^(?:make|turn|put) (${PART}) (?:in |into )?(bold|italics?|underlined?)$|^(bold|italici[sz]e|underline) (${PART})$`).exec(text)) return { do: "mark", to: TITLED[m[2]] ?? (/^ital/.test(m[3] ?? "") ? "italic" : m[3]), of: part(m[1] ?? m[4]) }; if (m = new RegExp(`^(?:make|turn) (${PART}) (?:(?:a (?:bit|little)|much|even) )?(bigger|larger|smaller)$`).exec(text)) return { do: m[2] === "smaller" ? "smaller" : "larger", of: part(m[1]) };
  if (m = new RegExp(`^(center|centre|right-?align|left-?align) (${PART})$|^(?:put|move|align) (${PART}) (?:in the |to the |on the |at the )?(middle|center|centre|right|left)$`).exec(text)) { const to = m[1] ?? m[4]; return { do: "align", to: /^(?:cent|mid)/.test(to) ? "center" : /^right/.test(to) ? "right" : "left", of: part(m[2] ?? m[3]) }; }
  if (/^(?:add|put in|insert|start) (?:a |the )?(?:new page|page break|next page)$/.test(text)) return { do: "page" }; if (/^(?:add|put in|insert) (?:a |the )?table$/.test(text)) return { do: "table" }; if (/^(?:add|put in|insert) (?:a |my |the )?(?:picture|photo|image|logo)$/.test(text)) return { do: "picture" };
  if (/^(?:delete|remove|take out|erase) (?:the )?last (?:paragraph|line|part|heading)$/.test(text)) return { do: "drop" }; if (/^(?:clear|empty|erase|delete) (?:it all|everything|all(?: of it)?|the (?:whole )?(?:page|text|document))$/.test(text)) return { do: "clear" };
  return null;
}
