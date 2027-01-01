/**
 * MUSIC-TALK-1: what people say to the music while it plays, and songs she
 * has not. "Turn it up a bit", "volume 30", "play that again", "something
 * else", "what's next". Pure words; music-view.mjs does what was asked.
 *
 * Asked last, after everything else that could be meant by "stop" or "turn it
 * off", so short words are about the music only when nobody else took them.
 */
import { kept } from "./kept-pattern.mjs";
import { SPAN, spanMs } from "./reminder-times.mjs";
import { tidy } from "./music-until.mjs";

const SONG = "(?:music|songs?|tunes?|track|piece|sound|rain|waves|noise|(?:white|brown) noise)";
const THIS = `(?:the |this |that |my |your )?${SONG}`, IT = `(?:it|that|this|this one|that one|${THIS})`;
const VOLUME = "(?:the |my |your )?(?:(?:music|song|sound)(?:'s)? )?volume(?: (?:of|on|for) (?:the |this )?(?:music|song))?", WHAT = `(?:${VOLUME}|${IT})`;
const whole = pattern => new RegExp(`^(?:${pattern})$`);

// How much louder: three sizes of step, taken out of the sentence first.
const FULL = /\b(?:all the way|to (?:the )?(?:max(?:imum)?|full)|as (?:loud|quiet|soft|low|far) as (?:it (?:goes|gets|will go|can(?: go)?)|possible))\b/, LOT = /\b(?:a (?:whole )?lot|way|much|loads|far|really)\b/, BIT = /\b(?:(?:just )?(?:a )?(?:little |tiny |wee )?bit|(?:just )?a (?:little|touch|notch|tad|hair)|slightly)\b/;
const UP = whole(`(?:turn|crank|put|bring) ${WHAT} up|(?:turn|crank|pump) up ${WHAT}|(?:raise|increase|boost) ${WHAT}|(?:(?:make|play|turn|have) )?${WHAT} louder|louder|${VOLUME} up|(?:it|that|this|${THIS})(?:'s| is) (?:too|so) (?:quiet|soft|low|faint)|too (?:quiet|soft|low|faint)|i (?:can't|cannot|can not|can barely|can hardly|can't even) hear (?:it|${THIS})`);
const DOWN = whole(`(?:turn|put|bring) ${WHAT} down|turn down ${WHAT}|(?:lower|reduce|decrease|soften) ${WHAT}|(?:(?:make|play|turn|have) )?${WHAT} (?:quieter|softer|lower|less loud)|quieter|softer|lower|(?:not (?:so|too|that) |less )loud|${VOLUME} down|(?:it|that|this|${THIS})(?:'s| is) (?:too|so) loud|too loud`);
const VERB = "(?:set|put|turn|change|make|bring|play|keep|have)", MOST = whole(`(?:${VERB} )?(?:the )?(?:full|max(?:imum)?|top|highest) volume|(?:${VERB} )?${VOLUME} (?:to |at |on )?(?:the )?(?:full|max(?:imum)?|highest)|(?:${VERB} )?${IT} (?:to|at|on) (?:the )?(?:full|max(?:imum)?|highest)(?: volume)?`);
const LEAST = whole(`(?:${VERB} )?(?:the )?(?:min(?:imum)?|lowest) volume|(?:${VERB} )?${VOLUME} (?:to |at |on )?(?:the )?(?:min(?:imum)?|lowest)`), HALF = whole(`(?:${VERB} )?(?:the )?half (?:the )?volume|(?:${VERB} )?${VOLUME} (?:to |at |on )?half|${VERB} ${IT} (?:to|at|on) half(?: volume)?`);
const LEVEL = whole(`(?:${VERB} )?(?:${VOLUME})(?: (?:up|down))?(?: (?:to|at|on))? (\\d{1,3}) ?(?:%|percent)?|${VERB} ${IT}(?: (?:up|down))? (?:to|at|on) (\\d{1,3}) ?(?:%|percent)?(?: volume)?|(?:the )?music (?:to |at )?(\\d{1,3}) ?(?:%|percent)`);
const HOW_LOUD = whole(`(?:what(?:'s| is)|check|how (?:high|loud|low) is) ${VOLUME}(?: (?:at|on|set to))?|how loud is (?:it|this|${THIS})|what volume is (?:it|this|${THIS})(?: (?:at|on))?`);

const UNMUTE = whole(`unmute(?: ${WHAT})?|(?:turn|switch|put|bring) (?:${VOLUME}|${THIS}|it) (?:back )on(?: again)?|(?:turn|switch) (?:on ${VOLUME}|${VOLUME} on)|(?:turn|switch|put) (?:back )?on ${THIS} again|bring back ${THIS}`);
const MUTE = whole(`mute(?: (?:it|that|this|everything|${VOLUME}))?|silence(?: (?:it|that|this|${THIS}))?|(?:turn|switch|shut) (?:off ${VOLUME}|${VOLUME} off)`);
const PAUSE = whole(`pause (?:it|that|this|everything)|(?:pause|stop)(?: ${IT})? for (?:now|a (?:second|sec|minute|moment|bit))`), STOP = whole(`stop|stop (?:it|that|this|now|playing (?:it|that|this|${THIS}))|(?:turn|shut|switch) (?:it|that|this|that thing) off|(?:turn|shut|switch) off (?:it|that|this)|(?:that's |that is |ok |okay )?enough(?: (?:of (?:this|that|it)|music|of the music))?|no more(?: music| songs)?|kill it|end it`);
const RESUME = whole(`play(?: (?:it|on))?|unpause it|carry on|keep (?:it )?going|start (?:it |${THIS} )?up again|(?:turn |put )?(?:it )?back on`);
const TOP = "(?:from |to |at )?the (?:beginning|start|top)", ANEW = whole(`(?:(?:play|start|put|hear|let's hear) )?(?:${IT} )?(?:over(?: again)?|again from the (?:beginning|start|top)|from the (?:beginning|start|top)(?: again)?)|(?:play|start|let's hear|let me hear|i want to hear) ${IT} (?:again|once more|one more time)|restart(?: ${IT})?|(?:go |skip )?back ${TOP}(?: of ${THIS})?|start again|encore`), MORE = whole("again|once more|one more time|(?:play it )?again please");
const REPEAT = whole(`(?:repeat|loop) (?:it|this|this one|that one|(?:the |this |that )?(?:song|tune|track|piece))(?: (?:forever|over and over(?: again)?|please))?|(?:put|play|keep|have|set) ${IT} (?:on|in) (?:a |an )?(?:endless )?(?:repeat|loop)|(?:play|keep playing) ${IT} (?:over and over(?: again)?|on (?:repeat|a loop)|non-?stop)|(?:repeat|loop)(?: (?:on|mode))?|(?:turn|switch) (?:on (?:repeat|loop)|(?:repeat|loop) on)`);
const NO_REPEAT = whole(`(?:stop|don't|do not|no|no more|quit) (?:repeat(?:ing)?|loop(?:ing)?)(?: ${IT})?|(?:turn|switch) (?:off (?:the )?(?:repeat|loop)|(?:the )?(?:repeat|loop) off)|(?:repeat|loop) off|take (?:it|this) off (?:repeat|loop)`);
const MIX = whole("shuffle(?: (?:it|them|these|this|(?:the|these) (?:songs|music|tracks|playlist|queue)|songs|on|mode|please))?|(?:turn|switch) (?:on (?:the )?shuffle|(?:the )?shuffle on)|mix (?:it|them|these) up|play (?:them|these) (?:shuffled|on shuffle|in (?:a )?(?:random|mixed) order)"), IN_ORDER = whole("(?:stop|don't|do not|no) shuffl(?:e|ing)(?: (?:it|them|these))?|(?:turn|switch) (?:off (?:the )?shuffle|(?:the )?shuffle off)|shuffle off|unshuffle|play (?:them|these)? ?in order");
const ANOTHER = "(?:something|anything) (?:else|different|new)|(?:a |an |some )?(?:different|other|another|new) (?:song|one|track|tune|piece|music)", TIRED = "(?:i )?(?:really )?(?:don't like|do not like|hate|can't stand|don't want|am (?:sick|tired) of|'m (?:sick|tired) of)", NEXT = whole(`(?:(?:play|put on|give me|find|try|let's hear|let me hear|i want|i'd like|how about)(?: me| us)? )?(?:${ANOTHER})|(?:change|switch) (?:it|this|that|${THIS})(?: up)?|${TIRED} (?:this|that|the) (?:song|one|tune|track|piece|music)|not this (?:song|one|again)|skip (?:that|this|that one|this one|to the next(?: one)?)|(?:on to )?(?:the )?next(?: one)? please`);
const HIT = "(?:song|one|tune|track|piece)", COMING = whole(`(?:what(?:'s| is| comes) (?:up )?(?:the )?next ${HIT}|what ${HIT} (?:is|comes|plays) (?:up )?next|what (?:will|are) you (?:play|playing) next|what (?:plays|is playing|comes) next|what(?:'s| is) (?:in|on) the (?:queue|playlist))`), THEN = whole("what(?:'s| is) (?:up )?next|and (?:then|next|after (?:that|this))|what(?:'s| is) coming(?: up)?(?: next)?");
const NAME = whole(`who(?:'s| is)? (?:sings?|sang|singing|playing|plays|made|wrote|composed)(?: (?:it|this|that|${THIS}))?|who(?:'s| is) (?:this|that|it)(?: by)?|who is (?:this|that) (?:song|piece|music) by|what(?:'s| is) (?:the )?(?:name|title) of (?:it|this|that|${THIS})|name (?:this|that) (?:song|tune)|what am i (?:listening to|hearing)|what are (?:you|we) (?:playing|listening to|hearing)`), PLAYING = whole(`what(?:'s| is) playing(?: (?:now|right now))?|what (?:song|music|piece|tune) is (?:playing|on)(?: (?:now|right now))?|is (?:there |any |the |some )?(?:any )?music (?:playing|on)(?: (?:now|right now))?`);
const LENGTH = whole(`how long is (?:it|(?:this|the|that) ${HIT})|how (?:long|much)(?: time)?(?: is)? left (?:in|on|of) (?:it|(?:this|the|that) ${HIT})|how far (?:in )?are we(?: into (?:it|(?:this|the) ${HIT}))?`);
const AHEAD = whole(`(?:(?:skip|jump) (?:ahead|forwards?)|fast[ -]?forward)(?: ${IT})?(?: (?:by )?(${SPAN}))?|(?:skip|jump|go|move)(?: (?:ahead|forwards?))? (${SPAN})(?: (?:ahead|forwards?))?`), BACK = whole(`(?:(?:skip|jump) back(?:wards?)?|rewind)(?: ${IT})?(?: (?:by )?(${SPAN}))?|(?:go|move) back(?:wards?)? (?:by )?(${SPAN})`), TO = whole(`(?:go|skip|jump|move)(?: ${IT})?(?: forward| back)? to (?:minute )?(\\d{1,3}):([0-5]\\d)`);
/** How far "fast forward" and "rewind" go when nobody says. */
const LEAP = 15;

/** What is said to the music: { control } with `to`, `by` or `on`, or null.
 *  `playing`: there is a song, maybe paused. `on`: it can be heard now.
 *  `last`: what she said last was about the music. */
export function parseMusicTalk(content, { playing = false, on = playing, last = false } = {}) {
  const raw = tidy(content); if (!raw || raw.length > 90 || /[\n\r]/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/^(?:(?:ok|okay|hey|yes|well|oh|sorry|um),? |no, )(?=\w)/, "").replace(/\bwhat s\b|\bwhats\b/g, "what's").replace(/,? (?:now|thanks|thank you|athena|for me)$/, "");
  if (PLAYING.test(text)) return { control: "name" };
  const plain = text.replace(FULL, " ").replace(LOT, " ").replace(BIT, " ").replace(/\b(?:some )?more\b/, " ").replace(/\s+/g, " ").trim();
  // Words that fit a story or a list as well ("another one", "start over") need the music in them, or just before them.
  const sure = last || /\b(?:music|songs?|tune|track|piece|play|put on|listen|hear|volume|sound|rain|waves|noise)\b/.test(text);
  // With nothing playing, only a sentence that says "music" can mean hers.
  if (!playing && !/\bmusic\b/.test(text)) return null;
  const size = LOT.test(text) ? 0.4 : BIT.test(text) ? 0.1 : 0.2, level = LEVEL.exec(text);
  if (level) { const to = Number(level[1] ?? level[2] ?? level[3]); return to <= 100 ? { control: "level", to: to / 100 } : null; }
  if (MOST.test(text)) return { control: "level", to: 1 }; if (LEAST.test(text)) return { control: "level", to: 0.05 }; if (HALF.test(text)) return { control: "level", to: 0.5 };
  if (UP.test(plain)) return FULL.test(text) ? { control: "level", to: 1 } : { control: "louder", by: size };
  // "Make it softer" can be about a letter she wrote; "turn it down" cannot.
  if (DOWN.test(plain) && (sure || !/^(?:make|have) .*(?:softer|lower)$/.test(plain))) return FULL.test(text) ? { control: "level", to: 0.05 } : { control: "softer", by: size };
  if (HOW_LOUD.test(text)) return { control: "volume" };
  if (UNMUTE.test(text)) return { control: "unmute" };
  if (!playing) return null;
  if (NO_REPEAT.test(text)) return { control: "repeat", on: false }; if (IN_ORDER.test(text)) return { control: "mix", on: false };
  if (sure && ANEW.test(text) || last && MORE.test(text)) return { control: "again" }; if (REPEAT.test(text)) return { control: "repeat", on: true }; if (MIX.test(text)) return { control: "mix", on: true };
  const to = TO.exec(text); if (to) return { control: "seek", to: Number(to[1]) * 60 + Number(to[2]) };
  for (const [pattern, way] of [[AHEAD, 1], [BACK, -1]]) { const hit = pattern.exec(plain); if (hit) { const span = hit[1] ?? hit[2]; return { control: "seek", by: way * (span ? Math.round(spanMs(span) / 1000) : LEAP) }; } }
  if (NEXT.test(text) && (sure || /\b(?:skip|next)\b/.test(text))) return { control: "next", other: true };
  if (COMING.test(text) || last && THEN.test(text)) return { control: "coming" }; if (sure || /\b(?:s[aiu]ngs?|singing)\b/.test(text)) { if (NAME.test(text)) return { control: "name" }; } if (sure && LENGTH.test(text)) return { control: "length" };
  if (!on) return RESUME.test(text) ? { control: "resume" } : null;
  if (MUTE.test(text)) return { control: "mute" }; if (PAUSE.test(text)) return { control: "pause" }; if (STOP.test(text)) return { control: "stop" };
  return null;
}

// --- Songs she has not.
const HEAR = "(?:(?:play|put on|(?:i want|i'd like|i would like) to (?:hear|listen to)|let me (?:hear|listen to)|let's (?:hear|listen to)|listen to)(?: me| us)?)";
const SERVICES = { spotify: "Spotify", "apple music": "Apple Music", "amazon music": "Amazon Music", soundcloud: "SoundCloud", pandora: "Pandora", tidal: "Tidal", deezer: "Deezer", "youtube music": "YouTube Music" }, OPENS = /^(?:Spotify|Apple Music|SoundCloud|YouTube)$/;
// Names nobody means as anything else after "play".
const STARS = "taylor swift|the beatles|beatles|adele|beyonc[eé]|drake|eminem|rihanna|ed sheeran|bruno mars|the weeknd|billie eilish|ariana grande|justin bieber|lady gaga|katy perry|elvis(?: presley)?|michael jackson|madonna|coldplay|queen|abba|metallica|ac/?dc|pink floyd|led zeppelin|nirvana|linkin park|the rolling stones|rolling stones|fleetwood mac|the eagles|johnny cash|dolly parton|frank sinatra|bob dylan|bob marley|bad bunny|shakira|post malone|kendrick lamar|kanye(?: west)?|jay-?z|snoop dogg|tupac|2pac|luke combs|morgan wallen|zach bryan|chris stapleton|garth brooks|george strait|willie nelson|elton john|billy joel|stevie wonder|whitney houston|mariah carey|celine dion|harry styles|olivia rodrigo|sabrina carpenter|dua lipa|bts|blackpink|u2|guns n'? ?roses|green day|imagine dragons|maroon 5|one direction|hans zimmer|louis armstrong|miles davis|nat king cole|creedence clearwater revival|bon jovi|journey band|prince|glenn miller|count basie|duke ellington|ella fitzgerald|billie holiday|benny goodman|tommy dorsey|patsy cline|hank williams|loretta lynn|merle haggard|conway twitty|tony bennett|dean martin|bing crosby|perry como|the temptations|the supremes|aretha franklin|sam cooke|ray charles|marvin gaye|chuck berry|buddy holly|roy orbison|the beach boys|beach boys|simon (?:and|&) garfunkel|john denver|neil diamond|barry manilow|barbra streisand|the carpenters|(?:the )?bee gees|carole king|james taylor|andrea bocelli|andr[eé] rieu|luther vandross|alan jackson|tim mcgraw|carrie underwood|reba mcentire";
const STAR = new RegExp(`^(?:(?:some|any|the|a|an|something|anything|music|songs?|more|by|from|good|old) )*?(${STARS})(?: (?:music|songs?|hits|albums?|tracks?|playlist|classics))?$`, "i");
export const OTHER_PLAY = /\b(?:games?|chess|checkers|tic|toe|hangman|trivia|questions?|solitaire|sudoku|poker|cards?|war|bingo|seek|simon|scissors|movies?|films?|videos?|trailers?|clips?|episodes?|shows?|news|part|role|along|prank|trick|joke|puzzles?|quiz|crossword|jigsaw|recording|memo|message|voicemail|audiobook|book|story|radio|podcasts?|truth|dare|rather|connect|charades|uno|monopoly|domino(?:es)?|battleships?|pong|snake|tetris|mahjong|dungeons|riddles?|kart|minecraft|fortnite|roblox)\b/i;
const NOT_A_NAME = /^(?:it|this|that|them|these|those|something|anything|some|a|an|one|songs?|music|a song|some music|some songs|a tune|the song|the music|me|with|my|your|our|his|her|their|more|again|next|loud|louder|quiet|quieter)\b(?: (?:one|song|music|again))?$/i, NOT_A_MAKER = /^(?:ear|heart|myself|yourself|me|us|you|the rules|now|then|noon|midnight|tonight|tomorrow|today|(?:mon|tues|wednes|thurs|fri|satur|sun)day|\d.*|the (?:fire|pool|sea|door|window|bed).*)$/i;
const WORK = /\b(?:sonatas?|symphon(?:y|ies)|concertos?|nocturnes?|rhapsody|waltz|overture|requiem)\b/i;
const KIND = /^(?:(?:some|a|an|any|the|nice|good|great|a bit of|a little|really) )*([a-z][a-z'&-]+(?: [a-z][a-z'&-]+)?) (?:music|songs|tunes|beats)$/, NOT_A_KIND = /\b(?:my|your|our|his|her|their|this|that|these|those|same|next|last|previous|other|another|new|more|all|any|no|the|loud\w*|quiet\w*|soft\w*|sheet|own|for|of|on|in|to|with|about|and|or|slow\w*|fast\w*|random|two|three|few|good|nice|great|some|really|little|bit|a|an|the|same|sad|happy|live|saved|kids'?|children'?s)\b/;
const capital = name => name.split(" ").map((word, i) => /[A-Z]/.test(name) || i && /^(?:a|an|the|of|in|on|to|and|for|by)$/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

/** A song, a singer, a kind of music or a service she has not:
 *  { play: false, wanted } or { play: false, service } or { play: false, lacks },
 *  and { play: true, mine: true } for "my playlist". Asked after everything
 *  she can play, her owner's own files first. */
export function parseMusicWanted(content) {
  const raw = tidy(content).replace(/[“”"]/g, "").replace(/ (?:now|for me|right now)$/i, ""); if (!raw || raw.length > 90 || /[\n\r]/.test(raw)) return null;
  const said = kept(`^${HEAR} (.{2,80})$`, "i").exec(raw)?.[1]; if (!said) return null; const text = said.toLowerCase();
  const service = new RegExp(`^(?:.*\\b(?:on|in|from|using|with|through|via) )?(?:my |the )?(${Object.keys(SERVICES).join("|")})(?: (?:playlist|music|app|songs?))?$`).exec(text)?.[1]; if (service) return { play: false, service: SERVICES[service] };
  if (/^(?:the |my |our |some )?(?:own )?(?:playlists?|mix(?:tape)?|music collection|song collection)$/.test(text)) return { play: true, mine: true };
  if (/^(?:the |a |some |my )?(?:(?:fm |am |internet |local )?radio(?: station)?)$/.test(text)) return { play: false, lacks: "the radio" }; if (/^(?:the |a |some |my )?podcasts?$/.test(text)) return { play: false, lacks: "podcasts" };
  const star = STAR.exec(said)?.[1]; if (star) return { play: false, wanted: capital(star) };
  if (OTHER_PLAY.test(said)) return null;
  const by = /^(?:(?:the |a |some )?(?:songs?|track|album|music|something|anything|tunes?|hits)?(?: called| named)? ?)?(.*?) ?\bby (.{2,40})$/i.exec(said);
  if (by && !NOT_A_MAKER.test(by[2]) && !/^(?:it|this|that|me)$/i.test(by[1])) { const name = by[1].replace(/^(?:that|this|the|a|one|some)(?: (?:song|one|track|tune))?$/i, ""); return /^(?:put on)\b/i.test(raw) && !/[A-Z]/.test(by[2]) && !name ? null : { play: false, wanted: name ? `${capital(name)} by ${capital(by[2])}` : capital(by[2]) }; }
  const called = /^(?:the |a |that |this )?(?:song|track|album|tune)(?: (?:called|named|titled))? (.{2,60})$/i.exec(said)?.[1]; if (called) return /^(?:about|for|that|from|on|in|while|when|to|again|of|with|and|please|you|i|we|or|by|is|which|louder|quieter|softer|over)\b/i.test(called) ? null : { play: false, wanted: capital(called) };
  const kind = KIND.exec(text)?.[1]; if (kind && !NOT_A_KIND.test(kind)) return { play: false, lacks: `${kind} music` };
  // Typed the way a title is written: "play Bohemian Rhapsody".
  if (WORK.test(said) && !/\b(?:about|for|like|with)\b/i.test(said) && said.split(" ").length < 8) return { play: false, wanted: capital(said.replace(/^(?:the|a|some) /i, "")) };
  const title = said.replace(/^some /i, ""), words = title.split(" "); return words.length > 1 && words.length < 8 && /[a-z]/.test(said) && /^\p{Lu}/u.test(words[0]) && /^\p{Lu}/u.test(words.at(-1)) && words.every(word => /^\p{Lu}|^(?:a|an|the|of|in|on|to|and|for|with|from|at|n|n'|de|la|el|me|my|you|is)$/u.test(word)) && !NOT_A_NAME.test(title) ? { play: false, wanted: title } : null;
}
export const opensOutside = service => OPENS.test(service);
/** "Yes" and "play it on YouTube", right after she offered to look there. */
export const takesYouTube = said => /^(?:yes|yeah|yep|sure|ok|okay|please|yes,? please|do it|do that|go ahead|(?:(?:yes|ok|okay|sure),? )?(?:play|find|look|open|search|try)(?: (?:it|that|for it|there|the song|up))*(?: (?:on|in) youtube)?)$/i.test(tidy(said));
