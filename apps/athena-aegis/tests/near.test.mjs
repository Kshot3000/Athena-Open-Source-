import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nearAnswer, parseNearRequest } from "../ui/near-source.mjs";
import { ENDS, PIECE, fileKind, places, sizeWords } from "../ui/near-view.mjs";
import { asksDevices } from "../ui/app-asks.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8"), way = said => parseNearRequest(said)?.way ?? null;

test("plain words open it", () => {
  for (const said of ["send photos to my phone", "Can you send this video to my laptop?", "transfer some files to another computer", "share files with another device", "put these photos on my phone please", "send files", "Athena, send a file to my PC", "airdrop some photos to my phone", "send photos to my wife's phone".replace("my wife's", "her")]) assert.equal(way(said), "send", said);
  for (const said of ["how do I get photos from my phone to my computer", "copy my pictures off my phone", "get the videos off my old phone", "download photos from my phone onto this PC", "receive files", "import pictures from my phone without a cable"]) assert.equal(way(said), "get", said);
  for (const said of ["transfer files between my phone and PC", "open quick share", "use the file transfer", "open send files"]) assert.equal(way(said), "both", said);
  for (const said of ["envía fotos a mi teléfono", "envoie mes photos sur mon téléphone", "Schick die Fotos an mein Handy", "invia i file al mio computer", "enviar fotos para o meu celular"]) assert.equal(way(said), "send", said);
});
test("a mail, a text, her notes and other sentences go on as before", () => {
  for (const said of ["send an email to Mom", "text Anna I'm late", "put my shopping list on my phone", "send my notes to my phone", "sync my phone and PC", "send photos to Mom", "send a photo to grandma by email", "my phone fell in water", "how do I transfer money to my phone", "find my photos", "take a photo", "take a picture of my computer", "how do I take a screenshot on my iPhone", "take a photo with my phone", "download videos on my phone", "open my photos", "share this with everyone", "move the files to the trash", "get my phone", "is it safe to send files over wifi", "download a video", "what is a file on a computer"]) assert.equal(parseNearRequest(said), null, said);
  assert.ok(asksDevices("put my shopping list on my phone"));
});
test("a photo in the chat goes along only when it is meant", () => {
  assert.equal(parseNearRequest("send this photo to my phone", { photo: true }).here, true);
  for (const [said, photo] of [["send this photo to my phone", false], ["send some photos to my phone", true], ["send this video to my phone", true], ["get this photo from my phone", true]]) assert.equal(parseNearRequest(said, { photo }).here, undefined, said);
  for (const wish of [{ way: "send" }, { way: "send", here: true }, { way: "get" }, { way: "both" }]) assert.match(nearAnswer(wish), /Send files/);
});
test("devices stand apart around the orb, and many are a list", () => {
  for (let count = 1; count <= 6; count++) { const at = places(count); assert.equal(at.length, count);
    // On a phone the stage is about 350 pixels each way, a device 112 wide and 110 high.
    for (const [x, y] of at) { assert.ok(x > .1 && x < .9 && y > .1 && y < .9); assert.ok(Math.hypot(x - .5, y - .5) > .3); }
    at.forEach(([x, y], a) => at.slice(a + 1).forEach(([u, v]) => assert.ok(Math.abs(x - u) * 350 > 111 || Math.abs(y - v) * 350 > 105 || count > 4, `${count}`))); }
  assert.equal(places(7), null);
});
test("sizes are said as a person says them", () => { assert.deepEqual([0, 999, 1500, 2_400_000, 48_000_000, 3_210_000_000].map(sizeWords), ["0 B", "999 B", "1.5 KB", "2.4 MB", "48 MB", "3.2 GB"]); assert.equal(PIECE % 3, 0); });

test("a file has the sign of what it is", () => { assert.deepEqual(["Beach.JPG", "a.b.mp4", "song.flac", "all.zip", "Plan.pdf", "README", "jpg"].map(fileKind), ["picture", "film", "sound", "box", "pdf", "paper", "paper"]); });
test("the page asks only for pictures the native side hands over", () => {
  const ends = [.../fn is_picture[\s\S]*?\[([^\]]+)\]/.exec(read("../src-tauri/src/near_share.rs"))[1].matchAll(/"(\w+)"/g)].map(([, end]) => end), page = new RegExp(/DRAWS = \/(.+)\/i/.exec(read("../ui/near-view.mjs"))[1], "i");
  assert.ok(ends.length > 5); for (const end of ends) { assert.match(`a.${end}`, page); assert.equal(fileKind(`a.${end}`), "picture"); } for (const end of ["heic", "svg", "pdf", "exe", "jpg.exe"]) { assert.ok(!ends.includes(end)); assert.doesNotMatch(`a.${end}`, page); }
});
test("the page and the native side speak of the same things", () => {
  const native = read("../src-tauri/src/near_share.rs"), lib = read("../src-tauri/src/lib.rs"), page = read("../ui/near-view.mjs");
  for (const [, command] of page.matchAll(/"(near_\w+)"/g)) assert.ok(lib.includes(`near_share::${command}`), command);
  const told = [...native.slice(native.indexOf("pub enum Told {"), native.indexOf("/// Where what comes in")).matchAll(/^    ([A-Z]\w+)(?: \{|,)/gm)].map(([, name]) => name.toLowerCase());
  assert.ok(told.length > 8); for (const kind of told) assert.match(page, new RegExp(`\\b${kind}\\((?:\\{|\\))`), kind);
  for (const [, end] of native.slice(native.indexOf("async fn send_to"), native.indexOf("pub async fn stop(")).matchAll(/(?:return|=>|\{) "(\w+)"/g)) assert.ok(end === "pin" || end in ENDS, end);
  assert.match(native, /is_own_network\(ip\.ip\)/); assert.match(native, /host_is_own\(&http\.host\)/);
  assert.ok(!CHILD_SCREENS.includes("nav-near")); assert.ok(!/"near_/.test(read("../src-tauri/src/profiles.rs")), "closed to a child");
});
test("the pages for a browser load nothing from elsewhere, and have every word the app hands them", () => {
  const words = read("../ui/near-view.mjs").match(/const PAGE = \{([\s\S]*?)\};/)[1], keys = [...words.matchAll(/(\w+): "([^"]+)"/g)].map(([, key, text]) => [key, text]), used = new Set();
  for (const file of ["give", "take"]) { const page = read(`../src-tauri/src/near_pages/${file}.html`); assert.doesNotMatch(page, /(?:src|href)="|https?:|innerHTML|@import|url\(/); for (const [, key, text] of page.matchAll(/\{\{(\w+)\|([^}]*)\}\}/g)) { used.add(key); assert.equal(keys.find(([k]) => k === key)?.[1], text, key); } }
  assert.deepEqual([...used].sort(), keys.map(([k]) => k).sort());
});
test("it is LocalSend's own code, at one reviewed place, and credited", () => {
  const cargo = read("../src-tauri/Cargo.toml"); const [, rev] = cargo.match(/localsend = \{ git = "https:\/\/github\.com\/localsend\/localsend", rev = "([0-9a-f]{40})"/);
  assert.ok(read("../../../THIRD_PARTY_NOTICES.md").includes(rev)); assert.match(cargo, /localsend = .*default-features = false, features = \["discovery"\]/);
});
