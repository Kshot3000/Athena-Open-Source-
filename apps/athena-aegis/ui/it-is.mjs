/**
 * IT-IS-1: "how far is it", right after "tell me about the moon".
 *
 * The real 4B, 2027-01-01, with the moon two lines above: "I'm not sure what you mean by 'how far is it'. The moon? A city? A
 * store?" Her model alone gets the question with the word put in. What the owner wrote stays as it is on the screen.
 */
const TOPIC = /^(?:(?:hey|hi|ok|okay|so|and|athena|please|can you|could you|now) )*(?:tell me (?:something |more |a bit |a little |everything )?about|(?:teach|talk to) me about|explain|describe|do you know(?: anything)?(?: about)?|have you heard of|what do you know about|i(?: just)? (?:saw|visited|read about|learned about)|(?:what|who)(?:s| is| are| was| were)) (.{2,48})$/;
const NO_TOPIC = /^(?:\d|left|said|open|kept|due|about|everyone|people|some|first|done|missing|only|still|not|no|how|when|what|named|typed|asked|told|it|that|this|they|he|she|them|him|you|me|i|my|your|our|we|there|here|up|new|next|wrong|going|happening|for|in|on|at|the (?:time|date|day|weather|matter|plan|news|point|best|difference|score|problem|answer|temperature|traffic)|today|tomorrow|coming|calling|playing|winning|better|good|nice|a good|an? (?:easy|good|nice|better))\b|\b(?:my|your|i|you|we|me)\b|\b(?:should|could|would|do|does|did|to)\b|\bor\b|\b(?:emails?|numbers?|names?|address|password|percent|tip|weather|forecast)$/;
const SIZE = "far(?: away)?|big|large|old|tall|long|deep|hot|cold|warm|heavy|fast|wide|high|small|bright|thick|strong|dangerous|common|rare|poisonous|expensive|popular|famous|many|much";
const ASKS = [
  new RegExp(`^how (?:${SIZE}) (?:is|are|was|were|did|does|do|can|has) (it|that|they|he|she)\\b(?! (?:going|taking|ok|okay|possible|gonna|called when|until|till|supposed|to)\\b)`),
  /^(?:where|when|what color|what colour|what year|(?:why|how)(?= \w+ \w+ \w)) (?:is|are|was|were|did|does|do) (it|they|he|she)\b(?! (?:going|taking|ok|okay|possible|supposed|raining|snowing|so late|me|you)\b)/,
  /^(?:who|what) (?:built|made|invented|discovered|wrote|painted|designed|founded|found|named|killed|owns|lives (?:on|in)|lived (?:on|in)|caused|started|runs|eats) (it|them|him|her)\b/,
  /^(?:what|who) (?:is|are|was|were) (it|they|he|she) (?:made|known|famous|used|called|like|for|married|from|named)\b/, /^(?:what|where|which .{2,20}|how much|how many .{2,20}) (?:do|does|did|can|has|have) (it|they|he|she) (?:eat|live|weigh|cost|look|come|have|die|do|sleep|need|grow|take|mean|happen|get)\b/,
  /^(?:how many people (?:live|lived)|what language do (?:they|people) speak|what do (?:they|people) (?:eat|speak)) (there)$/,
  /^(?:does|do|did|is|are|was|were|can|has|have) (it|they|he|she) (?:ever |still |really |always )?(?:have|dangerous|poisonous|alive|dead|real|bigger|smaller|older|hotter|colder|farther|closer|married|open|extinct|visible|a planet|a star|rotate|spin|move|bite|fly|swim|live|hurt|bite people|eat|got|walked)\b/,
];
// "How long does it take to ...", "how cold is it in Boston", "when does it get dark": there "it" is nothing that was named.
const LOOSE = /\b(?:take|takes|cost|costs|mean|means|been|been since) (?:to|when|if|since|for)\b|\bit (?:take|been|mean|come out|get (?:dark|light|cold|hot|warm)|(?:safe|ok|okay|normal|legal|bad|good) to)\b|\bit (?:dark|light|noon|midnight|morning|afternoon|evening|night|\d+)\b|(?<= )(?:in|at|for|since|when|if|each|outside|inside|altogether|this|today|tonight|tomorrow|now|until|before|due|next|saved|allergic|allergy)\b|\bto (?!the (?:sun|earth|moon))|\bfrom (?!(?:here|earth|us)\b|the (?:sun|earth|moon|ground)\b)/;
const flat = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N} -]+/gu, " ").replace(/\s+/g, " ").trim();
const asksBack = line => /^can (?:he|she|it)\b.*\b(?:eat|have|take|drink)\b/.test(line) || LOOSE.test(line.replace(/ when (?:he|she|they|it) (?:died|was|were|started|retired)\b.*| on earth$/, "")) ? null : ASKS.map(form => form.exec(line)).find(Boolean) ?? null;
/** The question with its topic put in, or "" where it stands for itself. `earlier` are the owner's own lines, oldest first. */
export function withTopic(text, earlier = []) {
  const said = flat(text); if (!said || said.length > 90) return "";
  const hit = asksBack(said); if (!hit) return "";
  for (const line of earlier.slice(-5).reverse()) {
    const before = flat(line), told = TOPIC.exec(before)?.[1]?.replace(/ (?:please|again|now|in (?:one|two|three|a few) sentences?|to me|for me)$/, "");
    if (told && !NO_TOPIC.test(told)) {
      const people = /^(?:he|she|him|her)$/.test(hit[1]), person = /^(?:who|whos)\b/.test(before);
      if (people && !person && !/^\p{L}+ \p{L}+$/u.test(told)) return "";
      // As the owner wrote it: "the Eiffel Tower", not "the eiffel tower".
      const own = new RegExp(told.split(" ").map(word => [...word].map(c => c === "-" ? "[-]" : c).join("['’]?")).join("[^\\p{L}\\p{N}]+"), "iu").exec(String(line))?.[0] ?? told;
      return String(text).trim().replace(new RegExp(`\\b${hit[1]}\\b`, "i"), hit[1] === "there" ? `in ${own}` : own);
    }
    if (!asksBack(before)) return "";
  }
  return "";
}
