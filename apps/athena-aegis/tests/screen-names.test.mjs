// "Open the Studio": a screen asked for by its name.
import assert from "node:assert/strict";
import test from "node:test";
import { parseScreenName } from "../ui/screen-names.mjs";
import { availableTools } from "../ui/tool-library.mjs";

const tools = availableTools(true, "windows"), at = text => parseScreenName(text, tools)?.target ?? null;
test("a screen opens by its name or by what it is for", () => {
  for (const [text, target] of [["Open the Studio", "nav-studio"], ["Athena, can you open voice settings?", "nav-voice"], ["go to the backup page", "nav-backup"], ["show me your PC", "nav-pc"], ["is there an update?", "nav-updates"], ["update yourself", "nav-updates"],
    ["Change your voice", "nav-voice"], ["talk slower please", "nav-voice"], ["use a bigger brain", "nav-model"], ["connect to Notion", "nav-links"], ["add an add-on", "nav-addons"], ["switch to my daughter's profile", "nav-profiles"], ["show my reminders", "nav-reminders"]]) assert.equal(at(text), target, text);
});
test("other sentences go on, and so does a screen that is not here", () => {
  for (const text of ["open the window", "what is a studio", "open", "show me a picture of a home", "connect to the wifi", "is there an update on the war", "change your mind", "write a voice memo", "open mic motion", "talk about slower cars", "switch to English"]) assert.equal(at(text), null, text);
  assert.equal(parseScreenName("open the studio", []), null);
});
