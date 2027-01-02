/**
 * MOVIE-1: when somebody wants a video of their own cut, joined or given a
 * sound. "Make a video of a lighthouse" is not this: she makes that one (Studio).
 */
import { RegExp } from "./kept-pattern.mjs";
const COURTESY = /^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) (?:you|we|i) )?(?:please )?(?:(?:i(?:'d| would) like|i want|i need|help me|let's|let us)(?: you)?(?: to)? )?/, TAIL = /,? (?:please|for me|now|right now|por favor|bitte|s'il te plaît|per favore)$/u;
const tidy = content => String(content ?? "").trim().toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(COURTESY, "").replace(TAIL, "");
const KIND = "(?:(?:phone|iphone|home|holiday|vacation|birthday|wedding|family|short|long|little|mp4|mov|video|movie) )*", ONE = `(?:(?:a|an|the|this|that|my|our|some|one of my) )?${KIND}(?:videos?|clips?|movies?|films?|footage|recordings? of my screen)(?: files?)?(?: (?:i (?:made|took|shot|filmed|recorded)|from my phone|on my (?:pc|computer)))?`;
const MANY = `(?:(?:the|these|those|my|our|some|two|three|four|five|several|a few|all my|2|3|4|5) )*${KIND}(?:videos|clips|movies|films|footage)(?: (?:i (?:made|took|shot|filmed)|from my phone))?`;
const MUSIC = "(?:(?:some|a|the|my|background|own|nice|calm) )*(?:music|songs?|soundtracks?|sounds?|audio|mp3)", VOICE = "(?:(?:a|your|her|my|the|some) )*(?:voice ?-?overs?|voice|narration|narrator|commentary|spoken words)";
const PATHS = [
  [new RegExp(`^(?:open |show me |start |go to |take me to |bring up )?(?:the |a )?(?:video (?:editor|editing|cutter|trimmer|joiner|converter)|movie (?:editor|maker)|edit videos)$`), ""],
  [new RegExp(`^(?:edit|fix up|work on) ${ONE}$`), ""],
  [new RegExp(`^(?:trim|cut|shorten|crop|clip|snip|split)(?: down)? ${ONE}(?: (?:down|shorter|in (?:two|half)|to .{1,30}))?$`), "trim"],
  [new RegExp(`^(?:make|cut) ${ONE} shorter$`), "trim"],
  [new RegExp(`^(?:cut|trim|take|remove|delete) (?:off )?(?:the )?(?:beginning|start|end|ending|middle|first .{1,16}|last .{1,16}|a (?:part|piece|bit)|parts?)(?: off| out)? (?:of|from|off|out of) ${ONE}$`), "trim"],
  [/^(?:(?:convert|turn|change|make) )?(?:(?:an?|my|this|the|these|some) )?(?:mov|avi|mkv|webm|wmv|m4v|hevc)(?: files?| videos?)? (?:in)?to (?:an? )?mp4(?: files?| videos?)?$/, "save"],
  [new RegExp(`^(?:join|merge|combine|put together|stitch(?: together)?|glue|connect|string together) ${MANY}(?: together)?(?: (?:into|in|as) (?:one|a single|1)(?: .{1,16})?)?$`), "join"],
  [new RegExp(`^(?:put|bring|join|stitch) ${MANY} (?:together|into one(?: .{1,16})?)$`), "join"],
  [new RegExp(`^(?:add|put|lay|place|set) ${MUSIC} (?:to|on|in|into|over|under|behind) ${ONE}$`), "music"], [new RegExp(`^(?:set|put) ${ONE} to music$`), "music"],
  [new RegExp(`^(?:add|put|record|lay) ${VOICE} (?:to|on|in|over|for|under) ${ONE}$`), "voice"], [new RegExp(`^(?:narrate|talk over|speak over|do a voice ?over for) ${ONE}$`), "voice"],
  [new RegExp(`^(?:mute|silence) ${ONE}$`), "trim"], [new RegExp(`^(?:remove|delete|take out|turn off) (?:the )?(?:sound|audio|noise|music) (?:from|of|in) ${ONE}$`), "trim"],
  [new RegExp(`^(?:extract|get|take|pull|save|rip) (?:the |just the |only the )?(?:sound|audio|music|song|mp3)(?: out)? (?:of|from|out of|off) ${ONE}(?: as (?:an? )?mp3)?$`), "sound"], [new RegExp(`^(?:convert|turn|change|make) ${ONE} (?:in)?to (?:an? )?(?:mp3|sound file|audio file)$`), "sound"],
  [new RegExp(`^(?:convert|turn|change|save|make) ${ONE} (?:in)?(?:to|as) (?:an? )?(?:mp4|tall|vertical|wide|horizontal|square)(?: (?:video|file|one|format))?$`), "save"],
  [new RegExp(`^make ${ONE} (?:tall|vertical|wide|horizontal|square)$`), "save"],
  // The app's other languages.
  [/^(?:(?:ein |mein |das )?video (?:bearbeiten|schneiden|kürzen)|videobearbeitung|(?:bearbeite|schneide|kürze) (?:ein|mein|das|dieses) video|(?:edita|editar|corta|cortar|recorta|recortar) (?:un|mi|el|este) v[ií]deo|(?:modifie|modifier|coupe|couper|monte|monter) (?:une|ma|la|cette) vidéo|(?:modifica|modificare|taglia|tagliare|monta|montare) (?:un|il mio|il|questo) video|(?:edite|editar|corte|cortar) (?:um|meu|o|este) vídeo)$/u, "trim"],
  [/^(?:(?:füge|verbinde|zusammenfügen) .{0,12}videos(?: zusammen)?|videos (?:zusammenfügen|verbinden)|(?:une|unir|junta|juntar) (?:mis |los |dos |vários |meus |dois )?v[ií]deos|(?:assemble|assembler|joins|joindre) (?:mes |des |deux |les )?vidéos|(?:unisci|unire) (?:i miei |i |due )?video)$/u, "join"],
  [/^(?:(?:füge )?musik (?:zu |unter )?(?:einem |meinem |mein |ein )?video(?: hinzu(?:fügen)?| legen)?|(?:pon|poner|añade|añadir) música a (?:un|mi) v[ií]deo|(?:mets|mettre|ajoute|ajouter) de la musique (?:à|sur) (?:une|ma) vidéo|(?:metti|mettere|aggiungi|aggiungere) (?:la )?musica (?:a|al) (?:un |mio )?video|(?:põe|coloque|colocar|adicione|adicionar) música (?:em|no|ao) (?:um |meu )?vídeo)$/u, "music"],
  [/^(?:(?:ein |mein |das )?video drehen|drehe? (?:ein|mein|das|dieses) video|(?:gira|girar|rota|rotar) (?:un|mi|el|este) v[ií]deo|(?:tourne|tourner|pivoter|faire pivoter|fais pivoter) (?:une|ma|la|cette) vidéo|(?:ruota|ruotare|gira|girare) (?:un|il mio|il|questo) video|(?:gire|girar|rotacione|rotacionar) (?:um|meu|o|este) vídeo)$/u, "turn", { do: "turn", value: 90 }],
  [/^(?:(?:ein |mein |das )?video (?:verkleinern|komprimieren)|(?:verkleinere|komprimiere) (?:ein|mein|das|dieses) video|(?:comprime|comprimir|reduce|reducir) (?:un|mi|el|este) v[ií]deo|(?:compresse|compresser|réduis|réduire) (?:une|ma|la|cette) vidéo|(?:comprimi|comprimere|riduci|ridurre) (?:un|il mio|il|questo) video|(?:comprima|comprimir|reduza|reduzir) (?:um|meu|o|este) vídeo)$/u, "limit", { do: "limit" }],
];
/** What can be done as soon as the video is chosen, and what alone is reason enough to open the page. */
export const AT_ONCE = new Set(["head", "tail", "keepfirst", "keeplast", "from", "to", "span", "dropspan", "half", "sound", "shape", "turn", "speed", "limit", "both", "soft", "gain", "share"]);
const ALONE = { both: "trim", turn: "turn", speed: "speed", limit: "limit", dropspan: "trim", middle: "trim", cannot: "cannot" };
const ANY_ONE = new RegExp(`\\b${ONE}(?![\\p{L}'-])`, "u");
/**
 * `next` is what to do with the video as soon as it is chosen; `own` when a certain video was meant ("my video"), not just any.
 * @returns {{ focus: ""|"trim"|"join"|"music"|"voice"|"sound"|"save"|"turn"|"speed"|"limit"|"cannot", next?: object, own?: true } | null}
 */
export function parseMovieRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 150 || /\n/.test(raw)) return null;
  const text = tidy(raw), hit = PATHS.find(([form]) => form.test(text)), named = ANY_ONE.exec(text)?.[0] ?? "";
  // "Make a video twice as fast" is "make it twice as fast" said of a video that is not open yet.
  let next = hit?.[2] ?? (named ? movieNext(text.replace(ANY_ONE, "it")) : null);
  // "This film is too slow" is about the evening, not about a file.
  if (!hit && /^(?:films?|movies?|recordings?)$/.test(named.split(" ").at(-1)) && /^(?:the|this|that|my|our|a|an|films?|movies?)\b.* (?:is|was|looks?|came out)\b/.test(text)) next = null;
  if (!hit && !Object.hasOwn(ALONE, next?.do ?? "")) return null;
  return { focus: hit ? hit[1] : ALONE[next.do], ...(next && AT_ONCE.has(next.do) ? { next, ...(/^(?:my|this|that|the)\b/.test(named) ? { own: true } : {}) } : {}) };
}
const CAN = "cut it, turn it, slow it down or speed it up, join it with others, make it tall, wide or square, make its file small enough to send, and add music or my voice";
export const MOVIE_CANNOT = `That I can't do to a video. I can ${CAN}. For more than that, Kdenlive is free: say “get Kdenlive”.`;
/** What she does with the video once it is chosen. */
function promise({ do: what, value, by }) {
  if (what === "turn") return "I turn it"; if (what === "speed") return (value ?? by) < 1 ? "I slow it down" : "I speed it up"; if (what === "sound") return "I take its sound out"; if (what === "shape") return `I make it ${value}`;
  if (what === "limit") return value === 0 ? "I leave the file as large as it needs to be" : `I keep the finished file under ${value || 20} MB`; if (what === "gain") return (value ?? by) < 1 ? "I make its sound quieter" : "I make its sound louder"; if (what === "soft") return "I let it fade in and out"; return what === "both" ? "I do that right away" : "I cut it right away";
}
export const movieAnswer = (wish, missing) => wish.focus === "cannot" ? (/^Editing/.test(missing) ? `I can't do that to a video. In Athena on a Windows PC I can ${CAN}.` : MOVIE_CANNOT) : missing.replace(/^She needs her/, "I need my") || (wish.next ? `Choose your video, and ${promise(wish.next)}.` : "") || {
  join: "Choose your videos, and I put them together in the order you like.", music: "Choose the video first, then the music. I turn it down while I speak and let it end softly.",
  voice: "Choose the video first, then write what I should say.", sound: "Choose the video, then press Only the sound.", save: "Choose your video, then press Make the video. What I save is an MP4.",
}[wish.focus] || "Choose your video. You can cut it, turn it, change its speed, join it with others, and add music or my voice.";

const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, fifteen: 15, twenty: 20, thirty: 30, half: .5 }, LONG = `((?:\\d+(?:[.,]\\d+)?|${Object.keys(NUMBER).join("|")})(?: an?)?) ?(s|secs?|seconds?|m|mins?|minutes?)(?![a-z])`;
const seconds = (count, unit) => { const word = count.replace(/ an?$/, ""), many = NUMBER[word] ?? Number(word.replace(",", ".")); return many * (/^m/.test(unit) ? 60 : 1); };
// MOVIE-TURN-1: turned, slower, faster, and small enough to send.
const MANY_TIMES = { half: .5, double: 2, twice: 2, triple: 3, thrice: 3, quarter: .25, normal: 1, original: 1, regular: 1, full: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twenty: 20 };
const times = word => MANY_TIMES[word] ?? Number(String(word).replace(",", "."));
function turnOf(way) {
  const text = way.trim().replace(/^(?:by |over )/, "").replace(/^(?:another |a |one )?(?:quarter(?: turn)?|90(?: ?°| degrees?)?)/, "quarter").replace(/^(?:(?:a )?half(?: turn)?|180(?: ?°| degrees?)?)(?: (?:around|round))?$/, "around");
  if (/^(?:270(?: ?°| degrees?)?|(?:quarter )?(?:to the )?left|(?:quarter )?(?:counter-?|anti-?)clockwise)$/.test(text)) return 270;
  if (/^(?:around|round|upside down|on its head|(?:all )?the way (?:a)?round|the other way(?: (?:a)?round)?)$/.test(text)) return 180;
  return /^(?:|(?:quarter )?(?:to the )?right|(?:quarter )?clockwise|quarter|again|once more|one more time|upright|up|sideways|the right way(?: (?:up|(?:a)?round))?)$/.test(text) ? 90 : 0;
}
function paceOf(text, IT) {
  let m; const GO = "(?:go |play |run |move )?", N = `(\\d+(?:[.,]\\d+)?|${Object.keys(MANY_TIMES).join("|")})`;
  if (new RegExp(`^(?:(?:put|play|make|turn|show|run|set) ${IT} (?:in(?:to)?|as|at)? ?|in |make )?(?:an? )?(?:slow[- ]?mo(?:tion)?|slo-?mo)(?: (?:video|clip|it))?(?: (?:of|from|out of|with) ${IT})?$`).test(text)) return { value: .5 };
  if (new RegExp(`^(?:make|turn|create)(?: ${IT})?(?: in(?:to)?)? (?:an? )?time-?\\s?lapse(?: (?:of|from|out of|with) ${IT})?$`).test(text)) return { value: 8 };
  if (m = new RegExp(`^(?:make|let|have) ${IT} ${GO}(?:at )?${N}(?: ?x| times)? (?:as |the |its )?(?:(fast|slow)(?:er)?|(?:the )?speed)(?: as (?:it is|now|before))?$`).exec(text)) { const n = times(m[1]); return { value: m[2] === "slow" && n > 1 ? 1 / n : n }; }
  if (m = new RegExp(`^(?:make|let|have) ${IT} ${GO}(\\d{1,3}) ?(?:%|percent) (fast|slow)er$`).exec(text)) return { value: 1 + (m[2] === "fast" ? 1 : -1) * m[1] / 100 };
  if (m = new RegExp(`^(?:(?:play|run|put|set|make|speed up|slow down|speed|slow|have|let) ${IT} ${GO}(?:up |down )?(?:back )?(?:(?:at|to|by|in|on) )?|back to |at )?(?:its |the )?(\\d{1,3} ?(?:%|percent)|${N.slice(1, -1)})(?: ?x| times)?(?: (?:as )?(?:the |its |normal |original )?speed)?$`).exec(text)) {
    // "Make it 10" and "set it to 4" say nothing about speed by themselves.
    if (!/speed|slow|\dx\b|\d x\b/.test(text)) return null; const part = /^(\d+) ?(?:%|p)/.exec(m[1]); return { value: part ? part[1] / 100 : times(m[1]) };
  }
  const LITTLE = "(?:a (?:little|bit|tad|touch)(?: bit)? |slightly )?", LOT = "(?:much |a lot |way |far |even )?";
  const slower = new RegExp(`^(?:(?:make|let|have|play|run) ${IT} ${GO})?(${LITTLE})(${LOT})slower$|^slow (?:${IT} down|down ${IT}|${IT})(?: (a (?:little|bit)|slightly))?$|^(?:${IT}(?: is|'s)|too) (?:going |playing |moving )?(?:(?:a (?:little|bit) )?(?:much |way )?too )?fast$`).exec(text);
  const faster = slower ? null : new RegExp(`^(?:(?:make|let|have|play|run) ${IT} ${GO})?(${LITTLE})(${LOT})(?:faster|quicker)$|^speed (?:${IT} up|up ${IT}|${IT})(?: (a (?:little|bit)|slightly))?$|^(?:${IT}(?: is|'s)|too) (?:going |playing |moving )?(?:(?:a (?:little|bit) )?(?:much |way )?too )?slow$`).exec(text);
  const said = slower ?? faster; if (!said || /(?: is|'s) (?:fast|slow)$/.test(text)) return null;
  const little = said[1] || said[3], lot = /much|lot|way|far/.test(said[2] ?? ""); return { by: slower ? little ? .75 : lot ? .25 : .5 : little ? 1.25 : lot ? 4 : 2 };
}
const SENDING = "(?:to (?:send|e-?mail|mail|share|upload|post|text|attach|go by e-?mail)(?: .{1,30})?|for (?:(?:an? |my )?(?:e-?mails?|text|message|attachment)|sending|gmail|outlook|discord|whats ?app|messenger|signal|telegram))";
function limitOf(text, IT) {
  let m; const UNIT = "(mb|megs?|megabytes?|gb|gigs?|gigabytes?)", UNDER = "(?:under|below|less than|smaller than|at most|no (?:more|bigger|larger) than|max(?:imum)?|up to|to|within)";
  if (m = new RegExp(`^(?:(?:make|keep|get|bring|save|shrink|compress|reduce|cut|have|hold) (?:${IT}|the (?:file|size)) (?:down )?(?:to be )?)?(?:${UNDER} )?(?:be )?(?:${UNDER} )?(\\d{1,4}) ?${UNIT}(?: or less)?$`).exec(text)) { const mb = m[1] * (/^g/.test(m[2]) ? 1000 : 1); return mb >= 1 ? { value: mb } : null; }
  if (/^(?:any size|no (?:size )?limit|(?:remove|drop|without) the (?:size )?limit|(?:it can be )?as (?:big|large) as it (?:wants|needs|has)(?: to be)?)$/.test(text)) return { value: 0 };
  const smaller = new RegExp(`^(?:(?:compress|shrink|reduce) ${IT}|make ${IT} (?:a (?:lot|bit|little) |much |even )?(?:smaller|lighter)|(?:make|get) (?:the|its) (?:video )?(?:file|file size|size)(?: of ${IT})? (?:smaller|down)|(?:make|get) ${IT} (?:file )?size (?:smaller|down)|(?:reduce|shrink|lower) (?:the|its) (?:file )?size(?: of ${IT})?|(?:reduce|shrink) ${IT} (?:file )?size|make ${IT} take (?:up )?less (?:space|room)|${IT}(?: is|'s) (?:still )?(?:much |way )?too (?:big|large|heavy)(?: ${SENDING})?|(?:make|get|shrink|compress|prepare|save) ${IT} (?:(?:smaller|small|light|little) (?:enough )?)?${SENDING}|(?:still |it's )?too (?:big|large)(?: ${SENDING})?)$`);
  if (!smaller.test(text)) return null; return /discord/.test(text) ? { value: 10 } : /whats ?app/.test(text) ? { value: 16 } : {};
}
const MOMENT = "(\\d+(?::\\d\\d){0,2})(?: ?(?:s|secs?|seconds?))?";
function newest(text, IT) {
  let m;
  if (m = new RegExp(`^(?:turn|rotate|tilt) ${IT}(| .{1,40})$`).exec(text) ?? new RegExp(`^(?:flip) ${IT} (upside down|around|round|over)$`).exec(text)) { const value = turnOf(m[1].replace(/^over$/, "around")); if (value) return { do: "turn", value }; }
  if (/^(?:no,? )?(?:now )?the other way(?: (?:a)?round)?$/.test(text)) return { do: "turn", value: 180 };
  if (m = new RegExp(`^${IT}(?: is|'s| looks| came out| plays)? (?:still )?(sideways|on its side|lying (?:down|on its side)|upside[- ]down|on its head)$|^(?:fix|straighten|turn|rotate) (?:an? |my |the |this )?(sideways|upside[- ]down) (?:it|video|clip)$`).exec(text)) return { do: "turn", value: /^(?:up|on its head)/.test(m[1] ?? m[2]) ? 180 : 90 };
  const pace = paceOf(text, IT); if (pace && !(pace.value <= 0) && !Number.isNaN(pace.value)) return { do: "speed", ...pace };
  const limit = limitOf(text, IT); if (limit) return { do: "limit", ...limit };
  if (m = new RegExp(`^(?:(?:cut|take|edit|leave) out|remove|delete|drop|skip|(?:cut|take|leave)(?= .* out(?: (?:of|from) ${IT})?$))(?: (?:the|that|a) (?:part|bit|piece|section|stretch))?(?: (?:from|between))? ${MOMENT} ?(?:to|until|till|through|and|-|–) ?${MOMENT}(?: out)?(?: (?:of|from|in) ${IT})?$|^cut the (?:part|bit|piece|section)(?: (?:from|between))? ${MOMENT} ?(?:to|until|till|and|-|–) ?${MOMENT}$`).exec(text)) return { do: "dropspan", at: m[1] ?? m[3], value: m[2] ?? m[4] };
  if (new RegExp(`^(?:cut|take|remove|delete|leave|trim)(?: out)? (?:the|a|some) (?:middle|(?:part|bit|piece|section)s?(?: (?:in|from) the middle)?)(?: (?:part|bit|section))?(?: out)?(?: (?:of|from|out of|in) ${IT})?$`).test(text)) return { do: "middle" };
  return null;
}
/**
 * MOVIE-TALK-1: the next sentence to the video on the page: "cut the first ten seconds", "add music", "mute it", "make it tall".
 * @returns {{ do: string, seconds?: number, at?: string, value?: unknown, by?: number } | null}
 */
export function movieNext(content) {
  const wish = oneWish(content); if (wish && wish.do !== "cannot") return wish;
  // "Cut the first 10 seconds and make it smaller": two things she can both do at once.
  const two = /^(.{4,120}?),? (?:and then|and|then) (.{3,120})$/i.exec(tidy(content)); if (!two) return wish;
  const of = [oneWish(two[1]), oneWish(two[2]) ?? oneWish(`make it ${two[2]}`)]; return of.every(w => w && w.do !== "both" && AT_ONCE.has(w.do)) ? { do: "both", of } : wish;
}
function oneWish(content) {
  const text = tidy(content).replace(/^(?:now|and|then|also|ok|okay|no,|great|so)[, ]+/, "").replace(/(?: (?:too|as well|instead|again))$/, ""); if (!text || text.length > 300) return null; let m; const IT = "(?:it|this|that|the (?:video|clip|movie|film)|my (?:video|clip|movie))";
  if (m = new RegExp(`^(?:cut|trim|take|remove|delete|drop|skip|lose)(?: off| out)? (?:the )?(first|last) ${LONG}(?: (?:off|out|away))?(?: (?:of|from|off) ${IT})?$`).exec(text)) return { do: m[1] === "first" ? "head" : "tail", seconds: seconds(m[2], m[3]) };
  if (m = new RegExp(`^(?:cut|trim|take) ${LONG} (?:off|from) the (start|beginning|front|end|back)(?: of ${IT})?$`).exec(text)) return { do: /^(?:end|back)$/.test(m[3]) ? "tail" : "head", seconds: seconds(m[1], m[2]) };
  if (m = new RegExp(`^(?:only |just )?(?:keep|use)(?: only| just)? (?:the )?(first|last) ${LONG}(?: of ${IT})?$`).exec(text)) return { do: m[1] === "first" ? "keepfirst" : "keeplast", seconds: seconds(m[2], m[3]) };
  if (m = new RegExp(`^(?:make|cut|shorten|trim) ${IT} (?:down )?(?:to )?(?:be )?(?:only )?${LONG}(?: long)?$`).exec(text)) return { do: "keepfirst", seconds: seconds(m[1], m[2]) };
  if (m = new RegExp(`^(?:(?:let|make|have) ${IT} )?(start|begin|end|stop)(?: ${IT})? at (\\d+(?::\\d\\d){0,2})(?: ?(?:s|secs?|seconds?))?$`).exec(text)) return { do: /^(?:start|begin)$/.test(m[1]) ? "from" : "to", at: m[2] };
  if (m = new RegExp(`^(?:keep|cut)(?: ${IT})? from (\\d+(?::\\d\\d){0,2}) (?:to|until|till|-) (\\d+(?::\\d\\d){0,2})$`).exec(text)) return { do: "span", at: m[1], value: m[2] };
  if (new RegExp(`^(?:cut|split|divide) ${IT} (?:in|into) (?:two|half|2)(?: (?:parts|pieces|clips))?$`).test(text)) return { do: "half" };
  if (new RegExp(`^(?:undo(?: (?:it|that|the last (?:one|change|step)))?|(?:take|put) (?:it|that) back)$`).test(text)) return { do: "undo" }; if (/^(?:start over|start again|begin again|a new one)$/.test(text)) return { do: "again" };
  if (new RegExp(`^(?:mute|silence) ${IT}$|^(?:remove|delete|take (?:out|away|off)|turn off|no|without) (?:the |its |its own )?(?:own |original )?(?:sound|audio|noise)(?: (?:from|of) ${IT})?$`).test(text)) return { do: "sound", value: false }; if (/^(?:unmute it|(?:put|turn|bring) the (?:sound|audio) back(?: on)?|turn (?:the )?(?:sound|audio) on|keep (?:the|its)(?: own)? (?:sound|audio))$/.test(text)) return { do: "sound", value: true };
  if (/^(?:remove|delete|take (?:out|away|off)|no|without|turn off) (?:the )?(?:music|song)$/.test(text)) return { do: "nosong" }; if (m = /^(?:(?:make|turn) (?:the )?(?:music|song) (louder|quieter|softer|up|down|lower)|(?:the )?(?:music|song) is too (loud|quiet)|(louder|quieter|softer) (?:music|song)|turn (up|down) the (?:music|song)|turn it (up|down))$/.exec(text)) return { do: "loud", value: /^(?:louder|up|quiet)$/.test(m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]) ? 20 : -20 };
  if (new RegExp(`^(?:add|put|use|choose|give ${IT})(?: in)? (?:some |a |my |the |another |other |different |nice |calm )*(?:music|song|soundtrack|background music)(?: (?:to|on|in|under|behind|over) ${IT})?$`).test(text)) return { do: "song" };
  if (/^(?:remove|delete|take (?:out|away|off)|no) (?:the |your |her )?(?:voice(?: ?-?over)?|narration|words)$/.test(text)) return { do: "novoice" };
  if (m = /^(?:say|speak|tell them|narrate)(?:: ?| ?(?=["“])| (?=.*(?:over|at the (?:start|beginning) of) (?:it|this|that|the (?:video|clip|movie))$))["“']?(.{3,240}?)["”']?(?: (?:over|in|on|at the (?:start|beginning) of) (?:it|this|that|the (?:video|clip|movie)))?$/i.exec(String(content).trim().replace(/[.\s]+$/, ""))) return { do: "say", value: m[1].replace(/^./u, one => one.toUpperCase()) };
  if (new RegExp(`^(?:add|put|record)(?: in)? (?:your|a|the|some) (?:voice(?: ?-?over)?|narration|spoken words)(?: (?:to|on|over|in) ${IT})?$`).test(text)) return { do: "voice" };
  if (m = new RegExp(`^(?:make|turn|save)(?: ${IT})? (?:in(?:to)?|as|for)? ?(?:an? )?(tall|vertical|portrait|upright|wide|landscape|horizontal|square|(?:phone|phones|tiktok|instagram|reels?|youtube))(?: (?:video|format|shape|one))?$`).exec(text)) return { do: "shape", value: m[1] === "square" ? "square" : /wide|land|horiz|youtube/.test(m[1]) ? "wide" : "tall" };
  if (/^(?:add|put in|open|choose|take|use) (?:another|a|one more|the next|a second|more|some more|other|a different) (?:videos?|clips?|one|movies?|files?)(?: (?:to|after|behind) (?:it|this|that|the (?:video|clip|movie|film)))?$/.test(text)) return { do: "add" }; if (/^(?:remove|delete|take out) (?:this|that|the) (?:clip|one)$/.test(text)) return { do: "remove" };
  if (new RegExp(`^(?:only the (?:sound|audio|music)|(?:just |only )?(?:get|take|save|extract|give me|keep)(?: me)?(?: only| just)? the (?:sound|audio|music)(?: (?:of|from) ${IT})?|(?:make|turn|convert|save)(?: ${IT}) (?:(?:in(?:to)?|to|as) )?(?:an? )?(?:mp3|sound file|audio file))$`).test(text)) return { do: "only" };
  if (new RegExp(`^(?:make|create|build|finish|render) (?:${IT})(?: (?:now|an? mp4))?$|^(?:i'm |i am )?(?:done|finished)$`).test(text)) return { do: "make" }; if (new RegExp(`^(?:save|download|export|keep)(?: (?:${IT}))?(?: as (?:an? )?(?:mp4|video|file)(?: file)?)?$`).test(text)) return { do: "save" };
  if (/^(?:how long is (?:it|this|that|the (?:video|clip))(?: now)?|what's the length)$/.test(text)) return { do: "long" };
  const fresh = newest(text, IT); if (fresh) return fresh;
  if (new RegExp(`^(?:get|take|save|grab|make|pull|cut)(?: me)? (?:an? |one )?(?:still(?: (?:picture|photo|image))?|picture|photo|frame|image|screenshot|snapshot)(?: out)? (?:from|of|out of) ${IT}$|^(?:add|put) (?:an? |some |my )?(?:titles?|name|date|logo|stickers?|emojis?) (?:to|on|in|over) ${IT}$|^(?:make|turn) ${IT} (?:louder|quieter)$`).test(text)) return { do: "cannot" };
  if (new RegExp(`^(?!.*\\b(?:photos?|pictures?|images?|voice)\\b)(?:make|play|turn|speed|slow|rotate|flip|stabili[sz]e|reverse|brighten|convert|save|put|add)\\b.*\\b(?:slower|faster|slow motion|slow-?mo|speed|sped|gif|subtitles?|captions?|text|words|brighter|darker|black and white|rotate|upside down|sideways|backwards|reverse|transitions?|effects?|filters?)\\b`).test(text) && new RegExp(`\\b(?:it|this|that|video|clip|movie|gif|subtitles?|captions?|transitions?|effects?|filters?)\\b`).test(text) || new RegExp(`^(?:rotate|flip|reverse|stabili[sz]e|brighten|speed up|slow down) ${IT}$|^(?:speed|slow) ${IT} (?:up|down)$`).test(text)) return { do: "cannot" };
  return null;
}
