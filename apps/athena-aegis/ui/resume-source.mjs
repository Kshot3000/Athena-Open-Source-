/**
 * RESUME-1: when a resume is to be made, what she says, and how her model is
 * asked to word a part of it better. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName } from "./proper.mjs";
import { points } from "./resume-layout.mjs";
import { tellsResume } from "./resume-talk.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|today|now|quickly|from scratch|real quick|with me|with you|together))*[.?!\s]*$/i;
const NOUN = "(?:r[ée]sum[ée]|cv|c\\.v\\.|curriculum(?: vitae)?)";
const WISH = "(?:(?:can|could|would|will) (?:you|we|i)(?: please)?(?: help me)?(?: to)? |(?:i|we)(?:'d like| would like| want| need| have| wanna)(?: you)? to |help me (?:to )?|let's |let us |let me |please )?";
const LOOKS = "(?:(?:good|great|nice|simple|quick|professional|modern|basic|better|clean|short|new|proper|decent|strong|one[- ]page|printable|first) ){0,3}";
const MAKE = new RegExp(`^(?:${WISH}(?:make|create|write|build|prepare|put together|start|begin|do|draft|design|type up)(?: (?:me|us))?|(?:i|we)(?:'d like| would like| want| need)|(?:can|could|may) i (?:have|get)|give me) (?:a |an |my |the |our |another )?${LOOKS}${NOUN}(?<rest> .*)?$`, "i");
const GO_ON = new RegExp(`^${WISH}(?:update|edit|change|work on|continue|continue with|go on with|finish|finish up|redo|fill in|fill out) (?:my |the |our )?${NOUN}$|^(?:can|could|will|would) you help(?: me)? (?:with|on) (?:my|a|the) ${NOUN}$|^(?:i need )?help(?: me)? (?:with|on) (?:my|a|the) ${NOUN}$`, "i");
const OPEN = new RegExp(`^(?:${WISH}(?:open|see|look at|show(?: me)?|pull up|bring up|go to|go back to)|where is|where's) (?:my |the )?${NOUN}$`, "i");
const PAGE = new RegExp(`^(?:(?:open|show(?: me)?|start|go to|pull up|use)(?: the| your| my| a)? )?${NOUN} (?:maker|builder|page|tool|creator|editor|generator)$|^\\/resume$`, "i");
/** "for a job as a nurse", "for a cashier job", "for the bakery": only the plain ones. */
const FOR = /^ (?:for|as) (?:(?:a|an|the|my) )?(?:(?:new|first|next|good|part[- ]time|full[- ]time|summer) )*(?:job|jobs|position|work|interview|job interview|application|job application|job search)$/i;
const FILE = /^ (?:(?:in|as|for) )?(?:a |an )?(?:microsoft )?(?:word|pdf|document)(?: (?:document|file|format))?$/i;
const AS = /^ (?:for (?:(?:a|an|my) )?(?:new )?(?:job|position|work) as (?:a|an) |as (?:a|an) |for (?:a|an) )(?<title>\p{L}[\p{L} '-]{1,40}?)(?: (?:job|position|role))?$/iu;
const MORE = /\b(?:with|who|that|which|and|but|because|years?|experience|example|sample|template|friend|son|daughter|person|student|teenager|kid|someone|somebody|website|company)\b/i;

/** The other languages of the app, in their short forms. */
const TONGUES = [
  /^(?:bitte )?(?:(?:kannst du |könntest du )?(?:mir )?(?:mach|mache|erstell|erstelle|schreib|schreibe)(?: mir)?|ich (?:brauche|möchte|will)|hilf mir (?:bei|mit)) (?:bitte )?(?:einen|meinen|meinem|dem|den|einem) (?:neuen |guten )?lebenslauf(?: (?:machen|erstellen|schreiben))?$|^(?:kannst du |könntest du )?(?:mir )?(?:einen|meinen) lebenslauf (?:machen|erstellen|schreiben)$|^lebenslauf (?:erstellen|schreiben|machen)$/iu,
  /^(?:por favor,? )?(?:(?:puedes |quiero |necesito |ayúdame a |ayudame a )?(?:hacer(?:me)?|haz(?:me)?|crea(?:r|me)?|créame|escribir|escribe|escríbeme|preparar?)|quiero|necesito|ayúdame con|ayudame con) (?:un |mi |el )?(?:nuevo )?(?:curr[ií]cul(?:um|o)(?: vitae)?|cv|hoja de vida)$/iu,
  /^(?:(?:peux-tu |tu peux |je veux |je voudrais |aide-moi à )?(?:faire|fais(?:-moi)?|cré(?:e|er)(?:-moi)?|écri(?:s|re)(?:-moi)?|prépare(?:r|-moi)?)|je veux|je voudrais|il me faut|j'ai besoin d'|aide-moi (?:avec|pour)) ?(?:un |mon |le )?(?:nouveau )?(?:cv|curriculum(?: vitae)?)$/iu,
  /^(?:per favore,? )?(?:(?:puoi |voglio |vorrei |aiutami a )?(?:far(?:e|mi)|fa(?:i|mmi)|crea(?:re|mi)?|scriv(?:i|ere|imi)|prepara(?:re|mi)?)|voglio|vorrei|mi serve|aiutami con) (?:un |il |il mio )?(?:nuovo )?(?:curriculum(?: vitae)?|cv)$/iu,
  /^(?:por favor,? )?(?:(?:você pode |pode |quero |preciso |me ajude a )?(?:fazer|faça|faz|criar?|crie|escrever|escreva|preparar?|prepare)(?: para mim)?|quero|preciso de|me ajude com) (?:um |meu |o meu )?(?:novo )?(?:curr[ií]cul(?:o|um)(?: vitae)?|cv)$/iu,
];
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);

/** @param here one was begun in the app, so "open my resume" means that one
 * @returns { title? } when a resume is to be made or gone on with, else null. Looking for a file and questions about resumes are not. */
export function parseResumeRequest(content, { here = false } = {}) {
  const raw = String(content ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 600) return null;
  // "Make me a resume, my name is John Smith and I worked at Target": the page opens, and the rest goes onto it.
  const facts = /^(.{6,90}?)(?:[,.:;!]+| and) ?(?=(?:my name is|i(?:'m| am| was| worked| work| have| live| went| graduated|'ve)|my (?:email|phone|number|address)) )(.+)$/i.exec(raw);
  if (facts) { const wish = parseResumeRequest(facts[1], { here: false }); return wish && tellsResume(facts[2]) ? { ...wish, facts: facts[2] } : null; }
  if (raw.length > 140) return null;
  const said = raw.replace(START, "").replace(END, "");
  if (PAGE.test(said) || here && OPEN.test(said) || GO_ON.test(said) || TONGUES.some(tongue => tongue.test(said))) return {};
  const made = MAKE.exec(said); if (!made) return null;
  const rest = made.groups.rest ?? ""; if (!rest || FOR.test(rest) || FILE.test(rest)) return {};
  // "Make a resume for John Smith": the page opens with that name on it.
  const whose = /^ for (\p{L}[\p{L}'.-]*(?: \p{L}[\p{L}'.-]*){1,3})$/iu.exec(rest)?.[1]; if (whose && isFirstName(whose.split(" ")[0])) return { facts: `my name is ${/\p{Lu}/u.test(whose) ? whose : whose.replace(/(?<![\p{L}'])\p{L}/gu, one => one.toUpperCase())}` };
  // "For Maria Lopez, nurse": the name and the job.
  const both = /^ for (\p{Lu}[\p{L}'.-]*(?: \p{Lu}[\p{L}'.-]*){1,2}), (?:an? |the )?(\p{L}[\p{L} ]{2,30})$/u.exec(rest); if (both && isFirstName(both[1].split(" ")[0])) return { title: capital(both[2]), facts: `my name is ${both[1]}` };
  const title = AS.exec(rest)?.groups.title;
  // With more than that to say, her model writes one from it in the chat.
  return title && !MORE.test(title) && title.split(" ").length < 4 ? { title: capital(title) } : null;
}
export const resumeAnswer = (_, { begun = false } = {}) => begun ? "Here is your resume, as you left it." : "Here is your resume page. Write what you know and the finished page grows with it. It stays on this device.";

// ── "Word it better" ─────────────────────────────────────────
const RULES = "Keep every fact of the notes, how long and how well included, and add none: where the notes are short, the lines stay short. No new people, places, numbers, results, tools or praise. Correct the spelling. Write in the language of the notes.";
/** What her editor is asked. `kind` is "did" (what was done in a job) or "about" (the lines at the top). */
export function betterPrompt(kind, text, { role = "", at = "" } = {}) {
  const job = [role.trim(), at.trim()].filter(Boolean).join(", ");
  return kind === "did"
    ? `Turn these notes about a job${job ? ` (${job})` : ""} into lines for a resume. One short line for each thing that was done, each starting with a strong verb, without "I" and without a dash or number in front. ${RULES}\n\nNotes:\n${points(text).join("\n")}`
    : `Turn these notes into the short profile at the top of a resume: two or three plain, confident sentences without "I" or "my". ${RULES}\n\nNotes:\n${String(text).trim()}`;
}
const numbers = text => new Set(String(text).match(/\d+/g) ?? []);
/** Her wording ready for the field, or null when it is none: empty, far too long, or with a number the owner never wrote. */
export function checkBetter(kind, answer, from) {
  const plain = String(answer ?? "").replace(/\*\*|__|`/g, "").replace(/^\s*(?:notes|profile|resume|lines?)\s*:\s*/i, "").trim(), had = numbers(from);
  const better = kind === "did" ? points(plain).map(line => line.replace(/^([^.!?]+)\.$/, "$1")).join("\n") : plain.replace(/\s+/g, " ");
  if (!better || better.length > Math.max(300, from.length * 4) || [...numbers(better)].some(number => !had.has(number))) return null;
  return better;
}
