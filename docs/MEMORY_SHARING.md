# One memory on your own devices (MEMORY-SHARE-1, LISTS-2)

Athena on a PC and Athena on a phone can hold the same memory notes and the
same [lists](LISTS.md). They go straight from one device to the other over the owner's own
network. There is no account, server, relay or cloud.

## Using it

1. On one device open **Memory**, then **Show a code**.
2. On the other open **Memory**, then **Enter a code**, and type it.

Or ask: "connect my phone", "put my shopping list on my phone". She opens the
right place and says how.

From then on a new note, a forgotten one, or a change to a list reaches the other device
within seconds while both have Athena open on the same Wi-Fi. A device
that was closed catches up when it is next open. **Remove** stops the
sharing; notes and lists already on the other device stay there.

If the other device is not found, type the address shown under the code.
On a PC, Windows may ask whether Athena may use private networks; without
that, show the code on the phone and type it, with its address, on the PC.

## What is shared

Memory notes and lists, and the fact that a note was forgotten or something was
taken off a list (its id and the time, never its words). Not chats, reminders,
files, photos or settings. A to-do with a time rings only on the device it was
written on. Only the first profile on a device shares.

## How two copies become one (`ui/memory-share.mjs`)

- A note is `{id, text, ts}` and never changes, so merging is: every note
  either side holds, minus every note either side forgot. Devices agree
  whatever order they meet in.
- The same words told to both devices become one note, the older one.
- When memory is full nothing is pushed out. Notes that do not fit stay on
  the other device and the panel says how many.
- A received note passes the same Aegis screen and secret check as a typed
  one, and is screened natively again before the model reads it.

## How two lists become one (`ui/lists-share.mjs`)

- The lists travel in the same document as the notes, under `lists`. An older
  Athena reads the notes and leaves the lists alone.
- The last change wins, for the words and for the mark apart: "12 eggs" written
  at the PC survives crossing off eggs in the shop.
- Where a thing stands is a third such value, and so is the shelf of a word that
  the owner has shown her. An older Athena leaves both alone.
- What was removed stays removed. Taken back with Undo, or put back from a
  backup, it returns as new.
- The same words on the same list are one thing, and two lists with one name are
  one list, the older one. A third device that still has the other list is told
  where its things belong now.
- A change is never dated before one that is already here, so a slow clock loses
  nothing. Lists from a device whose clock is more than a year ahead are left.
- A full list pushes nothing out, and the panel says how many stayed behind. If
  notes and lists together are too long for the link (about 1 MB), only the
  notes go.
- What arrives passes the same Aegis screen and secret check as something typed.

## The link (`src-tauri/src/memory_share.rs`)

- Port 48210, TCP for the link and UDP for finding each other. Nothing is
  opened or sent until a code is shown or a device is connected, and it
  closes when the last device is removed.
- Only private, link-local and loopback IPv4 addresses are used.
- Every connection is a Noise XX handshake (`snow`: X25519,
  ChaCha20-Poly1305, BLAKE2s). When connecting, the one-time code,
  stretched with PBKDF2, is the pre-shared key (`XXpsk3`). It has 59 bits,
  works once, lasts five minutes and closes after five wrong tries.
- After that each side accepts only the exact device key it stored. A
  caller with another key is told only that it is not connected.
- The search packet says "is Athena here?" and the answer is a port
  number. Names, keys and notes are only ever sent encrypted.
- `memory-share.json` in the app's local data folder holds this device's
  private key and the connected devices, no notes. It is a plain file
  protected by the user account, like the notes themselves.
- Android builds set `allowBackup="false"`, so Google's app backup does not
  copy notes or the key.

`snow` has not had a formal security audit, and neither has this code.

## Proof

- `cargo test --lib memory_share`: the link, including strangers,
  impostors, wrong and expired codes, and a listener on the wire.
- `node --test tests/memory-share.test.mjs`: merging, including three
  devices meeting in 200 random orders. `node --test tests/lists-share.test.mjs`:
  four devices that change lists and meet at random, 60 times.
- `node tests/lists-share-browser.mjs`: a PC window and a phone window side by
  side, one crossing off while the other writes.
- `python3 tests/memory-share-app.py`: two copies of the real app on two
  separate network machines, driven through the real screens (Linux).

Still owed: a real Windows PC and Android phone on real Wi-Fi. Some
routers' guest networks block devices from reaching each other, and
Android 17's local-network permission will need asking for once the app
targets it.
