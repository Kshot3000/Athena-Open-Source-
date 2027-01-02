/**
 * MOVIE-REAL-1: Edit videos as people talk about their videos. "Trim the end",
 * "cut everything after 30 seconds", "mute the second clip", "it's too quiet",
 * "can I see it first" went to her model, which has no video in its hands and
 * can only act as if. And "make it half as long" left half a second of it.
 *
 * Pure words, no DOM and no model. movie-does.mjs does what is read here.
 */
import { kept, keptAll } from "./kept-pattern.mjs";
import { AT_ONCE, movieNext } from "./movie-source.mjs";

const COUNT = "two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" "), TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** Numbers as digits, and the loose lengths people say: "a minute and a half" is 90 seconds. */
const inDigits = text => text
  .replace(keptAll(`\\b(${TENS.join("|")})(?:[- ](one|${COUNT.slice(0, 8).join("|")}))?\\b`, "g"), (_, ten, one) => String((TENS.indexOf(ten) + 2) * 10 + (one === "one" ? 1 : one ? COUNT.indexOf(one) + 2 : 0)))
  .replace(keptAll(`\\b(${COUNT.join("|")})\\b`, "g"), word => String(COUNT.indexOf(word) + 2))
  .replace(/\bhalf a minute\b|\ba half minute\b/g, "30 seconds").replace(/\bhalf a second\b/g, "0.5 seconds").replace(/\b(?:an?|one) (minute|second) and a half\b|\b(?:one|1) and a half (minute|second)s\b/g, (_, one, other) => (one ?? other) === "minute" ? "90 seconds" : "1.5 seconds")
  .replace(/\b(\d+) and a half (minute|second)s?\b|\b(\d+) (minute|second)s? and a half\b/g, (_, a, b, c, d) => `${(Number(a ?? c) + .5) * ((b ?? d) === "minute" ? 60 : 1)} seconds`)
  .replace(/\b(?:an?|one) (minute|second)\b/g, "1 $1").replace(/\b(?:a )?couple (?:of )?(seconds|minutes)\b/g, "2 $1").replace(/\b(?:a )?few (seconds|minutes)\b/g, "3 $1");
const LEAD = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|athena|and|but|hmm|cool|great|nice|perfect|thanks|no|yeah|yes|actually|wait|then|also|oh|good)[,.!]* +)+/, ASK = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please |just |maybe )*|(?:i|we)(?:'d like| would like| want| need| wanna| have)(?: you)? to (?:just )?|help me (?:to )?|let's |please |just (?=(?:cut|trim|make|mute|add|put|take|remove|delete)\b)|go ahead and |how about we |i think (?:we|you) should )+/, TAIL = /,? (?:please|for me|now|right now|instead|too|as well|though|then|thanks|athena|if you can|if possible)$/;
const norm = content => { let text = String(content ?? "").toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, "\"").replace(/\s+/g, " ").trim().replace(/[?.!,\s]+$/, ""); for (let was = ""; was !== text;) { was = text; text = text.replace(LEAD, "").replace(ASK, "").replace(TAIL, ""); } return inDigits(text); };

const S = "(?:s|secs?|seconds?)", M = "(?:m|mins?|minutes?)", IT = "(?:it|this|that|the (?:video|clip|movie|film|thing)|my (?:video|clip|movie)|this (?:video|clip|movie|one))";
const LOOSELY = "(?:about |around |roughly |like |maybe |another |only |just |exactly |the )*", AMOUNT = `(\\d+(?::\\d\\d){1,2}|\\d+(?:\\.\\d+)? ?${M}(?:,? ?(?:and )?\\d+(?: ?${S})?)?|\\d+(?:\\.\\d+)? ?${S})(?: or so)?`, WHEN = `${LOOSELY}(\\d+(?::\\d\\d){1,2}|\\d+(?:\\.\\d+)? ?${M}(?:,? ?(?:and )?\\d+(?: ?${S})?)?|\\d+(?:\\.\\d+)?(?: ?${S})?)(?: mark| in)?`;
/** Seconds of "1:20", "1 minute 20", "30 seconds" or a bare "30". */
export function secondsIn(text) {
  if (/:/.test(text)) return text.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  const long = kept(`^(\\d+(?:\\.\\d+)?) ?${M}(?:,? ?(?:and )?(\\d+)(?: ?${S})?)?$`).exec(text); return long ? Number(long[1]) * 60 + Number(long[2] ?? 0) : Number.parseFloat(text);
}
const at = text => String(secondsIn(text)), full = (source, text) => kept(`^(?:${source})$`).exec(text);

const CUT = "(?:cut|trim|take|chop|remove|delete|drop|lose|shave|clip|crop|lop|skip|get rid of|leave off|snip)", FRONT = "(?:very )?(?:beginning|start|front|intro|first (?:bit|part|piece|section))", BACK = "(?:very )?(?:end|ending|back|tail|outro|last (?:bit|part|piece|section))", OUT = "(?: off| out| away)?", OF = `(?: (?:of|from|off|off of|in) ${IT})?`;
const end = word => /^(?:beginning|start|front|first)/.test(word) ? "head" : "tail";

// ---- which clip ----
const NTH = { first: 1, "1st": 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, fifth: 5, "5th": 5, sixth: 6, "6th": 6, last: "last", final: "last", next: "next", previous: "before", other: "other" };
const clipOf = (parts = false) => { const NOUN = `(?:one|clip|video|movie${parts ? "|part|piece|half" : ""})`; return `(?:the )?(?:very )?(${Object.keys(NTH).join("|")}) ${NOUN}|(?:clip|video${parts ? "|part" : ""}) (?:number |nr )?(\\d{1,2}|one)`; };
const ALL = "(?:all|both)(?: of)?(?: (?:them|(?:the |my |these )?(?:\\d+ )?(?:clips|videos|parts)))|(?:all|both) (?:clips|videos)|every ?(?:clip|video|one of them|thing(?! (?:after|past|beyond|from|before|until|till|up to|but|except)))|each(?: clip| one| of them)|them(?: all| both)?|all of it|the whole (?:thing|video|movie|film)";
const which = (nth, number) => nth ? NTH[nth] : number === "one" ? 1 : Number(number);

/** What she can't do to a picture, said of the video that is open. */
const CANNOT = kept(`^(?:make|turn) ${IT} (?:a (?:bit|little) |much |look )?(?:brighter|lighter|darker|sharper|clearer|less (?:dark|bright|blurry)|black and white|(?:more )?colou?rful|sepia|old|vintage|backwards?|3d|hd|4k)$|^${IT}(?:'s| is| looks) (?:still )?(?:a (?:bit|little) |much |way )?too (?:dark|bright|blurry|grainy|shaky)$|^(?:brighten|darken|sharpen|stabili[sz]e|reverse|blur|colou?r|zoom|crop)(?: (?:in|out))?(?: (?:on|up|out))?(?: ${IT}| (?:the |a |my |his |her |their )?(?:faces?|background|picture|colou?rs))(?: (?:out|in ${IT}))?$|^zoom (?:in|out)(?: (?:a (?:bit|little)|on (?:it|(?:the|his|her|my|their) \\w+(?: \\w+)?)))?$|^(?:black and white|sepia)$|^(?:play|run|show) ${IT} (?:backwards?|in reverse)$|^(?:add|put|write|type)(?: in)? .{1,60} (?:to|on|in|over|across|at the (?:start|beginning|end|top|bottom) of) (?:it|(?:the|this|my) (?:video|clip|movie|film))$|^(?:add|put in) (?:an? |some |the )?(?:\\w+ )?(?:text|words|titles?|captions?|subtitles?|credits|stickers?|emojis?|arrows?|effects?|filters?)(?: (?:at|in) the (?:start|beginning|end|middle|top|bottom))?$|^(?:take|get|save|grab|make|pull|i want|i need)(?: me)? (?:an? |this |that )?(?:(?:still|picture|photo|frame|image|screenshot|snapshot)(?: (?:picture|photo|image))? (?:of|from|out of) (?:this|that|it|the (?:video|clip)|this (?:moment|part))|still|frame)$|^(?:make|create|turn ${IT} into) (?:it )?(?:a )?gif$|^fix (?:my |the |this |an? )?(?:shaky|dark|blurry|grainy|old) (?:it|video|clip)$|^(?:fix|steady) the (?:shak(?:e|ing|iness)|light(?:ing)?|colou?rs)$`);
const NOISE = /\b(?:background|wind|traffic|fan|white|extra|annoying) (?:noise|noises|sound|sounds)\b|\bwind\b.{0,20}\b(?:sound|noise|hear|out)\b|\b(?:hiss|hum|static|buzzing)\b/;

/**
 * The next sentence about the video that is open.
 * @param now.asked what she just asked, {do, seconds?}  @param now.did the wish before  @param now.count clips on the page  @param now.music there is music
 * @param now.pieces [{ id, name }] she can play
 * @returns {{ wish } | { ask, say? } | { say: string } | { tell: string } | null} `wish` for the page, `ask` opens a question, `tell` is answered from the page's state
 */
export function movieReal(content, now = {}) {
  const text = norm(content); if (!text || text.length > 160) return null;
  const answer = now.asked ? answered(text, now) : null; if (answer) return answer;
  const one = read(text, { ...now, raw: content }); if (one) return one;
  // "Cut the first 5 seconds and the last 10", "mute it and fade it out".
  const parts = text.split(/,? (?:and then|and|then) |, /).filter(Boolean); if (parts.length < 2 || parts.length > 4) return null;
  const verb = /^(?:cut|trim|take|chop|remove|delete|drop|keep)(?: off| out)?/.exec(parts[0])?.[0] ?? "", unit = / ?(?:seconds?|minutes?|secs?|mins?)\b/.exec(text)?.[0] ?? "";
  const of = parts.map((part, i) => { const tries = [part, ...(i && verb ? [`${verb} ${part}`, `${verb} ${part}${unit}`] : []), ...(i ? [`make it ${part}`] : [])]; for (const say of tries) { const got = read(say, now)?.wish ?? movieNext(say); if (got && got.do !== "cannot") return got; } return null; });
  return of.every(wish => wish && AT_ONCE.has(wish.do) && wish.do !== "both") ? { wish: { do: "both", of } } : null;
}

/** What she asked a moment ago, answered in a few words. */
function answered(text, { asked, pieces = [] }) {
  let m; const bare = kept(`^${LOOSELY}${AMOUNT}(?: (?:is fine|is good|is enough|will do|off|long|max|maximum|tops))?$`).exec(text) ?? /^()(?:about |maybe |around )?(\d+)$/.exec(text), amount = bare ? secondsIn(bare[1] || bare[2]) : 0;
  if (/^(?:head|tail|long)$/.test(asked.do) && amount > 0) return { wish: { do: asked.do === "long" ? "keepfirst" : asked.do, seconds: amount } };
  if (asked.do === "long" && /^(?:half(?: (?:of it|as long|that))?|in half)$/.test(text)) return { wish: { do: "share", value: .5 } };
  if (asked.do === "head" && (m = full(`(?:up )?(?:to|until|till) ${WHEN}`, text))) return { wish: { do: "from", at: at(m[1]) } };
  if (asked.do === "tail" && (m = full(`(?:from|after|at) ${WHEN}(?: on)?`, text))) return { wish: { do: "to", at: at(m[1]) } };
  if (asked.do === "end" && (m = full(`(?:from |off |at )?(?:the )?(${FRONT}|${BACK}|first|last)(?: ones?| of it)?`, text))) return { wish: { do: end(m[1].replace(/^very /, "")), seconds: asked.seconds } };
  if (/^(?:span|dropspan)$/.test(asked.do) && (m = full(`(?:from |between )?${WHEN} ?(?:to|until|till|and|-|–) ?${WHEN}`, text))) return { wish: { do: asked.do, at: at(m[1]), value: at(m[2]) } };
  if (asked.do === "piece") { const piece = pieceNamed(text, pieces); if (piece) return { wish: { do: "piece", value: piece.id } }; if (/^(?:any(?: of them| one)?|you (?:choose|pick|decide)|(?:i don't|don't) (?:care|mind)|surprise me|whatever(?: you (?:like|want))?|the first(?: one)?)$/.test(text) && pieces[0]) return { wish: { do: "piece", value: pieces[0].id } }; }
  // Yes and no are taken off as a run-up everywhere else, so `text` may be empty of them: see movieYes.
  return null;
}
/** A plain yes to "Shall I make it now?". */
export const movieYes = content => /^(?:yes|yeah|yep|yup|sure|ok|okay|please|do it|go ahead|go for it|please do|sounds good|of course|absolutely)(?:[, ]+(?:please|do it|go ahead|make it|save it|do|athena|thanks))*[.! ]*$/i.test(String(content ?? "").trim());
const pieceNamed = (text, pieces) => pieces.find(({ name }) => { const said = name.toLowerCase().replace(/ü/g, "u"); return kept(`\\b${said}\\b`).test(text.replace(/ü/g, "u")); });

function read(text, now) {
  const { count = 1, did = null, music = false, pieces = [], raw = "" } = now; let m;
  const is = source => full(source, text);

  // ---- more and less of what was just done ----
  if (did && (m = is(`(?:a (?:little|tiny)?(?: ?bit)?|a tad|some|${AMOUNT})? ?more(?: (?:off|please|than that))?|(?:do (?:it|that) )?(?:once more|again|one more time)|(?:that's |it's )?(?:still )?not enough|(?:it's |it is )?still too (?:long|quiet|loud|fast|slow|big)`))) {
    if (did.do === "head" || did.do === "tail") return { wish: { ...did, seconds: m[1] ? secondsIn(m[1]) : /again|once|one more/.test(text) ? did.seconds : 1 } };
    if (!m[1] && (did.do === "gain" || did.do === "speed") && did.by) return { wish: did }; if (!m[1] && did.do === "loud") return { wish: did }; if (did.do === "limit" && /big|more|enough/.test(text)) return { wish: { do: "limit" } };
  }
  if (did && is("(?:that's |that is |that was |it's |it is |a (?:little |bit )?)*too much|not (?:that|so) much|(?:that's |that was |it's )?(?:too|not) far|that(?:'s| is| was) (?:wrong|not (?:right|what i (?:meant|wanted)))|(?:i )?didn't mean (?:that|to(?: do that)?)|not that(?: one)?|put it back(?: (?:the way|like|how) it was)?|go back(?: (?:a|one) step)?|(?:bring|put|get) (?:it|that|that part) back|revert(?: it| that)?|undo(?: .{1,24})?|never ?mind(?: that)?")) return { wish: { do: "undo" } };
  if (is("redo(?: (?:it|that))?|(?:no,? )?do it again after all|put the change back")) return { wish: { do: "redo" } };

  // ---- the order of the clips ----
  const CLIP = clipOf(did?.do === "half" && count > 1), THIS = "(?:it|this(?: (?:one|clip|video))?|that(?: (?:one|clip|video))?)";
  if (is("(?:swap|switch|flip|reverse|change)(?: around)?(?: (?:the|these|those|my))?(?: order(?: of (?:them|the (?:clips|videos)|these|the 2))?| (?:2 )?(?:clips|videos|2|ones)(?: around)?| them(?: around)?)|(?:put|have) them (?:the other way (?:a)?round|in the other order)|(?:the other way (?:a)?round|wrong order)|they(?:'re| are) in the wrong order")) return { wish: { do: "swap" } };
  if (m = is(`(?:swap|switch) (?:${CLIP}) (?:and|with) (?:${CLIP})`)) return { wish: { do: "swap", clip: which(m[1], m[2]), value: which(m[3], m[4]) } };
  if (m = is(`(?:put|move|bring|place) (?:${CLIP}|${THIS}) (before|after|in front of|behind|ahead of) (?:${CLIP})`)) return { wish: { do: "beside", ...(m[1] || m[2] ? { clip: which(m[1], m[2]) } : {}), after: /after|behind/.test(m[3]), value: which(m[4], m[5]) } };
  if (m = is(`(?:put|move|bring|place|make|have|start with|begin with|open with|end with|finish with|close with|play) (?:${CLIP}|${THIS})(?: (?:go |come |to |at |in |play )*(?:(?:the )?(first|front|start|beginning|top|last|end|very end|bottom)|the (back)))?`)) {
    const lead = /^(start|begin|open|end|finish|close) with/.exec(text)?.[1], to = m[3] ?? m[4] ?? lead; if (to) return { wish: { do: "move", ...(m[1] || m[2] ? { clip: which(m[1], m[2]) } : {}), to: /first|front|start|begin|top|open/.test(to) ? "first" : "last" } };
  }
  if (m = is(`(?:move|put|shift|push) (?:${CLIP}|${THIS}) (up|earlier|forward|sooner|left|down|later|right)(?: (?:one|a (?:spot|place)|1))?`)) return { wish: { do: "move", ...(m[1] || m[2] ? { clip: which(m[1], m[2]) } : {}), by: /^(?:up|earlier|forward|sooner|left)$/.test(m[3]) ? -1 : 1 } };
  if (m = is(`(?:select|choose|pick|go to|switch to|show(?: me)?|open|work on|use|now|what about)? ?(?:${CLIP})`)) return { wish: { do: "pick", clip: which(m[1], m[2]) } };
  if (m = is(`(?:remove|delete|take out|take away|get rid of|drop|lose|leave out|throw (?:out|away)|cut(?: out)?|i don't (?:want|need|like)) (?:(${ALL})|${CLIP})(?: out)?`)) return m[1] ? { say: "Say “start over”, and I take everything off the page. Your own videos stay where they are." } : { wish: { do: "remove", clip: which(m[2], m[3]) } };
  if (m = is(`(?:duplicate|copy|repeat|double|loop) (?:${CLIP}|this (?:clip|one|video)|the (?:video|clip))(?: (?:twice|again|once(?: more)?|2 times))?|(?:duplicate|double|loop) ${IT}|repeat ${IT} (?:twice|once(?: more)?|2 times)|(?:play|show|have|run) (?:${CLIP}|${IT}) (?:twice|2 times|again after(?: it)?)|(?:make it |let it )?loop`)) return { wish: { do: "double", ...(m[1] ?? m[2] ?? m[3] ?? m[4] ? { clip: which(m[1] ?? m[3], m[2] ?? m[4]) } : {}) } };
  if (is("(?:which|what) (?:clip|one|video) (?:is|comes|goes|plays) (?:first|last|second|next)|(?:what|which) order (?:are they|is it|are the (?:clips|videos)) in|what(?:'s| is) the order|how many (?:clips|videos)(?: (?:are (?:there|here|in (?:it|here))|do (?:i|we) have|is it))?|what(?:'s| is) (?:in it|on the page)")) return { tell: "order" };

  // ---- one clip or all of them, and then any wish about "it" ----
  const all = kept(`(?:^|\\b)(?:${ALL})(?![\\w-])`).exec(text), single = all ? null : kept(`(?:^|\\b)(?:${CLIP})(?![\\w-])`).exec(text);
  if (all || single) { const rest = text.replace((all ?? single)[0], "it").replace(/\b(?:sound|audio|volume) of it\b/, "sound"), got = read(rest, { ...now, count: 1, did: null }) ?? (wish => wish && { wish })(movieNext(rest)); if (got?.wish && !/^(?:make|save|only|again|undo|cannot|both|add)$/.test(got.wish.do)) return { wish: { ...got.wish, clip: all ? "all" : which(single[1], single[2]) } }; if (got?.ask) return { ...got, clip: all ? "all" : which(single[1], single[2]) }; if (got) return got; }

  // ---- cutting ----
  if (is(`(?:cut|trim|clean up|fix|tidy) (?:both|the) ends${OF}|(?:cut|trim) (?:off )?the (?:beginning|start|front) and(?: the)? (?:end|back)${OF}`)) return { say: "Tell me how much of each, one after the other: “cut the first 5 seconds”, then “cut the last 5 seconds”." };
  if (m = is(`${CUT}${OUT} (?:the )?(${FRONT})${OUT}${OF}|${CUT}${OUT} ${IT} (?:at|from) the (beginning|start|front)|the (beginning|start|intro) is (?:much |way )?too long`)) return { ask: { do: "head" } };
  if (m = is(`${CUT}${OUT} (?:the )?(${BACK})${OUT}${OF}|${CUT}${OUT} ${IT} (?:at|from) the (?:end|back)|the (?:end|ending) is (?:much |way )?too long|(?:cut|trim) ${IT} (?:off )?at the end`)) return { ask: { do: "tail" } };
  if (m = is(`${CUT}${OUT} (?:the )?(first|last) ${AMOUNT}${OUT}${OF}`)) return { wish: { do: end(m[1]), seconds: secondsIn(m[2]) } };
  if (m = is(`${CUT}${OUT} ${LOOSELY}${AMOUNT}${OUT} ?(?:of|from|off|off of|at)? ?(?:the )?(beginning|start|front|end|back)${OF}`)) return { wish: { do: end(m[2]), seconds: secondsIn(m[1]) } };
  if (m = is(`${CUT}${OUT} ${LOOSELY}${AMOUNT}${OUT}${OF}|(?:make|cut|trim) ${IT} ${LOOSELY}${AMOUNT} shorter|(?:shorten|trim|cut) ${IT} by ${LOOSELY}${AMOUNT}`)) return { ask: { do: "end", seconds: secondsIn(m[1] ?? m[2] ?? m[3]) } };
  if (m = is(`(?:${CUT} a (?:little|bit|tiny bit|little bit)(?: more)?|a (?:little|bit|tiny bit|little bit) more)${OUT} ?(?:of|from|off|off of|at)? ?(?:the )?(beginning|start|front|end|back)${OF}`)) return { wish: { do: end(m[1]), seconds: 1 } };
  if (m = is(`(?:i |we )?(?:only |just )?(?:want|need|keep|use|leave|like|give me) (?:only |just )?(?:me )?(?:the )?(first|last) ${AMOUNT}${OF}|(?:only|just) the (first|last) ${AMOUNT}|${CUT} everything (?:but|except)(?: for)? the (first|last) ${AMOUNT}`)) return { wish: { do: end(m[1] ?? m[3] ?? m[5]) === "head" ? "keepfirst" : "keeplast", seconds: secondsIn(m[2] ?? m[4] ?? m[6]) } };
  if (m = is(`(?:${CUT}|stop)${OUT} (?:everything|all|the rest|all of it|anything|what comes|whatever comes|${IT})${OUT} (after|past|beyond|from|before|until|till|up to) ${WHEN}(?: (?:on|onwards?|forward|to the end))?${OF}`)) { if (!/ (?:to|and|until) /.test(m[0].replace(/up to|to the end/, ""))) return { wish: { do: /^(?:after|past|beyond|from)$/.test(m[1]) ? "to" : "from", at: at(m[2]) } }; }
  if (m = is(`(?:(?:cut|stop|end|finish|close)(?: ${IT})?(?: off| out)?|(?:make|have|let) ${IT} (?:stop|end|finish)|${IT} should (?:stop|end|finish)) (?:at|after) ${WHEN}`)) return { wish: { do: "to", at: at(m[1]) } };
  if (m = is(`(?:(?:start|begin)(?: ${IT})?|(?:make|have|let) ${IT} (?:start|begin)|${IT} should (?:start|begin)) (?:at|from|after) ${WHEN}|(?:start|begin)(?: ${IT})? ${LOOSELY}${AMOUNT} in`)) return { wish: { do: "from", at: at(m[1] ?? m[2]) } };
  if (m = is(`(?:(?:make|have|let) ${IT} )?(start|begin|end|stop|finish)(?: ${IT})? ${LOOSELY}(?:(?:a (?:little |tiny )?(?:bit )?)|${AMOUNT} )(earlier|sooner|later)|(?:(?:make|have|let) ${IT} )?(start|begin|end|stop|finish)(?: ${IT})? (earlier|sooner|later)`)) {
    const edge = /^(?:start|begin)$/.test(m[1] ?? m[4]) ? "from" : "to", later = (m[3] ?? m[5]) === "later", seconds = m[2] ? secondsIn(m[2]) : 1; return { wish: later === (edge === "from") ? { do: edge === "from" ? "head" : "tail", seconds } : { do: "give", at: edge, seconds } };
  }
  const SPAN = `(?:from |between )?${WHEN} ?(?:to|until|till|through|and|-|–) ?${WHEN}`;
  if (m = is(`(?:(?:i |we )?(?:only |just )?(?:want|need|keep|use) ?(?:only |just )?|only |just )(?:the (?:part|bit|piece|section) )?${SPAN}${OF}|cut(?: ${IT})? from ${WHEN} (?:to|until|till) ${WHEN}`)) return { wish: { do: "span", at: at(m[1] ?? m[3]), value: at(m[2] ?? m[4]) }, ...(m[3] && { also: "I kept what is between those two moments. To take it out instead, say “undo that”, then “cut out”, and the two moments." }) };
  if (m = is(`(?:${CUT}|edit)${OUT} (?:(?:the|that) (?:part|bit|piece|section|stuff) |everything )?${SPAN}${OUT}${OF}|i don't (?:want|need|like) (?:the part )?${SPAN}`)) return { wish: { do: "dropspan", at: at(m[1] ?? m[3]), value: at(m[2] ?? m[4]) } };
  if (is(`(?:i |we )?(?:only |just )?(?:want|need|keep|use|like)? ?(?:only |just )?the (?:middle(?: part| bit)?|best (?:part|bit)|good (?:part|bit)|part (?:where|when|with) .{2,50})${OF}`)) return { ask: { do: "span" }, say: "Tell me from when to when, like “0:10 to 0:20”. The times stand on the page." };
  if (is(`${CUT}${OUT} (?:the|that|this|a|some) (?:(?:boring|bad|silent|quiet|empty|shaky|dark|long|awkward|blurry|unneeded|dull) )*(?:parts?|bits?|pieces?|sections?|stuff|middle)(?: (?:part|bit))?(?: (?:where|when|with|in the middle).{0,60})?${OUT}${OF}|${CUT} (?:something|a (?:part|piece|bit)) out${OF}`)) return { ask: { do: "dropspan" }, say: "I can't see what happens in it, so tell me from when to when, like “0:10 to 0:20”. I take that part out." };

  // ---- how long ----
  if (is(`(?:make|cut|trim|shorten) ${IT} (?:to |down to |by )?(?:half as long|half(?: the (?:length|time|size))?|half (?:of )?(?:its|the) length)|(?:make|cut) ${IT} half as long as (?:it is|now|before)|(?:keep|use) (?:only |just )?(?:the first )?half(?: of ${IT})?`)) return { wish: { do: "share", value: .5 } };
  if (is(`(?:make|get|cut|trim) ${IT} (?:a (?:bit|little|lot) |much |way )?(?:shorter|down|down a (?:bit|little))|(?:shorten|trim|cut) ${IT}(?: a (?:bit|little))?|${IT}(?:'s| is| needs to be| has to be| should be| must be) (?:still |just )?(?:a (?:bit|little|lot) |much |way |far )?(?:too long|shorter)|(?:too long|shorter)`)) return { ask: { do: "long" } };
  if (is(`(?:make|have) ${IT} (?:a (?:bit|little|lot) |much )?longer|${IT}(?:'s| is) (?:a (?:bit|little) |much |way )?too short`)) return { say: "It can't be longer than what was filmed. You can slow it down, play it twice, or add another video." };
  if (m = is(`(?:(?:make|get|cut|trim|bring|shorten|have) ${IT} (?:down )?(?:to )?(?:be )?|${IT} (?:has to|needs to|must|should|can only) be )?(?:(?:under|at most|no (?:more|longer) than|max(?:imum)?|less than|up to|exactly) )?${LOOSELY}${AMOUNT}(?: long| max| maximum| at most)?`)) return !/^(?:make|get|cut|trim|bring|shorten|have|under|at most|no |max|less|up to)|\b(?:be|long|max|maximum)\b/.test(text) ? null : { wish: { do: "keepfirst", seconds: secondsIn(m[1]) } };

  // ---- out of the dark and back ----
  if (/\b(?:fad(?:e|es|ing)|dissolves?|cross-?fad(?:e|es|ing)|transitions?)\b|^(?:make|have) the (?:cuts?|changes?) (?:start and end )?(?:softly|softer|smooth(?:er|ly)?)$/.test(text) && text.length < 90 && /^(?:add|put|make|do|give|have|let|use|i want|with|without|no|remove|turn off|take|get rid of|lose|stop|don't|fades?|cross-?fade|dissolve|smooth|transitions?|start|end|it (?:should|needs)|a fade)\b/.test(text)) {
    if (/\b(?:music|song)\b/.test(text)) return { say: "The music already begins softly and fades out when the video ends." };
    return { wish: { do: "soft", value: !/^(?:no|remove|without|turn off|take (?:out|off|away)|get rid of|stop|don't|lose)\b|\bno fad/.test(text) } };
  }

  // ---- the music ----
  const LIKE = "(?:your|one of your|some of your|something (?:that )?you|any of your)";
  if (is(`(?:the )?music (?:is |'s )?(?:still )?(?:drown(?:s|ing)|cover(?:s|ing)|(?:much |way |a bit |a little )?too loud).{0,40}|(?:i |you |we )?(?:can't|cannot|can hardly|can barely|couldn't) hear .{2,40} (?:over|because of|with) the music|(?:turn|bring) the music (?:way |a (?:bit|little) )?down(?: a (?:bit|little|lot))?|(?:make the |lower the )(?:music|song)(?: (?:a (?:bit|little|lot) |much )?(?:quieter|softer|lower))?|less music`)) return { wish: { do: "loud", value: -20 } };
  if (is("(?:the )?(?:music|song) (?:is |'s )?(?:still )?(?:much |way |a bit |a little )?too (?:quiet|low|soft)|(?:i |you )?(?:can't|cannot|can hardly|can barely) hear the (?:music|song)|(?:turn|bring) the (?:music|song) (?:way |a (?:bit|little) )?up(?: a (?:bit|little|lot))?|make the (?:music|song) (?:a (?:bit|little|lot) |much )louder")) return { wish: { do: "loud", value: 20 } };
  if (is(`(?:keep|only|just|leave)(?: only| just)? the music(?:,? (?:but|and) (?:mute|silence|no|not|without|turn off) .{2,40})?|only (?:the )?music(?:,? no (?:talking|voices|other sound))?|(?:mute|silence) everything (?:but|except)(?: for)? the music`)) return { wish: { do: "sound", value: false, clip: "all" } };
  if (is("(?:start|begin|bring in|have|make) the (?:music|song) (?:start |begin |come in )?(?:later|earlier|at .{1,20}|after .{1,20}|in the middle|only at .{1,20})")) return { say: "The music always begins with the video and goes round until it ends. I can't start it later. Kdenlive can, and it is free: say “get Kdenlive”." };
  const piece = pieceNamed(text, pieces); if (piece && is(`(?:(?:add|use|put|play|try|take|choose|pick|have|with)(?: in| on)? )?(?:the )?(?:music |song |piece )?.{3,24}?(?: (?:as (?:the )?(?:music|song)|under (?:it|this|the video)|to it|for it|on it|in it))?`)) return { wish: { do: "piece", value: piece.id } };
  if (is(`(?:add|use|put|play|pick|choose|take|try|have)(?: in| on)? ${LIKE}(?: own)? ?(?:music|songs?|pieces?|play|have|can play|made|make)?(?: (?:under|on|in|to|for|with) ${IT})?|(?:what|which) (?:music|songs?|pieces?) (?:do you have|can you play|can i (?:use|choose|pick|have))(?: for (?:it|this))?|i don't have (?:any |a )?(?:music|songs?)(?: (?:file|of my own))?|(?:add|put|use) (?:some )?(?:free|calm|happy|soft|sad|piano|classical|relaxing|cheerful) (?:music|song|piano)(?: (?:under|on|in|to|for|with) ${IT})?`)) return { ask: { do: "piece" } };

  // ---- her voice, and the owner's ----
  if (m = is(`(?:move|put|start|begin|have|make) (?:your |the |her )?(?:voice|words|narration|talking|speaking)(?: (?:start|begin|come in))? (?:to|at|after|from) (?:(the (?:very )?(?:end|start|beginning|front))|${WHEN})|(?:start|begin) (?:talking|speaking) (?:at|after|from) (?:(the (?:end|start|beginning))|${WHEN})|say (?:it|that) at (?:(the (?:very )?(?:end|start|beginning))|${WHEN})`)) { const place = m[1] ?? m[3] ?? m[5], when = m[2] ?? m[4] ?? m[6]; return { wish: { do: "voiceat", value: place ? /end$/.test(place) ? "end" : 0 : secondsIn(when) } }; }
  if (is(`(?:add|put|record|use|lay|have)(?: in)? my (?:own )?(?:voice(?: ?-?over)?|narration|words)(?: (?:to|on|over|in) ${IT})?|(?:i )?(?:talk|speak|narrate) over ${IT}(?: myself)?|record (?:myself|me)(?: .{0,30})?`)) return { say: "I can't record you into a video. I can speak the words for you: tell me “say: welcome to our home”, with your own words." };

  // ---- its own sound ----
  const OWN = "(?:(?:the |its |his |her |their )?(?:own |original |video'?s? )?(?:sound|audio|volume|voices?|talking|speech|people|video sound|sound (?:of|on|in) (?:it|the (?:video|clip)))|what (?:he|she|they)(?:'s|'re| is| are)? say(?:s|ing)?)", LITTLE = "a (?:little|tiny)?(?: ?bit)? ?|slightly |a tad ", LOT = "much |a lot |way |far ";
  if (NOISE.test(text) && !/\b(?:recordings?|audio files?|memo|photos?)\b/.test(text) && /\b(?:remove|take|get|cut|clean|reduce|filter|less|there's|there is|too much|hear|without|fix)\b/.test(text)) return { say: "I can't take only the noise out of a video. I can make it quieter, or silence it and put music under it: say “mute it”, then “add music”." };
  if (is(`(?:make|put|set|turn|bring) (?:${OWN}|${IT}|the volume) (?:back )?(?:to |at )?(?:normal|the way it was|as it was|as loud as (?:it was|before))(?: (?:volume|again|loudness))?|normal volume`)) return { wish: { do: "gain", value: 1 } };
  const turned = is(`(?:make|have|get|turn|bring|crank|put) (?:${OWN}|${IT}) (?:back )?(${LITTLE}|${LOT}|twice as |\\d+ times (?:as )?)?(louder|loud|up|quieter|softer|down|lower)(?: (${LITTLE.trim()}|a lot|a bit|a little|some))?|(?:turn|bring|crank) (up|down) ${OWN}(?: a (?:bit|little|lot))?|(raise|increase|boost|lower|reduce|decrease|soften) ${OWN}(?: a (?:bit|little|lot))?|(${LITTLE}|${LOT})?(louder|quieter|softer)`);
  if (turned && !/\b(?:upside|size)\b/.test(text)) {
    const way = turned[2] ?? turned[4] ?? turned[5] ?? turned[7], up = /^(?:loud|up|raise|increase|boost)/.test(way), some = [turned[1], turned[3], turned[6], text].join(" "), little = /\b(?:a (?:little|bit|tiny|tad)|slightly)\b/.test(some), lot = /\b(?:much|a lot|way|far|3 times|4 times)\b/.test(some);
    // "Turn it down" right after the music came in is about the music.
    if (music && /^(?:turn|bring|make) it |^(?:a (?:bit|little) )?(?:louder|quieter|softer)$/.test(text) && /^(?:loud|song|piece)$/.test(did?.do ?? "song")) return { wish: { do: "loud", value: up ? 20 : -20 } };
    return { wish: { do: "gain", by: up ? little ? 1.5 : lot ? 4 : 2 : little ? .7 : lot ? .25 : .5 } };
  }
  if (is(`(?:${OWN}|${IT})(?:'s| is| are|'re) (?:still )?(?:${LITTLE}|${LOT})?(?:too |not loud enough|hard to hear|very |really |so )(?:quiet|low|soft)?|(?:i |you |we )?(?:can't|cannot|can hardly|can barely|couldn't) (?:really )?hear (?:${OWN}|${IT}|him|her|them|anything|anyone|what .{2,30})(?: (?:at all|very well|talking|speaking))?`) && !/too$/.test(text)) return { wish: { do: "gain", by: 2 } };
  if (is(`(?:${OWN}|${IT})(?:'s| is| are|'re) (?:still )?(?:${LITTLE}|${LOT})?too loud|too loud`)) return { wish: { do: "gain", by: .5 } };
  if (is(`(?:i )?don't (?:want|need)(?: any| the| its)? (?:sound|audio)(?: (?:in|on) ${IT})?|(?:make|have|keep) ${IT} silent|(?:turn|switch) (?:the |its )?(?:sound|audio|volume) (?:all the way )?off|(?:get rid of|lose|kill|cut|drop) (?:the |its |all )?(?:the )?(?:own |original )?(?:sound|audio|talking|voices)(?: (?:of|from|in) ${IT})?`)) return { wish: { do: "sound", value: false } };

  // ---- shape and place ----
  const USED = "(?:tik ?tok|(?:instagram|insta|ig|facebook|youtube)? ?(?:reels?|stor(?:y|ies)|shorts?)|snapchat|(?:a |my |the )?phones?|instagram|insta)", SHOWN = "(?:youtube|(?:the |my |our |a )?(?:tv|television|big screen|computer|laptop|pc|projector|monitor))";
  if (m = is(`(?:make|get|have|save|format|size|shape|turn) (?:${IT}|one)(?: (?:ready|fit|work|right|good|suitable|look (?:good|right)|so it fits|in(?:to)? the right (?:shape|format|size)|(?:tall|vertical|wide|horizontal)))* (?:for|on|to fit(?: on)?) (?:(${USED})|(${SHOWN}))`)) return { wish: { do: "shape", value: m[1] ? "tall" : "wide" } };
  if (m = is(`(?:post|put|upload|share) ${IT} (?:on|to) (tik ?tok|instagram|facebook|youtube|snapchat|twitter|x|whatsapp)`)) return { say: "I don't post anything for you. Say “save it”, then choose the file there yourself. For TikTok and Instagram, “make it tall” fits best, for YouTube “make it wide”." };
  if (is(`make ${IT} (?:ready|right|good|fit|work) for (?:facebook|twitter|x|whatsapp|email|messages?)`)) return /email|whatsapp|message/.test(text) ? { wish: { do: "limit", ...(/whatsapp/.test(text) && { value: 16 }) } } : { say: "It takes the video as it is. For a story, say “make it tall”." };
  if (is(`crop ${IT}(?: (?:in|closer|tighter))?|(?:cut|crop|trim)(?: off)? (?:the )?(?:sides?|edges?|top|bottom|left(?: side)?|right(?: side)?|black bars)(?: (?:off|out))?${OF}|(?:get rid of|remove) the (?:black )?(?:bars|borders|edges)${OF}`)) return { say: "I can't cut away the edges of the picture. I can make it tall, wide or square, and the whole picture stays in it." };
  if (is(`(?:add|put in|put|use|insert)(?: in)? (?:an? |some |my |the |this )?(?:photos?|pictures?|images?)(?: (?:to|in|into|on|at) (?:${IT}|(?:the )?(?:start|beginning|end|front|middle)))?`)) return { say: "Only videos go in here, no photos. For photos, “make a photo collage” puts them on one page." };

  // ---- making, seeing and keeping it ----
  if (is(`(?:(?:play|watch|preview|see|show(?: me)?|view) ${IT}|play|preview|show me)(?: (?:first|to me|before (?:i|we|you) save(?: it)?|again|from the start))*|(?:what|how) does ${IT} look(?: like)?(?: now| so far)?|(?:let me|i want to|i'd like to) (?:see|watch)(?: ${IT})?(?: first)?|(?:see|look at|check)(?: ${IT})? (?:first|before (?:i|we|you) save(?: it)?)|(?:let me )?see (?:what|how) ${IT} looks?(?: like)?`)) return { tell: "play" };
  if (is("pause(?: it| the video)?|stop (?:playing|the video)")) return { tell: "pause" };
  if (is(`(?:stop|cancel|abort)(?: (?:it|that|making it|the video))?`)) return { tell: "stop" };
  if (is(`(?:put|stitch|glue) (?:it|them|everything) together|(?:make|create|build|finish|render|export|do) (?:the|my) (?:finished |final |whole )?(?:video|movie|film)|(?:go|go ahead|start|do it|finish it(?: up)?|i'm ready|ready|render|export it)`)) return { wish: { do: "make" } };
  if (is("(?:that(?:'s| is)|it(?:'s| is)|this is|looks?|sounds?|that looks|it looks) (?:all|it|good|great|perfect|fine|right|wonderful|nice|better|what i (?:want(?:ed)?|need(?:ed)?)|good (?:enough|now|like that))|i(?:'m| am) happy with (?:it|that)|i like (?:it|that)|i love it|that will do")) return { tell: "good" };
  if (is(`how (?:big|large|heavy) (?:is|will|would) (?:${IT}|the file)(?: be)?|what(?:'s| is| will be) the (?:file )?size(?: be)?|how many (?:mb|megabytes|megs|gigs)(?: is (?:it|that))?`)) return { tell: "size" };
  if (is(`(?:is ${IT} (?:small|short) enough|will ${IT} fit|does ${IT} fit|can i) (?:to |for |in |into |on )?(?:send|e-?mail|an e-?mail|whats ?app|a text|text|a message)(?: ${IT})?(?: .{0,24})?`)) return { tell: "fits" };
  if (is("how long (?:will|does|is) (?:it|this|that) (?:take|going to take|gonna take)(?: to (?:make|finish|be ready))?|how much longer|how long (?:until|till) (?:it's|it is) (?:done|ready|finished)|is (?:it|the video) (?:done|ready|finished|made)(?: yet)?|are you (?:done|finished)(?: yet)?|how far (?:are you|along (?:is it|are you))|are we there yet|what(?:'s| is) taking so long")) return { tell: "done" };
  if (is("where (?:did (?:it|the video|you (?:put|save) (?:it|the video)) go|did you (?:put|save) (?:it|the video)|is (?:it|the video|the file|my video)(?: saved| now)?|does it go|can i find (?:it|the video))|did (?:it|you) save(?: it)?|is it saved|was it saved")) return { tell: "where" };
  if (is(`(?:did|does|will|do) (?:you|it|this|that) (?:change|touch|delete|overwrite|ruin|mess up|affect|edit|replace|lose) (?:my |the )?(?:original|own|real|old|first)?(?: ?(?:videos?|files?|ones?|clips?))?|is (?:my|the) (?:original|old|own)(?: (?:video|file|one|clip))? (?:still (?:there|ok|okay|safe)|safe|gone|ok|okay|changed)|(?:do|will) i (?:still have|lose|keep) (?:my |the )?(?:original|old one|own video).{0,20}`)) return { tell: "original" };
  if (is(`(?:send|e-?mail|text) ${IT}(?: .{0,24})?`) && /\b(?:can|could) i\b/i.test(raw)) return { tell: "fits" };
  if (m = is(`(?:send|e-?mail|text|share|airdrop|get) ${IT} (?:to|with|on|onto) (.{2,40})|e-?mail ${IT}|send ${IT}`)) return { tell: /phone|tablet|ipad|laptop/.test(m[1] ?? "") ? "tophone" : "send" };
  if (m = is(`what (?:can|could) (?:you|i|we) do (?:here|with (?:it|this|my video)|to (?:it|this|my video)|on this page)|what (?:do|should|can) i do(?: now| next| first| here)?|(?:now what|what now)|how does (?:this|it) work|how do i use (?:this|it)|how do i (cut|trim|shorten|join|merge|add|put|save|make|turn|rotate|mute|split|finish|slow|speed)(?: (?:it|this|that|them|(?:the|my|a|another|two|2) (?:\\w+ )?(?:videos?|clips?|beginning|start|end|middle|part|sound|song|voice)|music|your voice))(?: (?:in|on|to|into|from|off|under|over) (?:it|this|that|(?:the|my) (?:video|clip)|half|2)| up| down| together| out| around| shorter| faster| slower| louder)?|i don't know what to do`) && (/^how|^what (?:can|could)|^now|what now|^i don't/.test(text) || /\b(?:now|next|first|here)\W*$/i.test(raw))) return { tell: "help", about: m[1] ?? "" };
  // "Add music to it" and "add your voice to it" read like "add a name to it", and the older words know them.
  return CANNOT.test(text) && (movieNext(text)?.do ?? "cannot") === "cannot" ? { wish: { do: "cannot" } } : null;
}

// ---- said in the chat, with no video open yet ----
const NAMED = kept("\\b(?:(?:an?|the|this|that|my|our|one of my|some of my) )?(?:(?:phone|iphone|android|home|holiday|vacation|birthday|wedding|family|short|long|little|old|new|whole|mp4|mov) )*(?:videos?|clips?|footage)(?: (?:file|i (?:made|took|shot|filmed|recorded)|from my phone|on my (?:pc|computer|phone)))?(?![\\w-])");
const NOT_THIS = /\bvideo ?(?:calls?|chats?|games?|gaming|meetings?|conferenc\w*|cards?|store|doorbell|camera)\b|\bmusic videos?\b|\byou ?tube videos?\b|\b(?:paper|hair|toe ?nail|money|binder|sound|movie|news) clips?\b|\bclips? (?:my|his|her|the (?:nails|coupon|dog|hedge|wings))\b|\b(?:how long|remind|calendar|write|script|essay|idea|title for|name for)\b|^(?:watch|find|search|look up|play|open|show|summari[sz]e|explain|what|who|when|where|why)\b|\bvideos? (?:of|about|on|for) (?!my |our |the |it\b)|\b(?:make|create|generate)(?: me)? (?:an? )?(?:\w+ ){0,3}video (?:of|about|showing|where|with)\b/;
const PHOTOS = /\b(?:photos?|pictures?|pics?|images?|snapshots?)\b/;
/**
 * A video of the owner's own, asked about in everyday words.
 * @returns {{ focus: string, next?: object, own?: true, say?: string } | null} as parseMovieRequest, or with a sentence of its own
 */
export function movieAlone(content, { pieces = [] } = {}) {
  const text = norm(content); if (!text || text.length > 170 || /\n/.test(String(content).trim())) return null; let m; const is = source => full(source, text);
  if (PHOTOS.test(text) && /\b(?:videos?|movies?|slide ?shows?)\b/.test(text)) {
    if (is("(?:make|create|turn|put|build|do)(?: me)? (?:an? |my |our |these |the |some )?.{0,30}?(?:photos|pictures|pics|images)(?: .{0,30}?)? (?:in(?:to)?|as) (?:an? )?(?:\\w+ )?(?:video|movie)(?: .{0,30})?|(?:make|create|build|do)(?: me)? (?:an? )?(?:\\w+ )?(?:video|movie|slide ?show video) (?:from|out of|with|of|using) (?:all )?(?:my |our |some |these |the )(?:\\w+ )?(?:photos?|pictures?|pics?|images?)(?: .{0,40})?")) return { focus: "none", say: "I can't make a video out of photos. I can join and cut videos you filmed, and “make a photo collage” puts your photos on one page." };
    if (!/\bfrom (?:my|a|the|this) video\b|\bof (?:my|a|the|this) video\b/.test(text)) return null;
  }
  const filmed = /\b(?:i|we|my \w+) (?:just |recently )?(?:filmed|videotaped|video(?:ed|'d))\b/.test(text);
  // "Crop" is said for shorter as often as for smaller, so the page opens and both can be done there.
  if (!filmed && !NAMED.test(text) || NOT_THIS.test(text) || /^crop\b/.test(text)) return null;
  const FILMED = "(?:i|we|my \\w+) (?:just |recently )?(?:filmed|recorded|shot|took|made|have|got|want|need)\\b.{0,70}?\\b";
  if (is(`.{0,90}?(?:too|very|really|so) (?:big|large|heavy|long) (?:to|for) (?:send|e-?mail|text|share|attach|upload|an e-?mail|whats ?app|discord|gmail|post)\\b.{0,40}|.{0,40}?(?:send|e-?mail|text) .{2,50} but (?:it's|it is|the file is) too (?:big|large|long)(?: .{0,20})?|(?:make|get) .{0,30} (?:smaller|small enough)(?: .{0,8}(?:so|to|for|because).{2,50})?|.{0,60} won't (?:send|upload|attach|go through)(?: .{0,40})?`)) return { focus: "limit", next: { do: "limit", ...(/whats ?app/.test(text) ? { value: 16 } : /discord/.test(text) ? { value: 10 } : {}) }, ...own(text) };
  if (is(`.{2,60} (?:won't|doesn't|does not|will not|can't|isn't) (?:play|open|work|run|playing|opening)(?: .{0,50})?|(?:convert|change|turn|save) .{2,50} so (?:that )?(?:it|i|they|he|she|my) .{2,60}|(?:fix|convert|change) .{2,40} (?:to|in(?:to)?) (?:a )?(?:different|another|normal|the right|usual) (?:format|file|type).{0,20}`)) return { focus: "save", say: "I can save it again as an MP4, which nearly everything plays. Choose your video, then press Make the video." };
  if (is(`(?:make|create|put|combine|turn|join|edit|get) (?:me )?(?:(?:an?|one|a single) (?:\\w+ )?(?:video|movie|film) (?:from|out of|of|with) (?:all )?(?:of )?(?:these|those|my|our|the|some|several|\\d+) (?:\\w+ )?(?:clips|videos)|.{0,30}(?:clips|videos) (?:together|in(?:to)? (?:one|a single|1|a) .{0,20}))|${FILMED}(?:clips|videos)\\b.{0,30}\\b(?:together|one video|joined|combined|in one|into one)\\b.{0,20}`)) return { focus: "join", ...own(text) };
  if (is(`(?:split|cut|divide|break|chop) .{2,40} (?:in|into|up into) (?:\\d+|several|many|smaller|short|equal|a few|parts of|pieces of|separate)\\b.{0,40}|(?:split|cut|divide|break) .{2,40} (?:in|into) (?:parts|pieces|files|clips)(?: of .{2,20})?`) && !/(?:into|in) 2(?: |$)/.test(text)) return { focus: "trim", say: "I make one file at a time. Choose your video, say “keep the first 30 seconds” and save it, then “undo that” and take the next part, like “keep 0:30 to 1:00”." };
  if (is(`(?:replace|change|swap|switch) (?:the |its )?(?:music|song|sound|audio)(?: .{0,10})? (?:in|on|of|from|under|behind) .{2,40}`)) return { focus: "music", next: { do: "sound", value: false }, ...own(text), say: "The music in a finished video is one with its other sounds. So I silence the video, and you choose another song for under it. Choose your video first." };
  if (is(`(?:remove|delete|take out|take off|get rid of|strip|turn off) (?:the |its |all )?(?:music|song|background music)(?: out)? (?:from|of|in|on|off|out of) .{2,40}`)) return { focus: "trim", next: { do: "sound", value: false }, ...own(text), say: "The music in a finished video is one with its other sounds, so I silence all of it. Choose your video first." };
  if (NOISE.test(text) && /\b(?:remove|take|get|cut|clean|reduce|filter|there's|there is|too much|hear|without|fix|lot of)\b/.test(text)) return { focus: "none", say: "I can't take only the noise out of a video. I can make its sound quieter, or silence it and put music under it. Say “mute my video” or “add music to my video”." };
  if (is(`(?:blur|hide|cover|pixelate|censor) .{0,30}?(?:faces?|license plates?|people|persons?|names?|address)\\b.{0,20} (?:in|on|from) .{2,30}`)) return { focus: "none", say: "I can hide faces in a photo, not in a video. Kdenlive can do it in a video, and it is free: say “get Kdenlive”." };
  if (is(`.{0,60}?(?:get|want|need|take|save|pull|have) .{0,16}?(?:just |only )?the (?:sound|audio|music|song)(?: .{0,10})? (?:from|of|off|out of|in) .{2,40}`)) return { focus: "sound" };
  if (is("(?:add|put|attach|stick) (?:another|a second|one more|an extra) (?:videos?|clips?) (?:to|on|after|behind|onto) .{2,40}")) return { focus: "join" };
  // A story first, then the wish: "I filmed my daughter's recital and want to cut out the beginning".
  const wishes = [text, ...[/\b(?:and|but|so|because) (?:now )?(?:(?:i|we)(?:'d| would)? )?(?:want|need|like|have) to (.{6,90})$/, /\b(?:can|could) you (.{6,90})$/, /\bi (?:want|need|have) to (.{6,90})$/, /(?:[,.!] |\b(?:and|but|so|because) )((?:my|the|this|that|it)\b.{6,90})$/].map(form => form.exec(text)?.[1]).filter(Boolean)];
  for (const wish of wishes) {
    const about = wish.replace(NAMED, "it").replace(/^(?:i have|i've got|there's) it (?:that's|that is|which is|that) /, "it's ").replace(/^(the (?:sound|audio|volume)) (?:on|in|of) it\b/, "$1").replace(/^there(?:'s| is) (?:no|hardly any|barely any) (?:sound|audio) .*/, ""), got = about && (movieReal(about, { count: 1, pieces }) ?? (next => next && { wish: next })(movieNext(about))); if (!got) continue;
    if (got.wish?.do === "cannot") return { focus: "cannot" };
    if (got.wish && (AT_ONCE.has(got.wish.do))) { const { clip, ...next } = got.wish; return { focus: FOCUS[next.do] ?? "trim", next, ...own(text) }; }
    if (got.wish?.do === "piece") return { focus: "music" };
    if (got.wish) continue;
    if (got.ask?.do === "piece") return { focus: "music" }; if (got.ask) return { focus: "trim" };
    if (got.say) return { focus: "none", say: got.say };
  }
  return null;
}
const FOCUS = { turn: "turn", speed: "speed", limit: "limit" }, own = text => /\b(?:my|this|that|the|our) (?:\w+ ){0,3}(?:videos?|clips?)\b/.test(text) ? { own: true } : {};
