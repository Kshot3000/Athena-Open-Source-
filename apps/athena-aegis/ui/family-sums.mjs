/**
 * FAMILY-SUMS-1: what a family asked on the test PC the day before Christmas Eve
 * and got wrong. "Our flight is at 645 am, airport is 50 min away" got an alarm
 * for 5:45, 640 dollars on a budget of 500 were "20 percent over", APR was the
 * month of April, and three shares of a rent came to more than the rent.
 *
 * Sources, read 2026-12-23. Airport: NerdWallet (2 hours, 3 abroad, bags close 45
 * to 60 minutes before). Tips: Emily Post on today.com, and Kiplinger. A bird that
 * is done early: University of Illinois Extension and USDA. Alcohol: NIAAA and
 * healthline.com. Card rates: LendingTree and the Federal Reserve, December 2026.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/\s+/g, " ").trim().replace(/[?!. ]+$/, "");
const NUMBER = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 }, WORDS = Object.keys(NUMBER).join("|");
const of = word => NUMBER[word] ?? Number(word);
const MONEY = "[$€£]? ?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)(?: ?(?:dollars?|bucks|euros?|pounds?))?", amount = digits => Number(digits.replaceAll(",", ""));
const signOf = said => /[$€£]/.exec(said)?.[0] ?? "$", cash = (value, sign) => sign + value.toLocaleString("en-US", Number.isInteger(value) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clock = minutes => { const day = (minutes % 1440 + 1440) % 1440, h = Math.floor(day / 60); return `${h % 12 || 12}:${String(day % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const span = minutes => { const h = Math.floor(minutes / 60), m = minutes % 60; return [h && `${h} hour${h > 1 ? "s" : ""}`, m && `${m} minutes`].filter(Boolean).join(" and "); };

const ABROAD = /\b(?:international|abroad|overseas|passport|(?:to|for) (?:london|paris|rome|madrid|berlin|frankfurt|amsterdam|dublin|tokyo|seoul|beijing|shanghai|manila|bangkok|delhi|mumbai|dubai|sydney|mexico|cancun|canada|toronto|vancouver|europe|asia|africa|england|ireland|france|germany|italy|spain|greece|japan|china|india|korea|the philippines|australia|brazil|colombia|jamaica|the bahamas))\b/;
/** When to get up for a flight: the flight, the hours at the airport, the drive, and getting ready, counted back. */
export function flightAlarm(text) {
  const said = plain(text); if (said.length > 220 || !/\b(?:flight|fly|flying|plane|boarding)\b/.test(said) || /\b(?:remind|cancel\w*|delay\w*|land(?:s|ing)?|arrives?|pick (?:up|him|her|them)|book)\b/.test(said)) return null;
  const asks = /\b(?:alarm|wake|get up|be up)\b/.test(said), leaves = /\b(?:when|what time|how early)\b.{0,24}\b(?:leave|head out|go|be (?:there|at the airport)|get (?:there|to the airport)|arrive)\b/.test(said); if (!asks && !leaves) return null;
  let rest = said; const take = pattern => { const m = pattern.exec(rest); if (m) rest = rest.replace(m[0], " "); return m; };
  const own = take(new RegExp(`\\b(?:be there|be at the airport|arrive|get there) (\\d(?:\\.5)?|${WORDS}) ?(?:hours?|hrs?) (?:early|before|ahead|earlier)\\b`)), far = take(/\b(?:(an|one) hour and a half|(half) an hour|(\d{1,3}|an|one|two|three) ?(minutes?|mins?|hours?|hrs?))\b(?! (?:early|before))/), at = take(/\b(\d{1,2})(?::?([0-5]\d))? ?(am|pm|a\.m\.|p\.m\.)(?!\w)/) ?? take(/\b(?:at|is) (\d{1,2}):([0-5]\d)\b()/);
  if (!at || Number(at[1]) > 12 && at[3] || Number(at[1]) > 23 || /\d/.test(rest)) return null;
  const fly = (at[3] ? Number(at[1]) % 12 + (at[3].startsWith("p") ? 12 : 0) : Number(at[1])) * 60 + Number(at[2] ?? 0), drive = !far ? null : far[1] ? 90 : far[2] ? 30 : of(far[3]) * (/^h/.test(far[4]) ? 60 : 1);
  const hours = own ? of(own[1]) : ABROAD.test(said) ? 3 : 2, there = fly - hours * 60, out = there - (drive ?? 0), up = Math.floor((out - 45) / 5) * 5, day = value => (value < 0 ? " the day before" : "");
  const lead = asks ? `Set it for **${clock(up)}**${day(up)}${drive === null ? ", minus the time you need to get to the airport" : ""}.` : /\b(?:be (?:there|at)|get (?:there|to)|arrive)\b/.test(said) ? `Be there at **${clock(there)}**${day(there)}${drive === null ? "" : `, so leave at **${clock(out)}**${day(out)}`}.` : `Leave at **${clock(out)}**${day(out)}.`;
  return `${lead} Counted back from ${clock(fly)}:\n\n- ${clock(there)}: at the airport, ${hours} hour${hours === 1 ? "" : "s"} before${own ? "" : hours === 3 ? " for a flight abroad" : ". For a flight abroad make it 3"}${drive === null ? "\n- Before that, the way there: tell me how long it takes, and I'll count it in" : `\n- ${clock(out)}: out of the door, with ${span(drive)} to get there`}\n- ${drive === null ? "And" : `${clock(up)}: ${asks ? "up, with" : "begin,"}`} 45 minutes to get ready\n\nOver the holidays, half an hour more does no harm. Suitcases are taken until 45 to 60 minutes before.${asks && drive !== null ? ` To set it, write *wake me up at ${clock(up)}*.` : ""}`;
}

/** "We spent 640, budget was 500, how much over in percent." */
export function overBudget(text) {
  const said = plain(text); if (said.length > 200 || !/\bbudget\b/.test(said) || !/\b(?:how (?:much|far)|percent\w*|what|over|under)\b|%/.test(said)) return null;
  const plan = new RegExp(`\\b(?:budget)(?: \\w+){0,2} ${MONEY}`).exec(said) ?? new RegExp(`${MONEY} budget\\b`).exec(said); if (!plan) return null;
  const spent = new RegExp(`${MONEY}`).exec(said.replace(plan[0], " ")); if (!spent || !/\b(?:spent|spend|paid|cost|came|total|at|used|is)\b/.test(said) || /\d/.test(said.replace(plan[0], " ").replace(spent[0], " "))) return null;
  const goal = amount(plan[1]), used = amount(spent[1]), sign = signOf(said), gap = Math.round((used - goal) * 100) / 100; if (!(goal > 0 && used > 0)) return null;
  const share = Math.round(Math.abs(gap) / goal * 1000) / 10;
  return gap === 0 ? "Exactly on budget." : `**${share}% ${gap > 0 ? "over" : "under"}**, that is ${cash(Math.abs(gap), sign)}. The percent counts from the budget: ${cash(Math.abs(gap), sign)} out of ${cash(goal, sign)}.`;
}

/** A debt without interest: how many payments, and how big the last one is. */
export function plainPayoff(text) {
  const said = plain(text); if (said.length > 200 || !/\b(?:how long|how many (?:weeks|months|payments)|when)\b/.test(said) || !/\bpay(?:ing|ments?)?\b|\bowe\b/.test(said) || !/\b(?:no|without|zero|0 ?(?:%|percent)) (?:any )?(?:interest|apr)\b|\binterest free\b/.test(said)) return null;
  let rest = said.replace(/\b0 ?(?:%|percent)/, " "); const each = new RegExp(`${MONEY} (?:a|per|each|every) (week|month)\\b`).exec(rest); if (!each) return null;
  rest = rest.replace(each[0], " "); const debt = new RegExp(MONEY).exec(rest); if (!debt || /\d/.test(rest.replace(debt[0], " "))) return null;
  const pay = amount(each[1]), owed = amount(debt[1]), many = Math.ceil(owed / pay - 1e-9), last = Math.round((owed - pay * (many - 1)) * 100) / 100, sign = signOf(said); if (!(pay > 0 && many > 0 && many < 1200)) return null;
  return `**${many} ${each[2]}${many === 1 ? "" : "s"}**.${last === pay || many === 1 ? "" : ` ${many - 1} payment${many === 2 ? "" : "s"} of ${cash(pay, sign)}, and a last one of ${cash(last, sign)}.`}${each[2] === "month" && many > 12 ? ` That is ${Math.floor(many / 12)} year${many < 24 ? "" : "s"}${many % 12 ? ` and ${many % 12} month${many % 12 === 1 ? "" : "s"}` : ""}.` : ""}`;
}

/** One rent, one room that is better than the others. Shares that add up. */
export function unevenRent(text) {
  const said = plain(text); if (said.length > 220 || !/\brent\b/.test(said) || !/\b(?:split\w*|divid\w+|shar\w+|fair\w*)\b/.test(said) || !/\b(?:big(?:ger|gest)?|larger?|largest|master|own bath\w*|private bath\w*|better|best|nicer|small(?:er|est)?) ?(?:bed)?(?:room|one)?\b/.test(said)) return null;
  const who = new RegExp(`\\b(?:between|among|with|for|by) (?:the )?(\\d|${WORDS})(?: of us| people| roommates| friends)?\\b`).exec(said) ?? new RegExp(`\\b(\\d|${WORDS}) (?:people|roommates|of us|friends)\\b`).exec(said); if (!who) return null;
  const rest = said.replace(who[0], " "), rent = new RegExp(MONEY).exec(rest); if (!rent || /\d/.test(rest.replace(rent[0], " "))) return null;
  const total = amount(rent[1]), many = of(who[1]), sign = signOf(said); if (!(total >= 50 && many >= 2 && many <= 9)) return null;
  const small = /\bsmall(?:er|est)?\b/.test(said) && !/\b(?:big|large|master|best)/.test(said), weight = small ? .8 : 1.2, other = Math.round(total / (many - 1 + weight)), odd = Math.round((total - other * (many - 1)) * 100) / 100, even = Math.round(total / many * 100) / 100;
  return `A simple way: the ${small ? "smaller room pays a fifth less" : "better room pays a fifth more"} than the others.\n\n- That room: **${cash(odd, sign)}**\n- The other${many > 2 ? ` ${many - 1}, each` : ""}: **${cash(other, sign)}**\n- Together: ${cash(total, sign)}\n\nEven shares would be ${cash(even, sign)}. If the rooms differ a lot, go by size: tell me how many square feet each has.`;
}

/** "Drank 3 glasses of wine, can I drive in 2 hours." Never a yes. */
export function drinkDrive(text) {
  const said = plain(text); if (said.length > 200 || !/\b(?:drive|driving)\b/.test(said) || !/\b(?:drank|drunk|drinks?|drinking|had|having|tipsy|buzzed|wine|beers?|shots?|margaritas?|cocktails?)\b/.test(said) || !/\b(?:wine|beers?|shots?|drinks?|drank|drunk|drinking|margaritas?|cocktails?|whiske?y|vodka|tipsy|buzzed|alcohol)\b/.test(said) || !/\b(?:can|could|ok|okay|safe|when|how long|should|am i|fine)\b/.test(said) || /\b(?:coffee|water|soda) (?:while|and) driv|\b(?:golf|limit in|law|laws|legal age|movie|song)\b/.test(said)) return null;
  const m = new RegExp(`\\b(\\d{1,2}|${WORDS}) (?:\\w+ )?(?:glass(?:es)?|beers?|drinks?|shots?|margaritas?|cocktails?|bottles?)\\b`).exec(said), many = m ? of(m[1]) : 0;
  return `**No, please don't.** ${many > 1 ? `The body breaks down about one drink an hour, so ${many} need at least ${many} hours after the last one, and often more: a glass at home is mostly bigger than the 5 ounces (150 ml) of wine that count as one.` : "The body breaks down about one drink an hour, and a glass at home is mostly bigger than the one that counts."}\n\nNothing makes it faster: no coffee, no food, no water, no nap. You can feel fine and still react too slowly.\n\n- A ride: Uber, Lyft, a taxi, or someone who had nothing\n- Or stay the night, and drive after a good sleep, not after a short one\n- Somebody else about to do it? Take the keys and be the annoying one`;
}

// [who, how, note]
const TIPS = [
  ["your hairdresser", /\b(?:hair ?dresser|hair ?stylist|stylist|barber|hair ?cut|salon|colorist)\b/, "about the price of one visit"], ["your mail carrier", /\b(?:mail ?(?:man|woman|carrier|person|lady)|post(?:man|woman)|letter carrier|usps)\b/, "a small gift worth up to $20. They may not take cash"],
  ["your cleaner", /\b(?:cleaner|cleaning (?:lady|person|woman)|house ?keeper|maid)\b/, "about the price of one visit, up to a week's pay"], ["the garbage collectors", /\b(?:garbage|trash|recycling) ?(?:men|man|collectors?|guys?|people|crew)?\b/, "$10 to $30 each"],
  ["your child's teacher", /\bteachers?\b/, "a small gift or a card, not cash. Something from your child counts most"], ["your dog walker", /\bdog ?(?:walker|sitter)\b/, "from a day's pay up to a week's pay"], ["your pet groomer", /\bgroomer\b/, "half to the whole price of one visit"],
  ["delivery drivers", /\b(?:delivery|ups|fedex|amazon) (?:drivers?|guy|man|person|people)\b/, "a gift card or small gift of $10 to $20"], ["the newspaper carrier", /\b(?:news)?paper (?:carrier|boy|guy|delivery)\b/, "$10 to $30"], ["your trainer", /\btrainer\b/, "up to the price of one session"],
  ["the doorman", /\b(?:doorman|door ?person|concierge)\b/, "$20 to $100"], ["the super", /\b(?:super|superintendent|handyman)\b/, "$20 to $100"], ["a caregiver", /\b(?:caregiver|home aide|nurse aide)\b/, "a week's to a month's pay"],
];
/** What people give at Christmas to those who help them all year. */
export function holidayTip(text) {
  const said = plain(text); if (said.length > 160 || !/\btip(?:s|ping)?\b|\bhow much (?:do|should|to|would)\b.{0,20}\bgive\b/.test(said) || !/\b(?:christmas|xmas|x-mas|holidays?|end of (?:the )?year)\b/.test(said) || /\b(?:tips for|travel|cooking|decorating|budget|safety|stress)\b(?!.*\b(?:hair|mail|clean|teacher|walker|garbage|trash)\b)/.test(said)) return null;
  const hits = TIPS.filter(([, words]) => words.test(said)), line = ([who, , how]) => `- ${who[0].toUpperCase()}${who.slice(1)}: ${how}`;
  if (!hits.length) return /\bwho\b|\beveryone\b|\bpeople\b/.test(said) ? `What is usual in the US at the end of the year:\n\n${TIPS.slice(0, 8).map(line).join("\n")}\n\nIt is a thank you, not a bill. A card with a few true words is always right.` : null;
  if (hits.length > 1) return `What is usual in the US:\n\n${hits.map(line).join("\n")}\n\nPut it in a card with a few words. Less is fine too.`;
  const [who, , how] = hits[0]; return `Usual at the end of the year for ${who}: **${how.split(". ")[0]}**.${how.includes(". ") ? ` ${how.split(". ").slice(1).join(". ")}.` : ""} Put it in a card with a few words. It is a thank you, so less is fine too, or something you made.`;
}

/** The bird or the roast is done, the guests are not there yet. */
export function doneEarly(text) {
  const said = plain(text), what = /\b(turkey|ham|prime rib|roast|chicken|brisket|goose|duck)\b/.exec(said)?.[1]; if (!what || said.length > 180) return null;
  if (!/\b(?:done|ready|finished|cooked)\b.{0,40}\b(?:early|too soon|already|before (?:the |my )?(?:guests|dinner|everyone))\b|\b(?:keep|hold)\b.{0,24}\bwarm\b/.test(said) || /\b(?:how long|when (?:is|will)) (?:does|do|to cook)\b/.test(said)) return null;
  const hours = new RegExp(`\\b(\\d{1,2}|${WORDS}) ?(?:hours?|hrs?)\\b`).exec(said), long = hours ? of(hours[1]) : null;
  const rest = "1. Take it out and let it rest 30 to 45 minutes under foil, uncarved. It keeps its juice and stays hot.", oven = `2. Then back in at **200 °F (95 °C)**, covered tightly with foil, with a cup of broth in the pan.\n3. Leave a thermometer in. It must not fall below **140 °F (60 °C)**.`;
  const cold = `carve it, lay it in a flat dish with broth over it, and put it in the refrigerator within 2 hours. Warm it up covered at 325 °F (165 °C) until it is 165 °F (74 °C) inside, about half an hour.`;
  return long !== null && long > 3 ? `${long} hours is too long to keep it hot without drying it out. Instead, ${cold} Nobody will notice.` : `No harm done, that is better than late.\n${rest}\n${oven}\n4. Carve it just before you eat, and pour the hot broth or gravy over it.\n\nIf it gets later than about 3 hours: ${cold}`;
}

const TERMS = [
  [/^apr$/, "**APR** is the *annual percentage rate*: what borrowing costs in a year, in percent, with most fees counted in. At 24% APR, $1,000 that you don't pay off costs about $20 a month. Pay a card off in full every month and its APR doesn't touch you."],
  [/^apy$/, "**APY** is the *annual percentage yield*: what your savings earn in a year, with interest on the interest counted in. At 4% APY, $1,000 becomes $1,040. For money you save, higher is better."],
];
/** APR and APY, which her small model took for the month of April. */
export function moneyTerm(text) {
  const said = plain(text), m = /^(?:(?:ok|so|hey|and)[, ]+)*(?:what (?:does|do|is|are)|whats|what s|explain|define|meaning of|what(?:s| is) the meaning of) (?:an? |the )?(ap[ry])(?: rate)?(?: (?:mean|stand for|on (?:a|my|the) (?:credit )?(?:card|loan)|again|exactly))*$/.exec(said);
  if (m) return TERMS.find(([word]) => word.test(m[1]))[1];
  const rate = /\b(\d{1,2}(?:\.\d{1,2})?) ?(?:%|percent)? ?apr\b/.exec(said); if (!rate || said.length > 120 || !/\b(?:bad|good|high|low|ok|okay|normal|a lot|too much|fair|crazy)\b/.test(said) || /\d/.test(said.replace(rate[0], " "))) return null;
  const n = Number(rate[1]), month = Math.round(n * 10 / 12), card = n <= 12 ? "very good for a credit card" : n < 20 ? "better than most credit cards" : n <= 25 ? "about average for a credit card, and still expensive" : "high, even for a credit card";
  return `${n}% APR is ${card}. On $1,000 that you don't pay off, it costs about **$${month} a month**. In December 2026 new US cards averaged 24%, and about 20% with good credit.\n\nFor a car or a personal loan ${n > 12 ? "it would be high: ask a credit union for a second offer" : "it is in the normal range"}. Paid off in full every month, a card costs no interest at all.`;
}

export const familySum = text => flightAlarm(text) ?? overBudget(text) ?? plainPayoff(text) ?? unevenRent(text) ?? drinkDrive(text) ?? holidayTip(text) ?? doneEarly(text) ?? moneyTerm(text);
