# Offline Wikipedia

Say "download Wikipedia", or open **Wikipedia** from the menu or its orb. Athena shows
the size first (157 MB) and downloads only when you press **Download**. After that it
works with no internet.

- 241,787 articles from the Simple English Wikipedia, whole, as text without pictures.
- "Look up black holes on Wikipedia", "surprise me with a Wikipedia article".
- Ask her a question about a person, a place, history or science and she looks there
  first, then names the article she used.

## How it works

- The file is the one Wikimedia itself publishes, pinned by its hash in
  `src-tauri/packs.json`. It is read in place with the `parquet` crate.
- Right after the download Athena builds a search index beside it with Tantivy. That
  took 10 seconds on a 4-core cloud machine and adds about 175 MB on disk.
- A question becomes its key words. Titles, openings and whole texts are searched, and
  the best articles are compared again by how many of the words they hold.
- The `wikipedia` tool gives the model the opening and the best matching paragraphs
  of three articles, screened by Aegis like every tool result.
- Remove it in Settings with the other downloads. The index goes with it.

## How good it is

`cargo test --release --lib real_wikipedia -- --ignored` asks 85 questions of the real
file. For 72 of them the answer was in the passages the model gets. 58 of the
questions were also used to set the weights. Of the 27 others it held 21. Questions
such as "the largest island in the world" are its weak spot.

The bundled Qwen3.5 4B, asked eleven things, looked up the seven factual ones, was
right on the facts, and said so when an article did not exist or a question was about
something after 2023.

## Limits

- The text is from November 2023. She is told that nothing later is in it.
- Wikimedia's text drops some formatting, so 10 to the power of 10 reads "1010".
- English only.
- It is closed in a child's profile, because it covers grown-up subjects.
- Not yet tried on a real Windows PC or phone.

## Files

- `src-tauri/src/encyclopedia.rs`: the file, the index and the search.
- `src-tauri/src/encyclopedia_shelf.rs`: what the screen may ask.
- `ui/wiki-source.mjs`, `ui/wiki-view.mjs`, `ui/wiki.css`: requests, view and look.
- `tests/wiki.test.mjs`, `tests/wiki-browser.mjs`, `tests/wikipedia-questions.txt`.
