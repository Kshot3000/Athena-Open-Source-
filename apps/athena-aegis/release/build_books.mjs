// BOOKS-1: the four books that come with Athena, made small enough to ship.
//
//   NODE_PATH=$(npm root -g) node release/build_books.mjs <folder with the checkouts> [ui/vendor/books]
//
// The folder holds the source of each book from https://github.com/standardebooks,
// checked out at the commit named below, in a folder of the same name. Not a word
// of a book is changed. Left out are its style sheets, which Athena does not use,
// and its pictures are made smaller, black ink on white paper. The same input gives the same words again.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
const { chromium } = createRequire(import.meta.url)("playwright");

const BOOKS = [
  { id: "christmas-carol", title: "A Christmas Carol", author: "Charles Dickens", from: "charles-dickens_a-christmas-carol", commit: "c869b75c7c9c89bb5dcc26cfea1f819dd57709f2" },
  { id: "alice", title: "Alice’s Adventures in Wonderland", author: "Lewis Carroll", from: "lewis-carroll_alices-adventures-in-wonderland_john-tenniel", commit: "22e95777836f210049106f953983af7fc13cf40a" },
  { id: "wizard-of-oz", title: "The Wonderful Wizard of Oz", author: "L. Frank Baum", from: "l-frank-baum_the-wonderful-wizard-of-oz", commit: "d302aeba0373fcef5224c12e36728c477f22fbb8" },
  { id: "sherlock-holmes", title: "The Adventures of Sherlock Holmes", author: "Arthur Conan Doyle", from: "arthur-conan-doyle_the-adventures-of-sherlock-holmes", commit: "c01033faf1a518ce2d24cc1bfa0f7b96c6a370a4" },
];
const [source, out = new URL("../ui/vendor/books", import.meta.url).pathname] = process.argv.slice(2);
if (!source) throw new Error("Name the folder with the checkouts.");
mkdirSync(out, { recursive: true });

const every = folder => readdirSync(folder).sort().flatMap(name => { const path = join(folder, name); return statSync(path).isDirectory() ? every(path) : [path]; });
/** A zip file, with every date the same. */
function zip(files) {
  const parts = [], list = []; let at = 0;
  for (const [name, body, stored] of files) {
    const title = Buffer.from(name), packed = stored ? body : deflateRawSync(body, { level: 9 }), head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0); head.writeUInt16LE(0x800, 2); head.writeUInt16LE(stored ? 0 : 8, 4); head.writeUInt16LE(0, 6); head.writeUInt16LE(0x21, 8);
    head.writeUInt32LE(crc32(body), 10); head.writeUInt32LE(packed.length, 14); head.writeUInt32LE(body.length, 18); head.writeUInt16LE(title.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), head, title, packed);
    const tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10);
    // The central list repeats the head with a few more fields, all of them zero.
    list.push(Buffer.from("PK\x01\x02\x14\0", "latin1"), head, tail, title);
    at += 30 + title.length + packed.length;
  }
  const index = Buffer.concat(list), end = Buffer.alloc(22); end.write("PK\x05\x06", "latin1"); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(index.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, index, end]);
}

const browser = await chromium.launch(), page = await browser.newPage();
const smaller = async (bytes, type, width, height, quality) => Buffer.from(await page.evaluate(async ([data, width, height, quality]) => {
  const picture = new Image(); picture.src = data; await picture.decode();
  const scale = Math.min(width / picture.naturalWidth, height / picture.naturalHeight), canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.naturalWidth * scale); canvas.height = Math.round(picture.naturalHeight * scale);
  const pen = canvas.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", quality).split(",")[1];
}, [`data:${type};base64,${bytes.toString("base64")}`, width, height, quality]), "base64");

const made = [];
for (const book of BOOKS) {
  const root = join(source, book.from), commit = execFileSync("git", ["-C", root, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
  if (commit !== book.commit) throw new Error(`${book.from} is at ${commit}, not ${book.commit}.`);
  const files = []; let cover;
  for (const path of every(join(root, "src"))) {
    let name = relative(join(root, "src"), path), body = readFileSync(path);
    if (name === "mimetype" || name.endsWith(".css")) continue;
    if (name.endsWith("/cover.svg")) { cover = await smaller(body, "image/svg+xml", 360, 540, .8); name = name.replace(/svg$/, "webp"); body = cover; }
    else if (/\/illustration-[^/]*\.svg$/.test(name)) { body = await smaller(body, "image/svg+xml", 700, 700, .5); name = name.replace(/svg$/, "webp"); }
    else if (/\.(?:xhtml|opf|xml)$/.test(name)) {
      let text = body.toString("utf8").replace(/((?:cover|illustration-[\w-]+)\.)svg/g, "$1webp").replace(/[ \t]*<link [^>]*rel="stylesheet"[^>]*\/>\n?/g, "").replace(/[ \t]*<item [^>]*media-type="text\/css"[^>]*\/>\n?/g, "");
      text = text.replace(/<item [^>]*\.webp"[^>]*>/g, item => item.replace("image/svg+xml", "image/webp")); body = Buffer.from(text);
    }
    files.push([name, body]);
  }
  const packed = zip([["mimetype", Buffer.from("application/epub+zip"), true], ...files]);
  writeFileSync(join(out, `${book.id}.epub`), packed); writeFileSync(join(out, `${book.id}.webp`), cover);
  made.push({ ...book, from: `https://github.com/standardebooks/${book.from}`, bytes: packed.length, sha256: createHash("sha256").update(packed).digest("hex") });
  console.log(book.id, packed.length, cover.length);
}
writeFileSync(join(out, "books.json"), `${JSON.stringify(made, null, 2)}\n`);
await browser.close();
