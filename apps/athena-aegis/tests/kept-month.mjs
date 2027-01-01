// A month of what somebody kept with her, and what each question about it comes to, worked out beforehand (COUNT-UP-1). Read by count-up.test.mjs and count-up-browser.mjs.
/** Tuesday, January 5, 2027, five past ten in the morning. */
export const NOW = new Date(2027, 0, 5, 10, 5);
// Year, month from 0, day, hour, minute, kind, value, unit, text, and the lower number of a blood pressure.
const LOG = [
  [2026, 10, 20, 9, 0, "money", 35, "$", "gas"], [2026, 10, 28, 9, 0, "money", 60, "$", "groceries"], [2026, 11, 1, 7, 0, "weight", 190, "lb", ""], [2026, 11, 1, 9, 0, "money", 950, "$", "rent"], [2026, 11, 3, 9, 0, "money", 38, "$", "gas"],
  [2026, 11, 5, 9, 0, "money", 84.2, "$", "groceries"], [2026, 11, 7, 9, 0, "money", 4.5, "$", "coffee"], [2026, 11, 8, 7, 0, "exercise", 3, "mi", "run"], [2026, 11, 9, 9, 0, "money", 15.49, "$", "netflix"], [2026, 11, 10, 12, 0, "exercise", 30, "min", "walk"],
  [2026, 11, 11, 9, 0, "money", 52, "$", "dinner"], [2026, 11, 12, 9, 0, "money", 91.35, "$", "groceries"], [2026, 11, 14, 9, 0, "money", 4.5, "$", "coffee"], [2026, 11, 15, 7, 0, "exercise", 4, "mi", "run"], [2026, 11, 15, 7, 0, "weight", 187, "lb", ""],
  [2026, 11, 15, 9, 0, "money", 75, "$", "shoes"], [2026, 11, 17, 9, 0, "money", 41.5, "$", "gas"], [2026, 11, 19, 9, 0, "money", 120.1, "$", "groceries"], [2026, 11, 20, 12, 0, "pressure", 130, "", "", 85], [2026, 11, 21, 9, 0, "money", 4.5, "$", "coffee"],
  [2026, 11, 22, 7, 0, "exercise", 3.5, "mi", "run"], [2026, 11, 24, 9, 0, "money", 88.75, "$", "dinner"], [2026, 11, 26, 9, 0, "money", 66.4, "$", "groceries"], [2026, 11, 29, 7, 0, "exercise", 5, "mi", "run"], [2026, 11, 29, 7, 0, "sleep", 7, "h", ""],
  [2026, 11, 30, 7, 0, "sleep", 6.5, "h", ""], [2026, 11, 30, 9, 0, "money", 36.25, "$", "gas"], [2026, 11, 31, 7, 0, "sleep", 5, "h", ""], [2027, 0, 1, 7, 0, "sleep", 8, "h", ""], [2027, 0, 1, 9, 0, "money", 950, "$", "rent"],
  [2027, 0, 2, 7, 0, "sleep", 7.5, "h", ""], [2027, 0, 2, 9, 0, "money", 73.8, "$", "groceries"], [2027, 0, 2, 12, 0, "exercise", 45, "min", "walk"], [2027, 0, 3, 7, 0, "exercise", 2, "mi", "run"], [2027, 0, 3, 7, 0, "sleep", 7, "h", ""],
  [2027, 0, 3, 8, 0, "water", 8, "glass", ""], [2027, 0, 3, 12, 0, "pressure", 124, "", "", 80], [2027, 0, 4, 7, 0, "sleep", 6, "h", ""], [2027, 0, 4, 7, 0, "weight", 184, "lb", ""], [2027, 0, 4, 8, 1, "water", 3, "glass", ""],
  [2027, 0, 4, 8, 2, "water", 3, "glass", ""], [2027, 0, 4, 9, 0, "money", 39.1, "$", "gas"], [2027, 0, 4, 9, 0, "money", 4.5, "$", "coffee"], [2027, 0, 4, 21, 0, "medicine", 1, "", "ibuprofen"], [2027, 0, 5, 7, 0, "exercise", 3, "mi", "run"],
  [2027, 0, 5, 7, 0, "sleep", 7.5, "h", ""], [2027, 0, 5, 8, 0, "medicine", 1, "", "ibuprofen"], [2027, 0, 5, 8, 3, "water", 2, "glass", ""], [2027, 0, 5, 9, 0, "money", 5, "$", "coffee"], [2027, 0, 5, 9, 0, "money", 12, "$", "lunch"],
];
const BILLS = [["Rent", 95000, "month", 20850], ["Phone", 6000, "month", 20833], ["Electricity", 8250, "month", 20838], ["Netflix", 1549, "month", 20827], ["Car insurance", 60000, "year", 20880], ["Gym", 1000, "week", 20826]];
const INVOICES = [["Anna Smith", "Cleaning, per hour", "3", "40", "2027-01-05"], ["Bob Jones", "Painting", "", "450", ""], ["Bob Jones", "A fence", "", "1200", ""], ["Carla Ruiz", "Cakes", "2", "35", ""]];
const LISTS = [["shopping", "Milk", 1], ["shopping", "6 eggs"], ["shopping", "2 loaves of bread"], ["shopping", "3 bananas"], ["packing", "Socks", 1], ["packing", "Passport", 1], ["packing", "Charger"], ["packing", "Toothbrush"], ["todo", "Call the bank"]];
const at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute).toISOString(), event = (id, title, start, end, more = {}) => ({ id, title, place: "", allDay: false, start, end, ...more });
const EVENTS = () => [event("dentist", "Dentist", at(7, 14), at(7, 15)), event("team", "Team meeting", at(11, 9), at(11, 9, 30), { every: { unit: "week", step: 1, days: [1] }, skip: [] }), event("lunch", "Lunch with Maria", at(8, 12), at(8, 13)), event("gym", "Gym", at(6, 18), at(6, 19, 30)),
  event("birthday", "Mom's birthday", "2027-01-20", "2027-01-21", { allDay: true, every: { unit: "year", step: 1 }, skip: [] }), event("flight", "Flight to Denver", at(15, 7, 15), at(15, 8, 15))];

/** What the app's own storage holds after that month. */
export function store() {
  const t = NOW.getTime() - 3_600_000;
  return Object.fromEntries(Object.entries({
    "athena.track.v1": { v: 1, items: LOG.map(([y, m, d, h, min, kind, value, unit, text, low], i) => { const when = new Date(y, m, d, h, min).getTime(); return { id: `t${i}`, kind, at: when, made: when, value, unit, text, ...(low ? { low } : {}) }; }) },
    "athena.bills.v1": { v: 1, bills: BILLS.map(([name, cents, every, first]) => ({ name, cents, money: "USD", every, first, auto: false, paid: [], bell: "" })) },
    "athena.invoices.v1": { invoices: INVOICES.map(([to, what, many, each, paid], i) => ({ id: `i${i}`, kind: "invoice", number: `00${i + 1}`, date: "2027-01-05", days: 14, from: "", reach: "", to, toReach: "", money: "USD", lines: [{ what, many, each }], taxName: "", tax: "", pay: "", note: "", paid })), at: "i3" },
    "athena.calendar.v1": { v: 1, events: EVENTS() },
    "athena.lists.v1": { v: 1, items: LISTS.map(([list, text, done], i) => ({ id: `l${i}`, list: list === "packing" ? "a3bd1ef901842068" : list, text, at: t + i, done: done ? t + 1000 : 0, changed: t + i, ticked: done ? t + 1000 : t + i })), lists: [{ id: "a3bd1ef901842068", name: "Packing", at: t, changed: t }] },
  }).map(([key, value]) => [key, JSON.stringify(value)]));
}

/** A question about the log, and what its answer must hold. */
export const LOGGED = [
  ["how much have I spent this week", "$60.60"], ["how much have I spent on gas this year", "$39.10"], ["how much have I spent on gas", "$189.85"], ["how much did I spend since christmas", "$1,187.05"],
  ["how much did I spend between december 10 and december 20", "$384.45"], ["how much did I spend on december 24", "$88.75"], ["how much did I spend over the weekend", "$73.80"], ["how much did I spend on groceries last month compared to this month", "$362.05"],
  ["did I spend more on gas or coffee last month", "gas"], ["what is my average grocery trip", "$82.64"], ["how much was my last grocery trip", "$73.80"], ["how much did I spend without rent last month", "$722.54"],
  ["how much more did I spend in december than in november", "$1,577.54"], ["how much did I spend on gas and coffee last month", "$129.25"], ["what did I spend on coffee and netflix last month", "28.99"], ["did I spend more on gas or groceries last month", "groceries"],
  ["how much more did I spend on groceries than gas last month", "246.30"], ["did I spend more in november or december", "December"], ["what day did I spend the most last month", "December 1"], ["what was my cheapest expense last month", "$4.50"],
  ["what percent of my spending was food last month", "31"], ["how much did I spend besides rent last month", "722.54"], ["how much did I spend this month not counting rent", "134.40"], ["how much have I spent since monday", "60.60"],
  ["how much did I spend on the 24th", "88.75"], ["how much did I spend on christmas eve", "88.75"], ["how much did I spend the last time I bought gas", "39.10"], ["what did my last dinner cost", "88.75"],
  ["how much money did I spend this month on everything but rent", "134.40"], ["total spending december", "1,672.54"], ["december spending", "1,672.54"], ["gas last month", "115.75"],
  ["how much on coffee this month", "9.50"], ["how many miles have I run in total", "20.5"], ["what's my average run", "3.4"], ["how many days did I exercise last month", "5"],
  ["how far do I run on average", "3.4"], ["how much more did I run last month than this month", "10.5"], ["how many days did I work out last month", "5"], ["how many times did I exercise last month", "5"],
  ["what was my shortest run", "2 miles"], ["how far have I run since christmas", "10"], ["how many miles did I run in 2026", "15.5"], ["how many days since my last run", "today"],
  ["total miles this month", "5"], ["when did I run 5 miles", "December 29"], ["how many hours did I sleep in total last week", "41"], ["what was my best night of sleep", "8"],
  ["what was my shortest night", "5"], ["how many nights did I sleep less than 7 hours", "3"], ["how many hours did I sleep on new years eve", "5"], ["average sleep last week", "6 hours and 50"],
  ["what day did I drink the most water", "Sunday"], ["how many glasses have I had today", "2"], ["how much more water did I drink yesterday than today", "4"], ["what did I weigh two weeks ago", "187"],
  ["how much have I lost since december 15", "3"], ["how far am I from 175 pounds", "9"], ["how much more do I have to lose to get to 175", "9"], ["did I take ibuprofen today", "8:00"],
  ["what was my worst night of sleep", "5"], ["how did I sleep on new years eve", "5"], ["am I sleeping enough", "hours"], ["what's my average water a day", "glasses"],
  ["how much did I weigh on december 15", "187"], ["how much weight did I lose since christmas", "3"], ["how much did I weigh a month ago", "190"], ["when did I last take ibuprofen", "8:00"],
  ["how many glasses of water a day do I drink", "5.3"], ["how much did I spend from the 10th to the 20th", "384.45"], ["how much did I spend the first week of december", "1,076.70"], ["how much did I spend on gas in the first half of december", "$38"],
  ["total spent on groceries since december 1", "435.85"], ["how much have I spent on coffee since november", "23"], ["what'd I spend yesterday", "43.60"], ["how much went to rent this year", "950"],
  ["what's the most I've ever spent on groceries", "120.10"], ["what's the least I spent on gas", "35"], ["how much have I spent so far this year", "1,084.40"], ["how many times have I bought groceries since thanksgiving", "6"],
  ["what were my expenses on december 12", "91.35"], ["how many expenses did I have last month", "15"], ["what did I buy on december 15", "shoes"],
];
/** A question about the bills, the invoices, the calendar and the lists. */
export const KEPT = [
  ["how much is my phone and electric together", "142.50"], ["how much are my phone, netflix and electric bills combined", "157.99"], ["how much are my bills without rent", "251.32"], ["how much are my bills not counting rent a month", "251.32"],
  ["how much should I set aside a month for my car insurance", "50"], ["how much are my bills a week", "277"], ["how much are my bills a day", "39"], ["what percent of my bills is rent", "79"],
  ["which bills are yearly", "Car insurance"], ["how much has Bob been billed in total", "1,650"], ["how much has Anna paid", "120"], ["who owes me the most", "Bob"],
  ["what's my average invoice", "460"], ["how many invoices have been paid", "1"], ["how many invoices did Bob get", "2"], ["how much have I been paid this month", "120"],
  ["how much money have I made from Anna", "120"], ["who has paid", "Anna"], ["when is Bob's fence invoice due", "January 19"], ["how many days until Carla's invoice is due", "14"],
  ["how many hours am I busy this week", "3"], ["how many hours of appointments do I have this week", "3"], ["what do I have after the dentist", "Lunch"], ["what comes before the dentist", "Gym"],
  ["how many team meetings are there in january", "3"], ["how many times do I have a team meeting this month", "3"], ["how long am I at the gym tomorrow", "1 hour and 30"], ["what's the longest thing on my calendar this week", "Gym"],
  ["how many hours of meetings do I have this month", "1"], ["what do I have the day after the dentist", "Lunch"], ["how many things do I have left to buy", "3"], ["how many things are left to pack", "2"],
  ["how many things have I packed", "2"], ["am I done packing", "No"], ["what percent of my packing list is done", "50"], ["how many eggs do I need", "6"],
  ["how many bananas are on my list", "3"], ["how many eggs are on my shopping list", "6"], ["did I get everything on my shopping list", "No"], ["how much is my netflix plus my phone bill", "75.49"],
  ["what do my phone and electric come to", "142.50"], ["how much is rent and electric", "1,032.50"], ["how much would my bills be without netflix and the gym", "1,142.50"], ["how much should I save every month for car insurance", "50"],
  ["how much are my bills per day", "39.48"], ["what share of my bills is rent and electric", "86"], ["what are my top 3 bills", "Rent"], ["how much has Carla Ruiz been invoiced", "70"],
  ["how many hours of meetings do I have next week", "30 minutes"], ["how many hours am I booked tomorrow", "1 hour and 30"], ["how long between the dentist and lunch with Maria", "21 hours"], ["how many days between my flight and mom's birthday", "5"],
  ["what comes after the dentist", "Lunch"], ["what's before lunch with Maria", "Dentist"], ["how many flights do I have this month", "1"], ["which comes first, the gym or the dentist", "Gym"],
  ["how many things do I still need to get", "3"], ["how many more things do I have to pack", "2"], ["have I got everything on my grocery list", "No"], ["how many loaves of bread do I need to buy", "2"],
  ["how much bread is on the list", "2 loaves"], ["am I finished with my to do list", "No"],
];
