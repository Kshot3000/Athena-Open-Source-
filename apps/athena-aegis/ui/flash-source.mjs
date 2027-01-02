/**
 * FLASH-CARDS-1: which sentences ask for flash cards, what her model is asked
 * to write, and how cards are read from her answer or from a pasted list.
 */
import { RegExp } from "./kept-pattern.mjs";
import { byHeart, readyFor } from "./flash-ready.mjs";
import { LIMITS } from "./flash-store.mjs";

export const USUAL = 12, MOST = 30;
const squeeze = words => String(words ?? "").replace(/\s+/g, " ").trim();

// ── What was asked for ────────────────────────────────────────
export const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
export const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|right now))*[.?!\s]*$/i;
export const CARDS = "(?:flash ?-?cards?|study cards?|index cards?)";
export const WISH = "(?:(?:can|could|would|will) (?:you|we|i)(?: please)?(?: help me)?(?: to)? |(?:i|we)(?:'d like| would like| want| need| wanna)(?: you)? to |help me (?:to )?|let's |let me |please )?";
export const NUMBERS = { five: 5, six: 6, eight: 8, ten: 10, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, "a dozen": 12 };
const HOWMANY = `(?:(?<count>\\d{1,3}|${Object.keys(NUMBERS).join("|")}) )?`;
const KIND = "(?:(?:some|a few|a set of|a deck of|a pack of|a|an|the|new|my|more|good|simple|easy|quick) ){0,3}";
const MAKE = new RegExp(`^(?:${WISH}(?:make|create|write|build|prepare|generate|get|give|start|do)(?: me| us)?|(?:i|we)(?:'d like| would like| want| need)|(?:can|could|may) i (?:have|get)|give me|(?=new )) ?${KIND}${HOWMANY}${KIND}(?:(?<kind>\\p{L}[\\p{L} ]{1,30}?) )??${CARDS}(?: (?<rest>.+))?$`, "iu");
const BARE = new RegExp(`^${HOWMANY}${CARDS} (?<rest>(?:about|on|for|of|from) .+)$`, "i");
const NAMED = new RegExp(`^(?:(?:open|start|show(?: me)?) )?(?<kind>\\p{L}[\\p{L} ]{1,30}?) ${CARDS}$`, "iu");
const TURN = new RegExp(`^${WISH}(?:turn|make|change|convert) (?<what>.+?) into ${KIND}${CARDS}$`, "i");
const DUE = new RegExp(`^(?:(?:which|what|how many) (?:of my )?${CARDS}(?: cards)? (?:are|is|do i have)(?: there)?(?: (?:due|to (?:learn|study|review|go over)|left|for))?(?: today| now)?|(?:do i have|are there)(?: any)? ${CARDS} (?:due|to (?:learn|study|review|do)|left)(?: today| now)?)$`, "i");
const STUDY = new RegExp(`^${WISH}(?:study|learn|practi[cs]e|review|revise|go over|go through|do|continue|quiz me (?:on|with)|test me (?:on|with)|drill me (?:on|with))(?: with)? (?:my |the |some |our )?(?<name>(?:\\p{L}[\\p{L} ]{1,40} )?)${CARDS}(?: today| now)?$`, "iu");
// "Quiz me on the capitals of Europe" got a lesson that said "pick a country you already know".
const WHOM = "(?:me|us|him|her|them|my (?:[\\w-]+ ){0,3}?(?:son|daughter|kids?|child(?:ren)?|boy|girl|class|students?|brother|sister|husband|wife|friend|grandson|granddaughter|niece|nephew))";
const BY_HEART = new RegExp(`^(?:${WISH}(?:(?:quiz|test|drill|teach) ${WHOM}(?: on| about| with| in)?|(?:give|make|do) (?:me |us )?(?:a |another )?(?:short |quick |little )?(?:quiz|test) (?:on|about|of|for|with)|help ${WHOM} (?:to )?(?:learn|study|memori[sz]e|remember|practi[cs]e)|(?:learn|memori[sz]e|practi[cs]e|study))|(?:i|we) (?:need|have|want)(?: to)? (?:learn|memori[sz]e|practi[cs]e|study)) (?:all (?:of )?)?(?<what>.+?)(?: by heart)?$`, "iu");
const OPEN = new RegExp(`^(?:${WISH}(?:open|show(?: me)?|see|go to|go back to|pull up|bring up|use|start)(?: up)? )?(?:my |the |your |our )?${CARDS}(?: page)?$|^\\/flash$`, "i");
const ABOUT = /^(?:about|on|for|of|from|with|covering|to (?:learn|study|practi[cs]e|help me (?:learn|study)))(?: (?:learning|studying))? (?<topic>.+)$/i;
const POINTING = /^(?:it|this|that|these|those|(?:this|that|the|my|these|those|your|our) (?:one|document|file|pdf|article|chapter|book|paper|answer|page|report|notes?|text|chat|conversation|last answer|words))$/i;
const PERSON = /^(?:for|with) (?:(?:my|our|a|the|his|her) (?:\d+[- ]year[- ]old )?(?:little |older |younger )?(?:daughter|son|kids?|child(?:ren)?|sister|brother|wife|husband|friend|students?|class|grandson|granddaughter|grandkids|boy|girl|mom|dad)|school|kids|children|us|myself)$/i;
export const NOT_A_KIND = /^(?:flash|memory|sd|gift|greeting|birthday|business|post|credit|playing)$/i;

const G = "(?:karteikarten|lernkarten|vokabelkarten|flashcards)", S = "(?:tarjetas(?: de (?:estudio|memoria|aprendizaje))?|fichas de estudio|flashcards)", F = "(?:flashcards|cartes(?: de (?:révision|mémoire))|fiches(?: de révision)?|cartes mémoire)", I = "(?:flashcards?|schede(?: di studio)|carte(?: di (?:studio|memoria)))", P = "(?:flashcards?|cartões(?: de (?:estudo|memorização)))";
/** The other languages of the app, in their short forms. */
const TONGUES = [
  [`(?:mach|mache|erstell|erstelle|schreib)(?: mir)?(?: bitte)?(?: (?<count>\\d+))? ${G} (?:über|zu|zum|zur|für) (?<topic>.+)`, `(?:(?:öffne|zeig(?: mir)?) )?(?:meine |die )?${G}(?: lernen| üben| öffnen)?`],
  [`(?:haz(?:me)?|crea(?:me)?|créame|hazme|escribe(?:me)?|prepara(?:me)?)(?: (?<count>\\d+|unas))? ${S} (?:sobre|de|para) (?<topic>.+)`, `(?:abre |muéstrame |estudiar |practicar )(?:mis |las )?${S}|mis ${S}`],
  [`(?:fais|crée|prépare|écris)(?:-moi)?(?: (?<count>\\d+|des))? ${F} (?:sur|pour|de) (?<topic>.+)`, `(?:ouvre |montre-moi |réviser |étudier )(?:mes |les )?${F}|mes ${F}`],
  [`(?:fammi|crea(?:mi)?|prepara(?:mi)?|scrivi(?:mi)?)(?: (?<count>\\d+|delle|alcune))? ${I} (?:su|sul|sulla|sui|sulle|per|di) (?<topic>.+)`, `(?:apri |mostrami |studiare |ripassare )(?:le mie |le )?${I}|le mie ${I}`],
  [`(?:faça|crie|faz|prepare|escreva)(?:[- ]me)?(?: (?<count>\\d+|uns|alguns))? ${P} (?:sobre|de|para) (?<topic>.+)`, `(?:abra |abre |mostre |estudar |praticar )(?:meus |os )?${P}|meus ${P}`],
].map(pair => pair.map(form => new RegExp(`^(?:${form})$`, "iu")));

const many = said => { const number = Number(said) || NUMBERS[String(said).toLowerCase()] || 0; return number ? Math.max(3, Math.min(MOST, number)) : USUAL; };
function making(topic, count, own) {
  const about = squeeze(topic).replace(/^["“'](.+)["”']$/, "$1").replace(/\s+in \d+ cards$/i, "");
  if (!/[\p{L}\p{N}]{2}/u.test(about) || about.length > 160) return null;
  if (POINTING.test(about)) return { action: "from", count: many(count) };
  const ready = readyFor(about, own); return ready ? { action: "ready", ready } : { action: "make", topic: about, count: many(count) };
}
/** {action:"make",topic,count} | {action:"from",count}: what is open or was said last | {action:"ready",ready} | {action:"study",name} | "due" | "open" | "new", else null.
 * @param own the language of the app: nobody is given a set of the one they read. */
export function parseFlashRequest(content, own = "en") {
  const raw = squeeze(content).replace(/[’‘]/g, "'"); if (!raw || raw.length > 240) return null;
  const said = raw.replace(START, "").replace(END, "");
  if (DUE.test(said)) return { action: "due" };
  if (OPEN.test(said)) return { action: "open" };
  const learn = STUDY.exec(said); if (learn) return { action: "study", name: learn.groups.name.trim() };
  const turned = TURN.exec(said); if (turned) return making(turned.groups.what, 0, own);
  const made = MAKE.exec(said) ?? BARE.exec(said);
  if (made) {
    const { rest, kind, count } = made.groups; if (kind && NOT_A_KIND.test(kind)) return null;
    // "For my daughter" says who learns, not what.
    if (!rest || PERSON.test(rest)) return kind ? making(kind, count, own) : { action: "new", count: many(count) };
    const about = ABOUT.exec(rest)?.groups.topic; if (!about) return null;
    // "For my biology test", "about it for my daughter": what it is about counts, not who it is for.
    return making(`${kind ? `${kind} ` : ""}${about.replace(/^(?:my|the|a|an) (.+) (?:test|exam|quiz|class|final)$/i, "$1")}`, count, own);
  }
  const heart = BY_HEART.exec(said); if (heart) { const ready = readyFor(heart.groups.what, own); if (ready && byHeart(ready) && ready !== "bones" && !(/\bteach\b/i.test(said) && /^(?:planets|elements)$/.test(ready))) return { action: "ready", ready }; }
  const named = NAMED.exec(said); if (named && !NOT_A_KIND.test(named.groups.kind) && readyFor(named.groups.kind, own)) return making(named.groups.kind, 0, own);
  for (const [make, open] of TONGUES) { const found = make.exec(said); if (found) return making(found.groups.topic, found.groups.count, own); if (open.test(said)) return { action: "open" }; }
  return null;
}

// ── Her model ─────────────────────────────────────────────────
const quote = words => `"${squeeze(words).replace(/"/g, "'").slice(0, 160)}"`;
const WORDS = /\b(?:verbs?|nouns?|adjectives?|vocabulary|vocab|words|phrases|idioms|vokabeln|verben|wörter|verbos|palabras|vocabulario|verbes|mots|vocabulaire|verbi|parole|vocaboli|palavras)\b/i;
/** Words to learn are not in an encyclopedia's article. */
export const wantsFacts = topic => !WORDS.test(topic);
/** @param source {name, text} to make them from, with `about` what they asked for; `have` the fronts there already. The example is of the kind that is wanted: the 4B copies its shape. */
export function cardsPrompt({ topic = "", count = USUAL, source = null, have = [] }) {
  const words = !source && WORDS.test(topic), kind = words ? "the word, then \" | \", then what it means" : "a short question that ends with a question mark, then \" | \", then its short answer";
  return `Write ${count} flash cards ${source ? `about the material below${source.about ? `, for someone who wants to learn this: ${quote(source.about)}` : ""}` : `for someone who wants to learn this: ${quote(topic)}`}.
Each card is one line: ${kind}. For example:
${words ? "der Hund | the dog\ndie Katze | the cat" : `Who painted the Mona Lisa? | Leonardo da Vinci\n${source ? "When did the Titanic sink? | In 1912\nWhy is the sky blue? | Air scatters blue light the most" : "How many legs does a spider have? | Eight"}`}
${source ? "Take one sentence of the material for each card, and ask for the most important thing in it. A question with Who gets a person or a group, When gets a date, Where gets a place. Copy names, dates and numbers exactly. " : ""}One fact on each card. The answer has at most eight words${words ? "" : " and does not stand in the question"}. ${source ? "Use only what the material says." : "Use only facts you are sure of."} Write ${words ? "the meaning" : "questions and answers"} in the language of ${source ? "the material" : "the request"}. Write only the ${count} lines, without numbers or a heading.${have.length ? `\nThese cards are there already, so write different ones:\n${have.slice(-40).map(front => front.split("\n")[0]).join("\n")}` : ""}${source ? `\n\nMaterial:\n${source.text}` : ""}`;
}

/**
 * Does the material bear this card out? With World War II in front of her she
 * wrote "Hiroshima and Nagasaki in 1944": a figure has to stand in the material,
 * and close to something else the card is about.
 */
export function bornOut({ front, back }, text) {
  const numbers = back.match(/\d[\d,.]*\d|\d/g) ?? []; if (!numbers.length) return true;
  const plain = words => words.toLowerCase().replace(/(\d),(?=\d{3})/g, "$1"), parts = plain(text).split(/(?<=[.!?])\s+|\n+/), want = numbers.map(plain), about = plain(`${front} ${back}`).match(/\p{L}{4,}/gu)?.filter(word => !/^(?:what|when|where|which|who|whom|whose|many|much|long|does|were|that|this|with|from|about|year|date|have|into|around|approximately|between|than|more|million|billion|thousand)$/.test(word)).map(word => word.slice(0, 5)) ?? [];
  const holds = (part, number) => new RegExp(`(?<![\\d.])${number.replace(/[.]/g, "\\.")}(?![\\d]|[.]\\d)`).test(part);
  return want.every(number => parts.some((part, at) => holds(part, number) && (!about.length || about.some(word => `${parts[at - 1] ?? ""} ${part}`.includes(word))))) && (numbers.length > 1 || about.length < 2 || parts.some((part, at) => holds(part, want[0]) && about.filter(word => `${parts[at - 1] ?? ""} ${part} ${parts[at + 1] ?? ""}`.includes(word)).length * 2 >= about.length));
}

const TIMES = /\d|\b(?:centur\w+|years?|months?|days?|weeks?|ago|era|age|period|epoch|dynasty|war|spring|summer|autumn|fall|winter|night|morning|noon|dawn|before|after|during|when|until|while|never|always|(?:jan|febr)uary|march|april|may|june|july|august|(?:sept|nov|dec)ember|october|easter|christmas)\b|\w(?:ean|ozoic|assic|ocene)\b/i, ONLY_DATE = /^(?:(?:in|on|by) )?(?:\d{1,2} )?(?:(?:jan|febr)uary|march|april|may|june|july|august|(?:sept|nov|dec)ember|october)?(?: \d{1,2},?)? ?\d{4}$/i;
/** "Where did the war end? On 2 September 1945", "When did the Soviet Union invade the Soviet Union": an answer that does not fit its question, or a question that says nothing. */
export const makesSense = ({ front, back }) => !(/^when (?!you\b|a\b)/i.test(front) && !TIMES.test(back)) && !(/^(?:where|who)\b/i.test(front) && ONLY_DATE.test(back)) && !/\b(\p{Lu}\p{L}+ \p{Lu}\p{L}+)\b.*\b\1\b/u.test(front);

// ── Reading cards ─────────────────────────────────────────────
const bare = side => side.replace(/<br\s*\/?>/gi, " ").replace(/<\/?[a-z][^>]{0,200}>/gi, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\*\*|__|`/g, "").replace(/\s+/g, " ").trim();
const key = side => side.toLowerCase().replace(/[^\p{L}\p{N}×÷+−-]+/gu, " ").trim();
/** A line in two at the first `mark`, minding "words, in quotes". */
export function halves(line, mark) {
  if (mark.source === "," && line.startsWith('"')) { const quoted = /^"((?:[^"]|"")*)"\s*,\s*(.+)$/.exec(line); if (quoted) return [quoted[1], quoted[2].replace(/^"([^]*)"$/, "$1")].map(side => side.replace(/""/g, '"')); }
  const found = mark.exec(line); return found ? [line.slice(0, found.index), line.slice(found.index + found[0].length).replace(/^"([^"]*)"$/, "$1")] : null;
}
const MARKS = [/\t+/, /\s*\|\s*/, /\s*;\s*/, /\s+=\s+/, /\s+[–—-]\s+/, /:\s+/, /,/];
const trimmed = line => line.replace(/^\s*(?:[-*•]\s+|\d{1,3}[.)]\s+)/, "").replace(/^\||\|\s*$/g, "").trim();
/** Two sides that say something, each front once. */
function tidy(pairs, have = []) {
  const seen = new Set(have.map(key)), cards = [];
  for (const pair of pairs) { const [front, back] = (pair ?? []).map(bare); if (!front || !back || front.length > LIMITS.side || back.length > LIMITS.side || seen.has(key(front) || front)) continue; seen.add(key(front) || front); cards.push({ front, back }); }
  return cards;
}
/** The cards of her answer. A table's lines and headings are left out. */
export function readCards(answer, { have = [], most = MOST } = {}) {
  const lines = String(answer ?? "").split("\n").map(trimmed).filter(line => line.includes("|") && !/^[\s|:-]+$/.test(line) && !/^(?:question|front|word|frage|pregunta|domanda|pergunta)\s*\|\s*(?:answer|back|meaning|antwort|réponse|respuesta|risposta|resposta)$/i.test(line));
  return tidy(lines.map(line => { const [front, back] = halves(line, MARKS[1]); return [front, back.split("|")[0]]; }), have).filter(({ front, back }) => key(front) !== key(back)).slice(0, most);
}
/** "Q: 2+2?" and "A: 4" on lines of their own, or question and answer with an empty line between two cards. */
function questions(text) {
  const LABEL = /^\s*(?:\d{1,3}[.)]\s*)?(?:\*\*)?(q(?:uestion)?|front|term|a(?:nswer)?|back|definition|frage|antwort|pregunta|respuesta|question|réponse|domanda|risposta|pergunta|resposta)(?:\*\*)?\s*\d{0,3}\s*[:.)]\s*(.*)$/i, cards = []; let side = -1;
  const lines = text.split(/\r?\n/), named = lines.filter(line => LABEL.test(line)).length, full = lines.filter(line => line.trim()).length;
  if (named >= 2 && named * 2 >= full) {
    for (const line of lines) {
      const hit = LABEL.exec(line); if (hit) { const back = /^(?:a|answer|back|definition|antwort|respuesta|réponse|risposta|resposta)$/i.test(hit[1]); if (!back) cards.push(["", ""]); side = back ? 1 : 0; if (cards.length) cards.at(-1)[side] = hit[2]; }
      else if (line.trim() && cards.length) cards.at(-1)[side] += ` ${line.trim()}`;
    }
    return cards;
  }
  const blocks = text.trim().split(/\r?\n\s*\r?\n/).map(block => block.split(/\r?\n/).map(line => line.trim()).filter(Boolean));
  return blocks.length > 1 && blocks.every(block => block.length === 2 && !MARKS.slice(0, 5).some(mark => mark.test(block[0]))) ? blocks : [];
}
/** A pasted list, one card on a line. The mark between the sides is the one that parts most lines, as Anki, Quizlet and spreadsheets write them. */
export function readList(pasted, { have = [], most = LIMITS.cards } = {}) {
  const lines = String(pasted ?? "").slice(0, 200_000).split(/\r?\n/).filter(line => line.trim() && !/^#(?:separator|html|tags|deck|notetype|columns)\b/i.test(line)).map(line => line.includes("\t") ? line.trim() : trimmed(line));
  if (!lines.length) return [];
  // BY-HAND-1: "Q: ... A: ..." on two lines is one card, and so are two lines and an empty one.
  const asked = questions(String(pasted ?? "").slice(0, 200_000)); if (asked.length) return tidy(asked, have).slice(0, most);
  const parted = MARKS.map(mark => lines.map(line => halves(line, mark))), good = parted.map(pairs => pairs.filter(pair => pair?.every(side => side.trim())).length), best = Math.max(...good);
  if (!best) return [];
  // The surest mark wins: a comma inside a sentence parts lines too.
  const at = good.findIndex(count => count >= best * .8);
  // A line without that mark is parted by its own, as long as it is a clear one.
  return tidy(parted[at].map((pair, n) => pair && at === 0 ? [pair[0], pair[1].split("\t")[0]] : pair ?? parted.slice(0, 6).map(pairs => pairs[n]).find(each => each?.every(side => side.trim()))), have).slice(0, most);
}

// ── What she says ─────────────────────────────────────────────
export function flashAnswer(wish, { due = 0, sets = 0, from = "", name = "", full = false } = {}) {
  if (["make", "from", "ready"].includes(wish.action) && full) return "Your flash cards are full. Delete a set you no longer need, and ask me again.";
  if (wish.action === "make") return "I am writing the cards now. Read them through before you learn them, because I can be wrong.";
  if (wish.action === "from") return from ? `I am making the cards from ${from}. Read them through before you learn them.` : "Tell me what the cards should be about, or paste a list of your own.";
  if (wish.action === "ready") return `Here is a set that is ready to learn: ${name}.`;
  if (wish.action === "new" || !sets) return "Here are flash cards. Tell me what you want to learn and I write them, or paste a list of your own.";
  if (due) return due === 1 ? "One card is waiting for you today." : `${due} cards are waiting for you today.`;
  return "Nothing is due today. Your cards are here whenever you like.";
}
