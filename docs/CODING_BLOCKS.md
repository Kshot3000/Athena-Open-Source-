# Coding blocks

Children learn to code by snapping blocks together, like in Scratch. Open **Coding blocks** under **Learn**, or ask. On the PC and on the phone, with no internet and no account. A child's profile has it too.

- "Coding for kids", "Teach my kids to code", "My son wants to learn programming"
- "Let me draw with code" opens the drawing sheet

"Teach me to code" still goes to [Lessons](LESSONS.md), and "build me a game" to the Workshop.

## Puzzles

A light stands on a path and wants to reach the gate. Drag blocks under the green one, press **Go**, and it does what they say, while the block at work lights up. Fifteen puzzles, in this order: steps and turns, repeating, repeating until the gate, asking whether there is a path, and a maze. All are open from the start. Only so many blocks fit, which is why a loop is needed.

A wrong program is not lost. The light shows where it went wrong, and the text says how it ended. **Hint** says how to begin; pressed again, as **Show me how**, it puts one answer down, which **Undo** takes back.

## Draw

The light leaves a trail: lines, turns, colors, loops, and lines that grow. Five pictures to begin with, from a square to a snowflake, are there to be changed. The picture can be saved, except in a child's profile, which writes no files.

## With the keyboard

Tab goes to the blocks, the arrows walk through them, **T** goes to the shelf, Enter takes a block and puts it down, Delete throws it away. This is Blockly's own.

## What is kept

Solved puzzles and the blocks that were built, on this device only (`athena.coding.v1`). It is named on the Privacy page and goes with "forget everything". Blocks that lie loose beside the program are not kept.

## How it works

- `ui/coding-run.mjs`: a program as plain data, the walk along the path, the drawing, the puzzles, the store. A program is walked step by step and never becomes a script; a loop that never ends is stopped.
- `ui/coding-blocks.mjs`: the blocks for [Blockly](https://github.com/RaspberryPiFoundation/blockly) 13.5.1 (Apache-2.0), which is loaded when the page is opened. Its sounds, code generators and its maker's picture server are not used.
- `ui/coding-board.mjs`: the picture. `ui/coding-source.mjs`: the sentences. `ui/coding-view.mjs`, `ui/coding.css`: the page.

## Proofs

- `node --test tests/coding.test.mjs` solves every puzzle.
- `NODE_PATH=$(npm root -g) node tests/coding-browser.mjs <folder>` drags with the mouse and with a finger, and builds with the keyboard.
- Not yet tried: a real PC or phone, a real child, a screen reader. The translations were not read by native speakers.

## In the chat

"Is that ok for a 7 year old", "how do I start", "give me a hint", "it doesn't work", "next one", "can he draw something", "how many has he done" and "start over" follow on the open puzzle. She gives the puzzle's own hint, never the finished answer. `ui/lab-talk.mjs` reads them, `ui/lab-does.mjs` does them.
