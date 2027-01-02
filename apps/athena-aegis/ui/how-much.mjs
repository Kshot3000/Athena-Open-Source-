/**
 * HOW-MUCH-1: how much to buy for a room or a yard. Tiles, flooring, carpet,
 * paint, wallpaper, drywall, bricks, concrete, mulch, soil, gravel, grass seed,
 * fence, and the plain square feet, worked out exactly in feet or meters.
 * When the size is missing she asks for it, and a short answer ("12 by 14",
 * "2 inches deep", "and carpet?") goes on from there. As with a bill, every
 * figure and every word must have found its place, or Athena answers.
 *
 * Where the figures come from, read 2026-12-26 unless it says otherwise:
 * - paint, 350 to 400 square feet a gallon: This Old House, read 2026-12-23
 * - 5 to 10 percent more flooring, any kind: Bob Vila, "How much flooring do I need?"
 * - wallpaper, 25 usable square feet in a single roll, sold as doubles: Sherwin-Williams
 * - concrete, 0.60 cubic feet from 80 lb and 0.45 from 60 lb: Quikrete data sheet 1101
 * - bricks, 675 modular ones in 100 square feet, 5 percent more: Brick Industry Association, Technical Note 10
 * - grass seed for 1,000 square feet: Penn State Extension, "Turfgrass Seed and Seed Mixtures"
 * - gravel, 1.3 to 1.7 tons a cubic yard, 2 to 4 inches on a path, 8 to 12 under a driveway: Inch Calculator
 */
import { RegExp } from "./kept-pattern.mjs";
const neat = (value, places = 0) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const plural = (many, one, more = `${one}s`) => `${neat(many)} ${many === 1 ? one : more}`;
// 12.000000001 tiles are 12.
const up = value => Math.ceil(Number(value.toFixed(6)));
const FOOT = .3048, YARD = 27, LITERS = 3.785411784;

// ---- What to buy --------------------------------------------------------------
const THINGS = [
  ["paint", /\b(?:(?:gallons?|cans?|lit(?:er|re)s?) of )?(?:wall )?paint\b/],
  ["wallpaper", /\b(?:(?:double )?rolls? of )?wall ?paper\b/], ["drywall", /\b(?:sheets? of )?(?:dry ?wall|sheet ?rock|plasterboard)(?: sheets?)?\b/],
  ["tile", /\b(?:floor |wall |ceramic |porcelain |bathroom |kitchen |subway )?tiles?\b/, "tile"], ["paver", /\b(?:paving stones?|pavers?|patio stones?|paving slabs?)\b/, "paver"],
  ["carpet", /\bcarpet(?:ing)?\b/], ["floor", /\b(?:(?:laminate|hardwood|hard wood|wood|vinyl|vinyl plank|lvp|engineered wood) floor(?:ing|s)?|flooring|laminate|hardwood|vinyl planks?|lvp)\b/], ["sod", /\b(?:sod|turf)\b/],
  ["concrete", /\b(?:(?:bags?|yards?|cubic yards?|cubic feet) of )?(?:concrete|cement)(?: mix)?\b/], ["mulch", /\b(?:(?:bags?|yards?|cubic yards?|cubic feet) of )?(?:mulch|wood chips|bark)\b/],
  ["soil", /\b(?:(?:bags?|yards?|cubic yards?|cubic feet) of )?(?:(?:top ?|potting |garden )?soil|dirt|compost)\b/], ["sand", /\b(?:(?:bags?|yards?|tons?|cubic yards?|cubic feet) of )?(?:play )?sand\b/], ["gravel", /\b(?:(?:bags?|yards?|tons?|cubic yards?|cubic feet) of )?(?:pea )?(?:gravel|crushed (?:stone|rock))\b/],
  ["seed", /\b(?:(?:pounds?|lbs?|bags?) of )?(?:grass|lawn) ?seed\b/], ["brick", /\bbricks?\b/], ["trim", /\b(?:baseboards?|skirting(?: boards?)?|crown mou?lding|trim)\b/],
  ["fence", /\b(?:feet of |fence )?(?:fenc(?:e|ing) ?)(?:posts?|panels?)?\b/],
];
const HOLDS = /\b(?:(?:swimming )?pool|aquarium|fish ?tank|tank|hot tub|pond)\b/, BULK = new Set(["concrete", "mulch", "soil", "sand", "gravel"]), WALLS = new Set(["paint", "wallpaper", "drywall"]), PIECES = new Set(["tile", "paver", "floor"]);
const AREA = /(?<!\d ?)\b(?:square (?:feet|foot|footage|meters?|metres?)|sq ft|floor (?:area|space)|area|how big)\b/;

// ---- Reading the sentence --------------------------------------------------------
const ONES = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 };
const U = "(feet|foot|ft|'|yards|yds|meters?|metres?|m|inch(?:es)?|in|\"|cm|centimeters?|centimetres?|mm)", N = "(\\d{1,4}(?:\\.\\d{1,3})?)", X = " ?(?:by|x|×|times) ?";
const metric = unit => /^(?:m|cm|c)/.test(unit ?? "");
/** A length in feet, or in meters when the unit is one of theirs. */
const long = (many, unit) => Number(many) * (/^(?:in|")/.test(unit) ? 1 / 12 : /^y/.test(unit) ? 3 : /^mm/.test(unit) ? .001 : /^c/.test(unit) ? .01 : 1);
const across = (value, from, to) => (from === to ? value : to ? value * FOOT : value / FOOT);

function plain(text) {
  return String(text ?? "").toLowerCase().replace(/[’`´]/g, "'").replace(/[“”]|''/g, "\"").replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/\s+/g, " ").trim()
    .replace(/½/g, " 1/2").replace(/¼/g, " 1/4").replace(/¾/g, " 3/4").replace(/²/g, "2").replace(/\s+/g, " ")
    .replace(/\b(\d{1,3}) (?:and )?(\d)\/(\d{1,2})\b/g, (all, whole, top, bottom) => (Number(bottom) ? String(Number((Number(whole) + top / bottom).toFixed(3))) : all)).replace(/\b(\d)\/(\d{1,2})\b(?= ?(?:-|an? )?(?:inch|in\b|foot|acre))/g, (all, top, bottom) => (Number(bottom) ? String(Number((top / bottom).toFixed(3))) : all))
    .replace(/\bhalf (?:an? )?(?=inch|foot|acre)/g, "0.5 ").replace(/\ba half (?=inch|foot|acre)/g, "0.5 ")
    .replace(/\b(an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)(?=[ -](?:feet|foot|ft|inch(?:es)?|meters?|metres?|yards|acres?|by \d|by (?:one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)|coats?)\b)/g, word => ONES[word])
    .replace(/(?<=\d by )(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)\b/g, word => ONES[word])
    .replace(/(\d)-(?=(?:inch|foot|ft|feet|by|meter|metre|lb|pound|cubic|square)\b)/g, "$1 ").replace(/(\d by|\d x)-/g, "$1 ").replace(/(\d)(?=(?:sq|sqft|by)\b)/g, "$1 ")
    // 12' 6" and "12 feet 6 inches" are one length; "10 feet 4 inches thick" are two.
    .replace(/(\d{1,3}) ?(?:'|ft|feet|foot) ?(?:and )?(\d{1,2}(?:\.\d+)?) ?(?:"|in|inch|inches)(?![a-z])(?! ?(?:deep|thick|slab|tiles?|layer|pavers?|planks?|of|wide|bricks?|mulch|gravel)\b)/g, (all, feet, inches) => (Number(inches) < 12 ? `${Number((Number(feet) + inches / 12).toFixed(3))} ft` : all))
    // "4 by 5 in square meters" has no inches in it.
    .replace(/(\d) in (?=(?:square|sq|feet|meters?|metres?|an?|the|my|our)\b)/g, "$1 , ")
    .replace(/[?!.]+$/, "");
}

const SMALL = new Set(("how much many do does did will would should could can i we you me my our the a an is are it its it's that that's thats this these those there be of for to in on at with and or so ok okay hey hi athena please tell need needed needs require required take takes buy get order purchase use have want "
  + "cover covers covering do doing fill fills put lay laying install tile paint wallpaper carpet floor pave paving build pour redo make whats what's what about if instead calculate figure work out amount number many now then just only new one ones each every "
  + "room rooms kids guest master spare baby baby's bedroom living dining kitchen bathroom bath nursery hallway hall closet garage basement attic office house home space area floors wall walls ceiling patio driveway walkway path yard garden backyard lawn flower bed beds raised slab deck shed balcony terrace porch border planter box sandbox small big large size sized measures measuring wide long deep thick high tall feet foot by x square round circle circular across diameter total all around long's hold holds water gallons liters litres roughly about approximately exactly same but not they were actually say sorry no yes add layer depth height").split(" "));

/** Everything a sentence says about the job, or null when something in it has no place. */
function read(text, inches = false) {
  let left = text; const found = {};
  const take = pattern => { const hit = pattern.exec(left); if (hit) left = `${left.slice(0, hit.index)} , ${left.slice(hit.index + hit[0].length)}`; return hit; };
  const system = unit => { if (unit) (found.units ??= new Set()).add(metric(unit)); };
  const isWater = HOLDS.test(left) && /\b(?:gallons?|lit(?:er|re)s?|water|volume)\b/.test(left);
  let hit;
  // The size of one tile, one box or one bag, before the room's own size.
  if ((hit = take(new RegExp(`\\b(?:(?:each |one |a |the |per )?box(?:es)?|(?:one |a |each )?pack(?:age|s)?) (?:is |are |of |has |have |holds? |covers? |with )?(?:about )?${N} ?(square feet|sq ?ft|square meters?|square metres?|m2|sqm)\\b`)) ?? take(new RegExp(`\\b${N} ?(square feet|square foot|sq ?ft|square meters?|square metres?|m2|sqm) (?:in |per |a )(?:a |one |each )?(?:box|pack)\\b`)))) found.box = { many: Number(hit[1]), metric: /m/.test(hit[2]) };
  if ((hit = take(new RegExp(`\\b(?:in |with |the )?${N} ?(cubic f(?:ee|oo)t|cu ?ft|lit(?:er|re)s?|l|lbs?|pounds?|kg) bags?\\b`)) ?? take(new RegExp(`\\b(?:the |each |one |a )?bags? (?:is |are |of |has |have |holds? )(?:about )?${N} ?(cubic f(?:ee|oo)t|cu ?ft|lit(?:er|re)s?|l|lbs?|pounds?|kg)(?: each)?\\b`)))) found.bag = { many: Number(hit[1]), unit: /^cu/.test(hit[2]) ? "cubic" : /^l(?:it|$)/.test(hit[2]) ? "liter" : hit[2] === "kg" ? "kg" : "lb" };
  const PIECE = "(?:floor |wall |ceramic |porcelain |bathroom |subway |square |large )?(?:tiles?|pavers?|planks?|paving stones?|patio stones?)";
  if ((hit = take(new RegExp(`\\b${N} ?${U}?${X}${N} ?${U}? (?=${PIECE}\\b)`)) ?? take(new RegExp(`(?<=\\b(?:tiles?|pavers?|planks?)) (?:that are |are |of |is )?${N} ?${U}?${X}${N} ?${U}?(?= for\\b| to\\b| in\\b|$)`)))) { const unit = hit[4] ?? hit[2] ?? null; found.piece = [[hit[1], hit[2] ?? unit], [hit[3], unit]].map(([many, own]) => ({ many: Number(many), unit: own })); }
  else if ((hit = take(new RegExp(`\\b${N} ?${U} (?=${PIECE}\\b)`)) ?? take(new RegExp(`(?<=\\b(?:tiles?|pavers?)) (?:that are |are |of )?${N} ?(inch(?:es)?|in|"|cm)(?: square| each)?(?= for\\b| to\\b|$)`)))) found.piece = [1, 1].map(() => ({ many: Number(hit[1]), unit: hit[2] }));
  if ((hit = take(/\b(\d) coats?\b/))) found.coats = Number(hit[1]);
  if ((hit = take(new RegExp(`\\b${N} ?${U} (?:deep|thick|in depth|of depth|layer)(?![a-z])`)) ?? take(new RegExp(`\\b(?:depth|thickness) (?:of |is )?${N} ?${U}(?![a-z])`)))) found.depth = { many: Number(hit[1]), unit: hit[2] };
  if ((hit = take(new RegExp(`(?<!by |x ?)\\b${N} ?${U}? (?:high|tall|(?:high |tall )?ceilings?|(?:high |tall )walls?)\\b(?! ${N})`)))) found.height = { many: Number(hit[1]), unit: hit[2] ?? null };
  if ((hit = take(/\b(\d{1,7}(?:\.\d{1,3})?) ?(square feet|square foot|sq ?ft|sq feet|sf|square yards?|sq yds?|square meters?|square metres?|sq ?m|m2|acres?)(?![a-z])/))) {
    const m = /^(?:square m|sq ?m|m2)/.test(hit[2]); system(m ? "m" : "ft"); found.area = Number(hit[1]) * (/^a/.test(hit[2]) ? 43560 : /y/.test(hit[2]) ? 9 : 1);
  }
  if ((hit = take(new RegExp(`\\b${N} ?${U}?[ -](?:round|circular|across|in diameter|diameter|wide circle|circle)\\b`)) ?? take(new RegExp(`\\b(?:round|circular|circle|diameter)(?: (?:pool|bed|patio|slab|pond|garden|flower bed|table|room))?(?: of| that is| that's)? ${N} ?${U}?(?: across| wide| in diameter)?(?!${X}\\d)(?![a-z])`)))) { system(hit[2]); found.round = long(hit[1], hit[2] ?? "ft"); }
  const three = take(new RegExp(`\\b${N} ?${U}?${X}${N} ?${U}?${X}${N}(?: ?${U})?(?![\\w'"])`));
  if (three) {
    const [, a, ua, b, ub, c, uc] = three;
    // "10 x 10 x 4": a slab is 4 inches, a pool 4 feet; the answer says which was read.
    if (uc && !ub && !ua && !/^(?:in|cm|c|mm|")/.test(uc) || isWater && uc && !ub) found.sides = [[long(a, uc), long(b, uc)]]; else found.sides = [[long(a, ua ?? ub ?? "ft"), long(b, ub ?? ua ?? "ft")]];
    system(ua ?? ub ?? uc); if (found.depth) return null;
    found.depth = { many: Number(c), unit: uc ?? (metric(ua ?? ub) || isWater ? ub ?? ua ?? "ft" : /\b(?:concrete|cement|mulch|gravel)\b/.test(text) || Number(c) > 3 ? "in" : "ft") };
  }
  while ((found.sides?.length ?? 0) < 6 && !three && (hit = take(new RegExp(`\\b${N} ?${U}?(?: (?:wide|long))?${X}${N}(?: ?${U})?(?: (?:wide|long|high|tall))?(?![\\w'"])`)) ?? take(new RegExp(`\\b${N} ?${U} (?:wide|long) (?:and |, ?)?${N} ?${U} (?:wide|long|high|tall)\\b`)))) {
    const [, a, ua, b, ub] = hit; system(ua); system(ub);
    (found.sides ??= []).push([long(a, ua ?? ub ?? "ft"), long(b, ub ?? ua ?? "ft")]);
  }
  if (!found.sides && !found.area && !found.round && (hit = take(new RegExp(`\\b${N} ?(feet|foot|ft|meters?|metres?|m|yards)(?![a-z])`)))) { system(hit[2]); found.run = long(hit[1], hit[2]); }
  if (inches && !found.depth && (hit = take(new RegExp(`\\b${N} ?(inch(?:es)?|in|"|cm)(?![a-z])`)))) found.depth = { many: Number(hit[1]), unit: hit[2] };
  if (isWater) { found.thing = "water"; found.pool = !/aquarium|fish/.test(text); left = left.replace(HOLDS, " ").replace(/\b(?:above ground|in ?ground|rectangular|volume)\b/g, " "); }
  else for (const [name, pattern] of THINGS) if ((hit = pattern.exec(left))) {
    // "To paint a room" is not the paint, when something else is bought for it.
    if (THINGS.some(([other, more]) => other !== name && more.test(left)) && /\bto (?:paint|tile|carpet|wallpaper) /.test(left)) continue;
    found.thing = name; found.posts = /posts?/.test(hit[0]); while (take(pattern)); break;
  }
  if (found.thing === "seed") { const kind = take(/\b(?:tall fescue|kentucky blue ?grass|blue ?grass|perennial rye ?grass|rye ?grass|fescue)\b/); if (kind) found.kind = /blue/.test(kind[0]) ? "blue" : /rye/.test(kind[0]) ? "rye" : "fescue"; }
  if (!found.thing && AREA.test(left) && found.sides) { found.thing = "area"; while (take(AREA)); }
  // One wall is a times b; a room is its four walls.
  found.flat = /\b(?:wall|ceiling|deck|fence|door)\b/.test(text) && !/\b(?:room|bedroom|kitchen|bathroom|nursery|walls)\b/.test(text);
  if (/\bdriveway\b/.test(text)) found.driveway = true;
  // "How many square meters is 4 by 5" names the unit only there.
  if (found.thing === "area" && /\bsquare met/.test(text) && ![...found.units ?? []].some(Boolean)) { if (/\d ?(?:feet|foot|ft|'|yards)/.test(text)) return null; found.units = new Set([true]); }
  if (found.units?.size > 1) return null;
  const words = left.replace(/[,;:?.()]/g, " ").replace(/ - /g, " ").split(" ").filter(Boolean);
  return words.every(word => SMALL.has(word)) ? found : null;
}

// ---- The answers ---------------------------------------------------------------
const ASKS = /\b(?:how (?:much|many|big)|do i need|calculate|figure out|work out|what(?:'?s| is) the|square (?:feet|footage)|area)\b/, ELSE = /\b(?:remind|write|translate|search|google|email|text|timer)\b/;
/** The question back when the size is missing. */
const sizeAsked = plan => {
  if (plan.thing === "fence") return "How long is the fence, or how big is the yard? Tell me, for example \"100 feet\" or \"100 by 50\", and I'll work it out.";
  if (plan.thing === "brick") return "How big is the wall? Tell me its length and height, for example \"20 by 6 feet\", and I'll count them.";
  if (plan.thing === "water") return "How big is it? Tell me the length, the width and how deep it is, for example \"30 by 15 and 5 feet deep\".";
  return `How big is it? Tell me the size, for example \"12 by 14 feet\"${BULK.has(plan.thing) ? " and how deep" : ""}, and I'll work it out.`;
};
const kept = plan => ({ ...plan, metric: plan.units ? [...plan.units][0] : false });

function say(plan) {
  const m = plan.metric, unit = m ? "meters" : "feet", sq = m ? "square meters" : "square feet", { sides = [], thing, area: given, round, run } = plan;
  if (sides.flat().some(side => !(side > 0)) || given === 0 || round === 0 || run === 0) return null;
  const inUnits = ({ many, unit: own }) => across(long(many, own), metric(own), m), show = value => neat(value, 2);
  const sized = sides.map(([a, b]) => `${show(a)} × ${show(b)}`).join(" and "), span = sides.reduce((sum, [a, b]) => sum + 2 * (a + b), 0) + (round ? Math.PI * round : 0);
  const floor = given ?? (round ? Math.PI * (round / 2) ** 2 : sides.reduce((sum, [a, b]) => sum + a * b, 0));
  const place = given ? `${neat(given, 1)} ${sq}` : round ? `A circle ${show(round)} ${unit} across is about ${neat(floor, 1)} ${sq}` : `${sized} ${unit} is ${neat(floor, 1)} ${sq}${sides.length > 1 ? " in all" : ""}`, lead = given ? "" : `${place}. `;
  if (thing === "area") return round ? `${place}.` : `${sized} ${unit} is ${neat(floor, 2)} ${sq}${sides.length > 1 ? " in all" : ""}.`;
  if (thing === "fence") {
    const whole = run ?? (span || 0); if (!whole || given) return sizeAsked(plan);
    const gap = m ? 2.4 : 8, panels = up(whole / gap), open = run !== undefined;
    return `**${neat(whole, 1)} ${unit} of fence**${open ? "" : ` to go all the way around ${sized || `${show(round)} across`}`}. With a post every ${gap} ${unit} that is ${plural(panels, "section")} and **${plural(open ? panels + 1 : panels, "post")}**.\n\n${open ? "A gate takes the place of part of a section, and needs a post on each side." : "Take off the length of the house if it closes one side, and the width of each gate."}`;
  }
  if (thing === "trim") {
    const whole = run ?? span; if (!whole || given) return sizeAsked({ ...plan, thing: "" });
    return `About **${plural(up(whole * 1.1), m ? "meter" : "foot", unit)}** of it. ${run ? "" : `Around ${sized || "it"} is ${neat(whole, 1)} ${unit}, and `}${run ? "That is" : "this is"} with 10% more for the cuts. Take off the width of each door.`;
  }
  if (!floor) return sizeAsked(plan);
  if (thing === "water") {
    if (!plan.depth) return `${lead}How deep is it? With the depth I can work out how much it holds.`;
    const deep = inUnits(plan.depth), liters = floor * deep * (m ? 1000 : FOOT ** 3 * 1000), gallons = liters / LITERS;
    return `About **${m ? `${neat(Number(liters.toPrecision(3)))} liters` : `${neat(Number(gallons.toPrecision(3)))} gallons`}** when it is full, or ${m ? `${neat(Number(gallons.toPrecision(3)))} US gallons` : `${neat(Number(liters.toPrecision(3)))} liters`}. That counts ${plan.pool ? `${show(deep)} ${deep === 1 ? (m ? "meter" : "foot") : unit}` : m ? `${neat(deep * 100, 1)} cm` : `${neat(deep * 12, 1)} inches`} deep everywhere.${plan.pool ? " With a shallow end, use the average depth." : " The glass, the gravel and the gap at the top take some of it."}`;
  }
  if (WALLS.has(thing)) {
    // A size alone is a floor, so the walls go around it.
    const around = !given && !plan.flat && !round, high = plan.height ? inUnits({ many: plan.height.many, unit: plan.height.unit ?? (m ? "m" : "ft") }) : m ? 2.4 : 8;
    const walls = around ? span * high : floor, off = around ? (m ? 40 * FOOT ** 2 : 40) : 0, once = walls - off * (thing === "drywall" ? 0 : 1); if (once <= 0) return null;
    const from = around ? `The walls are ${neat(walls, 1)} ${sq} ${plan.height ? `at ${show(high)} ${unit} high` : `if they are ${high} ${unit} high`}` : given ? `That is for ${place}` : place;
    if (thing === "paint") {
      const coats = plan.coats || 2, per = m ? [350, 400].map(value => value * FOOT ** 2 / LITERS) : [350, 400], low = once * coats / per[1], high = once * coats / per[0], cans = m ? up(high) : Math.max(1, Math.ceil(high - .15)), times = ["", "one coat", "two coats", "three coats"][coats] ?? `${coats} coats`;
      return `About ${plural(cans, m ? "liter" : "gallon")} for ${times}${around ? " on the walls" : ""}.\n\n${from}${around ? `, about ${neat(once)} without a door and two windows` : ""}. A ${m ? "liter covers about 9 square meters" : "gallon covers 350 to 400 square feet"}, so ${times} take${coats === 1 ? "s" : ""} ${neat(low, 1)} to ${neat(high, 1)} ${m ? "liters" : "gallons"}.${around ? ` The ceiling is another ${neat(floor, 1)} ${sq}.` : ""}`;
    }
    if (thing === "wallpaper") {
      const roll = m ? 50 * FOOT ** 2 : 50, rolls = up(once / roll);
      return `About **${plural(rolls, "double roll")}**.\n\n${from}${around ? `, about ${neat(once)} without a door and two windows` : ""}. A double roll gives about ${neat(roll, 1)} usable ${sq}. A big pattern that has to match wastes more, so take one roll extra, all from the same batch.`;
    }
    const sheet = m ? 32 * FOOT ** 2 : 32, sheets = up(once * 1.1 / sheet);
    return `About **${plural(sheets, "sheet")}** of ${m ? "1.2 × 2.4 meters" : "4 × 8 feet"}.\n\n${from}. That is ${plural(up(once / sheet), "sheet")}, and this is with 10% more for the cuts.${around ? ` The ceiling is another ${neat(floor, 1)} ${sq}, about ${plural(up(floor * 1.1 / sheet), "sheet")}.` : ""}`;
  }
  if (thing === "brick") {
    const net = floor * (m ? 60 : 6.75);
    return `About **${neat(up(net * 1.05))} bricks** for a wall one brick thick.\n\n${lead}That takes about ${m ? "60 bricks a square meter" : "6.75 bricks a square foot"} with the mortar, ${neat(up(net))} in all, and this is with 5% more for breakage. ${m ? "Counted for bricks of 215 × 65 mm." : "Counted for standard modular bricks, about 7 5/8 by 2 1/4 inches."}`;
  }
  if (thing === "seed") {
    const share = floor / (m ? 1000 * FOOT ** 2 : 1000), rates = { fescue: [6, 8, "tall fescue"], blue: [2, 3, "Kentucky bluegrass"], rye: [4, 5, "perennial ryegrass"] }, weigh = pounds => neat(m ? pounds * .45359237 : pounds, share < 3 ? 1 : 0);
    const row = ([low, high, name]) => `${weigh(low * share)} to ${weigh(high * share)} ${m ? "kg" : "pounds"} of ${name}`;
    return `${lead}${plan.kind ? `For a new lawn that takes **${row(rates[plan.kind])}**.` : `For a new lawn it depends on the grass${given ? `, for ${place}` : ""}:\n\n${Object.values(rates).map(rate => `- ${row(rate)}`).join("\n")}`}\n\nThe bag of a mix says its own amount. Go by that one.`;
  }
  if (BULK.has(thing)) return bulk(plan, { m, floor, lead, place, given, inUnits });
  // Floors: the size and 10 percent for the cuts.
  const more = floor * 1.1, plus = "with 10% more for cuts and breakage", box = plan.box && plan.box.many * (plan.box.metric === m ? 1 : m ? FOOT ** 2 : FOOT ** -2);
  if (box > 0) return `About **${plural(up(more / box), "box", "boxes")}**.\n\n${lead}${neat(up(more))} ${sq} ${plus}, and a box covers ${neat(plan.box.many, 2)}. Check that all boxes are from the same batch.`;
  const word = { tile: "tile", paver: "paver" }[thing];
  if (word && plan.piece) {
    const one = plan.piece.map(side => ({ many: side.many, unit: side.unit ?? (m ? "cm" : "in") })), each = inUnits(one[0]) * inUnits(one[1]), net = up(floor / each); if (!(each > 0) || each > floor) return null;
    const called = `${neat(one[0].many, 2)} × ${neat(one[1].many, 2)} ${metric(one[1].unit) ? "cm" : /^f/.test(one[1].unit) ? "foot" : "inch"}`;
    return `About **${plural(up(floor * 1.1 / each), word)}** of ${/mm/.test(one[1].unit) ? called.replace("cm", "mm") : called}.\n\n${lead}${neat(net)} of them cover it, and this is with 10% more for cuts and breakage. Keep the ones left over for repairs.`;
  }
  const yards = !m && thing === "carpet" ? `, which is ${neat(more / 9, 1)} square yards. Carpet comes off a wide roll, often 12 feet, so a wider room has a seam and can need more` : "";
  const next = word ? ` Tell me the size of one ${word}, for example "${m ? "30 by 60 cm" : "12 by 24 inch"}", and I'll count them.` : thing === "floor" ? " Tell me what one box covers and I'll count the boxes." : "";
  return `About **${neat(up(more))} ${sq}** of ${{ floor: "flooring", tile: "tile", paver: "pavers" }[thing] ?? thing}${yards}.\n\n${given ? `That is ${place}` : place}, ${plus.replace(" and breakage", thing === "tile" || thing === "paver" ? " and breakage" : "")}.${next}`;
}

function bulk(plan, { m, floor, lead, place, given, inUnits }) {
  const { thing } = plan, word = thing === "concrete" ? "thick" : "deep", usual = { concrete: [4, 10, "a usual slab"], mulch: [3, 8, "a usual layer of mulch"], gravel: [3, 8, "a usual layer for a path"] }[thing];
  if (!plan.depth && !usual) return `${lead}How ${word} should it be? For example "${m ? "20 cm" : "6 inches"} ${word}". Then I can work out how much ${thing} to get.`;
  const deep = plan.depth ? inUnits(plan.depth) : m ? usual[1] / 100 : usual[0] / 12, volume = floor * deep; if (!(deep > 0)) return null;
  const depth = m ? `${neat(deep * 100, 1)} cm` : deep >= 2 ? `${neat(deep, 2)} feet` : `${neat(deep * 12, 2)} inch${Math.abs(deep * 12 - 1) < 1e-6 ? "" : "es"}`;
  const head = m ? `${neat(volume, 2)} cubic meters` : volume < YARD / 4 ? `${neat(volume, 1)} cubic feet` : `${neat(volume / YARD, 1)} cubic yards`, small = m || volume < YARD / 4 ? "" : `, that is ${neat(volume, 1)} cubic feet`;
  // What one bag holds, in this plan's own cubic feet or meters.
  const cubic = { cubic: many => many * (m ? FOOT ** 3 : 1), liter: many => many / 1000 / (m ? 1 : FOOT ** 3), lb: many => many * .0075 * (m ? FOOT ** 3 : 1), kg: many => many / .45359237 * .0075 * (m ? FOOT ** 3 : 1) };
  const own = plan.bag && (thing === "concrete" || /^[cl](?!b)/.test(plan.bag.unit)) && plan.bag.many > 0 ? plan.bag : null;
  const bags = ({ many, unit }) => plural(up(volume / cubic[unit](many)), "bag"), size = ({ many, unit }) => `${neat(many, 2)} ${{ cubic: many === 1 ? "cubic foot" : "cubic feet", liter: "liters", lb: "pounds", kg: "kg" }[unit]}`;
  const sold = own ? [own] : thing === "concrete" ? m ? [{ many: 25, unit: "kg" }] : [{ many: 80, unit: "lb" }, { many: 60, unit: "lb" }] : thing === "mulch" ? [m ? { many: 50, unit: "liter" } : { many: 2, unit: "cubic" }] : thing === "soil" ? [m ? { many: 40, unit: "liter" } : { many: 1, unit: "cubic" }] : [];
  const inBags = sold.length ? ` In bags: ${sold.map(bag => `**${bags(bag)}** of ${size(bag)}`).join(", or ")}.` : "";
  const heavy = thing === "gravel" ? ` That weighs about ${m ? `${neat(volume * 1.55, 1)} to ${neat(volume * 2, 1)} tonnes` : `${neat(volume / YARD * 1.3, 1)} to ${neat(volume / YARD * 1.7, 1)} tons`}.` : "";
  const why = plan.depth ? "" : plan.driveway && thing === "gravel" ? ` I counted ${depth}, one layer on top of an old driveway. A new one needs ${m ? "20 to 30 cm" : "8 to 12 inches"} in all, in layers.` : ` I counted ${depth} ${word}, ${usual[2]}. Tell me if yours is different.`;
  const last = { concrete: `Get a few more, because the ground is never quite even.${volume > (m ? .76 : YARD) ? " From about this size a truck of ready-mix is less work." : ""}`, soil: "It settles after watering, so a little more is fine.", sand: "", gravel: "", mulch: "" }[thing];
  return `About **${head}** of ${thing}${small}.${inBags}${heavy}\n\n${given ? `That is ${place}` : lead.replace(/\. $/, "")}${plan.depth ? `, ${depth} ${word}` : ""}.${why}${last ? ` ${last}` : ""}`;
}

// ---- The short answer or question after it ------------------------------------------
const START = /^(?:(?:and|ok|okay|so|now|but|hmm|then|well|no|sorry|actually)[, ]+)*(?:what (?:about|if)|how about|and|but|make it|if|with|for|the|it'?s|its|it is|they'?re|they are|each|one box|a box|a bag|bags|same|in|\d+|half)\b/;
function planOf(text) {
  const said = plain(text); if (!said || said.length > 220 || ELSE.test(said) || !ASKS.test(said)) return null;
  const found = read(said, THINGS.some(([name, pattern]) => BULK.has(name) && pattern.test(said))); if (!found?.thing) return null;
  const size = found.sides || found.area || found.round || found.run;
  // Without a size only "how much … do I need" and "how much … for the bedroom" are asks to work out.
  if (!size && (found.thing === "area" || !/\b(?:need|needed|buy|get|order|for|to (?:cover|fill|tile|paint|do|build|pave))\b/.test(said) || !/\bhow (?:much|many)\b/.test(said))) return null;
  if (found.run && !["fence", "trim"].includes(found.thing)) return null;
  return kept(found);
}
function changed(plan, text) {
  const said = plain(text); if (!said || said.length > 90 || ELSE.test(said) || !START.test(said)) return null;
  const found = read(said, BULK.has(plan.thing)); if (!found) return null;
  // "5 feet" after "how deep is it?".
  if (found.run && !found.depth && (BULK.has(plan.thing) || plan.thing === "water") && !found.thing) { found.depth = { many: found.run, unit: [...found.units ?? []][0] ? "m" : "ft" }; delete found.run; found.units?.clear(); }
  const { units, flat, thing, posts, driveway, ...rest } = found, at = () => rest.sides || rest.area || rest.round || rest.run;
  // "12 by 24 inch" after a question about tiles is one tile, and "60 by 60 cm" too.
  if (["tile", "paver"].includes(thing ?? plan.thing) && !rest.piece && rest.sides?.length === 1 && /\d ?(?:inch(?:es)?|in|"|cm)$|\d ?(?:inch(?:es)?|in|"|cm) (?:tiles?|pavers?|each|ones?)/.test(said)) {
    const own = /cm/.test(said) ? ["cm", .01] : ["in", 1 / 12]; rest.piece = rest.sides[0].map(side => ({ many: Number((side / own[1]).toFixed(3)), unit: own[0] })); delete rest.sides; units?.clear();
  }
  if (!Object.keys(rest).length && (!thing || thing === "area")) return null;
  const sized = at(), m = units?.size ? [...units][0] : plan.metric; if (m !== plan.metric && !sized) return null;
  if (rest.run && !["fence", "trim"].includes(thing ?? plan.thing)) return null;
  const next = { ...plan, ...rest, metric: m, flat: sized ? flat || !!plan.flat && !!rest.sides : plan.flat, driveway: driveway ?? plan.driveway };
  // One size takes the place of the other.
  if (sized) for (const name of ["sides", "area", "round", "run"]) if (!rest[name]) delete next[name];
  if (thing && thing !== plan.thing && thing !== "area") { next.thing = thing; if (!rest.bag) delete next.bag; if (!rest.box) delete next.box; if (!rest.piece) delete next.piece; if (!rest.depth) delete next.depth; }
  if (rest.box && !PIECES.has(next.thing) || rest.piece && !["tile", "paver"].includes(next.thing) || rest.bag && !BULK.has(next.thing) || rest.depth && !BULK.has(next.thing) && next.thing !== "water" || rest.height && !WALLS.has(next.thing) || rest.coats && next.thing !== "paint") return null;
  return next;
}
/** The answer in words, or null when Athena should answer. `asks` are the owner's messages before it, oldest first. */
export function howMuch(text, asks = []) {
  const whole = planOf(text); if (whole) return say(whole);
  const chain = []; let plan = null;
  for (const ask of asks.slice(-8).reverse()) {
    if ((plan = planOf(ask))) break;
    if (!/^\W*(?:thanks?|thank you|ok|okay|wow|nice|great|cool|hmm+|got it)\W*$/i.test(ask)) chain.unshift(ask);
  }
  if (!plan) return null;
  for (const ask of [...chain, text]) if (!(plan = changed(plan, ask))) return null;
  return say(plan);
}
