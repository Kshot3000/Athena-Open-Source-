// BILLS-1: when a bill is due, what they come to, and which sentences are a bill's.
import assert from "node:assert/strict";
import test from "node:test";
import { BILLS_KEY, MOST, aMonth, bellRule, createBills, dateOf, dayNumber, turnsIn } from "../ui/bills-logic.mjs";
import { priceText, readBill } from "../ui/bills-source.mjs";
import { answerBill, parseBillRequest } from "../ui/bills-talk.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { fallsOn } from "../ui/routine-rules.mjs";
import { routeOf } from "./everyday/route.mjs";

// A Saturday.
const NOW = new Date(2026, 11, 26, 10), day = (y, m, d) => dayNumber(new Date(y, m - 1, d)), today = dayNumber(NOW);
const store = value => { const map = new Map(value === undefined ? [] : [[BILLS_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const RENT = { name: "Rent", cents: 120000, every: "month", first: day(2026, 12, 1) }, NETFLIX = { name: "Netflix", cents: 1549, every: "month", first: day(2026, 12, 12), auto: true }, CAR = { name: "Car insurance", cents: 60000, every: "half", first: day(2027, 3, 3) };
test("BILL-ADDED-1: “add rent 1250 due on the 1st” is a bill, and what is bought is none", () => {
  const read = said => { const wish = parseBillRequest(said, null, NOW); return wish && [wish.do, wish.name, wish.cents]; };
  for (const [said, want] of [["add rent 1250 due on the 1st", ["add", "Rent", 125000]], ["add my car insurance $120 due the 20th", ["add", "Car insurance", 12000]], ["put down netflix 15.49 on the 12th", ["add", "Netflix", 1549]], ["add piano lessons 80 monthly on the 5th", ["add", "Piano lessons", 8000]]]) assert.deepEqual(read(said), want, said);
  for (const said of ["add chicken 12 on the 3rd", "add 2 eggs due friday", "add dentist on the 5th", "add rent to my list", "add phone charger 20 to my list", "add mom's birthday on the 3rd"]) assert.equal(read(said), null, said);
});
const some = (wishes = [RENT, NETFLIX, CAR], more = {}) => { const bills = createBills({ now: () => NOW, ...more }); for (const wish of wishes) assert.ok(bills.add(wish), wish.name); return bills; };
const ask = (text, bills) => { const wish = parseBillRequest(text, bills, NOW); return wish && answerBill(wish, bills).text; };
const dates = (bill, from, to) => turnsIn(bill, from, to).map(at => { const date = dateOf(at); return `${date.getMonth() + 1}/${date.getDate()}`; });

test("the 31st is the last day of a shorter month, and the 31st again after it", () => {
  assert.deepEqual(dates({ first: day(2026, 12, 31), every: "month" }, day(2026, 12, 1), day(2027, 5, 31)), ["12/31", "1/31", "2/28", "3/31", "4/30", "5/31"]);
  assert.deepEqual(dates({ first: day(2027, 11, 30), every: "quarter" }, day(2027, 11, 1), day(2028, 9, 1)), ["11/30", "2/29", "5/30", "8/30"]);
  assert.deepEqual(dates({ first: day(2026, 12, 25), every: "fortnight" }, today, day(2027, 1, 31)), ["1/8", "1/22"]); assert.deepEqual(dates({ first: day(2028, 2, 29), every: "year" }, 1, day(2030, 1, 1)), ["2/29", "2/28"]);
  // Every day of three years: the turns between two days are the ones on them.
  for (const every of ["week", "month", "half"]) { const bill = { first: day(2026, 1, 31), every }, all = new Set(turnsIn(bill, bill.first, bill.first + 1100)); for (let at = bill.first; at < bill.first + 1000; at++) assert.equal(turnsIn(bill, at, at).length, all.has(at) ? 1 : 0); }
});
test("what waits: the last one while it is open, then the next", () => {
  const bills = some(), rent = bills.list[0]; assert.equal(bills.current(rent), day(2026, 12, 1)); assert.ok(bills.month().rows.find(({ bill }) => bill === rent).late);
  assert.ok(bills.mark(1, day(2026, 12, 1), true)); assert.equal(bills.current(rent), day(2027, 1, 1)); assert.equal(bills.mark(1, day(2026, 12, 2), true), false); assert.equal(bills.mark(2, day(2026, 12, 12), true), false);
  // Netflix paid itself on the 12th.
  assert.deepEqual(bills.month().rows.map(({ bill, paid }) => [bill.name, paid]), [["Rent", true], ["Netflix", true]]); assert.deepEqual(bills.month(1).rows.map(({ paid }) => paid), [false, false]); assert.deepEqual(bills.month(3).rows.map(({ bill }) => bill.name), ["Rent", "Car insurance", "Netflix"]);
  // Still open from last month: this month shows it, and only this one.
  const late = createBills({ now: () => new Date(2027, 0, 2) }); late.add({ ...RENT, first: day(2026, 12, 28) }); assert.deepEqual(late.month().rows.map(({ late, day }) => [late, day]), [[true, day(2026, 12, 28)], [false, day(2027, 1, 28)]]); assert.equal(late.month(1).rows.length, 1);
});
test("sums are whole cents, and two moneys stay apart", () => {
  assert.equal(aMonth({ cents: 8000, every: "week" }), 34667); assert.equal(ask("how much are my bills a month", some()), "Your bills come to $1,315.49 a month, $15,785.88 a year. They are: Rent, $1,200.00, every month; Car insurance, $600.00, every 6 months; Netflix, $15.49, every month.");
  const two = some([RENT, NETFLIX, { ...CAR, money: "EUR" }]); assert.match(ask("what do my bills cost", two), /\$1,215\.49 \+ €100\.00 a month/); assert.equal(priceText(150000, "JPY"), "¥1,500"); assert.equal(some([{ ...RENT, money: "EUR" }]).home, "EUR");
});
test("names are apart, the page has an end, and every step can be taken back", () => {
  const bills = some([RENT]); for (const wrong of [{ ...RENT, name: "rent" }, { ...NETFLIX, name: " " }, { ...NETFLIX, cents: 0 }, { ...NETFLIX, cents: 1.5 }, { ...NETFLIX, first: null }, { ...NETFLIX, every: "toString" }]) assert.equal(bills.add(wrong), null);
  bills.change(1, { cents: 125000 }); assert.equal(bills.find(1).cents, 125000); bills.ring(1, "t1"); bills.undo(); assert.equal(bills.find(1).cents, 120000); assert.equal(bills.find(1).bell, "t1"); bills.remove(1); assert.equal(bills.list.length, 0); bills.undo(); assert.equal(bills.list.length, 1);
  for (let at = 0; at < MOST + 3; at++) bills.add({ ...RENT, name: `More ${at}` }); assert.equal(bills.list.length, MOST);
});
test("they are kept, and a broken store does no harm", () => {
  const storage = store(), bills = some(undefined, { storage }); bills.mark(1, day(2026, 12, 1), true); const again = createBills({ storage, now: () => NOW }); assert.deepEqual(again.list, bills.list);
  const kept = KEPT.find(({ id }) => id === "bills"); assert.deepEqual(kept.keys, [BILLS_KEY]); assert.equal(countKept(kept, storage), 3); again.forget(); assert.equal(storage.getItem(BILLS_KEY), null);
  for (const broken of ["{", "[]", "null", { bills: 3 }, { bills: [null, {}, { name: "x", cents: "9", first: 3 }, { name: "y", cents: 5 }] }]) assert.equal(createBills({ storage: store(broken) }).list.length, 0);
  assert.deepEqual(createBills({ storage: store({ bills: [{ name: "Rent", cents: 5, first: today, every: "never", money: "zz", paid: [today, "a", today] }, { name: "rent", cents: 5, first: today }] }) }).list, [{ id: 1, name: "Rent", cents: 5, money: "USD", every: "month", first: today, auto: false, paid: [today], bell: "" }]);
  assert.ok(!CHILD_SCREENS.includes("nav-bills"));
});
test("her reminder rings on the day or the day before", () => {
  const rings = (bill, early) => { const rule = bellRule(bill, early, today), days = []; for (let at = today; at < today + 200; at++) if (fallsOn(rule, dateOf(at))) days.push(at); return days; };
  for (const bill of [RENT, CAR, NETFLIX, { first: day(2026, 12, 25), every: "fortnight" }, { first: day(2026, 12, 28), every: "week" }, { first: day(2026, 5, 15), every: "year" }, { first: day(2027, 1, 1), every: "quarter" }]) for (const early of [0, 1]) assert.deepEqual(rings(bill, early), turnsIn(bill, today + early, today + 199 + early).map(at => at - early), `${bill.name ?? bill.every} ${early}`);
  assert.deepEqual(rings({ first: day(2026, 12, 31), every: "month" }, 0), turnsIn({ first: day(2026, 12, 31), every: "month" }, today, today + 199));
});
test("a new one, with its price and its day", () => {
  const jan = date => day(2027, 1, date);
  for (const [text, name, cents, every, first, auto] of [["add a bill: electricity 90 dollars on the 15th", "Electricity", 9000, null, jan(15), false], ["my rent is 1200 due on the 1st", "Rent", 120000, null, jan(1), false], ["My car insurance is $600 every six months, due March 3", "Car insurance", 60000, "half", day(2027, 3, 3), false], ["add netflix 15.49 a month to my bills", "Netflix", 1549, "month", null, true], ["rent is due on the 1st, 1200 dollars", "Rent", 120000, null, jan(1), false], ["add a subscription: the daily planet €4.99 a week, starting tomorrow", "Daily planet", 499, "week", today + 1, true], ["Can you add my phone bill, 45 dollars, due the last day of the month?", "Phone", 4500, null, day(2026, 12, 31), false], ["my cleaner is 80 dollars every friday", "Cleaner", 8000, "week", jan(1), false], ["i pay $60 a month for internet on the 20th", "Internet", 6000, "month", jan(20), false], ["track my netflix subscription", "Netflix", null, null, null, true], ["new bill: water", "Water", null, null, null, false]]) {
    const wish = parseBillRequest(text.replace(/\?$/, ""), null, NOW); assert.deepEqual([wish?.do, wish?.name, wish?.cents, wish?.every, wish?.first, wish?.auto], ["add", name, cents, every, first, auto], text);
  }
  assert.equal(readBill("gas €30 monthly", { now: NOW }).money, "EUR"); assert.equal(readBill("gym 30 every day", { now: NOW }).odd, true); assert.equal(parseBillRequest("add a bill").do, "new"); assert.equal(parseBillRequest("bill tracker").do, "open");
  for (const text of ["my rent is 1200 a month", "I pay 15.49 a month for Netflix", "the party is 300 on the 5th", "add milk to my list", "how do i cancel a subscription", "cancel my netflix subscription", "how can I lower my bills", "split the bill", "bill", "who is Bill Gates", "what is a bill", "what bills did congress pass this week", "I paid the rent", "when is my rent due", "bill tom $250 for painting the fence", "I paid 1200 for rent", "pay my bills", "my bills are too high", "why is my electric bill so high"]) assert.equal(parseBillRequest(text, some([]), NOW), null, text);
});
test("what is missing is asked for, and nothing is made up", () => {
  const bills = some([]), one = answerBill(parseBillRequest("add netflix 15.49 a month to my bills", bills, NOW), bills); assert.equal(one.text, "When is it due next: Netflix, $15.49?"); assert.equal(one.form.cents, 1549); assert.equal(one.form.first, null); assert.equal(bills.list.length, 0);
  assert.equal(ask("new bill: water", bills), "How much is it, and when is it due: Water?"); assert.equal(ask("what bills are due this week", bills), "You have no bills here yet. What do you have to pay?");
});
test("what she answers", () => {
  const bills = some();
  for (const [text, want] of [["what bills are due today", "Due today, $1,200.00: Rent, $1,200.00, late."], ["when is my rent due?", "Rent, $1,200.00, was due on December 1 and is not marked as paid."], ["did I pay the rent?", "Not marked as paid yet: Rent, $1,200.00, due on December 1."], ["I paid the rent", "Paid: Rent, $1,200.00. Next on January 1."], ["when is my rent due", "Rent, $1,200.00, is due on January 1, in 6 days."], ["did i pay the rent", "Yes, it is marked as paid: Rent. Next on January 1."], ["what bills do I have left this month", "Nothing more is due this month."],
    ["what bills are due next week", "Due next week, $1,200.00: Rent, $1,200.00, January 1."], ["when is my next bill due", "Rent, $1,200.00, is due on January 1, in 6 days."], ["what do I have to pay next month", "Due next month, $1,215.49: Rent, $1,200.00, January 1; Netflix, $15.49, January 12."], ["what subscriptions do I have", "Your subscriptions come to $15.49 a month, $185.88 a year. They are: Netflix, $15.49, every month."], ["how much is netflix a year", "Netflix costs $15.49, every month. That is $185.88 a year."], ["netflix went up to 17.99", "Netflix costs $17.99 now. That is $30.00 more a year."], ["my rent is 1150 a month", "Rent costs $1,150.00 now. That is $600.00 less a year."],
    ["I didn't pay the rent", "Not paid: Rent, $1,150.00, due on December 1."], ["rent is paid", "Paid: Rent, $1,150.00. Next on January 1."], ["I paid netflix", "Netflix pays itself, next on January 12."], ["when is the water bill due", "I have no bill written down with this name: Water."], ["i cancelled netflix", "Removed from your bills: Netflix. It was $215.88 a year. Undo brings it back."], ["delete rent from my bills", "Removed from your bills: Rent. It was $13,800.00 a year. Undo brings it back."]]) assert.equal(ask(text, bills), want, text);
  for (const text of ["my salary is 3000 a month", "my flight is due on the 3rd, gate 12", "my taxes are 900 due on the 15th", "add call the bank about the bill", "my son is 5 every day", "I have to pay the rent", "how much is rent in berlin", "what is rent", "when is christmas", "I paid the plumber", "I paid 1200 for rent", "how much is a tesla"]) assert.equal(ask(text, some()), null, text);
});
test("said twice, the next one is not marked", () => {
  for (const every of ["week", "month", "year"]) { const bills = some([{ ...RENT, every, first: today }]); ask("I paid the rent", bills); assert.match(ask("I paid the rent", bills), /^It is marked as paid already/, every); assert.equal(bills.find(1).paid.length, 1); }
});
test("two that fit: she asks, and marks nothing", () => { const bills = some([{ ...RENT, name: "Car loan" }, { ...RENT, name: "Car insurance" }]); assert.equal(ask("I paid the car", bills), "Which one do you mean: Car loan, Car insurance?"); assert.ok(bills.list.every(({ paid }) => !paid.length)); });
test("a long list shows every one of them", () => { const bills = some(Array.from({ length: 12 }, (_, at) => ({ ...RENT, name: `Number ${at} of many bills`, first: today + at }))); assert.match(ask("what bills are due soon", bills), /:\n\n(?:- Number \d+ of many bills, [^\n]+\n?){12}$/); });
test("her answers are there in every language", async () => {
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default), words = text => say(text) ?? text, bills = some([{ ...RENT, name: "Aikido" }]), locale = code === "pt" ? "pt-BR" : code;
    for (const text of ["open my bills", "new bill", "new bill: judo 40 on the 3rd", "new bill: karate 30 a month", "new bill: chess", "new bill: judo", "what bills are due today", "what bills are due tomorrow", "what bills are due this week", "what bills are due next week", "what bills are due this month", "what bills are due next month", "what bills are due soon", "how much are my bills", "what do my subscriptions cost", "when is aikido due", "when is judo due", "did i pay aikido", "how much is aikido", "i paid aikido", "i paid aikido", "did i pay aikido", "i didn't pay aikido", "aikido went up to 1300", "aikido is now 1200", "when is the sumo bill due", "delete aikido from my bills"]) {
      const wish = parseBillRequest(text, bills, NOW); assert.ok(wish, text); const { text: told } = answerBill(wish, bills, { words, locale }), out = say(told); assert.ok(out, `${code}: ${told}`); assert.ok(!/\b(?:is due|was due|every month|a year|a month|Next on|more bills)\b/.test(out), `${code}: ${out}`);
    }
  }
});
test("she finds the way", () => { for (const text of ["open my bills", "subscription tracker", "what bills are due this week", "add netflix 15.49 a month to my bills"]) assert.equal(routeOf(text), "bill", text); assert.equal(routeOf("make an invoice"), "invoice"); assert.equal(routeOf("remind me to pay rent on the 1st of every month"), "routine"); });

test("BILL-BEFORE-1: paid on the 5th, the rent of the 1st is this month's, not next month's", () => {
  const on = (y, m, d) => new Date(y, m - 1, d, 10), made = (now, wish) => { const bills = createBills({ now: () => now }); bills.add(wish); return bills; }, say = (text, bills, now) => answerBill(parseBillRequest(text, bills, now), bills).text;
  let now = on(2027, 1, 5), bills = made(now, { ...RENT, first: day(2027, 2, 1) });
  assert.match(say("I paid the rent", bills, now), /for January 1\. Next on February 1\./); assert.deepEqual(bills.list[0].paid, [day(2027, 1, 1)]); assert.match(say("I paid the rent", bills, now), /already/);
  bills.undo(); assert.equal(bills.list[0].first, day(2027, 2, 1)); assert.deepEqual(bills.list[0].paid, []);
  bills = made(now, { ...RENT, first: day(2027, 1, 15) }); assert.match(say("I paid the rent", bills, now), /Next on February 15/);
  // The 31st stays the 31st.
  now = on(2027, 3, 5); bills = made(now, { ...RENT, first: day(2027, 3, 31) }); bills.markBefore(1); assert.deepEqual(bills.list[0].paid, [day(2027, 1, 31), day(2027, 2, 28)]); assert.equal(bills.current(bills.list[0]), day(2027, 3, 31));
});
