import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { KEPT, SETTINGS, admitOnline, beginForgetting, countKept, describeVisit, finishForgetting, onlineAnswer, parsePrivacyRequest } from "../ui/privacy.mjs";
import { markFor } from "../ui/privacy-view.mjs";

const at = path => new URL(path, import.meta.url), read = path => readFileSync(at(path), "utf8");
const box = (start = {}) => { const all = new Map(Object.entries(start)); return { getItem: k => all.get(k) ?? null, setItem: (k, v) => all.set(k, v), removeItem: k => all.delete(k), all }; };
const visit = (host, address, more = {}) => ({ first: 1, last: 2, host, address, times: 1, ...more });

test("every native sender lists its request first", () => {
  // The model's own server on 127.0.0.1 is the only thing these talk to.
  // Sharing notes stays between the owner's own devices on their network.
  const local = new Set(["lib.rs", "local_server.rs", "memory_share.rs", "pc_brain.rs", "prompt_keep.rs"]), senders = [];
  // KEPT-PROMPT-1: one door, and it opens to the engine on 127.0.0.1 alone.
  const keep = read("../src-tauri/src/prompt_keep.rs");
  assert.equal((keep.match(/client\s*\.(?:post|get|put|request)\(/g) ?? []).length, 1);
  assert.match(keep, /if !self\.root\.starts_with\("http:\/\/127\.0\.0\.1:"\) \{ return None; \}\s+let mut call = self\.client\.post\(/);
  assert.match(read("../src-tauri/src/memory_share.rs"), /if !is_own_network\(/);
  // PC-BRAIN-1: the PC asks its own server; the phone reaches the PC only over that link.
  const brain = read("../src-tauri/src/pc_brain.rs").split("#[cfg(test)]\nmod tests")[0];
  assert.deepEqual(brain.match(/client\.\w+\([^)]*\)/g), ['client.post(format!("{}/chat/completions", lent.endpoint)']); assert.doesNotMatch(brain, /https?:|TcpStream::connect|UdpSocket/);
  assert.match(read("../src-tauri/src/lib.rs"), /async fn lent_brain[\s\S]{0,200}own_connection\(/);
  for (const file of readdirSync(at("../src-tauri/src/")).filter(f => f.endsWith(".rs") && !f.endsWith("_tests.rs"))) {
    const code = read(`../src-tauri/src/${file}`).split("#[cfg(test)]\nmod tests")[0].replace(/^\s*\/\/.*$/gm, "");
    if (local.has(file)) continue;
    const sends = (code.match(/\.send\(\)|\.execute\(|updater\(\)|update\.download\(|TcpStream::connect|UdpSocket::bind/g) ?? []).length;
    const listed = (code.match(/went_online::leaving\(/g) ?? []).length;
    if (sends) senders.push(file);
    assert.ok(listed >= sends, `${file} sends ${sends} times and lists ${listed}`);
  }
  assert.deepEqual(senders.sort(), ["calendar.rs", "hub.rs", "library.rs", "mail.rs", "maps.rs", "mcp.rs", "packs.rs", "page_reader.rs", "tool_runner.rs", "updates.rs", "wiki_cuts.rs", "world_feeds.rs"]);
  assert.match(read("../src-tauri/src/tool_runner.rs"), /went_online::allowed\(\)\?;\s+let mut addrs/, "offline refuses before a name is looked up");
  assert.equal((read("../src-tauri/src/lib.rs").match(/Client::builder\(\)/g) ?? []).length, 1);
  const csp = JSON.parse(read("../src-tauri/tauri.conf.json")).app.security.csp;
  assert.match(csp, /default-src 'self'/); assert.match(csp, /connect-src 'self'/); assert.doesNotMatch(csp, /https:/);
});

test("everything the app stores is on the page or named as a setting", () => {
  const known = new Set([...KEPT.flatMap(k => k.keys), ...SETTINGS]), used = new Set();
  for (const file of readdirSync(at("../ui/")).filter(f => /\.m?js$/.test(f)))
    for (const [, key] of read(`../ui/${file}`).matchAll(/(?:KEY|[kK]ey)\s*=\s*["'](athena[a-z-]*\.[A-Za-z0-9.-]+)["']/g)) used.add(key);
  assert.ok(used.size >= 22, String(used.size));
  assert.deepEqual([...used].filter(key => !known.has(key)), [], "add the key to KEPT or SETTINGS in ui/privacy.mjs");
  assert.equal(known.size, KEPT.flatMap(k => k.keys).length + SETTINGS.length, "each key once");
});

test("deleting one kind also drops it from the running app, or it would be saved again", () => {
  const app = read("../ui/app.js"), from = app.indexOf("const forgetKept={"), handled = app.slice(from, app.indexOf("\n};", from));
  assert.deepEqual(KEPT.map(kind => kind.id).filter(id => id !== "visits" && !new RegExp(`^  ${id}\\(\\)\\{`, "m").test(handled)), []);
});

test("counts come from what is really stored", () => {
  const kind = id => KEPT.find(k => k.id === id);
  const storage = box({ "athena.memory.v1": '{"v":1,"notes":[{},{}]}', "athena.studio.works.v1": "[{}]", "athena.chess.v1": '{"moves":["e4","e5"]}', "athena.sky.place.v1": '{"name":"Oslo"}', "athena.jobs.v1": "{broken" });
  assert.deepEqual(["notes", "studio", "chess", "places", "jobs", "tasks"].map(id => countKept(kind(id), storage)), [2, 1, 1, 1, 1, 0]);
  assert.equal(countKept(kind("notes"), null), 0);
});

test("delete everything is finished after the reload, and settings stay", () => {
  const storage = box({ "athena.memory.v1": "x", "athena.voice.settings.v1": "keep" }), session = box();
  beginForgetting(storage, session);
  storage.setItem("athena.conversations.v1", "saved again while closing");
  assert.equal(finishForgetting(storage, session), true);
  assert.deepEqual([...storage.all], [["athena.voice.settings.v1", "keep"]]);
  assert.equal(finishForgetting(storage, session), false);
});

test("a line names the site, the reason and the words that went along", () => {
  const line = describeVisit(visit("html.duckduckgo.com", "https://html.duckduckgo.com/html/?q=best+tents+2026"));
  assert.deepEqual([line.site, line.why, line.words], ["DuckDuckGo", "Web search", "best tents 2026"]);
  assert.deepEqual([describeVisit(visit("www.example.org", "nonsense")).site, describeVisit(visit("www.example.org", "nonsense")).words], ["example.org", ""]);
  assert.equal(admitOnline({ offline: "yes", visits: [visit("a", "b"), null, visit(3, "b"), visit("a", "b", { times: 0 })] }).visits.length, 1);
  assert.equal(admitOnline(null).offline, false);
});

test("plain requests work and ordinary talk does not trip them", () => {
  for (const [text, action] of [["Go offline", "offline"], ["Athena, please stay offline from now on.", "offline"], ["turn off the internet", "offline"], ["go back online", "online"], ["turn off offline mode", "online"], ["What went online?", "open"], ["which sites have you contacted?", "open"], ["open my privacy page", "open"], ["/privacy", "open"]])
    assert.equal(parsePrivacyRequest(text)?.action, action, text);
  assert.deepEqual(["what went online?", "which sites have you contacted?", "open my privacy page"].map(text => parsePrivacyRequest(text).page), ["online", "online", "kept"]);
  for (const text of ["how do I go offline in Steam", "is my bank online", "what is privacy", "find me an online course", "why did the site go offline?", "", "online"]) assert.equal(parsePrivacyRequest(text), null, text);
});

test("her answer counts sites, not requests", () => {
  assert.equal(onlineAnswer({ offline: false, visits: [], keepDays: 30 }), "Nothing went online in the last 30 days.");
  const said = onlineAnswer({ offline: true, visits: [visit("news.google.com", "https://news.google.com/a"), visit("news.google.com", "https://news.google.com/b")], keepDays: 30 });
  assert.match(said, /^I am offline now\. In the last 30 days I contacted one site: Google News\./);
});

test("the page is wired in", () => {
  const html = read("../ui/index.html"), app = read("../ui/app.js"), view = read("../ui/privacy-view.mjs");
  for (const [, name] of view.matchAll(/\bui\.([a-zA-Z]+)/g)) assert.ok(html.includes(`data-privacy="${name}"`), name);
  for (const { open } of KEPT) if (open) assert.ok(html.includes(`id="${open}"`), open);
  assert.ok(app.indexOf("finishForgetting(") < app.indexOf("initialMemory=loadMemory"));
  assert.match(app, /webTools:!privacy\.offline&&/);
  for (const command of ["online_visits", "online_clear", "stay_offline", "forget_native"]) assert.match(read("../src-tauri/src/lib.rs"), new RegExp(`went_online::${command}`));
});

// PRIVACY-GLANCE-1: the page answers first, with a figure under each heading, and what is empty is one line
// that opens to the names. Before, 17 names stood in one sentence of five lines.
test("the page answers with a figure first, and what is empty is one line that opens", () => {
  const html = read("../ui/index.html"), view = read("../ui/privacy-view.mjs"), css = read("../ui/privacy.css");
  assert.match(html, /data-privacy="keptHeading">What she remembers<\/h3><\/header>\s*<p class="privacy-figure" data-privacy="keptSum"><strong translate="no"><\/strong><span><\/span><\/p>/);
  assert.match(html, /<p class="privacy-figure" data-privacy="onlineSum" hidden>/, "no figure until the app has answered");
  assert.match(html, /<details class="privacy-empty" data-privacy="empty"><summary data-privacy="emptySum"><\/summary><ul class="privacy-chips" data-privacy="emptyList"><\/ul><\/details>/);
  assert.match(view, /if \(count\) kinds\+\+;/, "a kind counts when it holds something"); assert.match(view, /new Set\(online\.visits\.map\(visit => describeVisit\(visit\)\.site\)\)\.size; ui\.onlineSum\.hidden = !sites;/, "sites, not requests, as in her spoken answer");
  assert.match(css, /\.privacy-figure strong \{font:500 calc\(46\*var\(--a-px\)\)/);
  for (const pack of ["de", "es", "fr", "it", "pt"]) { const words = read(`../ui/lang/${pack}.mjs`); for (const text of ["kind of thing kept", "kinds of things kept", "site contacted in the last {} days", "sites contacted in the last {} days", "Nothing kept in one other place", "Nothing kept in {} other places"]) assert.ok(words.includes(`  "${text}": "`), `${pack}: ${text}`); }
});

test("every reason for a request has a mark, and an unknown page is the web", () => {
  assert.deepEqual(["Web search", "Weather", "Air quality and pollen", "World news", "Scores and odds", "Crypto prices and exchange rates", "A page she opened", "Download of a map", "A free book you chose", "Your linked email", "Check for a newer Athena", "Aircraft"].map(markFor),
    ["search", "weather", "weather", "pulse", "sports", "markets", "web", "map", "books", "mail", "updates", "world"]);
});
