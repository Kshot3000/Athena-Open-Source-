/**
 * TRIP-SUMS-1: "driving 300 miles, when should we leave to be there by 2" got
 * three and a half hours of driving and a start at 6. "Gas is 3.29 and the car
 * does 28 mpg, how much is that" forgot the 300 miles said just before. A
 * cancelled flight got rights that no American rule gives, and "can I bring a pie
 * on the plane" asked for a web search. These are worked out or looked up here.
 *
 * Sources, read 2026-12-23: transportation.gov on refunds and on the airlines'
 * own promises, and TSA's "What can I bring?" list.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/\s+/g, " ").trim().replace(/[?!. ]+$/, "");
const clock = minutes => { const m = (Math.round(minutes) % 1440 + 1440) % 1440, h = Math.floor(m / 60); return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const span = minutes => { const m = Math.round(minutes / 5) * 5, h = Math.floor(m / 60); return [h && `${h} hour${h > 1 ? "s" : ""}`, m % 60 && `${m % 60} minutes`].filter(Boolean).join(" ") || "a few minutes"; };
const WAY = /\b(\d{1,4}(?:\.\d)?) ?(miles?|mi|km|kms|kilomet(?:er|re)s?)\b(?! (?:an|per|a) (?:hour|gallon)| ?per ?gallon)/, DRIVES = /\b(?:driv\w*|drove|road ?trip|car|truck|van|trip|highway|leave|leaving|set off|head(?:ing)? out|get there|be there|arrive)\b/;
const way = said => { const m = WAY.exec(said); return m && Number(m[1]) ? { n: Number(m[1]), unit: /^k/.test(m[2]) ? "km" : Number(m[1]) === 1 ? "mile" : "miles" } : null; };

// MAP-TALK-1: everyday paces in miles an hour, a slow one and a quick one.
const PACES = [["walk", "walking", 2.8, 3.4], ["run|jog", "running", 5, 7.5], ["bike|cycle|ride (?:a|my) bike", "cycling", 9, 13]];
/** "How long does it take to walk 3 miles", or null. */
export function paceTime(text) {
  const hit = /^(?:(?:hey|ok|so|and|athena)[, ]+)*how (?:long|much time|many minutes)(?: (?:does|would|will|should|might|do) (?:it|i) (?:usually )?(?:take|need))?(?: me| us| you| someone| a person)?(?: to| for)? (walk|run|jog|bike|cycle|ride (?:a|my) bike) (?:about )?(an?|half a|\d{1,3}(?:\.\d{1,2})?) ?(miles?|mi|kms?|k|kilomet(?:er|re)s?)$/.exec(plain(text)); if (!hit) return null;
  const n = /^an?$/.test(hit[2]) ? 1 : hit[2] === "half a" ? .5 : Number(hit[2]), metric = /^k/.test(hit[3]), [, name, slow, quick] = PACES.find(([words]) => new RegExp(`^(?:${words})$`).test(hit[1])); if (!(n > 0) || n > 200) return null;
  const minutes = pace => Math.max(1, (metric ? n / 1.609344 : n) / pace * 60), round = m => m < 20 ? Math.round(m) : Math.round(m / 5) * 5, [low, high] = [round(minutes(quick)), round(minutes(slow))];
  const time = high < 60 ? low === high ? `${low} minutes` : `${low} to ${high} minutes` : `${low < 60 ? `${low} minutes` : span(low)} to ${span(high)}`;
  return `${hit[2] === "half a" ? "Half a" : n} ${metric ? "km" : n <= 1 ? "mile" : "miles"} ${n <= 1 ? "is" : "are"} about **${time}** of ${name} at an everyday pace. Hills and stops add to it.`;
}

/** "Driving 300 miles, when should we leave to be there by 2". */
export function driveTime(text) {
  const said = plain(text), far = way(said); if (!far || said.length > 200 || !DRIVES.test(said) || /\b(?:run|walk|bike|cycl\w*|fly|flight|plane|train|bus|mpg|gallon|gas|fuel|calories|tesla|charge|ev|range|light ?years?)\b/.test(said)) return null;
  const asks = /\b(?:when (?:should|do|would|must|to|shall)|what time (?:should|do|would|must|to|shall)|how (?:long|many hours)|how much time)\b/.test(said); if (!asks) return null;
  const metric = far.unit === "km", fast = /\b(?:at|doing|going|averag\w*) (?:about )?(\d{2,3}) ?(?:mph|miles (?:an|per|a) hour|kmh|km\/h|kph)?\b(?=.{0,20}(?:mph|hour|kmh|km\/h|kph|$))/.exec(said), own = fast && (/mph|hour|kmh|km\/h|kph/.test(said) || !/\b(?:leav\w*|left|set off|there|arrive|home) at/.test(said) && new RegExp(`at (?:about )?${fast[1]}$`).test(said) && Number(fast[1]) >= 20 && Number(fast[1]) <= 90) ? Number(fast[1]) : 0;
  // Towns, ramps and traffic take their share: the short way is slower than the long one.
  const pace = own || (metric ? far.n > 160 ? 97 : far.n > 50 ? 72 : 48 : far.n > 100 ? 60 : far.n > 30 ? 45 : 30), minutes = far.n / pace * 60; if (minutes > 60 * 30) return null;
  const stops = Math.floor((minutes - 1) / 150) * 15, name = `${far.n.toLocaleString("en-US")} ${far.unit}`;
  const lead = `${name} ${far.n === 1 ? "is" : "are"} about **${span(minutes)}** of driving${own ? ` at ${own} ${metric ? "km/h" : "mph"}` : `, counting ${pace} ${metric ? "km/h" : "mph"} on average`}${stops ? `, ${span(minutes + stops)} with ${stops > 15 ? `${stops / 15} short stops` : "one short stop"}` : ""}.`;
  const m = /\b(?:by|at|for|before|around) (\d{1,2})(?::(\d{2}))? ?(am|pm|a\.m|p\.m|oclock|noon)?\b(?! ?(?:mph|miles|km|kmh|hours?|people|kids))/.exec(said.replace(WAY, " ")) ?? (/\bby (?:noon|lunch(?:time)?)\b/.test(said) ? [0, "12", "00", "pm"] : /\bby dinner(?:time)?\b/.test(said) ? [0, "6", "00", "pm"] : null);
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return /\b(?:when|what time)\b/.test(said) ? null : `${lead} Traffic, snow and mountains add to it.`;
  const h = Number(m[1]), eat = (h % 12 + (/^p/.test(m[3] ?? "") || !/^a/.test(m[3] ?? "") && (h < 7 || h === 12) ? 12 : 0)) * 60 + Number(m[2] ?? 0), leave = Math.floor((eat - minutes - stops) / 15) * 15;
  if (leave < 0) return `${lead} To be there by ${clock(eat)} you would leave the evening before, at **${clock(leave)}**.`;
  return `Leave at **${clock(leave)}** to be there by ${clock(eat)}. ${lead}\n\nHoliday traffic or snow? Go half an hour to an hour earlier, and look at a map app before you start.`;
}

/** "Gas is 3.29 and the car does 28 mpg, how much is that", with the miles from this message or an earlier one. */
export function gasCost(text, earlier = []) {
  let said = plain(text).replace(/\$/g, "");
  // "And at 3.20 a gallon", after the miles and the mpg were said.
  const then = /^(?:(?:and|ok|okay|so|what|if|gas|is|its|it|costs?|does|do|will|would|at|about|how much|that|with|for) )*(\d\.\d{1,3})(?: dollars)?(?: (?:a|per) gallon| (?:for )?gas)?(?: (?:how much|what) (?:is|does|would|will) (?:that|it)(?: cost| be| come to)?)?$/.exec(said), with_ = then && earlier.map(plain).findLast(words => way(words) && /\b\d{1,3}(?:\.\d)? ?(?:mpg|miles (?:to the|a|per) gallon)\b/.test(words));
  if (with_ && (/\bgallon|gas\b/.test(said) || earlier.length && plain(earlier.at(-1)) === with_)) said = `how much is ${with_.replace(/^how much /, "")} with gas at ${then[1]} a gallon`;
  const mpg = /\b(\d{1,3}(?:\.\d)?) ?(?:mpg|miles (?:to the|a|per) gallon)\b/.exec(said); if (!mpg || said.length > 220 || !Number(mpg[1])) return null;
  const rest = said.replace(mpg[0], " "), m = /\b(?:gas(?:oline)?|fuel|gallon|its|is|at|costs?|price)\b[^.\d]{0,24}(\d(?:\.\d{1,3})?)\b(?! ?(?:miles|people|kids|days|hours|am|pm))|\b(\d\.\d{2,3}) ?(?:a|per|\/) ?gal(?:lon)?\b/.exec(rest), price = m ? Number(m[1] ?? m[2]) : 0;
  const here = way(rest), far = here ?? earlier.map(words => way(plain(words))).findLast(Boolean); if (!far || !/\b(?:how much|what|cost|total|need|spend|gallons?)\b/.test(said) || far.unit === "km" || price > 9) return null;
  const back = /\b(?:round ?trip|there and back|both ways|and back)\b/.test([said, ...(here ? [] : earlier.map(plain))].join(" ")), miles = far.n * (back ? 2 : 1), gallons = miles / Number(mpg[1]), money = value => `$${(Math.round(value * 100) / 100).toFixed(2)}`;
  const lead = `${miles.toLocaleString("en-US")} miles${back ? " there and back" : ""} at ${mpg[1]} mpg takes about ${gallons.toFixed(1)} gallons.`;
  return price ? `${lead} At ${money(price)} a gallon that is **${money(gallons * price)}**${back ? "" : `, or ${money(gallons * price * 2)} there and back`}.` : lead;
}

/** "How much gas can I get for 30 dollars at 3.29", and "how far can I drive on 10 gallons at 28 mpg". */
export function gasFor(text) {
  const said = plain(text); if (said.length > 140 || !/\b(?:gas(?:oline)?|fuel|gallons?|mpg)\b/.test(said) || !/\b(?:how|what|whats|worth)\b/.test(said)) return null;
  const mpg = /\b(\d{1,3}(?:\.\d)?) ?(?:mpg|miles (?:to the|a|per) gallon)\b/.exec(said), rest = mpg ? said.replace(mpg[0], " ") : said, figures = rest.match(/\d+(?:\.\d+)?/g) ?? [], figure = value => value.toLocaleString("en-US", { maximumFractionDigits: 1 });
  const spent = /\$ ?(\d{1,3}(?:\.\d\d)?)(?! ?(?:a|per) gallon)(?![.\d])|\b(\d{1,3}(?:\.\d\d)?) (?:dollars|bucks)\b(?! (?:a|per) gallon)/.exec(rest), left = spent ? rest.replace(spent[0], " ") : "", price = /\b(\d\.\d{1,3})\b/.exec(left);
  if (spent && price && figures.length === 2) {
    const money = Number(spent[1] ?? spent[2]), each = Number(price[1]); if (!money || !each) return null; const gallons = money / each;
    return `$${money % 1 ? money.toFixed(2) : money} at $${each.toFixed((price[1].split(".")[1]).length > 2 ? 3 : 2)} a gallon buys about **${figure(gallons)} gallons**${mpg ? `. At ${mpg[1]} mpg that is about ${Math.round(gallons * Number(mpg[1]))} miles` : ""}.`;
  }
  const tank = /\b(\d{1,2}(?:\.\d)?) ?(?:gallons?|gal)\b/.exec(rest); if (!mpg || !tank || figures.length !== 1 || !/\bhow (?:far|many miles)\b/.test(said)) return null;
  return `${tank[1]} gallons at ${mpg[1]} mpg take you about **${figure(Number(tank[1]) * Number(mpg[1]))} miles**. Fill up well before that.`;
}

const FLIGHT = /\b(?:flights?|airlines?|plane)\b/, OFF = /\b(?:cancel\w*|delay\w*|bumped|overbooked|missed (?:my|our|the) connection)\b/, RIGHTS = /\b(?:rights?|refunds?|money back|compensat\w*|owe[ds]?|owed|entitled|what (?:do|can|should) (?:i|we)|hotels?|meals?|vouchers?|now what|what now|help)\b/;
// STUCK-1: only told, it is a call for help all the same: "my flight got cancelled", "im stuck in chicago, they canceled our flight".
const TOLD = /^(?:(?:so|ugh|omg|great|well|oh no|and|now|hey|athena) )*(?:(?:im|i am|were|we are) (?:stuck|stranded) (?:in|at) [\w ]{2,24} )?(?:because |and |since )?(?:(?:they|the airline|\w+ airlines|delta|united|american|southwest|jetblue|spirit|frontier) (?:just )?(?:cancell?ed|delayed) (?:my|our) (?:\w+ )?(?:flight|plane)|(?:my|our) (?:\w+ )?(?:flight|plane)(?: \w+ [\w ]{2,16})? (?:just )?(?:got|was|is|has been|got just|was just|has just been) (?:just )?(?:cancell?ed|delayed))(?: (?:again|today|tonight|(?:by )?(?:\d+|a few|two|three|four|five|six|several) hours?|and (?:im|i am|were|we are) (?:stuck|stranded)(?: (?:in|at|here)[\w ]{0,24})?))*$/;
const LONG_PAST = /\b(?:ago|last (?:week|month|year|summer|winter|spring|fall|christmas|time)|yesterday|when i was|once)\b/;
/** The flight that left without them, or the next one after a late one. nerdwallet.com and islands.com on missed flights and connections, transportation.gov on refunds, read 2027-01-01. */
export function missedFlight(text) {
  const said = plain(text); if (said.length > 140 || LONG_PAST.test(said) || /\b(?:almost|nearly|dont want to|what if|if (?:i|we)|afraid|scared|worried|dream\w*|write|letter|email|going to miss|gonna miss|might miss|could miss)\b/.test(said)) return null;
  const hit = /\b(?:i|we|ive|weve|i just|we just) (?:just )?(?:have |had )?missed (?:my|our|the) (?:connecting |morning |next |last )?(flight|plane|connection)\b/.exec(said); if (!hit) return null;
  const between = hit[1] === "connection" || /\bconnecting\b/.test(said);
  return `Talk to the airline right now, and do both at once: stand in line at ${between ? "its desk" : "its counter"}, and call or open its app meanwhile. Whoever gets through first wins.\n\n${between
    ? "- **Both flights on one ticket, and the first one was late:** they have to get you there. They put you on the next flight with a free seat, usually without a charge. Often it's already in the app.\n- **Two separate tickets:** the second airline owes you nothing, so be kind and ask for the cheapest way onto the next one.\n- **Nothing more today, and it was their fault?** Ask for a hotel and meals. Most large airlines give them then, but not for weather."
    : "- **Say it like this:** \"I missed my flight. Can you put me on standby for the next one?\" Many help when you show up within about two hours, and some charge a fee or the difference in price.\n- **Ask whether your flight home is still there.** An empty seat on the way out can cancel the rest of the ticket.\n- **Money back** is unlikely when the plane left on time without you."}\n- **A checked bag** may travel ahead of you. Ask where it is before you leave the desk.\n\nWhere are you now, still at the airport?`;
}
/** What someone is owed when a flight falls out, in plain words. */
export function flightRights(text) {
  const said = plain(text); if (said.length > 260 || !FLIGHT.test(said) || !OFF.test(said) || !RIGHTS.test(said) && !(TOLD.test(said) && !LONG_PAST.test(said)) || /\b(?:how (?:do|can|to) (?:i )?cancel|want to cancel|cancel (?:my|our|the|a) (?:flight|ticket)|insurance|write|letter|email|is my flight|is (?:my|the) .{0,20}(?:delayed|cancelled|on time)|remind)\b/.test(said)) return null;
  const europe = /\b(?:europe\w*|eu|uk|london|paris|germany|frankfurt|munich|berlin|spain|madrid|barcelona|italy|rome|milan|amsterdam|dublin|lisbon|athens|vienna|zurich|ryanair|easyjet|lufthansa|british airways|klm|air france)\b/.test(said), late = /\bdelay/.test(said) && !/\bcancel/.test(said);
  return `${late ? "First ask the airline, in its app or by phone, for the next flight with a free seat. The line at the desk is the slowest way." : "First get the next seat: use the airline's app or phone line while you stand in the queue. They rebook you without an extra charge."}\n\nWhat you are owed in the US:\n- **Your money back**, if ${late ? "you arrive 3 hours or more late (6 on an international flight)" : "the flight is cancelled"} and you decide not to travel. That holds for every reason, weather too, and for tickets sold as non-refundable. It goes back to your card within 7 business days. A voucher counts only if you choose it.\n- **Meals and a hotel** are no legal right. Most large airlines promise them when it is their own fault, such as a crew or a broken plane, and not for weather. Ask at the desk, and keep the receipts.\n- **Cash for the lost time**: no US rule asks for that.\n\n${europe ? "**From Europe, or to Europe with a European airline**, it is more: meals and a hotel for every reason, and 250 to 600 euros if it was the airline's fault and you heard of it less than 14 days before." : "Flying from Europe is different: there you can also get 250 to 600 euros."}\n\nIf you take the new flight, you keep the ticket and not the refund. Shall I write the message to the airline for you?`;
}

const LIQUID = "In your carry-on only in a container of 3.4 oz (100 ml) or less, inside your quart bag. More of it goes in the checked bag, well wrapped.";
const BRING = [
  [/\b(?:pies?|cakes?|cookies|brownies|cupcakes|bread|rolls|fudge|candy|candies|candy canes|chocolates?|chocolate bars?|gingerbread|fruit ?cake|casseroles?|stuffing|mac and cheese|sandwich\w*|chips|crackers|nuts|snacks|pizza|donuts|muffins|cereal|granola bars?)\b/, "Yes", "Carry-on or checked. An officer may ask to look at it, so keep it easy to take out."],
  [/\b(?:gravy|cranberry(?: sauce)?|soup|jam|jelly|jellies|preserves|maple syrup|syrup|honey|salsa|dips?|hummus|peanut butter|yogurt|salad dressing|sauce|egg ?nog|cream cheese|brie|whipped cream|pudding|jello|olive oil)\b/, "Only a little", LIQUID],
  [/\b(?:turkey|ham|meat|steaks?|chicken|seafood|fish|lobster|sausages?|bacon|roast)\b/, "Yes", "Cooked, raw or frozen, as long as no liquid runs out of it. Ice packs must be frozen solid when you go through the check."],
  [/\b(?:wine|champagne|beer|liquor|vodka|whiskey|bourbon|alcohol|spirits)\b/, "Checked bag", "Bottles go in the checked bag, padded and still sealed. A carry-on holds only bottles of 3.4 oz (100 ml), and a bottle bought after the security check. Nothing above 70% alcohol flies at all."],
  [/\b(?:wrapped (?:gifts?|presents?)|gifts?|presents?|christmas presents?)\b/, "Yes, but wrap them later", "Presents may come along, but an officer who can't see what is inside has to open them. Gift bags, or wrapping them when you arrive, saves the paper."],
  [/\bsnow ?globes?\b/, "Checked bag", "Only a small one, about the size of a tennis ball, fits the quart bag for liquids. A larger one goes in the checked bag, padded."],
  [/\bchristmas crackers|\benglish crackers\b/, "No", "The kind that pops is not allowed in either bag."], [/\b(?:fireworks|sparklers|firecrackers)\b/, "No", "Not in either bag."],
  [/\bchristmas (?:tree )?lights?|\bstring lights\b/, "Yes", "Carry-on or checked."],
  [/\b(?:power ?banks?|portable chargers?|battery packs?|spare batter(?:y|ies)|lithium batter(?:y|ies))\b/, "Carry-on only", "Spare lithium batteries and power banks may not go in a checked bag."],
  [/\b(?:vapes?|e ?-?cig\w*|juul)\b/, "Carry-on only", "Never in the checked bag, and it stays off during the flight."],
  [/\b(?:knife|knives|pocket ?knife|swiss army knife|box cutter|leatherman|multi ?tool)\b/, "Checked bag only", "Wrap the blade so that nobody gets hurt."],
  [/\bscissors\b/, "Yes, if small", "Blades shorter than 4 inches (10 cm) from the screw may come in the carry-on. Longer ones go in the checked bag."],
  [/\b(?:disposable razors?|razors?|shaver)\b/, "Yes", "Disposable and cartridge razors, and electric ones, may go in the carry-on. Loose blades and safety razor blades go in the checked bag."],
  [/\b(?:nail clippers|knitting needles|corkscrew)\b/, "Yes", "Carry-on or checked. A corkscrew with a little blade goes in the checked bag."],
  [/\b(?:breast ?milk|baby formula|formula|baby food)\b/, "Yes, more than 3.4 oz too", "Tell the officer at the start of the check. It need not fit in the quart bag."],
  [/\b(?:insulin|liquid medic\w+|cough syrup|medicine|medication|meds|pills|prescriptions?|inhaler|epi ?pen)\b/, "Yes", "Pills in any amount. Liquid medicine may be more than 3.4 oz; tell the officer about it. Keep it in the carry-on, not in a bag that can get lost."],
  [/\b(?:guns?|pistol|rifle|firearms?|ammo|ammunition)\b/, "Checked bag only", "Unloaded, in a locked hard case, and declared at the airline's counter. Never bring it to the security check."], [/\b(?:pepper spray|mace)\b/, "Checked bag only", "One container of 4 oz (118 ml) at most, with a safety lock. Some airlines allow none."],
  [/\b(?:perfume|cologne|shampoo|lotion|toothpaste|sunscreen|hair ?gel|contact solution|liquids?|deodorant|makeup)\b/, "Yes, in small sizes", LIQUID.replace(" More of it", " Everything together fits in one quart bag for each person. More of it")],
  [/\b(?:lighters?)\b/, "Yes, one", "One ordinary lighter on you or in the carry-on. Not in the checked bag while it has fuel."], [/\bempty (?:water )?bottle|\bwater bottle\b/, "Yes, if it is empty", "Fill it after the security check."], [/\bcandles?\b/, "Yes", "Solid ones in either bag. Gel candles go in the checked bag."],
  [/\b(?:hair ?dryer|curling iron|laptop|ipad|tablet|cpap)\b/, "Yes", "It may have to come out of the bag for the check. A cordless curling iron with gas or a battery goes in the carry-on only."],
];
const PLANE = /\b(?:(?:on|onto|in) (?:a|the|my|our) (?:plane|flight|airplane|aircraft)|through (?:airport )?(?:security|tsa)|(?:in|with) (?:my |a |our |the )?(?:carry ?-?on|hand luggage|checked (?:bag|luggage)|suitcase)|tsa|fly(?:ing)? with|at the airport)\b/;
/** "Can i bring a pie on the plane". */
export function planeItem(text) {
  const said = plain(text); if (said.length > 140 || !PLANE.test(said) || !/\b(?:can|could|may|allowed|ok|okay|bring|take|pack|carry|does tsa|will tsa|legal|need to)\b/.test(said) || /\b(?:charger port|wifi|dog|cat|pet|kids?|baby(?! (?:food|formula))|seat|eat|sleep|movie|watch|how (?:do|long|much|many|early))\b/.test(said)) return null;
  const hits = BRING.filter(([words]) => words.test(said)).slice(0, 3); if (!hits.length) return null;
  const answers = hits.map(([words, short, long]) => { const name = words.exec(said)[0]; return hits.length === 1 ? `**${short}.** ${long}` : `- **${name[0].toUpperCase()}${name.slice(1)}**: ${short.toLowerCase()}. ${long}`; });
  return `${answers.join("\n")}\n\nThat is TSA's rule for flights from US airports. Other countries can be stricter, and the officer at the check decides.`;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"], monthOf = word => MONTHS.findIndex(name => name.startsWith(word.slice(0, 3)));
const MONTH = `(${MONTHS.map(name => `${name}|${name.slice(0, 3)}`).join("|")}|sept)`, MEXICO = /\b(?:mexico|cancun|cabo|cozumel|tulum|puerto vallarta|playa del carmen|riviera maya|tijuana)\b/;
const OURS = /\b(?:puerto rico|san juan|(?:us )?virgin islands|st ?thomas|st ?croix|st ?john|guam|northern marianas?|saipan|hawaii|honolulu|maui|alaska)\b/, NEAR = /\b(?:canada|toronto|vancouver|montreal|quebec|niagara|bahamas|nassau|jamaica|bermuda|aruba|dominican republic|punta cana|caribbean|barbados|cayman)\b/;
const ID_LIST = "- a passport or the smaller passport card\n- an enhanced driver's license (Michigan, Minnesota, New York, Vermont and Washington make them; a REAL ID isn't one)\n- a trusted traveler card such as NEXUS or SENTRI\n- for children under 16 the birth certificate is enough";
/**
 * "Do i need a passport for mexico", asked by a US citizen. US Customs and Border
 * Protection, Western Hemisphere Travel Initiative, usa.gov on US territories, and
 * travel.state.gov on how long one takes. Read 2026-12-23.
 */
function needsPassport(said) {
  if (said.length > 140 || !/\bpassports?\b/.test(said) || !/\b(?:need|needs|have to have|required?|without|must (?:i|we) have)\b/.test(said) || /\b(?:expir\w*|valid|renew\w*|photos?|months?|visa|green card|apply|how (?:long|much|do)|lost|stolen)\b/.test(said)) return null;
  const cruise = /\bcruises?\b/.test(said), byRoad = /\balaska\b/.test(said) && /\b(?:driv\w*|by car|road ?trip|rv)\b/.test(said);
  if (OURS.test(said) && !cruise && !byRoad) return `**You don't need one** as a US citizen. ${/\b(?:hawaii|alaska)\b/.test(said) ? "It's a state" : "It belongs to the United States"}, so it's like any flight at home: a REAL ID driver's license or another accepted ID for everyone from 18 on. Children need none when they fly with you.\n\nA passport is needed only if the way there has a stop in another country${/\balaska\b/.test(said) ? ", such as the drive through Canada" : ""}.`;
  if (cruise) return `**Mostly you don't need one**, if the ship starts and ends in the same US port. US citizens may use a government photo ID **and** their birth certificate, children under 16 only the birth certificate.\n\nTake a passport anyway if you have one: if you miss the ship or get sick on the way, you can't fly home without it. And ask the cruise line, some ports and some lines want one.`;
  if (byRoad || MEXICO.test(said) || NEAR.test(said) || /\b(?:mexican|canadian) border\b/.test(said)) { const land = byRoad || MEXICO.test(said) || /\b(?:canad\w*|toronto|vancouver|montreal|quebec|niagara|mexican)\b/.test(said);
    return `${byRoad ? "**Through Canada, yes, or one of the cards below.** Flying straight there you need none, it's a state." : "**On a plane you need one.** Every US citizen, babies too, and it has to be the passport book. The card isn't enough there."}\n\n**${land ? "By car, on foot or by boat" : "By boat"}** one of these is enough to come home:\n${ID_LIST}\n\nA new passport takes 4 to 6 weeks and the mail on top, 2 to 3 weeks for an extra fee. Is the trip within 14 days? Then make an appointment at a passport agency on travel.state.gov. A child who travels with only one parent should have a signed letter from the other.`; }
  return null;
}
/** "My passport expires in feb, can i fly to cancun in january". The Mexican consulate in Washington, visa page, read 2026-12-23. */
export function passportFor(text, today = new Date()) {
  const said = plain(text), need = needsPassport(said); if (need) return need;
  if (said.length > 200 || !/\bpassports?\b/.test(said) || !MEXICO.test(said) || !/\b(?:expir\w*|valid|runs? out|good (?:until|till|for)|six months?|6 months?|renew\w*)\b/.test(said) || /\b(?:visa for|green card|cruise)\b/.test(said)) return null;
  const ends = new RegExp(`\\b(?:expir\\w*|runs? out|valid|good)\\b[^.,;]{0,24}?\\b${MONTH}\\b`).exec(said), rest = ends ? said.replace(ends[0], " ") : said, goes = new RegExp(`\\b${MONTH}\\b`).exec(rest);
  const rule = "Mexico itself only asks that it is valid for your whole trip, until you are home again. There is no six-month rule there.", airline = "Some airlines ask for more, so call yours before you go. And renew it soon after: many other countries want three to six months left on it.";
  if (!ends || !goes) return `${rule}\n\n${airline}`;
  const now = today.getMonth(), ahead = at => (at - now + 12) % 12, last = ahead(monthOf(ends[1])), trip = ahead(monthOf(goes[1]));
  return trip < last ? `**Yes**, for a trip that is over before it runs out. ${rule}\n\n${airline}` : trip === last ? `Only if you are home before the day it runs out. ${rule}\n\n${airline}` : `**No.** It would have run out by then. ${rule} Renew it first; the State Department can do it faster for a fee when a trip is close.`;
}
