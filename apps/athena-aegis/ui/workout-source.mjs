/**
 * WORKOUT-1: when a workout is asked for, and what she says. Whole sentences
 * only: a plan for the week, a sore knee or "is yoga good for me" are questions
 * for her model, not something to jump up for.
 */
import { minutesFor } from "./workout-plan.mjs";

const NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const N = `(?:\\d{1,2}|${[...NUMBERS].reverse().join("|")}|thirty)`, LONG = `(?:${N}[- ]?(?:minutes?|mins?))`;
const HOW = "(?:quick|short|little|simple|guided|good|easy|gentle|light|soft|calm|slow|relaxing|quiet|silent|low[- ]impact|no[- ]jumping|beginners?'?s?|senior|hard|intense|tough|full[- ]body|whole[- ]body|total[- ]body|body[- ]?weight|home|at[- ]home|morning|evening|bedtime|daily|office|desk|chair|seated|sitting|standing|no[- ]equipment)";
const WHAT = "(?:work ?outs?(?: (?:session|video))?|exercises|exercise (?:session|break|class)|stretch(?:es|ing)?(?: (?:session|break|exercises|class))?|desk break|fitness (?:session|class)|movement break)";
const VERB = "(?:start|begin|do|open|give me|show me|let'?s (?:do|start|try|begin)|let us do|i want(?: to (?:do|start|try))?|i'd like(?: to (?:do|start|try))?|i need|i feel like|time for|lead me through|guide me through|take me through|walk me through|talk me through|coach me through|run me through|put on|help me (?:do|with)|lead|make me)";
const WITH = "(?: (?:with (?:me|you|no equipment)|without (?:any )?(?:equipment|jumping|weights)|(?:right )?now|today|at home|(?:in|on) (?:a|my|the) chair|sitting down|while sitting|at (?:my|the) desk|in (?:my|the) (?:office|room|living room)|for (?:beginners|seniors|older people|old people|my (?:mom|mum|dad|grandma|grandpa|mother|father))|before (?:bed|sleep|work)|to wake up))*";
const ASKED = new RegExp(`^(?:${VERB} )?(?:a |an |some |the |my |your )?(?:(?:${HOW}|${LONG}(?: (?:of|for))?),? (?:and )?)*${WHAT}(?: for ${LONG})?${WITH}(?: for ${LONG})?$`);
const TOGETHER = new RegExp(`^(?:(?:let'?s|let us|i want to|i wanna|i'd like to|i need to|help me(?: to)?|come|time to|make me|get me to) )?(?:work ?out|exercise|stretch|do (?:some )?(?:sports?|fitness))(?: a (?:bit|little))?(?: together)?${WITH}(?: for (?:a (?:bit|while)|${LONG}))?${WITH}$`);
// The other languages: the plain form, with the minutes.
const ELSEWHERE = [
  /^(?:(?:haz|hagamos|dame|empieza|empecemos|inicia|quiero(?: hacer)?|vamos a hacer|muéstrame) )?(?:(?:un|una|unos|mi) )?(?:entrenamiento|sesión de ejercicios?|ejercicios?|estiramientos)(?: (?:suaves?|en (?:una|la) silla|en casa))?(?: de (\d{1,2}) minutos)?(?: (?:en (?:una|la) silla|en casa|conmigo))*$/u,
  /^(?:(?:fais|faisons|donne-moi|commence|commençons|lance|je veux(?: faire)?|on fait|montre-moi) )?(?:(?:une?|des|mes|quelques) )?(?:séance (?:de sport|de gym|d'exercices)|entraînement|exercices|étirements)(?: (?:doux|douce|faciles?|sur (?:une|la) chaise|à la maison))*(?: (?:de|pendant) (\d{1,2}) minutes)?(?: (?:sur (?:une|la) chaise|à la maison|avec moi))*$/u,
  /^(?:(?:mach|machen wir|starte|gib mir|beginne|ich (?:will|möchte)|zeig mir|lass uns) )?(?:(?:ein|eine|einen|das|mein|ein paar) )?(?:(?:kurzes?|leichtes?|sanftes?|ruhiges?) )?(?:(\d{1,2})[- ]minuten[- ]?)?(?:workout|training|stuhlgymnastik|gymnastik|dehnübungen|übungen)(?: (?:im sitzen|auf (?:dem|einem) stuhl|zu hause|mit mir|machen))*$/u,
  /^(?:(?:fai|facciamo|dammi|inizia|iniziamo|voglio(?: fare)?|vorrei(?: fare)?|mostrami) )?(?:(?:un|una|degli|gli|il mio) )?(?:allenamento|esercizi|ginnastica|stretching|allungamenti)(?: (?:leggero|leggeri|dolce|dolci|a casa|(?:su una|sulla) sedia))*(?: (?:di|per) (\d{1,2}) minuti)?(?: (?:(?:su una|sulla) sedia|a casa|con me))*$/u,
  /^(?:(?:faz|faça|vamos fazer|me dê|dê-me|comece|começar|quero(?: fazer)?|mostre) )?(?:(?:um|uma|uns|meu) )?(?:treino|exercícios|ginástica|alongamentos?)(?: (?:leves?|suaves?|em casa|na cadeira))*(?: de (\d{1,2}) minutos)?(?: (?:na cadeira|em casa|comigo))*$/u,
];
const numberOf = word => /^\d/.test(word) ? Number(word) : word === "thirty" ? 30 : NUMBERS.indexOf(word) + 1;
function kindOf(text) {
  if (/\b(?:seniors?|older|old|mom|mum|dad|mother|father|grandma|grandpa)\b|\bchair\b|\bseated\b|\bsitting\b|\bdesk\b|\boffice\b|\bsilla\b|\bchaise\b|stuhl|\bsitzen\b|\bsedia\b|\bcadeira\b/.test(text)) return "chair";
  if (/\bstretch|estiramiento|étirement|dehnübung|stretching|allungament|alongament/u.test(text)) return "stretch";
  if (/\b(?:gentle|easy|light|soft|calm|slow|relaxing|quiet|silent|low[- ]impact|jumping|beginners?'?s?|before (?:bed|sleep)|suaves?|doux|douce|faciles?|leichtes?|sanftes?|ruhiges?|legger[oi]|dolc[ei]|leves?)\b/u.test(text)) return "gentle";
  return "strong";
}
/** @returns {{ kind: string, minutes: number, look?: boolean } | null} */
export function parseWorkoutRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 110 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?/, "").replace(/,? (?:please|por favor|bitte|s'il te plaît|per favore)$/u, "");
  if (/^\/(?:workout|stretch)$/.test(text)) return { kind: text === "/stretch" ? "stretch" : "strong", minutes: minutesFor(NaN, text === "/stretch" ? "stretch" : "strong") };
  const abroad = ELSEWHERE.map(form => form.exec(text)).find(Boolean); if (!abroad && !ASKED.test(text) && !TOGETHER.test(text)) return null;
  // "Exercises" alone could be for school.
  if (/^(?:the |some |my |open |show me |give me |exercises|übungen|ejercicios?|exercices|esercizi|exercícios)*$/u.test(text)) return null;
  const said = abroad ? abroad[1] : new RegExp(`\\b(${N})[- ]?(?:minutes?|mins?)\\b`).exec(text)?.[1], kind = kindOf(text);
  const wish = { kind, minutes: minutesFor(said ? numberOf(said) : NaN, kind) };
  // "Show me your workouts" wants to choose, not to jump up.
  return /^(?:open|show me) |^(?:the |my )?workouts$/.test(text) ? { ...wish, look: true } : wish;
}
export const CARE = "Stop if your chest hurts, you feel dizzy or a joint hurts.";
export const workoutAnswer = ({ kind, minutes, look }) => look ? "Here are the workouts. Pick one and press Start." : `${{ strong: `Let's move for ${minutes} minutes. You need nothing but some room.`, gentle: `Let's move gently for ${minutes} minutes, with no jumping.`, chair: `Let's move for ${minutes} minutes in a chair.`, stretch: `Let's stretch for ${minutes} minutes, slowly.` }[kind]} ${CARE}`;
