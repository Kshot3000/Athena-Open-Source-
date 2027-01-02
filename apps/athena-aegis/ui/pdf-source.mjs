/**
 * PDF-PAGES-1: when the PDF page is asked for, and what she says. Pure words,
 * no DOM. Whole sentences only: reading a PDF, finding one, or writing a new
 * one from an idea belongs to other screens and to her model.
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena)[,.! ]+)*/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i|we)(?:'d like| would like| want| need| have)(?: you)? to |help me (?:to )?|let's |let me |how (?:do|can|would) i |is there a way to |please )+/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|together|by hand|on my (?:phone|pc|computer)))*[.?!\s]*$/i;
const ANY = "(?:(?:a|an|one|the|my|our|this|that|these|those|some|all|both|two|three|four|five|several|multiple|many|few|couple|of|other|more|different|separate|scanned|\\d+) )*";
const PDFS = "(?:pdfs?|pdf['’]s)(?: (?:files?|documents?|forms?|contracts?|papers?))?", ONE = `${ANY}${PDFS}`;
const PART = `(?:${ANY}(?:blank |empty |last |first |second |third |upside[- ]down |sideways |extra |single |certain )*pages?(?: (?:\\d+(?:[-–]\\d+)?|one|two|three|four|five))?(?:,? (?:(?:and|to|through|-|–) )?\\d+)*)`;
const IN = "(?:from|of|in|out of|on|inside|within)";
const PAPER = "(?:document|contract|lease|agreement|form|letter|paper|papers|paperwork|permission slip|waiver|offer letter)";
const PICTURES = `${ANY}(?:photos?|pictures?|images?|scans?|jpe?gs?|pngs?|screenshots?|photo files?)`;
const SAME = "(?: (?:in)?to (?:just )?(?:a|one|1|a single|the same|one single|one big)(?: (?:pdf|file|document|pdf file))?)?";
// PDF-SMALLER-1. "Under 5 MB" is kept: the page then marks the size that fits.
const LIMIT = "(?: (?:down )?(?:to|under|below|(?:to )?(?:less|smaller|lower) than|(?:to )?(?:at most|max(?:imum)?|around|about)|(?:to )?(?:under|below)) (?:about |around )?\\d+(?:[.,]\\d+)? ?(?:mb|megabytes?|megs?|kb|kilobytes?|k))";
const WHY = "(?: (?:so(?: that)? (?:i|we|it|they) .{2,40}|(?:enough )?(?:to|for) (?:be )?(?:e-?mail(?:ing|ed)?|send(?:ing)?|sent|upload(?:ing|ed)?|attach(?:ing|ed)?|an? (?:e-?mail|upload|website|portal|form|application)|the (?:portal|website|form))(?: (?:it|them|by e-?mail|as an attachment))?))?";
const LESS = "(?:(?:make|get) (?:it|them) (?:a (?:lot|bit|little) |much )?smaller|(?:compress|shrink|reduce) (?:it|them))", FILE_SIZE = "(?:file )?size";
// PDF-LOCK-1. Why it is wanted may follow: "so nobody else can open it", "before I email it".
const SO = "(?:,? (?:so(?: that)? .{4,70}|before (?:i|we) .{4,40}|because .{4,60}))?", A_WORD = "(?:password|passcode|pass ?word protection|password[- ]protection|encryption|pin(?: code)?)";
const guard = what => [
  `(?:(?:password|passcode)[- ]?protect|encrypt|(?:lock|secure|protect)(?: up)?) ${what}(?: up)?(?: with (?:an? |my |the |this )?(?:new |strong |good )?${A_WORD})?${SO}`,
  `(?:put|add|set(?: up)?|give|create|make|use) (?:an? |the |my |some )?(?:new |strong |good )?${A_WORD} (?:on|onto|to|for|over|in) ${what}${SO}`,
  `give ${what} an? (?:new |strong |good )?${A_WORD}${SO}`, `(?:change|replace) the ${A_WORD} (?:of|on|for) ${what}${SO}`,
  `make ${what} (?:(?:password|passcode)[- ]?protected|(?:need|require|ask for|want) an? ${A_WORD}|(?:only )?open(?:able)? (?:only )?with an? ${A_WORD})${SO}`,
];
const THE_NUMBERS = "(?:the |some |my )?(?:page numbers?|page numbering|numbers|numbering)", ALL_PAGES = "(?:(?:the )?(?:bottom|top|corner|footer|header) of )?(?:(?:all|every|each)(?: of)?(?: the| my)? pages? (?:of|in|on) |the pages (?:of|in|on) )?";
const number = what => [
  `(?:add|put|insert|include|write|stamp|place) ${THE_NUMBERS} (?:to|on|in|into|onto|at|for) ${ALL_PAGES}${what}${SO}`,
  `(?:number|paginate) ${ALL_PAGES}${what}(?:['’]s pages)?${SO}`,
];
const PNG = /\bpngs?\b/i;
// PDF-PICTURES-1. Words across the pages. Any words with "watermark"; without it only ones that are plainly a stamp, so "put milk on it" is not.
const MARK = "(?:an? |the |my |some )?(?:new |big |large |light |faint |diagonal |text )*watermarks?", SAYING = "(?: (?:that (?:says|reads)|which says|saying|reading|with|of|as|like)(?: the words?)? (?<words>.{1,60}?))?";
const KNOWN = "draft|copy|confidential|sample|void|final|paid|urgent|do not copy|not for resale|top secret|private|cancell?ed|approved|preview";
const stamp = what => [
  `(?:put|add|insert|place|create|make|use|stamp|have|apply)(?: me)? ${MARK}${SAYING} (?:to|on|onto|in|into|over|across|for) ${ALL_PAGES}${what}(?: (?:saying|that (?:says|reads)|with|reading)(?: the words?)? (?<after>.{1,60}?))?${SO}`,
  `watermark ${ALL_PAGES}${what}(?: (?:with|as|saying)(?: the words?)? (?<words>.{1,60}?))?${SO}`,
  `(?:mark|stamp|label) ${ALL_PAGES}${what} (?:as |with )?(?:the words? )?(?:an? )?(?<words>["“]?(?:${KNOWN})["”]?)${SO}`,
  `(?:put|add|write|stamp|print|type) (?:the words? )(?<words>.{1,40}?) (?:to|on|onto|in|over|across|all over) ${ALL_PAGES}${what}${SO}`,
  `(?:put|add|write|stamp|print|type) (?<words>["“].{1,40}?["”]|(?:${KNOWN})) (?:to|on|onto|in|over|across|all over) ${ALL_PAGES}${what}${SO}`,
];
// PDF-BLACKOUT-1. "Black out" and "redact" can only mean that. "Hide", "remove" and "cover" need the PDF named, and "remove" something private besides.
const BLACK = "(?:(?:black|blank|block|blot|white)(?:ing)?[ -]?out|redact|censor)", HIDE = `(?:${BLACK}|cover(?: up)?(?! (?:letters?|pages?|sheets?)\\b)|hide|mask|obscure|blur(?: out)?)`, ACROSS = "(?:from|of|in|on|inside|within|across|throughout|everywhere in)";
const PRIVATE = "(?:(?:all|every|any|the|my|our|his|her|their|a|an|of|first|last|full|home|street|e-?mail|personal|private|sensitive|confidential|phone|telephone|mobile|cell|bank|account|card|credit|debit|social|security|and) )*(?:names?|address(?:es)?|e-?mails?|(?:phone|telephone|mobile|cell|account|card|security|bank) numbers?|phones?|ssns?|ibans?|date of birth|birth ?dates?|birthdays?|salary|details|info(?:rmation)?|data|signatures?)";
const PRIVATE_WHOLE = new RegExp(`^${PRIVATE}$`, "i"), ALSO = "(?:,? (?:too|as well|also))?", hide = what => [
  `${HIDE} (?<gone>.{1,80}?) ${ACROSS} ${ALL_PAGES}${what}${ALSO}${SO}`, `${BLACK} ${ALL_PAGES}${what}${SO}`, `(?:delete|remove|erase|take(?: out)?|get rid of|scrub|strip|clear) (?<gone>${PRIVATE}) (?:from|in|out of|off|on|of) ${ALL_PAGES}${what}${SO}`,
  `(?:put|draw|add|place) (?:an? |some )?black (?:box|boxes|bars?|lines?|rectangles?|marks?)(?: (?:over|on|across|on top of) (?<gone>.{1,80}?))?(?: ${ACROSS} ${ALL_PAGES}${what})${SO}`,
];
const KIND_OF = [["email", /^(?:e-?mails?|e-?mail addresses|e-?mail address)$/i], ["phone", /^(?:(?:phone|telephone|mobile|cell)(?: ?phone)? numbers?|phones?)$/i], ["number", /^(?:(?:bank|account|card|credit|debit|social|security|iban|policy|customer|and|or) )+numbers?$|^(?:ssns?|ibans?)$/i]];
const VAGUE = /^(?:my|his|her|their|our|your|its|it|this|that|these|those|them|a|an|one|two|some|parts?|bits?|personal|private|sensitive|confidential|certain|names?|words?|text|writing|lines?|something|things?|stuff|info|information|data|details|sections?|paragraphs?|sentences?|pages?|first|last|second|third|top|bottom|whole|everything|faces?|pictures?|photos?|logos?|signatures?|numbers?|dates?|addresses|address|prices?|salary|salaries|what|who|where|date of birth)\b/i;
/** What should go: a kind of thing, words as they were written, or nothing that could be looked for. */
function goneWords(given = "") {
  let gone = given.trim().replace(/ (?:everywhere|wherever it (?:is|says it|appears|stands)|(?:on|from|of|in) (?:the )?(?:\w+ )?pages?(?: \d.*)?)$/i, ""); const quoted = /^(?:.*? )?["“'](.{2,80})["”']$/.exec(gone); if (quoted) return { words: quoted[1] };
  const plain = gone.replace(/^(?:(?:all|every|each|any|both)(?: of)?|the|my|our|his|her|their)(?: (?:the|my|our|his|her|their|of))* /i, ""), kind = KIND_OF.find(([, form]) => form.test(plain))?.[0]; if (kind) return { find: kind };
  gone = gone.replace(/^(?:(?:all|every|each|any)(?: of)? (?:the )?)?(?:mentions?|instances?|occurrences?) of /i, "").replace(/^(?:anything|everything|wherever it|every(?:where| place) it|all that) (?:that )?says? /i, "");
  // "The name John Smith", but not "the names": a name or a number has to follow.
  const named = /^(?:(?:the|my|our|his|her|their) )?(?:full )?(?:words?|names?|phrase|text|numbers?|address|company|e-?mail) (?=[\p{Lu}\d])(.+)$/u.exec(gone); if (named) return { words: named[1] };
  gone = gone.replace(/^(?:all|every|each|any|the) (?=\S)/i, ""); return gone.length < 2 || VAGUE.test(gone) ? {} : { words: gone };
}
/** What is to stand there: as it was written, known stamps in capitals. "My logo" is not words: then the page asks. */
function stampWords(hit) {
  const words = (hit.groups?.words ?? hit.groups?.after ?? "").replace(/^["“'\s]+|["”'\s]+$/g, "").slice(0, 40);
  return !words || /\b(?:logo|picture|image|photo|text|words?)\b/i.test(words) || /^(?:my|our) (?:\w+ )?(?:name|signature|initials)$/i.test(words) ? {} : { words: new RegExp(`^(?:${KNOWN})$`, "i").test(words) ? words.toUpperCase() : words };
}
// Each page a picture, or the pictures that are in it: both come out as whole pages.
const EACH = "(?:each|every|all|all of)(?: of)?(?: the| my)?(?: single)? pages?", KIND = "(?:in(?:to)?|to|as)";
const shots = what => [
  `(?:turn|convert|change|make|save|export|get|split) (?:(?:${PART}|${EACH}) ${IN} )?${what} ${KIND} ${PICTURES}${SO}`,
  `(?:make|create|extract|pull|pull out|get|save|export|grab) ${PICTURES} (?:out )?(?:of|from|out of) (?:(?:${PART}|${EACH}) ${IN} )?${what}${SO}`,
  `(?:i )?(?:need|want|have) (?:(?:${PART}|${EACH}) ${IN} )?${what} as ${PICTURES}${SO}`,
];
const wrongWay = what => `(?:why (?:is|are) )?${what} (?:(?:is|are|came out|came|got scanned|was scanned|were scanned) )?(?:all |still |scanned )?(?:upside[- ]down|sideways|the wrong way (?:up|round|around))`;
/** With a PDF in the chat, "this file" is that one. */
const THIS = "(?:this|it|that|(?:this|that|the|my) (?:file|document|attachment|scan))";
const smaller = (what, limit) => [
  `(?:compress|shrink|reduce|downsize|slim down|squeeze|optimi[sz]e) ${what}(?: ${FILE_SIZE})?${limit}?${WHY}`,
  `(?:reduce|lower|decrease|shrink|cut(?: down)?|bring down) (?:the )?${FILE_SIZE} of ${what}${limit}?${WHY}`,
  `(?:make|get) ${what}(?: ${FILE_SIZE})? (?:a (?:lot|bit|little) |much |even )?(?:smaller|lighter|less big|small|tiny)(?: in size)?${limit}?${WHY}`,
  `(?:make|get|bring|keep|have) ${what}(?: ${FILE_SIZE})?(?: to be)?${limit}${WHY}`,
  `${what} (?:is|are) (?:way |much |a (?:bit|little) )?too (?:big|large|heavy)${WHY}(?:[.,;!]? (?:so |and )?(?:please )?(?:(?:can|could|would|will) you (?:please )?)?${LESS}${limit}?${WHY})?`,
];
const ASKS = [
  ...smaller(ONE, LIMIT).map(words => ["smaller", words]), ["smaller", "(?:pdf (?:compress(?:or|ion)?|shrinker|reducer)|compressed pdf)"],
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
  ...guard(ONE).map(words => ["guard", words]), ["guard", "(?:pdf (?:password(?: protection)?|encryption|locker)|password[- ]?protected pdf)"],
  ...stamp(ONE).map(words => ["stamp", words]), ["stamp", "(?:pdf watermarks?|watermark(?:ed)? pdfs?)"],
  ...hide(ONE).map(words => ["hide", words]), ["hide", `(?:pdf (?:redact(?:ion|or|ing)?|black ?out|censor)(?: tool)?|(?:redacted|blacked[- ]out) pdf|${BLACK} ${PRIVATE})`],
  ...shots(ONE).map(words => ["pictures", words]), ["pages", wrongWay(`(?:${PART} ${IN} )?${ONE}`)], ["pages", `(?:fix|correct|straighten) ${ANY}(?:upside[- ]down|sideways) (?:pdfs?|pages? ${IN} ${ONE})`],
  ...number(ONE).map(words => ["number", words]), ["number", `(?:page numbers|pdf page numbers|page numbering)(?: (?:on|in|for|to) ${ONE})?`],
  ["pages", `(?:rotate|turn|flip|straighten|delete|remove|take out|move|reorder|rearrange|swap|extract|sort) ${ANY}pdf pages?(?: (?:around|over|upright|sideways|the right way up))?`],
  ["pictures", `(?:turn|convert|change|make|save|export|get) ${ANY}pdf pages? ${KIND} ${PICTURES}`], ["pictures", "pdf (?:to|into) (?:an? )?(?:photos?|pictures?|images?|jpe?gs?|pngs?)(?: converter)?"],
  ["", `(?:open|show(?: me)?|go to|pull up|start|use) (?:the |your |my )?(?:pdf (?:pages?|editor|tools?|page|maker|screen)|pdf)`], ["", "pdf (?:pages|editor|tools?)"],
].map(([task, words]) => [task, new RegExp(`^${words}$`, "i")]);
// The five other languages of the app, in their short forms.
const TONGUES = [
  ["smaller", /^(?:comprime|comprimir|reduce|reducir|achica|achicar)(?: el tamaño de)? (?:un|el|este|mi|del|los|mis)(?: archivo)? pdfs?$|^(?:reduce|reducir) el tamaño del pdf$|^(?:haz|hacer) (?:el|este|mi) pdf más pequeño$/i],
  ["smaller", /^(?:compresse|compresser|réduis|réduire|allège|alléger)(?: la taille (?:de|d'))? ?(?:un|le|ce|mon|mes|les)(?: fichier)? pdf$|^(?:réduis|réduire) la taille du pdf$|^rends? (?:ce|le|mon) pdf plus (?:petit|léger)$/i],
  ["smaller", /^(?:komprimiere|verkleinere|mach|mache) (?:ein|das|dieses|mein|die|meine) pdfs?(?:-datei)?(?: kleiner)?$|^(?:ein |das |mein |dieses )?pdf(?:-datei)? (?:komprimieren|verkleinern|kleiner machen)$/i],
  ["smaller", /^(?:comprimi|comprimere|riduci|ridurre)(?: le dimensioni di)? (?:un|il|questo|il mio|i miei)(?: file)? pdf$|^(?:riduci|ridurre) le dimensioni del pdf$|^(?:rendi|fai) (?:questo|il|il mio) pdf più piccolo$/i],
  ["smaller", /^(?:comprima|comprimir|comprime|reduza|reduzir|diminua|diminuir)(?: o tamanho de)? (?:um|o|este|esse|meu|os|meus)(?: arquivo)? pdfs?$|^(?:reduza|reduzir|diminua|diminuir) o tamanho do pdf$|^(?:deixe|deixar) (?:o|este|esse|meu) pdf menor$/i],
  ["join", /^(?:une|unir|junta|juntar|combina|combinar|fusiona|fusionar) (?:(?:mis|estos|los|unos|dos|varios) )*(?:archivos )?pdfs?(?: en uno(?: solo)?)?$/i], ["sign", /^(?:firma|firmar|quiero firmar) (?:un|el|este|mi)(?: (?:archivo|documento))? pdf$/i],
  ["join", /^(?:fusionne|fusionner|combine|combiner|assemble|assembler|réunis|réunir) (?:(?:mes|ces|des|les|deux|plusieurs) )*(?:fichiers )?pdfs?(?: en un(?: seul)?)?$/i], ["sign", /^(?:signe|signer|je veux signer) (?:un|le|ce|mon)(?: (?:fichier|document))? pdf$/i],
  ["join", /^(?:füge |verbinde |vereine )?(?:(?:die|meine|diese|zwei|mehrere) )*pdfs?(?:-dateien)?(?: (?:zusammenfügen|zusammen|verbinden|vereinen|zusammenführen))$/i], ["sign", /^(?:unterschreibe |unterschreib |ich möchte |ich will )?(?:ein|eine|das|die|diese|dieses|mein|meine) pdf(?:-datei)?(?: unterschreiben| signieren)$/i],
  ["join", /^(?:unisci|unire|combina|combinare) (?:(?:i|miei|questi|due|più|dei) )*(?:file )?pdf(?: in uno(?: solo)?)?$/i], ["sign", /^(?:firma|firmare|voglio firmare) (?:un|il|questo|il mio)(?: (?:file|documento))? pdf$/i],
  ["join", /^(?:junte|juntar|una|unir|combine|combinar) (?:(?:meus|esses|estes|os|dois|vários) )*(?:arquivos )?pdfs?(?: em um(?: só)?)?$/i], ["sign", /^(?:assine|assinar|quero assinar) (?:um|o|este|esse|meu)(?: (?:arquivo|documento))? pdf$/i],
  // PDF-BLACKOUT-1: something in it covered for good.
  ["hide", /^(?:tacha|tachar|censura|censurar|oculta|ocultar|tapa|tapar) .{1,60} (?:en|de|del) (?:(?:un|el|este|mi) )?pdf$|^(?:censura|censurar) (?:un|el|este|mi) pdf$/i], ["hide", /^(?:noircis|noircir|caviarde|caviarder|censure|censurer|masque|masquer|cache|cacher) .{1,60} (?:dans|sur|d'|du|de) ?(?:(?:un|le|ce|mon) )?pdf$|^(?:caviarde|caviarder|censure|censurer) (?:un|le|ce|mon) pdf$/i],
  ["hide", /^(?:schwärze |verdecke |zensiere )?.{1,60} (?:in|im|auf) (?:(?:einem|dem|diesem|meinem) )?pdf(?: schwärzen| verdecken| zensieren| unkenntlich machen)?$|^(?:schwärze )?(?:ein|das|dieses|mein) pdf(?: schwärzen)?$/i, /schwärz|verdeck|zensier|unkenntlich/i],
  ["hide", /^(?:oscura|oscurare|censura|censurare|annerisci|annerire|nascondi|nascondere|copri|coprire) .{1,60} (?:in|nel|del|sul|di) (?:(?:un|questo|mio) )?pdf$|^(?:censura|censurare) (?:un|il|questo|il mio) pdf$/i], ["hide", /^(?:tarje|tarjar|censure|censurar|oculte|ocultar|esconda|esconder|cubra|cobrir|apague|apagar) .{1,60} (?:em|no|do|neste|nesse|de) (?:(?:um|meu) )?pdf$|^(?:censure|censurar|tarje|tarjar) (?:um|o|este|esse|meu) pdf$/i],
  // PDF-PICTURES-1: pages as pictures, and a watermark.
  ["pictures", /^(?:convierte|convertir|pasa|pasar|guarda|guardar) (?:un|el|este|mi)(?: archivo)? pdf (?:a|en|como) (?:(?:una |unas )?(?:imagen|imágenes|fotos?)|jpe?g|png)$/i], ["stamp", /^(?:pon|poner|añade|añadir|agrega|agregar) una marca de agua (?:a un|al|a este|a mi|en el|en un) pdf$/i],
  ["pictures", /^(?:convertis|convertir|transforme|transformer|enregistre|enregistrer) (?:un|le|ce|mon)(?: fichier)? pdf en (?:(?:une )?images?|photos?|jpe?g|png)$/i], ["stamp", /^(?:ajoute|ajouter|mets|mettre) un filigrane (?:à un|au|à ce|à mon|sur le|sur un|sur mon) pdf$/i],
  ["pictures", /^(?:wandle |verwandle |speichere |konvertiere )?(?:ein|das|dieses|mein) pdf(?:-datei)? (?:in (?:ein |eine )?|als )(?:bild(?:er)?|fotos?|jpe?g|png)(?: um| umwandeln| verwandeln| speichern| konvertieren)?$/i], ["stamp", /^(?:füge )?(?:ein )?wasserzeichen (?:in|zu|auf|über) (?:ein|einem|das|dem|dieses|diesem|mein|meinem) pdf(?: einfügen| hinzufügen| hinzu| setzen| legen| ein)?$/i],
  ["pictures", /^(?:converti|convertire|trasforma|trasformare|salva|salvare) (?:un|il|questo|il mio)(?: file)? pdf (?:in|come) (?:(?:un')?immagin[ei]|foto|jpe?g|png)$/i], ["stamp", /^(?:aggiungi|aggiungere|metti|mettere) una filigrana (?:a un|al|a questo|al mio|sul|su un) pdf$/i],
  ["pictures", /^(?:converta|converter|transforme|transformar|salve|salvar) (?:um|o|este|esse|meu)(?: arquivo)? pdf (?:em|para|como) (?:(?:uma )?imagem|imagens|fotos?|jpe?g|png)$/i], ["stamp", /^(?:adicione|adicionar|coloque|colocar|ponha) uma marca d['e ] ?água (?:em um|no|neste|nesse|no meu|ao) pdf$/i],
  // PDF-LOCK-1: a password on it, and page numbers.
  ["guard", /^(?:protege|proteger|bloquea|bloquear|cifra|cifrar|pon|poner|ponle|añade|añadir|agrega|agregar) (?:(?:una )?contraseña (?:a|en) )?(?:un|el|este|mi|al)(?: archivo)? pdf(?: con (?:una )?contraseña)?$/i, /contraseña|proteg|bloque|cifra/i],
  ["guard", /^(?:protège|protéger|verrouille|verrouiller|chiffre|chiffrer|mets|mettre|ajoute|ajouter) (?:un mot de passe (?:à|sur|au) ?)?(?:(?:un|le|ce|mon) )?(?:fichier )?pdf(?: (?:par|avec) (?:un )?mot de passe)?$/i, /mot de passe|prot[èé]g|verrouill|chiffr/i],
  ["guard", /^(?:schütze |sperre |verschlüssele )?(?:ein|das|dieses|mein) pdf(?:-datei)?(?: mit (?:einem )?passwort)?(?: schützen| sperren| verschlüsseln| versehen)?$/i, /passwort|schütz|sperr|verschlüssel/i],
  ["guard", /^(?:proteggi|proteggere|blocca|bloccare|cifra|cifrare|metti|mettere|aggiungi|aggiungere) (?:(?:una )?password (?:a|su) ?)?(?:un|il|questo|il mio|al|sul)(?: file)? pdf(?: con (?:una )?password)?$/i, /password|protegg|blocca|cifra/i],
  ["guard", /^(?:proteja|proteger|protege|bloqueie|bloquear|coloque|colocar|ponha|adicione|adicionar) (?:(?:uma )?senha (?:em|no|ao) ?)?(?:(?:um|o|este|esse|meu) )?(?:arquivo )?pdf(?: com (?:uma )?senha)?$/i, /senha|prote[jg]|bloque/i],
  ["number", /^(?:numera|numerar) las páginas (?:de un|del|de este|de mi) pdf$|^(?:pon|poner|añade|añadir|agrega|agregar) números de página (?:a un|al|a este|a mi|en el|en un) pdf$/i],
  ["number", /^(?:numérote|numéroter) les pages (?:d'un|du|de ce|de mon) pdf$|^(?:ajoute|ajouter|mets|mettre) (?:des|les) numéros de page (?:à un|au|à ce|à mon|sur le|sur un) pdf$/i],
  ["number", /^(?:füge )?seitenzahlen (?:in|zu|auf) (?:ein|einem|das|dem|dieses|diesem|mein|meinem) pdf(?: einfügen| hinzufügen| hinzu| setzen| ein)?$|^(?:nummeriere )?die seiten (?:eines|des|dieses|meines) pdfs?(?: nummerieren)?$/i],
  ["number", /^(?:numera|numerare) le pagine (?:di un|del|di questo|del mio) pdf$|^(?:aggiungi|aggiungere|metti|mettere|inserisci) (?:i )?numeri di pagina (?:a un|al|a questo|al mio|nel|sul) pdf$/i],
  ["number", /^(?:numere|numerar) as páginas (?:de um|do|deste|desse|do meu) pdf$|^(?:adicione|adicionar|coloque|colocar|ponha) números de página (?:em um|no|neste|nesse|no meu|ao) pdf$/i],
];

const whole = words => new RegExp(`^${words}$`, "i"), ITS = smaller(THIS, LIMIT).map(whole), BARE = /^(?!compress).*\b(?:it|this|that)\b(?! (?:file|document|attachment|scan)\b)/i;
/** "Lock it" alone may be about the door: a password has to be meant, or a file. */
const ITS_LOCK = guard(THIS).map(whole), LOCK_MEANT = /pass ?(?:word|code)|encrypt|\b(?:file|document|attachment|scan)\b/i, ITS_NUMBERS = [`(?:add|put(?: in)?|insert|include) ${THE_NUMBERS}`, ...number(`(?:${THIS}|(?:the |all (?:the )?|its |every |each )?pages?)`)].map(whole);
/** PDF-PICTURES-1, about the PDF in the chat: "watermark it", "turn it into pictures", "rotate page 2". */
const ITS_PAGES = `(?:${THIS}|(?:the |all (?:the )?|all of the |its |every |each )?pages?)`, ITS_STAMP = [`(?:add|put(?: in| on)?|insert|use|make) ${MARK}${SAYING}${SO}`, ...stamp(ITS_PAGES)].map(whole);
const ITS_HIDE = [...hide(ITS_PAGES), `(?:black(?:ing)?[ -]?out|redact|censor) (?<gone>(?!and\\b|the (?:windows?|lights?|sun)\\b).{2,80}?)${ALSO}`, `(?:hide|mask|cover up) (?<gone>${PRIVATE})${ALSO}`].map(whole);
const ITS_SHOTS = [...shots(THIS), `(?:turn|convert|change|make|save|export|get) (?:${EACH}|the pages?|${PART}) (?:${KIND} )?${PICTURES}`].map(whole);
const ITS_TURN = [`(?:rotate|turn|flip|straighten)(?: around)? (?:(?:${PART}|${EACH}) ${IN} )?${THIS} (?:around|over|upright|sideways|upside down|the right way up)`, `rotate (?:(?:${PART}|${EACH}) ${IN} )?${THIS}`,
  `(?:rotate|turn|flip|straighten|delete|remove|take out|extract|split off|save only|keep only|move) ${PART}(?: ${IN} ${THIS})?(?: (?:around|over|upright|sideways|upside down|the right way up))?`, wrongWay(`(?:${THIS}|${PART}(?: ${IN} ${THIS})?)`)].map(whole);
const NUMBER_WORDS = Object.freeze({ one: 1, two: 2, three: 3, four: 4, five: 5, first: 1, second: 2, third: 3, last: -1 });
/** The pages that were named, from 1, the last one as -1: "pages 2 to 4 and 7", "the first two pages". */
export function pdfPagesIn(content) {
  const text = String(content ?? "").toLowerCase(), digit = word => NUMBER_WORDS[word] ?? Number(word), out = new Set();
  const list = /\bpages? ((?:\d+|one|two|three|four|five)\b(?:(?:\s*(?:,|&|-|–|\band\b|\bto\b|\bthrough\b)\s*)+\d+\b)*)/.exec(text)?.[1];
  if (list) {
    for (const [, from, to] of list.matchAll(/(\w+)(?:\s*(?:-|–|to|through)\s*(\d+))?/g)) {
      if (!(digit(from) > 0)) continue; const start = digit(from), end = to ? Number(to) : start;
      for (let at = Math.min(start, end); at <= Math.max(start, end) && out.size < 500; at++) out.add(at);
    }
    return [...out];
  }
  const [, which, many] = /\b(first|second|third|last) (?:(\d+|two|three|four|five) )?pages?\b/.exec(text) ?? []; if (!which) return [];
  const count = which === "first" || which === "last" ? Math.min(500, many ? digit(many) : 1) : 1;
  for (let at = 0; at < count; at++) out.add(which === "last" ? at - count : digit(which) + at); return [...out];
}

/** "Under 5 MB" in bytes. A mail service counts a million to the megabyte or a little more, so this is the safe side. */
const limitIn = text => { const [, count, unit] = /(\d+(?:[.,]\d+)?) ?(mb|megabytes?|megs?|kb|kilobytes?|k)\b/i.exec(text) ?? []; return count ? Math.round(parseFloat(count.replace(",", ".")) * (/^m/i.test(unit) ? 1e6 : 1e3)) : 0; };

/**
 * @param here is there a PDF in the chat, which "compress this file" can mean?
 * @returns {{task: ""|"photos"|"join"|"sign"|"fill"|"pages"|"unlock"|"smaller"|"guard"|"number"|"stamp"|"pictures"|"hide", under?: number, words?: string, kind?: "jpg"|"png", find?: "email"|"phone"|"number"} | null}
 */
export function parsePdfRequest(content, { here = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 200 || !here && !/\bpdf|\bsign(?:ature)?\b/i.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, "");
  const smallerAsk = () => { const under = limitIn(plain); return under ? { task: "smaller", under } : { task: "smaller" }; };
  // "Make it smaller" may be about her answer. "Compress it", "this file" and "under 5 MB" are not.
  if (here && (limitIn(plain) || !BARE.test(plain)) && ITS.some(form => form.test(plain))) return smallerAsk();
  if (here && LOCK_MEANT.test(plain) && ITS_LOCK.some(form => form.test(plain))) return { task: "guard" };
  if (here && /page|number the/i.test(plain) && ITS_NUMBERS.some(form => form.test(plain))) return { task: "number" };
  const stampAsk = hit => ({ task: "stamp", ...stampWords(hit) }), hideAsk = hit => ({ task: "hide", ...goneWords(hit.groups?.gone) }), shotsAsk = () => ({ task: "pictures", ...PNG.test(plain) && { kind: "png" } });
  if (here) {
    for (const form of ITS_STAMP) { const hit = form.exec(plain); if (hit) return stampAsk(hit); }
    if (!/\bpdfs?\b/i.test(plain)) for (const form of ITS_HIDE) { const hit = form.exec(plain); if (hit) return hideAsk(hit); }
    if (ITS_SHOTS.some(form => form.test(plain))) return shotsAsk(); if (ITS_TURN.some(form => form.test(plain))) return { task: "pages" };
  }
  for (const [task, form] of ASKS) { const hit = form.exec(plain); if (hit) return task === "smaller" ? smallerAsk() : task === "stamp" ? stampAsk(hit) : task === "hide" ? hideAsk(hit) : task === "pictures" ? shotsAsk() : { task }; }
  for (const [task, form, also] of TONGUES) if (form.test(text) && (!also || also.test(text))) return task === "pictures" ? { task, ...PNG.test(text) && { kind: "png" } } : { task };
  return null;
}

/** PAPER-TALK-1: what is asked of the PDF that lies on the page, where "it" is enough: "sign it", "make it smaller", "a password". */
export function pdfFollow(content) {
  const plain = String(content ?? "").trim().replace(START, "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(END, "").replace(WISH, ""); if (!plain || plain.length > 120) return null;
  if (/^(?:add|put|place|insert)(?: in)? (?:my |a |the )?signature(?: (?:there|here|on (?:it|this|that|the (?:last |first )?page)))?$|^sign(?: (?:here|there))?$/i.test(plain)) return { task: "sign" }; if (/^(?:add|put|set|use)(?: in)? an? (?:password|passcode)$/i.test(plain)) return { task: "guard" };
  if (/^(?:write|type|put|add) (?:something|some words|some text|text|words|a note|the date|today's date|a date|my name)(?: (?:on|in|into) (?:it|this|that|the (?:\w+ )?page))?$|^fill (?:it|this|that) (?:in|out)$/i.test(plain)) return { task: "fill" };
  // "Remove my name" alone could be about what she remembers. Said of the PDF on the page it cannot.
  const gone = /^(?:delete|remove|erase|take out|get rid of) (.+)$/i.exec(plain)?.[1]; if (gone && PRIVATE_WHOLE.test(gone) && !/\b(?:data|info(?:rmation)?|details)$/i.test(gone)) return { task: "hide", ...goneWords(gone) };
  return parsePdfRequest(plain.replace(/\b(?:it|this|that)\b(?! (?:pdf|file|document|attachment|scan|page)\b)/i, "this pdf"), { here: true });
}

/** Does the owner mean the PDF in the chat? "Sign this PDF" does; "a PDF", "two PDFs" and photos are still to be chosen. */
export const meansThatPdf = (content, task = "") => task === "pictures" || task === "hide" ? !/\b(?:an?|another|some|several|two|three|multiple|many|other|different)(?: \w+)? pdf|\bpdfs\b/i.test(String(content ?? "")) : !/\b(?:an?|another|some|several|two|three|four|five|multiple|many|other|different|these|those|un|une|ein|eine|um)(?: \w+)? pdf|\bpdfs\b|\b(?:photos?|pictures?|images?|scans)\b/i.test(String(content ?? ""));

/** What she says. Whole sentences without the owner's words, so each has its translation. */
export const pdfAnswer = (task, here = false) => here ? ({
  smaller: "Your PDF is on the page. Pick a size there and save it as a new file. Yours stays as it is.",
  hide: "Your PDF is on the page. I cover the words you name on every page, and what is under a black box is not in the file you save. Look through the pages before you send it.",
  guard: "Your PDF is on the page. Type the password there twice and save a locked copy. Yours stays as it is.",
  number: "Your PDF is on the page. Choose where the numbers stand, then save it as a new file. Yours stays as it is.",
  pictures: "Your PDF is on the page. Choose the kind of picture there and save. Each page becomes one picture.",
  stamp: "Your PDF is on the page. Check the words there and put them across the pages, then save it as a new file. Yours stays as it is.",
  join: "Your PDF is on the page. Press Add files and choose the other one, then save them as one.",
  sign: "Go to the page that needs your name, then press Sign.",
  fill: "Press Write, Today's date or Tick, then drag it to its place.",
})[task] ?? "Your PDF is open on the page. What you save there is a new file, so yours stays as it is." : ({
  pictures: "Here is the page. Choose the PDF, then the kind of picture. Each page becomes one picture.",
  stamp: "Here is the page. Choose the PDF, then the words that go lightly across every page, such as DRAFT or COPY.",
  hide: "Here is the page. Choose the PDF, then type the words nobody should read, or draw over them. What is under a black box is not in the file you save.",
  smaller: "Here is the page. Choose the PDF, and I show you how small it can get before you save it.",
  join: "Here is the page. Choose the PDFs and photos that belong together, put the pages in order, and save them as one.",
  photos: "Here is the page. Choose your photos, put them in order, and save them as one PDF.",
  sign: "Here is the page. Choose the PDF, then draw your signature or type your name, and move it to where it belongs.",
  fill: "Here is the page. Choose the PDF, then put words, a date or a tick where they belong.",
  pages: "Here is the page. Choose the PDF, then turn, move or remove its pages, or save only some of them.",
  unlock: "Here is the page. Choose the PDF and type its password there. What you save then has no password.",
  guard: "Here is the page. Choose the PDF and type a password twice. The copy you save opens only with it.",
  number: "Here is the page. Choose the PDF, then where the page numbers stand. They follow when you move or remove pages.",
})[task] ?? "Here is the page for your PDFs. Put several together, change their pages, fill one in or sign it. The files stay on this device.";
