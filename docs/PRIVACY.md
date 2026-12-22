# PRIVACY-1 — what she remembers, what went online, and the off switch

Open **Privacy** from the menu, the tool library or the Constellation, or
say it: "go offline", "go back online", "what went online?", "open my
privacy page". None of these needs a model.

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
- Windows, its WebView, Android and other programs make their own
  connections. Athena cannot see or stop those.
- Hugging Face and GitHub hand a download over from their own delivery
  servers. The list shows the address Athena asked for.
- The list shows requests that were about to leave, answered or not.

## What she remembers

Each kind of thing the app stores has a line with its count, its own screen
and a delete button that asks twice. **Delete everything** also clears the
list, the note of the last tidied folder and kept map data, then reloads the
window. Settings, downloads and files you saved yourself stay.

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
