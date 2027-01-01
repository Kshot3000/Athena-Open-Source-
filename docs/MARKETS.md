# Markets

Charts for stocks, funds, indexes, metals and coins, with the usual indicators, news, and a plain explanation of what each one shows. Open **Markets** in Explore, or ask for a chart. On the PC and on the phone.

- "Show me a chart of Bitcoin", "Tesla chart for the last 5 years"
- "Technical analysis of Nvidia", "is Bitcoin overbought?"
- "Compare Bitcoin and Ethereum this year"
- "Top gainers today", "top crypto coins", "show my watchlist"
- "Add Tesla to my watchlist", "take Bitcoin off my watchlist"

A plain price question, such as "Apple stock", still gets the quick answer in [Right now](RIGHT_NOW.md). Its card has **Open the full chart**.

Then in the chat, right after it: "and Tesla", "over the last year", "compare it with Microsoft", also after a price on Right now (VIEW-NEXT-1, `ui/view-next.mjs`).

## What is on the page

- **The chart:** candles or a line, from one day to all of it. Move over it to read a bar; drag, scroll or pinch to look closer. The arrow keys work too.
- **On a phone** the page starts calm: one line in the colour of the move, large, with volume below. Candles and averages are under **Indicators**. The list is a row of small charts to swipe, and looking again is the round arrow at the top.
- **Day's range and 52-week range** are tracks with a dot where the price stands.
- **Indicators:** volume, 20, 50 and 200-bar averages, Bollinger bands, support and resistance, RSI, MACD, and even steps in percent.
- **Compare** puts two on one chart, both in percent from the same day.
- **Mark a price** draws a line that stays on that chart.
- **What the chart says:** five signs that lean up, lean down or neither, one part of a bar for each, and four facts. Press one to read how it is worked out. **Brief me** reads it aloud.
- **Lists:** your own (up to 20), crypto, most up, most down, most traded.
- **In the news:** headlines about the company or coin, which open in the browser.

The signs describe past prices. They are no forecast and no financial advice. Athena does not trade and connects to no account.

## Where it comes from

| What | Source | Note |
| --- | --- | --- |
| Prices, history, lists, search | Yahoo Finance | No key. Undocumented; prices can be delayed and Yahoo can refuse too many questions. |
| Headlines | Google News | Titles and links only. |

The device asks these sites itself, only after the owner allowed look-ups, and again every 60 seconds while the page is open. They see the symbols on the open list, the chart and the words searched for. Without internet the page says so and shows no old price as new.

## What is kept

The list, marks, indicators and last chart, on this device only (`athena.markets.v1`). It is named on the Privacy page and goes with "forget everything".

## How it works

- `ui/markets-math.mjs`: averages, RSI (Wilder), MACD, bands, true range, support and resistance, and the signs in words. The signs always use daily bars, whatever the chart shows.
- `ui/markets-feeds.mjs`: reads the answers. A day that is not over is not compared by volume. Coins tied to a dollar are left out of the crypto list.
- `ui/markets-ask.mjs`: the sentences that ask for it.
- `ui/markets-chart.mjs`: draws with [TradingView Lightweight Charts](https://github.com/tradingview/lightweight-charts) (Apache-2.0), shipped with the app.
- `ui/markets-view.mjs` and `ui/markets.css`: the page. `src-tauri/src/now_feeds.rs`: the fixed addresses.

Proof: `node tests/markets-browser.mjs` in `apps/athena-aegis`, with made-up prices.

## How the chart shines (CHART-GLOW-1)
Each main line lies on two wide, faint copies of itself, and a small still lamp stands where it ends (`lamp` in
`ui/markets-chart.mjs`, a primitive of the chart library). What is drawn first in a pane decides how its scale writes
numbers, so every series below the main one gets the same `priceFormat`. The heights of the panes are only known a
moment after drawing: `onPanes` says when, and RSI and MACD are named there.
