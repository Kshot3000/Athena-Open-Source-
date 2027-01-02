# Resume maker

A resume from a few plain fields. Ask for it in the chat, by voice or by typing, or open **Resume maker** under **Create**. On the PC and on the phone, with no internet.

- "Help me make a resume", "I need a CV", "Update my resume"
- "I need a resume for a cashier job" writes the job under your name
- While the page is open, right after she spoke of it, or where the resume is named, plain sentences fill it in: "My name is Dana Cole", "Add my job at Target from 2019 to 2023", then "cashier" and "I stocked shelves and ran the register", "Add skills: Excel, customer service", "I graduated from Lincoln High School in 2015", "What's missing?", "Take out Excel", "Undo that", "Make it classic", "Save it as a PDF". English only. Only what was said goes in, the newest job first
- "Find my resume" still looks for a file on the PC, and so does "Open my resume" there until one was begun here

## How it goes

- Write who you are, your jobs, your schools and what you are good at. The finished page is drawn again with every letter: beside the fields on the PC, under **See the page** on the phone. Parts you leave empty are left out.
- Three looks: **Modern**, **Classic** and **Strong**.
- **Word it better** gives your notes about a job, or about yourself, to her own model on the device. Her wording is shown first; nothing changes until you press **Use this**. An answer with a number you never wrote is thrown away. Other additions are possible ("nurse" once became "registered nurse"), so the page asks you to read it first.
- Press the page, or **Closer** (the magnifying glass on a phone), to read it up close where you pressed; two fingers, or the wheel with Ctrl, set any size. Press again, or go back once, for the whole page (PAGE-CLOSER-1).
- **Save as PDF** makes real text that a company's program can read. **Save as Word** makes a file you can go on changing.
- A resume slightly too long for one page is drawn up to 12% smaller to fit. A longer one gets a second page.
- Taking a job or school out and **Start over** can be undone.

The paper is Letter in the countries that use it and A4 elsewhere. The headings are in the app's language.

## Told the way people tell it (WORK-REAL-1)

"Make me a resume, I've never had a job", "I babysit for my neighbors", "I drove a truck for UPS for 10 years", "before that I worked at McDonald's", "line cook", "I quit in 2022", "I have a CDL", "I'm in 11th grade", "what am I missing". `ui/resume-real.mjs` reads such lines, `ui/resume-does.mjs` does it.

- She asks for what is missing in a job, one thing at a time: the job, the place, what was done there. A job that still goes on stands first.
- "Make a resume for my son": what is told of him is written as he would say it, and her answers speak of him.
- "I worked at a daycare for 5 years", and then "put that on my resume".
- "What skills should a cook have" gives ideas, and "add those" puts them in. "Add a summary" makes one out of what stands there, and asks first.
- "Should I put my age on it", "how do I explain the gap", "do I need references", "can I lie": short, honest answers.
- "Write a cover letter for it" gives her model the jobs, schools and skills that stand on the resume, without your phone number or address. On that turn she has no tools and no web search.
- "I took 12 Tylenol", "I twisted my ankle" and "I made dinner tonight" are no part of a job.

## Limits

- The PDF uses the letters every PDF reader knows, those of western Europe. With others, such as ł or ж, the page names them and offers Word, which holds them all.
- One resume, twelve jobs, eight schools, no photo.
- "What's on my resume" reads it out. With a lot under the jobs, it names the jobs and leaves the rest to the page.
- Closed in a child's profile.

In any chat she reads it back: "What's the phone number on my resume?", "How long did I work at the food bank?", "What was my job at Target?".

## What is kept

What you wrote, on this device only (`athena.resume.v1`), named on the Privacy page.

## How it works

`ui/resume-talk.mjs` reads what is told in the chat, `ui/resume-store.mjs` keeps the words, `ui/resume-layout.mjs` plans where each one stands, and both the preview and the PDF (`ui/resume-files.mjs`, with pdf-lib) are drawn from that plan. `ui/resume-source.mjs` reads the sentences and asks her model, `ui/resume-view.mjs` and `ui/resume.css` are the page.

## The page in its folder (DESK-3D-1)

The finished page lies in a leather folder with gold corners, and each of the
three looks is the top of this very resume: see
[INVOICES.md](INVOICES.md#the-page-in-its-folder-desk-3d-1).

## Proofs

- `node --test tests/resume.test.mjs tests/resume-talk.test.mjs tests/work-real.test.mjs`, and `tests/work-real-browser.mjs` on PC and phone
- `NODE_PATH=$(npm root -g) node tests/resume-talk-browser.mjs <folder>`: a resume and a room told in the chat
- `NODE_PATH=$(npm root -g) node tests/resume-browser.mjs <folder>`
- "Word it better" was tried with the real Qwen3.5 4B on eight sets of notes in English, German and Spanish, on 2026-12-26. Not yet tried on a real PC or phone, nor with the phone's 2B.
