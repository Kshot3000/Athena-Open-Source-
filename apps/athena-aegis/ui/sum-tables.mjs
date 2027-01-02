/**
 * SUM-REAL-1: questions whose answer stands on a label or in a chart: a stick
 * of butter in grams, a shoe size over there, what a space heater costs a
 * night, a million seconds. Pure words, no DOM.
 */
import { kept } from "./kept-pattern.mjs";

const D = "(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?|\\.\\d+)", num = text => Number(String(text).replaceAll(",", "")), whole = words => kept(`^(?:${words})$`);
const neat = (value, places = 1) => value.toLocaleString("en-US", { maximumFractionDigits: places });
const WHAT = "(?:(?:so|and) )?(?:how (?:much|many|big|long) (?:is|are)|what(?:'s| is| are)|convert)? ?";

// ---- Butter, a shot ------------------------------------------------------------------------
// A US stick: 1/4 pound, as it stands on the paper.
const STICK = { grams: [113.4, "grams"], g: [113.4, "grams"], tablespoons: [8, "tablespoons"], tbsp: [8, "tablespoons"], teaspoons: [24, "teaspoons"], cups: [.5, "cup"], cup: [.5, "cup"], ounces: [4, "ounces"], oz: [4, "ounces"], pounds: [.25, "pound"], ml: [118, "ml"] };
function butter(said) {
  const IN = "(grams|g|tablespoons|tbsp|teaspoons|cups?|ounces|oz|pounds|ml)", COUNT = "(an?|one|half an?|\\d{1,2}(?:\\.\\d+)?|1/2|\\d{1,2} 1/2)";
  const m = whole(`${WHAT}${COUNT} sticks?(?: of (?:butter|margarine))?(?: (?:in|to|into) ${IN})?`).exec(said), other = m ? null : whole(`how (?:many|much) ${IN}(?: of butter)?(?: (?:is|are|in))+ ${COUNT} sticks?(?: of (?:butter|margarine))?`).exec(said);
  if (!m && !other || m && !m[2] && !/butter|margarine/.test(said) || !/butter|margarine/.test(said) && !m?.[2] && !other) return ""; const count = m ? m[1] : other[2], into = (m ? m[2] : other[1]) ?? "";
  const n = /^half|^1\/2$/.test(count) ? .5 : /^an?$|^one$/.test(count) ? 1 : / 1\/2$/.test(count) ? num(count.split(" ")[0]) + .5 : num(count); if (!(n > 0 && n < 50)) return "";
  const name = `${n === .5 ? "Half a stick" : n === 1 ? "A stick" : `${neat(n)} sticks`} of butter ${n > 1 ? "are" : "is"}`, each = STICK[into], out = each && each[0] * n;
  const all = `${neat(113.4 * n, 0)} grams, ${neat(8 * n)} tablespoons, ${n === 1 ? "half a cup" : n === .5 ? "a quarter of a cup" : n === 2 ? "1 cup" : `${neat(n / 2, 2)} cups`} or ${neat(4 * n)} ounces`;
  return each && !/^cup|^pound/.test(each[1]) ? `${name} **${neat(out, out > 20 ? 0 : 1)} ${each[1]}**. That is ${n === .5 ? "a quarter of a cup" : n === 1 ? "half a cup" : n === 2 ? "1 cup" : `${neat(n / 2, 2)} cups`}.` : `${name} ${all}.`;
}
function shot(said) {
  const m = whole("how (?:many|much) (ml|milliliters?|ounces?|oz|tablespoons?)(?: of (?:alcohol|liquor|whiskey|vodka|tequila))?(?: (?:is|are|in|there))+ (?:an? |one |1 )?(double )?shots?(?: of (?:alcohol|liquor|whiskey|vodka|tequila|espresso))?|(?:how (?:big|much) is|what(?:'s| is)) (?:an? )?(double )?shot (?:in (ml|ounces|oz|tablespoons)|of (?:alcohol|liquor|whiskey|vodka|tequila)|glass)").exec(said); if (!m) return "";
  if (/espresso/.test(said)) return "A shot of espresso is about **30 ml**, 1 ounce. A double is about 60 ml."; const two = m[2] || m[3] ? 2 : 1;
  return `A ${two > 1 ? "double " : ""}US shot is **${two * 1.5} ounces**, about ${two > 1 ? 89 : 44} ml or ${two * 3} tablespoons. In the UK a ${two > 1 ? "double is 50 ml" : "single is 25 ml"}, in some bars ${two > 1 ? 70 : 35}.`;
}

// ---- Shoes and clothes ------------------------------------------------------------------------
// What the charts of Nike, Adidas and Zappos give, from the smaller to the bigger one.
const MEN = { 6: [38.5, 39], 7: [40, 40], 8: [41, 41], 9: [42, 42.5], 10: [43, 44], 11: [44, 45], 12: [45, 46], 13: [46, 47.5], 14: [47, 48.5] }, WOMEN = { 5: [35, 35.5], 6: [36, 36.5], 7: [37, 38], 8: [38, 39], 9: [39, 40.5], 10: [40, 42], 11: [41, 43], 12: [42, 44] };
const range = ([low, high]) => (low === high ? neat(low) : `${neat(low)} to ${neat(high)}`);
function sized(table, size) { if (table[size]) return table[size]; const low = table[Math.floor(size)], high = table[Math.ceil(size)]; return size % 1 === .5 && low && high ? [(low[0] + high[0]) / 2, (low[1] + high[1]) / 2].map(n => Math.round(n * 2) / 2) : null; }
function shoes(said, asks) {
  const WHO = "(men'?s?|mens|man's|women'?s?|womens|woman's|ladies|guys)", PLACE = "(?:european|europe|eu|euro|italian|german|french|spanish)(?: (?:size|sizes|sizing))?", UK = "(?:uk|british|england|english)(?: (?:size|sizes|sizing))?"; let m, who = "", size = 0, uk = false;
  if ((m = whole(`what(?:'s| is) (?:my|a) (?:shoe )?size in (?:(${UK})|${PLACE}),? (?:if )?(?:i'm|i wear|i am) (?:an? )?(?:${WHO} )?(?:size )?(\\d{1,2}(?:\\.5)?)(?: ${WHO})?`).exec(said))) { uk = !!m[1]; who = m[2] ?? m[4] ?? ""; size = num(m[3]); }
  else if ((m = whole(`${WHAT}(?:an? |my )?(?:us |american )?(?:(?:size|shoe size) )?(?:${WHO} )?(?:size )?(\\d{1,2}(?:\\.5)?)(?: in)?(?: ${WHO})?(?: (?:shoes?|boots?|sneakers))?(?: size)? (?:in|to|into) (?:an? )?(?:(${PLACE})|(${UK}))`).exec(said))) { who = m[1] ?? m[3] ?? ""; size = num(m[2]); uk = !!m[5]; if (!/shoe|boot|sneaker|size/.test(said) && !who) return ""; }
  else if ((m = whole(`(?:and |what about |how about )*(?:for )?(?:an? |my )?(?:size )?(?:${WHO}|(?:${WHO} )?(?:size )?(\\d{1,2}(?:\\.5)?)(?: ${WHO})?)(?: size)?`).exec(said))) {
    const last = asks.slice(-2).reverse().find(ask => whole(`.*\\d.* (?:in|to|into) (?:an? )?(?:${PLACE}|${UK})`).test(ask) && /shoe|boot|sneaker|size|men|ladies|guys/.test(ask)); if (!last) return "";
    size = num(m[3] ?? /\d{1,2}(?:\.5)?/.exec(last)[0]); who = m[1] ?? m[2] ?? m[4] ?? kind(last); uk = whole(`.* ${UK}`).test(last);
  } else return "";
  function kind(text) { return kept(`\\b${WHO}`).exec(text)?.[0] ?? ""; }
  const her = /^(?:wom|lad)/.test(who), his = who && !her, END = " Makers differ by about half a size, so go by the brand's own chart or the centimeters on the label.";
  const one = (women) => { const table = women ? WOMEN : MEN, out = sized(table, size); return !out ? "" : uk ? range([size - (women ? 2.5 : 1), size - (women ? 2 : .5)]) : range(out); };
  const name = uk ? "UK" : "European", mens = one(false), womens = one(true);
  if (his) return mens && `A US men's ${neat(size)} is about a **${name} ${mens}**.${END}`; if (her) return womens && `A US women's ${neat(size)} is about a **${name} ${womens}**.${END}`;
  return [mens && `A US men's ${neat(size)} is about a **${name} ${mens}**`, womens && `${mens ? "a" : "A US"} women's ${neat(size)} about a **${womens}**`].filter(Boolean).join(", ") + (mens || womens ? `.${END}` : "");
}
const CLOTHES = { "extra small": ["0 to 2", "32 to 34"], xs: ["0 to 2", "32 to 34"], small: ["4 to 6", "34 to 36"], medium: ["8 to 10", "38 to 40"], large: ["12 to 14", "42 to 44"], xl: ["16 to 18", "46 to 48"], "extra large": ["16 to 18", "46 to 48"] };
function clothes(said) {
  const SIZE = `(${Object.keys(CLOTHES).sort((a, b) => b.length - a.length).join("|")})`, m = whole(`(?:what|which)(?: number)? size (?:is|are) (?:an? )?(women'?s |men'?s )?${SIZE}(?: in)?(?: (?:women'?s|men'?s))?(?: (?:in )?(?:numbers?|us))?|what number (?:size )?is (?:an? )?(women'?s |men'?s )?${SIZE}|(?:what(?:'s| is) )?(?:an? )?(women'?s |men'?s )?${SIZE} in numbers?`).exec(said); if (!m) return "";
  const size = m[2] ?? m[4] ?? m[6], [her, his] = CLOTHES[size]; return `**${size.length < 3 ? size.toUpperCase() : size[0].toUpperCase() + size.slice(1)}** in the US is mostly a women's **${her}**, and a men's chest of **${his} inches**. Every brand cuts a little differently, so measure and look at its own chart.`;
}

// ---- Big times, the speed of sound ------------------------------------------------------------------
const LONG = { second: 1, minute: 60, hour: 3600, day: 86400 }, BIG = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
function bigTime(said, asks) {
  if (/^(?:(?:and|what about|how about) )*(?:an? |\d+ )?(?:\d{4,}|thousand|million|billion|trillion) \w+$/.test(said) && /^(?:how|what).*(?:illion|thousand|\d{4,}) (?:second|minute|hour|day)s?$/.test(asks.at(-1) ?? "")) said = `how long is ${said.replace(/^(?:(?:and|what about|how about) )+/, "")}`;
  const m = whole(`(?:how (?:much|long|many (days|weeks|months|years|hours))(?: time)?(?: (?:is|are|in|there))+|what(?:'s| is)) (?:an? |1 )?(${D} ?)?(thousand|million|billion|trillion)? ?(seconds?|minutes?|hours?|days?)(?: (?:in|to) (days|weeks|months|years|hours))?`).exec(said), plain = m && !m[4] ? num(m[3] ?? 0) : 0; if (!m || !m[4] && plain < 1000) return "";
  const count = m[4] ? (m[3] ? num(m[3]) : 1) * BIG[m[4]] : plain, unit = m[5].replace(/s$/, ""), all = count * LONG[unit], days = all / 86400, years = days / 365.2425, wanted = m[1] ?? m[6]; if (!(all > 3600)) return "";
  const FORMS = { hours: all / 3600, days, weeks: days / 7, months: years * 12, years }, say = word => `${neat(FORMS[word], FORMS[word] < 100 ? 1 : 0)} ${word}`;
  const best = wanted ?? (years >= 1.5 ? "years" : days >= 2 ? "days" : "hours"), also = best === "years" ? days < 1e6 && say("days") : best === "days" ? (years > .8 ? say("years") : days > 60 ? say("months") : say("weeks")) : ""; 
  return `About **${say(best)}**${also && wanted !== best ? `, or ${also}` : ""}.`;
}
function mach(said) {
  const m = whole(`(?:how fast is|what(?:'s| is)|how (?:many (?:mph|miles an hour)|much) is) mach ${D}(?: (?:in|to) (?:mph|miles (?:an|per) hour|kph|km/h))?`).exec(said), n = m ? num(m[1]) : 0; if (!(n > 0 && n < 40)) return "";
  return `Mach ${neat(n, 2)} is about **${neat(Math.round(n * 761 / 10) * 10, 0)} mph** (${neat(Math.round(n * 1225 / 10) * 10, 0)} km/h) at sea level${n === 1 ? ", the speed of sound" : `, ${neat(n, 2)} times the speed of sound`}. High up, where jets fly, the air is colder and it is about ${neat(Math.round(n * 660 / 10) * 10, 0)} mph.`;
}

// ---- What something costs to leave on -------------------------------------------------------------------
// Usual figures on the label. US Department of Energy, "Estimating Appliance and Home Electronic Energy Use".
const USES = [[/space heater|electric heater|little heater/, 1500, "most space heaters on high"], [/window (?:ac|air conditioner|unit)|small ac|portable ac/, 1000, "a window unit"], [/central air|central ac|air conditioner|air conditioning|\bac\b|a\/c/, 3500, "central air while it runs"], [/ceiling fan/, 50, "a ceiling fan"], [/box fan|\bfan\b/, 60, "a box fan"], [/electric blanket|heated blanket|heating pad/, 100, "an electric blanket"], [/christmas lights/, 50, "a few strings of LED lights"], [/\btv\b|television/, 100, "a big flat TV"], [/(?:gaming )(?:pc|computer)/, 400, "a gaming PC in a game"], [/laptop/, 50, "a laptop"], [/computer|\bpc\b/, 150, "a desktop computer"], [/dehumidifier/, 500, "a dehumidifier"], [/humidifier/, 40, "a humidifier"], [/air purifier/, 50, "an air purifier"], [/hot tub|jacuzzi/, 3000, "a hot tub while it heats"], [/electric oven|\boven\b/, 2500, "an electric oven while it heats"], [/light ?bulb|\blights?\b|\blamp\b/, 9, "one LED bulb"]];
const RUN = "(?:how much (?:does it|would it|will it|is it to|to)? ?(?:cost )?(?:me )?(?:to )?(?:run|leave|use|keep)|what does it cost to (?:run|leave|use)) (?:an? |my |the |our )?([a-z/ ]{2,24}?)(?: on| running| plugged in)?", RUNS = "how much (?:does|would|will) (?:an? |my |the |our )?([a-z/ ]{2,24}?) cost (?:me )?to (?:run|leave on|use|keep on)", FOR = "(?: (?:for )?(all night(?: long)?|overnight|all day(?: long)?|all month|(?:every|each|a|per) (?:night|day)|(?:an?|\\d{1,3}(?:\\.\\d+)?) hours?(?: (?:a|per|each|every) (?:day|night))?|(?:an?|\\d{1,2}) days?|24/7|a month|a week))?(?: for (?:an?|1|one|the whole) (week|month))?";
// A load: what the same DOE page and the labels give for one round.
const LOADS = [[/dryer/, 3, "an electric dryer"], [/dish ?washer/, 1.2, "a dishwasher"], [/washer|washing machine|laundry/, .5, "a washer, more with hot water"]];
function load(said) {
  const m = /^(?:(?:how much|what) (?:does|would|will|is) (?:it cost to (?:run|do) )?(?:an? |one |1 |my |the )?(?:load (?:of|in|in the|on the) )?(.{5,28}?)(?: (?:load|cycle))?(?: cost)?(?: (?:to run|per load|a load|cost))*)$/.exec(said), use = m && /load|cycle|run/.test(said) && LOADS.find(([name]) => name.test(m[1])); if (!use) return "";
  return `About **${neat(use[1] * 19, 0)} cents a load** for power. That counts ${use[1]} kilowatt hours, usual for ${use[2]}, at 19 cents each, about what homes in the US pay.`;
}
function costs(said, asks, base, price = "") {
  const read = text => { const m = whole(`${RUN}${FOR}`).exec(text) ?? whole(`${RUNS}${FOR}`).exec(text), use = m && USES.find(([name]) => name.test(m[1])); return use ? { use, name: m[1], time: m[2] ?? "", long: m[3] ?? "" } : null; };
  let ask = read(said), cents = price;
  if (!ask) {
    const PRICE = "(?:(?:and|if|at|my|our|the|power|electricity|it|is|costs|about|i pay) )*(?:\\$?(0?\\.\\d+)|(\\d{1,2}(?:\\.\\d+)?) ?(?:cents?|c))(?: (?:a|per) (?:kwh|kilowatt[ -]?hour))?"; let turn = null;
    for (const line of [...asks.slice(-3), said]) { const own = read(line); if (own) { ask = own; cents = ""; turn = null; continue; } if (!ask) continue; const price = whole(PRICE).exec(line), time = whole(`(?: (?:and|what about|how about|what if it's|if it's on|or))*${FOR}`).exec(` ${line}`), other = /^(?:and|what about|how about) (?:an? |my |the )?([a-z ]{2,24})$/.exec(line), use = other && USES.find(([name]) => name.test(other[1])); turn = null;
      if (price && num(price[1] ?? price[2]) * (price[1] ? 100 : 1) >= 3 && num(price[1] ?? price[2]) * (price[1] ? 100 : 1) <= 99) { cents = price[1] ? String(num(price[1]) * 100) : price[2]; turn = line; } else if (time && (time[1] || time[2])) { ask = { ...ask, time: time[1] ?? ask.time, long: time[2] ?? "" }; turn = line; } else if (use) { ask = { ...ask, use, name: other[1] }; turn = line; } }
    if (!ask || turn !== said) return "";
  }
  const { use, name, long } = ask, hot = /heater|blanket|pad/.test(name); let time = ask.time; if (/^(?:a month|a week|all month)$/.test(time) && !long) return costs(`how much does it cost to run a ${name} ${hot ? "8" : "24"} hours a day for a ${/week/.test(time) ? "week" : "month"}`, [], base, cents);
  const night = /night/.test(time), every = /every|each|^a (?:night|day)|^per| (?:a|per|each|every) (?:day|night)$/.test(time) || !!long, whole24 = /all day|24|^(?:every|each|a|per) day$/.test(time), days = /^(an?|\d+) days?$/.exec(time);
  const hours = days ? (/^a/.test(days[1]) ? 24 : num(days[1]) * 24) : /^\d/.test(time) && !/^24\/7/.test(time) ? num(/[\d.]+/.exec(time)[0]) : /^an? hour/.test(time) ? 1 : whole24 ? 24 : night ? 8 : 1;
  const out = base(`how much does it cost to run a ${use[1]} watt ${name} for ${hours} hour${hours === 1 ? "" : "s"}${every ? ` a day` : ""}${cents ? ` at ${cents} cents` : ""}`); if (!out) return "";
  return `${!time ? out.replace(/^About \*\*(.+?)\*\*/, "About **$1 an hour**") : out} I count ${neat(use[1], 0)} watts, like ${use[2]}${night && !/^\d/.test(time) ? ", and 8 hours for a night" : ""}. The label on yours has the real figure.`;
}

export const tableSum = (said, asks, base) => butter(said) || shot(said) || shoes(said, asks) || clothes(said) || bigTime(said, asks) || mach(said) || load(said) || costs(said, asks, base);
