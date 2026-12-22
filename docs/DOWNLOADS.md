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
| Painting pictures: the painter program, FLUX.2 klein, its reader and finisher | 5.2 GB | `pictures/` |
| Muse Glimmer 1.5 30B, the recommended big brain | 15.7 GB | `models/` |
| Qwen3.8 27B | 16.6 GB | `models/` |
| Qwen4 35B-A3B, two files | 35.2 GB | `models/` |

The first five, 4 GB together, are what a new installation needs. The folder on Windows is
`%LOCALAPPDATA%\com.kshot.athenaaegissystems`.

## Rules

- **The list is compiled in.** `src-tauri/packs.json` holds the address, size
  and SHA-256 of every file. The screen can only name a pack by its id.
- **Addresses are pinned to a commit** on Hugging Face, never to a branch.
  HTTPS only, and a redirect may only go to Hugging Face's own hosts. The one
  exception is the painter program, from its release on GitHub; its hash is
  checked again before it is unpacked.
- **A file gets its real name only after its size and hash match.** Until then
  it is `<name>.part`. A wrong file is deleted, never used.
- **It resumes** after a pause, a dropped connection or a restart.
- One download at a time. It checks for free space first.
- Nothing starts by itself. The owner presses the button.

A large brain that Hermes, LM Studio or the Hugging Face cache already holds on
this PC is used where it is, if its name and size are exactly the pinned ones.
It shows as "Already on this PC from another app". Athena only reads it, and
if the other app deletes it, she offers the download again.

A full offline installer or an APK that already carries a pack shows it as
"Came with Athena", and the app uses that copy.

## Two ways to get Athena (BUNDLE-1)

1. **The small installer** is the main download. Everything above comes from
   inside the app.
2. **The full download** is for a PC without internet, or for having it all at
   once. It is one disc image, 4.4 GB, that Windows 10 and 11 open with a
   double-click. "Install Athena" inside is the same small installer. It puts
   every starter pack in place, each checked against its pinned hash, and adds
   Microsoft's WebView2 if the PC lacks it. Nothing is downloaded, and later
   updates stay small.

   ```
   pip install pycdlib
   python release/build_easy_installer.py
   python release/build_full_download.py release/staged/easy/Athena-<version>-windows-x64-setup.exe
   ```

   `--with-pack <id>` adds a bigger brain from `packs.json`. A new starter pack
   is included by itself. Needs that much free space twice while installing.

Why an image and not one program: Windows does not run a program of 4 GB or
more. The Android package already carries everything the phone app uses. An
Android package cannot pass 4 GB either; it is about 3.5 GB now.

**Where to put it is open.** A GitHub release takes files under 2 GB each, so
the image does not fit there in one piece. Publishing is the owner's step.

## For other parts of the app

- Screen: `createPacks()` in `ui/packs.mjs` lists, downloads, pauses and
  removes; `starterLeft(packs)` is what a new installation still needs.
- Native: `packs::main_file(app, id)` is the path of a finished pack, and
  `packs::vision_file(app, model)` the vision file that fits a model, with
  its pinned hash.
- A new file is one more entry in `packs.json`. Allow its folder in
  `the_shipped_list_is_pinned_and_safe` if it is a new one.

## Proof

The full download: `tests/full_download_smoke.sh` installs from the real image
in Wine and checks every file. Not yet opened on a real Windows PC.

`cargo test packs` runs the engine against a server that drops connections,
ignores ranges and sends wrong bytes. `node tests/packs-browser.mjs` drives the
list in the real page over a stand-in. Not yet proven: a full download by the
app itself on a Windows PC.
