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

**Then change one thing.** After an answer about a loan or savings, a short question is enough: "and over 15 years?", "at 6%", "what if I put 60000 down", "what if I pay 200 more a month".

## What it does not do

It is arithmetic, not advice: "is 6.5% a good rate" and "should I refinance" go to her model. Loans are worked out with a fixed rate and equal monthly payments. Taxes, insurance and fees are not in the figures. If a number in the question has no clear place, the question goes to her model instead of being half answered.

## Files

`ui/money-sums.mjs` (tips, goals, wages, and the order), `ui/loan-sums.mjs` (loans, savings, the short questions after), `ui/price-sums.mjs` (discounts, the cheaper size), `ui/money-read.mjs` (how figures are read). Tests: `tests/money-sums.test.mjs`, and `tests/money-sums-browser.mjs` for the chat on a PC and a phone.
