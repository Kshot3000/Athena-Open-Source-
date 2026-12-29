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
