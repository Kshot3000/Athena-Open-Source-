import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEta, createPacks, packReady, packText, percent, progressText, readPack, sizeText, starterLeft, timeText } from "../ui/packs.mjs";

const row = (extra = {}) => ({ id: "voice-kokoro", kind: "voice", title: "Athena's voice", model: null, starter: true,
  license: "Apache-2.0", state: "missing", bytes_done: 0, bytes_total: 366_000_000, active: false, ...extra });

test("a pack row is read strictly", () => {
  assert.equal(readPack(row()).total, 366_000_000);
  for (const bad of [null, {}, row({ state: "ok" }), row({ bytes_total: 0 }), row({ bytes_done: -1 }), row({ title: 4 }), row({ bytes_done: "9" })])
    assert.equal(readPack(bad), null);
  assert.equal(readPack(row({ bytes_done: 9e9 })).done, 366_000_000, "never more than all of it");
});

test("the words say what is on the PC and what is not", () => {
  assert.equal(packText(readPack(row())), "Not on this PC yet · 366 MB to download");
  assert.equal(packText(readPack(row()), "phone"), "Not on this phone yet · 366 MB to download");
  assert.equal(packText(readPack(row({ state: "partial", bytes_done: 183_000_000 }))), "Paused at 50% of 366 MB");
  assert.equal(packText(readPack(row({ state: "ready", bytes_done: 366_000_000 }))), "On this PC · 366 MB");
  assert.equal(packText(readPack(row({ state: "installed" }))), "Came with Athena.");
  assert.ok(packReady(readPack(row({ state: "installed" }))) && !packReady(readPack(row({ state: "partial" }))) && !packReady(null));
  assert.equal(sizeText(2_740_937_888), "2.7 GB");
  assert.equal(sizeText(687), "1 MB");
  assert.equal(percent(999, 1000), 99, "100% only when all of it is here");
});

test("what is left counts only starter packs that are not ready", () => {
  const packs = [row({ bytes_done: 66_000_000, state: "partial" }), row({ id: "big", starter: false }), row({ id: "b", state: "installed" })].map(readPack);
  assert.equal(starterLeft(packs), 300_000_000);
});

test("time left comes from measured progress and never from nothing", () => {
  let at = 0;
  const eta = createEta(() => at);
  const total = 1000;
  assert.equal(eta({ done: 0, total, phase: "downloading" }), null);
  at = 1000; assert.equal(eta({ done: 100, total, phase: "downloading" }), null, "too early to say");
  at = 5000; assert.equal(eta({ done: 500, total, phase: "downloading" }), 5);
  at = 6000; assert.equal(eta({ done: 500, total, phase: "waiting" }), null);
  assert.equal(timeText(null), "");
  assert.equal(timeText(59), "less than a minute left");
  assert.equal(timeText(60), "about 1 minute left");
  assert.equal(timeText(7300), "about 2 hours left");
  assert.equal(progressText({ done: 5e8, total: 1e9, phase: "downloading" }, 120), "50% · 500 MB of 1.0 GB · about 2 minutes left");
  assert.match(progressText({ done: 5e8, total: 1e9, phase: "waiting" }), /dropped at 500 MB of 1\.0 GB/);
});

test("the screen names a pack by id and nothing else", async () => {
  const calls = [];
  class Channel { }
  const api = createPacks({ Channel, invoke: async (command, args) => {
    calls.push([command, args]);
    if (command === "pack_list") return [row(), { junk: true }];
    if (command === "pack_download") {
      args.onProgress.onmessage({ id: "other", phase: "downloading", bytes_done: 1, bytes_total: 2 });
      args.onProgress.onmessage({ id: "voice-kokoro", phase: "downloading", bytes_done: 10, bytes_total: 20 });
      return row({ state: "ready", bytes_done: 366_000_000 });
    }
    return row();
  } });
  assert.equal((await api.list()).length, 1);
  const seen = [];
  assert.equal((await api.download("voice-kokoro", event => seen.push(event))).state, "ready");
  assert.deepEqual(seen, [{ phase: "downloading", done: 10, total: 20 }]);
  await api.pause(); await api.remove("voice-kokoro");
  assert.deepEqual(calls.map(c => c[0]), ["pack_list", "pack_download", "pack_pause", "pack_remove"]);
  assert.deepEqual(Object.keys(calls[1][1]), ["id", "onProgress"]);
  const preview = createPacks(undefined);
  assert.deepEqual(await preview.list(), []);
  await assert.rejects(preview.download("voice-kokoro"), /installed Athena app/);
});

test("no address, path or hash lives on the screen's side", () => {
  const code = readFileSync(new URL("../ui/packs.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(code, /https?:|sha256|innerHTML|fetch\(/);
});
