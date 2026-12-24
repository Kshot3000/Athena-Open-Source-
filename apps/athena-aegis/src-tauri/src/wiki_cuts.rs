//! WIKI-FULL-1: the full English Wikipedia, without the half nobody reads.
//!
//! Wikimedia publishes it as Parquet files in which footnotes and records of
//! who edited what take about half the space. Only the stretches that hold an
//! article's name, words, facts and tables are fetched, and they are kept one
//! after another, the file's own table of contents (its footer) first.
//! `release/pin_wikipedia.py` cuts the same way to make the pinned hash.

use crate::packs::{PackFile, Stop};
use bytes::Bytes;
use futures_util::StreamExt;
use parquet::errors::{ParquetError, Result as Parquet};
use parquet::file::metadata::{ParquetMetaData, ParquetMetaDataReader};
use parquet::file::reader::{ChunkReader, Length};
use std::fs::{File, OpenOptions};
use std::io::{BufReader, Read, Seek, SeekFrom, Write};
use std::path::Path;
use std::sync::{Arc, Mutex};
use tokio_util::sync::CancellationToken;

/// First and last column of each stretch, in the order of the file.
const SPANS: [(&str, &str); 2] = [("infoboxes", "name"), ("sections", "url")];
/// Stretches asked for at once. Each is two or three megabytes.
const AT_ONCE: usize = 4;

/// Where each stretch lies in Wikimedia's file: (from, to).
fn cuts(contents: &ParquetMetaData, footer: (u64, u64)) -> Result<Vec<(u64, u64)>, String> {
    let odd = || "The Wikipedia file is not the one Athena knows.".to_string();
    let mut all = vec![footer];
    for group in contents.row_groups() {
        for (first, last) in SPANS {
            let place = |name: &str| group.columns().iter().find(|c| c.column_path().string() == name).map(|c| c.byte_range());
            let ((from, _), (start, len)) = (place(first).ok_or_else(odd)?, place(last).ok_or_else(odd)?);
            if from >= start + len || start + len > footer.0 { return Err(odd()); }
            all.push((from, start + len));
        }
    }
    Ok(all)
}

#[derive(Clone)]
struct Piece { from: u64, to: u64, here: u64 }

/// A kept file, read at the places it had in Wikimedia's own file.
#[derive(Clone)]
pub struct Cuts { file: Arc<Mutex<File>>, whole: u64, pieces: Arc<Vec<Piece>> }

impl Cuts {
    /// A file kept as it came. Several threads may read it at once.
    pub fn plain(path: &Path) -> std::io::Result<Self> {
        let file = File::open(path)?;
        let whole = file.metadata()?.len();
        Ok(Self { file: Arc::new(Mutex::new(file)), whole, pieces: Arc::new(vec![Piece { from: 0, to: whole, here: 0 }]) })
    }
    pub fn open(path: &Path, whole: u64, footer: u64) -> Result<(Self, ParquetMetaData), String> {
        let file = Arc::new(Mutex::new(File::open(path).map_err(|_| "The Wikipedia file could not be opened.")?));
        let end = (whole.saturating_sub(footer), whole);
        let first = Self { file, whole, pieces: Arc::new(vec![Piece { from: end.0, to: end.1, here: 0 }]) };
        let contents = ParquetMetaDataReader::new().parse_and_finish(&first).map_err(|_| "The Wikipedia file is damaged. Remove it and download it again.")?;
        let mut here = 0;
        let pieces = cuts(&contents, end)?.into_iter().map(|(from, to)| { let piece = Piece { from, to, here }; here += to - from; piece }).collect();
        Ok((Self { pieces: Arc::new(pieces), ..first }, contents))
    }
    /// Read at a place of the original file, as far as the stretch goes.
    fn read_at(&self, at: u64, into: &mut [u8]) -> std::io::Result<usize> {
        let piece = self.pieces.iter().find(|p| p.from <= at && at < p.to).ok_or(std::io::ErrorKind::UnexpectedEof)?;
        let most = into.len().min((piece.to - at) as usize);
        let mut file = self.file.lock().map_err(|_| std::io::ErrorKind::Other)?;
        file.seek(SeekFrom::Start(piece.here + at - piece.from))?;
        file.read(&mut into[..most])
    }
}

pub struct Stretch { cuts: Cuts, at: u64 }
impl Read for Stretch {
    fn read(&mut self, into: &mut [u8]) -> std::io::Result<usize> {
        if into.is_empty() { return Ok(0); }
        let n = self.cuts.read_at(self.at, into)?;
        self.at += n as u64;
        Ok(n)
    }
}

impl Length for Cuts { fn len(&self) -> u64 { self.whole } }
impl ChunkReader for Cuts {
    type T = BufReader<Stretch>;
    fn get_read(&self, start: u64) -> Parquet<Self::T> { Ok(BufReader::new(Stretch { cuts: self.clone(), at: start })) }
    fn get_bytes(&self, start: u64, length: usize) -> Parquet<Bytes> {
        let mut out = vec![0; length];
        Stretch { cuts: self.clone(), at: start }.read_exact(&mut out).map_err(|e| ParquetError::External(Box::new(e)))?;
        Ok(out.into())
    }
}

/// Bring the stretches of one file into `part`, after what is there already.
/// The caller checks the hash of the whole.
pub(crate) async fn fetch(client: &reqwest::Client, part: &Path, file: &PackFile, cancel: &CancellationToken,
    progress: &mut impl FnMut(&'static str, u64)) -> Result<(), Stop> {
    let disk = |_| Stop::Failed("Athena could not write to this drive. Check that it has free space.".into());
    let address = reqwest::Url::parse(&file.url).map_err(|_| Stop::Failed("The download list is damaged.".into()))?;
    crate::went_online::leaving(&address).map_err(Stop::Failed)?;
    let mut have = std::fs::metadata(part).map_or(0, |m| m.len());
    let mut out = OpenOptions::new().create(true).append(true).open(part).map_err(disk)?;
    let end = (file.whole - file.footer, file.whole);
    // The first answer tells where the file really lies, so the many that
    // follow need not ask for the way again.
    let begin = if have < file.footer { (end.0 + have, end.1) } else { (end.1 - 8, end.1) };
    let (bytes, address) = tokio::select! { _ = cancel.cancelled() => return Err(Stop::Paused), got = stretch(client, address, begin) => got? };
    if have < file.footer {
        out.write_all(&bytes).map_err(disk)?;
        out.sync_all().map_err(disk)?;
        have = file.footer;
        progress("downloading", have);
    }
    let all = Cuts::open(part, file.whole, file.footer).map(|(c, _)| c.pieces);
    let Ok(all) = all else { return Err(not_it(out, part)); };
    if all.last().map(|p| p.here + p.to - p.from) != Some(file.bytes) { return Err(not_it(out, part)); }
    let left: Vec<(u64, u64)> = all.iter().filter(|p| p.here + p.to - p.from > have).map(|p| (p.from + have.saturating_sub(p.here), p.to)).collect();
    let mut coming = futures_util::stream::iter(left.into_iter().map(|range| stretch(client, address.clone(), range))).buffered(AT_ONCE);
    loop {
        let next = tokio::select! { _ = cancel.cancelled() => return Err(Stop::Paused), next = coming.next() => next };
        let Some(got) = next else { break };
        let (bytes, _) = got?;
        out.write_all(&bytes).map_err(disk)?;
        have += bytes.len() as u64;
        progress("downloading", have);
    }
    out.sync_all().map_err(disk)
}

fn not_it(out: File, part: &Path) -> Stop {
    drop(out);
    let _ = std::fs::remove_file(part);
    Stop::Failed("The downloaded file is not the one Athena expects, so it was thrown away.".into())
}

async fn stretch(client: &reqwest::Client, address: reqwest::Url, (from, to): (u64, u64)) -> Result<(Bytes, reqwest::Url), Stop> {
    let dropped = |_| Stop::Network("The connection dropped.".into());
    crate::went_online::allowed().map_err(Stop::Failed)?;
    let answer = client.get(address).header("Range", format!("bytes={from}-{}", to - 1)).send().await
        .map_err(|_| Stop::Network("The download server could not be reached.".into()))?;
    match answer.status().as_u16() {
        206 => {}
        // 401 and 403: the way to the file was given for a while only.
        401 | 403 | 429 | 500.. => return Err(Stop::Network("The download server is busy.".into())),
        other => return Err(Stop::Failed(format!("The download server refused the file ({other})."))),
    }
    let place = answer.url().clone();
    let bytes = answer.bytes().await.map_err(dropped)?;
    if bytes.len() as u64 != to - from { return Err(Stop::Network("The connection dropped.".into())); }
    Ok((bytes, place))
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use parquet::data_type::{ByteArray, ByteArrayType};
    use parquet::file::{properties::WriterProperties, writer::SerializedFileWriter};
    use sha2::{Digest, Sha256};
    use std::io::{BufRead, BufReader};
    use std::sync::atomic::{AtomicUsize, Ordering};

    /// A small file in the shape of Wikimedia's, two articles to a group.
    /// Each article: its name, its sections, its infoboxes and its tables.
    pub fn wikimedia(articles: &[[&str; 4]]) -> Vec<u8> {
        let columns = ["abstract", "infoboxes", "license", "name", "references", "sections", "tables", "url", "version"];
        let shape = columns.map(|c| format!("optional binary {c} (UTF8);")).join(" ");
        let schema = parquet::schema::parser::parse_message_type(&format!("message schema {{ {shape} }}")).unwrap();
        let mut bytes = vec![];
        let mut file = SerializedFileWriter::new(&mut bytes, Arc::new(schema), Arc::new(WriterProperties::builder().build())).unwrap();
        for some in articles.chunks(2) {
            let mut group = file.next_row_group().unwrap();
            for column in columns {
                let cells: Vec<Option<String>> = some.iter().map(|[name, sections, facts, tables]| match column {
                    "name" => Some(name.to_string()), "sections" => Some(sections.to_string()), "url" => Some(format!("https://en.wikipedia.org/wiki/{}", name.replace(' ', "_"))),
                    "infoboxes" => (!facts.is_empty()).then(|| facts.to_string()), "tables" => (!tables.is_empty()).then(|| tables.to_string()),
                    _ => Some("nobody reads this ".repeat(50)),
                }).collect();
                let there: Vec<i16> = cells.iter().map(|c| c.is_some() as i16).collect();
                let cells: Vec<ByteArray> = cells.into_iter().flatten().map(|c| c.as_str().into()).collect();
                let mut to = group.next_column().unwrap().unwrap();
                to.typed::<ByteArrayType>().write_batch(&cells, Some(&there), None).unwrap();
                to.close().unwrap();
            }
            group.close().unwrap();
        }
        file.close().unwrap();
        bytes
    }

    /// What Athena keeps of it, and how it would be pinned.
    pub fn kept(whole: &[u8], name: &str, url: &str) -> (Vec<u8>, PackFile) {
        let footer = u32::from_le_bytes(whole[whole.len() - 8..whole.len() - 4].try_into().unwrap()) as u64 + 8;
        let contents = ParquetMetaDataReader::new().parse_and_finish(&Bytes::from(whole.to_vec())).unwrap();
        let end = (whole.len() as u64 - footer, whole.len() as u64);
        let part: Vec<u8> = cuts(&contents, end).unwrap().into_iter().flat_map(|(a, b)| whole[a as usize..b as usize].to_vec()).collect();
        let rows = contents.file_metadata().num_rows() as u64;
        let file = PackFile { name: name.into(), url: url.into(), bytes: part.len() as u64, sha256: format!("{:x}", Sha256::digest(&part)), whole: end.1, footer, rows };
        (part, file)
    }

    /// Answers ranges, and drops the line on every seventh.
    fn serve(body: Vec<u8>) -> (String, Arc<AtomicUsize>) {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/file", listener.local_addr().unwrap());
        let hits = Arc::new(AtomicUsize::new(0));
        let seen = hits.clone();
        std::thread::spawn(move || for stream in listener.incoming() {
            let mut stream = stream.unwrap();
            let n = seen.fetch_add(1, Ordering::SeqCst);
            let mut range = (0, 0);
            for line in BufReader::new(stream.try_clone().unwrap()).lines() {
                // The client hangs up on the rest when one stretch fails.
                let Ok(line) = line.map(|l| l.to_lowercase()) else { break };
                if let Some(r) = line.strip_prefix("range: bytes=") { let (a, b) = r.split_once('-').unwrap(); range = (a.parse::<usize>().unwrap(), b.parse::<usize>().unwrap() + 1); }
                if line.is_empty() { break; }
            }
            let answer = &body[range.0..range.1];
            let _ = write!(stream, "HTTP/1.1 206 Partial Content\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", answer.len());
            let _ = stream.write_all(&answer[..if n % 7 == 6 { answer.len() / 2 } else { answer.len() }]);
        });
        (url, hits)
    }

    #[tokio::test]
    async fn only_the_stretches_she_reads_arrive_over_a_bad_line() {
        let names: Vec<String> = (0..9).map(|n| format!("Article {n}")).collect();
        let articles: Vec<[&str; 4]> = names.iter().map(|n| [n.as_str(), "[]", "", ""]).collect();
        let whole = wikimedia(&articles);
        let (url, hits) = serve(whole.clone());
        let (part, file) = kept(&whole, "en-00.wiki", &url);
        assert!(part.len() < whole.len());
        let path = std::env::temp_dir().join(format!("athena-cuts-{}", uuid::Uuid::new_v4()));
        let (mut tries, mut last) = (0, 0);
        loop {
            match fetch(&reqwest::Client::new(), &path, &file, &CancellationToken::new(), &mut |_, done| { assert!(done > last); last = done; }).await {
                Ok(()) => break,
                Err(why) => { assert!(matches!(why, Stop::Network(_)), "{why:?}"); tries += 1; assert!(tries < 40, "{why:?} at {last} of {}, footer {}, asked {}", file.bytes, file.footer, hits.load(Ordering::SeqCst)); }
            }
        }
        assert!(tries > 0 && hits.load(Ordering::SeqCst) > 9);
        assert_eq!(std::fs::read(&path).unwrap(), part);
        // Something else under that address is thrown away.
        std::fs::write(&path, vec![7; file.footer as usize]).unwrap();
        assert!(matches!(fetch(&reqwest::Client::new(), &path, &file, &CancellationToken::new(), &mut |_, _| {}).await, Err(Stop::Failed(_) | Stop::Network(_))));
        let stopped = CancellationToken::new();
        stopped.cancel();
        assert_eq!(fetch(&reqwest::Client::new(), &path, &file, &stopped, &mut |_, _| {}).await, Err(Stop::Paused));
        let _ = std::fs::remove_file(&path);
    }

    /// The smallest pinned file from Wikimedia's real address, 29 MB, paused
    /// half way: ATHENA_PACKS_LIVE=1 cargo test --lib real_stretches
    #[tokio::test]
    async fn the_real_stretches_have_the_pinned_hash() {
        if std::env::var_os("ATHENA_PACKS_LIVE").is_none() { return; }
        let file = crate::packs::find(crate::encyclopedia_shelf::FULL).unwrap().files.iter().min_by_key(|f| f.bytes).unwrap();
        let path = std::env::temp_dir().join(format!("athena-cuts-{}", uuid::Uuid::new_v4()));
        let (client, half) = (crate::packs::client().unwrap(), CancellationToken::new());
        assert_eq!(fetch(&client, &path, file, &half, &mut |_, done| if done > file.bytes / 2 { half.cancel() }).await, Err(Stop::Paused));
        assert!(std::fs::metadata(&path).unwrap().len() < file.bytes);
        fetch(&client, &path, file, &CancellationToken::new(), &mut |_, _| {}).await.unwrap();
        crate::verify_file(&path, &file.sha256).unwrap();
        let _ = std::fs::remove_file(&path);
    }
}
