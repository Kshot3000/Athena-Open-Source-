/**
 * METRONOME-1: when a steady beat is asked for, and what may be said to it
 * while it runs ("a little faster", "in three", "stop").
 */
import { RegExp } from "./kept-pattern.mjs";
import { FASTEST, MOST_BEATS, SLOWEST, held } from "./metronome-beat.mjs";
import { numberOf } from "./track-words.mjs";

const COUNTS = "two|three|four|five|six|seven|eight|nine|ten|eleven|twelve", TENS = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety", SMALL = `(?:(?:${TENS})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|ten|five)`;
const SPEED = `(\\d{1,3}|(?:(?:one|two|a) hundred(?:(?: and)? ${SMALL})?|(?:one|two) ${SMALL}|(?:${TENS})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?))`;
/** "one twenty" is how musicians say 120. */
const speedOf = said => { const pair = /^(one|two) (?!hundred)(.+)$/.exec(said); return pair ? numberOf(pair[1]) * 100 + numberOf(pair[2]) : numberOf(said); };
const UNIT = "(?: ?(?:bpm|beats?(?: per| a| in a)? minute|beats))?", ITALIAN = [["largo", 50], ["adagio", 70], ["andante", 92], ["moderato", 112], ["allegro", 138], ["presto", 180]];
const COURTESY = /^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?/, TAIL = /,? (?:please|for me|now|por favor|bitte|s'il te plaît|per favore)$/u;
const tidy = content => String(content ?? "").trim().toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(COURTESY, "").replace(TAIL, "");

const THING = "(?:metronome|click ?track|steady (?:beat|click|pulse))", OWN = "(?:(?:the|a|an|my|your) )?";
const START = new RegExp(`^(?:(?:open|start|turn on|switch on|play|run|use|set|put on|begin|give me|i need|i want|i'd like|show me|bring up|let's use|let me have) )?${OWN}${THING}(?: (?:on|going|running))?(?=$|[ ,])`);
const LOOK = new RegExp(`^(?:(?:open|show me|show|bring up|pull up|go to|take me to) )?${OWN}metronome$`);
const KEEP = new RegExp(`^(?:keep|give me) (?:the |a |my )?(?:time|beat|tempo|rhythm)(?: for me)?(?=$|[ ,])`), BEAT = new RegExp(`^(?:give me|play|start|click|tap|count) (?:me )?(?:a |the )?(?:beat|tempo|click)? ?(?:at|of) ${SPEED} ?(?:bpm|beats? (?:per|a) minute)(?=$|[ ,])`);
// The other languages say it with fewer words; the speed is found in the sentence.
const ELSEWHERE = /^(?:(?:abre|abrir|inicia|pon|enciende|empieza|necesito|quiero) )?(?:(?:el|un) )?metrónomo(?=$| )|^(?:(?:ouvre|ouvrir|lance|démarre|mets|il me faut|je veux) )?(?:(?:le|un) )?métronome(?=$| )|^(?:(?:öffne|starte|start|ich brauche|ich will|stell|mach) )?(?:(?:das|ein|dein) )?metronom(?=$| )|^(?:(?:apri|avvia|metti|accendi|mi serve|voglio) )?(?:(?:il|un) )?metronomo(?=$| )|^(?:(?:abra|abre|abrir|inicie|inicia|ligue|liga|preciso de|quero) )?(?:(?:o|um) )?metr[ôo]nomo(?=$| )/u;

/** What is left of a sentence is read piece by piece, and one unknown piece means it was about something else. */
const PIECES = [
  [new RegExp(`^(?:(?:and |then )?(?:speed(?:ing)?|go(?:ing)?|get(?:ting)?|work(?:ing)?)(?: it)?(?: up| faster)?|up) (?:to|until) ${SPEED}${UNIT}`), (wish, [, said]) => { wish.to = speedOf(said); }],
  [new RegExp(`^(?:(?:at|to|of|on|with|from|a|en|à|auf|mit|bei|em|con|de) )?${SPEED}${UNIT}(?: (?:pulsaciones|battements|schläge[n]?|battiti|batidas)(?: (?:por|par|pro|al) (?:minuto?|minute))?)?`, "u"), (wish, [, said]) => { if (wish.bpm !== undefined) return false; wish.bpm = speedOf(said); }],
  [/^(?:(?:at|to|in|with) )?(?:(?:an?|the) )?(largo|adagio|andante|moderato|allegro|presto)(?: (?:tempo|speed|pace))?/, (wish, [, name]) => { wish.bpm = ITALIAN.find(([each]) => each === name)[1]; }],
  [/^(?:(?:at|to|in|with) )?(?:(?:an?|the) )?(slow|medium|fast)(?: (?:tempo|speed|pace))?/, (wish, [, name]) => { wish.bpm = { slow: 60, medium: 100, fast: 144 }[name]; }],
  [/^(?:(?:in|with|en|im|em) )?(?:(?:an?|the) )?(\d{1,2}) ?(?:\/|-| by | over )\s?(?:2|4|8|16)(?: ?-?(?:time|takt|beat))?/, (wish, [, beats]) => { wish.beats = Number(beats); }],
  [/^(\d{1,2}) (?:4|8)(?: time)$/, (wish, [, beats]) => { wish.beats = Number(beats); }],
  [new RegExp(`^(?:(?:in|with) )?(?:(${COUNTS})[- ](?:four|eight)(?: time)?)`), (wish, [, beats]) => { wish.beats = numberOf(beats); }],
  [/^(?:(?:in|with|for|as) )?(?:(?:an?|the) )?(waltz|march)(?: time)?/, (wish, [, name]) => { wish.beats = name === "waltz" ? 3 : 2; }],
  [new RegExp(`^(?:in|with) (\\d{1,2}|${COUNTS})(?: beats?(?: (?:to|in|per) (?:a|the|each)? ?(?:bar|measure))?)?(?=$|[ ,])`), (wish, [, beats]) => { wish.beats = numberOf(beats); }],
  [/^(?:with|in|playing|and) (?:just |plain )?(quarter notes|quarters|eighth notes|eighths?|triplets?|sixteenth notes|sixteenths?)/, (wish, [, name]) => { wish.parts = { q: 1, e: 2, t: 3, s: 4 }[name[0]]; }],
  [/^(?:and|then|,)(?=$| )/, () => {}],
];
function rest(text, wish) {
  let left = text.replace(/,/g, " ").replace(/\s+/g, " ").trim();
  while (left) {
    // "In 3/4" is not a speed of 3, and "in three" not one either: a longer reading wins.
    const reads = PIECES.map(([form, take]) => [form.exec(left), take]).filter(([hit]) => hit && !/^[\w/]/.test(left.slice(hit[0].length))).sort((a, b) => b[0][0].length - a[0][0].length);
    if (!reads.length || reads[0][1](wish, reads[0][0]) === false) return null; left = left.slice(reads[0][0][0].length).trim();
  }
  return wish;
}
/** A number nobody can play to is named, not quietly changed. */
function sound(wish) {
  if (!wish) return null; const wrong = [wish.bpm, wish.to].some(bpm => bpm !== undefined && (bpm < SLOWEST || bpm > FASTEST));
  if (wrong) { const { bpm, ...others } = wish; delete others.to; return { ...others, limits: true, bpm: bpm === undefined ? undefined : held(bpm) }; }
  if (wish.beats !== undefined && !(wish.beats >= 1 && wish.beats <= MOST_BEATS)) return null;
  if (wish.to !== undefined && wish.to <= (wish.bpm ?? 0)) delete wish.to;
  return wish;
}
/** @returns {{ bpm?, beats?, parts?, to?, look?, limits? } | null} `look` opens the page without a sound. */
export function parseMetronomeRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120 || /\n/.test(raw)) return null; const text = tidy(raw);
  if (LOOK.test(text) || text === "/metronome") return { look: true };
  const beat = BEAT.exec(text); if (beat) return sound(rest(text.slice(beat[0].length), { bpm: speedOf(beat[1]) }));
  const hit = START.exec(text) ?? KEEP.exec(text) ?? ELSEWHERE.exec(text); if (!hit) return null;
  const left = text.slice(hit[0].length), wish = sound(rest(left, {})); if (!wish) return null;
  if (KEEP.test(text) && !left.trim()) return /time|beat/.test(hit[0]) && /^keep/.test(text) ? {} : null;
  return !left.trim() && ELSEWHERE.test(text) && !/^(?:inicia|pon|enciende|empieza|lance|démarre|mets|starte?|stell|mach|avvia|metti|accendi|ligue|liga)/u.test(text) ? { look: true } : wish;
}

const FASTER = /^(?:(?:go|make it|a|play it|speed it|speed|turn it) )?(?:(a )?(?:little|bit|tiny bit|touch)(?: bit)? )?(much |a lot )?(?:faster|quicker|up)(?: (a (?:little|bit)))?(?: by \d+)?$/, SLOWER = /^(?:(?:go|make it|a|play it|slow it|slow|turn it) )?(?:(a )?(?:little|bit|tiny bit|touch)(?: bit)? )?(much |a lot )?(?:slower|down)(?: (a (?:little|bit)))?(?: by \d+)?$/;
const HALT = /^(?:(?:stop|pause|halt|enough|quiet|silence|be quiet|turn off|switch off)(?: (?:it|that|now|the (?:metronome|beat|click|clicking)))?|turn (?:it|the metronome) off|para|parar|pare|arrête|stopp|ferma|basta)$/, GO = /^(?:start|go|go on|continue|resume|again|play|start again|start it(?: again)?|empieza|commence|los|weiter|vai|começa)$/;
const TONGUE_FASTER = /^(?:(?:un poco|un peu|etwas|ein bisschen|un po'|um pouco) )?(?:más rápido|plus vite|schneller|più veloce|mais rápido)$/u, TONGUE_SLOWER = /^(?:(?:un poco|un peu|etwas|ein bisschen|un po'|um pouco) )?(?:más lento|más despacio|plus lentement|langsamer|più lento|mais devagar|mais lento)$/u;
/** Words said while the page is open. @returns {{ do: "stop"|"go" } | { by: number } | { times: number } | { bpm?, beats?, parts?, to? } | null} */
export function hearMetronome(content) {
  const text = tidy(content); if (!text || text.length > 80) return null;
  if (HALT.test(text)) return { do: "stop" }; if (GO.test(text)) return { do: "go" };
  const step = said => { const by = /by (\d+)$/.exec(said)?.[1]; return by ? Number(by) : /much|a lot/.test(said) ? 20 : /little|bit|touch|poco|peu|etwas|po'|pouco/.test(said) ? 4 : 10; };
  if (FASTER.test(text) || TONGUE_FASTER.test(text)) return { by: step(text) }; if (SLOWER.test(text) || TONGUE_SLOWER.test(text)) return { by: -step(text) };
  if (/^(?:double(?: it| the (?:speed|tempo))?|twice as fast)$/.test(text)) return { times: 2 }; if (/^(?:half(?: the)? (?:speed|tempo)|half as fast|halve it)$/.test(text)) return { times: .5 };
  const whole = parseMetronomeRequest(text); if (whole) return whole.look ? { do: "go" } : whole;
  const wish = sound(rest(text.replace(/^(?:set|make|put|change|try|do|play)(?: (?:it|the (?:speed|tempo|metronome)))? /, "").replace(/^(?:speed|tempo) /, ""), {})); return wish && Object.keys(wish).length ? wish : null;
}

export const metronomeAnswer = ({ bpm, look, limits, to }) => limits ? `The metronome goes from ${SLOWEST} to ${FASTEST} beats a minute.`
  : look ? "Here is the metronome. Press Start, or tap the speed you want."
    : to ? `Here is your beat. It gets faster little by little, up to ${to} beats a minute.`
      : bpm ? `Here is your beat, ${bpm} beats a minute.` : "Here is your beat. Say or press faster and slower until it fits.";
