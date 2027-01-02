# Calendar

Ask in the chat, or open **Calendar** from the Constellation.

- "What's on my calendar tomorrow?", "Am I free Friday afternoon?", "When is my next appointment?"
- "Add dentist Friday at 3 pm to my calendar", "Schedule a meeting with Ann tomorrow at 10 for 30 minutes"
- "Move my dentist appointment to Monday at 4", "Cancel my dentist appointment"

The sentences are understood by the app itself (`ui/calendar-source.mjs`), so the answers do not depend on the model and work while it is not loaded.

## Everyday questions

The word "calendar" is not needed (CAL-TALK-1, `ui/calendar-talk.mjs`; PC_TEST 4.194):

- **Free or busy.** "Am I busy tonight?" gets "No, you are free tonight." and "Am I free after 3?" names what is in the way. "When am I free this week?" lists the gaps of each day.
- **A day, or a part of it.** "What's tomorrow look like?", "What do I have after work?", "Schedule for Friday", "What's my first meeting tomorrow?", "When am I done today?"
- **One thing by its name.** "When is the dentist?", "How long until my meeting?", "Where is my dinner on Saturday?", "Did I put the haircut on my calendar?" If it is not there, she says so.

- **What comes next, and when it last was** (OUT-OF-THE-BLUE-1). "What's the next thing I have to do?" looks at the calendar, the reminders and the bills together. "What's the first thing I have to do tomorrow?" counts reminders as well. "When did I last go to the dentist?" and "When was my last soccer practice?" look back two years. In the middle of a recipe or a repair, "What do I have to do next?" stays with that.

Some questions could mean something else: "What's on Friday?", "When is the dentist?". Those are answered from the calendar only when it holds something that fits. Otherwise they go to her model like any other question.

Counting (COUNT-UP-2, `ui/kept-figures.mjs`): "how many hours am I busy this week" (two things at one hour count once), "what comes after the dentist", "how long between the dentist and lunch with Maria", "what's my busiest day", "which days are free this week", "how many team meetings are there in January".

## Putting something on it

Said the way people say it (CAL-TALK-2, `ui/calendar-add.mjs`; PC_TEST 4.195):

- **Asked for.** "Add dentist Friday at 2", "Pencil in lunch with Sam on Thursday", "New event: haircut Friday 10am", "Add gym every Monday at 6".
- **Told in passing.** "I'm having dinner with Sam at 7", "My flight is on Friday at 6am", "The plumber is coming Thursday at 9", "Mia has soccer practice at 5". This needs a known kind of thing and an hour. A funeral, a treatment or a day in court is never taken for an entry.
- **Whole days.** "Vacation January 5 to 9", "We're out of town Friday to Monday", "I'm off on Friday".
- **Time kept free.** "Block off Friday afternoon", "Block an hour tomorrow at 2 for email".

Hours and lengths in any words (SAID-RIGHT-1, `whenSaid` in `ui/reminder-times.mjs`, `lengthLast` and `daysLong` in `ui/calendar-source.mjs`): "at quarter to 10", "from half past 12 to quarter to 2", "a two hour meeting tomorrow at 9", "a 3 day conference starting January 12", "from the 10th to the 14th", "two weeks from Monday", "at 1430". A year stays a year: "a calendar for 2027" has no hour in it.

Her answer always says what she wrote down. A meal without an hour gets its usual one, and she says which hour she took: "at 1" changes it. If the day is missing she asks for it, and "Friday at 4" is enough. "Book the dentist for Monday at 9" is only written down, and she says that booking it is still up to the owner.

One press under the answer takes the change back: *Take it off*, *Change it back*, *Put it back*. "Undo" does the same. This is for her own calendar; a linked one still waits for the press on its card.

## Changing it

By name, or "it" right after she spoke of one (CAL-TALK-3, `ui/calendar-change.mjs`; PC_TEST 4.196):

- **Another time.** "Push the dentist back an hour", "Move lunch to Thursday", "The meeting got moved to 4", "Make it 30 minutes", "It goes until 5". "Reschedule the dentist" makes her ask when, with three times to press.
- **"I can't make my 3pm"** (CAL-CANT-1; PC_TEST 4.378): she names what it is and asks for a new time, with **Take it off** beside the three times to press. "Cancel it" does the same.
- **Off.** "Cancel the meeting", "The dentist was cancelled", "Lunch with Mara is off". "Clear my Friday" shows what is there and asks before anything goes. After "cancel the dentist" she says that telling them is still up to the owner.
- **Its name and place.** "Rename it to Dr. Lee", "It's at Rosa's".
- **By its hour.** "Cancel my 3pm", "Push my 3 o'clock back an hour", "Move the meeting at 5 to 6", "When is my 3pm?" (CAL-HOUR-1; PC_TEST 4.327). That is today's, or else tomorrow's. When nothing starts then she says so, names the next thing at that hour and changes nothing.
- **Told in passing.** "The dentist moved my appointment to Thursday", "My flight is delayed by 2 hours", "The meeting is running 30 minutes late", "Add 30 minutes to my meeting". Such words change her calendar only; they tell nobody else.
- **A reminder before it.** "Remind me an hour before the dentist", also "to brush my teeth" ([more](REMINDERS.md)). It moves along when the dentist does.

When the name fits several, she asks which one, with a button for each. A name counts only when something on the calendar is called that: "move the file to Friday" is about a file.

In the week, entries that begin at about the same time stand side by side. One that begins half an hour later or more lies a little inward over the earlier one, so both names have room, and a day with such entries is a little wider on a PC (CAL-WHOLE-1). An entry draws whole lines only: a time or a place that does not fit is left out. Where one is too narrow or too short for its name, the whole name and its time appear beside it under the mouse or the keyboard's focus (CAL-SHARED-1).

When her answer named one entry alone ("what do I have on Wednesday", "am I free at 3"), "it" is that entry: "push it back an hour", "add the address 12 Main Street", "cancel it". "Invite Tom too" writes Tom into the title, and she says that telling Tom is still up to you (FOLLOW-ON-1).

## Her own calendar

It needs no account and stays on this device. It holds 3,000 entries. A change happens at once, she says how it is now, and one press takes it back. Only for one day of something that repeats a card asks first: this one, or all of them.

Things that come back are one entry with a rule: "add soccer practice every tuesday at 5 to my calendar", "every other friday", "the first thursday of every month", "on the 1st of every month", "every weekday until june". A birthday or an anniversary without an hour comes back every year. Right after she put something there, "n every saturday after that" makes it repeat, "only till june" gives it a last day, and "cancel that" takes it off again. "Skip soccer practice next tuesday" and "cancel all soccer practices" open the card, which offers *Only this one* and *All of them*. The form in the calendar has *Repeats* and *Until*. On the 31st means the last day of a shorter month.

## The calendar you already use

| Service | How | Athena can |
| --- | --- | --- |
| iCloud, Fastmail, Yahoo, Nextcloud, other CalDAV | address, name and an app password | read, and change after a yes |
| Google, Outlook | the calendar's private address | read only |

Google and Microsoft allow changes only to apps registered with them. That needs the owner of the project to register Athena there.

Nothing in a linked calendar changes until the owner presses the button on the card. The card shows exactly what will be saved, and its fields can still be edited. If the event was changed elsewhere in the meantime, the change is refused and she asks to look again.

A new one that repeats can be added to a linked calendar. Two kinds that are already there are shown but not changed: repeating ones, and ones with guests, because a change would make the calendar service send them mail.

## Before something starts

15 minutes before (or 5, 30, 60 or never) a notice appears, the same way as [reminders](REMINDERS.md), also with Athena closed. The next 20 timed events within 14 days are handed to the system. Events added on another device after Athena was closed are not among them. Today's events are part of her daily brief.

## Where things are kept

- Her own events: this device's app storage, under `athena.calendar.v1`. **Privacy** shows and deletes them.
- Linked calendars, with their passwords: `calendars.bin` in the settings folder, one per profile, encrypted for the Windows account on Windows and readable by the owner only elsewhere. Neither the screen nor the model gets a password or a private address back. A password is sent only to the service it was typed for, over https (plain http only inside the home network).
- What is read from linked calendars is held in memory and never written down. It is read when Athena opens, when the owner asks, and every half hour. "Go offline" stops that.
- A child's profile has no calendar.

**CAL-MORE-1.** What lies above or below the hours in sight is counted on a small button, "Earlier 3" or "Later 1"; pressed, the nearest of them comes into sight. A day or a week with nothing in it names the next entry within four weeks, one press away. "It's at the Starbucks on 5th" is a place, "it's on the 5th" a day.

## Checking it

- `node --test tests/calendar-repeats.test.mjs` and `NODE_PATH=$(npm root -g) node tests/calendar-repeats-browser.mjs`
- `node --test tests/calendar-source.test.mjs tests/calendar-talk.test.mjs tests/calendar-add.test.mjs tests/calendar-change.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/calendar-talk-browser.mjs`, `tests/calendar-add-browser.mjs` and `tests/calendar-change-browser.mjs`
- `node tests/calendar-browser.mjs`
- `cargo test --lib calendar`, and against a real CalDAV server (Radicale, for one): `ATHENA_LIVE_CALENDAR="http://127.0.0.1:5232/ name password" cargo test --lib live_calendar -- --ignored`

An event in another city's time is shown in the time here. A file that names a zone ("America/New_York", or "Eastern Standard Time" as Outlook writes it) and does not explain it is read with what the device knows of that zone (ZONE-NAMES-1, `nameZones` in `ui/calendar-files.mjs`).

Not proved yet: a real iCloud, Fastmail, Yahoo, Google or Outlook account, and notices on a real Windows PC or phone.

## Days gone by (CALENDAR-PAST-1, 2027-01-01)

"What was on my calendar yesterday", "what meetings did I have last week", "did I have anything on Monday" are answered from the calendar (`pastLook` in `ui/calendar-talk.mjs`). Without the word calendar, meeting or appointment, as in "what did I do yesterday", she answers only when something stands there. "How many days until my flight" counts days on the calendar, whatever the hour.

## A full calendar

With more than six entries over several days, each day is named once with its entries under it. "When is my next dentist appointment" names the next one and says how many follow.

## Days told in passing (TOLD-DATES-1, 2027-01-01)

"I have a chem midterm on the 14th and a history paper due the 19th" is said back with the days left, and she asks whether to put them on the calendar. Only a yes does ("yes", "put them on my calendar"). In the same chat she then answers "when is the paper due", "how many days until the midterm", "what about the paper", and "remind me to start the paper 3 days before" counts from the paper, not from the first day named. Could it be either, she asks which. Chemo, funerals and courts are never answered with an offer like that. Code: `ui/told-dates.mjs`.

## Two things in one sentence (VISITS-APART-1, 2027-01-01)

"I have a 9:30 with Dana and a 2pm with the design team today" is two entries
(`ui/visits-apart.mjs`). Before, one entry was called "Meeting with Dana and the
dentist at 3". A bare hour is between seven in the morning and six in the
evening. A meeting "at 9:30 today", said at ten, has begun: it is not written
down for half past nine at night.

## As it is in real life (TIMES-REAL-2, 2027-01-01)

Entries are read by `ui/times-real.mjs` and talk about them by `ui/calendar-real.mjs`, both before the older readers.

- **Putting it on**: "i work monday to friday 9 to 5, add it to my calendar", "im out of town next thursday through sunday, put it on my calendar", "add a flight on friday at 6:40am landing at 9:15", "add movie night friday at 7 and brunch sunday at 11", "book the 22nd for the plumber between 8 and 12".
- **One day of something that comes back**: "yoga is on tuesday next week" moves that one day, "no yoga in february" takes that month out, "yoga ends in march" gives it an end. This only answers to a name that is on the calendar.
- **Putting it right**: "actually its the 15th", "it's at 3 not 2", "can we do it at 1 instead", "change it to the 12th same time", "its in room 12", "make it one day longer", "add one more day", "make it until march 12".
- **Asking**: "what days is yoga", "when do we get back", "how long is the trip", "what time do i work friday", "when is my next day off", "whats my first free evening this week", "do i have any conflicts this week", "show me march on my calendar". A day off can only be told when work is on the calendar, and she says so when it isn't.
- "Open my calendar to june" opens the page on that date.
- "From 12 to 2" is two hours in the afternoon. Bare hours before 8 are taken as afternoon or evening.

Tests: `tests/times-real.test.mjs`, and `tests/times-real-browser.mjs` for the pages on a PC and a phone.
