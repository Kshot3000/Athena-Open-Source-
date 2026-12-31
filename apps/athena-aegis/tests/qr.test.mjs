// QR-CODE-1: the code is a real one, what it says is what a phone understands,
// and a wifi password said in the chat is not kept there.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MOST_BYTES, alignments, checkBytes, qrCode, qrPath, room } from "../ui/qr-code.mjs";
import { KINDS, address, dialled, hideSecret, parseQrRequest, qrAnswer, qrContent } from "../ui/qr-source.mjs";
import { FILE_NAMES } from "../ui/qr-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");

test("every dot stands where another maker of QR codes puts it", () => {
  // The other maker: Python's qrcode 8, with the same version, level and mask. Hashes of its rows of 0 and 1.
  for (const [text, version, level, mask, hash] of [["Athena", 1, "H", 3, "d310831fa992cb8b52e0068a"], ["WIFI:T:WPA;S:Blue House;P:hunter22go;;", 3, "M", 3, "69f61a0ac98874f1631eaf17"],
    [`https://example.com/${"a".repeat(180)}`, 10, "M", 1, "43194962801ae28869c6fd07"], ["Zoë ".repeat(60), 13, "M", 6, "3661e5d8411c3b0736a54a78"], ["x".repeat(980), 25, "M", 0, "92a025c25aae2280b6ac61d0"]]) {
    const code = qrCode(text); assert.deepEqual([code.version, code.level, code.mask, code.size], [version, level, mask, version * 4 + 17], text.slice(0, 20));
    assert.equal(createHash("sha256").update(code.dark.map(row => [...row].join("")).join("\n")).digest("hex").slice(0, 24), hash, text.slice(0, 20));
  }
});

test("the tables of the standard hold, and too much or nothing is no code", () => {
  // Bytes in all, from the standard.
  assert.deepEqual([1, 2, 7, 14, 21, 32, 40].map(room), [26, 44, 196, 581, 1156, 2465, 3706]);
  assert.deepEqual(alignments(7), [6, 22, 38]); assert.deepEqual(alignments(32), [6, 34, 60, 86, 112, 138]); assert.deepEqual(alignments(40), [6, 30, 58, 86, 114, 142, 170]);
  // The worked example many guides print: "HELLO WORLD", version 1, level M.
  assert.deepEqual([...checkBytes([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10)], [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
  assert.equal(qrCode(""), null); assert.equal(qrCode("x".repeat(MOST_BYTES + 1)), null); assert.ok(qrCode("x".repeat(MOST_BYTES)));
  const code = qrCode("Athena"), dots = code.dark.reduce((sum, row) => sum + row.reduce((a, b) => a + b, 0), 0);
  assert.equal([...qrPath(code).matchAll(/h(\d+)v1/g)].reduce((sum, [, wide]) => sum + Number(wide), 0), dots, "the path has every dot once");
});

test("what a code says is what a phone's camera understands", () => {
  const says = (kind, fields) => qrContent(kind, fields).payload;
  assert.equal(says("wifi", { name: "Olive; House", password: 'a\\b:c,"d"' }), 'WIFI:T:WPA;S:Olive\\; House;P:a\\\\b\\:c\\,\\"d\\";;');
  assert.equal(says("wifi", { name: "Beach", open: true, password: "left over" }), "WIFI:T:nopass;S:Beach;;");
  assert.equal(says("wifi", { name: "Den", password: "12345678 ", hidden: true }), "WIFI:T:WPA;S:Den;P:12345678 ;H:true;;", "a space can belong to a password");
  assert.equal(says("link", { link: "example.com/Menu?x=1" }), "https://example.com/Menu?x=1"); assert.equal(says("link", { link: "http://example.com" }), "http://example.com");
  assert.equal(says("phone", { phone: "+1 (555) 010-0199" }), "tel:+15550100199"); assert.equal(says("text", { text: " Hello\nyou " }), "Hello\nyou");
  assert.equal(says("contact", { full: "Ana Maria Park", phone: "555 0100", email: "ana@example.com" }), "BEGIN:VCARD\nVERSION:3.0\nN:Park;Ana Maria\nFN:Ana Maria Park\nTEL:5550100\nEMAIL:ana@example.com\nEND:VCARD");
  assert.equal(says("contact", { full: "Plumber; Joe", phone: "5550100" }).split("\n")[3], "FN:Plumber\\; Joe");
});

test("nothing yet is no fault, and what can't work is said", () => {
  for (const kind of KINDS) { assert.deepEqual(qrContent(kind, {}), {}, kind); assert.ok(FILE_NAMES[kind]); }
  assert.deepEqual(qrContent("wifi", { name: "Den" }), {}); assert.deepEqual(qrContent("contact", { full: "Sam" }), {});
  for (const [kind, fields] of [["wifi", { name: "Den", password: "short" }], ["wifi", { name: "é".repeat(17), open: true }], ["link", { link: "my page" }], ["link", { link: "javascript:alert(1)" }], ["link", { link: "file:///etc/hosts" }],
    ["phone", { phone: "call me" }], ["contact", { full: "Sam", email: "sam@" }], ["contact", { full: "Sam", phone: "x" }], ["text", { text: "é".repeat(501) }]]) assert.ok(qrContent(kind, fields).problem, JSON.stringify([kind, fields]));
  assert.equal(address("https://user:secret@example.com"), ""); assert.equal(dialled("12"), "");
});

test("asked for in plain words", () => {
  for (const [ask, kind, fields = {}] of [
    ["make a QR code for my wifi", "wifi"], ["Can you make me a QR code for our guest wifi?", "wifi"], ["guest wifi qr code please", "wifi"], ["share my wifi with guests", "wifi"], ["let my guests join my wifi", "wifi"], ["make a QR code so guests can join my wifi", "wifi"],
    ["make a qr code for my wifi named Smith Home with password hunter22!", "wifi", { name: "Smith Home", password: "hunter22!" }],
    ["make a QR code for my wifi, the network is called Blue House and the password is correct horse 9.", "wifi", { name: "Blue House", password: "correct horse 9" }],
    ['make a QR code for the network "A and B", password: a b;c\\d', "wifi", { name: "A and B", password: "a b;c\\d" }], ["make a QR code for wifi with no password called Beach Bar", "wifi", { name: "Beach Bar", open: true }],
    ["create a qr code for https://example.com/Menu?x=1.", "link", { link: "https://example.com/Menu?x=1" }], ["turn example.com into a QR code", "link", { link: "example.com" }], ["make a QR code for our restaurant menu", "link"], ["I need a QR code for my website", "link"],
    ["make a QR code that says Happy Birthday Mia!", "text", { text: "Happy Birthday Mia!" }], ["make a qr code saying meet me at 5", "text", { text: "meet me at 5" }],
    ["make a QR code for my phone number 555 010 0199", "phone", { phone: "555 010 0199" }], ["make a qr code that calls 555 010 0199", "phone", { phone: "555 010 0199" }], ["make a QR code for my contact details", "contact"],
    ["I need a QR code", ""], ["open QR codes", ""], ["how do I make a QR code", ""],
    ["haz un código QR para mi wifi", "wifi"], ["crée un code QR pour mon wifi", "wifi"], ["Erstelle einen QR-Code für mein WLAN", "wifi"], ["crea un codice QR per il mio wifi", "wifi"], ["crie um código QR para o meu wifi", "wifi"],
  ]) { assert.deepEqual(parseQrRequest(ask), { kind, fields }, ask); assert.equal(routeOf(ask) === "qr" || routeOf(ask) === "screenname", true, `${ask}: ${routeOf(ask)}`); }
});

test("a question about them, or another job, is for her model", () => {
  for (const ask of ["what is a QR code", "how do I scan a QR code", "scan this QR code", "is it safe to scan QR codes", "make a QR code generator", "write a python script that makes QR codes", "make a QR code in python", "make a qr code with python", "who invented the qr code",
    "the qr code doesn't work", "show me the qr code in this photo", "my wifi is slow", "how do I share my wifi password", "what's my wifi password", "make a qr code for my wifi and remind me at 5 to print it"]) assert.equal(parseQrRequest(ask), null, ask);
});

test("a wifi password said in the chat is left out of it", () => {
  assert.equal(hideSecret("make a qr code for my wifi named Den with password hunter22!"), "make a qr code for my wifi named Den with password ••••••");
  assert.equal(hideSecret("haz un código QR para mi wifi, contraseña: sol y mar 9"), "haz un código QR para mi wifi, contraseña: ••••••");
  for (const plain of ["make a QR code for my wifi", "make a QR code for wifi with no password called Beach Bar", "make a QR code for my wifi password"]) assert.equal(hideSecret(plain), plain);
  const app = read("app.js"); assert.match(app, /const kept=qrNext\?\.secret\?\(content\.includes\(qrNext\.secret\)\?content\.replaceAll\(qrNext\.secret,\(\)=>"••••••"\):"Change the password to ••••••"\):qrWish\.kind==="wifi"\?hideSecret\(content\):content;\s*answerLocally\(qt,kept,qrAnswer\(qrWish\)/);
  assert.match(app, /const \{password:_,\.\.\.fields\}=qrWish\.fields;qrLately\.set\([^;]+\{kind:qrWish\.kind,fields\}\)/);
  // Nothing on the page is stored or sent.
  for (const file of ["qr-view.mjs", "qr-source.mjs", "qr-code.mjs"]) assert.doesNotMatch(read(file), /localStorage|storage|fetch\(|invoke/i, file);
});

test("everything she and the page say has its translation", () => {
  const page = /<dialog id="qr"[\s\S]*?<\/dialog>/.exec(read("index.html"))[0], packs = ["de", "es", "fr", "it", "pt"].map(code => [code, read(`lang/${code}.mjs`)]);
  const texts = new Set([...page.matchAll(/>([A-Z][^<]+)</g)].map(([, text]) => text));
  for (const [, text] of (read("qr-source.mjs") + read("qr-view.mjs")).matchAll(/(?:problem\(|does: |say\(|\? |: |return )"([A-Z][^"]{8,})"/g)) texts.add(text);
  assert.ok(texts.size > 35, String(texts.size));
  for (const kind of [...KINDS, ""]) texts.add(qrAnswer({ kind, fields: {} }));
  for (const text of texts) if (!/^(?:QR code|WIFI|BEGIN)/.test(text) || text === "QR codes") for (const [code, pack] of packs) assert.ok(pack.includes(`\n  ${JSON.stringify(text)}:`), `${code}: ${text}`);
});
