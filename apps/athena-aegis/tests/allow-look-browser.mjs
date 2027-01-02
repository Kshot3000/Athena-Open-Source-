// ALLOW-LOOK-1 browser proof: what she asks leave for is drawn (a search field, a page in its window, a place, a sheet
// of paper), every word of it stands there, nothing sticks out, and the buttons do what they say; PC, phone, German, high contrast.
// Usage: [ONLY=pc] NODE_PATH=$(npm root -g) node tests/allow-look-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const call = (name, args) => ({ content: "", tool_call: { id: "c1", name, arguments: JSON.stringify(args) } });
const NOTE = "# Packing list for Denver\n\n- Warm jacket\n- Hiking boots\n- Phone charger\n- Tickets (printed)\n\nFlight leaves Friday at 7:40 am.";
const ASKS = [
  ["file", call("write_file", { path: "Notes/packing-list.md", content: NOTE }), "I keep forgetting things when I pack, can you help", [NOTE]],
  ["search", call("web_fetch", { url: "https://html.duckduckgo.com/html/?q=quiet+hiking+trails+near+boulder" }), "Which quiet trails near Boulder would suit an old dog", ["\"quiet hiking trails near boulder\"", "duckduckgo.com", "https://html.duckduckgo.com/html/?q=quiet+hiking+trails+near+boulder"]],
  ["page", call("web_fetch", { url: "https://www.nps.gov/romo/planyourvisit/conditions.htm" }), "Could you read the park's page for me", ["https://www.nps.gov/romo/planyourvisit/conditions.htm"]],
  ["weather", call("get_weather", { place: "Chicago, IL", latitude: 41.88, longitude: -87.63 }), "Should I bring the plants in", ["Chicago, IL (41.88, -87.63)", "api.weather.gov"]],
];
const ROUNDS = { pc: { viewport: { width: 1396, height: 889 } }, phone: PHONE, german: PHONE, contrast: { viewport: { width: 1396, height: 889 } } };
let next = null; const only = process.env.ONLY?.split(",");
const app = await launch(process.argv[2] ?? "/tmp/allow-look", { answer: () => { const now = next; next = null; return now ?? "All right."; }, native: command => { if (command === "shared_folders" || command === "writable_folders") return [{ name: "Notes", path: "Notes" }]; throw new Error("Not in this stand-in"); } });
for (const [round, device] of Object.entries(ROUNDS)) {
  if (only && !only.includes(round)) continue;
  const { page, errors, say, shot, context } = await app.open({ ...device, reducedMotion: "reduce" }, { storage: { "athena.sounds.v1": "off", "athena.tour": "done", "athena.tool.permissions.v1": JSON.stringify({ "web-fetch": "ask", weather: "ask", "file-write": "ask" }), ...(round === "german" && { "athena.language.v1": "de" }) } });
  if (round === "contrast") await page.evaluate(() => { document.documentElement.dataset.contrast = "more"; });
  // Files and searches by her own choice are for a PC; a phone is asked only about pages and weather.
  for (const [kind, answer, words, whole] of device.isMobile ? ASKS.slice(2) : ASKS) {
    next = answer; await say(words); const box = page.locator(`.oly-aegis:not([hidden]) .allow-look[data-kind=${kind}]`); await box.waitFor({ timeout: 9000 }); await page.waitForTimeout(450); await shot(`${round}-${kind}`);
    const seen = await box.evaluate(node => { const card = node.closest(".oly-aegis").getBoundingClientRect(); return { text: node.textContent, out: [...node.querySelectorAll("*")].filter(each => { const at = each.getBoundingClientRect(); return at.width && (at.left < card.left || at.right > card.right + .5); }).length, tiny: [...node.querySelectorAll("*")].filter(each => parseFloat(getComputedStyle(each).fontSize) < 12).length, high: card.top >= 0 && card.bottom <= innerHeight }; });
    for (const part of whole) assert.ok(seen.text.includes(part), `${round} ${kind}: ${part} in ${seen.text}`);
    assert.deepEqual([seen.out, seen.tiny, seen.high], [0, 0, true], `${round} ${kind}`);
    if (round === "german" && kind === "weather") assert.match(seen.text, /Nur dieser Ort geht an api\.weather\.gov/);
    await page.locator(".oly-aegis .oly-actions button").last().click(); await box.waitFor({ state: "detached" }); await page.waitForFunction(() => !document.querySelector("#cancel-chat")?.checkVisibility());
  }
  assert.deepEqual(errors, [], round); await context.close(); console.log(`${round}: ok`);
}
await app.close(); process.exit(0);
