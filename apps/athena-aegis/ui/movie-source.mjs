/**
 * MOVIE-1: when somebody wants a video of their own cut, joined or given a
 * sound. "Make a video of a lighthouse" is not this: she makes that one (Studio).
 */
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
];
/** @returns {{ focus: ""|"trim"|"join"|"music"|"voice"|"sound"|"save" } | null} */
export function parseMovieRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 150 || /\n/.test(raw)) return null;
  const text = tidy(raw), hit = PATHS.find(([form]) => form.test(text));
  return hit ? { focus: hit[1] } : null;
}
export const movieAnswer = (wish, missing) => missing.replace(/^She needs her/, "I need my") || {
  join: "Choose your videos, and I put them together in the order you like.", music: "Choose the video first, then the music. I turn it down while I speak and let it end softly.",
  voice: "Choose the video first, then write what I should say.", sound: "Choose the video, then press Only the sound.",
}[wish.focus] || "Choose your video. You can cut it, join it with others, and add music or my voice.";

const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, fifteen: 15, twenty: 20, thirty: 30, half: .5 }, LONG = `((?:\\d+(?:[.,]\\d+)?|${Object.keys(NUMBER).join("|")})(?: an?)?) ?(s|secs?|seconds?|m|mins?|minutes?)`;
const seconds = (count, unit) => { const word = count.replace(/ an?$/, ""), many = NUMBER[word] ?? Number(word.replace(",", ".")); return many * (/^m/.test(unit) ? 60 : 1); };
/**
 * MOVIE-TALK-1: the next sentence to the video on the page: "cut the first ten seconds", "add music", "mute it", "make it tall".
 * @returns {{ do: string, seconds?: number, at?: string, value?: unknown } | null}
 */
export function movieNext(content) {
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
  if (/^(?:add|put in|open|choose|take|use) (?:another|a|one more|the next|a second|more|some more|other|a different) (?:videos?|clips?|one|movies?|files?)$/.test(text)) return { do: "add" }; if (/^(?:remove|delete|take out) (?:this|that|the) (?:clip|one)$/.test(text)) return { do: "remove" };
  if (new RegExp(`^(?:only the (?:sound|audio|music)|(?:just |only )?(?:get|take|save|extract|give me|keep)(?: me)?(?: only| just)? the (?:sound|audio|music)(?: (?:of|from) ${IT})?|(?:make|turn|convert|save)(?: ${IT}) (?:(?:in(?:to)?|to|as) )?(?:an? )?(?:mp3|sound file|audio file))$`).test(text)) return { do: "only" };
  if (new RegExp(`^(?:make|create|build|finish|render) (?:${IT})(?: (?:now|an? mp4))?$|^(?:i'm |i am )?(?:done|finished)$`).test(text)) return { do: "make" }; if (new RegExp(`^(?:save|download|export|keep)(?: (?:${IT}))?(?: as (?:an? )?(?:mp4|video|file)(?: file)?)?$`).test(text)) return { do: "save" };
  if (/^(?:how long is (?:it|this|that|the (?:video|clip))(?: now)?|what's the length)$/.test(text)) return { do: "long" };
  if (new RegExp(`^(?!.*\\b(?:photos?|pictures?|images?|voice)\\b)(?:make|play|turn|speed|slow|rotate|flip|stabili[sz]e|reverse|brighten|convert|save|put|add)\\b.*\\b(?:slower|faster|slow motion|slow-?mo|speed|sped|gif|subtitles?|captions?|text|words|brighter|darker|black and white|rotate|upside down|sideways|backwards|reverse|transitions?|effects?|filters?)\\b`).test(text) && new RegExp(`\\b(?:it|this|that|video|clip|movie|gif|subtitles?|captions?|transitions?|effects?|filters?)\\b`).test(text) || new RegExp(`^(?:rotate|flip|reverse|stabili[sz]e|brighten|speed up|slow down) ${IT}$|^(?:speed|slow) ${IT} (?:up|down)$`).test(text)) return { do: "cannot" };
  return null;
}
