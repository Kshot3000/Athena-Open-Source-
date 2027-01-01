# Money sums

Athena works out everyday money questions herself, at once and without internet, so the figures are exact and not a guess of her model. Ask in the chat, by voice or by typing, on the PC and on the phone. English only for now.

**Loans**

- "Mortgage on 300000 at 6.5% for 30 years", "Car payment on 25000 with a 5000 trade in at 7% for 5 years"
- "What would my mortgage be on a 300k house with 20% down at 6.5%"
- "15 year vs 30 year mortgage on 300000 at 6%"
- "Mortgage on 300000 at 6% for 30 years if I pay 200 extra a month"
- "How much can I borrow for 400 a month at 7% for 5 years"
- "How long to pay off 5000 on a credit card at 22% paying 150 a month"

Without a rate she shows three of them and says so.

**Savings**

- "If I save 200 a month at 5% for 10 years, how much will I have?", "Compound interest on 10000 at 4% for 20 years"
- "How much do I need to save each month to have 6000 by next Christmas"
- "How long to double my money at 6%"

**Prices**

- "30% off 80 dollars", "20% off and another 10% off 120 dollars", "20% off 50 dollars plus 8% tax"
- "Was 100, now 70, what percent off"
- "Which is cheaper, 12 rolls for 8.99 or 30 rolls for 18.99", "16 oz for 4.99 or 24 oz for 6.99"

- "Half off 60", "Buy one get one half off on 30 dollars", "Marked down from 120 to 90"
- "I paid 40 after a 20% discount, what was the original price"
- "Sales tax on 45 at 8.25%", "12.99 plus 5.49 plus 8.25% tax", "The total was 53.50 with 7% tax, how much was the tax"
- "Price per ounce, 24 oz for 3.99", "Which is cheaper, 2 for 5 or 3 for 7"

**Pay and sharing**

- "38 hours at 17.50", "46 hours at $20 an hour with overtime", "Time and a half on 18 dollars", "50000 salary per week"
- "$1400 rent split 3 ways", "60 dollars with 8.25% sales tax", "Save 50 a week for a year"
- "A 3% raise on 52000", "I make 22 an hour and got a 5% raise", "1200 every two weeks, how much a year", "Overtime 45 hours at 20 an hour"
- "3 for $5 how much each", "Is 3 for 10 dollars better than 3.50 each"

Overtime is counted after 40 hours at one and a half times the pay, and only when you ask for it.

**Other everyday sums**

- "20 is what percent of 80", "Percent change from 200 to 150", "Increase 240 by 15%"
- "Average of 80, 90 and 75", also median, mode and sum
- "I have an 85, the final is worth 20%, what do I need to get a 90"
- "Roman numeral for 2026", "255 in hex", "Is 97 prime", "Factors of 36", "Round 3.14159 to 2 decimals"
- "Add 7% to 200", "20% more than 50", "5% of what is 20", "35% as a fraction"
- "17 mod 5", "How many times does 7 go into 100", "Which is bigger, 3/8 or 5/16", "Half of 3/4"
- "Grams to ounces 250", "6'2 in inches", "98.6 fahrenheit"
- "300 miles on 12 gallons", "How far in 2 hours at 60 mph", "How long to download 50 GB at 100 Mbps"
- "BMI 5 foot 10, 180 pounds", "Healthy weight for 5 foot 10". For adults only, with the ranges the CDC uses. For a child the question goes to her model, since children have other tables.

**Then change one thing.** After an answer about a loan or savings, a short question is enough: "and over 15 years?", "at 6%", "what if I put 60000 down", "what if I pay 200 more a month".

## What it does not do

It is arithmetic, not advice: "is 6.5% a good rate" and "should I refinance" go to her model. Loans are worked out with a fixed rate and equal monthly payments. Taxes, insurance and fees are not in the figures. If a number in the question has no clear place, the question goes to her model instead of being half answered.

## Files

`ui/money-sums.mjs` (tips, goals, wages, and the order), `ui/loan-sums.mjs` (loans, savings, the short questions after), `ui/price-sums.mjs` (discounts, the cheaper size), `ui/plain-sums.mjs` (pay, sharing and the other everyday sums), `ui/say-sums.mjs` (the same sums in other words, the price before a discount or tax, raises, the price of one, what is left over), `ui/money-read.mjs` (how figures are read). Tests: `tests/money-sums.test.mjs`, `tests/say-sums.test.mjs`, `tests/plain-sums.test.mjs`, and `tests/money-sums-browser.mjs` and `tests/plain-sums-browser.mjs` for the chat on a PC and a phone.

## Everyday figuring (DAILY-SUMS-1, CROWD-1)

`ui/daily-sums.mjs` holds the sums of an ordinary day: how long I sleep and when to go to bed, when a movie ends, when to leave, "if 3 apples cost 2.40 how much are 7", a tip or a share split by people, coins, steps and miles, a debt paid off every month, a recipe for more or fewer people. Like `say-sums.mjs` it either answers, or puts the question under a name another module knows.

`ui/party-sums.mjs` has the list `CROWD`: what to buy for a number of guests, one row for each food or drink. The amounts come from published party guides, named above the list. Words that make it another question ("pizza dough", "chocolate chips") stand beside each row.

`dailyNext` follows with the next sentence: "and for 25 people", "at 24 percent", "what if I pay 200", "what if I go to bed at 10". It goes through the last few questions to find the one that stands, and puts the new figure in. `thenSaid` in `ui/before-due.mjs` takes the hour out of her answer for "remind me then" and "set an alarm for then".

To add a wording: one line in `tests/everyday/daily-sums.txt`, which must all be answered, and one in `tests/daily-sums.test.mjs` with the right figure. What must not be taken for a sum is in the same test.

## The small sums

"How many quarters in 20 dollars", "how long to pay off 3000 at 150 a month", "half a cup in ml",
"70 inches in feet" (5 feet 10 inches), "how much does it cost to run a 1500 watt heater for 8 hours",
"next prime after 100", "max heart rate at 40", "how many pages a day for 300 pages in 2 weeks":
`ui/small-sums.mjs`. The next sentence changes one piece: "what about 200 a month", "at 18%", "how many
dimes". Days are in `stillAsked` in `ui/calendar-asks.mjs`: "how many Mondays in March", "when was Christmas
this year", "how long until June", "how many days old am I if born June 5 1990".

- "2 dozen roses at 3 dollars each" is 24 times $3. She says what it is if $3 is the price of a dozen.
- Power is counted at 19 cents a kilowatt hour, what homes in the US paid in October 2026 (EIA, Electric
  Power Monthly, table 5.6.A: 18.64), unless a price is said. Look at it once a year.
- What only looks like a sum goes on to Athena: "how many quarters in a football game".

Tests: `tests/small-sums.test.mjs`.
