import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { packReply, packsFor, parsePackRequest } from "../ui/pack-ask.mjs";
import { readPack } from "../ui/packs.mjs";

const shipped = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs;
const list = (ready = []) => shipped.map(p => readPack({ ...p, state: ready.includes(p.id) ? "ready" : "missing", bytes_done: 0, bytes_total: p.files.reduce((n, f) => n + f.bytes, 0) }));

test("a download is asked for by its everyday name", () => {
  const get = text => parsePackRequest(text, list())?.pack?.id ?? null;
  assert.equal(parsePackRequest("download glimmer uncensored", list()), null, "the Models page asks for a grown-up first");
  assert.equal(get("Athena, download Glimmer"), "glimmer-30b");
  assert.equal(get("Can you install the big brain, please?"), "glimmer-30b");
  assert.equal(get("download more languages"), "languages-whisper-small");
  assert.equal(get("download sharper hearing"), "hearing-parakeet"); assert.equal(get("install better hearing"), "hearing-parakeet"); assert.equal(get("download hearing"), "hearing-whisper");
  assert.equal(get("Athena, download Wikipedia"), "wikipedia-simple");
  assert.equal(get("download your voice"), "voice-kokoro");
  for (const [text, id] of [["Download Qwen3.8 27B.", "qwen3.8-27b"], ["download qwen4", "qwen4-35b-a3b"], ["Download Glimmer 1.5 30B", "glimmer-30b"], ["please download gemma", "gemma-4-12b"], ["install Google's model", "gemma-4-12b"],
    ["download gpt-oss", "gpt-oss-20b"], ["download the 9b", "qwen3.5-9b"], ["download qwen", "qwen3.5-4b"]]) assert.equal(get(text), id, text);
  assert.equal(get("download painting pictures"), "pictures-flux2-klein");
  assert.equal(get("download making videos"), "videos-fastwan22"); assert.equal(get("download the video maker"), "videos-fastwan22");
  for (const text of ["download this report", "download my photos", "how do I download Glimmer?", "download glimmer wallpapers", "install Windows", "voice"]) assert.equal(get(text), null, text);
  assert.equal(parsePackRequest("what can you download?", list()).action, "list");
  assert.equal(parsePackRequest("download glimmer", []), null, "a preview without a downloader");
});

test("she says the size, what comes along, and what is already here", () => {
  const packs = list(), glimmer = packs.find(p => p.id === "glimmer-30b"), ask = { action: "get", pack: glimmer };
  assert.deepEqual(packsFor(glimmer, packs).map(p => p.id), ["glimmer-30b", "vision-glimmer-30b"]);
  assert.match(packReply(ask, packs), /17\.4 GB, with its file for seeing photos.*under Models.*under 18.*say “switch to Muse Glimmer 1\.5 30B”/s);
  assert.match(packReply(ask, packs, true), /running already/);
  const all = list(shipped.map(p => p.id));
  assert.match(packReply({ action: "get", pack: all[0] }, all), /already here/);
  assert.match(packReply({ action: "list" }, all), /already here/);
  assert.match(packReply({ action: "list" }, packs), /Glimmer.*15\.7 GB/);
});
