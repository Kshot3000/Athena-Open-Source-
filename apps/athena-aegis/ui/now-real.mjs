/**
 * NOW-REAL-1: games, prices and headlines as they are really talked about.
 *
 * Nobody stops after "how's Apple doing". Next comes "what are 10 shares
 * worth", "which one did better", "tell me more about the first one". Her
 * model answered those from memory, without the figures on the screen. Here
 * they are read with what the last lookups brought back (`held`), and what no
 * source of Right now knows (who the quarterback is) becomes a web search.
 *
 * Pure module: it reads and words, the app looks up.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { priced, parseNowRequest, followTeam } from "./now-ask.mjs";
import { LEAGUE_WORDS, TEAM_IN_TEXT, leagueNamed, teamNamed } from "./teams.mjs";
import { comingGames, called, gameWords, headlineList, dayWords, zoned } from "./now-feeds.mjs";
import { amountWords, changeWords, gainWords, moveWords, spendWords } from "./game-words.mjs";
import { priceNext } from "./view-next.mjs";

const tidy = text => String(text ?? "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().replace(/[\s?.!]+$/, "")
  .replace(/^(?:(?:and|so|ok|okay|well|hey|hi|oh|cool|nice|wow|thanks|great|athena|please)[ ,]+)+(?=\S+ \S)/, "").replace(/^(?:(?:can|could|would|will) you (?:please )?)(?=\S)/, "").replace(/(?:[ ,]+(?:please|athena|for me|then))+$/, "")
  .replace(/\b(what|who|when|where|how|that|it)'?s(?= )/g, "$1 is").replace(/\bi'?ve\b/g, "i have").trim();
const make = source => kept(`^(?:${source})$`);
const N = "(\\$?\\d{1,9}(?:,\\d{3})*(?:\\.\\d{1,8})?(?: ?k)?|half an?|an?|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|a hundred|a thousand)";
const WORD = { "half a": .5, "half an": .5, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, "a hundred": 100, "a thousand": 1000 };
const count = text => WORD[text] ?? Number(text.replace(/[$, k]/g, "")) * (/k$/.test(text) ? 1000 : 1);
const DOLLARS = "(?: ?(?:dollars?|bucks|usd))?", NOW = "(?: (?:right now|now|today|currently|at the moment|these days))*";

// ---- a game she should remind of, or put on the calendar ----
const BEFORE = "(?:(an hour|half an hour|a day|\\d{1,3} (?:minutes?|mins?|hours?)|(?:one|two|three|ten|fifteen|twenty|thirty) (?:minutes?|hours?)) )?";
const REMIND = new RegExp(`^(?:remind me|alert me|notify me|tell me|let me know|give me a heads up|set a reminder|set an alarm)(?: to watch)? ${BEFORE}(before|when|about|of|for)? ?(?:it is time for )?(.+)$`);
const ALONE = new RegExp(`^(?:remind me|alert me) ${BEFORE}(?:before(?:hand)? )?$`);
const KEEP = /^(?:put|add|save|get) (.+?) (?:on|to|in|into) (?:my|the) calendar$/;
const MINUTES = { one: 1, two: 2, three: 3, ten: 10, fifteen: 15, twenty: 20, thirty: 30 };
function early(text) { if (!text) return 0; if (/^a day/.test(text)) return 1440; if (/^half/.test(text)) return 30; if (/^an/.test(text)) return 60; const [n, unit] = text.split(" "); return (MINUTES[n] ?? Number(n)) * (/^h/.test(unit) ? 60 : 1); }
/** The game of a team in these words, when they are about a game: {kind: "team"...} or null. */
function gameIn(text) {
  const hit = TEAM_IN_TEXT.exec(text), team = hit && teamNamed(hit[0].replace(/'s?$/, "")); if (!team) return null;
  const rest = `${text.slice(0, hit.index)}@${text.slice(hit.index + hit[0].length)}`;
  if (/\b(?:at|by) (?:noon|midnight|\d)|\b\d{1,2} ?[ap]m\b/.test(rest) || !/^(?:the |my |our )?(?:next )?(?:the )?@(?: next)?(?: (?:game|match|kick ?off|tip ?off|are playing|is playing|are on|play|plays|start|starts|game starts|game is on|are about to play|game is starting|game is about to start))(?: next| again| (?:on |this )?(?:sun|mon|tues|wednes|thurs|fri|satur)day| tonight| tomorrow| today| (?:this )?weekend)?$/.test(rest)) return null;
  const day = /\b(?:\w+day|tonight|tomorrow|today|weekend)$/.exec(rest)?.[0], asked = parseNowRequest(`when do the ${hit[0].replace(/'s?$/, "")} play${day ? ` ${/day$/.test(day) && day !== "today" ? "on " : day === "weekend" ? "this " : ""}${day}` : ""}`);
  return asked?.kind === "team" ? asked : null;
}

// ---- what only the web knows today ----
const ROLE = "(?:starting )?(?:quarterback|qb|head coach|coach|manager|owner|captain|goalie|goaltender|closer|kicker|running back|point guard|center|best player|star player|star|pitcher|starting pitcher|starters?|starting (?:lineup|five|pitcher)|lineup|roster|injury report|record signing)";
const THEIR = "(?:their|the @|@'s|@)";
const TEAM_LOOKS = [make(`(?:who|what|how)(?: is| are)? ${THEIR} ${ROLE}${NOW}`), make(`who (?:coaches|owns|manages|plays (?:quarterback|qb|goalie|point guard|center) for|pitches for|is (?:pitching|starting|hurt|injured|out)(?: for| on)?) ?(?:tonight |today )?(?:them|the @|@)?(?: (?:tonight|today))?`),
  make(`(?:are|is|did|will|have|has) (?:they|the @|@) (?:still )?(?:(?:going to|gonna|likely to|able to) )?(?:in|make|making|going to make|made|get into|out of|clinch(?:ed)?|going to|win|won) ?(?:it to )?(?:the |a )?(?:playoffs?|play-?offs?|post ?season|super ?bowl|world series|finals|stanley cup|division|championship|title|wild ?card)(?: (?:this|last) (?:year|season)| yet)?`),
  make(`(?:is|are) (?:anyone|anybody|any players?) (?:on |for )?(?:them |the @ |@ )?(?:hurt|injured|out)(?: tonight| today| for (?:them|the @|@))?`), make(`who (?:scored|scored the most|got the (?:touchdowns?|goals?|home runs?|winning \\w+)|played (?:well|best)|was the mvp|led (?:them|the @) in scoring)(?: for (?:them|the @)| in (?:it|that(?: game)?|the game)| last night)?`), make("(?:why|how) did (?:they|the @|@) (?:lose|win|blow it|play so (?:bad|badly|well))")];
/** A player's name: only with a game just before, else "is Emma playing tonight" would go out as a search. */
const PLAYER = /^(?:is|did|will) ([a-z][a-z.'-]+(?: [a-z][a-z.'-]+)?) (?:playing|play|hurt|injured|out|starting|score|pitching)(?: (?:tonight|today|in it|this week|last night))?$/;
const NO_PLAYER = /^(?:he|she|it|they|we|i|you|that|this|there|anyone|anybody|someone|who|my|our|the|his|her|their|your|mom|dad|mum|grandma|grandpa)\b/;

// ---- headlines ----
const NTH = { first: 0, "1st": 0, top: 0, one: 0, second: 1, "2nd": 1, two: 1, third: 2, "3rd": 2, three: 2, fourth: 3, "4th": 3, four: 3, fifth: 4, "5th": 4, five: 4, sixth: 5, "6th": 5, six: 5, last: -1 };
const WHICH = `(?:the |number |story |headline |#)*(${Object.keys(NTH).join("|")}|[1-6])(?: (?:one|story|headline|article|news))?`;
const TELL = "(?:tell me|read(?: me| out)?|open|show me|explain|what is|what about|i want to (?:hear|read|know)|give me|go into|look up|more on|expand on|details on|what happened (?:with|in))";
const PICK = [make(`${TELL}(?: (?:more|some more|the details?|all))?(?: (?:about|on|of))? ${WHICH}(?: about)?`), make(`(?:more|details|more details|more info)(?: (?:about|on))? ${WHICH}`), make(`(?:the )(first|second|third|fourth|fifth|sixth|last) (?:one|story|headline)`)];
const ABOUT = make(`(?:tell me (?:more|something|all)|more|read me more|what (?:is the story|happened)|give me more|details|what else do you know)(?: (?:about|on|with))? (?:the |that |this )?(.{3,60}?)(?: (?:one|story|headline|thing|news))?`);
const MORE = make("(?:(?:is there |are there |do you have |got |give me |show me |read me |tell me )?(?:any |some |the )?(?:other|more|next|rest of the)(?: (?:news|headlines|stories|ones|few))?|what else(?: is (?:going on|happening|new|in the news|there))?(?: (?:in the news|in the world|today))*|anything else(?: (?:going on|happening|in the news|today|new))*|keep going|go on|continue)");
const PLAIN = /^(?:that|this|it|them|those|these|news|one|other)$/, SMALL = new Set("the a an of in on at to for and or with about from that this story one news is are was after over by as".split(" "));
const OUT = 6;

const team = last => `${last.city ? `${last.city} ` : ""}${last.team}`, same = (a, b) => a.symbol === b.symbol;
const sportOf = last => ({ nfl: "NFL", nba: "NBA", mlb: "MLB", nhl: "NHL", wnba: "WNBA", ncaaf: "college football", ncaam: "college basketball" })[last.leagues?.length === 1 ? last.leagues[0] : ""] ?? "";

/**
 * What to do with a sentence about games, prices or news, or null.
 * @param held what the last lookups brought, newest first: {request, data, ago} with `ago` answers since then, or {ask} she put
 * @param told what the owner said about a team of their own, newest first
 * `names` are the words of a look-up the owner did not say, always out of the app's own list of teams: only those may go out
 * without asking. A headline is somebody else's text, so a search for it waits for a yes.
 * @returns {{reply, value?, stories?, ask?}|{now}|{markets}|{look, names?}|{say}|{game, act, before, held?}|null}
 */
export function nowReal(content, { held = [], told = () => [], now = Date.now() } = {}) {
  const text = tidy(content); if (!text || text.length > 140 || /[\n\r]/.test(String(content).trim())) return null;
  const last = held[0], near = last && last.ago <= 1 ? last : null, request = near?.request;
  // She asked which team is theirs.
  if (near?.ago === 0 && near.ask) { const named = teamNamed(text.replace(/^(?:it is |my team is |i like |i'm a |the )+/, "").replace(/ fan$/, "")); return named ? { now: parseNowRequest(near.ask.replace("@", named.team)) } : null; }

  // "I bought 10 shares at 200" goes back to the price, over the headlines that came between.
  const priceOnes = /\b(?:shares?|stocks?|coins?|bought|paid|better|best|worse|worst|compare)\b/.test(text) ? held.find(one => one.ago <= 2 && quoteIn(one)) : near;
  return aboutGame(text, held, near, now) ?? (priceOnes?.request && quoteIn(priceOnes) ? aboutPrice(text, held, priceOnes, now) : null) ?? ((near?.data?.kind === "news" || near?.stories) && (!near.ago || /\b(?:stor(?:y|ies)|headlines?|article|news)\b/.test(text)) ? aboutNews(text, near) : null)
    ?? fresh(text, held, told);
}
/** The question before, when something else was said in between: asked last, after every other reader, since "what time is it" is the clock. */
export function nowAgain(content, held = []) {
  const near = held.find(one => one.ago <= 2 && (one.request?.kind === "team" || one.request && quoteIn(one)));
  return !near ? null : near.request.kind === "team" ? followTeam(content, near.request) : priceNext(content, near.request)?.now ?? null;
}
const turned = found => !found ? null : found.kind ? { now: found } : found;
const quoteIn = near => near?.data?.kind === "price" && near.data.items[0]?.price > 0 ? near.data.items[0] : null;

function aboutGame(text, held, near, now) {
  const last = near?.request?.kind === "team" ? near : null, want = last?.request, games = last?.data?.items ?? [];
  const wish = REMIND.exec(text), keep = !wish && KEEP.exec(text), THAT = /^(?:it|that|this|the game|that game|this game|it starts|it is on|they play|the game starts|they are on|it is about to start|then)$/;
  if (wish && !/^(?:tell me|let me know)/.test(text) || wish && wish[2] === "when" || wish?.[1]) {
    const before = early(wish[1]), game = gameIn(wish[3]); if (game) return { game, act: "remind", before };
    if (want && THAT.test(wish[3])) return { game: { ...want, about: "next", ahead: "next" }, act: "remind", before, held: games };
  }
  const bare = want && ALONE.exec(`${text} `); if (bare) return { game: { ...want, about: "next", ahead: "next" }, act: "remind", before: early(bare[1]), held: games };
  if (keep) { const game = gameIn(keep[1]); if (game) return { game, act: "calendar", before: 0 }; if (want && THAT.test(keep[1])) return { game: { ...want, about: "next", ahead: "next" }, act: "calendar", before: 0, held: games }; }

  const hit = TEAM_IN_TEXT.exec(text), named = hit && teamNamed(hit[0].replace(/'s?$/, "")), marked = named ? `${text.slice(0, hit.index)}@${text.slice(hit.index + hit[0].length)}`.replace(/(^| )(?!the )@/, "$1@") : text;
  const who = named ?? want;
  if (who && (named || /\b(?:they|their|them|who scored|who got|who was|it|that|the game)\b|^who is /.test(text)) && TEAM_LOOKS.some(form => form.test(marked))) {
    // Who is likely to win is what the odds page is for.
    if (/^(?:will|are|is) .*\bwin\b/.test(text)) return named ? null : { say: text.replace(/\bthey\b/, `the ${team(who)}`).replace(/^(?:are|is) (.+?) (?:going to|gonna) win/, "will $1 win") };
    const name = `${team(who)}${sportOf(who) ? ` ${sportOf(who)}` : ""}`, old = named ? text : text.replace(/\btheir\b/, name).replace(/\b(?:they|them)\b/, `the ${name}`);
    return { look: old === text && !named ? `${text} ${name} game` : old, names: named ? "" : `is the ${name} game` };
  }
  if (!last) return null;
  const player = PLAYER.exec(text); if (player && !NO_PLAYER.test(player[1]) && !teamNamed(player[1])) return { look: `${text} ${team(want)}`, names: team(want) };
  if (/^(?:by how (?:much|many(?: points)?)|how much did they (?:win|lose) by|how (?:bad|close) was it|was it (?:a )?close(?: game)?)$/.test(text)) {
    const game = games.filter(g => g.done).sort((a, b) => b.time - a.time)[0], [a, b] = game?.sides ?? []; if (!game || a.score === null || b.score === null) return null;
    const [up, down] = a.score >= b.score ? [a, b] : [b, a], by = up.score - down.score, unit = ["epl", "laliga", "ucl", "mls", "nhl"].includes(game.league) ? "goal" : game.league === "mlb" ? "run" : "point";
    return { reply: by ? `By ${by} ${unit}${by === 1 ? "" : "s"}: ${called(up, game)} beat ${called(down, game)} ${up.score}–${down.score}.` : `It was a draw, ${up.score}–${down.score}.` };
  }
  const coming = comingGames(games, now);
  if (/^(?:is (?:that|it)|what time is (?:that|it)|what is that)(?: in)? (?:(?:my|our|local|(?:eastern|central|mountain|pacific)(?: standard)?) time(?: zone)?|eastern|central|mountain|pacific|est|pst|cst|mst|et|pt|ct)$|^(?:is that|in) my time(?: zone)?$/.test(text)) {
    const [next] = coming; if (!next) return null; const short = /\b([epcm])s?t$/.exec(text)?.[1], zone = /\b(eastern|central|mountain|pacific)\b/.exec(text)?.[1] ?? { e: "eastern", p: "pacific", c: "central", m: "mountain" }[short];
    if (!zone) return { reply: next.tbd ? "No time is set for it yet." : `That is your own time already: ${dayWords(next.time, now)} at ${clock(next.time)}.` };
    return { reply: `${capital(zone)} time it's ${clock(next.time, { eastern: "America/New_York", central: "America/Chicago", mountain: "America/Denver", pacific: "America/Los_Angeles" }[zone])}. On this device's clock it's ${clock(next.time)}.` };
  }
  const where = /^(?:when|what day) (?:is|are|do|will)(?: the| their| they)? ?(?:play )?(?:next )?(?:(home|away|road)(?: games?| next)?|(?:at|play at) home)(?: next)?$/.exec(text.replace(/\bplay (?:next )?at home\b/, "home"));
  if (where) {
    const home = !where[1] || where[1] === "home", next = coming.find(g => g.sides.some(s => s.home === home && (s.team === g.mine || s.name === want.team)));
    return { reply: next ? `Their next ${home ? "home" : "away"} game: ${gameWords(next, now).replace(/^The /, "the ")}` : coming.length > 1 ? `None of the next ${coming.length} ${want.team} games I have here is ${home ? "at home" : "away"}.` : coming.length ? `The only coming game I have here is ${home ? "away" : "at home"}: ${gameWords(coming[0], now).replace(/^The /, "the ")}` : `I found no coming ${want.team} game.` };
  }
  return null;
}
const clock = (ms, timeZone) => zoned(ms, { hour: "numeric", minute: "2-digit", ...(timeZone && { timeZone }) }), capital = text => text.charAt(0).toUpperCase() + text.slice(1);

const THOSE = "(?:shares?|stocks?|coins?|of (?:them|those|these|it)|(?:of )?(?:them|those|these))";
function aboutPrice(text, held, near, now) {
  const q = quoteIn(near), index = /[=^]/.test(q.symbol ?? "") && q.type === "INDEX", value = near.value ?? q.price;
  const two = held.map(quoteIn).filter((item, i, all) => item && all.findIndex(other => other && same(other, item)) === i).slice(0, 2);
  if (two.length === 2 && /^(?:which|what|who)(?: ones?| of (?:them|those|the two|these))?(?: stock)? (?:is |has |has been |did |was |went |are )?(?:doing |done |going |up )?(?:better|best|worse|worst|more|the most|higher|up more|down more)(?: today| now| right now| off)*$|^(?:compare (?:them|those|the two|these|both)|how do they compare)$/.test(text)) {
    const [b, a] = two; if (a.change === null || b.change === null) return null;
    const worse = /\b(?:worse|worst|down)\b/.test(text), pick = (a.change > b.change) !== worse ? a : b, other = pick === a ? b : a;
    return { reply: Math.abs(a.change - b.change) < .005 ? `Both did the same: ${changeWords(a)}.` : `${pick.name} did ${worse ? "worse" : "better"}: ${changeWords(pick)}. ${other.name} is ${changeWords(other)}.${a.kind !== b.kind ? " A coin's change is over the last 24 hours, a stock's since the close before." : ""}` };
  }
  if (/^(?:is (?:it|that)|did (?:it|that)|has (?:it|that)|are they)?(?: gone| go| going| went| been going)? ?(?:up or down|down or up|up|down)(?: (?:today|now|right now))*$/.test(text) && /\b(?:up or down|down or up)\b|^(?:is|did|has|are)\b/.test(text)) return { reply: moveWords(q, /or/.test(text) ? "which" : /\bup\b/.test(text) ? "up" : "down", now) };
  if (/^(?:what was it|how much was it|where was it|what did it (?:close|end) at)(?: at| worth)? yesterday$/.test(text) && q.before && q.kind !== "coin") return { reply: `The close before was ${amountOf(q, q.before)}. Now it's ${amountOf(q, q.price)}.` };
  const why = /^(?:why (?:is|did|has|was)|how come) (?:it|that|they)(?: is)? (?:so |going |gone |go |been )?(?:up|down|drop(?:ping|ped)?|fall(?:ing|en)?|crash(?:ing|ed)?|ris(?:e|ing)|jump(?:ing|ed)?|low|high)(?: so much| like that| today| now)*$/.exec(text);
  // Nobody knows for sure, and the headlines of the day say what is said to be behind it.
  if (why) return { now: { kind: "search", query: q.kind === "coin" || index ? q.name : `${q.name} stock` } };
  if (/^(?:any|what is the|is there (?:any)?) ?news (?:on|about) (?:it|them|that)$|^what is the (?:latest|news)$|^any news$/.test(text)) return { now: { kind: "search", query: q.name } };
  if (/^what is (?:the |its )?(?:highest|most|all time high|record high|record)(?: (?:it is|it has|that it has|it's|its|price))*(?: ever)?(?: been| was| hit| reached| gone)?(?: ever)?$|^(?:has|did) it ever (?:been|be|go) (?:higher|this high)/.test(text)) { const found = priceNext("how has it done all time", near.request); return found?.markets ? { markets: { ...found.markets, high: true } } : null; }
  const then = /^(?:what|how much|where|how) (?:was|is|has|did) (?:it|that)(?: been| do| done| at| worth| doing)? ((?:over |in |for |during )?(?:the |a )?(?:last |past |this )?(?:\w+ )?(?:week|month|year|months|years)(?: ago)?|this year)$/.exec(text);
  if (then && (/\b(?:last|past|over|in|for|during|ago)\b/.test(then[1]) || /^(?:how|where|what) (?:was|has|did)\b/.test(text))) { const found = priceNext(`how was it ${then[1].replace(/ ago$/, "").replace(/^(?:a|one) /, "last ")}`, near.request); return found && turned(found); }
  const into = /^(?:convert|change|turn|put) (?:it|that|this) (?:in)?to (?:the )?([a-z ]{3,30})$|^(?:what|how much) is (?:it|that|this)(?: worth)? in (?:the )?([a-z ]{3,30})$|^in ((?:[a-z]+ )?(?:euros?|pounds?|yen|pesos?|francs?|rupees?|yuan|kroner|kronor|won|dollars?|reais|zloty))$/.exec(text);
  if (into && q.currency === "USD") { const asked = parseNowRequest(`how much is ${Math.round(value * 100) / 100} dollars in ${into[1] ?? into[2] ?? into[3]}`); return asked?.kind === "fx" ? { now: asked } : null; }
  if (index) return null;
  const spend = make(`(?:if i (?:put|invest|invested|spend|spent|threw)(?: in)? ${N}${DOLLARS}(?: (?:in|into|on|in it|into it|on it|in that))*[ ,]+(?:how (?:much|many)(?: shares| coins| of (?:it|that))?|what) (?:would|will|do|can|could) (?:i|that) (?:get|have|own|buy|be))|(?:how (?:much|many)(?: shares| coins| of it)?|what) (?:can|could|would|will|do|does) (?:i |you )?(?:get|buy|have)?(?: with| for)? ?${N}${DOLLARS}(?: (?:get|buy|get me|buy me))?`).exec(text);
  const coins = spend && (spend[1] ?? spend[2]); if (coins && (/^\$|k$/.test(coins) || /\b(?:dollars?|bucks|usd)\b/.test(text) || spend[1] || /\b(?:for|with)\b/.test(text))) { const sum = count(coins); return sum > 0 ? { reply: spendWords(q, sum) } : null; }
  const paid = bought(text); if (paid) return paid.paid ? { reply: gainWords(q, paid.many || near.many || 0, paid.paid) } : null;
  const many = make(`(?:(?:what|how much)(?: (?:is|are|would|will|do|does|about))? |i (?:have|own|got|want) |and |what if i (?:have|had|own|owned|bought|buy) |for )?${N}(?: ${THOSE})?(?: (?:cost|worth|be|be worth|come to|run|run me|cost me|go for))?(?:[ ,]+(?:what|how much) (?:is|are|would) (?:that|it|they|those|my \\w+)(?: (?:be|be worth|worth|cost))*)?`).exec(text);
  if (many && !/^\$/.test(many[1]) && (!near.ago || /\b(?:shares?|stocks?|coins?|of them|of those)\b/.test(text)) && (/\b(?:shares?|stocks?|coins?|cost|worth|them|those)\b/.test(text) || /^(?:and|for|what about|how much)\b/.test(text) && /\d/.test(many[1]))) { const n = count(many[1]); return n > 0 ? { reply: amountWords(q, n), value: q.price * n, many: n } : null; }
  return null;
}
const amountOf = (q, price) => `$${price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: price < 1 ? 6 : 2 })}`.replace("$", q.currency === "USD" ? "$" : `${q.currency} `);
/** "I bought 10 shares at 200, how much have I made". */
function bought(text) {
  const hit = kept(`^(?:if )?i (?:bought|got|paid|purchased|got in|have|own)(?: (?:it|them|in|mine))?(?: ${N}(?: (?:of )?(?:shares?|stocks?|coins?|them|those|it))?(?: of (.{2,30}?))?| ([a-z& ]{2,25}?)(?: stock| shares)?)?(?: (?:at|for|when (?:it|they) (?:was|were)(?: at)?)|(?<=^(?:if )?i paid)) ${N}${DOLLARS}(?: (?:each|a share|a piece|apiece|a coin|per share))?(?: (?:last|a) (?:week|month|year)(?: ago)?)?[ ,]+(?:and )?(?:(?:how|what) .*\\b(?:made|make|up|down|lost|lose|profit|gain|worth|doing)\\b.*|(?:am|are) (?:i|we) (?:up|down|making money|losing money|ahead).*|(?:did|have) i (?:make|made|lose|lost) .*)$`).exec(text);
  if (!hit) return null;
  const many = hit[1] ? count(hit[1]) : 0, paid = count(hit[4]); return { many, paid: paid > 0 ? paid : 0, name: hit[2] ?? hit[3] ?? "" };
}

function aboutNews(text, near) {
  const stories = near.stories ?? near.data.items, shown = stories.slice(0, OUT); if (!shown.length) return null;
  for (const form of PICK) { const hit = form.exec(text); if (!hit) continue; if (/^what is \d$/.test(text)) return null; const i = NTH[hit[1]] ?? Number(hit[1]) - 1, story = i < 0 ? shown.at(-1) : shown[i]; return story ? { look: story.title } : { reply: `There are only ${shown.length} here.`, stories }; }
  if (MORE.test(text)) { const rest = stories.slice(OUT); return rest.length ? { reply: `More from the same list:\n\n${headlineList(rest)}`, stories: rest } : { reply: "Those were all the headlines I got. Name a subject, and I'll look for news about it.", stories }; }
  const about = ABOUT.exec(text); if (!about) return null;
  if (PLAIN.test(about[1])) return { look: shown[0].title };
  const words = about[1].split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2 && !SMALL.has(word)), score = story => words.filter(word => story.title.toLowerCase().includes(word.replace(/s$/, ""))).length;
  const best = [...shown].sort((a, b) => score(b) - score(a))[0]; return words.length && score(best) * 2 >= words.length ? { look: best.title } : null;
}

const OWN_GAME = /\b(?:my|our|his|her|son'?s?|daughter'?s?|kids?'?s?|board|video|card|chess|school)\b/;
const MY_TEAM = /^(?:(did|how did|when do|when does|who do|who does|are|is|what time do|what time does|what channel are|what channel is) )?my (?:favorite |favourite )?team (win|won|lose|do|play|playing|play next|on|winning|doing|playing (?:today|tonight))(?: (?:last night|yesterday|today|tonight|next|this week|last week|on))*$/;
function fresh(text, held, told) {
  const mine = MY_TEAM.exec(text);
  if (mine) {
    const ask = text.replace(/my (?:favorite |favourite )?team/, "the @").replace(/^(when|what time|who) does/, "$1 do").replace(/^(what channel) is/, "$1 are").replace(/^is\b/, "are");
    const fact = told().find(line => /\b(?:teams?|fan|root(?:ing)? for)\b/i.test(line) && TEAM_IN_TEXT.test(line)), known = fact && teamNamed(TEAM_IN_TEXT.exec(fact)[0].replace(/'s?$/, ""));
    return known ? { now: parseNowRequest(ask.replace("@", known.team)) } : { reply: "Which team is yours? Say its name and I'll look it up.", ask };
  }
  if (/^(?:how (?:is|are|did|was)|check|show me|what (?:is|are)) (?:all )?my (?:stocks?|shares|portfolio|investments|watch ?list)(?: (?:doing|do|looking|at|worth|up|down))*(?: today| now| right now| this week)*$|^are my stocks (?:up|down|up or down)(?: today)?$/.test(text)) return { markets: { kind: "list", list: "mine", told: true } };
  const next = kept(`^when (?:is|are) the next (${LEAGUE_WORDS}) (?:games?|match(?:es)?)$`).exec(text); if (next && leagueNamed(next[1])) return { now: { kind: "topic", topic: "sports", league: leagueNamed(next[1]) } };
  if (!OWN_GAME.test(text) && !held.some(one => one.request?.kind === "team")) {
    if (/^who (?:won|is winning)(?: in)? (?:the |that |tonight's |last night's )(?:big )?(?:game|match)(?: (?:last night|yesterday|tonight|today))*$|^(?:what (?:is|was) )?(?:the )?(?:final )?score (?:of|in|for|from) (?:the|last night's|tonight's) (?:big )?(?:game|match)(?: (?:last night|yesterday|tonight|today|right now))*$|^(?:what|which) (?:channel|time) (?:is|does) (?:the |tonight's )(?:big )?(?:game|match)(?: (?:on|start|come on|begin|at))*(?: (?:tonight|today))+$/.test(text))
      return { now: { kind: "topic", topic: "sports", ...(/\b(?:last night|yesterday)\b/.test(text) ? { day: "yesterday", past: true } : /\b(?:tonight|today)\b/.test(text) ? { day: "today" } : {}) } };
  }
  if (/^(?:(?:is there |what is the |any |give me |show me |the )*(?:local|nearby) (?:news|headlines)|(?:any |what is the )?news (?:near|around) (?:me|here|us)|what is (?:going on|happening) (?:near|around) (?:me|here|us)|what is (?:going on|happening) in (?:my|our) (?:area|town|city)|news (?:in|from) (?:my|our) (?:area|town|city))(?: today| tonight| right now)?$/.test(text)) return { now: { kind: "search", query: "", local: true } };
  if (/^(?:(?:did )?anything (?:big|important|major|interesting|crazy|new)(?: (?:happen(?:ed|ing)?|going on|in the news))?(?: in the (?:world|news))?|what(?: is| was)? (?:the )?big(?:gest)? (?:news|story|stories)|(?:what )?(?:happened in the (?:news|world)|is happening in the news)|what did i miss in the (?:news|world)|(?:give|read|tell) me the (?:news|headlines))(?: (?:today|yesterday|tonight|this morning|this week|lately|right now|now))*$/.test(text) && / |news/.test(text) && !/^anything new$/.test(text)) return { now: { kind: "topic", topic: "top" } };
  const town = /^what (?:happened|went on) in ([a-z][a-z .'-]{2,30}?) (?:today|last night|yesterday|tonight|this morning|this week|right now)$/.exec(text);
  if (town && !/^(?:the|my|our|his|her|this|that|there|here|class|school|church|work|court|history|science|math|english|town|bed)\b/.test(town[1])) return { now: { kind: "search", query: town[1].replace(/(^|[ -])([a-z])/g, (_, gap, letter) => gap + letter.toUpperCase()) } };
  // Prices that hold a number of their own.
  const has = make(`(?:if )?i (?:have|own|got|bought) ${N} (?:(shares?|stocks?)(?: of| in)? )?(.{2,30}?)(?: (shares?|stocks?|coins?))?[ ,]+(?:so )?(?:(?:what|how much)(?: (?:is|are|would))? (?:it|that|they|those|them|these|my \\w+)(?: (?:is|are|be))?(?: worth)?|what (?:is|are) (?:it|that|they|those) worth)${NOW}`).exec(text);
  if (has) { const found = priced(has[3], has[2] || /share|stock/.test(has[4] ?? "") ? "stock" : "price"), amount = count(has[1]); if (found && amount > 0 && !/[=^]/.test(found.symbol ?? "")) return { now: { ...found, amount } }; }
  const paid = bought(text); if (paid?.paid && paid.name) { const found = priced(paid.name, /\bshares?|stock\b/.test(text) ? "stock" : "price") ?? priced(paid.name, "company"); if (found) return { now: { ...found, paid: paid.paid, many: paid.many } }; }
  const buys = [[`how (?:much|many) (.{2,30}?)(?: (stocks?|shares?|coins?))? (?:can|could|would|will|do) (?:i|you) (?:get|buy|have) (?:for|with) ${N}${DOLLARS}`, 1, 3, 2], [`how many (shares?|stocks?) (?:of |in )?(.{2,30}?) (?:can|could|would|will|do) (?:i|you) (?:get|buy|have) (?:for|with) ${N}${DOLLARS}`, 2, 3, 1],
    [`if i (?:put|invest|invested|spend|spent) ${N}${DOLLARS} (?:in|into|on|in to) (.{2,30}?)(?: (stocks?|shares?))?[ ,]+(?:how (?:much|many)(?: of it| shares| coins)?|what) (?:would|will|do|can|could) i (?:get|have|own|buy)`, 2, 1, 3], [`how much (.{2,30}?)(?: (stock))? (?:is|does|will|would) ${N}${DOLLARS}(?: (?:buy|get)(?: me)?)?`, 1, 3, 2]].map(([source, ...at]) => [make(source), ...at]);
  for (const [form, name, sum, kind] of buys) { const hit = form.exec(text); if (!hit || /^(?:shares?|stocks?) of /.test(hit[name])) continue; const found = priced(hit[name], hit[kind] && !/^coin/.test(hit[kind]) ? "stock" : "price"), spend = count(hit[sum]); if (found && spend > 0 && !/[=^]/.test(found.symbol ?? "")) return { now: { ...found, spend } }; }
  const other = /^(?:what|how) about (.{2,30}?) (stocks?|shares?)$/.exec(text); if (other) { const found = priced(other[1], "stock"); if (found) return { now: found }; }
  const close = /^(?:what|where) (?:was|is|were) (?:the )?(.{2,30}?)(?: (stock|shares?))? (?:at |when )?(?:at )?(?:the )?(?:market )?close(?: (?:today|yesterday))?$/.exec(text); if (close) { const say = `what did ${close[1]}${close[2] ? ` ${close[2]}` : ""} close at`; if (parseNowRequest(say)) return { say }; }
  if (/^how many games (?:back|behind|out(?: of first)?) (?:are|is) /.test(text) && TEAM_IN_TEXT.test(text)) return { say: `what place are the ${TEAM_IN_TEXT.exec(text)[0]} in` };
  return null;
}

/** The game these words are about, as the sentence her reminders or her calendar read, or what to say instead. */
export function gameOrder({ game: want, act, before }, games, now = Date.now()) {
  const coming = comingGames(games.filter(g => !want.day || g.asked || !games.some(other => other.asked)), now), [game] = coming.filter(g => g.time > now);
  if (!game) return { reply: `I found no coming ${want.team} game, so there is nothing to ${act === "remind" ? "remind you of" : "put on your calendar"} yet.` };
  const day = ms => zoned(ms, { month: "long", day: "numeric" });
  if (game.tbd) return { reply: `Their next game is on ${day(game.time)}, but no time is set for it yet. Ask me again closer to the day.` };
  const mine = game.sides.find(s => s.team === game.mine || s.name === want.team) ?? game.sides[0], other = game.sides.find(s => s !== mine), at = game.time - before * 60_000, title = `${mine.name} vs ${other.name} game`;
  if (at <= now) return { reply: `That moment has passed: the game is ${dayWords(game.time, now)} at ${clock(game.time)}.` };
  const hour = ms => clock(ms).toLowerCase().replace(/\u202f/g, " "), long = ["epl", "laliga", "ucl", "mls"].includes(game.league) ? 2 : 3, end = at + long * 3_600_000;
  return { say: act === "remind" ? `remind me about the ${title} on ${day(at)} at ${hour(at)}` : `put ${title} on my calendar on ${day(at)} ${day(end) === day(at) ? `from ${hour(at)} to ${hour(end)}` : `at ${hour(at)}`}` };
}
