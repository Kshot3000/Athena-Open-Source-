# Skills: how Athena should work

Open **Skills** from Settings, the "+" beside the Ask bar or Find, or say it:
"use the decision helper skill", "stop using the skill".

- Press a skill and it is on for this chat. It stands beside the Ask bar with
  its name and a × to put it away. In the window it is marked in gold, and a
  second press turns it off. Another chat is not touched.
- The arrow opens a skill and shows what it says to her. **Change it** makes it
  a form; save it as your own, or write one yourself, or take one from a Markdown file (up to 64 KB, 6,000
  characters of instructions, 30 saved ones). They stay on this device.
  One that is removed can be put back until the window shows something else.
- The text of a skill goes to her model with every question of that chat, ahead
  of your own words. Your message in the chat stays as you wrote it, and the name
  of the skill stands over her answer.
- Names up to 0.1.3, such as "Decision brief", still work when asked for
  (`formerly` in the list).
- Aegis reads a skill before it is used. One that tries to change how Athena
  stays safe is not taken.
- Reminders, lists, weather and the other things the app answers by itself work
  as always while a skill is on.

Files: `ui/skill-library.mjs` (the eight that come with her, reading, asking in
words), `ui/skill-dialog.js` (the window), `takeSkill` and `renderSkill` in
`ui/app.js`. Tests: `tests/skill-library.test.mjs`,
`tests/skill-import-race.test.mjs`, `tests/document-browser.mjs`,
`tests/skills-look-browser.mjs`.
