What follows a sum, a date or a word leans on it: "plus 8% tax", "2 of them", "how much do I save", "what day is that", "and until my birthday on March 3", "how many weekends is that", "and in French" (QUICK-NEXT-1, `ui/quick-next.mjs`).

# Sums in the chat

Ask in the chat, by voice or by typing, on the PC or the phone. The app works it out itself, offline, so the figures are exact and not a guess of her model (`ui/quick-answers.mjs`, `ui/sum-words.mjs`, `ui/next-sum.mjs`, `ui/time-work.mjs`, `ui/text-work.mjs`, `ui/school-math.mjs`, `ui/algebra.mjs`).

**The way people say them**

- "What's $64 times 3", "15% tip on 64 dollars", "twelve times twelve", "25% of 1.2 million"
- "3 shirts at $15 each", "2 pizzas at 14.99 and a 5 dollar tip", "2.5 pounds at 3.99 a pound". Tax and a tip in percent count on the goods only.
- "How much change from a 20 if it costs 13.47", "I have 50 dollars and spend 32.50, how much is left"

**And then**

- Go on with the result: "double that", "plus 8% tax", "take 10 off", "divide it by 4", "split it 3 ways", "round it up". After a tip, splitting and adding use the whole bill.
- Put in another figure: "and 20%?" after a tip, "what about 40% off", "on 80 dollars", "what about 5 people"
- After a conversion: "and 10?", "in meters", "double that"

The answer names the figure it went on from. After a tip of 20%, "what about 15" is the percent. What could mean two things goes to her model, and so does anything after an answer that was not a sum. English only.

**As people really say them** (SUM-REAL-1, `ui/sum-real.mjs`, `ui/sum-tables.mjs`)

- A bill: "my bill is 64.50 how much should I tip", "split between 4", "make it 25 percent", "round it up"
- Work: "started at 7:15 got off at 4", "minus 45 minutes", "times 5", "at 18 dollars an hour", and "after taxes", "every two weeks", "how much should I spend on rent" after a wage
- Money: "I have 200 bucks and spend 45 a day, how long will it last", "after 5 years", "with 100 more a month", "how much interest is that"
- The road: "how long is a 400 mile drive", "at 70", "how much gas will that take", "gas is 3.19", "round trip"
- Kitchen, shop, body: "and a third of it", "in tablespoons", "what would 5 cost", "and 160 pounds", "what's my BMI"
- Days: "what day is it on", "how old in days", "what if it's at 8" after when to leave for a flight
- From a chart: a stick of butter, shoe sizes, a shot, a million seconds, Mach 2, what a heater costs a night

Each kind of talk is one entry in `KINDS`: `start` reads the sentence it begins with, `next` the short one after it. The messages before are read again each time, oldest first, and after two about something else the talk is over. Take-home pay is for one person with no children and no state tax, with the IRS and Social Security figures for 2027 at the top of `wage`: look at them every January. Tests: `tests/sum-real.test.mjs`, in the page `tests/sum-real-browser.mjs`.

**Hours and minutes**

- "Add 2 hours 45 minutes and 1 hour 30 minutes", "45 minutes times 3", "500 minutes in hours and minutes"
- "I worked 8:30 to 5 with a 30 minute lunch, how many hours", "total hours: mon 9-5, tue 10-6, wed 8:30-4", "7:15am to 3:45pm at $18 an hour with a 30 min lunch". Without am or pm, 9 to 5 is taken as the next 5 o'clock. One lunch is taken off every day.

**Running, walking, cycling**

- "5k in 25 minutes, what's my pace", "how long to run a marathon at 9 minute miles", "what pace for a sub 4 hour marathon", "what pace is 6 mph"

**Units**

- Length, weight, kitchen measures, time, speed and temperature, and also land and floors ("how many square feet in an acre"), files ("5 GB in MB"), tire pressure, food energy and engine power. "How many km is 5 miles" works as well as "5 miles in km".

**Letters, words and lists**

- "How many r's in strawberry", "how many letters in Mississippi", "is racecar a palindrome", "spell banana backwards"
- "Count the words in this: ..." with the text after it, "how many words is that" for her last answer, "how many words are in this document" for the file in the chat
- "Put these in alphabetical order: ...", "sort these from high to low: 88, 92, 75", "sort by last name: ...", "remove duplicates from this list: ..."
- "Make this uppercase: ...", also lowercase, title case and sentence case

The text is read exactly as it was typed. "Put these in order: breakfast, lunch, dinner" has an order only a person knows, so it goes to her model.

**School math**

- Equations, with every step and a check: "solve 2x + 3 = 11", "what is x if 3x - 7 = 20", "solve x squared minus nine equals zero", "solve 5x - 3 < 2x + 9", "solve for y: 2x + 3y = 10"
- Two or three together: "x + y = 10 and x - y = 2". Also "factor x^2 - 5x + 6", "expand (x+2)(x-3)", "simplify (x^2-4)/(x-2)"
- Other units with the amount in words: "two and a half cups in milliliters", "a gallon in liters". "What's 72 degrees in Celsius" takes the other scale for what you have.
- Shapes, in the units you say: "area of a circle with radius 5", "volume of a cylinder with a radius of 3 inches and a height of 1 foot", "hypotenuse of a 3 4 triangle", then "and the perimeter?" or "what about radius 10"
- "Slope between (1, 2) and (3, 6)", also distance, midpoint and the equation of the line. "Cube root of 27"
- Grades: "what's my GPA with A, B+, A-, C" (credits can be added: "A (4 credits)"), "what grade do I need on the final". If a figure is missing she asks for it

**Told over several sentences** (TOLD-SUMS-1, `ui/told-sums.mjs`)

- "Rent is 650 and I split it with 2 roommates", then "plus 84 for internet". "Dinner was $86 and we split it 4 ways", then "what about 5 people"
- "Marcus works Monday to Friday 9 to 5:30 with half an hour lunch, how many hours is that", "at 17 an hour what does he get", "what about after 22% tax", "how much is that a year"
- "I sold 14 candles at 18 dollars", "and 9 yesterday", "they cost me 7 each". "What's my markup if I buy at 12 and sell at 30", "and the margin"
- "The baby slept from 7:40 to 10:15", "and then from 11 to 2:30", "how much in total"
- "I need to be at the airport by 4 and it takes an hour to get there" answers when to leave, and "remind me then" sets it
- "87 plus 92 plus 78 divided by 3" goes by the rules, 205, and the average is given beside it

A sentence that begins such a talk is read after every other tool had its turn, one that goes on with it before them. No model is asked, and nothing is kept after the chat. Tests: `told-sums.test.mjs`, in the page `told-browser.mjs`.

All figures are exact fractions, and answers are put back into the equation before they are shown. An equation the app can't solve exactly, such as most fifth powers, a word problem, sines and logarithms go to her model.

More: [money](MONEY.md), [how much to buy](HOW_MUCH.md).

**More of them** (TOLD-SUMS-2, `ui/told-sums-more.mjs`): the hour to leave work,
so many people at so much each, two bills as a percent of the pay, two quotes,
pills that run out, tablets for so many days, a weight now and then, an aide by
the hour, a hotel with tax, a layover, the hour of arrival, a bag and its limit,
food and water for a dog, a wall and its paint, the real size of a 2x4, a raise.
An answer of another tool can be gone on with: "at 3.50 a bag" after the mulch,
"in decimals" after a fraction, "it takes 35 minutes to get there" after an
entry in the calendar. Limits for weight, lead paint and layovers have their
source at the top of the file.

**A second step in the same breath** (SAID-RIGHT-1, `ui/sum-ways.mjs`): "half of
250 plus 30", "15% of 64.50 rounded up", "150 minus a third", "3 dozen eggs at 4
dollars a dozen", "6 months of a 14.99 subscription", "2 for 5 dollars if I buy
7", "60 mph for 2 and a half hours". Each answer shows its steps. "7 at 2.25
each" is $15.75: until 2027-01-01 it was taken for the price of seven.

## Whose money (MONEY-HOME-1, 2027-01-02)

"A 15 percent tip on 64" and "I spent 12.50 on lunch" name no currency. The sum is
then in the money of the owner's country, by the device's time zone: pounds in
London, euros in Berlin, rupees in Mumbai, dollars in New York and where the zone
says nothing. What was named stays as it was named.

- `home.sign` and `home.code` in `ui/money-abroad.mjs` are the one place for it.
  Whoever writes a sum uses `signOf(said)` and `cashIn(sign)` from
  `ui/money-read.mjs`, never a "$" of its own. A tax or a wage that holds only in
  the US asks `signOf(said) === "$"` first, as before.
- The readers know three signs. `plainHome` takes "₹", "Rs" or "rupees" off a sum
  before it is read, where that is the money at home, so the sum stands bare.
- Keep track stays with the currency used last, so an old log in dollars goes on in
  dollars until another is named.
- Bills show the short sign at home ("$12" in Canada, not "CA$12").
- Graphs: feet only for an owner in the US, miles an hour also in Britain.

Tests: `tests/money-home.test.mjs`, which sets the home by hand. In Node there is no
window, so every other test sees dollars, wherever it runs.
