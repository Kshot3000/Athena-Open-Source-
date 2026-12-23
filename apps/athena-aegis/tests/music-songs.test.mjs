import test from "node:test";
import assert from "node:assert/strict";
import { createSongs, findSongs, isSong, songOfFolder } from "../ui/music-songs.mjs";
import { readTags } from "../ui/music-tags.mjs";

const text = words => new TextEncoder().encode(words), join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const u32 = n => Uint8Array.of(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255), le32 = n => u32(n).reverse(), soft = n => Uint8Array.of(n >> 21 & 127, n >> 14 & 127, n >> 7 & 127, n & 127);
const JPEG = Uint8Array.from({ length: 400 }, (_, i) => [0xff, 0xd8, 0xff, 0xe0][i] ?? i % 251);
const frame = (id, body) => join(text(id), u32(body.length), Uint8Array.of(0, 0), body);
/** An MP3 with an ID3v2.3 tag in front. */
function mp3({ title, artist, album, cover }) { const body = join(...[title && frame("TIT2", wide16(title)), artist && frame("TPE1", join(Uint8Array.of(0), text(artist))), album && frame("TALB", join(Uint8Array.of(0), text(album))), cover && frame("APIC", join(Uint8Array.of(0), text("image/jpeg\0"), Uint8Array.of(3, 0), cover))].filter(Boolean)); return join(text("ID3"), Uint8Array.of(3, 0, 0), soft(body.length), body, new Uint8Array(300)); }
function wide16(words) { const out = new Uint8Array(3 + words.length * 2); out.set([1, 0xff, 0xfe]); for (let i = 0; i < words.length; i++) { const c = words.charCodeAt(i); out[3 + 2 * i] = c & 255; out[4 + 2 * i] = c >> 8; } return out; }
/** A FLAC file with its comments. */
function flac(rows) { const lines = rows.map(row => { const b = text(row); return join(le32(b.length), b); }), body = join(le32(4), text("test"), le32(rows.length), ...lines), block = (kind, data, last) => join(Uint8Array.of(kind | (last ? 128 : 0), data.length >> 16, data.length >> 8 & 255, data.length & 255), data); return join(text("fLaC"), block(0, new Uint8Array(34)), block(4, body, true), new Uint8Array(200)); }

test("names, makers and covers are read out of the files", () => {
  const tags = readTags(mp3({ title: "Für Élise 夜", artist: "Test Person", album: "Album", cover: JPEG })); assert.deepEqual([tags.title, tags.artist, tags.album, tags.cover.type, tags.cover.data.length], ["Für Élise 夜", "Test Person", "Album", "image/jpeg", 400]);
  const plain = readTags(flac(["TITLE=Morning", "ARTIST=Somebody", "ALBUM=Days"])); assert.deepEqual([plain.title, plain.artist, plain.album], ["Morning", "Somebody", "Days"]);
});

test("a damaged file gives less, never an error or a wait", () => {
  const whole = [mp3({ title: "One", artist: "Two", cover: JPEG }), flac(["TITLE=One"])]; let seed = 5; const roll = n => (seed = seed * 48271 % 2147483647) % n, began = Date.now();
  for (const file of whole) for (let i = 0; i < 400; i++) { const bad = file.slice(0, 1 + roll(file.length)); for (let k = 0; k < 6; k++) bad[roll(bad.length)] = roll(256); const tags = readTags(bad); assert.equal(typeof tags, "object"); assert.ok((tags.title ?? "").length <= 160); }
  assert.deepEqual([readTags(new Uint8Array()).title ?? "", readTags(new Uint8Array(5000)).cover ?? null], ["", null]); assert.ok(Date.now() - began < 5000);
});

test("songs are found by name first, then by maker or folder", () => {
  const read = async () => new ArrayBuffer(0), songs = ["Adele/25/01 - Hello.mp3", "Adele/21/02 - Someone Like You.mp3", "Beyoncé/Lemonade/03 - Hold Up.flac", "Lionel Richie/Best/04 - Hello.mp3"].map(path => songOfFolder({ path, size: 5, away: false }, read)); assert.equal(songs[0].name, "Hello"); assert.equal(songs[0].where, "Adele · 25");
  const names = asked => findSongs(songs, asked).map(s => s.path.split("/")[0]); assert.deepEqual(names("hello"), ["Adele", "Lionel Richie"]); assert.deepEqual(names("Hello by Adele"), ["Adele"]); assert.deepEqual(names("adele"), ["Adele", "Adele"]); assert.deepEqual(names("some beyonce songs"), ["Beyoncé"]);
  for (const nothing of ["chess", "the news", "a", "hell", "my music"]) assert.deepEqual(names(nothing), [], nothing); assert.ok(isSong({ name: "x.FLAC" }) && isSong({ type: "audio/mpeg" }) && !isSong({ name: "x.txt", type: "text/plain" }));
});

test("the folder is read by its own paths, one file at a time, and songs in the cloud are left there", async () => {
  const asked = [], bytes = mp3({ title: "Hello", artist: "Adele", album: "25", cover: JPEG }); let kept = null, seen = 0, painted = 0, open = 0;
  const songs = createSongs({ folder: async pick => { if (pick) kept = { name: "Music", songs: [{ path: "a/1.mp3", size: 9, away: false }, { path: "a/2.mp3", size: 9, away: true }, { path: "a/3.mp3", size: 9, away: false }], more: false }; return kept; }, read: async (path, head) => { asked.push([path, head]); open++; assert.equal(open, 1, "one at a time"); await null; open--; return bytes.buffer; }, forget: async () => { kept = null; }, changed: () => seen++, small: async () => { painted++; return "data:,"; } });
  assert.deepEqual(await songs.open(), []); assert.equal(songs.place, null); const list = await songs.open(true); assert.equal(list.length, 3); assert.equal(songs.place.name, "Music");
  for (const song of list) songs.look(song); await new Promise(done => setTimeout(done, 20)); assert.deepEqual(asked, [["a/1.mp3", true], ["a/3.mp3", true]]); assert.equal(seen, 2); assert.equal(list[0].by, "Adele"); assert.equal(list[0].cover, "data:,"); assert.equal(painted, 1, "one album, one small picture"); assert.equal(list[1].name, "2");
  const again = await songs.open(); assert.equal(again[0], list[0], "what was read stays"); await songs.forget(); assert.deepEqual([songs.all.length, songs.place], [0, null]);
});
