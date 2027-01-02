// WHERE-TO-1: "Um, okay so, can you go to my calendar?" People say the name of a
// screen in many ways, and speech puts small words around it. Each screen's own
// parser knows one or two of those ways. This finds the screen that was named and
// gives the plain request its parser already reads. Whole sentences only: one that
// names no screen comes back as null and goes on as it was said.

import { kept, RegExp } from "./kept-pattern.mjs";
import { citiesCalled, isState } from "./world-cities.mjs";
import { countryCalled } from "./world-places.mjs";
import { regionCalled } from "./world-waters.mjs";

/** Sounds people make while they think. Taken out of what was heard, never out of what was typed. */
const FILLER = /(^|[\s,.])(?:u+m+|u+h+|uh+m+|e+rm+)(?=$|[\s,.!?])[,.]*/gi;
export function withoutFillers(text) {
  const said = String(text ?? "").trim();
  FILLER.lastIndex = 0;
  if (!FILLER.test(said)) return said;
  FILLER.lastIndex = 0;
  const left = said.replace(FILLER, "$1").replace(/\s+/g, " ").replace(/([,.])\s*(?=[,.])/g, "").replace(/ (?=[,.!?])/g, "").replace(/^[\s,.!?]+/, "").trim();
  return left && /^\p{Lu}/u.test(said) ? left.charAt(0).toUpperCase() + left.slice(1) : left;
}

const OPENER = /^(?:okay|ok|alright|all right|so|well|now|hey|hi|and|then|please|actually|yeah|yes|yep|no|wait|sorry|stop|just|maybe|oh|ah|i think so|athena)(?:[,.! ]+|$)|^(?:arm|army|hum),? (?=(?:can|could) (?:you|we|i) )/i;
/** "Okay so, what's the weather" without its run-up. A sentence that is nothing else stays whole. */
export function withoutRunUp(text) {
  let said = String(text ?? "").trim();
  for (let left; OPENER.test(said) && (left = said.replace(OPENER, "").trim()); ) said = left;
  return said;
}

const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) |(?:i (?:want|need|would like|wanna)|i'd like)(?: you)? (?:to )?|let's |let us |let me |(?:help me|try to) |just |please |maybe |quickly |now )/i;
const GO = "fly(?: me| us)?(?: over)? to|open(?: up)?|go(?: back| over| on)?(?: in)?(?: to)?|get(?: me)?(?: back)? (?:in)?to|(?:take|bring|send|move) (?:me|us)(?: back| over)? (?:in)?to|(?:bring|pull)(?: me)? up|(?:switch|change|jump|navigate|head|move|return|hop)(?: back| over)? (?:in)?to|launch|load(?: up)?";
const SEE = "show(?: me| us)?|see|look at|check(?: out)?|view|visit";
const WAY = new RegExp(`^(${GO}|${SEE}) (.+)$`, "i"), LEADS = new RegExp(`^(?:${GO})$`, "i");
const TAIL = /[, ]+(?:please|for me|for us|now|right now|again|thanks|thank you|athena|real quick|quickly|if you can|instead|too|to me|from me|up)$/i;
const KIND = / (?:page|screen|view|tab|panel|section|app|tool|menu|window|area|part|thing)$/i;

/** What a screen is called, and the request that opens it. Each request is read by that screen's own parser. */
const PLACES = [
  ["the world", "world|globe|world view|world map|world news map", "open the world"],
  ["Night sky", "night sky|sky|stars|planets|constellations|star map|my sky|nights sky|knight sky", "open the night sky"],
  ["Universe", "universe|solar system|outer space", "open the solar system"],
  ["Right now", "right now|live feed|live news and weather", "open right now"],
  ["the weather", "weather|forecast|weather forecast", "show me the weather"],
  ["the news", "news|headlines", "show me the news"],
  ["Sports and odds", "sports?(?: and odds| page| odds| betting)?|odds|betting(?: odds| lines?)?|gambling", "open sports and odds"],
  ["the scores", "sports scores|scores|games today", "show me the scores"],
  ["Law", "law|laws|legal|law page|legal page|legal help|legal assistant|law expert|lawyer|law library|court cases|my rights", "open law"],
  ["Markets", "markets?|stocks?|stock market|stock prices|(?:stock|crypto|price|market)s? charts?|stocks and crypto|crypto(?: prices)?|(?:my )?(?:stock |crypto )?watch ?list", "open markets"],
  ["Last 30 days", "last (?:30|thirty) days|past (?:30|thirty) days", "open last 30 days"],
  ["Calendar", "calend[ae]r|schedule|agenda", "open my calendar"],
  ["Reminders", "reminders?|alarms?|timers?", "open my reminders"],
  ["Lists", "lists?", "open my lists"],
  ["the shopping list", "(?:shopping|grocery|groceries) list", "show my shopping list"],
  ["the to-do list", "to-?do(?: list)?|to do list", "show my to-do list"],
  ["Memory", "notes?|memory", "open my notes"],
  ["Keep track", "keep track|tracker|tracking", "open keep track"],
  ["Cook with me", "cook with me|cooking|kitchen|recipes?", "open cook with me"],
  ["Email", "e-?mails?|mail|inbox|mailbox", "open my email"],
  ["Files", "files", "open files"],
  ["Photos", "photos?|pictures|gallery|photo gallery", "open photos"],
  ["Chats", "chats?|conversations|chat history|history|old chats|past chats", "show my chats"],
  ["Settings", "settings?|preferences|options", "open settings"],
  ["Voice", "voices?|voice settings?", "open voice"],
  ["Home sky", "home sky|skies|(?:background|backdrop|wallpaper)s?", "open home sky"],
  ["Which voice", "which voice|(?:other|different|all) voices|voice (?:picker|choices|options)|accents?", "open which voice"],
  ["Models", "models?|brains?", "open models"],
  ["Language", "languages?", "open language"],
  ["Privacy", "privacy|privacy settings?", "open privacy"],
  ["Accessibility", "accessibility|accessibility settings?", "open accessibility"],
  ["Backup", "back-?ups?|back up", "open backup"],
  ["Profiles", "profiles?", "open profiles"],
  ["About Athena", "about(?: athena| her| you)?", "open about athena"],
  ["Updates", "(?:what's|what is|whats) new in (?:this|the (?:new|latest|last)) (?:version|update)|updates?(?: (?:and|&) versions?)?|versions?", "open updates"],
  ["License", "licen[cs]es?", "open license"],
  ["Skills", "skills", "open skills"],
  ["Add-ons", "add-?ons?|add ons?", "open add-ons"],
  ["Connections", "connections", "open connections"],
  ["Long jobs", "long jobs?|jobs", "open long jobs"],
  ["Page watch", "page ?watch(?:er)?|watched pages?|price (?:watch|alerts?|tracker)", "open page watch"],
  ["Websites", "websites", "open websites"],
  ["Studio", "studio", "open the studio"],
  ["Workshop", "workshop", "open the workshop"],
  ["Meeting notes", "meeting notes|meetings?|meeting", "open meeting notes"],
  ["Translator", "translators?|translation|translate", "open the translator"],
  ["Lessons", "lessons?|classes|courses", "open my lessons"],
  ["Molecules", "molecules?", "open molecules"],
  ["Graphs", "graphs?|graphing", "open graphs"],
  ["Music", "music|music player", "open music"],
  ["Instruments", "instruments?", "open instruments"],
  ["the piano", "piano", "open the piano"],
  ["Chess", "chess|chess ?board|chess game|game of chess", "open chess"],
  ["Scan papers", "(?:(?:paper|document|page|receipt) )?scanner|scan papers|scanning", "scan papers"],
  ["PDF pages", "pdfs?(?: (?:pages?|editor|tools?))?", "open PDF pages"],
  ["Guess the word", "guess the word|word (?:game|puzzle)s?", "open guess the word"],
  ["Library", "(?:free |book )?library|free (?:e-?)?books", "open the library"],
  ["your books", "(?:e-?)?books?|book ?shelf|e-?(?:book )?readers?|audio ?books?", "open my books"],
  ["Kids' corner", "(?:kid'?s?'?|child(?:ren)?'?s?) (?:corner|page|learning(?: (?:tool|page|corner))?|area|section)|abc'?s|alphabet", "open the kids' corner"],
  ["Coding blocks", "(?:coding|programming|code) blocks?|block coding|(?:kids?'?s? )?coding (?:page|puzzles?|games?)", "open the coding blocks"],
  ["Workouts", "workouts?(?: tool)?|fitness|exercise (?:tool|corner)|stretching (?:tool|exercises)|stretches", "open the workouts"],
  ["Rep counter", "rep(?:etition)?s?[- ]?count(?:er|ing)|(?:exercise|push-?up|squat) counter", "open the rep counter"],
  ["Sheet music", "sheet ?music|song ?books?|hymn ?books?|hymnals?", "open the sheet music"],
  ["Voice recorder", "(?:voice|audio|sound) ?recorders?|dictaphone|(?:voice|audio) ?(?:notes?|memos?|recordings?)|recordings", "open the voice recorder"],
  ["Spinning wheel", "(?:(?:spinning|decision|prize|raffle|lucky|names?) )?wheels?|wheel of names|(?:random )?name (?:picker|spinner)", "open the spinning wheel"],
  ["Practice a song", "practi[cs]e a song|song (?:practi[cs]e|slower|slow ?downer|looper)|slow ?downer|pitch (?:changer|shifter)|key changer", "practice a song"],
  ["Teleprompter", "tele ?prompters?|auto ?cues?|prompter", "open the teleprompter"],
  ["Bills", "(?:bills?|subscriptions?)(?: ?(?:trackers?|lists?|calendar))?", "open my bills"],
  ["Habits", "habits?(?: ?(?:trackers?|lists?|log))?|streaks?", "open my habits"],
  ["Creative programs", "(?:creative|free|art|drawing) (?:programs|apps|software)|open[- ]source (?:programs|apps)", "open the creative programs"],
  ["Edit videos", "(?:edit videos?|video ?(?:edit(?:or|ing)|cutter|trimmer|joiner|converter)s?|movie (?:editor|maker))", "edit my video"],
  ["Beat maker", "beat ?(?:maker|machine|builder|studio)s?|drum ?(?:machine|computer|sequencer)s?|(?:step )?sequencers?|groove ?box", "open the beat maker"],
  ["Metronome", "metronomes?|tempo tapper", "open the metronome"],
  ["Tuner", "(?:(?:guitar|bass|ukulele|violin|instrument|chromatic) )?tuners?", "open the tuner"],
  ["Score keeper", "score ?(?:keepers?|boards?|pads?)|scorekeeping", "open the score keeper"],
  ["Crossword", "cross ?words?(?: (?:puzzles?|game))?", "play a crossword"],
  ["Sudoku", "su ?do ?kus?|number puzzles?|sudoku (?:puzzles?|board|game)", "play sudoku"],
  ["Solitaire", "solitaires?|patience|klondike|card games?", "play solitaire"],
  ["Family tree", "family ?trees?|genealogy|ancestry|ancestors", "open my family tree"],
  ["Jigsaw", "jig ?saws?(?: puzzles?)?", "play a jigsaw puzzle"],
  ["Strong passwords", "(?:strong )?passwords?(?: (?:generator|maker|page|tool))?", "open strong passwords"],
  ["Writer", "writer(?: (?:page|tool))?|word processor|text editor", "open a Word file"],
  ["Spreadsheets", "spread ?sheets?(?: (?:page|tool|editor))?", "open a spreadsheet"],
  ["Posters and flyers", "(?:posters?|flyers?|fliers?)(?: and (?:flyers?|posters?|signs?))?(?: (?:maker|page|tool|designer))?|sign maker", "open the posters and flyers"],
  ["Send files", "(?:send|sending|share|sharing|transfer) files|file (?:sharing|transfer)|near(?:by)? shar(?:e|ing)|quick share|air ?drop|local ?send", "open send files"],
  ["Wall calendar", "(?:wall|printable|paper|photo|kitchen) calend[ae]rs?(?: maker)?|calend[ae]r maker", "open the wall calendar"],
  ["Room planner", "(?:room|furniture|floor|home) plann?ers?|floor ?plan maker", "open the room planner"],
  ["Photo collage", "(?:photo |picture )?collages?(?: maker)?", "open the photo collage"],
  ["Greeting cards", "(?:greeting |birthday |christmas |holiday )cards?|card maker", "open greeting cards"],
  ["Flash cards", "(?:my )?(?:flash ?cards?|study cards)", "open flash cards"],
  // "Open my resume" may mean a file on the PC, so the plain word is not enough.
  ["Resume maker", "(?:resume|résumé|cv) (?:maker|builder|page|tool|creator|editor|generator)", "open the resume maker"],
  // The same with "my invoices": those may be files.
  ["Invoice maker", "(?:invoice|estimate|invoicing) (?:maker|builder|page|tool|creator|editor|generator)", "open the invoice maker"],
  ["QR codes", "qr(?:[- ]?codes?)?", "open QR codes"],
  ["Whiteboard", "white ?boards?|drawing board", "open the whiteboard"],
  ["Maps", "maps?", "open maps"],
  ["Wikipedia", "wikipedia", "open wikipedia"],
  ["Dictionary", "dictionary|dictionaries|thesaurus|word finder", "open the dictionary"],
  ["Physics playground", "physics(?: playgrounds?)?", "open the physics playground"],
  ["Human body", "human body|body|anatomy", "open the human body"],
  ["Living water", "living water|breathing", "open living water"],
  ["Home", "home assistant|home controls?", "open home"],
  ["New chat", "new chat|new conversation", "new chat"],
  ["Folders", "folders?", "open folders"],
  ["Tool permissions", "(?:tool )?permissions?", "open tool permissions"],
  ["System readiness", "(?:system )?(?:readiness|diagnostics|status)|system check", "open system readiness"],
  ["Real places", "real places?|places in 3d|3d places", "open real places"],
  ["In your room", "in (?:your|my) room|augmented reality|ar(?: view| mode)?", "show yourself in my room"],
  ["Hand control", "hand controls?|hand gestures|hand tracking", "open hand control"],
  // Only on a computer; a phone says so.
  ["Your PC", "pc|computer", "open your PC", true],
  ["Ask from anywhere", "ask from anywhere", "open ask from anywhere", true],
  ["Dictate anywhere", "dictate anywhere|dictation", "open dictate anywhere", true],
  ["Always ready", "always ready", "open always ready", true],
].map(([name, words, ask, pc = false]) => ({ name, ask, pc, said: new RegExp(`^(?:${words})$`, "i") }));
/** Said or typed alone. After "open" these may be files on the PC, so they have no line above. */
const ALONE = [[/^invoices?$/i, "open my invoices"], [/^(?:resume|résumé|cv)$/i, "open my resume"], [/^routines?$/i, "show my routines"], [/^(?:spending|expenses?)$/i, "show my spending"], [/^calculator$/i, "open the calculator"], [/^camera$/i, "open the camera"]];
/** What her ears write for a screen's name. Only believed after "open" or "go to". */
const MISHEARD = [["chest", "Chess"], ["grass|grasp|graph's", "Graphs"], ["mats|mapps", "Maps"], ["word view|world you|whirl", "the world"], ["notes app|note", "Memory"], ["living waters?|leaving water", "Living water"], ["solo system|solar systems?", "Solar system"], ["night's sky|night guy|nice sky|nightsky", "Night sky"], ["last 30 day", "Last 30 days"], ["calender|calendars", "Calendar"], ["less ?ons?", "Lessons"], ["trans ?later", "Translator"]]
  .map(([words, name]) => [new RegExp(`^(?:${words})$`, "i"), PLACES.find(place => place.name === name)]);

const HOME = /^(?:home|home ?(?:screen|page)|main (?:screen|page|menu)|start(?: ?(?:screen|page))?|the beginning)$/i;
const EXPLORE = /^(?:explore|explorer|(?:(?:all|a|list) )?(?:of )?(?:the |your |my )?(?:tools?|screens|features|abilities)(?: you have)?|tool ?(?:box|kit|menu|list)|list of (?:your |the |all your )?tools|what (?:other )?tools (?:you have|there are)|everything you (?:can do|have))$/i;
/** "What tools do you have?" asks for the same page. */
const TOOLS = /^(?:what|which)(?: other| kinds? of| sort of)? (?:tools|screens) (?:do you have|have you got|are there|can (?:you|i) (?:use|open|pull up))(?: (?:here|on (?:this|my) phone))?$|^what(?:'s| is| are)(?: all)? (?:your|the)(?: other)? tools$|^(?:list|name|tell me)(?: all)?(?: of)? (?:your|the) tools$/i;
/** "What games do you have" and "let's play a game": the page that holds all of them. */
const GAMES = /^(?:what|which)(?: other| kinds? of| sort of)? games (?:do you (?:have|know)|have you got|are there|can (?:you|i|we) play)(?: (?:here|with you|together))?$|^what(?:'s| are)(?: all)? (?:your|the) games$|^(?:show me|list|name|see)(?: all)?(?: of)? your games$|^play (?:a|some|one of (?:your|the)) games?(?: (?:with|against) (?:me|you|us|athena)| together)?$|^(?:do you have|have you got|are there|got)(?: any| some)? games?(?: (?:here|to play|i can play|we can play))?$|^any (?:good )?games$|^what (?:can|could|should) (?:we|i) play(?: (?:here|now|together|with you))?$|^what games$/i;
/** The tabs on the left, by name. "Open the world" and "open files" are pages of their own. */
const TABS = [["play", /^(?:play|games?|puzzles?|games and puzzles)$/i], ["learn", /^(?:learn|learning)$/i], ["create", /^(?:create|creating)$/i], ["day", /^my day$/i]];
const LEAVE = /^(?:(?:go|take me|get|bring me) (?:back|out(?: of (?:here|this|there))?)|(?:close|exit|leave|quit|get out of|close out of)(?: (?:this|that|it|here|out))?(?: (?:page|screen|view|window))?|(?:the )?(?:previous|last) (?:page|screen)|back)$/i;
// "Show me the last thirty days of Tesla", "pull up the past month on the Lakers".
const MONTH = "(?:last|past) (?:30|thirty|thirtieth|30th) days?|(?:last|past) month";
const MONTH_OF = new RegExp(`^(?:(?:${GO}|${SEE}|give me|get me|tell me|do|run) )?(?:the |a )?(?:${MONTH})(?: (?:worth|view|page|tool|results?))?(?: (?:of|on|for|about|in|with|from|regarding))+ (.+)$`, "i");
const OF_MONTH = new RegExp(`^(?:${GO}|show(?: me)?|give me|what(?:'s| has|s| is)? (?:happened|been happening|going on) (?:with|to|in)) (.+?) (?:in|over|for|from|during|of) the (?:${MONTH})$`, "i"), HAPPENED = new RegExp(`^what(?:'s| has|s)? (?:happened|been happening) (?:in|over|during) the (?:${MONTH}) (?:with|to|in|on|about) (.+)$`, "i");
/** The owner's own numbers and prices over a month have their own pages. */
const NOT_TOPIC = /\b(?:my|our|me|i|we|you|your)\b|\b(?:price|prices|weather|temperature|stock|chart)\b/i, ANY_TOPIC = /^(?:something|anything|a topic|whatever|some topic|it|that|this|them)$/i;

// "Show me Chicago" is the globe. Towns that are also everyday words need "take me to" or "fly to".
const WORDS_TOO = /^(?:mercury|venus|jupiter|saturn|mobile|reading|nice|bath|orange|split|surprise|independence|corona|hull|turkey|chad|jackson|lincoln|sale|bari|of|man|pasta|same|van|batman|male|paradise|aurora|eugene|irving|garland|carol|gary|anderson|cary|allen|tyler|roseville|sandy|orem|davis|troy|cork|derby|poole|como|tours|best|this|most|brest|essen|halle|hamm|marl|ulm|worms|trier|lens|nancy|grasse|leon|merced|hope|hurricane|enterprise|liberty|concord|salem|homer)$/i;
const LANDMARKS = /^(?:the )?(?:eiffel tower|statue of liberty|golden gate bridge|grand canyon|great wall of china|taj mahal|colosseum|white house|niagara falls|mount (?:everest|fuji|rushmore|kilimanjaro)|great pyramids?(?: of giza)?|pyramids(?: of giza)?|stonehenge|machu picchu|big ben|hollywood sign|times square|central park|area 51|bermuda triangle|great barrier reef|amazon (?:river|rainforest)|sahara(?: desert)?|panama canal|suez canal|strait of hormuz|yellowstone(?: national park)?|yosemite(?: national park)?)$/i;
/** @param sure the owner said "take me to", so a town that is also a word counts */
export function isPlace(name, sure = false) {
  const said = String(name ?? "").trim().replace(/^(?:the )?(?:city|state|town|country|island) of /i, "");
  if (!/^\p{L}[\p{L}'., -]{2,39}$/u.test(said) || !sure && WORDS_TOO.test(said)) return false;
  if (LANDMARKS.test(said) || countryCalled(said)) return true;
  if (/^(?:the|a|an|my|your) /i.test(said)) return !!regionCalled(said.replace(/^the /i, ""));
  const [town, state] = said.split(/, ?/);
  return isState(town) || !!regionCalled(said) || citiesCalled(town).length > 0 || !!state && citiesCalled(town, state).length > 0 || citiesCalled(town.replace(/ \p{L}+$/u, ""), town.split(" ").at(-1)).length > 0;
}
const capitals = text => text.replace(/(^|[ -])\p{L}/gu, letter => letter.toUpperCase());

/** "A recipe" and "a picture" are more than a screen, so those words stay. */
const PLAIN = text => text.replace(/^(?:(?:the|my|your|our|that|this) )+/i, "");

/**
 * Where the owner asks to go. `ask` is the plain request for a screen;
 * `do` is "home", "explore" or "leave" (out of what is open).
 * @param bare also believe a name said alone, such as "Calendar."
 */
export function whereTo(content, { bare = false } = {}) {
  const raw = String(content ?? "").trim();
  if (!raw || raw.length > 110 || /[\n\r"“”`]/.test(raw)) return null;
  let text = withoutRunUp(withoutFillers(raw.replace(/[’‘]/g, "'").replace(/\s+/g, " ")).replace(/[?.!,\s]+$/, ""));
  // Two sentences are more than a place to go.
  if (/[.!?;:]/.test(text)) return null;
  text = text.replace(/,/g, "").replace(/\s+/g, " ");
  for (let i = 0; i < 4 && WISH.test(text); i++) text = text.replace(WISH, "");
  const tailed = text;
  // One word of the tail at a time, for one screen is called "Right now".
  const cuts = words => { const each = [words]; while (each.length < 5 && TAIL.test(each[0])) each.unshift(each[0].replace(TAIL, "")); return each.reverse(); };
  const cut = words => cuts(words).at(-1);
  // Her name in front is often heard as something else: "A dinner, pull up my calendar".
  const called = /^(?!(?:how|why|when|where|what|who|did|do|does|don't|not|never|should|i|he|she|we|they|you|to) )(?:\p{L}+ ){1,3}(?:pull|full) up (.+)$/iu.exec(text);
  if (called) text = `pull up ${called[1]}`;
  text = cut(text);
  if (LEAVE.test(text)) return { do: "leave" };
  // "Go home", "take me home".
  if (/^(?:go|take me|bring me|back|go back|get me)(?: back)? home$/i.test(text)) return { do: "home" };
  if (TOOLS.test(text)) return { do: "explore" };
  if (GAMES.test(text)) return { do: "play" };
  if (/^(?:what|which) (?:files|documents|files and documents) do i have$/i.test(text)) return { do: "files" };
  const month = MONTH_OF.exec(text)?.[1] ?? HAPPENED.exec(text)?.[1] ?? OF_MONTH.exec(text)?.[1];
  if (month && !NOT_TOPIC.test(month) && month.length > 1) return ANY_TOPIC.test(month) ? { ask: "open last 30 days", name: "Last 30 days" } : { ask: `show me the last 30 days of ${month}`, name: "Last 30 days" };
  const page = kept(`^(?:${GO}|${SEE}) (?:the |a )?(?:(wikipedia)(?: (?:page|article|entry))?|lessons?|class) (?:on|about|for|of) (.+)$`, "i").exec(text);
  if (page) return page[1] ? { ask: `show me the wikipedia page for ${page[2]}`, name: "Wikipedia" } : { ask: `teach me about ${page[2]}`, name: "Lessons" };
  const way = WAY.exec(tailed) ?? WAY.exec(text), alone = !way;
  if (alone && !bare) return null;
  const own = alone && ALONE.find(([said]) => said.test(PLAIN(text))); if (own) return { ask: own[1], name: capitals(PLAIN(text).toLowerCase()) };
  const leads = !alone && LEADS.test(way[1]);
  for (const words of cuts(alone ? tailed : way[2])) {
    const plain = PLAIN(words), short = plain.replace(KIND, "");
    // "Open home" is the lights and the heating; "go to home" is the first screen.
    if (HOME.test(plain) && (!/^home$/i.test(plain) || !alone && /\bto$/i.test(way[1]))) return { do: "home" };
    if (EXPLORE.test(short) && (!alone || /^explore$/i.test(short)) && !(/^explorer$/i.test(short) && !leads)) return { do: "explore" };
    const tab = leads && TABS.find(([, said]) => said.test(short) || said.test(words.replace(KIND, ""))); if (tab) return { do: tab[0] };
    // "Check the timer" asks how long is left, "show me my memory" what she knows.
    if (!alone && !leads && /^(?:alarms?|timers?|memory)$/i.test(short)) return null;
    // "Open the timer" wants one: she asks how long it should run.
    if (/^timer$/i.test(short)) return null;
    if (/^(?:pc|computer)$/i.test(short) && !leads) return null;
    const place = PLACES.find(each => each.said.test(plain) || each.said.test(short)) ?? (leads ? MISHEARD.find(([heard]) => heard.test(short))?.[1] : null);
    if (place) return { ask: place.ask, name: place.name, ...(place.pc ? { pc: true } : {}) };
  }
  // A town, a country or a landmark: God's Eye flies there.
  if (way) {
    const sure = /^(?:take|bring|go|get|fly|move|send|head)/i.test(way[1]) && /to$/i.test(way[1]), town = cut(way[2]).replace(/ (?:on|in|with|using) (?:the |your |my )?(?:god'?s? eye|gods eye|globe|world(?: view)?|map)$/i, "");
    if ((sure || /^(?:show|see|pull|bring|look at|view|open|visit)/i.test(way[1])) && !/^jupiter$/i.test(town) && isPlace(town, sure || town !== cut(way[2]))) return { ask: `/world fly me to ${capitals(town.replace(/^the /i, ""))}`, town: true };
    // The other screens listen for "show me": "pull up the heart", "let me see Saturn".
    if (/^(?:pull|bring)(?: me)? up$/i.test(way[1]) || /^see$/i.test(way[1]) && /\blet (?:me|us) see\b/i.test(raw)) return { ask: `show me ${cut(way[2])}`, soft: true };
  }
  return null;
}
/** The words after "open" or "go to" when no screen has that name, or "". */
export function unknownPlace(content) {
  const text = withoutRunUp(withoutFillers(String(content ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ")).replace(/[?.!,\s]+$/, "")).replace(WISH, "").replace(TAIL, "");
  const said = /^(?:open(?: up)?|go to|take me to|bring me to|switch to|navigate to|pull up|bring up) (?:(?:the|my|your) )?([\p{L}\p{N}' -]{2,30})$/iu.exec(text)?.[1] ?? "";
  return said && said.split(" ").length <= 3 && !/^(?:a|an|it|this|that|sleep|bed|work|school|hell|me|about)\b|\b(?:about|and|or|with|because)\b/i.test(said) ? said : "";
}
