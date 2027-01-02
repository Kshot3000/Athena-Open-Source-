# Athena's downloads (PACKS-1)

The small Windows installer and the small phone app carry the app and the
llama.cpp runtime. The large files come afterwards, once, and stay in the app's
local data folder, so an app update never downloads them again.

| Pack | Size | Where it goes |
| --- | --- | --- |
| Qwen3.5 4B, the everyday brain | 2.7 GB | `models/` |
| Qwen3.5 2B, only on a phone | 1.28 GB | `models/` |
| Qwen3.5 0.8B, only on a phone | 533 MB | `models/` |
| Athena's voice (Kokoro) | 366 MB | `voice/kokoro/` |
| Hearing (Whisper base.en) | 161 MB | `voice/hearing/` |
| Sharper hearing in English, PC only (Parakeet TDT 0.6B v2) | 661 MB | `voice/hearing-better/` |
| Remembering by meaning (all-MiniLM-L6-v2) | 91 MB | `meaning/` |
| Other languages, for the translator (Whisper small) | 375 MB | `voice/languages/` |
| Seeing photos, with Qwen3.5 4B | 672 MB | `models/` |
| Painting pictures: the painter program, FLUX.2 klein, its reader and finisher | 5.2 GB | `pictures/` |
| Muse Glimmer 1.5 30B, the recommended big brain | 15.7 GB | `models/` |
| Seeing photos, with Muse Glimmer | 1.7 GB | `models/` |
| Qwen3.8 27B | 16.6 GB | `models/` |
| Qwen4 35B-A3B, two files | 35.2 GB | `models/` |
| Qwen3.5 9B | 5.7 GB | `models/` |
| Seeing photos, with Qwen3.5 9B | 918 MB | `models/` |
| Gemma 4 12B | 7.0 GB | `models/` |
| Seeing photos, with Gemma 4 12B | 175 MB | `models/` |
| gpt-oss 20B | 12.1 GB | `models/` |
| The uncensored versions (`docs/MODEL_POLICY.md`, "Uncensored versions") | 2.7 to 17.8 GB | `models/` |
| Wikipedia in Simple English | 157 MB | `wikipedia/` |
| The full English Wikipedia, only on a PC, 86 files (OFFLINE_WIKIPEDIA.md) | 19.6 GB | `wikipedia-full/` |

The brains stand on the page Settings, Models, with their photo file as one
download. Everything else stands below them on the same page. What the page says
about each brain is in `docs/MODEL_POLICY.md`, "Choosing her brain".

Her everyday brain, voice, hearing, memory and eyes, 4 GB together, are what a new Windows installation needs. The folder on Windows is
`%LOCALAPPDATA%\com.kshot.athenaaegissystems`.

## Rules

- **The list is compiled in.** `src-tauri/packs.json` holds the address, size
  and SHA-256 of every file. The screen can only name a pack by its id. The one
  other way in is a model the owner finds on Hugging Face, on a PC (`hub.rs`): the
  screen names a page, a commit and a size, and the app reads the file names, sizes
  and hashes from Hugging Face itself. The hash then proves that the file is the one
  on that page. It cannot say whether the model is a good one, and the page says so.
- **Addresses are pinned to a commit** on Hugging Face, never to a branch.
  HTTPS only, and a redirect may only go to Hugging Face's own hosts. The one
  exception is the painter program, from its release on GitHub; its hash is
  checked again before it is unpacked.
- **A file gets its real name only after its size and hash match.** Until then
  it is `<name>.part`. A wrong file is deleted, never used.
- **Only the needed stretches** of the full Wikipedia's files are fetched
  (`wiki_cuts.rs`). The hash is that of those stretches, one after another.
- **It resumes** after a pause, a dropped connection or a restart.
- One download at a time. It checks for free space first.
- Nothing starts by itself. The owner presses the button.

A large brain that Hermes, LM Studio or the Hugging Face cache already holds on
this PC is used where it is, if its name and size are exactly the pinned ones.
It shows as "Already on this PC from another app". Athena only reads it, and
if the other app deletes it, she offers the download again.

## Getting Athena

Both downloads are small, and everything above comes from inside the app, once.

- **Windows:** the small installer (`release/build_easy_installer.py`).
- **Android (PHONE-SMALL-1):** a small APK (`build_android.py pack --small`).
  The phone offers only what it uses: its brain, voice, hearing and
  remembering by meaning, 1.9 GB together, and the other languages if wanted. The
  standard app starts with Qwen3.5 2B, and can also fetch the 0.8B or the 4B and
  switch under Models; a phone with less than 5 GB of memory starts with the 0.8B. The Lite app for slower
  phones has only Qwen3.5 0.8B, 1.2 GB together. They go to the app's private
  folder, which Android does not back up. The screen stays on while a download
  runs, because Android stops an app's work soon after it goes dark. If it is
  cut off anyway, it carries on from the same place.

There is no public package with the large files inside (the owner's decision,
2026-12-22). Two builders for one remain in the repository, unused: `build_android.py
pack` without `--small`, and `release/build_full_download.py`, a disc image for
a PC without internet. The app still shows a file that came with it as "Came
with Athena" and uses that copy.

## The first five minutes (FIRST-RUN-1)

After the small installer, her words stand under the sleeping orb on the first
launch and get the rest (how it looks: GUI_BASE_DESIGN.md, "The first minute"). When nothing is missing, it only checks the PC, says hello and offers three
things to ask. It is also under Downloads in the menu.

1. It looks at the PC: total memory, free space, and the graphics cards
   Windows lists, with the memory each has to itself. `pc_check` in
   `src-tauri/src/pc_check.rs` reads these. They are not kept or sent.
2. It says what suits the PC. Everyone starts with Qwen3.5 4B. Qwen3.5 9B
   is offered with 8 GB of video memory, Glimmer 30B with 24 GB, Qwen4 35B-A3B
   with 12 GB of video memory and 64 GB of memory. These rules come from file sizes, not from
   speed tests.
3. One button downloads what is missing: brain, voice, hearing, eyes for photos
   and memory. A larger brain is an extra the owner ticks. She wakes once her
   brain has arrived.

Anything on the list can also be asked for in chat: "Athena, download Glimmer",
or "what can you download?". Everyday names are in `ui/pack-ask.mjs`; a new pack
is found by its title up to the first comma, and by names added there. A larger
brain brings its own photo file.

When her brain is already on the PC at a first launch (FIRST-RUN-2), she loads
it first, and the home screen says "You can ask already". The window then opens
only if nothing has been touched: no question typed, waiting or sent, and no
other window open. It never opens over a chat that has begun. If something else
is still missing while she is awake, the window is called "Finish setting up
Athena" and its button says only "Download" and the size, because nothing in it
wakes her.

The phone app opens the same window. It shows memory and free space, asks for
Wi-Fi, and says to keep Athena on the screen while she downloads. A phone
starts with one brain, so nothing larger is offered there. The Lite app says that its small
brain gets more facts wrong, and names the standard app on a phone with 8 GB of
memory or more. The standard app says so below that.

`ui/first-run.mjs` is the window, `node tests/first-run-browser.mjs` its proof
with a stand-in. Not yet proven: the check and a full set-up on Windows or on a
phone.

## For other parts of the app

- Screen: `createPacks()` in `ui/packs.mjs` lists, downloads, pauses and
  removes; `starterLeft(packs)` is what a new installation still needs.
- Native: `packs::main_file(app, id)` is the path of a finished pack, and
  `packs::vision_file(app, model)` the vision file that fits a model, with
  its pinned hash.
- A new file is one more entry in `packs.json`. Allow its folder in
  `the_shipped_list_is_pinned_and_safe` if it is a new one.

## Proof

The disc image: `tests/full_download_smoke.sh` installs from the real image
in Wine and checks every file. Not yet opened on a real Windows PC.

`cargo test packs` runs the engine against a server that drops connections,
ignores ranges and sends wrong bytes. `node tests/packs-browser.mjs` drives the
list in the real page over a stand-in. `tests/first-run-app.py` is a new owner's
set-up for real: the app on Linux with an empty home, the real files, the
shipped Windows engine through Wine, and on the way a full drive, a lost
connection, a pause and a power cut. On 2026-12-22 it ended with all 12 files
(4.03 GB) matching their hashes, a first answer and first spoken words.
`ATHENA_PHONE_SET=<empty folder> cargo test the_lite_phones_set` does the same
downloads for the Lite phone app, with a pause in each. Not yet proven: the app
window, the graphics card and the speed on a real Windows PC. The phone side
compiles for Android and `tests/test_phone_small.py` packs a small APK with
stand-in signing tools. On 2026-12-22 a real small APK was built and signed with
a throwaway key: 168 MB. Not yet proven: that APK, or a download, on a phone.
