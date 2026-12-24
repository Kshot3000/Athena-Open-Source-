# Offline Wikipedia

There are two, and a PC can have either or both:

| | Articles | Written up to | Download | On the drive |
| --- | --- | --- | --- | --- |
| **Simple English**, for a PC or a phone | 241,787, in easy words | November 2023 | 157 MB | 0.3 GB |
| **The full English Wikipedia**, for a PC | all 7,183,892, with fact boxes and tables | May 2026 | 19.6 GB | about 27.6 GB |

Say "download the full English Wikipedia" and its page opens with both sizes; nothing
starts before **Download** is pressed. When the full one is ready she uses it, and the
small one until then.

## The small one

Say "download Wikipedia", or open **Wikipedia** from the menu or its orb. Athena shows
the size first (157 MB) and downloads only when you press **Download**. After that it
works with no internet.

- 241,787 articles from the Simple English Wikipedia, whole, as text without pictures.
- "Look up black holes on Wikipedia", "surprise me with a Wikipedia article".
- Ask her a question about a person, a place, history or science and she looks there
  first, then names the article she used.

### How it works

- The file is the one Wikimedia itself publishes, pinned by its hash in
  `src-tauri/packs.json`. It is read in place with the `parquet` crate.
- Right after the download Athena builds a search index beside it with Tantivy. That
  took 10 seconds on a 4-core cloud machine and adds about 175 MB on disk.
- A question becomes its key words. Titles, openings and whole texts are searched, and
  the best articles are compared again by how many of the words they hold.
- The `wikipedia` tool gives the model the opening and the best matching paragraphs
  of three articles, screened by Aegis like every tool result.
- Remove it in Settings with the other downloads. The index goes with it.

### How good it is

`cargo test --release --lib real_wikipedia -- --ignored` asks 85 questions of the real
file. For 72 of them the answer was in the passages the model gets. 58 of the
questions were also used to set the weights. Of the 27 others it held 21. Questions
such as "the largest island in the world" are its weak spot.

The bundled Qwen3.5 4B, asked eleven things, looked up the seven factual ones, was
right on the facts, and said so when an article did not exist or a question was about
something after 2023.

## The full one (WIKI-FULL-1)

- It is Wikimedia's own structured copy of the English Wikipedia
  (`wikimedia/structured-wikipedia`, uploaded December 2026): 86 files, pinned by hash.
  Other copies of a handier size drop every number a page's templates write, such as
  the height of the Eiffel Tower. This one keeps them.
- Half of those files is footnotes and records of who edited what. Athena fetches only
  the stretches with an article's name, words, facts and tables, 19.6 GB of 37.2 GB
  (`wiki_cuts.rs`). The page keeps what arrived when it is paused or cut off.
- After the download she makes it searchable, once. It took @@BUILD@@ minutes on a
  4-core cloud machine without a graphics card. Athena can be used meanwhile. If she is
  closed, it goes on from the last whole file the next time she starts.
- Wikimedia's files hold 413,257 articles twice, in an older and a newer state. Only
  the newer one is searched.
- An article is read from its place in the big files, so nothing is unpacked.
- To move to newer files: `python release/pin_wikipedia.py <folder>` prints the new
  list for `packs.json`; change the dates in `wiki-source.mjs`, `encyclopedia_shelf.rs`
  and `lib.rs` with it.

How good it is: `real_wikipedia` with the folder of the full one asks the same 85
questions and 36 more, which also set its weights: the answer was in the passages the
model gets for @@TUNED@@ of 121. Of 25 new questions, asked only after that, it held
@@NEW@@. A search took about @@MS@@ of a second. The questions of the weak kind are the
same: "the first World Cup", "the author of 1984".

## Limits

- She is told up to which month the text goes, and that nothing later is in it.
- Wikimedia's text drops some formatting, so 10 to the power of 10 reads "1010".
- English only.
- It is closed in a child's profile, because it covers grown-up subjects.
- Not yet tried on a real Windows PC or phone.

## Files

- `src-tauri/src/encyclopedia.rs`: the file, the index and the search.
- `src-tauri/src/wiki_cuts.rs`, `src-tauri/src/wiki_pages.rs`: fetching the full one
  and turning its articles into text. `release/pin_wikipedia.py`: its list of files.
- `src-tauri/src/encyclopedia_shelf.rs`: what the screen may ask.
- `ui/wiki-source.mjs`, `ui/wiki-view.mjs`, `ui/wiki.css`: requests, view and look.
- `tests/wiki.test.mjs`, `tests/wiki-browser.mjs`, `tests/wikipedia-questions.txt`.
