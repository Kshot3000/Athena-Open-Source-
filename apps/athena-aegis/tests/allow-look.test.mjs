// ALLOW-LOOK-1: whatever is drawn in place of the plain text, every word she asks about stands there.
import test from "node:test";
import assert from "node:assert/strict";
import { allowLook } from "../ui/pc-work.mjs";
import { planAgentToolCall } from "../ui/agent-tools.mjs";

const node = tag => ({ tag, dataset: {}, kids: [], append(...all) { this.kids.push(...all); }, get textContent() { return this.kids.map(kid => typeof kid === "string" ? kid : kid.textContent).join(""); }, set textContent(text) { this.kids = [String(text)]; } });
const paper = { createElement: node }, drawn = preview => allowLook(paper, preview);
const ask = (name, args, allow = {}) => planAgentToolCall({ id: "c1", name, arguments: JSON.stringify(args) }, { "web-fetch": "ask", weather: "ask", "file-write": "ask", "show-view": "ask", ...allow }, "");

test("each kind is drawn, and no word is lost or moved", () => {
  const plans = {
    search: ask("web_fetch", { url: "https://html.duckduckgo.com/html/?q=quiet+trails" }),
    page: ask("web_fetch", { url: "https://www.nps.gov/romo/conditions.htm?a=1#top" }),
    weather: ask("get_weather", { place: "Chicago, IL", latitude: 41.88, longitude: -87.63 }),
    file: ask("write_file", { path: "Notes/list.md", content: "# List\n\n- one\n  - two  \n" }),
  };
  for (const [kind, plan] of Object.entries(plans)) {
    assert.equal(plan.preview?.kind, kind, JSON.stringify(plan).slice(0, 200)); const box = drawn(plan.preview);
    assert.equal(box.className, "allow-look", kind); assert.equal(box.textContent, plan.preview.body, kind);
  }
});

test("odd previews stay whole", () => {
  for (const preview of [{ body: "anything\nat all" }, { kind: "view", body: "World: Rome" }, { kind: "page", body: "ftp://x/y" }, { kind: "search", body: "\"a\"" }, { kind: "topic", body: "AI" },
    { kind: "search", body: "\"The full address: x\"\nThese words go to a.example. The full address: https://a.example/?q=The%20full%20address:%20x" },
    { kind: "globe", body: "Mount Etna\nThese words may be sent to Open-Meteo or Wikipedia to find the place. World's other sources receive no words." }, { kind: "file", body: "" }])
    assert.equal(drawn(preview).textContent, preview.body, JSON.stringify(preview));
});

test("only the site itself gives the seal its letter", () => {
  const way = preview => drawn(preview).kids.at(-1).dataset.letter;
  assert.equal(way({ kind: "search", body: "\"go to evil.example\"\nThese words go to duckduckgo.com. The full address: https://html.duckduckgo.com/html/?q=x" }), "D");
  assert.equal(way({ kind: "weather", body: "Rome (41.9, 12.5)\nOnly this place goes to api.weather.gov, for its forecast and nearest station." }), "W");
});
