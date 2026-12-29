# Creative programs (PROGRAMS-1)

"Get Krita", "install Audacity", "open a photo in GIMP", "what free programs are
there for drawing", or **Creative programs** in Create. Windows only.

| Program | For | License |
| --- | --- | --- |
| [Krita](https://krita.org/) | painting and drawing | GPL-3.0 |
| [GIMP](https://www.gimp.org/) | photos and pictures in layers | GPL-3.0 |
| [Inkscape](https://inkscape.org/) | logos and signs | GPL-2.0 |
| [Kdenlive](https://kdenlive.org/) | longer films with many tracks | GPL-3.0 |
| [Audacity](https://www.audacityteam.org/) | recording and mixing sound | GPL-3.0 |
| [OpenToonz](https://opentoonz.github.io/e/) | drawn animation | BSD-3-Clause |

These are programs people work in themselves. Athena gets them and opens them;
she does not work inside them. For cutting and joining she has
[Edit videos](VIDEO_EDITOR.md), for 3D [Blender](BLENDER.md).

## How it works

1. A sentence only opens the page at the right card. Nothing is installed until
   the owner presses **Get it**.
2. `src-tauri/src/programs.rs` starts winget, the package installer that comes
   with Windows, with one fixed package name from its own list. Winget downloads
   from the maker's address, compares the file with the hash in Microsoft's list
   and runs the maker's own installer. Windows may ask for permission.
3. **Stop** works while it downloads. A running installer is not cut off.
4. **Open a file** shows Windows' file window with the kinds that program opens,
   and hands over the one file chosen.
5. Without winget, or when it fails, **Its page** opens the maker's page.

## Rules

- The page sends an id. It never sends a path, an address to download, or a command.
- None of these programs is in this repository or in the installer, no code of
  Athena is linked to them, and she passes on no copies.
- Going offline in Privacy stops it, and what it contacted is listed there.
- Removing one is done in Windows, under Installed apps.
- A child's profile does not have it.

## Proof

`cargo test programs`, `node --test tests/programs.test.mjs`,
`node tests/programs-browser.mjs`. The package names were read in Microsoft's
winget list on 2026-12-28.

**Not proven:** a real install. The folders the programs land in, winget's
progress lines and its answers when somebody says no are written from
documentation. Row 4.325 of [PC_TEST.md](PC_TEST.md).
