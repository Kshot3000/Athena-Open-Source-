/**
 * MISHEARD-1: what her speech recognition writes when it does not quite hear.
 * 245 everyday sentences were spoken in ten voices with the noise of a room
 * and heard by the same Whisper she uses. It loses or bends the first word
 * ("lit $126 four ways", "in the wheel for dinner", "study timer for 10
 * minutes"), writes "2.30" for a clock and "6380" for 63.80, and now and then
 * says one word over and over. Only what was HEARD comes through here, never
 * what was typed, and only a whole sentence that makes no sense as it stands
 * is put right. The chat shows what she took it for. Fixed rules, no model.
 */
const N = "(?:\\d+(?:\\.\\d+)?|an?|half an?|one|two|three|four|five|ten|twenty)", LONG = `${N}(?: (?:and a half|and a quarter))?[ -]?(?:seconds?|minutes?|hours?)(?:(?: and)? ${N} (?:seconds?|minutes?))?`;
const MEASURE = "ounces?|pounds?|cups?|pints?|quarts?|gallons?|tablespoons?|teaspoons?|inches|feet|yards?|grams?|kilos?|liters?|milliliters?|minutes|seconds|hours|days|weeks";
const LISTS = "(?:my |the |our )?(?:[\\p{L}-]+ ){0,2}list";
const re = (source, flags = "iu") => new RegExp(source, flags);
/** [what was written, what was said] */
const RULES = [
  // "Set a timer" is the sentence she hears worst.
  [re(`^(?:(?:study|setty|settle|city|said|sit|sat|sent|send|cetera|center|that|let|at|in|so|it)(?: it)?,? )(?:a |an |the )?((?:[\\p{L}]+ )??)(?:timer?|tamer|time or) (?:for|of|to|four) (${LONG})[.?!]*$`), (_, what, long) => `Set a ${what}timer for ${long}`],
  [re("^(?:study|setty|settle|city|said|sit|sat|sent|that|let) (?:an |a |the |in )?(?:alarm|a larm) (?=for |at )"), "Set an alarm "],
  [re("^(?:lit|slit|spit|flit|spit|let|it|plate) (?=(?:the (?:bill|check|tab)|\\$?\\d).*\\b(?:ways|between|among)\\b)"), "Split "],
  [re("^(?:in|been|pin|skin|spend|spent|sping|been) the wheel\\b"), "Spin the wheel"],
  [re("^(?:place|plays|played|lay|plague|clay) (?=(?:me )?(?:some|a|the|my)\\b.*\\b(?:music|song|songs|jazz|piano|tune|tunes|blues|rock|playlist|lullaby)\\b)"), "Play "],
  [re("^(?:show my (?=the )|(?:jomi|chow me|showmy|showing me|jo me) (?=\\S))"), "Show me "],
  [re("^(?:friends|trans|transit|trance|train's|France) late,? (?=\\S.* (?:to|into|in) \\p{L}+[.?!]*$)"), "Translate "],
  [re("^(?:quiz ?my|quizzed me|quist me|whiz me) (?=(?:on|about) )"), "Quiz me "],
  [re("^(?:bell|smell|expel|spill|sell) (?=\\p{L}+[.?!]*$)"), "Spell "],
  [re("^make it a? ?(?:to[ -]?)?do list\\b"), "Make a to-do list"],
  [re("\\b(?:pseudo|sudo|so|sue|soo)[ -](?:crew|cru|ku|coo|coup|cool|doku|do ?ku|dough ?ku)\\b"), "sudoku"],
  [re("\\b(?:soduku|sodoku|sudoko|suduko)\\b"), "sudoku"],
  [re("^(what time) (?:is air|is there|is here|as it|isn't|is that) (?=in \\p{L})"), "$1 is it "],
  [re(`^(how many (?:${MEASURE})) (?:and|an|end|are and) (?=(?:an?|one|two|three|half|a? ?quarter|\\d)\\b)`), "$1 in "],
  [re("^(?:a ?long|how along|oh long|along) (?:and till|an til|until) (?=\\S)"), "How long until "],
  [re("\\b(thank you|thanks|hey|hi|hello|good ?(?:night|morning|evening)|bye|goodbye|okay|ok),? (?:asina|atina|athina|athenia|a theena|othena|adena)(?=[.?!,]|$)"), "$1 Athena"],
  [re("\\b(stop ?watch) (?:it|at|that)(?=[.?!]*$)"), "$1"],
  [re("^(mark|check|cross) call(?:ed) (?=\\S)"), "$1 call "],
  [re("^(mark .+?) (?:has|is|us|as|his) (?:done|down|dun)(?=[.?!]*$)"), "$1 as done"],
  [re("^(.*\\bmetronome (?:at|to|for)) (\\d)[. :](\\d\\d)\\b"), "$1 $2$3"],
  [re("^(.*\\bmetronome (?:at|to|for) \\d{2,3}) (?:beach|beaches|beads?|beets?|bees?|beat|beast|peach)(?: (?:per|for|a|of|at) (?:minutes?|a minute))?(?=[.?!]*$)"), "$1 beats per minute"],
  [re("^(what(?:'s| is) [\\p{L}&.]+) stock(?:ette|et|it| it| hat| add| ad)(?=[.?!]*$)"), "$1 stock at"],
  // "Add" and "put" are short, and the list or the calendar at the end says what was meant.
  [re(`^(?:at|had|an|and|ad|ed|i'd|id|out),? (?=\\S.* (?:to|on|onto) ${LISTS}[.?!]*$)`), "Add "],
  [re(`^(?!(?:what|who|how|is|are|was|do|does|did|put|add|stick|throw|pop|write|get|need|cross|take|check|there|[iwy]\\p{L}*|he|she|they|it)\\b)(?=[^?]*, [^?]*\\b(?:and|or) \\S[^?]* on ${LISTS}[.!]*$)`), "Put "],
  [re(`^(?:a|an|but|foot|with|at|had|and|ad|pet|pot|pup) (?=\\S.* (?:on|in|to) (?:my|the|our) calendar\\b)`), "Put "],
  [re("^(?:at|ad|had|and) (?=(?:lunch|dinner|breakfast|brunch|coffee|drinks|a meeting|meeting|a call|dentist|doctor|haircut|practice) .*\\b(?:today|tomorrow|tonight|\\p{L}+day)\\b.* at )"), "Add "],
  [re("^(?:ip|i p|i pay|ipaid|i pad|i paint|i'd paid) (?=\\$ ?\\d.* (?:for|on|at|to) )"), "I paid "],
];
/** "63 80" said of money: four figures in a row are the dollars and the cents, for a thousand comes with a comma. */
const CENTS = /^((?:i|we) (?:just )?(?:spent|paid)) (?!19|20\d\d)(\d{2})(?!00)(\d{2})(?= (?:on|for|at|to) )/i;
/** "6 45 in the morning", "at 2 30": a clock with a gap. */
const CLOCK = /\b((?:at|for|by|until|till|to) )(1[0-2]|[1-9]) ([0-5]\d)(?= (?:in the|at night|tomorrow|today|tonight|am|pm|a\.m|p\.m|on |to )|[.?!]*$)/i;

/** "Some, like, olive oil" and "the, um, list": nobody means a pause after such a word, and none says "the the". */
const THINKS = /, (?:like|you know|i mean|i guess|let's see|let me see|what's it called|how do you say), /giu, ALIKE = /(?<![\p{L}'])(for|at|in|to|about|around|and|maybe),? like,? (?=\d|(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|half)\b)/giu;
const TWICE = re("(?<![\\p{L}'])(the|an?|my|our|some|of|for|to|and|with|from|at|is|i)(?: \\1)+(?![\\p{L}'])", "giu");
const AGAIN = re("(?<![\\p{L}'])([\\p{L}']+ [\\p{L}' ]{1,24}?), \\1(?![\\p{L}'])", "giu");
const PAUSED = re("(?<![\\p{L}'])(?:(the|my|our|some|and|i|an?(?=, \\p{L}{3}))|(of|for|to|with|from|at)(?=, (?!(?:and|or|not|in|wherever|i|also|but|uh|um)\\b)\\S+ \\S)|(?<=^(?:\\p{L}+,? )?)(add|put|set)), (?!u[hm]+\\b)(?=[\\p{L}\\d$])", "giu");
const smooth = text => text.replace(ALIKE, "$1 ").replace(THINKS, ", ").replace(AGAIN, "$1").replace(TWICE, "$1").replace(PAUSED, all => all.replace(", ", " "));

/** One word or a short phrase again and again is no sentence. */
export const onlyEcho = text => /^\W*((?:[\p{L}']+\W+){0,3}[\p{L}']+)(?:\W+\1){6,}\W*$/iu.test(String(text ?? ""));

/** What was heard, with what she hears wrongly most often put right. */
export function putHeard(text) {
  const was = String(text ?? "").trim(); if (!was || was.length > 200 || /\n/.test(was)) return was;
  const said = smooth(was);
  // A name or "please" in front stays where it is.
  const front = /^(?:(?:hey|hi|ok|okay|please|so|and|um+|uh+)[, ]+)*(?:(?:athena|asina|atina|a theme)[,. ]+)?/iu.exec(said)[0], rest = said.slice(front.length); if (!rest) return said;
  let now = rest; for (const [wrong, right] of RULES) now = now.replace(wrong, right);
  now = now.replace(CENTS, "$1 $$$2.$3"); if (/^(?:remind|set|wake|add|put|move|book|schedule)\b/i.test(now)) now = now.replace(CLOCK, "$1$2:$3");
  return now === rest ? said : front + (front && !/^\p{Lu}\p{L}*'?\p{L}* (?:\p{Lu})/u.test(now) ? now.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase()) : now);
}
