import test from "node:test";
import assert from "node:assert/strict";
import { SOURCE_LIMITS, cleanSource, siteName, stepWords, webSources, withSources } from "../ui/web-sources.mjs";
import { documentFrom } from "../ui/answer-document.mjs";
import { decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";

const found = (url, title = "") => ({ url, title, kind: "found" }), read = (url, title = "") => ({ url, title, kind: "read" });
const sites = list => list.map(source => siteName(source.url));

test("pages she opened come first, then the results her answer names", () => {
  const given = [found("https://www.nps.gov/yell/hours.htm", "Hours"), found("https://travel.example/yellowstone", "Ten tips"), found("https://weather.example/w", "Weather"), read("https://www.nps.gov/yell/hours.htm", "Operating hours - Yellowstone")];
  assert.deepEqual(webSources(given, "It is open. A tip from travel.example: go early."), [{ url: "https://www.nps.gov/yell/hours.htm", title: "Hours", kind: "read" }, given[1]]);
});

test("with nothing opened and nothing named, the first results she read are shown", () => {
  const given = [1, 2, 3, 4, 5].map(n => found(`https://site${n}.example/`, `Site ${n}`));
  assert.deepEqual(sites(webSources(given, "Yes.")), ["site1.example", "site2.example", "site3.example", "site4.example"]);
  assert.deepEqual(webSources([], "Yes."), []); assert.deepEqual(webSources(undefined), []);
});

test("one page stands once, with or without www and the last slash", () => {
  assert.equal(webSources([read("https://www.a.example/x/"), read("https://a.example/x#top")]).length, 1);
  assert.equal(webSources([read("https://a.example/watch?v=1"), found("https://a.example/watch?v=2")], "a.example").length, 2);
});

test("the owner's words never stay in an address she made up", () => {
  assert.equal(webSources([read("https://a.example/find?q=my+knee+hurts#x")], "", "why does it hurt")[0].url, "https://a.example/find");
  // An address from the search, or from the owner, is a public one and needs its end to work.
  const watch = "https://video.example/watch?v=abc";
  assert.equal(webSources([found(watch, "A film"), read(watch)])[0].url, watch);
  assert.equal(webSources([read(watch)], "", `what is said in ${watch} ?`)[0].url, watch);
});

test("only plain https pages are kept, and names are cut on a whole character", () => {
  for (const url of ["http://a.example/", "javascript:alert(1)", "file:///c:/x", "https://me:secret@a.example/", "", null, 7, "https://a.example/" + "x".repeat(600)]) assert.equal(cleanSource({ url, title: "x" }), null, String(url));
  const kept = cleanSource({ url: "https://a.example/", title: `  two\n lines ${"🦉".repeat(200)}`, kind: "other" });
  assert.equal(kept.kind, "found"); assert.ok(kept.title.startsWith("two lines 🦉")); assert.ok(kept.title.length <= SOURCE_LIMITS.title && kept.title.isWellFormed());
});

test("a kept chat keeps the sources, and nothing else that stood beside them", () => {
  const answer = { role: "assistant", mode: "athena", content: "It is open.", ts: new Date(), web: [{ ...read("https://a.example/"), note: "x" }, { url: "javascript:1" }] };
  const threads = [{ id: "t", title: "Park", draft: "", messages: [{ role: "user", mode: "athena", content: "is it open", ts: new Date(), web: [read("https://b.example/")] }, answer] }];
  const back = decodeConversations(encodeConversations(threads).json), messages = (back.threads ?? back)[0].messages;
  assert.equal(messages[0].web, undefined); assert.deepEqual(messages[1].web, [read("https://a.example/")]);
});

test("the line over an answer names the steps, and says which did not work", () => {
  const step = (label, state = "done") => ({ label, state });
  assert.deepEqual(stepWords([step("Search the web")]), { shown: [{ label: "Search the web", state: "done", went: true }], more: 0 });
  const four = stepWords([step("Search the web"), step("Search the web"), step("Read the page a.example", "failed"), step("Weather for Chicago"), step("Read notes.txt")]);
  assert.deepEqual(four.shown.map(one => [one.label, one.went]), [["Search the web", true], ["Read the page a.example", false]]); assert.equal(four.more, 2);
  assert.equal(stepWords([step("a"), step("b"), step("c")]).shown.length, 3, "never 'and 1 more'");
});

test("a document made from an answer ends with its sources", () => {
  const text = withSources("The west entrance opens on **December 15**.\n\nBring chains.", [read("https://www.nps.gov/yell/hours_of.htm", "Hours * [Yellowstone] | `Park`"), found("https://a.example/")]);
  const made = documentFrom(text, "Yellowstone"), last = made.pieces.at(-1), words = JSON.stringify(last.blocks);
  assert.equal(made.pieces.length, 2); assert.equal(last.heading, "Sources"); assert.ok(words.includes("Hours Yellowstone Park: ")); assert.ok(words.includes("https://www.nps.gov/yell/hours_of.htm")); assert.ok(words.includes("a.example: "));
  assert.equal(withSources("Hi.", []), "Hi."); assert.equal(withSources("Hi.", undefined), "Hi.");
});
