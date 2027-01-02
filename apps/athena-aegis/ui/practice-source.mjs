/**
 * SLOW-SONG-1: when somebody wants a song slower, higher or in parts to learn
 * it, and what may be said while the page is open ("slower", "loop this").
 */
import { RegExp } from "./kept-pattern.mjs";
import { KEY, SPEED, heldSpeed } from "./practice-logic.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?(?:(?:i(?:'d| would) like|i want|i need|i'm trying|help me|let's|let us)(?: you)?(?: to)? )?/, TAIL = /,? (?:please|for me|now|right now|por favor|bitte|s'il te plaît|per favore)$/u;
const tidy = content => String(content ?? "").trim().toLowerCase().replace(/[‘’]/g, "'").replace(/[‐‑–]/g, "-").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(COURTESY, "").replace(TAIL, "");

const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, count = word => COUNT[word] ?? Number(word), MANY = "(\\d{1,2}|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
/** A pace in words: 50 for "half speed", or null. */
function paceOf(text) {
  if (/^(?:half(?: the)?(?: speed| tempo)?|half as fast)$/.test(text)) return 50; if (/^(?:three[- ]quarters?(?: speed)?)$/.test(text)) return 75; if (/^(?:a )?quarter(?: speed)?$/.test(text)) return 25; if (/^(?:full|normal|original|regular|usual)(?: speed| tempo)?$/.test(text)) return 100;
  const told = /^(\d{2,3}) ?(?:%|percent|per cent)(?: speed| of the speed)?$/.exec(text); if (told) return Number(told[1]); const times = /^(0?\.\d{1,2}|1(?:\.\d{1,2})?)(?: ?x| times)(?: speed)?$/.exec(text); return times ? Math.round(Number(times[1]) * 100) : null;
}
/** Half steps in words. A whole step is two of them, an octave twelve. */
function stepsOf(text) {
  const told = new RegExp(`^(?:by )?${MANY} (half[- ]?steps?|semi-?tones?|half[- ]?tones?|whole[- ]?steps?|whole[- ]?tones?|steps?|tones?|keys?|octaves?)$`).exec(text); if (!told) return /^(?:a )?half (?:a )?(?:step|tone)$/.test(text) ? 1 : null;
  const many = count(told[1]); return /^(?:half|semi)/.test(told[2]) || /^keys?/.test(told[2]) ? many : /^octave/.test(told[2]) ? many * 12 : many * 2;
}
const SONG = "(?:(?:a|an|the|this|that|my|any|some|another) )?(?:(?:guitar|piano|bass|drum|violin|sax|saxophone|banjo|favou?rite|mp3|whole|music|audio|backing|own) )*(?:songs?|tracks?|tunes?|mp3s?|solos?|riffs?|licks?|music files?|audio files?|sound files?|recording of a song|piece of music|backing tracks?)", THIS = /^(?:this|that|it)$|\b(?:this|that) /;
const SAME = "(?: (?:without|and not|but not|not) (?:changing|change|altering|affecting|messing up|losing|touching) (?:the |its )?(?:pitch|key|speed|tempo|tune|sound|notes)| (?:but|and) keep(?:ing)? (?:the |its )?(?:same )?(?:pitch|key|speed|tempo)(?: the same)?| (?:in|with|at) the same (?:pitch|key|tempo|speed))", WHY = "(?: (?:so (?:that )?i can|to|so i could|in order to|while i|for) (?:learn|practi[cs]e|play|sing|study|follow|transcribe|hear|figure|work|pick|practi[cs]ing|learning)(?: .{1,40})?)", REST = `(?:${SAME})?(?:${WHY})?(?:${SAME})?`;
const PATHS = [
  // The page itself.
  [new RegExp(`^(?:open |show me |start |go to |take me to |bring up )?(?:the |a )?(?:song (?:practi[cs]e|slower|slow ?downer|looper)|practi[cs]e (?:a|my|the|this|that|some) (?:song|solo|riff|guitar solo|piano piece|tune)s?(?: (?:with me|slowly|slower|by ear|on (?:my |the )?(?:guitar|piano|bass|drums|violin|ukulele|keyboard)))?|slow ?downer|key changer|pitch (?:changer|shifter)|music slower|tempo changer|speed changer for (?:songs|music))$`), () => ({})],
  [new RegExp(`^(?:learn|work out|figure out|pick up) ${SONG} by ear$`), () => ({})],
  [new RegExp(`^slow(?:ing)? (?:down )?${SONG}(?: down)?(?: (?:to|by) (.+?))?${REST}$`), hit => { const by = /\bby \d/.test(hit[0]); return hit[1] === undefined ? { slow: true } : { speed: paceOf(by ? hit[1] : hit[1]), by }; }],
  [new RegExp(`^(?:play|make|hear|listen to|get) ${SONG} (?:(?:a )?(?:little|bit|lot|much) )?(slower|slowly|slowed down|slow|faster|sped up|quicker)${REST}$`), hit => /fast|sped|quick/.test(hit[1]) ? { fast: true } : { slow: true }],
  [new RegExp(`^speed(?:ing)? (?:up )?${SONG}(?: up)?(?: to (.+?))?${REST}$`), hit => hit[1] === undefined ? { fast: true } : { speed: paceOf(hit[1]) }],
  [new RegExp(`^(?:play|hear|listen to|practi[cs]e|learn) ${SONG} at (.+?)${REST}$`), hit => ({ speed: paceOf(hit[1]) })],
  [new RegExp(`^(?:change|shift|adjust|set) the (?:speed|tempo) of ${SONG}${REST}$`), () => ({})],
  [new RegExp(`^(?:change|shift|adjust|transpose|raise|lower) (?:the )?(?:key|pitch|tuning) of ${SONG}(?: (up|down|higher|lower)?(?: ?(?:by )?(.+?))?)?${REST}$`), hit => keyed(hit[2], /down|lower/.test(hit[1] ?? "") || /^lower/.test(hit[0]) ? -1 : 1, /down|lower|up|higher|^raise/.test(hit[1] ?? hit[0].split(" ")[0]))],
  [new RegExp(`^(?:transpose|pitch|shift|move|take|bring) ${SONG}(?: (up|down|higher|lower))?(?: (?:by )?(.+?))?${REST}$`), hit => hit[1] || /^(?:transpose|pitch)/.test(hit[0]) ? keyed(hit[2], /down|lower/.test(hit[1] ?? "") ? -1 : 1, Boolean(hit[1])) : null],
  [new RegExp(`^(?:play|make|sing|put) ${SONG} (?:(?:(?:a )?(?:little|bit) |${MANY} (half[- ]?steps?|steps?|semi-?tones?|keys?|octaves?) ))?(higher|lower|in (?:a|another|a different|a lower|a higher|my) key|in my range)${REST}$`), hit => /key|range/.test(hit[3]) ? (/lower/.test(hit[3]) ? { steps: -2 } : /higher/.test(hit[3]) ? { steps: 2 } : {}) : keyed(hit[1] && `${hit[1]} ${hit[2]}`, hit[3] === "lower" ? -1 : 1, true)],
  [new RegExp(`^(?:loop|repeat) (?:a |one |the |this |that )?(?:part|section|bit|piece|solo|chorus|verse|riff)(?: of ${SONG})?${REST}$`), hit => /\bof\b/.test(hit[0]) || /solo|riff|chorus|verse/.test(hit[0]) ? {} : null],
  // The app's other languages.
  [/^(?:mach(?:e)?|spiel(?:e)?) (?:das|den|ein|mein|dieses|diesen|einen) (?:lied|song|stück) (?:langsamer|langsam)(?: ab)?$/u, () => ({ slow: true })], [/^(?:pon|reproduce|toca|haz) (?:la|esta|una|mi) canción (?:más lent[ao]|más despacio|lenta)$/u, () => ({ slow: true })], [/^(?:ralentis|joue|passe|mets) (?:la|cette|une|ma) chanson(?: plus lentement| au ralenti)?$/u, hit => /^ralentis|lent/.test(hit[0]) ? { slow: true } : null], [/^(?:rallenta|suona|metti) (?:la|questa|una|la mia) canzone(?: più lentamente| più lenta)?$/u, hit => /^rallenta|lent/.test(hit[0]) ? { slow: true } : null], [/^(?:toque|toca|deixe|deixa|ponha|põe) (?:a|esta|essa|uma|minha|a minha) música (?:mais devagar|mais lenta)$/u, () => ({ slow: true })],
  [/^(?:(?:ein |das )?lied üben|practicar una canción|(?:répéter|travailler) une chanson|esercitarmi con una canzone|praticar uma música|transponier(?:e)? (?:das|ein) (?:lied|song))$/u, () => ({})],
];
function keyed(text, way, told) { if (text === undefined) return told ? { steps: 2 * way } : {}; const steps = stepsOf(text); return steps === null ? null : { steps: steps * way }; }
/** What is said about the music that is playing now: "slow this down", "play it slower". */
const PLAYING = /^(?:(?:slow (?:it|this|that) down|slow down (?:the )?(?:music|song)|(?:play|make) (?:it|this|that) (?:(?:a )?(?:little|bit) )?slower)(?: so i can (?:learn|play|practi[cs]e|sing) .{1,30})?|practi[cs]e (?:this|it))$/;

/** @returns {{ speed?, steps?, here?: true, limits?: true } | null} `here`: the song that is playing or was named with "this" */
export function parsePracticeRequest(content, { playing = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 150 || /\n/.test(raw)) return null; const text = tidy(raw); if (text === "/practice") return {};
  if (playing && PLAYING.test(text)) return { here: true, ...(/slow/.test(text) && { speed: 75 }) };
  for (const [form, make] of PATHS) {
    const hit = form.exec(text), wish = hit && make(hit); if (!wish || wish.speed === null) continue; const out = THIS.test(text) ? { here: true } : {};
    if (wish.slow) out.speed = 75; if (wish.fast) out.speed = 125; if (wish.speed) { const speed = wish.by ? 100 - wish.speed : wish.speed; out.speed = heldSpeed(speed); if (out.speed !== speed) out.limits = true; } if (wish.steps) { out.steps = Math.max(-KEY, Math.min(KEY, wish.steps)); if (out.steps !== wish.steps) out.limits = true; }
    return out;
  }
  return null;
}

/** Words said while the page is open. */
export function hearPractice(content) {
  const text = tidy(content); if (!text || text.length > 80) return null;
  if (/^(?:(?:stop|pause|halt|quiet|be quiet|enough|hold on|wait)(?: (?:it|that|the (?:song|music)))?|para|parar|pare|arrête|stopp|ferma|basta)$/u.test(text)) return { do: "stop" }; if (/^(?:play|start|go|go on|resume|continue|play (?:it|the song)|let me hear it|keep going|weiter|sigue|continua|continue)$/.test(text)) return { do: "go" };
  if (/^(?:(?:play it |start |go |take it )?(?:from |back to )?(?:the )?(?:beginning|top|start)|(?:start|play it) (?:over|again)|again|once more|one more time|von vorn|otra vez|encore|ancora|de novo)$/.test(text)) return { do: "top" };
  const jump = /^(?:go |jump |skip )?(back|forward|ahead|on)(?: (?:by )?(\d{1,3}|five|ten|a few|a little|a bit)(?: seconds?)?)?$/.exec(text); if (jump && text !== "go back" && (jump[2] || jump[1] !== "on")) return { jump: (jump[1] === "back" ? -1 : 1) * ({ five: 5, ten: 10 }[jump[2]] ?? (Number(jump[2]) || 5)) };
  const pace = /^(?:(?:go|make it|play it|play|slow it|speed it|slow|speed) )?(?:(?:a )?(little|bit|much|lot)(?: bit)? )?(faster|quicker|up|slower|down|schneller|langsamer|más rápido|más lento|plus vite|plus lentement|più veloce|più lento|mais rápido|mais devagar)$/u.exec(text);
  if (pace && !(/^(?:up|down)$/.test(pace[2]) && !/^(?:slow|speed)/.test(text))) return { by: (/faster|quicker|up|schneller|vite|veloce|rápido/.test(pace[2]) ? 1 : -1) * (/little|bit/.test(pace[1] ?? "") ? 5 : /much|lot/.test(pace[1] ?? "") ? 25 : 10) };
  const speed = paceOf(text.replace(/^(?:play it |play |make it |set it |go |put it )?(?:to |at |the )?/, "")); if (speed !== null) return { speed };
  if (/^(?:(?:back to )?(?:the )?(?:original|normal|same|first|recorded) (?:key|pitch)|as recorded)$/.test(text)) return { steps: 0 };
  const key = new RegExp(`^(?:(?:make it|play it|go|take it|transpose(?: it)?|move it|shift it|pitch it) )?(?:(?:a )?(?:little|bit) |(${MANY} [a-z -]+?) )?(higher|lower|up|down)(?: (?:by )?(${MANY} [a-z -]+))?$`).exec(text); if (key) { const told = key[1] ?? key[4], steps = told ? stepsOf(told) : 1; return steps === null ? null : { shift: steps * (/higher|up/.test(key[3]) ? 1 : -1) }; }
  if (/^(?:start (?:here|it here|the (?:part|loop) here)|(?:the )?(?:part|loop) starts? here|starts here|from here)$/.test(text)) return { do: "from" }; if (/^(?:end (?:here|it here|the (?:part|loop) here)|(?:the )?(?:part|loop) ends? here|ends here|(?:up )?to here|until here)$/.test(text)) return { do: "to" };
  if (/^(?:loop|repeat) (?:this|that|it|the last (?:bit|part)|this (?:part|bit|section)|that (?:part|bit|section))$/.test(text)) return { do: "loop" }; const last = /^(?:loop|repeat) the last (\d{1,2}|five|ten) seconds$/.exec(text); if (last) return { do: "loop", last: { five: 5, ten: 10 }[last[1]] ?? Number(last[1]) };
  if (/^(?:(?:play )?the whole (?:song|thing)|whole song|(?:stop|no|end the|turn off the) (?:looping|loop|repeating)|stop the loop)$/.test(text)) return { do: "whole" }; if (/^(?:save|save it|save (?:the|this|my) (?:song|part|sound)|save as (?:a )?(?:sound|file|sound file)|export(?: it)?)$/.test(text)) return { do: "save" };
  return null;
}

/** `song` is the name of the one that opens with it, if any. */
export function practiceAnswer(wish, song) {
  if (wish.limits) return `A song can go from ${SPEED.least}% to ${SPEED.most}% of its speed, and up to ${KEY} half steps higher or lower. I set it as near as it goes.`;
  if (song) return "Here is your song. Change its speed and its key, or mark a part to play round and round.";
  if (wish.speed && wish.speed !== 100 && !wish.steps) return wish.speed === 50 ? "Open your song here, and I play it at half speed. Its key stays the same." : `Open your song here, and I play it at ${wish.speed}% of its speed. Its key stays the same.`;
  if (wish.steps && !wish.speed) return wish.steps > 0 ? "Open your song here, and I play it higher. Its speed stays the same." : "Open your song here, and I play it lower. Its speed stays the same.";
  return "Here is the practice page. Open a song from this device, then play it slower, in another key, or one part round and round.";
}
