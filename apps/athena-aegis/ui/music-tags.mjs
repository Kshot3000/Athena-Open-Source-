/**
 * MUSIC-2: reads who made a song and its cover out of the file itself: ID3
 * (MP3, WAV and AIFF often carry it too), FLAC, Ogg and MP4. Nothing is looked
 * up anywhere. Files come from strangers, so every length is checked and
 * anything odd simply gives less.
 *
 * readTags(bytes) gives { title, artist, album, cover: { type, data } | null }.
 */
const LATIN = new TextDecoder("windows-1252"), UTF8 = new TextDecoder(), COVER_LIMIT = 12 * 1024 * 1024;
const tidy = text => String(text ?? "").replace(/\0[\s\S]*$/, "").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
const u32 = (b, i) => ((b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0), le32 = (b, i) => ((b[i + 3] << 24 | b[i + 2] << 16 | b[i + 1] << 8 | b[i]) >>> 0), u24 = (b, i) => b[i] << 16 | b[i + 1] << 8 | b[i + 2], small = (b, i) => (b[i] & 127) << 21 | (b[i + 1] & 127) << 14 | (b[i + 2] & 127) << 7 | b[i + 3] & 127;
const name4 = (b, i, n = 4) => String.fromCharCode(...b.subarray(i, i + n));
/** Only pictures a page can draw, told by their first bytes and not by their label. */
function picture(data) {
  if (!data || data.length < 100 || data.length > COVER_LIMIT) return null; const type = data[0] === 0xff && data[1] === 0xd8 ? "image/jpeg" : u32(data, 0) === 0x89504e47 ? "image/png" : name4(data, 0) === "RIFF" && name4(data, 8) === "WEBP" ? "image/webp" : name4(data, 0, 3) === "GIF" ? "image/gif" : "";
  return type ? { type, data } : null;
}

function words(b) { // one text of an ID3 frame, its first byte says how it is written
  const [kind] = b, text = b.subarray(1); if (kind === 0) return tidy(LATIN.decode(text)); if (kind === 3) return tidy(UTF8.decode(text));
  const big = kind === 2 && !(text[0] === 0xff && text[1] === 0xfe) || text[0] === 0xfe && text[1] === 0xff, from = text[0] === 0xff && text[1] === 0xfe || text[0] === 0xfe && text[1] === 0xff ? 2 : 0; return tidy(new TextDecoder(big ? "utf-16be" : "utf-16le").decode(text.subarray(from, text.length - (text.length - from) % 2)));
}
function id3(b, from = 0) {
  const tags = {}, version = b[from + 3], flags = b[from + 5]; if (version < 2 || version > 4) return tags; let end = Math.min(b.length, from + 10 + small(b, from + 6)), i = from + 10;
  if (flags & 0x80 && version < 4) { const plain = new Uint8Array(end - i); let n = 0; for (let k = i; k < end; k++) { plain[n++] = b[k]; if (b[k] === 0xff && b[k + 1] === 0) k++; } b = plain.subarray(0, n); i = 0; end = n; }
  if (flags & 0x40 && version > 2) i += version === 4 ? small(b, i) : u32(b, i) + 4;
  const head = version === 2 ? 6 : 10, wanted = { TIT2: "title", TT2: "title", TPE1: "artist", TP1: "artist", TALB: "album", TAL: "album" };
  while (i + head < end) {
    const id = name4(b, i, version === 2 ? 3 : 4); if (!/^[A-Z0-9]{3,4}$/.test(id)) break; const size = version === 2 ? u24(b, i + 3) : version === 4 ? small(b, i + 4) : u32(b, i + 4); if (!size || i + head + size > end) break;
    let part = b.subarray(i + head, i + head + size); if (version === 4 && b[i + 9] & 2) part = part.filter((v, k) => !(v === 0 && part[k - 1] === 0xff)); if (version === 4 && b[i + 9] & 1) part = part.subarray(4);
    if (wanted[id]) tags[wanted[id]] ??= words(part);
    else if (id === "APIC" || id === "PIC") {
      let at = 1; if (id === "PIC") at = 4; else { while (at < part.length && part[at]) at++; at++; } const front = part[at] === 3; at++; const wide = part[0] === 1 || part[0] === 2;
      if (wide) { while (at + 1 < part.length && (part[at] || part[at + 1])) at += 2; at += 2; } else { while (at < part.length && part[at]) at++; at++; } const cover = picture(part.slice(at)); if (cover && (front || !tags.cover)) tags.cover = cover;
    }
    i += head + size;
  }
  return tags;
}
function comments(b, i, end) { // the way FLAC, Ogg Vorbis and Opus write them
  const tags = {}; if (i + 8 > end) return tags; i += 4 + le32(b, i); if (i + 4 > end) return tags; let count = le32(b, i); i += 4;
  while (count-- > 0 && i + 4 <= end) { const size = le32(b, i); i += 4; if (size > end - i) break; const line = b.subarray(i, i + size), cut = line.indexOf(61); i += size; if (cut < 1 || cut > 40) continue; const key = name4(line, 0, cut).toLowerCase(); if (["title", "artist", "album"].includes(key)) tags[key] ??= tidy(UTF8.decode(line.subarray(cut + 1))); else if (key === "metadata_block_picture" && size < COVER_LIMIT) { try { const text = atob(UTF8.decode(line.subarray(cut + 1))); tags.cover ??= flacPicture(Uint8Array.from(text, c => c.charCodeAt(0))); } catch { /* Not a picture after all. */ } } }
  return tags;
}
function flacPicture(b) { let i = 4; i += 4 + u32(b, i); i += 4 + u32(b, i) + 16; const size = u32(b, i); return i + 4 + size <= b.length ? picture(b.slice(i + 4, i + 4 + size)) : null; }
function flac(b) {
  let tags = {}, cover = null, i = 4; while (i + 4 < b.length) { const kind = b[i] & 127, last = b[i] & 128, size = u24(b, i + 1), end = i + 4 + size; if (end > b.length) break; if (kind === 4) tags = comments(b, i + 4, end); if (kind === 6) cover ??= flacPicture(b.subarray(i + 4, end)); if (last) break; i = end; } return { ...tags, cover: cover ?? tags.cover };
}
function ogg(b) { // joins the pages of the second packet
  const parts = []; let i = 0, packet = 0; while (i + 27 < b.length && name4(b, i) === "OggS" && packet < 2) { const n = b[i + 26]; let at = i + 27 + n; for (let k = 0; k < n; k++) { const size = b[i + 27 + k]; if (packet === 1) parts.push(b.subarray(at, at + size)); at += size; if (size < 255) packet++; if (packet > 1) break; } i = i + 27 + n + b.subarray(i + 27, i + 27 + n).reduce((sum, v) => sum + v, 0); }
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0)); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; } const from = name4(all, 0, 8) === "OpusTags" ? 8 : name4(all, 1, 6) === "vorbis" ? 7 : -1; return from < 0 ? {} : comments(all, from, all.length);
}
function mp4(b) {
  const tags = {}, inside = (from, end, path) => { let i = from; while (i + 8 <= end) { let size = u32(b, i); const id = name4(b, i + 4); if (size === 0) size = end - i; if (size === 1) { size = u32(b, i + 8) * 2 ** 32 + u32(b, i + 12); if (size > end - i) return; if (id === "mdat" || id === "free") { i += size; continue; } return; } if (size < 8 || i + size > end) return; visit(id, i + 8, i + size, path); i += size; } };
  const visit = (id, from, end, path) => {
    if (!path && id === "moov" || path === "moov" && id === "udta" || path === "udta" && id === "meta" || path === "meta" && id === "ilst") return inside(id === "meta" ? from + 4 : from, end, id);
    if (path !== "ilst") return; const key = { "©nam": "title", "©ART": "artist", "©alb": "album", covr: "cover" }[id]; if (!key || name4(b, from + 4) !== "data") return; const data = b.subarray(from + 16, Math.min(end, from + u32(b, from))); if (key === "cover") tags.cover ??= picture(data.slice()); else tags[key] ??= tidy(UTF8.decode(data));
  };
  inside(0, b.length, ""); return tags;
}
export function readTags(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes); let tags = {};
  try {
    const head = b.length > 32 ? name4(b, 0) : "";
    if (head.startsWith("ID3")) { tags = id3(b); const after = 10 + small(b, 6); if (name4(b, after) === "fLaC") tags = { ...flac(b.subarray(after)), ...tags }; }
    else if (head === "fLaC") tags = flac(b); else if (head === "OggS") tags = ogg(b); else if (name4(b, 4) === "ftyp") tags = mp4(b);
    else if (head === "RIFF") { let i = 12; while (i + 8 < b.length) { const size = le32(b, i + 4); if (/^id3 $/i.test(name4(b, i)) && name4(b, i + 8, 3) === "ID3") { tags = id3(b, i + 8); break; } i += 8 + size + size % 2; } }
  } catch { tags = {}; }
  return { title: tags.title ?? "", artist: tags.artist ?? "", album: tags.album ?? "", cover: tags.cover ?? null };
}
