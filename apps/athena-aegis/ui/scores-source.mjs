/**
 * SCORES-1: what is said over a game. "Keep score for Anna, Ben and me",
 * "Anna gets 12", "take 5 from Ben", "who's winning?". Points and questions
 * count only while a game of today is on the table and only for the names in
 * it; everything else goes on as before.
 */
import { isYou } from "./scores-game.mjs";
import { numberOf } from "./track-words.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena|now|then))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will|shall) (?:you|we|i) (?:please )?(?:help (?:me|us) (?:to )?)?|(?:i|we)(?:'d like| would like| want| wanna| need)(?: you)?(?: to)? |help (?:me|us) (?:to )?|let's |let us |let me |please )+/i;
const LOW = /[,;.]? *(?:(?:and|but|where) )?(?:the )?(?:low(?:est)?|fewest|least)(?: (?:score|points?|number|total))? (?:wins|is best|is better)$/i, HIGH = /[,;.]? *(?:(?:and|but|where) )?(?:the )?(?:high(?:est)?|most)(?: (?:score|points?|number|total))? (?:wins|is best|is better)$/i;
const KEEPER = "(?:score[- ]?(?:keeper|board|pad|counter|tracker)|point counter|points? tracker)";
const KEEP = new RegExp(`^(?:(?:keep|count|track|write down|keep track of|take care of)(?: me| us)? (?:the |our |a |my )?(?:scores?|points)|(?:(?:open|show|start|make|create|set up|use|give|get|bring up|pull up)(?: me| us)? )?(?:the |our |a |my |your )?(?:new )?${KEEPER}|start (?:keeping|counting) (?:the )?(?:scores?|points)|be (?:the|our|my) score ?keeper)(?: (for|between|with|in|of|while|when|as) (.+))?$`, "i");
const TONGUES = /^(?:(?:lleva|llevar|apunta|anota|cuenta) (?:el marcador|la puntuación|los puntos)|(?:abre |abrir )?(?:el )?marcador|(?:compte|compter|note|noter|marque) les (?:points|scores)|(?:ouvre )?(?:la )?feuille de score|(?:zähl|zähle|schreib|schreibe|notier|notiere) (?:die |unsere )?punkte(?: auf| mit)?|(?:öffne )?(?:den )?punktezähler|(?:segna|tieni|conta) (?:i punti|il punteggio)|(?:apri )?(?:il )?segnapunti|(?:marque|marca|anote|anota|conte) (?:os pontos|o placar|a pontuação)|(?:abra |abre )?(?:o )?placar)$/i;
/** Words of a game or of a match on television, not of a person at the table. */
const NOT_NAME = /\b(?:the|a|an|our|my|your|this|that|these|those|tonight|today|game|games|match|night|us|them|everyone|everybody|it|cards|dice|darts|uno|scrabble|yahtzee|monopoly|rummy|bowling|golf|poker|bridge|hearts|spades|canasta|phase|catan|playing|play)\b/i;
const HOW_MANY = /^(?:the )?(?:(\w+) (?:players|people|teams|persons|kids|of us)|(?:the )?(\w+) of us)$/i;

const WORDS = "a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen", TENS = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";
const NUMBER = `(?:\\d{1,5}|(?:(?:a|one|two|three|four|five|six|seven|eight|nine) hundred(?:(?: and)? (?:(?:${TENS})(?:[ -](?:${WORDS}))?|${WORDS}))?|(?:${TENS})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|${WORDS})(?![\\p{L}\\d]))`;
const POINTS = "(?: more| extra)?(?: points?)?", GETS = "gets?|got|scores?|scored|earns?|earned|wins?|won|makes?|made|receives?|received|plus", LOSES = "loses?|lost|minus|drops?|dropped";
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** "Anna, Ben and me" as names, or null where it is something else. */
function readNames(text) {
  const parts = text.replace(/ (?:and|&|vs\.?|versus|against) /gi, ",").split(/[,;]+/).map(part => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > 10 || parts.some(part => !/^[\p{L}][\p{L}\d'. -]{0,30}$/u.test(part) || part.split(" ").length > 3 || !/^(?:me|myself|i)$/i.test(part) && NOT_NAME.test(part))) return null;
  return parts;
}

/** @param scores from createScores(), or null where no game is known */
export function parseScoreRequest(content, scores = null) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 260 || /\n/.test(raw)) return null;
  let text = raw.replace(/[‘’]/g, "'").replace(/[−–]/g, "-").replace(/\s+/g, " ").replace(START, "").replace(END, ""); const low = LOW.test(text), rule = low || HIGH.test(text);
  if (rule) text = text.replace(LOW, "").replace(HIGH, "").trim(); const plain = text.replace(WISH, "");
  if (TONGUES.test(plain)) return { do: "open", rule, low };
  const kept = KEEP.exec(plain.replace(/ for (?:me|us)$/i, ""));
  if (kept) {
    const [, link = "", rest = ""] = kept; if (!rest) return { do: "open", rule, low };
    const many = HOW_MANY.exec(rest), count = many ? numberOf(many[1] ?? many[2]) : 0; if (count > 1 && count <= 10) return { do: "begin", names: [], count, rule, low };
    const names = readNames(rest); if (names) return { do: "begin", names, rule, low };
    // "Keep score of the Lakers game" is about the news; "for our game of Uno" is this table.
    return /^of$/i.test(link) || !NOT_NAME.test(rest) || rest.split(" ").length > 6 ? null : { do: "open", rule, low };
  }
  if (!scores?.fresh || !scores.players.length) return null;
  if (!plain && rule) return scores.done ? null : { do: "rule", low };
  if (rule) return null;
  const { players } = scores, called = new Map(players.map((player, who) => [player.name.toLowerCase(), who])), mine = players.findIndex(player => player.me);
  // "Anna" is enough for "Anna Miller" when there is only one.
  for (const [who, { name }] of players.entries()) { const first = name.split(" ")[0].toLowerCase(); if (!called.has(first) && players.filter(other => other.name.toLowerCase().split(" ")[0] === first).length === 1) called.set(first, who); }
  if (mine >= 0) for (const word of ["i", "me", "myself"]) if (!called.has(word)) called.set(word, mine);
  const who = `(${[...called.keys()].sort((a, b) => b.length - a.length).map(escaped).join("|")})`, find = name => called.get(name.toLowerCase());
  if (/^(?:undo|take back|cancel|delete|remove)(?: the| that| those| my)?(?: last| latest)? (?:scores?|points|entry)$/i.test(plain)) return { do: "undo" };
  if (/^(?:(?:start|begin|play) )?(?:a |another |the )?(?:new )?game with the same (?:players|people|names)$|^(?:reset|clear|restart) (?:the |all |our )?(?:scores?|points|score ?board)$|^(?:set|put) (?:the |all |our )?(?:scores?|points) (?:back )?to (?:zero|0)$/i.test(plain) || scores.done && /^(?:(?:let's |we )?play again|rematch|another (?:game|round)|(?:start )?a? ?new game)$/i.test(plain)) return { do: "again" };
  if (scores.marks.length && !scores.done && /^(?:end|finish|stop) (?:the|this|our) game$|^(?:the )?game(?: is|'s)? (?:over|finished|done)$|^(?:we're|we are) (?:done|finished) playing$/i.test(plain)) return { do: "finish" };
  if (/^(?:who(?:'s| is| was)? (?:winning|won|ahead|leading|losing|behind|first|last|in (?:the lead|first(?: place)?|last(?: place)?))|who (?:has|had) (?:the )?(?:most|highest|fewest|least|lowest)(?: points| score)?|who won(?: the game)?|(?:what(?:'s| is| are)|tell (?:me|us)|read(?: me| us)?(?: out)?|show (?:me|us)) (?:the|our) (?:current |final )?(?:scores?|points|standings?)(?: (?:so far|right now))?|(?:the )?(?:scores?|standings)(?: so far)?)$/i.test(plain)) return { do: "tell" };
  const asks = new RegExp(`^(?:what(?:'s| is) ${who}(?:'s?)? (?:score|total|points)|what(?:'s| is) (my) (?:score|total)|how many(?: points)? (?:does|do|did) ${who} have|how (?:is|am) ${who} doing)$`, "iu").exec(plain);
  if (asks) { const said = asks.slice(1).find(Boolean), one = /^my$/i.test(said) ? mine : find(said); return one >= 0 ? { do: "tell", who: one } : null; }

  /* One or more entries in a row. The names are looked for whole, so "Mom and Dad" may be one player. */
  const each = [[`${who},? (?:${GETS}) (?:another )?(${NUMBER})${POINTS}`, 1], [`${who},? (?:${LOSES}) (${NUMBER})${POINTS}`, -1], [`(?:add|plus|put down|write) (${NUMBER})${POINTS} (?:to|for) ${who}`, 1, true], [`give ${who} (?:another )?(${NUMBER})${POINTS}`, 1],
    [`(?:take|subtract|deduct|remove|minus)(?: away)? (${NUMBER})${POINTS} (?:away )?(?:from|off) ${who}`, -1, true], [`(${NUMBER})${POINTS} (?:for|to) ${who}`, 1, true], [`${who}:? (-?)(${NUMBER})( points?)?`, 0]].map(([form, sign, turned]) => ({ form: new RegExp(`${form}(?![\\p{L}\\d])`, "iuy"), sign, turned }));
  const between = /\s*(?:,|;|\.)?\s*(?:(?:and|then|also)\s+)*/iy, entries = []; let at = 0, bare = false;
  while (at < plain.length) {
    if (entries.length) { between.lastIndex = at; between.exec(plain); if (between.lastIndex === at) return null; at = between.lastIndex; }
    const hit = each.map(({ form, sign, turned }) => { form.lastIndex = at; const found = form.exec(plain); return found && { found, sign, turned, end: form.lastIndex }; }).find(Boolean); if (!hit) return null;
    const { found, sign, turned, end } = hit, name = turned ? found[2] : found[1], number = sign ? turned ? found[1] : found[2] : found[3], points = numberOf(number) * (sign || (found[2] ? -1 : 1)); if (!points) { if (sign) return null; at = end; entries.push(null); continue; }
    if (!sign && !found[4]) bare = true; entries.push([find(name), points]); at = end;
  }
  const real = entries.filter(Boolean);
  // "Ben 10" alone may be anything; two in a row are a round.
  return real.length && !(bare && entries.length < 2) && !scores.done ? { do: "add", entries: real } : null;
}

/** Does what was said. @param host.listed(names) "Anna and Ben"  @param host.owner() the owner's name  @returns {{text, open}} */
export function answerScore(wish, scores, { listed = names => names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names.join(""), owner = () => "", numbered = at => `Player ${at}` } = {}) {
  // Where the owner's name is not known they are "Me" on the page, and "you" when she speaks.
  const name = who => scores.players[who].name, you = who => isYou(scores.players[who]), has = who => `${you(who) ? "You have" : `${name(who)} has`} ${scores.total(who)} now`, of = who => you(who) ? `Your score: ${scores.total(who)}.` : `The score of ${name(who)}: ${scores.total(who)}.`;
  const lead = () => { const best = scores.best(), all = listed(best.map(name)), sum = scores.total(best[0]); return best.length > 1 ? `It is a tie at ${sum}: ${all}.` : you(best[0]) ? `You lead with ${sum}.` : `${all} leads with ${sum}.`; };
  const all = () => `The score: ${scores.order.map(who => `${name(who)} ${scores.total(who)}`).join(", ")}.`, end = () => { const best = scores.best(); return best.length > 1 ? `It ends in a tie: ${listed(best.map(name))}.` : you(best[0]) ? `You win with ${scores.total(best[0])}!` : `${name(best[0])} wins with ${scores.total(best[0])}!`; };
  if (wish.do === "open") { if (wish.rule && scores.players.length && !scores.done) scores.lowest(wish.low); return { open: true, low: wish.rule ? wish.low : undefined, text: scores.fresh && scores.players.length ? "Here is your score." : "Here is the score keeper. Who is playing?" }; }
  if (wish.do === "begin") {
    const me = wish.names.findIndex(each => /^(?:me|myself|i)$/i.test(each)), names = wish.count ? Array.from({ length: wish.count }, (_, at) => numbered(at + 1)) : wish.names.map((each, at) => at === me ? owner() || "Me" : each);
    scores.begin(names, { low: wish.low, me }); return { open: true, text: `I am keeping score. ${wish.low ? "The lowest score wins. " : ""}Say it like this: ${name(me === 0 && names.length > 1 ? 1 : 0)} gets 5.` };
  }
  if (wish.do === "rule") { scores.lowest(wish.low); return { open: false, text: wish.low ? "The lowest score wins." : "The highest score wins." }; }
  if (wish.do === "add") {
    const { entries } = wish; if (!entries.reduce((fine, [who, points]) => scores.add(who, points) && fine, true)) return { open: true, text: "I could not write that down. Look at the score here." };
    if (entries.length > 1) return { open: false, text: all() }; const [[who]] = entries, best = scores.best();
    return { open: false, text: scores.players.length < 2 ? `${has(who)}.` : best.length === 1 && best[0] === who ? `${has(who)} and ${you(who) ? "lead" : "leads"}.` : `${has(who)}. ${lead()}` };
  }
  if (wish.do === "undo") { const back = scores.undo(); return { open: false, text: !back ? "There is nothing to take back." : back.kind === "points" ? `Taken back. ${of(back.who)}` : back.kind === "end" ? "Taken back. The game goes on." : "Taken back. The last game is here again." }; }
  if (wish.do === "again") { scores.again(); return { open: true, text: "A new game with the same players. Everybody starts at zero." }; }
  if (wish.do === "finish") { scores.finish(); return { open: true, text: `${end()} ${all()}` }; }
  if (!scores.marks.length) return { open: false, text: "Nobody has any points yet." };
  if (wish.who !== undefined) return { open: false, text: of(wish.who) };
  return { open: false, text: scores.players.length < 2 ? all() : `${scores.done ? end() : lead()} ${all()}` };
}
