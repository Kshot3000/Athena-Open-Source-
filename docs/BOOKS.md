# Books

This is the reader. Where the free books come from and how they are found: [LIBRARY.md](LIBRARY.md).

Read an ebook, or let Athena read it aloud. Ask for it in the chat, by voice or by typing, or open **Library** under **Learn**. On the PC and on the phone, with no internet.

- "Show me my books", "Read me a book"
- "Read me A Christmas Carol", "Open Alice in Wonderland", "Read the Wizard of Oz from the beginning"
- "Keep reading my book", "Read my book to me"
- "What book am I reading?", "How far am I in my book?"

Then talk about it the way you would to somebody who reads to you (English only):

- "Go to chapter 5", "go to the mad tea party", "next chapter", "read this chapter again", "go back a bit", "start over"
- "Stop after this chapter", "one more chapter", "read to me for 20 minutes", "read until I fall asleep" (30 minutes). She stops at the end of a paragraph, and "go on" begins there.
- "How much is left in this chapter?", "How long is the book?", "How many chapters are left?", "What are the chapters?", "Who wrote it?" are answered from the book itself. The times are reckoned with 240 words a minute for reading quietly and 160 for her voice.
- "Bigger text", "light page", "I finished it", "remove it from my books" (she asks first)
- "Sum up this chapter" takes the open chapter to the chat and asks her model about it.
- First sentences work too: "I want to listen to an audiobook", "read chapter 3 of Sherlock Holmes", "where did I leave off in my book?"

Four classics come with her: A Christmas Carol, Alice's Adventures in Wonderland with John Tenniel's pictures, The Wonderful Wizard of Oz and The Adventures of Sherlock Holmes. **Add a book** takes EPUB and Kindle files (MOBI, AZW3); so does dropping one on the window.

**Read aloud** begins with the first paragraph in sight. The sentence she is saying is lit, the page moves along, and she goes on into the next chapter. While she reads, press another paragraph and she goes on from there. **Ask about it** takes the open chapter to the chat as a document. On a phone these two stand under the page, by the thumb.

The button with the open book turns the page light: dark words on warm paper. It stays so for the next book. The book being read lies at the front of **Your books**, with how far it is read and **Go on reading**.

## What is kept

On this device only. The list of books, the place in each, the text size and the light page are in `athena.books.v1`. The files of added books and their covers lie in the window's database `athena-books`, each under the person they belong to. **Remove**, "forget everything", the Books line on the Privacy page and deleting a profile delete them. A backup holds the list and the places, not the files: add the same file again, and it opens where you were.

A child's profile reads the four classics. Adding books, asking about them and the free books of the library are closed there.

## Limits

- A book that a shop has locked (DRM) does not open. She says so.
- Pages of fixed layout, such as comics and picture books, show their words and pictures one after another, not as printed.
- Up to 150 MB a book. Videos, sounds and links in books are left out.
- She reads with her English voice.
- She can't look for a word inside a book, and says so.
- How long a book takes is worked out from the open chapter and the size of the others, so it is a good guess and no more.

## How it works

- `ui/book-file.mjs` opens a file with the parsers of [foliate-js](https://github.com/johnfactotum/foliate-js) (MIT, `ui/vendor/foliate`), loaded when the first book is opened. **Nothing of a book is put on the page as it is.** Each chapter is built anew from its words, headings, lists and pictures. Scripts, styles, frames, event handlers and addresses are never copied, so a book can neither run nor load anything.
- `ui/book-shelf.mjs` is what is kept. `ui/book-source.mjs` holds the sentences. A title counts only when it is on the shelf.
- `ui/book-real.mjs` reads what is said about a book, and finds the chapter that is meant among its contents; `ui/book-does.mjs` does it and words the answer (BOOK-TALK-1). `talk` in `ui/book-view.mjs` lends them the page.
- `ui/book-view.mjs` and `ui/books.css` are the page. The lit sentence is `ui/read-along.mjs`, the same as in the chat.
- `release/build_books.mjs` makes the four books from the sources of [Standard Ebooks](https://github.com/standardebooks) (public domain, CC0).

## Proofs

- `node --test tests/books.test.mjs tests/book-real.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/book-real-browser.mjs <folder>`: a whole talk about a book, on PC and phone size, with a tone for her voice
- `NODE_PATH=$(npm root -g) node tests/books-browser.mjs <folder>`; with `KINDLE=<folder>` it opens the MOBI and AZW3 files in that folder too.
- Not yet tried on a real PC or phone, and her real voice has not been heard over a whole chapter.
