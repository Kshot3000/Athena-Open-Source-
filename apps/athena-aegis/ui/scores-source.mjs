/**
 * SCORES-1: what is said over a game. "Keep score for Anna, Ben and me",
 * "Anna gets 12", "take 5 from Ben", "who's winning?". The rest of what is said
 * over a game is read in scores-talk.mjs. Points and questions count only while a game of today is on the table and only for the names in
 * it; everything else goes on as before.
 */
import { RegExp } from "./kept-pattern.mjs";
import { MOST, isYou } from "./scores-game.mjs";
import { NOT_NAME, heardNames, moreSaid, readEntries, readNames, strangerIn, withoutGoal } from "./scores-talk.mjs";
import { numberOf } from "./track-words.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena|now|then))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will|shall) (?:you|we|i) (?:please )?(?:help (?:me|us) (?:to )?)?|(?:i|we)(?:'d like| would like| want| wanna| need)(?: you)?(?: to)? |help (?:me|us) (?:to )?|let's |let us |let me |please )+/i;
const LOW = /[,;.]? *(?:(?:and|but|where) )?(?:the )?(?:low(?:est)?|fewest|least)(?: (?:score|points?|number|total))? (?:wins|is best|is better)$/i, HIGH = /[,;.]? *(?:(?:and|but|where) )?(?:the )?(?:high(?:est)?|most)(?: (?:score|points?|number|total))? (?:wins|is best|is better)$/i;
const KEEPER = "(?:score[- ]?(?:sheet|keeper|board|pad|counter|tracker)|point counter|points? tracker)";
const KEEP = new RegExp(`^(?:(?:keep|count|track|write down|keep track of|take care of)(?: me| us)? (?:the |our |a |my )?(?:scores?|points)|(?:(?:open|show|start|make|create|set up|use|give|get|bring up|pull up)(?: me| us)? )?(?:the |our |a |my |your )?(?:new )?${KEEPER}|(?:start|open|begin|make|set up) (?:a |the )?(?:new )?score(?= (?:for|with|between) )|start (?:keeping|counting) (?:the )?(?:scores?|points)|be (?:the|our|my) score ?keeper)(?:(?:[:,]? (for|between|with|in|of|while|when|as)|[:,]) (.+))?$`, "i");
export const GAMES = "hearts|uno|(?:gin )?rummy|rummikub|spades|yahtzee|scrabble|bridge|canasta|euchre|darts|corn ?hole|skip[- ]?bo|phase (?:10|ten)|(?:mini )?golf|bowling|farkle|cribbage|pinochle|domino(?:e?s)?|cards|horseshoes|pool|ping[- ]?pong|table tennis|bocce|trivia";
const AT_TABLE = new RegExp(`^(?:start |begin |set up |new |play |open )(?:a |the )?(?:new )?(?:game|round|match|hand) of (?:${GAMES}) (?:with|for|between) (.+)$`, "i");
const TONGUES = /^(?:(?:lleva|llevar|apunta|anota|cuenta) (?:el marcador|la puntuación|los puntos)|(?:abre |abrir )?(?:el )?marcador|(?:compte|compter|note|noter|marque) les (?:points|scores)|(?:ouvre )?(?:la )?feuille de score|(?:zähl|zähle|schreib|schreibe|notier|notiere) (?:die |unsere )?punkte(?: auf| mit)?|(?:öffne )?(?:den )?punktezähler|(?:segna|tieni|conta) (?:i punti|il punteggio)|(?:apri )?(?:il )?segnapunti|(?:marque|marca|anote|anota|conte) (?:os pontos|o placar|a pontuação)|(?:abra |abre )?(?:o )?placar)$/i;
const HOW_MANY = /^(?:the )?(?:(\w+) (?:players|people|teams|persons|kids|of us)|(?:the )?(\w+) of us)$/i;

const SPELLED = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "We're playing Uno, keep score" and "Anna and Ben are playing, keep score": what stands before the ask. */
const BEFORE = /^(.{3,80}?)(?:,|;|\.|:)? (?:so |and )?(?:(?:can|could|will|would) you )?(?:please )?(?=(?:keep|count|track) (?:the |our )?(?:score|scores|points)\b)/i;
const PLAYING = /^(?:(?:we|i)(?:'re| are|'m| am| want to| will|'ll)? (?:play|playing|about to play|going to play|gonna play|starting)\b.*|(?:let's )?play\b.*|(.+) (?:are|is|will be) (?:playing|about to play|going to play)\b.*)$/i;
const NAMELIKE = /^(?:\p{Lu}|(?:me|my|i|mom|mum|dad|grandma|grandpa)\b)/iu, NOT_WHO = /^(?:yes|no|ok|okay|thanks|he|she|they|you|who|what|when|where|how|why|stop|undo|close|open|add|show|set|make|play|start|end|good|bad|fine|nice)\b/i;
/** Who plays, from what follows "keep score": "Anna, Ben and me", or "Uno with Ben", which is the two of us. */
function whoPlays(given, link) {
  // "Me and Jess, rummy": the game is no player.
  const rest = given.replace(new RegExp(`,? (?:at |in |playing |play |for |a game of )?(?:${GAMES})$`, "i"), "") || given, names = readNames(rest); if (names) return names;
  const inside = /^(?:.* )?(?:with|between|for) (.+)$/i.exec(/^with$/i.test(link) ? `with ${rest}` : rest)?.[1], more = inside && readNames(inside, 1); if (!more || more.some(name => name.split(" ").length > 2 || /^(?:my|the|friends|family|kids)\b/i.test(name))) return null;
  return more.length > 1 ? more : /^me$/i.test(more[0]) ? null : ["me", more[0]];
}

/** @param scores from createScores(), or null where no game is known  @param here.lately her last answer was about the score, or its page is open */
export function parseScoreRequest(content, scores = null, { lately = false, asked = false, young = false, offer = null } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 260 || /\n/.test(raw)) return null;
  let text = raw.replace(/[‘’]/g, "'").replace(/[−–]/g, "-").replace(/\s+/g, " ").replace(START, "").replace(END, ""), low = false, rule = false, to = 0;
  if (scores?.fresh && scores.players.length) text = heardNames(text, scores.players);
  // GAMES-REAL-1: "John won that round with 45 points" is John gets 45.
  // "Ben got 5 and another 5" is ten.
  text = text.replace(/ (got|gets|scored|scores|has) (\d{1,4}) (?:and|plus|then) (?:another|then another|then) (\d{1,4})(?: more)?$/i, (_, verb, one, two) => ` ${verb} ${Number(one) + Number(two)}`);
  text = text.replace(/ (?:won|wins|took|takes) (?:that|this|the)(?: last)? (?:round|hand|one|trick|set) with (?=\S)/i, " got ");
  const whole = text.replace(WISH, "");
  if (offer && /^(?:yes|yeah|yep|yup|sure|ok(?:ay)?|please do|s[ií]|oui|ja|s[iì]|sim|do it|do that|go ahead|add (?:them|him|her|me))(?: (?:please|do|do that|add (?:them|him|her|me)))?$/i.test(whole || raw.replace(/[.!]+$/, ""))) return { do: "join", names: [offer.name], points: offer.points };
  // "To 100, lowest score wins" and "lowest score wins, first to 100".
  for (let turn = 0; turn < 2; turn++) { if (!rule) { const lowest = LOW.test(text); if (lowest || HIGH.test(text)) { rule = true; low = lowest; text = text.replace(LOW, "").replace(HIGH, "").trim(); } } if (!to) ({ text, to } = withoutGoal(text)); }
  const plain = text.replace(WISH, ""), goal = to ? { to } : {};
  // "Start a game of hearts with Ann and Bob": she doesn't play it, she keeps its score.
  const table = AT_TABLE.exec(plain), sit = table && whoPlays(table[1], "with"); if (sit) return { do: "begin", names: sit, rule, low, ...goal };
  if (TONGUES.test(plain)) return { do: "open", rule, low, ...goal };
  const first = BEFORE.exec(plain), playing = first && PLAYING.exec(first[1]), ask = playing ? plain.slice(first[0].length) : plain, named = playing?.[1] && readNames(playing[1]);
  const kept = KEEP.exec(ask.replace(/ for (?:me|us)$/i, "").replace(/(?<!(?:for|between|with|of)) (?=(?:us|we) (?:and|&|vs\.?|versus|against) (?:them|they)$)/i, " for "));
  // "Keep score for Scrabble" begins something, "show the score sheet" does not.
  const anew = /^(?:keep|count|track|write|start|begin|set up|make|create)\b/i.test(ask) ? { anew: true } : {}, free = asked || !scores?.fresh || !scores.players.length;
  if (kept && !(first && !playing)) {
    const [, link = "", rest = named ? playing[1] : ""] = kept; if (!rest) return { do: "open", rule, low, ...goal, ...anew };
    const many = HOW_MANY.exec(rest), count = many ? numberOf(many[1] ?? many[2]) : 0; if (count > 1 && count <= 10) return { do: "begin", names: [], count, rule, low, ...goal };
    const names = whoPlays(rest, link); if (names) return { do: "begin", names, rule, low, ...goal };
    // "Keep score of the Lakers game" is about the news; "for our game of Uno" is this table.
    return /^of$/i.test(link) || !NOT_NAME.test(rest) || rest.split(" ").length > 6 ? null : { do: "open", rule, low, ...goal, ...anew };
  }
  // SCORES-WHO-1: "Tom, Anna and Mia", right after she asked who is playing.
  // "Jess got 20, I got 35" says who plays, and how it stands.
  if (lately && free) { const told = plain.split(/, (?:and )?| and /i).map(part => /^(\p{L}[\p{L}'-]{0,20}) (?:(?:got|has|had|have|scored|gets?) )?(\d{1,4})(?: points?)?$/iu.exec(part)); if (told.length > 1 && told.length <= 10 && told.every(one => one && NAMELIKE.test(one[1]) && !NOT_WHO.test(one[1]))) return { do: "begin", young: true, names: told.map(one => one[1]), entries: told.map((one, who) => [who, Number(one[2])]).filter(([, points]) => points), rule, low, ...goal }; if (asked && told.length === 1 && told[0] && NAMELIKE.test(told[0][1]) && !NOT_WHO.test(told[0][1]) && !scores.players.some(({ name }) => name.toLowerCase() === told[0][1].toLowerCase())) return { do: "begin", young: true, names: [told[0][1]], entries: [[0, Number(told[0][2])]], rule, low, ...goal }; if (told.some(Boolean) && !asked) return null; }
  if (lately && (free || !scores.marks.length && / playing$/i.test(plain))) { const who = /^(?:(?:it'?s|it is|it'll be|just|only|the players are|we are|we're|there's|there are|with|for) )*(.+?)(?: (?:are|is|will be) (?:playing|in)| (?:play|today|tonight))?$/i.exec(plain.replace(new RegExp(`(?<= playing),? (?:some |a game of |a round of )?(?:${GAMES})$`, "i"), ""))?.[1] ?? "", many = HOW_MANY.exec(who), count = many ? numberOf(many[1] ?? many[2]) : 0, names = readNames(who); if (count > 1 && count <= 10) return { do: "begin", names: [], count, rule, low, ...goal }; if (names?.every(name => NAMELIKE.test(name) && !NOT_WHO.test(name))) return { do: "begin", names, rule, low, ...goal }; }
  if (!scores?.fresh || !scores.players.length) return null;
  if (!plain && (rule || to) && !/^(?:up )?to /i.test(whole)) return scores.done ? null : rule ? { do: "rule", low, ...goal } : { do: "goal", to };
  if (rule) return null;
  const { players } = scores, called = new Map(players.map((player, who) => [player.name.toLowerCase(), who])), mine = players.findIndex(player => player.me);
  // "Anna" is enough for "Anna Miller" when there is only one, and "player one" is Player 1.
  for (const [who, { name }] of players.entries()) { const short = name.split(" ")[0].toLowerCase(), spelled = name.toLowerCase().replace(/ (\d{1,2})$/, (_, digit) => ` ${SPELLED[digit] ?? digit}`); if (!called.has(short) && players.filter(other => other.name.toLowerCase().split(" ")[0] === short).length === 1) called.set(short, who); if (!called.has(spelled)) called.set(spelled, who); }
  if (mine >= 0) for (const word of ["i", "me", "myself", "mine"]) if (!called.has(word)) called.set(word, mine);
  if (called.has("us") && !called.has("we")) called.set("we", called.get("us")); if (called.has("them") && !called.has("they")) called.set("they", called.get("them"));
  const who = `(${[...called.keys()].sort((a, b) => b.length - a.length).map(escaped).join("|")})`, find = name => called.get(name.toLowerCase());
  if (/^(?:(?:start|begin|play) )?(?:a |another |the )?(?:new )?game with the same (?:players|people|names)$|^(?:reset|clear|restart) (?:the |all |our )?(?:scores?|points|score ?board)$|^(?:set|put) (?:the |all |our )?(?:scores?|points) (?:back )?to (?:zero|0)$/i.test(whole) || lately && /^(?:(?:with )?(?:the )?same (?:players|people|ones|names)(?: as (?:before|last time))?|it's the same (?:players|people)|us again)$/i.test(plain) || scores.done && /^(?:(?:let's |we )?play again|rematch|another (?:game|round)|(?:start )?a? ?new game)$/i.test(plain)) return { do: "again" };
  if (scores.marks.length && !scores.done && /^(?:end|finish|stop) (?:the|this|our) game$|^(?:the )?game(?: is|'s)? (?:over|finished|done)$|^(?:we're|we are) (?:done|finished) playing$/i.test(plain)) return { do: "finish" };
  if (/^(?:who(?:'s| is| was)? (?:winning|won|ahead|leading|losing|behind|first|last|in (?:the lead|first(?: place)?|last(?: place)?))|who (?:has|had) (?:the )?(?:most|highest|fewest|least|lowest)(?: points| score)?|who won(?: the game)?|(?:what(?:'s| is| are)|tell (?:me|us)|read(?: me| us)?(?: out)?|show(?: me| us)?) (?:the|our) (?:current |final )?(?:scores?|points|standings?)(?: (?:so far|right now))?|(?:the )?(?:final |current )?(?:scores?|standings)(?: so far)?)$/i.test(plain)) return /\b(?:losing|behind|last)\b/i.test(plain) ? { do: "tell", end: "last" } : /\b(?:fewest|least|lowest)\b/i.test(plain) ? { do: "tell", end: "fewest" } : { do: "tell" };
  const asks = new RegExp(`^(?:what(?:'s| is) ${who}(?:'s?)? (?:score|total|points)|what(?:'s| is) (my) (?:score|total)|how many(?: points)? (?:does|do|did) ${who} have|how (?:is|am) ${who} doing)$`, "iu").exec(plain);
  if (asks) { const said = asks.slice(1).find(Boolean), one = /^my$/i.test(said) ? mine : find(said); return one >= 0 ? { do: "tell", who: one } : null; }

  // The end of "set Anna's score to 30" is no goal of the game, so these are read whole.
  const more = moreSaid(whole, { who, find, mine, scores, lately }); if (more) return more;
  const read = readEntries(whole, { who, find, count: players.length }); if (!read) { const one = lately && !scores.done && strangerIn(whole, find, mine, young); if (one) return young && one.points ? { do: "join", young, names: [one.name], points: one.points } : { do: "stranger", ...one }; return null; }
  const entries = read.entries.filter(([, points]) => points);
  // "Ben 10" alone may be anything, but not in the middle of a game; two in a row are a round.
  if (read.bare && read.entries.length < 2 && !lately) return null; if (scores.done) return { do: "over" };
  return entries.length ? { do: "add", entries } : { do: "none", who: read.entries.map(([one]) => one) };
}

const cap = name => name.charAt(0).toLocaleUpperCase() + name.slice(1);
/** What she and the page say when the last entry brought somebody to the points the game goes to. */
export const reachedText = (scores, listed) => { const there = scores.reached; return !there.length ? "" : ` ${there.length === 1 && isYou(scores.players[there[0]]) ? "You have" : there.length === 1 ? `${scores.players[there[0]].name} has` : `${listed(there.map(who => scores.players[who].name))} have`} reached ${scores.to}.`; };
export const goalText = scores => !scores.to || scores.done ? "" : scores.low ? `The game goes to ${scores.to}. The lowest score wins.` : `First to ${scores.to} wins.`;

/** Does what was said. @param host.listed(names) "Anna and Ben"  @param host.owner() the owner's name  @returns {{text, open}} */
export function answerScore(wish, scores, { listed = names => names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(""), owner = () => "", numbered = at => `Player ${at}` } = {}) {
  // Where the owner's name is not known they are "Me" on the page, and "you" when she speaks.
  const name = who => scores.players[who].name, you = who => isYou(scores.players[who]), has = who => `${you(who) ? "You have" : `${name(who)} has`} ${scores.total(who)} now`, of = who => you(who) ? `Your score: ${scores.total(who)}.` : `The score of ${name(who)}: ${scores.total(who)}.`;
  const lead = () => { const best = scores.best(), all = listed(best.map(name)), sum = scores.total(best[0]); return best.length > 1 ? `It is a tie at ${sum}: ${all}.` : you(best[0]) ? `You lead with ${sum}.` : `${all} leads with ${sum}.`; };
  const all = () => `The score: ${scores.order.map(who => `${name(who)} ${scores.total(who)}`).join(", ")}.`, end = () => { const best = scores.best(); return best.length > 1 ? `It ends in a tie: ${listed(best.map(name))}.` : you(best[0]) ? `You win with ${scores.total(best[0])}!` : `${name(best[0])} wins with ${scores.total(best[0])}!`; };
  const stands = who => { const best = scores.best(); return scores.players.length < 2 || !best.length ? `${has(who)}.` : best.length === 1 && best[0] === who ? `${has(who)} and ${you(who) ? "lead" : "leads"}.` : `${has(who)}. ${lead()}`; };
  const reached = () => { const text = reachedText(scores, listed); return text && `${text} Say “game over” when you are done.`; }, full = { open: true, text: "I could not write that down. Look at the score here." }, ownName = each => /^(?:me|myself|i)$/i.test(each);
  if (wish.do === "open") { if (scores.players.length && !scores.done) { if (wish.rule) scores.lowest(wish.low); if (wish.to) scores.goal(wish.to); } return { open: true, low: wish.rule ? wish.low : undefined, to: wish.to, text: scores.fresh && scores.players.length ? wish.anew && scores.marks.length && !scores.done ? `This is the score from before. ${all()} Say “new game” to begin at zero, or tell me who is playing now.` : wish.anew && !scores.marks.length ? `${listed(scores.players.map((_, who) => name(who)))} ${scores.players.length === 1 ? "is" : "are"} still at the table, at zero. If somebody else is playing now, tell me who.` : "Here is your score." : "Here is the score keeper. Who is playing?" }; }
  if (wish.do === "begin") {
    const me = wish.names.findIndex(ownName), names = wish.count ? Array.from({ length: wish.count }, (_, at) => numbered(at + 1)) : wish.names.map((each, at) => at === me ? owner() || "Me" : each);
    scores.begin(names, { low: wish.low, me, to: wish.to }); if (wish.entries?.length && scores.addAll(wish.entries)) return { open: true, text: `I am keeping score. ${all()}` }; return { open: true, text: `I am keeping score. ${goalText(scores) || (wish.low ? "The lowest score wins." : "")}`.trim() + ` Say it like this: ${name(me === 0 && names.length > 1 ? 1 : 0)} gets 5.` };
  }
  if (wish.do === "rule") { scores.lowest(wish.low); if (wish.to) scores.goal(wish.to); return { open: false, text: goalText(scores) || (wish.low ? "The lowest score wins." : "The highest score wins.") }; }
  if (wish.do === "goal") { if (wish.to) scores.goal(wish.to); return { open: false, text: goalText(scores) }; }
  if (wish.do === "add") {
    const { entries } = wish; if (!scores.addAll(entries)) return full;
    return { open: false, text: `${entries.length > 1 ? all() : stands(entries[0][0])}${reached()}` };
  }
  if (wish.do === "none") return { open: false, text: wish.who.length > 1 ? all() : of(wish.who[0]) };
  if (wish.do === "whole") { const say = points => `“${you(wish.who) ? "I" : name(wish.who)} ${wish.stand ? you(wish.who) ? "am at" : "is at" : "got"} ${points}”`; return { open: false, text: `The sheet takes whole points only. Say ${say(wish.near[0])} or ${say(wish.near[1])}.` }; }
  if (wish.do === "set") return scores.total(wish.who) === wish.total || scores.set(wish.who, wish.total) ? { open: false, text: `${stands(wish.who)}${reached()}` } : full;
  if (wish.do === "fix") { const fixed = scores.fix(wish); if (fixed === null) return { open: true, text: "I am not sure which one you mean. Look at the score here." }; return { open: false, text: `${fixed.changed ? "Changed. " : ""}${all()}${reached()}` }; }
  if (wish.do === "undo") {
    const count = wish.step ? scores.step : Math.min(wish.count ?? 1, scores.marks.length || 1); let back = scores.undo(), more = 1; if (back?.kind === "points") while (more < count && scores.undo()) more++;
    return { open: back?.kind === "game", text: !back ? "There is nothing to take back." : back.kind === "points" ? `Taken back. ${more > 1 ? all() : of(back.who)}` : back.kind === "end" ? "Taken back. The game goes on." : back.kind === "players" ? `Taken back. ${all()}` : "Taken back. The last game is here again." };
  }
  if (wish.do === "again") { scores.again(); return { open: true, text: "A new game with the same players. Everybody starts at zero." }; }
  if (wish.do === "finish") { scores.finish(); return { open: true, text: `${end()} ${all()}` }; }
  if (wish.do === "over") return { open: true, text: "That game is over. Say “play again” for a new one." };
  if (wish.do === "stranger") { const offer = wish.points && { name: wish.name, points: wish.points }; return { open: false, offer, text: ownName(wish.name) ? `You are not in this game yet. Shall I add you${offer ? ` with ${wish.points}` : ""}?` : `${cap(wish.name)} is not in this game yet. Shall I add ${cap(wish.name)}${offer ? ` with ${wish.points}` : ""}?` }; }
  if (wish.do === "rounds") { const many = Math.max(0, ...scores.players.map((_, who) => scores.marks.filter(([one]) => one === who).length)); return { open: false, text: many ? `${many === 1 ? "One round" : `${many} rounds`}, going by the player with the most entries.` : "None yet. Nobody has any points." }; }
  if (wish.do === "join") {
    const names = wish.names.length ? wish.names.map(each => ownName(each) ? owner() || "Me" : each) : [numbered(scores.players.length + 1)], me = scores.players.some(player => player.me) ? -1 : wish.names.findIndex(ownName), there = scores.players.map(player => player.name.toLowerCase()), fresh = names.filter(each => !there.includes(each.toLowerCase()));
    if (scores.done) return { open: true, text: "That game is over. Say “play again” for a new one." }; if (scores.players.length + fresh.length > MOST) return { open: true, text: "No more than ten can play." };
    if (fresh.length) scores.change([...scores.players.map((player, from) => ({ name: player.name, from })), ...fresh.map(each => ({ name: each, from: -1, me: me >= 0 && each === names[me] }))]); if (wish.points) { const at = scores.players.findIndex(player => player.name.toLowerCase() === names[0].toLowerCase()); if (at >= 0) scores.addAll([[at, wish.points]]); } return { open: false, text: all() };
  }
  if (wish.do === "leave") { const gone = name(wish.who); return scores.done || !scores.change(scores.players.map((player, from) => ({ name: player.name, from })).filter(({ from }) => from !== wish.who)) ? { open: true, text: "Here is your score." } : { open: false, text: `${gone} is out of the game. ${all()}` }; }
  if (wish.do === "rename") { scores.change(scores.players.map((player, from) => ({ name: from === wish.who ? ownName(wish.name) ? owner() || "Me" : wish.name : player.name, from, me: from === wish.who && ownName(wish.name) }))); return { open: false, text: all() }; }
  if (wish.do === "wins") return { open: false, text: `Games won: ${listed(scores.players.map(player => `${player.name} ${player.wins}`))}.` };
  if (!scores.marks.length) return { open: false, text: "Nobody has any points yet." };
  // Who stands at the other end: the last place, or the fewest points, which win some games.
  if (wish.end && scores.players.length > 1) { const sums = scores.order.map(who => scores.total(who)), sum = wish.end === "last" ? sums.at(-1) : Math.min(...sums), there = scores.order.filter(who => scores.total(who) === sum); if (there.length < scores.players.length) return { open: false, text: `${wish.end === "last" ? "Last place" : "Fewest points"}: ${listed(there.map(name))}, ${sum}. ${all()}` }; }
  if (wish.do === "last") { const [who, points] = scores.marks.at(-1); return { open: false, text: `The last one: ${name(who)} ${points}.` }; }
  if (wish.do === "gap") {
    const best = scores.best(), who = wish.lead ? best[0] : wish.who, mine = scores.total(who), left = scores.to - mine; if (wish.win && scores.to && !scores.low) return { open: false, text: left <= 0 ? `${name(who)}: ${mine}. ${lead()}` : `${you(who) ? "You need" : `${name(who)} needs`} ${left} more to reach ${scores.to}.` };
    if (scores.players.length < 2 || best.length > 1 && best.includes(who)) return { open: false, text: scores.players.length < 2 ? of(who) : lead() };
    const other = best.includes(who) ? scores.order[1] : best[0], by = Math.abs(mine - scores.total(other)), them = you(other) ? "you" : name(other);
    return { open: false, text: `${you(who) ? "You are" : `${name(who)} is`} ${by} ${best.includes(who) ? "ahead of" : "behind"} ${them}.` };
  }
  if (wish.who !== undefined) return { open: false, text: of(wish.who) };
  return { open: false, text: scores.players.length < 2 ? all() : `${scores.done ? end() : lead()} ${all()}` };
}
