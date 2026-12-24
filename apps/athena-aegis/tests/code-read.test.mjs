// READ-CODE-1: what a code holds is said in plain words, what could mislead is
// named, and a code is read when somebody asks for it in ordinary words.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { NAMES, codeAnswer, meaning, parseCodeRequest } from "../ui/code-read.mjs";
import { parseQrRequest, qrContent } from "../ui/qr-source.mjs";
import { qrCode } from "../ui/qr-code.mjs";
import { routeOf } from "./everyday/route.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8"), of = (text, more) => meaning({ text, ...more });
const folder = new URL("../ui/vendor/zxing/", import.meta.url);

test("the library is the pinned one, and it can't call home", () => {
  const { files } = JSON.parse(readFileSync(new URL("manifest.json", folder), "utf8")); assert.equal(Object.keys(files).length, 5);
  for (const [name, hash] of Object.entries(files)) assert.equal(createHash("sha256").update(readFileSync(new URL(name, folder))).digest("hex"), hash, name);
  const worker = read("code-worker.mjs"); assert.ok(worker.indexOf("globalThis.fetch = ") < worker.indexOf('import("./vendor/zxing'), "the way out is shut first"); assert.match(worker, /locateFile: \(\) => new URL\("\.\/vendor\/zxing\/zxing_reader\.wasm"/);
  // Nothing on the page is stored, and only the owner's press opens an address.
  for (const file of ["code-read.mjs", "code-view.mjs"]) assert.doesNotMatch(read(file), /localStorage|storage|fetch\(|invoke/i, file);
});

test("the library reads the codes that this app draws", async () => {
  const { prepareZXingModule, readBarcodes } = await import("../ui/vendor/zxing/reader/index.js"), wasm = readFileSync(new URL("zxing_reader.wasm", folder));
  await prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.length) }, fireImmediately: true });
  for (const [kind, fields] of [["wifi", { name: "Olive; House", password: 'tea; "4" two' }], ["link", { link: "example.com/Menu?x=1" }], ["contact", { full: "Ana Park", phone: "5550100" }], ["text", { text: "Zoë 日本 ".repeat(30) }]]) {
    const { payload } = qrContent(kind, fields), code = qrCode(payload), step = 4, side = (code.size + 8) * step, data = new Uint8ClampedArray(side * side * 4).fill(255);
    code.dark.forEach((row, y) => row.forEach((on, x) => { if (on) for (let i = 0; i < step; i++) for (let j = 0; j < step; j++) data.fill(0, (((y + 4) * step + i) * side + (x + 4) * step + j) * 4, (((y + 4) * step + i) * side + (x + 4) * step + j) * 4 + 3); }));
    const [found, ...more] = await readBarcodes({ data, width: side, height: side, colorSpace: "srgb" }); assert.equal(more.length, 0); assert.equal(found.text, payload, kind); assert.equal(found.symbology, "QRCode"); assert.equal(of(found.text).kind, kind);
  }
});

test("each kind of code in plain words", () => {
  const link = of("https://www.example.com/Menu?x=1"); assert.deepEqual([link.kind, link.main, link.open, link.warn], ["link", "example.com", "https://www.example.com/Menu?x=1", ""]);
  assert.equal(of("example.com/menu").open, "https://example.com/menu"); assert.equal(of("URL:https://example.com").kind, "link");
  const wifi = of('WIFI:T:WPA;S:Olive\\; House;P:a\\\\b\\:c\\,\\"d\\";;'); assert.deepEqual([wifi.kind, wifi.main, wifi.copy, wifi.lines], ["wifi", "Olive; House", 'a\\b:c,"d"', [["Password", 'a\\b:c,"d"']]]);
  assert.match(of("WIFI:T:nopass;S:Beach;;").warn, /no password/); assert.match(of("WIFI:T:WEP;S:Old;P:12345;;").warn, /old lock/);
  const card = of("BEGIN:VCARD\r\nVERSION:3.0\r\nN:Park;Ana;;;\r\nFN:Ana Park\r\nTEL;TYPE=CELL:+1 555 0100\r\nitem1.EMAIL;TYPE=WORK:ana@exam\r\n ple.com\r\nORG:Olive House\\, Ltd\r\nEND:VCARD");
  assert.deepEqual([card.kind, card.main, card.lines], ["contact", "Ana Park", [["Phone number", "+1 555 0100"], ["Email address", "ana@example.com"], ["Company", "Olive House, Ltd"]]]);
  assert.equal(of("MECARD:N:Park,Ana;TEL:5550100;EMAIL:ana@example.com;;").main, "Ana Park"); assert.equal(of("BEGIN:VCARD\nN:Park;Ana\nTEL:1\nEND:VCARD").main, "Ana Park");
  const party = of("BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Garden party\nDTSTART:20270314T183000\nDTEND:20270314T220000\nLOCATION:Olive House\nEND:VEVENT\nEND:VCALENDAR");
  assert.deepEqual([party.kind, party.main, party.lines[0][0], party.lines[2]], ["event", "Garden party", "Starts", ["Place", "Olive House"]]); assert.match(party.lines[0][1], /Sunday, March 14, 2027.*6:30/);
  assert.equal(of("tel:+15550100").main, "+15550100");
  const sms = of("SMSTO:5550100:Hello: you"); assert.deepEqual([sms.kind, sms.main, sms.lines], ["message", "5550100", [["Message", "Hello: you"]]]); assert.deepEqual(of("sms:5550100?body=Hi%20there").lines, [["Message", "Hi there"]]);
  assert.deepEqual(of("mailto:ana@example.com?subject=Hello%20you").lines, [["Subject", "Hello you"]]); assert.equal(of("MATMSG:TO:ana@example.com;SUB:Hi;BODY:You;;").lines.length, 2);
  assert.equal(of("geo:48.8584,2.2945?z=3").main, "48.8584, 2.2945");
  assert.deepEqual(of("bitcoin:bc1qxyz?amount=0.5").lines, [["Currency", "Bitcoin"], ["Amount", "0.5"]]); assert.ok(of("bitcoin:bc1qxyz").warn);
  const bill = of("BCD\n002\n1\nSCT\nBICXXXXX\nOlive House\nDE89370400440532013000\nEUR12.30\n\n\nLunch"); assert.deepEqual([bill.kind, bill.main, bill.lines], ["money", "Olive House", [["Account", "DE89370400440532013000"], ["Amount", "12.30 EUR"], ["Message", "Lunch"]]]);
  assert.equal(of("Hello\nyou").main, "Hello\nyou"); assert.equal(of("table no. 5").kind, "text"); assert.equal(of("WIFI:broken").kind, "text"); assert.equal(of("tel:").kind, "text");
});

test("products, books and medicine", () => {
  const shop = { symbology: "EANUPC" };
  assert.deepEqual([of("5000112637922", shop).kind, of("5000112637922", shop).look], ["product", "5000112637922"]); assert.equal(of("0036000291452", shop).main, "036000291452", "an American number has twelve digits");
  assert.deepEqual([of("9780306406157", shop).kind, of("9780306406157", shop).look], ["book", "ISBN 9780306406157"]);
  const pills = of("(01)09506000134352(17)270300(10)AB12(21)77", { symbology: "DataMatrix", packed: true });
  assert.deepEqual([pills.main, pills.look, pills.lines], ["09506000134352", "9506000134352", [["Use by", "March 2027"], ["Batch", "AB12"], ["Serial number", "77"]]]);
  assert.equal(of("(10)AB(17)991399", { packed: true }).lines[0][1], "991399", "a date that is none stays as it is");
});

test("what could mislead is named, and nothing but a web page can be opened", () => {
  const trick = of("https://bank.example@evil.example/login"); assert.equal(trick.main, "evil.example"); assert.equal(trick.open, ""); assert.match(trick.warn, /mislead/);
  assert.match(of("https://xn--pypal-4ve.com").warn, /look like others/); assert.match(of("https://bit.ly/abc").warn, /short link/); assert.match(of("http://example.com").warn, /not encrypted/); assert.match(of("http://192.168.1.4/x").warn, /only a number/);
  for (const text of ["javascript:alert(1)", "file:///etc/hosts", "intent://x#Intent;end", "data:text/html,x", "ms-settings:privacy"]) { const { kind, open } = of(text); assert.deepEqual([kind, open], ["text", ""], text); }
  // Hidden letters that would turn the line round are gone.
  assert.equal(of("pay \u202Emoc.live\u202C me\u0007").main, "pay moc.live me");
  const secret = of("otpauth://totp/Olive:ana@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Olive"); assert.equal(secret.kind, "secret"); assert.doesNotMatch(JSON.stringify(secret), /JBSWY/); assert.equal(secret.copy, "");
  const long = of("x".repeat(3000)); assert.equal(long.main.length, 600); assert.equal(long.copy.length, 3000);
});

test("asked for in plain words", () => {
  for (const [ask, from = ""] of [["scan this QR code"], ["Can you scan a QR code for me?"], ["what does this QR code say"], ["what does the qr code in this photo say?"], ["what's in this QR code"], ["where does this QR code go?"], ["is this QR code safe to open"], ["is that qr code safe"], ["read this barcode"], ["scan a barcode"], ["how do I scan a QR code"],
    ["open the barcode scanner"], ["QR code reader"], ["qr scanner"], ["tell me what this QR code says"], ["check this QR code"], ["read the QR code on my screen", "screen"], ["what does the QR code on my screen say", "screen"], ["scan a QR code with my camera", "camera"],
    ["escanea este código QR"], ["scanne ce code QR"], ["scanne diesen QR-Code"], ["leggi questo codice QR"], ["leia este código QR"], ["was sagt dieser QR-Code"]]) {
    assert.deepEqual(parseCodeRequest(ask), { from }, ask); // "Check this" is heard as "open" first; the app then reads the owner's own words.
    assert.equal(routeOf(ask), ask.startsWith("check") ? "qr" : "code", ask);
  }
  for (const ask of ["what is a QR code", "what is a barcode", "how do I scan a QR code with my iPhone", "is it safe to scan QR codes", "make a QR code for my wifi", "write a barcode scanner in python", "scan this document", "who invented the barcode", "read this code", "check this code for bugs", "the QR code doesn't work", "scan my computer", "qr codes", "scan this QR code and remind me at 5"]) assert.equal(parseCodeRequest(ask), null, ask);
  assert.equal(parseQrRequest("scan this QR code"), null); assert.equal(routeOf("make a QR code for my wifi"), "qr");
});

test("the chat is told what kind it is and never what it holds; a child only makes codes", () => {
  for (const kind of Object.keys(NAMES)) assert.match(codeAnswer([{ kind, main: "SECRET" }]), /^That (?:code|is the number)/, kind); assert.doesNotMatch(Object.keys(NAMES).map(kind => codeAnswer([{ kind, main: "SECRET" }])).join(), /SECRET/);
  assert.match(codeAnswer([]), /no code/); assert.match(codeAnswer(null), /Choose a photo/); assert.match(codeAnswer([{}, {}]), /more than one/);
  const app = read("app.js"); assert.match(app, /reads:childHere\?null:/); assert.match(app, /parseCutRequest\(said,\{photo:true\}\),parseCodeRequest\]/); assert.match(app, /problem\|\|codeAnswer\(got\?\.found\),"qr"/);
});

test("everything she and the page say has its translation", () => {
  const packs = ["de", "es", "fr", "it", "pt"].map(code => [code, read(`lang/${code}.mjs`)]), texts = new Set(Object.values(NAMES));
  for (const [, text] of (read("code-read.mjs") + read("code-view.mjs")).matchAll(/"([A-Z][^"\\]*)"/g)) if (!/^(?:[A-Z]+|Authenticator|INR|QRCode|Files|ISBN|Escape|QRCode|EANUPC|DOMException|NotFoundError)$/.test(text)) texts.add(text);
  assert.ok(texts.size > 75, String(texts.size));
  for (const text of texts) for (const [code, pack] of packs) assert.ok(pack.includes(`\n  ${JSON.stringify(text)}:`), `${code}: ${text}`);
});
