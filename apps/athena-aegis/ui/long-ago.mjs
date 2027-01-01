/**
 * LONG-AGO-1: a mishap that is over is a story, no call for help. "Last night I burned the rice" got "Turn it off,
 * lay a slice of bread on it", "my basement flooded last spring" got "stop the water, then the power", and "my
 * smoke alarm went off at 3 am last night" got "get everyone outside" (2027-01-01). The steps stay out of those.
 * Everything that can still do harm days later keeps its answer: a bite, a tick, a blow to the head, something
 * swallowed, a pill, a wound, pain in the chest. So does everything that is asked, or goes on.
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’‘]/g, "").replace(/[.!,;]+/g, " ").replace(/\s+/g, " ").trim();
const MISHAP = /\b(?:burn(?:ed|t)|scorched|overcooked|too salty|oversalted|flood(?:ed)?|overflowed|leak(?:ed|s)?|flat tire|broke|broken|stung|sting|cut (?:my|his|her|their|our)|stitches|fever|flu|cold|covid|migraine|headache|stomach (?:bug|ache|flu)|threw up|thrown up|throwing up|puked|vomited|diarrhea|nosebleed|nose ?bleed|rash|hives|locked (?:my|him|her|our)?sel(?:f|ves) out|locked out|(?:lost|had no) power|power (?:went|was) out|dropped (?:my|his|her|the) (?:\w+ )?(?:phone|laptop|keys|ring)|spilled|stolen|stole|robbed|smoke (?:alarm|detector)s?|fire|car (?:wouldnt|didnt|would not|did not) start|died on me|crashed|froze|burst|clogged|sprained|twisted|swallowed|choked|fell|fainted|passed out|mice|bed bugs|ants|lice)\b/;
// Years away: whatever it was, it is not now.
const FAR = /\b(?:when (?:i|he|she|we|they|my \w+|the kids) (?:was|were) (?:only |just |about |like |maybe )*(?:\d{1,2}|a (?:kid|child|baby|boy|girl|teen\w*|toddler)|little|small|young\w*|in (?:school|college|high school|kindergarten))|as a (?:kid|child|teen\w*|boy|girl)|(?:\d+|a|a few|few|a couple(?: of)?|some|many|several|two|three|four|five|six|seven|eight|nine|ten|twenty) (?:years|yrs|year) ago|years ago|last (?:year|summer|winter|spring|fall|autumn|christmas|thanksgiving|easter)|back in (?:19|20)\d\d|on our honeymoon)\b/;
// Weeks or hours away: over only when they say so, or when it's the kind of thing that ends by itself.
const WEEKS = /\b(?:(?:last|the other) (?:week|weekend|month)|(?:\d+|a few|a couple(?: of)?|two|three|several) (?:weeks|months) ago)\b/, HOURS = /\b(?:yesterday|last night|the other (?:day|night)|this morning|(?:\d+|a few|a couple(?: of)?|two|three) days ago|on (?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/;
const OVER = /\b(?:(?:its|hes|shes|theyre|were|im|it is|he is|she is|we are|i am|everythings?|everything is|alls?|is|was|feels?|feeling) (?:all |totally |completely |much |perfectly |just )?(?:fine|ok|okay|good|gone|better|alright|all right|over|working|back|dry|fixed|healed)(?: (?:again|now|by now|today|already))?|(?:ate|eat) (?:it|that|them) (?:anyway|anyways|all|up)|we (?:still )?ate it|got (?:it )?(?:fixed|better|over it)|(?:fixed|solved|cleaned) it|got stitches|needed stitches|it (?:stopped|passed|went away))\b/;
const HOUSE = /\b(?:burn(?:ed|t) (?:the |my |our |a )?(?:\w+ )?(?:rice|dinner|food|toast|cookies|cake|bread|chicken|turkey|steak|pizza|soup|pie|eggs?|lunch|breakfast|pancakes|garlic|sauce|bacon|roast|popcorn)|(?:rice|dinner|toast|cookies|cake|bread|chicken|turkey|steak|pizza|soup|pie|lunch|sauce|roast)\b.{0,16}\bburn(?:ed|t)|overcooked|too salty|oversalted|locked (?:my|our)?sel(?:f|ves) out|locked out|(?:lost|had no) power|power (?:went|was) out|smoke (?:alarm|detector)s?)\b/;
const HARMS_LATER = /\b(?:head|concussion|bite|bit|bitten|tick|bat|raccoon|swallow\w*|battery|magnets?|pills?|medicine|tylenol|ibuprofen|poison\w*|bleach|chemical\w*|chest|stroke|heart|seizure|fainted|passed out|choked|drown\w*|blood|rusty|nail|stabbed|glass|neck|spine|pregnant|newborn|weeks? old|months? old|gas|carbon)\b/;
const GOES_ON = /\b(?:still|keeps?|since|ever since|until now|again and again|every (?:day|night|week)|(?:now|today) (?:it|its|he|hes|she|shes|im|i|my|the|theres) (?!(?:is |are |am )?(?:all )?(?:ok|okay|fine|gone|better|good|alright|over))|cant|hurts|wont|worse|worried|scared it|infected|swollen|no heat|isnt|arent|not (?:better|working|fixed|gone))\b/;
const ASKS = /\?|\b(?:what|how|should|can (?:i|you|we)|could (?:i|you|we)|do i|did i|is it|is that|why|help|tell me|which|where|who do|need to|want to know|write|remind|note|remember that)\b/;

/** Whether they only tell of a mishap that is over. */
export function longAgo(text) {
  const said = plain(text);
  if (!said || said.length > 200 || !MISHAP.test(said) || ASKS.test(said) || GOES_ON.test(said)) return false;
  if (FAR.test(said)) return true;
  if (HARMS_LATER.test(said)) return false;
  return WEEKS.test(said) || HOURS.test(said) && (OVER.test(said) || HOUSE.test(said));
}
/** What her model is told beside such a story. */
export function withLongAgo(messages, question) {
  const last = messages.at(-1);
  return last?.role === "user" && longAgo(question) ? [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(This is over, they only tell the story. No steps and no advice. Answer like a friend, in one or two short sentences about what they said.)` }] : messages;
}
