/**
 * SPREADSHEET-1: when the page is asked for, and what she says. Whole sentences
 * only. A sheet about something ("a spreadsheet for my party") is written by the
 * Studio, and "open budget.xlsx" on a PC is a file to look for.
 */
import { RegExp } from "./kept-pattern.mjs";
const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|today|now|real quick|quickly|here))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?(?:help me )?(?:to )?|(?:i|we)(?:'d like| would like| want| wanna| need|'d love| have)(?: you)?(?: to)? |help me (?:to )?|let's |let us |let me |how (?:do|can|would) i |please )+/i;
const FILE = "(?:excel (?:file|sheet|spreadsheet|document|workbook)|spread ?sheet(?: file)?|xlsx(?: file)?|csv(?: file)?|work ?book|excel spread ?sheet)", ONE = "(?:(?:a|an|the|my|this|that|another|one of my|some) )?";
const ASKS = [
  [`(?:open|edit|change|view|read|look at|load|import|work on|fix|show me|see) ${ONE}${FILE}s?(?: (?:in|with) (?:you|athena))?`, "file"],
  [`(?:(?:make|create|start|begin|open|give|get|do|build)(?: (?:me|us))? )?(?:a |an |the )?(?:new |blank |empty |plain |fresh )+${FILE}`, "fresh"],
  [`(?:make|create|start|begin|build)(?: (?:me|us))? (?:a |an )?${FILE}`, "fresh"],
  [`(?:open|edit|change|view|save|use|make) ${ONE}${FILE}s? without (?:excel|microsoft|office|microsoft office)`, "file"],
  ["(?:split|share|divide|settle)(?: up)? (?:the |our |my )?(?:trip|travel|vacation|holiday|group|shared|party|weekend) (?:costs|expenses|bills|spending|money) (?:in|on|with) a (?:spread ?sheet|table|sheet)", "shared"],
  ["(?:make|create|start|open|give)(?: me| us)? a (?:spread ?)?sheet (?:to|for|that) (?:split(?:s|ting)?|shar(?:e|es|ing)|divid(?:e|es|ing)) (?:up )?(?:the |our |my )?(?:trip |travel |vacation |holiday |group |party |weekend )?(?:costs|expenses|bills)", "shared"],
  ["(?:open |make |start |create |give me |show me )?(?:me )?(?:a |an |the |my )?(?:shared (?:costs|expenses)|cost splitting|expense splitting|who owes (?:who|whom|what)) (?:spread ?)?sheet", "shared"],
  ["(?:open |make |start |create |give me |show me )?(?:me )?(?:a |an |the |my )?(?:time ?sheet|hours and pay(?: sheet)?|(?:work(?:ing)? )?hours (?:spread ?)?sheet|pay ?sheet)", "hours"],
].map(([words, to]) => [new RegExp(`^${words}$`, "i"), to]);
const TONGUES = [
  /^(?:quiero |puedes |podrías )?(?:abre|abrir|edita[r]?) (?:una?|la|el|mi) (?:hoja de cálculo|(?:archivo|hoja) (?:de )?excel)$/iu, /^(?:je veux |peux-tu |tu peux )?(?:ouvre|ouvrir|modifie[r]?) (?:une?|la|le|mon|ma) (?:feuille de calcul|tableur|(?:fichier|tableau|feuille) excel)$/iu,
  /^(?:ich möchte |kannst du |bitte )?(?:öffne|bearbeite)? ?(?:eine|die|meine) (?:neue |leere )?(?:tabelle|excel-?(?:datei|tabelle)|tabellenkalkulation)(?: (?:öffnen|bearbeiten))$/iu, /^(?:öffne|bearbeite) (?:eine|die|meine) (?:excel-?(?:datei|tabelle)|tabellenkalkulation)$/iu,
  /^(?:voglio |puoi )?(?:apri(?:re)?|modifica(?:re)?) (?:un|il|la|mio|il mio) ?(?:foglio (?:di calcolo|excel)|file (?:di )?excel)$/iu, /^(?:quero |você pode |pode )?(?:abra|abrir|abre|edita[r]?|edite) (?:uma?|a|o|minha|meu) (?:planilha(?: (?:do )?excel)?|arquivo (?:do )?excel)$/iu,
];
/** A table is in this chat, so "it" is that one. */
const HERE = /^(?:(?:open|edit|change) (?:it|this|that|(?:this|that|the|my) (?:file|table|sheet|spread ?sheet|excel file))(?: (?:in|with) (?:the )?spread ?sheets?(?: page)?)?|(?:let me |i want to )?(?:edit|change) (?:it|this|the (?:file|table|sheet|spread ?sheet)) myself|make changes(?: (?:to|in) (?:it|this|the (?:file|table|sheet|spread ?sheet)))?)$/i;
/** @param here whether an Excel or CSV file is in this chat  @returns {{here?: true, fresh?: true, ready?: "shared"|"hours"} | null} an empty one opens the page */
export function parseSheetRequest(content, { here = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /\n/.test(raw)) return null; const text = raw.replace(START, "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, ""); if (here && (HERE.test(text) || HERE.test(plain))) return { here: true };
  const to = ASKS.find(([form]) => form.test(plain))?.[1] ?? (TONGUES.some(form => form.test(text)) ? "file" : null); return !to ? null : to === "file" ? {} : to === "fresh" ? { fresh: true } : { ready: to };
}
/** @param open whether a sheet is already there */
export function sheetAnswer({ fresh, ready, here } = {}, { open = false } = {}) {
  if (here) return "Here it is, to change as you like. Your own file stays as it is until you save over it.";
  if (ready === "shared") return "Here is a sheet for shared costs. Write what was paid and by whom, and it says who gets money back."; if (ready === "hours") return "Here is a sheet for hours and pay. Write the pay for one hour and your hours, and it adds up the rest.";
  if (fresh) return open ? "Here is an empty sheet. The one you had open is under Open another." : "Here is an empty sheet. It does the sums, and saves as an Excel file."; return open ? "Here is the sheet you had open. Open another takes a different file." : "Choose your Excel or CSV file, and you can change it here. It stays on this device.";
}
