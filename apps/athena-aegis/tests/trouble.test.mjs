// TROUBLE-PLAIN-1: no error reaches the person in the program's own words.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { plainTrouble, troubleNext } from "../ui/trouble.mjs";

const at = path => new URL(path, import.meta.url), read = path => readFileSync(at(path), "utf8");
const JARGON = /\b(?:Qwen (?!3|4)|runtime|artifact|manifest|integrity|digest|UTF-8|APK|lock unavailable|localhost|inference|registry|Hexagon|JNI|credential-shaped|injection|malformed|embedded|persona|unreadable (?:JSON|status)|os error|bundled|TypeError|undefined|null|Kokoro)\b/i;
// What only her model reads, or only a maker who starts Athena by hand.
const NOT_SHOWN = /^(?:Connected to|Loading |Folders: |HTTP|Model ids|Content|Aegis withheld this content|Aegis withheld this search|The conversation recap|A conversation turn|Aegis refused (?:a|the) conversation|The messages to recap|A message to recap|A recap covers|Hexagon HTP0 server answered|Android API \{sdk\}, targetSdk)/;

test("what the app's own engine says when something fails is said in everyday words", () => {
  const files = ["lib.rs", "local_server.rs", "android_bundle.rs", "android_hexagon.rs", "speech_in.rs", "speech_out.rs", "wake_word.rs", "pc_models.rs", "pc_brain.rs", "packs.rs", "hub.rs", "vision.rs", "phone_variant.rs", "profiles.rs", "updates.rs", "dictate.rs"];
  const all = new Set();
  for (const file of files) {
    const text = read(`../src-tauri/src/${file}`), code = text.split("#[cfg(test)]\nmod ")[0];
    for (const [, said] of code.matchAll(/(?:Err\(|ok_or\(|ok_or_else\(\|\| ?|map_err\(\|_\| ?|format!\()\s*(?:String::from\()?"((?:[^"\\]|\\.)*)"/g)) if (/^[A-Z].* /.test(said) && !NOT_SHOWN.test(said)) all.add(said);
  }
  assert.ok(all.size > 150, `${all.size} lines found`);
  assert.deepEqual([...all].map(said => [said, plainTrouble(said)]).filter(([, plain]) => JARGON.test(plain)), []);
});

test("so is what the page says of its own engine", () => {
  const all = [...read("../ui/model-bridge.js").matchAll(/new Error\(\s*"((?:[^"\\]|\\.)*)"/g)].map(([, said]) => said).filter(said => !/Unknown|browser preview/.test(said));
  assert.ok(all.length > 20);
  assert.deepEqual(all.map(said => [said, plainTrouble(said)]).filter(([, plain]) => JARGON.test(plain)), []);
});

test("a full disk, a file in use, a lost connection and a fault in the app itself", () => {
  for (const [said, plain] of [
    ["Es steht nicht genug Speicherplatz auf dem Datenträger zur Verfügung. (os error 112)", /is full/], ["No space left on device (os error 28)", /is full/], [Object.assign(new Error("The quota has been exceeded."), { name: "QuotaExceededError" }), /is full/],
    ["Zugriff verweigert (os error 5)", /did not allow/], ["The process cannot access the file because it is being used by another process. (os error 32)", /Another program/], ["The system cannot find the file specified. (os error 2)", /not there any more/],
    [new TypeError("Failed to fetch"), /internet connection/], [new TypeError("Cannot read properties of undefined (reading 'x')"), /^Something went wrong inside Athena\. Try again\.$/], [new ReferenceError("abc is not defined"), /^Something went wrong/], [new SyntaxError("Unexpected token '<'"), /^Something went wrong/],
    ["Error: Runtime lock unavailable", /^Something in Athena got stuck\./], ["command pack_list not found", /can't do that here/],
  ]) assert.match(plainTrouble(said), plain, String(said));
});

test("what is plain already stays, and a second time changes nothing", () => {
  for (const said of ["Type the PIN of Sam.", "This device has 1.2 GB free and Athena needs 3.4 GB. Free some space and start again.", "Songs up to 80 MB work.", "", "Listening…", "Her brain stopped in the middle of that. One moment.", "Null Island is where the lines cross."]) assert.equal(plainTrouble(said), said);
  for (const said of ["Runtime lock unavailable", "Qwen did not respond on this device", "x (os error 5)", new TypeError("x is not a function")]) assert.equal(plainTrouble(plainTrouble(said)), plainTrouble(said));
  assert.equal(plainTrouble(undefined), ""); assert.equal(plainTrouble(new Error("Choose a smaller picture.")), "Choose a smaller picture.");
});

// A page that shows an error writes plainTrouble(error). What goes on to her model, or to a worker's page, is not shown.
test("no page shows an error as it came", () => {
  const ASKED_FIRST = ["sky-view.mjs", "world-view.mjs", "map-view.mjs", "now-view.mjs", "near-view.mjs", "markets-view.mjs", "odds-view.mjs"]; // these look at the reason, then go through now-reach.mjs or words of their own
  const raw = readdirSync(at("../ui/")).filter(name => name.endsWith("-view.mjs") && !ASKED_FIRST.includes(name)).filter(name => /String\(error\?\.message|textContent ?= ?error\.message|say\(error\.message/.test(read(`../ui/${name}`)));
  assert.deepEqual(raw, []);
  // OFFLINE-3: these two keep the reason as it came to know a lost connection by it, and only now-reach.mjs puts it on the screen.
  for (const name of ["markets-view.mjs", "odds-view.mjs"]) for (const line of read(`../ui/${name}`).split("\n").filter(line => /reasonOf\(/.test(line))) assert.doesNotMatch(line.replace(/(?:plainReason|showGap)\(reasonOf\(error\)\)|const reason = reasonOf\(error\), text = plainReason\(reason\);/g, ""), /reasonOf\(/, `${name}: ${line.trim().slice(0, 120)}`);
  const app = read("../ui/app.js");
  assert.match(app, /const info = said => \{\s*const message = plainTrouble\(said\)/); assert.doesNotMatch(app, /info\(String\(error/);
});

test("she says it of herself when she is asked why she is silent", async () => {
  const { saidByHer } = await import("../ui/trouble.mjs");
  assert.equal(saidByHer("Her voice is not on this device, so she stays silent."), "My voice is not on this device, so I stay silent.");
  assert.equal(saidByHer("Get her voice under Downloads."), "Get my voice under Downloads.");
});

test("behind a sentence that says it did not work, it is not said twice", () => {
  assert.equal(troubleNext("error sending request for url"), "Check your internet connection and try again.");
  assert.equal(troubleNext(new TypeError("x is not a function")), "Try again.");
  assert.equal(troubleNext("Qwen stopped responding"), "Her brain did not answer.", "what is a reason by itself stays");
  assert.equal(troubleNext("ESPN is busy right now."), "ESPN is busy right now.");
});
