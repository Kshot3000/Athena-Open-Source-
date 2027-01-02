// RELIABLE-1: questions with one exact answer, worked out here and never by
// the model: the time, a date, the days until something, sums, unit
// conversions, and coins, dice and picks (chance.mjs). Pure logic; every
// function takes `now`. Anything this file is not sure about returns null and
// goes to Athena as usual.

import { SOONER as BMI, sumReal } from "./sum-real.mjs";
import { kept, RegExp } from "./kept-pattern.mjs";
import { homeSooner, homeTalk } from "./home-talks.mjs";
export { talksReady } from "./home-talks.mjs";
import { asideSaid } from "./passing.mjs";
import { oldDog } from "./old-dog.mjs";
import { planetAnswer } from "./planet-answers.mjs";
import { inMicrowave } from "./in-microwave.mjs";
import { grumbleAnswer } from "./grumbles.mjs";
import { houseFacts } from "./house-facts.mjs";
import { inOneBreath, inTwoLines } from "./one-breath.mjs";
import { bareLine, bareLines, bareQuestion, usualWords, withoutDay } from "./bare-question.mjs";
import { kitchenBasics } from "./kitchen-basics.mjs";
import { exAndSorry } from "./ex-and-sorry.mjs";
import { quitSmoking } from "./quit-smoking.mjs";
import { longAgo } from "./long-ago.mjs";
import { splitBill } from "./bill-split.mjs";
import { sharedSum } from "./shared-costs.mjs";
import { giftReturn } from "./gift-returns.mjs";
import { scamAnswer } from "./first-help.mjs";
import { rawDough, bakedKeeps, foodKeeps, reheats, babyMilk } from "./food-keeps.mjs";
import { cookingTimes } from "./cooking-times.mjs";
import { petFood } from "./pet-foods.mjs";
import { burnAnswer, safetyAnswer } from "./first-aid.mjs";
import { bodyFacts } from "./body-facts.mjs";
import { feverAge, feverNext, feverWhen, emergencyAnswer } from "./emergencies.mjs";
import { mishapAnswer } from "./mishaps.mjs";
import { crisisAnswer } from "./crises.mjs";
import { timesTrick, wordChoice } from "./word-choice.mjs";
import { everydaySum } from "./everyday-sums.mjs";
import { chordAnswer } from "./instrument-source.mjs";
import { howMuch } from "./how-much.mjs";
import { holidayAnswer } from "./holidays.mjs";
import { howFar } from "./how-far.mjs";
import { homeWorkout, packingList } from "./family-help.mjs";
import { swapInTalk, formulaAmount, jumpStart, mixDanger, stainAnswer, swapFor } from "./home-facts.mjs";
import { driveTime, gasCost, gasFor, flightRights, missedFlight, paceTime, passportFor, planeItem } from "./trip-sums.mjs";
import { familySum } from "./family-sums.mjs";
import { greeting } from "./greetings.mjs";
import { coldAnswer, doseAnswer, kidsMedicine } from "./medicine-dose.mjs";
import { doseNext } from "./dose-next.mjs";
import { whoFor } from "./who-for.mjs";
import { inOne, together } from "./in-parts.mjs";
import { afterFaint, thatMeans } from "./that-means.mjs";
import { plainDanger } from "./plain-danger.mjs";
// FIRST-WORDS-1: read here, used by app.js on the phone when no tool and no other reader took the line.
export { firstWords, secondWords } from "./first-words.mjs";
export { carriedAnswer } from "./carried-answer.mjs";
export { answersPractice, practiceTurn, thenNext, withPractice } from "./practice-talk.mjs";
export { plainlySaid, safeSaid } from "./safe-said.mjs";
export { tellInParts } from "./story-parts.mjs";
export { nodSaid } from "./passing.mjs";
export { helloSaid } from "./hello.mjs";
export { shortPlan, wantsRest } from "./spoken-short.mjs";
export { putMedicines } from "./heard-medicines.mjs";
export { withTopic } from "./it-is.mjs";
export { planetFacts } from "./planet-answers.mjs";
export { toldNow, withToldNow } from "./did-tell.mjs";
export { foundNow, toldDate } from "./told-dates.mjs";
export { loneSum, toldSum } from "./told-sums.mjs";
export { greeting } from "./greetings.mjs";
export { comeBack, olderQuestions } from "./come-back.mjs";
export { bookTalking } from "./book-does.mjs";
export { bookAlone, bookNext } from "./book-real.mjs";
export { mapTalking } from "./map-does.mjs";
export { mapAlone, mapNext } from "./map-real.mjs";
export { madeAsk, madeReply } from "./made-before.mjs";
export { logFigures } from "./log-figures.mjs";
export { keptFigures } from "./kept-figures.mjs";
export { answerRealBill, parseRealBill } from "./bills-real.mjs";
export { parseWorkoutFollow, parseWorkoutRequest, workoutAnswer } from "./workout-source.mjs";
export { workoutTalking } from "./workout-does.mjs";
export { workoutReal } from "./workout-real.mjs";
export { watchTalking } from "./watch-does.mjs";
export { watchReal } from "./watch-real.mjs";
export { jobTalking, planBegun } from "./job-does.mjs";
export { jobReal } from "./job-real.mjs";
export { askFamily } from "./family-talk.mjs";
export { familyTalking } from "./family-does.mjs";
export { meetingTalking } from "./meeting-does.mjs";
export { routineTalking } from "./routine-does.mjs";
export { passwordTalking } from "./password-does.mjs";
export { movieTalking } from "./movie-does.mjs";
export { listApart, listReal, listWords } from "./list-real.mjs";
export { calendarReal } from "./calendar-real.mjs";
export { plainWhen, timesReal } from "./times-real.mjs";
export { timerReal } from "./timer-real.mjs";
export { kitchenReal } from "./kitchen-real.mjs";
export { trackReal } from "./track-real.mjs";
export { notesReal, notesAsked } from "./notes-real.mjs";
export { foreignWord, listIn, parseSayInRequest, sayingAloud, sayingIn, tongueTalk, translatesText, wordsAsked, withSayIn } from "./say-in.mjs";
export { WEB_OFF_SEEN, lookUpAsk, lookUpCall, searchWords, withWebOffHint } from "./look-up.mjs";
export { gameOrder, nowAgain, nowReal } from "./now-real.mjs";
export { handout, studioReal, studioStart, workNote, workPaper } from "./studio-real.mjs";
export { studioTalking } from "./studio-does.mjs";
export { learnTalking } from "./learn-does.mjs";
export { makeTalking } from "./make-does.mjs";
export { billTalking } from "./invoice-does.mjs";
export { resumeTalking } from "./resume-does.mjs";
export { wordTalking } from "./word-tells.mjs";
export { gamesTalking } from "./games-does.mjs";
export { viewsTalking } from "./views-does.mjs";
export { workshopNote } from "./shop-talk.mjs";
import { momentTalk as aMomentLater } from "./moment-talk.mjs";
import { dayTalk } from "./day-talk.mjs";
import { budgetTalk } from "./budget-talk.mjs";
import { errandTalk } from "./errand-talk.mjs";
import { carryOn } from "./carry-on.mjs";
import { littleOn } from "./little-on.mjs";
import { pageOn } from "./page-on.mjs";
/** MOMENT-TALK-1 first, then DAY-TALK-1: both read a sentence for the tools, with the same facts. */
export const momentTalk = (content, on, now) => aMomentLater(content, on, now) ?? budgetTalk(content, on?.told ?? [], on?.source) ?? dayTalk(content, on, now) ?? errandTalk(content, on, now) ?? carryOn(content, on, now) ?? littleOn(content, on, now) ?? pageOn(content, on, now);
export { nearTo, spokenOf } from "./near-talk.mjs";
export { prompterTalk, repsTalk, speechAfter, speechNote } from "./stage-talk.mjs";
export { gameReal } from "./games-real.mjs";
export { playTalking } from "./play-does.mjs";
export { playReal } from "./play-real.mjs";
export { chartTalk, parsePieRequest, pieOf } from "./chart-talk.mjs";
export { pagesReal, paperAlone, pdfAlone, photoFacts, photoReal } from "./paper-real.mjs";
export { musicReal, onYouTube, songByName } from "./music-real.mjs";
export { addsMore, editText, letterReal, mannerOf, toTake } from "./letter-real.mjs";
export { SILENT, mailReal, onward, quoteLine, saysIt } from "./mail-real.mjs";
export { opensThat, PAGES, parseHowTo, parseOrder, parseSettingsPage } from "./pc-howto.mjs";
export { pcReal, phoneReal } from "./pc-real.mjs";
export { pcTalk, phoneTalk, notHere, openedRow, planAsked } from "./pc-talk.mjs";
export { parseLawRequest, topicOf } from "./law-source.mjs";
export { parseOwnHowTo, parseTalkAsk, parseToolAsk } from "./own-howto.mjs";
import { afterBirth } from "./after-birth.mjs";
import { eatingTrouble } from "./eating-trouble.mjs";
import { griefNext } from "./grief.mjs";
import { hardNext } from "./hard-places.mjs";
import { heavyNext, heavyWords, talkOn } from "./heavy-words.mjs";
import { medicineWheel } from "./medicine-wheel.mjs";
import { toldTogether } from "./told-together.mjs";
import { afterFall, elderAnswer } from "./elder-care.mjs";
import { petSick } from "./pet-sick.mjs";
import { petSwallowed } from "./pet-swallowed.mjs";
import { safeHome } from "./safe-home.mjs";
import { kitchenHelp } from "./kitchen-help.mjs";
import { dinnerAnswer, dinnerLines, foodNoted } from "./dinner-talk.mjs";
import { whyThing } from "./why-things.mjs";
import { lifeTip } from "./life-tips.mjs";
export { foodNoted };
import { holidayTrouble } from "./holiday-trouble.mjs";
import { familyPeace } from "./family-peace.mjs";
import { familyEvening } from "./family-evening.mjs";
import { newPresent } from "./new-presents.mjs";
import { weekOfDinners } from "./week-of-dinners.mjs";
import { cardWords } from "./card-words.mjs";
import { giftIdeas } from "./gift-ideas.mjs";
import { afterChristmas } from "./after-christmas.mjs";
import { daySleep, smallWorry } from "./small-worries.mjs";
import { askedOften } from "./asked-often.mjs";
import { byHand } from "./by-hand.mjs";
import { handsOn } from "./hands-on.mjs";
import { filmPicks } from "./film-picks.mjs";
import { bookPicks } from "./book-picks.mjs";
import { acheAnswer, dangerSign } from "./aches.mjs";
import { carriedAnswer } from "./carried-answer.mjs";
import { MEETING, NOT_ALONE } from "./what-now.mjs";
import { oddMorning } from "./close-home.mjs";
import { herLife } from "./her-life.mjs";
import { mealsWithoutEggs, withoutEggs } from "./without-eggs.mjs";
import { allergyFood, allergyKept, allergyMeals, allergyNet } from "./allergy-meals.mjs";
import { meatForDish, partyCarried, partySum, openOnChristmas, mailByChristmas } from "./party-sums.mjs";
import { moneySum } from "./money-sums.mjs";
import { nextLoanSum } from "./loan-sums.mjs";
import { dailyNext, dailySum } from "./daily-sums.mjs";
import { saySum } from "./say-sums.mjs";
import { plainSum } from "./plain-sums.mjs";
import { changeSum, goodsSum, inFigures } from "./sum-words.mjs";
import { besides, datesInFigures } from "./reminder-times.mjs";
import { nextSum } from "./next-sum.mjs";
import { timeWork } from "./time-work.mjs";
import { schoolMath } from "./school-math.mjs";
import { cashIn, signOf } from "./money-read.mjs";
import { home, plainHome, withSign } from "./money-abroad.mjs";
import { nextDate } from "./named-days.mjs";
import { isOnceMore, parseChance } from "./chance.mjs";
import { dateSum, dayOf } from "./date-sums.mjs";
import { calendarAsk } from "./calendar-asks.mjs";
import { PEOPLE, partsOf, placeZone, titled, zoneOf } from "./place-zones.mjs";
import { armyTime, thereNow } from "./there-now.mjs";
import { placeTimes, wall } from "./time-places.mjs";
import { faithAnswer } from "./faith-answers.mjs";
export { withOpenNote } from "./openers.mjs";
import { openTalk } from "./openers.mjs";
import { aboutApp, moreFun, nextFact, nextJoke, parseFactRequest, parseJokeRequest } from "./jokes.mjs";
// The model spells letter by letter badly. These are the words people ask
// about; a near miss ("neccessary") finds the right one, any other word goes
// to Athena, because echoing a typo back would be worse.
const TRICKY = `absence accommodate accidentally achieve acknowledge acquire acquaintance address aisle amateur apparent appreciate argument assassinate beautiful because beginning believe bouquet broccoli bureaucracy business calendar camouflage cemetery changeable chauffeur colleague colonel column commitment committee conscience conscientious conscious convenient criticism definitely diarrhea dilemma disappear disappoint discipline ecstasy eighth embarrass entrepreneur environment exaggerate exhilarate existence familiar february fiery foreign fourth fulfill gauge genius government grammar grateful guarantee guard handkerchief harass height hierarchy hygiene immediately independent indispensable inoculate intelligence jewelry judgment knowledge leisure liaison library license lieutenant lightning maintenance maneuver mayonnaise medieval millennium miniature miscellaneous mischievous misspell mississippi mortgage necessary neighbor niece noticeable occasion occasionally occurred occurrence onomatopoeia parallel parliament pastime perseverance phenomenon pneumonia possession potatoes prejudice privilege pronunciation psychology publicly queue questionnaire receipt receive recommend rehearsal relevant restaurant rhythm sandwich schedule scissors seize separate sergeant silhouette sincerely supersede surprise temperature tomatoes tomorrow tongue twelfth tyranny unfortunately until vacuum vegetable villain wednesday weird wholly yacht zucchini`.split(" ");
const FIRST = new Set(TRICKY.map(word => word[0]));
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) row = row.reduce((next, up, j) => (next.push(j ? Math.min(up + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : i), next), []);
  return row[b.length];
}
function spelling(text) {
  const said = /^(?:how (?:do|would) (?:you|i|u) spell|how(?:'s| is)|spell|what(?:'s| is) the (?:right |correct )?spelling (?:of|for))(?: out)?(?: the word)? "?([a-z'-]{4,18})"?( spelled| spelt)?$/i.exec(tidy(text));
  if (!said || /^how(?:'s| is)/i.test(tidy(text)) && !said[2] || !FIRST.has(said[1][0].toLowerCase())) return null;
  const asked = said[1].toLowerCase(), best = TRICKY.map(word => [apart(asked, word), word]).sort((a, b) => a[0] - b[0]);
  const [far, word] = best[0];
  if (far > (asked.length > 7 ? 2 : asked.length > 5 ? 1 : 0) || far && best[1][0] === far) return null;
  const name = /^(?:february|wednesday|mississippi)$/.test(word) ? word[0].toUpperCase() + word.slice(1) : word;
  return `${name[0].toUpperCase()}${name.slice(1)}: ${word.toUpperCase().replace(/[^A-Z]/g, " ").split("").join("-").replace(/- -/g, " ")}.`;
}
const LEAD = /^(?:(?:hey|hi|ok|okay)[, ]+)?(?:athena[,:]? )?(?:(?:can|could|would) you )?(?:please )?(?:tell me |quick question[:,]? )?/i;
const tidy = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(LEAD, "").replace(/[?.!\s]+$/, "").replace(/,? (?:please|athena|for me)$/i, "").trim();

export { nextDate };
const DAY = 86_400_000;
const dateWords = date => new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
const timeWords = date => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date).replace(/\u202f/g, " ");
/** Whole calendar days, whatever the clocks do in between. */
const daysTo = (from, to) => Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / DAY);

/** "If it's 3pm here, what time is it in London", and "what time is 3pm London time here". */
function timeThere(text, now) {
  // "What time is it in London when it's 3pm here" is the same question, turned around.
  const ask = tidy(text).toLowerCase().replace(/[’]/g, "'").replace(/^(what(?:'s| is)? (?:the )?time (?:is it |will it be )?in .{2,30}?),? (?:when|if) ((?:it'?s|it is) .+)$/, "if $2 $1"), HOUR = "(noon|midnight|\\d{1,2}(?::\\d{2})? ?(?:am|pm|a\\.m\\.|p\\.m\\.)?)", PLACE = "([a-z .'-]{2,30}?)";
  const there = kept(`^(?:if|when) (?:it'?s|it is) ${HOUR}(?: (?:here|my time|for me|at home))?,? (?:what|whats|what's)(?: is)? ?(?:time|the time)? ?(?:is it|it is|will it be|would it be)? ?(?:in|for) ${PLACE}$`).exec(ask) ?? kept(`^(?:what (?:time )?(?:is|will|would)|whats|what's) ${HOUR}(?: (?:here|my time|our time))?(?: be)? (?:in|for) ${PLACE}(?: time)?$`).exec(ask);
  const here = there ? null : kept(`^(?:if|when) (?:it'?s|it is) ${HOUR} in ${PLACE},? (?:what|whats|what's)(?: is)? ?(?:time|the time)? ?(?:is it|it is|will it be|would it be)? ?(?:here|for me|at home|my time)$`).exec(ask) ?? kept(`^(?:what (?:time )?is|whats|what's) ${HOUR} (?:in )?${PLACE}(?: time)? (?:here|my time|in my time|for me)$`).exec(ask);
  const m = there ?? here, zone = m && placeZone(m[2]); if (!zone) return null;
  const parts = /^(\d{1,2})(?::(\d{2}))? ?([ap])?/.exec(m[1]), hour = m[1] === "noon" ? 12 : m[1] === "midnight" ? 0 : parts[3] ? Number(parts[1]) % 12 + (parts[3] === "p" ? 12 : 0) : Number(parts[1]), minute = Number(parts?.[2] ?? 0);
  if (hour > 23 || minute > 59 || parts?.[3] && Number(parts[1]) > 12) return null;
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone, from = there ? mine : zone, to = there ? zone : mine, today = wall(now, from), start = Math.floor(today / 864e5) * 864e5 + (hour * 60 + minute) * 6e4;
  // The moment when the clock over there shows that hour, found from the gap between the two clocks.
  const moment = new Date(now.getTime() + start - today), at = wall(moment, to), days = Math.floor(at / 864e5) - Math.floor(start / 864e5), say = ms => { const h = new Date(ms).getUTCHours(), min = new Date(ms).getUTCMinutes(); return `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const name = titled(m[2]), gap = (there ? 1 : -1) * (at - start) / 36e5, day = days === 1 ? " the next day" : days === -1 ? " the day before" : "";
  return `${say(start)} ${there ? "here" : `in ${name}`} is **${say(at)}**${day} ${there ? `in ${name}` : "here"}.${gap ? ` ${name} is ${Math.abs(gap)} hour${Math.abs(gap) === 1 ? "" : "s"} ${gap > 0 ? "ahead" : "behind"}.` : " Both places have the same time."}`;
}

/** "When should I call them so it's morning there": the hours here, with the place of the message before if need be. */
function callThere(text, now, earlier = []) {
  const said = tidy(text).toLowerCase().replace(/['’]/g, ""); if (said.length > 160 || !/\b(?:when|what time|best time|good time|how late|how early)\b/.test(said) || !/\b(?:call|phone|ring|facetime|skype|video ?call|video ?chat|whatsapp)\b/.test(said) || /\b(?:remind|did|called|recall|back|doctor|vet|store|plumber)\b/.test(said)) return null;
  const find = words => { for (const [, before, rest] of tidy(words).toLowerCase().matchAll(/\b(in|to|from|at|call|phone|facetime|skype) (?=([a-z .-]{2,40}))/g)) for (let list = rest.trim().split(" ").slice(0, 3); list.length; list.pop()) { const zone = zoneOf(list.join(" ")); if (zone && !(PEOPLE.has(list.join(" ")) && !/^(?:in|from)$/.test(before))) return [list.join(" "), zone]; } return null; };
  const hit = find(said) ?? (/\b(?:them|her|him|there|mom|mum|dad|sister|brother|grandma|grandpa|family|friend|son|daughter)\b/.test(said) ? earlier.slice(-4).reverse().map(find).find(Boolean) : null); if (!hit) return null;
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone, [name, zone] = hit, gap = (wall(now, zone) - wall(now, mine)) / 36e5;
  const title = titled(name), say = hour => { const h = (hour % 24 + 24) % 24, whole = Math.floor(h), minute = Math.round((h - whole) * 60); return `${whole % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${whole < 12 ? "AM" : "PM"}`; };
  if (!gap) return `${title} has the same time as you, so any hour that suits you.`;
  const parts = [["morning", 8, 11], ["afternoon", 13, 17], ["evening", 18, 21]], asked = parts.find(([word]) => said.includes(word)), here = ([word, from, to]) => { const start = ((from - gap) % 24 + 24) % 24, day = Math.floor((start + gap) / 24); return { word, awake: start >= 7 && start + to - from <= 23, words: `**${say(start)} to ${say(start + to - from)}** your time. That is ${say(from)} to ${say(to)} there${day > 0 ? ", the next day" : day < 0 ? ", the day before" : ""}` }; };
  const want = asked && here(asked), others = parts.map(here).filter(each => each.awake && each.word !== want?.word), far = `${title} is ${Math.abs(gap)} hour${Math.abs(gap) === 1 ? "" : "s"} ${gap > 0 ? "ahead of" : "behind"} you.`;
  if (want) return `Call at ${want.words}. ${far}${want.awake ? "" : `\n\nYou would have to be up at night for that.${others.length ? ` Their ${others[0].word} is easier: ${others[0].words}.` : ""}`}`;
  return others.length ? `Good hours for both of you:\n\n${others.map(each => `- ${each.words}, their ${each.word}`).join("\n")}\n\n${far}` : `${far} That leaves few hours. The best: ${here(["evening", 20, 22]).words}.`;
}

/** WORLD-TIMES-1: the clock of another place: now, on a day, to call, and an hour of it on the clock here. */
function placesTold(ask, now, asks) {
  const there = thereNow(ask, now, asks);
  if (there) {
    // No hour to call, so the good ones follow.
    const hours = there.call === false ? callThere(`when is a good time to call in ${there.place}`, now) : null;
    return hours ? `${there.answer}\n\n${hours}` : there.answer;
  }
  let note = "";
  const turned = placeTimes(ask, now, place => { note ||= partsOf(place); return placeZone(place); });
  return turned ? `${turned}${note ? ` ${note}` : ""}` : callThere(ask, now, asks) ?? armyTime(ask);
}

function clock(ask, now) {
  if (/^(?:what time is it|what's the time|what is the time|whats the time|do you (?:have|know) the time|the time|time)(?: (?:right )?now)?$/i.test(ask)) return `It is ${timeWords(now)}.`;
  if (/^(?:what day is (?:it|today)|what's (?:the date|today's date|today)|what is (?:the date|today's date|today)|what(?:'s| is) the date today|what date is it|what day of the week is it|today's date)(?: today| now)?$/i.test(ask)) return `It is ${dateWords(now)}.`;
  if (/^what year is it$/i.test(ask)) return `It is ${now.getFullYear()}.`;
  const until = /^(?:how (?:many days|long)(?: is it)?(?: (?:left|to go))? (?:until|till|til|to|before)|days (?:until|till|til)|how far away is|how far off is) (.{3,40})$/i.exec(ask), when = /^(?:what day (?:is|of the week is)|when is|when's|what date is) (.{3,40}?)(?: this year)?$/i.exec(ask);
  const name = (until ?? when)?.[1], date = name && nextDate(name, now);
  if (!date) return null;
  const left = daysTo(now, date), words = dateWords(date);
  if (left < 0) return null;
  return left === 0 ? `That is today, ${words}.` : until ? `${left} ${left === 1 ? "day" : "days"}. It falls on ${words}.` : `${words}, ${left} ${left === 1 ? "day" : "days"} from now.`;
}

// ---- Sums ------------------------------------------------------------------
const show = value => {
  if (!Number.isFinite(value) || Math.abs(value) >= 1e15) return null;
  const rounded = Number(value.toPrecision(12)), few = Number(rounded.toFixed(Math.abs(rounded) < 1 ? 6 : 4));
  return { text: few.toLocaleString("en-US", { maximumFractionDigits: 6 }), exact: few === rounded };
};
const answer = (value, said, unit = "") => { const out = show(value); return out && (value === 0 || out.text !== "0") ? `${said} is ${out.exact ? "" : "about "}${out.text}${unit}.` : null; };

/** Adds, takes away, multiplies, divides, powers and brackets. Throws on anything else. */
export function calculate(source) {
  const tokens = source.match(/\d+(?:\.\d+)?|\.\d+|[-+*/^()]|\S/g) ?? [];
  let at = 0;
  const bad = () => { throw new Error("not a sum"); };
  const base = () => {
    const token = tokens[at++];
    if (token === "(") { const value = sum(); return tokens[at++] === ")" ? value : bad(); }
    if (token === "-") return -power();
    return /^[\d.]/.test(token ?? "") ? Number(token) : bad();
  };
  const power = () => { const value = base(); if (tokens[at] !== "^") return value; at++; return value ** power(); };
  const product = () => { let value = power(); while (tokens[at] === "*" || tokens[at] === "/") value = tokens[at++] === "*" ? value * power() : value / power(); return value; };
  const sum = () => { let value = product(); while (tokens[at] === "+" || tokens[at] === "-") value = tokens[at++] === "+" ? value + product() : value - product(); return value; };
  const value = sum();
  return at === tokens.length ? value : bad();
}
const NUMBER = String.raw`[$€£]?(-?\d[\d,]*(?:\.\d+)?)`, number = text => Number(text.replaceAll(",", ""));
const ASKS = /^(?:what(?:'s| is|s)|how much is|calculate|compute|work out|solve) /i;

// "Divide 126 by 5", "subtract 45 from 100", "half of 86": the same sum in signs.
const FIGURE = "[$€£]?(\\d[\\d,]*(?:\\.\\d+)?)", SPOKEN = [
  [`divide ${FIGURE} by ${FIGURE}`, "$1 / $2"], [`multiply ${FIGURE} (?:by|and|times|with) ${FIGURE}`, "$1 * $2"], [`(?:subtract|take|take away) ${FIGURE} from ${FIGURE}`, "$2 - $1"], [`add (?:up )?${FIGURE}(?:,| and| to| plus) ${FIGURE}(?:(?:,| and|, and| plus) ${FIGURE})?`, (all, a, b, c) => `${a} + ${b}${c ? ` + ${c}` : ""}`],
  [`(?:a )?half of ${FIGURE}`, "$1 / 2"], [`(?:a|one) third of ${FIGURE}`, "$1 / 3"], [`(?:a|one) (?:quarter|fourth) of ${FIGURE}`, "$1 / 4"], [`(?:double|twice) ${FIGURE}`, "$1 * 2"], [`triple ${FIGURE}`, "$1 * 3"],
].map(([words, signs]) => [new RegExp(`^${words}$`, "i"), signs]);
const inSigns = ask => { const bare = ask.replace(ASKS, ""), found = SPOKEN.find(([words]) => words.test(bare)); return found ? `what is ${bare.replace(...found)}` : ask; };

function sums(asked) {
  // "How do I split 950 with my roommate" has two who pay.
  const ask = inSigns(asked.replace(/^how (?:do|should|can|would|could) (?:i|we) (?=(?:split|divide) )/i, "").replace(/^((?:split|divide) .*\d.*?) with (?:my |a |an |the )?(?:(?:best |only |other )?(?:roommate|flatmate|housemate|friend|partner|wife|husband|spouse|girlfriend|boyfriend|brother|sister|mom|dad|co-?worker|neighbou?r|fianc[eé]e?)|him|her|someone|one other person)(?: evenly| equally)?(?=[?.! ]*$)/i, "$1 between 2 people")), bare = ask.replace(ASKS, "").replace(/ ?=$/, "");
  // "45 minus 10%", "45 + 8% tax".
  const change = kept(`^${NUMBER} ?(\\+|plus|-|minus|less) ?(\\d+(?:\\.\\d+)?) ?(?:%|percent)(?: (?:of )?(?:sales )?(?:tax|tip|off|discount))?$`, "i").exec(bare);
  if (change) {
    const whole = number(change[1]), part = whole * number(change[3]) / 100, more = /^(?:\+|plus)$/i.test(change[2]), sign = /[$€£]/.exec(ask)?.[0] ?? "", cash = value => sign + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${cash(whole)} ${more ? "plus" : "minus"} ${change[3]}% is ${cash(more ? whole + part : whole - part)}. The ${change[3]}% is ${cash(part)}.`;
  }
  const share = kept(`^(?:an? )?(\\d+(?:\\.\\d+)?) ?(?:%|percent)(?: (tip|discount|(?:sales )?tax))? (?:of|on|off(?: of)?) ${NUMBER}$`, "i").exec(bare);
  if (share) {
    const part = number(share[1]) / 100 * number(share[3]), whole = number(share[3]), money = /\$| off /i.test(bare) || share[2], sign = /[$€£]/.exec(ask)?.[0] ?? (/ off /i.test(bare) ? "" : signOf(ask)), cash = value => (money ? withSign(sign, value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : show(value)?.text);
    if (/ off /i.test(bare) || share[2]?.toLowerCase() === "discount") return `${share[1]}% off ${cash(whole)} is ${cash(whole - part)}. You save ${cash(part)}.`;
    if (share[2]) return `${/^(?:8|11|18)(?!\d)|^8\d(?!\d)/.test(share[1]) ? "An" : "A"} ${share[1]}% ${share[2].toLowerCase()} on ${cash(whole)} is ${cash(part)}, so ${cash(whole + part)} in all.`;
    return `${share[1]}% of ${cash(whole)} is ${cash(part)}.`;
  }
  const bill = kept(`^(?:split|divide)(?: (?:a|the|my|our|this))?(?: (?:bill|check|total|dinner|tab))?(?: of)? ${NUMBER}(?: (?:dollars?|euros?|pounds?|bucks))?(?: bill| check| total)?,? (?:(?:between|among|by|with|for|into|over)? ?(\\d{1,3}|two|three|four|five|six|seven|eight|nine|ten)(?: of us| people| persons?| friends| ways?| parts?| adults)?)(?:,? (?:with|plus|and|including|incl|adding|add)(?: an?)? (\\d{1,2}(?:\\.\\d)?) ?(?:%|percent)(?: tip)?)?$`, "i").exec(ask);
  // "Divide 126 by 5" is a sum; a bill has people, or a tip.
  if (bill && (/^split/i.test(ask) || /\b(?:between|among|us|people|persons?|friends|ways?|tip)\b/i.test(ask))) {
    const whole = number(bill[1]), people = Number(bill[2]) || ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"].indexOf(bill[2].toLowerCase()), tip = Number(bill[3] ?? 0), all = whole * (1 + tip / 100);
    // A share is rounded up to the cent, so the bill is never short.
    const sign = signOf(ask), cash = cashIn(sign);
    if (people > 1) return `${tip ? `With ${/^(?:8|11|18)(?!\d)|^8\d(?!\d)/.test(bill[3]) ? "an" : "a"} ${bill[3]}% tip it comes to ${cash(all)}. ` : ""}Each of the ${people} pays ${cash(Math.ceil(Number((all / people * 100).toFixed(6))) / 100)}.`;
  }
  // "15% tip on 64.50 split 3 ways".
  const shared = kept(`^(?:an? )?(\\d{1,2}(?:\\.\\d)?) ?(?:%|percent) tip on ${NUMBER}(?: (?:dollars?|bucks))?,? (?:and )?(?:split|divided|shared)(?: it)?(?: (?:between|among|by|with|for|into))? (\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten)(?: ways?| people| of us| friends)?$`, "i").exec(bare);
  if (shared) return sums(`split ${shared[2]} between ${shared[3]} people with ${shared[1]}% tip`);
  const root = kept(`^(?:the )?square root of ${NUMBER}$`, "i").exec(bare);
  if (root) return number(root[1]) < 0 ? null : answer(Math.sqrt(number(root[1])), `The square root of ${root[1]}`);
  // "87 plus 92 plus 78 divided by 3" goes by the rules, and whoever adds as many numbers as they divide by wants the average.
  const told = reckoned(ask, bare)?.answer ?? null, row = told && /\b(?:plus|divided)\b|\+/.test(asked) && /^([\d.,]+(?: ?(?:\+|plus) ?[\d.,]+)+) ?(?:\/|÷|divided by|over) ?(\d+)$/i.exec(bare);
  const each = row ? row[1].split(/ ?(?:\+|plus) ?/i).map(number) : []; if (each.length < 2 || each.length !== Number(row[2])) return told;
  const all = each.reduce((sum, one) => sum + one, 0); return `${told} If you want the average, add first and then divide: ${Number(all.toFixed(2)).toLocaleString("en-US")} ÷ ${each.length} is ${Number((all / each.length).toFixed(2)).toLocaleString("en-US")}.`;
}
/** Figures and signs only, as { answer, value, sign }. "$64 times 3" keeps its dollars. */
function reckoned(ask, bare = inSigns(ask).replace(ASKS, "").replace(/ ?=$/, "")) {
  const text = bare.toLowerCase().replaceAll(",", "").replace(/\b(?:times|multiplied by)\b|×|(?<=\d) ?x ?(?=[$€£]?\d)/g, "*").replace(/\b(?:divided by|over)\b|÷/g, "/").replace(/\bplus\b/g, "+").replace(/\b(?:minus|take away)\b|−/g, "-")
    .replace(/\bto the power of\b/g, "^").replace(bare === ask ? / to the (\d+)(?:st|nd|rd|th) power\b/g : / to the (\d+)(?:st|nd|rd|th)(?: power)?\b/g, "^$1").replace(/ squared\b|²/g, "^2").replace(/ cubed\b|³/g, "^3").replace(/\s+/g, " ").trim();
  const signs = new Set(text.match(/[$€£]/g)), [sign = ""] = signs, figures = text.replace(/[$€£](?=\.?\d)/g, "");
  // Dollars times dollars mean nothing, dollars by dollars are a plain number, and "$5 + 3 × 2" can be read two ways.
  if (signs.size > 1 || sign && (/[$€£][\d.]+ ?[*/^] ?[$€£]|\^/.test(text) || /[*/]/.test(text) && /\d\)* ?[-+] ?/.test(text) && !/^\(/.test(text))) return null;
  // A bare "555-1234" or "9/11" is a phone number or a date, not a sum.
  if (!/^[\d.+\-*/^() ]+$/.test(figures) || !/\d\)* ?[-+*/^] ?[(\d.-]/.test(figures) || (bare === ask && !sign && !/[*^+]| [-/] /.test(figures))) return null;
  if (/^(?:9\/11|24\/7|7\/11)$/.test(figures)) return null;
  // Long tails of figures are worked with, not read out.
  const words = text.replace(/([$€£]?)(\d+\.\d{5,})/g, (all, cash, digits) => cash + Number(Number(digits).toFixed(cash ? 2 : 4))).replace(/([$€£]\d*\.\d)(?!\d)/g, "$10").replace(/ ?([-+*/]) ?/g, " $1 ").replaceAll("*", "×").replaceAll("/", "÷").replace(/^ - /, "-").replace(/([×÷+^-]) - /g, "$1 -").replace(/\( - /g, "(-").trim();
  try {
    const value = calculate(figures), cash = sign && cashIn(sign), cent = Number(value.toFixed(2));
    if (!sign) { const said = answer(value, words); return said && { answer: said, value, sign }; }
    if (!Number.isFinite(value) || Math.abs(value) >= 1e13) return null;
    return { answer: `${words} is ${Math.abs(cent - value) < 1e-9 * Math.max(1, Math.abs(value)) ? "" : "about "}${value < 0 ? "-" : ""}${cash(Math.abs(cent))}.`, value, sign };
  } catch { return null; }
}

// ---- Units -----------------------------------------------------------------
// [kind, size in the kind's base unit, singular, plural, other spellings]
const UNITS = [
  ["length", .001, "millimeter", "millimeters", "mm"], ["length", .01, "centimeter", "centimeters", "cm"], ["length", 1, "meter", "meters", "m", "metre", "metres"], ["length", 1000, "kilometer", "kilometers", "km", "kms", "kilometre", "kilometres"],
  ["length", .0254, "inch", "inches", "in"], ["length", .3048, "foot", "feet", "ft"], ["length", .9144, "yard", "yards", "yd", "yds"], ["length", 1609.344, "mile", "miles", "mi"],
  ["weight", .001, "gram", "grams", "g"], ["weight", 1, "kilogram", "kilograms", "kg", "kgs", "kilo", "kilos"], ["weight", .45359237, "pound", "pounds", "lb", "lbs"], ["weight", .028349523125, "ounce", "ounces", "oz"], ["weight", 6.35029318, "stone", "stone"], ["weight", 907.18474, "ton", "tons"],
  // US kitchen measures.
  ["volume", .001, "milliliter", "milliliters", "ml", "millilitre", "millilitres"], ["volume", 1, "liter", "liters", "l", "litre", "litres"], ["volume", .00492892159375, "teaspoon", "teaspoons", "tsp"], ["volume", .01478676478125, "tablespoon", "tablespoons", "tbsp"],
  ["volume", .0295735295625, "fluid ounce", "fluid ounces", "fl oz"], ["volume", .2365882365, "cup", "cups"], ["volume", .473176473, "pint", "pints", "pt"], ["volume", .946352946, "quart", "quarts", "qt"], ["volume", 3.785411784, "gallon", "gallons", "gal"],
  ["time", 1, "second", "seconds", "sec", "secs"], ["time", 60, "minute", "minutes", "min", "mins"], ["time", 3600, "hour", "hours", "hr", "hrs"], ["time", 86400, "day", "days"], ["time", 604800, "week", "weeks"],
  ["speed", 1.609344, "mile an hour", "miles an hour", "mph", "miles per hour"], ["speed", 1, "kilometer an hour", "kilometers an hour", "kph", "km/h", "kmh", "kilometers per hour", "kilometres per hour"], ["speed", 1.852, "knot", "knots"], ["speed", 3.6, "meter a second", "meters a second", "m/s", "meters per second", "metres per second"],
  // EXACT-ANSWERS-1: land and floors, files, tires, food and engines.
  ...[["foot", "feet", .09290304, "ft"], ["yard", "yards", .83612736, "yd"], ["inch", "inches", .00064516, "in"], ["mile", "miles", 2589988.110336, "mi"], ["meter", "meters", 1, "m", "metre", "metres"], ["centimeter", "centimeters", .0001, "cm", "centimetre", "centimetres"], ["kilometer", "kilometers", 1e6, "km", "kilometre", "kilometres"]].map(([one, many, size, short, ...more]) => ["area", size, `square ${one}`, `square ${many}`, `sq ${one}`, `sq ${many}`, `sq ${short}`, ...more.map(each => `square ${each}`)]),
  ["area", 4046.8564224, "acre", "acres"], ["area", 10000, "hectare", "hectares", "ha"],
  ["data", 1e3, "kilobyte", "kilobytes", "kb"], ["data", 1e6, "megabyte", "megabytes", "mb", "megs"], ["data", 1e9, "gigabyte", "gigabytes", "gb", "gigs"], ["data", 1e12, "terabyte", "terabytes", "tb"],
  ["pressure", 6.894757293168, "PSI", "PSI", "psi"], ["pressure", 100, "bar", "bar", "bars"], ["pressure", 1, "kilopascal", "kilopascals", "kpa"],
  // The calorie on a food label is a kilocalorie.
  ["energy", 4.184, "calorie", "calories", "kcal", "kilocalories", "cal", "cals"], ["energy", 1, "kilojoule", "kilojoules", "kj"],
  ["power", .001, "watt", "watts"], ["power", 1, "kilowatt", "kilowatts", "kw"], ["power", .745699872, "horsepower", "horsepower", "hp"],
].map(([kind, size, one, many, ...more]) => ({ kind, size, one, many, names: [one, many, ...more] }));
const unitOf = name => UNITS.find(unit => unit.names.includes(name.toLowerCase()));
const TEMPERATURE = /^(?:degrees? )?(f|fahrenheit|c|celsius|centigrade)$/i;

const units = ask => unitTurn(ask)?.answer ?? null;
/** "95 minutes is about 1.583 hours" is no time anyone can use: "that is 1 hour 35 minutes". */
function hoursToo(a, b, amount, out) {
  if (a.kind !== "time" || !/^(?:hour|day)$/.test(b.one) || Number.isInteger(out) || out < 1) return "";
  const small = b.one === "hour" ? [60, "minute"] : [24, "hour"], all = Math.round(out * small[0]), big = Math.floor(all / small[0]), rest = all % small[0]; if (!rest || Math.abs(all - out * small[0]) > .01) return "";
  return `, that is ${big} ${b.one}${big === 1 ? "" : "s"} ${rest} ${small[1]}${rest === 1 ? "" : "s"}`;
}
/** "Two and a half cups", "a cup and a half", "half a mile", "a gallon", "minus five": the amounts people say, as figures. */
const amounts = asked => inFigures(asked).replace(/(?<= (?:in|per|are|is) |^(?:convert |what(?:'s| is) )?)(?:an? |one |1 )([a-z]+) and a half\b/, "1.5 $1").replace(/\bhalf (?:an? |of an? )?(?=[a-z])/, "0.5 ").replace(/\b(?:an? |one )?quarter (?:of an? |an? )?(?=[a-z])/, "0.25 ").replace(/\b(?:minus|negative) (?=\d)/, "-").replace(/^(convert |what(?:'s| is) |how much is )?an? (?=[a-z]+ (?:in|to|into) )/, (all, lead = "") => `${lead}1 `);
const unitTurn = asked => readTurn(asked) ?? readTurn(amounts(asked));
/** { answer }, and for all but temperatures also what was turned into what. */
function readTurn(asked) {
  const ask = asked.replace(/(?<=\b|\d)(mm|cm|km|m|ft|in|yd|mi)(?:²|2\b)/gi, "sq $1").replace(/\bsq\. ?/gi, "sq ");
  const many = /^(?:how many |(?=(?:square|sq) ))([a-z/ ]{1,18}?) (?:(?:are |is )?(?:there )?(?:in|per)|is|are|equals?|makes?) (?:(an?|one|half an?|\d[\d,]*(?:\.\d+)?) ?)?([a-z/ ]{1,18}?)$/i.exec(ask);
  const turn = kept(`^(?:convert |what(?:'s| is| are) |how (?:much|fast|big|far|long|heavy|large) (?:is|are) )?${NUMBER} ?(?:°|degrees? )?([a-z/ ]{1,18}?) (?:to|in|into) (?:°|degrees? )?([a-z/ ]{1,18})$`, "i").exec(ask);
  // "What's 72 degrees in celsius": there are only two scales, so the other one is meant.
  const bare = /^(?:convert |turn |change |what(?:'s| is| are) |how (?:much|hot|cold|warm) is )?(-?\d{1,4}(?:\.\d+)?) ?(?:(?:°|degrees?) ?(?:to|in|into) (?:°|degrees? )?(f|c)|(?:°|degrees? )?(?:to|in|into) (?:°|degrees? )?(fahrenheit|celsius|centigrade))$/i.exec(ask);
  if (bare) { const given = Number(bare[1]), cold = /^c/i.test(bare[2] ?? bare[3]); return { answer: `${given}°${cold ? "F" : "C"} is ${Number((cold ? (given - 32) * 5 / 9 : given * 9 / 5 + 32).toFixed(1))}°${cold ? "C" : "F"}.` }; }
  if (!many && !turn) return null;
  const amount = turn ? number(turn[1]) : /^half/i.test(many[2] ?? "") ? .5 : /^\d/.test(many[2] ?? "") ? number(many[2]) : 1, from = turn ? turn[2] : many[3], to = turn ? turn[3] : many[1];
  const [hot, cold] = [TEMPERATURE.exec(from), TEMPERATURE.exec(to)];
  if (hot && cold) {
    const f = /^f/i.test(hot[1]), value = f ? (amount - 32) * 5 / 9 : amount * 9 / 5 + 32;
    return f === /^f/i.test(cold[1]) ? null : { answer: `${amount}°${f ? "F" : "C"} is ${Number(value.toFixed(1))}°${f ? "C" : "F"}.` };
  }
  let a = unitOf(from), b = unitOf(to);
  // "Ounces in a cup" means fluid ounces.
  const fluid = unit => (unit?.one === "ounce" ? unitOf("fluid ounce") : unit);
  if (a?.kind === "volume") b = fluid(b); else if (b?.kind === "volume") a = fluid(a);
  if (!a || !b || a === b || a.kind !== b.kind) return null;
  const out = amount * a.size / b.size, value = out >= 100 ? Number(out.toFixed(1)) : Number(out.toPrecision(4)), exact = Math.abs(value - out) < 1e-9 * Math.abs(out);
  const words = n => n.toLocaleString("en-US", { maximumFractionDigits: 6 });
  return { value: out, unit: b, turn: { amount, from: a.many, to: b.many }, answer: `${words(amount)} ${amount === 1 ? a.one : a.many} is ${exact ? "" : "about "}${words(value)} ${value === 1 ? b.one : b.many}${hoursToo(a, b, amount, out)}.${a.kind === "data" ? " Windows counts in steps of 1,024, so there it can look a little different." : ""}` };
}

// ---- Sums in other words, and sums that go on ----------------------------------
/** The same sum once its words are figures: "fifteen percent tip on an 80 dollar bill". */
function spokenSum(text) {
  const told = inFigures(text), ask = tidy(told).replace(/(?<= (?:on|of|off) [$€£]?[\d,.]+) (?:bill|check|tab|meal|dinner|lunch|order)$/, "");
  return sums(ask) ?? (told === String(text ?? "").toLowerCase() ? null : plainSum(told) ?? moneySum(told) ?? everydaySum(told));
}
/** A whole question with its answer and, where there is one, the result to go on from. */
function sumState(text, named = false) {
  // SUM-SAY-1: the same sum in other words, under the name it has here.
  const other = named ? null : saySum(text) ?? dailySum(text), renamed = other?.ask && sumState(other.ask, true); if (renamed) return renamed;
  const ask = tidy(inFigures(text)), money = /[$€£]|\b(?:tip|tax|discount|bill|check|rent)\b| off /.test(ask), turned = unitTurn(ask);
  if (turned) return { ask, ...turned };
  const plain = reckoned(ask); if (plain) return { ask, money: !!plain.sign, ...plain };
  const said = other?.answer ?? sums(ask) ?? goodsSum(text) ?? changeSum(text) ?? spokenSum(text) ?? plainSum(text) ?? moneySum(text) ?? sharedSum(text) ?? everydaySum(text); if (!said) return null;
  // "A 15% tip on $64.00 is $9.60, so $73.60 in all": the tip, and the whole.
  const tip = /^An? [\d.]+% [a-z ]+ on \S+ is ([$€£])([\d,.]+), so [$€£]([\d,.]+) in all\.$/.exec(said), number = digits => Number(digits.replaceAll(",", ""));
  if (tip) return { ask, money, answer: said, sign: tip[1], value: number(tip[2]), total: number(tip[3]) };
  const found = /^[^*\n]*?(about )?\*\*([$€£]?)(-?\d[\d,]*(?:\.\d+)?)(?: each\.?)?\*\*/.exec(said) ?? /^[^*\n]*?\b(?:is|pays) (about )?([$€£]?)(-?\d[\d,]*(?:\.\d+)?)\.(?: |$)/.exec(said);
  // A rounded figure is not one to go on from.
  return { ask, money, answer: said, ...(found && !found[1] ? { sign: found[2] || (money ? home.sign : ""), value: number(found[3]) } : {}) };
}

/** The last thing asked that wasn't only "another one" or "roll again". */
export const askedBefore = asks => asks.findLast(words => !/^\W*(?:(?:tell me|give me|and) )?(?:another|one more|more)\b/i.test(words) && !isOnceMore(words)) ?? "";

/** What comes after a heavy line (what-next.mjs, grief.mjs), before any tool reads it. Null when the line is dangerous by itself. */
export function heavyAfter(text, earlier = []) {
  const next = talkOn(text, earlier) ?? hardNext(text, earlier) ?? griefNext(text, earlier); return next && parseQuickRequest(text, new Date(), earlier.at(-1) ?? "", earlier)?.answer === next ? next : null;
}
/** AFTER-CARE-1: "he's 20 pounds", "he seems fine" after "my dog ate chocolate" had brought the same four sentences each time. */
/** ADDED-TALK-1: one of the last lines opened an everyday talk of hers. */
export const inHomeTalk = (asks = []) => asks.slice(-3).some(line => !!homeTalk(line, []));
export const petNext = (text, earlier = []) => homeTalk(text, earlier);
/** Two plain clock times are answered further down, by dateSum, in the unit that was asked for. */
const hoursWorked = (text, now) => { const answer = timeWork(text); return answer && !dateSum(tidy(text), now) ? answer : null; };
/** "How much is that at 18 an hour", right after the hours were worked out. */
function wageFor(text, asks) {
  const rate = /^(?:(?:and|so|ok|okay|what|whats|how much|is|does|would|do|did|will|i|that|it|this|be|make|makes|made|get|come to|pay|paid|if|at|for|with|earn) )*[$€£]?(\d{1,3}(?:\.\d+)?)(?: dollars| bucks)? (?:an|per|a) hour(?: (?:how much|what) (?:is|does|would|do|did|will) (?:that|it|i)(?: be| make| come to| get| earn)?)?$/.exec(tidy(inFigures(text)).replace(/['’]/g, "")), worked = rate && timeWork(asks.at(-1) ?? "");
  const hours = worked && (/\bor ([\d.]+) hours\b/.exec(worked) ?? /^\*\*(\d+) hours?\*\*/.exec(worked)); if (!hours) return null;
  return { answer: `**$${(Number(hours[1]) * Number(rate[1])).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}** for ${hours[1]} hours at $${rate[1]} an hour, before taxes.` };
}
// A sum put in the words another reader knows goes through them all, once.
let asking = false;
function sameAsk(ask, now) { if (asking) return null; asking = true; try { return parseQuickRequest(ask, now)?.answer ?? null; } finally { asking = false; } }
// The answers about food and an allergy that were checked beforehand.
const checkedForAllergy = ask => withoutEggs(ask) ?? mealsWithoutEggs(ask) ?? allergyMeals(ask) ?? allergyFood(ask);
/**
 * { answer } with the exact answer in words, or null when Athena should answer. `earlier` holds the last few things asked, for "what time do i put it in".
 * @param {{text: string, from: "chat"|"note"}[]} known ALLERGY-KEPT-1: what was typed earlier in this chat and her notes, where they name an allergy
 */
export function parseQuickRequest(text, now = new Date(), before = "", earlier = [], known = [], farther = earlier) {
  const found = readLine(...arguments); if (arguments.length < 2 || found?.source) return found;
  const read = (line, asks = earlier, far = farther) => readLine(line, now, asks.at(-1) ?? before, asks, known, far), both = inOneBreath(text, found, read, earlier, farther) ?? found;
  if (both || !farther.length) return both;
  const lines = inTwoLines(farther, line => readLine(line, now, "", [], known)); return lines === farther ? null : read(text, lines.slice(-4), lines);
}
function readLine(text, now = new Date(), before = "", earlier = [], known = [], farther = earlier) {
  const bare = plainHome(text); if (bare !== text) return readLine(bare, ...[...arguments].slice(1));
  // "How much tylenol for a forty pound kid" has an answer without the weight and a better one with it.
  const counted = arguments.length > 1 && COUNTED.test(String(text ?? "")) ? spokenFigures(text) : "", figured = counted && asSpoken(counted, now, before, earlier, known, farther); if (figured && !figured.grumble) return figured;
  const own = asSpoken(...arguments); if (own || arguments.length < 2) return own;
  // A-LINE-SAID-1: in a talk, "yeah, well, it was an accident" is "it was an accident", in this line and in those before it.
  const bared = line => { const bare = bareLine(line); return usualWords(bare) || bare; }, lines = earlier.map(bared), ways = bareLines(text); if (!ways.length && lines.some((one, i) => one !== earlier[i])) ways.push(text);
  // FIGURES-HEARD-1: "can my three year old have popcorn", "how many days since march third nineteen ninety": numbers as they are spoken.
  for (const line of [text, ...ways]) { const counted = spokenFigures(line); if (counted) ways.push(counted); }
  // USUAL-WORDS-1: "my mother kicked me out", "my sink will not drain".
  for (const line of [text, ...ways]) { const usual = usualWords(line); if (usual) ways.push(usual); }
  for (const line of ways) { const said = asSpoken(line, now, bared(before), lines, known, farther.map(bared)); if (said && !(said.grumble && earlier.length)) return said; }
  const told = withoutDay(text), said = told && asSpoken(told, now, bared(before), lines, known, farther.map(bared)); if (said && !said.urgent && !said.source && !(said.grumble && earlier.length) && !/\b911\b|^1\. /.test(said.answer)) return said;
  return null;
}
const NUMBERED = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|third|quarter|half|eighth|eighths)\b/i;
const COUNTED = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)[ -](?:pounds?|lbs?|years?|months?|weeks?|days? old|ounces?|oz|grams?|kilos?|kg|miles?|people|percent|feet|foot|gallons?)\b/i;
/** The line with its numbers in figures, or "" when it has none in words. */
function spokenFigures(text) {
  // "My three-year-old" is written with hyphens by everybody who learned it, and by her hearing.
  const said = datesInFigures(besides(String(text ?? "").trim()).replace(/(?<=\p{L})-(years?|months?|weeks?|days?)[- ]old(?=s?\b)/giu, " $1 old")); if (!NUMBERED.test(said) || said.length > 200) return said === String(text ?? "").trim() ? "" : said;
  const counted = inFigures(said).replace(/\b(19|20) (\d\d)\b(?! ?(?:dollars|percent|%|minutes|hours|pounds|people))/g, "$1$2").replace(/\b(at|by|from|to|until|till|after|before|its|it's) (1[0-2]|[1-9]) ([0-5]\d)\b/g, "$1 $2:$3");
  return counted === said.toLowerCase() ? "" : counted;
}
// `farther`: eight lines back instead of four. Only the everyday talks read it: a trip is planned in more than five lines.
function asSpoken(text, now = new Date(), before = "", earlier = [], known = [], farther = earlier) {
  // BARE-QUESTION-1: "okay so, do you know how long I boil corn" is the question in it, once the whole sentence found nothing.
  const sooner = arguments.length > 1 && homeSooner(text, farther); if (sooner) return { answer: sooner, source: "" };
  const figure = arguments.length > 1 && BMI.test(String(text ?? "")) && farther.length ? realSum(text, farther, now, known) : ""; if (figure) return { answer: figure };
  let own = readAlone(...arguments); const bare = own ? "" : bareQuestion(text); if (bare) { own = readAlone(bare, ...[...arguments].slice(1)); if (own?.grumble) own = null; }
  const aside = own || arguments.length < 2 ? "" : asideSaid(text); if (aside) return { answer: aside, source: "", aside: true };
  // LIFE-TIPS-1: "my boss yelled at me" is more than a grumble, and one of the everyday talks knows more than a tip.
  const tipped = () => { const tip = lifeTip(text, farther.slice(-4)); return tip ? { answer: tip, source: "", tip: true } : null; };
  if (own || arguments.length < 2) return own?.grumble && arguments.length > 1 && tipped() || own;
  // HOME-TALKS-1: the second and third line of an everyday talk.
  const atHome = said => homeTalk(said, farther, (question, ouch) => { const one = readAlone(question, now, "", [], known); return one && (ouch || !one.grumble) ? one.answer : ""; });
  // BARE-TALK-1: "do you know how to fix a leaky faucet", "I was wondering what I should wear": the everyday talks hear the question in it too.
  const asked = /\bremind me\b/i.test(text) || !/\?$/.test(bare) ? "" : /\bi (?:don['’]?t|do not|never|wonder|forgot|can['’]?t)\b/i.test(text) ? bareQuestion(text, { tools: true }) : bare, home = atHome(text) || (asked ? atHome(asked) : ""); if (home) return { answer: home, source: "" };
  const tip = tipped(); if (tip) return tip;
  if (!earlier.length) { const sum = realSum(text, [], now, known); return sum ? { answer: sum } : own; }
  // TOLD-TOGETHER-1: the bare question at the end of a story told in short lines.
  let urgent = false; const answer = toldTogether(text, earlier, line => { const one = readAlone(line, now, "", [], known); urgent = Boolean(one?.urgent); return one && !one.source && !one.faith && !one.grumble ? one.answer : ""; });
  if (answer) return { answer, source: "", ...(urgent ? { urgent } : {}) };
  // SUM-REAL-1: the next sentence after a sum, and figures asked for the way people say them.
  const sum = realSum(text, farther, now, known); return sum ? { answer: sum } : null;
}
const realSum = (text, asks, now, known) => sumReal(text, asks, ask => readAlone(ask, now, "", [], known)?.answer ?? null, now);
/** One line alone, or with the lines before where a reader asks for them. */
function readAlone(text, now = new Date(), before = "", earlier = [], known = [], asks = earlier) {
  // The Ask bar tries the unfinished words with only the text: nothing may be remembered then.
  const sent = arguments.length > 1, chance = parseChance(text, before);
  if (chance) return { answer: chance, source: "chance" };
  // ELDER-1: "dad fell yesterday" is a story of yesterday, and the danger is today's.
  const elder = elderAnswer(text, asks); if (elder) return { answer: elder, source: "", urgent: true };
  // LONG-AGO-1: "last night I burned the rice" is a story, and its steps would come a day late.
  const fainted = afterFaint(text, earlier) || sent && thatMeans(text, earlier); if (fainted) return { answer: fainted, source: "", urgent: true };
  if (longAgo(text)) { const fell = afterFall(text); return fell ? { answer: fell, source: "", urgent: true } : null; }
  // WHO-FOR-1: "should I give her tylenol" is read with the baby of the lines before in it.
  const typed = text; if (sent) text = whoFor(text, asks);
  // IN-PARTS-1: "he has a fever", after "my baby is 5 weeks old".
  const danger = text => safetyAnswer(text) ?? burnAnswer(text) ?? emergencyAnswer(text) ?? mishapAnswer(text) ?? (/\bback\b/i.test(text) && dangerSign(text, undefined, earlier) || null) ?? bodyFacts(text, earlier) ?? safeHome(text);
  // "My daughter hit her head", "she threw up": what the two say together, when neither says it alone.
  const grown = (text, asks) => { const both = sent ? together(text, asks) : "", read = text => plainDanger(text) ?? danger(text) ?? crisisAnswer(text), said = both && read(both); return said && said !== read(both.slice(0, both.lastIndexOf(" and "))) ? said : null; };
  const whole = sent ? inOne(text, asks) : text, safe = (sent ? heavyNext(text, asks) ?? feverAge(text, asks) ?? feverWhen(text, asks) ?? doseNext(typed, asks) ?? feverNext(typed, asks) : null) ?? (whole === text ? null : danger(whole) ?? crisisAnswer(whole)) ?? grown(text, asks) ?? danger(text);
  if (safe) return { answer: safe, source: "", urgent: true };
  const dose = (sent ? eatingTrouble(text, asks) ?? afterBirth(text, asks) ?? medicineWheel(text, asks) ?? petSwallowed(text, asks) ?? petSick(text, asks) : eatingTrouble(text) ?? afterBirth(text) ?? medicineWheel(text) ?? petSwallowed(text) ?? petSick(text)) ?? doseNext(typed, earlier) ?? doseAnswer(text, earlier) ?? coldAnswer(text) ?? kidsMedicine(text, earlier) ?? crisisAnswer(text, undefined, earlier) ?? (dangerSign(text, undefined, earlier) || null) ?? (sent && whole !== text ? plainDanger(whole, before) : null) ?? plainDanger(text, before) ?? afterFall(text) ?? (sent ? talkOn(text, asks) ?? hardNext(text, asks) ?? griefNext(text, asks) : null) ?? heavyWords(text, sent ? asks : []);
  if (dose) return { answer: dose, source: "", urgent: true };
  // OLD-DOG-1: "he walks in circles sometimes", "should I be worried", about a dog of twelve.
  const dog = sent && oldDog(text, earlier); if (dog) return { answer: dog, source: "" };
  const ache = acheAnswer(text, undefined, earlier);
  if (ache) return { answer: ache, source: "", ache: true };
  const upEarly = oddMorning(text, now);
  if (upEarly) return { answer: upEarly, source: "" };
  // CARRIED-1: "should I still go to my mom's birthday", after "I think I have the flu".
  const carriedOn = carriedAnswer(text, earlier);
  if (carriedOn) return { answer: carriedOn, source: "", ...(carriedOn === MEETING ? { young: NOT_ALONE } : {}) };
  // DINNER-TALK-1: "I have chicken and rice", "no oven", after "what should I cook".
  const dishes = !sent || known.some(one => /allerg/i.test(one?.text ?? "")) || mealsWithoutEggs(text) ? "" : dinnerAnswer(text, earlier);
  if (dishes) return { answer: dishes, source: "", meal: true };
  // HER-LIFE-1: "do you ever get lonely" gets the truth, and no story of waiting at the kitchen table.
  const life = herLife(text, earlier);
  if (life) return { answer: life, source: "" };
  const scam = scamAnswer(text);
  if (scam) return { answer: scam, source: "" };
  // "N how many weeks is that", after "how many days until march 1".
  if (before && /^(?:(?:n|and|so|ok|then|hey)[, ]+)*(?:how many|whats that in|what is that in|in) (weeks|months)(?: (?:is|are|would|does|do) (?:that|it|this|there)(?: be| make)?)?$/i.test(String(text ?? "").replace(/['’]/g, "").trim().replace(/[?!.]+$/, ""))) {
    const days = Number(/\b(\d{1,5}) days\b/.exec(parseQuickRequest(before, now)?.answer ?? "")?.[1] ?? 0), weeks = Math.floor(days / 7), rest = days % 7;
    if (days && /weeks/i.test(text)) return { answer: weeks ? `${days} days are ${weeks} week${weeks > 1 ? "s" : ""}${rest ? ` and ${rest} day${rest > 1 ? "s" : ""}` : ""}.` : `${days} days, so less than a week.` };
    if (days) return { answer: `${days} days are about ${Math.max(1, Math.round(days / 30.44 * 2) / 2)} month${days > 38 ? "s" : ""}.` };
  }
  const counted = other => other && (other.answer ?? sumState(other.ask, true)?.answer ?? driveTime(other.ask) ?? sameAsk(other.ask, now)), told = counted(saySum(text)) || counted(dailySum(text)) || counted(dailyNext(text, asks, partySum)) || counted(wageFor(text, asks));
  if (told) return { answer: told };
  const chord = /\bchord/i.test(text) && chordAnswer(text); if (chord) return { answer: chord, source: "" };
  const trip = familySum(text) ?? greeting(text, before) ?? gasCost(text, earlier) ?? gasFor(text) ?? driveTime(text) ?? paceTime(text) ?? flightRights(text) ?? missedFlight(text) ?? planeItem(text) ?? passportFor(text, now) ?? giftReturn(text) ?? meatForDish(text, asks) ?? partySum(text) ?? partyCarried(text, earlier) ?? openOnChristmas(text, now) ?? mailByChristmas(text, now) ?? mixDanger(text) ?? formulaAmount(text) ?? jumpStart(text) ?? (sent && !known.some(one => /allerg/i.test(one?.text ?? "")) ? swapInTalk(text, asks) : null) ?? swapFor(text) ?? stainAnswer(text, before) ?? homeWorkout(text) ?? packingList(text, now);
  if (trip) return { answer: trip, source: "" };
  // PLANETS-TOLD-1: how far the moon is, how big Mars is, and "does it have rings" after that.
  const planet = planetAnswer(text, asks, now); if (planet) return { answer: planet, source: "" };
  // MICROWAVE-SAFE-1: foil, foam, plastic, an egg; "can I put foil in it" after a talk about the microwave.
  const heated = inMicrowave(text, asks); if (heated) return { answer: heated, source: "" };
  const ex = sent && exAndSorry(text, asks); if (ex) return { answer: ex, source: "" };
  const smoke = sent && quitSmoking(text, asks); if (smoke) return { answer: smoke, source: "" };
  // HOUSE-FACTS-1: paint, towels, rice, a stuck ring, a toilet that runs.
  // An allergy she knows of comes first: then her model writes, with the allergy in front of it.
  const basics = sent && !known.some(one => /allerg/i.test(one?.text ?? "")) && kitchenBasics(text); if (basics) return { answer: basics, source: "" };
  const house = sent && houseFacts(text, now); if (house) return { answer: house, source: "" };
  const bill = plainSum(text) ?? splitBill(text) ?? moneySum(text, now) ?? nextLoanSum(text, asks) ?? howMuch(text, asks) ?? petFood(text) ?? withoutEggs(text) ?? mealsWithoutEggs(text) ?? allergyMeals(text) ?? allergyFood(text) ?? cookingTimes(text, earlier, now) ?? babyMilk(text) ?? foodKeeps(text, now) ?? reheats(text) ?? rawDough(text) ?? bakedKeeps(text) ?? allergyNet(text, checkedForAllergy) ?? allergyKept(text, known, checkedForAllergy) ?? kitchenHelp(text) ?? (dinnerLines(text, earlier).length ? null : holidayTrouble(text)) ?? familyPeace(text) ?? familyEvening(text) ?? newPresent(text) ?? weekOfDinners(text, before, sent) ?? cardWords(text, before, sent, now) ?? giftIdeas(text, now) ?? afterChristmas(text, now) ?? daySleep(text, [...earlier, ...known], now) ?? smallWorry(text, now) ?? askedOften(text) ?? handsOn(text, before) ?? byHand(text, before) ?? filmPicks(text, asks) ?? bookPicks(text, asks) ?? howFar(text) ?? everydaySum(text) ?? holidayAnswer(text, now) ?? timesTrick(text) ?? timeThere(text, now) ?? (/^is it\b|\bwhat time (?:is|would|will) that\b/i.test(tidy(text)) ? null : callThere(text, now, earlier)) ?? hoursWorked(text, now) ?? schoolMath(text, asks);
  const choice = !bill && wordChoice(text);
  if (choice) return { answer: choice, source: "" };
  if (bill) return { answer: bill };
  // WHY-1: "why is the sunset red", "my son asked why the moon changes shape".
  const why = whyThing(text, asks); if (why) return { answer: why, source: "" };
  if (/[\n\r]/.test(String(text ?? "").trim())) return null;
  if (String(text ?? "").length > 120) { const shared = sharedSum(text); return shared ? { answer: shared } : null; }
  // "Until my vacation on June 12" is until June 12, and "what time is it for me" is the time here.
  const ask = tidy(text).replace(/\b(until|till|til|to|before) (?:my|our|the|his|her|their|\w+['’]s) [a-z'’ ]{2,30}?,? (?:is )?(?:on )?(?=(?:jan|feb|mar|apr|may|june?|july?|aug|sep|oct|nov|dec)[a-z]* \d|the \d{1,2}(?:st|nd|rd|th))/i, "$1 ").replace(/^(what time (?:is it|will it be)) for me (?=(?:when|if) )/i, "$1 here ");
  // "Another one", right after a joke or a fun fact.
  const fun = before || /\b(?:entertain|amuse|cheer|surprise|smile|something)\b/i.test(ask) ? moreFun(ask, earlier.length ? earlier : before ? [before] : []) : "";
  if (fun) return { answer: fun, source: "" };
  // OPENER-1: "what should we talk about", "I like space", "I'm driving, talk to me".
  const opener = openTalk(text, asks.length ? asks : before ? [before] : []); if (opener) return { answer: opener, source: "" };
  if (parseJokeRequest(text)) return { answer: nextJoke(), source: "" };
  if (parseFactRequest(text)) return { answer: nextFact(), source: "" };
  const word = spelling(text);
  if (word) return { answer: word, source: "" };
  const faith = faithAnswer(text);
  if (faith) return { answer: faith, source: "", faith: true };
  const own = aboutApp(text);
  if (own) return { answer: own, source: "" };
  // DATE-ASKS-2: "how many sleeps" are days, and the looser dates and the clocks of two places come first.
  const days = ask.replace(/^how many (?:more )?sleeps\b/i, "how many days");
  const answer = ask && (calendarAsk(days, now, dayOf) ?? placesTold(ask, now, asks) ?? clock(days, now) ?? sums(ask) ?? sharedSum(text) ?? units(ask) ?? dateSum(ask, now) ?? goodsSum(text) ?? changeSum(text) ?? spokenSum(text) ?? nextSum(text, asks, sumState));
  if (answer) return { answer };
  // GRUMBLE-1: "traffic was terrible today", when nothing above knew it.
  const grumble = grumbleAnswer(text, asks, now); return grumble ? { answer: grumble, source: "", grumble: true } : null;
}

const TALKED = ["I have to drive to my sister on Saturday", "how long does a roast chicken take"];
/** SMOOTH-CHAT-2: the parts of the long reader above, each to be practised alone (warm-up.mjs). In one
 *  go its first sentence kept a slow phone busy for a second, just when somebody began to type. */
export const QUICK_PIECES = Object.freeze([
  parseChance, safetyAnswer, burnAnswer, emergencyAnswer, mishapAnswer, dangerSign, bodyFacts, safeHome, doseAnswer, coldAnswer, kidsMedicine, crisisAnswer, acheAnswer, scamAnswer, saySum, dailySum, dailyNext, familySum, greeting, gasCost, gasFor, driveTime, paceTime, flightRights, planeItem, passportFor, giftReturn, partySum, openOnChristmas, mailByChristmas, mixDanger, formulaAmount, jumpStart, swapFor, stainAnswer, homeWorkout, packingList, plainSum, splitBill, moneySum, howMuch, petFood, withoutEggs, allergyMeals, allergyFood, cookingTimes, babyMilk, foodKeeps, reheats, kitchenHelp, holidayTrouble, familyPeace, familyEvening, newPresent, cardWords, giftIdeas, afterChristmas, smallWorry, askedOften, handsOn, byHand, filmPicks, bookPicks, planetAnswer, inMicrowave, houseFacts, kitchenBasics, quitSmoking, exAndSorry, bareQuestion, bareLines, dinnerAnswer, grumbleAnswer, howFar, everydaySum, holidayAnswer, timeThere, callThere, hoursWorked, wordChoice, faithAnswer, aboutApp,
].map(piece => text => piece(text)).concat([calendarAsk, placesTold, clock, dateSum].map(piece => text => piece(tidy(text), new Date(), [])),
  // READY-TO-TALK-1: these look at the lines before, and a practice without any never came to their patterns.
  [(text, earlier) => afterFaint(text, earlier) || thatMeans(text, earlier), homeTalk, homeSooner, oldDog, heavyNext, heavyAfter, feverAge, feverWhen, eatingTrouble, afterBirth, medicineWheel, petSwallowed, petSick, carriedAnswer, whoFor, together, inOne, herLife, elderAnswer, grumbleAnswer, dinnerAnswer, dinnerLines, whyThing, lifeTip, planetAnswer, swapInTalk, meatForDish, partyCarried, schoolMath, (text, asks) => nextSum(text, asks, sumState)].map(piece => text => piece(text, TALKED)),
  text => parseQuickRequest(text, new Date(), TALKED.at(-1), TALKED, [], TALKED)));
