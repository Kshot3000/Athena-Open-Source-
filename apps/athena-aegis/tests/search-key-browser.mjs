// SEARCH-KEY-1 browser proof: the field in Settings for a search key of the
// owner's own, a search made with it, and the search without it. The native
// side, the search service and the model are stand-ins, and the key is made up.
// Usage: NODE_PATH=$(npm root -g) node tests/search-key-browser.mjs [folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const GOOD = ["tvly", "made-up-for-this-proof-0000"].join("-"), WRONG = ["tvly", "another-made-up-one-1111"].join("-");
const HITS = [{ url: "https://games.example/best-2026", title: "The best board games of 2026", snippet: "Twelve games our testers kept playing." }, { url: "https://tables.example/list", title: "Games worth a look this year", snippet: "A list by players." }];
const CHECK = `<div class="anomaly-modal__title">Unfortunately, bots use DuckDuckGo too.</div>`;
const call = url => ({ content: "", tool_call: { id: "c1", name: "web_fetch", arguments: JSON.stringify({ url }) } });
let kept = false, used = 311, replies = [], limit = false;
const asked = { key: [], web: [] };
const app = await launch(process.argv[2] ?? "/tmp/search-key", { answer: () => replies.shift() ?? "Understood.", native: (command, args) => {
  if (command === "search_key_status") return { linked: kept, used: null, limit: null };
  if (command === "search_key_link") { if (args.key !== GOOD) throw "Tavily did not accept this key. Copy it again from your Tavily page."; kept = true; return { linked: true, used, limit: 1000 }; }
  if (command === "search_key_usage") return { linked: kept, used, limit: 1000 };
  if (command === "search_key_unlink") { kept = false; return null; }
  if (command === "search_with_key") { if (!kept) throw "NO_KEY"; asked.key.push(args.query); if (limit) throw "This key's searches for the month are used up."; used += 1; return HITS; }
  if (command === "tool_web_fetch") { asked.web.push(args.url); return { text: /duckduckgo/.test(args.url) ? CHECK : "{}", summary: "", target: args.url }; }
  if (command === "shared_folders" || command === "writable_folders") return [];
  throw new Error("not here");
} });
const allowed = { "athena.toolPermissions": JSON.stringify({ "web-fetch": "allow" }) };
try {
  for (const [name, device] of [["pc", { viewport: { width: 1396, height: 889 } }], ["phone", PHONE]]) {
    kept = false; used = 311; limit = false; asked.key.length = 0; asked.web.length = 0;
    const { page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce" }, { storage: allowed });
    const box = page.locator("#search-key-settings"), last = page.locator("#messages .message").last();
    const settings = async () => { await page.evaluate(() => document.querySelector("#nav-permissions").click()); await box.locator("h3").waitFor(); await box.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); };
    const answered = async text => { for (const end = Date.now() + 15_000;;) { if (Date.now() > end) { await shot(`${name}-stuck`); throw new Error(`no answer with "${text}"`); } if (await page.evaluate(text => !document.querySelector("#cancel-chat")?.checkVisibility() && [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(text), text)) return; await page.waitForTimeout(100); } };
    const steps = async () => { await last.locator(".agent-steps summary").click(); return last.locator(".agent-step").evaluateAll(all => all.map(step => [step.querySelector(".agent-step-state").textContent, step.querySelector(".agent-step-note")?.textContent])); };

    // 1. No key yet: the field, what it is for, and how to get a key.
    await settings();
    assert.equal(await box.locator("h3").innerText(), "Your own search key");
    assert.equal(await box.locator("ol li").count(), 3);
    assert.equal(await box.locator("input").getAttribute("type"), "password");
    assert.match(await box.innerText(), /The key stays on this device\. Her model and the chat never see it\./);
    await shot(`${name}-field`);
    // A key the service does not accept is not kept, and the field is emptied.
    await box.locator("input").fill(WRONG); await box.getByRole("button", { name: "Save key" }).click();
    await page.waitForFunction(() => document.querySelector("#search-key-settings .search-key-problem")?.textContent.includes("did not accept this key"));
    assert.equal(await box.locator("input").inputValue(), ""); assert.equal(kept, false);

    // 2. A good key: she says where her searches go now, and how many the key has used.
    await box.locator("input").fill(GOOD); await box.locator("input").press("Enter");
    await page.waitForFunction(() => document.querySelector("#search-key-settings")?.textContent.includes("Her searches go to Tavily with your key."));
    assert.equal(await box.locator(".search-key-count").innerText(), "311 of 1000 searches used this month.");
    assert.equal(await box.locator("input").count(), 0);
    await shot(`${name}-linked`);
    assert.ok(!(await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage) + document.documentElement.innerHTML)).includes(GOOD), "the key is nowhere in the page or its storage");
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `${name}: ${wide}px too wide`);
    assert.ok(await box.evaluate(node => [...node.querySelectorAll("*")].every(each => !each.checkVisibility() || parseFloat(getComputedStyle(each).fontSize) >= 12)), "nothing under 12px");

    // 3. A search goes to the key's service. The other one is not asked at all.
    await page.evaluate(() => document.querySelector('.oly-tab[data-group="chat"]').click());
    replies = [call("https://html.duckduckgo.com/html/?q=best+board+games+2026"), "The first result is from games.example: twelve games its testers kept playing."];
    await say("what are the best board games of 2026"); await answered("games.example");
    // On a phone Athena searches such a question herself. Her model still reaches for a search there, and is asked once more with none to call (LAST-WORD-1).
    const games = name === "phone" ? "what are the best board games of 2026" : "best board games 2026";
    assert.deepEqual(asked, { key: [games], web: [] });
    assert.equal(await last.locator(".web-source").count(), 1); assert.match(await last.locator(".web-source").first().innerText(), /^games\.example\nThe best board games of 2026/);
    assert.deepEqual(await steps(), [["Done", "Searched the web with your own key"]]);
    await shot(`${name}-searched`);

    // 4. The month is used up: she searches as before, and Settings says why.
    limit = true;
    replies = [call("https://html.duckduckgo.com/html/?q=tallest+lighthouse"), "The web search service turned me away just now, so I could not look this up. It may work again in half an hour."];
    await say("what is the tallest lighthouse"); await answered("turned me away");
    assert.deepEqual(asked.key, [games, "tallest lighthouse"]); assert.equal(asked.web.filter(url => /duckduckgo/.test(url)).length, 1);
    assert.deepEqual((await steps()).at(-1), ["Failed", "The web search service turned this search away. It can be asked again in half an hour."]);
    await settings();
    assert.equal(await box.locator(".search-key-problem").innerText(), "This key's searches for the month are used up. Until it works again she searches as before.");
    await shot(`${name}-used-up`);

    // 5. Still there after a restart, and gone in one press.
    await page.reload(); await page.waitForTimeout(1200); await settings();
    assert.match(await box.innerText(), /Her searches go to Tavily with your key\./);
    await box.getByRole("button", { name: "Remove key" }).click(); await box.locator("input").waitFor();
    assert.equal(kept, false);
    assert.deepEqual(errors, []); await context.close();
  }
  console.log("An own search key is kept out of the page, her searches go to its service, and without it she searches as before.");
} finally { await app.close(); }
