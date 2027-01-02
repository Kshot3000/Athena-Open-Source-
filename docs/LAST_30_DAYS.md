# LAST30-APP-1 — Last 30 days in the app

Ask Athena what people have been saying about a topic and she opens
this view herself, searches, and flies you through what she found.

## Asking

- In chat: "what's been happening with fusion energy in the last 30
  days?", "what are people saying about Rust?", "last 30 days: local
  AI", or `/last30 local AI`.
- From Explore or Find: **Last 30 days**.

A topic must be named. "What's going on in the world" belongs to World
view (`docs/ATHENA_WORLD.md`) and is left to it.

After that (PULSE-TALK-1, `ui/pulse-talk.mjs`): "what's the biggest one", "next",
"the one about hair loss", "only this week", "only Hacker News", "open it", "read
them to me", "what about Mounjaro". She answers from the stories on the page, by
fixed rules. "Is that true" and "do people like it" get the honest answer: these
are headlines and posts nobody checked, not a survey.

## What it searches

Eight public sources, all without an account or key: Hacker News,
Lemmy, Google News, Polymarket, GitHub (repositories created in the
window), Stack Overflow, Apple Podcasts and Dailymotion. The request
follows the **Web access** permission: Deny searches nothing, Ask
waits for the owner to press Search beside the list of sources, Allow
searches at once.

`src-tauri/src/research_feed.rs` builds every request. The renderer
names a source from the fixed list and a topic, never a URL. Author,
creator and uploader fields are never read. A project's own address on
GitHub names its maker, and that name is shown beside the date. Items with no title, usable
date or https link are dropped, and items with a credential-shaped
value are dropped and counted. `ui/pulse-rank.mjs` then puts every item
through the Aegis input screen before it is shown, spoken or given to
the model.

## What it shows

- **The whole month from outside** (LAST30-STAGE-2). On a PC the month
  lies among the stars as a tunnel of light, in the part of the screen
  the lists leave free. The strongest stories are named in two rows above
  and below it, the strongest first, none over another, each with a line
  to its orb. Dragging walks around the tunnel. A story, a day or the
  mouse wheel goes inside; **Whole month** and Escape come back out. A
  phone and an upright PC window start inside, as before.
- **On a phone it is for reading** (LAST30-PHONE-1). Folded, the month is a
  strip on top, seen from the side, with the days under it. The stories have
  the rest, and the whole height while they are scrolled; the picture rests
  then. An open story has "All stories", the one before and the one after, or
  a finger drawn across it. Unfolded, the list has the whole height on the
  left and a story lies under the picture. No keyboard opens by itself, and
  she talks through the month only when asked or where she speaks aloud.
- **A source or a day shows only its own stories.** Press it again, or "Whole
  month", for all of them. This is so on every screen.
- **The wheel is a way in and a way out.** Turned down it flies in at
  today and on through the days; turned up it comes back, and through
  the mouth of the tunnel out to the whole month. The eye and what it
  looks at move together, so the eye never turns round at an end. One
  quiet line above the bars says how to move, and the bar the eye is at,
  or the pointer is on, shows its day and its count at once. With a
  story open the marked bar is that story's own day, not the day the
  eye stands at in front of it.
- **Only the topic is searched.** "local AI models in the last 30 days"
  is looked up as "local AI models", whoever asked for the view. A
  market whose question is also the name of its event says it once.
- **News and talk first, new projects after them** (LAST30-RANK-1).
  GitHub is asked for projects started in the window, so nobody has known
  one for long. The maker writes its description, and stars can be bought:
  on December 23, 2026 a stranger's repository under the name of a known
  project, RamaLama, was the fourth strongest story for "local AI models",
  and one named after Fraps came up for "video games". A project now counts for
  two thirds of what the same words count elsewhere, one with fewer than
  ten stars is left out, and its card says that nobody has checked it and
  to look at who made it before downloading anything.
- **A headline says what a thing is.** A project is its name and its first
  sentence, not "maker/name". The paper Google News puts behind a
  headline stands beside the date. A post whose headline names none of the
  topic's words counts for six tenths.
- **Depth is time.** The gold ring is today; the last ring is 29 days
  ago. Weekly rings carry their date. A ring is brighter the more was
  found that day.
- **Size is engagement** the source itself reported, on one log scale.
  **Colour and direction are the source.** Along each source's side of
  the tunnel runs a stream of light that is as bright on a day as that
  source was loud on it, counted from the items shown. A thread joins
  posts about the same story.
- The stars are drawn, not catalogued; the Milky Way behind them is the
  Gaia picture the Night sky view uses. Neither says anything about the
  search.
- The list beside it holds the same stories and stays in sync. With no
  WebGL the list, days and detail still work.
- **Talk me through it** flies to the strongest stories. She speaks in
  Kokoro only; without it the same words are captions.
- **Athena's read** is written by the local model from the numbered
  headlines, labelled as such. Each number jumps to its story. She may only
  say what one post itself says. A sentence that names no post, says
  something the post does not, or judges what people think is left out, and
  the view says so.

Paused or reduced motion replaces flights with cuts. A source that
fails is named with its reason; if all fail the view says so and shows
nothing in their place.

## Limits

Posts are public and unverified, and the view says so. Reddit, X,
YouTube and TikTok are not searched: none offers a keyless route.
Prediction markets are placed at today because they are live, not
because something happened today.

## Upstream

Ranking and clustering are ported from last30days-skill (MIT) and the
scene is drawn with three.js (MIT). See `THIRD_PARTY_NOTICES.md`.
