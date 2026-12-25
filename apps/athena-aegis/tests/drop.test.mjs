// DROP-1: what a dropped file is, where it goes, and that Windows hands it over at all.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dropWords, filesOf, kindOf, planDrop } from "../ui/drop.mjs";

const file = (name, type = "") => ({ name, type });

test("each kind of file goes where its button would have put it", () => {
  for (const [name, type, to] of [["lease.pdf", "application/pdf", "document"], ["notes.md", "", "document"], ["report.docx", "", "document"], ["table.csv", "text/csv", "document"], ["page.svg", "image/svg+xml", "document"],
    ["garden.JPG", "", "photo"], ["shot.png", "image/png", "photo"], ["song.mp3", "audio/mpeg", "songs"], ["voice.opus", "", "songs"], ["room.ply", "", "scan"], ["film.mp4", "video/mp4", "nowhere"], ["setup.exe", "", "nowhere"], ["sheet.xlsx", "", "sheet"], ["slides.pptx", "", "nowhere"]])
    assert.equal(planDrop([file(name, type)]).to, to, name);
  assert.equal(planDrop([]).to, "nowhere");
});

test("several songs play, and several files wait in the list to be chosen", () => {
  assert.equal(planDrop([file("a.mp3"), file("b.flac")]).to, "songs");
  assert.equal(planDrop([file("a.pdf"), file("b.jpg")]).to, "list");
  assert.equal(planDrop([file("a.mp4"), file("b.zip")]).to, "nowhere");
  assert.equal(kindOf(file("no-ending")), "document", "its content decides, when it is read");
});

test("the words before the drop follow what the system tells", () => {
  assert.equal(dropWords(["image/png"])[0], "Drop your photo"); assert.equal(dropWords(["audio/mpeg", "audio/flac"])[0], "Drop your music");
  assert.equal(dropWords(["image/png", "image/png"])[0], "Drop your files"); assert.equal(dropWords([""])[0], "Drop it here"); assert.equal(dropWords([])[0], "Drop it here");
});

test("the files inside a dropped folder are found, and told apart by their folder", async () => {
  const leaf = (name, path) => ({ isFile: true, fullPath: path, file: done => done({ name }) });
  const folder = (...inside) => ({ isDirectory: true, createReader: () => { const parts = [inside, []]; return { readEntries: done => done(parts.shift()) }; } });
  const item = entry => ({ kind: "file", webkitGetAsEntry: () => entry });
  const found = await filesOf({ items: [item(folder(leaf("a.md", "/Trip/a.md"), folder(leaf("a.md", "/Trip/old/a.md"))))], files: [{ name: "Trip" }] });
  assert.deepEqual(found.map(one => one.webkitRelativePath), ["Trip/a.md", "Trip/old/a.md"]);
  assert.deepEqual(await filesOf({ items: [item({ isFile: true })], files: [{ name: "a.pdf" }] }), [{ name: "a.pdf" }]);
});

test("Windows leaves drops to the page, or none would arrive", () => {
  const { app } = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
  assert.equal(app.windows.find(window => window.label === "main").dragDropEnabled, false);
});
