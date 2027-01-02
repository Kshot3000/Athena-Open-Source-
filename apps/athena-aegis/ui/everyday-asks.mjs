// RELIABLE-1: everyday ways of asking for a view, said as the plain request
// the view's own parser already knows. "Is there an eclipse coming up?" opens
// the Night sky at once instead of waiting for the model to choose, and get
// wrong, a view. Only wording changes here: each view still decides whether
// it can answer, and the chat keeps the owner's own words.
import { RegExp } from "./kept-pattern.mjs";
import { countryCalled } from "./world-places.mjs";
import { parseUniverseRequest } from "./universe-source.mjs";

const LEAD = /^(?:(?:hey|ok|okay|hi)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) (?:you|we|i) (?=(?:show|see|play|open|put|bring|pull|graph|draw|plot|beat)\b))?(?:please )?/i;
const NOT_PLACES = /^(?:the )?(?:mercury|venus|earth|mars|jupiter|saturn|uranus|neptune|pluto|sun|moon|settings|tools|files|memory|home|chat|menu|help|music|chess|graphs?|reminders|voice|night sky|solar system)\b/i;
const LANDMARK = /^(?:the )?(?:(?:mount|mt\.?|lake|cape|gulf of|bay of|strait of|isle of) [\p{L}' -]{3,30}|[\p{L}' -]{3,30} (?:river|desert|falls|canyon|islands?|mountains?|sea|ocean|gulf|peninsula|volcano|glacier|reef|strait))$/iu;
const SHAPES = [["parabola", "x^2"], ["(?:bell|normal|gaussian) (?:curve|distribution)", "exp(-x^2/2)"], ["sine? (?:wave|curve)|sinusoid", "sin(x)"], ["cosine? (?:wave|curve)", "cos(x)"], ["tangent (?:wave|curve)", "tan(x)"],
  ["(?:exponential|exponential growth)(?: curve)?", "exp(x)"], ["straight line", "x"], ["cubic(?: curve)?", "x^3"], ["circle", "x^2 + y^2 = 4"], ["saddle", "z = x^2 - y^2"]].map(([words, formula]) => [new RegExp(`^(?:draw|graph|plot|sketch|show me|let me see|see|what does)(?: me)?(?: what)? (?:the |an? )?(?:graph of |plot of )?(?:the |an? )?(?:${words})(?: looks?(?: like)?)?$`, "i"), formula]);
const PLANET = "(mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|the moon|the sun)", WHEN = "(?: (?:right now|now|tonight|today|currently))?";
const BODY = "(heart|brain|lungs?|liver|stomach|kidneys?|spine|skull|ribs|rib cage|pelvis|hand|foot|knee|shoulder|elbow|hip|spleen|pancreas|intestines|eye|arm|leg|bladder|tongue|teeth)";
const say = (pattern, words) => [new RegExp(`^(?:${pattern})$`, "i"), words];

const ASKS = [
  // Night sky
  say(`(?:is there|are there|when is there|when(?:'s| is)) (?:an?|any|the next)? ?(solar |lunar )?eclipses?(?: (?:coming(?: up)?|soon|this (?:year|month|week)|tonight|next))*`, m => `when is the next ${m[1] ?? ""}eclipse`),
  say(`(?:is there|are there|when is there|when(?:'s| is| are)) (?:an?|any|the next|the)? ?(?:meteor showers?|shooting stars?)(?: (?:coming(?: up)?|soon|this (?:year|month|week)|tonight|next))*`, () => "when is the next meteor shower"),
  say("(?:when(?:'s| is| will)) (?:the |it be |there be )?(?:a |the )?(?:next )?full moon(?: be)?", () => "when is the next full moon"),
  say(`(?:what|which) phase (?:is the moon(?: in)?|of the moon is it)${WHEN}|what(?:'s| is) the moon (?:doing|like)${WHEN}|how full is the moon${WHEN}|what(?:'s| is) the moon (?:right now|now|tonight|today)|(?:the )?moon phase${WHEN}|what does the moon look like${WHEN}|is (?:there a|it a|the moon) full(?: moon)?${WHEN}`, () => "what is the moon phase"),
  say(`(?:show me|let me see|see|what are) (?:the |some )?(?:constellations?|stars)${WHEN}|(?:what|which) (?:constellations?|stars?|planets?) (?:is|are) (?:that )?(?:above|over|overhead|up|out|visible)(?: (?:me|us|my house|there))?${WHEN}`, () => "what's in the sky tonight"),
  say("(?:what|which) (?:stars|planets|constellations) (?:can|could|will|should) (?:i|we)(?: be able to)? see(?: .{2,40})?", () => "what's in the sky tonight"),
  say("what(?:'s| is) that (?:really )?(?:bright )?(?:star|light|planet|thing|dot)(?: up)? (?:in the (?:(?:evening|night|morning) )?(?:sky|west|east|north|south)|near the moon|up there|next to the moon).{0,30}", () => "what's in the sky tonight"),
  say("(?:where (?:should|do|can) i (?:look(?: to find| for)?|find|see)|how (?:do|can) i find) (the (?:north star|big dipper|little dipper|milky way)|orion|polaris|sirius|venus|mars|jupiter|saturn)(?: .{2,30})?", m => `find ${m[1].replace(/^the /i, "").replace(/^north star$/i, "polaris")} in the sky`),
  // Solar system
  say(`what (?:does|do) (?:planet )?${PLANET} look like(?: up close)?|show me (?:planet )?${PLANET} up close`, m => `take me to ${m[1] ?? m[2]}`),
  say(`(?:show me|let me see|see|what are) (?:(?:the )?(?:rings|moons) of (jupiter|saturn)|(jupiter|saturn)'s (?:rings|moons))`, m => `take me to ${m[1] ?? m[2]}`),
  say(`how (?:far(?: away)?|distant) (?:is|are) (?:planet )?${PLANET}(?: away)?(?: from (?:here|us|earth|the earth))?${WHEN}`, m => `take me to ${m[1]}`),
  // Real places, the body, a room, physics, water
  say("(?:show me|take me to|let me (?:see|visit|explore)) (?:a |some )?(?:real )?places? (?:that )?(?:i|we) can (?:walk|look|move) (?:around|through|about)(?: in)?|(?:let me |let's |i want to )(?:walk|look) around (?:somewhere|a place|someplace)(?: real)?", () => "show me a real place"),
  say("(?:let me|let's|i want to|i'd like to) (?:walk|go for a walk|take a walk|wander) (?:around|through|in) (?:a |the |some )?(garden|woods|forest|trees|autumn leaves|fall leaves)|i (?:wish i (?:could be|was|were)|want to be|wish we were) (?:in|walking (?:in|through)) (?:a |the |some )?(garden|woods|forest)(?: right now| now| today)?", m => `walk me through the ${m[1] ?? m[2]}`),
  say(`(?:what (?:does|do) (?:the |a |my )?(?:human )?${BODY}(?: really)? look like(?: inside)?|(?:show me|let me see|see) (?:the |all the )?(?:bones|parts|muscles|tendons|nerves) (?:in|of|inside) (?:the |a |my )?(?:human )?${BODY})`, m => `show me the human ${m[1] ?? m[2]}`),
  say("(?:can i |let me |i want to )?(?:look|see|show me) (?:inside|what(?:'s| is) inside) (?:a |the |my |our )?(?:human )?(chest|belly|abdomen|torso|body|head|skull|heart|brain)", m => `show me the human ${m[1].replace("head", "skull")}`),
  say("(?:i want to|i'd like to|can i|let me) (?:see|meet) you in (?:augmented reality|ar|real life|person)|(?:come|step|get|jump) out of (?:the|my|that) (?:screen|computer|phone)|(?:come|step) into (?:the real world|real life)", () => "show yourself in my room"),
  say("what (?:would|do) you look like(?: (?:standing|if you (?:stood|were)))? ((?:in|on) (?:my|the|our) [\\w ]{3,20})", m => `show yourself ${m[1]}`),
  say("what (?:would|does) (?:falling|it be like to fall|dropping (?:something|a ball)) on (the moon|mars|jupiter|earth) (?:look|be|feel) ?(?:like)?|how (?:do|would) things fall on (the moon|mars|jupiter|earth)", m => `drop a ball on ${m[1] ?? m[2]}`),
  say("(?:let me |i want to |let's )?play (?:around )?with (?:the )?gravity|(?:let me |i want to |let's )?(?:throw|shoot|roll) (?:a ball|balls|something|things) (?:at|into) (?:a |the |some )?(?:tower|blocks)(?: of blocks)?( (?:on|in) (?:the )?(?:moon|mars|jupiter|earth|space))?", m => `show me the block tower${m[1] ?? ""}`),
  say("show me something (?:calming|relaxing|soothing|peaceful)(?: to (?:look at|watch))?", () => "show me the living water"),
  say("(?:i(?:'m| am) (?:so |very |really |feeling )*(?:stressed|anxious|tense|nervous|overwhelmed)|i need to (?:calm down|relax))(?: out)?[,.!]? (?:and |so |please )*(?:breathe with me|help me (?:breathe|relax|calm down)|let's breathe)", () => "breathe with me"),
  // World
  say("(?:any |what(?:'s| is) the |is there any |tell me the |give me the )(?:big|major|important|breaking) (?:world )?news(?: today| right now| now| stories| stories today)?|(?:catch me up|fill me in|bring me up to speed|update me) on (?:the )?(?:world(?: events| news)?|current events)|what did i miss in the (?:world|news)|what(?:'s| is) (?:been )?happening (?:around|across) the (?:world|globe)", () => "world news"),
  say("(?:show me|see|open|pull up|bring up|let me see) (?:the |a |your )?(?:world map|map of the world|map of the earth|globe|earth)", () => "open world view"),
  say(`(?:show me|see|find|fly to|take me to|go to|where is) ([\\p{L}][\\p{L}' ,.-]{1,40}?) on (?:the|your|a) (?:globe|map|world map|earth)`, m => (NOT_PLACES.test(m[1]) ? null : `/world fly me to ${m[1]}`)),
  say(`(?:show me |are there |where are |see )?(?:the |any |all the |all )*(?:planes|flights|aircraft|airplanes)(?: (?:that are |are )?(?:flying|in the air|in the sky|overhead|up|nearby|near me|above me))*${WHEN}`, m => (/^(?:the |any |all )*(?:planes|flights|aircraft|airplanes)$/i.test(m[0]) || /flights$/i.test(m[0]) || /overhead|near|above/i.test(m[0]) ? null : "/world show aircraft")),
  say("where(?:'s| is) the (?:iss|(?:international )?space station)(?: (?:right now|now|today|tonight|at|located|currently))*|(?:show me|let me see|find|track) the (?:iss|(?:international )?space station)(?: (?:right now|now|on the (?:globe|map)))*", () => "where is the space station"),
  say(`how (?:windy|strong) is (?:it|the wind) (?:over|across) the .{3,30}|how(?:'s| is) the wind (?:over|across|around) the (?:world|ocean|.{2,20} ocean)${WHEN}`, () => "show the wind"),
  say(`where(?:'s| is| are) (.{3,40}?)(?: located)?(?: in the world)?`, m => ((countryCalled(m[1]) || LANDMARK.test(m[1])) && !/\b(?:my|your|our|nearest|closest)\b/i.test(m[1]) ? `/world fly me to ${m[1]}` : null)),
  // Last 30 days
  say("what(?: do| does| are| is|'s) (?:people|everyone|everybody|folks|the internet|reddit)(?: online| on reddit| on the internet)?(?: (?:think|thinking|say|saying|talking)) (?:of|about) (.{2,100}?)(?: (?:lately|recently|right now|these days|this month|online))?", m => (/^(?:me|us|you|him|her|them|it|this|that)$/i.test(m[1]) ? null : `what are people saying about ${m[1]} lately`)),
  say("what(?:'s| is) the buzz (?:about|on|around) (.{2,100}?)(?: (?:lately|recently|right now|these days|this month))?", m => (/^(?:me|us|you|him|her|them|it|this|that)$/i.test(m[1]) ? null : `what are people saying about ${m[1]} lately`)),
  // Right now
  say(`(?:should|do) i (?:wear|need|bring|take|need to wear|need to bring) (?:an? )?((?:rain ?)(?:jacket|coat)|umbrella|(?:jacket|coat|sweater|hoodie))(.*)`, m => `do i need ${m[1] === "umbrella" ? "an umbrella" : /^rain/.test(m[1]) ? "a raincoat" : "a coat"}${m[2]}`),
  say(`(?:is|are) the (?:stock )?markets? (?:up|down|up or down|doing (?:well|ok|okay|good))${WHEN}`, () => "how are the markets doing today"),
  say("(?:when(?:'s| is)|what time(?:'s| is)) (?:the )?(?:next )?([\\p{L} .-]{3,30}?)(?:'s?)? (?:next )?game(?: today| tonight)?", m => (/^(?:the|it|this|that|my|your|our|his|her|their|next)\b/i.test(m[1]) ? null : `when do the ${m[1]} play next`)),
  say("(?:are there |is there |what )?(?:any )?(soccer|football|basketball|baseball|hockey|nba|nfl|mlb|nhl) (?:games?|matches|match)(?: (?:on|are on|is on|being played|playing))?( today| tonight| right now)?", m => `${m[1]} games${m[2] ?? ""}`),
  // Molecules, music, graphs, chess
  say("(?:what(?:'s| is)|show me) the molecule (?:that|which) (?:keeps (?:me|you|us|people) awake|wakes (?:me|you) up)(?: in coffee)?|(?:what(?:'s| is)|show me) (?:in )?coffee (?:that )?(?:keeps|wakes) .{2,30}", () => "show me the caffeine molecule"),
  say("i(?: want| would like|'d like| feel like) (?:to listen|listening) to (?:some )?((?:\\p{L}+ )?)music|(?:let's |let us )?(?:listen to|have) some ((?:\\p{L}+ )?)music", m => `play some ${m[1] ?? m[2] ?? ""}music`),
  say("play (?:the|your|a) lyre", () => "play something calm"),
  say("(?:i(?:'d| would) like|i (?:want|wanna|feel like)|let's have|how about|(?:do )?you (?:want|up for)|up for)(?: to| playing)?(?: play)? (?:a |some )?(?:game of )?chess(?: game| match)?(?: with you| against you)?|(?:can you |could you )?beat me (?:at|in) chess|(?:i bet i can|can i|i can) beat you (?:at|in) chess|set up (?:the|a) chess ?board", () => "play chess"),
].map(([pattern, words]) => [new RegExp(pattern.source, "iu"), words]);

/** The plain request inside an everyday one; the owner's own text when none. */
export function plainView(text) {
  const raw = String(text ?? "").trim();
  if (!raw || raw.length > 160 || /[\n\r]/.test(raw)) return raw;
  const ask = raw.replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|for me|thanks|thank you)$/i, "");
  const go = /^(?:[Tt]ake me|[Bb]ring me|[Ff]ly me) to ([A-Z][\p{L}' ,.-]{1,40})$/u.exec(ask);
  // Andromeda is a galaxy first, and a place in Indonesia second.
  if (go && !NOT_PLACES.test(go[1]) && !parseUniverseRequest(ask)) return `/world fly me to ${go[1]}`;
  for (const [pattern, formula] of SHAPES) if (pattern.test(ask)) return `plot ${formula}`;
  for (const [pattern, words] of ASKS) { const hit = pattern.exec(ask), plain = hit && words(hit); if (plain) return plain; }
  return raw;
}
