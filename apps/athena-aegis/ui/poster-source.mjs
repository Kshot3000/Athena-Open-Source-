/**
 * POSTER-1: when a poster, flyer or sign is asked for, what of it was already
 * said (what, when, where, a number), and what she says. Whole sentences only.
 * "A poster of a dragon" is a picture to paint, and "a flyer about volcanoes
 * for school" is a text to write: both stay with the Studio.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName, properName, properPlace } from "./proper.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|real quick|quickly))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?(?:help me )?(?:to )?|(?:i|we)(?:'d like| would like| want| wanna| need|'d love)(?: you)?(?: to)? |help me (?:to )?|let's |let us |let me |how (?:do|can|would) i |please )+/i;
const DO = "(?:make|making|create|creating|build|do|start|open|design|print|bring up|pull up|put together)(?: (?:me|us))?";
const NICE = "(?:(?:new|nice|good|big|small|simple|beautiful|pretty|cute|cool|colorful|colourful|little|quick|printable|another) )*";
const PAGE = "(?:posters?|flyers?|fliers?|handbills?|placards?)";
const PETS = "(?:cat|dog|pet|kitten|puppy|bird|parrot|rabbit|bunny|hamster|tortoise|turtle|ferret|horse|keys|wallet|phone|ring|bag|backpack|bike|bicycle|glasses|teddy bear|person)";
const SALE = "(?:(?:garage|yard|rummage|tag|moving|estate|car boot|boot|jumble|stoop|attic|bake|book|plant|toy|craft|clearance|church|school|community|neighbou?rhood|multi[- ]family) )+sale";
const JOB = "(?:baby ?sitting|dog walking|pet sitting|cat sitting|house sitting|lawn (?:mowing|care)|snow (?:removal|shovell?ing)|(?:house |window )?cleaning|(?:(?:math|piano|guitar|english|spanish|music|swim(?:ming)?|driving) )?(?:tutoring|lessons)|handyman(?: work| services)?|yard work|gardening|car wash(?:ing)?(?! fund)|moving help|painting services|computer help|tech help)(?: (?:business|services?|company|job))?";
const EVENT = "(?:open house|concert|recital|bake off|block party|potluck|barbecue|bbq|cookout|(?:(?:car wash|spaghetti|pancake|bake|school|church|dinner|team) )?fundraiser|charity (?:run|walk|dinner)|church service|bible study|prayer (?:meeting|night)|book club|movie night|game night|trivia night|karaoke night|talent show|school play|fair|craft fair|farmers'? market|festival|workshop|class|meeting|reunion|family reunion|grand opening|tournament|car show|art show|picnic|dance|gala|vacation bible school|blood drive|food drive|toy drive)";
const PARTY = "(?:(?:(?:[\\p{L}]+(?:'s|s')|my|our|surprise|kids'?|children's|\\d{1,2}(?:st|nd|rd|th)) )*(?:birthday(?: party)?|(?:halloween|christmas|new year'?s?(?: eve)?|holiday|pool|graduation|retirement|housewarming|costume|dance|engagement|farewell|garden|tea|easter|summer) party|baby shower|bridal shower|party))";
const KINDS = [["sale", SALE], ["lost", `(?:lost|missing|found)(?: (?:and found|(?:(?:black|white|brown|gr[ae]y|orange|ginger|golden|yellow|tan|spotted|striped|tabby|calico|small|big|little)(?: and white)? ){0,2}${PETS}))?`], ["forsale", "for sale"], ["help", JOB], ["party", PARTY], ["event", EVENT]].map(([design, words]) => [design, new RegExp(`^(?:my |our |the |an? )?(?<title>${words})(?![\\p{L}'-])`, "iu"), words]);

const DAY = "(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?)", MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.?";
const DATE = `(?:(?:this |next |every )?${DAY}(?:(?: and| &|,? to| through) ${DAY})?(?:,? (?:the \\d{1,2}(?:st|nd|rd|th)|${MONTH} \\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}))?|${MONTH} \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|(?:the )?\\d{1,2}(?:st|nd|rd|th)? (?:of )?${MONTH}(?![\\p{L}])|today|tomorrow|tonight|this weekend|next weekend|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)`;
const HOUR = "(?:\\d{1,2}(?::\\d{2})?(?: ?[ap]\\.?m\\b\\.?)?|noon|midnight)", TIME = `(?:(?:from |at |@ ?)?${HOUR}(?: ?(?:to|-|–|until|till) ?(?:${HOUR}|sold out|dark))?)`;
const WHEN = new RegExp(`(?:^|[\\s,])(?:on )?(?<when>${DATE}(?:,? (?:morning|afternoon|evening|night))?(?:,? ${TIME}(?![\\p{L}\\d]))?|(?:from |at )?${HOUR} ?(?:to|-|–|until|till) ?${HOUR}(?: (?:on |this |next )?${DATE})?|at (?:\\d{1,2}(?::\\d{2})? ?[ap]\\.?m\\b|\\d{1,2}:\\d{2}|noon)(?: (?:on )?${DATE})?)(?![\\p{L}\\d/])`, "iu");
const ASK_FOR = /(?:^|[\s,])(?:(?:please )?(?:call|text|phone|ring|contact)|ask for) (?!(?:me|us|at|on|my|now|today|for|or|if)\b)(?<who>\p{L}[\p{L}'-]+(?: (?!at\b|on\b)\p{L}[\p{L}'-]+)?) (?:at |on )?(?=\+?\(?\d[\d ().-]{5,})/iu;
const CALL = /(?:^|[\s,])(?:(?:please )?(?:call|text|phone|ring|contact|my (?:phone )?number is|phone(?: number)?|with my number|tel\.?)[: ]*(?:me (?:at|on) |at |on )?)?(?<phone>\+?\(?\d[\d ().-]{5,}\d)(?![\d/])/i;
const COST = /(?:^|[\s,])(?:(?:for|only|just|asking)(?: only)? )?(?<price>[$€£]\s?\d[\d,.]*\d|[$€£]\s?\d|\d[\d,.]* ?(?:dollars|euros|pounds|bucks|€|\$))(?<per> (?:an hour|per hour|a day|each|or best offer|obo))?/i;
const PLACE = /(?:^|[\s,])(?:(?:last seen |near |held )?(?:at|near|in|on|by)) (?<where>(?!\d{1,2}(?::\d{2})?\s*(?:$|,|[ap]\.?m\b|o'clock|to\b|until\b|till\b|-))(?!noon\b|midnight\b|my (?:photo|picture)|it\b|which\b)[\p{L}\d][^,;]{2,60}?)(?=$|[,;]| (?:from|this|next) (?=[\p{L}\d])|(?! on \d+(?:st|nd|rd|th)(?: (?:and|street|st|avenue|ave|road)\b|$)) on (?=(?:the )?\d|(?:a |every |both )?(?:mon|tues?|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|week|new year|christmas))|(?<= (?:street|road|drive|avenue|lane|boulevard|court|way|st|rd|dr|ave|ln|blvd)) (?=\d))/iu;

const upper = text => text.replace(/^\p{Ll}/u, letter => letter.toLocaleUpperCase());
const tidy = text => text.replace(/\s+/g, " ").replace(/^[\s,;:.–-]+|[\s,;:–-]+$/g, "");
const NAMES = /\b(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|march|april|june|july|august|september|october|november|december)\b/g;
const ADDRESS = /(?:^|[\s,])(?<where>\d{1,5}[a-z]? (?:[\p{L}\d.']+ ){1,3}(?:street|st|avenue|ave|road|rd|drive|dr|lane|ln|boulevard|blvd|court|ct|way|place|pl|circle|cir|terrace|trail|parkway|pkwy)\b\.?(?:, \p{L}[\p{L} ]{2,24}(?=\s*(?:,|$)))?)/iu;
/** Takes when, where, a number and a price out of what follows. What is left over comes back as `left`. */
export function readDetails(text) {
  // "Call Emma 555-0101": whose number it is stands beside it.
  const whose = ASK_FOR.exec(text)?.groups.who ?? ""; if (whose) text = text.replace(new RegExp(` ${whose} (?=(?:at |on )?\\+?\\(?\\d)`), " ");
  const found = {}; let left = ` ${text} `; const take = (pattern, name, shape = upper) => { const hit = pattern.exec(left); if (!hit) return; const said = tidy(`${hit.groups[name]}${hit.groups.per ?? ""}`); if (!said) return; found[name] = shape(said); left = `${left.slice(0, hit.index)} , ${left.slice(hit.index + hit[0].length)}`; };
  if ((CALL.exec(left)?.groups.phone.match(/\d/g) ?? []).length >= 7) take(CALL, "phone");
  take(COST, "price"); take(WHEN, "when", said => upper(said.replace(/^(?:from|at) /i, "").replace(NAMES, upper).replace(/(?<=\p{L} \d{1,2}(?:st|nd|rd|th)?) (?=20\d\d\b)/gu, ", ").replace(/(?<=\d ?)([ap])\.?m\b\.?/gi, (_, part) => `${part.toUpperCase()}M`))); take(PLACE, "where", said => upper(properPlace(said)).replace(/(?<!\p{L})(?:vfw|ymca|ywca|pta)(?!\p{L})/giu, all => all.toUpperCase()));
  // "Saturday at 8, 12 oak street": an address needs no "at".
  if (!found.where) take(ADDRESS, "where", properPlace);
  if (found.price) found.price = found.price.replace(/\d{4,}/, digits => Number(digits).toLocaleString("en-US")); if (whose && found.phone) found.whose = properName(whose);
  return { ...found, left: tidy(left.replace(/(?:\s*,\s*)+/g, ", ")) };
}

const QUOTED = "[\"“”'‘’]?", SAYS = `(?:(?:that|which) (?:says?|reads?)|saying|reading|with the (?:words?|text)|to say)[: ]+${QUOTED}(?<says>.+?)${QUOTED}`;
const OF_PHOTO = "(?:(?:on|onto|to|over|in) (?:my|this|the|a|our) (?:photo|picture|pic|image|selfie)(?: of .{2,40})?)";
const CAPTION = [
  new RegExp(`^(?:put|add|write|place|type)(?: the)?(?: (?:words?|text|caption|title))? ["“](?<says>[^"”]{1,120})["”] ${OF_PHOTO}$`, "iu"),
  new RegExp(`^(?:put|add|write|place|type)(?: the)? (?:words?|text|caption|title)(?: (?<says>(?!(?:on|onto|to|over|in) (?:my|this|the|a|our) ).{1,120}?))? ${OF_PHOTO}$`, "iu"),
  new RegExp(`^(?:put|add|write|place) (?:some |a |a few )?(?:words?|text|captions?|title) ${OF_PHOTO}$`, "iu"),
  new RegExp(`^${DO} (?:a |my own )?memes?(?: (?:with|out of|from) (?:my|this|a) (?:photo|picture|pic))?$`, "iu"),
];
/** The six palettes by the names people use. */
const POSTER_COLORS = { yellow: "sunny", gold: "sunny", golden: "sunny", sunny: "sunny", orange: "sunny", blue: "sky", "light blue": "sky", "sky blue": "sky", red: "berry", pink: "berry", "dark red": "berry", dark: "night", black: "night", "dark blue": "night", navy: "night", "navy blue": "night", green: "leaf", "dark green": "leaf", "light green": "leaf", white: "plain", plain: "plain", "black and white": "plain" };
export const COLOR_NAMES = Object.keys(POSTER_COLORS).sort((a, b) => b.length - a.length).join("|");
export const posterColor = name => POSTER_COLORS[String(name ?? "").toLowerCase()] ?? "";
export const NO_COLORS = "(?:light |dark )?(?:purple|violet|brown|gr[ae]y|silver|turquoise|teal|lilac|beige)";
const ANY_COLOR = `${COLOR_NAMES}|${NO_COLORS}`;
const COLORED = new RegExp(`^(.*?\\b(?:an?|the|my|our|some) ${NICE})(${ANY_COLOR}) (${NICE}(?:${PAGE}|(?:warning |yard |door )?signs?)\\b.*)$`, "iu"), IN_COLOR = new RegExp(`^(.*\\b(?:${PAGE}|signs?)\\b.*?),? (?:in|and make it|make it|with a) (${ANY_COLOR})(?: colou?rs?| background)?[.!?]*$`, "iu");
const SIGN = new RegExp(`^${DO} (?:a |an |the )?${NICE}(?:(?:door|yard|warning|store|shop|window|office|wall) )?(?:sign|notice)(?: ${SAYS}| for (?:the |my |our )?(?<place>[\\p{L}' -]{2,40}))?$`, "iu");
const SAYS_SIGN = new RegExp(`^${DO} (?:an? |the |some )?${NICE}["“']?(?<says>(?:no|do not|don't|please|keep|beware of|caution:?|wash|watch|mind)(?: [\\p{L}']+){1,6}|wet (?:paint|floor)|out of order|private property|employees only|quiet please|slow down|(?:we're |sorry,? we're )?(?:open|closed)|reserved|restrooms?|exit|push|pull|welcome|lemonade stand)["”']? signs?(?: for (?:the |my |our )?[\\p{L}' -]{2,40})?$`, "iu");
const FORMS = [
  new RegExp(`^(?:${DO} )?(?:an? |the |my |our |some )?${NICE}(?<kind>(?!${PAGE}).{2,60}?) (?:${PAGE}|signs?|notices?|ads?)(?<rest>[ ,:].*)?$`, "iu"),
  new RegExp(`^(?:${DO} )?(?:an? |the |my |our |some )?${NICE}${PAGE}(?: maker)?(?: (?:${SAYS}|(?<link>for|to (?:advertise|announce|sell|find)|about|announcing|advertising|inviting \\p{L}+ to)(?: (?:my|our|the|an?|his|her|their))? (?<what>.+)))?$`, "iu"),
];
const NOT = /\b(?:movie|film|band|rock|pin-?up|wanted dead|motivational|travel|vintage|propaganda|political|science|school project|book report|powerpoint|slides?|canva|photoshop|word document|website|pdf|html|css|ideas?)\b/i;
const NOT_WHAT = /^(?:(?:room|wall|bedroom|office|living room|dorm|movie|film|game|book|album|school|science|history|class project|project)(?![\p{L}'-])(?! (?:sale|play|fair))|.*\b(?:about|explaining|showing|with a|with an|with the) )/iu;
// The five other languages of the app, in their short forms.
const TONGUES = [
  /^(?:quiero |quisiera |puedes |podrías |vamos a )?(?:haz(?:me)?|hacer(?:me)?|hagamos|crea[r]?|abre|abrir) (?:un|el|otro) (?:cartel|póster|poster|afiche|volante|folleto)(?: (?:de|para)(?: (?:mi|la|una|un|el))? (?<what>.{3,50}))?$/iu,
  /^(?:je veux |je voudrais |peux-tu |tu peux )?(?:fais(?:-moi)?|faire|faisons|crée[r]?|ouvre) (?:une?|l'|autre) ?(?:affiche|flyer|prospectus|pancarte)(?: (?:de|pour)(?: (?:mon|ma|la|une?|le))? (?<what>.{3,50}))?$/iu,
  /^(?:lass uns |ich möchte |ich will |kannst du |bitte )?(?:mach(?:e|en)?|erstell(?:e|en)?|öffne)?(?: ?mir)? ?(?:ein(?:en?)?|das|den|noch ein(?:en)?) (?:plakat|poster|flyer|aushang|flugblatt)(?: (?:für) (?:(?:meinen|meine|mein|den|die|das|einen|eine|ein) )?(?<what>.{3,50}?))?(?: (?:machen|erstellen))?$/iu,
  /^(?:voglio |vorrei |puoi )?(?:fare|farmi|fa(?:i|mmi)|facciamo|crea(?:re)?|apri) (?:un|il|uno|un altro) (?:volantino|poster|manifesto|cartello|locandina)(?: (?:per|di)(?: (?:il mio|la mia|una?|la|il))? (?<what>.{3,50}))?$/iu,
  /^(?:quero |queria |você pode |pode |vamos )?(?:fazer|faça|faz|criar?|crie|abra|abrir) (?:uma?|o|outro) (?:cartaz|pôster|poster|panfleto|folheto)(?: (?:de|para)(?: (?:o meu|a minha|uma?|a|o))? (?<what>.{3,50}))?$/iu,
];

const PET_GONE = new RegExp(`^(?:my|our) (?<pet>${PETS})(?: (?:is|has been|has gone|went|got|ran)) (?:lost|missing|away)(?<more>[^.!?]*?)[,.!;]*(?: (?:so|and|can you|could you|please|i need you to|help me))* ?(?:${DO}|i need|i want) (?:a |an |some )?(?:(?:lost|missing)(?: \\p{L}+)? )?${PAGE}(?: for (?:him|her|it))?(?:[,.:;! ]+(?<rest>.+))?$`, "iu");
const BAND = new RegExp(`^${DO} (?:a |an |the |my )?${NICE}${PAGE} for (?:my|our) band(?:'s (?:show|gig|concert))?(?:[ ,]+(?:we're |we are |is |who is |that is )?(?:playing|performing|live))?(?<rest>[ ,].*)?$`, "iu");
function kindOf(words) { for (const [design, start] of KINDS) { const hit = start.exec(words); if (hit) return { design, title: hit.groups.title, after: words.slice(hit[0].length) }; } return null; }
const NAMED = /^(?:[, ]*(?:for|called|named|whose name is|her name is|his name is|the name is))[ :]+(?:(?:my|our) (?:cat|dog|pet|\p{L}+)[, ]+)?(?<name>\p{Lu}[\p{L}'-]{1,24}?(?: \p{Lu}[\p{L}'-]{1,24}?)?)(?:'s)?(?=$|[ ,])/u;
const NTH = n => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
/** A lost pet's name in small letters: "for whiskers, gray cat", "for luna she is black", "his name is max". */
const PET_NAME = /^[, ]*(?:for|called|named) (?:(?:my|our) (?:cat|dog|pet|kitten|puppy|bird|parrot|rabbit|bunny|hamster|horse)[, ]+(?:named |called )?)?(?!(?:my|our|the|a|an|his|her|their|this|it|cat|dog|pet|lost|missing)\b)(?<name>\p{Ll}[\p{L}'-]{1,20})(?=$|,| (?:he|she|it|is|who|last|call|text|reward|from|a|an|the|with)\b|\.)/u, NAME_IS = /[, .]*(?:and )?(?:(?:his|her|its|the cat's|the dog's) name(?:'s| is)|(?:he|she|it)(?:'s| is) (?:called|named)|who(?:'s| is) (?:called|named)|answers to|(?:called|named)) (?<name>\p{L}[\p{L}'-]{1,20})(?=$|[ ,.])/iu, REWARD = /\breward\b/i;
const TURNS = /[, ]+(?:and |who )?(?:(?:he|she|they)(?:'s| is|'re| are)? |who(?:'s| is) )?(?:turn(?:s|ing)|(?:will|going to) (?:be|turn)) (?<age>\d{1,3})(?: years old)?(?=$|[ ,])/iu;
/** What the kind of poster was said to be, and the details after it. */
const WHOSE = /^(?:(?:my|our) )?(?:sons?|daughters?|child|children|kids?|wife|husband|partner|brother|sister|friend|best friend|boss|coworker|niece|nephew|grandsons?|granddaughters?|cousin)(?:'s|s') (?=[\p{L}\d])/iu;
function fill(design, title, after) {
  const texts = {}; let rest = after;
  if (design === "party") {
    // "A birthday invitation for Emma's 7th birthday party": the party named last says more. "Grandma's 80th" is a birthday.
    const said = rest.replace(/^[, ]*(?:for|to) /i, "").replace(/^((?:my )?\p{L}+(?:'s|s')) (\d{1,3}(?:st|nd|rd|th))(?! birthday)(?=$|[ ,])/iu, "$1 $2 birthday"), closer = said !== rest && kindOf(said);
    if (closer?.design === "party") { title = closer.title; rest = closer.after; }
    // The guests know whose child it is by the name, not by "daughter".
    title = title?.replace(WHOSE, "");
    const turns = TURNS.exec(rest); if (turns) { rest = `${rest.slice(0, turns.index)} ${rest.slice(turns.index + turns[0].length)}`; title = `${NTH(Number(turns.groups.age))} birthday`; }
  }
  if (design === "lost" || design === "party") { const hit = NAMED.exec(rest); if (hit && !kindOf(hit.groups.name)) { texts.name = hit.groups.name; rest = rest.slice(hit[0].length); } }
  if (design === "lost" && !texts.name) { const hit = PET_NAME.exec(rest) ?? NAME_IS.exec(rest); if (hit) { texts.name = properName(hit.groups.name); rest = `${rest.slice(0, hit.index)} ,${rest.slice(hit.index + hit[0].length)}`; } }
  const { left: over, whose, ...found } = readDetails(rest), left = design === "sale" ? over.replace(/[, ]*(?:with |and )?(?:an? |the )?arrows?$/i, "") : design === "lost" ? over.replace(/(?<=^|[, ])(?:lost|missing|(?:last )?seen)(?=\s*(?:,|$))/gi, "").replace(/^(?:[, ]*(?:and |who |it's |it is |(?:he|she)(?:'s| is) |it has |(?:he|she) has )+)/i, "").replace(/(?<=[, ])(?:(?:and )?(?:he|she|it)(?:'s| is) )/gi, "") : over, more = tidy(left.replace(/^(?:(?:and|with|for|it'?s|is|on|of|selling|we have|there (?:is|are|will be)|because|who is|which is)(?:[ ,]+|$))+/i, ""));
  if (design === "lost" && found.price && REWARD.test(left)) { found.details = [left.replace(/[, ]*(?:(?:there is |with )?a )?reward(?: of)?/i, ""), `reward ${found.price}`].map(tidy).filter(Boolean).join(", "); delete found.price; }
  if (whose) { if (design === "help") texts.name ??= whose; else found.phone = `${whose} ${found.phone}`; }
  Object.assign(texts, found); if (title) texts.title = upper(tidy(title.replace(/^(?:my|our) /i, all => WHOSE.test(title) ? all : "").replace(WHOSE, "").replace(/^(?:the|an?) /i, "")));
  if (texts.details) texts.details = upper(texts.details); else if (more && /\p{L}/u.test(more)) { if (design === "forsale" && !texts.name) texts.name = upper(more.replace(/^(?:my|our|an?) /i, "")); else texts.details = upper(more); }
  if (design === "party" && texts.name) { if (!/'s\b|s' /.test(texts.title ?? "")) texts.title = `${texts.name}'s ${(texts.title ?? "Party").replace(/^\p{Lu}/u, letter => letter.toLowerCase())}`; delete texts.name; }
  if (design === "event" && texts.price) texts.details = [texts.details, texts.price].filter(Boolean).join(", ");
  return { design, texts };
}

/** @param photo whether a photo is attached to the chat
 *  @returns {{design?: string, texts?: object, here?: true} | null} an empty wish opens the page */
export function parsePosterRequest(content, { photo = false } = {}) {
  // "Make a red poster for a bake sale", "a yard sale flyer in blue": the color is no word for the poster. "A black cat poster" has no color named for the poster itself.
  const said = String(content ?? ""), hit = said.length > 400 ? null : COLORED.exec(said) ?? IN_COLOR.exec(said), palette = hit && (posterColor(hit[2]) || "none");
  const wish = palette ? readPoster(hit.length > 3 ? hit[1] + hit[3] : hit[1], { photo }) : null; return wish ? { ...wish, ...(palette === "none" ? { otherColor: true } : { palette }) } : readPoster(content, { photo });
}
function readPoster(content, { photo = false } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 400 || /\n/.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[‘’]/g, "'").replace(/\b(\p{L}{2,})s (?=(?:(?:\d{1,3}(?:st|nd|rd|th)|first|surprise) )?(?:birthday|graduation|retirement|party|baby shower|bridal shower)\b)/giu, (all, name) => isFirstName(name) && !isFirstName(`${name}s`) || /^(?:mom|dad|grandma|grandpa|son|daughter|sister|brother|wife|husband)$/i.test(name) ? `${isFirstName(name) ? properName(name) : name}'s ` : all).replace(/\s+/g, " ").replace(END, ""), plain = text.replace(WISH, ""), here = photo ? { here: true } : {};
  for (const form of CAPTION) { const hit = form.exec(plain); if (hit) { const says = hit.groups?.says && tidy(hit.groups.says.replace(/^["“']|["”']$/g, "")); return { design: "caption", texts: says ? { title: says } : {}, ...here }; } }
  const sign = SIGN.exec(plain); if (sign) return { design: "sign", texts: sign.groups.says ? { title: upper(tidy(sign.groups.says)) } : {}, ...here };
  // "Make a no parking sign": the words stand before the sign.
  const short = SAYS_SIGN.exec(plain); if (short) return { design: "sign", texts: { title: upper(tidy(short.groups.says)) }, ...here };
  if (/^(?:make|create|design|print|i need|i want)?(?: (?:me|us))?(?: ?(?:a|an|the))? ?help[- ]wanted (?:sign|poster|flyer|notice|ad)$/i.test(plain)) return { design: "sign", texts: { title: "Help wanted" }, ...here };
  // "My dog is lost, make a poster": the same wish the other way round.
  const gone = PET_GONE.exec(text); if (gone) return { ...fill("lost", `lost ${gone.groups.pet}`, `, ${[gone.groups.more, gone.groups.rest].map(part => tidy(part ?? "")).filter(Boolean).join(", ")}`), ...here };
  const band = BAND.exec(plain); if (band) return { ...fill("event", "Live music", band.groups.rest ?? ""), ...here };
  const before = FORMS[0].exec(plain), kind = before && kindOf(before.groups.kind);
  if (kind) {
    // "A lost dog called Rex poster" and "a poster" with more words before it than the kind.
    if (tidy(kind.after) || /^ ?(?:ideas?|template|board|size|paper)\b/i.test(before.groups.rest ?? "")) return null;
    return { ...fill(kind.design, kind.title, before.groups.rest ?? ""), ...here };
  }
  const page = FORMS[1].exec(plain);
  if (page) {
    const { says, what, link = "" } = page.groups; if (says) return { design: "sign", texts: { title: upper(tidy(says)) }, ...here };
    if (!what) return new RegExp(`^${DO} `, "i").test(plain) || /^(?:an? |my )?(?:poster|flyer|flier)s?$/i.test(plain) && plain !== text ? { ...here } : null;
    const known = kindOf(what); if (known) return { ...fill(known.design, known.title, known.after), ...here };
    if (NOT.test(plain) || NOT_WHAT.test(what) || /^about$/i.test(link)) return null;
    if (/^to sell$/i.test(link)) return { ...fill("forsale", "", ` ${what}`), ...here };
    // Something of their own: the words up to the first detail are its name.
    const { left, ...found } = readDetails(what), [title, ...more] = left.split(/, | with | featuring /); if (!title || title.length > (more.length || Object.keys(found).length ? 100 : 60)) return null;
    return { design: "event", texts: { ...found, title: upper(tidy(title)), ...(more.length ? { details: upper(tidy(more.join(", "))) } : {}) }, ...here };
  }
  const selling = /^(?:(?:make|create|design|print) (?:an? )?(?:ad|advert|advertisement) (?:to sell|for)) (?:my|our|an?) (?<what>.+)$/i.exec(plain); if (selling && /\bto sell\b/i.test(plain)) return { ...fill("forsale", "", ` ${selling.groups.what}`), ...here };
  for (const form of TONGUES) { const hit = form.exec(text); if (hit) return hit.groups?.what ? { design: "event", texts: { title: upper(tidy(hit.groups.what)) }, ...here } : { ...here }; }
  return null;
}

/** @param begun whether a poster lies there already, for "open the posters" */
export function posterAnswer(wish = {}, more) { const said = openedWith(wish, more); return wish.otherColor ? `${said}\n\nA poster can be yellow, blue, red, green, dark or white.` : said; }
function openedWith({ design, texts = {}, here } = {}, { begun = false } = {}) {
  if (!design) return begun ? "Here is the poster you began." : here ? "Choose a design. Your photo goes on it." : "Choose a design, and we make it yours. It stays on this device.";
  if (design === "caption") return here ? "Your photo is there. Write on it, and move the words where you want them." : "Choose your photo, and we put your words on it. It stays on this device.";
  if (design === "sign" && texts.title) return "Here it is. Change what you like, and save it to print.";
  return Object.keys(texts).some(role => role !== "title") ? "Here it is, with what you told me. Check it, fill in the rest, and save it to print or send." : "Here is a design for it. Write what is missing, and save it to print or send.";
}
