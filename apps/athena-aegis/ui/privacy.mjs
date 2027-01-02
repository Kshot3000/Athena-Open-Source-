/**
 * PRIVACY-1: what Athena keeps, what went online, and the off switch.
 *
 * The list of requests is written by native code right before each one
 * leaves (src-tauri/src/went_online.rs), so this page shows it and cannot
 * add to it. The switch is held there too: it refuses every request, not
 * only the ones this window knows about.
 */

/** What she keeps about the owner, by storage key. `open` is the menu button of its own screen. */
export const KEPT = Object.freeze([
  { id: "notes", label: "Things you asked her to remember", keys: ["athena.memory.v1"], one: "note", many: "notes", open: "nav-memory" },
  { id: "chats", label: "Chats", keys: ["athena.conversations.v1"], one: "chat", many: "chats", open: "find-conversations" },
  { id: "reminders", label: "Reminders", keys: ["athena.reminders.v1"], one: "reminder", many: "reminders", open: "nav-reminders" },
  { id: "routines", label: "Routines", keys: ["athena.routines.v1"], one: "routine", many: "routines", open: "nav-reminders" },
  { id: "calendar", label: "Her own calendar", keys: ["athena.calendar.v1"], one: "event", many: "events", open: "nav-calendar" },
  { id: "lists", label: "Your lists", keys: ["athena.lists.v1"], one: "thing", many: "things", open: "nav-lists" },
  { id: "track", label: "What you keep track of, and your journal", keys: ["athena.track.v1"], one: "entry", many: "entries", open: "nav-track" },
  { id: "tasks", label: "Tasks you taught her", keys: ["athena.tasks.v1"], one: "task", many: "tasks" },
  { id: "jobs", label: "Long jobs and their reports", keys: ["athena.jobs.v1"], one: "job", many: "jobs", open: "nav-jobs" },
  { id: "watches", label: "Pages she watches for you", keys: ["athena.watches.v1"], one: "page", many: "pages", open: "nav-watch" },
  { id: "sites", label: "Websites you sent her to", keys: ["athena.sites.v1"], one: "task", many: "tasks", open: "nav-sites" },
  { id: "workshop", label: "Apps and scripts she built", keys: ["athena.workshop.v1"], one: "app or script", many: "apps and scripts", open: "nav-workshop" },
  { id: "addons", label: "Add-ons and what they saved", keys: ["athena.addons.v1"], one: "add-on", many: "add-ons", open: "nav-addons" },
  { id: "studio", label: "Slides, documents and sheets she made", keys: ["athena.studio.works.v1"], one: "work", many: "works", open: "nav-studio" },
  { id: "writer", label: "The document you have open in Writer", keys: ["athena.writer.v1"], one: "document", many: "documents", open: "nav-writer" },
  { id: "cook", label: "The recipe you are cooking, and your step", keys: ["athena.cook.v1"], one: "recipe", many: "recipes", open: "nav-cook" },
  { id: "scan", label: "Pages you scanned and have not saved yet", keys: ["athena.scan.v1"], one: "scan", many: "scans", open: "nav-scan" },
  { id: "poster", label: "The poster you are making, with its photos", keys: ["athena.poster.v1"], one: "poster", many: "posters", open: "nav-poster" },
  { id: "cards", label: "The greeting card you are making", keys: ["athena.cards.v1"], one: "card", many: "cards", open: "nav-cards" },
  { id: "collage", label: "The collage you are making, with its photos", keys: ["athena.collage.v1"], one: "collage", many: "collages", open: "nav-collage" },
  { id: "photo", label: "The photo you are changing", keys: ["athena.photo.v1"], one: "photo", many: "photos", open: "nav-photos" },
  { id: "workout", label: "The workout you are in", keys: ["athena.workout.v1"], one: "workout", many: "workouts", open: "nav-workout" },
  { id: "sheet", label: "The spreadsheet you have open", keys: ["athena.sheet.v1"], one: "sheet", many: "sheets", open: "nav-sheet" },
  { id: "flash", label: "Your flash cards, and how well you know them", keys: ["athena.flash.v1"], one: "set", many: "sets", open: "nav-flash" },
  { id: "resume", label: "What you wrote into your resume", keys: ["athena.resume.v1"], one: "resume", many: "resumes", open: "nav-resume" },
  { id: "invoices", label: "Your invoices, with names and addresses", keys: ["athena.invoices.v1"], one: "invoice", many: "invoices", open: "nav-invoice" },
  { id: "board", label: "Your whiteboards", keys: ["athena.boards.v1", "athena.board.v1"], one: "board", many: "boards", open: "nav-draw" },
  { id: "lessons", label: "Lessons, and how you did in them", keys: ["athena.lessons.v1"], one: "lesson", many: "lessons", open: "nav-lessons" },
  { id: "meetings", label: "Meetings she took notes of", keys: ["athena.meetings.v1"], one: "meeting", many: "meetings", open: "nav-meeting" },
  { id: "recordings", label: "Your voice recordings, with their words", keys: ["athena.recordings.v1"], one: "recording", many: "recordings", open: "nav-recorder" },
  { id: "skills", label: "Skills you saved", keys: ["athena.custom-skills.v1"], one: "skill", many: "skills", open: "nav-skills" },
  { id: "places", label: "Places you typed", keys: ["athena.now.place.v1", "athena.sky.place.v1", "athena.map.here.v1"], one: "place", many: "places" },
  { id: "chess", label: "Your chess game", keys: ["athena.chess.v1"], one: "game", many: "games", open: "nav-chess" },
  { id: "chessPuzzles", label: "Chess puzzles you tried", keys: ["athena.chess.puzzles.v1"], one: "puzzle", many: "puzzles", open: "nav-chess" },
  { id: "guess", label: "Your word games", keys: ["athena.guess.v1"], one: "game", many: "games", open: "nav-guess" },
  { id: "law", label: "Your state, for questions about the law", keys: ["athena.law.v1"], one: "state", many: "states", open: "nav-law" },
  { id: "markets", label: "Your stock and coin list", keys: ["athena.markets.v1"], one: "name", many: "names", open: "nav-markets" },
  { id: "sudoku", label: "Your sudoku puzzles", keys: ["athena.sudoku.v1"], one: "game", many: "games", open: "nav-sudoku" },
  { id: "crossword", label: "Your crosswords", keys: ["athena.crossword.v1"], one: "crossword", many: "crosswords", open: "nav-crossword" },
  { id: "scores", label: "The players and points of your score keeper", keys: ["athena.scores.v1"], one: "player", many: "players", open: "nav-scores" },
  { id: "wheel", label: "The names and choices on your spinning wheel", keys: ["athena.wheel.v1"], one: "entry", many: "entries", open: "nav-wheel" },
  { id: "wallcal", label: "The days you wrote on your wall calendar", keys: ["athena.wallcal.v1"], one: "calendar", many: "calendars", open: "nav-wallcal" },
  { id: "practice", label: "How you practise your songs: speed, key and part, never the sound", keys: ["athena.practice.v1"], one: "song", many: "songs", open: "nav-practice" },
  { id: "prompter", label: "The words on your teleprompter", keys: ["athena.prompter.v1"], one: "script", many: "scripts", open: "nav-prompter" },
  { id: "bills", label: "Your bills, what they cost and which are paid", keys: ["athena.bills.v1"], one: "bill", many: "bills", open: "nav-bills" },
  { id: "habits", label: "Your habits and the days you did them", keys: ["athena.habits.v1"], one: "habit", many: "habits", open: "nav-habits" },
  { id: "beats", label: "The beats you made", keys: ["athena.beats.v1"], one: "beat", many: "beats", open: "nav-beats" },
  { id: "roomplan", label: "The rooms you planned, with their furniture", keys: ["athena.roomplan.v1"], one: "plan", many: "plans", open: "nav-roomplan" },
  { id: "solitaire", label: "Your solitaire games", keys: ["athena.solitaire.v1"], one: "game", many: "games", open: "nav-solitaire" },
  { id: "jigsaw", label: "Your jigsaw puzzle, with its photo", keys: ["athena.jigsaw.v1", "athena.jigsaw.photo.v1"], one: "puzzle", many: "puzzles", open: "nav-jigsaw" },
  { id: "family", label: "Your family tree, with its photos", keys: ["athena.family.v1"], one: "person", many: "people", open: "nav-family" },
  { id: "kids", label: "What was learned in the kids' corner", keys: ["athena.kids.v1"], one: "star", many: "stars", open: "nav-kids" },
  { id: "coding", label: "Solved coding puzzles and the blocks you built", keys: ["athena.coding.v1"], one: "puzzle", many: "puzzles", open: "nav-coding" },
  { id: "sports", label: "Teams you follow", keys: ["athena.sports.v1"], one: "team", many: "teams", open: "nav-sports" },
  { id: "books", label: "Books you read, and how far", keys: ["athena.books.v1"], one: "book", many: "books", open: "nav-books" },
  { id: "visits", label: "When you last opened her", keys: ["athena.lastSeenAt", "athena.briefDay", "athena.followUpsDismissed.v1"], one: "date", many: "dates" },
].map(Object.freeze));

/** Choices about how she works. They say nothing about the owner and stay when memories are deleted. */
export const SETTINGS = Object.freeze(["athena.opening.v1", 
  // What each tool of a connection may do without asking.
  "athena.connections.v1",
  // Numbers and times of forgotten notes, never their words. Connected
  // devices need them, or the other one would hand a deleted note back.
  "athena.memory.forgotten.v1",
  // The same for what was taken off a list.
  "athena.lists.gone.v1",
  // Whether she may recall from chats, and the numbers of chats she may not
  // bring up again. Never any words from them.
  "athena.earlierChats.v1",
  // Which user agreement was accepted, and when.
  "athena.agreement.v1",
  "athena.access.v1", "athena.language.v1", "athena.backup.v1", "athena.keepConversations", "athena.chats.keepAsked.v1", "athena.reminderNotices.v1", "athena.voice.settings.v1", "athena.sounds.v1", "athena.graphics.v1", "athena.home.sky.v1", "athena.portrait.v1", "athena.wake-word.v1", "athena.translator.pair.v1", "athena.calendar.settings.v1", "athena.reasoning.settings.v1",
  "athena.reasoning.phone-speed.v1", "athena-aegis.quick-replies.v1", "athena.tool.permissions.v1", "athena.world.sources.v5", "athena.world.sources.v6",
  "athena.music.scene.v1", "athena.music.how.v1", "athena.obelisk-launcher.v1", "athena.quick-ask.v1", "athena.dictate.v1", "athena.updates.check.v1", "athena.updates.auto.v1", "athena.license.token.v1",
]);

const FORGETTING = "athena.forgetting";
const read = (storage, key) => { try { return storage?.getItem(key) ?? null; } catch { return null; } };

/** How many of one kind are stored on this device right now. */
export function countKept(kind, storage) {
  return kind.keys.reduce((total, key) => {
    const raw = read(storage, key);
    if (raw === null) return total;
    let value; try { value = JSON.parse(raw); } catch { return total + 1; }
    if (kind.id === "chess" || kind.id === "resume" || kind.id === "places" || value === null || typeof value !== "object") return total + 1;
    // The words on it, and the ones from before; its pace alone is nothing kept.
    if (kind.id === "prompter") return total + [value.text, value.before].filter(text => typeof text === "string" && text.trim()).length;
    // The photo belongs to the one open puzzle.
    if (kind.id === "jigsaw") return total + (Array.isArray(value.games) ? value.games.length : 0);
    // One for each kind; the words lately used lie beside them.
    if (kind.id === "crossword") return total + Object.keys(value.games ?? {}).length;
    // Budgets lie beside the entries.
    if (kind.id === "track") return total + Object.values(value).filter(Array.isArray).reduce((sum, rows) => sum + rows.length, 0);
    const list = Array.isArray(value) ? value : Object.values(value).find(Array.isArray);
    return total + (list ? list.length : 1);
  }, 0);
}

function erase(storage) { for (const { keys } of KEPT) for (const key of keys) storage?.removeItem(key); }

/** Erase every kept thing, and again when the window has reloaded: closing it can save once more. */
export function beginForgetting(storage, session) { session.setItem(FORGETTING, "1"); erase(storage); }
/** Run before anything is loaded from storage. */
export function finishForgetting(storage, session) {
  if (read(session, FORGETTING) === null) return false;
  erase(storage); session.removeItem(FORGETTING);
  return true;
}

// Who answers at each address, in words. An unknown one is a page she read.
const SITES = Object.freeze({ __proto__: null,
  "html.duckduckgo.com": ["DuckDuckGo", "Web search"], "api.tavily.com": ["Tavily", "Web search with your own key"], "www.google.com": ["Google", "Web search"], "news.google.com": ["Google News", "Headlines"],
  "huggingface.co": ["Hugging Face", "Download of her brain, voice, hearing or eyes"], "github.com": ["GitHub", "Check for a newer Athena, and the video editor"], "download.blender.org": ["Blender", "Download of Blender"],
  "cdn.winget.microsoft.com": ["Microsoft", "A program you chose to install"], "download.kde.org": ["KDE", "A program you chose to install"], "download.gimp.org": ["GIMP", "A program you chose to install"], "media.inkscape.org": ["Inkscape", "A program you chose to install"],
  "api.weather.gov": ["US National Weather Service", "Weather"], "api.open-meteo.com": ["Open-Meteo", "Weather"], "air-quality-api.open-meteo.com": ["Open-Meteo", "Air quality and pollen"], "geocoding-api.open-meteo.com": ["Open-Meteo", "Finding a place"],
  "site.api.espn.com": ["ESPN", "Scores and odds"], "query1.finance.yahoo.com": ["Yahoo Finance", "Stock prices and exchange rates"], "api.coingecko.com": ["CoinGecko", "Crypto prices"], "api.coinbase.com": ["Coinbase", "Crypto prices and exchange rates"],
  "www.law.cornell.edu": ["Cornell Legal Information Institute", "Reading a law"], "www.ecfr.gov": ["eCFR", "Federal rules"], "www.loc.gov": ["Library of Congress", "Supreme Court cases"], "static.case.law": ["Harvard Caselaw Access Project", "Reading a court case"], "www.courtlistener.com": ["CourtListener", "Court cases with your own token"],
  "s3.us-west-2.amazonaws.com": ["Protomaps", "Download of a map"], "tiles.maps.eox.at": ["EOX maps", "Satellite pictures"], "noaa-gfs-bdp-pds.s3.amazonaws.com": ["NOAA", "Wind on the globe"], "noaa-gmgsi-pds.s3.amazonaws.com": ["NOAA", "Clouds on the globe"], "services.swpc.noaa.gov": ["NOAA", "Space weather"], "aviationweather.gov": ["NOAA", "Airport weather"],
  "www.gutenberg.org": ["Project Gutenberg", "A free book you chose"], "gutenberg.org": ["Project Gutenberg", "A free book you chose"],
  "earthquake.usgs.gov": ["US Geological Survey", "Earthquakes"], "eonet.gsfc.nasa.gov": ["NASA", "Natural events"], "www.gdacs.org": ["GDACS", "Disaster alerts"],
  "api.adsb.lol": ["adsb.lol", "Aircraft"], "celestrak.org": ["CelesTrak", "Satellites"], "www.cisa.gov": ["CISA", "Security alerts"],
  "firms.modaps.eosdis.nasa.gov": ["NASA", "Fires seen from space"], "cadataapi.state.gov": ["US State Department", "Travel advice for each country"], "api.worldbank.org": ["World Bank", "How stable each country is"],
  "api.tfl.gov.uk": ["Transport for London", "List of street cameras"], "s3-eu-west-1.amazonaws.com": ["Transport for London", "A street camera you opened"], "tie.digitraffic.fi": ["Digitraffic, Finland", "List of street cameras"], "weathercam.digitraffic.fi": ["Digitraffic, Finland", "A street camera you opened"],
  "cwwp2.dot.ca.gov": ["Caltrans, California", "Street cameras"], "static.data.gov.hk": ["Hong Kong government", "List of street cameras"], "tdcctv.data.one.gov.hk": ["Hong Kong government", "A street camera you opened"],
  "news.un.org": ["UN News", "World news"], "feeds.bbci.co.uk": ["BBC News", "World news"], "www.aljazeera.com": ["Al Jazeera", "World news"], "en.wikipedia.org": ["Wikipedia", "Reading about a subject"],
  "hn.algolia.com": ["Hacker News", "What people posted"], "lemmy.world": ["Lemmy", "What people posted"], "gamma-api.polymarket.com": ["Polymarket", "Prediction market prices"], "data-api.polymarket.com": ["Polymarket", "Prediction market prices"],
  "api.github.com": ["GitHub", "What people posted"], "api.stackexchange.com": ["Stack Exchange", "What people posted"], "itunes.apple.com": ["Apple Podcasts", "What people posted"], "api.dailymotion.com": ["Dailymotion", "What people posted"],
});
const WORDS = ["q", "query", "name", "search", "term", "titles", "srsearch", "gsrsearch", "intitle"];

/** One line of the list: who, why, and any words of the owner's that went along. */
export function describeVisit({ host, address, first, last, times }) {
  let [site, why] = SITES[host] ?? (/(?:^|[.-])caldav\.|^calendar\.google\.com$|^outlook\.(?:live|office365|office)\.com$/.test(host) ? [host, "Your linked calendar"] : /^(?:imap|smtp|mail)\./.test(host) ? [host, "Your linked email"] : null) ?? [host.replace(/^www\./, ""), "A page she opened"];
  // HUB-MODELS-1: the same site answers a search for another brain.
  if (host === "huggingface.co" && /^https:\/\/huggingface\.co\/api\//.test(address)) why = "Looking for another brain";
  let words = "";
  try { const asked = new URL(address).searchParams; words = WORDS.map(key => asked.get(key)).find(Boolean) ?? ""; } catch { /* The address still shows. */ }
  return { site, why, words: words.trim().slice(0, 200), address, first, last, times };
}

/** Check what native code reports before it is drawn. */
export function admitOnline(raw) {
  const visits = (Array.isArray(raw?.visits) ? raw.visits : []).filter(v => typeof v?.host === "string" && typeof v.address === "string" && Number.isFinite(v.first) && Number.isFinite(v.last) && v.times > 0);
  return { offline: raw?.offline === true, visits, keepDays: Number(raw?.keep_days) || 30 };
}

// FORGET-KIND-1: "delete all my bills". Her model would say "done" to it and nothing would be gone.
const NAMED = [["bills", "bills?|subscriptions?"], ["habits", "habits?|streaks?"], ["invoices", "invoices?|receipts?"], ["lists", "lists"], ["calendar", "calendar|appointments|events|meetings on my calendar"], ["reminders", "reminders"], ["routines", "routines"], ["meetings", "meeting notes|notes from (?:my |the )?meetings|meetings"],
  ["recordings", "recordings|voice notes|voice memos"], ["watches", "page watch(?:es)?|watched pages|(?:web)?pages you(?:'re| are)? watch(?:ing)?"], ["family", "family tree"], ["poster", "posters?|flyers?"], ["scan", "scans|scanned pages"], ["cards", "greeting cards?"], ["collage", "(?:photo )?collages?"], ["resume", "resumes?|cv"], ["flash", "flash ?-?cards|(?:card )?decks"], ["board", "whiteboards|boards|drawings"], ["beats", "beats"], ["roomplan", "room ?plans?|floor ?plans?|rooms"],
  ["studio", "slides|presentations|documents|spreadsheets"], ["lessons", "lessons|courses"], ["books", "books|reading history"], ["scores", "scores|score keeper"], ["skills", "skills"], ["workshop", "apps(?: and scripts)? you (?:built|made)"], ["jobs", "long jobs|reports"], ["sports", "teams"], ["markets", "watch ?list|stocks|stock list"], ["chess", "chess games?"],
  ["track", "journal|diary|expenses|spending|purchases|weights?|weigh-ins|sleep|water|workouts?|exercises?|medicines?|blood pressure|blood sugar"]].map(([kind, words]) => [kind, new RegExp(`^(?:${words})(?: (?:log|history|data|entries|list|book|readings|from (?:here|the app|athena)))?$`)]);
/** @returns {{kind: string, name: string}|null} one sort of thing she keeps, all of it */
export function parseForgetKind(content) {
  const text = String(content ?? "").trim().toLowerCase().replace(/[’]/g, "'").replace(/[.!?]+$/, "").replace(/^(?:(?:hey|ok|okay|please|athena|can you|could you|i want to|i want you to)[, ]+)+/, "").replace(/,? (?:please|now|for good|permanently|forever)$/, "");
  if (/^(?:delete|erase|wipe|remove|clear) (?:everything|all of it)$|^(?:do a )?factory reset$|^reset (?:the app|athena|yourself|everything)(?: to (?:the )?(?:factory|default) settings)?$|^(?:delete|close|remove|cancel) my (?:account|profile data)$/.test(text)) return { kind: "all", name: text };
  const name = /^(?:delete|erase|remove|clear|wipe|get rid of|throw away|empty)(?: out)? (?:(?:all|everything|every one)(?: of| in| on| from)? )?(?:my |the |our |those |these )?(?:whole |entire |saved |old |past )?(.{3,40})$/.exec(text)?.[1]; if (!name) return null;
  const kind = NAMED.find(([, form]) => form.test(name))?.[0]; return kind ? { kind, name } : null;
}

/** "Go offline", "what went online?", "open privacy". Whole sentences only. */
export function parsePrivacyRequest(content) {
  const text = String(content).trim().toLowerCase().replace(/[’]/g, "'").replace(/[.!?]+$/, "").replace(/^(?:hey |ok(?:ay)? )?athena,? /, "").replace(/^(?:please |can you |could you )+/, "").replace(/ please$/, "");
  if (/^(?:go|stay|be|work)(?: completely| fully)? offline(?: now| for now| from now on)?$|^(?:turn|switch) on offline mode$|^(?:turn|switch) off (?:the|your) internet$|^disconnect from the internet$|^(?:stop|quit) (?:using|going (?:on|onto)) the (?:internet|web)$|^stop going online$|^(?:don't|do not) (?:use the (?:internet|web)|go online)(?: any ?more)?$|^stay off the (?:internet|web)$/.test(text)) return { action: "offline" };
  if (/^(?:go|come|get)(?: back)? online(?: again| now)?$|^(?:turn|switch) off offline mode$|^(?:turn|switch) (?:the|your) internet back on$|^(?:turn|switch) on (?:the|your) internet$/.test(text)) return { action: "online" };
  if (/^what (?:went|goes|did you send|have you sent) (?:online|over the internet|to the internet)(?: today| this week| lately| recently| so far)?$|^(?:what|which) (?:sites|websites|servers) (?:did you|have you) (?:contact|contacted|visit|visited)$|^(?:open|show)(?: me)?(?: my| the| your)? privacy(?: page| settings| view)?$|^\/privacy$/.test(text)) return { action: "open", page: /privacy/.test(text) ? "kept" : "online" };
  return null;
}

export function onlineAnswer({ offline, visits, keepDays }) {
  const sites = [...new Set(visits.map(v => describeVisit(v).site))], state = offline ? "I am offline now. " : "";
  if (!sites.length) return `${state}Nothing went online in the last ${keepDays} days.`;
  const shown = sites.slice(0, 5), more = sites.length - shown.length;
  return `${state}In the last ${keepDays} days I contacted ${sites.length === 1 ? "one site" : `${sites.length} sites`}: ${shown.join(", ")}${more ? `, and ${more} more` : ""}. The Privacy page shows each address and what I asked for.`;
}
