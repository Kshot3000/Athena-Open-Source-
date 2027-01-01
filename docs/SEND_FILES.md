# Send files

Photos, videos and documents between the PC, the phone and any other device on the same Wi-Fi. No account, no cable, no cloud. Ask in the chat, by voice or by typing, or open **Send files** under **Files**.

- "Send photos to my phone"
- "Get the videos off my old phone"
- "Share files between my phone and PC"
- "Send this photo to my laptop" (with a photo in the chat, it is already chosen)

The five other languages of the app open the page with their short forms: "Schicke Fotos an mein Handy".

## Three ways

- **Athena on both.** Open Send files on both. Each shows the other around the orb. Choose the files, press the device. The other one asks its owner, and nothing is taken before **Take it**.
- **The free LocalSend app on the other.** The same: Athena speaks LocalSend's protocol, so iPhones, Macs, Linux and Android devices with that app are found too.
- **Nothing on the other.** Press **Let it get files from here** (it asks for the files if none are chosen) or **Bring files here**. The other device scans the code with its camera and a page opens in its browser.

What arrives is in the Downloads folder, on the phone in its Downloads. A file with the same name is never written over.

Photos are shown as photos: small in the list of what to send and of what arrived, and up to three as prints when a transfer is done. Kinds a window cannot draw, such as HEIC, and photos over 24 MB keep the plain sign. The page asks for a picture by its number in the list, never by a path, and gets only pictures that were chosen or have just arrived. A phone keeps a copy of up to six of them until the next transfer or until the page is closed.

## What is open, and when

- Nothing until the page is opened. Closing it ends the search, the sending, the code and the copies made for sending.
- Only addresses of the own network are answered: private, link-local and this device itself.
- Between apps the way is encrypted, and files go only to the device whose certificate was seen when it was found. The certificate is new each time Athena starts.
- **The code in the browser is not encrypted.** A browser would warn about such a certificate, so that way is plain HTTP inside the Wi-Fi. The page says so. It is for home, not for public Wi-Fi. The code changes each time, and a device that guesses wrong a few times is shut out.
- A device's name is what it calls itself. Anyone on the same Wi-Fi can take any name, so look at what is offered before pressing **Take it**.
- Programs are named as such before the yes, and on Windows they carry the mark of a download, so Windows warns before one runs.
- Files that hold this device's keys or passwords are refused by Aegis.

Nothing is stored about devices or files. A child's profile can't open the page.

## How it works

- `src-tauri/src/near_share.rs` holds the rules. Finding, sending and receiving are done by [LocalSend's own Rust crate](https://github.com/localsend/localsend) (Apache-2.0), pinned to the commit of release 1.19.1 in `Cargo.toml`.
- `src-tauri/src/near_pages/` are the two pages a browser gets. They load nothing from anywhere.
- `ui/near-source.mjs` reads the sentences, `ui/near-view.mjs` and `ui/near.css` are the page.

## Limits

- Both devices must be on the same Wi-Fi or home network. A guest Wi-Fi often keeps devices apart; then nothing is found and the code does not open either.
- Windows may ask once whether Athena may use the network. Say yes for private networks.
- 500 files at a time. A file chosen on the phone, or dropped on the page, may have up to 4 GB. One chosen in the PC's own file window has no such limit.
- The phone must stay awake with the page open. A transfer that was cut off starts again from the beginning.
- An album is sent as single files, without its folder.

## Proofs

- `cargo test --lib near_share` in `src-tauri`
- `node --test tests/near.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/near-browser.mjs <folder>`; with `ATHENA_NEAR_TEST` naming the built Rust test program, a browser also gets files from and brings files to the real thing.
- Tried between two networked containers against LocalSend's own command line program 1.19.1, in both directions: found by themselves, files whole.
- Not yet tried on a real PC, a real phone or a home Wi-Fi.
