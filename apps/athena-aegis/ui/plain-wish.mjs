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
const squeeze = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:hey|hi|ok|okay|oh|so|and|well|um+|uh+|alright|all right|please|athena)[,.! ]+)*/i, TAIL = /(?:,? (?:please|thanks|thank you|athena|for me))*[.!?\s]*$/i;
const COUNT = "(?:\\d{1,3}|an?|one|two|three|four|five|ten|fifteen|twenty|twenty[- ]five|thirty|forty|forty[- ]five|sixty|ninety|half an)", LONG = `(${COUNT}(?: and a half)?)[- ](minutes?|mins?|hours?|hrs?)`;
const GOING = "(?:i(?:'m| am) (?:going to|gonna|about to)|i(?:'ll| will)|i (?:need|want|have|would like) to|i'd like to|let me|let's|time to|help me(?: to)?|it's time to)";
const span = (many, unit) => `${many.toLowerCase()} ${/^h/i.test(unit) ? "hour" : "minute"}${/^(?:an?|one|1|half an)$/i.test(many) ? "" : "s"}`;
const FOOD = "(?:pizza|pizzas|lasagna|casserole|chicken|turkey|ham|roast|meatloaf|potatoes|fries|rice|pasta|noodles|eggs|bread|rolls|biscuits|muffins|cookies|brownies|cake|cupcakes|pie|bacon|salmon|fish|ribs|veggies|vegetables|laundry|wash|clothes|load of laundry|dryer|soup|beans|chili|quiche|nuggets|tea|coffee|dough|steaks?|burgers?)";
const MONTH = "(?:january|february|march|april|may|june|july|august|september|october|november|december)";
const RAN = { run: "ran", jog: "ran", walk: "walked", hike: "hiked", swim: "swam", "bike ride": "biked", ride: "biked" }, DAY = "(today|yesterday|this morning|this afternoon|this evening|tonight|last night)";
const WISHES = [
  // A stretch of time, named by what it is for.
  [`${GOING} (focus|study|work|nap|rest|read|practice|stretch|clean)(?: on [\\w ]{2,30})? for ${LONG}`, m => `set a ${m[1].toLowerCase()} timer for ${span(m[2], m[3])}`],
  [`(?:${GOING} (?:take|have|do)|i(?:'m| am) (?:taking|having)|set (?:a )?timer for|time) (?:an? )?(?:quick |short )?${LONG}(?: long)? (nap|break|rest|focus session|study session|walk|workout)`, m => `set a ${m[3].toLowerCase().replace(/ session/, "")} timer for ${span(m[1], m[2])}`],
  [`(?:i(?:'m| am) (?:putting|popping|throwing)|i(?:'ve| have)? (?:just )?(?:put|popped|threw)) (?:the |a |an |some |my |our )?(${FOOD}) (?:in|on)(?: the (?:oven|stove|microwave|washer|dryer|air fryer|grill|pot))?(?: now)? for ${LONG}`, m => `set a ${m[1].toLowerCase()} timer for ${span(m[2], m[3])}`],
  ["how (?:much time|long) (?:is |do i have |have i got )?left", () => "how much time is left on the timer"],
  [`(?:start |do |make |give me )?(?:a )?count ?down (?:to|till|until|for) (?:my |our |the )?(.{2,40})`, m => { const day = new RegExp(`\\b(${MONTH} \\d{1,2})(?:st|nd|rd|th)?$`, "i").exec(m[1]); return /\d (?:second|minute|hour)|^\d+$|^(?:zero|launch|blast ?off|lift ?off)$/i.test(m[1]) ? null : `how long until ${day ? day[1] : /^(?:birthday|anniversary)$/i.test(m[1]) ? `my ${m[1]}` : m[1]}`; }],
  // Her log knows "I ran 3 miles today".
  [`(?:i|i've) (?:just )?(?:went|gone|got back|came back|been)(?: for| on| from)? (?:an?|my) (\\d{1,3}(?:\\.\\d)?|half|one|two|three|four|five|six)[- ](mile|k|km|kilometer|minute|hour) (run|jog|walk|hike|swim|bike ride|ride)(?: ${DAY})?`, m => `I ${RAN[m[3].toLowerCase()]} ${m[1]} ${/^k/i.test(m[2]) ? "km" : `${m[2].toLowerCase()}s`} ${m[4] ?? "today"}`],
  [`i just (ran|walked|jogged|hiked|swam|biked|cycled) (\\d{1,3}(?:\\.\\d)?) (miles?|km|k|kilometers?|minutes?)`, m => `I ${m[1]} ${m[2]} ${m[3]} today`],
  // Lists and pages.
  [`(?:make|start|create|give me|write)(?: me)? (?:a |my )?(?:to[- ]?do|todo) list for (?:today|tomorrow|this week|the week|the day|this weekend|the weekend)`, () => "make a to-do list"],
  [`(?:make|create|design|do|print|i need|i want)(?: me| us)? (?:an? |some |the )?(?:(?:party|printable|nice|cute) )*invitations?(?: cards?)? (?:for|to) (.*\\b(?:party|birthday|shower)\\b.*)`, m => /\bwedding\b/i.test(m[1]) ? null : `make a flyer for ${m[1]}`],
  [`(?:make|create|design|do|print|i need|i want)(?: me| us)? (?:an? |some |the )?((?:(?:\\p{L}+(?:'s|s') )?birthday|baby shower|(?:halloween|christmas|pool|graduation|housewarming|retirement|holiday)(?: party)?|party))(?: party)? invitations?(?: cards?)?((?: (?:for|on|at|this|next) .{2,60})?)`, m => `make a flyer for ${/shower|party/i.test(m[1]) ? m[1] : `${m[1]} party`}${m[2].replace(/^ for (?=(?:(?:this|next) )?(?:\\w+day\\b|tomorrow))/i, " on ")}`],
].map(([words, plain]) => [new RegExp(`^(?:${words})$`, "iu"), plain]);

/** @returns the sentence one of her tools knows, or "" */
export function plainWish(content) {
  const raw = squeeze(content); if (!raw || raw.length > 140 || /\?\s*$/.test(raw) && !/^(?:how|can|could|will|would)\b/i.test(raw)) return "";
  const text = raw.replace(LEAD, "").replace(TAIL, ""); for (const [form, plain] of WISHES) { const hit = form.exec(text), wish = hit && plain(hit); if (wish) return wish; }
  return "";
}
