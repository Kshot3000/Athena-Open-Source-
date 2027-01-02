/**
 * ROOM-PLAN-1: "Plan my living room, 12 by 14 feet", "Make a floor plan of my
 * bedroom with a queen bed and a desk", "Will a 7 foot sofa fit in a 10 by 12
 * room?". Only whole sentences about a room and its furniture; decorating
 * ideas, a party in the living room and paint for its walls go on as before.
 */
import { keptAll as keptFormAll, RegExp } from "./kept-pattern.mjs";
import { extraOf, growsRoom, roomReal, roomSaid } from "./roomplan-real.mjs";
import { FOOT, LARGEST, SMALLEST, THINGS, fitsIn, isMetric, readLength, showArea, showLength } from "./roomplan-logic.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|well|now|um|uh)[, ]+)*(?:athena[,:]? )?(?:(?:(?:can|could|would|will) (?:you|we|i)|let's|let us|i want to|i'd like to|i would like to|i need to|we want to|i want you to|help me(?: to)?|how (?:do|can|should) i) )*(?:please )?(?:help me(?: to)? )?/, TAIL = /(?:,? (?:please|for (?:me|us)|now|to scale|athena|por favor|bitte|per favore|s'il te plaît))*[.?!\s]*$/u;
const NUMBER = { four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, twenty: 20 }, COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, my: 1, the: 1, our: 1, some: 1 };
const tidy = content => String(content ?? "").toLowerCase().replace(/[‘’′`´]/g, "'").replace(/[“”″]|''/g, "\"").replace(/\s+/g, " ").trim().replace(/^[¡¿]\s*/, "").replace(COURTESY, "").replace(TAIL, "")
  .replace(keptFormAll(`\\b(${Object.keys(NUMBER).join("|")})(?= (?:by|x|feet|foot|ft)\\b)|(?<=\\b(?:by|x) )(${Object.keys(NUMBER).join("|")})\\b`, "g"), word => NUMBER[word]).replace(/(\d) and a half/g, "$1.5").replace(/(\d)-(?=(?:foot|feet|ft|inch|by|meter|metre)\b)/g, "$1 ").replace(/(\d ?(?:by|x))-/g, "$1 ");

/* ---- Sizes ---- */
const UNIT = "(?:'|\"|cm\\b|mm\\b|m\\b|ft\\b|feet\\b|foot\\b|in\\b(?= ?(?:by|x|,|$|wide|long))|inch(?:es)?\\b|centim\\p{L}*|met(?:er|re|ro)s?\\b|mètres?\\b|metri\\b|pies\\b|zoll\\b|fuß\\b)", LONG = `\\d{1,4}(?:[.,]\\d{1,2})?(?: ?(?:'|ft|feet|foot) ?(?:and )?\\d{1,2} ?(?:"|in\\b|inch(?:es)?\\b)?| ?${UNIT})?`;
const SIZE = new RegExp(`(?:(?:,|\\(|:|-| that is| that's| which is| it's| it is| is| of| at| measuring| about| de| di| da| von| mit) ?)*(?:a )?(?<![\\p{L}\\d])(${LONG}) ?(?:by|x|×|times|por|sur|per|mal|auf) ?(${LONG})(?: (?:in size|big|large))?\\)?`, "u");
/** "12 by 14 feet" in centimeters, and the sentence without it. A bare number is in the owner's own unit, unless no room is that large. */
export function takeSize(text, metric, small = false) {
  const hit = SIZE.exec(text); if (!hit) return { text }; const named = one => /[^\d.,\s]/.test(one), unitOf = one => /[^\d.,\s]+$/.exec(one)?.[0] ?? ""; let [, a, b] = hit; if (named(b) && !named(a)) a += ` ${unitOf(b)}`;
  const own = Math.max(...[a, b].map(one => named(one) ? 0 : Number(one.replace(",", ".")))), meters = metric && (own <= 9.5 || own > 40), few = [a, b].every(one => named(one) || Number(one.replace(",", ".")) <= 15), read = one => small ? readLength(metric || named(one) || !few ? one : `${one} ft`, { metric, small: true }) : readLength(one, { metric: meters }), w = read(a), d = read(b); if (!w || !d) return { text };
  return { text: `${text.slice(0, hit.index)} ${text.slice(hit.index + hit[0].length)}`.replace(/\s+/g, " ").replace(/ ,/g, ",").replace(/[,:\s]+$/, "").trim(), w, d };
}

/* ---- Rooms ---- */
const OWNER = "(?:(?:my|our|the|a|an|this|that|your|his|her|their|new|own|old|small|little|tiny|big|large|empty|narrow|long|square|rectangular|main|master|guest|spare|second|first|upstairs|downstairs|son's|daughter's|kid's|kids'|kids|child's|children's|baby's|teen's|mom's|mum's|dad's|\\p{L}+'s) )*";
const ROOMS = [["living", "living ?room|family room|sitting room|lounge|den|front room|tv room"], ["kids", "(?:kid's|kids'|kids|child's|children's|baby's|baby|girl's|boy's) (?:bed)?room|nursery|playroom"], ["bedroom", "bed ?room|dorm(?: room)?"], ["dining", "dining (?:room|area)"], ["kitchen", "kitchen|eat-in kitchen"], ["office", "(?:home )?office|study|work ?room|craft room"], ["bath", "bath ?room|washroom|powder room|half bath"], ["empty", "room|studio|studio apartment|basement|den|space"]];
const roomOf = said => { const text = String(said ?? "").trim(); if (/(?:kid's|kids'|kids|child's|children's|baby's|son's|daughter's|teen's) (?:bed)?room$/.test(text)) return "kids"; return ROOMS.find(([, names]) => new RegExp(`(?:^|\\s)(?:${names})$`, "u").test(text))?.[0] ?? null; };
const ROOM = `(${OWNER}(?:${ROOMS.map(([, names]) => names).join("|")}))`;

/* ---- Things ---- */
const NAMES = [["corner", "(?:corner|l[- ]shaped?|sectional) (?:sofa|couch)|sectional"], ["loveseat", "love ?seat|(?:small|two|2)[- ]?(?:seater )?(?:sofa|couch)"], ["sofa", "sofa(?: bed)?|couch|futon|settee"], ["armchair", "arm ?chair|recliner|easy chair|accent chair"], ["coffee", "coffee table"], ["tv", "(?:tv|television|media)(?: (?:stand|console|unit|cabinet))?"], ["bookcase", "book ?(?:case|shelf|shelves)|shelves|shelf"], ["piano", "piano"],
  ["king", "(?:california |cal )?king(?:[- ]size(?:d)?)?(?: bed)?"], ["queen", "queen(?:[- ]size(?:d)?)?(?: bed)?|bed"], ["full", "(?:full|double)(?:[- ]size(?:d)?)? bed"], ["twin", "(?:twin|single)(?:[- ]size(?:d)?)?(?: xl)? bed|day ?bed"], ["bunk", "bunk ?beds?"], ["crib", "crib|cot"], ["nightstand", "night ?stand|bedside table|night table"], ["dresser", "dresser|chest of drawers"], ["wardrobe", "wardrobe|armoire|closet"],
  ["round", "round (?:dining )?table"], ["table", "(?:dining |kitchen )?table"], ["officechair", "(?:office|desk|gaming) chair"], ["chair", "(?:dining )?chair"], ["sideboard", "sideboard|buffet|credenza|hutch"], ["fridge", "fridge|refrigerator|freezer"], ["stove", "stove|oven|range"], ["counter", "counter|island"], ["kitchensink", "kitchen sink"], ["desk", "desk"], ["cabinet", "(?:filing |file )?cabinet"], ["tub", "bath ?tub|tub"], ["shower", "shower"], ["toilet", "toilet"], ["sink", "(?:bathroom )?sink|vanity"], ["washer", "washer|washing machine|dryer"], ["rug", "(?:area )?rug|carpet"], ["lamp", "(?:floor )?lamp"], ["plant", "(?:house ?)?plant"]].map(([kind, names]) => [kind, new RegExp(`^(?:${names})$`)]);
const ACROSS = /^(\d{1,3}(?:[.,]\d{1,2})? ?(?:'|"|ft|feet|foot|in|inch(?:es)?|cm|m|meters?|metres?)(?: ?\d{1,2} ?(?:"|in|inch(?:es)?))?)(?:[- ](?:wide|long))? /;
/** "a desk by the window", "a lamp in the corner", "a nightstand next to the bed": the thing, and where it is to stand. */
const WHERE = / (?:(?:right |over |up )?(?:by|near|next to|beside|under(?:neath)?|below|in front of|against|along|close to|at|to|opposite) (?:the |my |a )?(.+)|in(?:to)? (?:the |a )?(corner)(?: of the room)?)$/;
function placed(said) { const text = String(said ?? "").trim(), hit = WHERE.exec(text); if (!hit) return { text }; const place = (hit[2] ?? hit[1]).replace(/^(?:room )(?=door|window)/, ""), near = /^windows?$/.test(place) ? "window" : /^(?:door|entrance|doorway)$/.test(place) ? "door" : /^corner$/.test(place) ? "corner" : /^walls?$/.test(place) ? "" : thingOf(place)?.kind; return near === undefined ? { text } : { text: text.slice(0, hit.index), near }; }
/** "two 24 inch nightstands" as { kind, many, w? }, or null */
export function thingOf(said, metric = false) {
  let text = String(said ?? "").trim().replace(/\bhalf\b/g, ""), many = 1; const extra = /^(?:another|one more|a second|an extra|a new) /.exec(text); if (extra) text = text.slice(extra[0].length); const count = /^(\d{1,2}|\p{L}+) (?!foot|feet|ft|inch|in\b|cm|m\b|')/u.exec(text); if (count && (COUNT[count[1]] || /^\d$/.test(count[1]))) { many = COUNT[count[1]] ?? Number(count[1]); text = text.slice(count[0].length); }
  const whole = extraOf(text); let size = {}; const both = whole ? null : SIZE.exec(text); if (both && both.index === 0) { const { text: rest, w, d } = takeSize(text, metric, true); size = { w, d }; text = rest; } else if (!whole) { const one = ACROSS.exec(text); if (one) { size = { w: readLength(one[1], { small: true }) }; text = text.slice(one[0].length); } }
  text = text.replace(/^(?:(?:new|old|big|large|small|little|nice|wooden|white|black|leather|standard|regular|normal|own|tall|long|wide) )+/, ""); const kind = [text, text.replace(/s$/, ""), text.replace(/shelves$/, "shelf")].map(one => NAMES.find(([, form]) => form.test(one))?.[0]).find(Boolean); const more = kind ? null : whole ?? extraOf(text); if (!kind && !more || many > 12) return null;
  // Two beds that are longer than their kind.
  if (!size.w && !size.d) { if (kind === "king" && /^cal/.test(text)) size = { w: 182.9, d: 213.4 }; if (kind === "twin" && / xl /.test(text)) size = { w: 96.5, d: 203.2 }; }
  const { w, d } = size; return { ...(more ?? { kind }), many, ...(extra && !/new/.test(extra[0]) && { extra: true }), ...(w >= 20 && w <= 900 && { w }), ...(d >= 10 && d <= 900 && { d }) };
}
/** @returns {{ things, missed }} or null where nothing in the list is furniture */
function thingsOf(text, metric) { const all = String(text ?? "").split(/\s*(?:,|;|&|\band\b|\bplus\b)\s*/).filter(Boolean).map(part => { const { text: what, near } = placed(part), one = thingOf(what, metric); return [part, one && near ? { ...one, near } : one]; }), things = all.map(([, one]) => one).filter(Boolean); return things.length && things.length >= all.length / 2 ? { things, missed: all.filter(([, one]) => !one).map(([part]) => part.replace(/^(?:an?|my|the|our|some) /, "")) } : null; }

/* ---- The sentences ---- */
const PLAN = "(?:room|floor|furniture|bedroom|kitchen|living room|bathroom|office)[- ]?(?:plan|layout|lay-out|planner|arrangement|blueprint)", MAKE = "(?:make|draw|create|design|sketch|start|do|build|show|open|give|need|i need|i want|want|get|draw up)", END = "(?: (?:with|that has|including|containing|and put in) (.+))?";
const FORMS = [
  [new RegExp(`^(?:plan(?: out)?|lay out|arrange|re-?arrange|furnish|re-?organi[sz]e|re-?design|design|map out) (?:the (?:furniture|layout|floor plan) (?:in|of|for) |furniture (?:in|for) )?${ROOM}${END}$`, "u"), 1, 2],
  [new RegExp(`^(?:${MAKE} )?(?:me |us )?(?:(?:a|the|my|an|new) )*${PLAN}(?: (?:(?:of|for) )?${ROOM})?${END}$`, "u"), 1, 2],
  [new RegExp(`^(?:${MAKE} )?(?:me |us )?${ROOM} (?:floor|furniture) ?(?:plan|layout)${END}$`, "u"), 1, 2],
  [/^(?:arrange|re-?arrange|move(?: around)?|place|lay out|plan) (?:the |my |our |some )?furniture(?: around)?$/, 0, 0],
];
// ROOM-SIZE-1: said with its size, a room is enough: "draw a 12 by 15 foot bedroom", "I need a layout for a 12 by 20 living room".
const WITH_SIZE = [
  [new RegExp(`^(?:draw|sketch|create|design|plan|lay out)(?: me| us)? ${ROOM}${END}$`, "u"), 1, 2], [new RegExp(`^(?:${MAKE} )?(?:me |us )?(?:(?:a|the|my|an|new) )*(?:plan|layout|lay-out|arrangement) (?:(?:of|for) )?${ROOM}${END}$`, "u"), 1, 2],
  [new RegExp(`^${ROOM}[,.]?(?: and| so)?(?: please)?(?: (?:help me(?: to)?|can you|could you|how (?:do|should|can|would) i|i want to|i need to))? (?:arrange|re-?arrange|plan|lay out|furnish|set up|design) (?:it|the furniture)$`, "u"), 1, 0],
];
const FIT = new RegExp(`^(?:(?:can|could|will) (?:i|we) (?:fit|get|squeeze) |(?:will|would|does|do|can|could) |(?:is there|do i have|do we have|have i got) (?:enough )?(?:room|space) for |(?:see|check|find out|tell me|know) if )?(.+?)(?: (?:be able to )?(?:fits?|go|stand)(?: in(?:to|side)?)?| in(?:to|side)?) ${ROOM}$`, "u"), ASKS_FIT = /^(?:will|would|does|do|can|could|is there|have|see|check|find|tell|know)\b/;
const ADD = new RegExp(`^(?:add|put) (.+?) (?:to|in|into|on) (?:the|my|our) (?:${PLAN}|floor ?plan)$`, "u");
const OTHER = [
  [/^(?:planifica|diseña|amuebla|organiza|distribuye|haz (?:un|el) plano (?:de|del|para)|dibuja (?:un|el) plano (?:de|del|para)) (?:(?:mi|el|la|un|una|nuestro|nuestra) )?(.+)$/u, { living: "sal[oó]n|sala(?: de estar)?|living", bedroom: "dormitorio|habitaci[oó]n|cuarto|rec[aá]mara", dining: "comedor", kitchen: "cocina", office: "oficina|despacho|estudio", bath: "baño" }],
  [/^(?:planifie|aménage|meuble|organise|dessine|fais (?:un|le) plan (?:de|du|pour)|dessine (?:un|le) plan (?:de|du|pour)) (?:(?:mon|ma|le|la|un|une|notre) )?(.+)$/u, { living: "salon|séjour", bedroom: "chambre", dining: "salle à manger", kitchen: "cuisine", office: "bureau", bath: "salle de bains?" }],
  [/^(?:plane|plan|richte|möbliere|gestalte|mach(?:e)? (?:mir )?(?:einen|den) (?:raum|grundriss|möbel)\p{L}* (?:von|für)|zeichne (?:mir )?(?:einen|den) (?:raum|grundriss|möbel)\p{L}* (?:von|für)) (?:(?:mein|meine|meinen|meinem|meiner|das|die|den|ein|eine|unser) )?(.+?)(?: ein)?$/u, { living: "wohnzimmer", kids: "kinderzimmer", bedroom: "schlafzimmer|zimmer", dining: "esszimmer", kitchen: "küche", office: "büro|arbeitszimmer", bath: "bad(?:ezimmer)?" }],
  [/^(?:pianifica|progetta|arreda|organizza|fai (?:una|la) piantina (?:di|del|della|per)|disegna (?:una|la) pianta (?:di|del|della|per)) (?:(?:il|la|mio|mia|un|una|nostro|nostra) )*(.+)$/u, { living: "soggiorno|salotto|sala", bedroom: "camera(?: da letto)?|stanza", dining: "sala da pranzo", kitchen: "cucina", office: "ufficio|studio", bath: "bagno" }],
  [/^(?:planeje|planeja|projete|mobilie|organize|faça (?:uma|a) planta (?:de|do|da|para)|desenhe (?:uma|a) planta (?:de|do|da|para)) (?:(?:meu|minha|o|a|um|uma|nosso|nossa) )*(.+)$/u, { living: "sala(?: de estar)?", bedroom: "quarto", dining: "sala de jantar", kitchen: "cozinha", office: "escrit[oó]rio", bath: "banheiro" }],
];

/**
 * @param region such as "en-US": which unit a bare number is in
 * @returns {{ kind?, w?, d?, things?, missed?, fit?, add?, wrong? } | null} `wrong` is a size no room has
 */
export function parseRoomplanRequest(content, { region = globalThis.navigator?.language } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 400) return null; const metric = isMetric(region), whole = tidy(raw); if (/^\/room ?plan$/.test(whole)) return {}; const other = roomSaid(raw); if (other) return parseRoomplanRequest(other, { region });
  // "Open my bedroom plan" is the one that is kept, not a new one.
  const again = /^(?:open|show(?: me)?|go (?:back )?to|see|bring up) ((?:my|the|our) .+?)(?: (?:floor )?(?:plan|layout))$/.exec(whole), mine = again && /^(?:my|the|our) (?:\p{L}+ )?(?:\p{L}*room|kitchen|office|nursery|lounge|den|basement|study)$/u.test(again[1]) && roomOf(again[1]); if (mine && mine !== "empty") return { kind: mine, again: true };
  const asked = tidy(raw.replace(/^(?:hey |ok |okay )?(?:athena,? )/i, "")), question = String(raw).toLowerCase().replace(/[’]/g, "'").replace(/^(?:hey |ok |okay )?(?:athena,? )/, "");
  const added = ADD.exec(whole); if (added) { const got = thingsOf(added[1], metric); return got && { add: true, ...got }; }
  // The room's size stands last, the sofa's before it: "will a 7 by 3 foot sofa fit in a 10 by 12 room".
  if (ASKS_FIT.test(question)) {
    const fits = /^(.*?\b(?:fits?|go|stand|for)\b.*) (?=(?:a|an|my|the|our|this|\d).*$)/.exec(tidyFit(question)), cut = fits ? [...tidyFit(question).matchAll(/(?<!\d) in(?:to|side)?(?= )/g)].at(-1)?.index ?? -1 : -1;
    if (cut > 0) { const head = tidyFit(question).slice(0, cut), tail = takeSize(tidyFit(question).slice(cut).replace(/^ in(?:to|side)? /, ""), metric), hit = FIT.exec(`${head} in ${tail.text || "room"}`.replace(/ (?:an?|my|the)$/, " room").replace(/ (?:foot|feet|ft|meters?|metres?)$/, " room")), one = hit && thingOf(hit[1].replace(/^(?:an?|my|the|our|this) (?=\d)/, ""), metric), several = hit && !(one?.many < 2) ? thingsOf(hit[1].replace(/^both /, ""), metric) : null, things = several && !several.missed.length ? several.things : one && [one]; if (things && (tail.w || /\bfits?\b|\b(?:room|space) for\b/.test(head))) return { kind: roomOf(hit[2]) ?? "empty", fit: { ...things[0], many: 1 }, ...(things.length + things[0].many > 2 && { all: things }), ...sized(tail) }; }
  }
  const { text, w, d } = takeSize(asked, metric), size = sized({ w, d });
  for (const [form, room, list] of w ? [...FORMS, ...WITH_SIZE] : FORMS) {
    const hit = form.exec(text) ?? form.exec(text.replace(/^((?:\p{L}+ )+?)(with .+)$/u, "$1room $2")); if (!hit) continue; const with_ = list && hit[list] ? thingsOf(hit[list], metric) : null; if (list && hit[list] && !with_) return null;
    const named = room && hit[room] ? roomOf(hit[room]) : roomOf(/(?:^|\s)((?:living |bed|bath)?room|kitchen|office) (?=(?:plan|layout|arrangement))/.exec(text)?.[1]) ; return { ...(named && (named !== "empty" || w || with_ || hit[room]) && { kind: named }), ...size, ...with_ };
  }
  for (const [form, rooms] of OTHER) { const hit = form.exec(text); if (!hit) continue; const kind = Object.entries(rooms).find(([, names]) => new RegExp(`^(?:${names})$`, "u").test(hit[1].trim()))?.[0]; if (kind) return { kind, ...size }; }
  return null;
}
const tidyFit = said => said.replace(/[?.!\s]+$/, "").replace(/ (?:please|athena)$/, "").replace(/\s+/g, " ").replace(/(\d)-(?=(?:foot|feet|ft|inch|by|meter|metre)\b)/g, "$1 ").replace(keptFormAll(`\\b(${Object.keys(NUMBER).join("|")})(?= (?:by|x|feet|foot|ft)\\b)|(?<=\\b(?:by|x) )(${Object.keys(NUMBER).join("|")})\\b`, "g"), word => NUMBER[word]);
const sized = ({ w, d }) => !w ? {} : [w, d].some(n => n < SMALLEST || n > LARGEST) ? { wrong: true } : { w, d };

/** What is said while the page is open. */
export function hearRoomplan(content, { region, kind } = {}) {
  const text = tidy(content); if (!text || text.length > 200) return null; const real = roomReal(content, { metric: isMetric(region), kind }); if (real) return real;
  if (/^(?:(?:show|see|look at|view)(?: (?:me|it|this|the room))* )?(?:in )?(?:3 ?d|three d)(?: view)?$|^(?:(?:show|let)(?: me)?(?: see)?|see|look at) (?:the|my) (?:room|bedroom|living room|kitchen|bathroom|office)(?: again| now)?$/.test(text)) return { look: "above" }; if (/^(?:stand|go|step|walk)(?: me)? (?:in|inside|into)(?: (?:it|the room|my room))?$/.test(text)) return { look: "inside" };
  if (/^(?:(?:go )?back to (?:the )?|show (?:me )?(?:the )?|(?:the )?)(?:floor )?plan$/.test(text)) return { look: "plan" }; if (/^(?:undo|undo (?:that|it)|go back|(?:put|bring|get) (?:it|that|them|everything) back(?: (?:where|how|the way) (?:it|that|they) (?:was|were))?)$/.test(text)) return { undo: true };
  const metric = isMetric(region), size = /^(?:make|set) (?:it|the room|my room) (?=\d)|^(?:the|my|our) (?:\w+ )?(?:room|bedroom|kitchen|office)(?: is|'s) (?:(?:about|actually|really|only) )*(?=\d)|^(?:it(?:'s| is) )?(?:about )?(?=\d[\d.]*(?: ?(?:feet|foot|ft|m|meters?))? ?(?:by|x|×) ?\d)/.exec(text); if (size) { const got = sized(takeSize(text.slice(size[0].length), metric)); if (got.w || got.wrong) return got; }
  const more = /^(?:add|put in|put|give me|i need|bring) (.+?)(?: (?:to|in|into) (?:it|the room|my room|there|here))?$/.exec(text), got = more && thingsOf(more[1], metric); return got ? { add: true, ...got } : parseRoomplanRequest(content, { region });
}

/**
 * ROOM-TALK-1: what is said right after she spoke of the plan, with the page
 * closed or open: "add a couch", "and a coffee table", "will a queen bed fit",
 * "rotate the couch", "what's in it", "save it".
 * @param {{ kind?: string, on?: boolean }|null} lately the thing her last answer was about, and whether there is one that "it" can mean
 */
export function parseRoomTalk(content, { region, lately } = {}) {
  if (!lately) return null; const real = roomReal(content, { metric: isMetric(region), kind: lately.kind }); if (real) return lately.on ? real : loose(real); const text = tidy(content).replace(/^(?:(?:and|also|plus|now|then|actually|yes|no)[, ]+)+/, "").replace(/ (?:too|as well|also)$/, ""), metric = isMetric(region); if (!text || text.length > 200) return null;
  if (/^(?:what(?:'s| is| do i have| have i got| do we have)(?: all)? (?:in (?:it|there|the room|my room)|on (?:it|the plan))|what(?:'s| is) there|list (?:it|everything))(?: now| so far)?$/.test(text)) return { tell: true };
  if (/^(?:save|download|export|print) (?:it|this|that|the plan|the room)(?: as (?:a|an) (?:picture|image|photo|png))?$/.test(text)) return { save: true };
  if (/^(?:how (?:big|large) is (?:it|the room|that))$/.test(text)) return { size: true };
  if (/^(?:add |put in )?(?:another|one more|a second)(?: one)?$/.test(text)) return lately.kind ? { add: true, things: [{ kind: lately.kind, many: 1 }], missed: [] } : null;
  const fits = /^(?:(?:will|would|does|can|could|is there (?:still )?(?:room|space) for|do i (?:still )?have (?:room|space) for)(?: i| we)?(?: still)?(?: also)?(?: fit| get| squeeze)? )?(.+?)(?: (?:still |also )?(?:fits?|go))?(?: in(?:to)? (?:it|there|here|the room|that room))?$/.exec(tidyFit(String(content ?? "").toLowerCase().replace(/[’]/g, "'").replace(/^(?:(?:and|also|ok|okay|so|athena)[, ]+)+/, "").replace(/ (?:too|as well|also)(?=[?.!\s]*$)/, ""))), asks = /\bfits?\b|\b(?:room|space) for\b/i.test(content);
  if (asks) { const said = fits?.[1].replace(/^(?:an?|my|the|our|this) (?=\d)/, "").replace(/ (?:too|as well|also)$/, ""), one = fits && thingOf(said, metric), several = fits && !(one?.many < 2) ? thingsOf(said.replace(/^both /, ""), metric) : null, things = several && !several.missed.length ? several.things : one && [one]; return things ? { fit: { ...things[0], many: 1 }, ...(things.length + things[0].many > 2 && { all: things }), here: true, ...(/\b(?:too|also|still|as well)\b/i.test(content) && { too: true }) } : null; }
  // "What about a king bed?" asks the same of another thing.
  const about = /^(?:what|how) about (?:an? |two |three |one )?(.+)$/.exec(text), instead = about && thingsOf(text.replace(/^(?:what|how) about /, "").replace(/ instead$/, ""), metric); if (instead && !instead.missed.length) return { fit: { ...instead.things[0], many: 1 }, ...(instead.things.length + instead.things[0].many > 2 && { all: instead.things }), here: true };
  const more = /^(?:and |also |plus )/i.test(flatStart(content)) && thingsOf(text, metric); if (more) return { add: true, ...more };
  const wish = hearRoomplan(text, { region }); return wish && !wish.fit && !wish.kind && Object.keys(wish).length ? wish : null;
}
/** "Make it bigger" with no thing she just spoke of is about the room, and "how long is it" about something else. */
function loose(wish) { const it = !wish.kind && !wish.hole; return wish.real === "size" && it && wish.grow ? growsRoom(wish) : wish.real === "ask" && wish.a && !wish.a.kind && !wish.a.hole ? null : wish; }
const flatStart = content => String(content ?? "").trim().replace(/^(?:ok|okay|yes|athena)[, ]+/i, "");
const plural = (kind, many) => many < 2 ? known(kind) : `${many} ${thingName(kind).replace(/(?:sh|ch|s|x)$/, "$&e")}s`, thingName = one => { const said = one.name ?? THINGS[one.kind ?? one].name; return said === "TV stand" ? said : said.toLowerCase(); }, listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`, upper = text => text.charAt(0).toUpperCase() + text.slice(1);
/** What stands in a room, in words. */
export function roomContents(room) { const many = new Map(); for (const item of room.items) { const name = thingName(item), had = many.get(name); many.set(name, [item, (had?.[1] ?? 0) + 1]); } return listed([...many.values()].map(([item, count]) => plural(item, count))); }
const byThe = near => near === "corner" ? "in the corner" : `by the ${THINGS[near] ? thingName(near) : near}`;
/** @param now { room, named, trouble, fits, bare } what came of it, from the page */
export function roomTalkAnswer(wish, now, how = {}) {
  const long = cm => showLength(cm, how), { room, named } = now;
  if (!room) return wish.undo ? "Taken back. No room is left on the plan." : "There is no room plan yet. Say how big the room is, and I will start one.";
  if (wish.wrong) return roomplanAnswer(wish, room, how); if (wish.tell) return room.items.length ? `In your ${named}, ${long(room.w)} by ${long(room.d)}: ${roomContents(room)}.` : `Your ${named} is ${long(room.w)} by ${long(room.d)} and still empty.`;
  if (wish.size) return now.thing ? `The room is ${long(room.w)} by ${long(room.d)}, and the ${thingName(now.thing)} ${long(now.thing.w)} by ${long(now.thing.d)}.` : `${long(room.w)} by ${long(room.d)}.`; if (wish.save) return "Here is the plan as a picture."; if (wish.look) return wish.look === "plan" ? "Here is the plan." : "Here is the room in 3D."; if (wish.undo) return now.done === false ? "There is nothing to take back." : "Taken back.";
  if (wish.fit) { const { kind } = wish.fit, w = wish.fit.w ?? THINGS[kind].w, d = wish.fit.d ?? THINGS[kind].d, it = `${upper(known(wish.fit))} is ${long(w)} by ${long(d)}`; if (wish.all) return `${now.fits ? "Yes" : "No"}. ${now.fits ? `There is a free place for ${listed(wish.all.map(one => plural(one, one.many)))}.` : `With what stands there now, I find no free place for ${listed(now.left.map(known))}.`}`; return now.fits ? `Yes. ${it}, and there is a free place for it. Say “add ${known(wish.fit)}” to put it in.` : now.bare ? `Not with everything that stands there now. ${it}. Take something out and it fits.` : `No. ${it}, and the room is ${long(room.w)} by ${long(room.d)}.`; }
  const stuck = now.trouble ? ` ${now.trouble}` : "";
  if (wish.add && now.kept) return `There is ${known(now.kept)} in it already. Say “add another ${thingName(now.kept)}” for one more.`;
  if (wish.add) { const missed = wish.missed?.length ? ` I have no ${wish.missed.slice(0, 2).join(" or ")}, so take Something else for that and give it its size.` : "", counts = wish.things.map(thing => [thing, room.items.filter(one => one.kind === thing.kind && one.name === thing.name).length]), twice = counts.filter(([thing, all]) => all > thing.many); return `${upper(listed(wish.things.map(one => plural(one, one.many))))} ${wish.things.length > 1 || wish.things[0].many > 1 ? "are" : "is"} in your ${named} now${wish.things.length === 1 && wish.things[0].near && now.there ? `, ${byThe(wish.things[0].near)}` : ""}${now.out ? `, in place of the ${thingName(now.out)}` : ""}.${wish.things.length === 1 && wish.things[0].name ? now.usual ?? "" : ""}${twice.length && !now.out ? ` That makes ${listed(twice.map(([kind, all]) => plural(kind, all)))}.` : ""}${stuck}${missed}`; }
  return `Your ${named} is ${long(room.w)} by ${long(room.d)} now.${stuck}`;
}
const known = one => { const said = thingName(one); return `${/^[aeiou]/i.test(said) ? "an" : "a"} ${said}`; };
/** @param room what is on the page now  @param how { metric, signs, locale }  @param now { packed } from packs(), for several things at once */
export function roomplanAnswer(wish, room, how = {}, now = {}) {
  const long = cm => showLength(cm, how); if (wish.wrong) return `A room can be from ${long(SMALLEST)} to ${long(LARGEST)} wide. Say it like this: plan a bedroom, ${how.metric ? "3.5 by 4 m" : "12 by 14 feet"}.`;
  if (wish.fit) {
    const { kind } = wish.fit, w = wish.fit.w ?? THINGS[kind].w, d = wish.fit.d ?? THINGS[kind].d; if (!room) return `Tell me how big the room is, like this: will ${known(wish.fit)} fit in a ${how.metric ? "3 by 4 m" : "10 by 12 foot"} room?`;
    if (wish.all) { const { left: out, room: tried } = now.packed ?? { left: [] }, all = listed(wish.all.map(one => plural(one, one.many))); return out.length ? `Not without something in the way. I tried ${all} in ${long(room.w)} by ${long(room.d)}, in usual sizes, and found no free place for ${listed(out.map(known))}. Here is the room to scale, so you can try it yourself.` : `Yes. ${upper(all)} fit into ${long(room.w)} by ${long(room.d)} in usual sizes, with nothing in the door's way.${tried ? ` That leaves ${showArea(Math.max(0, tried.w * tried.d - tried.items.filter(({ kind: one }) => !THINGS[one].flat).reduce((sum, one) => sum + one.w * one.d, 0)), how)} of free floor.` : ""} Here is the room to scale.`; }
    const left = fitsIn(room, { w, d }), it = `A ${wish.fit.w && !wish.fit.name ? "" : "usual "}${known(wish.fit).replace(/^an? /, "")} is ${long(w)} by ${long(d)}`; if (!left) return `No. ${it}, and the room is ${long(room.w)} by ${long(room.d)}.`;
    if (wish.fit.name === "Pool table") return `Yes. ${it}. In the middle, that leaves ${long(left.side)} at the sides and ${long(left.foot / 2)} at the ends. A usual cue is ${long(147)} long, so measure whether you can play from every side.`;
    if (THINGS[kind].flat || wish.fit.name && !wish.fit.wall) return `Yes. ${it}. In the middle, that leaves ${long(left.side)} at the sides and ${long(left.foot / 2)} at the ends.`;
    const tight = Math.min(left.side, left.foot) < 2 * FOOT - 1; return `Yes. ${it}. With its back to the middle of a wall, that leaves ${long(left.side)} on each side and ${long(left.foot)} in front.${tight ? " That is tight to walk through." : ""} Here is the room to scale.`;
  }
  const missed = wish.missed?.length ? ` I have no ${wish.missed.slice(0, 2).join(" or ")}, so take Something else for that and give it its size.` : "";
  if (wish.add) return room ? `It is in your room plan now.${missed}` : "There is no room plan yet. Say how big the room is, and I will start one.";
  if (room && (!wish.kind || wish.again)) return "Here is your plan. Drag things where you want them, then press See it in 3D.";
  if (!room) return "Choose the room and its size, and I will put the furniture in.";
  return `Here is the room to scale, ${long(room.w)} by ${long(room.d)}. ${wish.w ? "" : "Put in its real size at the side. "}Drag things where you want them, then press See it in 3D.${missed}`;
}
