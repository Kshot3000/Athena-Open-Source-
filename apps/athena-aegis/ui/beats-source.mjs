/**
 * BEAT-MAKER-1: when a beat is asked for, and what may be said to it while the
 * page is open ("faster", "no hi-hats", "surprise me").
 */
import { RegExp } from "./kept-pattern.mjs";
import { FASTEST, KITS, SLOWEST, STYLES } from "./beats-logic.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?(?:(?:i(?:'d| would) like|i want|i need|help me|let's|let us)(?: you)?(?: to)? )?/, TAIL = /,? (?:please|for me|now|right now|por favor|bitte|s'il te plaît|per favore)$/u;
const tidy = content => String(content ?? "").trim().toLowerCase().replace(/[‘’]/g, "'").replace(/[‐‑–]/g, "-").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(COURTESY, "").replace(TAIL, "");

const KINDS = [
  ["drumbass", "drum ?(?:and|&|n|'n'|'n) ?bass|dnb|d&b|jungle"], ["lofi", "(?:lo-?fi|lo fi)(?: hip[- ]?hop| study)?|study"], ["trap", "trap|drill|808"], ["hiphop", "hip[- ]?hop|rap|boom ?bap|old[- ]school"], ["house", "house|techno|edm|electronic|dance|club"],
  ["disco", "disco|disko"], ["rock", "rock|punk rock|punk"], ["reggaeton", "reggaet[oó]n|dembow"], ["funk", "funk|funky"],
], OTHER = "jazz|blues|country|metal|heavy metal|reggae|salsa|samba|bossa nova|k-?pop|pop|afrobeats?|r ?& ?b|rnb|r and b|soul|dubstep|trance|phonk|cumbia|bachata|latin|ska|classical|ambient|synthwave|amapiano|polka|waltz|swing|jersey club|garage|grime|gospel";
const MAKE = "make(?: me| us)?|create|build(?: me)?|produce|compose|cook up|come up with|put together|lay down|drop(?: me)?|give me|haz(?:me)?|hacer|crea(?:mi|me)?|crear|fais(?:-moi| moi)?|crée(?:-moi| moi)?|créer|mach(?:e)?(?: mir)?|bau(?:e)?(?: mir)?|erstell(?:e)?(?: mir)?|fammi|fai|creami|faça|faz|crie|criar|cria", PLAY = "play(?: me| us)?|start";
const BEAT = "(?:(?:drum|music|musical|backing|rhythm) ?)?beats?|(?:drum|beat|music) (?:loop|pattern|track|machine beat)s?|drum rhythm|instrumentals?|backing track|batida|musik-?beat", MUSIC = "music|track|música|musique|musik|musica";
/** What is left after the verb is read piece by piece; one unknown piece means it was about something else. */
const PIECES = [
  ...KINDS.map(([id, words]) => [new RegExp(`^(?:${words})(?=$|[ ,-])`, "u"), wish => { if (wish.style) return false; wish.style = id; }]),
  [new RegExp(`^(${OTHER})(?=$|[ ,-])`, "u"), (wish, [, name]) => { wish.other = name; }],
  [new RegExp(`^(?:${BEAT})(?=$|[ ,])`, "u"), wish => { wish.beat = true; }], [new RegExp(`^(?:${MUSIC})(?=$|[ ,])`, "u"), wish => { wish.music = true; }],
  [/^(?:at |with |in |of |a |à |mit |con |com )?(\d{2,3}) ?(?:bpm|beats (?:per|a) minute)(?=$|[ ,])/u, (wish, [, bpm]) => { wish.bpm = Number(bpm); }], [/^at (\d{2,3})$/, (wish, [, bpm]) => { wish.bpm = Number(bpm); }],
  [/^(?:sad|melancholic|longing|emotional|triste|trauriger?n?)(?=$|[ ,])/u, wish => { wish.mood = "longing"; }], [/^(?:happy|cheerful|upbeat|alegre|joyeux|fröhlichen?|allegro)(?=$|[ ,])/u, wish => { wish.mood = "happy"; }], [/^(?:dark|scary|spooky|evil|oscuro|sombre|düsteren?|cupo|sombrio)(?=$|[ ,])/u, wish => { wish.mood = "dark"; }],
  [/^(?:chill|chilled|calm|relaxing|relaxed|mellow|soft|tranquilo|ruhigen?|calme|calmo)(?=$|[ ,])/u, wish => { wish.calm = true; }], [/^(?:slow|slower|lento|lent|langsamen?|devagar)(?=$|[ ,])/u, wish => { wish.pace = -1; }], [/^(?:fast|faster|quick|rápido|rapide|schnellen?|veloce)(?=$|[ ,])/u, wish => { wish.pace = 1; }],
  [/^(?:an?|the|some|my|own|new|another|nice|good|great|cool|sick|dope|simple|quick little|little|short|catchy|style|type|kind of|un|uno|una|une|des|del?|di|da|einen|ein|eine|um|uma|and|y|et|und|e|,|-)(?=$|[ ,-])/u, () => {}],
  // What it is for changes nothing, as long as it is still the beat they ask for.
  [/^(?:(?:for|to|that|which|so|para|pour|für|per)) (?:i can |we can |you can |my |our |a |an |the |me to |us to )?(?:rap|sing|dance|study|freestyle|work|work out|sleep|song|video|videos|podcast|party|kids?|son|daughter|friend|freestyling|studying|rapping|dancing|tiktok|youtube)(?: videos?| song| intro| party)?(?: to| over| on| with)?$/, () => {}],
];
function read(text) {
  const wish = {}; let left = text.trim();
  while (left) {
    const reads = PIECES.map(([form, take]) => [form.exec(left), take]).filter(([hit]) => hit).sort((a, b) => b[0][0].length - a[0][0].length); if (!reads.length || reads[0][1](wish, reads[0][0]) === false) return null; left = left.slice(reads[0][0][0].length).replace(/^[ ,-]+/, "");
  }
  return wish;
}
const OPEN = /^(?:(?:open|show me|show|start|launch|go to|take me to|bring up|use|abre|ouvre|öffne|apri|abra) )?(?:(?:the|a|an|my|el|la|le|den|die|il|o) )?(?:beat[- ]?(?:maker|machine|builder|studio|pad)|drum[- ]?(?:machine|computer|pads?|sequencer)|step sequencer|groove ?box|caja de ritmos|boîte à rythmes|batteria elettronica|bateria eletr[ôo]nica)$/u, AS = new RegExp(`^(${MAKE}) (.+)$`, "u"), PLAYS = new RegExp(`^(?:${PLAY}) (.+)$`, "u");
/** @returns {{ look?: true, make?: true, style?, other?, mood?, bpm?, limits? } | null} */
export function parseBeatRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 140 || /\n/.test(raw)) return null; const text = tidy(raw); if (text === "/beats" || OPEN.test(text)) return { look: true };
  if (/^(?:make|create|produce) (?:beats|my own (?:beat|beats|music))$/.test(text)) return { look: true };
  const makes = AS.exec(text), plays = !makes && PLAYS.exec(text), wish = read(makes ? makes[2] : plays ? plays[1] : text); if (!wish) return null;
  // "Make house music" is one, "make some music" and "play some music" are not, and "give me a beat at 90 bpm" is the metronome's.
  const kind = wish.style ?? wish.other, named = wish.beat || wish.music && kind && makes; if (!named || !makes && !plays && !kind || makes?.[1] === "give me" && !kind && !wish.mood && !wish.calm || plays && !kind && wish.bpm) return null;
  const style = wish.style ?? (wish.other ? undefined : wish.calm ? "lofi" : undefined), from = STYLES[style], out = { make: true, ...(style && { style }), ...(!style && wish.other && { other: wish.other }), ...(wish.mood && { mood: wish.mood }) };
  if (wish.bpm !== undefined) { if (wish.bpm < SLOWEST || wish.bpm > FASTEST) out.limits = true; else out.bpm = wish.bpm; } else if (wish.pace) out.bpm = Math.round((from?.bpm ?? 100) * (wish.pace > 0 ? 1.15 : .85));
  return out;
}

const SOUND = { kick: "kicks?|kick drums?|bass drums?", snare: "snares?|snare drums?", clap: "claps?|hand ?claps?", hat: "hi-?hats?|hi hats?|hats?", cymbal: "cymbals?|open hi-?hats?|open hats?", wood: "wood(?: ?blocks?)?|clicks?", bass: "bass(?: ?line)?", chords: "chords?|keys|piano", tune: "tune|melody|lead" }, soundOf = said => Object.keys(SOUND).find(id => new RegExp(`^(?:the |a |some |that |my )*(?:${SOUND[id]})$`).test(said)), DRUMS = ["kick", "snare", "clap", "hat", "cymbal", "wood"];
const HALT = /^(?:(?:stop|pause|halt|quiet|silence|be quiet|enough)(?: (?:it|that|now|the (?:beat|music|playing)))?|para|parar|pare|arrête|stopp|ferma|basta)$/u, GO = /^(?:play|start|go|go on|resume|continue|play it(?: again)?|play the beat|let me hear it|again|empieza|los|vai|weiter)$/;
/** Words said while the page is open. */
export function hearBeats(content) {
  const text = tidy(content); if (!text || text.length > 80) return null; if (HALT.test(text)) return { do: "stop" }; if (GO.test(text)) return { do: "go" };
  if (/^(?:surprise me|another(?: one)?|something (?:else|new|different)|change it(?: up)?|mix it up|give me another(?: one)?|new one|try again|überrasch(?:e)? mich|sorpréndeme|surprends-moi|sorprendimi|me surpreenda)$/u.test(text)) return { do: "surprise" };
  if (/^(?:undo|undo that|go back|take that back|rückgängig|deshacer|annule|annulla|desfazer)$/.test(text)) return { do: "undo" }; if (/^(?:save|save it|save (?:the|this|my) beat|save as (?:a )?(?:sound|file|sound file)|export(?: it)?)$/.test(text)) return { do: "save" };
  const pace = /^(?:(?:go|make it|play it|speed it|slow it) )?(?:(?:a )?(little|bit|much|lot)(?: bit)? )?(faster|quicker|up|slower|down|schneller|langsamer|más rápido|más lento|plus vite|plus lentement|più veloce|più lento|mais rápido|mais devagar)$/u.exec(text); if (pace) return { by: (/faster|quicker|up|schneller|vite|veloce|rápido/.test(pace[2]) ? 1 : -1) * (/little|bit/.test(pace[1] ?? "") ? 4 : /much|lot/.test(pace[1] ?? "") ? 20 : 10) };
  const speed = /^(?:(?:set|make|put|change|play) (?:it|the speed|the tempo) (?:(?:to|at) )?|at |tempo )?(\d{2,3})(?: ?(?:bpm|beats (?:per|a) minute))?$/.exec(text); if (speed) return { bpm: Number(speed[1]) };
  if (/^(?:more swing|swing it|add (?:some )?swing|make it swing)$/.test(text)) return { swing: 15 }; if (/^(?:less swing|straighter|no swing|straight)$/.test(text)) return { swing: /no|^straight$/.test(text) ? -100 : -15 };
  const mood = /^(?:make it |something |more )?(?:sound )?(?:more )?(happy|happier|sad|sadder|dark|darker|warm|warmer|mellow)$/.exec(text); if (mood) return { mood: { h: "happy", s: "longing", d: "dark", w: "warm", m: "warm" }[mood[1][0]] };
  const without = /^(?:no|without|mute|take (?:away|out)|remove|turn off|drop|lose|kill) (.+)$/.exec(text) ?? /^(?:take|turn) (.+) (?:away|out|off)$/.exec(text), back = /^(?:unmute|bring back|turn on|put back|add|with) (.+?)(?: (?:back|again))?$/.exec(text) ?? /^(?:bring|turn|put) (.+) (?:back|on|back in)$/.exec(text), about = (without ?? back)?.[1];
  if (about) { if (/^(?:the |all the )?drums$/.test(about)) return without ? { off: DRUMS } : { on: DRUMS }; const id = soundOf(about); return id ? without ? { off: [id] } : { on: [id] } : null; }
  if (/^(?:show (?:me )?the (?:tune|melody)|the melody)$/.test(text)) return { tab: "tune" }; if (/^(?:show (?:me )?the drums|back to the drums)$/.test(text)) return { tab: "drums" };
  const turn = /^(?:(?:make|turn|change) it (?:into |to |more )?(?:a )?|try |now |what about |how about )(.+)$/.exec(text), as = turn && read(turn[1]); if (as?.style) return { make: true, style: as.style, ...(as.bpm && { bpm: as.bpm }) }; const kit = Object.keys(KITS).find(id => [id, KITS[id].toLowerCase()].some(name => new RegExp(`^(?:the |use the )?${name} (?:kit|drums)$`).test(text))); if (kit) return { kit };
  const asked = parseBeatRequest(text); return asked?.make ? asked : null;
}

/** `beat` is what the page came to. */
export const beatAnswer = (wish, beat) => wish.other ? `I have no ${wish.other} beat ready. Pick one of these and change it until it fits.` : wish.limits ? `A beat can go from ${SLOWEST} to ${FASTEST} beats a minute. Here is one at ${beat.bpm}.` : wish.look || !beat ? "Here is the beat maker. Pick a style, then press the squares to change it."
  : `Here is your beat: ${STYLES[beat.style]?.name ?? "My beat"}, ${beat.bpm} beats a minute. Press the squares to change it.`;
