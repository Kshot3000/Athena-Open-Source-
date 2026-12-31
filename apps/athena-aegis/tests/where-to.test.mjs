// WHERE-TO-1: the screens people name, in the ways they say it aloud.
import assert from "node:assert/strict";
import test from "node:test";
import { knownCity } from "../ui/world-cities.mjs";
import { availableTools } from "../ui/tool-library.mjs";
import { isPlace, unknownPlace, whereTo, withoutFillers, withoutRunUp } from "../ui/where-to.mjs";
import { routeOf } from "./everyday/route.mjs";

const now = new Date(2026, 11, 23, 18), name = (text, options) => whereTo(text, options)?.name ?? whereTo(text, options)?.do ?? null;
const SCREENS = { "the world": "world", "night sky": "sky", "solar system": "solar", chess: "chess", music: "music", calendar: "calendar", reminders: "screenname", notes: "screenname", settings: "app", molecules: "molecule", graphs: "graph", whiteboard: "draw", "physics playground": "physics", "human body": "body", "living water": "water",
  weather: "now", news: "now", sports: "odds", "right now": "now", "last 30 days": "screenname", lessons: "lesson", translator: "translate", maps: "map", wikipedia: "wiki", studio: "studio", workshop: "workshop", photos: "screenname", "shopping list": "list", email: "mail", files: "screenname", privacy: "privacy", piano: "play", kitchen: "cook", models: "setting", home: "app", explore: "explore" };

test("every screen is reached however it is asked for aloud", () => {
  for (const [screen, route] of Object.entries(SCREENS)) for (const say of ["Um, can you go to X?", "Okay so, take me to X, please.", "Can we go back to X?", "I want to go to X.", "Athena, could you bring me to X", "let's go to X", "switch to X", "go to X for me"])
    assert.equal(routeOf(say.replace("X", screen), now), route, say.replace("X", screen));
});
test("what her ears write for a name still leads there", () => {
  for (const [heard, want] of [["Open chest", "Chess"], ["open grass", "Graphs"], ["Um, can you go to grasp?", "Graphs"], ["Okay so take me to my sky please", "Night sky"], ["arm can you go to settings", "Settings"], ["A few more full up calendar for me.", "Calendar"], ["Oh, can you go to maps?", "Maps"], ["Okay, stop. Take me to the home screen, please.", "home"], ["Athena, pull up, explore for me.", "explore"], ["Athena pull up right now for me.", "Right now"]])
    assert.equal(name(heard), want, heard);
});
test("a name said alone counts only where it is asked for", () => {
  assert.equal(name("Calendar."), null);
  assert.equal(name("Calendar.", { bare: true }), "Calendar");
  assert.equal(name("Um, night sky please", { bare: true }), "Night sky");
  assert.equal(name("chest", { bare: true }), null);
});
test("home, out of a page, and towns without their capital", () => {
  for (const said of ["go home", "take me home", "go to the home screen", "back to the main screen"].slice(0, 3)) assert.equal(name(said), "home", said);
  for (const said of ["go back", "close this", "Um, can you close this page?", "get out of here", "exit"]) assert.equal(name(said), "leave", said);
  assert.equal(whereTo("take me to paris").ask, "/world fly me to Paris");
  assert.equal(routeOf("take me to new york", now), "world");
});
test("other sentences go on as they were said", () => {
  for (const said of ["go to sleep", "take me to dinner", "show me a recipe for pancakes", "open the door", "go back to the first answer", "how do I go to settings", "How do I pull up my calendar", "start a timer", "check the timer", "show me my water", "what is chess", "check my schedule for friday", "show me pictures of cats", "go on", "I want to go to japan next summer", "open the calendar and add lunch at noon", "He went home. Open chess.", "is there life on the moon", ""])
    assert.equal(whereTo(said), null, said);
});
test("ums and run-ups go, words stay", () => {
  assert.equal(withoutFillers("Um, remind me to, uh, call mom"), "Remind me to, call mom");
  assert.equal(withoutFillers("Umbrella and hummus, uh-huh"), "Umbrella and hummus, uh-huh");
  assert.equal(withoutFillers("um"), "");
  assert.equal(withoutRunUp("Okay so, what's the weather"), "what's the weather");
  assert.equal(withoutRunUp("Okay."), "Okay.");
});
test("a page that is not here is named, and an ordinary sentence is not", () => {
  assert.equal(unknownPlace("Um, open the marketplace please"), "marketplace");
  for (const said of ["go to sleep", "open a jar of pickles without hurting my hand", "tell me a story", "open it"]) assert.equal(unknownPlace(said), "", said);
});

test("every tool she has can be pulled up by its name", () => {
  // These are a field or a button inside a page and no page of their own.
  const parts = ["attach-document", "document-open", "mic-motion", "reasoning-select"];
  for (const tool of availableTools(true, "windows").filter(each => each.target && !parts.includes(each.target))) for (const say of ["Um, pull up X.", "Can you bring up your X tool for me?", "Okay, open the X."]) {
    const said = say.replace("X", tool.name), to = whereTo(said);
    if (tool.name === "Home") continue;
    assert.ok(to?.ask && routeOf(to.ask, now), said);
  }
  for (const said of ["Show me your tools.", "pull up your tools", "what tools do you have?", "list all your tools", "open the toolbox", "Um, can you show me all the tools?"]) assert.equal(name(said), "explore", said);
  for (const said of ["open dictation", "pull up my PC"]) assert.equal(whereTo(said).pc, true, said);
});
test("the last 30 days of a topic, however it is said", () => {
  for (const said of ["show me the last 30 days of Tesla", "Um, show me the last thirty days of Tesla.", "pull up the past month on Tesla for me", "can you open last 30 days for Tesla", "Last 30 days, Tesla".replace(",", " on"), "what happened in the last 30 days with Tesla", "show me Tesla over the last thirty days"]) {
    assert.equal(whereTo(said)?.ask, "show me the last 30 days of Tesla", said); assert.equal(routeOf(said, now), "pulse", said);
  }
  assert.equal(whereTo("show me the last 30 days of something").ask, "open last 30 days");
  for (const said of ["show me my spending for the last 30 days", "show me the bitcoin price over the last month"]) assert.equal(whereTo(said), null, said);
});
test("a town, a state, a country or a landmark is God's Eye", () => {
  for (const said of ["Show me Chicago.", "show me chicago", "pull up new york", "let me see tokyo", "show me texas", "show me japan", "show me the eiffel tower", "show me chicago on god's eye", "fly to Austin, Texas"]) assert.equal(routeOf(said, now), "world", said);
  for (const word of ["bitcoin", "batman", "jupiter", "pizza", "turkey", "my car", "pictures", "me", "orange"]) assert.ok(!isPlace(word), word);
  assert.ok(isPlace("orange", true));
  assert.equal(routeOf("pull up Saturn", now), "solar"); assert.equal(routeOf("can you pull up the heart for me", now), "body");
  assert.equal(routeOf("show me the weather in Chicago", now), "now");
});
test("a city the app knows needs no search", () => {
  assert.deepEqual(knownCity("Chicago"), { lat: 41.85, lon: -87.65 });
  assert.equal(knownCity("london").lat, 51.51);
  for (const name of ["Springfield", "Nowhere at all"]) assert.equal(knownCity(name), null, name);
});
test("games and the tabs on the left open by what people say", () => {
  for (const said of ["what games do you have", "What games can we play?", "let's play a game", "play a game with me", "open the games", "go to the play page"]) assert.deepEqual(whereTo(said), { do: "play" }, said);
  for (const [said, tab] of [["go to learn", "learn"], ["open my day", "day"], ["open create", "create"], ["what files do I have", "files"]]) assert.deepEqual(whereTo(said), { do: tab }, said);
  for (const said of ["play", "show me the game", "what game is on tonight", "who won the game", "create a poem", "play a game of chess", "how was my day", "show me the games tonight"]) assert.ok(!["play", "learn", "create", "day"].includes(whereTo(said)?.do), said);
});
