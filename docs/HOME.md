# Your smart home

Athena controls a home through the owner's own
[Home Assistant](https://www.home-assistant.io/), the free program that joins
lights, locks, heating and more from any brand. Open Home from the
Constellation, enter its address and a long-lived access token, and then ask:
"turn off the living room lights", "set the heat to 70", "is the front door
locked?", "start movie time".

**How a sentence is understood.** `ui/home.mjs` matches it with the names and
rooms in your own Home Assistant. Nothing is guessed: if no thing fits, the
sentence goes to her as usual, and if several fit she asks which one. Her model
is not used, so it is quick. A question never changes anything.

**What you say next (HOME-TALK-1).** She knows what was done last, so "a little
brighter", "make it blue", "and the bedroom too", "turn them back on" and "undo
that" are about the same things, also after a question to her model in between.
"It's too cold in here" is an offer, and nothing changes before the yes. "Turn
off the TV and the lights" is done as a whole or not at all. Names that are not
in your home she says so, instead of pretending. "In 10 minutes" and "at
sunset" she can't do and says what can. Going back to an open door asks for the
yes as well. Read by `ui/home-talk.mjs`, done by `ui/home-does.mjs`, both loaded
only when a home is linked; `home.last` in `ui/home-control.mjs` holds the last
step, never on the disk. English only.

**When she waits for a yes.** Unlocking, opening a garage, gate or door,
running a script, and cutting the power to several plugs at once. Turning an
alarm off is never done here; that needs your code in Home Assistant. A
thermostat is only set between 45 and 90 °F (7 and 32 °C).

**What she reports.** She looks again after each step and says what the home
says. If a lamp still says it is on, so does she.

**What the app can do.** `src-tauri/src/home.rs` holds a fixed list of actions.
The screen can ask for one of those on named things and nothing else.

**The token** stays in `home.json` in the app's settings folder, readable by
your user account only, and is not encrypted there. The screen, the chat and
her model never get it back. Unlink deletes it. "Delete everything" on the
Privacy page leaves the link in place. The home is linked once for
every grown-up who uses this Athena; a child's profile cannot use it.

**Going online.** An address in your own network is reached directly. One on
the internet is listed on the Privacy page and stops when you go offline.

**Checked.** `live_home` in `home.rs` ran on 2026-12-22 against a real Home
Assistant 2026.2.3 with its demo devices: lights, a lock, a thermostat, a
window, a fan and a player. Not tried with real devices, on Windows or on a phone.

    cd apps/athena-aegis/src-tauri
    ATHENA_LIVE_HOME="localhost:8123 <token>" cargo test --lib live_home -- --ignored

## Other skies (SKIES-1, 2026-12-28)

As it comes, the sky follows the owner's real day. **Home sky** in Settings
offers five more: clear night, Milky Way, northern lights, dawn and sunset.
"Change the sky" opens the page, "put the northern lights behind you" picks one.

A chosen sky takes the place of the hour's light and nothing else: `under()` in
`ui/skies.mjs` changes what `sky-hour.mjs` read, and `night.mjs` draws it. The
Moon stays the real one. The northern lights and the Milky Way are drawn in the
shader, not pictures, and cost nothing while another sky is shown.

Every word on the home screen must have a contrast of 4.5 or more on every sky;
`tests/skies-browser.mjs` measures it (4.7 or more on 2026-12-28). With
`pictures` as its last word it also draws the small pictures of the page again.
A phone shows a still picture of each sky, and "Like outside" changes with the
hour there too (`ui/phone-sky.mjs`). Not yet seen on a real
PC with a graphics card (row 4.320 in PC_TEST.md).
