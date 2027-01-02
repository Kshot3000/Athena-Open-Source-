// WEB-SOURCES-1 browser proof: an answer from the web shows the pages it came
// from. A press shows the whole address first; the line over the answer says
// what she did. The web and the model are stand-ins.
// Usage: NODE_PATH=$(npm root -g) node tests/web-sources-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const hit = (url, title, words) => `<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent(url)}">${title}</a><a class="result__snippet">${words}</a></div>`;
const LONG = "Operating Hours &amp; Seasons - Yellowstone National Park and everything else there is to know before you go";
const results = `<html><body>${hit("https://www.nps.gov/yell/planyourvisit/hours.htm", LONG, "Most park roads close in early November.")}${hit("https://travel.example.org/yellowstone?season=winter", "<b>Winter</b> trips <img src=x onerror=window.bad=1>", "Snow coaches run from mid December.")}${hit("https://forum.example.net/t/99", "Is it open?", "I was there last week.")}</body></html>`;
const page1 = `<html><head><title>${LONG}</title></head><body><p>The west entrance is open to snow coaches from December 15.</p></body></html>`;
const call = (name, args) => ({ content: "", tool_call: { id: "c1", name, arguments: JSON.stringify(args) } });
let replies = [], web = () => ({ text: results });
const app = await launch(process.argv[2] ?? "/tmp/web-sources", { answer: () => replies.shift() ?? "Understood.", native: (command, args) => { if (command === "tool_web_fetch") return web(args.url); if (command === "shared_folders" || command === "writable_folders") return []; if (command === "open_web_page") return null; throw new Error("not here"); } });
const allowed = { "athena.toolPermissions": JSON.stringify({ "web-fetch": "allow" }) };
try {
  for (const [name, device] of [["pc", { viewport: { width: 1396, height: 889 } }], ["large", { viewport: { width: 2560, height: 1369 } }], ["phone", PHONE]]) {
    const { page, errors, shot, say, context } = await app.open({ ...device, reducedMotion: "reduce" }, { storage: allowed });
    const answered = async text => { for (const end = Date.now() + 15_000;;) { if (Date.now() > end) { await shot("stuck"); throw new Error(`no answer with "${text}"`); } const allow = page.locator(".oly-aegis button, #oly-ask button").filter({ hasText: "Allow once" }); if (await allow.count() && await allow.first().isVisible()) await allow.first().click(); if (await page.evaluate(text => !document.querySelector(".message-pending") && [...document.querySelectorAll("#messages .message-content")].at(-1)?.textContent.includes(text), text)) return; await page.waitForTimeout(80); } };
    const last = page.locator("#messages .message").last(), sources = last.locator(".web-source");

    // One search, no page opened, one result named.
    replies = [call("web_fetch", { url: "https://html.duckduckgo.com/html/?q=yellowstone+winter+hours" }), "Snow coaches run from mid December, says travel.example.org."];
    await say("yellowstone winter hours"); await answered("mid December");
    assert.deepEqual(await sources.allInnerTexts(), ["travel.example.org\nWinter trips"], "the result she named, its name as plain text");
    assert.equal(await last.locator(".web-sources-head").innerText(), "From these search results"); assert.equal(await page.evaluate(() => window.bad), undefined);
    assert.equal(await last.locator(".agent-steps summary").innerText().then(text => text.replace(/\s+/g, " ")), "▸ Search the web".slice(2));

    // A search, then the page itself.
    web = url => ({ text: /duckduckgo/.test(url) ? results : page1 });
    replies = [call("web_fetch", { url: "https://html.duckduckgo.com/html/?q=yellowstone+west+entrance" }), call("web_fetch", { url: "https://www.nps.gov/yell/planyourvisit/hours.htm" }), "The west entrance is open to snow coaches from **December 15**."];
    // On a phone her small brain gets one look-up, which Athena makes herself, so there the page is asked for by its address.
    if (name === "phone") { replies.shift(); await say("read https://www.nps.gov/yell/planyourvisit/hours.htm"); } else await say("yellowstone west entrance");
    await answered("December 15");
    assert.equal(await sources.count(), 1); assert.match(await sources.first().innerText(), /^nps\.gov\nOperating Hours & Seasons/); assert.equal(await last.locator(".web-sources-head").innerText(), "She read this on the web");
    await shot(`${name}-read`);
    assert.deepEqual(await sources.first().evaluate(node => [node.dataset.letter, ["blue", "gold", "dark"].includes(node.dataset.seal)]), ["N", true], "SOURCE-SEAL-1: its seal has the first letter of the site");
    assert.ok(await sources.first().evaluate(node => node.scrollWidth <= node.clientWidth + 1 && node.getBoundingClientRect().height < 90), "a long name stays on its line");

    // A press shows the whole address and opens nothing by itself.
    await sources.first().click(); await page.waitForSelector("#open-page[open]");
    assert.equal(await page.locator("[data-page=address]").innerText(), "https://www.nps.gov/yell/planyourvisit/hours.htm"); await shot(`${name}-asks`); await page.locator("[data-page=cancel]").click();

    // A page that did not open is no source, and the line says so.
    web = () => { throw new Error("The page did not answer."); };
    replies = [call("web_fetch", { url: "https://closed.example.com/x" }), "I could not open that page."];
    await say("read https://closed.example.com/x"); await answered("could not open");
    assert.equal(await sources.count(), 0); assert.match(await last.locator(".agent-steps summary").innerText(), /closed\.example\.com[\s\S]*Failed/);
    // NO-INTERNET-1: the PC is offline. One plain line, no second search and no question about one, and she answers.
    let tried = 0; web = () => { tried += 1; throw new Error("Athena could not resolve that host."); };
    replies = [call("web_fetch", { url: "https://html.duckduckgo.com/html/?q=tallest+lighthouse" }), call("web_fetch", { url: "https://html.duckduckgo.com/html/?q=tallest+lighthouse+world+height+meters" }), "I could not check this online. From what I know it is the Jeddah Light."];
    if (name === "phone") replies.shift(); await say(name === "phone" ? "look up the tallest lighthouse" : "what is the tallest lighthouse"); await answered("Jeddah Light");
    assert.equal(tried, 1, "the second search is not run");
    await last.locator(".agent-steps summary").click();
    assert.deepEqual(await last.locator(".agent-step").evaluateAll(steps => steps.map(step => [step.querySelector(".agent-step-state").textContent, step.querySelector(".agent-step-note")?.textContent])),
      [["Failed", "The internet could not be reached just now."], ["Did not run", "The internet could not be reached just now."]].slice(0, name === "phone" ? 1 : 2));
    assert.doesNotMatch(await last.innerText(), /native runner|tool_web_fetch|resolve that host/); await shot(`${name}-no-internet`);
    web = () => ({ text: results });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(wide <= 0, `${name}: ${wide}px too wide`);
    await shot(`${name}-failed`); assert.deepEqual(errors, []); await context.close();
  }
  console.log("Her answers from the web show their pages, ask before a link opens, and the line above says what she did.");
} finally { await app.close(); }
