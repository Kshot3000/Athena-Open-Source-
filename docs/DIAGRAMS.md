# Diagrams from chat

Ask Athena to draw something and the answer is a picture: "draw a flowchart of
how a bill becomes law", "make a mind map about Rome", "show me a timeline of
space flight". Say "add a step for testing" straight after and she redraws it.

Drawing is done by [Mermaid](https://github.com/mermaid-js/mermaid) (MIT),
built into the app. It needs no network. Kinds: flowchart, mind map, sequence,
timeline, state, entity, class and pie.

## In the app

- A diagram draws itself in place of its text, in the chat. **Copy text** copies what the model wrote.
- **Open** shows it full screen: drag to move, wheel or pinch to zoom, tap a
  box to ask about it. A flowchart is turned to suit the screen.
- **Walk me through it** lights each step and reads it out. The words come
  from the diagram itself, not from the model. Without a voice she captions it.
  Mind maps, timelines and pies have no steps, so they have no walk-through.

**Save picture**, under a drawing and in its full view, keeps it as a PNG with the
colors it has on the screen. "Save it" right after a drawing or a pie does the same
(DIAGRAM-SAVE-1).

## How it works

1. `ui/diagram-source.mjs` recognises the request and adds a short layout
   guide to the model's copy of that message. The owner's message is unchanged.
2. The model answers with a `mermaid` code block. Only a finished block is
   drawn, so a reply still arriving shows its text.
3. Styling and settings lines are removed. If Mermaid refuses the text, one
   repair is tried: quoting labels, respelling arrows, a missing first line.
   Repair never adds a box, a line or a word.
4. `ui/diagram-view.mjs` loads Mermaid the first time it is needed, in strict
   mode, and rebuilds the result from plain shapes. Scripts, images, embedded
   HTML and links are dropped.
5. If it still cannot be read, the text stays with the reason and an
   **Ask Athena to fix it** button.

## Limits

- What is in a diagram comes from the model and can be wrong, like any answer.
- Small models write short diagrams best, so she is asked for 12 items or fewer.

To rebuild the library see `apps/athena-aegis/scripts/mermaid.entry.mjs`.
