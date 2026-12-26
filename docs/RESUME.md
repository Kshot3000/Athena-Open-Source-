# Resume maker

A resume from a few plain fields. Ask for it in the chat, by voice or by typing, or open **Resume maker** under **Create**. On the PC and on the phone, with no internet.

- "Help me make a resume", "I need a CV", "Update my resume"
- "I need a resume for a cashier job" writes the job under your name
- "Find my resume" still looks for a file on the PC, and so does "Open my resume" there until one was begun here

## How it goes

- Write who you are, your jobs, your schools and what you are good at. The finished page is drawn again with every letter: beside the fields on the PC, under **See the page** on the phone. Parts you leave empty are left out.
- Three looks: **Modern**, **Classic** and **Strong**.
- **Word it better** gives your notes about a job, or about yourself, to her own model on the device. Her wording is shown first; nothing changes until you press **Use this**. An answer with a number you never wrote is thrown away. Other additions are possible ("nurse" once became "registered nurse"), so the page asks you to read it first.
- **Save as PDF** makes real text that a company's program can read. **Save as Word** makes a file you can go on changing.
- A resume slightly too long for one page is drawn up to 12% smaller to fit. A longer one gets a second page.
- Taking a job or school out and **Start over** can be undone.

The paper is Letter in the countries that use it and A4 elsewhere. The headings are in the app's language.

## Limits

- The PDF uses the letters every PDF reader knows, those of western Europe. With others, such as ł or ж, the page names them and offers Word, which holds them all.
- One resume, twelve jobs, eight schools, no photo.
- Closed in a child's profile.

## What is kept

What you wrote, on this device only (`athena.resume.v1`), named on the Privacy page.

## How it works

`ui/resume-store.mjs` keeps the words, `ui/resume-layout.mjs` plans where each one stands, and both the preview and the PDF (`ui/resume-files.mjs`, with pdf-lib) are drawn from that plan. `ui/resume-source.mjs` reads the sentences and asks her model, `ui/resume-view.mjs` and `ui/resume.css` are the page.

## Proofs

- `node --test tests/resume.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/resume-browser.mjs <folder>`
- "Word it better" was tried with the real Qwen3.5 4B on eight sets of notes in English, German and Spanish, on 2026-12-26. Not yet tried on a real PC or phone, nor with the phone's 2B.
