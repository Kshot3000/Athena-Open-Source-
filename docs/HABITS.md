# Habits

What you want to keep up, ticked day by day: how many days in a row, your best, and a sky with a star for every day you did it. On the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Habits** under **My day**.

- "Change my reading habit to 20 pages", "make it weekdays only", "make reading 3 times a week", "rename my reading habit to read a book". The days it was done stay.
- "Start a habit of reading every day", "New habit: floss", "Make stretching a habit"
- "Add habits: read, walk and floss", "Start a habit to drink water and read for 20 minutes": each its own habit, and one **Undo** for all (HABITS-SEVERAL-1). "Brushing and flossing" stays one
- "Start a habit: gym 3 times a week", "Start a habit to run on Mondays and Fridays"
- "I read today", "I did my stretching", "I flossed yesterday", "I read and stretched", "Check off reading"
- "I didn't read today" takes it back
- "How are my habits?", "What habits do I have left today?", "What's my reading streak?", "Did I read yesterday?"
- "Delete my reading habit". **Undo** on the page brings it back
- In the app's other languages a new one begins with its own words, such as "Neue Gewohnheit: Lesen" or "Nuevo hábito: Leer". Ticking by saying it is in English only; the page has all six languages.

## What counts

- "I read today" is a tick only while there is such a habit, and only when it says nothing more. "I read a book about dogs" is talk and goes to her model; "I spent 12 dollars" still goes to Keep track.
- When two habits fit, she asks which one and ticks nothing.
- **Days in a row**: today can still be done, so an open today ends nothing. A habit for certain days counts only those days. One for a number of times a week counts whole weeks, Monday to Sunday.
- Up to 20 habits.

## A reminder

**Remind me** makes an ordinary repeating reminder with the habit's name, on its days. It is in **Reminders** like any other, goes along when the habit gets another name or other days, goes when the habit is deleted, and comes back with **Undo**. A habit for a number of times a week is reminded of every day.

## What is kept

The habits and their days, on this device only (`athena.habits.v1`), named on the Privacy page. Not shared between PC and phone yet. A child's profile may use it.

## How it works

`ui/habits-logic.mjs` holds the habits and the counting, `ui/habits-source.mjs` reads the sentences and answers them, `ui/habits-view.mjs` and `ui/habits.css` are the page. Her model has no part in it.

## Proofs

- `node --test tests/habits.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/habits-browser.mjs <folder>` does it all on six screen sizes.
- Not yet tried on a real PC or phone, nor with a real voice.
