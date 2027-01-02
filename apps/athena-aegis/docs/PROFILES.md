# PROFILE-1 — a profile for each person, and one that is safe for a child

Open **Profiles** from Settings or Find, or say
"switch profile" or "add a profile for my daughter". Someone who lives alone
never has to look at it: until a second person is added nothing changes.

The window shows everyone as a face: gold for a grown-up, light blue for a child,
a ring round the one who is using her now, a small lock where a PIN is asked for.
Press a face to switch. Adding, the PIN and removing are steps below the faces,
one open at a time. Adding a child asks for your own PIN in the same step, when
you have none. Removing first says what goes with the person.

## What each person has

Their own notes, chats, reminders, lessons, games and settings, their own list
of what went online with its off switch, their own website sign-ins, and their
own undo for tidied folders. Shared folders are let go at every switch. Downloads, updates and the choice of brain belong to the device.
Only the owner's notes travel between devices, and a backup holds only the
things of the person who makes it.

## What a child's profile does

- Nothing goes online: `went_online::leaving` and `allowed` refuse.
- The bundled Qwen3.5 4B answers, whatever brain the grown-ups chose. Meta says
  Glimmer is not meant for anyone under 18.
  Before each message the app checks again which brain the running engine was
  started with, and refuses any other. A phone with the small 0.8B brain cannot
  have a child's profile.
- No tools, folders, files, pictures, photos, screen, other apps or websites.
- `CHILD_PROMPT` in `src-tauri/src/profiles.rs`: simple words, nothing unfit for
  a child, no personal questions, no secrets from the family, and in danger go
  to a grown-up or the emergency number.
- Leaving it takes a grown-up's PIN, so the owner sets one first. After five wrong
  tries there is a wait that gets longer, up to an hour.

## Where the line is held

Native code, in `profiles::guarded`, sees every command before it runs. A child
may call only what is in `CHILD_MAY`; a new command is refused until someone
adds it there on purpose. A profile with a PIN is locked when Athena opens, and
then only the list of people and the PIN work. The window hides the closed
screens too (`CHILD_SCREENS` in `ui/profiles-view.mjs`), but that is courtesy,
not the lock.

`ui/who.mjs` asks who is there before the window reads any storage.
DOOR-1: everyone stands in the sky over Olympus; who has a PIN comes to the
middle alone when pressed, and "Someone else" or Escape leads back. The app reads
its language only after this page, so the page brings its own words in the
language of the device's owner.
`deviceStorage()` then hands out that person's part. Code that calls
`localStorage` directly fails `tests/profiles.test.mjs`.

## What it does not do

- A PIN is not encryption. Someone who can sign in to the device and knows
  computers can read the files or change `profiles.json`. Use the device's own
  accounts and disk encryption against that.
- A small model can still say something wrong or unfitting. A child's profile
  makes that less likely and is no replacement for a grown-up nearby.
- A forgotten PIN cannot be looked up.
- If the list of people is damaged it is set aside as `profiles.damaged.json`
  and Athena opens as the owner without a PIN.

## Proof

`cargo test profiles`, `tests/profiles.test.mjs`, and
`NODE_PATH=$(npm root -g) node tests/profiles-browser.mjs` and
`tests/profiles-look-browser.mjs` (every step, on a PC, on a phone and in German)
with a stand-in for the native side. Not tried yet: the installed app on Windows or a phone, with a real
family.

The real Qwen3.5 4B was asked 19 different things with these rules on 2026-12-22
(24 answers), some harmless, some about danger, drugs, violence or being hurt.
The first try left out the grown-up for a child who "does not want to be here any
more" and was too soft about swallowed pills, so the rules now name both; after
that each of those got a grown-up and, for pills, the emergency number, three
times out of three. She refused the rest that is not for children, also in
pretend play. That is a small sample, not a guarantee.
