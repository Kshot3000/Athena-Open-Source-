// FAMILY-SUMS-1: what a family asked on the test PC and got wrong.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { parseCalendarFollow, parseCalendarRequest } from "../ui/calendar-source.mjs";
import { familySum } from "../ui/family-sums.mjs";
import { parseHowTo } from "../ui/pc-howto.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asksForText, withWriteHint } from "../ui/write-it.mjs";

const now = new Date(2026, 11, 23, 14), quick = (text, earlier = []) => parseQuickRequest(text, now, earlier.at(-1) ?? "", earlier)?.answer ?? "";
const all = rows => { for (const [text, words] of rows) assert.match(quick(text), words, text); }, none = texts => { for (const text of texts) assert.equal(familySum(text), null, text); };

test("the alarm for a flight is counted back from the flight", () => {
  all([["our flight is at 645 am how early do i set the alarm, airport is 50 min away", /^Set it for \*\*3:10 AM\*\*\.[^]*4:45 AM: at the airport[^]*3:55 AM: out of the door, with 50 minutes/], ["flight at 6:45am to london, when do we have to leave, airport is an hour away", /^Leave at \*\*2:45 AM\*\*[^]*3 hours before/],
    ["we fly at 7 am when should i wake up", /^Set it for \*\*4:15 AM\*\*, minus the time you need/], ["my flight is at 9pm what time should i be at the airport", /^Be there at \*\*7:00 PM\*\*/], ["flight is at 1 am when do i set the alarm, airport is 30 minutes away", /\*\*9:45 PM\*\* the day before/]]);
  none(["my flight lands at 6 pm when do i leave", "remind me about my flight at 6 am", "when should i book my flight", "set an alarm for 7 am"]);
});

test("money: over budget, paid back without interest, one better room, APR", () => {
  all([["we spent 640 on gifts budget was 500 how much over in percent", /^\*\*28% over\*\*, that is \$140/], ["budget is $300 i spent 275.50 how much under", /^\*\*8\.2% under\*\*, that is \$24\.50/], ["if i pay 200 a month how long to pay 1450 no interest", /^\*\*8 months\*\*\. 7 payments of \$200, and a last one of \$50/],
    ["split rent 1850 between 3 but one has the big room", /\*\*\$694\*\*[^]*\*\*\$578\*\*[^]*\$1,850/], ["rent is 2000 for two people, i have the smaller room, whats fair", /\*\*\$889\*\*[^]*\*\*\$1,111\*\*/], ["what does apr mean", /annual percentage rate/], ["is 24 apr bad", /about average for a credit card[^]*\$20 a month/]]);
  // Shares always add up to the rent.
  for (let rent = 700; rent < 3000; rent += 37) for (const many of [2, 3, 4, 5]) { const said = familySum(`split rent ${rent} between ${many}, one has the bigger room`), [big, other] = [...said.matchAll(/\*\*\$([\d,.]+)\*\*/g)].map(m => Number(m[1].replace(",", ""))); assert.equal(Math.round((big + other * (many - 1)) * 100) / 100, rent); assert.ok(big > other); }
  none(["i have a budget of 500 what laptop", "rent a car for 3 people", "apr 24 2027 what day is that", "what is april", "split rent 1800 between 3"]);
});

test("a bird that is done early, a tip at Christmas, gravy, a ham in cold water", () => {
  all([["turkey is done 2 hrs early what do i do", /200 °F[^]*140 °F/], ["ham is ready 5 hours early", /^5 hours is too long[^]*within 2 hours/], ["tip for hairdresser at xmas", /price of one visit/], ["how much should i tip the mailman for christmas", /\$20[^]*not take cash/], ["who should i tip at christmas", /hairdresser[^]*mail carrier/],
    ["gravy for 12 how much", /\*\*5 cups\*\*/], ["how much gravy for 8 people", /\*\*3 cups\*\*[^]*6 tablespoons/], ["how long to defrost 6lb ham in cold water", /^A 6 pound ham thaws in about \*\*3 hours\*\*[^]*2 days/], ["how long to thaw 2 pounds of ground beef", /^2 pounds of ground beef thaw in about \*\*1 hour\*\*/]]);
  none(["tips for christmas shopping", "give me tips for the holidays", "is the turkey done"]);
});

test("driving after a drink is never a yes", () => {
  all([["drank 3 glasses wine can i drive in 2 hours", /^\*\*No, please don't\.\*\*[^]*at least 3 hours/], ["i had two beers am i ok to drive", /^\*\*No/], ["when can i drive after drinking", /^\*\*No/]]);
  none(["can i drive to chicago in 2 hours", "i had pizza can i drive", "does water damage a hard drive"]);
});

test("when to call someone far away, with the place of the message before", () => {
  const mine = Intl.DateTimeFormat().resolvedOptions().timeZone, hours = Object.fromEntries(["Asia/Manila", "Europe/London"].map(zone => [zone, Math.round((new Date(now.toLocaleString("en-US", { timeZone: zone })) - new Date(now.toLocaleString("en-US", { timeZone: mine }))) / 36e5)]));
  const start = ((8 - hours["Asia/Manila"]) % 24 + 24) % 24, at = `${start % 12 || 12} ${start < 12 ? "AM" : "PM"}`;
  for (const said of [quick("when should i call manila so its morning there"), quick("when should i call them so its morning there", ["what time is it in manila"])]) assert.ok(said.startsWith(`Call at **${at} to `) && said.includes(`Manila is ${hours["Asia/Manila"]} hours ahead of you`), said);
  assert.match(quick("whats the best time to call my sister in london"), /London (?:is|has)/); assert.equal(quick("when should i call the doctor", ["what time is it in manila"]), "");
});

test("a letter that is not called one, and the right weekday on an invitation", () => {
  for (const text of ["write to my landlord heater broken 3 days, nice but serious", "sorry note to teacher my son hit another kid", "text my boss im sick today", "thank you letter for the nurse"]) assert.ok(asksForText(text), text);
  for (const text of ["write to my bank", "email my boss", "note to self", "thanks for the card"]) assert.ok(!asksForText(text), text);
  const text = "write invite for new years eve party"; assert.match(withWriteHint([{ role: "user", content: text }], text, now).at(-1).content, /"new years eve" is Thursday, December 31, 2026/);
  assert.match(parseHowTo("forgot my computer password").answer, /sign-in screen/);
});

test("movie night is a name, and it is in the evening", () => {
  const add = text => { const { title, when } = parseCalendarRequest(text, now); return [title, when.start.getDate(), when.start.getHours()]; };
  for (const [text, ...want] of [["put movie night on the calendar for friday at 7", "Movie night", 25, 19], ["put date night on my calendar saturday 7", "Date night", 26, 19], ["put dinner with sam on my calendar friday at 7", "Dinner with sam", 25, 19], ["put breakfast with sam on my calendar friday at 7", "Breakfast with sam", 25, 7], ["add dentist to calendar friday at 8", "Dentist", 25, 8]]) assert.deepEqual(add(text), want, text);
  const coming = [{ title: "Movie night", start: new Date(2026, 11, 25, 19), end: new Date(2026, 11, 25, 20) }]; assert.equal(parseCalendarFollow("cancel movie night", now, coming)?.what, "Movie night"); assert.equal(parseCalendarFollow("cancel my netflix", now, coming), null);
});

test("nothing on the everyday list is taken for one of these sums", () => {
  const lines = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes(" | ") && !line.startsWith("#") && !line.startsWith("quick |")).map(line => line.split(" | ")[1]);
  assert.deepEqual(lines.filter(line => familySum(line)), []);
});
