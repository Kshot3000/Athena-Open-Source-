# Library

Free books of every kind: novels, mysteries, poems, history, science, and textbooks. Look for one, press it, and read it or let Athena read it aloud. Ask in the chat, by voice or by typing, or open **Library** under **Learn**. On the PC and on the phone.

- "Open the library", "Find me a free book"
- "Find me a book about volcanoes", "Find books by Mark Twain", "Show me some history books", "Get me a textbook on calculus"
- "Read me Moby Dick", "Open War and Peace": the 1,500 best known books open by name

"Do you have Dracula?", "books by Jane Austen" and "find me a good mystery to read" work as well. She says how many there are and names three of them, or says that there is none. After that: "the second one", "the one by Shelley", "what else is there", "only in French" (BOOK-TALK-1).

Then in the chat, right after it: "open the first one", then "read it to me", "next chapter" (VIEW-NEXT-1, `ui/view-next.mjs`). A book that is still on its way, or whose page was closed too soon, is waited for.

## What is in it

- About 78,000 books of [Project Gutenberg](https://www.gutenberg.org), in more than 60 languages. Most are old enough to be out of copyright in the United States. The law may differ elsewhere; the page says so.
- About 1,900 modern textbooks of the [Open Textbook Library](https://open.umn.edu/opentextbooks), under open licences. Some 160 of them offer a file she can open. The others open as a web page.

New bestsellers are not free, so they are not in it. When nothing fits, she says that.

## What goes over the internet

Looking for a book sends nothing: the whole list ships with Athena. Only the book that is pressed is fetched, from the site that has it, and that request is on the Privacy page. The page names a book by its number, and `src-tauri/src/library.rs` makes the address, so a page can never send her elsewhere. The book is then kept on this device and opens without internet, see [BOOKS.md](BOOKS.md).

A child's profile has no way in: the list holds books for grown-ups, and that profile stays offline.

## How it works

- `ui/vendor/library/books.txt.gz` and `textbooks.txt.gz` are the lists, one book a line, the most read first. `release/build_library.mjs` makes them, and `ui/library-famous.mjs`, from two files that the sites offer for this. Run it before a release to have the newest books.
- The free books come without covers. `ui/library-covers.mjs` draws one for each: every kind has its own picture, and the number of the book decides how it looks, so it is always the same. Nothing is fetched for it.
- `ui/library-catalog.mjs` reads and searches the lists. `ui/library-source.mjs` holds the sentences. The page is part of `ui/book-view.mjs`.
- Project Gutenberg puts its licence before and after each book. It stays in the book, and reading begins behind it.

## Proofs

- `node --test tests/library.test.mjs tests/library-covers.test.mjs`, `cargo test --lib library::`
- `BOOK=<an EPUB of Moby Dick from Project Gutenberg> NODE_PATH=$(npm root -g) node tests/library-browser.mjs <folder>`
- Not yet tried on a real PC or phone. The files of the textbooks were not fetched one by one.
