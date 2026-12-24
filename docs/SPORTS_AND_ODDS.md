# Sports and odds (SPORTS-ODDS-1)

One page with the games of a league, who is favored and by how much, what a bet would pay, who may win the title, the standings and the sports news. It is under **World**, on the PC and the phone.

**It shows prices. It never places a bet**, links to no bookmaker, and asks for no account or key. It is closed to a child profile.

## What it shows

| Part | From |
| --- | --- |
| Games, scores, the lines (to win, spread, total) and where they opened | ESPN, which prints DraftKings' lines |
| What people pay on each team, the title race, and the price over time | Polymarket |
| ESPN's own forecast, the win chance during a game, form and injuries | ESPN |
| Standings and sports news | ESPN |

- **The list:** each game in both teams' colours, with the price and the chance. On a phone the game that is on or comes next leads, large, and the way prices are written stands with **The lines** inside a game.
- **Who wins?** puts the sources next to each other. A bookmaker's prices add up to more than 100%: that extra is its cut, and it is taken out before a chance is shown.
- **What would it pay?** works out the payout, the profit, how often the bet must win to come out even, and what it loses on average.
- **A finished game** shows what was expected, and whether the favorite won by enough.
- A title market with under $25,000 traded, or with prices that add up to far more than one winner, says so instead of naming favorites.
- Teams you follow, the way prices are written and the last amount are kept on the device (`athena.sports.v1`, on the Privacy page).

## Asking

"Who is favored in the Lakers game?", "NBA odds tonight", "What's the spread on the Cowboys game?", "Who will win the Super Bowl?", "Show me the NFL standings", "How much does $20 on +150 pay?". The last one is worked out in the app, with no internet and no model. "Did the Lakers win?" and "NBA scores" still go to [Right now](RIGHT_NOW.md).

Asking works in English. The page is in all six languages; Athena's own sentences about a game, and the names of bets, are in English, as in Right now.

## What it does not have

- No standings for college basketball: ESPN's answer is larger than the app reads.
- No title race for the WNBA and MLS.
- No lines for leagues where ESPN prints none.
- Not checked against other bookmakers, so it cannot say who pays best.

## Where it lives

`ui/odds-math.mjs` (sums), `ui/odds-feeds.mjs` (reads the answers, and the words), `ui/odds-lookups.mjs` (which lookups), `ui/odds-ask.mjs` (what an ask means), `ui/odds-view.mjs` and `ui/odds.css` (the page), `ui/now-match.mjs` (a game drawn large, shared with Right now), `src-tauri/src/now_feeds.rs` (the fixed addresses).

Tests: `tests/odds.test.mjs`, `tests/odds-browser.mjs` (PC and phone, with made-up answers).
