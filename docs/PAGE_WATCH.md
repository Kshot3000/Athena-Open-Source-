# Page watch, and reading a whole website

Two things Athena does with web pages, on the PC and on the phone. Neither needs an account, a key or a service in between: the app itself opens the pages.

In the chat she understands what people say about it, before and after (see "Said as people say it").

## Page watch

"Watch https://shop.example.com/kettle and tell me when the price drops", "let me know when https://example.com/jobs changes", or open **Page watch** under **My day** and paste an address. She reads the page once, and you say what to wait for:

- **Any change:** new or different words on the page. Dates and counters that move by themselves are left out.
- **A lower price:** one price on the page, or only when it reaches an amount you write. Where the shop states its price for programs, that one is used.
- **Back in stock:** only offered where the page says whether it is.
- **Certain words:** "Applications open".

She looks every hour, every six hours or once a day, **while Athena is running**. When there is news she says so in the chat, and with a system notice. After five looks in a row that failed she stops and says why. Twelve pages at most.

The page of a watched address (WATCH-LOOK-1) says how things stand now: the price, in stock or not, whether the words are there, or when something last changed. Her eye has a ring that fills until the next look. A price has a line of every different price she has read since you began, up to 60, with the price you wait for as a dashed line. Watches from 0.1.7 and older kept only the drops, so their line begins where those join up. When web access is set to Deny, the page says so instead of naming a next look.

The comparison follows fixed rules, without her model, so she cannot imagine a change. The words of the page stay on the Page watch screen and are not put into the chat.

## Said as people say it

WATCH-TALK-1, in English, on the PC and on the phone. `ui/watch-real.mjs` reads the sentence by fixed rules, `ui/watch-does.mjs` carries it out. Everything she says comes from what was really read or kept; her model has no part in it.

- **Started in one go.** A sentence that says what to wait for starts the watch at once, without the form: "tell me when https://shop.example.com/kettle drops below $50", "https://shop.example.com/kettle let me know when it's 20% off", "I want to know when https://shop.example.com/kettle is back in stock". With "watch https://shop.example.com/kettle" alone she asks what to wait for, and the form lies open too.
- **No address yet.** "Tell me when the PS5 is back in stock", "let me know when the concert tickets go on sale", "set a price alert for AirPods", "watch the price of the Ninja blender on Amazon": she asks for the address, says how to copy one ("how do I get the address"), and keeps the wish until it comes. An address named a moment ago is taken for "this".
- **Changed by saying so.** "Only if it goes under $50", "make it 40", "20% off", "$10 less", "any lower price", "tell me when it goes up", "when it's back in stock instead", "let me know about any change", "check it every hour", "once a day is enough", "undo".
- **Asked about.** "What are you watching", "has it dropped yet", "how much is it now", "anything new", "what changed", "what was the lowest price", "when did you last look", "does it work when my PC is off", "how will you tell me". "Has it dropped" looks at the page at once and says what it found, also when nothing is new.
- **By name.** "Has the price of the kettle dropped", "check the kettle every hour", "stop watching the kettle", "I bought the kettle". The title of the page counts, and the word you used when you asked. When two fit, she asks which one.
- **Ended.** "Stop watching it" pauses, "delete it" takes it off the list, "stop watching everything", "delete all my price alerts" asks first, "undo" brings it back.

What she will not do: start a watch for something that is there already (the price is under your amount, it is in stock), or claim one she could not read. When a page shows no price, or does not say whether something is in stock, she watches it for any change and says so.

A price can also be waited for upwards, or for any different price (`above`, `move` in a kept watch). Versions up to 0.1.8 pass over those two fields and wait for a lower price.

## Reading a whole website

"Read the whole website docs.example.com and tell me how to reset the device." She reads up to 40 pages of that one site, says how many, and keeps them beside the chat like an attached document. Every question after that is answered from those pages until you press **×**. **Stop reading** keeps what was read so far.

- Pages whose address fits your question come first.
- What the site's `robots.txt` closes to programs is left alone, and so are pages for signing in, carts and searches.
- She never leaves the site you named, and opens two pages at a time with a pause between.
- Pages that a browser has to build with scripts may come back empty. She says so when nothing could be read.

## What leaves the device, and what is kept

The sites see a visit to those addresses, like any other, and nothing about you. Watched pages with their last text are kept on this device (`athena.watches.v1`); the Privacy page shows and deletes them. The pages of a website are held in memory with the chat and are never written down. **Deny** for web access in Tool permissions, and offline mode, stop both. A child's profile has neither.

## How it is built

- `ui/watch-source.mjs` (what is asked for, the comparison, storage), `ui/watch-runner.mjs` (the clock), `ui/watch-view.mjs` and `ui/watch.css` (the page).
- `ui/site-read.mjs`: the order of the pages, the limits, and the text as a document.
- `src-tauri/src/page_reader.rs`: `read_page_with_links`, `site_map` (robots.txt and sitemap) and the shop's own price from the page's product data.

The ideas come from two open-source projects: watching pages from OpenClaw (MIT), and mapping a site before reading it from Firecrawl (AGPL). No code of either is in Athena.

## Checking it

`node --test tests/watch.test.mjs tests/site-read.test.mjs`, `node --test tests/watch-real.test.mjs`, `node tests/watch-browser.mjs <folder>`, `node tests/watch-real-browser.mjs <folder>` and `node tests/watch-look-browser.mjs <folder>` in `apps/athena-aegis` with invented sites. Not yet seen on a real PC or phone with real shops (PC_TEST.md).
