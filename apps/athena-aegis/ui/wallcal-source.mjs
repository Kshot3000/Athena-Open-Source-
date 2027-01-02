/**
 * WALL-CAL-1: "Make me a 2027 calendar", "print a calendar for January", "a
 * photo calendar for next year". Only whole sentences about a calendar on
 * paper; what is on the owner's own calendar goes on to the Calendar as before.
 */
import { RegExp } from "./kept-pattern.mjs";
import { monthAt, yearToBegin } from "./wallcal-logic.mjs";
import { MONTHS } from "./named-days.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|well|now|um|uh)[, ]+)*(?:athena[,:]? )?(?:(?:(?:can|could|would|will) (?:you|we|i)|let's|let us|i(?:'d like| would like| want| need) to|we (?:want|need) to|i want you to|help me(?: to)?) )?(?:please )?/i, TAIL = /(?:,? (?:please|for (?:me|us)|now|today|athena|por favor|bitte|per favore|s'il te plaît|s'il vous plaît))*[.?!\s]*$/iu;
const NAMES = MONTHS.join("|"), WHEN = `(?:(?:the )?(?:whole |entire |full |new )?(?:year )?20\\d\\d|(?:the )?(?:whole |entire |full )?(?:next|this|coming|new|upcoming)(?: calendar)? (?:year|month)|the (?:whole |entire |full )?(?:year|month)|the next (?:12|twelve) months|(?:next |this )?(?:${NAMES})(?:,? (?:of )?(?:20\\d\\d|next year|this year))?)`;
const KIND = "(?:printable|printed|print|paper|blank|empty|new|nice|pretty|beautiful|simple|plain|cute|big|large|small|photo|picture|family|wall|kitchen|fridge|hanging|monthly|month|yearly|year|annual|full|custom|personal|personalized|personalised|own|free|one page|one-page|single page|12 month|12-month|twelve month|birthday|holiday|planning)";
/** What makes sure that paper is meant. */
const PAPER = /\b(?:print\w*|paper|blank|empty|photo|picture|wall|kitchen|fridge|hanging|one[- ]page|birthday)\b/i;
const ASK = new RegExp(`^(?:(make|create|design|build|print(?: out| off)?|generate|draw|prepare|put together|do|give|get|i need|i want|i'd like|i would like|we need|show|open|have)(?: (?:me|us))?(?: up| out)? )?(?:(a|an|the|my|our|some|another) )?(?:(${WHEN})(?:'s)? )?((?:${KIND},? )*)(?:(${WHEN})(?:'s)? )?(?:cal[ea]nd[ae]rs?|year planner|month planner)(?: (?:page|sheet|maker))?((?: .+)?)$`, "i");
const REST = [
  ["when", new RegExp(`^(?:for|of|starting(?: in| from| with)?|from|in|with) (${WHEN})(?=$|[ ,])`, "i")], ["when", new RegExp(`^(${WHEN})(?=$|[ ,])`, "i")],
  ["photos", /^(?:with|from|using|out of|of) (?:(?:all|some|a few|a couple) (?:of )?)?(?:(?:my|our|your|the|this|these|that|a|own|family|vacation|holiday) )*(?:photos?|pictures?|pics?|images?)(?: (?:on it|in it|on top|on every page|on each page|for each month|for every month))?(?=$|[ ,])/i],
  ["days", /^(?:with|and|showing|including) (?:(?:all|the|my|our|family|us|public|federal|some|everyone's|everybody's) )*(?:birthdays?|holidays?|events?|appointments?|important days|anniversar(?:y|ies))(?: (?:on it|in it|marked|filled in))?(?=$|[ ,])/i],
  ["squares", /^(?:with (?:big|large|empty|blank|wide) (?:squares|boxes|spaces)|with (?:room|space|a lot of space|lots of space|lots of room|plenty of room) (?:to write|for (?:notes|writing))(?: (?:in|on))?|(?:that )?(?:i|we) can write (?:on|in)|to write (?:on|in))(?=$|[ ,])/i],
  ["print", /^with (?:(?:my|our|all|the|everyone'?s?|family|kids'?|children'?s|friends'?|of|and|family's)[ ,]+){0,5}birthdays(?: (?:on|in) it)?(?=$|[ ,])/i],
  ["year", /^(?:(?:all )?on (?:one|a single|1) (?:page|sheet)|at a glance)(?=$|[ ,])/i],
  ["print", /^(?:(?:that )?(?:i|we) can |to |for |and |so (?:i|we) can )(?:print(?:ing)?(?: it)?(?: out)?|save(?: it)?|hang(?:ing)?(?: it)?(?: up)?|put(?: it)?(?: up)?)(?: (?:on|in) (?:the|my|our) (?:wall|fridge|kitchen|office|room|door|refrigerator))?(?=$|[ ,])/i],
  ["print", /^(?:for|on|to) (?:the |my |our )?(?:wall|fridge|kitchen|office|desk|family|refrigerator|home|house|classroom)(?=$|[ ,])/i],
];
const SHOW = /^(?:show|open|have)$/i;

function dateOf(text, now) {
  const said = text.toLowerCase().replace(/^the /, ""), year = /20\d\d/.exec(said), next = /next year|(?:new|coming|upcoming) year/.test(said), month = MONTHS.findIndex(name => new RegExp(`\\b${name}\\b`).test(said));
  if (/12 months|twelve months/.test(said)) return { start: { year: now.getFullYear(), month: now.getMonth() }, count: 12 };
  if (month >= 0) { let at = year ? Number(year[0]) : now.getFullYear() + (next ? 1 : 0); if (!year && !/year/.test(said) && month < now.getMonth()) at++; return { start: { year: at, month }, count: 1 }; }
  if (/month/.test(said)) return { start: monthAt({ year: now.getFullYear(), month: now.getMonth() }, /next|coming|upcoming/.test(said) ? 1 : 0), count: 1 };
  if (year) return { start: { year: Number(year[0]), month: 0 }, count: 12 };
  if (next) return { start: { year: now.getFullYear() + 1, month: 0 }, count: 12 }; if (/this/.test(said)) return { start: { year: now.getFullYear(), month: 0 }, count: 12 };
  return { start: yearToBegin(now), count: 12 };
}

/** The other five languages: a verb, the word for a calendar, and nothing around them that is not known. */
const TONGUES = [
  { locale: "es", ask: /^(?:haz(?:me)?|hacer|crea(?:me|r)?|créame|imprime(?:me)?|imprímeme|imprimir|quiero|necesito|diseña(?:me)?|prepara(?:me)?) (?:un |el |mi |nuestro )?(foto)?calendario(.*)$/iu, next: /año que viene|próximo año|año próximo|año nuevo/iu, month: /mes que viene|próximo mes/iu, photo: /foto/iu, free: /\b(?:de|del|para|el|la|en|con|mis|nuestras|nuestros|los|las|pared|imprimir|fotos?|cumpleaños|año|mes|familiar|familia|nevera|cocina|y|una|página|sola|blanco|mensual|anual)\b/giu },
  { locale: "fr", ask: /^(?:fais(?:-moi)?|faire|crée(?:-moi)?|créer|imprime(?:-moi)?|imprimer|je veux|je voudrais|il me faut|prépare(?:-moi)?) (?:un |le |mon |notre )?calendrier(.*)$/iu, next: /année prochaine|an prochain|nouvelle année/iu, month: /mois prochain/iu, photo: /photo/iu, free: /(?<!\p{L})(?:de|d'|du|pour|le|la|l'|en|avec|mes|nos|les|mur|mural|imprimer|à|photos?|anniversaires|année|mois|familial|famille|cuisine|et|sur|une|page|seule|vierge|mensuel|annuel)(?!\p{L})/giu },
  { locale: "de", ask: /^(?:mach(?:e)?(?: mir| uns)?|erstell(?:e)?(?: mir| uns)?|druck(?:e)?(?: mir| uns)?|gestalte(?: mir)?|ich (?:brauche|möchte|will)|bastel(?: mir)?) (?:einen |den |meinen |unseren )?(foto|wand|jahres|monats|familien|geburtstags)?kalender(.*)$/iu, next: /nächste[sn]? jahr|neue[sn]? jahr/iu, month: /nächste[nr]? monat/iu, photo: /foto|bild/iu, free: /(?<!\p{L})(?:für|von|vom|das|den|die|der|im|in|mit|meinen|unseren|unsere|meine|wand|zum|ausdrucken|drucken|aufhängen|fotos|bildern|geburtstagen|jahr|ganze|monat|küche|familie|und|auf|einer|seite|leeren|aus)(?!\p{L})/giu },
  { locale: "it", ask: /^(?:fa(?:mmi|i)?|fare|crea(?:mi)?|creare|stampa(?:mi)?|stampare|voglio|vorrei|mi serve|prepara(?:mi)?) (?:un |il |mio )?calendario(.*)$/iu, next: /anno prossimo|prossimo anno|anno nuovo|nuovo anno/iu, month: /mese prossimo|prossimo mese/iu, photo: /foto/iu, free: /(?<!\p{L})(?:di|del|della|dell'|dell|per|il|la|l'|le|in|con|mie|nostre|i|da|parete|muro|stampare|foto|compleanni|anno|mese|famiglia|cucina|e|su|una|pagina|sola|vuoto|mensile|annuale)(?!\p{L})/giu },
  { locale: "pt-BR", ask: /^(?:faça|faz|fazer|crie|cria|criar|imprima|imprime|imprimir|quero|preciso de|prepare)(?: para mim)? (?:um |o |meu )?calendário(.*)$/iu, next: /ano que vem|próximo ano|ano novo/iu, month: /mês que vem|próximo mês/iu, photo: /foto/iu, free: /(?<!\p{L})(?:de|do|da|para|o|a|em|com|minhas|nossas|as|os|parede|imprimir|fotos?|aniversários|ano|mês|família|cozinha|e|numa|uma|página|só|branco|mensal|anual)(?!\p{L})/giu },
];
function inTongue(text, now) {
  for (const { locale, ask, next, month, photo, free } of TONGUES) {
    const hit = ask.exec(text); if (!hit) continue; let rest = hit.at(-1) ?? "", wish = {}; if (photo.test(rest) || photo.test(hit.length > 2 ? hit[1] ?? "" : "")) wish.photos = true;
    const names = Array.from({ length: 12 }, (_, at) => new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(Date.UTC(2001, at, 5)).toLowerCase()), named = names.findIndex(name => new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, "iu").test(rest)), year = /20\d\d/.exec(rest)?.[0];
    if (month.test(rest)) wish = { ...wish, ...dateOf("next month", now) }; else if (named >= 0) wish = { ...wish, ...dateOf(`${MONTHS[named]}${year ? ` ${year}` : next.test(rest) ? " next year" : ""}`, now) }; else if (year) wish = { ...wish, ...dateOf(year, now) }; else if (next.test(rest)) wish = { ...wish, ...dateOf("next year", now) };
    rest = rest.replace(month, " ").replace(next, " ").replace(/20\d\d/, " "); if (named >= 0) rest = rest.replace(new RegExp(names[named], "iu"), " "); // Spanish and Italian begin alike, so the next language has a look too.
    if (!/[\p{L}\d]/u.test(rest.replace(free, " "))) return { start: yearToBegin(now), count: 12, ...wish };
  }
  return null;
}

/**
 * @param photo whether the chat has one, for "a calendar with this photo"
 * @returns {{ start: { year, month }, count: 1 | 12, look?, photos?, here? } | null}
 */
export function parseWallcalRequest(content, { now = new Date(), photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 200 || /\n/.test(raw)) return null;
  const text = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(COURTESY, "").replace(TAIL, ""), hit = ASK.exec(text); if (!hit) return inTongue(text, now);
  const [, verb = "", whose = "", early, kinds = "", late, after = ""] = hit; let rest = after.trim(), when = early ?? late, look = "", photos = /photo|picture/i.test(kinds), paper = PAPER.test(kinds) || /^print/i.test(verb);
  for (let step = 0; rest && step < 7; step++) {
    let found = null; for (const [what, form] of REST) { const got = form.exec(rest); if (!got) continue; if (what === "when") { if (when) continue; when = got[1]; } else if (what === "photos") photos = true; else if (what === "squares" || what === "year") look = what; if (what !== "when") paper = true; found = got[0]; break; }
    if (!found) return null; rest = rest.slice(found.length).replace(/^[, ]+/, "");
  }
  if (rest) return null;
  // "Show me my calendar", "open the calendar" and a bare "calendar for January" are about what is on it.
  if ((!verb || SHOW.test(verb) || /^(?:my|our|the)$/i.test(whose)) && !paper) return null; if (/^(?:do|get|have)$/i.test(verb) && !paper) return null; if (!verb && !/^an?$/i.test(whose)) { if (!/print|blank|wall|photo/i.test(kinds)) return null; }
  // "Open the wall calendar" is the page as it was left.
  if (SHOW.test(verb) && !when && /^(?:my|our|the)$/i.test(whose)) return null;
  if (!look && /one[- ]page|single page/i.test(kinds)) look = "year"; if (!look && /blank|empty/i.test(kinds)) look = "squares"; if (/^an?$/i.test(whose) && /\b(?:monthly|month)\b/i.test(kinds) && !when && !/12|twelve/.test(kinds)) when = "this month";
  const wish = { ...(when ? dateOf(when, now) : { start: yearToBegin(now), count: 12 }), ...(look && { look }), ...(photos && { photos: true, ...(photo && { here: true }) }) }; if (wish.look === "year" && wish.count === 1) delete wish.look; return wish;
}

/** What she says while the page opens. @param locale for the name of the month */
export function wallcalAnswer({ start, count, photos }, locale = "en-US") {
  if (count === 1) return `Here is ${new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(start.year, start.month, 15))} on a page of its own. Write your days into it, then save it and print it.`;
  return `Here is your calendar for ${start.year}. ${photos ? "Press Add photos to put your own on the pages." : "Add your photos and the birthdays you keep."} Then save it and print it.`;
}
