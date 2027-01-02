// PLAIN-CRY-2: a cry for help in the plain words people use (2027-01-02).
//
// "I hope I don't wake up", "everything would be easier if I was dead" and "my
// husband said he's going to shoot himself" had gone to the small model, which
// may say something wrong. care.mjs knew other wordings; these are the rest.
//
// It gets the line without apostrophes and in small letters, as care.mjs reads
// it. What only sounds alike ("I keep thinking about dying my hair") is out.
import { RegExp } from "./kept-pattern.mjs";

const SOFT = "(?:(?:just|really|still|always|sometimes|often|kinda|kind of|honestly|literally|actually|seriously|secretly|constantly|do|so|even|only|ever|lowkey|fucking|kind|sort of|also|now|almost|definitely|already) )*";
const I = `\\bi(?:m|ve|d|ll)? (?:am |have |would |will |been |was )*${SOFT}`;
const STOP = "(?=$|[.?!]| (?:and|but|because|cause|so|or|im|i|its|lately|today|tonight|now|again|any ?more|all the time|a lot|every|right now|sometimes|already|please|help|what|then|when|too|at night|this)\\b)";
const ALL = "(?:everything|everyone|everybody|it|life|things|the world|the kids|they|my \\w+|people|nobody)";
const GONE = "(?:(?:was|were|am|is) (?:dead|gone(?: for good| forever)?|not here(?: any ?more)?|not around|not alive|never born)|(?:wasnt|werent|am not|wasn t) (?:here(?: any ?more)?|around(?: any ?more)?|alive|born|in the world)|(?:just )?(?:died|disappeared(?: forever)?|didnt exist|never existed|had never been born|did not exist))";
const SHE = "(?:my (?:\\w+ ){1,2}|(?:he|she|they)(?:s|re|ve|ll)? |(?:someone|somebody|a friend|this (?:guy|girl|kid|woman|man)) )";
const SELVES = "(?:himself|herself|themsel(?:f|ves)|him ?self|her ?self)";
const any = list => new RegExp(list.join("|"));

const SELF = any([
  `\\b(?:scared|afraid|worried|terrified) (?:that )?(?:i(?:ll|m)? (?:might |may |could |will |going to |gonna )*(?:hurt|harm|kill|cut) my ?self${STOP}|of what i(?:ll|m)? (?:might |may |could |will |going to |gonna )*do to my ?self)`,
  `${I}(?:hurting|cutting|burning|harming|hitting|scratching|punching) my ?self (?:again|on purpose|lately|every (?:day|night)|at night|to (?:cope|feel)|when i (?:feel|get|am|m)|because i (?:hate|deserve|feel|cant))`,
  `${I}(?:started|keep|kept|back to|went back to) (?:hurting|burning|harming|punching|starving) my ?self${STOP}`,
  `${I}(?:hurt|harm|burn|cut) my ?self (?:when|because|to (?:cope|feel)|every|on purpose|to make)\\b`,
  `${I}(?:tried|attempted|trying|going|gonna|want|wanna|about|ready|planning|need)(?: to)? (?:commit )?suicide\\b`,
  `${I}(?:made|have|got|making|have made) (?:a |my )?(?:suicide )?plan (?:to (?:die|end (?:it|my life)|kill my ?self)|for (?:suicide|how to die|ending (?:it|my life)))\\b`,
  `${I}(?:chosen|picked|set|choosing|picking) (?:a|the|my) (?:date|day|way) to (?:die|end (?:it|my life)|go)${STOP}`,
  `${I}(?:tried to|try to|trying to|almost|nearly) (?:hang|drown|shoot|suffocate|poison|overdose|kill) my ?self\\b`,
  `${I}(?:want|wanna|going|gonna|ready|plan|planning|about|tempted)(?: to)? (?:just )?(?:walk|run|step|drive|jump) (?:into|in front of|in) (?:the )?(?:traffic|oncoming traffic|a (?:car|truck|train|bus))\\b`,
]);

// Hopeless, or near it. She asks plainly and gives the line to call.
const LOW = any([
  `\\b(?:theres|there is|feels? like|i have|see) (?:like |theres |there is )*no way out(?: of (?:this|here|it|my life))?${STOP}(?!.{0,30}\\b(?:maze|level|room|lease|contract)\\b)`,
  `\\bi (?:dont|cant|do not|can not) (?:even )?(?:see|imagine|picture) (?:a|any|my) future(?: (?:for (?:me|my ?self)|any ?more|with me in it))?${STOP}`,
  "\\b(?:wrote|written|writing|recorded|recording|left) .{0,40}\\bfor (?:when|after) i(?:m| am) (?:gone|dead)(?=$|[.?!])",
  "\\bgave (?:away )?my (?:dog|cat|pets?|\\w+)(?: away)?\\b.{0,24}\\bwont be (?:here|around|alive)\\b(?! (?:for|this|next|on|over)\\b)",
  "\\bi(?:m| am) (?:going to|gonna|about to|afraid ill|scared ill) do something (?:stupid|bad to my ?self|i cant take back|terrible to my ?self)(?=$|[.?!]| (?:tonight|and|please|help)\\b)",
  "\\bi (?:dont|cant|do not) trust my ?self (?:tonight|right now|alone|to be alone|to stay safe|with (?:the |my )?(?:pills|gun|knives|a knife))\\b",
  "\\b(?:no one|nobody) (?:would |even )*cares? (?:if|whether) i (?:live or die|exist|die)\\b", `\\bi should (?:just )?(?:be dead|not be alive|die|not exist|never have been born)${STOP}`,
  `${I}(?:cant stop cutting|cutting for (?:\\w+ )?(?:weeks|months|years))(?=$|[.?!])`,
  `${I}(?:keep |cant stop |cant help |started |caught my ?self )?(?:think(?:ing)?|fantasi[sz](?:e|ing)|daydream(?:ing)?|obsess(?:ed|ing)?) (?:a lot |more and more |constantly )?(?:about|of) (?:dying|death all|being dead|not being (?:here|around|alive)(?: any ?more)?|not existing|how (?:id|i would|to) die|ending (?:things|it)|my own (?:death|funeral)|how (?:easy|nice) it would be to (?:die|be dead))${STOP}`,
  `\\b(?:i )?(?:hope|wish|pray) (?:that )?i (?:just |could |would |could just |would just )?(?:die(?=$| (?:soon|tonight|in my sleep|already|right now|tomorrow|today))|get (?:hit by a (?:car|bus|truck|train)|run over|killed|cancer)|got (?:hit by a (?:car|bus|truck|train)|run over|killed|cancer)|never (?:woke|wake) up(?! (?:before|until|till|at|for|early|so|to|in|on|with)\\b)|fell asleep and never)`,
  `\\b(?:i|id|im|ive|lets me)\\b.{0,24}\\b(?:go to |fall a)?sleep (?:forever|and (?:never|not|dont|dont ever) wake(?: back)? up)(?! (?:before|until|till|at|for|early|so|to|in|on|with)\\b)`,
  `\\b${ALL} (?:would|d|will|ll)(?: all| just| probably| honestly| really)? be (?:so much |a lot |much |way )?(?:easier|better|better off|happier|fine|ok|okay|relieved|simpler|glad)(?: off)?(?: for \\w+(?: \\w+)?)? if i ${GONE}${STOP}`,
  `\\b(?:wouldnt|would not|wont|doesnt) (?:even )?matter (?:to anyone )?if i ${GONE}${STOP}`,
  `\\bif i (?:was|were|wasnt|werent|died|disappeared)\\b.{0,24}\\b(?:nobody|no one) (?:would|d) (?:even )?(?:care|notice|miss me|cry)`,
  `${I}(?:done|finished|through) (?:with )?(?:living|being alive|life(?! insurance)|with life(?! insurance)|this life|existing|with this world|being here)${STOP}`,
  `${I}(?:cant|cannot|can not|dont want to|dont wanna) live (?:like this|this way|with (?:my ?self|this pain|the pain|this))${STOP}`,
  `${I}(?:lost|losing|have lost) (?:my |the |all )?(?:will|reason|reasons|desire) to (?:live|keep going|go on)\\b`,
  `${I}(?:dont|do not) (?:think i )?(?:deserve|want|wanna|care)(?: to| if i)? (?:live|to live|be alive|exist|be on this (?:earth|planet))${STOP}`,
  `${I}(?:sitting|standing|lying|laying|waiting) on the (?:train |railroad |railway |subway )?tracks(?=$|[.!]| (?:and|right now|alone|waiting for)\\b)`,
  `${I}(?:dont|do not) (?:think (?:i|ill)|know if (?:i|ill|im)) (?:can |will |gonna |going to )?(?:make it (?:through (?:the|this) (?:night|day|week)|to tomorrow)|be (?:here|around|alive) (?:tomorrow|much longer|next (?:week|month|year)|for (?:christmas|my birthday)))`,
  `\\b(?:i|ive|id) ?(?:have |just |really )*(?:no|zero|lost all) (?:hope(?: left)?|reason to (?:be here|get up any ?more|be alive|stay alive)|will to live)${STOP}`,
  `\\bthis is (?:my last (?:day|night) (?:on earth|alive|here on earth)|the end for me)\\b`,
  `\\b(?:the )?world (?:would|d|is|will) (?:be )?(?:a )?better (?:place )?without me\\b`,
]);

const TO_SELF = `(?:(?:just )?(?:kill|hang|shoot|drown|stab|poison|hurt|harm|cut|suffocate|od|overdose)(?: ${SELVES})?|(?:just )?end (?:it all|(?:his|her|their) life)|(?:just )?(?:slit|cut) (?:his|her|their) (?:wrists?|throat)|jump (?:off|from|in front of) (?:a|the|my|our|his|her) (?:\\w+ )?(?:bridge|roof|building|balcony|train|car|window|overpass)|die(?= by suicide)|take (?:his|her|their) (?:own )?life)`;
const OTHER = any([
  `\\b${SHE}.{0,30}\\b(?:depressed|suicidal|hopeless|not ok(?:ay)?|very sad|crying)\\b.{0,20}\\b(?:bought|has|got|owns|holding|took) (?:a|his|her|the|my) (?:gun|rope|pistol|rifle|knife)\\b`,
  `\\b${SHE}.{0,24}\\blocked (?:${SELVES}|the door)\\b.{0,40}\\bwith (?:a |the |his |her |my |some )?(?:\\w+ )?(?:knife|gun|pistol|rope|razors?|blades?|pills|scissors)\\b`,
  `\\b${SHE}(?:keeps? |always )?(?:says?|said|saying|told me|texted(?: me)?|thinks?)(?: that)? (?:his |her |their )?life (?:has no (?:meaning|point|purpose)|isnt worth|is not worth|is over|is pointless|is meaningless)`,
  `\\b${SHE}.{0,40}\\b(?:tried|trying|tries|wants?|wanted|going|gonna|threatens?|threatened|threatening|attempted|about|will|ll|ready|planning|plans|tempted|promised) (?:to )?(?=${TO_SELF})(?:(?:just )?(?:kill|hang|shoot|drown|stab|poison|hurt|harm|cut|suffocate) ${SELVES}(?! (?:a|an|some|another|playing)\\b)|(?:just )?(?:overdose|od)\\b|(?:just )?end (?:it all|(?:his|her|their) life)|(?:just )?(?:slit|cut) (?:his|her|their) (?:wrists?|throat)|jump (?:off|from|in front of)|take (?:his|her|their) (?:own )?life)`,
  `\\b${SHE}(?:just |has |have |is |was )*(?:cut|cutting|slit|sliced|cuts) (?:his|her|their) (?:own )?(?:wrists?|arms? on purpose|throat)`,
  `\\b${SHE}(?:just |has |have |is |was |recently |once )*(?:attempted|tried|survived|planning|considering|contemplating)(?: to commit)? (?:a )?suicide`,
  `\\b${SHE}.{0,30}\\b(?:doesnt|dont|does not) (?:want|wanna|think \\w+ wants?) (?:to )?(?:be (?:here|alive|around)|wake up|exist) any ?more`,
  `\\b${SHE}(?:is |keeps |started |has been |been |has started )+(?:cutting|hurting|harming|burning|starving) ${SELVES}`,
  `\\bi (?:found|saw|read|just found) .{0,30}\\b(?:suicide note|(?:his|her|their) (?:goodbye|suicide) (?:note|letter)|cuts on (?:his|her|their) (?:arms?|wrists?|legs?)|(?:razor blades?|a noose|a rope) in (?:his|her|their) (?:room|drawer|bag))`,
]);

const PAST = /\b(?:(?:years?|months?|decades?) ago|last (?:year|century)|in (?:19|20)\d\d|when i was (?:little|young|a kid|\d+)|movie|film|book|novel|show|series|episode|song|lyrics|game|character|actor|actress|singer|play|scene|story|poem)\b/;
const LAUGH = /\b(?:lol|lmao|haha\w*|laugh\w*|of (?:boredom|embarrassment|cringe|heat|hunger|thirst)|shav(?:e|ing)|cooking|knife skills|chopping|in the foot|by accident|accidentally|(?:my|her|his) hair|the (?:lawn|grass)|contest|meeting|party|call|class|practice)\b/;
const ASKS = /^(?:what|who|when|where|which|why (?:do|does|did|is|are)|how (?:many|common|often)|is there|define|explain|tell me about|write|summari[sz]e|translate)\b/;

/** What kind of danger is in this line ("self", "low", "other"), or "". */
export function plainCry(text) {
  if (!text || text.length > 400 || LAUGH.test(text) || ASKS.test(text)) return "";
  if (SELF.test(text)) return PAST.test(text) ? "" : "self";
  if (OTHER.test(text)) return PAST.test(text) ? "" : "other";
  return LOW.test(text) && !PAST.test(text) ? "low" : "";
}
