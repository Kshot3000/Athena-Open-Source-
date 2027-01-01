# Always ready

Windows only. Close Athena's window, and she can stay by the clock at the bottom right of the screen. The key for [Ask from anywhere](ANYWHERE.md), [dictation](DICTATE.md), reminders, [routines](ROUTINES.md) and [long jobs](LONG_JOBS.md) go on. One click on her icon opens the window again, with everything where it was.

- **She asks once.** The first time you close her after you have used something that needs her running, she asks: *Stay ready* or *Close Athena*. She names what it is about. Someone who only uses her window is never asked, and closing closes her.
- **Say it:** "stay ready when I close you", "don't run in the background", "start when my computer starts", "do you start with Windows?"
- **Or set it:** **Always ready** in **Settings**. *Stay ready when the window closes*, and *Start with Windows*.
- A right-click on her icon has **Open Athena**, **Ask something** and **Quit Athena**. Quit closes her completely.

## By the clock

- What you would see or hear ends with the window: her voice, a talk, music, the camera, the pictures she draws.
- **Her brain rests after ten minutes** with nothing to do, and your graphics card has its memory back. Pressing the key wakes her while you type; the question goes out by itself a few seconds later. A routine that is due wakes her too.
- If you let her listen for her name, the microphone goes on listening. The window, the question and the icon each say so.
- While she takes meeting notes or translates, closing only minimizes her.
- An update that is ready goes in when you close the window and nothing would be lost, and she comes back by the clock.

## Start with Windows

She starts straight to the clock, opens no window and doesn't load her brain until you need her. Windows has its own list of startup apps (**Settings, Apps, Startup**). If she is switched off there, she says so and opens that list; she never switches herself on in it.

## One Athena

Starting her again while she runs opens the window that is there. Two of her would write into the same chats.

## How it is made

- `src-tauri/src/stay.rs` has the icon, the X, the start with Windows and the one Athena at a time. The page gets 1.5 seconds to say what closing means. If it does not answer, she stays when you have said yes, and closes when you have not.
- `ui/stay.mjs` has the sentences, the question, the window in Settings, and when her brain rests and wakes.
- A window out of sight draws no frame. Everything that works from there does without one.
- Browsers slow the clocks of a page nobody sees: measured in Chromium, a step every half second came once in 30 seconds. Her windows are opened with that switched off (`--disable-background-timer-throttling`), so dictation, routines and long jobs keep their pace, minimized as well.
- Kept in `stay.json` beside her other settings: whether she stays, whether she has asked, and the words on the icon in your language. Starting with Windows is one entry of your own account (`HKCU\...\CurrentVersion\Run`). Uninstalling her takes it away, and so does *Delete everything* under Privacy.
- In a child's profile the card is not there, and she isn't asked to stay.

## Checking it

- `node --test tests/stay.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/stay-browser.mjs` closes her window against a stand-in for Windows, asks through the bar, lets her rest, wakes her and lets a routine run while no frame is drawn
- `cargo test --lib -- stay`; on Windows it also takes the name of the one Athena and writes a real start entry
- [PC_TEST.md](PC_TEST.md), the row about *Always ready*

Not yet seen on a real PC.

## Its picture
The window and the question on closing show a screen with her orb by the clock: the scene `stay_clock` in
`release/abilities/scenes.py`, kept as `ui/assets/shelves/stay-clock.webp`. In a very low window it steps aside.
