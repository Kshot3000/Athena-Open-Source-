/**
 * QUICK-NEXT-1: the second question about a figure, a day, a word or a phrase.
 * "How many days until March 14", "and Christmas", "what day is that". "30% off
 * 89.99", "plus 8% tax", "2 of them". "How do you spell necessary", "what does it
 * mean". The app answers such things exactly; the short second question matched
 * nothing and went to her model, which has to work it out in its head.
 *
 * It is said again as a whole question, and only one the app really answers
 * (`answers`) takes its place. Pure words, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName, properName } from "./proper.mjs";
import { startsOver } from "./page-next.mjs";
import { parseChance } from "./chance.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:ok|okay|so|cool|thanks|thank you|great|hmm|well|now|please|athena)[,.! ]+)*/i, TAIL = /(?:[, ]+(?:please|thanks|instead|though|too)|, then)*[?.!\s]*$/i;
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)", WEEKDAY = "(?:next |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)day", FEAST = "(?:christmas(?: eve| day)?|xmas|thanksgiving(?: day)?|halloween|easter(?: sunday)?|new year'?s(?: eve| day)?|valentine'?s(?: day)?|mother'?s day|father'?s day|memorial day|labor day|independence day|the fourth of july|4th of july|st\\.? patrick'?s day|spring|summer|fall|winter)";
const DATE = `(?:${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? (?:19|20)\\d\\d)?|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?|(?:the )?\\d{1,2}(?:st|nd|rd|th)|${FEAST}|${WEEKDAY})`, DATES = new RegExp(`\\b${DATE}(?![\\w/])`, "gi");
const AND = "(?:(?:and|or|but) )?(?:(?:what|how) about |what if (?:it's |it is |it was |i make )?|make it |make that |try )?", FULL_DAY = /\b(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, ([A-Z][a-z]+ \d{1,2}, \d{4})/;
const NEW_DATE = new RegExp(`^${AND}(?:until |till |to |on |for )?(?:(?:my|our|his|her|their|the|[a-z]+'s) [a-z' ]{2,30}?(?:,| on| is on| is)? )?(${DATE})$`, "i"), THAT_DAY = /^(?:and |so )?(?:what|which) (?:day(?: of the week)?|weekday) (?:is|was|will|does) (?:that|it|this)(?: be| fall on)?$/i, UNTIL_THEN = /^(?:and |so )?how (?:many (days|weeks|months)|(?:long|far)) (?:is it |are there |away is )?(?:until |till |to |from now (?:until |to )?)?(?:then|that|that day|it)(?: be)?$|^(?:and |so )?how many (weeks|months)(?: is it| are there)?$/i, WEEKENDS = /^(?:and |so )?how many weekends(?: (?:is (?:that|it)|are there|are left|do i have|until then|before then|till then))*$/i;
const AMOUNT = "([$€£]?\\d[\\d,]*(?:\\.\\d+)?) ?(%|percent)?", NEW_NUMBER = new RegExp(`^${AND}(?:in |for |with |at |on |is )?${AMOUNT}((?: [a-z]+){0,3})$`, "i");
const TAX = /^(?:(?:and|but|what about|how about|what if you add|add)(?: with)? |with |plus )+(?:the |a )?(?:sales )?(?:(\d[\d.]*) ?(?:%|percent) )?(?:sales )?tax(?: of (\d[\d.]*) ?(?:%|percent))?(?: (?:on (?:it|that|top)|added))?$/i, TIMES = /^(?:(?:and|what about|how about|what if i (?:buy|get)) )*(?:for )?(\d{1,3}|two|three|four|five|six|ten) of (?:them|those|these|it)$/i;
const SAVED = /^(?:and |so )?how much (?:do|did|would|will|am) i (?:save|saving)(?: (?:with|on) (?:that|it))?$|^what(?:'s| is) the (?:saving|savings|discount)$/i, PERIOD = /^(?:and |so )?(?:(?:what|how) (?:about|much is that|is that) )?(?:in |for |per |a |an |each |every )+(hour|day|week|month|year)$/i;
const UNIT = /^(?:and |or )?(?:(?:what|how) about |what(?:'s| is) (?:that|it) |how much is (?:that|it) )?(?:in )?((?:fluid |square |cubic )?[a-z]{2,14})$/i, HOW_MANY = /^(?:and |so )?how many ((?:fluid |square |cubic )?[a-z]{2,14}) (?:is|are|would|does) (?:that|it|this)(?: be| make)?$/i;
const NUMBERS = { two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 }, PLACE = /\b(?:time (?:is it|of day is it)?(?: right now| now)? ?in|time in) ([\p{L} .'-]+?)(?: right now| now| when .+)?$/iu, NEW_PLACE = /^(?:and |what about |how about |or )+(?:in )?(\p{Lu}[\p{L} .'-]+)$/u;
const THERE = /^(?:and |so )?(?:(?:when|if) it(?:'s| is) (.{1,12}?) here,? what time (?:is it|will it be|would it be) (?:there|in .+)|what time (?:is it|is that|will it be) there (?:when|if|at) (?:it(?:'s| is) )?(.{1,12}?)(?: here)?)$/i, AHEAD = /^(?:and |so )?(?:how (?:far|many hours|much) (?:ahead|behind)(?: of (?:me|us|here))? (?:is|are) (?:that|it|they|there)|how many hours (?:is that|ahead are they)|what(?:'s| is) the (?:time )?difference)$/i;
const OF_WORD = [[/^(?:and |so )?(?:what(?:'s| is| does) (?:it|that|that word|the word)(?: even)?(?: mean| meaning)?|what's the (?:meaning|definition)(?: of (?:it|that))?|define (?:it|that)|meaning)$/i, word => `what does ${word} mean`], [/^(?:and |now |can you )*(?:use|put) (?:it|that|that word) in a sentence$/i, word => `use ${word} in a sentence`], [/^(?:and )?(?:what|which words?) rhymes? with (?:it|that)$|^(?:and )?(?:a )?rhymes?$/i, word => `what rhymes with ${word}`], [/^(?:and |what's |what is |give me )*(?:another|other|a different|a better) words? for (?:it|that)$|^(?:and )?synonyms?(?: for (?:it|that))?$/i, word => `another word for ${word}`], [/^(?:and |now )?(?:(?:what(?:'s| is| are)|give me|tell me|do you have|are there|show me|any) )(?:(?:a|an|the|any|some|its|another|other|good) )*synonyms?(?: (?:for|of) (?:it|that))?$|^(?:and )?(?:what(?:'s| is) )?(?:another|a better|a simpler|a different) way to say (?:it|that)$/i, word => `another word for ${word}`], [/^(?:and |now )?(?:how (?:do|would|should|to)(?: (?:you|i|we))? (?:pronounce|say) (?:it|that)|how is (?:it|that) pronounced|pronounce (?:it|that)|what(?:'s| is) the pronunciation|pronunciation)(?: (?:right|correctly|properly))?$/i, word => `how do you pronounce ${word}`], [/^(?:and |now )?(?:(?:what(?:'s| is)|give me|tell me|show me) )?(?:an? |another |some )?(?:antonyms?)(?: (?:for|of) (?:it|that))?$/i, word => `opposite of ${word}`], [/^(?:and |now |can you )*(?:(?:give|show) me )?(?:an? |another )?(?:example(?: sentence)?|sentence)(?: (?:with|for|of|using) (?:it|that))?$/i, word => `use ${word} in a sentence`], [/^(?:and )?(?:what(?:'s| is) )?(?:its|the) plural(?: (?:of (?:it|that)|form))?$/i, word => `plural of ${word}`], [/^(?:and )?(?:what(?:'s| is) )?(?:its|the) past tense(?: of (?:it|that))?$/i, word => `past tense of ${word}`], [/^(?:and )?(?:what's |what is )?the opposite(?: of (?:it|that))?$/i, word => `opposite of ${word}`], [/^(?:and )?how (?:do|would) (?:you|i) spell (?:it|that)$|^spell (?:it|that)$/i, word => `how do you spell ${word}`], [/^(?:and )?how many syllables(?: (?:is|are|does) (?:it|that|in it)(?: have)?| in (?:it|that))?$/i, word => `how many syllables in ${word}`]];
const SPOKEN = /^(?:how (?:do|would|can) (?:you|i|we) say|what(?:'s| is)|translate|say) [“"']?(?!\d)(.+?)[”"']? (?:in|into|to) (\p{L}+)$/iu;

/**
 * @param {string} said what was just typed or said
 * @param {{ ask: string, answer: string, word?: string }} last the whole question before it and what the app answered
 * @param {(ask: string) => string|boolean|null} answers what the app itself answers to a question, or true where that takes longer
 * @returns {string|{answer: string, wants?: string}|null} the whole question, or the answer where it stands in the last one
 */
export function quickNext(said, { ask = "", answer = "", word = "", wants = "" } = {}, answers = () => true) {
  const text = flat(said).replace(LEAD, "").replace(TAIL, ""), before = flat(ask).replace(/[?.!\s]+$/, ""); if (!text || !before || text.length > 80) return null;
  const first = list => list.filter(Boolean).find(each => each.toLowerCase() !== text.toLowerCase() && answers(each)) ?? null; let m;
  // What the whole question comes to. Her last answer may already be about something smaller: "Each of the 3 pays $25.80".
  const whole = answers(before), told = typeof whole === "string" ? flat(whole) : flat(answer);
  if (/^(?:(?:and|give me|pick|roll|flip|now) )*(?:another(?: one| number)?|one more(?: time)?|once more|a different one)$/i.test(text)) return parseChance(before) ? before : null;
  // "And G", after a chord.
  if (/\bchord\b/i.test(before) && (m = /^(?:(?:and|now|then|what about|how about|or) )+(?:an? |the )?([a-g](?:[ -]?(?:sharp|flat|major|minor|maj|min|m|7|seventh|#|♭))*)$/i.exec(text))) return first([`how do I play a ${m[1]} chord`]);
  if (word) for (const [shape, whole] of OF_WORD) if (shape.test(text)) return first([whole(word)]);
  // "And gregarious", after the meaning of a word, and the same word in another language.
  if (word && /\b(?:mean|means|meaning|define|definition|pronounce|pronunciation|sentence|word for|opposite of)\b/i.test(before) && (m = /^(?:and |what about |how about )+(?:the word )?([a-z][a-z'-]{2,24})$/.exec(text)) && !/^(?:you|me|him|her|them|now|then|today|tomorrow|tonight|yesterday|this|that|these|those|synonyms?|antonyms?|rhymes?|here|there)$/.test(m[1])) return first([`what does ${m[1]} mean`]);
  if (word && (m = /^(?:and |now )?(?:how do (?:you|i) say (?:it|that)|say (?:it|that)|translate (?:it|that)|what(?:'s| is) (?:it|that)) (?:in|into|to) (\p{L}+)$/iu.exec(text))) return first([`how do you say ${word} in ${m[1]}`]);
  // "And good night", after a phrase in another language.
  const phrase = SPOKEN.exec(before); if (phrase && (m = /^(?:and |now |what about |how about )*(?:(?:how (?:do|would) (?:you|i) )?(?:say|translate)|what(?:'s| is)) (?:it|that) (?:in|into|to) (\p{L}+)$/iu.exec(text))) return first([`how do you say ${phrase[1]} in ${m[1]}`]);
  const sound = phrase && /Say it: (.+?)(?= (?:Said by|A man|\()|$)/.exec(flat(answer).replace(/\*/g, ""))?.[1]; if (sound && /^(?:and |now )?(?:how (?:do|would|should) (?:you|i) (?:pronounce|say) (?:it|that)|how is (?:it|that) pronounced|pronounce (?:it|that))$/i.test(text)) return { answer: `Say it: *${sound}*` };
  if (phrase && (m = /^(?:and |what about |how about |now )*in (\p{L}+)$/iu.exec(text))) return first([`how do you say ${phrase[1]} in ${m[1]}`]);
  if (phrase && (m = /^(?:and |what about |how about )+[“"']?(?!in )([^?]{2,50}?)[”"']?$/i.exec(text)) && m[1].split(" ").length < 7) return first([`how do you say ${m[1]} in ${phrase[2]}`]);

  // Days.
  const day = FULL_DAY.exec(told)?.[1], dates = [...before.matchAll(DATES)].at(-1);
  if (day && THAT_DAY.test(text)) return first([`what day of the week is ${day}`]);
  if (day && (m = UNTIL_THEN.exec(text))) return first([`how many ${(m[1] ?? m[2])?.toLowerCase() ?? "days"} until ${day}`, `how many days until ${day}`]);
  const left = day && WEEKENDS.test(text) && Number(/^([\d,]+) days?\b/.exec(told)?.[1].replace(/,/g, ""));
  if (left) { const end = new Date(`${day} 12:00`).getDay(), n = Array.from({ length: Math.min(left, 7) }, (_, back) => (end - back + 7) % 7 === 6 ? Math.floor((left - 1 - back) / 7) + 1 : 0).reduce((sum, one) => sum + one, 0); return { answer: `${n} ${n === 1 ? "weekend" : "weekends"}, counting the Saturdays from tomorrow to ${day.replace(/, \d{4}$/, "")}.` }; }
  if (dates && (m = NEW_DATE.exec(text))) return first([before.slice(0, dates.index) + m[1] + before.slice(dates.index + dates[0].length)]);

  // "What about my wife, born in 1986", after an age.
  if (/^how old\b.*\bborn\b/i.test(before) && (m = /^(?:and |what about |how about )+(?:.{2,30}?,? )?(?:who (?:was|is) |(?:she|he|they) (?:was|were) )?(?:born )?(?:in |on )?((?:\p{L}+ (?:\d{1,2},? )?)?(?:19|20)\d\d)$/iu.exec(text))) return first([`how old is someone born ${/ \d{1,2},? \d{4}$/.test(m[1]) ? "on" : "in"} ${m[1]}`]);

  // Clocks of two places.
  const place = PLACE.exec(before)?.[1]; if (place) { if (m = THERE.exec(text)) return first([`what time is it in ${place} when it's ${m[1] ?? m[2]} here`]); if (AHEAD.test(text)) return first([`what is the time difference between here and ${place}`]); if (m = NEW_PLACE.exec(text)) return first([`what time is it in ${m[1]}`]); }

  if (/time difference between here and .+$/i.test(before) && (m = NEW_PLACE.exec(text))) return first([`what is the time difference between here and ${m[1]}`]);

  // Money.
  const wage = /^([$€£][\d,.]*\d) before tax/.exec(told)?.[1], taken = wage && /^(?:and |so )?(?:how much|what)(?:'s| is| would| will)?(?: (?:it|that|left|i get|i keep|be))* (?:after|with|minus) (\d[\d.]*) ?(?:%|percent)(?: (?:in )?tax(?:es)?)?$/i.exec(text); if (taken) return { answer: `${wage[0]}${show(figure(wage) * (1 - taken[1] / 100))} after ${taken[1]}% tax.` };
  const saved = /You save ([$€£]?[\d,.]*\d)/i.exec(told); if (saved && SAVED.test(text)) return { answer: `You save ${saved[1]}.` };
  // "Then another 10 percent off" has made it smaller since: "$90.00 minus 10% is $81.00".
  const since = /^[$€£][\d,.]+ minus [\d.]+% is ([$€£][\d,.]*\d)\./.exec(flat(answer))?.[1], price = since ?? /^\d[\d.]*% off \S+ is ([$€£]?[\d,.]*\d)\./.exec(told)?.[1] ?? /^([$€£][\d,.]*\d) with [\d.]+% tax\./.exec(told)?.[1], sum = /so ([$€£][\d,.]*\d) in all\.$/.exec(told)?.[1], bill = /\b(?:tip|gratuity)\b.* on ([$€£]?[\d,.]*\d)/i.exec(before)?.[1];
  if (m = TAX.exec(text) ?? (wants === "tax" ? /^(?:it's |it is |about )?(\d[\d.]*) ?(?:%|percent)?()$/i.exec(text) : null)) { const rate = m[1] ?? m[2]; if (!price && !bill) return rate && /^[$€£][\d,.]+ (?:for|in all)\b/.test(told) && /\bat [$€£]?\d/.test(before) ? first([`${before} and ${rate}% tax`]) : null; if (!rate) return { answer: "How much is the sales tax where you are? Say it like this: plus 8% tax.", wants: "tax" }; if (bill && sum) { const plain = figure(bill), tax = Math.round(plain * rate) / 100, sign = /^[$€£]/.exec(sum)[0]; return { answer: `An ${rate}% tax on ${sign}${show(plain)} is ${sign}${show(tax)}. With the tip that is **${sign}${show(figure(sum) + tax)}** in all.`.replace(/^An (?!8|11(?:\D|$)|18)/, "A ") }; } if (since) return { answer: `**${since[0]}${show(Math.round(figure(since) * (100 + Number(rate))) / 100)}** with ${rate}% tax. Before tax it is ${since}.` }; return first([`${before} plus ${rate}% tax`, `sales tax on ${price} at ${rate}%`]); }
  if (price && (m = TIMES.exec(text))) return first([`${NUMBERS[m[1].toLowerCase()] ?? m[1]} times ${price.replace(/[$€£]/, "")}`]);
  if (/\b(?:an hour|per hour|hourly|\/ ?h(?:ou)?r)\b/i.test(before) && (m = PERIOD.exec(text)) && /^About .* a year/.test(told)) { const one = new RegExp(`([$€£][\\d,]+) a ${m[1]}`, "i").exec(told); if (one) return { answer: `About ${one[1]} a ${m[1].toLowerCase()}, before tax.` }; const week = figure(/([$€£][\d,]+) a week/.exec(told)?.[1]); if (/day/i.test(m[1]) && week) return { answer: `About $${show(week / 5)} a day, for 8 hours, before tax.` }; }

  // Amounts in other units: "10 miles is about 16.09 kilometers".
  const held = /^((?:\d[\d,]*(?:\.\d+)?|a|an) ?(?:°[CF]|[a-z]+(?: [a-z]+)?)) (?:is|are) (?:about )?[\d,.]+ ?[°a-z]/i.exec(told)?.[1];
  if (held && (m = HOW_MANY.exec(text) ?? UNIT.exec(text))) return first([`${held} in ${m[1]}`, `convert ${held} to ${m[1]}`]);

  // "How many cups in a liter", "and in a gallon": the same measure of another one.
  const inOne = /^how many [a-z]+(?: [a-z]+)? ((?:are |is )?(?:there )?in an? [a-z]+(?: [a-z]+)?)$/i.exec(before), others = inOne && /^(?:(?:and|so|what about|how about|or) )+(?:how many )?([a-z]{3,14}(?: [a-z]+)?)$/i.exec(text); if (others && !/^(?:in|an?|the|that|it|how)\b/i.test(others[1])) { const got = first([`how many ${others[1]} ${inOne[1]}`]); if (got) return got; }
  const per = /^(how many [a-z]+(?: [a-z]+)? (?:are |is |go )?(?:there )?in) an? [a-z]+(?: [a-z]+)?$/i.exec(before);
  if (per && (m = /^(?:(?:and|or|so|what about|how about|how many(?: are| is)?(?: there)?) )+(?:in )?(an? [a-z]+(?: [a-z]+)?)$/i.exec(text))) { const got = first([`${per[1]} ${m[1]}`]); if (got) return got; }

  // "What if we're 4", "make it 5 people", after a bill that is split.
  const heads = /\b(?:an?|two|three|four|five|six|seven|eight|nine|ten|\d{1,3}) (?=(?:ways|people|persons|friends|of us|guests|adults)\b)/i.exec(before);
  // "Make it 15", with a tip of 20 percent in the question, is the tip and not fifteen people.
  const rate = heads && /\btip\b/i.test(before) && /^(?:and |but |or )?(?:what about|how about|make (?:it|that)|what if (?:it's|it is|i tip|we tip)) (10|12|15|18|20|22|25|30)$/i.exec(text), had = rate && /\b\d{1,2}(?= ?(?:%|percent))/i.exec(before); if (had) return first([before.slice(0, had.index) + rate[1] + before.slice(had.index + had[0].length)]);
  if (heads && (m = /^(?:and |but |or )?(?:(?:what|and|so) if (?:we're|we are|there(?:'s| is| are|'re)|there were|we were|it's|it is|it's for)|if (?:we're|there are)|what about|how about|make (?:it|that)|for|between|with|there are|we're)(?: only| just)? (\d{1,3}|two|three|four|five|six|seven|eight|nine|ten)(?: (?:people|persons|of us|ways|friends|guests))?$/i.exec(text))) {
    // The tip that was added since goes along.
    const tip = !/\btip\b/i.test(before) && /^With an? ([\d.]+)% tip it comes to/.exec(flat(answer))?.[1]; return first([`${before.slice(0, heads.index)}${m[1]} ${before.slice(heads.index + heads[0].length)}${tip ? ` with ${tip}% tip` : ""}`]);
  }
  // "What about 9", after 7:30 pm in military time. "At 70", after a drive of 400 miles, is how fast.
  const army = /\b(?:military|army|24[- ]hour)\b/i.test(before) && /^(?:(?:and|or|what about|how about|what(?:'s| is)) )*(\d{1,2}(?::\d\d)?) ?([ap]\.?m\.?)?$/i.exec(text), half = army && (army[2] ?? /\d ?([ap])\.?m/i.exec(before)?.[1]); if (half) return first([`what's ${army[1]} ${half[0]}m in military time`]);
  if (/\bmiles?\b/i.test(before) && /\b(?:driv\w+|drive|trip)\b/i.test(before) && /^(?:(?:and|what about|what if|if) )*(?:i (?:go|drive|do) )?(?:at |going )+\d/i.test(text)) return null;
  // Another figure in the same question.
  const other = text.replace(/^(?:and |but |or )?(?:what if|and if|if|suppose) (?:i|we) (?:only |could |can |just )?(?:save|put(?: away| aside)?|pay|make|earn|buy|get|drive|work|tip|walk|borrow) (?:only |about )?(?=[$€£]?\d)/i, "what about ");
  if (m = NEW_NUMBER.exec(other)) {
    const [, number, percent, tail = ""] = m, all = [...before.matchAll(/([$€£]?)(\d[\d,]*(?:\.\d+)?)( ?(?:%|percent))?/gi)].filter(one => !/^:\d/.test(before.slice(one.index + one[0].length)) && !/\d:$/.test(before.slice(0, one.index))), rest = tail.trim().toLowerCase(), unit = rest.replace(/^(?:an?|per) /, "");
    const same = all.filter(one => !!one[3] === !!percent && (!/^[$€£]/.test(number) || one[1] || all.length === 1)), fits = !unit ? same : same.filter(one => new RegExp(`^ (?:an? |per )?${unit.replace(/s$/, "")}`, "i").test(before.slice(one.index + one[0].length)));
    // "4 pounds" is how many, and "4 a pound" is the price.
    const counted = unit && unit === rest && fits.length > 1 ? fits.filter(one => new RegExp(`^ ${unit.replace(/s$/, "")}`, "i").test(before.slice(one.index + one[0].length))) : fits;
    // "What about 200", after 2,000 and 150 a month: the one it is close to.
    const apart = one => Math.abs(Math.log(figure(number) / figure(one[2]))), close = !unit && !percent && counted.length === 2 && figure(number) ? [...counted].sort((a, b) => apart(a) - apart(b)) : [], near = close.length && apart(close[0]) < 1.1 && apart(close[1]) > 2 * apart(close[0]) + .7 ? close[0] : null;
    const one = counted.length === 1 || percent ? counted[0] : near; if (one && !(new RegExp(DATE, "i").test(before) && !percent && !/\bdays? from\b/i.test(before))) { const put = `${/^[$€£]/.test(number) ? "" : one[1]}${number}${one[3] ?? ""}`; return first([before.slice(0, one.index) + put + before.slice(one.index + one[0].length)]); }
  }
  return null;
}
const figure = text => Number(String(text ?? "").replace(/[^\d.]/g, "")), show = n => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const WRONG = "(?:(?:no|nope|sorry|oops|wait|actually|my bad|my mistake|whoops)[,.! ]+)", MEANT = "(?:(?:i|we) (?:really |actually )?(?:mean|meant|said|wanted|should have said)(?: to say)?|(?:it|that)(?:'s| is| was| should be| should have been)|make (?:it|that)|should be)";
const TURNED = [new RegExp(`^${WRONG}*(?:${MEANT} )?not (?<was>.{1,40}?)(?:,? but|,? ${MEANT}|,) (?<now>.{1,60})$`, "i"), new RegExp(`^${WRONG}*(?:${MEANT} )?(?<now>.{1,60}?),? (?:and )?(?:not|instead of|rather than) (?<was>.{1,40})$`, "i"), new RegExp(`^(?:${WRONG}+(?:${MEANT} )?|(?:i|we) (?:really |actually )?(?:mean|meant|said) )(?<now>.{1,60})$`, "i")];
/**
 * MEANT-1: "no, I meant 50", "sorry, 18%", "meters, not miles" and "no, in
 * French", right after something the app worked out: the question before with
 * that one thing put right. @returns the whole question, { answer }, or null
 */
export function rightedAsk(said, held, answers = () => true, leans = () => false) {
  const text = flat(said).replace(TAIL, ""), before = flat(held?.ask).replace(/[?.!\s]+$/, ""); if (!text || !before || text.length > 90) return null;
  const turned = TURNED.map(shape => shape.exec(text)?.groups).find(Boolean); if (!turned) return null;
  const now = turned.now.replace(/^(?:the |a |an )(?=\S+$)/i, "").replace(/^there (?:are|were|will be) (\d+)(?: of us| people)?$/i, "$1").trim(), was = turned.was?.trim();
  // "No, I meant how far is it" is a question of its own.
  if (/^(?:what|how|when|where|who|why|which|is|are|do|does|can|could|will|i|you|he|she|they|we|it|that|this|thanks?|never ?mind|problem|need|worries|way|idea|more|one|thank)\b/i.test(now) && !/^i(?:n|'m)\b/i.test(now)) return null;
  if (!isName(now) && !/\d/.test(now)) return null;
  const swap = (old, fresh) => { const at = before.toLowerCase().lastIndexOf(old.toLowerCase()); return at < 0 || /[\p{L}\p{N}]/u.test(before[at - 1] ?? "") || /[\p{L}\p{N}]/u.test(before[at + old.length] ?? "") ? "" : before.slice(0, at) + fresh + before.slice(at + old.length); };
  const good = ask => ask && ask.toLowerCase() !== before.toLowerCase() && answers(ask) ? ask : null;
  if (was) { const bare = was.replace(/^(?:the |a |an )/i, ""), put = good(swap(was, now)) ?? good(swap(bare, now)); if (put || !/^\d/.test(now)) return put; }
  if (!was && PLACE.test(before)) { const there = good(`what time is it in ${now.replace(/^in /i, "")}`); if (there) return there; }
  const next = quickNext(`what about ${now}`, held, answers) ?? quickNext(`and ${now}`, held, answers) ?? quickNext(now, held, answers); if (next) return next;
  // "Sorry, 6 feet 1" under "5 feet 10 in cm", and "no, 12 x 15": a whole sum.
  const whole = /\d.*\D/.test(now) && (good(before.replace(/^((?:convert|what(?:'s| is)|how much is) )?\d.*(?= (?:in|to|into) [a-z°]+$)/i, (_, start = "") => start + now)) ?? good(now) ?? good(`what's ${now}`)); if (whole) return whole;
  const figures = before.match(/[$€£]?\d[\d,.]*%?/g) ?? [], figure = /^[$€£]?\d[\d,.]*%?$/.test(now) ? figures.filter(one => one.endsWith("%") === now.endsWith("%")) : [];
  return figure.length === 1 && good(before.replace(figure[0], now)) || (/\p{L}/u.test(now) && now.split(" ").length < 5 && leans(`what about ${now}`) ? `what about ${now}` : null);
}
/** "No, I meant Dallas" as "what about Dallas", for the weather and others that follow such a question; "" for everything else. */
export function turnedTo(said) { const now = TURNED[2].exec(flat(said).replace(TAIL, ""))?.groups.now ?? TURNED[1].exec(flat(said).replace(TAIL, ""))?.groups.now; return !now || now.split(" ").length > 4 || !isName(now) ? "" : TIMED.test(now) ? `what about ${now}` : `in ${now.replace(/^(?:in|for) /i, "")}`; }

/** Short enough, and no sentence of its own. */
const isName = now => now.split(" ").length < 6 && !/^(?:(?:fine|ok|okay|good|great|alright|all right|enough)$|(?:fine|okay|ok|too|not|never|sorry|other|another|sound|luck)\b)|\b(?:other|one|ones)$|\bon my\b/i.test(now) && !/^(?:what|why|how|who|when|where|which|please|add|put|make|set|open|show|give|tell|play|find|use|do|don't|let|maybe|if|but)\b|\b(?:is|are|was|were|am|says?|said|do|does|don't|can|can't|could|will|would|should|has|have|had|it's|i'm|i|you|he|she|they|we)\b/i.test(now);
const TIMED = /^(?:at |on |for |to )?((?:this |next |this coming )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tonight|tomorrow|day after tomorrow)|(?:\d{1,2}(?::\d\d)?(?: ?[ap]\.?m\.?)?|noon|midnight)(?: (?:in the (?:morning|afternoon|evening)|at night|o'?clock))?)$/i, SUM = /^[$€£]? ?\d[\d.,]*(?: ?(?:dollars?|bucks|euros?|pounds?|quid))?$/i;
/**
 * MEANT-2: "emma, not anna", "not lunch, dinner", "at 8, not 7" and "I said
 * Wednesday" about what she has just kept or made, in the words that tool
 * already follows. @param kind the tool her last answer came from
 * @param title what the entry on the calendar is called @returns a sentence, or ""
 */
/** START-OVER-1: on these pages a sentence they know does it, and "undo that" has it back. */
const OVER = { invoice: "delete this invoice", writer: "start a new document", draw: "clear the whiteboard" };
export function steadOf(said, kind, { title = "" } = {}) {
  const text = flat(said).replace(TAIL, ""); if (!text || text.length > 90) return "";
  if (OVER[kind] && startsOver(text)) return OVER[kind];
  const m = TURNED.map(shape => shape.exec(text)?.groups).find(Boolean), to = /^(?:change|switch) (?<was>.{2,40}?) (?:to|for|into) (?<now>.{1,60})$/i.exec(text)?.groups, got = m ?? to; if (!got) return "";
  // "Change john to jon" is about a name here. Everything else that is changed "to" something has its own reader.
  if (!m && !(kind === "calendar" && title.toLowerCase().includes(to.was.toLowerCase()) || ["cards", "invoice"].includes(kind) && isFirstName(to.was))) return "";
  const tidy = part => part?.replace(/^(?:(?:it|that)(?:'s| is| was| should be) |the |a |an )+/i, "").trim() ?? "", now = tidy(got.now), was = tidy(got.was), bare = now.replace(/^(?:for|with|to|at|on) /i, "");
  if (!now || /^(?:i|you|thanks?|thank you|never ?mind|problem|way|idea|need|one|more)\b/i.test(now) || was && /^(?:done|finished|ready|right|true|over|sure|now|today|yet|really|that|this|it|me|you|here|there|so|as|very|too|much|many|all|even|only|for|to|in|going|an?)\b|^\S+(?:ing|ed)$/i.test(was)) return "";
  // "My package says delivered but it's not here" puts nothing right: both sides are short names of things.
  if (!isName(now) || was.split(" ").length > 4) return "";
  const clock = TIMED.exec(now)?.[1];
  if (kind === "reminder") return clock && (!was || TIMED.test(was)) ? `actually make it ${clock}` : m && was ? `it's ${now}, not ${was}` : "";
  if (kind === "calendar") {
    if (clock) return `no ${clock}`; if (!title) return "";
    const old = was.replace(/^(?:with|for) /i, ""), at = old ? title.toLowerCase().indexOf(old.toLowerCase()) : -1; if (at >= 0) return `rename it to ${title.slice(0, at)}${bare}${title.slice(at + old.length)}`;
    return !was && /^with /i.test(now) ? `rename it to ${title.replace(/ with .+$/i, "")} ${now}` : "";
  }
  if (kind === "list") return was ? `change the ${was} to ${now}` : "";
  if (kind === "track") return SUM.test(now) ? `no ${now}` : clock || /^(?:yesterday|last night)$/i.test(now) ? `that was ${clock ?? now}` : was ? `it was ${bare} not ${was}` : "";
  if (kind === "invoice") return SUM.test(now) ? (/^\d+$/.test(now) ? `no $${now}` : `no ${now}`) : was || /^for /i.test(now) ? `it's for ${properName(bare)}` : "";
  if (kind === "cards") return was || /^for /i.test(now) ? `it's for ${bare}` : "";
  if (kind === "poster") return was ? `change ${was} to ${now}` : clock ? `make it ${clock}` : "";
  return "";
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** "What day of the week is that", after an answer with one date in it: "Your anniversary is March 12" got "a Tuesday" from her model. */
export function weekdayOfThat(said, answer, now = new Date()) {
  const text = flat(said).replace(LEAD, "").replace(TAIL, ""); if (!THAT_DAY.test(text) || /\bday is it$/i.test(text) || String(answer ?? "").length > 400) return null;
  const days = [...String(answer ?? "").matchAll(/\b(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2})(?:st|nd|rd|th)?\b(?:,? (\d{4}))?/g)];
  if (!days.length || new Set(days.map(d => d[1] + d[2])).size > 1) return null;
  const [, month, day] = days[0], year = days.find(d => d[3])?.[3], at = (y) => new Date(y, MONTHS.indexOf(month.toLowerCase()), Number(day), 12);
  if (!year && /\bwas\b/i.test(text)) return null;
  let date = at(year ? Number(year) : now.getFullYear()); if (!year && date < new Date(now.getFullYear(), now.getMonth(), now.getDate())) date = at(now.getFullYear() + 1);
  if (date.getDate() !== Number(day)) return null;
  return `A ${date.toLocaleDateString("en-US", { weekday: "long" })}: ${month} ${Number(day)}, ${date.getFullYear()}.`;
}
