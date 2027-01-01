# Page watch, and reading a whole website

Two things Athena does with web pages, on the PC and on the phone. Neither needs an account, a key or a service in between: the app itself opens the pages.

Then in the chat, right after it: "check it now", "every hour", "stop watching it" (PRESS-NEXT-1, `ui/press-next.mjs`).

## Page watch

"Watch https://shop.example.com/kettle and tell me when the price drops", "let me know when https://example.com/jobs changes", or open **Page watch** under **My day** and paste an address. She reads the page once, and you say what to wait for:

- **Any change:** new or different words on the page. Dates and counters that move by themselves are left out.
- **A lower price:** one price on the page, or only when it reaches an amount you write. Where the shop states its price for programs, that one is used.
- **Back in stock:** only offered where the page says whether it is.
- **Certain words:** "Applications open".

She looks every hour, every six hours or once a day, **while Athena is running**. When there is news she says so in the chat, and with a system notice. After five looks in a row that failed she stops and says why. Twelve pages at most.

The page of a watched address (WATCH-LOOK-1) says how things stand now: the price, in stock or not, whether the words are there, or when something last changed. Her eye has a ring that fills until the next look. A price has a line of every different price she has read since you began, up to 60, with the price you wait for as a dashed line. Watches from 0.1.7 and older kept only the drops, so their line begins where those join up. When web access is set to Deny, the page says so instead of naming a next look.

The comparison follows fixed rules, without her model, so she cannot imagine a change. The words of the page stay on the Page watch screen and are not put into the chat.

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

`node --test tests/watch.test.mjs tests/site-read.test.mjs`, `node tests/watch-browser.mjs <folder>` and `node tests/watch-look-browser.mjs <folder>` in `apps/athena-aegis` with invented sites. Not yet seen on a real PC or phone with real shops (PC_TEST.md).
