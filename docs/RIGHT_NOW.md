# LIVE-NOW-1 — Right now: sports, weather, markets and news

Ask Athena for something people look up every day and she looks it up
herself, says the answer and opens a view of it. No model is needed, so
it works before one is loaded.

## Asking

- **Sports:** "did the Lakers win", "when do the Chiefs play", "NFL
  scores", "scores".
- **Weather:** "weather in Denver, CO", "will it rain tomorrow", and the
  questions under [Weather questions](#weather-questions-weather-ask-1).
- **Stocks and markets:** "Apple stock", "how are the markets", "price
  of gold".
- **Money in other currencies:** "how much is 50 dollars in pesos",
  "exchange rate for the yen", then "and in euros?", "what about 200" or
  "the other way round".
- **Crypto:** "bitcoin price", "crypto prices".
- **Charts and indicators** have their own page, [Markets](MARKETS.md).
- **News:** "war news", "politics news", "tech news", "latest on the
  election".
- **Everything at once:** "catch me up", or **Right now** in the
  stars of the home screen, in Explore or in Find.

Weather needs a place. The app never asks the device for a location. It
starts from the city in the time zone, says it guessed, and remembers a
city once one is set.
"Pesos", "dollars", "rupees", "kroner" and "dinars" belong to several
countries. The device's time zone decides, then the most used one; the
answer always names the money in full and says when it had to pick. The
sum is made by the app (`ui/money-abroad.mjs`), never by the model, and the
app holds no rates of its own. English only.

Asking for the National Weather Service by name still uses the older
weather tool.

## Where it looks

| What | Source | Good to know |
| --- | --- | --- |
| Headlines | Google News | Headlines, not checked facts. |
| Scores, teams, schedules | ESPN | Public but undocumented, so it can change. |
| Stocks, indexes, metals, oil | Yahoo Finance | Undocumented; prices can be delayed. |
| Coins | CoinGecko, then Coinbase | Coinbase gives a price only. |
| Currencies | Yahoo Finance, then Coinbase | Coinbase gives no time, so the time of the lookup is shown. |
| Weather, places | Open-Meteo | Daily limit per internet address. |
| Air quality, pollen | Open-Meteo, from CAMS | A computed forecast, not a sensor in your street. Pollen for Europe only. |

None needs an account or key. `src-tauri/src/now_feeds.rs` builds every
address from a fixed list; the renderer names a kind and a short query,
never a URL. A source that says it is busy is asked once more after a
short wait. Answers are kept in memory for a short time and never
written to disk. Every item passes the Aegis input screen before it is
shown or spoken. A source that fails is named with its reason, and
nothing is made up in its place.

ESPN refuses date ranges. Scores therefore come from the current slate
plus yesterday, and one team's games from that team's schedule.

## With no internet (NOW-OFFLINE-1)

When nothing at all came back, one page says so in place of every card
giving the same reason. `ui/now-reach.mjs` decides, and claims only what is
known: a name that cannot be found, two sources out, or the device saying so
is "No internet right now"; one source out is named, since it may be that
source's own trouble; "stay offline" in Privacy says so and leads there. The
page looks again every minute while it is open, and at once when the device
reports a connection. One source out among others keeps its own card.

World, Last 30 days and Maps judge it the same way (OFFLINE-2). World says it
once in the row of Layers and Events, and says so when what the globe shows is
the last saved copy; a briefing then tells what "was happening" and never calls
it the latest. Last 30 days puts what works without the internet in place of its
topics and searches for the same topic again every minute while it is open.
Browser proof: `tests/offline-views-browser.mjs`. Not yet seen on a real PC or
phone with its Wi-Fi off.

Sports and Markets show the very same page (OFFLINE-3, `ui/reach-page.mjs`):
one picture, one title, why, three things that work without the internet, and
one golden "Check again". The button that reads aloud goes, and so does an
empty list. The page stands still while she looks again every minute, and what
was asked for comes up by itself when the connection is back. A page must pass
the reason on as it came, because `now-reach.mjs` knows a lost connection by it.
In Law a case that can't be opened no longer sends anybody to its source, which
needs the internet too, and in Add-ons the answer to "Look for new ones online"
stands under that button. Browser proof: `tests/no-internet-browser.mjs`.

## Games and prices, asked in ordinary words (NOW-WORDS-1)

She answers the thing that was asked first, then the game or the figure:

- **A game that is on:** "who's winning the Lakers game", "is the Lakers game
  over"
- **Where to watch:** "what channel is the Cowboys game on", "where can I watch
  the Bears". US channels, as ESPN names them. Without a national one she names
  the channels in the teams' own areas, or says that none is listed.
- **Two teams:** "did the Chiefs beat the Bills", "who won the Giants Cowboys
  game", "when do the Lakers play the Celtics". Two teams also settle which
  Giants are meant. This season's schedule only.
- **The season:** "what's the Lakers' record", "how are the Bulls doing this
  season", "Bears schedule"
- **A day:** "do the Bears play this Sunday", "what NFL games are on Sunday",
  "who plays Monday night football", "who won the NBA games yesterday"
- **Then only the change:** "what channel is it on?", "who are they playing",
  "what's their record", "what about the Bears?"
- **Up or down:** "is Tesla up today", "are stocks down", "did bitcoin go up".
  Yes or no first. On a day without trading she says so.
- **What it is worth:** "how much is a share of Apple", "how much are 10 shares
  of Apple", "how much is 0.5 bitcoin", "what did Apple close at"
- **The market's hours:** "is the stock market open", "what time does it
  close". A holiday has session times too, so she calls the market open only
  when there has been a trade today.

A sentence counts only when every word in it is understood. "Is Netflix down"
asks whether it works, "what is bitcoin" wants an explanation, "are the
dolphins smart" is about animals: those go to her model. College teams, national
teams and a city alone ("did Dallas win") are not read. English only.

Right now has no source for gas prices, mortgage rates, golf, tennis or who won
the last Super Bowl. For these she searches the web first (`ui/look-up.mjs`)
instead of answering from memory.

`ui/teams.mjs` holds the names, `ui/game-ask.mjs` and `ui/price-ask.mjs` read the
question, `ui/game-words.mjs` answers it. Tests: `tests/now-words.test.mjs`;
browser proof: `tests/now-words-browser.mjs`.

## What comes after the answer (NOW-REAL-1)

`ui/now-real.mjs` keeps what the last lookups of a chat brought back and reads
the next sentence with it. Nothing of this goes to her model:

- **A game:** "by how much", "is that my time", "what time is that eastern",
  "when is their next home game", "how did they do this year".
- **A reminder from the schedule:** "remind me when the Cowboys play", "remind
  me an hour before", "put the next Cowboys game on my calendar" (three hours,
  two for soccer). With no time set yet, or no game coming, she says that.
- **A price:** "what are 10 shares worth", "if I put in 500 dollars how much
  would I get", "I bought 10 shares at 200, how much have I made", "convert
  that to euros", "which one did better", "what was it last week", "what's the
  highest it's ever been". Sums are the app's, before fees and taxes.
- **Your list:** "how are my stocks doing" tells the list of the Markets page.
- **Headlines:** "any other news" goes on with the same list, "any local news"
  asks for the town the weather is for, and she names it.
- **Your team:** "did my team win" uses a team you told her about, else she
  asks once which it is.

Four kinds of question have no source here, so she searches the web first
instead of answering from an old memory: who coaches or plays for a team, when
a season or a big event is, what gas costs, why a market fell. Words the owner
did not say go out by themselves only when they are the name of a team or a
league from the app's own list. "Tell me more about the first one" would send
a headline, which is somebody else's text, so that search asks first.

Checks: `tests/now-real.test.mjs`, `tests/now-real-browser.mjs` (12 whole
conversations with made-up scores and prices). Not yet tried with live sources.

## Weather questions (WEATHER-ASK-1)

She answers the thing that was asked, first, and in one or two sentences:

- **Rain, snow, storms:** "will it rain this afternoon", "when will the rain
  stop", "what time will it snow", "how much snow are we getting on Friday",
  "any storms coming"
- **Warm and cold:** "how hot will it get today", "what's the low tonight",
  "will it freeze tonight"
- **Wind, damp air, sun:** "how windy is it", "what's the humidity", "what's
  the UV index", "do I need sunscreen tomorrow"
- **A day or an hour:** "weather on Saturday", "tomorrow morning in Paris",
  "what will it be like at 6pm", "hourly forecast"
- **Going out:** "is it a good day for a bike ride", "when's the best time to
  walk the dog today"
- **Across the days (WEATHER-ASK-2):** "when is the next sunny day", "hottest
  day this week", "which days will it rain", "is it going to be dry all week",
  "will it be warmer tomorrow", "when will it warm up", "will it get above 80
  this week", "which day is better, Saturday or Sunday"
- **A date:** "weather on January 3rd", "weather for New Year's Eve", "in three
  days"
- **Two towns:** "is it warmer in Dallas or Phoenix", "compare the weather in
  Miami and Denver". Right now opens with both; the degrees are the first
  town's.
- **Around the house:** "can I hang the washing out", "do I need to water the
  lawn", "can I wear shorts today", "what's it like outside"
- **Then only the change:** "what about Sunday?", "and in Boston?"

- **As it is said in real life (WEATHER-REAL-1):** "I'm having a bbq Saturday
  afternoon, will it be dry", "we're flying to Phoenix on Friday, what's the
  weather going to be", "do the kids need coats for school tomorrow", "should I
  cover my plants tonight", "weather in Paris in celsius"
- **And right after an answer:** "what time", "how much", "how long", "do I need
  a jacket", "what about after work", "below freezing?", "which day is better",
  "is it hotter than here". The town and the day stay those of the question
  before. A sentence about something else in between ends that.

A jacket gets a yes or a no first. Where nothing in the 7 days is near
freezing she says "rain", not "rain or snow". Asked about a day to come, the
curve shows the hours of that day.

Yes and no come from the forecast's own chance: 55% and up is likely, 30% is
maybe, under 15% is no. Everything reaches 7 days; a day after that is said to
be too far. UV words and the advice from 3 up are the World Health
Organization's. Official warnings are not part of this forecast: asked about one, she says
that she cannot see them, where to look, and what the forecast itself has.
Yesterday is not in it either, so "is it colder than yesterday" goes to her
model. English only.

`ui/weather-ask.mjs` reads the question, `ui/weather-real.mjs` puts everyday
wordings into the ones it knows, `ui/weather-words.mjs` answers it, and
`ui/weather-days.mjs` answers what looks across the days or at two towns.
Tests: `tests/weather-ask.test.mjs`, `tests/weather-days.test.mjs`,
`tests/weather-real.test.mjs`; in a browser with a sample forecast:
`tests/weather-days-browser.mjs`, `tests/weather-real-browser.mjs`.

## Air quality and pollen (AIR-POLLEN-1)

- **The air:** "how's the air quality", "what's the AQI in Denver", "is the
  air safe to breathe", "air quality tomorrow"
- **Smoke:** "is it smoky outside", "is there wildfire smoke in Denver"
- **Pollen:** "pollen count", "is the grass pollen high in London", "how bad
  are allergies today"
- **Then only the change:** "what about tomorrow?", "and in Boston?"

The number is the US Air Quality Index everywhere, and the advice beside it
follows the US agency AirNow. If the air gets a step worse later today, she
says when. Smoke is told as fine particles: the figures cannot say where
those come from, and a fire close by may not show, so she says both.

Pollen covers alder, birch, olive, grass, mugwort and ragweed, in Europe and
in pollen season only. Elsewhere she says that she cannot look it up and gives
the air quality. The words low to very high follow the US National Allergy
Bureau, for the average of the day. Both reach about 5 days.

The figures come from Open-Meteo, computed by the Copernicus Atmosphere
Monitoring Service (CAMS). `ui/air.mjs` reads and words them; the weather card
in Right now has a button to each. English only. The address was written from
Open-Meteo's documentation and has not answered a live question yet.
Tests: `tests/air.test.mjs`.

## Games (NOW-GAMES-1)

A league's games stand under their day: what is on now, today, the days
to come, then the days gone by. A team's page opens on one large game:
the one that is on, else the next, else the last, with the ground and the
national channel in the US when ESPN names one. "When do they play next?"
and "do they play tonight?" are answered with the game to come, "did they
win?" with the last one.

SCORES-ROOM-1: on a wide card days with few games stand side by side, each as
wide as its games are many. In a narrow card, on a phone and in *Everything*,
the time stands beside the two teams instead of over them.

A team wears a badge with its letters in its own two colours, never its
crest, which is the team's mark. `badgeLook()` in `ui/now-draw.mjs` makes
a middling colour a little deeper until white letters can be read on it,
and gives a black or navy team an edge in its other colour.

## Prices (NOW-TILES-1)

On a PC the Stocks and Crypto pages show a tile for each price, with a
chart large enough to read. An index or a stock is green above the
previous close and orange below it, with a dashed line at that close; the
arrow and the sign say the same without the colour. A coin's chart shows
seven days and its percentage the last 24 hours, so it keeps one colour.
Coins tied to the dollar, and loans sold as coins, are left out of the
list; asking for one still finds it.

## Wide layouts

The wide layouts (a large lead story, two columns of headlines, large
weather) had never been drawn since the app's sizes grow with the window:
their size condition read `var(--a-px)`, and a browser does not work out
`var()` in `@container` or `@media`. They count in `em` now, and a test
refuses `var()` there in every stylesheet.

## Permission

It follows the **Web access** permission, which is now **Allow**
from the start, by the owner's decision. That lets Athena search the
internet for a question without asking first. A permission saved earlier
is kept. These still ask every time:

- opening a page address directly;
- the National Weather Service tool;
- writing files;
- a search whose words did not all come from the owner's question.

Set it to Ask to approve each lookup, or Deny to turn lookups off.

## Asked to look it up (LOOK-UP-1)

On a real PC, "look up when Apollo 11 landed" was answered from her own head,
with no search and no source, and "what is the tallest lighthouse in the world"
got a tower that does not exist. Whether to search had been left to her small
model. Now the app makes the search her first step itself, before she writes a
word, when the owner:

- asks for it in plain words: "look up", "search for", "search the web for",
  "google", "find out online", also after the question ("when did Apollo 11
  land, look it up"), and in the app's own language (Spanish, French, German,
  Italian, Portuguese);
- says "look it up" or "google that" about the question before. Those words
  were not typed in this message, so the card "Search the web for this?" shows
  them first;
- asks for a record of the world: the tallest, longest, oldest or richest "in
  the world", "on Earth", "in history". Nobody asked for a search here, so this
  one never brings up a card: it is searched only when web access is on Allow
  and the words hold nothing private, and is otherwise left to her as before.

The step goes through the same gate as a search she asks for herself: the same
permission, the same card when the words hold something private, the same
sources under the answer, the same Wikipedia and headline fall-backs when the
search service turns her away. Her own things ("look up my resume", "search my
notes") are not web searches and go where they went before, and so do a recipe,
a list, an attached document and a photo.

With web access off (Deny, or the switch on the privacy page), nothing is
searched. The step over the answer says "Web access is off in Settings, so
nothing was looked up.", and her model is told to begin by saying so and then
to answer from what it knows.

`ui/look-up.mjs`, `searchFirst` in `ui/app.js`; proof in
`tests/look-up.test.mjs` and `tests/look-up-browser.mjs`. Not measured: how her
real model words the sentence about web access being off.

## Without internet (NO-INTERNET-1)

When her own web search cannot be reached (the name of the search service is
not found, or it does not answer in time), the PC is taken to be offline for
this answer. The step in the chat says "The internet could not be reached just
now." and no name of a part of the app. Her model is told to answer from what
it knows, to say in one sentence that it could not check online, and not to
guess at today's news, prices, scores or weather. Anything else in the same
answer that would go online is not run and not asked about: it is listed as
"Did not run". The next question tries again.

A page whose address she names herself proves nothing about the internet, since
such an address may simply not exist. That failure stays a failure of that page.
`NO_INTERNET` and `needsInternet` in `ui/agent-tools.mjs`; proof in
`tests/search-service.test.mjs` and `tests/web-sources-browser.mjs`.

## Limits

Prices are not trading advice and can lag the market. Coverage is the
leagues, coins and topics listed in `ui/now-ask.mjs`; other questions go
to Athena's normal web search.

## Checking it

`node --test tests/now.test.mjs` and
`NODE_PATH=$(npm root -g) node tests/now-browser.mjs <outdir>`, both in
`apps/athena-aegis`. The browser check uses sample answers.

## Which degrees

The degrees are the ones the owner is used to, told from the PC's or phone's
own time zone: Fahrenheit in the United States, Celsius elsewhere, for every
place asked about. When the place itself counts the other way, the first number
says so: "It's 55°F in Rome". A clock that names no country (UTC) leaves it to
the place. Nothing about the time zone is sent for this.

## With no internet, in every tool (WITHOUT-1)

`lossWords` and `notGot` in `ui/now-reach.mjs` are the one place that says a connection is gone. A page says "I can't reach the internet right now. Check the connection, then try again." and the chat "Ask me again when the connection is back." One source that does not answer while the device is online is still named. An address that can not be found is named too: "I can't find exampel.com. Check the address, or the internet connection." A new tool that shows an error from the internet passes it through `lossWords`.
