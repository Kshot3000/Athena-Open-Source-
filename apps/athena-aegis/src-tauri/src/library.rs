//! LIBRARY-1: brings one free book to this device.
//!
//! The renderer names a book by its number and never an address. A number of
//! Project Gutenberg becomes that site's own address for the EPUB file; the
//! number of a textbook is looked up in the list that ships with Athena, the
//! same one the page shows. Every step of the way, redirects included, gets
//! tool_runner's public-HTTPS planning and is written into the Privacy list.
use crate::{tool_runner, went_online};
use std::{io::Read, sync::atomic::{AtomicU64, Ordering}, sync::OnceLock, time::Duration};
use tauri::ipc::{Channel, Response};

const MAX_BYTES: usize = 150 * 1024 * 1024;
const MAX_REDIRECTS: usize = 5;
const USER_AGENT: &str = "Athena-Aegis/0.1";
const UNKNOWN: &str = "That is not a book in the library.";
/// Counts up when a download is started or stopped, so an older one ends.
static TURN: AtomicU64 = AtomicU64::new(0);

/// The textbooks: number, title, author, languages, kinds, subjects, licence, file, page.
fn textbooks() -> &'static str {
    static TEXT: OnceLock<String> = OnceLock::new();
    TEXT.get_or_init(|| {
        let mut text = String::new();
        let _ = flate2::read::GzDecoder::new(&include_bytes!("../../ui/vendor/library/textbooks.txt.gz")[..]).read_to_string(&mut text);
        text
    })
}

/// Where a book lies, and the site it may not leave.
fn address(id: &str) -> Result<(String, Option<&'static str>), String> {
    let (kind, number) = id.split_at_checked(1).ok_or(UNKNOWN)?;
    if !(1..=8).contains(&number.len()) || !number.bytes().all(|b| b.is_ascii_digit()) || number.starts_with('0') { return Err(UNKNOWN.into()); }
    match kind {
        "g" => Ok((format!("https://www.gutenberg.org/ebooks/{number}.epub3.images"), Some("gutenberg.org"))),
        "t" => {
            let row = textbooks().lines().find(|line| line.split('\t').next() == Some(number)).ok_or(UNKNOWN)?;
            let file = row.split('\t').nth(7).unwrap_or("");
            if file.is_empty() { return Err("This textbook has no file Athena can open.".into()); }
            Ok((file.to_owned(), None))
        }
        _ => Err(UNKNOWN.into()),
    }
}

fn stays(host: &str, home: Option<&str>) -> bool { home.is_none_or(|home| host == home || host.ends_with(&format!(".{home}"))) }

/// What the owner reads. The site's own words are not shown.
fn refused(status: u16) -> String {
    match status {
        403 | 429 => "The library is busy or refuses downloads right now. Try again later.".into(),
        404 | 410 => "This book is no longer there. Try another edition of it.".into(),
        _ => format!("The library did not send this book ({status}). Try again later."),
    }
}
const DROPPED: &str = "The book did not arrive. Check the internet connection and try again.";

async fn bring(id: &str, turn: u64, mut progress: impl FnMut(u64, u64)) -> Result<Vec<u8>, String> {
    let (mut target, home) = address(id)?;
    let current = || TURN.load(Ordering::Relaxed) == turn;
    for _ in 0..=MAX_REDIRECTS {
        let asked = target.clone();
        let (url, host, addrs) = tauri::async_runtime::spawn_blocking(move || tool_runner::plan_fetch(&asked))
            .await.map_err(|_| DROPPED.to_string())?
            .map_err(|e| if e == went_online::OFFLINE { e } else { DROPPED.into() })?;
        if !stays(&host, home) { return Err("The library sent Athena to another site, so she stopped.".into()); }
        let client = reqwest::Client::builder().no_proxy().redirect(reqwest::redirect::Policy::none())
            .resolve_to_addrs(&host, &addrs).connect_timeout(Duration::from_secs(10)).read_timeout(Duration::from_secs(30))
            .user_agent(USER_AGENT).build().map_err(|_| DROPPED.to_string())?;
        went_online::leaving(&url)?;
        let mut response = client.get(url.clone()).send().await.map_err(|_| DROPPED.to_string())?;
        let status = response.status();
        if status.is_redirection() {
            let next = response.headers().get(reqwest::header::LOCATION).and_then(|v| v.to_str().ok()).ok_or(DROPPED)?;
            let next = url.join(next).map_err(|_| DROPPED.to_string())?;
            // Some libraries still name their files with http. Athena asks over https.
            target = next.as_str().replacen("http://", "https://", 1);
            continue;
        }
        if !status.is_success() { return Err(refused(status.as_u16())); }
        let total = response.content_length().unwrap_or(0);
        const LARGE: &str = "This book is over 150 MB, too large to keep here.";
        if total > MAX_BYTES as u64 { return Err(LARGE.into()); }
        let mut body: Vec<u8> = Vec::with_capacity(total as usize);
        let mut told = 0;
        while let Some(chunk) = response.chunk().await.map_err(|_| DROPPED.to_string())? {
            if !current() { return Err("Stopped.".into()); }
            went_online::allowed()?;
            body.extend_from_slice(&chunk);
            if body.len() > MAX_BYTES { return Err(LARGE.into()); }
            if body.len() - told > 64 * 1024 { told = body.len(); progress(told as u64, total); }
        }
        // A page in place of the file, such as a sign-in or "are you a robot".
        if !body.starts_with(b"PK\x03\x04") { return Err("The library sent a page instead of the book. Try again later.".into()); }
        return Ok(body);
    }
    Err(DROPPED.into())
}

#[derive(Clone, serde::Serialize)]
pub struct Step { done: u64, total: u64 }

#[tauri::command]
pub async fn library_book(id: String, on_progress: Channel<Step>) -> Result<Response, String> {
    let turn = TURN.fetch_add(1, Ordering::Relaxed) + 1;
    bring(&id, turn, |done, total| { let _ = on_progress.send(Step { done, total }); }).await.map(Response::new)
}
#[tauri::command]
pub fn library_stop() { TURN.fetch_add(1, Ordering::Relaxed); }

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_number_becomes_the_sites_own_address_and_nothing_else_does() {
        assert_eq!(address("g2701").unwrap(), ("https://www.gutenberg.org/ebooks/2701.epub3.images".into(), Some("gutenberg.org")));
        for id in ["", "g", "2701", "g27/../1", "g-1", "g0", "g012", "g123456789", "https://example.com", "x1", "t99999999", "é1", "g1?x"] { assert!(address(id).is_err(), "{id}"); }
    }
    #[test]
    fn every_textbook_with_a_file_has_an_https_address() {
        let mut files = 0;
        for line in textbooks().lines().filter(|line| !line.starts_with('#')) {
            let parts: Vec<_> = line.split('\t').collect();
            assert_eq!(parts.len(), 9, "{line}");
            assert!(parts[8].starts_with("https://open.umn.edu/"), "{line}");
            if parts[7].is_empty() { continue; }
            files += 1;
            let (file, home) = address(&format!("t{}", parts[0])).unwrap();
            assert!(home.is_none() && file == parts[7] && reqwest::Url::parse(&file).unwrap().scheme() == "https", "{line}");
        }
        assert!(files > 100, "{files}");
    }
    #[test]
    fn a_gutenberg_book_stays_on_its_site() {
        assert!(stays("www.gutenberg.org", Some("gutenberg.org")) && stays("gutenberg.org", Some("gutenberg.org")));
        assert!(!stays("evilgutenberg.org", Some("gutenberg.org")) && !stays("example.com", Some("gutenberg.org")) && stays("example.com", None));
    }
}
