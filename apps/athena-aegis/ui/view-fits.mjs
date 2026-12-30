/**
 * VIEW-FITS-1: on the test PC her small model opened Music over a birthday
 * plan and a plant nursery for "paint the kids room", in four of six ordinary
 * questions. A view it picks opens only when the owner's own words have
 * something to do with that view.
 */
import { namesMolecule } from "./molecule-source.mjs";

const PLANETS = "mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|moons?|lunar|sun|solar|planets?";
const ABOUT = {
  night_sky: new RegExp(`\\b(?:sky|skies|stars?|star(?:gaz|light)\\w*|constellations?|meteors?|shooting|eclipses?|orion|dipper|polaris|zodiac|solstice|equinox|perseids?|geminids?|quadrantids?|lyrids?|orionids?|leonids?|ursids?|aquariids?|milky way|astronom\\w*|telescope|overhead|${PLANETS})\\b|\\bbright (?:light|dot|spot|thing)\\b`, "i"),
  solar_system: new RegExp(`\\b(?:space|univers\\w*|nebulas?|nebulae|black holes?|galax\\w*|milky way|andromeda|sirius|orbit\\w*|europa|ganymede|callisto|io|astronaut\\w*|rings?|earth|${PLANETS})\\b`, "i"),
  real_place: /\b(?:(?:walk|stroll|wander|be|sit|stand|look) (?:me |us )?(?:\w+ ){0,3}(?:in|round|around|through|somewhere)|walk|stroll|real places?|garden|woods?|forests?|nature|outdoors?|(?:some|any)where|autumn|leaves|peaceful|scenery|countryside|take me|escape)\b/i,
  human_body: /\b(?:body|bod(?:y|ies)|anatom\w*|organs?|muscles?|bones?|skelet\w*|skull|spine|ribs?|joints?|nerves?|tendons?|hearts?|lungs?|liver|kidneys?|brains?|stomach|intestines?|spleen|pancreas|bladder|arter(?:y|ies)|veins?|blood|chest|knees?|hips?|shoulders?|elbows?|ankles?|wrists?|necks?|backs?|thighs?|calf|calves|biceps|triceps|quads|abs|tibia|femur|appendix|throat|jaw|surgery|injur\w*|hurts?|ache\w*|pain)\b/i,
  living_water: /\b(?:water|waves?|ripples?|pond|pool|breath\w*|breathe|relax\w*|calm\w*|sooth\w*|stress\w*|anxi\w*|panic\w*|nervous|overwhelm\w*|meditat\w*|unwind|wind down|sleep|asleep|insomnia|tense|mindful\w*|tired|upset)\b/i,
  physics: /\b(?:physics|gravity|falls?|falling|drop\w*|domino\w*|towers?|pendulums?|cradle|collisions?|bounc\w*|throw\w*|thrown|balls?|weigh\w*|heavy|heavier|weight|mass|momentum|speed|accelerat\w*|force|newton\w*|knock|topple|temple|columns?|orbits?|orbiting|n-body|chaos|chaotic|butterfly effect|silk|cloth|fabric|feathers?|hammer|vacuum|star|air resistance|rewind)\b/i,
  in_your_room: /\b(?:in|into|inside|on|to) (?:my|our|the|this) (?:\w+ )?(?:room|kitchen|house|home|table|desk|floor|office|garden|yard|bedroom|sofa|couch)\b.*\b(?:you|yourself|stand\w*|look)\b|\b(?:you|yourself|stand\w*|look|appear)\b.*\b(?:in|into|on) (?:my|our|the|this) (?:\w+ )?(?:room|kitchen|house|home|table|desk|floor|office|garden|yard|bedroom)\b|\baugmented|\bar\b|\bout of the screen|\blife.?size/i,
  molecule: /\b(?:molecul\w*|atoms?|chemi\w*|compounds?|formula|bonds?|structure|dna|acid|proteins?|elements?|made of|caffeine|coffee|sugar|glucose|salt|vitamins?|medicines?|drugs?|aspirin|ibuprofen|penicillin|alcohol|pepper|spicy|burns?|chocolate|smell\w*|taste\w*|h2o|co2|oxygen|3d)\b/i,
  graph: /\b(?:graph\w*|plot\w*|curves?|function|parabola|path|trajectory|equation|formula|sine?|cos\w*|tan|slope|axis|axes|line|exponential|logarithm\w*|quadratic|y|f|charts?|diagram|savings?|loan|interest|fractals?|mandelbrot|julia|butterfly effect|chaos|attractors?|m[oö]bius|klein|trefoil|torus|knots?|math\w*)\b|[=^]|\bx\b/i,
  chess: /\b(?:chess|checkmate|pawns?|rooks?|bishops?|knights?|grandmaster|board game|castling|(?:play|have|want|start|fancy) (?:a |me |you |some )?(?:game|you)|beat (?:you|me)|play against)\b/i,
  music: /\b(?:music\w*|songs?|tunes?|melod\w*|lyre|harp|piano|guitar|instrument\w*|sing|playlist|listen\w*|visuali[sz]er|soundtrack|play (?:me )?(?:some|something|anything)|put on (?:some|something)|background (?:noise|sound)|(?:rain|ocean|sea|wave|nature|sleep|white|brown|fan) (?:sounds?|noise)|sounds? of (?:the )?(?:rain|ocean|sea|waves))\b/i,
};
/** Asking for a plan or a text: a view would only lie on top of it, unless they ask to see one. */
const WANTS_TEXT = /\b(?:plan|planning|organi[sz]e|ideas?|checklist|to.?do|budget|recipes?|party|wedding|trip|itinerary|schedule|letter|e-?mail|essay|invitation|gifts?|presents?|recommend\w*|write|draft)\b/i;
const TO_SEE = /\b(?:show|see|open|look|watch|display|view|play|listen|put on|draw|plot|graph|walk|take me)\b/i;
const SHORT_YES = /^(?:(?:yes|yeah|yep|sure|ok|okay|please|do|go|show|open|that|it|one|again|another|more|the|me|now|let'?s|thanks?|cool|and|a|with|sounds|good|great|try)[ ,.!?]*)+$/i;

/**
 * @param {string} view one of VIEWS (view-tool.mjs)
 * @param {string} said the owner's message
 * @param {string} before what was said just before it, for "yes, show me"
 */
export function viewFits(view, said, before = "") {
  const about = ABOUT[view], text = String(said ?? "").replace(/[’]/g, "'");
  if (!about || !text.trim()) return true;
  const fits = words => about.test(words) || view === "molecule" && namesMolecule(words);
  if (SHORT_YES.test(text.trim())) return fits(before);
  if (!fits(text)) return false;
  return !WANTS_TEXT.test(text) || TO_SEE.test(text);
}
