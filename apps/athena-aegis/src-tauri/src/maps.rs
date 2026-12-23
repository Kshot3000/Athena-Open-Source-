//! OFFLINE-2: street maps kept on this device.
//!
//! The world map is one public file, 134 GB, made by Protomaps from
//! OpenStreetMap. Its directory says where every tile is, so an area is
//! fetched by asking only for its own bytes. This module plans an area (its
//! size is exact and shown first), fetches it, keeps it as one file, and
//! lists its names so places can be found with no internet.

use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

pub const WORLD: &str = "https://s3.us-west-2.amazonaws.com/us-west-2.opendata.source.coop/protomaps/openstreetmap/v4.pmtiles";
/// The whole world down to this zoom comes along with the first area.
pub const WORLD_ZOOM: u8 = 5;
const MAX_AREA: u64 = 600_000_000;
const MAGIC: &[u8; 8] = b"ATHMAP01";

/// One run of tiles: the first tile's number, how many share the bytes (0
/// means the bytes are another directory), and where they are.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub struct Entry { pub tile: u64, pub run: u32, pub at: u64, pub bytes: u32 }

pub(crate) fn number(raw: &[u8], i: &mut usize) -> Option<u64> {
    let (mut out, mut shift) = (0u64, 0);
    loop {
        let byte = *raw.get(*i)?;
        *i += 1;
        out |= u64::from(byte & 127).checked_shl(shift)?;
        if byte < 128 { return Some(out); }
        shift += 7;
        if shift > 63 { return None; }
    }
}

pub fn unzip(raw: &[u8]) -> Result<Vec<u8>, String> {
    let mut out = vec![];
    // No tile or directory is near this; a bomb is.
    GzDecoder::new(raw).take(64_000_000).read_to_end(&mut out).map_err(|_| "The map could not be unpacked.")?;
    Ok(out)
}

/// A PMTiles v3 directory.
fn directory(raw: &[u8]) -> Result<Vec<Entry>, String> {
    let read = || -> Option<Vec<Entry>> {
        let mut i = 0;
        let count = number(raw, &mut i)? as usize;
        if count > raw.len() { return None; }
        let mut list = vec![Entry { tile: 0, run: 0, at: 0, bytes: 0 }; count];
        let mut tile = 0u64;
        for e in &mut list { tile = tile.checked_add(number(raw, &mut i)?)?; e.tile = tile; }
        for e in &mut list { e.run = u32::try_from(number(raw, &mut i)?).ok()?; }
        for e in &mut list { e.bytes = u32::try_from(number(raw, &mut i)?).ok()?; }
        for n in 0..count {
            let at = number(raw, &mut i)?;
            list[n].at = if at == 0 && n > 0 { list[n - 1].at.checked_add(u64::from(list[n - 1].bytes))? } else { at.checked_sub(1)? };
        }
        Some(list)
    };
    read().ok_or_else(|| "The map's directory could not be read.".into())
}

fn covering(list: &[Entry], tile: u64) -> Option<Entry> {
    let e = *list.get(list.partition_point(|e| e.tile <= tile).checked_sub(1)?)?;
    (e.run == 0 || tile < e.tile + u64::from(e.run)).then_some(e)
}

/// A tile's number: zoom by zoom, along a Hilbert curve.
pub fn tile_number(z: u8, x: u32, y: u32) -> u64 {
    let (mut x, mut y, mut d) = (u64::from(x), u64::from(y), 0u64);
    let mut s = (1u64 << z) / 2;
    while s > 0 {
        let (rx, ry) = (u64::from(x & s > 0), u64::from(y & s > 0));
        d += s * s * ((3 * rx) ^ ry);
        x &= s - 1;
        y &= s - 1;
        if ry == 0 { if rx == 1 { x = s - 1 - x; y = s - 1 - y; } std::mem::swap(&mut x, &mut y); }
        s /= 2;
    }
    ((1u64 << (2 * u32::from(z))) - 1) / 3 + d
}

/// A named square of the map around a point.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Area { pub id: String, pub name: String, pub lat: f64, pub lon: f64, pub km: f64, pub zoom: u8 }

impl Area {
    pub fn check(&self) -> Result<(), String> {
        let fine = !self.id.is_empty() && self.id.len() <= 40 && self.id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
            && !self.name.trim().is_empty() && self.name.chars().count() <= 80 && self.lat.abs() <= 84.0 && self.lon.abs() <= 180.0
            && (1.0..=100.0).contains(&self.km) && (10..=15).contains(&self.zoom) && self.id != "world";
        fine.then_some(()).ok_or_else(|| "That is not an area Athena can keep.".into())
    }
    /// West, south, east, north.
    pub fn bounds(&self) -> [f64; 4] {
        let (dy, dx) = (self.km / 110.57, self.km / (111.32 * self.lat.to_radians().cos()));
        [(self.lon - dx).max(-180.0), (self.lat - dy).max(-85.0), (self.lon + dx).min(180.0), (self.lat + dy).min(85.0)]
    }
    pub fn tiles(&self) -> Vec<(u8, u32, u32)> {
        let [w, s, e, n] = self.bounds();
        (WORLD_ZOOM + 1..=self.zoom).flat_map(|z| {
            let size = f64::from(1u32 << z);
            let last = (1u32 << z) - 1;
            let column = |lon: f64| (((lon + 180.0) / 360.0 * size) as u32).min(last);
            let row = |lat: f64| (((1.0 - lat.to_radians().tan().asinh() / std::f64::consts::PI) / 2.0 * size) as u32).min(last);
            let (x0, x1, y0, y1) = (column(w), column(e), row(n), row(s));
            (x0..=x1).flat_map(move |x| (y0..=y1).map(move |y| (z, x, y)))
        }).collect()
    }
}
fn world_tiles() -> Vec<(u8, u32, u32)> { (0..=WORLD_ZOOM).flat_map(|z| { let n = 1u32 << z; (0..n).flat_map(move |x| (0..n).map(move |y| (z, x, y))) }).collect() }

/// What to fetch for an area: the bytes in the world file, in its order.
#[derive(Clone, Debug)]
pub struct Plan { pub entries: Vec<Entry>, pub bytes: u64, data: u64, version: String }

pub struct Online { client: reqwest::Client, address: String }

impl Online {
    pub fn new(address: &str) -> Result<Self, String> {
        let client = reqwest::Client::builder().connect_timeout(std::time::Duration::from_secs(20)).read_timeout(std::time::Duration::from_secs(40))
            .redirect(reqwest::redirect::Policy::none()).build().map_err(|e| e.to_string())?;
        Ok(Self { client, address: address.into() })
    }
    /// Some bytes of the world file, and which version of it they are from.
    async fn bytes(&self, at: u64, count: u64, version: Option<&str>) -> Result<(Vec<u8>, String), String> {
        let url = reqwest::Url::parse(&self.address).map_err(|e| e.to_string())?;
        let mut last = String::new();
        for wait in [0u64, 2, 6] {
            if wait > 0 { tokio::time::sleep(std::time::Duration::from_secs(wait)).await; }
            crate::went_online::leaving(&url)?;
            let mut ask = self.client.get(url.clone()).header("Range", format!("bytes={at}-{}", at + count - 1));
            if let Some(v) = version { ask = ask.header("If-Match", v); }
            let reply = match ask.send().await { Ok(r) => r, Err(_) => { last = "The map server could not be reached. Check the internet connection.".into(); continue; } };
            if reply.status().as_u16() == 412 { return Err("The world map was just updated. Choose the area again.".into()); }
            if reply.status().as_u16() != 206 { last = format!("The map server answered {}.", reply.status().as_u16()); continue; }
            let from = reply.headers().get("etag").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
            match reply.bytes().await { Ok(b) if b.len() as u64 == count => return Ok((b.to_vec(), from)), _ => last = "The connection dropped while fetching the map.".into() }
        }
        Err(last)
    }

    /// Look up an area, or the world, in the file's directory.
    pub async fn plan(&self, area: Option<&Area>) -> Result<Plan, String> {
        let (head, version) = self.bytes(0, 16_384, None).await?;
        if head.get(..8) != Some(b"PMTiles\x03") || head[97] != 2 || head[98] != 2 || head[99] != 1 { return Err("The world map has changed its form, so Athena cannot read it. Look for an update.".into()); }
        let field = |n: usize| u64::from_le_bytes(head[8 + n * 8..16 + n * 8].try_into().unwrap());
        let (root_at, root_bytes, leaves, data) = (field(0) as usize, field(1) as usize, field(4), field(6));
        let root = directory(&unzip(head.get(root_at..root_at + root_bytes).ok_or("The world map's directory is too large.")?)?)?;
        let mut numbers: Vec<u64> = area.map_or_else(world_tiles, Area::tiles).into_iter().map(|(z, x, y)| tile_number(z, x, y)).collect();
        numbers.sort_unstable();
        let mut read: HashMap<u64, Vec<Entry>> = HashMap::new();
        let mut entries: Vec<Entry> = vec![];
        for tile in numbers {
            let mut found = covering(&root, tile);
            for _ in 0..3 {
                let Some(e) = found.filter(|e| e.run == 0) else { break };
                if !read.contains_key(&e.at) { read.insert(e.at, directory(&unzip(&self.bytes(leaves + e.at, u64::from(e.bytes), Some(&version)).await?.0)?)?); }
                found = covering(&read[&e.at], tile);
            }
            if let Some(e) = found.filter(|e| e.run > 0) { entries.push(Entry { tile, run: 1, ..e }); }
        }
        let bytes = entries.iter().map(|e| (e.at, u64::from(e.bytes))).collect::<HashMap<_, _>>().values().sum();
        if bytes > MAX_AREA { return Err("That area is too large. Choose a smaller one.".into()); }
        Ok(Plan { entries, bytes, data, version })
    }

    /// Fetch a planned area into one file. `progress` returns false to stop.
    pub async fn fetch(&self, plan: &Plan, area: &Area, to: &Path, mut progress: impl FnMut(u64, u64) -> bool) -> Result<(), String> {
        let disk = |_| "The map could not be saved. Is the drive full?".to_string();
        let mut wanted: Vec<(u64, u64)> = plan.entries.iter().map(|e| (e.at, u64::from(e.bytes))).collect::<HashSet<_>>().into_iter().collect();
        wanted.sort_unstable();
        // Neighbours are asked for together; a small gap is cheaper than a new request.
        let mut spans: Vec<(u64, u64)> = vec![];
        for &(at, bytes) in &wanted {
            match spans.last_mut() { Some((from, to)) if at <= *to + 20_000 && at + bytes - *from <= 4_000_000 => *to = (*to).max(at + bytes), _ => spans.push((at, at + bytes)) }
        }
        let part = to.with_extension("part");
        let done = async {
            let mut body = std::fs::File::create(&part).map_err(disk)?;
            let mut moved: HashMap<u64, u64> = HashMap::new();
            let (mut have, mut next) = (0u64, 0usize);
            for group in spans.chunks(4) {
                let mut waiting = vec![];
                for &(from, end) in group { waiting.push(self.bytes(plan.data + from, end - from, Some(&plan.version))); }
                let mut replies = Vec::with_capacity(group.len());
                let mut running: Vec<_> = waiting.into_iter().map(Box::pin).collect();
                // Four at once: poll all, keep their order.
                let results = std::future::poll_fn(|cx| {
                    use std::future::Future;
                    if replies.is_empty() { replies.resize_with(running.len(), || None); }
                    let mut open = false;
                    for (i, f) in running.iter_mut().enumerate() { if replies[i].is_none() { match f.as_mut().poll(cx) { std::task::Poll::Ready(r) => replies[i] = Some(r), std::task::Poll::Pending => open = true } } }
                    if open { std::task::Poll::Pending } else { std::task::Poll::Ready(std::mem::take(&mut replies)) }
                }).await;
                for (&(from, end), reply) in group.iter().zip(results) {
                    let raw = reply.expect("every reply is in")?.0;
                    while next < wanted.len() && wanted[next].0 < end {
                        let (at, bytes) = wanted[next];
                        body.write_all(&raw[(at - from) as usize..(at + bytes - from) as usize]).map_err(disk)?;
                        moved.insert(at, have);
                        have += bytes;
                        next += 1;
                    }
                }
                if !progress(have, plan.bytes) { return Err("Stopped.".to_string()); }
            }
            let entries: Vec<Entry> = plan.entries.iter().map(|e| Entry { at: moved[&e.at], ..*e }).collect();
            finish(body, &part, to, area, &entries, have)
        }.await;
        if done.is_err() { let _ = std::fs::remove_file(&part); }
        done
    }
}

#[derive(Serialize, Deserialize)]
struct Tail { area: Area, entries: Vec<(u64, u64, u32)>, names: Vec<Name> }

/// The tiles come first, then what they are, then where that begins.
fn finish(mut body: std::fs::File, part: &Path, to: &Path, area: &Area, entries: &[Entry], have: u64) -> Result<(), String> {
    let disk = |_| "The map could not be saved. Is the drive full?".to_string();
    body.flush().map_err(disk)?;
    let mut tiles = std::fs::File::open(part).map_err(disk)?;
    let deepest: HashMap<u64, (u8, u32, u32)> = if area.id == "world" { world_tiles() } else { area.tiles() }.into_iter().filter(|t| t.0 == area.zoom || area.id == "world").map(|t| (tile_number(t.0, t.1, t.2), t)).collect();
    let mut names = Names::default();
    for e in entries {
        let Some(&(z, x, y)) = deepest.get(&e.tile) else { continue };
        let mut raw = vec![0; e.bytes as usize];
        tiles.seek(SeekFrom::Start(e.at)).map_err(disk)?;
        tiles.read_exact(&mut raw).map_err(disk)?;
        names.read(&unzip(&raw)?, z, x, y, area.id == "world");
    }
    let tail = serde_json::to_vec(&Tail { area: area.clone(), entries: entries.iter().map(|e| (e.tile, e.at, e.bytes)).collect(), names: names.list() }).map_err(|e| e.to_string())?;
    body.write_all(&tail).map_err(disk)?;
    body.write_all(&have.to_le_bytes()).map_err(disk)?;
    body.write_all(MAGIC).map_err(disk)?;
    body.sync_all().map_err(disk)?;
    drop((body, tiles));
    std::fs::rename(part, to).map_err(disk)
}

/// A place in a saved map that has a name.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Name { pub name: String, pub kind: String, pub lat: f64, pub lon: f64, #[serde(default)] pub rank: u8 }

#[derive(Default)]
struct Names(BTreeMap<(String, String, i64, i64), Name>);

pub(crate) struct Wire<'a> { raw: &'a [u8], at: usize }
pub(crate) enum Field<'a> { Number(u64), Bytes(&'a [u8]), Other }
impl<'a> Wire<'a> {
    pub(crate) fn new(raw: &'a [u8]) -> Self { Self { raw, at: 0 } }
}
impl<'a> Iterator for Wire<'a> {
    type Item = (u64, Field<'a>);
    fn next(&mut self) -> Option<Self::Item> {
        if self.at >= self.raw.len() { return None; }
        let tag = number(self.raw, &mut self.at)?;
        let value = match tag & 7 {
            0 => Field::Number(number(self.raw, &mut self.at)?),
            1 => { self.at += 8; Field::Other }
            2 => { let n = number(self.raw, &mut self.at)? as usize; let from = self.at; self.at = from.checked_add(n)?; Field::Bytes(self.raw.get(from..self.at)?) }
            5 => { self.at += 4; Field::Other }
            _ => return None,
        };
        Some((tag >> 3, value))
    }
}

impl Names {
    /// The named points of interest, places and streets of one vector tile.
    fn read(&mut self, raw: &[u8], z: u8, x: u32, y: u32, world: bool) {
        for (_, layer) in Wire::new(raw).filter(|(n, _)| *n == 3) {
            let Field::Bytes(layer) = layer else { continue };
            let (mut title, mut keys, mut values, mut features, mut extent) = ("", vec![], vec![], vec![], 4096u64);
            for (n, field) in Wire::new(layer) {
                match (n, field) {
                    (1, Field::Bytes(b)) => title = std::str::from_utf8(b).unwrap_or(""),
                    (2, Field::Bytes(b)) => features.push(b),
                    (3, Field::Bytes(b)) => keys.push(std::str::from_utf8(b).unwrap_or("")),
                    (4, Field::Bytes(b)) => values.push(Wire::new(b).find_map(|(n, f)| match (n, f) { (1, Field::Bytes(s)) => std::str::from_utf8(s).ok(), _ => None }).unwrap_or("")),
                    (5, Field::Number(n)) => extent = n.max(1),
                    _ => {}
                }
            }
            let rank = match title { "places" => 0, "pois" if !world => 1, "roads" if !world => 2, _ => continue };
            for feature in features {
                let (mut tags, mut shape) = (&[][..], &[][..]);
                for (n, field) in Wire::new(feature) { match (n, field) { (2, Field::Bytes(b)) => tags = b, (4, Field::Bytes(b)) => shape = b, _ => {} } }
                let (mut i, mut name, mut english, mut kind) = (0, "", "", "");
                while let (Some(k), Some(v)) = (number(tags, &mut i), number(tags, &mut i)) {
                    let value = values.get(v as usize).copied().unwrap_or("");
                    match keys.get(k as usize).copied().unwrap_or("") { "name" => name = value, "name:en" => english = value, "kind" => kind = value, "kind_detail" if !value.is_empty() && rank != 2 => kind = value, _ => {} }
                }
                let name = if english.is_empty() { name } else { english };
                if name.is_empty() || name.len() > 160 { continue; }
                // Where it is: the first point, or a street's middle one.
                let (mut i, mut cx, mut cy, mut points) = (0, 0i64, 0i64, vec![]);
                while let Some(command) = number(shape, &mut i) {
                    if command & 7 == 7 { continue; }
                    for _ in 0..(command >> 3).min(5_000) {
                        let (Some(dx), Some(dy)) = (number(shape, &mut i), number(shape, &mut i)) else { break };
                        cx += (dx >> 1) as i64 ^ -((dx & 1) as i64);
                        cy += (dy >> 1) as i64 ^ -((dy & 1) as i64);
                        points.push((cx, cy));
                    }
                }
                let Some(&(px, py)) = points.get(points.len() / 2) else { continue };
                // Names just outside belong to the tile beside.
                if px < 0 || py < 0 || px as u64 >= extent || py as u64 >= extent { continue; }
                let size = f64::from(1u32 << z);
                let lon = (f64::from(x) + px as f64 / extent as f64) / size * 360.0 - 180.0;
                let lat = (std::f64::consts::PI * (1.0 - 2.0 * (f64::from(y) + py as f64 / extent as f64) / size)).sinh().atan().to_degrees();
                // A long street is in many tiles; one mark for about every 5 km is enough.
                let step = if rank == 2 { 20.0 } else { 500.0 };
                self.0.entry((name.into(), kind.into(), (lat * step) as i64, (lon * step) as i64)).or_insert(Name { name: name.into(), kind: kind.into(), lat: (lat * 1e5).round() / 1e5, lon: (lon * 1e5).round() / 1e5, rank });
            }
        }
    }
    fn list(self) -> Vec<Name> { self.0.into_values().collect() }
}

/// Lower case, without accents or punctuation, for comparing names.
pub(crate) fn plain(text: &str) -> String {
    use unicode_normalization::UnicodeNormalization;
    let flat: String = text.nfkd().filter(|c| !unicode_normalization::char::is_combining_mark(*c)).collect::<String>().to_lowercase().replace('ß', "ss")
        .chars().filter(|c| *c != '\'' && *c != '\u{2019}').map(|c| if c.is_alphanumeric() { c } else { ' ' }).collect();
    flat.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// One saved area, open for reading.
pub struct Saved { file: std::sync::Mutex<std::fs::File>, pub area: Area, pub bytes: u64, tiles: HashMap<u64, (u64, u32)>, names: Vec<(String, Name)> }

impl Saved {
    pub fn open(path: &Path) -> Result<Self, String> {
        let read = || -> std::io::Result<(std::fs::File, u64, Vec<u8>)> {
            let mut file = std::fs::File::open(path)?;
            let bytes = file.metadata()?.len();
            let mut end = [0u8; 16];
            file.seek(SeekFrom::End(-16))?;
            file.read_exact(&mut end)?;
            let from = u64::from_le_bytes(end[..8].try_into().unwrap());
            if &end[8..] != MAGIC || from > bytes - 16 { return Err(std::io::ErrorKind::InvalidData.into()); }
            let mut tail = vec![0; (bytes - 16 - from) as usize];
            file.seek(SeekFrom::Start(from))?;
            file.read_exact(&mut tail)?;
            Ok((file, bytes, tail))
        };
        let broken = || "A saved map is damaged. Remove it and download it again.".to_string();
        let (file, bytes, tail) = read().map_err(|_| broken())?;
        let tail: Tail = serde_json::from_slice(&tail).map_err(|_| broken())?;
        Ok(Self { file: std::sync::Mutex::new(file), area: tail.area, bytes, tiles: tail.entries.into_iter().map(|(t, at, n)| (t, (at, n))).collect(), names: tail.names.into_iter().map(|n| (plain(&n.name), n)).collect() })
    }
    /// One tile, unpacked, or None when this area does not hold it.
    pub fn tile(&self, z: u8, x: u32, y: u32) -> Option<Vec<u8>> {
        if z > 15 || x >> z != 0 || y >> z != 0 { return None; }
        let &(at, bytes) = self.tiles.get(&tile_number(z, x, y))?;
        let mut raw = vec![0; bytes as usize];
        { let mut file = self.file.lock().ok()?; file.seek(SeekFrom::Start(at)).ok()?; file.read_exact(&mut raw).ok()?; }
        unzip(&raw).ok()
    }
    /// Where towns are, as longitude and latitude: the lights of the globe.
    pub fn lights(&self) -> Vec<(f64, f64)> { self.names.iter().map(|(_, n)| n).filter(|n| !matches!(n.kind.as_str(), "country" | "region" | "continent" | "state" | "province")).map(|n| ((n.lon * 100.0).round() / 100.0, (n.lat * 100.0).round() / 100.0)).collect() }
    pub fn count(&self) -> usize { self.names.len() }
    /// Every name in this area, and the same in plain letters for comparing.
    pub(crate) fn named(&self) -> &[(String, Name)] { &self.names }
}

/// How people shorten a street's kind, where its beginning is not enough.
const SHORT: [(&str, &str); 7] = [("blvd", "boulevard"), ("pkwy", "parkway"), ("hwy", "highway"), ("rd", "road"), ("ln", "lane"), ("ct", "court"), ("mt", "mount")];

/// Places that fit the words, nearest to `near` first among equals: a kind of
/// place, a house number with its street, or a name.
pub fn find(maps: &[&Saved], words: &str, near: (f64, f64), most: usize) -> Vec<Name> {
    let asked = plain(words).split(' ').map(|w| SHORT.iter().find(|s| s.0 == w).map_or(w, |s| s.1)).collect::<Vec<_>>().join(" ");
    if asked.is_empty() { return vec![]; }
    let kinds = crate::map_near::kinds(&asked);
    if !kinds.is_empty() { let found = crate::map_near::nearest(maps, kinds, near, most); if !found.is_empty() { return found; } }
    let far = |n: &Name| { let dx = (n.lon - near.1) * near.0.to_radians().cos(); (n.lat - near.0).hypot(dx) };
    // Someone who writes "avenue" wants the avenue, not the shop named after it.
    let street = asked.split(' ').skip(1).any(|w| ["st", "street", "ave", "avenue", "boulevard", "road", "drive", "dr", "lane", "court", "parkway", "highway"].contains(&w));
    let mut found: Vec<(u8, u8, f64, &Name)> = maps.iter().flat_map(|m| &m.names).filter(|(_, n)| n.kind != "ferry").filter_map(|(plain, n)| {
        let fit = if *plain == asked { 0 } else if plain.starts_with(&asked) { 1 } else if asked.split(' ').all(|w| plain.split(' ').any(|p| p.starts_with(w))) { 2 } else { return None };
        Some((fit, if street && n.rank == 2 { 0 } else { n.rank }, far(n), n))
    }).collect();
    found.sort_by(|a, b| (if street { a.1.cmp(&b.1).then(a.0.cmp(&b.0)) } else { a.0.cmp(&b.0).then(a.1.cmp(&b.1)) }).then(a.2.total_cmp(&b.2)));
    let mut seen = if found.first().is_some_and(|f| f.0 == 0) { vec![] } else { crate::map_near::house(maps, &asked, near) };
    for (.., n) in found { if seen.len() >= most { break; } if !seen.iter().any(|s| s.name == n.name && s.kind == n.kind && (s.lat - n.lat).abs() < 0.004 && (s.lon - n.lon).abs() < 0.004) { seen.push(n.clone()); } }
    seen
}

pub fn file_of(folder: &Path, id: &str) -> PathBuf { folder.join(format!("{id}.map")) }
pub fn world_area() -> Area { Area { id: "world".into(), name: "The world".into(), lat: 0.0, lon: 0.0, km: 100.0, zoom: WORLD_ZOOM } }

/// Saved areas made up for tests: squares with streets, houses and places.
#[cfg(test)]
pub(crate) mod testing {
    use super::*;
    pub struct Folder(pub PathBuf);
    impl Folder { pub fn new() -> Self { let p = std::env::temp_dir().join(format!("athena-maps-{}", uuid::Uuid::new_v4())); std::fs::create_dir_all(&p).unwrap(); Self(p) } }
    impl Drop for Folder { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    pub fn put(out: &mut Vec<u8>, mut n: u64) { while n > 127 { out.push(n as u8 | 128); n >>= 7; } out.push(n as u8); }
    pub fn field(out: &mut Vec<u8>, n: u64, bytes: &[u8]) { put(out, n << 3 | 2); put(out, bytes.len() as u64); out.extend(bytes); }
    /// One layer. Each thing is its tags and its points: one point, or a line.
    pub fn layer(title: &str, things: &[(&[(&str, &str)], &[(i32, i32)])]) -> Vec<u8> {
        let (mut l, mut words) = (vec![], vec![]);
        field(&mut l, 1, title.as_bytes());
        for (tags, points) in things {
            let (mut f, mut pairs, mut shape) = (vec![], vec![], vec![]);
            for (key, value) in *tags { for word in [key, value] { put(&mut pairs, words.len() as u64 / 2); words.push(*word); } }
            let bent = |v: i32| u64::from(((v << 1) ^ (v >> 31)) as u32);
            let (mut x, mut y) = (0, 0);
            for (i, p) in points.iter().enumerate() {
                if i < 2 { put(&mut shape, if i == 0 { 9 } else { (points.len() as u64 - 1) << 3 | 2 }); }
                put(&mut shape, bent(p.0 - x)); put(&mut shape, bent(p.1 - y));
                (x, y) = *p;
            }
            field(&mut f, 2, &pairs); field(&mut f, 4, &shape); field(&mut l, 2, &f);
        }
        // A tag is the place of its key in one list and of its value in the other.
        for pair in words.chunks(2) { field(&mut l, 3, pair[0].as_bytes()); }
        for pair in words.chunks(2) { let mut v = vec![]; field(&mut v, 1, pair[1].as_bytes()); field(&mut l, 4, &v); }
        let mut out = vec![];
        field(&mut out, 3, &l);
        out
    }
    /// The square in the middle of the made-up town; the one east of it is in the area too.
    pub fn middle() -> (u32, u32) { let all: Vec<_> = town().tiles().into_iter().filter(|t| t.0 == 15).collect(); let t = all[all.len() / 2]; (t.1, t.2) }
    pub fn town() -> Area { Area { id: "town".into(), name: "Town".into(), lat: 41.88, lon: -87.63, km: 1.0, zoom: 15 } }
    /// A saved area that holds these squares.
    pub fn saved(folder: &Path, squares: &[((u32, u32), Vec<u8>)]) -> Saved {
        let (area, to) = (town(), file_of(folder, "town"));
        let part = to.with_extension("part");
        let mut body = std::fs::File::create(&part).unwrap();
        let (mut entries, mut at) = (vec![], 0u64);
        for ((x, y), raw) in squares {
            let mut z = flate2::write::GzEncoder::new(vec![], flate2::Compression::fast());
            z.write_all(raw).unwrap();
            let packed = z.finish().unwrap();
            body.write_all(&packed).unwrap();
            entries.push(Entry { tile: tile_number(15, *x, *y), run: 1, at, bytes: packed.len() as u32 });
            at += packed.len() as u64;
        }
        finish(body, &part, &to, &area, &entries, at).unwrap();
        Saved::open(&to).unwrap()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    struct Folder(PathBuf);
    impl Folder { fn new() -> Self { let p = std::env::temp_dir().join(format!("athena-maps-{}", uuid::Uuid::new_v4())); std::fs::create_dir_all(&p).unwrap(); Self(p) } }
    impl Drop for Folder { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    fn put(out: &mut Vec<u8>, mut n: u64) { while n > 127 { out.push(n as u8 | 128); n >>= 7; } out.push(n as u8); }
    fn field(out: &mut Vec<u8>, n: u64, bytes: &[u8]) { put(out, n << 3 | 2); put(out, bytes.len() as u64); out.extend(bytes); }
    fn zip(raw: &[u8]) -> Vec<u8> { let mut z = flate2::write::GzEncoder::new(vec![], flate2::Compression::fast()); z.write_all(raw).unwrap(); z.finish().unwrap() }
    /// A layer of points: name, kind, x and y in the tile.
    fn layer(title: &str, rows: &[(&str, &str, u64, u64)]) -> Vec<u8> {
        let mut l = vec![];
        field(&mut l, 1, title.as_bytes());
        for (i, (_, _, x, y)) in rows.iter().enumerate() {
            let (mut f, mut tags, mut shape) = (vec![], vec![], vec![]);
            for n in [0, i as u64 * 2, 1, i as u64 * 2 + 1] { put(&mut tags, n); }
            for n in [9, x << 1, y << 1] { put(&mut shape, n); }
            field(&mut f, 2, &tags); field(&mut f, 4, &shape); field(&mut l, 2, &f);
        }
        for key in ["name", "kind"] { field(&mut l, 3, key.as_bytes()); }
        for (name, kind, ..) in rows { for word in [name, kind] { let mut v = vec![]; field(&mut v, 1, word.as_bytes()); field(&mut l, 4, &v); } }
        let mut out = vec![];
        field(&mut out, 3, &l);
        out
    }
    fn town() -> Area { Area { id: "town".into(), name: "Town".into(), lat: 41.88, lon: -87.63, km: 1.0, zoom: 15 } }

    /// A saved area with one tile at its middle.
    fn saved(folder: &Path, tile: &[u8]) -> (Saved, (u8, u32, u32)) {
        let area = town();
        let all: Vec<_> = area.tiles().into_iter().filter(|t| t.0 == 15).collect();
        let at = all[all.len() / 2];
        let (raw, to) = (zip(tile), file_of(folder, "town"));
        let part = to.with_extension("part");
        let mut body = std::fs::File::create(&part).unwrap();
        body.write_all(&raw).unwrap();
        finish(body, &part, &to, &area, &[Entry { tile: tile_number(at.0, at.1, at.2), run: 1, at: 0, bytes: raw.len() as u32 }], raw.len() as u64).unwrap();
        (Saved::open(&to).unwrap(), at)
    }

    #[test]
    fn tiles_are_numbered_along_the_curve() {
        assert_eq!([(0, 0, 0), (1, 0, 0), (1, 0, 1), (1, 1, 1), (1, 1, 0), (2, 0, 0)].map(|(z, x, y)| tile_number(z, x, y)), [0, 1, 2, 3, 4, 5]);
        // The PMTiles specification's own example.
        assert_eq!(tile_number(12, 3423, 1763), 19_078_479);
    }

    #[test]
    fn a_directory_is_read_and_a_broken_one_refused() {
        let mut raw = vec![];
        for n in [3, 5, 1, 4, 2, 0, 1, 10, 20, 30, 1, 0, 101] { put(&mut raw, n); }
        let list = directory(&raw).unwrap();
        assert_eq!(list, [Entry { tile: 5, run: 2, at: 0, bytes: 10 }, Entry { tile: 6, run: 0, at: 10, bytes: 20 }, Entry { tile: 10, run: 1, at: 100, bytes: 30 }]);
        assert_eq!(covering(&list, 4), None);
        assert_eq!(covering(&list, 10).unwrap().at, 100);
        assert_eq!(covering(&list, 11), None);
        assert_eq!(covering(&list, 9).unwrap().run, 0);
        assert!(directory(&raw[..7]).is_err() && directory(&[255; 20]).is_err() && directory(&[]).is_err());
    }

    #[test]
    fn an_area_is_a_bounded_square() {
        let area = town();
        assert!(area.check().is_ok());
        let tiles = area.tiles();
        assert!(tiles.iter().all(|t| t.0 > WORLD_ZOOM && t.0 <= 15) && tiles.len() < 60);
        let [w, s, e, n] = area.bounds();
        assert!(w < -87.63 && e > -87.63 && s < 41.88 && n > 41.88);
        for bad in [Area { id: "../x".into(), ..town() }, Area { id: "world".into(), ..town() }, Area { km: 900.0, ..town() }, Area { lat: f64::NAN, ..town() }, Area { zoom: 20, ..town() }, Area { name: " ".into(), ..town() }] { assert!(bad.check().is_err(), "{bad:?}"); }
    }

    #[test]
    fn a_saved_area_gives_its_tiles_and_finds_its_places() {
        let folder = Folder::new();
        let mut tile = layer("pois", &[("Café Lumière", "cafe", 1000, 1000), ("Corner Pharmacy", "pharmacy", 3000, 3000), ("Main Street Bakery", "bakery", 50, 60), ("Outside", "cafe", 5000, 10)]);
        tile.extend(layer("roads", &[("Main Street", "minor_road", 2000, 2000)]));
        let (map, (z, x, y)) = saved(&folder.0, &tile);
        assert_eq!(map.tile(z, x, y).unwrap(), tile);
        assert!(map.tile(z, x + 1, y).is_none() && map.tile(3, 99, 0).is_none() && map.tile(200, 0, 0).is_none());
        let names = |words: &str| find(&[&map], words, (41.88, -87.63), 5).into_iter().map(|n| n.name).collect::<Vec<_>>();
        assert_eq!(names("cafe lumiere"), ["Café Lumière"]);
        assert_eq!(names("coffee"), ["Café Lumière"]);
        assert_eq!(names("pharmacies"), ["Corner Pharmacy"]);
        assert_eq!(names("main street"), ["Main Street", "Main Street Bakery"]);
        assert!(names("outside").is_empty() && names("  ").is_empty() && names("zoo").is_empty());
        let spot = &find(&[&map], "main street", (41.88, -87.63), 1)[0];
        assert!((spot.lat - 41.88).abs() < 0.03 && (spot.lon + 87.63).abs() < 0.03);
    }

    #[test]
    fn a_damaged_file_is_refused() {
        let folder = Folder::new();
        drop(saved(&folder.0, &layer("pois", &[("A", "cafe", 1, 1)])));
        let path = file_of(&folder.0, "town");
        let raw = std::fs::read(&path).unwrap();
        for bad in [&raw[..raw.len() - 1], &raw[..4], &[][..]] { std::fs::write(&path, bad).unwrap(); assert!(Saved::open(&path).is_err()); }
        assert!(unzip(b"not zipped").is_err());
    }

    /// The real public file. Run with: cargo test real_area -- --ignored
    #[test]
    #[ignore = "goes online"]
    fn real_area() {
        let folder = Folder::new();
        tauri::async_runtime::block_on(async {
            let (online, area) = (Online::new(WORLD).unwrap(), town());
            let plan = online.plan(Some(&area)).await.unwrap();
            let to = file_of(&folder.0, "town");
            online.fetch(&plan, &area, &to, |_, _| true).await.unwrap();
            let map = Saved::open(&to).unwrap();
            assert!(map.count() > 500 && map.bytes > plan.bytes);
            assert_eq!(find(&[&map], "Millennium Park", (41.88, -87.63), 3).iter().filter(|n| n.name == "Millennium Park").count() > 0, true);
            assert_eq!(online.fetch(&plan, &area, &to, |_, _| false).await, Err("Stopped.".into()));
        });
    }
}
