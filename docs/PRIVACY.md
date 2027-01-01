# PRIVACY-1 — what she remembers, what went online, and the off switch

Open **Privacy** from Settings or Find, or say it: "go offline", "go back online", "what went online?", "open my
privacy page". None of these needs a model.

The page opens with one sentence and the switch. Below it stand the two lists:
side by side on a PC, two pages turned by two buttons on a phone. "What went
online?" opens the second one there.

## Stay offline

The switch is held in native code (`src-tauri/src/went_online.rs`), not in
the window. While it is on, every request is refused before a site's name is
looked up, a running download stops where it is and can resume later, and the
web tools are not offered to the model. It is still on after a restart. If the
switch cannot be read, she stays offline.

## What went online

The window cannot reach the internet: its content policy allows only the
app's own files. Every request leaves through native code, which writes the
address down right before sending. The list stays on the device
(`went-online.json` in the app's settings folder), for 30 days and at most
1,000 lines. Requests to one site that differ only by numbers in the path,
such as the squares of a map, share a line. Searches never do.

Honest limits:

- Sharing notes between your own devices ([MEMORY_SHARING.md](MEMORY_SHARING.md))
  stays on your own network, so it is not listed and still works while she is
  offline. The page says so when a device is connected.
- [Send files](SEND_FILES.md) stays on your own network too, and is open only
  while its page is. It is not listed.
- Windows, its WebView, Android and other programs make their own
  connections. Athena cannot see or stop those.
- Hugging Face and GitHub hand a download over from their own delivery
  servers. The list shows the address Athena asked for.
- The list shows requests that were about to leave, answered or not.

"Find another model" under Models sends the words you type there to Hugging Face, when
you press Search. They are on the list as "Looking for another brain".

## A search key of your own

Her web search needs no key. Because the free service behind it often turns
programs away, Settings has a field for a key of your own from Tavily, a search
service made for programs (`src-tauri/src/search_key.rs`, `ui/search-key.mjs`).

- Without a key nothing changes, and no request goes to Tavily.
- With a key, the words of a search go to `api.tavily.com` together with the
  key. Each one is on the list above as "Tavily, Web search with your own key".
  If Tavily does not answer, or the key's month is used up, she searches the
  way she did before.
- Opening that Settings page asks Tavily how many searches the key has used,
  at most every ten minutes. That request is on the list too.
- The key is kept in a file only your account can open (on Windows it is
  encrypted by Windows for the signed-in user). The window hands it over once
  and never gets it back. Her model, the chat, backups and the other device
  never see it.
- A child's profile cannot see, change or use the key.
- **Remove key** deletes the file. So does **Delete everything**.

## What she remembers

Each kind of thing the app stores has a line with its count, its own screen
and a delete button that asks twice. **Delete everything** also clears the
list, the note of the last tidied folder, a search key and kept map data, then
reloads the window. Settings, downloads and files you saved yourself stay.

The page answers first (PRIVACY-GLANCE-1): under each heading stands a large
figure, how many kinds of things hold something and how many sites were
contacted in the last 30 days. Kinds that hold nothing are one quiet line,
"Nothing kept in 17 other places", that opens to their names.

## Adding something new

`tests/privacy.test.mjs` fails when

- native code sends a request without calling `went_online::leaving` first
- the app stores something under a key that `ui/privacy.mjs` does not name.

A program Athena starts that can reach the internet by itself is outside this
list. Call `went_online::allowed()` before starting one, and say so on the page.

## Proof

`cargo test went_online`, `node --test tests/privacy.test.mjs`, and in a real
browser `node tests/privacy-browser.mjs <folder>`. Not yet tried on a real
Windows PC or phone.

## When this device is full (NO-ROOM-1)

What Athena keeps lies in the window's storage, which holds about 10 MB. When something does not fit any more, her answer says that it is gone when Athena closes, and does not promise to remember it. On a page a line says the same. `deviceStorage()` tells of every save (`onSaving`), and `ui/no-room.mjs` has the words. Nothing is deleted to make room: old chats and drawings are the owner's to delete.

## Reading before she writes cards (READ-FIRST-1)

Flash cards, lessons, slides and documents about a subject are written from its Wikipedia article. When Wikipedia is not on this device and Web access is set to allow, the subject you named (for slides and documents only the subject, not your whole sentence) is sent to en.wikipedia.org, and the list of what left the device shows it. A topic about you ("my", "our", a mail address, a long number) is never sent.
