# Add-ons: screens and skills other people make

Open Add-ons from the Constellation to pick one, or say "open my add-ons". An
added screen gets its own light in the Constellation and opens by name ("open
the focus timer"). An added skill is used by name ("use plain words on: …").
Add-ons are free. There is no way to charge for one.

## What one can do

A **skill** is text: instructions put in the Ask bar in full, where you see them.

A **screen** is a web page in the Workshop's closed box (see
[WORKSHOP.md](WORKSHOP.md)): no files, chats, notes, camera, commands or
internet of its own. It may ask for two things, and you see both before you
add it:

- `mind`: ask Athena's own brain a question. The question is all it gets, with
  no chats or notes. Up to 40 each time it is opened, one at a time, and your
  own chat goes first.
- `web`: read pages from up to five websites it names. Any other address is
  refused. What you type in the add-on can go to those sites.

An add-on cannot take the name of one of Athena's own screens. Its description
and instructions go through Aegis. An update shows its new wishes before it is
added. Everything it saved goes when you remove it.

"Look for new ones online" reads the list in this repository. A file whose
fingerprint is not the reviewed one is not added. A file or address from
somewhere else can be added too, and says that nobody has reviewed it. Review
means a person read it. It is not a promise that it is free of mistakes.

## Make one

The easy way: build an app in the Workshop, press "Share as an add-on", and send
the file to anyone.

By hand, a screen is one HTML file with everything inside it, and this block:

```html
<script type="application/json" id="athena-addon">
{
  "id": "tide-clock",
  "name": "Tide clock",
  "version": "1.0.0",
  "author": "Your name or handle",
  "license": "MIT",
  "about": "Shows the next high tide in your harbor",
  "say": ["tides"],
  "uses": { "mind": true, "web": ["api.example.org"] }
}
</script>
```

Leave out of `uses` what you don't need. In the page:

```js
const answer = await athena.ask("Name three facts about tides.");
const text = await athena.get("https://api.example.org/tides?place=Boston");
localStorage.setItem("place", "Boston"); // kept for this add-on, up to 100 KB
```

Both can fail, so catch the error and show `error.message`. `window.athena` is
missing when the page is opened outside Athena, or when it asked for nothing. A
link with a `download` name offers the file to be saved.

A skill is a Markdown file. The header needs `id`, `name`, `version`, `author`,
`license` and `about`; the instructions follow, up to 6,000 bytes. See
[plain-words.md](../apps/athena-aegis/ui/addons/plain-words.md).

## Offer it to everyone

1. Name the file after its id and put it in `apps/athena-aegis/ui/addons/`.
2. In `apps/athena-aegis`, run `node scripts/addons-index.mjs`. It checks every
   add-on and updates the list.
3. Open a pull request. Say what it does and add a picture.

A reviewer reads the whole file. It must do what it says, name an open-source
license, hold no one's personal details, charge nothing, and pack no code that
can't be read.

## Proof

`tests/addons.test.mjs` covers the rules and every file in the list.
`tests/addons-browser.mjs` runs them in the real box, with one that tries to
reach further. Not yet proved: Windows, a phone, and the live forecast behind
"Best hour outside" (the service's daily limit was used up on the test network).
