/**
 * SCORE-TALK-1: the rest of what people say over a game. "Everybody gets 5",
 * "no, that was for Ben", "Anna is at 30", "Carl is playing too", "first to
 * 100". scores-source.mjs asks here after its own sentences. Fixed rules, no
 * model, no DOM. What could be about anything else ("undo that", "no, 15")
 * counts only as `lately`: right after she said something about the score.
 */
import { RegExp } from "./kept-pattern.mjs";
import { numberOf } from "./track-words.mjs";

const WORDS = "an|a|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen", TENS = "twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety";
export const NUMBER = `(?:\\d{1,2},\\d{3}(?!\\d)|\\d{1,5}|(?:(?:a|one|two|three|four|five|six|seven|eight|nine) hundred(?:(?: and)? (?:(?:${TENS})(?:[ -](?:${WORDS}))?|${WORDS}))?|(?:${TENS})(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?|${WORDS})(?![\\p{L}\\d]))`;
export const POINTS = "(?: more| extra)?(?: points?)?";
const ONLY = "(?:just |also |only |now |has |have )*", GETS = `${ONLY}(?:gets?|got|gotten|scores?|scored|earns?|earned|wins?|won|makes?|made|receives?|received|picks? up|picked up|takes?|took|plus)`, LOSES = `${ONLY}(?:loses?|lost|minus|drops?|dropped|goes down|went down)(?: by)?`;
const HIS = "(?:'s?)?(?: (?:score|total|points))?";
/** Words of a game or of a match on television, not of a person at the table. */
export const NOT_NAME = /\b(?:the|a|an|our|my|your|this|that|these|those|tonight|today|game|games|match|night|us|them|everyone|everybody|it|cards|dice|darts|uno|scrabble|yahtzee|monopoly|rummy|bowling|golf|poker|bridge|hearts|spades|canasta|phase|catan|playing|play)\b/i;
const NOBODY = /^(?:i|me|myself|we|he|she|they|you|who|what|nobody|no one|someone|somebody|one|two|first|last|player|players|there|here|everything|all|both|name|names|music|and|or|not)$/i;

/** "Anna, Ben and me" as names, or null where it is something else. */
export function readNames(text, least = 2) {
  if (/^(?:us|we) (?:and|&|vs\.?|versus|against) (?:them|they)$/i.test(text)) return ["Us", "Them"];
  const parts = text.replace(/ (?:and|&|vs\.?|versus|against) /gi, ",").split(/[,;]+/).map(part => part.trim()).filter(Boolean);
  if (parts.length < least || parts.length > 10 || parts.some(part => !/^[\p{L}][\p{L}\d'. -]{0,30}$/u.test(part) || part.split(" ").length > 3 || !/^(?:me|myself|i)$/i.test(part) && NOT_NAME.test(part))) return null;
  return parts;
}
const newNames = text => { const names = readNames(text, 1); return names?.every(name => !NOBODY.test(name) && !/'(?:ll|m|ve|d|re|s)$/i.test(name)) ? names : null; };

const GOAL = new RegExp(`[,;.]? *(?:(?:and|where) )?(?:(?:we're |we are |we )?play(?:ing)? )?(?:(?:the )?first(?: one| player| person)? (?:to|who (?:gets to|reaches))(?: reach| get(?: to)?)?|(?:up )?to) (${NUMBER})(?: points?)?(?: wins?)?$`, "iu");
/** "..., first to 100 wins" taken off the end. @returns {{text, to}} */
export function withoutGoal(text) { const hit = GOAL.exec(text); return hit ? { text: text.slice(0, hit.index).trim(), to: numberOf(hit[1]) } : { text, to: 0 }; }
const GOAL_SAID = new RegExp(`^(?:(?:the )?first(?: one| player| person)? (?:to|who (?:gets to|reaches))(?: reach| get(?: to)?)? (${NUMBER})(?: points?)?(?: wins?)?|(?:we're |we are |we |let's )?play(?:ing)?(?: up)? to (${NUMBER})(?: points?)?|(?:we |let's )?play (?:until|till) (?:someone|somebody|one of us) (?:has|gets(?: to)?|reaches|is at) (${NUMBER})(?: points?)?|(?:the )?(?:goal|target|limit) is (${NUMBER})(?: points?)?)$`, "iu");

/* How a name sounds, so that "Sara" is the Sarah and "Ana" the Anna at the table. */
const sound = name => name.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "").replace(/ph/g, "f").replace(/(?<=.)h/g, "").replace(/ck|c(?![ei])|q/g, "k").replace(/z/g, "s").replace(/(?:ie|ey|ee|y)$/, "i").replace(/(.)\1+/g, "$1").replace(/(?<=..[^aeiou])e$/, "");
const NEVER = /^(?:all|add|an|ad|a|i|and|make|take|can|will|then|no)$/i;
/** Speech writes a name in its own way. A capital word that sounds like one player's first name becomes that name. */
export function heardNames(text, players) {
  const firsts = players.map(player => player.name.split(" ")[0]), known = new Set(players.flatMap(player => player.name.toLowerCase().split(" ")));
  return text.replace(/(?<![\p{L}'])\p{Lu}[\p{L}]+/gu, word => { if (known.has(word.toLowerCase()) || NEVER.test(word)) return word; const like = firsts.filter(first => first.length > 1 && sound(first) === sound(word)); return like.length === 1 ? like[0] : word; });
}

/**
 * One or more entries in a row: [player, points], or [player, null] for nothing.
 * The names are looked for whole, so "Mom and Dad" may be one player.
 * @returns {{entries, bare}} | null
 */
export function readEntries(plain, { who, find, count }) {
  const every = Array.from({ length: count }, (_, at) => at), names = `${who}(?:(?:,? and |, ?| & )${who})*`, listed = said => [...said.matchAll(new RegExp(`${who}(?![\\p{L}\\d])`, "giu"))].map(hit => find(hit[1]));
  const EVERY = "(?:every(?:one|body)|we all|they all|all of us|both of us|we both|they both|both of them|all of them)", ZERO = "(?:zero|nothing|none|nil|no points|0)(?: points)?(?![\\p{L}\\d])", forms = [
    [`(?<who>${names}|${EVERY}(?<else> else)?(?: (?:but|except(?: for)?) (?<not>${names}))?),? (?:both |all |each )*(?:(?:${GETS}) (?<zero>${ZERO})|(?:${GETS}) (?:another |a )?(?<minus>-|minus |negative )?(?<points>${NUMBER})${POINTS}(?: each)?|(?:${LOSES}) (?<lost>${NUMBER})${POINTS}(?: each)?)`],
    [`(?:add|plus|put down|put|write down|write|give) (?<points>${NUMBER})${POINTS} (?:to|for|on) (?:the (?:score|total) of )?(?<who>${names}|${EVERY})${HIS}`],
    [`give (?<who>${names}|${EVERY}) (?:both |each )?(?:another )?(?<points>${NUMBER})${POINTS}(?: each)?`],
    [`(?:take|subtract|deduct|remove|minus)(?: away)? (?<lost>${NUMBER})${POINTS} (?:away )?(?:from|off) (?:the (?:score|total) of )?(?<who>${names}|${EVERY})${HIS}`],
    [`(?<points>${NUMBER})${POINTS} (?:for|to) (?<who>${names}|${EVERY})`],
    [`(?<points>${NUMBER}) points? (?<who>${who})`],
    [`(?<who>${who}):? (?<minus>-)?(?<points>${NUMBER})(?<named> points?)?`, true],
  ].map(([form, short]) => ({ short, form: new RegExp(`${form}(?![\\p{L}\\d]|[.,]\\d)`, "iuy") }));
  const between = /\s*(?:,|;|\.)?\s*(?:(?:and|then|also|but)\s+)*/iy, entries = []; let at = 0, bare = false;
  while (at < plain.length) {
    if (at) { between.lastIndex = at; between.exec(plain); if (between.lastIndex === at) return null; at = between.lastIndex; if (at >= plain.length) break; }
    const hit = forms.map(({ form, short }) => { form.lastIndex = at; const got = form.exec(plain)?.groups; return got && { got, short, end: form.lastIndex }; }).find(Boolean); if (!hit) return null;
    const { got, short, end } = hit, all = /^(?:every|we all|they all|all of|both of|we both|they both)/i.test(got.who), left = got.not ? listed(got.not) : got.else ? entries.map(([one]) => one) : []; if (got.else && !left.length) return null;
    const players = all ? every.filter(one => !left.includes(one)) : listed(got.who), points = got.zero ? 0 : got.lost ? -numberOf(got.lost) : numberOf(got.points) * (got.minus ? -1 : 1);
    if (short && !got.named && points) bare = true; for (const one of players) entries.push([one, points || null]); at = end;
  }
  return entries.length ? { entries, bare } : null;
}

/** @param context {who, find, mine, scores, lately} from parseScoreRequest */
export function moreSaid(plain, { who, find, mine, scores, lately }) {
  const { players, marks, done } = scores, is = (form, flags = "iu") => new RegExp(`^(?:${form})$`, flags).exec(plain), one = said => /^(?:my|i|me)$/i.test(said) ? mine : find(said), known = said => find(said) !== undefined;

  // ---- one step back, or more of them ----
  plain = plain.replace(/^i'm (?=(?:at|on) )/i, "I am ");
  const undo = is(`(?:undo|take back|cancel|delete|remove|scratch)(?: the| my| that| those| this)?(?: last| latest)? (?:(${NUMBER}) )?(?:scores?|points|entr(?:y|ies))`); if (undo) return { do: "undo", ...(undo[1] ? { count: numberOf(undo[1]) } : lately ? { step: true } : {}) };
  if (lately) {
    const back = is(`(?:oops,? |no,? |wait,? |sorry,? )*(?:(?:undo|cancel|scratch|delete|remove)(?: that| it| this)?(?: one)?(?: again)?|undo (?:the )?last (?:one|(${NUMBER}))|take (?:that|it|this)(?: one)? back|take back (?:that|the last)(?: one)?|that(?:'s| was| is) (?:wrong|a mistake|not right)|that wasn't right)`);
    if (back && !/^(?:cancel|delete|remove|scratch)$/i.test(plain)) return { do: "undo", ...(back[1] ? { count: numberOf(back[1]) } : { step: true }) };
  }

  // ---- what was written a moment ago was not right ----
  if (lately && marks.length && !done) {
    const no = "(?:(?:no|nope|sorry|wait|oops|actually|correction|well|i mean)[,.! ]+)", not = `(?:,? (?:and )?(?:not|instead of) (?<was>${who}|${NUMBER}))?`;
    const other = is(`(?:${no}*(?:(?:that|it|those|these)(?: one)?(?: was| were| is|'s| goes| go| should (?:go|be|have gone|have been))(?: for| to)?|i meant|(?:give|move) (?:that|it|those|them)(?: one)? to)|${no}+(?:for )?) ?(?<to>${who})${not}`)?.groups;
    if (other && (!other.was || known(other.was))) return { do: "fix", who: one(other.to), ...(other.was ? { was: one(other.was) } : {}) };
    const sum = is(`(?:${no}*(?:(?:make|change) (?:it|that|this)(?: to)?|(?:it|that)(?:'s| is| was| should be| should have been)|i (?:meant|said)|should be)|${no}+) ?(?<points>${NUMBER})(?: points?)?${not}`)?.groups;
    if (sum && !(sum.was && known(sum.was))) return { do: "fix", points: numberOf(sum.points) };
    const both = is(`${no}+(?<rest>.+)`)?.groups.rest, read = both && readEntries(both.replace(/ (?:had|has|should have|should have had) (?=\S+$)/i, " got "), { who, find, count: players.length }); if (read?.entries.length === 1 && read.entries[0][1]) return { do: "fix", who: read.entries[0][0], points: read.entries[0][1] };
  }

  // ---- a score as it should stand ----
  const set = is(`(?<a>${who}|my)(?:'s?)? (?:score |total )?(?:(?:is|are|'s|am) (?:now )?(?:at|on|up to|down to)|(?:should|must) (?:have|be(?: at| on)?)|(?:score|total) (?:is|should be)(?: now)?) (?<n>-?${NUMBER})(?: points?)?(?: now)?`) ?? is(`(?<a>${who}) (?:has|have)(?: now| got)? (?<n>-?${NUMBER})${lately ? "(?: points?)?" : " points"}(?: now)?`)
    ?? is(`(?:(?:set|change|correct|fix) (?<a>${who}|my)(?:'s?)?(?: (?:score|total|points))?|make (?<b>${who}|my)(?:'s?)? (?:score|total|points))(?: to| at|,)? (?<n>-?${NUMBER})(?: points?)?`) ?? is(`(?:set|change|correct|fix|make) the (?:score|total) of (?<a>${who}) (?:to|at) (?<n>-?${NUMBER})`);
  const whose = set?.groups.a ?? set?.groups.b; if (set && one(whose) >= 0) { const { n } = set.groups; return done ? { do: "over" } : { do: "set", who: one(whose), total: numberOf(n.replace("-", "")) * (n.startsWith("-") ? -1 : 1) }; }

  // "Double Ben's points", "halve my score".
  const times = is(`(?<way>double|triple|halve) (?<a>${who}|my)(?:'s?)?(?: (?:score|total|points))?`) ?? is(`(?<a>${who})(?:'s?)? (?:score |total |points )?(?:gets? |is |are |has )?(?<way>doubled|doubles|tripled|triples|halved)`);
  if (times && one(times.groups.a) >= 0) { const at = one(times.groups.a), has = scores.total(at), total = /^d/i.test(times.groups.way) ? has * 2 : /^t/i.test(times.groups.way) ? has * 3 : has / 2; if (has) return done ? { do: "over" } : Number.isInteger(total) ? { do: "set", who: at, total } : { do: "whole", who: at, near: [Math.floor(total), Math.ceil(total)], stand: true }; }
  // Half a point: the sheet has whole ones only, which is better said than lost.
  const half = is(`(?<a>${who}) (?:${GETS}) (?<n>${NUMBER}) ?(?:and a half|\\.5|½)${POINTS}`); if (half && !done) return { do: "whole", who: one(half.groups.a), near: [numberOf(half.groups.n), numberOf(half.groups.n) + 1] };

  // ---- how far the game goes ----
  const goal = GOAL_SAID.exec(plain); if (goal && !done && (lately || !/^(?:the )?(?:goal|target|limit)/i.test(plain))) return { do: "goal", to: numberOf(goal.slice(1).find(Boolean)) };
  if (scores.to && is("(?:what|how far|how high) (?:are we|do we|is the game) (?:playing|play|going)(?: up)?(?: to)?|what(?:'s| is) the (?:goal|target|limit)")) return { do: "goal" };

  // ---- questions ----
  // "Who's winning", "by how much".
  if (lately && /^(?:(?:and |so )?by how (?:much|many(?: points)?)|what(?:'s| is) the (?:difference|gap|lead)|how (?:close|big) is (?:it|the (?:lead|gap|difference)))$/i.test(plain)) return { do: "gap", lead: true };
  if (/^(?:how many|what|which) (?:rounds?|hands?)(?: (?:have|did|are|is|were) (?:we|this|there|it|they|you))?(?: (?:played?|done|on|so far|now|had|in))*$/i.test(plain)) return { do: "rounds" };
  const gap = is(`how (?:far|much|many points) (?:(?:is|am|are) (?<a>${who}) )?(?:behind|ahead)(?: of (?:${who}|everyone|everybody))?(?: (?:is|am|are) (?<b>${who}))?`) ?? is(`(?:what|how (?:much|many))(?: more)?(?: points)?(?: more)? (?:does|do) (?<a>${who}) (?:still )?need(?: (?:to (?:win|catch(?: up)?|reach \\d+|get there|finish|overtake|beat)|for the win)(?: (?:with |to )?(?:${who}))?)?`);
  if (gap && (lately || /behind|ahead|win|catch|overtake|beat/i.test(plain))) { const said = gap.groups.a ?? gap.groups.b; if (said) return { do: "gap", who: one(said), win: /need/i.test(plain) && !/catch|overtake|beat/i.test(plain) }; }
  if (is("who(?:'s| is| was|'s coming)? (?:in |on )?(?:second|third|fourth|fifth|2nd|3rd|4th|5th)(?: place)?|(?:what are|show me|tell me) the (?:places|rankings?)|who(?:'s| is) (?:closest|catching up)")) return { do: "tell" };
  const won = is(`how many (?:games|times|rounds) (?:has|have|did) (?:(${who})|every(?:one|body)|we(?: each)?) (?:won|win)(?: so far)?`); if (won) return { do: "wins" }; if (is("who(?:'s| has)? won (?:the )?most(?: games)?")) return { do: "wins" };
  if (is(`(?:what(?:'s| was| is) the (?:last|latest) (?:score|entry|one)|what (?:did|was) (?:you|the last thing you) (?:write|wrote)(?: down)?(?: last)?)`)) return { do: "last" };

  // ---- the end, and the next game ----
  const wins = is(`(${who}) (?:wins?|won|has won|have won)(?: the game| it)?`); if (wins && marks.length && !done) return scores.best().includes(one(wins[1])) ? { do: "finish" } : { do: "tell" };
  const next = is("(?:start |begin |play |let's play )?(?:a |another )?(?:new |fresh )?game (?:with|for|between) (.+)"), table = next && readNames(next[1]); if (table) return { do: "begin", names: table, rule: false, low: false, to: 0 };
  if ((lately || done) && is("(?:(?:start|begin|play) )?(?:a |another |one more |the )?(?:new |fresh |next )?game|(?:let's |we )?(?:start over|start again|play again|begin again)(?: with (?:the same (?:people|players|ones)|(?:everyone|everybody)(?: again)?|all of us))?|rematch|again|from the (?:top|beginning|start)|(?:everyone |everybody )?back to (?:zero|0)")) return { do: "again" };

  // ---- who sits at the table ----
  const GAME = "(?:the |this |our )?(?:game|scores?|score ?board|table|players?|list of players)";
  const named = is(`(?:rename|call) (?<a>${who})(?: to| as|,)? (?<b>.+)`) ?? is(`(?:change|correct|fix) (?<a>${who})(?:'s?)?(?: name)? to (?<b>.+)`) ?? is(`(?<a>${who})(?:'s name)? (?:is|'s)(?: called| named| actually| really)? (?<b>.+)`);
  if (named) { const { a, b } = named.groups, numbered = /\d$|^player /i.test(players[find(a)]?.name ?? ""), names = newNames(b); if (names?.length === 1 && names[0].split(" ").length < 3 && !/\d/.test(b) && (/^(?:rename|change|correct|fix)/i.test(plain) || /^call (?!me )/i.test(plain) && (numbered || /^\p{Lu}/u.test(b)) || / (?:called|named)|name is/i.test(plain) || numbered && lately)) return { do: "rename", who: find(a), name: names[0] }; }
  const left = is(`(?:remove|take out|drop|delete|kick out) (?<a>${who})(?<game> (?:from|out of) ${GAME})?`) ?? is(`(?<a>${who}) (?:(?:has |have |just )*(?:left|quit|stopped playing|dropped out|gone home|went home)|(?:is|are|am) (?:leaving|quitting|going home|not playing(?: any ?more)?|no longer playing)|(?:isn't|aren't) playing(?: any ?more)?|(?:doesn't|don't) want to play(?: any ?more)?)(?<game> ${GAME})?`);
  if (left && (lately || left.groups.game)) return { do: "leave", who: one(left.groups.a) };
  const player = is("(?:add|there(?:'s| is)) (?:a |another |one more |a new )player(?:,? (?:called|named|for)?:? ?(.+))?"); if (player) { const names = player[1] ? newNames(player[1]) : []; if (names) return { do: "join", names }; }
  const more = is(`(?:add|put) (?<a>.+?)(?<game> (?:to|in|into|on) ${GAME}| as (?:a )?players?)`) ?? (lately ? is("add (?<a>\\p{Lu}.+)", "u") ?? is("(?<a>.+?)(?: is|'s| are) (?:also |now )?(?:playing|joining)(?: us| the game)?(?: too| as well| now| also)?") ?? is("(?<a>.+?) (?:just )?(?:joined|joins|wants? to (?:play|join))(?: us| the game| in)?(?: too| as well| now| also)?") : is("(?<a>.+?)(?: is|'s| are) (?:also )?(?:playing|joining)(?: us| the game)? (?:too|as well)"));
  if (more) { const names = newNames(more.groups.a); if (names && (lately || !/^(?:add|put)/i.test(plain) || names.every(name => /^\p{Lu}/u.test(name))) && !names.some(name => /\d/.test(name))) return { do: "join", names }; }
  return null;
}

const NO_PERSON = /^(?:chapter|page|room|number|level|round|hand|step|part|exit|route|highway|january|february|march|april|june|july|august|september|october|november|december|about|around|at|by|in|on|over|under|to|for|from|plus|minus|only|just|maybe|another|version|season|episode|verse|channel|windows|area|gate|table|section|day|week|year)$/i;
const KIN = /^(?:mom|mommy|mum|dad|daddy|papa|mama|grandma|grandpa|granny|nana|papaw|mamaw|auntie|aunt|uncle|sis|bro)$/i;
/** Points for somebody who is not at the table: {name, points}, which she offers to add, or null. "Mom 24" counts like "Mom got 24". */
export function strangerIn(plain, find, mine = -1, young = false) {
  const other = new RegExp(`^(?:(?:rename|call) (?<a>\\p{L}[\\p{L}'-]*) (?:to )?.+|(?:change|correct) (?<b>\\p{L}[\\p{L}'-]*)(?:'s)?(?: name| score)? to .+|how (?:much|many)(?: more)?(?: points)?(?: more)? (?:does|do) (?<c>\\p{L}[\\p{L}'-]*) (?:still )?(?:need|have).*|how (?:is|far is) (?<d>\\p{L}[\\p{L}'-]*) (?:doing|behind|ahead)|what(?:'s| is) (?<e>\\p{L}[\\p{L}'-]*)'s (?:score|total|points))$`, "iu").exec(plain)?.groups, who = other && Object.values(other).find(Boolean);
  if (who && !/^(?:it|that|this|score|scores|points|color|colour|everything|u)$/i.test(who) && find(who) === undefined && newNames(who)) return { name: who, points: 0 };
  const hit = new RegExp(`^(?<a>[Pp]layer \\d{1,2}|\\p{L}[\\p{L}'-]*(?: \\p{Lu}[\\p{L}'-]*)?)(?: (?:(?:${GETS})|(?<off>${LOSES})))? (?<n>${NUMBER})${POINTS}$`, "u").exec(plain)?.groups; if (!hit) return null;
  const points = numberOf(hit.n) * (hit.off ? -1 : 1), bare = new RegExp(`^${hit.a} ${NUMBER}`, "u").test(plain);
  if (/^(?:i|me)$/i.test(hit.a)) return mine < 0 && !bare ? { name: "me", points } : null; if (bare && (NO_PERSON.test(hit.a) || !young && !/^\p{Lu}/u.test(hit.a) && !KIN.test(hit.a))) return null;
  return find(hit.a) === undefined && newNames(hit.a) ? { name: hit.a, points } : null;
}
