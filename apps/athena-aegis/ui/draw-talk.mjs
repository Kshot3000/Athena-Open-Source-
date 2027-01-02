/**
 * BOARD-TALK-1: the whiteboard, talked to as people do. "Draw a big red circle",
 * "make it blue", "write hello under it", "move the house to the left", "an
 * arrow from the circle to the square". Only reads; draw-does.mjs does it.
 * Fixed rules, no model, no page.
 */
import { RegExp } from "./kept-pattern.mjs";
import { plain } from "./graph-talk.mjs";
import { doodleFor } from "./draw-source.mjs";

/** The pens of the board, by the colors people name. */
const PENS = { red: "coral", orange: "coral", pink: "coral", blue: "light", "light blue": "light", "dark blue": "light", turquoise: "light", teal: "light", cyan: "light", green: "leaf", "light green": "leaf", "dark green": "leaf", yellow: "gold", gold: "gold", golden: "gold", purple: "violet", violet: "violet", lavender: "violet", white: "chalk", black: "chalk", gray: "chalk", grey: "chalk", brown: "gold", silver: "chalk" };
/** Colors that are close to a pen, but not it. */
const NEAR = { orange: "red", pink: "red", brown: "yellow", gray: "white", grey: "white", silver: "white" };
const COLOR = Object.keys(PENS).sort((a, b) => b.length - a.length).join("|");
const SIZE = { tiny: .35, little: .55, small: .55, short: .6, mini: .35, medium: 1, normal: 1, big: 1.6, large: 1.6, long: 1.7, huge: 2.3, giant: 2.3, enormous: 2.3, "really big": 2.3, "very big": 2.3 }, SIZES = Object.keys(SIZE).sort((a, b) => b.length - a.length).join("|");
const COUNT = { a: 1, an: 1, one: 1, another: 1, the: 1, some: 3, "a few": 3, "a couple of": 2, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }, COUNTS = Object.keys(COUNT).sort((a, b) => b.length - a.length).join("|");
/** Shapes that a few strokes make, and what people call them. */
const SHAPES = [["oval", "circles?|rings?|round|dots?"], ["ellipse", "ovals?|ellipses?"], ["box", "squares?|box(?:es)?"], ["wide", "rectangles?"], ["triangle", "triangles?"], ["diamond", "diamond shapes?|rhombus(?:es)?"], ["line", "(?:straight )?lines?"], ["arrow", "arrows?"], ["heart", "(?:love )?hearts?(?: shapes?)?"], ["hexagon", "hexagons?"], ["pentagon", "pentagons?"], ["octagon", "octagons?"], ["spiral", "spirals?|swirls?"], ["cube", "cubes?"], ["cross", "cross(?:es)?|plus signs?"], ["ex", "x"], ["check", "check ?marks?|ticks?"], ["figure", "stick (?:figures?|man|men|person|people|woman|women|guys?|girls?|boys?)|(?:a )?(?:person|people|man|woman|girl|boy|guy|kid)"]];
const shapeOf = word => SHAPES.find(([, words]) => new RegExp(`^(?:${words})$`).test(word))?.[0] ?? "";
const IT = "it|that|this|that one|this one|them|those|these|everything|all of it|all of them|the (?:last|new) (?:one|thing)|the (?:whole )?(?:drawing|picture)", THE = `(?:${IT}|(?:the|my|your|that|this) [\\p{L}\\d' -]{1,40}?)`;
const SIDE = [["below", "under(?:neath)?|below|beneath|at the bottom of"], ["above", "above|over|on top of|at the top of"], ["right", "to the right of|right of|on the right of|next to|beside|by|near"], ["left", "to the left of|left of|on the left of"], ["inside", "inside(?: of)?|in the (?:middle|center) of|within|into|in"], ["on", "on"]], SIDES = SIDE.map(([, words]) => words).join("|");
const EDGE = { middle: "middle", center: "middle", left: "left", right: "right", top: "above", bottom: "below" };
const sideOf = word => SIDE.find(([, words]) => new RegExp(`^(?:${words})$`).test(word))[0];
/** Said with "add" or "put", these are no drawing either. */
const NOT_DRAWN = /\b(?:passwords?|videos?|days?|weeks?|dates?|signatures?|pdf|photos?|pictures?|files?|journal|css|html|code|sentence|page)\b/i;
/** Words that name another tool, and no drawing. */
const ELSEWHERE = /\b(?:list|calendar|reminder|timer|alarm|event|appointment|meeting|card|graph|chart|chat|email|bill|habit|poem|story|essay|song|letter|recipe|poster|flyer|invoice|resume|spreadsheet|slides?|presentation|document|conclusions?|floor plan|blueprint|map of|attention|diagram|blood|bath|logo|water from)s?\b/i;
const thing = words => words.toLowerCase().replace(/^(?:the|my|your|that|this|a|an) /, "").trim();
const target = words => new RegExp(`^(?:${IT})$`).test(words.toLowerCase()) ? (/^(?:everything|all of)/.test(words.toLowerCase()) ? "all" : /^(?:them|those|these)$/.test(words.toLowerCase()) ? "them" : "it") : thing(words);
/** "A big red circle", "two small houses", "a blue car". @returns {{name, n, shape?|doodle?, ink?, color?, size?, fill?}|null} */
export function drawnThing(words) {
  let text = words.toLowerCase().trim(), n = 1, ink = "", color = "", size = 1, fill = null; const first = new RegExp(`^(${COUNTS}|[2-9]|1\\d)(?: more)? `).exec(text); if (first) { n = COUNT[first[1]] ?? Number(first[1]); text = text.slice(first[0].length); }
  for (let go = true; go;) { go = false; const hit = new RegExp(`^(?:(${SIZES})|(?:(?:bright|dark|light|nice) )?(${COLOR})|(solid|filled(?: in)?|empty|hollow)|(?:very|really|nice|cute|simple|pretty|funny|cool|beautiful|perfect|quick|happy|thick|thin)),? (?:and )?`).exec(text); if (hit) { if (hit[1]) size = SIZE[hit[1]]; if (hit[2]) { color = hit[2]; ink = PENS[color]; } if (hit[3]) fill = !/^(?:empty|hollow)$/.test(hit[3]); text = text.slice(hit[0].length); go = true; } }
  const after = new RegExp(` (?:in|that is|that's) (${COLOR})$`).exec(text); if (after) { color = after[1]; ink = PENS[color]; text = text.slice(0, -after[0].length); } text = text.replace(/ shape$/, m => /^diamond/.test(text) ? m : "").trim();
  const shape = shapeOf(text), doodle = shape ? "" : doodleFor(text, { whole: true }); if (!shape && !doodle) return null; return { name: text.replace(/^(?:a|an|the) /, ""), n: Math.min(12, n), size, ...(shape ? { shape } : { doodle }), ...(ink && { ink, color }), ...(fill !== null && { fill }) };
}

/** What follows a drawing on the board. @returns an order for draw-does.mjs, or null */
export function boardTalk(content) {
  const raw = plain(content).replace(/["“”]/g, "\""), text = raw.toLowerCase(); if (!raw || raw.length > 200 || /[|`@]/.test(raw) || /^\W*(?:(?:hey|ok|okay|athena)[, ]+)*(?:(?:can|could|should|may) i (?!have)|right now|right\W*$|cool down|calm down|well done)/i.test(String(content))) return null; const get = form => new RegExp(`^(?:${form})$`, "iu").exec(raw), is = form => new RegExp(`^(?:${form})$`, "iu").test(raw);
  // ---- joined
  const join = get(`(?:(?:draw|add|put|make) )?(?:a |an |the )?(?:(${COLOR}) )?(line|arrow) (?:from (${THE}) to (${THE})|between (?:them|the two|both|(${THE}) and (${THE})))`) ?? get(`(connect|join|link)()(?: (?:them|the two|both)| (${THE}) (?:to|and|with) (${THE}))(?: with (?:a |an )?(?:line|arrow))?`);
  if (join) { const a = join[3] ?? join[5], b = join[4] ?? join[6]; return { do: "join", kind: /arrow/i.test(raw) ? "arrow" : "line", ...(a && b && { a: target(a), b: target(b) }), ...(PENS[join[1]?.toLowerCase()] && { ink: PENS[join[1].toLowerCase()] }) }; }
  // ---- the board itself
  const ground = get(`(?:(?:make|change|turn|switch|use|give me|i want|put it on) )?(?:the (?:background|board|paper) |it |to |on )*(?:to |into |look like |like |with )?(?:a |an )?(?:(white|light|paper|black|dark|night|green)(?: (?:background|paper|board))|(blackboard|chalk ?board|paper|sheet of paper)|(white|light|black|dark|green)(?= ?$))`);
  if (ground && (/background|paper|board/i.test(raw))) { const word = (ground[1] ?? ground[2] ?? ground[3]).toLowerCase(); return { do: "look", look: /white|light|paper/.test(word) ? "paper" : /green|black ?board|chalk/.test(word) ? "slate" : "night" }; }
  // ---- colors
  const ink = get(`(?:make|turn|color|colour|paint|change|draw|want|can|could|do) (?:the (?:color|colour) of )?(${THE})(?: (?:be|to be))?(?: (?:to|in|into))?(?: the color)?(?: a)?(?: (?:bit|more|bright|dark))*,? (${COLOR})(?: color)?`) ?? get(`()(?:(?:in|use|make it|try|how about|what about|change (?:it|the color) to) )?(${COLOR})`);
  if (ink && !/^(?:is|was|what|why)\b/.test(text)) { const color = ink[2].toLowerCase(); return { do: "ink", what: target(ink[1] || "it"), ink: PENS[color], color, ...(NEAR[color] && { near: NEAR[color] }) }; }
  const other = get(`(?:(?:change|make) )?(?:the color|(?:the color of )?(${THE}) (?:a )?(?:different|another|new) color|(?:a )?(?:different|another) color)`); if (other) return { do: "ink", what: target(other[1] || "it"), ink: "" };
  const fill = get(`(?:fill|color|colour|shade) (${THE})(?: in)?(?: (?:with|in) )? ?(${COLOR})?`); if (fill && /\b(?:fill|in|shade)\b/i.test(raw)) return { do: "fill", what: target(fill[1]), on: true, ...(fill[2] && { ink: PENS[fill[2].toLowerCase()], color: fill[2].toLowerCase() }) };
  const hollow = get(`(?:make (${THE}) (?:solid|(empty|hollow|clear|see[- ]?through))|(?:just|only) the (outline))`); if (hollow) return { do: "fill", what: target(hollow[1] || "it"), on: !(hollow[2] || hollow[3]) };
  // ---- size, place
  const size = get(`(?:(?:make|draw|get) )?(${THE})? ?(?:(a (?:bit|little)|a lot|much|even|way|slightly) )?(bigger|larger|smaller|tinier|twice as (?:big|large)|double the size|half (?:as big|the size))`) ?? get(`(enlarge|shrink|scale up|scale down) (${THE})`);
  if (size) { const verb = /^(?:enlarge|shrink|scale)/i.test(raw), up = /bigger|larger|twice|double|enlarge|up/i.test(raw), much = /a lot|much|way|twice|double|half/i.test(raw), bit = /a (?:bit|little)|slightly/i.test(raw), by = much ? 2 : bit ? 1.2 : 1.5; return { do: "size", what: target((verb ? size[2] : size[1]) || "it"), by: up ? by : 1 / by }; }
  const middle = get(`(?:move|put|place|bring|drag|shift|center) (${THE})(?: (?:in|to|into) the (?:middle|center))?`); if (middle && /^center|(?:middle|center)$/i.test(raw)) return { do: "move", what: target(middle[1]), side: "middle" };
  const shape = get(`(?:make|turn|change) (${THE}) (?:into |to )?(?:a |an )([\\p{L} ]{3,20})(?: instead)?`), kind = shape && shapeOf(shape[2].toLowerCase()); if (kind) return { do: "shape", what: target(shape[1]), shape: kind, name: shape[2].toLowerCase() };
  const beside = get(`(?:move|put|place|bring|drag|shift) (${THE}) (${SIDES}) (${THE})`); if (beside && !ELSEWHERE.test(beside[3])) return { do: "move", what: target(beside[1]), side: sideOf(beside[2].toLowerCase()), of: target(beside[3]) };
  const move = get(`(?:move|shift|slide|push|put|drag|bring) (${THE}) (?:(a (?:bit|little)|a lot|much|more|further|farther|slightly) )?(?:to the |more to the |more )?(up|down|left|right|higher|lower|middle|center)(?: (a (?:bit|little)|a lot|more|further))?`) ?? get(`()(a (?:bit|little)|more|further|a lot)? ?(?:to the )?(up|down|left|right|higher|lower)`);
  if (move) { const way = move[3].toLowerCase().replace("higher", "up").replace("lower", "down"), much = `${move[2] ?? ""} ${move[4] ?? ""}`; return /middle|center/.test(way) ? { do: "move", what: target(move[1] || "it"), side: "middle" } : { do: "move", what: target(move[1] || "it"), way, far: /bit|little|slightly/.test(much) ? .4 : /lot|much/.test(much) ? 2 : 1 }; }
  const thick = get(`(?:make (${THE}) )?(?:(?:a (?:bit|little)|much) )?(thicker|bolder|thinner|finer)(?: lines?)?`); if (thick) return { do: "thick", what: target(thick[1] || "it"), by: /^(?:thick|bold)/i.test(thick[2]) ? 1.7 : .6 };
  if (is(`(?:turn|rotate|spin|flip|tilt|mirror) (?:${THE})(?: (?:upside down|around|over|sideways|to the (?:left|right)|left|right|a (?:bit|little)|(?:by )?\\d+ degrees|(?:counter)?clockwise))*`)) return { do: "say", what: target(get(`(?:turn|rotate|spin|flip|tilt|mirror) (${THE})(?: (?:upside|around|over|sideways|to|left|right|a|by|\\d|clock|counter).*)?`)[1]), say: "I can't turn things on the whiteboard. I can move it, make it larger or smaller, or give it another color." };
  // ---- away, again
  const drop = get(`(?:delete|remove|erase|take away|take off|get rid of|rub out|wipe (?:off|away)|lose|take) (${THE}|all (?:of )?the [\\p{L} -]{2,30})(?: (?:off|away|out|off the board))?`);
  if (drop && !/^(?:everything|all of it|all of them|the (?:white ?)?board|the (?:whole )?(?:drawing|picture))$/i.test(drop[1])) return { do: "drop", what: target(drop[1].replace(/^all (?:of )?/i, "")), ...(/^all /i.test(drop[1]) && { all: true }) };
  const again = get(`(?:(?:draw|add|make|give me) )?(?:(another|one more|two more|three more|a second)(?: (?:one|of (?:them|those)))?|(?:copy|duplicate|repeat) (${THE}))`); if (again) return { do: "twin", what: target(again[2] ?? "it"), n: /^two/i.test(again[1]) ? 2 : /^three/i.test(again[1]) ? 3 : 1 };
  if (is("(?:what(?:'s| is) (?:on (?:it|there|the board)|there so far)|what do we have(?: so far)?|describe (?:it|the board))")) return { do: "tell" };
  if (is("(?:show me how you drew it|(?:draw|do|play|show) (?:it|that) again|replay(?: it)?|watch it again)")) return { do: "replay" };
  // ---- words
  const label = get(`(?:label|title) (${THE})(?: as| with|:)? (.{1,60})`) ?? get(`(?:call|name) (it|the (?!board|white)[\\p{L} ]{2,30}?) "?(.{1,60}?)"?`); if (label && !ELSEWHERE.test(label[2]) && !/^(?:a day|off|back)$/i.test(label[2]) && !/^@|\b(?:today|tomorrow|at \d)/i.test(label[2])) return { do: "write", words: unquote(label[2]), side: "inside", of: target(label[1]) };
  const own = get(`(?:write|put|add) my name(?: (?:on|onto) (?:it|the (?:white ?)?board|there)| (${SIDES}) (${THE}))?`); if (own) return { do: "write", words: "", name: true, ...(own[1] && { side: sideOf(own[1].toLowerCase()), of: target(own[2]) }) };
  const write = get(`(?:write|type|put|add)(?: in)?(?: (big|small|large|${COLOR}))?(?: letters)?(?: the (?:words?|text|name|number|letters?|title|sentence))? (.{1,80}?)(?: in (big|small|large|${COLOR})(?: letters)?)?(?: (${SIDES}) (${THE})| (?:at|on|in) the (top|bottom|left|right|middle))?(?: in (big|small|large|${COLOR})(?: letters)?)?`);
  if (write) {
    const quoted = /^".+"$/.test(write[2]), words = unquote(write[2].replace(/ (?:on|onto) (?:it|there|(?:the|my) (?:white ?)?board)$/i, "")), loose = words.toLowerCase(), pen = /^write/.test(text) && !/\b(?:pdf|page|photo|picture|program|script)\b/.test(loose), named = /^(?:write|type|put|add) (?:in )?the (?:words?|text|name|number|letters?|title|sentence) \S/.test(text), how = [write[1], write[3], write[7]].filter(Boolean).map(w => w.toLowerCase()), color = how.find(w => PENS[w]), place = write[4] ? { side: sideOf(write[4].toLowerCase()), of: target(write[5]) } : write[6] && { side: EDGE[write[6].toLowerCase()], of: "all" };
    const other = !quoted && !named && (/^(?:it|that|this|them|something|anything|a|an|the|me|down|to (?:my|the|him|her|them|me|us|mr|mrs|dr)|about|some|back|another|more|him|her|who|what|all|at least|or|on|captions?|code|rules|invites?|notes?|two lines|lines|my (?!name$))\b(?! (?:hello|happy|love))/.test(loose) || !place && / (?:about|for|on my|on a|down|lines|sentences)\b/.test(loose) || /^(?:down|code|up)$/.test(loose) || ELSEWHERE.test(loose) || loose.split(" ").length > 8 || doodleFor(loose, { whole: true }) && !pen || !!shapeOf(loose));
    if (!other && (pen || quoted || named || place && !/\b(?:circle|square|box|arrow|line)\b/.test(loose) && !drawnThing(loose))) { return { do: "write", words: /^your (?:own )?name$/.test(loose) ? "Athena" : words, ...(place ?? {}), ...(color && { ink: PENS[color] }), ...(how.some(w => /big|large/.test(w)) && { size: 1.7 }), ...(how.includes("small") && { size: .6 }) }; }
  }
  // ---- something new
  return drawOrder(raw);
}
const unquote = words => words.replace(/^["']+|["']+$/g, "").trim();
/** "Draw a small house next to the tree." @returns {{do: "draw", ...}|null} */
function drawOrder(raw, { start = false } = {}) {
  const hit = new RegExp(`^(?:${start ? "draw|sketch|doodle" : "draw|sketch|doodle|add|put|make|give me"})(?: me| us)?(?: also)? (.{1,90})$`, "iu").exec(raw); if (!hit || ELSEWHERE.test(hit[1]) || NOT_DRAWN.test(hit[1]) || /^\W*(?:\w+ )?(?:add|put)\b/i.test(raw) && !new RegExp(`^(?:also )?(?:an?|another|some|${COUNTS.replace("|the", "")}|\\d+) `, "i").test(hit[1])) return null;
  let words = hit[1].replace(/(?<! next) (?:on|onto|to) (?:it|there|(?:the|my|a) (?:white ?)?board)$/i, "").replace(/ (?:there|too|as well|here)$/i, ""), side, of, text = "", where = new RegExp(`^(.+?) (${SIDES}) (${THE})$`, "iu").exec(words);
  const nest = /^(.+?) with (.+?) (?:in(?:side)?(?: of)? (?:it|the middle)|inside)$/i.exec(words)?.slice(1).map(drawnThing); if (nest?.every(Boolean)) return { do: "draw", things: nest, nest: true };
  const says = /^(.+?) (?:that says|saying|with the words?|which says|called) "?([^"]{1,60}?)"?(?: (?:in|inside) it)?$/i.exec(words); if (says && drawnThing(says[1]) && !drawnThing(words)) { words = says[1]; text = says[2].replace(/^(?:the (?:words?|name|text|number) )/i, ""); where = null; }
  if (where && !drawnThing(words) && drawnThing(where[1])) { words = where[1]; side = sideOf(where[2].toLowerCase()); of = target(where[3]); } else if (/ (?:in the (?:middle|center)|on the (?:left|right)|at the (?:top|bottom))$/i.test(words)) { const edge = / (?:in|on|at) the (middle|center|left|right|top|bottom)$/i.exec(words); words = words.slice(0, -edge[0].length); side = EDGE[edge[1].toLowerCase()]; of = "all"; }
  const two = / and /i.test(words) ? words.split(/,? and /i).map(drawnThing) : null; if (two?.length === 2 && two.every(Boolean)) return { do: "draw", things: two, ...(side && { side, of }) };
  const one = drawnThing(words); if (one?.doodle && /^(?:make|give|show)/i.test(raw)) return null; return one ? { do: "draw", things: [one], ...(side && { side, of }), ...(text && { text: unquote(text) }) } : null;
}
/** A shape or a small drawing asked for before any board is open. `paints`: her painted pictures are on this device, so a cat is painted.
 * @returns {{do: "draw", paint?: true}|null} */
export function boardStart(content, { paints = false } = {}) {
  const raw = plain(content).replace(/["“”]/g, "\""); if (!raw || raw.length > 120 || /\b(?:css|html|svg|canvas|javascript|python|code|passport|photo|realistic|painting|3d|blender|in word|pdf)\b/i.test(raw)) return null; const picture = /^((?:draw|sketch|doodle|make|create|paint)(?: me)?) (?:a |an |the )?(?:simple |quick |little |nice )?(?:picture|drawing|sketch|doodle|image) of (.+)$/i.exec(raw), order = drawOrder(picture ? `draw ${picture[2]}` : raw, { start: true }); if (!order) return null;
  const plainly = order.things.every(({ shape, name }) => shape && shape !== "figure" || name === "star" || /^stick/.test(name)); if (plainly && !picture) return order; if (paints) return null; return { ...order, ...(!plainly && !/\bboard$/i.test(raw) && { paint: true }) };
}
