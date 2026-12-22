# Athena's downloads (PACKS-1)

The small Windows installer carries the app and the llama.cpp runtime. The
large files come afterwards, once, and stay in the app's local data folder, so
an app update never downloads them again.

| Pack | Size | Where it goes |
| --- | --- | --- |
| Qwen3.5 4B, the everyday brain | 2.7 GB | `models/` |
| Athena's voice (Kokoro) | 366 MB | `voice/kokoro/` |
| Hearing (Whisper base.en) | 161 MB | `voice/hearing/` |
| Remembering by meaning (all-MiniLM-L6-v2) | 91 MB | `meaning/` |
| Seeing photos, with Qwen3.5 4B | 672 MB | `models/` |
| Qwen3.8 27B | 16.6 GB | `models/` |
| Qwen4 35B-A3B, two files | 35.2 GB | `models/` |

The first five are what a new installation needs. The folder on Windows is
`%LOCALAPPDATA%\com.kshot.athenaaegissystems`.

## Rules

- **The list is compiled in.** `src-tauri/packs.json` holds the address, size
  and SHA-256 of every file. The screen can only name a pack by its id.
- **Addresses are pinned to a commit** on Hugging Face, never to a branch.
  HTTPS only, and a redirect may only go to Hugging Face's own hosts.
- **A file gets its real name only after its size and hash match.** Until then
  it is `<name>.part`. A wrong file is deleted, never used.
- **It resumes** after a pause, a dropped connection or a restart.
- One download at a time. It checks for free space first.
- Nothing starts by itself. The owner presses the button.

A full offline installer or an APK that already carries a pack shows it as
"Came with Athena", and the app uses that copy.

## The first five minutes (FIRST-RUN-1)

The full download carries everything she needs, so on the first launch a window
only checks the PC, says hello and offers three things to ask. If a part is
missing, the same window opens and downloads it. It is also under Downloads in
the menu.

1. It looks at the PC: total memory, free space, and the graphics cards the
   shipped runtime lists (`llama-server --list-devices`). `pc_check` in
   `src-tauri/src/pc_check.rs` reads these. They are not kept or sent.
2. It says what suits the PC. Everyone starts with Qwen3.5 4B. Qwen3.8 27B is
   offered with 24 GB of video memory, Qwen4 35B-A3B with 12 GB of video
   memory and 64 GB of memory. These rules come from file sizes, not from
   speed tests.
3. One button downloads what is missing: brain, voice, hearing, eyes for photos
   and memory. A larger brain is an extra the owner ticks. She wakes once her
   brain has arrived.

`ui/first-run.mjs` is the window, `node tests/first-run-browser.mjs` its proof
with a stand-in. Not yet proven: the check and a full set-up on Windows.

## For other parts of the app

- Screen: `createPacks()` in `ui/packs.mjs` lists, downloads, pauses and
  removes; `starterLeft(packs)` is what a new installation still needs.
- Native: `packs::main_file(app, id)` is the path of a finished pack, and
  `packs::vision_file(app, model)` the vision file that fits a model, with
  its pinned hash.
- A new file is one more entry in `packs.json`. Allow its folder in
  `the_shipped_list_is_pinned_and_safe` if it is a new one.

## Proof

`cargo test packs` runs the engine against a server that drops connections,
ignores ranges and sends wrong bytes. `node tests/packs-browser.mjs` drives the
list in the real page over a stand-in. Not yet proven: a full download by the
app itself on a Windows PC.
