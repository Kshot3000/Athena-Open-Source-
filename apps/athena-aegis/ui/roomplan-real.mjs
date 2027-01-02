/**
 * ROOM-REAL-1: what people say about the room on the plan: "the couch is 90
 * inches", "make the bed a king", "put the bed on the left wall", "add a
 * window", "what's in the way", "how much space is left". Only reads; what
 * comes of it is done in roomplan-does.mjs. Asked only while the plan is open
 * or right after she spoke of it. English only.
 */
import { kept, keptAll } from "./kept-pattern.mjs";
import { INCH, readLength } from "./roomplan-logic.mjs";
import { takeSize, thingOf } from "./roomplan-source.mjs";

/* ---- Things without a button of their own ---- */
// [names, called, wide, deep, high in inches, whether its back goes to a wall]. Usual sizes, which she names, so they can be put right.
const MORE = [["treadmill", "Treadmill", 30, 70, 55, 1], ["(?:exercise|stationary|spin|peloton) bike|peloton", "Exercise bike", 24, 48, 52, 1], ["elliptical(?: (?:machine|trainer))?", "Elliptical", 28, 70, 65, 1], ["rowing machine|rower", "Rowing machine", 24, 96, 36, 1], ["(?:weight|workout) bench", "Weight bench", 24, 48, 45, 0],
  ["(?:8 (?:ft|foot|feet) )?(?:pool|billiards?) table", "Pool table", 100, 56, 32, 0], ["(?:ping[- ]?pong|table tennis) table", "Ping-pong table", 108, 60, 30, 0], ["air hockey table", "Air hockey table", 96, 48, 32, 0], ["foos ?ball table", "Foosball table", 56, 30, 36, 0], ["drum ?(?:set|kit)|drums", "Drum set", 60, 60, 48, 0],
  ["bean ?bag(?: chair)?", "Bean bag", 36, 36, 30, 0], ["ottoman|foot ?stool|pouf", "Ottoman", 24, 24, 18, 0], ["bench", "Bench", 48, 16, 18, 1], ["(?:end|side|lamp) table", "End table", 22, 22, 24, 1], ["(?:console|entry|hall) table", "Console table", 48, 14, 30, 1], ["(?:make ?up|dressing) table|make ?up vanity", "Dressing table", 40, 18, 30, 1], ["(?:rocking chair|rocker|glider)", "Rocking chair", 28, 34, 40, 0], ["chaise(?: lounge| longue)?", "Chaise", 30, 65, 34, 1],
  ["changing table", "Changing table", 38, 20, 38, 1], ["play ?pen|pack ?(?:'?n'?|and) ?play", "Playpen", 40, 28, 30, 1], ["high ?chair", "High chair", 24, 24, 40, 0], ["toy (?:box|chest)", "Toy box", 36, 18, 20, 1], ["(?:storage )?(?:trunk|chest)", "Chest", 36, 18, 18, 1], ["dog (?:crate|kennel|cage)", "Dog crate", 42, 28, 30, 1], ["(?:dog|cat|pet) bed", "Pet bed", 36, 24, 8, 1], ["cat (?:tree|tower)", "Cat tree", 24, 24, 60, 1], ["litter ?box", "Litter box", 20, 16, 8, 1],
  ["(?:electric )?fire ?place", "Fireplace", 48, 16, 42, 1], ["(?:christmas|xmas|holiday) tree", "Christmas tree", 50, 50, 84, 0], ["(?:full[- ]length |floor |standing )?mirror", "Mirror", 24, 4, 65, 1], ["radiator", "Radiator", 40, 8, 24, 1], ["bar ?stool", "Bar stool", 16, 16, 29, 0], ["dish ?washer", "Dishwasher", 24, 24, 34, 1], ["(?:trash|garbage) (?:can|bin)", "Trash can", 16, 12, 26, 1], ["shoe rack", "Shoe rack", 30, 12, 20, 1], ["coat (?:rack|stand)", "Coat rack", 20, 20, 70, 1], ["(?:laundry )?(?:hamper|laundry basket)", "Hamper", 18, 14, 26, 1]];
/** "treadmill" as a thing with its usual size in centimeters, or null. */
export function extraOf(text) {
  const row = MORE.find(([names]) => kept(`^(?:${names})s?$`).test(text)); if (!row) return null; const [, name, w, d, h, wall] = row, cm = n => Math.round(n * INCH * 10) / 10; return { kind: "box", name, w: cm(w), d: cm(d), h: cm(h), ...(wall && { wall: true }) };
}

/* ---- Words ---- */
const COUNTS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, eighteen: 18, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, ninety: 90 };
const LONG = "(?:feet|foot|ft|inch(?:es)?|in|cm|centimet(?:er|re)s?|m|met(?:er|re)s?|'|\")";
/** "two and a half feet" becomes "2.5 feet", "a foot" 1 foot, "a few inches" 3 inches. */
const figures = text => text.replace(/\bhalf (?:a|of a) (foot|meter|metre)\b/g, "0.5 $1").replace(/\b(?:a )?couple(?: of)? (?=feet|inches|meters|metres)/g, "2 ").replace(/\b(?:a )?few (?=feet|inches|centimeters)/g, "3 ").replace(/\ban? (?=foot\b(?! (?:stool|board))|inch\b|met(?:er|re)\b)/g, "1 ").replace(keptAll(`\\b(${Object.keys(COUNTS).join("|")})(?= (?:and a half |more )?(?:${LONG}|by|degrees)(?![\\p{L}]))`, "gu"), word => COUNTS[word]).replace(/(\d) and a half/g, "$1.5").replace(/(\d)[- ](?=(?:foot|feet|ft|inch)\b)/g, "$1 ");
const clean = content => figures(String(content ?? "").toLowerCase().replace(/[‘’′`´]/g, "'").replace(/[“”″]|''/g, "\"").replace(/\s+/g, " ").trim().replace(/[.!?\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay|so|well|now|um|uh|yes|and|also|then|actually|wait|but|athena)[, ]+|no, ?)+/, "")
  .replace(/^(?:(?:(?:can|could|would|will) you|let's|let us|i want to|i'd like to|i would like to|i need to|we need to|i want you to|you can|help me) )+(?:please )?/, "").replace(/^please /, "").replace(/(?:,? (?:please|for (?:me|us)|now|instead|then|too|as well|athena|thanks|thank you))+$/, ""));
const IT = /^(?:it|that|this|them|that one|this one|the thing)$/;
/** "the bed", "both nightstands", "it": what is meant on the plan, or null where it is no thing of a room. */
function ref(said, metric) {
  const text = String(said ?? "").trim(); if (IT.test(text)) return {}; const many = /^(?:both|all|every|each|all of|both of)(?: of)? /.test(text), bare = text.replace(/^(?:(?:both|all|every|each)(?: of)? )?(?:(?:the|my|our|that|this|those|these|his|her|their) )?(?:other )?/, ""); if (!bare || /^(?:an?|another|one more|some|\d+) /.test(bare)) return null;
  const hole = /^(?:(left|right|top|bottom|back|front) )?(door|doorway|entrance|window)(s?)$/.exec(bare); if (hole) return { hole: hole[2] === "window" ? "window" : "door", ...(hole[1] && { on: WALLS[hole[1]] }), ...((many || hole[3]) && { all: true }) };
  const one = thingOf(bare, metric); if (!one || one.many > 1 && !/^(?:two|2) /.test(bare) || one.near) return null; const all = many || one.many > 1 || /s$/.test(bare) && !/^(?:drums|chest of drawers)$/.test(bare) && !!thingOf(bare.replace(/(?:(shel)ves|s)$/, (_, shelf) => shelf ? "shelf" : ""), metric); return { kind: one.kind, ...(one.name && { name: one.name }), ...(/^beds?$/.test(bare) && { plain: "bed" }), ...(all && { all: true }) };
}
const largeAs = said => { const two = /^(\d[\d.]*) ?(?:by|x|×) ?(\d[\d.]*)$/.exec(said); return !!two && Math.min(two[1], two[2]) >= 6 && Math.max(two[1], two[2]) <= 40; };
/** "Make it 12 by 16" is the room, and "make it 5" may be anything. */
const aboutIt = (one, size, said, kind) => one.kind || one.hole || (size.pair ? kind === "rug" || !largeAs(said) && Math.min(...size.pair) < 200 : kept(`\\d ?${LONG}(?![\\p{L}])`, "u").test(said));
/** "A twin" is a bed too, where something turns into it. */
const bedOf = (said, metric) => thingOf(said, metric) ?? (/^(?:an? )?(?:twin|single|full|double|bunk)(?:[- ]size)?(?: xl)?$/.test(said) ? thingOf(said.replace(/( xl)?$/, "$1 bed"), metric) : null);
const WALLS = { top: 0, upper: 0, back: 0, far: 0, north: 0, right: 1, "right-hand": 1, east: 1, bottom: 2, lower: 2, front: 2, near: 2, south: 2, left: 3, "left-hand": 3, west: 3 }, SIDE = Object.keys(WALLS).join("|");
const WAYS = { left: [-1, 0], right: [1, 0], up: [0, -1], upwards: [0, -1], down: [0, 1], downwards: [0, 1], forward: "front", forwards: "front", out: "front", back: "back", backward: "back", backwards: "back" };
const ALONG = `(?:(\\d[\\d.,]* ?${LONG}(?: ?\\d{1,2} ?(?:"|in|inch(?:es)?))?|a (?:little(?: bit)?|bit|tad|touch)|slightly) )?`;
/** Where something is to go: a wall, a corner, the middle, so far to a side, beside or between other things. */
function placeOf(said, metric) {
  let text = String(said ?? "").trim().replace(/^(?:over|back|right|all the way) (?=(?:to|on|against|in|into|at|by) )/, "").replace(/ (?:of|in) (?:the|my) room$/, ""); let hit;
  if (hit = kept(`^(?:to|on|onto|against|along|at|by|near|up against|over by|facing) (?:the |that |my )?(?:(${SIDE}) (?:side )?wall|(${SIDE}) (?:hand )?side|wall on the (${SIDE})|(other|opposite) (?:wall|side)|wall (?:with|that has) the (window|door)|(window|door) wall)$`).exec(text)) return { wall: hit[4] ? "across" : hit[5] ?? hit[6] ?? WALLS[hit[1] ?? hit[2] ?? hit[3]] };
  if (hit = /^(?:to|on|at) (?:the |its )?(left|right|other)(?:[- ]hand)?(?: side)? of (.+)$/.exec(text)) { const to = ref(hit[2], metric); return to?.kind ? { beside: to, side: { left: -1, right: 1 }[hit[1]] ?? "other" } : null; }
  if (hit = kept(`^(?:to|in|into|at) (?:the )?(${SIDE})[- ](${SIDE})(?: hand)? corner$`).exec(text)) { const two = [WALLS[hit[1]], WALLS[hit[2]]]; return two[0] % 2 === two[1] % 2 ? null : { corner: two }; }
  if (/^(?:to|in|into|at) (?:the|a|that) corner$/.test(text)) return { corner: "any" };
  if (/^(?:in|into|to|at|on) (?:the )?(?:(?:very |exact )?(?:middle|center|centre))(?: of (?:the|my|that|its) (?:room|floor|wall|\w+ ?room))?$/.test(text)) return { middle: / wall$/.test(text) ? "wall" : "room" };
  if (hit = /^(?:between|in between) (.+) and (.+)$/.exec(text)) { const two = [ref(hit[1], metric), ref(hit[2], metric)]; return two.every(one => one?.kind || one?.hole) ? { between: two } : null; }
  if (hit = /^(?:(?:across|opposite)(?: from)?|facing|on the other side from) (.+)$/.exec(text)) { const to = ref(hit[1], metric); return to?.kind || to?.hole ? { across: to } : null; }
  if (hit = kept(`^${ALONG}(?:further |farther )?away from (.+)$`).exec(text)) { const to = /^(?:the |that )?walls?$/.test(hit[2]) ? "wall" : ref(hit[2], metric); return to === "wall" || to?.kind || to?.hole ? { off: to, far: far(hit[1]) } : null; }
  if (hit = kept(`^${ALONG}(?:more |over |further |farther )?(?:over )?(?:to (?:the|my) )?(left|right|up|upwards|down|downwards|forwards?|backwards?|back|out)(?: (?:from|of) the wall)?(?: (?:by )?${ALONG.replace(" )?", ")")})?$`).exec(text)) { const by = far(hit[1] ?? hit[3]); return { way: WAYS[hit[2]], ...(by && { far: by }), side: hit[2] }; }
  if (hit = /^(?:(?:a (?:little|bit) )?closer to|right next to|next to|beside|by|near|under(?:neath)?|below|in front of|over to|to|against|at|along) (.+)$/.exec(text)) { const to = ref(hit[1], metric); return to?.kind || to?.hole ? { near: to, ...(/^in front/.test(text) && to.kind && { front: true }) } : null; }
  return null;
}
const far = said => !said ? null : /\d/.test(said) ? readLength(said, { small: true }) : 15;
const HEAD = "(?:move|put|push|place|slide|shift|set|stand|bring|pull|scoot|drag|nudge|hang)", MAKE = "(?:make|turn|change|switch|convert)";
const GROW = { bigger: [1, 1], larger: [1, 1], smaller: [-1, -1], wider: [1, 0], narrower: [-1, 0], longer: ["long", 1], shorter: ["long", -1], deeper: [0, 1], shallower: [0, -1] }, GROWS = Object.keys(GROW).join("|"), THE_ROOM = /^(?:the|my|our|this)(?: whole)? (?:(?:\w+ )?room|\w*room|kitchen|office|nursery)$/;

/** The same said of the room: wider is from left to right, longer from top to bottom. */
export const growsRoom = ({ grow, far: by }) => { const [w, d] = GROW[grow]; return { real: "grow", w: w === "long" ? 0 : w, d, ...(by && { far: by }) }; };

/** "60 by 30 inches", "84 inches long", "7 feet wide and 3 feet deep" as { w, d, long, h } */
function sizeIn(said, metric) {
  const text = said.replace(/^(?:only|about|around|actually|really|exactly|just|like|almost|nearly) /, "").replace(/^an? (?=\d)/, ""), both = /^\d/.test(text) && / ?(?:by|x|×) ?/.test(text) ? takeSize(text, metric, true) : null; if (both?.w) return !both.text || /^(?:in size|big|large)$/.test(both.text) ? { pair: [both.w, both.d] } : null;
  const size = {}; for (const part of text.split(/ ?(?:,| and ) ?(?=\d)/)) { const hit = kept(`^(\\d[\\d.,]* ?${LONG}?(?: ?\\d{1,2} ?(?:"|in|inch(?:es)?))?)(?: (wide|across|long|deep|tall|high))?$`).exec(part), value = hit && readLength(hit[1], { metric, small: true }); if (!value) return null; size[{ long: "long", deep: "d", tall: "h", high: "h" }[hit[2]] ?? "w"] = value; }
  return Object.keys(size).length ? size : null;
}
const KNOWN = content => /^[\s\S]{2,160}$/.test(String(content ?? ""));

/**
 * @param kind what "it" is, where that is known
 * @returns one wish for roomplan-does.mjs, as { real: "size" | "become" | ... }, or null
 */
export function roomReal(content, { metric = false, kind = "" } = {}) {
  if (!KNOWN(content)) return null; const text = clean(content); let hit; if (!text) return null; if (/^(?:undo|go back|(?:put|bring|get) (?:it|that|them|everything) back)\b/.test(text)) return null; const question = /^(?:how|what|where|is|are|does|do|can|will|would|why|which)\b/.test(text);
  return question ? asked(text, metric) : told(text, metric, kind) ?? (hit = /^(?:there is|there's|we have|i have|i've got|the room has|my room has) (?=(?:an?|another|one|two|\d) (?:\w+ )?(?:door|window))/.exec(text), hit ? told(`add ${text.slice(hit[0].length)}`, metric, kind) : null);
}

function told(text, metric, kind) {
  let hit;
  /* The room itself */
  if (/^(?:make (?:it|the room)|(?:show|see|look at)(?: me)?(?: (?:it|the room|this))?(?: (?:in|at|by))?(?: the)?) (?:evening|night|night ?time|dark)$/.test(text)) return { real: "light", evening: true }; if (/^(?:make (?:it|the room)|(?:show|see|look at)(?: me)?(?: (?:it|the room|this))?(?: (?:in|at|by))?(?: the)?) (?:day|day ?time|daylight)$/.test(text)) return { real: "light", evening: false };
  if (hit = /^(?:(?:use|show|switch to|change to|give me|measure(?: it)? in|show (?:it|me|everything) in|in|make it) )(meters|metres|metric|centimeters|feet|inches|feet and inches|imperial)$/.exec(text)) return { real: "unit", metric: /^(?:m|c)/.test(hit[1]) };
  if (/^(?:clear|empty|empty out|clear out) (?:the|my|this) (?:whole )?(?:room|plan|\w+ ?room)$|^(?:remove|take out|take away|clear)(?: out)? (?:everything|it all|all of it|all the furniture|all furniture|the furniture)$|^take (?:everything|it all|all of it|all the furniture|the furniture) out$/.test(text)) return { real: "empty" };
  if (hit = /^(?:remove|take out|take away|delete|clear)(?: out)? (?:everything|all) (?:but|except(?: for)?) (.+)$/.exec(text)) { const but = hit[1].split(/,? and |, /).map(one => ref(one, metric)); return but.every(one => one?.kind) ? { real: "empty", but } : null; }
  if (/^(?:delete|remove|throw away) (?:this|the|my) (?:room|plan|room plan|floor plan)$/.test(text)) return { real: "drop" }; if (/^(?:start|make|plan|add|draw|do) (?:a new|another|a second) (?:room|plan|one|room plan)$/.test(text)) return { real: "fresh" };
  if (hit = /^(?:show|open|go (?:back )?to|switch to|see|bring up|take me to)(?: me)? (?:the|my|our) (other|next|last|previous|first) (?:room|plan|room plan)$/.exec(text)) return { real: "go", to: hit[1] };
  if (hit = kept(`^make (?:the|my|our|this)(?: whole)? (?:\\w+ )?\\w*(?:room|kitchen|office|nursery) ${ALONG}(${GROWS})(?: by (\\d[\\d.]* ?${LONG}))?$`).exec(text)) { const by = far(hit[1] ?? hit[3]); return growsRoom({ grow: hit[2], ...(by && { far: by }) }); }
  if (/^(?:make|give|turn) (?:it|the room|my room) (?:an? |into an? )?l[- ]shaped?(?: room)?$|^(?:it|the room|my room)(?:'s| is)(?: an?)? l[- ]shaped?$/.test(text)) return { real: "cant", what: "shape" }; if (/^(?:re)?name (?:it|(?:the|this|my) (?:room|plan|\w*room)) (?:to |as )?.+$|^call (?:it|(?:the|this|my) (?:room|plan)) (?!a day|a night|quits|even).+$/.test(text)) return { real: "cant", what: "name" }; if (/^paint (?:it|the walls?|the room|this room|one wall)(?: .+)?$|^(?:make|change) the (?:walls?|floor)(?: color)? .+$/.test(text)) return { real: "cant", what: "color" };

  /* One thing for another, and two that change places */
  if (hit = /^(?:swap|switch|exchange|trade|replace|change)(?: out)? (.+?) (?:for|with|and|to|by) (.+)$/.exec(text)) { const one = ref(hit[1], metric), new_ = /^(?:an?|some) /.test(hit[2]), two = new_ ? bedOf(hit[2], metric) : ref(hit[2], metric); if (one && !one.hole && two?.kind) return new_ || /^(?:replace|change)/.test(text) ? { real: "become", ...one, to: two } : { real: "trade", a: one, b: two }; }
  if (hit = /^(?:swap|switch|trade) (?:the )?(?:places|positions)(?: (?:of|with|between))? (.+?) and (.+)$/.exec(text)) { const a = ref(hit[1], metric), b = ref(hit[2], metric); if (a?.kind && b?.kind) return { real: "trade", a, b }; }
  if (hit = kept(`^${MAKE} (.+?) (?:into |to )?(an? .+)$`).exec(text) ?? /^((?:the|my|our) .+?|it)(?:'s| is)(?: actually| really)? (an? .+)$/.exec(text)) { const one = ref(hit[1], metric), to = bedOf(hit[2], metric); if (one && !one.hole && to && !/^\d/.test(hit[2].slice(2))) return { real: "become", ...one, to }; }

  /* Sizes */
  if (hit = /^(?:make|set|resize|change|put) (.+?)(?: size)? (?:to |to be |be )?((?:only |about |exactly |a )?\d.*)$/.exec(text) ?? /^((?:the|my|our|that|this) .+?|it)(?:'s|'s only| is| are| measures)(?: only)? ((?:about |around |actually |really |exactly |just |an? )*\d.*)$/.exec(text)) { const one = THE_ROOM.test(hit[1]) ? null : ref(hit[1], metric), size = one && sizeIn(hit[2], metric); if (size && aboutIt(one, size, hit[2], kind)) return { real: "size", ...one, size }; }
  if (hit = kept(`^make (.+?) ${ALONG}(${GROWS})(?: by (\\d[\\d.]* ?${LONG}))?$`).exec(text)) { const one = ref(hit[1], metric), by = far(hit[2] ?? hit[4]); if (one) return { real: "size", ...one, grow: hit[3], ...(by && /\d/.test(hit[2] ?? hit[4]) && { far: by }) }; }

  /* Doors and windows */
  if (hit = /^(?:flip|swing|reverse) (?:the )?door(?: around| the other way)?$|^(?:(?:make|let|have) the door (?:open|swing)s?|open the door) (?:the other way|to the (?:other side|left|right)|outwards?|inwards?)$|^the door (?:opens|swings) (?:the other way|to the (?:other side|left|right))$/.exec(text)) return { real: "hinge" };
  if (hit = /^(?:add|put(?: in)?|put up|give (?:it|the room|me)|draw|make|there's also|include) (an?|another|one more|a second|a third|one|two|2) (?:(double|big|large|small|wide) )?(door|doorway|window)s?(?: (.+))?$/.exec(text)) { const place = hit[4] ? placeOf(hit[4], metric) : null; if (!hit[4] || place && !place.way) return { real: "open", hole: hit[3] === "window" ? "window" : "door", many: /^(?:two|2)$/.test(hit[1]) ? 2 : 1, ...(/double|big|large|wide/.test(hit[2] ?? "") && { wide: true }), ...(place && { place }) }; }

  /* Taking out */
  if (hit = /^(?:remove|delete|take away|take out|get rid of|lose|drop|throw out|throw away|toss|scrap|erase|no|no more|without|i don't (?:want|need|have)|i do not (?:want|need|have)|we don't (?:want|need|have)|there is no|there's no|there isn't an?|my room has no) (.+?)(?: (?:any ?more|from (?:it|the room|the plan|there|my room)|in (?:it|there|the room|my room)|here))?$/.exec(text) ?? /^take (.+?) (?:away|out|off)(?: of (?:it|the room|there))?$/.exec(text)) { const one = ref(hit[1].replace(/^(?:an?|any) /, ""), metric); if (one && (Object.keys(one).length || /^(?:remove|delete|take|get rid|lose|drop|erase)/.test(text))) return { real: "away", ...one }; }

  /* Turning */
  if (hit = /^(?:turn|rotate|spin|flip|angle) (.+?)(?: around)?(?: by)? (\d{1,3}) ?(?:degrees?|°)(?: .+)?$/.exec(text)) { const one = ref(hit[1], metric); if (one && !one.hole) return { real: "turn", ...one, by: Number(hit[2]) * (/counter|anti|to the left/.test(text) ? -1 : 1) }; }
  if (hit = /^(?:turn|rotate|point|face|angle|have|make|let) (.+?)(?: around)?(?: so (?:that )?(?:it|they) faces?| to(?:wards?)? face| facing| face| to| towards?) (.+)$/.exec(text)) { const one = ref(hit[1], metric), to = ref(hit[2], metric); if (one && !one.hole && (to?.kind || to?.hole) && !/^(?:make|turn) .+ to an? /.test(text)) return { real: "turn", ...one, face: to }; }
  if (hit = /^(?:turn|rotate|spin|flip) (.+?) (?:around|sideways|the other way(?: around| round)?|round|180)$/.exec(text)) { const one = ref(hit[1], metric); if (one && !one.hole) return { real: "turn", ...one, by: /sideways/.test(text) ? 90 : 180 }; }
  if (hit = /^(?:turn|rotate|spin|flip) (.+)$/.exec(text)) { const one = ref(hit[1], metric); if (one && !one.hole) return { real: "turn", ...one, by: 90 }; }

  /* To a place */
  if (hit = /^(?:center|centre) (.+?)(?: (?:on|along|against) (?:the|its|that) (?:\w+ )?wall| (?:in|on) the (room|floor))?$/.exec(text)) { const one = ref(hit[1], metric); if (one) return { real: "move", ...one, place: { middle: hit[2] ? "room" : "own" } }; }
  if (hit = /^(?:(?:put|place|set|add|stand|i (?:want|need|have)) )?(?:an? |one |my |the )?(.+?) (?:on|at) (?:each|either|both) (?:side|end)s? of (.+)$/.exec(text)) { const one = thingOf(hit[1].replace(/^two /, ""), metric), to = ref(hit[2], metric); if (one && to?.kind) return { real: "sides", thing: one, to, ends: /\bends?\b of/.test(text) }; }
  if (hit = /^(?:put|place|set|add|arrange|i need|i want|stand) (.+?) (?:all )?a?round (.+)$/.exec(text)) { const one = thingOf(hit[1].replace(/^(?:the|my) /, ""), metric), to = ref(hit[2], metric), all = /^(?:the|my) /.test(hit[1]); if (one && to?.kind && (one.many > 1 || all)) return { real: "around", thing: one, to, ...(all && one.many < 2 && { all: true }) }; }
  // "Put the bed on the left wall" and "add a desk on the left wall" end alike, so the end is looked for from the longest on.
  hit = kept(`^(?:${HEAD}|add) (.+)$`).exec(text); if (hit) { const words = hit[1].split(" "), adds = /^add /.test(text); for (let cut = 1; cut < words.length; cut++) { const head = words.slice(0, cut).join(" "), place = placeOf(words.slice(cut).join(" "), metric); if (!place) continue; if (!adds) { const one = ref(head, metric); if (one) return { real: "move", ...one, place }; } if (/^(?:an?|another|one more|one|two|three|four|\d) /.test(head) && !place.way && !place.off && place.corner !== "any" && (!place.near || place.front)) { const one = thingOf(head, metric); if (one) return { real: "add", thing: one, place }; } } }
  // "The window is on the left wall", "my bed is in the corner".
  if (hit = /^((?:the|my|our) .+?|it)(?:'s| is| goes| should be| stands| belongs| should go)(?: actually| really)? ((?:on|in|at|against|by|next to|under|near|between|across|opposite|along) .+)$/.exec(text)) { const one = ref(hit[1], metric), place = one && placeOf(hit[2], metric); if (place) return { real: "move", ...one, place }; }
  if (hit = /^move (.+)$/.exec(text)) { const one = ref(hit[1], metric); if (one?.hole) return { real: "move", ...one, place: { off: "wall" } }; }
  if (hit = /^(?:there is|there's|we have|i have|i've got) (an? .+)$/.exec(text)) { const wish = told(`add ${hit[1]}`, metric, kind); if (wish?.real === "add") return wish; }
  if (hit = /^(?:copy|duplicate) (.+)$/.exec(text)) { const one = ref(hit[1], metric); if (one?.kind) return { real: "copy", ...one }; }
  return null;
}

const WHAT = /^(?:the|my|our|a|an|that|this|it)\b/;
function asked(text, metric) {
  let hit; const free = "(?:(?:floor|free|open|empty|walking) )?(?:space|room|floor|area)";
  if (kept(`^(?:how much|is there any|do i have any|what) ${free}(?: is| do i have| do we have| will i have| will be| would be)?(?: there)?(?: still)? ?(?:left|free|open|empty|remaining)?(?: over)?(?: (?:in|on) (?:it|there|the room|my room|the floor))?$`).test(text) && /left|free|open|empty|remain/.test(text)) return { real: "ask", what: "space" };
  if (/^(?:what(?:'s| is)|is (?:there )?(?:anything|something)) (?:in the way|blocking (?:the )?(?:door|window|it|anything)|wrong|(?:outlined |marked )?(?:in )?red)$|^(?:does|do|will|did) (?:everything|it all|all of it|that all|they all|all that) (?:still )?fit(?: in(?: (?:it|there|the room|my room))?)?$|^(?:can|does|will) (?:the )?door (?:still )?(?:open|close|swing)(?: all the way| fully| now)?$|^why (?:is|are) (?:it|this|that|they|(?:the|my) (?:\w+ )?(?:bed|desk|sofa|couch|table|dresser|chairs?|wardrobe|thing|line)) (?:red|outlined)(?: in red)?$|^is there (?:a|any) problems?$/.test(text)) return { real: "ask", what: "way" };
  if (hit = kept(`^(?:is there|do i have|do we have|will i have|will there be|is that|how much) ?(?:still )?(?:enough )?(?:room|space)(?: left| do i have| is there)? to (?:walk|get|move|go|pass|squeeze)(?: (?:around|past|by|through|beside|next to))*(?: (.+))?$`).exec(text)) { const to = hit[1] && !/^(?:here|there|in (?:it|there|the room))$/.test(hit[1]) ? ref(hit[1], metric) : null; return hit[1] && !to && !/^(?:here|there|in )/.test(hit[1]) ? null : { real: "ask", what: to ? "around" : "walk", ...(to && { a: to }), walk: true }; }
  if (hit = kept(`^(?:how much|what) ${free}(?: is| do i have| do we have| will i have| would i have)?(?: there| left| free)?(?: is)? (?:around|beside|next to|on (?:each|either|both) sides? of|in front of|at the (?:foot|end) of) (.+)$`).exec(text)) { const a = ref(hit[1], metric); return a?.kind || a && !a.hole ? { real: "ask", what: "around", a } : null; }
  if (hit = kept(`^(?:how much ${free}(?: is| do i have| do we have| will i have)?(?: there| left)? between|(?:how far|how wide|how big) is (?:it |the (?:gap|space|distance) )(?:from|between)|what(?:'s| is) the (?:gap|distance|space) (?:between|from)|how far (?:is|are)|how close (?:is|are)) (.+?)(?: away| apart)? (?:and|from|to) (.+?)(?: apart)?$`).exec(text)) { const a = ref(hit[1], metric), wall = /^(?:the |that )?(?:nearest )?walls?$/.test(hit[2]), b = wall ? { wall: true } : ref(hit[2], metric); return a?.kind && (b?.kind || b?.hole || b?.wall) ? { real: "ask", what: wall ? "around" : "far", a, ...(!wall && { b }) } : null; }
  if (hit = /^(?:how (big|large|wide|long|deep|tall|high) (?:is|are)|what size (?:is|are)|what (?:are|is) the (?:size|dimensions|measurements) of|what(?:'s| is) the (?:size|width|length|depth|height) of) (.+?)(?: on (?:the|my) plan)?$/.exec(text)) { const a = WHAT.test(hit[2]) ? ref(hit[2].replace(/^an? /, ""), metric) : null; return a && (a.kind || a.hole || IT.test(hit[2]) && !/^(?:big|large)?$/.test(hit[1] ?? "")) ? { real: "ask", what: "size", a, ...(/^an? /.test(hit[2]) && { usual: true }) } : null; }
  if (hit = /^where (?:should|could|can|would|do|does|will) (?:(?:i|we|you) (?:put|place|stand|set|fit) )?(.+?)(?: (?:go|fit|stand|belong|look best|work best|be))?(?: in (?:it|there|here|the room|my room))?$/.exec(text) ?? /^what(?:'s| is| would be) the best (?:place|spot|wall|position) (?:for|to put) (.+?)(?: (?:on|against))?$/.exec(text)) { const a = WHAT.test(hit[1]) ? thingOf(hit[1].replace(/^(?:the|my|our|an?) /, ""), metric) : null; return a && !a.near ? { real: "ask", what: "where", a } : null; }
  if (hit = /^(?:will|would|can|could|does) (?:(?:i|we) (?:get|fit|bring|carry) )?(.+?) (?:(?:fit|go|get) )?through (?:the|my|that|a) (?:\w+ )?door(?:way)?$/.exec(text)) { const a = ref(hit[1].replace(/^an? /, ""), metric) ?? thingOf(hit[1], metric); return a?.kind ? { real: "ask", what: "door", a } : null; }
  return null;
}

/* ---- Plain questions that name their own room ---- */
/** Turns "is a 10 by 10 room big enough for a queen bed" into the words parseRoomplanRequest knows. */
export function roomSaid(content) {
  const text = String(content ?? "").trim().replace(/[?.!\s]+$/, ""), size = "(?:\\d[\\d.]*|[a-z]+)[- ]?(?:feet|foot|ft|'|m|meters?|metres?)?(?: \\d{1,2} ?(?:inches|in|\"))? ?(?:by|x|×)[- ]?(?:\\d[\\d.]*|[a-z]+)(?:[- ]?(?:feet|foot|ft|'|m\\b|meters?|metres?))?(?: \\d{1,2} ?(?:inches|in\\b|\"))?", place = "(?:(?:living |bed|dining |bath|guest |kids'? |spare |family )?room|bedroom|kitchen|office|basement|nursery|den|studio|space)"; let hit;
  if (hit = kept(`^(?:hey |ok |so )?(?:athena,? )?(?:is|would|will) (?:an?|my|the|our)? ?(${size})(?: (${place}))?(?: be)?(?: big| large| wide)? enough(?: space| room)? (?:for|to fit) (.+)$`, "i").exec(text)) return `will ${hit[3]} fit in a ${hit[1]} ${hit[2] ?? "room"}`;
  if (hit = kept(`^(?:hey |ok |so )?(?:athena,? )?(?:my|the|our) (${place}) is (?:about )?(${size})(?:[,.;]| and| so)* (?:(?:will|would|can|could|does|do) )(.+?)(?: fit)(?: in(?:to)?(?: (?:it|there|that))?)?$`, "i").exec(text)) return `will ${hit[3].replace(/^(?:i|we) /i, "")} fit in a ${hit[2]} ${hit[1]}`;
  if (hit = kept(`^(?:hey |ok |so )?(?:athena,? )?(?:i have|we have|i've got|i'm moving into|there is) (an? (?:new |small |big |little )?${size} ${place}) with (.+?)[,.;]* (?:(?:can|could) you )?(?:please )?(?:help me )?(?:plan|arrange|lay out|set up) (?:it|everything|them|the room|the furniture)(?: for me)?$`, "i").exec(text)) return `plan ${hit[1]} with ${hit[2]}`;
  if (hit = kept(`^(?:(?:can|could) you )?(?:please )?(?:help me )?(?:arrange|rearrange|lay out|plan|organize) (?:(?:my|the|our) )(${place}) furniture$`, "i").exec(text)) return `plan my ${hit[1]}`;
  if (hit = kept(`^(?:hey |ok |so )?(?:athena,? )?where (?:should|can|could|do|would) (?:i put |we put |i place )?(.+?)(?: go| stand| fit)? in (?:(?:my|the|our|an?) )(${size} ${place})$`, "i").exec(text)) return `plan my ${hit[2]} with ${hit[1]}`;
  return null;
}
