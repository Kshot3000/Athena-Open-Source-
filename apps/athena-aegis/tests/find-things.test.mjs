// FIND-1: one search for chats, abilities, settings and things to simply ask.
import test from "node:test";
import assert from "node:assert/strict";
import { SAYINGS, dayWords, findThings, isQuestion, oneSlip } from "../ui/find-things.mjs";
import { olympusEntities } from "../ui/olympus-entities.mjs";
import { availableTools } from "../ui/tool-library.mjs";
import { routeOf } from "./everyday/route.mjs";

const said = (id, title, ...messages) => ({ id, title, messages: messages.map((content, at) => ({ role: at % 2 ? "assistant" : "user", content, ts: "2026-12-20T10:00:00Z" })) });
const tools = availableTools(true, "windows");
const settings = [["drawer-sounds", "Sounds", "Soft sounds when something happens"], ["drawer-motion", "Motion", "Everything on the screen moves"], ["nav-access", "Accessibility", "Bigger text, captions and contrast"], ["voice-pace", "Speaking speed", "How fast she speaks"], ["nav-language", "Language", "Menus and answers in your language"], ["nav-voice", "Voice", "She reads her answers aloud"]]
  .map(([id, name, description]) => ({ id, name, description, icon: "" }));
const everything = threads => olympusEntities({ threads, settings, sayings: SAYINGS, apps: tools.filter(tool => tool.target && !settings.some(({ id }) => id === tool.target)), tools: tools.filter(tool => tool.runner),
  notes: [{ text: "Prefers tea" }] }).entities;
const names = (query, threads = [], options) => findThings(everything(threads), query, options).map(({ entity }) => entity.name);

test("everyday words lead to the right thing first", () => {
  for (const [query, first] of [["timer", "Timer"], ["weather", "Right now"], ["piano", "Instruments"], ["shopping list", "Lists"], ["print", "Print this chat"], ["louder", "Voice"], ["bigger text", "Accessibility"],
    ["how do i make my text bigger", "Accessibility"], ["turn off animations", "Motion"], ["where do i change the language", "Language"], ["talk slower", "Speaking speed"], ["screenshot", "Screenshot"], ["wifi password", "Wi-Fi password"],
    ["burn", "First aid"], ["tip", "Split a bill"], ["chess", "Chess"], ["recipe", "Cook with me"], ["mute", "Sounds"], ["tea", "Prefers tea"]])
    assert.equal(names(query)[0], first, query);
});

test("a word with one everyday meaning leads there, whatever else has it in its name", () => {
  for (const [query, first] of [["word", "Writer"], ["excel", "Spreadsheets"], ["book", "Library"], ["draw", "Whiteboard"], ["news", "Right now"], ["photo", "Photos"], ["voice", "Voice"], ["change voice", "Voice"], ["games", "Chess"], ["storage", "Free up space"],
    ["notes", "Something to remember"], ["phone", "Send files"], ["translate", "Translator"], ["convert pdf", "PDF pages"], ["notifications", "Reminders"]]) assert.equal(names(query)[0], first, query);
  // A thing's own name still wins, also when it holds such a word.
  for (const name of ["Guess the word", "Meeting notes", "Photo collage", "Voice recorder", "Sheet music"]) assert.equal(names(name.toLowerCase())[0], name);
});

test("what a newcomer types when lost leads to an answer of the app", () => {
  for (const [query, first] of [["help", "What Athena can do"], ["tutorial", "Show me around"], ["feedback", "Report a problem"], ["bug", "Report a problem"], ["delete history", "Delete all my chats"], ["settings", "Settings"], ["trash", "Recycle bin"],
    ["zip", "Zip files"], ["brightness", "Screen brightness"], ["clipboard", "Copy and paste"], ["bluetooth", "Bluetooth"]]) assert.equal(names(query)[0], first, query);
});

test("everyday words that found nothing, or the wrong thing, lead to what she has", () => {
  for (const [query, first] of [["mind map", "Whiteboard"], ["timeline", "Whiteboard"], ["gps", "Maps"], ["rhyme", "Dictionary"], ["agenda", "Calendar"], ["rain sounds", "Music"], ["white noise", "Music"], ["hurricane", "World"], ["party invitation", "Greeting cards"],
    ["cover letter", "Writer"], ["resize photo", "Photos"], ["photo editor", "Photos"], ["pill reminder", "Reminders"], ["mic not working", "Microphone does not work"], ["microphone", "Microphone does not work"], ["no sound", "No sound"], ["lag", "System readiness"],
    ["doctor", "Feeling sick"], ["gift ideas", "Gift ideas"], ["paycheck", "Salary and hourly pay"], ["moon phase", "Moon and eclipses"], ["joke", "A joke"], ["tire", "Around the house"], ["car", "Around the house"]]) assert.equal(names(query)[0], first, query);
});

test("when no thing has all the words, those with one of them are shown, never a chat (FIND-PART-1)", () => {
  assert.ok(names("translate photo").slice(0, 3).includes("Photos"));
  const thread = said("a", "Photo of the garden", "x", "y");
  assert.ok(!findThings(everything([thread]), "translate photo").some(({ entity }) => entity.type === "session"), "a chat with half of it is not what was looked for");
  assert.deepEqual(names("qwzx photo vbnk plmf wsxq rfvt yhnu"), [], "one word out of many is chance");
  assert.ok(!names("tic tac toe").includes("Law"), "the beginning of a word is not enough");
});

test("a word typed with one slip is found when nothing else is, and nonsense finds nothing", () => {
  assert.equal(names("chesss")[0], "Chess"); assert.equal(names("claendar")[0], "Calendar"); assert.equal(names("wether")[0], "Right now");
  assert.deepEqual(names("zzzz"), []);
  assert.ok(oneSlip("word", "wrod") && oneSlip("word", "words") && oneSlip("word", "work") && !oneSlip("word", "wards"));
});

test("chats are found by every word in them, and the place is shown", () => {
  const threads = [said("a", "Dinner for six", "what do i cook", "Roast a **chicken** with lemon and thyme for ninety minutes, then let it rest."), said("b", "Chicken coop", "how big", "Four square feet each."), said("c", "Café in Zürich", "where", "Near the lake.")];
  const [name, inside] = findThings(everything(threads).filter(({ type }) => type === "session"), "chicken");
  assert.deepEqual([name.entity.name, name.said], ["Chicken coop", null], "a name comes before what was said");
  assert.equal(inside.entity.name, "Dinner for six");
  assert.deepEqual([inside.said.at, inside.said.before + inside.said.hit + inside.said.after], [1, "Roast a chicken with lemon and thyme for ninety minutes, then let it rest."], "without her marks for bold");
  const only = query => findThings(everything(threads), query).filter(({ entity }) => entity.type === "session").map(({ entity }) => entity.name);
  assert.deepEqual(only("cafe zurich"), ["Café in Zürich"], "accents may be left out");
  assert.deepEqual(only("dinner thyme"), ["Dinner for six"], "part in the name, part in what was said");
  assert.deepEqual(only("hicken"), ["Chicken coop"], "the middle of a word counts in a name only");
});

test("a long answer is shown from just before the words, and a changed one is read again", () => {
  const thread = said("a", "Notes", "tell me", `${"word ".repeat(200)}needle ${"after ".repeat(50)}`), look = query => findThings(everything([thread]), query).find(({ entity }) => entity.type === "session")?.said;
  const place = look("needle");
  assert.match(place.before, /^…(?:word ){3,7}$/); assert.equal(place.hit, "needle"); assert.ok(place.after.length <= 90);
  thread.messages[1].content = "Something else.";
  assert.equal(look("needle"), undefined);
});

test("names in the owner's language are found as well as the English ones", () => {
  const inLanguage = text => ({ Calendar: "Kalender" })[text] ?? text;
  assert.equal(names("kalender", [], { inLanguage })[0], "Calendar"); assert.equal(names("calendar", [], { inLanguage })[0], "Calendar");
});

test("without a search the chats come first and the technical tools last", () => {
  const types = findThings(everything([said("a", "Trip", "x", "y")])).map(({ entity }) => entity.type);
  assert.equal(types[0], "session"); assert.equal(types.at(-1), "tool");
  assert.deepEqual(names("the"), names("the"), "small words alone do not break it");
});

test("everything that can simply be asked is really answered by the app", () => {
  for (const { name, ask } of SAYINGS) assert.ok(routeOf(ask), `${name}: ${ask}`);
  assert.equal(new Set(SAYINGS.map(({ name }) => name)).size, SAYINGS.length);
});

test("questions go to her first; a word or two is a search", () => {
  assert.ok(isQuestion("how do i make my text bigger") && isQuestion("wifi password?")); assert.ok(!isQuestion("shopping list") && !isQuestion("trip to rome"));
});

test("a chat says when it was last used", () => {
  const now = new Date(2026, 11, 23, 9), at = (...date) => dayWords(new Date(...date), now);
  assert.deepEqual([at(2026, 11, 23, 1), at(2026, 11, 22, 23), at(2026, 11, 20), at(2026, 11, 3), at(2025, 11, 3), dayWords(undefined, now)], ["Today", "Yesterday", "Sunday", "Dec 3", "Dec 3, 2025", ""]);
  assert.equal(dayWords(new Date(2026, 11, 22), now, "de"), "Gestern");
});

test("a card in Settings without a line or a sign does not stop the app", async () => {
  // An add-on put such a card there, and "Add it" then ended in an error: every change asks Find for its list.
  const app = await (await import("node:fs/promises")).readFile(new URL("../ui/app.js", import.meta.url), "utf8"), cards = app.slice(app.indexOf("const settingCards="), app.indexOf("const settingCards=") + 700);
  assert.match(cards, /querySelector\("\.ability-line"\)\?\./); assert.match(cards, /querySelector\("\.oly-glyph"\)\?\./); assert.match(cards, /filter\(card=>card\.name\)/);
});

test("two hundred kept chats need three writers of dates, not two hundred", () => {
  // Making one took as long as a hundred dates, and a new chat waited a third of a second for them on a phone (2026-12-31).
  const { DateTimeFormat, RelativeTimeFormat } = Intl, now = new Date("2026-12-31T12:00:00"); let made = 0;
  const counted = Kind => function (...args) { made++; return new Kind(...args); };
  Intl.DateTimeFormat = counted(DateTimeFormat); Intl.RelativeTimeFormat = counted(RelativeTimeFormat);
  try { for (let day = 0; day < 200; day++) dayWords(new Date(+now - day * 864e5 * 2), now, "en-GB"); } finally { Object.assign(Intl, { DateTimeFormat, RelativeTimeFormat }); }
  assert.ok(made > 0 && made <= 4, String(made));
  assert.deepEqual([0, 1, 3, 10, 400].map(day => dayWords(new Date(+now - day * 864e5), now, "en-US")), ["Today", "Yesterday", "Monday", "Dec 21", "Nov 26, 2025"]);
});
