/**
 * MUSIC-2: the owner's own songs: files they choose or drop, and the one folder
 * they gave her on a PC. Names, makers and covers are read out of the files,
 * one after another and only for songs that are on screen. Nothing is copied
 * or sent, and nothing is looked up.
 */
import { songName } from "./music-source.mjs";
import { readTags } from "./music-tags.mjs";

const HEAD = 2 * 1024 * 1024, WHOLE = 40 * 1024 * 1024, COVER = 192;
export const isSong = file => /^audio\//.test(file.type ?? "") || /\.(?:mp3|m4a|aac|flac|wav|ogg|oga|opus|weba|webm)$/i.test(file.name ?? "");
const plain = text => String(text ?? "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** A song out of a file the page was handed. */
export const songOfFile = file => ({ name: songName(file.name), by: "", file, head: () => file.slice(0, HEAD).arrayBuffer() });
/** A song in the kept folder. Its folders are often the maker and the album. */
export function songOfFolder({ path, size, away }, read) {
  const parts = path.split("/"), file = parts.pop();
  return { name: songName(file), by: "", where: parts.slice(-2).join(" · "), path, away, file: { name: file, size, arrayBuffer: () => read(path, false) }, head: () => read(path, true) };
}
/** One letter wrong, missing, too many or two swapped; two in a long word. */
function nearly(a, b) {
  const most = Math.min(a.length, b.length) < 4 ? 0 : Math.max(a.length, b.length) > 7 ? 2 : 1; if (a === b) return true; if (Math.abs(a.length - b.length) > most || a[0] !== b[0]) return false;
  let old = [], row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) { next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], old[j - 2] + 1); } old = row; row = next; }
  return row[b.length] <= most;
}
/** Songs whose name, maker or folder holds every word asked for. */
export function findSongs(songs, asked) {
  const words = plain(asked).split(" ").filter(w => w && !/^(?:by|from|the|teh|hte|a|an|song|songs|music|album|some|my)$/.test(w)); if (!words.length || words.join("").length < 3) return [];
  const name = [], rest = []; for (const song of songs) { const title = ` ${plain(song.name)} `, all = `${title}${plain(`${song.by} ${song.album ?? ""} ${song.where ?? ""}`)} `; if (words.every(w => title.includes(` ${w} `))) name.push(song); else if (words.every(w => all.includes(` ${w} `))) rest.push(song); }
  // A name is meant before a maker: "play Hello" is one song, "play Adele" is all of hers.
  if (name.length || rest.length || words.join("").length < 5) return name.length ? name : rest;
  // "Bohemian rapsody": nothing is called that, but one name nearly is. Every word has to be nearly there, and nearly all of the name has to be asked for.
  const asks = ` ${plain(asked)} `, inside = songs.filter(song => { const title = plain(song.name); return title.split(" ").length > 2 && asks.includes(` ${title} `); }); if (inside.length) return inside;
  const near = text => { const there = plain(text).split(" ").filter(w => !/^(?:the|a|an)$/.test(w)); return there.length && there.length <= words.length + 1 && words.every(w => there.some(t => nearly(w, t))); };
  const close = songs.filter(song => near(song.name) || near(`${song.name} ${song.by}`)); return close.length ? close : songs.filter(song => song.by && near(song.by) || (song.where ?? "").split(" · ").some(near));
}

/** Make a cover small enough to keep by the hundred. */
async function shrink({ type, data }) {
  const picture = await createImageBitmap(new Blob([data], { type })), side = Math.min(picture.width, picture.height), canvas = document.createElement("canvas"); canvas.width = canvas.height = COVER;
  const pen = canvas.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, COVER, COVER); picture.close(); return canvas.toDataURL("image/webp", 0.82);
}

/** `folder(pick)`, `read(path, head)` and `forget()` are native and only on a PC. */
export function createSongs({ folder = null, read = null, forget = null, changed = () => {}, small = shrink } = {}) {
  let handed = [], kept = [], place = null; const covers = new Map(), waiting = new Set(); let busy = false;
  async function learn(song) {
    song.read = true; let bytes = new Uint8Array(await song.head()), tags = readTags(bytes);
    // Some M4A files carry their names at the very end.
    if (!tags.title && !tags.cover && /\.(?:m4a|mp4|aac)$/i.test(song.file.name ?? "") && song.file.size > bytes.length && song.file.size <= WHOLE) { bytes = new Uint8Array(await song.file.arrayBuffer()); tags = readTags(bytes); }
    if (tags.title) song.name = tags.title; song.by = tags.artist ?? ""; song.album = tags.album ?? "";
    if (tags.cover) { const key = `${song.by}|${song.album}|${tags.cover.data.length}`; if (!covers.has(key)) covers.set(key, small(tags.cover).catch(() => null)); song.cover = await covers.get(key); }
  }
  async function work() { if (busy) return; busy = true; for (const song of waiting) { waiting.delete(song); try { await learn(song); changed(song); } catch { /* It keeps the name of its file. */ } } busy = false; }
  return Object.freeze({
    get all() { return [...handed, ...kept]; }, get place() { return place; }, get canKeep() { return Boolean(folder); },
    /** Add chosen files. Gives the new songs. */
    add(files) { const songs = [...files].filter(isSong).map(songOfFile); handed = [...songs, ...handed]; return songs; },
    /** Read the kept folder, or let the owner choose one first. */
    async open(pick = false) { if (!folder) return []; const found = await folder(pick); place = found && { name: found.name, more: found.more }; const old = new Map(kept.map(song => [song.path, song])); kept = (found?.songs ?? []).map(row => old.get(row.path) ?? songOfFolder(row, read)); return kept; },
    async forget() { await forget?.(); place = null; kept = []; },
    /** Read what is written in this song's file, when its turn comes. A song that is still in the cloud is left there. */
    look(song) { if (song.read || song.away || song.piece) return; waiting.add(song); void work(); },
  });
}
