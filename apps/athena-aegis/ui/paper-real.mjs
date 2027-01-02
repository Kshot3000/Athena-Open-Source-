/**
 * PAPER-REAL-1: photos and PDFs as people really ask. "Page 2 is upside down,
 * can you fix it", "where do I sign", "crop off the left side", "how big is
 * it", "when was this taken". A sentence comes back in the words the readers
 * of PDF pages and Photos know, as a wish for the page, or as { say }, where
 * the honest answer is that she can't. Fixed rules, no model, no DOM.
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { parseCutRequest } from "./cut-source.mjs";
import { parseFaceRequest } from "./face-source.mjs";
import { parseFixRequest } from "./fix-source.mjs";
import { parsePdfRequest } from "./pdf-source.mjs";

const NUMBER = "(?:\\d{1,3}(?:st|nd|rd|th)?|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|last|one|two|three|four|five|six|seven|eight|nine|ten)";
const PAGE = `(?:(?:the )?(?:pages?|sheets?) (?:number )?${NUMBER}(?:(?:,| ?-| to| and| through|,? and) ${NUMBER})*|the ${NUMBER}(?: ${NUMBER})? (?:pages?|sheets?|one))`;
const LEAD = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|then|and|also|athena|oh|no|yes|yeah|wait|actually|hmm|great|perfect|nice|cool|thanks|thank you|alright|maybe|just)[,.! ]+)+(?=\S)/i;
const ASK = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please |just |maybe |also )*|(?:i|we)(?:'d like| would like| want| need)(?: you)? to |let's |let me |go ahead and |how (?:do|can) i |is there a way to |please |just )+(?=\S)/i;
/** "… can you fix it", "… so I can email it" behind what is wrong. */
const FIX_TAIL = /[,.;!?]* (?:so |and |but )?(?:(?:can|could|would|will) you (?:please )?)?(?:fix|correct|turn|rotate|flip|straighten) (?:it|that|this|them)(?: for me)?(?: please)?$/i;
const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|now))*[.?!\s]*$/i, "").replace(/\bits (?=(?:still |too |all |way |so |really |a bit |a little )?(?:sideways|upside|crooked|blurry|too|dark|bright|backwards|tilted|really|still|way)\b)/i, "it's ");
/** The sentence without its run-up, and its plain order. */
const plain = content => { let text = flat(content), was; do { was = text; text = text.replace(LEAD, "").replace(ASK, ""); } while (text !== was); return text; };
const say = words => ({ say: words });
const GOOD = /^(?:(?:that|it)(?:'s| is| looks?) )?(?:(?:so |much |way |a lot )?better|perfect|good|great|nice|beautiful|lovely|awesome|amazing|just right|looks? (?:good|great|nice|better|perfect))$/i;

/** A place for page numbers: the page knows three. */
const spot = words => /top/.test(words) ? /left|middle|cent/.test(words) ? "" : "top" : /left/.test(words) ? "" : /right/.test(words) ? "right" : /bottom|middle|cent/.test(words) ? "middle" : "";

/**
 * What is said of the PDF on its page.
 * @param numbered whether the pages have numbers, or are about to  @param stamped the same for a watermark  @param card whether a small window waits for a yes  @param held whether something was just put on a page
 * @returns {string | {do: string} | {say: string} | null}
 */
export function pagesReal(content, { numbered = false, stamped = false, card = false, held = false } = {}) {
  const text = plain(content), low = text.toLowerCase(); if (!low || low.length > 120) return null; let m;
  if (card && /^(?:(?:yes|yep|yeah|sure|ok|okay|alright|great|perfect)[, ]*)*(?:yes|yep|yeah|sure|ok|okay|do it|do that|go ahead|go for it|that's (?:it|right|fine)|apply(?: it)?|(?:put|add) (?:it|them) on|(?:black|cover|hide) (?:it|them)(?: (?:out|up))?)$/.test(flat(content).toLowerCase())) return { do: "yes" };
  // What is on the page is read, or asked about.
  if (/^(?:where (?:do|should|must|am) i (?:supposed to |need to |have to )?(?:sign|put my (?:name|signature)|initial)(?: (?:it|this))?|which page (?:do i|needs to be|has to be|should i) sign(?:ed)?|find (?:where (?:i|to) sign|the signature(?: line)?)|where (?:is|does) (?:the|my) signature(?: line| go)?)$/.test(low)) return { do: "where" };
  if (m = new RegExp(`^(?:what(?:'s| is| does)? (?:it say |written |on )?|read (?:me )?(?:out )?|show me (?:what's on )?)(?:on )?(${PAGE}|this page)(?: say| about)?(?: (?:to me|aloud|out loud|out))*$`).exec(low)) return { do: "read", page: m[1] };
  if (/^(?:how (?:big|large|heavy) is (?:it|this|that|the (?:file|pdf|document))|what size is (?:it|the (?:file|pdf))|what(?:'s| is) the (?:file )?size(?: of (?:it|the (?:file|pdf)))?|how many (?:mb|megabytes) is (?:it|this|the file))$/.test(low)) return { do: "size" };
  if (/^(?:is (?:it|this|that) saved(?: (?:already|yet))?|did (?:it|you|that) save(?: it)?|was (?:it|that) saved|have you saved it)$/.test(low)) return { do: "saved" };
  if (/^(?:where (?:did (?:it|the file|that|you (?:save|put) (?:it|that)) go|did you (?:save|put) (?:it|that|the file)|is (?:it|the file|the pdf)(?: saved)?|do i find (?:it|the file))|where did (?:it|the file|that) (?:go|save)(?: to)?)$/.test(low)) return { do: "place" };
  // Sign, date, tick, write: on the page that was named, or the one that lies open.
  const at = m => m ? { page: m } : {};
  if (m = new RegExp(`^(?:sign|initial) (?:on |at )?(?:the bottom of )?(${PAGE})$|^(?:add|put|place|insert) (?:my |a |the )?(?:signature|initials) (?:on|to|in|at)(?: the bottom of)? (${PAGE})$`).exec(low)) return { do: "sign", ...at(m[1] ?? m[2]) };
  if (m = new RegExp(`^(?:add|put|write|place|insert)(?: in)? (?:the |today's |a )?date(?: (?:next to|beside|by|under|below|after|near) (?:it|that|my (?:name|signature)|the signature)| (?:there|here|too|as well)| (?:on|to|in|at)(?: the bottom of)? (${PAGE}|it|this page|there))*$`).exec(low)) return { do: "date", ...at(/^(?:it|this page|there)$/.test(m[1] ?? "it") ? "" : m[1]) };
  if (m = new RegExp(`^(?:check|tick|mark)(?: off)? (?:the |that |this |a )?(?:\\w+ )?box(?:es)?(?: (?:on|in) (${PAGE}))?$|^(?:add|put|place)(?: in)? (?:a |an |the )?(?:check ?mark|tick|check|x)(?: (?:in (?:the|that) box|there|here))?(?: (?:on|in) (${PAGE}|it))?$`).exec(low)) return { do: "tick", ...at((m[1] ?? m[2] ?? "").replace(/^it$/, "")) };
  if (m = new RegExp(`^(?:write|type|put|add) ["“]?(.{1,60}?)["”]? (?:on|in|into|to|at (?:the )?(?:top|bottom) of) (${PAGE})$`, "i").exec(text)) if (!new RegExp(`^(?:it|this|that|them|an?\\b.*|the\\b.*|${PAGE}|.*\\b(?:pages?|pdfs?|photos?|pictures?|files?|watermarks?|numbers?|passwords?|signature)\\b.*)$`, "i").test(m[1])) return { do: "write", page: m[2], words: /^(?:my (?:full )?name|something|some (?:words|text)|text|words|a note)$/i.test(m[1]) ? "" : m[1] };
  const sign = /signature/.test(low) && { sign: true };
  if (m = /^(?:make )?(?:(?:the|my|that) )?(?:signature|name|date|words?|text|writing|check ?mark|tick)(?: (?:a (?:bit|little)|a lot|much|even))? (bigger|larger|smaller)$|^(bigger|larger|smaller) signature$/.exec(low)) return { do: "mark", by: (m[1] ?? m[2]) === "smaller" ? "smaller" : "larger", ...sign };
  if (held && (m = /^(?:make )?(?:it |that )?(?:(?:a (?:bit|little)|a lot|much|even) )?(bigger|larger|smaller)(?: (?:still|again|too))?$/.exec(low))) return { do: "mark", by: m[1] === "smaller" ? "smaller" : "larger" };
  if (held && /^(?:remove|delete|take|get rid of|erase) (?:it|that)(?: (?:off|out|away|again))*$/.test(low)) return { do: "mark", by: "away" };
  if (held && /^(?:move|drag|put) (?:it|that) (?:up|down|left|right|over|higher|lower|(?:a (?:bit|little) |further |to the |next to |on the |in the ).+)$/.test(low)) return { do: "mark", by: "move" };
  if (/^(?:remove|delete|take (?:off|out|away)|get rid of|erase) (?:my |the |that )?(?:signature|tick|check ?mark|last (?:mark|text|word))$|^take (?:my |the )?signature (?:off|out|away)$/.test(low)) return { do: "mark", by: "away", ...sign };
  if (/^(?:move|put|drag) (?:my |the )?(?:signature|date|name|tick|check ?mark) (?:up|down|left|right|over|higher|lower|to the .+|a (?:bit|little) .+)$/.test(low)) return { do: "mark", by: "move" };
  // Page numbers, and the watermark.
  if (m = /^(?:take|remove|delete|get rid of)(?: off)? (?:the )?(?:page )?numbers(?: (?:off|out|away|again))*$|^no (?:page )?numbers$/.exec(low)) return { do: "number", off: true };
  if (/^(?:(?:don't|do not) (?:number|put a number on|count)|skip|leave out|no number on) (?:the )?(?:first page|cover(?: page)?|title page|page (?:one|1))$|^(?:start|begin)(?: the)? (?:numbering|numbers|counting|page numbers) (?:on|at|from|with) (?:the )?(?:page (?:two|2)|second page)$/.test(low) && (numbered || /number/.test(low))) return { do: "number", skip: true };
  if (numbered && /top|bottom|^(?:put|move|place|set|have|make|at|in|on)\b/.test(low) && (m = /^(?:(?:put|move|place|set|have|make) )?(?:them|it|the (?:page )?numbers|numbers)?(?: (?:be|go|stand))? ?(?:(?:at|in|on|to) )?(?:the )?((?:very )?(?:top|bottom|middle|cent(?:er|re)|right|left)(?:[ -](?:right|left|middle|cent(?:er|re)|corner|side|hand))*)(?: (?:of (?:the|each|every) pages?|instead))*$/.exec(low))) { const place = spot(m[1]); return place ? { do: "number", place } : say("The numbers can stand at the bottom in the middle, at the bottom right, or at the top right. Say which one."); }
  if (numbered && /^(?:(?:say|show|add|put in) how many pages there are|(?:make it|like|say|show) ?(?:say )?(?:page )?(?:1|one) of (?:\d+|\w+))$/.test(low)) return { do: "number", of: true };
  if (/^(?:take|remove|delete|get rid of)(?: off)? (?:the |that )?(?:watermark|stamp|words across (?:it|the pages?))(?: (?:off|out|away|again))*$|^no watermark$/.test(low)) return { do: "stamp", off: true };
  if (stamped && (m = /^(?:(?:make|have) (?:it|the watermark) (?:say|read)|(?:change|set) (?:it|the watermark|the words) to|it should (?:say|read)) ["“]?(.{1,40}?)["”]?(?: instead)?$/i.exec(text))) return `put a watermark on it that says ${m[1]}`;
  // Pages.
  const wrong = text.replace(FIX_TAIL, ""), lower = wrong.toLowerCase();
  if (m = new RegExp(`^(${PAGE}|it|this(?: page)?|that(?: page)?|they|them)(?:'s|'re| is| are| came out| was| were)?(?: still| now| all)* (upside ?down|sideways|the wrong way(?: (?:up|round|around))?)(?: (?:still|now|again))*$`).exec(lower)) return `turn ${m[1].replace(/^they$/, "them").replace(/^them$/, "every page")}${m[2] === "sideways" ? "" : " upside down"}`;
  if (m = new RegExp(`^(?:turn|rotate|flip) (${PAGE}|it|this(?: page)?|that(?: page)?|them(?: all)?|(?:all|every) (?:the )?pages?) (?:the other way(?: (?:around|round))?|back(?: around)?|around the other way)$`).exec(low)) return `turn ${m[1].replace(/^them(?: all)?$/, "every page")} upside down`;
  if (m = new RegExp(`^((?:turn|rotate|flip) (?:${PAGE}|it|this(?: page)?|that(?: page)?)(?: (?:to the )?(?:left|right))?) (?:again|once more|more|one more time)$`).exec(low)) return m[1].replace(/^flip/, "turn");
  if (m = new RegExp(`^(?:turn|rotate|flip) them(?: all)?( (?:to the )?(?:left|right)| sideways| around| upside ?down)?$`).exec(low)) return `turn every page${m[1] ?? ""}`;
  if (m = new RegExp(`^(?:i |we )?(?:don't|do not|won't) (?:need|want) (${PAGE}|this page|that page)(?: (?:in (?:it|there)|any ?more|either))*$|^(${PAGE}|this page|that page) (?:can go|has to go|needs to go|(?:is|are) not needed|(?:isn't|aren't) needed|(?:should|must) go|(?:is|are) (?:blank|empty))$|^(?:delete|remove|take out|drop|get rid of|leave out|skip) (${PAGE}) (?:as well|too|again|from (?:it|the (?:pdf|file|document))|out of (?:it|the (?:pdf|file|document)))$`).exec(low)) return `delete ${m[1] ?? m[2] ?? m[3]}`;
  if (m = new RegExp(`^(?:i |we )?(?:(?:only|just) )?(?:need|want|keep|get|give me|save|have)? ?(?:only |just )?(${PAGE})(?: only| alone| by itself| and nothing else)?$`).exec(low)) { if (/\b(?:only|just|alone|itself|nothing else|need|want|keep)\b/.test(flat(content).toLowerCase())) return `keep only ${m[1]}`; }
  if (/^(?:remove|delete|take out|drop|get rid of|find|cut out) (?:all |any |the )*(?:blank|empty|white) (?:pages?|sheets?|ones?)$/.test(low)) return { do: "blank" };
  if (/^(?:split|separate|cut|divide|break) (?:it|this|that|the (?:pdf|file|document|pages))(?: up)? (?:in(?:to)?|by) (?:(?:single|separate|individual|one|the|\d+) )*(?:pages?|files?)$|^(?:make|save|turn) (?:each|every) page (?:(?:as |in ?to )?(?:its|a|an|their) own (?:file|pdf)|(?:as |in ?to )?an? (?:separate|own|single) (?:file|pdf))$|^(?:one|a) file (?:for|per) (?:each )?page$/.test(low)) return { do: "single" };
  if (/^(?:split|cut|divide|break) (?:it|this|that|the (?:pdf|file|document))(?: up)? (?:in half|in(?:to)? (?:two|2)(?: (?:parts|halves|files|pdfs))?|down the middle)$/.test(low)) return { do: "half" };
  if (/^(?:the |my )?pages (?:are|came out) (?:in the wrong order|out of order|mixed up|backwards|in reverse(?: order)?)$|^(?:fix|change|sort) (?:the )?(?:order|page order|order of (?:the )?pages)$/.test(low)) return /backwards|reverse/.test(low) ? "reverse the order" : say("Tell me where each page goes, such as “move page 3 to the front”, “swap pages 1 and 2” or “reverse the order”.");
  if (/^(?:add|put|insert)(?: in)? (?:my |the |a |another |this |one more )?(?:photo|picture|scan|image|page|pdf|file)(?:s)?(?: in)? (?:to|at|on) (?:the )?(?:end|back|front|start|beginning|it)$/.test(low)) return "add a file";
  if (/^(?:combine|merge|join|put) (?:it|this|that|these|them)(?: together)?(?: (?:with|and|to) .{2,40})?$|^(?:combine|merge|join) (?:with|and) .{2,40}$/.test(low) && /combine|merge|join|together/.test(low)) return "add a file";
  if (/^(?:add|insert|put in) (?:an? |another )?(?:blank|empty|white) (?:page|sheet)\b.*$/.test(low)) return say("I can't add an empty page here. Write on a page that is there with Write, or add another file with Add files.");
  if (new RegExp(`^(?:duplicate|copy|repeat|double) (?:${PAGE}|this page)$|^make a copy of (?:${PAGE}|this page)$`).test(low)) return say("I can't copy a page here. Add the same file once more with Add files, and take out the pages you don't need.");
  // Out of it, and back.
  if (/^(?:turn|convert|change|make|save|export|open) (?:it|this|that|the pdf)(?: back)? (?:in(?:to)?|to|as|in)? ?(?:an? )?(?:microsoft )?word(?: (?:document|doc|file))?$|^(?:edit|change|rewrite|correct) (?:the |some |its )?(?:text|words|wording|writing)(?: (?:in|of|on) (?:it|this|the pdf))?$|^make (?:it|this) editable$/.test(low)) return { do: "word" };
  if (/^print (?:it|this|that|them|the (?:pdf|file|document|pages?))(?: out)?$/.test(low)) return { do: "print" };
  if (/^(?:e-?mail|send|text|share|attach|forward) (?:it|this|that|the (?:pdf|file|document))(?: (?:to|over to|by|in an?|with) .{2,40})?$/.test(low)) return { do: "send" };
  if (/^(?:save (?:it|this|that|the (?:pdf|file)) (?:as|under)|(?:(?:name|call) it|rename (?:it|this|that|the (?:pdf|file)))(?: as| to)?) (?!(?:chat|conversation|list|note|talk)\b)(?!an? |pngs?|jpe?gs?|word|pictures?|photos?|images?|pdf$|smaller|only)["“]?.{2,50}["”]?$/.test(low)) return { do: "save", named: true };
  if (/^(?:go|put it|bring it|change it|take it) back(?: to)? (?:how it was|the way it was|to (?:the )?(?:original|start|beginning)|the original)$|^(?:back to )?the original(?: again)?$|^undo (?:everything|all(?: of it)?|it all)$/.test(low)) return { do: "first" };
  if (/^(?:i made a mistake|that(?:'s| is| was) (?:wrong|not right|a mistake|not what i (?:meant|wanted))|that wasn't (?:right|it)|not that(?: one)?|wrong (?:one|page)|go back|i (?:don't|do not) (?:like|want) (?:it|that)|bring (?:it|them|that page|the page) back)$/.test(low)) return "undo";
  if (/^(?:make|turn) (?:it|this|that|the (?:pdf|pages)) (?:in(?:to)? )?(?:black and white|gr[ae]y(?:scale)?)$/.test(low)) return say("I can't take the colors out of a PDF. Your printer can: look for “Black and white” in its print window.");
  if (GOOD.test(low)) return say("Say “save it” to keep it as a new PDF. Your own file stays as it is.");
  const bare = low.replace(/^hide (?:the )?(?:name|word|words|number|address) (?=\S)/, "hide "); if (bare !== low) return `black out ${text.slice(-(bare.length - 5))}`;
  return text === flat(content) ? null : text;
}

const SIDE = "(left|right|top|bottom)", SIZE = "(\\d{1,2}) ?(?:x|×|by) ?(\\d{1,2})";
const PART = /^(?:the |her |his |my |their |its )?(?:sky|grass|water|sea|ocean|trees?|leaves|eyes?|hair|shirt|dress|car|house|walls?|sun|sunset|snow|flowers?|clouds?|skin|face|lips|background)$/;
const REMOVE = say("I can't take something out of a photo and fill the gap. If it stands at the edge, say “crop off the left side”. To cover it, say “blur a part of it”. To keep one person or thing alone, say “remove the background”.");
const BODY = say("I don't change faces or bodies in a photo. I can make the light and the colors kinder: say “make it look better”.");
/** What stands in the way in a picture. Anything else that goes, such as a reminder or a cold, is not about the photo. */
const THING = /\b(?:people|persons?|m[ae]n|wom[ae]n|guys?|girls?|boys?|kids?|strangers?|tourists?|someone|(?:my|her|his) ex|cars?|trucks?|bikes?|buse?s?|trash ?cans?|garbage cans?|bins?|poles?|wires?|power ?lines?|cables?|signs?|trees?|branch(?:es)?|shadows?|reflections?|glare|fences?|chairs?|cups?|bottles?|bags?|buildings?|logos?|objects?|things?|stains?|spots?|scratch(?:es)?|dogs?|cats?|birds?|fingers?|thumbs?|glasses|hats?|watermarks?|clutter|mess|crowds?)$/;

/**
 * What is said of the photo on the page.
 * @param words whether there are words on it  @returns {string | {fix} | {press} | {cut} | {ask: string} | {say: string} | null}
 */
export function photoReal(content, { words = false, many = false } = {}) {
  const text = plain(content), low = text.toLowerCase(); if (!low || low.length > 140) return null; let m;
  const ask = photoAsk(low); if (ask) return { ask };
  // Light, when it is still not right.
  if (m = /^(?:it's |it is |that's |it looks )?(?:still |way |really |just |a (?:bit|little) |much |so |far )*(too )?(dark|dim|bright|light)(?: (?:still|now|for me))*$/.exec(low)) { if (m[1] || /still|way|really/.test(low)) return /dark|dim/.test(m[2]) ? "brighter" : "darker"; }
  if (/^(?:that's |it's |that is |it is )?(?:way |a (?:bit|little) )?too much(?: (?:now|for me))?$|^(?:that's |it's )?overdone$/.test(low)) return "a bit less";
  if (/^(?:give it|make it|add|put on) (?:an? )?(?:warm(?:er)?|golden|summer(?:y)?|cozy) (?:look|feel(?:ing)?|tone|light|glow)$/.test(low)) return "warmer"; if (/^(?:give it|make it|add) (?:an? )?(?:cool(?:er)?|cold|winter(?:y)?|icy) (?:look|feel(?:ing)?|tone|light)$/.test(low)) return "cooler";
  if (m = /^(?:make|turn) (?:just |only )?(.{3,24}?) (?:look )?(?:(?:more |a bit |much )?(?:blue|green|red|white|bright|dark|yellow|colou?rful|bluer|greener|redder|whiter|brighter|darker|nicer|pop)|black and white)$/.exec(low)) if (PART.test(m[1]) && !(m[1].endsWith("background") && /white|black$/.test(low) && !/black and white/.test(low))) return say("I change the light and the colors of the whole photo, not of one part. Say “stronger colors”, “warmer” or “cooler”, and see whether it helps.");
  // What goes, and what stays.
  if (m = new RegExp(`^(?:crop|cut|trim|chop|take) (?:out |off |away )?(?:some |a (?:bit|little|strip)(?: more)? |more |part |half )?(?:of |off |from |off of )?(?:the )?${SIDE}(?: (?:side|part|edge|half|bit|strip|corner|hand side))?(?: (?:off|out|away|of it|a bit|a little))*$|^(?:crop|cut|trim) (?:it |some |a bit |more )?(?:off |in |down )?(?:from|on|at) the ${SIDE}(?: side)?$`).exec(low)) return { fix: { crop: true, trim: m[1] ?? m[2], ...(/half/.test(low) && { half: true }) } };
  if (/^(?:and )?(?:a (?:bit|little) )?more (?:off|from) the (left|right|top|bottom)(?: side)?$/.test(low)) return { fix: { crop: true, trim: /(left|right|top|bottom)/.exec(low)[1] } };
  if (/^(?:zoom in(?: on (?!(?:the )?(?:map|globe|world)\b).{2,30})?|get closer(?: to .{2,30})?|crop (?:it |in )?(?:to|around|on|closer to) (?:just |only )?(?:her|his|the|my|our|their) .{2,30}|crop it (?:closer|tighter|a bit))$/.test(low)) return { fix: { crop: true } };
  if (/^(?:only )?(?:keep|leave|show|have) (?:only |just )?(?:the |my |our |her |his )?(?!(?:left|right|top|bottom|colou?rs?|date|words|text|original)\b)[a-z]{3,}(?: [a-z]+)?(?: and nothing else| only)?$/.test(low) && /\b(?:only|just|nothing else)\b/.test(flat(content).toLowerCase())) return "remove the background";
  if (/^(?:just |rather )?blur (?:it|that|the background)(?: (?:instead|rather|behind (?:it|them|her|him|me)))+$/.test(low)) return "blur the background"; if (m = /^(?:make )?(?:it|the background|that) (white|black|green|blue|gr[ae]y) (?:instead|behind (?:it|them|her|him|me))$/.exec(low)) return `make the background ${m[1]}`;
  if (/^(?:(?:take|cut|get) (?:the |that )?background (?:out|off|away)|(?:get rid of|delete|erase|lose|no) (?:the |that )?background|make the background (?:clear|transparent|see[- ]through)|(?:i want )?(?:it )?without (?:the |a )?background)$/.test(low)) return "remove the background";
  if (/\b(?:wrinkles?|teeth|pimples?|acne|blemish(?:es)?|double chin|dark circles|bags under)\b/.test(low) && /^(?:smooth|remove|get rid of|whiten|fix|hide|take|clean|erase|clear|soften)/.test(low) || /^make (?:me|her|him|us|them) (?:look )?(?:thinner|skinnier|younger|taller|slimmer|prettier|older|better)$/.test(low)) return BODY;
  const gone = !/^how\b/i.test(flat(content)) && !/\b(?:pdf|file|list|notes?|reminder|video|map)\b/.test(low) && (/^(?:remove|erase|get rid of|take out|edit out|photoshop out|clean up|cut out) ((?:the |that |this |my |those |all |his |her |some |other )*.{2,40})$/.exec(low) ?? /^(?:take|get|edit) ((?:the |that |this |my |those |all |some |other )*.{2,40}?) (?:out|away)(?: (?:of|from) .{2,30})?$/.exec(low))?.[1];
  if (gone) { const thing = gone.replace(/ (?:on|in|at|to|from|out of|behind|next to|beside|of) .*$/, ""), away = / (?:on|in|at|to|from) the (?:left|right|back|front|corner|middle|background|foreground|side|edge)\b| behind /.test(gone); if (THING.test(thing) && (away || !/^cut out/.test(low)) || away && /^(?:the |that |this )?one$/.test(thing)) return REMOVE; }
  // Shapes people name by where it goes.
  if (/^(?:make|crop|cut|size) (?:it|this)(?: (?:fit|for|to|into|to fit|so it fits))* (?:for |on |in |into )?(?:an? )?(?:instagram|insta|facebook|profile|linkedin|whats ?app)(?: (?:post|picture|photo|profile|square))*$|^(?:make|crop|cut) (?:it|this) (?:to |into )?(?:an? )?square (?:for|so it fits)(?: on| in)? .{2,30}$/.test(low)) return "make it square";
  if (m = new RegExp(`^(?:make|crop|cut|size|get) (?:it|this) (?:to )?(?:fit|fit in|fit into|fit on|for|to fit) (?:an? |my )?${SIZE}(?: inch(?:es)?)?(?: (?:frame|print|picture|paper|photo))*$|^(?:print|have|frame) (?:it|this) (?:as|in|at|like) (?:an? )?${SIZE}(?: inch(?:es)?)?(?: (?:frame|print|photo))*$|^${SIZE}(?: (?:print|frame|photo))?$`).exec(low)) { const [a, b] = m.slice(1).filter(Boolean); return `make it a ${a}x${b}`; }
  if (/^(?:turn|rotate|flip) (?:it|this) (?:the other way(?: (?:around|round))?|back around)$/.test(low)) return "turn it upside down";
  if (/^(?:it's|it is|that's) (?:backwards|mirrored|the wrong way (?:round|around)|flipped)$/.test(low.replace(FIX_TAIL, ""))) return "flip it";
  if (/^(?:it's|it is|this is|it came out|it looks) (?:too |so |a (?:bit|little) |all )?(?:blurry|fuzzy|grainy|out of focus)\b/.test(low)) return "sharpen it";
  if (/^(?:it's|it is|this is|it came out|it looks) .+$/.test(low)) { const rest = text.replace(FIX_TAIL, ""); if (rest !== text) return rest; }
  // Words on it: "put happy birthday mom at the top".
  if ((m = /^(?:put|write|add|type) (?:the words? )?["“]?(.{3,60}?)["”]? (at|in|on|across|along) (the (?:very )?(?:top|bottom|middle|cent(?:er|re)|corner|(?:top|bottom|upper|lower)[ -](?:left|right)(?: corner)?))$/i.exec(text)) && !/^(?:it|them|that|this|the\b.*|my (?:words|text|photo|picture)|an?\b.*|words|text|date|today'?s? .*)$/i.test(m[1])) return `write ${m[1]} on it ${/^(?:across|along|on)$/i.test(m[2]) ? "at" : m[2]} ${m[3]}`;
  // All of them.
  if (/^(?:save|keep|export|download) (?:them )?all(?: of (?:them|the (?:photos|pictures)))?$|^(?:do |apply |use )?(?:the same|that|this|it) (?:to|for|on|with) (?:all|every(?:thing| one| photo| picture)?|the (?:others?|rest)|them all|each)(?: (?:of )?(?:them|the (?:others?|rest|photos|pictures)|one|photos|pictures))*$|^(?:and )?(?:now )?(?:all|the rest|the others)(?: of them)?(?: too)?$/.test(low)) return { press: "all" };
  if (many && (m = /^(make|turn|crop|rotate|brighten|darken|flip|improve|fix|shrink|compress) (?:them all|all of them|all(?: the)? (?:photos|pictures)|them|every(?: one)?(?: of them)?|all(?: these)?)\b(.*)$/.exec(low))) return { all: `${m[1]} it${m[2]}` };
  if (/^(?:put|set|add|give)(?: (?:it|this))?(?: in| on| around)?(?: it)? ?(?:an? )?(?:\w+ )?(?:frame|border)(?: (?:around|on|to) (?:it|this))?$/.test(low)) return say("I can't put a frame around a photo here. Photo collage can: say “make a collage”, choose the photo there, then say “a wider border”.");
  if (/^print (?:it|this|that|them|the (?:photo|picture))(?: out)?$/.test(low)) return { press: "print" };
  if (/^(?:e-?mail|send|text|share|post|attach|forward) (?:it|this|that|them|the (?:photo|picture))(?: (?:to|over to|by|in an?|with|on) .{2,40})?$/.test(low)) return { press: "send" };
  if (/^(?:save|keep|download) (?:it|this|that|the (?:photo|picture))(?: (?:to|on|in) (?:my |the )?(?:desktop|computer|pc|phone|pictures|photos|downloads|gallery|folder|camera roll)(?: folder)?| too| again)$/.test(low)) return { press: "save" };
  if (/^(?:go back|that(?:'s| is| was) (?:wrong|worse|not right|a mistake)|i (?:don't|do not) (?:like|want) (?:it|that)|i made a mistake|it looked better before|worse|not like that)$/.test(low)) return { press: "undo" };
  if (/^(?:put it|bring it|change it|take it|go|make it) back(?: to)? (?:how it was|the way it was|like (?:it was|before)|normal|to (?:the )?(?:original|normal)|the original)$|^(?:show me |give me |i want )?the original(?: (?:one|photo|picture|again|back))*$|^undo (?:everything|all(?: of it)?|it all)$|^make it (?:how|like|the way) it was(?: before)?$/.test(low)) return { press: "over" };
  if (GOOD.test(low)) return say("Say “save it” to keep it as a new picture. Your own photo stays as it is.");
  return text === flat(content) ? null : text;
}
/** What is asked about the file of the photo itself: "when", "where" or "size", or "". */
export function photoAsk(content) {
  const low = flat(content).toLowerCase(), P = "(?:it|this|that|(?:this|that|the|my) (?:photo|picture|pic|image|selfie|shot))";
  if (keptForm(`^(?:when|what (?:day|date|year|time)) (?:was|is|did (?:i|we|they)) (?:take )?${P}(?: (?:taken|from|made|shot))?$|^how old is ${P}$|^(?:when|what day) did (?:i|we) take ${P}$`).test(low) && !/^(?:when|what (?:day|date|year|time)) (?:is|was) (?:it|this|that)$/.test(low)) return "when";
  if (keptForm(`^where (?:was|is|did (?:i|we)) (?:take )?${P} (?:taken|from|made|shot)$|^where did (?:i|we) take ${P}$|^(?:what|which) (?:place|city|town|country) (?:is|was) ${P}(?: taken)?(?: in)?$`).test(low)) return "where";
  return keptForm(`^how (?:big|large|heavy) is ${P}(?: file)?$|^what(?:'s| is)? (?:the )?(?:file )?(?:size|resolution|dimensions?)(?: is| are| of| does)? ?${P}(?: have)?$|^how many (?:mb|megabytes|pixels|megapixels) (?:is|does|has) ${P}(?: have| got)?$`).test(low) ? "size" : "";
}
/** @param facts what the file says: { when, from, wide, high, bytes }, each maybe missing */
export function photoFacts(ask, { when = "", from = "", wide = 0, high = 0, size = "" } = {}) {
  if (ask === "when") return when ? from === "name" ? `The file's name says ${when}. The photo itself doesn't say when it was taken.` : `It was taken on ${when}. That is what the camera wrote into the file.` : "The photo doesn't say when it was taken. Pictures that were sent in a chat or saved from the internet often lose that.";
  if (ask === "where") return `I don't read places out of photos, so I can't tell you where it was taken.${when && from !== "name" ? ` It was taken on ${when}, if that helps.` : ""} Your phone's own photo app shows the place when the camera kept it.`;
  return wide ? `It is ${wide} by ${high} pixels${size ? `, and the file is ${size}` : ""}. Say “make it under 1 MB” when it has to be smaller.` : "";
}

/** In the chat, with no page open yet: PDFs. */
const PDF_WORDS = [
  [/^i (?:took|have|got|made) an? (?:picture|photo) of (?:my |a |the )?.{2,30}? and (?:i )?(?:need|want)(?: to (?:have|make|turn))? (?:it )?(?:as|in(?:to)?|to be) a pdf$/, "turn my photo into a pdf"],
  [/^(?:the|my|this|a) pdf (?:has|is asking for|asks for|needs|wants|is locked with) a password(?:\b.*)?$|^(?:my|the|this) pdf is (?:password[- ]protected|locked)(?:\b.*)?$/, "remove the password from my pdf"],
  [/^(?:i |we )?(?:have|got|need)?(?: to)? ?(?:fill (?:out|in)|complete) an? (?:\w+ )?form(?: on (?:here|my (?:pc|computer|phone)))?$|^i (?:have|got) an? (?:\w+ )?form to (?:fill (?:out|in)|complete)$/, "fill out a pdf"],
  [/^(?:i (?:need|have|want) to )?sign (?:something|a document|a paper|papers|some papers|documents?)(?: (?:on|in) (?:here|this|my (?:pc|computer|phone)|athena))?$|^(?:someone |\w+ )?(?:sent|e-?mailed|gave) me (?:an? |some )?(?:contract|lease|form|document|papers?|agreement|permission slip) to sign$|^i (?:have|need|got) (?:an? |some )?(?:contract|lease|form|document|papers?|agreement|permission slip) to sign$|^send (?:back )?my signed .{3,20}(?: back)?$/, "sign a pdf"],
  [/^i (?:scanned|have) (?:a (?:bunch|lot|few|couple) of|some|several|these|all my) (?:papers|pages|documents|scans|files) and (?:i )?(?:need|want) them (?:all )?(?:in(?:to)?|as) one (?:file|document|pdf)$|^(?:put|combine|merge|join|get) (?:these|my|all these|all my|the|several|a few) (?:papers|scans|documents|pages) (?:together )?(?:in(?:to)?|as) (?:one|a single) (?:file|document|pdf)$/, "combine pdfs"],
  [/^(?:make|create) (?:me )?a pdf(?: (?:file|document))?$/, "pdf tools"],
  [/^(?:i have a pdf and (?:i )?(?:want|need) to )?(?:change|edit|correct|rewrite) (?:the )?(?:words?|text|wording|writing) (?:in|of|on) (?:it|(?:a|my|this|the) pdf)$/, "turn a pdf into a word document"],
  [/^(?:split|separate|break|cut) (?:my|a|the|this) pdf(?: up)? (?:in(?:to)?|by) .{2,20}$/, "delete pages from a pdf", "Here is the page. Choose the PDF, then press a page to choose it. “Save chosen pages” makes a file of its own from it."],
  [/^my (?:scan|scanned pages?|scanned document) (?:is|are|came out) (?:sideways|upside ?down)$/, "rotate a pdf"],
  [/^(?:change|make) (?:the )?order of (?:the )?pages in (?:a|my) pdf$/, "reorder pages in a pdf"],
];
const PHOTO_WORDS = [
  [/^(?:flip|mirror|turn) (my|the|this) (photo|picture)[, ]+(?:because )?(?:it's |its )?(?:backwards|mirrored|flipped)$/, "flip my photo"], [/^(?:my|the|this) (?:photo|picture|selfie) is (?:backwards|mirrored|flipped)$/, "flip my photo"],
  [/^(?:make|blow up|enlarge) (?:this|my|a|the) (?:photo|picture)(?: up)?(?: (?:bigger|larger))? without (?:losing (?:any )?quality|(?:it )?getting blurry|making it blurry)$|^(?:fix|unblur|sharpen|clear up|save) (?:a|my|this|an?) (?:blurry|fuzzy|grainy|out of focus) (?:photo|picture)$|^(?:get|take) (?:the )?red[- ]?eyes? (?:out of|off) (?:a|my|this|the) (?:photo|picture)$|^(?:colou?ri[sz]e|add colou?r to) (?:an? |my )?(?:old )?(?:black and white )?(?:photo|picture)s?$/, "sharpen my photo"],
  [new RegExp(`^(?:make|get|have|crop) (?:my|this|a|the) (?:photo|picture) (?:to )?(?:fit|fit in|fit into|for) (?:an? |my )?${SIZE}(?: inch(?:es)?)?(?: (?:frame|print))?$|^(?:i (?:need|want) )?(?:an? )?${SIZE}(?: print)? (?:of|from) (?:my|a|this) (?:photo|picture)$`), m => { const [a, b] = m.slice(1).filter(Boolean); return `crop my photo to ${a}x${b}`; }],
  [/^(?:i (?:need|want) )?(?:a |my )?(?:photo|picture) for (?:my )?(?:linkedin|facebook|instagram|resume|cv|profile|work badge)(?: (?:profile|page))?$/, "crop my photo to a square"],
  [/^(?:blur|hide|cover)(?: out| up)? (?:my |the )?(?:kids?|child(?:ren)?|son|daughter|friends?)(?:'?s?'?)? faces? (?:in|on) (?:a|my|this|the|some) (?:photo|picture)s?$/, "blur the face in my photo"],
  [/^(?:put|place|set) (?:my |these |the )?(?:two|2|three|3|some) (?:photos|pictures) (?:side by side|together|next to each other|in one(?: (?:photo|picture))?)$/, "make a photo collage"],
  [/^(?:my|the|this) (?:photo|picture) (?:won't|will not|can't|doesn't|wouldn't) (?:upload|send|attach|go through)(?:[, ]+(?:because )?(?:it's|its|it is) too (?:big|large))?$|^(?:my|the|this) (?:photo|picture) is too (?:big|large) to (?:upload|send|attach|e-?mail)$/, "make my photo smaller"],
  [/^(?:i (?:need|want) )?(?:an? |my )?(?:photo|picture) (?:smaller than|under|below|less than|no (?:bigger|larger) than) (\d{1,4}) ?(kb|mb)$/, m => `make my photo under ${m[1]} ${m[2]}`],
  [/^(?:get|take|pull|lift|grab) (?:the )?(?:words|text|writing) (?:out of|off|from|off of) (?:a|my|this|the) (?:photo|picture|screenshot)$/, "copy the text from my photo"],
  [/^(?:change|swap|switch|replace) the background (?:of|in|on|behind) (?:my|a|this|the) (?:photo|picture|selfie)$|^(?:take|cut) the background (?:out of|off|from) (?:my|a|this|the) (?:photo|picture)$/, "remove the background from my photo"],
  [/^(?:restore|repair|save|bring back|freshen up) (?:an? |my |this |these |some )?(?:old|faded|damaged|scratched|torn) (?:(?:family|faded|damaged) )?(?:photo|picture)s?$/, "improve my photo", "Here are your photos. Choose one, and I bring back its light and colors. I can't mend scratches or tears. Your own photo stays as it is."],
];
/** With a PDF in the chat that was asked about already: only what can't be meant for her answer. */
export function pdfAlone(content) {
  const low = plain(content).toLowerCase(); let m;
  if (/^(?:sign|fill (?:in|out)|compress|unlock|lock|password[- ]protect) (?:it|this|that)$|^fill (?:it|this|that) (?:in|out)$/.test(low)) return low.replace(/\b(?:it|this|that)\b/, "this pdf");
  if (m = /^(?:combine|merge|join) (?:it|this|that) (?:with|and) .{2,40}$/.exec(low)) return "merge this pdf";
  if (/^(?:put|set|add) a password (?:on|to) (?:it|this|that)$/.test(low)) return "put a password on this pdf"; if (/^put (?:my )?signature on (?:it|this|that)$/.test(low)) return "sign this pdf"; if (/^(?:add|put) page numbers (?:on|to|in) (?:it|this|that)$/.test(low)) return "add page numbers to this pdf";
  return /^make (?:it|this|that) (?:smaller|small enough) (?:to|for|so i can) (?:e-?mail|send|upload)(?:ing)?(?: it)?$/.test(low) ? "make this pdf smaller" : null;
}
const known = (text, photo) => parsePdfRequest(text) ?? onPhoto(text, photo), onPhoto = (text, photo) => parseCutRequest(text, { photo }) ?? parseFaceRequest(text, { photo }) ?? parseFixRequest(text, { photo });
const CHAT_P = "this photo", FIXES = /^(?:make|turn|crop|trim|cut|rotate|flip|mirror|brighten|lighten|darken|straighten|sharpen|enhance|improve|fix|resize|shrink|compress|convert|save|warm|cool|blur|edit)\b|^(?:it|this|that)(?:'s| is| looks| came out)\b.*\b(?:dark|bright|sideways|upside ?down|crooked|tilted|blurry|faded|dull|pale|yellow|blue|large|big)$/i;
/**
 * A sentence in the chat, before the readers that open PDF pages and Photos.
 * @param photo whether a photo is in the chat, which "it" means then
 * @returns {string | {say: string, page?: string} | {told: string, words: string} | null}
 */
export function paperAlone(content, { photo = false } = {}) {
  const text = plain(content), low = text.toLowerCase(); if (!low || low.length > 120) return null;
  const whole = flat(content).toLowerCase();
  for (const [form, words, told] of [...PDF_WORDS, ...PHOTO_WORDS]) {
    const m = form.exec(low) ?? form.exec(whole); if (!m) continue; const to = typeof words === "string" ? words : words(m);
    // What the older readers know already stays theirs, except that nothing makes a blurry photo sharp.
    if (told) return { words: to, told }; if (!/^sharpen/.test(to) && known(text, photo)) return null; return photo && /\bmy photo\b/.test(to) ? to.replace(/\bmy photo\b/, CHAT_P) : to;
  }
  if (/^what (?:can|could) you do with (?:an? |my )?pdfs?(?: files?)?$/.test(low) || /^what (?:can|could) you do with (?:an? |my )?pdfs?(?: files?)?$/.test(whole)) return say("I can put PDFs together, turn, move and remove pages, sign and fill them in, black out words, add page numbers or a watermark, lock them, make them smaller, and turn them into Word or pictures. Add one in the chat, and I answer questions about it.");
  if (/^what (?:can|could) you do with (?:an? |my )?(?:photos?|pictures?)$/.test(whole)) return say("I can crop, turn and straighten photos, make them brighter or smaller, cut out the background, blur faces, write words or the date on them, and copy text from them. Add one in the chat, and you can ask me what is in it.");
  if (/^read (?:this|my|the|a) pdf(?: (?:to me|aloud|out loud))?$/.test(low)) return say("Press + beside the Ask bar, then “Ask about a document”, and choose it. Then ask me anything about it, or say “sum it up”.");
  if (/^print (?:a|my|this|the) pdf(?: file)?$/.test(low)) return say("I can't print a PDF from here. Open it on your PC, and press Ctrl and P.");
  const asked = photoAsk(low); if (asked && (photo || /\b(?:photo|picture|pic|image|selfie)\b/.test(low))) return { ask: asked };
  const gone = /^(?:remove|delete|erase|take|edit|photoshop|get rid of|get) (?:out )?((?:the |some |a |all |that )?.{3,40}?)(?: out)? (?:out of|from|of|in|on) (?:the background (?:of|in|from) )?(?:a|my|this|the|our) (?:photo|picture|selfie)$/.exec(low)?.[1]; if (gone && /^(?:the |some |a |all |that |other )*(?:people|person|stranger|strangers|man|woman|guy|car|cars|trash can|pole|sign|object|my ex|someone|tourists?)\b/.test(gone)) return REMOVE;
  if (/^(?:take|get|remove|edit|erase|photoshop) (?:out )?(?:the |some |all |those |other )*(?:people|strangers?|person|man|woman|tourists?)(?: out)? (?:of|from|out of|in) the background$/.test(low)) return REMOVE;
  if (!photo) return null;
  // "Make it brighter", with a photo in the chat, is that photo, and so is "turn it into a PDF".
  const into = /^(?:make|turn|convert|change) (?:it|this|that) (?:in(?:to)? |as |to )?(?:an? )?(pdf|poster|flyer|greeting card|card|puzzle|jigsaw(?: puzzle)?|collage|calendar)$/.exec(low)?.[1];
  if (into) return into === "pdf" ? "turn this photo into a pdf" : /puzzle|jigsaw/.test(into) ? "make a jigsaw puzzle from this photo" : /poster|flyer/.test(into) ? `make a ${into}` : /card/.test(into) ? "make a greeting card" : `make a ${into} with this photo`;
  if (/^(?:(?:take|cut|get) (?:the |that )?background (?:out|off|away)|(?:get rid of|delete|erase|lose) (?:the |that )?background)$/.test(low)) return "remove the background of this photo";
  if (/^(?:fix|improve|correct) the (?:colou?rs?|light(?:ing)?|brightness|contrast)$/.test(low)) return `${low} of ${CHAT_P}`;
  if (!FIXES.test(low)) return null;
  const put = text.replace(FIX_TAIL, "").replace(/^(?:it|this|that)(?='s| is| looks| came)/i, CHAT_P).replace(/^(\w+ )(?:it|this|that)\b(?! (?:photo|picture|pic|image))/i, `$1${CHAT_P}`), found = put === text ? null : onPhoto(put, true);
  // "Make it better" may be about the words she wrote for the photo.
  return found && !(found.better && !/\blook\b|^(?:it|this|that)\b|^fix\b/.test(low)) ? put : null;
  return null;
}
