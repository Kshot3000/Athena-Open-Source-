/**
 * MAKE-REAL-1: the first wish for a poster, a card, a QR code, a wall calendar
 * or a collage, in the words people begin with: "I lost my cat, can you make a
 * flyer", "birthday invitation", "card for my mom", "let guests on the wifi
 * without typing". Each becomes a sentence the page's own reader knows; whoever
 * asks checks that it does. Whole sentences only, so that "a credit card for my
 * son" and "sign for the package" go on to her model. Fixed rules. In English.
 */
import { kept } from "./kept-pattern.mjs";
import { bare } from "./make-real.mjs";

const is = source => kept(`^(?:${source})$`, "iu");
const DO = "(?:make|create|design|do|print|draw|build|put together|give me|get|need|want|i need|we need|i want|i'd like)(?: (?:me|us))?(?: to (?:make|create|design|print|send|have|get))?", A = "(?:an? |the |my |our |some |one |another |a few )?", NICE = "(?:(?:nice|cute|pretty|simple|quick|small|little|big|fun|funny|good|cool|printable|new) )*";
const PAGE = "(?:posters?|fl[iy]ers?|signs?|notices?)", INVITE = "(?:invitations?|invites?)", PETS = "(?:cats?|dogs?|kittens?|pupp(?:y|ies)|birds?|parrots?|rabbits?|bunn(?:y|ies)|ferrets?|turtles?|tortoises?|hamsters?|horses?|pets?)";
/** What stands on a sign, so that the sign needs no "make" before it. */
const SIGNS = "no (?:smoking|parking|trespassing|soliciting|entry|dogs|pets|food or drinks?|junk mail)|out of order|wet (?:paint|floor)|beware of (?:the )?dog|do not (?:disturb|enter|touch)|don't (?:disturb|enter|touch)|keep (?:out|door closed|off the grass)|open house|welcome(?: home)?|happy birthday|now hiring|for rent|closed(?: for .{3,30})?|employees only|private(?: property)?|reserved|restrooms?|exit|entrance|quiet(?: please)?|please .{3,40}";
const PARTY = "(?:(?:surprise |kids? |\\d{1,3}(?:st|nd|rd|th) |first |sweet sixteen |sweet 16 )*(?:birthday|retirement|graduation|housewarming|house warming|engagement|anniversary|christmas|holiday|halloween|pool|dinner|garden|tea|costume|farewell|going away|welcome home|new year'?s?(?: eve)?|super bowl|slumber|sleepover)(?: party)?|(?:baby|bridal) shower|gender reveal|party|barbecue|bbq|cookout|potluck|family reunion|reunion|sleepover|bachelorette party)";
const KIN = "(?:mom|mother|mum|mama|dad|father|wife|husband|son|daughter|sister|brother|friend|best friend|boss|coworker|co-worker|colleague|neighbou?r|teacher|grandma|grandmother|grandpa|grandfather|nana|aunt|uncle|cousin|niece|nephew|girlfriend|boyfriend|partner|parents|grandson|granddaughter|in-laws|mother in law|father in law|nurse|coach|doctor)";
const OCCASION = "(?:happy )?(?:birthday|anniversary|wedding|graduation|retirement|christmas|easter|mother'?s day|father'?s day|valentine'?s?(?: day)?|new year'?s?|thank[- ]?you|sympathy|condolences?|get[- ]?well(?: soon)?|new baby|baby|baby shower|congratulations?|congrats|good[- ]?luck|farewell|going[- ]away|good[- ]?bye|sorry|apology|thinking of you|love|miss you)";
const CARD_OF = [[/condolence/i, "sympathy"], [/apology/i, "sorry"], [/^love|valentine/i, "love"], [/^congrat/i, "congratulations"], [/thank/i, "thank you"], [/get/i, "get well"]];
const own = text => text.replace(/^(?:my|our) /i, "my ").replace(/\b((?:\p{L}+ )?(?:son|daughter|mom|dad|sister|brother|wife|husband|grandma|grandpa|friend|niece|nephew|kid))s (?=\p{L}|\d)/giu, "$1's ");

/** "An invitation for saturday at 2": the day, and not whose party it is. */
const DAYS = /^(?:this |next )?(?:today|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:january|february|march|april|may|june|july|august|september|october|november|december) \d|the \d|\d)/i;

/** @returns {{ask: string}|{blank: true, place: string}|null} */
function poster(text) {
  let m;
  // A pet that is gone, or one that was found.
  if (m = is(`(?:(?:i|we) (lost|found)|(?:i'm |we're )?(missing)) (?:my |our |an? )?(?:\\p{L}+ )?(${PETS})(?: (?:yesterday|today|last night|this morning|again))?[,.!;]*(?: (?:and|so|can you|could you|please|help me|i want you to))* (?:${DO}) ${A}(?:(?:lost|missing|found)(?: \\p{L}+)? )?${PAGE}(?: (?:for|of|about|with) .{2,40})?`).exec(text)) return { ask: `make a ${/found/i.test(m[1] ?? "") ? "found" : "lost"} ${m[3]} poster` };
  if (m = is(`(?:${DO} )${A}${NICE}${PAGE}[,.;:]*(?: (?:because|cause|since|that says|saying|for))? (?:(?:i|we) (lost|found)|(?:i'm |we're )?(missing)) (?:my |our |an? )?(?:\\p{L}+ )?(${PETS})(?: .{2,40})?`).exec(text)) return { ask: `make a ${/found/i.test(m[1] ?? "") ? "found" : "lost"} ${m[3]} poster` };
  if (m = is(`(?:(?:my|our) (${PETS}) (?:is missing|is lost|ran away|ran off|got out|got lost|escaped|disappeared|is gone|went missing|didn't come home|has been gone .{2,20}))[,.!;]*(?: (?:and|so|can you|could you|please|help me))* (?:${DO}) ${A}(?:(?:lost|missing)(?: \\p{L}+)? )?${PAGE}`).exec(text)) return { ask: `make a lost ${m[1]} poster` };
  // "Make me a flyer, I'm having a yard sale Saturday", and the same the other way round.
  const HAVING = "(?:i'm|im|i am|we're|we are|my (?:\\p{L}+ )?(?:church|school|family|daughter|son|team|club|band) is|our \\p{L}+ is) (?:having|holding|doing|throwing|hosting|giving|planning|putting on)";
  if (m = is(`(?:${DO} )${A}${NICE}(?:${PAGE}|${INVITE})[,.;:]*(?: (?:because|cause|since|as|for))? ${HAVING} (?:an? |our |my |the )?(.{4,80})`).exec(text) ?? is(`${HAVING} (?:an? |our |my |the )?(.{4,70}?)[,.!;]*(?: (?:and|so|can you|could you|please|help me|i|we))* (?:${DO}) ${A}${NICE}(?:${PAGE}|${INVITE})(?: for it)?`).exec(text)) return { ask: `make a flyer for a ${m[1]}` };
  // Something for sale, or work that is offered.
  if (m = is(`(?:i'm|im|i am|we're|we are|i want to|i need to|trying to) (?:selling|sell) (?:my |our |an? |some )?(.{2,40}?)[,.!;]*(?: (?:and|so|can you|could you|please|help me))* (?:${DO}) ${A}(?:for sale )?${PAGE}`).exec(text) ?? is(`(?:${DO} )?${A}(?:for sale )?${PAGE} (?:to sell|for selling) (?:my |our )?(.{2,40})`).exec(text) ?? is(`sell (?:my |our )(.{2,30}) ${PAGE}`).exec(text)) return { ask: `make a flyer to sell my ${m[1]}` };
  if (m = is(`(?:advertise|promote) (?:my|our) (.{3,40})`).exec(text)) if (!/\b(?:online|facebook|instagram|google|youtube|website|app)\b/i.test(m[1])) return { ask: `make a flyer for my ${m[1]}` };
  // A party the guests are asked to.
  if (m = is(`(?:${DO} )?${A}${NICE}(?:digital |paper |party )?(${PARTY}) (?:${INVITE}|announcements?)(?: cards?)?(?: for (.{2,50}))?`).exec(text)) { const party = m[1].replace(/^house warming/i, "housewarming"), who = m[2] && !DAYS.test(m[2]) ? m[2].replace(/,? (?:he|she|they|who)(?:'s|'re| is| are)? .*$/i, "") : "", day = m[2] && !who ? ` on ${m[2]}` : ""; return { ask: `make a flyer for ${who ? `${own(who)}'s` : "a"} ${party.replace(/^(.*(?:birthday|retirement|graduation|housewarming|engagement|anniversary|christmas|halloween))$/i, "$1 party")}${day}`, name: who && !/^(?:my|our|the|a) /i.test(who) ? who : "" }; }
  if (m = is(`(?:${DO} )${A}${NICE}(?:party )?${INVITE}(?: cards?)?(?: (?:for|to) (?:my |our |the |an? )?(.{2,60}))`).exec(text)) return /^(?:it|this|that|them|us|me|everyone|everybody)$/i.test(m[1]) ? { ask: "make a flyer for a party" } : DAYS.test(m[1]) ? { ask: `make a flyer for a party on ${m[1]}` } : { ask: `make a flyer for ${/^.{0,60}? (?:for|to) (?:my|our) /i.test(text) ? "my " : "a "}${own(m[1]).replace(/(?<=^|[ '])(housewarming|birthday|retirement|graduation|engagement)$/i, "$1 party")}` };
  if (is(`(?:${DO} )${A}${NICE}(?:party )?${INVITE}`).test(text)) return { ask: "make a flyer for a party" };
  // A sign, by what it says or where it hangs.
  if (m = is(`(?:${DO} )?${A}${NICE}(${SIGNS}) (?:signs?|notices?|banners?|posters?)(?: for (?:my|our|the) (.{2,30}))?`).exec(text)) return { ask: `make a sign that says ${m[1]}` };
  if (m = is(`(?:${DO} )${A}${NICE}(?:sign|notice)(?: (?:for|on|in|to (?:put|hang)(?: up)? (?:on|in|at)) (?:the |my |our )?(.{3,40}))?`).exec(text)) if (!m[1] || /\b(?:door|room|yard|window|wall|office|store|shop|kitchen|bathroom|restroom|fridge|break ?room|garage|gate|fence|hallway|lobby|church|school|driveway|mailbox|desk|table|counter|porch|lawn|building|apartment|classroom|cubicle|restaurant|clinic|library)s?\b/i.test(m[1])) return { blank: true, place: m[1] ?? "" };
  if (is("(?:the )?sign for (?:the |my |our )(?:\\p{L}+ )?(?:door|yard|window|office|store|shop|bathroom|restroom|break ?room|kitchen)").test(text)) return { blank: true, place: "" };
  // "Poster for my kids science fair": what it is for, whatever it is.
  if (m = is(`(?:${DO} )?${A}${NICE}(?:posters?|fl[iy]ers?) (?:for|about) ((?:my|our|the|an?) .{3,50})`).exec(text)) { const what = own(m[1]).replace(/^(?:my |our )?(?:kid|son|daughter|child)(?:'s|s'?)? /i, "").replace(/^(?:the|an?) /i, ""); if (/\b(?:fair|sale|party|concert|recital|play|game|meeting|festival|market|class|classes|lessons|drive|fundraiser|picnic|show|tournament|club|event|dinner|lunch|walk|run|service|business|camp|potluck|workshop|raffle|auction|carnival|parade)$/i.test(what)) return { ask: `make a flyer for a ${what}`, event: what }; }
  // "I want a poster with our family photo": the picture first, and then words on it.
  if (is(`(?:${DO} )${A}${NICE}(?:posters?|fl[iy]ers?) (?:with|from|of|out of|using) (?:(?:my|our|a|an|this|the|some) )?(?:\\p{L}+ )?(?:photos?|pictures?)(?: (?:of .{2,30}|on it))?`).test(text)) return { photo: true };
  return null;
}
function card(text) {
  text = text.replace(/ and (?:one|another(?: one)?|a card) for .+$/i, ""); // one card at a time: the first
  if (!/\bcards?\b/i.test(text) || /\b(?:credit|debit|gift|report|business|memory|sd|sim|graphics|video|sound|green|library|id|playing|score|bingo|flash|index|recipe|punch|insurance|social security|pokemon|baseball|trading|tarot|time|post|name|place|membership|key|bank|medicare|vaccine|vaccination|data|play|yellow|red|wild|race|rate|loyalty|discount|parking)[- ]?cards?\b/i.test(text)) return null; let m; const of = kind => CARD_OF.find(([form]) => form.test(kind))?.[1] ?? kind.replace(/^happy /i, "");
  // "Say sorry to my wife with a card", "a card to say I miss you".
  if (m = is(`say (sorry|thank you|thanks|congratulations|good ?bye|happy birthday) to (.{2,30}) with a card`).exec(text)) return { ask: `make a ${of(m[1])} card for ${m[2]}` };
  if (m = is(`(?:${DO} )?${A}${NICE}card (?:to say|that says|saying) (.{3,80})`).exec(text)) return { ask: `make a card that says ${m[1]}` };
  if (m = is(`(?:${DO} )?${A}${NICE}card (?:for|to go with|to give at) (?:the |an? |my |our )?(?:(\\p{L}+(?:'s|s'))? ?)?(wedding|graduation|anniversary|baby shower|retirement|birthday)(?: (?:party|present|gift))?(?: (?:i'm|im|i am|we're|we are|that i'm|that we're) (?:going to|invited to|attending).{0,20}| (?:this|next|on|tomorrow|today).{0,24})?`).exec(text)) return { ask: `make a ${of(m[2])} card` };
  // A day she has no words for: the card says it on the front.
  if (m = is(`(?:${DO} )?${A}${NICE}(?:happy )?(hanukkah|chanukah|kwanzaa|halloween|thanksgiving|diwali|eid|ramadan|passover|rosh hashanah|lunar new year|chinese new year|(?:saint|st\\.?) patrick'?s day|fourth of july|4th of july|independence day|veterans day|boss'?s day|grandparents'? day|teacher appreciation(?: (?:day|week))?|nurses? (?:day|week)|administrative professionals? day|secretary'?s day|new home|housewarming|name day|first day of school|half birthday|sweet sixteen|quincea[nñ]era|bar mitzvah|bat mitzvah|baptism|christening|first communion|confirmation|engagement|pregnancy|promotion|new job)(?: day)? cards?(?: for (.{2,40}))?`).exec(text)) { const day = m[1].toLowerCase(), glad = /baptism|christening|communion|confirmation|mitzvah|quince|engagement|pregnancy|promotion|new job|new home|housewarming|first day/.test(day), says = glad ? `congratulations on your ${day}` : /appreciation|nurse|veteran|boss|professional|secretary/.test(day) ? "thank you for all you do" : `happy ${day}`; return { ask: `make a card that says ${says.replace(/(?<=^happy )\p{L}|(?<= )(?:hanukkah|chanukah)/gu, one => one.toUpperCase())}`, name: m[2] ?? "", ...(/^happy/.test(says) ? { words: `I hope it is a good one, with people you love around you and something good on the table.\n\nI'm thinking of you.` } : {}) }; }
  // "Graduation card", "mother's day card from the kids", "card for my friend who had a baby": no "make" needed.
  if (m = is(`(?:${DO} )?${A}${NICE}(?:love letter |${OCCASION}) ?(?:greeting )?cards?(?: (?:for|to) (.{2,50}?))?(?: (?:from|with|who|that|because|turning|on|after) .{2,60})?`).exec(text)) { const kind = new RegExp(OCCASION, "i").exec(text)[0], after = text.slice(text.search(/\bcards?\b/i)).replace(/^cards?/i, "").trim(), who = m[1] && is(`(?:my |our |his |her |the |an? )?(?:\\p{L}+ )?${KIN}(?:'s)?(?: \\p{L}+)?|\\p{L}+(?: \\p{L}+)?`).test(m[1]) ? m[1] : ""; return { ask: `make a ${of(kind)} card${after ? ` ${after}` : ""}`, plain: `make a ${of(kind)} card${who ? ` for ${who}` : ""}` }; }
  if (m = is(`(?:${DO} )?(?:an? |the )?${NICE}(?:greeting )?card for (my (?:\\p{L}+ )?${KIN}\\b.{0,60})`).exec(text)) return { ask: `make a card for ${own(m[1])}` };
  return null;
}
function code(text, before) {
  let m; if (is("(?:make |create |do |get |need |want |give me )?(?:me )?(?:one of )?(?:those |these |the |an? )?(?:square |black and white |scan |scanning |scannable )+(?:codes?|things?|barcodes?|boxes)(?: (?:people|you|phones?|i|customers|everyone|that people|that you|that phones)(?: can)? scan)?(?: with (?:their|a|your|the) phones?)?").test(text)) return { ask: "make a qr code" };
  if (is("(?:i |we )?(?:want |need |let |have |so )*(?:my |our |the )?(?:guests?|visitors?|friends|people|customers|family|everyone)(?: (?:can|to|could))? (?:get on|join|use|connect to|log ?in ?to|log on to|be on|have) (?:to )?(?:my |our |the )?(?:wi-?fi|internet|network)(?: (?:without|by scanning|with a code|with their phones?|easily|fast).{0,40})").test(text) || is("(?:make |create |need |want |do |get )?(?:me )?(?:an? |the )?(?:(?:bar ?code|scan code|code|qr)(?: (?:for|to (?:join|share|get on)) (?:my |our |the )?(?:guest )?(?:wi-?fi|internet|network))?|(?:guest )?wi-?fi (?:qr|code|bar ?code)(?: (?:for|at|in) (?:my |our |the ).{2,24})?)").test(text) && /wi-?fi|internet|network/i.test(text)) return { ask: "make a qr code for my wifi" };
  if (m = is("(?:make |create |need |want |do |get )?(?:me )?(?:an? |the )?qr (?:for|to) (.{2,80})").exec(text)) return { ask: `make a qr code for ${m[1]}` };
  if (/\bqr\b|\bscan\b/i.test(before) && (m = is("(?:it's |it is )?(?:for|to) ((?:my |our |the ).{2,40})").exec(text))) return { ask: `make a qr code for ${m[1]}` };
  return null;
}
const MONTH = "(january|february|march|april|may|june|july|august|september|october|november|december)";
function calendar(text, today) {
  let m; if (!/\bcalendars?\b/i.test(text)) return null;
  if (m = is(`(?:${DO} )${A}${NICE}(?:photo |picture |wall |family )*calendar (?:with|of|from|using) (?:(?:pictures|photos|pics) of .{2,40}|(?:my |our |the )?(?:family|kids'?|dogs?|cats?|grandkids'?|baby|vacation|own) (?:pictures|photos|pics))(?: (?:on it|in it|for .{2,30}))?`).exec(text) || is(`(?:${DO} )?${A}${NICE}(?:photo|picture) calendar(?: (?:for|as) .{2,50})`).test(text)) return { ask: "make a photo calendar" };
  if (m = is(`(?:${DO} )?(?:an? |the )?(?:blank |empty |printable |paper )*${MONTH}(?: (20\\d\\d))? calendar(?: (?:to print|i can print|page|sheet|for the (?:wall|fridge)))?`).exec(text)) return { ask: `make a calendar for ${m[1]}${m[2] ? ` ${m[2]}` : ""}` };
  if (is(`(?:${DO} )?(?:an? |the |our |my )?(?:school(?: year)?|academic(?: year)?|homeschool) calendar(?: (?:to print|for the (?:wall|fridge)|i can print))?`).test(text)) return { ask: `make a wall calendar for ${today.getFullYear()}`, school: { year: today.getMonth() > 3 ? today.getFullYear() : today.getFullYear() - 1, month: 7 } };
  return null;
}
function collage(text) {
  const PHOTOS = "(?:my |our |these |those |the |some |a few |all |of |\\d{1,2} |two |three |four |five |six |seven |eight |nine )*(?:photos|pictures|pics|images|selfies)";
  if (is(`(?:make|create|do|get) (?:me )?(?:one|a single|a big|one big|one single) (?:picture|photo|image|pic|page) (?:out of|from|with|of) ${PHOTOS}(?: .{2,30})?|(?:put|fit|get|print|place|have) ${PHOTOS} (?:all )?(?:on|onto|in|into) (?:one|a single|the same|a) (?:page|sheet|picture|paper|photo|sheet of paper)(?: .{2,20})?|(?:make |create |want |need |do )?(?:me )?(?:an? )?(?:photo|picture) (?:grid|mosaic|wall|montage)(?: (?:of|with|from|for) .{2,40})?`).test(text)) return { ask: "make a collage" };
  return null;
}
/** What the sentence asks for, as one the pages know. @returns {{page, ask?, plain?, blank?, place?, event?, school?}|null} */
export function makeFirst(content, { before = "", today = new Date() } = {}) {
  // "Thank you cards for my wedding gifts" begins with the card, not with thanks.
  const plain = String(content ?? "").trim(), text = (/^(?:thank[- ]?you|thanks) (?:cards?|notes?)\b/i.test(plain) ? bare(`make ${plain}`) : bare(plain)).replace(/^help me (?:to )?/i, "").replace(/^(?:please )?help[ ,!]+(?=(?:my|i|we|our)\b)/i, ""); if (!text || text.length > 180 || /\n/.test(String(content).trim())) return null;
  for (const [page, read] of [["poster", poster], ["cards", card], ["qr", text => code(text, before)], ["wallcal", text => calendar(text, today)], ["collage", collage]]) { const found = read(text); if (found) return { page, ...found }; }
  return null;
}
