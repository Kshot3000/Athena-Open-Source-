/**
 * WORKOUT-1: when a workout is asked for, and what she says. Whole sentences
 * only: a plan for the week, a sore knee or "is yoga good for me" are questions
 * for her model, not something to jump up for.
 */
import { RegExp } from "./kept-pattern.mjs";
import { kindById } from "./workout-moves.mjs";
import { minutesFor } from "./workout-plan.mjs";

const NUMBERS = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
const N = `(?:\\d{1,2}|${[...NUMBERS].reverse().join("|")}|thirty)`, LONG = `(?:${N}[- ]?(?:minutes?|mins?))`;
const HOW = "(?:quick|short|little|simple|guided|good|easy|gentle|light|soft|calm|slow|relaxing|quiet|silent|low[- ]impact|no[- ]jumping|beginners?'?s?|senior|hard|intense|tough|full[- ]body|whole[- ]body|total[- ]body|body[- ]?weight|home|at[- ]home|morning|evening|bedtime|daily|office|desk|chair|seated|sitting|standing|no[- ]equipment)";
const WHAT = "(?:work ?outs?(?: (?:session|video))?|exercises|exercise (?:session|break|class)|stretch(?:es|ing)?(?: (?:session|break|exercises|class))?|desk break|fitness (?:session|class)|movement break|yoga(?: (?:session|class|stretches|poses|exercises))?|(?:cardio|hiit|aerobics|tabata)(?: (?:session|class|training))?|strength training)";
// WORKOUT-PARTS-1: "leg day", "abs", "stretch my back" went to her model, which only wrote about it.
const PART = "(?:legs?|lower[- ]body|thighs?|glutes?|butt|bum|booty|calf|calves|quads?|hamstrings?|hips?|abs?|abdominals?|core|stomach|belly|tummy|six[- ]pack|obliques?|waist|arms?|upper[- ]body|chest|shoulders?|biceps?|triceps?|pecs?|(?:lower |upper )?back|spine|neck|cardio|hiit|aerobics?|tabata)", PARTED = `${PART}(?:(?:,? and |, )(?:my |the )?${PART})*(?: muscles)?`;
const VERB = "(?:start|begin|do|open|give me|show me|let'?s (?:do|start|try|begin)|let us do|i want(?: to (?:do|start|try))?|i'd like(?: to (?:do|start|try))?|i need|i feel like|time for|lead me through|guide me through|take me through|walk me through|talk me through|coach me through|run me through|put on|help me (?:do|with)|lead|make me)";
const WITH = "(?:,? (?:with (?:me|you|no equipment)|(?:without|no) (?:any )?(?:equipment|jumping|weights)|(?:right )?now|today|at home|(?:in|on) (?:a|my|the) chair|sitting down|while sitting|at (?:my|the) desk|in (?:my|the) (?:office|room|living room)|for (?:beginners|seniors|older people|old people|my (?:mom|mum|dad|grandma|grandpa|mother|father))|for (?:my |the )?" + PARTED + "|before (?:bed|sleep|work)|to wake up))*";
const ASKED = new RegExp(`^(?:${VERB} )?(?:a |an |some |the |my |your )?(?:(?:${HOW}|${LONG}(?: (?:of|for))?|${PART}(?:[- ]day)?),? (?:and )?)*${WHAT}(?: for ${LONG})?${WITH}(?: for ${LONG})?$`);
const TOGETHER = new RegExp(`^(?:(?:let'?s|let us|i want to|i wanna|i'd like to|i need to|help me(?: to)?|come|time to|make me|get me to) )?(?:work ?out|exercise|stretch|do (?:some )?(?:sports?|fitness))(?: a (?:bit|little))?(?: together)?${WITH}(?: for (?:a (?:bit|while)|${LONG}))?${WITH}$`);
const LEAD = "(?:(?:let'?s|let us|i want to|i wanna|i'd like to|i need to|help me(?: to)?|time to|make me|get me to) )?";
const MY_PART = new RegExp(`^${LEAD}(?:(?:stretch(?: out)?|exercise|train|work ?out) (?:my |our |the )?|(?:work(?: on)?|strengthen|tone|loosen(?: up)?) (?:my |our ))${PARTED}(?: a (?:bit|little))?${WITH}(?: for ${LONG})?${WITH}$`);
const DAY = /^(?:(?:it's|it is|today is|today's) )?(?:legs?|arms?|chest|back|core|abs?|cardio|(?:upper|lower) body) day(?: today)?$/;
const HAVE = new RegExp(`^i(?:'ve| have)?(?: only| just)?(?: got| have)?(?: only| just| about)? ${LONG} (?:to (?:do )?|for )(?:a |an |some )?(?:(?:${HOW}|${PART}) )*(?:exercise|work ?out|stretch(?:ing)?|move)${WITH}$`);
const SWEAT = /^(?:make me sweat|get me (?:moving|sweating)|get my (?:heart|heart rate|blood) (?:up|going|pumping|flowing)|(?:help me |let's |i want to )?burn (?:some |a few )?calories(?: with me)?)$/;
// The other languages: the plain form, with the minutes.
const ELSEWHERE = [
  /^(?:(?:haz|hagamos|dame|empieza|empecemos|inicia|quiero(?: hacer)?|vamos a hacer|muéstrame) )?(?:(?:un|una|unos|mi) )?(?:entrenamiento|sesión de ejercicios?|ejercicios?|estiramientos)(?: (?:suaves?|en (?:una|la) silla|en casa))?(?: (?:de|para) (?:las? |los |el |mis? )?(?:piernas|glúteos|abdominales|abdomen|abdominal|brazos|pecho|hombros|espalda|cuello|cardio))?(?: de (\d{1,2}) minutos)?(?: (?:en (?:una|la) silla|en casa|conmigo))*$/u,
  /^(?:(?:fais|faisons|donne-moi|commence|commençons|lance|je veux(?: faire)?|on fait|montre-moi) )?(?:(?:une?|des|mes|quelques) )?(?:séance (?:de sport|de gym|d'exercices)|entraînement|exercices|étirements)(?: (?:doux|douce|faciles?|sur (?:une|la) chaise|à la maison))*(?: (?:de |pour (?:les? |la |mes |mon )?|des |du )(?:jambes|cuisses|fessiers|abdos|abdominaux|ventre|bras|épaules|dos|cou|cardio))?(?: (?:de|pendant) (\d{1,2}) minutes)?(?: (?:sur (?:une|la) chaise|à la maison|avec moi))*$/u,
  /^(?:(?:mach|machen wir|starte|gib mir|beginne|ich (?:will|möchte)|zeig mir|lass uns) )?(?:(?:ein|eine|einen|das|mein|ein paar) )?(?:(?:kurzes?|leichtes?|sanftes?|ruhiges?) )?(?:(\d{1,2})[- ]minuten[- ]?)?(?:(?:bein|po|bauch|arm|brust|schulter|rücken|nacken|cardio|ausdauer)[- ]?)?(?:workout|training|stuhlgymnastik|gymnastik|dehnübungen|übungen)(?: (?:für (?:die |den |meine |meinen )?(?:beine|po|bauch|arme|brust|schultern|rücken|nacken)|im sitzen|auf (?:dem|einem) stuhl|zu hause|mit mir|machen))*$/u,
  /^(?:(?:fai|facciamo|dammi|inizia|iniziamo|voglio(?: fare)?|vorrei(?: fare)?|mostrami) )?(?:(?:un|una|degli|gli|il mio) )?(?:allenamento|esercizi|ginnastica|stretching|allungamenti)(?: (?:leggero|leggeri|dolce|dolci|a casa|(?:su una|sulla) sedia))*(?: (?:di |per (?:le |gli |la |il |i )?|cardio)(?:gambe|glutei|addominali|addome|pancia|braccia|petto|spalle|schiena|collo)?)?(?: (?:di|per) (\d{1,2}) minuti)?(?: (?:(?:su una|sulla) sedia|a casa|con me))*$/u,
  /^(?:(?:faz|faça|vamos fazer|me dê|dê-me|comece|começar|quero(?: fazer)?|mostre) )?(?:(?:um|uma|uns|meu) )?(?:treino|exercícios|ginástica|alongamentos?)(?: (?:leves?|suaves?|em casa|na cadeira))*(?: (?:de |para (?:as |os |o |a |minhas |meus )?)(?:pernas|glúteos|abdominais|abdômen|barriga|braços|peito|ombros|costas|pescoço|cardio))?(?: de (\d{1,2}) minutos)?(?: (?:na cadeira|em casa|comigo))*$/u,
];
const numberOf = word => /^\d/.test(word) ? Number(word) : word === "thirty" ? 30 : NUMBERS.indexOf(word) + 1;
// Which part a word stands for, in the languages of her menus.
const MEANS = [
  ["legs", /\b(?:legs?|lower[- ]body|thighs?|glutes?|butt|bum|booty|calf|calves|quads?|hamstrings?|hips?)\b|piernas|glúteos|jambes|cuisses|fessiers|\bbein|\bpo\b|\bgambe|glutei|pernas/u],
  ["core", /\b(?:abs?|abdominals?|core|stomach|belly|tummy|six[- ]pack|obliques?|waist)\b|abdom|abdos|ventre|bauch|addom|pancia|barriga/u],
  ["arms", /\b(?:arms?|upper[- ]body|chest|shoulders?|biceps?|triceps?|pecs?)\b|brazos|pecho|hombros|\bbras\b|épaules|\barme\b|\barm-|brust|schulter|braccia|\bpetto|spalle|braços|peito|ombros/u],
  ["back", /\b(?:back|spine|neck)\b|espalda|cuello|\bdos\b|\bcou\b|rücken|nacken|schiena|\bcollo\b|costas|pescoço/u],
  ["cardio", /\b(?:cardio|hiit|aerobics?|tabata|calories|sweat|sweating|heart|blood)\b|get me moving|ausdauer/u],
];
const partsIn = text => MEANS.filter(([, words]) => words.test(text)).map(([part]) => part);
function kindOf(text) {
  if (/\b(?:seniors?|older|old|mom|mum|dad|mother|father|grandma|grandpa)\b|\bchair\b|\bseated\b|\bsitting\b|\bdesk\b|\boffice\b|\bsilla\b|\bchaise\b|stuhl|\bsitzen\b|\bsedia\b|\bcadeira\b/.test(text)) return "chair";
  // The moves for the neck are done sitting down.
  if (/\bneck\b|cuello|\bcou\b|nacken|\bcollo\b|pescoço/u.test(text)) return "chair";
  if (/\bstretch|\byoga\b|\bloosen|estiramiento|étirement|dehnübung|stretching|allungament|alongament/u.test(text)) return "stretch";
  if (/\b(?:gentle|easy|light|soft|calm|slow|relaxing|quiet|silent|low[- ]impact|jumping|beginners?'?s?|before (?:bed|sleep)|suaves?|doux|douce|faciles?|leichtes?|sanftes?|ruhiges?|legger[oi]|dolc[ei]|leves?)\b/u.test(text)) return "gentle";
  // Somebody's back is no place to begin at full effort.
  return partsIn(text).join() === "back" && !/\b(?:hard|intense|tough)\b/.test(text) ? "gentle" : "strong";
}
/** @returns {{ kind: string, minutes: number, parts?: string[], yoga?: boolean, look?: boolean } | null} */
export function parseWorkoutRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 110 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replaceAll(" & ", " and ").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?/, "").replace(/,? (?:please|por favor|bitte|s'il te plaît|per favore)$/u, "");
  if (/^\/(?:workout|stretch)$/.test(text)) return { kind: text === "/stretch" ? "stretch" : "strong", minutes: minutesFor(NaN, text === "/stretch" ? "stretch" : "strong") };
  const abroad = ELSEWHERE.map(form => form.exec(text)).find(Boolean); if (!abroad && ![ASKED, TOGETHER, MY_PART, DAY, HAVE, SWEAT].some(form => form.test(text))) return null;
  // "Exercises" alone could be for school.
  if (/^(?:the |some |my |open |show me |give me |exercises|übungen|ejercicios?|exercices|esercizi|exercícios)*$/u.test(text)) return null;
  const said = abroad ? abroad[1] : new RegExp(`\\b(${N})[- ]?(?:minutes?|mins?)\\b`).exec(text)?.[1], kind = kindOf(text);
  const parts = partsIn(text), own = kindById(kind).parts;
  // No stretch gets the heart going: her model can say so.
  if (parts.length && !parts.some(part => own[part])) return null;
  const wish = { kind, minutes: minutesFor(said ? numberOf(said) : NaN, kind), ...parts.length ? { parts: parts.filter(part => own[part]) } : {}, .../\byoga\b/.test(text) ? { yoga: true } : {} };
  // "Show me your workouts" wants to choose, not to jump up.
  return /^(?:open|show me) |^(?:the |my )?workouts$|^(?:yoga|cardio|hiit|aerobics|tabata|strength training)$|^(?:it's|it is|today)/.test(text) ? { ...wish, look: true } : wish;
}
export const CARE = "Stop if your chest hurts, you feel dizzy or a joint hurts.";
const FOR_PART = { legs: "It is for your legs.", core: "It is for your abs.", arms: "It is for your arms, chest and shoulders.", back: "It is for your back.", cardio: "It gets your heart going." };
export function workoutAnswer({ kind, minutes, parts = [], yoga, look, most }) {
  if (look) return "Here are the workouts. Pick one and press Start.";
  const first = { strong: `Let's move for ${minutes} minutes. You need nothing but some room.`, gentle: `Let's move gently for ${minutes} minutes, with no jumping.`, chair: `Let's move for ${minutes} minutes in a chair.`, stretch: `Let's stretch for ${minutes} minutes, slowly.` }[kind];
  return [most ? "I know no harder kind, so this one is longer." : "", yoga ? "I know no whole yoga class, only slow stretches, some of them from yoga." : "", first, ...parts.map(part => part === "back" && kind === "chair" ? "It is for your back and neck." : FOR_PART[part]), CARE].filter(Boolean).join(" ");
}
const CHANGE = "(?:(?:ok|okay|no(?! jumping)|and|now|but|actually|what about|how about|let's (?:do|try)|do|try|give me|can (?:you|we|i) (?:do|have|make it)|make it|make that|this time),? )*";
const AFTER = [
  ["harder", /^(?:a (?:bit|little) |much |even )?(?:harder|tougher|more intense|more difficult|something harder)$|^(?:that|it|this) (?:was|is) (?:too|so) easy$|^too easy$/],
  ["easier", /^(?:a (?:bit|little) |much )?(?:easier|gentler|lighter|less intense|something easier|gentle|quiet|(?:with )?no jumping|without jumping)$|^(?:that|it|this) (?:was|is) (?:too|so) (?:hard|much|difficult)$|^too hard$/],
  ["longer", /^(?:a (?:bit|little) |even )?longer$/], ["shorter", /^(?:a (?:bit|little) |even )?shorter$/],
  ["chair", /^(?:in|on|from|with) (?:a|my|the) chair$|^sitting(?: down)?$/], ["again", /^(?:(?:ok(?:ay)?,? )?(?:start(?: it)?|begin|let's (?:go|start|do it)|go|(?:i'm )?ready|do it)|again|another(?: one)?|one more|the same(?: again)?|(?:do )?(?:it|that) again|(?:one )?more)$/],
];
/**
 * What is said right after a workout: "make it easier", "10 minutes", "now my
 * legs", "again". `last` is { kind, minutes, parts } of the one on the page.
 * Returns the next one, like parseWorkoutRequest, or null.
 */
export function parseWorkoutFollow(content, last) {
  if (!last) return null;
  const text = String(content ?? "").trim().toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/,? (?:please|instead|then|this time|now)$/, "").replace(new RegExp(`^${CHANGE}`), ""); if (!text || text.length > 60) return null;
  const { kind, minutes, parts = [], without } = last, wish = (more = {}) => { const { parts: own, ...next } = { kind, minutes, parts, ...more }, kept = own.filter(part => kindById(next.kind).parts[part]); return { ...next, minutes: minutesFor(next.minutes, next.kind), ...kept.length ? { parts: kept } : {}, ...without?.length ? { without } : {} }; };
  const long = new RegExp(`^(?:(?:but |well,? |sorry,? |no,? )?(?:i|we)(?:'ve| have)?(?: only| just)?(?: have| got)?(?: only| just)? |(?:only|just) |for (?:only |just )?)?(${N})[- ]?(?:minutes?|mins?)(?: today| to spare)?$`).exec(text); if (long) return wish({ minutes: numberOf(long[1]) });
  if (new RegExp(`^(?:for |with )?(?:my |the )?${PARTED}$`).test(text)) { const asked = partsIn(text); return asked.some(part => kindById(kind).parts[part]) ? wish({ parts: asked }) : wish({ parts: asked, kind: "gentle" }); }
  // These three have no jumping in them already.
  if (kind !== "strong" && /^(?:with )?no jumping$|^without jumping$/.test(text)) return wish();
  switch (AFTER.find(([, form]) => form.test(text))?.[0]) {
    case "harder": return kind === "strong" ? wish({ minutes: minutes + 5, most: true }) : wish({ kind: kind === "gentle" ? "strong" : "gentle" });
    case "easier": return kind === "chair" || kind === "stretch" ? wish({ minutes: minutes - 2 }) : wish({ kind: kind === "strong" ? "gentle" : "chair" });
    case "longer": return wish({ minutes: minutes + 5 }); case "shorter": return wish({ minutes: minutes > 10 ? minutes - 5 : minutes - 2 });
    case "chair": return wish({ kind: "chair" }); case "again": return wish();
    default: return null;
  }
}
const ORDERS = [
  ["pause", /^(?:pause|wait|hold on|hang on|one (?:moment|second|sec)|just a (?:moment|second|sec)|give me a (?:moment|second|sec|minute|break)|i need a (?:break|moment|second|minute)|take a break|break|pausa|warte|moment|espera|un momento|attends|une pause|aspetta|espere|um momento)$/],
  ["go", /^(?:go|go on|start|begin|let's go|continue|resume|keep going|carry on|i'm (?:ready|back)|ready|sigue|continúa|empieza|continuer|commence|vas-y|mach weiter|los|continua|vai|inizia|comece|começar)$/u],
  ["next", /^(?:skip|next|skip (?:it|this|that|this one|that one)|(?:the )?next (?:one|move|exercise)|i can't do (?:it|this|that)(?: one)?|not this one|salta|siguiente|suivant|passe|überspringen|nächste(?: übung)?|avanti|prossimo|pula|próximo)$/u],
  ["back", /^(?:back|go back|previous|(?:the )?last one again|repeat(?: (?:it|this|that))?|again|(?:do )?(?:that|this) (?:one )?again|one more time|atrás|otra vez|retour|encore|zurück|noch ?mal|indietro|ancora|voltar|de novo)$/u],
  ["stop", /^(?:stop|stop it|end|quit|finish|enough|that's enough|i'm (?:done|finished)|(?:stop|end|quit|finish) (?:the |my |this )?(?:workout|exercise|training|stretch(?:es|ing)?)|para|basta|arrête|stopp|fertig|genug|ferma|pare|chega)$/u],
  ["left", /^(?:how (?:much )?(?:longer|long)(?: (?:left|to go|is left|is it|now))?|how much (?:time )?(?:is )?(?:left|to go)|how much time is left|are we (?:done|there) yet|time left|cuánto falta|combien de temps|wie lange noch|quanto manca|quanto falta)$/u],
  ["how", /^(?:how(?: do i do (?:it|this|that)(?: one)?| does (?:it|this) go)?|what(?:'s| is) (?:this|it|that)(?: one)?|what do i do|what now|say (?:it|that) again|what was that|explain(?: it| this)?|show me(?: again| how)?|cómo|comment|wie geht das|come si fa|como)$/u],
];
// WORKOUT-TALK-1: what else people say in the middle of one, in English. "alarm" is for her careful answers, not for the page.
const MORE = [
  ["alarm", /\b(?:chest|heart|dizzy|faint|lightheaded|light-headed|can't breathe|cannot breathe|throw up|nauseous|numb)\b/],
  ["hurt", /^(?:ouch|ow+|(?:it|that|this) (?:really )?hurts?(?: .{2,20})?|my [a-z ]{3,20} (?:hurts?|is hurting|are hurting)|i(?: just)? (?:hurt|pulled|twisted) (?:my|a|something).{0,20})$/],
  ["then", /^(?:what(?:'s| is| comes)? (?:next|after (?:this|that))(?: one)?|what(?:'s| is) the next (?:one|move|exercise)|what(?:'s| is) coming(?: up)?(?: next)?|and then|then what)$/],
  ["many", /^how many (?:more|(?:more )?(?:moves|exercises|of these)|are left|left|to go)(?: (?:are |do i have |do we have )?(?:left|to go|there|are there))?$/],
  ["over", /^(?:start (?:it |this )?(?:over|again)|restart|from the (?:beginning|start|top)|start from the (?:beginning|start|top)|begin again)$/],
  ["quiet", /^(?:be quiet|quiet|stop talking|shush|hush|mute|voice off|turn (?:off )?(?:your|the) voice(?: off)?|don't talk|no talking)$/], ["aloud", /^(?:talk to me|unmute|voice on|turn (?:on )?(?:your|the) voice(?: on)?|(?:say|tell me|read) the moves(?: aloud)?|you can talk(?: again)?)$/],
  ["trains", /^what (?:does|is) (?:this|it|that)(?: one)? (?:work|train|good for|for|do|stretch|strengthen)(?: on)?$|^what(?:'s| is) (?:this|it|that)(?: one)? (?:good )?for$|^(?:what|which) muscles?(?: (?:is|does|am i|are we) .{2,20})?$/],
  ["slow", /^(?:(?:this|it|that)(?:'s| is) )?(?:way |much )?too (?:fast|hard|much|difficult)$|^(?:slow down|slower|not so fast|i can't keep up)$/],
];
/** WORKOUT-PARTS-1: a word said aloud while the page is open, both hands on the floor: "pause", "skip", "how much longer". Null for anything else. */
export function hearWorkout(content) {
  const text = String(content ?? "").toLowerCase().normalize("NFC").replace(/[‘’]/g, "'").replace(/[^\p{L}\p{N}' -]+/gu, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?:hey|ok|okay|athena|please|can you|could you) )+/, "").replace(/ (?:please|athena|now|bitte|por favor|per favore)$/, "");
  if (text === "weiter") return "on"; return [...ORDERS, ...MORE].find(([, words]) => words.test(text))?.[0] ?? null;
}
