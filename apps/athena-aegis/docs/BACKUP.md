# BACKUP-1 — one locked file with everything she keeps

Open **Backup** from Settings or Find, or say
"make a backup" or "restore my backup". (`ui/backup.mjs` is something else: the
plan for copying the owner's own folders with restic.)

## What is in it

Every key in `KEPT` and `SETTINGS` of `ui/privacy.mjs`, so a new kind of thing
she stores is included by itself. Left out, in `STAYS_HERE` of
`ui/locked-backup.mjs`: tool permissions, the license token and notes about this
device. Also not in it, because the window does not store them: downloads,
shared folders, connected devices, website sign-ins, the links and passwords
for email, calendars, connections and the home, the list of what went online, and chats when the owner chose not to keep them.

## The lock

`src-tauri/src/backup.rs`. Argon2id (64 MiB, 3 passes) makes a key from the
password, XChaCha20-Poly1305 encrypts the compressed contents and notices any
change, the header included. Salt and nonce are new for every file. The
password is not stored, and a forgotten one cannot be recovered.

`ATHBACKUP`, version byte, three cost numbers, salt, nonce, then the locked
contents. A file that asks for much more memory than ours is refused.

## The window

One job at a time (BACKUP-LOOK-1): a choice at the top between making a backup
and putting one back. Making one lists what goes in, with the counts of this
device; `passwordHint` follows the typing. What she says about a press stands
under the button and scrolls into sight, because on a phone the top of the
window is far away. An opened backup takes the place of the forms.

## Putting it back

The page first shows what is inside and what it would replace. Then all of it
goes in or none of it, the window reloads, and nothing it saves while closing
can overwrite what came back. Kinds that are not in the file stay as they are.

If two devices share notes, one forgotten on the other device after the backup
was made is forgotten here again at the next connection.

## Proof

`cargo test backup`, `node --test tests/locked-backup.test.mjs`, and
`node tests/locked-backup-browser.mjs` in the real page with a stand-in lock.
Not yet tried: the save window on a real Windows PC, or a phone.
