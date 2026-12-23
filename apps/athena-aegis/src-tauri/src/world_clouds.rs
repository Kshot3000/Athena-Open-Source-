//! LIVE-CLOUDS-1: the clouds over World's Earth, as the weather satellites
//! saw them this past hour.
//!
//! NOAA joins the infrared pictures of five weather satellites into one map
//! of the Earth every hour (GMGSI) and publishes it as open data, with no key.
//! The file is netCDF-4, which is HDF5. Only one of its fields is wanted, so
//! this reads just that: the index of the field's pieces, and the pieces. A
//! file that is not laid out exactly like NOAA's is refused, never guessed at.
//!
//! Answer: eight bytes with the hour of the picture (Unix milliseconds,
//! little endian), then a zlib stream of ROWS x COLUMNS bytes, 1 (warm) to 255
//! (cold), 0 where no satellite looked.

use std::{io::{Read, Write}, path::PathBuf, time::SystemTime};

use crate::world_feeds::{body, client_for, is_fresh, keep, may_ask, unix_ms};

const HOST: &str = "noaa-gmgsi-pds.s3.amazonaws.com";
const FILE_MAX: usize = 16 * 1024 * 1024;
const LIST_MAX: usize = 256 * 1024;
const HOUR: u64 = 3600;
/// A picture is out about 35 minutes after its hour.
const READY_AFTER: u64 = 35 * 60;
const FRESH_SECS: u64 = 1800;
/// From 72.7 degrees north to 72.7 south, and once round from 180 degrees.
pub const ROWS: usize = 3000;
pub const COLUMNS: usize = 5000;

fn changed() -> String { "NOAA changed its cloud pictures, so they cannot be read.".into() }

/// The folder of an hour, such as GMGSI_LW/2026/12/22/18/.
fn folder(hour_secs: u64) -> String {
    let day = crate::research_feed::iso((hour_secs / 86_400) as i64).replace('-', "/");
    format!("GMGSI_LW/{day}/{:02}/", hour_secs % 86_400 / HOUR)
}

/// The picture named in a folder's listing. Only a plain name in that very
/// folder counts, since it goes into the next address.
fn listed(xml: &str, folder: &str) -> Option<String> {
    xml.split("<Key>").skip(1).filter_map(|rest| rest.split_once("</Key>").map(|(key, _)| key))
        .find(|key| key.strip_prefix(folder).and_then(|name| name.strip_suffix(".nc"))
            .is_some_and(|name| !name.is_empty() && name.len() < 160 && name.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')))
        .map(str::to_owned)
}

fn number(file: &[u8], at: usize, bytes: usize) -> Option<usize> {
    let part = file.get(at..at.checked_add(bytes)?)?;
    usize::try_from(part.iter().rev().fold(0u64, |n, b| n << 8 | u64::from(*b))).ok()
}

/// One piece of the field: where it belongs, and its packed bytes.
struct Piece<'a> { row: usize, column: usize, packed: &'a [u8] }

/// The pieces an HDF5 index node (a version 1 B-tree of chunks) lists, for a
/// field of time x rows x columns.
fn pieces(file: &[u8], node: usize) -> Option<Vec<Piece<'_>>> {
    // "TREE", kind 1 (chunks), level 0 (leaves), then the number of entries.
    if file.get(node..node + 6)? != b"TREE\x01\x00" { return None; }
    let count = number(file, node + 6, 2)?;
    if !(2..=256).contains(&count) { return None; }
    (0..count).map(|i| {
        // Size, filters left out, four places (time, row, column, always 0), address.
        let at = node + 24 + i * 48;
        let (size, skipped) = (number(file, at, 4)?, number(file, at + 4, 4)?);
        let place = |k: usize| number(file, at + 8 + k * 8, 8);
        let start = number(file, at + 40, 8)?;
        if skipped != 0 || place(0)? != 0 || place(3)? != 0 { return None; }
        Some(Piece { row: place(1)?, column: place(2)?, packed: file.get(start..start.checked_add(size)?)? })
    }).collect()
}

/// Steps of three cannot be seen and pack a third smaller.
fn step(value: f32) -> u8 { (value.round() as u8 / 3 * 3).max(1) }

/// The brightness field, one byte for each place.
fn field(file: &[u8]) -> Result<Vec<u8>, String> {
    if !file.starts_with(b"\x89HDF\r\n\x1a\n") { return Err(changed()); }
    let nodes = file.windows(6).enumerate().filter(|(_, w)| *w == b"TREE\x01\x00").map(|(at, _)| at);
    for node in nodes.take(64) {
        let Some(pieces) = pieces(file, node) else { continue };
        let least = |all: Vec<usize>| all.into_iter().filter(|n| *n > 0).min().unwrap_or(0);
        let (high, wide) = (least(pieces.iter().map(|p| p.row).collect()), least(pieces.iter().map(|p| p.column).collect()));
        // The field is the one kept as four-byte numbers; NOAA's quality flags
        // have the same kind of index but one byte for each place.
        if high == 0 || wide == 0 || high > ROWS || wide > COLUMNS { continue; }
        if pieces.len() != ROWS.div_ceil(high) * COLUMNS.div_ceil(wide) { continue; }
        let size = high * wide * 4;
        let mut out = vec![0u8; ROWS * COLUMNS];
        let mut whole = true;
        for piece in &pieces {
            let mut plain = Vec::with_capacity(size);
            let read = flate2::read::ZlibDecoder::new(piece.packed).take(size as u64 + 1).read_to_end(&mut plain);
            if read.is_err() || plain.len() != size || piece.row % high != 0 || piece.column % wide != 0 { whole = false; break; }
            // Kept with every first byte together, then every second, and so on.
            let places = high * wide;
            for y in 0..high.min(ROWS.saturating_sub(piece.row)) {
                for x in 0..wide.min(COLUMNS.saturating_sub(piece.column)) {
                    let at = y * wide + x;
                    let value = f32::from_le_bytes([plain[at], plain[places + at], plain[2 * places + at], plain[3 * places + at]]);
                    // Anything outside 1 to 255 is "nothing seen here".
                    out[(piece.row + y) * COLUMNS + piece.column + x] = if (1.0..=255.0).contains(&value) { step(value) } else { 0 };
                }
            }
        }
        if !whole { continue; }
        // Some hours lack the last column. Left empty, it would show as a line
        // along the 180th meridian.
        for row in out.chunks_exact_mut(COLUMNS) { if row[COLUMNS - 1] == 0 { row[COLUMNS - 1] = row[COLUMNS - 2]; } }
        let seen = out.iter().filter(|v| **v > 0).count();
        if seen * 10 < out.len() * 8 { return Err("NOAA's newest cloud picture has large gaps.".into()); }
        return Ok(out);
    }
    Err(changed())
}

fn packed(hour_secs: u64, field: &[u8]) -> Result<Vec<u8>, String> {
    let mut stream = flate2::write::ZlibEncoder::new((hour_secs * 1000).to_le_bytes().to_vec(), flate2::Compression::new(5));
    stream.write_all(field).and_then(|()| stream.finish()).map_err(|_| "Athena could not store the clouds.".to_string())
}

async fn download() -> Result<Vec<u8>, String> {
    let (client, _, _) = client_for(format!("https://{HOST}/")).await?;
    let parse = |s: String| reqwest::Url::parse(&s).map_err(|_| "Athena could not ask for the clouds.".to_string());
    let newest = (unix_ms(SystemTime::now()) / 1000).saturating_sub(READY_AFTER) / HOUR * HOUR;
    let mut last = "NOAA has no cloud picture from the last hours.".to_string();
    for back in 0..4 {
        let hour = newest - back * HOUR;
        let folder = folder(hour);
        let list = match body(&client, parse(format!("https://{HOST}/?list-type=2&max-keys=5&prefix={folder}"))?, HOST, LIST_MAX).await {
            Ok(list) => String::from_utf8_lossy(&list).into_owned(),
            Err(error) => return Err(error),
        };
        let Some(key) = listed(&list, &folder) else { continue };
        let file = body(&client, parse(format!("https://{HOST}/{key}"))?, HOST, FILE_MAX).await?;
        let read = tauri::async_runtime::spawn_blocking(move || field(&file).and_then(|field| packed(hour, &field)))
            .await.map_err(|_| "The clouds were interrupted.".to_string())?;
        match read { Ok(answer) => return Ok(answer), Err(error) => last = error }
    }
    Err(last)
}

/// The newest picture. It carries its own hour, so an older kept copy says
/// how old it is.
pub async fn read(cache_dir: PathBuf) -> Result<Vec<u8>, String> {
    let path = cache_dir.join("clouds.z");
    let kept = std::fs::metadata(&path).and_then(|m| m.modified()).ok().zip(std::fs::read(&path).ok()).filter(|(_, bytes)| bytes.len() > 8);
    if let Some((written, bytes)) = &kept {
        if is_fresh(*written, SystemTime::now(), FRESH_SECS) { return Ok(bytes.clone()); }
    }
    let answer = if may_ask("clouds") { download().await } else { Err("This feed was asked a moment ago.".into()) };
    match (answer, kept) {
        (Ok(bytes), _) => { let _ = keep(&path, &bytes); Ok(bytes) }
        (Err(_), Some((_, bytes))) => Ok(bytes),
        (Err(note), None) => Err(note),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const HIGH: usize = 793;
    const WIDE: usize = 1322;

    fn zlib(plain: &[u8]) -> Vec<u8> {
        let mut z = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
        z.write_all(plain).unwrap();
        z.finish().unwrap()
    }

    /// A file laid out like NOAA's: the index first, then the pieces.
    fn file(value: impl Fn(usize, usize) -> f32) -> Vec<u8> {
        let mut out = b"\x89HDF\r\n\x1a\n".to_vec();
        out.resize(100, 0);
        let places: Vec<(usize, usize)> = (0..4).flat_map(|r| (0..4).map(move |c| (r * HIGH, c * WIDE))).collect();
        let packed: Vec<Vec<u8>> = places.iter().map(|(row, column)| {
            let mut plain = vec![0u8; HIGH * WIDE * 4];
            for y in 0..HIGH { for x in 0..WIDE {
                let v = if row + y < ROWS && column + x < COLUMNS - 1 { value(row + y, column + x) } else { -9999.0 };
                for (k, b) in v.to_le_bytes().into_iter().enumerate() { plain[k * HIGH * WIDE + y * WIDE + x] = b; }
            } }
            zlib(&plain)
        }).collect();
        out.extend(b"TREE\x01\x00");
        out.extend(16u16.to_le_bytes());
        out.extend([0xff; 16]);
        let mut at = 100 + 24 + 16 * 48;
        for ((row, column), piece) in places.iter().zip(&packed) {
            out.extend((piece.len() as u32).to_le_bytes());
            out.extend(0u32.to_le_bytes());
            for n in [0, *row, *column, 0, at] { out.extend((n as u64).to_le_bytes()); }
            at += piece.len();
        }
        for piece in packed { out.extend(piece); }
        out
    }

    #[test]
    fn reads_the_one_field_and_refuses_anything_else() {
        let whole = file(|y, x| if y == 5 && x == 7 { -9999.0 } else { ((y + x) % 250 + 1) as f32 });
        let read = field(&whole).unwrap();
        assert_eq!(read.len(), ROWS * COLUMNS);
        assert_eq!(read[0], 1);
        assert_eq!(read[5 * COLUMNS + 7], 0);
        assert_eq!(read[2999 * COLUMNS + 4998], step(((2999 + 4998) % 250 + 1) as f32));
        assert_eq!(read[COLUMNS - 1], read[COLUMNS - 2], "NOAA's last column is sometimes missing");
        // Cut short, damaged, or something else altogether.
        assert!(field(&whole[..whole.len() - 10]).is_err());
        assert!(field(b"\x89HDF\r\n\x1a\nTREE\x01\x00\xff\xff").is_err());
        assert!(field(b"<html>").is_err());
        let mut broken = whole.clone();
        broken[100 + 24 + 16 * 48 + 4] ^= 0xff;
        assert!(field(&broken).is_err());
        assert!(field(&file(|y, _| if y < 1500 { 90.0 } else { 0.0 })).unwrap_err().contains("gaps"));
    }

    #[test]
    fn the_answer_starts_with_its_hour() {
        let answer = packed(1_797_962_400, &[9; 100]).unwrap();
        assert_eq!(u64::from_le_bytes(answer[..8].try_into().unwrap()), 1_797_962_400_000);
        let mut plain = Vec::new();
        flate2::read::ZlibDecoder::new(&answer[8..]).read_to_end(&mut plain).unwrap();
        assert_eq!(plain, [9; 100]);
    }

    #[test]
    fn only_a_plain_name_in_the_right_folder_is_fetched() {
        let folder = folder(1_797_962_400);
        assert_eq!(folder, "GMGSI_LW/2026/12/22/18/");
        let list = |key: &str| listed(&format!("<List><Key>{key}</Key></List>"), &folder);
        assert_eq!(list("GMGSI_LW/2026/12/22/18/GLOBCOMPLIR_v3r0_blend_s1_e2_c3.nc").as_deref(), Some("GMGSI_LW/2026/12/22/18/GLOBCOMPLIR_v3r0_blend_s1_e2_c3.nc"));
        for bad in ["GMGSI_LW/2026/12/22/17/a.nc", "GMGSI_LW/2026/12/22/18/../x.nc", "GMGSI_LW/2026/12/22/18/a.nc?x", "GMGSI_LW/2026/12/22/18/.nc", "GMGSI_LW/2026/12/22/18/a.txt", ""] {
            assert_eq!(list(bad), None, "{bad}");
        }
    }

    /// Read a real picture: ATHENA_CLOUDS_FILE=path cargo test real_clouds -- --ignored
    #[test]
    #[ignore = "needs one of NOAA's files"]
    fn real_clouds() {
        let read = field(&std::fs::read(std::env::var("ATHENA_CLOUDS_FILE").unwrap()).unwrap()).unwrap();
        std::fs::write(std::env::temp_dir().join("clouds.bin"), packed(0, &read).unwrap()).unwrap();
    }
}
