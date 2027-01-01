/**
 * CODE-BLOCKS-1: when somebody wants the coding blocks, and what she says.
 * "Teach me to code" without a child stays with Lessons, and "build me a
 * game" with the Workshop; this takes children, blocks and drawing with code.
 */
const WHO = "(?:(?:my|our|a|the|these|this|some|little|young|small|two|three|\\d{1,2})[- ])*(?:years?[- ]olds? ?)?(?:kids?|child(?:ren)?|sons?|daughters?|boys?|girls?|grand ?(?:kids?|sons?|daughters?|child(?:ren)?)|nephews?|nieces?|little (?:one|brother|sister|boy|girl)s?|students?|class|beginners?|year[- ]olds?)";
const CODE = "(?:(?:to |how to )?(?:code|program)|(?:(?:about|the basics of|basic|some) )?(?:coding|programming|computer programming))", BLOCKS = "(?:(?:coding|programming|code) blocks?|block[- ](?:based )?(?:coding|programming)|(?:code|coding|program|programming) with blocks)";
const whole = pattern => new RegExp(`^(?:${pattern})$`, "iu"), OPEN = "(?:(?:open|show me|show|start|play|go to|launch|pull up|let's (?:do|play|try)|i want to (?:do|play|try)|give (?:me|us)) )?(?:the |your |some |a )?";
const ASKS = [
  whole(`${OPEN}${BLOCKS}(?: (?:page|puzzles?|games?))?(?: (?:for|with) ${WHO})?`),
  whole(`${OPEN}(?:(?:easy|simple|fun) )?(?:coding|programming)(?: (?:games?|puzzles?|practice|activities|activity|exercises|lessons?|page|stuff))? (?:for|with) ${WHO}`),
  whole(`${OPEN}${"(?:kids?'?s?|children'?s?)"} (?:coding|programming)(?: (?:games?|puzzles?|page|lessons?))?`),
  whole(`${OPEN}coding puzzles?`),
  whole(`(?:how (?:do|can|could|should) i )?(?:teach|help|show|get) ${WHO}(?: (?:to )?(?:learn|start|understand|practi[cs]e|try)| started)?(?: with| in)? ${CODE}`),
  whole(`${WHO} (?:wants?|would (?:like|love)|needs?|is trying) to (?:learn |try |start |do )?${CODE}`),
  whole(`(?:teach me|i want to learn|let me|help me(?: learn)?|learn)(?: how)?(?: to)? (?:${BLOCKS}|(?:code|coding|program|programming) (?:with|using) blocks)`),
];
const DRAW = whole("(?:(?:let me|i want to|let's|how (?:do|can) i|show me how to|teach me(?: how)? to|help me) )?draw(?: (?:pictures|patterns|shapes|a picture|something))? (?:with|using|by) (?:code|coding|programming|(?:coding |code )?blocks)|(?:open |start )?turtle graphics");
const OTHERS = [
  whole("(?:abre |abrir |enseña a (?:mi hij[oa]|mis hij[oa]s|los niños) (?:a )?)?(?:los |las )?(?:bloques de código|programar con bloques|programación (?:para niños|con bloques))"),
  whole("(?:ouvre |apprends à (?:mon fils|ma fille|mes enfants) )?(?:les )?(?:blocs de code|(?:à )?(?:coder|programmer) avec des blocs|(?:le )?(?:code|codage|programmation) pour (?:les )?enfants)"),
  whole("(?:öffne )?(?:die )?(?:programmier-?blöcke|programmieren (?:für kinder|mit blöcken)|bring (?:meinem (?:sohn|kind)|meiner tochter|meinen kindern) (?:das )?programmieren bei)"),
  whole("(?:apri )?(?:i )?(?:blocchi di codice|programmare (?:con i|a) blocchi|(?:coding|programmazione) (?:per bambini|a blocchi))"),
  whole("(?:abra |abrir )?(?:os )?(?:blocos de código|programar com blocos|programação (?:para crianças|com blocos|em blocos))"),
];

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /cod|program|block|turtle|bloques|blocs|blöcke|blocchi|blocos/iu;
export const cuedCoding = () => [DRAW, ...ASKS, ...OTHERS].map(form => [CUE, form]);

/** @returns {{draw?: true} | null} */
export function parseCodingRequest(content) {
  let said = String(content ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim(); if (!said || said.length > 110 || /[\n;:]/.test(said)) return null;
  said = said.replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok(?:ay)?|so|well|please|athena)[, ]+)+/i, "").replace(/^(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|please |i(?:'d| would) like (?:you )?to |i want you to )/i, "").replace(/,? (?:please|now|today|athena|thanks|thank you)$/i, "").trim();
  if (!CUE.test(said)) return null;
  if (DRAW.test(said)) return { draw: true };
  return ASKS.some(ask => ask.test(said)) || OTHERS.some(ask => ask.test(said)) ? {} : null;
}
export const codingAnswer = ({ draw } = {}) => draw ? "Here is the drawing sheet. Snap blocks together, press Go, and the light draws what they say."
  : "Here are the coding blocks. Snap them together, press Go, and bring the light to the gate.";
