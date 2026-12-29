# 3D scenes in Blender (BLENDER-1)

"Make a 3D model of a red mug", "use Blender to build a snowman at night",
"make a 3D animation of a spinning coin", or **3D scene** in the Studio. Athena
plans the scene and the real Blender builds it: a finished picture or a film of
four seconds, the Blender file itself, and a 3D model (GLB) for other programs.

Windows only, and not in a child's profile. It uses the Blender the owner has
installed (4.2 or newer), or else one optional download, **Building in 3D with
Blender** under Downloads: 425 MB, and about 1 GB more once unpacked.

## How it works

1. `parseSceneRequest` in `ui/scene-source.mjs` recognises the request.
2. For simple wishes ("a red mug", "KIM in gold letters") the list is known at
   once. For the rest her model writes a list, one thing on each line:
   `name | thing or shape | size | where | color | finish | move`. The owner sees
   that list, can change any line, or can say what to change.
3. `readScene` turns the list into numbers, with ready-made things from
   `ui/scene-things.mjs` and simple shapes for everything else.
4. `make_scene` in `src-tauri/src/blender.rs` checks every number, then starts
   Blender without a window and gives it one fixed script,
   `src-tauri/blender/scene.py`, and that list.
5. The scenes lie in `made-scenes` in the data folder until they are removed.

## Rules

- Her model never writes code for Blender. The list is data; a shape, number or
  word that is not known is refused before Blender starts.
- Blender is started with its factory settings, without its own scripts in
  files, and offline (`--factory-startup --disable-autoexec --offline-mode`).
- **Open in Blender** opens a copy, so nobody's work is overwritten.
- She refuses what she refuses for pictures.
- Blender is under the GPL. It stays a program of its own: never in this
  repository, never in the installer, no code linked to it.

## What she can not do

She builds from simple shapes. People, detailed animals and likenesses are
beyond her, and the page says so. A small model plans simple scenes best: a few
things, and where they stand.

## What was checked

- `node --test tests/scene-source.test.mjs`: requests, lists and the numbers.
- `cargo test --lib blender`. With `ATHENA_BLENDER=<a Python that has bpy>` it
  builds, films and stops for real. `ATHENA_BLENDER_PACK=<folder with the
  download>` unpacks the real archive.
- `node tests/scene-browser.mjs`: the page, with a stand-in or the real Blender.

2026-12-28, on Linux: Blender 5.3.1 and 4.2.23 built a scene, a film and the
files, and the official Windows archive was unpacked by the app's own code. Its
`blender.exe` started under Wine with the app's options and saved the scene, then
stopped at a function that Wine lacks. **Not yet seen on a real PC**: row 4.322
of [PC_TEST.md](PC_TEST.md).
