/**
 * SMALL-SUMS-1: the little sums that were still left to the model, which
 * guesses at figures: quarters in $20, a debt paid off, 72 inches as a
 * person's height, half a cup in ml, what a heater costs, the next prime.
 * Each pattern reads the whole message. `said` is the message in small letters
 * and figures, as daily-sums.mjs tidies it. Pure words, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { cashIn, cents, signOf } from "./money-read.mjs";

const D = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)", N = `[$€£]?${D}(?: dollars?| bucks)?`, num = text => Number(String(text).replaceAll(",", ""));
const whole = words => kept(`^(?:${words})$`), neat = (value, places = 2) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const plural = (many, word) => `${neat(many)} ${word}${many === 1 ? "" : "s"}`;
const FR = "(?:(\\d{1,2}) (?:and )?)?(\\d{1,2})/(\\d{1,2})", WHAT = "(?:(?:what(?:'s| is| are)|how much is|convert) )?";

/** "2 dozen roses at $3 each": 24 of them, not 2. */
function dozens(said) {
  const m = whole(`(?:how much (?:is|are|for|would|do) |what(?:'s| is| are| do) )?(?:the )?(?:(\\d{1,2}|half an?|an?) )?dozen(?: ([a-z]+(?: [a-z]+)?))?(?: cost)? (?:at|if they(?:'re| are)|for) ${N} (?:each|apiece|a piece|per piece)(?: [a-z]+)?`).exec(said); if (!m) return null;
  const many = (/^half/.test(m[1] ?? "") ? .5 : /\d/.test(m[1] ?? "") ? num(m[1]) : 1) * 12, price = num(m[3]), cash = cashIn(signOf(said)), thing = m[2] ?? "of them"; if (!price) return null;
  return `**${cash(cents(many * price))}** for ${neat(many)}${m[2] ? ` ${thing}` : ""} at ${cash(price)} each. If ${cash(price)} is the price of a dozen, it is ${cash(cents(many / 12 * price))}.`;
}

// ---- Money ---------------------------------------------------------------------------
const COIN = { half: 50, quarter: 25, dime: 10, nickel: 5, penny: 1, pennie: 1, cent: 1 };
function money(said) {
  const cash = cashIn(signOf(said));
  let m = whole(`how many (half dollars?|quarters?|dimes?|nickels?|penn(?:y|ies)|cents?) (?:are |is |does |do )?(?:there )?(?:(?:it )?take )?(?:in|make|makes|for|equals?|to make|is)? ?(?:${N}|an? (?:dollar|buck))(?: make| have| take)?`).exec(said);
  if (m && !/\d ?%/.test(said)) {
    const each = COIN[/^half/.test(m[1]) ? "half" : m[1].replace(/s$/, "")], all = m[2] ? num(m[2]) : 1, many = all * 100 / each; if (!all || Math.abs(many - Math.round(many)) > 1e-6) return null;
    const roll = { 25: 40, 10: 50, 5: 40, 1: 50 }[each], rolls = Math.round(many) / roll; return `**${neat(Math.round(many))} ${m[1].replace(/y$/, "ies").replace(/([^s])$/, "$1s")}** make ${cash(all)}.${rolls >= 1 && Number.isInteger(rolls) ? ` That is ${plural(rolls, "full roll")} of ${roll}.` : ""}`;
  }
  // "How long to pay off 3000 at 150 a month", with no interest said.
  m = whole(`how (?:long|many (?:months|weeks))(?: (?:will|would|does|do) (?:it|i)(?: take)?(?: me)?)? (?:to|till i|until i)? ?(?:pay|have paid)(?: off| back)* (?:a )?${N}(?: (?:loan|debt|card|balance|bill))?(?: off| back)? (?:at|with|paying|if i pay|on) ${N} (?:a|per|each|every) (week|month)`).exec(said);
  if (m) {
    const owed = num(m[1]), pay = num(m[2]), many = Math.ceil(owed / pay - 1e-9); if (!pay || !owed || many > 1200) return null; const last = cents(owed - pay * (many - 1)), years = m[3] === "month" && many > 12 ? `, that is ${[plural(Math.floor(many / 12), "year"), many % 12 && plural(many % 12, "month")].filter(Boolean).join(" and ")}` : "";
    return `**${plural(many, m[3])}**${years}${last !== pay ? `, the last one only ${cash(last)}` : ""}. That is without interest. If there is some, say the rate too, such as “${m[3] === "month" ? `I owe ${owed} at 18% and pay ${pay} a month` : "at 18%"}”.`;
  }
  // The bill is 75 and I pay two thirds of it.
  m = whole(`(?:how much|what) (?:do|would|will) i (?:owe|pay),? (?:if|when) (?:the |my )?(?:bill|total|check|rent)(?:'s| is| was) ${N},? (?:and|if|but) (?:i |my share is |i'm paying )(?:pay |owe |cover )?(?:(half|\\d{1,2}%)|(?:(\\d)|an?) (third|quarter|fourth|fifth)s?|(\\d)/(\\d{1,2}))(?: of it)?`).exec(said);
  if (m) {
    const part = m[2] === "half" ? .5 : m[2] ? num(m[2].slice(0, -1)) / 100 : m[4] ? Number(m[3] ?? 1) / { third: 3, quarter: 4, fourth: 4, fifth: 5 }[m[4]] : m[5] / m[6], all = num(m[1]); if (!(part > 0 && part < 1)) return null;
    return `**${cash(cents(all * part))}** of the ${cash(all)}. That leaves ${cash(cents(all - cents(all * part)))} for the others.`;
  }
  // 60 and 40 of 100, and 1,500 of 4,000.
  m = whole(`(?:split|divide|share) ${N}(?: up)?(?: between us| between 2(?: people)?)? (?:into )?(\\d{1,2})[ /-](?:and |to |/ ?)?(\\d{1,2})`).exec(said);
  if (m && num(m[2]) + num(m[3]) === 100) { const one = cents(num(m[1]) * num(m[2]) / 100); return `**${cash(one)}** and **${cash(cents(num(m[1]) - one))}**, ${m[2]}% and ${m[3]}% of ${cash(num(m[1]))}.`; }
  m = whole(`(?:if )?(?:my |the |our )?(rent|mortgage|car payment|housing)(?:'s| is| costs)? ${N}(?: a month)?,? (?:and |but |if )*(?:i|we) (?:make|earn|bring home|take home|get) ${N}(?: a month)?,? (?:what|how (?:much|many))(?: percent(?:age)?)?(?: (?:of (?:my|our) (?:income|pay|money|paycheck)))?(?: is| does)?(?: that| it| my rent| the rent| go to rent)?(?: be)?`).exec(said);
  if (m && num(m[3])) { const part = num(m[2]) / num(m[3]) * 100; return part > 500 ? null : `**${neat(part, 1)}%** of what you make goes to ${m[1] === "rent" ? "rent" : m[1] === "housing" ? "housing" : `the ${m[1]}`}. ${cash(cents(num(m[3]) - num(m[2])))} is left.${/rent|mort|hous/.test(m[1]) ? ` The old rule of thumb is 30% at most, ${cash(cents(num(m[3]) * .3))} here.` : ""}`; }
  // Pay with some of it gone: "18.50 for 32 hours minus 20% tax".
  m = whole(`(?:${WHAT}|(?:my )?pay (?:is |at |of )?|i (?:make|earn|get) )?${N}(?: (?:an|1) hour)?,? (?:for|times|x|at) (\\d{1,3}(?:\\.\\d+)?) hours?,? (?:minus|less|after|with|and) (?:about )?(\\d{1,2}(?:\\.\\d+)?)%(?: (?:for |in )?(?:taxes|tax))?(?: taken out| off)?`).exec(said);
  if (m && num(m[2]) <= 168) { const all = cents(num(m[1]) * num(m[2])), tax = cents(all * num(m[3]) / 100); return `**${cash(cents(all - tax))}**. ${neat(num(m[2]))} hours at ${cash(num(m[1]))} is ${cash(all)}, and ${m[3]}% of that is ${cash(tax)}.`; }
  // What a heater costs. Source: EIA, Electric Power Monthly table 5.6.A, US homes in October 2026: 18.64 cents.
  m = whole(`(?:how much|what)(?: does| will| would| is)?(?: it)?(?: cost)?(?: me)? (?:to |if i )?(?:run|leave on|use)(?:ning)? (?:an? |my |the )?${D}[ -]?(watt|w|kw|kilowatt)s?( [a-z -]{2,30}?)?(?: on)? (?:for )?(\\d{1,4}(?:\\.\\d+)?|an?) (hour|day)s?(?: (a|per|each|every) (day|week|month))?(?:,? (?:at|if (?:power|electricity) is) (?:\\$?(\\.\\d+|0\\.\\d+)|(\\d{1,2}(?:\\.\\d+)?) ?(?:cents?|c))(?: (?:a|per) (?:kwh|kilowatt[ -]?hour))?)?`).exec(said);
  if (m) {
    const kw = num(m[1]) / (/^k/.test(m[2]) ? 1 : 1000), hours = (/^a/.test(m[4]) ? 1 : num(m[4])) * (m[5] === "day" ? 24 : 1), rate = m[8] ? num(m[8]) * 100 : m[9] ? num(m[9]) : 19, one = kw * hours, cost = one * rate / 100; if (!one || one > 1e5) return null;
    const times = { day: 30, week: 4.35, month: 1 }[m[7]], say = value => (value < 1 ? `${neat(value * 100, value < .1 ? 1 : 0)} cents` : `$${value.toFixed(2)}`);
    return `About **${say(cost)}**${m[7] ? ` a ${m[7]}` : ""}${times > 1 ? `, so about ${say(cost * times)} a month` : ""}. That is ${neat(one, 2)} kilowatt hours at ${neat(rate, 2)} cents each${m[8] || m[9] ? "" : ", about what homes in the US pay. Your power bill shows your own price"}.${/heater|oven|fridge|refrigerator|conditioner|\bac\b|dryer/.test(m[3] ?? "") && !/space/.test(m[3]) ? " A thermostat that switches it off in between makes it less." : ""}`;
  }
  m = whole(`(?:how much|what)(?: was| is| would)?(?: it| that| the price)?(?: be)? (?:before|without) (?:the )?(?:sales )?tax,? (?:if|when) (?:the |my )?(?:total|bill|price|it)(?: with tax)?(?: is| was| came to| comes to) ${N},? (?:and |with )?(?:the )?(?:sales )?tax (?:is|was|at|of) (\\d{1,2}(?:\\.\\d+)?)%`).exec(said);
  if (m) { const all = num(m[1]), net = cents(all / (1 + num(m[2]) / 100)); return `**${cash(net)}** before tax. The ${m[2]}% tax on it is ${cash(cents(all - net))}, ${cash(all)} in all.`; }
  return null;
}

// ---- Kitchen and lengths ----------------------------------------------------------------
const ML = { cup: 236.588, tablespoon: 14.787, teaspoon: 4.929, pint: 473.176, quart: 946.353, "fluid ounce": 29.574 };
const spoon = word => (/^(?:tb|tablesp)/.test(word) ? "tablespoon" : /^(?:ts|teasp)/.test(word) ? "teaspoon" : /^(?:fl|fluid)/.test(word) ? "fluid ounce" : word.replace(/s$/, ""));
const VOLUME = "(cups?|tablespoons?|tbsps?|tbs|teaspoons?|tsps?|pints?|quarts?|fluid ounces?|fl oz)", INTO = "(?:ml|mls|milliliters?|millilitres?)";
// Grams in one tablespoon: the cup of King Arthur Baking's chart, as in everyday-sums.mjs, in sixteen parts.
const SPOON = [[/^(?:melted |soft |unsalted |salted )?butter$/, 226, "butter"], [/^(?:all[- ]purpose |plain |white |bread )?flour$/, 120, "flour"], [/^brown sugar$/, 213, "brown sugar"], [/^(?:powdered|icing|confectioners'?) sugar$/, 113, "powdered sugar"], [/^(?:white |granulated )?sugar$/, 198, "sugar"], [/^honey$/, 336, "honey"], [/^maple syrup$/, 312, "maple syrup"], [/^(?:vegetable |olive |cooking )?oil$/, 198, "oil"], [/^milk$/, 227, "milk"], [/^peanut butter$/, 270, "peanut butter"], [/^corn ?starch$/, 112, "cornstarch"], [/^cocoa(?: powder)?$/, 84, "cocoa"]];
function kitchen(said) {
  const HALF = `(?:(half|quarter|third|3 quarters?|2 thirds?)(?: of)?(?: an?)?|an? (half|quarter|third)(?: of)?(?: an?)?|${FR}(?: of an?)?|(\\d{1,2}) and an? half)`;
  const part = m => (m[1] || m[2] ? { half: [1, 2], quarter: [1, 4], third: [1, 3], "3 quarter": [3, 4], "3 quarters": [3, 4], "2 third": [2, 3], "2 thirds": [2, 3] }[m[1] ?? m[2]] : m[6] ? [Number(m[6]) * 2 + 1, 2] : [Number(m[3] ?? 0) * Number(m[5]) + Number(m[4]), Number(m[5])]);
  const shown = ([top, bottom]) => { const big = Math.floor(top / bottom), rest = top % bottom; return [big || "", rest ? `${rest}/${bottom}` : ""].filter(Boolean).join(" "); };
  let m = whole(`${WHAT}${HALF} ${VOLUME} (?:in|to|into|is how many) ${INTO}`).exec(said) ?? whole(`how many ${INTO} (?:are |is )?(?:there )?(?:in )?${HALF} ${VOLUME}`).exec(said);
  if (m) { const size = part(m), name = spoon(m[7]); if (!size[1]) return null; const ml = ML[name] * size[0] / size[1]; return `${shown(size)} ${name}${size[0] > size[1] ? "s" : ""} is about **${neat(ml, ml < 20 ? 1 : 0)} ml**.`; }
  m = whole(`${WHAT}(?:how (?:many grams|much) (?:is |are |in )*)?(?:(\\d{1,2}(?:\\.\\d+)?|an?)|${FR}) (tablespoons?|tbsps?|tbs|teaspoons?|tsps?)(?: of)? ([a-z' -]{3,24}?)(?: (?:in|to|into) grams| weigh)?`).exec(said);
  if (m && /\bgrams?\b|weigh/.test(said)) {
    const many = m[1] ? (/^a/.test(m[1]) ? 1 : num(m[1])) : Number(m[2] ?? 0) + m[3] / m[4], name = spoon(m[5]), food = SPOON.find(([test]) => test.test(m[6].trim())); if (!food || !(many > 0)) return null;
    const grams = food[1] / (name === "tablespoon" ? 16 : 48) * many; return `${m[1] ? neat(many) : shown([Number(m[2] ?? 0) * Number(m[4]) + Number(m[3]), Number(m[4])])} ${name}${many > 1 ? "s" : ""} of ${food[2]} is about **${neat(grams, grams < 10 ? 1 : 0)} grams**.`;
  }
 // "1/2 tsp times 3".
  m = whole(`${WHAT}${FR} ${VOLUME}(?: (?:of )?[a-z ]{3,20}?)? ?(?:times|x|\\*) ?(\\d{1,2})`).exec(said.replace(/^(.*?)\b(\d{1,2}) ?(?:times|x) ((?:\d{1,2} )?\d{1,2}\/\d{1,2} [a-z ]+)$/, "$1$3 x $2"));
  if (m && Number(m[3])) { const by = Number(m[5]), name = spoon(m[4]), one = [Number(m[1] ?? 0) * Number(m[3]) + Number(m[2]), Number(m[3])], all = [one[0] * by, one[1]], cut = (a, b) => (b ? cut(b, a % b) : a), d = cut(all[0], all[1]), out = [all[0] / d, all[1] / d], tea = name === "teaspoon" && out[0] >= out[1] * 3 ? ` That is ${neat(out[0] / out[1] / 3, 2)} tablespoon${out[0] === out[1] * 3 ? "" : "s"}.` : ""; return `**${shown(out)} ${name}${out[0] > out[1] ? "s" : ""}**, ${by} times ${shown(one)}.${tea}`; }
  // Large eggs, as they are in a US carton: about 50 grams without the shell.
  m = /^how many (?:large )?eggs (?:is|are|make|makes|in|do i need for) (\d{2,4}) ?(?:g|grams?)(?: of eggs?)?$/.exec(said); if (m) { const eggs = num(m[1]) / 50; return eggs < .8 ? null : `About **${plural(Math.round(eggs), "large egg")}**. Without the shell one weighs about 50 grams, 33 of them white and 17 yolk.`; }
  // "200 C for a fan oven".
  m = whole(`${WHAT}(?:how many degrees is )?(\\d{2,3}) ?(?:degrees )?(c|celsius|f|fahrenheit)(?: (?:in|to|as) (?:c|celsius|f|fahrenheit))? (?:for|in|on|with) (?:an? |my |the )?(?:fan|convection)(?: oven| assisted)*`).exec(said);
  if (m) {
    const c = m[2][0] === "c" ? num(m[1]) : (num(m[1]) - 32) / 1.8, f = c * 1.8 + 32, round = (value, by) => Math.round(value / by) * by; if (c < 80 || c > 290) return null;
    return m[2][0] === "c" ? `Set the fan oven to **${round(c - 20, 5)}°C**, 20 degrees less. In Fahrenheit ${m[1]}°C is about ${round(f, 5)}°F, so with the fan about **${round(f - 25, 25)}°F**.` : `Set it **25 degrees lower, to ${num(m[1]) - 25}°F**, which is about ${round((num(m[1]) - 57) / 1.8, 5)}°C. Look at the food a little earlier, too.`;
  }
  return null;
}
function lengths(said) {
  let m = whole(`(?:how (?:tall|long|high|big|much|many feet) is |${WHAT})${D} ?(?:inches|inch|in|")(?: tall| long| high)? (?:in|to|into) (?:feet|ft|foot)(?: and inches)?`).exec(said) ?? whole(`how (?:tall|many feet) is ${D} ?(?:inches|inch|in|")`).exec(said);
  if (m) { const all = num(m[1]), feet = Math.floor(all / 12), rest = all - feet * 12; if (!feet || all > 1200) return null; return rest ? `**${plural(feet, "foot").replace("foots", "feet")} ${plural(rest, "inch").replace("inchs", "inches")}**, or ${neat(all / 12)} feet.` : `${neat(all)} inches is **${feet === 1 ? "1 foot" : `${feet} feet`}**.`; }
  m = whole(`(?:how many inches (?:is|are|in|are in) |what is )?(?:${FR}|(half|quarter|third)) (?:of )?(?:a |an )?(foot|feet|yard|mile)(?: (?:in|to) inches)?`).exec(said);
  if (m && /inch/.test(said) && m[5] !== "mile") { const part = m[4] ? { half: .5, quarter: .25, third: 1 / 3 }[m[4]] : Number(m[1] ?? 0) + m[2] / m[3]; return `**${neat(part * (m[5] === "yard" ? 36 : 12), 2)} inches**. ${m[5] === "yard" ? "A yard has 36" : "A foot has 12"}.`; }
  return null;
}

// ---- Plain figures ------------------------------------------------------------------------
const prime = n => { if (n < 2) return false; for (let by = 2; by * by <= n; by++) if (n % by === 0) return false; return true; };
function figures(said) {
  let m = /^(?:what(?:'s| is) )?(?:the )?(next|first|previous|last|biggest|largest|smallest) prime(?: number)? (?:after|above|over|before|below|under|less than|greater than|bigger than) (\d{1,7})$/.exec(said);
  if (m) { const up = /after|above|over|greater|bigger/.test(said), from = Number(m[2]); let n = from + (up ? 1 : -1); while (n > 1 && !prime(n)) n += up ? 1 : -1; return n < 2 ? `There is no prime below ${from}. The first one is 2.` : `**${neat(n)}**. Only 1 and ${neat(n)} divide it.`; }
  m = /^(?:what(?:'s| is) )?(?:divide )?(\d{1,6}) (?:\/|÷|by|divided by) (\d{1,3})\/(\d{1,3})$/.exec(said);
  if (m && Number(m[2]) && Number(m[3])) { const out = num(m[1]) * m[3] / m[2]; return `**${Number.isInteger(out) ? "" : "About "}${neat(out, 4)}**. Dividing by ${m[2]}/${m[3]} is multiplying by ${m[2] === "1" ? m[3] : `${m[3]}/${m[2]}`}: ${m[1]} × ${m[2] === "1" ? m[3] : `${m[3]}/${m[2]}`}.`; }
  m = /^(?:what(?:'s| is) )?(\d{1,6}(?:\.\d+)?) times itself(?: (\d) times)?$/.exec(said); if (m && !m[2]) return `${m[1]} × ${m[1]} is **${neat(num(m[1]) ** 2, 6)}**.`;
  // Screens, not sums.
  if (/\b(?:720|1080|1440|2160|4000|8000)\b/.test(said) && /difference/.test(said) && !/[$€£]/.test(said)) return null;
  m = /^(?:what(?:'s| is) )?(?:the )?difference (?:between|of) [$€£]?([\d,]+(?:\.\d+)?) (?:and|to) [$€£]?([\d,]+(?:\.\d+)?)$/.exec(said);
  if (m) { const a = num(m[1]), b = num(m[2]), gap = Number(Math.abs(a - b).toFixed(6)), year = [m[1], m[2]].every(text => /^(?:1[5-9]|20)\d\d$/.test(text)), sign = /[$€£]/.exec(said); return sign ? `**${cashIn(sign[0])(cents(gap))}**.` : `**${neat(gap, 6)}**${year ? `, so ${plural(gap, "year")} if those are years` : ""}.`; }
  m = /^count (?:(up|down|backwards?) )?(?:from (\d{1,4}) )?(?:(down|up|backwards?) )?(?:(?:from|to|till|until) (\d{1,4}))?(?: (?:to|down to) (\d{1,4}))?(?: by (\d{1,2})(?:'?s)?)?$/.exec(said) ?? null;
  const by = /^count by (\d{1,2})(?:'?s)?(?: (?:up )?to (\d{1,4}))?$/.exec(said);
  if (m || by) {
    const down = /down|back/.test(said), step = Number(by?.[1] ?? m?.[6] ?? 1), nums = [...said.replace(/ by \d+.*$| by \d+'?s/, "").matchAll(/\d+/g)].map(each => Number(each[0]));
    let from, to; if (by) [from, to] = [step, Number(by[2] ?? step * 10)]; else if (down) [from, to] = [nums[0] ?? 10, nums[1] ?? 0]; else [from, to] = nums.length > 1 ? nums : [step, nums[0] ?? 10];
    const row = []; if (!step) return null; for (let n = from; down ? n >= to : n <= to; n += down ? -step : step) { row.push(neat(n)); if (row.length > 100) return null; }
    return row.length < 2 ? null : `${row.join(", ")}${down && to === 0 ? "!" : "."}`;
  }
  m = /^(?:what(?:'s| is|'s my| is my)? )?(?:my |the )?(?:max(?:imum)?|target) (?:heart rate|hr|pulse)(?: (?:at|for|of|if i(?:'m| am))(?: an?| age)?)? (\d{2})(?:[ -]year[ -]?olds?)?(?: years old)?$/.exec(said);
  if (m) { const top = 220 - Number(m[1]); return `About **${top} beats a minute** at ${m[1]}, by the usual rule of 220 minus your age. For training, half to 85% of that is usual: **${Math.round(top * .5)} to ${Math.round(top * .85)}**. It is a rough guide, and some heart medicines lower it.`; }
  return null;
}
// ---- Bottles, zeros, pages and the rest ------------------------------------------------------
const ZEROS = { hundred: 2, thousand: 3, million: 6, billion: 9, trillion: 12, quadrillion: 15 }, BIG = Object.keys(ZEROS).join("|");
const OZ = { gallon: 128, "half gallon": 64, quart: 32, pint: 16, liter: 33.814, litre: 33.814, "1.75 l": 59.17, "750 ml": 25.36 };
function aroundHome(said) {
  let m = whole(`how many (?:(\\d{1,2}(?:\\.\\d+)?)[ -]?(?:fl )?(?:oz|ounces?) )?(bottles?|glasses|cups|cans|shots?|glasses of wine|drinks?|water bottles?|bottles of water)(?: of (?:water|wine|beer|milk|soda))? (?:are |is )?(?:there )?(?:in|make|to make|fill) (?:an? |the )?(?:(\\d{1,2}) )?(gallons?|half gallons?|quarts?|liters?|litres?|(?:750|1\\.75) ?(?:ml|l|liters?)(?: bottle)?|bottle(?: of wine)?|wine bottle|fifth|handle)(?: of [a-z]+)?`).exec(said);
  if (m) {
    const wine = /wine/.test(said), shot = /shot/.test(m[2]), into = m[4].replace(/ ?bottle.*| ?wine.*/, "").replace(/s$/, ""), all = OZ[into] ?? (/^750|^fifth$/.test(m[4]) || wine && /bottle/.test(m[4]) ? 25.36 : /^1\.75|^handle/.test(m[4]) ? 59.17 : 0) ?? 0;
    const each = m[1] ? num(m[1]) : shot ? 1.5 : wine ? 5 : /bottle/.test(m[2]) ? 16.9 : /glass/.test(m[2]) && !/^bottle/.test(m[4]) ? 8 : 0; if (!all || !each) return null;
    const out = all * Number(m[3] ?? 1) / each, name = shot ? "shots" : wine ? "glasses" : /bottle/.test(m[2]) ? "bottles" : m[2].replace(/ of.*/, ""); return `${Math.abs(out - Math.round(out)) < .01 ? "" : "About "}**${neat(out, out < 10 && !wine ? 1 : 0)} ${name}** of ${neat(each, 1)} ounces.${m[1] ? "" : shot ? " That is a standard US shot." : wine ? " That is the usual pour." : ""}`;
  }
  const named = said.replace(/\b1(0{3,15})\b/g, (all, zeros) => `a ${Object.keys(ZEROS).find(name => ZEROS[name] === zeros.length) ?? all}`);
  m = kept(`^how many zeros (?:are |is )?(?:there )?(?:in|does) (?:an?|1) (${BIG})(?: have)?$`).exec(named); if (m) return `A ${m[1]} has **${ZEROS[m[1]]} zeros**: ${(10 ** ZEROS[m[1]]).toLocaleString("en-US")}.`;
  m = kept(`^how many (${BIG})s (?:are |is )?(?:there )?(?:in|make) (?:an?|1) (${BIG})$`).exec(named); if (m && ZEROS[m[2]] > ZEROS[m[1]]) return `**${(10 ** (ZEROS[m[2]] - ZEROS[m[1]])).toLocaleString("en-US")}**. A ${m[2]} is 1 with ${ZEROS[m[2]]} zeros, a ${m[1]} 1 with ${ZEROS[m[1]]}.`;
  if (/^how big is (?:an|1) acre(?: of land)?$|^what(?:'s| is) an acre$/.test(said)) return "An acre is **43,560 square feet**. As a square that is about 209 feet on each side, or three quarters of a football field with its end zones.";
  if (/^(?:what(?:'s| is) )(?:the (?:value|number) (?:of )?)?pi$/.test(said)) return "Pi is **3.14159265**, and it goes on forever. It is how many times a circle's width fits around it. For most sums 3.14 is enough.";
  m = /^(?:how long is|what(?:'s| is)) (\d{2,4}) ?(?:minutes?|mins?)(?: long)?$/.exec(said); if (m && Number(m[1]) > 60) { const all = Number(m[1]), rest = all % 60; return `**${plural(Math.floor(all / 60), "hour")}${rest ? ` ${plural(rest, "minute")}` : ""}**.`; }
  // Pages a day.
  m = whole("(?:how many pages (?:a|per|each) day (?:to|do i (?:have to|need to) )?(?:to )?(?:read|finish)?(?: an?)? ?(\\d{2,4})[ -]?pages?(?: book)? in (\\d{1,3}|an?) (day|week|month)s?|(?:an? |if i (?:read|have) an? |i have an? )?(\\d{2,4})[ -]?pages?(?: book)?,? (?:in|to read in|to finish in|and) (\\d{1,3}|an?) (day|week|month)s?,? how many(?: pages)? (?:(?:is that )?(?:a|per|each) day)(?: is that)?)").exec(said);
  if (m) { const pages = num(m[1] ?? m[4]), long = m[2] ?? m[5], days = (/^a/.test(long) ? 1 : num(long)) * { day: 1, week: 7, month: 30 }[m[3] ?? m[6]], each = Math.ceil(pages / days); return `**${plural(each, "page")} a day**, for ${neat(pages)} pages in ${plural(days, "day")}. At an easy pace that is about ${Math.max(5, Math.round(each * 2 / 5) * 5)} minutes of reading.`; }
  // Hours a week at so much an hour.
  m = whole(`(?:if )?(?:i )?(?:work|working) (?:(\\d) days (?:a|per) week,? (?:for )?(\\d{1,2}(?:\\.\\d+)?) hours (?:a|per) day|(\\d{1,2}(?:\\.\\d+)?) hours (?:a|per) day,? (?:for )?(\\d) days (?:a|per) week),? (?:at|for|making|and (?:make|get|earn)) ${N} (?:an|per|1) hour,? how much(?: (?:is|do i (?:make|earn|get)))?(?: that)?(?: (?:a|per|in a) (week|month|year))?`).exec(said);
  if (m) { const hours = num(m[1] ?? m[4]) * num(m[2] ?? m[3]), week = hours * num(m[5]), cash = cashIn(signOf(said)); return hours > 168 ? null : `**${cash(cents(week))} a week** before tax: ${neat(hours)} hours at ${cash(num(m[5]))}. That is about ${cash(Math.round(week * 52 / 12), true)} a month and ${cash(Math.round(week * 52), true)} a year.`; }
  // Weight, at the one to two pounds a week the CDC calls steady.
  m = whole("how (?:long|many weeks) (?:to|does it take to|will it take to|would it take to|until i)(?: me to)? ?lose (\\d{1,3})(?: pounds| lbs?)(?: (?:at|if i lose) (\\d(?:\\.\\d+)?)(?: pounds?| lbs?)? (?:a|per|each) week)?").exec(said);
  if (m) { const all = num(m[1]), each = m[2] ? num(m[2]) : 0; if (!all || all > 300) return null; return each > 2 ? `About **${plural(Math.ceil(all / each), "week")}** at ${neat(each, 1)} pounds a week. That is faster than the 1 to 2 pounds a week that usually last, which would be ${Math.ceil(all / 2)} to ${all} weeks. Ask your doctor before you go faster.` : each ? `About **${plural(Math.ceil(all / each), "week")}** at ${neat(each, 1)} pound${each === 1 ? "" : "s"} a week.` : `About **${Math.ceil(all / 2)} to ${all} weeks**, at 1 to 2 pounds a week. That pace is the one that usually lasts.`; }
  // "20x30 in cm", a frame or a poster in inches.
  m = whole(`${WHAT}(?:an? )?(\\d{1,3}(?:\\.\\d+)?) ?(?:x|by) ?(\\d{1,3}(?:\\.\\d+)?)(?: ?(?:inch(?:es)?|in|"))?(?: [a-z]+)? (?:in|to|into) (cm|centimeters?)`).exec(said); if (m) return `**${neat(num(m[1]) * 2.54, 1)} × ${neat(num(m[2]) * 2.54, 1)} cm**, if it is ${m[1]} × ${m[2]} inches.`;
  m = whole("how many (?:2 ?x ?4s?|studs?)(?: do i need)?(?: are)?(?: there)? (?:for|in) (?:an? )?(\\d{1,3})[ -]?(?:foot|feet|ft)(?: long)?(?: wall)?").exec(said); if (m) { const long = num(m[1]), studs = Math.ceil(long * 12 / 16) + 1; return long < 2 ? null : `**${studs} studs**, 16 inches apart from middle to middle, and ${long * 3} feet more for the plates: one below and two on top, each as long as the wall. Every corner, door and window takes a few more.`; }
  m = whole("how many (?:people|guests|chairs)(?: can)? (?:(?:fit|sit|seat|go) )?(?:at|around|on|does) (?:an? )?(\\d{1,2})[ -]?(foot|ft|inch|in)( round)?(?: (?:long|folding|banquet|rectangular))?( round)? table(?: (?:seat|fit|hold))?").exec(said);
  if (m) { const inch = num(m[1]) * (/^f/.test(m[2]) ? 12 : 1), round = m[3] || m[4]; if (inch < 30 || inch > 144) return null; const low = round ? Math.floor(inch * Math.PI / 26) : Math.floor(inch / 24) * 2; return round ? `About **${low} people**, with two feet of edge for each. Bigger chairs take one place away.` : `**${low} people**, ${low / 2} on each long side, or **${low + 2}** with one at each end. That counts two feet for each.`; }
  return null;
}
/** When somebody who goes to bed at eleven should get up. */
function waking(said) {
  const m = whole("(?:if )?i(?:'m| am)?(?: going| go| fall| get)? (?:to (?:bed|sleep)|asleep) (?:at )?(midnight|\\d{1,2})(?::(\\d{2}))? ?(am|pm)?(?: tonight)?,? (?:when|what time) (?:should|do|must) i (?:have to |need to )?(?:wake|get)(?: up)?|(?:when|what time) should i (?:wake|get) up if i (?:go to (?:bed|sleep)|fall asleep) (?:at )?(midnight|\\d{1,2})(?::(\\d{2}))? ?(am|pm)?(?: tonight)?").exec(said); if (!m) return null;
  const word = m[1] ?? m[4], h = word === "midnight" ? 12 : Number(word), min = Number(m[2] ?? m[5] ?? 0), half = m[3] ?? m[6] ?? (h >= 6 && h < 12 ? "pm" : "am"); if (!h || h > 12 || min > 59) return null;
  const bed = h % 12 * 60 + min + (half === "pm" ? 720 : 0), at = all => { const day = all % 1440, hour = Math.floor(day / 60); return `${hour % 12 || 12}:${String(day % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`; };
  return `Between **${at(bed + 420)} and ${at(bed + 540)}**. That is 7 to 9 hours, what most grown-ups need, if you are asleep by ${at(bed)}. Falling asleep often takes 15 minutes more.`;
}
export const smallSum = said => dozens(said) ?? money(said) ?? kitchen(said) ?? lengths(said) ?? figures(said) ?? aroundHome(said) ?? waking(said);

// ---- The next sentence -----------------------------------------------------------------------
const MONTH_NAMES = "january|february|march|april|may|june|july|august|september|october|november|december";
/** The question with the new piece in it: "and in april", "how many dimes", "at 18%", "what about 200 a month". "" when it is none. */
function put(said, ask, and = false) {
  const rest = said.replace(/^(?:(?:and|ok|okay|so|what about|how about|what if|if) )+/, ""), led = and || rest !== said; let m;
  if ((m = kept(`^(?:in |for )?(${MONTH_NAMES})$`).exec(rest)) && /^how many \w+s /.test(ask) && kept(`\\b(?:${MONTH_NAMES})$`).test(ask)) return ask.replace(kept(`(?:${MONTH_NAMES})$`), m[1]);
  if ((m = /^(?:how many |in )?(quarters|dimes|nickels|pennies|half dollars)(?: is that| are there| would that be)?$/.exec(rest)) && /^how many (?:quarters|dimes|nickels|pennies|half dollars) /.test(ask)) return ask.replace(/^how many (?:half )?\w+/, `how many ${m[1]}`);
  if (/^how (?:long|many (?:months|weeks)).* pay/.test(ask)) {
    if ((m = /^(?:at |with )?(\d{1,2}(?:\.\d+)?)%(?: interest| apr)?$/.exec(rest)) && / month$/.test(ask)) { const had = kept(`${N}[^\\d]* ${N} (?:a|per|each|every) month$`).exec(ask); return had ? `i owe ${had[1]} at ${m[1]}% and pay ${had[2]} a month how long` : ""; }
    if ((m = whole(`(?:i (?:can )?pay )?${N}(?: (?:a|per|each) (week|month))?`).exec(rest)) && led) return ask.replace(kept(`${D}( dollars?| bucks)? (a|per|each|every) (week|month)$`), (all, was, unit, a, term) => `${m[1]} a ${m[2] ?? term}`);
  }
  if (/ run | leave on /.test(ask) && / watt| kw\b/.test(ask) && (m = /^(?:at |if (?:power|it) is )?(?:(\d{1,2}(?:\.\d+)?) ?(?:cents?|c)|\$?(0?\.\d+))(?: (?:a|per) (?:kwh|kilowatt hour))?$/.exec(rest))) return `${ask.replace(/ at (?:\d+(?:\.\d+)? cents|\$[\d.]+)$/, "")} at ${m[1] ?? neat(num(m[2]) * 100)} cents`;
  if (/ watt| kw\b/.test(ask) && (m = /^(?:for )?(\d{1,4}) (hours?|days?)(?: (?:a|per|each) (?:day|week))?$/.exec(rest))) return ask.replace(/\d+(?:\.\d+)? (?:hours?|days?)(?: (?:a|per|each|every) (?:day|week))?/, rest.replace(/^for /, ""));
  const SIZE = `(?:\\d{1,2} )?(?:\\d{1,2}/\\d{1,2}|\\d{1,2}(?:\\.\\d+)?)|half an?|an? (?:third|quarter) of an?`;
  if (led && (m = kept(`^(${SIZE})( ${VOLUME})?$`).exec(rest)) && kept(` ${VOLUME} (?:of [a-z ]+ )?(?:in|to) (?:${INTO}|grams)$`).test(ask)) { const had = kept(`^.*?${VOLUME}`).exec(ask)[0]; return `${m[1]}${m[2] ?? ` ${kept(`${VOLUME}$`).exec(had)[0]}`}${ask.slice(had.length)}`; }
  if (/^(?:and |what(?:'s| is) )?(?:the )?(?:one )?(?:after that|next(?: one)?)$/.test(said) && /prime/.test(ask)) return "next";
  return "";
}
/** The whole question a short second sentence stands for, or "". `asks` are the messages before it, oldest first and tidied. */
export function smallNext(said, asks, known, and = false) {
  if (!said || said.length > 50) return ""; let open = "";
  for (const each of asks) { if (/^(?:thanks?|thank you|ok|okay|great|wow|cool|nice|got it|perfect|good)*(?: thanks| good| so much)?$/.test(each)) continue; const next = open && put(each, open); if (next === "next") open = nextPrime(open); else if (next) open = next; else open = known(each) ? each : ""; }
  const out = open && put(said, open, and); return out === "next" ? nextPrime(open) : out;
}
const nextPrime = ask => { const at = /\*\*([\d,]+)\*\*/.exec(figures(ask) ?? "")?.[1]; return at ? `next prime after ${at.replaceAll(",", "")}` : ""; };

const UNITS = "(gallons?|pounds?|lbs?|ounces?|oz|feet|foot|yards?|liters?|hours?|pieces?|each|cups?|miles?)";
/** The same sum by the name the app knows already. */
export const SMALL_SAME = [
  [`(?:how much (?:is|do i make at|would i make at) |if i (?:make|earn) )?${N} (?:an|1|per) hour(?: is)? full[- ]?time(?: a year)?`, "i make $1 an hour how much is that a year"],
  [`how much (?:is|does|would|do i spend on) [a-z ]{3,30}? (?:at|for|cost at) ${N} a day (?:for|in|over) (an?|1|\\d{1,2}) (week|month|year)s?(?: cost)?`, "$1 dollars a day for $2 $3"],
  [`how much (?:do|would|will|can) i save (?:if i |by )(?:quit|stop|quitting|giving up|give up)(?: smoking)? (?:an? |1 )?pack(?: of cigarettes)? a day at ${N}(?: a pack| each)?(?: (?:a|in a) year)?|if i (?:quit|stop) smoking(?: a)? pack a day at ${N}(?: a pack)?,? how much (?:do|would|will) i save(?: (?:a|in a) year)?`, (all, a, b) => `${a ?? b} dollars a day for a year`],
  ["(?:if )?(?:i |we )?(?:drink|eat|smoke|use|walk|run|read|do|take)? ?(\\d{1,5}(?:\\.\\d+)?) ([a-z]+(?: (?:of )?[a-z]+)?) (?:a|per|every|each) (day|week),? how (?:many|much) (?:is that |do i (?:drink|eat|smoke|use|walk|run|read|do|take) )?(?:in |per )?an? (week|month|year)", "$1 $2 a $3 for a $4 how many"],
  ["(?:what(?:'s| is) )?(half|an? (?:third|quarter|fourth)|1/[2348]) of (an? (?:half|third|quarter|fourth|fifth|eighth)|1/[2-9])", (all, a, b) => { const as = text => ({ half: "1/2", third: "1/3", quarter: "1/4", fourth: "1/4", fifth: "1/5", eighth: "1/8" }[text.replace(/^an? /, "")] ?? text); return `${as(a)} of ${as(b)}`; }],
  ["(?:what(?:'s| is) )?(\\d{1,2})(?: degrees)? below(?: zero| 0)? (?:in|to) celsius", "-$1 fahrenheit to celsius"],
  [`(?:if )?(?:the )?(?:[a-z]+ )?[a-z]+(?:'s| is| are| costs?) ${N} (?:a|an|per) ${UNITS},? (?:how much|what)(?:'s| is| are| does| do| would| will)? (?:for |is |are |it for )?${D} ${UNITS}(?: cost| be)?(?: of [a-z]+)?`, (all, price, unit, many, other) => (unit.replace(/s$/, "") === other.replace(/s$/, "") ? `how much is ${many} ${other.replace(/s$/, "")}s at ${price}` : all)],
  [`buy (?:1|one) ,? ?get (?:1|one) (free|half off|half price|\\d{1,2}% off) ${N}`, "buy 1 get 1 $1 on $2"],
  [`(?:i )?(?:got |get |had )?(?:a )?(?:raise |pay raise |went )?(?:from )${N}(?: (?:an?|1) (?:hour|year|month))? to ${N}(?: (?:an?|1) (?:hour|year|month))?,? (?:what|how (?:much|many)) percent(?:age)?(?: (?:raise|increase|more))?(?: is)?(?: that| it)?`, "went from $1 to $2 what percent increase"],
  [`(?:what(?:'s| is| are) |how (?:much|many) is )?(?:the )?${D} dozen(?: [a-z]+)?`, "$1 * 12"],
  ["bogo (free|half off|50% off) [$€£]?(\\d+(?:\\.\\d+)?)(?: dollars?)?", "bogo $1 on $2"],
  ["(?:what(?:'s| is) |how much is |convert )?(half|quarter|3/4|1/2|1/4|\\d{1,2} (?:1/2|1/4|3/4))(?: of)?(?: an?)? (miles?|pounds?|lbs?|ounces?|oz|inch(?:es)?|liters?|gallons?|kilos?|kg|hours?|acres?) (?:in|to|into) ([a-z ]{1,12})", (all, part, unit, to) => { const [big, rest] = / /.test(part) ? part.split(" ") : [0, part]; return `${Number(big) + { half: .5, quarter: .25, "3/4": .75, "1/2": .5, "1/4": .25 }[rest]} ${unit} to ${to}`; }],
  ["(?:what(?:'s| is) |find )?(?:the )?hypotenuse (?:of|for|with|if the sides are)(?: an?)?(?: triangle)?(?: with)?(?: sides| legs)?(?: of)? (\\d{1,4}(?:\\.\\d+)?) (?:and|by|,) ?(\\d{1,4}(?:\\.\\d+)?)", "hypotenuse of a right triangle with sides $1 and $2"],
  ["(?:what(?:'s| is) )?(?:the )?perimeter of (?:an? |my |the )?(?:(\\d{1,4}(?:\\.\\d+)?) (?:by|x) (\\d{1,4}(?:\\.\\d+)?)(?: (?:foot|feet|ft))? (?:room|yard|garden|rectangle|bed|fence|lot|field)|(?:room|yard|garden|rectangle|bed|fence|lot|field)(?: that is| which is)? (\\d{1,4}(?:\\.\\d+)?) (?:by|x) (\\d{1,4}(?:\\.\\d+)?)(?: (?:foot|feet|ft))?)", (all, a, b, c, d) => `perimeter of a rectangle ${a ?? c} by ${b ?? d}`],
  [`(?:what )?(?:if i |if we |i )?(?:put|save|invest)(?: in)? ${N} (?:a|per|every|each) (week|month)(?: in| away| aside)? at (\\d{1,2}(?:\\.\\d+)?)%(?: interest)? for (\\d{1,2}) years?(?:,? (?:how much|what) .{0,24})?`, "save $1 a $2 at $3% for $4 years"],
  [`(?:how much is |what(?:'s| is) |convert )(\\d{1,4}) ?(?:g|grams)(?: of)? ([a-z -]{3,20}) in cups`, "$1 g of $2 in cups"],
];
