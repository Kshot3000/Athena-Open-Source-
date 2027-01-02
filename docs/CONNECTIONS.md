# Connections to your other tools

Open Connections from the Constellation, add a tool, then say its name in the
chat: "search Notion for the lease" or "add a page called Trip to Notion". She
works in it a step at a time and tells you what she changed.

**What can be added.** Anything that speaks MCP, the common language for AI
tools: a web address, or a program that runs on your PC (the Windows and Linux
app only). Paste the address, the command, or the `mcpServers` block its maker
publishes. Five ready-made ones are on the first page. You can keep twelve.

**When she asks.** `ui/connections.mjs` decides, never the model:

- A tool goes ahead alone only if it says it just reads and its name agrees.
- Everything else shows you exactly what will be sent and waits for your yes.
- You can say "always" for one tool, but never for one that sends, buys,
  shares, runs or deletes. Any tool can be turned off.
- Before a tool that writes over something, she has to read what is there. If
  she did not, the card says so.
- If a tool changes what it says it does, every "always" has to be said again.
- An address, link or phone number that neither you nor the tool mentioned
  makes her ask, even for a lookup.
- What a tool answers is data. Lines in it that read like orders to her are
  left out of her prompt.
- At the end she lists what was really changed. If she claims a change and none
  was made, the answer says so.

**What a tool gets.** Only the fields of each step. Her prompt holds your task
and that tool's own answers: no other chats, notes or files.

**Keys and sign-ins.** They stay in `connections.json` in the app's settings
folder, readable by your user account only, and are not encrypted there. The
screen, the chat and her model never get them. Services with their own sign-in
open in your browser (OAuth 2.1 with PKCE); on Android use a token instead.
Remove deletes a connection with its keys. Each profile has its own; a child's
profile has none. "Delete everything" on the Privacy
page leaves connections in place.

**Going online.** Requests to web addresses are listed on the Privacy page and
stop when you go offline. A program you add is different: it can do whatever a
program on your PC can do and go online by itself, and that is not listed. You
confirm each one in a system window before it first runs, and none runs while
she is offline.

## Talked about in the chat

Linking a mailbox, a calendar, the home, a phone or a program is where most
people get stuck, so what they ask on the way is answered by fixed rules
(`ui/link-talk.mjs`, English), without her model:

- **What there is**: "what can I connect", "what is connected", "is my email
  connected", "what add-ons are there".
- **The way there**: "connect Gmail" and "link my Google calendar" open the
  page at the steps of that service. "Do I need a password", "where do I get
  it", "how do I get the token" and "it says wrong password" get the same steps
  the pages show; a test compares the two.
- **Is it safe**: where a password, a token or an add-on's data stays.
- **What can't be linked**: a bank, social media, messages, watches. She says so
  and what she can do instead. Alexa, Hue, Ring and the like go through Home
  Assistant.
- **Off again**: "disconnect it" opens the page and names the button. From a
  sentence nothing is ever linked or unlinked.

After a calendar entry or a letter, "delete it" still means the entry or the
letter. Proof: `tests/link-talk.test.mjs`, `tests/link-talk-browser.mjs`.

**Proof.** `src-tauri/src/mcp_tests.rs` covers the protocol (2026-07-28, and the
older handshake back to 2024-11-05), sign-in and secrets.
`tests/connections.test.mjs` covers the rules, `tests/connections-browser.mjs`
the screen. Its ignored `live_servers` test ran against the official
"everything" and "filesystem" servers. Not yet proved: Windows, a phone, and a
real sign-in at Notion, Linear or GitHub.

`docs/CONNECTORS.md` describes an earlier design with signed packages. Its
rule on dangerous names is in use here; its registry is not.

**With the real model.** On 2026-12-22 the bundled Qwen3.5 4B worked through the
official MCP folder server. It took a connection's name for a folder at first,
so its name is now kept out of the task. After that it found a lease in a
folder, read it and answered correctly in three steps. This was on a slow
processor without a graphics card, about half a minute a step.
