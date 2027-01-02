# Athena uses websites

Say "compare prices for a cast iron pan on a.com and b.com" or "book a table
for two on opentable.com", or open Websites from the Constellation. You check
the task and the sites, add what she needs to know, and press Start. She works
in a browser window of her own, one step at a time, and lists every step on a card for each website.

**What needs your yes.** Pressing anything that sends a form, books, buys,
posts, agrees, deletes, or that she cannot place. The card shows the button,
the address and what the form says at that moment. If the page changes while
the card is up, nothing is pressed. After a no she does not ask again for the
same thing. Moving to a site you did not name also asks. Searching, following
links on the site, filling in fields and picking dates do not.

**In a shop.** For something to buy or price she turns down optional cookies,
goes to your country's shop when the site asks, and uses the site's own search
first. She reads the list once and answers. When you asked her to buy, she
names what fits and asks which one you want before she opens it.

**What stays yours.** Passwords, card details, one-time codes, file uploads and
"are you a person" checks. She hands you the window and waits.

**What she can give away.** Her prompt for a website holds the task, the
details you wrote for it, and the page. Your chats and her memory are not in
it, so a page that asks for them gets nothing. An email address or phone number
you did not give her for this task asks first. Details are dropped when the
task ends, and what she typed is not kept in the history.

**What is checked.** Figures in her answer that were on no page she saw are
listed. What was sent is reported from the buttons that were pressed, not from
her words.

**The window.** Public HTTPS only, no downloads, no camera, microphone or
location, and no access to Athena's own commands. It has its own cookies. You
can sign in there, and "Forget sign-ins and cookies" clears it.

**Privacy.** Every page the window opens is listed on the Privacy page, and none
opens while she is set to stay offline. "Forget sign-ins and cookies" and
"Delete everything" both clear the window's own cookies.

**Limits.** PC only. 4 sites and 30 steps a site. A page script can read or
fake what happens inside its own page, so treat a site you do not trust as you
would in any browser. Some sites refuse automated clicks.

Code: `src-tauri/src/site_window.rs` and `site_page.js` (window, page script),
`ui/site-rules.mjs` (what may happen), `ui/site-runner.mjs` (the steps),
`ui/sites-view.mjs`. Proof: `tests/site-use.test.mjs`, and
`node tests/site-use-browser.mjs <folder>` with test shops and scripted replies.
The page script also ran once in a real Linux web view window. The real 4B model answered from saved copies of real IKEA and Target pages. Not
yet proven with this version: live shops in the installed Windows app.

## In the chat

An order that names no website ("order me a pizza", "find me a cheap flight to Denver", "book a table for two at Olive Garden Friday at 7") is not done and not pretended: she asks which website. "dominos", an address or "you pick" goes on from there, to the plan. On a phone she says that this works on a PC.

With a plan open: "start", "also check target.com", "which one is cheaper" (not before she has looked). While she works: "how is it going", "stop". The yes on a card is only taken from the card, never from the chat: a "yes" said there could mean something else. `ui/shop-talk.mjs` reads the sentences with fixed rules, `ui/shop-does.mjs` does them. Proofs: `tests/shop-talk.test.mjs`, `tests/shop-talk-browser.mjs`. English only.
