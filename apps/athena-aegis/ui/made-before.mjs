/**
 * MADE-BEFORE-1: what was made or asked another day, asked for in a new chat.
 *
 * "Open the flyer I made yesterday" looked for a file on the PC, "what did I make yesterday" and "what was that sum we did"
 * went to her model, which never sees other chats. Here they are answered from what each page keeps and from the chats on
 * this device. Nothing is guessed: what isn't there is said so, or the sentence goes on to the other tools.
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { spanOf } from "./past-asks.mjs";
import { GAMES } from "./scores-source.mjs";

const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|ok|okay|so|now|please|athena)[, ]+|(?:can|could|would) you (?:please )?|let me |let's |i (?:want|need|would like) to |i'd like to )+/i, TAIL = /(?:[, ]+(?:please|again|thanks|thank you|for me|athena))+$/i;
const DAY = "(?:yesterday(?: (?:morning|afternoon|evening|night))?|last night|last week|this week|earlier today|today|this morning|the other day|last time|earlier|before)";
const first = list => list?.find(Boolean) ?? "", one = value => value && typeof value === "object" ? value : {};

/** What has a page of its own: its words, the button that opens it, where it is kept, and the names of what is in there. */
const THINGS = [
  { id: "poster", said: "flyers?|fliers?|posters?|signs?|invitations?|invites?", open: "nav-poster", key: "athena.poster.v1", names: kept => [first([kept.work?.own?.title, kept.work?.rest?.title])], any: kept => kept.work },
  { id: "cards", said: "(?:birthday |greeting |thank you |christmas |anniversary |get well |sympathy )?cards?", open: "nav-cards", key: "athena.cards.v1", names: kept => [[kept.work?.card?.title, kept.work?.card?.name && `for ${kept.work.card.name}`].filter(Boolean).join(" ")], any: kept => kept.work },
  { id: "flash", said: "(?:flash ?|study )cards?|cards? sets?|quiz(?:zes)?", open: "nav-flash", key: "athena.flash.v1", names: kept => (kept.sets ?? []).map(set => set.name), any: kept => kept.sets?.length },
  { id: "resume", said: "resumes?|résumés?|cv", open: "nav-resume", key: "athena.resume.v1", names: () => [], any: kept => Object.keys(kept).length > 1 },
  { id: "roomplan", said: "(?:room|floor) plans?|(?:living |bed|dining |bath|guest |kids'? )?rooms?|kitchen|office", open: "nav-roomplan", key: "athena.roomplan.v1", names: () => [], any: kept => kept.rooms?.length },
  { id: "crossword", said: "crosswords?(?: puzzles?)?", open: "nav-crossword", key: "athena.crossword.v1", names: () => [], any: kept => Object.keys(one(kept.games)).length },
  { id: "sudoku", said: "sudokus?(?: puzzles?)?", open: "nav-sudoku", key: "athena.sudoku.v1", names: () => [], any: kept => Object.keys(kept).length },
  { id: "chess", said: "chess(?: (?:game|match))?|(?:game|match) of chess", open: "nav-chess", key: "athena.chess.v1", names: () => [], any: kept => kept.moves?.length },
  { id: "board", said: "white ?boards?|drawings?|sketch(?:es)?", open: "nav-draw", key: "athena.boards.v1", names: () => [], any: kept => Object.keys(kept).length },
  { id: "collage", said: "(?:photo )?collages?", open: "nav-collage", key: "athena.collage.v1", names: () => [], any: kept => Object.keys(kept).length > 1 },
  { id: "beats", said: "beats?", open: "nav-beats", key: "athena.beats.v1", names: () => [], any: kept => kept.beats?.length },
  { id: "invoice", said: "invoices?|estimates?", open: "nav-invoice", key: "athena.invoices.v1", names: kept => (kept.invoices ?? []).map(each => each.to), any: kept => kept.invoices?.length },
  { id: "studio", said: "presentations?|slides?|slide ?shows?|documents?|reports?|spread ?sheets?|budgets?|videos?|pictures?", open: "nav-studio", key: "athena.studio.works.v1", names: kept => (Array.isArray(kept) ? kept : []).map(work => work.title), any: kept => Array.isArray(kept) && kept.length, sort: noun => /slide|presentation/i.test(noun) ? "slides" : /sheet|budget/i.test(noun) ? "sheet" : /video/i.test(noun) ? "video" : /picture/i.test(noun) ? "picture" : "document" },
  { id: "prompter", said: "scripts?|speech(?:es)?", open: "nav-prompter", key: "athena.prompter.v1", names: () => [], any: kept => Object.keys(kept).length > 1 },
  { id: "wallcal", said: "wall calendars?", open: "nav-wallcal", key: "athena.wallcal.v1", names: () => [], any: kept => Object.keys(kept).length > 1 },
  { id: "family", said: "family trees?", open: "nav-family", key: "athena.family.v1", names: () => [], any: kept => kept.people?.length },
  { id: "wheel", said: "wheels?|spinning wheel", open: "nav-wheel", key: "athena.wheel.v1", names: () => [], any: kept => kept.items?.length },
];
const NOUN = THINGS.map(thing => thing.said).join("|"), thingOf = words => THINGS.findLast(thing => new RegExp(`^(?:${thing.said})$`, "i").test(words)) ?? null;
// What her model wrote or the app worked out: it stands in a chat and nowhere else.
const SPOKEN = [
  ["sum", "sum|calculation|math(?: problem)?|percentage", each => each.source === "exact" && /\d/.test(each.ask) && /\d/.test(each.answer)],
  ["spelling", "spelling", each => /\bspell/i.test(each.ask)],
  ["word", "word", each => /\b(?:spell|mean|define|pronounce|synonym)/i.test(each.ask)],
  ["email", "e-?mail", each => MAKES.test(each.ask) && /\be-?mail\b/i.test(each.ask)],
  ["phrase", "phrase|translation", each => each.source === "sayin" || /\btranslate\b|\bhow do (?:you|i) say\b/i.test(each.ask)],
  ["equation", "equation", each => /(?<![a-z])[xyz](?![a-z])/i.test(each.ask) && /=/.test(each.ask) && /=/.test(each.answer)],
  ["figure", "figure", each => /\d/.test(each.answer) && /^how (?:many|much|far|long|tall|big)\b|\d/i.test(each.ask)],
  ["recipe", "recipe", each => /\brecipe\b|\bhow (?:do|can|to|should) (?:i |you )?(?:make|cook|bake|prepare)\b/i.test(each.ask)],
  ["", "letter|poem|story|joke|song|essay|text|message|toast|speech|list of names|names|ideas?|advice|tips?|riddle|meal plan|plan|workout|summary|explanation|answer", null],
];
const TOLD = SPOKEN.map(row => row[1]).join("|");
const MADE = "(?:(?:that |which )?(?:i|we|you) (?:have |had |just )?(?:made|did|wrote|written|created|designed|started|began|begun|planned|drew|drawn|built|worked on|looked up|talked about|(?:was|were) (?:making|writing|working on|doing)|asked(?: you)? (?:for|about|to (?:write|make|do))|gave me|told me|got|explained|defined|spelled|translated|taught me|suggested|recommended)(?: (?:for |to )?me)?)";
const SEEK = "(?:play|copy|save|open(?: up)?|show(?: me)?|see|find|get|pull up|bring up|bring back|go (?:back )?to|look at|read(?: me)?|give me|print|continue|finish|resume|(?:go|carry|keep) on with|keep working on|work on|where(?:'s| is| are| did you put)|what (?:was|were)|what(?:'s| is)|do you (?:still )?have)";
const MINE = "(?:the|my|our|that|those|this)";
const WITH_DAY = new RegExp(`^(${SEEK}) (?:${MINE} )(?:(.{2,40}?) )??(${NOUN}|${TOLD})(?: (?:for|about|of|on|with|to|called|named) (.{2,50}?))?(?: ${MADE}(?: (?:for|about|of) (.{2,40}?))?(?: (${DAY}))?| from (${DAY})| (yesterday|last night|last week))$`, "i");
const OF_DAY = new RegExp(`^(${SEEK}) (?:${MINE} )?(yesterday|last night|last week|this morning)'s (?:(.{2,40}?) )??(${NOUN}|${TOLD})$`, "i");
const GO_ON = new RegExp(`^(?:continue|finish|resume|(?:go|carry|keep) on with|get back to|go back to|keep working on|work on) (?:${MINE} )?(?:(.{2,40}?) )??(${NOUN})$`, "i");
const NAMED = new RegExp(`^(?:open|show me|find|where(?:'s| is)|pull up|bring up|see|get) (?:${MINE} )(?:(.{2,40}?) )??(${NOUN})(?: (?:for|about|of|with|called|named) (.{2,50}?))?$`, "i");
const WRITTEN = new RegExp(`^(?:open|show me|find|where(?:'s| is)|pull up|bring up|see|get|continue|finish|read me|go on with|work on) ${MINE} (?:(.{2,40}?) )??(letter|e-?mail|poem|story|essay|speech|toast|recipe|plan|ideas|meal plan|seating (?:plan|chart)|itinerary)(?: (?:for|about|of|to|called) (.{2,50}?))?$`, "i");
const FOUND = new RegExp(`^what (?:was|were) (?:the|that|those) (\\p{L}{4,20}) (?:that |which )?(?:we|i) (?:looked up|talked about|asked(?: you)? about|were talking about|discussed|searched for)(?: (${DAY}))?$`, "iu");
const CLEARS = /^(?:delete|clear|erase|remove|get rid of) (?:(?:all )?(?:my |the |our )?(?:chats?|conversations?|everything|all of it) from (?:yesterday|today|last night|last week|this week)|(?:yesterday|today|last night|last week)'s (?:chats?|conversations?))$/i;
const FINISHED = new RegExp(`^what (?:did|have) (?:i|we) (?:finish(?:ed)?|complete[d]?|cross(?:ed)? off|check(?:ed)? off|tick(?:ed)? off)(?: (?:on|from) (?:my|the) lists?)? (today|yesterday|this morning|last night|this week|last week)$`, "i");
const ALL = new RegExp(`^(?:what (?:did|have) (?:i|we|you) (?:make|made|create|created|design|designed|work(?:ed)? on|write|written|start|started|do together)(?: for me)?|(?:show me |list )?everything (?:i|we|you) (?:have )?(?:made|created))(?: (?:so far|here|in athena|with you|together))?(?: (${DAY}))?$`, "i");
const CHAT = new RegExp(`^(?:(?:open|show(?: me)?|go (?:back )?to|bring up|bring back|continue|take me (?:back )?to|resume) (?:(?:(yesterday|last night|last week)'s|(?:my|our|the) (?:last|previous|latest|other)|the) (?:chat|conversation|talk)(?: (?:we had|i had|from|of))?(?: (${DAY}))?)|what (?:was i|were we) (?:working on|doing|in the middle of)(?: (${DAY}))?|(?:go|get) back to what (?:i was|we were) doing(?: (${DAY}))?|where (?:did|were) we(?: leave off| left off| stop| yesterday| last time)|(?:continue|pick up|go on|carry on|start)(?: again)? (?:from )?where we (?:left off|stopped|were)(?: (${DAY}))?)$`, "i");
// Only a game that is played at a table: "who won the war" and "the Lakers score" are about the world.
const SCORE = new RegExp(`^(?:what(?:'s| is| was) the (?:(${GAMES}) )?score(?: (?:in|of|for) (?:our|my|the) (?:last )?(?:game|match)(?: of (${GAMES}))?| (?:in|of) (${GAMES}))?|who(?:'s| is| was) (?:winning|ahead|leading|in the lead)(?: (?:at|in) (?:(?:our|the) )?(?:game of )?(${GAMES})(?: game)?| (?:at|in) our game)?|who won (?:(?:at |our game of |the )?(${GAMES})(?: game)?|our (?:last )?game)(?: yesterday| last night)?)$`, "i");
const MOVE = /^(?:whose (?:move|turn) (?:is it|was it)(?: (?:in|at) (?:our |the )?(?:chess|game|chess game))?|(?:is it|am i) (?:my (?:move|turn)|next)(?: in (?:chess|our chess game))?)$/i;
const LISTED = new RegExp(`^what (?:did|have) (?:i|we) (?:add|added|put|write|wrote|written) (?:to|on) (?:my |the |our )?(?:(shopping|grocery|to-?do) )?list (today|yesterday|this morning|last night|this week|last week)$`, "i");

const WHICH = new RegExp(`^(?:what|which) (${TOLD}) (?:did|have) (?:i|we) (?:ask(?:ed)?(?: you)?(?: (?:for|about|to (?:spell|write|make|do|define|explain)))?|look(?:ed)? up|get|got|do|done|write|written)(?: (?:for|about) (.{2,40}?))?(?: (${DAY}))?$`, "i");

const GAVE = new RegExp(`^(?:what|which) (${TOLD}) did you (?:give|suggest|tell|write|recommend|come up with|say)(?: (?:to )?me)?(?: (?:for|about) (.{2,40}?))?(?: (${DAY}))?$`, "i");
const ONCE_MORE = new RegExp(`^(?:tell|read|give|show) me (?:that|the|my) (?:(.{2,40}?) )??(story|joke|poem|riddle|recipe|answer|tips?|ideas?|names)(?: (?:about|for|of) (.{2,40}?))?(?: again| one more time| once more)$`, "i");
const SAID_OF = new RegExp(`^(?:(?:read|tell|show|give) me (?:back |again )?|read back |repeat )?what (?:did you (?:say|tell me)|you (?:said|told me|wrote)) about (?:the |my )?(.{3,40}?)(?: (${DAY}))?$`, "i");
const WHEN_MADE = new RegExp(`^when (?:did|have) (?:i|we|you) (?:make|made|write|create|design|start|draw|plan|do) ${MINE} (?:(.{2,40}?) )??(${NOUN}|${TOLD})(?: (?:for|about|of|to|with) (.{2,40}?))?$`, "i");
/** @returns {object|null} what is looked for, or null for everything else */
export function madeAsk(text) {
  const whole = flat(text).replace(/[?.!]+$/, "").replace(LEAD, "").replace(/(?:[, ]+(?:please|thanks|thank you|for me|athena))+$/i, "");
  const said = whole.replace(TAIL, "").replace(/^(?:the|my|that) (?=.+ from (?:yesterday|last night|last week|this morning)$)/i, "open $&").replace(/^((?:save|print|copy|send) .+?) as an? (?:file|pdf|word (?:file|document|doc)|document|text file)$/i, "$1"); if (!said || said.length > 120) return null; let m;
  if ((m = GAVE.exec(said))) return { do: "recall", noun: m[1].toLowerCase(), words: m[2] ?? "", when: (m[3] ?? "").toLowerCase(), sure: false, spoken: true };
  if ((m = ONCE_MORE.exec(whole))) return { do: "recall", noun: m[2].toLowerCase(), words: first([m[1], m[3]]), when: "", sure: false, spoken: true };
  if ((m = SAID_OF.exec(said)) && words(m[1]).length) return { do: "recall", noun: "", words: m[1], when: (m[2] ?? "").toLowerCase(), sure: false, spoken: true };
  if ((m = WHEN_MADE.exec(said))) return { do: "since", noun: m[2].toLowerCase(), words: first([m[1], m[3]]) };
  if (/^(?:continue|finish|resume|(?:go|carry|keep) on with|pick up|get back to|go back to|open) (?:our|my|the) (?:last )?game$/i.test(said)) return { do: "game" };
  if (/^what (?:was|is) (?:the )?(?:answer|result|solution|value)? ?(?:to |of |for )?(?:x|(?:that|the|our|my) equation)$/i.test(said) && !/^what is x$/i.test(said)) return { do: "recall", noun: "equation", words: "", when: "", sure: false, spoken: true };
  if ((m = /^what was (?:the )?(?:answer|result|solution) (?:to|of|for) (?:that|the|my) (sum|calculation|math problem)$/i.exec(said))) return { do: "recall", noun: "sum", words: "", when: "", sure: false, spoken: true };
  if ((m = /^how (?:many|much) (\p{L}{2,20}) was (?:it|that)$/iu.exec(said))) return { do: "recall", noun: "figure", words: m[1], when: "", sure: false, spoken: true };
  if (/^how (?:do|did|would) (?:you|i|we) spell that(?: word)? again$/i.test(whole)) return { do: "recall", noun: "spelling", words: "", when: "", sure: false, spoken: true };
  if ((m = ALL.exec(said))) return { do: "all", when: (m[1] ?? "").toLowerCase() };
  if ((m = WHICH.exec(said)) && !(m[3] === undefined && /^(?:text|message|answer|plan|advice)/i.test(m[1]))) return { do: "recall", noun: m[1].toLowerCase(), words: (m[2] ?? "").trim(), when: (m[3] ?? "").toLowerCase(), sure: true, spoken: true };
  if ((m = CHAT.exec(said))) return /^(?:open|show(?: me)?) the (?:chat|conversation|talk)$/i.test(said) ? null : { do: "chat", when: first(m.slice(1)).toLowerCase() };
  if ((m = LISTED.exec(said))) return { do: "listed", list: /shop|groc/i.test(m[1] ?? "") ? "shopping" : m[1] ? "todo" : "", when: m[2].toLowerCase() };
  if (MOVE.test(said)) return { do: "thing", thing: "chess", noun: "chess", words: "", when: "", sure: false };
  if ((m = SCORE.exec(said))) { const game = first(m.slice(1)).toLowerCase(); return game || / (?:our|my) |^who(?:'s| is| was) /i.test(said) ? { do: "score", ...(!game && !/ (?:our|my) /i.test(said) && { bare: true }) } : null; }
  const put = (verb, noun, words, when, sure) => { const spoken = new RegExp(`^(?:${TOLD})$`, "i").test(noun), thing = thingOf(noun); if (/^play$/i.test(verb) && thing?.id !== "beats") return null; return { ...(/^print/i.test(verb) && { print: true }), do: thing && !/^what/i.test(verb) ? "thing" : spoken ? "recall" : thing ? "thing" : "recall", ...(thing && { thing: thing.id }), noun: noun.toLowerCase(), words: words.filter(Boolean).join(" ").replace(/\b(?:old|new|last|latest|own)\b/gi, "").trim(), when: (when ?? "").toLowerCase(), sure, ...(spoken && { spoken }) }; };
  if ((m = WITH_DAY.exec(said))) return put(m[1], m[3], [m[2], m[4], m[5]], m[6] ?? m[7] ?? m[8], true);
  if ((m = OF_DAY.exec(said))) return put(m[1], m[4], [m[3]], m[2], true);
  if ((m = GO_ON.exec(said))) return put("continue", m[2], [m[1]], "", false);
  if ((m = WRITTEN.exec(said)) && !(/mail/i.test(m[2]) && !/ (?:to|i wrote to) /i.test(said))) return put("open", m[2], [m[1], m[3]], "", false);
  if ((m = keptForm(`^(?:open|show me|find|where(?:'s| is)|pull up|see) (?:${MINE} )?(\\p{L}+(?: \\p{L}+)?)'s (${NOUN})$`, "iu").exec(said)) && !/^(?:today|tomorrow|tonight|let|that|it|what)$/i.test(m[1])) return put("open", m[2], [m[1]], "", false);
  // What is made in the Studio is asked for by its sort: "open my budget", "show me the presentation".
  if ((m = keptForm(`^(?:open|show me|find|where(?:'s| is)|pull up|bring up|see|go (?:back )?to) ${MINE} (presentation|slides|slide ?show|budget|report|spread ?sheet)$`, "i").exec(said))) return put("open", m[1], [], "", false);
  if ((m = FOUND.exec(said))) return { do: "recall", noun: m[1].toLowerCase(), words: "", when: (m[2] ?? "").toLowerCase(), sure: false, spoken: true };
  if ((m = /^what was (?:that|those|the) (?:(\p{L}+(?: \p{L}+)?) )?(sum|phrase|translation|recipe|ideas?|tips?|poem|story|joke|riddle|plan|names|letter)$/iu.exec(said.replace(/^what were/i, "what was")))) return { do: "recall", noun: m[2].toLowerCase(), words: m[1] ?? "", when: "", sure: false, spoken: true };
  if ((m = CLEARS.exec(said))) return { do: "clear" };
  if ((m = FINISHED.exec(said))) return { do: "finished", when: m[1].toLowerCase() };
  if ((m = NAMED.exec(said)) && (m[1] || m[3])) return put("open", m[2], [m[1], m[3]], "", false);
  return null;
}

const SMALL = new Set("the a an my our your of on in at to for and or with about it that this some from i we you me".split(" "));
const words = text => flat(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word && !SMALL.has(word)).map(word => word.replace(/(?<=.{2})(?:'s|(?<!s)s)$/, "")), holds = (text, wanted) => { const has = new Set(words(text)); return words(wanted).every(word => has.has(word)); };
const read = (kept, key) => { try { return JSON.parse(kept(key) ?? "null") ?? {}; } catch { return {}; } };
/** Who stands where in a game that is kept, the first one first. */
const stands = ({ players, marks, low }) => { const total = players.map((player, who) => ({ name: player.name, me: player.me || player.name === "Me", sum: marks.reduce((sum, mark) => sum + (mark[0] === who ? Number(mark[1]) || 0 : 0), 0) })).sort((a, b) => low ? a.sum - b.sum : b.sum - a.sum); return { total, all: `The score: ${total.map(({ name, sum }) => `${name} ${sum}`).join(", ")}.` }; };
const clock = ts => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(ts).replace(/\u202f/g, " ");
const MAKES = /^(?:(?:hey|ok|okay|so|please|athena|can you|could you|would you|help me|i want to|i need to|let's)[, ]+)*(?:make|create|design|draw|write|build|plan|start|begin|draft|compose|paint|generate|put together)\b/i, NOT_MADE = /^(?:reminder|calendar|list|memory|track|clock|routine|bills|habits|now|play|world|music|pc)$/;
const pairs = threads => threads.flatMap(thread => thread.messages.flatMap((message, i, all) => message.role === "user" && flat(message.content) ? [{ ask: flat(message.content), answer: all[i + 1]?.role === "assistant" ? String(all[i + 1].content ?? "") : "", source: all[i + 1]?.source ?? "", ts: +new Date(message.ts), thread: thread.id, raw: message }] : []));
const short = text => text.length > 110 ? `${text.slice(0, 109).replace(/\s\S*$/, "")}…` : text;
const dayOf = (ts, now) => { const start = back => { const day = new Date(now); day.setHours(0, 0, 0, 0); day.setDate(day.getDate() - back); return +day; }; return ts >= start(0) ? "Today" : ts >= start(1) ? "Yesterday" : `On ${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(ts)}`; };

/**
 * @param {object} ask what madeAsk found
 * @param {{threads: object[], current: string, now: Date, kept: (key: string) => string|null, keeps: boolean, private: (message: object) => boolean}} here
 * @returns {{reply: string, open?: string, source?: string} | {chat: string} | {say: string} | null}
 */
export function madeReply(ask, { threads = [], current = "", now = new Date(), kept = () => null, keeps = true, private: hidden = () => false } = {}) {
  const span = spanOf(ask.when ?? "", now), gone = keeps ? "" : " Chats go when Athena closes, unless you turn on Keep my chats in Settings.";
  const past = pairs(threads).filter(each => each.ts >= span.from && each.ts < span.to && !hidden(each.raw) && !madeAsk(each.ask)).sort((a, b) => b.ts - a.ts);
  if (ask.do === "chat") {
    const here = threads.find(thread => thread.id === current); if (!ask.when && here?.messages.length) return null;
    const last = past.find(each => each.thread !== current); return last ? { chat: last.thread } : { reply: `There is no ${span.name ? `chat from ${span.name.toLowerCase()}` : "earlier chat"} on this device.${gone}` };
  }
  if (ask.do === "all") {
    const made = past.filter((each, i, all) => MAKES.test(each.ask) && !NOT_MADE.test(each.source) && all.findIndex(other => other.ask.toLowerCase() === each.ask.toLowerCase()) === i);
    if (!made.length) return { reply: `I find nothing that was made ${span.name ? span.name.toLowerCase() : "so far"} in the chats on this device.${gone}` };
    const shown = made.slice(0, 12).reverse(); return { reply: `${span.name ? `${span.name} you` : "You"} asked me for this:\n\n${shown.map(each => `- ${short(each.ask)}`).join("\n")}${made.length > shown.length ? `\n\nAnd ${made.length - shown.length} more.` : ""}\n\nSay “open” or “show me” and what it is, and it is there again.` };
  }
  if (ask.do === "listed") {
    const rows = (read(kept, "athena.lists.v1").items ?? []).filter(row => row.at >= span.from && row.at < span.to && (!ask.list || row.list === ask.list)), left = rows.filter(row => !row.done); if (!rows.length) return { reply: `Nothing that is on your list now was put there ${span.name.toLowerCase()}.` };
    return { reply: `${span.name} you put ${rows.length === 1 ? "one thing" : `${rows.length} things`} on ${ask.list === "shopping" ? "your shopping list" : ask.list ? "your to-do list" : "your lists"}:\n\n${rows.slice(0, 20).map(row => `- ${row.text}${row.done ? " (crossed off)" : ""}`).join("\n")}${left.length && left.length < rows.length ? `\n\n${left.length === 1 ? "One is" : `${left.length} are`} still open.` : ""}`, source: "list" };
  }
  if (ask.do === "finished") {
    const rows = (read(kept, "athena.lists.v1").items ?? []).filter(row => row.done >= span.from && row.done < span.to); if (!rows.length) return { reply: `Nothing on your lists was crossed off ${span.name.toLowerCase()}.`, source: "list" };
    return { reply: `${span.name} you crossed off ${rows.length === 1 ? "one thing" : `${rows.length} things`}:\n\n${rows.slice(0, 20).map(row => `- ${row.text}`).join("\n")}`, source: "list" };
  }
  if (ask.do === "clear") return { reply: "I can't delete chats by the day. Point at a chat under Recent chats and press the … beside its name: **Delete this chat** is at the end of the list. For all of them, say “delete all my chats”. What is on your lists, calendar and pages stays." };
  if (ask.do === "score") {
    const game = read(kept, "athena.scores.v1"), { players, marks } = game; if (!players?.length || !marks?.length) return null;
    // Of another game than the one that is kept she knows nothing.
    // "Who's winning" alone may be about tonight's match, so a game of last week stays out of it.
    if (players.length < 2 || ask.bare && (game.done || +now - (game.at ?? 0) > 3 * 864e5)) return null; const { total, all } = stands(game), you = player => player.me ? "You" : player.name;
    return { reply: `${total[0].sum === total[1].sum ? `${you(total[0])} and ${you(total[1])} are level` : `${you(total[0])} ${game.done ? "won" : total[0].me ? "lead" : "leads"}`} with ${total[0].sum}. ${all} Say “open the score keeper” to go on with it.`, source: "scores" };
  }
  if (ask.do === "since") {
    const plain = ask.noun.replace(/s$/, ""), hit = past.find(each => MAKES.test(each.ask) && holds(each.ask, plain) && holds(each.ask, ask.words)); if (!hit) return null;
    return { reply: `You asked for it ${/^(?:Today|Yesterday)$/.test(dayOf(hit.ts, now)) ? dayOf(hit.ts, now).toLowerCase() : dayOf(hit.ts, now)} at ${clock(hit.ts)}: “${short(hit.ask)}”.` };
  }
  if (ask.do === "game") { const score = read(kept, "athena.scores.v1"); return score.marks?.length && score.players?.length > 1 && !score.done ? { reply: `Here is your game, as you left it. ${stands(score).all}`, open: "nav-scores", source: "scores" } : read(kept, "athena.chess.v1").moves?.length ? { say: "open the chess game" } : null; }
  const recall = () => {
    const rule = SPOKEN.find(([, said]) => new RegExp(`^(?:${said})$`, "i").test(ask.noun)), plain = ask.noun.replace(/s$/, ""), hit = past.find(each => each.answer && (rule?.[2] ? rule[2](each) : !ask.noun && each.answer.length > 60 || ask.noun && holds(each.ask, plain)) && holds(`${each.ask} ${ask.words && ask.noun ? each.answer : ""}`, ask.words)); if (!hit) return null;
    const time = clock(hit.ts), whole = hit.answer.trim(), cut = whole.length > 2400 ? `${whole.slice(0, 2400).replace(/\n[^\n]*$/, "")}\n\n…` : whole;
    return { reply: `${dayOf(hit.ts, now)} at ${time} you asked: “${short(hit.ask)}”\n\n${cut}` };
  };
  if (ask.do === "recall") return recall() ?? (ask.sure && ask.when && past.length ? { reply: `I find no ${ask.noun} from ${ask.when} in the chats on this device.${gone}` } : null);
  const thing = THINGS.find(each => each.id === ask.thing), held = read(kept, thing.key); if (!thing.any(held)) return ask.sure ? recall() ?? { reply: `I have no ${ask.noun}${ask.words ? ` (${ask.words})` : ""} here. A finished one that you saved is in your Downloads.` } : null;
  const names = thing.names(held).filter(Boolean), match = ask.words ? names.find(name => holds(name, ask.words)) ?? "" : names.length === 1 ? names[0] : "";
  // "Open the map for the trip" is nothing of hers: only a name she has counts, unless it was said to be made here.
  if (!ask.sure && ask.words && !match) return null;
  if (thing.id === "chess") return { say: "open the chess game" }; if (thing.id === "invoice") return { say: match ? `show me the invoice for ${match}` : "open my last invoice" };
  const noun = ask.noun.replace(/^(?:cv)$/, "CV"), is = /(?:ss|[^s])$/.test(noun) ? "is" : "are", called = match || (!ask.words && names.at(-1)) || "";
  if (ask.words && names.length && !match) return { reply: `The ${noun} I have ${is} “${names.slice(-3).join("”, “")}”. I have opened ${names.length > 1 || is === "are" ? "them" : "it"}.`, open: thing.open, source: thing.id };
  return { reply: `Here ${is} your ${noun}${called ? `: “${called}”` : ""}, as you left ${is === "are" ? "them" : "it"}.${ask.print && thing.id === "poster" ? " Say “print it”, and the print window opens." : ""}`, open: thing.open, source: thing.id };
}
