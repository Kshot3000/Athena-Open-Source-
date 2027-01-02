/**
 * PLAIN-WISH-1: everyday sentences that wish for something one of her tools
 * does already, but name no tool: "I need to focus for 25 minutes", "I'm
 * putting a pizza in for 18 minutes", "I went for a 3 mile run", "count down to
 * New Year". They went to her small model, which starts nothing, and it said
 * that it did. What is only told in passing ("I parked on level 3") is not
 * here: she offers to keep that, and keeps nothing by itself.
 *
 * Only the wording changes here: the sentence becomes one the tool's own
 * reader knows, and that reader still decides. The chat keeps the owner's own
 * words. Fixed rules, whole sentences only.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isPlace } from "./where-to.mjs";
const squeeze = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|oh|so|and|well|um+|uh+|alright|all right|please|athena)[,.! ]+)*/i, TAIL = /(?:,? (?:please|thanks|thank you|athena|for me))*[.!?\s]*$/i;
const COUNT = "(?:\\d{1,3}|an?|one|two|three|four|five|ten|fifteen|twenty|twenty[- ]five|thirty|forty|forty[- ]five|sixty|ninety|half an)", LONG = `(${COUNT}(?: and a half)?)[- ](minutes?|mins?|hours?|hrs?)`;
const GOING = "(?:i(?:'m| am) (?:going to|gonna|about to)|i(?:'ll| will)|i (?:need|want|have|would like) to|i'd like to|let me|let's|time to|help me(?: to)?|it's time to)";
const span = (many, unit) => `${many.toLowerCase()} ${/^h/i.test(unit) ? "hour" : "minute"}${/^(?:an?|one|1|half an)$/i.test(many) ? "" : "s"}`;
const FOOD = "(?:pizza|pizzas|lasagna|casserole|chicken|turkey|ham|roast|meatloaf|potatoes|fries|rice|pasta|noodles|eggs|bread|rolls|biscuits|muffins|cookies|brownies|cake|cupcakes|pie|bacon|salmon|fish|ribs|veggies|vegetables|laundry|wash|clothes|load of laundry|dryer|soup|beans|chili|quiche|nuggets|tea|coffee|dough|steaks?|burgers?)";
const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december)";
const RAN = { run: "ran", jog: "ran", walk: "walked", hike: "hiked", swim: "swam", "bike ride": "biked", ride: "biked" }, DAY = "(today|yesterday|this morning|this afternoon|this evening|tonight|last night)";
const WISHES = [
  // Asking back what a tool keeps, in words it does not know.
  ["how much (?:money )?(?:have i|did i) (?:spent|spend)(?: in)? total(?: so far)?", () => "how much have i spent in total"],
  ["(?:how much (?:more|less) (?:did|have) i (?:spend|spent)|how does my spending compare) (?:this (week|month|year) )?(?:than|to|with|vs|versus) last (week|month|year)", m => !m[1] || m[1].toLowerCase() === m[2].toLowerCase() ? `did i spend more than last ${m[2].toLowerCase()}` : ""],
  ["(?:how (?:long|much time)(?: is it| is left| left| do i have)? (?:until|till|before|to)|what time is) (?:my |the )?next (reminder|alarm)", m => `when is my next ${m[1].toLowerCase()}`],
  ["(?:did (?:you remind me|i (?:ask|tell) you to remind me)|(?:do i have|is there|did i set) a reminder) to (.{3,60})", m => `when do i need to ${m[1]}`],
  ["did you remind me (?:about|of) (?:the |my )?(.{3,60})", m => `when is my ${m[1]} reminder`],
  ["what (?:did|have) i (?:ask(?:ed)?|t(?:ell|old)) you to remind me(?: (?:of|about))?|what(?:'s| is| was|s) my last reminder|what am i being reminded (?:of|about)", () => "what reminders do i have"],
  ["what (?:size )?(shoe|dress|ring|shirt|pants?|hat|jacket|bra)s?(?: size)? (?:do|am) i(?: wear| take)?|what (?:size )(shoe|dress|ring|shirt|pants?|hat|jacket)s? do i (?:wear|take|need)", m => `what's my ${(m[1] ?? m[2]).toLowerCase()} size`],
  ["(?:what(?:'s| is) |show me |give me |tell me )?my (?:daily|day's) (?:summary|recap|review)|(?:sum up|recap|summarize) my day", () => "what did i do today"],
  ["when did i tell you about ((?:my|our) .{2,40}|[\\p{L}'-]{2,20})", m => `what do you know about ${m[1]}`],
  // A stretch of time, named by what it is for.
  [`${GOING} (focus|study|work|nap|rest|read|practice|stretch|clean)(?: on [\\w ]{2,30})? for ${LONG}`, m => `set a ${m[1].toLowerCase()} timer for ${span(m[2], m[3])}`],
  [`(?:${GOING} (?:take|have|do)|i(?:'m| am) (?:taking|having)|set (?:a )?timer for|time) (?:an? )?(?:quick |short )?${LONG}(?: long)? (nap|break|rest|focus session|study session|walk|workout)`, m => `set a ${m[3].toLowerCase().replace(/ session/, "")} timer for ${span(m[1], m[2])}`],
  [`(?:i(?:'m| am) (?:putting|popping|throwing)|i(?:'ve| have)? (?:just )?(?:put|popped|threw)) (?:the |a |an |some |my |our )?(${FOOD}) (?:in|on)(?: the (?:oven|stove|microwave|washer|dryer|air fryer|grill|pot))?(?: now)? for ${LONG}`, m => `set a ${m[1].toLowerCase()} timer for ${span(m[2], m[3])}`],
  ["how (?:much time|long) (?:is |do i have |have i got )?left", () => "how much time is left on the timer"],
  [`(?:start |do |make |give me )?(?:a )?count ?down (?:to|till|until|for) (?:my |our |the )?(.{2,40})`, m => { const day = new RegExp(`\\b(${MONTH} \\d{1,2})(?:st|nd|rd|th)?$`, "i").exec(m[1]); return /\d (?:second|minute|hour)|^\d+$|^(?:zero|launch|blast ?off|lift ?off)$/i.test(m[1]) ? null : `how long until ${day ? day[1] : /^(?:birthday|anniversary)$/i.test(m[1]) ? `my ${m[1]}` : m[1]}`; }],
  // "Start a letter to my landlord", "begin a poem about rain".
  ["(?:start|begin|help me start) (an? (?:\\w+ )?(?:letter|poem|story|essay|e-?mail|speech|song|report|article|blog post|toast|cover letter|script|paragraph|review|thank you note)\\b.*)", m => `write ${m[1]}`],
  ["(?:start|begin) (an? (?:presentation|slide ?show|spread ?sheet|budget|quiz|resume|cv|invoice|document)\\b .+)", m => `make ${m[1]}`],
  ["(?:make|create|build|start|begin) (?:me )?(?:an? |my |our )family tree with (my .+)", () => "make a family tree"],
  ["what was (\\d[\\d,.]* ?(?:percent|%|times|x|plus|minus|divided by|\\+|\\*|/|-) ?(?:of )?[$]?\\d.*)", m => `what is ${m[1]}`],
  ["what did (?:i|we) (?:ask|say to|tell) you last", () => "what was the last thing i asked you"],
  ["(?:set|make|add|create|give me) (?:an? |the |my )(?!(?:new|daily|weekly|monthly|quick|repeating|recurring|another|calendar) )(\\p{L}[\\p{L}' -]{2,30}?) reminder (?:(for|at|on) )?((?:(?:every|each|daily|tomorrow|tonight|(?:mon|tues|wednes|thurs|fri|satur|sun)days?|noon)\\b|\\d).*)", m => `remind me ${/^\d/.test(m[3]) ? "at " : ""}${m[3]} about ${/s$/.test(m[1]) ? "" : "the "}${m[1]}`],
  ["how (much|many) (.{2,30}?) (?:did|do) (?:i|we) (?:say|want|need|decide|plan)(?: (?:that )?(?:i|we) (?:need|needed|want|wanted))? to (?:get|buy|pick up)", m => `how ${m[1]} ${m[2]} do we need`],
  ["(?:what time|when) (?:is|'s) my alarm(?: (?:for|on))? (?:tomorrow|today|(?:mon|tues|wednes|thurs|fri|satur|sun)day)|when's my alarm(?: (?:for|on))? (?:tomorrow|today|(?:mon|tues|wednes|thurs|fri|satur|sun)day)", () => "what alarms do I have"],
  ["what did (i|we) need (?:from|at) the (?:store|shop|grocery store|supermarket)", m => `what do ${m[1]} still need from the store`],
  ["(?:start|begin|make|create) (?:me )?a (?:new )?(?:word )?document (?:called|named|titled) .{2,60}", () => "start a new document"],
  ["what (?:was|am) i (?:supposed|meant|going) to (?:do|be doing) (today|tomorrow|this week)", m => `what do I have ${m[1]}`],
  // She can't call. With a day or an hour it is something not to forget.
  ["(call|phone|ring) ((?!with\\b|for\\b|me\\b|him\\b|her\\b|them\\b|it\\b|that\\b|this\\b|us\\b|off\\b|in sick\\b)[\\p{L}][\\p{L}' .]{1,40}?)(?<! (?:about|for|on|by|until|from)) ((?:tomorrow|tonight|today|(?:on |this |next )?(?:mon|tues|wednes|thurs|fri|satur|sun)day)(?: (?:morning|afternoon|evening))?(?: at \\d{1,2}(?::\\d{2})?(?: ?[ap]\\.?m\\.?)?)?|at \\d{1,2}(?::\\d{2})?(?: ?[ap]\\.?m\\.?)?)", m => `remind me to call ${m[2]} ${m[3]}`],
  // Her log knows "I ran 3 miles today".
  [`(?:i|i've) (?:just )?(?:went|gone|got back|came back|been)(?: for| on| from)? (?:an?|my) (\\d{1,3}(?:\\.\\d)?|half|one|two|three|four|five|six)[- ](mile|k|km|kilometer|minute|hour) (run|jog|walk|hike|swim|bike ride|ride)(?: ${DAY})?`, m => `I ${RAN[m[3].toLowerCase()]} ${m[1]} ${/^k/i.test(m[2]) ? "km" : `${m[2].toLowerCase()}s`} ${m[4] ?? "today"}`],
  [`i just (ran|walked|jogged|hiked|swam|biked|cycled) (\\d{1,3}(?:\\.\\d)?) (miles?|km|k|kilometers?|minutes?)`, m => `I ${m[1]} ${m[2]} ${m[3]} today`],
  // "Alarm every weekday at 6:30": an order without its verb.
  ["(?:an? |my |new )?(alarm|reminder) ((?:every|each|on|daily|weekdays?|weekends?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)\\b.*\\d.*)", m => `set an ${m[1].toLowerCase()} ${m[2]}`.replace("an r", "a r")],
  // Lists and pages.
  [`(?:make|start|create|give me|write)(?: me)? (?:a |my )?(?:to[- ]?do|todo) list for (?:today|tomorrow|this week|the week|the day|this weekend|the weekend)`, () => "make a to-do list"],
  [`(?:make|create|design|do|print|i need|i want)(?: me| us)? (?:an? |some |the )?(?:(?:party|printable|nice|cute) )*invitations?(?: cards?)? (?:for|to) (.*\\b(?:party|birthday|shower)\\b.*)`, m => /\bwedding\b/i.test(m[1]) ? null : `make a flyer for ${m[1]}`],
  [`(?:make|create|design|do|print|i need|i want)(?: me| us)? (?:an? |some |the )?((?:(?:\\p{L}+(?:'s|s') )?birthday|baby shower|(?:halloween|christmas|pool|graduation|housewarming|retirement|holiday)(?: party)?|party))(?: party)? invitations?(?: cards?)?((?: (?:for|on|at|this|next) .{2,60})?)`, m => `make a flyer for ${/shower|party/i.test(m[1]) ? m[1] : `${m[1]} party`}${m[2].replace(/^ for (?=(?:(?:this|next) )?(?:\\w+day\\b|tomorrow))/i, " on ")}`],
  // "Note my locker code is at the front desk".
  ["(?:note|jot down|write down) ((?:my|our|the) .{2,60} (?:is|are|was|were|has|have) .{2,80})", m => `remember that ${m[1]}`],
  // "Make an invitation for Saturday at 2", and for a cookout.
  [`(?:make|create|design|print|i need|i want)(?: me| us)? (?:an? |some |the )?(?:(?:printable|nice|cute) )*invitations?(?: cards?)?( (?:for|on) (?:(?:this|next) )?(?:\\w+day|tomorrow)\\b.{0,30})?`, m => `make a flyer for a party${(m[1] ?? "").replace(/^ for /, " on ")}`],
  [`(?:make|create|design|print|i need|i want)(?: me| us)? (?:an? |some |the )?(?:(?:printable|nice|cute) )*invitations?(?: cards?)? (?:for|to) ((?:an? |our |my |the )?(?:bbq|barbecue|cookout|potluck|open house|game night|movie night|dinner|brunch|family reunion|reunion|picnic|housewarming|celebration)\\b.*)`, m => `make a flyer for ${m[1]}`],
  // PLAIN-WISH-2: what the third list of everyday sentences showed. Each of these pages was there, and her model answered instead.
  [`(?:let me |let's |(?:can|could) i )?play (?:the|my|your|a) (?:virtual |digital )?(piano|guitar|harp|xylophone|flute|cello)`, m => `open the ${m[1].toLowerCase()}`],
  [`(?:${GOING} |lead (?:me in )?|start |do |give me |(?:can|could) (?:you |we )?(?:do )?)?(?:an? |some )?(?:guided |short |quick |calming |sleep |deep )*(?:meditations?|meditate(?: with me)?|breathing(?: exercises?)?)(?: session)?((?: for ${LONG})?)`, m => `start a breathing exercise${m[1]}`],
  [`(?:${GOING} )?record (?:a|this|me singing a) (?:song|conversation|sound)`, () => "open the voice recorder"],
  ["what (?:was|am) i reading|(?:continue|keep on|go on) (?:reading )?(?:my book|with my book)|where was i in my book", () => "open my books"],
  ["(?:read|open)(?: me)? (?:the )?(?:first chapter|chapter (?:1|one)) of (.{3,60})", m => `read ${m[1]}`],
  ["(?:continue|keep working on|go back to|finish) my (?:document|word file|letter)", () => "open a Word file"],
  ["(?:export|back ?up|save a copy of) (?:all )?(?:of )?my (?:data|things|chats and notes)", () => "make a backup"],
  ["(?:download|get|install|use|switch to|i want) (?:a |the )?(?:better|bigger|smarter|different|new|another|larger) (?:brain|model|ai model)", () => "open models"],
  ["zoom (?:in )?(?:on|to|into) (?!(?:it|that|this|here|there|me|my|the (?:picture|photo|page|text|map|graph))\\b)(.{3,40})", m => isPlace(m[1]) ? `/world fly me to ${m[1]}` : ""],
  ["(?:simulate|show me|start|make) (?:a |some |the )?pendulums?", () => "show me the pendulum wave"],
  ["when (?:do i|am i|will i) (?:see|seeing|go to|going to|visit|visiting|have to (?:see|go to)) (?:the |my )(dentist|doctor|orthodontist|therapist|vet|barber|dermatologist|eye doctor|optometrist|hairdresser|chiropractor)(?: again| next)?", m => `when is my ${m[1].toLowerCase()} appointment`],
  // Not hers to do, and her model said it was done. The app knows how it is done by hand.
  [`(?:turn off|shut ?down|power off|restart|reboot) (?:my|the|this) (?:computer|pc|laptop)(?: (?:now|down))?`, m => `how do i ${/restart|reboot/i.test(m[0]) ? "restart" : "shut down"} my computer`],
  ["(?:i (?:want|need) to |i'd like to |let me )?report (?:an? |this )?(?:bug|problem|issue|error)(?: (?:in|with) (?:you|athena|this app|the app))?", () => "how do i report a bug"],
  ["(?:lock|password[- ]protect) (?:athena|yourself|the app|this app|my (?:chats|profile))(?: with (?:an? )?(?:pin|password))?", () => "how do i lock the app"],
  ["lock (?:my|the|this) (?:computer|pc|laptop|screen)(?: now)?", () => "how do i lock my computer"],
  ["(?:what(?:'s| is|s) new|what (?:has )?changed) in (?:this|the (?:new|latest|last)) (?:version|update)(?: of athena)?", () => "open updates"],
  ["(?:empty|clear)(?: out)? (?:my |the )?(?:trash(?: ?can)?|recycle ?bin)", () => "how do i empty the recycle bin"],
  ["(?:connect|get me on|join)(?: me)? (?:to )?(?:the |my )?(?:wi-?fi|internet)", () => "how do i connect to wifi"],
  ["(?:connect|set ?up|install|add) (?:my |the |an? )?(?:new )?printer", () => "how do i connect my printer"],
  ["clear (?:my |the )?(?:cookies|cache|(?:browser|browsing|internet|web|google|chrome|edge) (?:history|cache|data))", () => "how do i clear my browser history"],
  ["(?:what(?:'s| is) )?((?:\\d+ )?\\d+\\/\\d+|half an?|an?|\\d+(?:\\.\\d+)?) (cups?|teaspoons?|tablespoons?|tsp|tbsp|pounds?|ounces?|oz) (?:doubled|times (?:2|two))", m => `double ${m[1]} ${m[2]}`],
  ["(?:make|turn) (?:the |your )?(text|font|words|letters|writing) (bigger|larger|smaller)(?: (?:on|in) here| on (?:the|this|my) (?:screen|page|app|phone|computer))", m => `make the text ${m[2].toLowerCase()}`],
  ["your voice is (?:way |much |a bit |a little )?too (loud|quiet|fast|slow)", m => `you're too ${m[1].toLowerCase()}`],
  ["(?:use|switch to|change to|talk (?:in|with)|speak (?:in|with)|give yourself|change your voice to|i want) (?:an? )?(male|female|man|woman|guy|girl|lady)(?:'?s)?(?: voice)?|(?:make your voice|sound like) (?:an? )?(male|female|man|woman|guy|girl|lady)", m => /voice|sound/i.test(m[0]) ? `use a ${/^(?:male|man|guy)$/i.test(m[1] ?? m[2]) ? "male" : "female"} voice` : ""],
  ["how (?:do|can) i (?:delete|erase|wipe|clear|remove) (?:all (?:of )?)?(?:my data|my information|everything(?: (?:about me|you (?:know|have)(?: about me)?))?)", () => "delete all my data"],
  ["(?:make|draw|create|give|build)(?: me)? (?:an? |the )?(?:pie |bar |line )?(?:chart|graph) of (?:my|our) (spending|expenses|weight|sleep|water|steps|exercise|workouts|blood pressure|blood sugar)", m => `show my ${m[1].toLowerCase()} chart`],
  ["(?:take|snap|shoot)(?: me)? (?:an? )?(?:picture|photo|pic|selfie|video)(?: (?:of me|of myself|of us|with (?:the|my) (?:camera|webcam)))?|(?:record|film) (?:an? |me a )?video(?: of (?:me|myself|us))?", () => "open the camera"],
  ["(?:record|capture|film) (?:my |the |this )?screen", () => "how do i record my screen"], ["(?:turn|switch) on (?:my |the )?bluetooth|(?:connect|pair) (?:my |the )?(?:headphones|earbuds|airpods|speaker|bluetooth(?: (?:headphones|speaker|device))?)", () => "how do i turn on bluetooth"],
  // PLAIN-WISH-3: from a fourth list, in the words of people in a hurry.
  ["(?:i(?:'ve| have)? )?(?:need|have|want|got|gotta|must|should)(?: to)? (?:be|get|wake)(?: me)? up(?: early)?(?: tomorrow)?(?: (?:by|at|around|before))? (\\d{1,2}(?::\\d{2})?(?: ?[ap]\\.?m\\.?)?)((?: (?:tomorrow|tomorrow morning|in the morning|on \\w+day|this \\w+day))?)", m => `wake me up at ${m[1]}${m[2]}`],
  [`(?:${GOING} |lead (?:me in )?|start |do |give me )?(?:a |an )?${LONG} (?:(?:guided|calming|sleep|deep) )*(?:meditation|breathing|breathing exercise)(?: session)?`, m => `start a breathing exercise for ${span(m[1], m[2])}`],
  ["(?:take|grab|get|make)(?: me)? (?:a )?(?:screen ?shot|screen ?grab|picture of my screen)(?: of (?:my |the |this )?(?:screen|window|page|desktop))?", () => "how do i take a screenshot"],
  ["what(?:'s| does| is) (?:an? |the )?(.{2,30}?) molecule look like", m => `show me a ${m[1]} molecule`],
  ["(?:help|teach) my (?:kid|kids|son|daughter|child|children|grandson|granddaughter|boy|girl)(?: (?:with|learn|learn about|understand|do|about))? (?:(?:his|her|their|the) )?((?:adding |multiplying |simplifying )?fractions|multiplication|(?:his |her |the )?times tables?|long division|division|addition|subtraction|decimals|percentages|algebra|geometry|telling time|fractions and decimals)", m => `teach me ${m[1].toLowerCase()}`],
  ["(?:i (?:want|need|have) to |let me |help me )?(?:practice|rehearse) (?:(?:my|a|the|giving a|giving my) )?(?:\\w+ )?(?:speech|presentation|toast|eulogy)", () => "open the teleprompter"],
  ["(?:blur|pixelate|hide|cover)(?: out)? (?:an? |the |my )?(?:someone|somebody|person|stranger|kid|child|baby|son|daughter|friend|wife|husband)'?s faces?", () => "blur faces in a photo"],
  ["(?:read|tell me|copy) what(?:'s| is| it says)? (?:written )?(?:on|in) (?:this|a|my|the) (?:photo|picture|image|screenshot|receipt)|what does (?:this|my|the) (?:photo|picture|image|screenshot|receipt) say", () => "get the text from a photo"],
  ["(?:turn|convert|change|make) (?:an? |my )?(?:mp4|mov|video)(?: file| clip)? (?:in)?to (?:an? )?(?:mp3|audio|audio file|sound file)|(?:mp4|video) to mp3", () => "turn a video into an mp3"],
  ["(?:when(?:'s| is)|what time(?:'s| is)|what(?:'s| is)) the next (nfl|nba|mlb|nhl|football|basketball|baseball|hockey|soccer) (?:game|match)", m => `${m[1]} games`],
  ["i(?:'d like| want| would like)? ?(?:to |wanna )(?:hear|listen to) (?:some |a little )?music", () => "play some music"],
  ["i (?:want|need|'d like|would like|wanna)(?: to)? learn (?:some |how to speak |to speak )?(spanish|french|german|italian|portuguese|japanese|chinese|korean|russian|arabic|hindi|dutch|greek|latin|python|coding|programming|algebra|geometry|calculus|chemistry|physics|biology|astronomy|economics|photography|history)", m => `teach me ${m[1].toLowerCase()}`],
  ["i(?:'ve| have)?(?: got)? (?:an? |some |this )?(?:pdf|form|pdf form|contract|document)s? (?:that (?:i need|needs) )?(?:to|to be|i (?:need|have) to) (sign|signed|fill(?:ed)? (?:out|in))", m => /^sign/i.test(m[1]) ? "sign a pdf" : "fill out a pdf"],
].map(([words, plain]) => [new RegExp(`^(?:${words})$`, "iu"), plain]);

/** @returns the sentence one of her tools knows, or "" */
export function plainWish(content) {
  const raw = squeeze(content); if (!raw || raw.length > 140 || /\?\s*$/.test(raw) && !/^(?:how|can|could|will|would|when|what|did|do|which)\b/i.test(raw)) return "";
  const text = raw.replace(LEAD, "").replace(TAIL, ""); for (const [form, plain] of WISHES) { const hit = form.exec(text), wish = hit && plain(hit); if (wish) return wish; }
  return "";
}
