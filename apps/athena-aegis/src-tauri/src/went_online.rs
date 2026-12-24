//! PRIVACY-1: what went online, and the switch that stops it.
//!
//! The window itself cannot reach the internet (its content policy allows
//! only the app's own files), so every request leaves through native code.
//! Each of those places calls `leaving` with the address right before it
//! sends. That writes the address into a journal kept on this device only,
//! or refuses because the owner told Athena to stay offline.
//! `tests/privacy.test.mjs` fails when a new sender skips it.
//!
//! The requests to her own model on 127.0.0.1 never leave the device and are
//! not listed.
use serde::{Deserialize, Serialize};
use std::{
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tauri::{AppHandle, Manager, State};

pub const OFFLINE: &str = "Athena is set to stay offline. Turn that off in Privacy to use the internet.";
pub const LOG: &str = "went-online.json";
pub const SWITCH: &str = "stay-offline";
const CHILD: &str = "Athena stays offline in a child's profile.";
const DAY: u64 = 86_400_000;
const KEEP_DAYS: u64 = 30;
const MAX_VISITS: usize = 1000;
const MAX_ADDRESS: usize = 600;
/// A map view asks one site for dozens of pictures; that is one line.
const SAME_VISIT: u64 = 10 * 60_000;
const SAVE_EVERY: Duration = Duration::from_secs(5);

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Visit {
    /// First and last request, in milliseconds since 1970.
    pub first: u64,
    pub last: u64,
    pub host: String,
    /// The newest address, exactly as asked for, cut only when very long.
    pub address: String,
    pub times: u32,
}

#[derive(Default)]
struct Journal { folder: Option<PathBuf>, log: String, switch: String, offline: bool, visits: Vec<Visit>, saved: Option<Instant> }

static JOURNAL: Mutex<Journal> = Mutex::new(Journal { folder: None, log: String::new(), switch: String::new(), offline: false, visits: Vec::new(), saved: None });

/// Two addresses that differ only by numbers in the path, like the squares
/// of one map. What was searched for is never folded away.
fn alike(a: &str, b: &str) -> bool {
    let shape = |address: &str| {
        let (path, query) = address.split_once('?').unwrap_or((address, ""));
        (path.chars().filter(|c| !c.is_ascii_digit()).collect::<String>(), query.to_owned())
    };
    shape(a) == shape(b)
}

fn write(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(folder) = path.parent() { std::fs::create_dir_all(folder)?; }
    let part = path.with_extension("part");
    std::fs::write(&part, bytes)?;
    std::fs::rename(&part, path)
}

impl Journal {
    fn open(folder: PathBuf, log: String, switch: String, now: u64) -> Self {
        let visits = std::fs::read(folder.join(&log)).ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default();
        // When the switch cannot be read, staying offline is the safe answer.
        let offline = folder.join(&switch).try_exists().unwrap_or(true);
        let mut journal = Self { folder: Some(folder), log, switch, offline, visits, saved: None };
        journal.trim(now);
        journal
    }
    fn trim(&mut self, now: u64) {
        self.visits.retain(|v| now.saturating_sub(v.last) < KEEP_DAYS * DAY);
        let extra = self.visits.len().saturating_sub(MAX_VISITS);
        self.visits.drain(..extra);
    }
    fn note(&mut self, host: &str, address: &str, now: u64) -> Result<(), String> {
        if self.offline { return Err(OFFLINE.into()); }
        let address: String = address.chars().take(MAX_ADDRESS).collect();
        let known = self.visits.iter_mut().rev()
            .take_while(|v| now.saturating_sub(v.last) < SAME_VISIT)
            .find(|v| v.host == host && alike(&v.address, &address));
        let fresh = known.is_none();
        match known {
            Some(visit) => { visit.times = visit.times.saturating_add(1); visit.last = now; visit.address = address; }
            None => self.visits.push(Visit { first: now, last: now, host: host.into(), address, times: 1 }),
        }
        self.trim(now);
        if fresh || self.saved.is_none_or(|at| at.elapsed() > SAVE_EVERY) { let _ = self.save(); }
        Ok(())
    }
    fn save(&mut self) -> Result<(), String> {
        let Some(folder) = &self.folder else { return Ok(()) };
        let bytes = serde_json::to_vec(&self.visits).map_err(|_| "The list could not be saved.")?;
        write(&folder.join(&self.log), &bytes).map_err(|_| "The list could not be saved on this device.")?;
        self.saved = Some(Instant::now());
        Ok(())
    }
    fn set_offline(&mut self, offline: bool) -> Result<(), String> {
        let path = self.folder.as_ref().ok_or("Athena's settings folder is unavailable.")?.join(&self.switch);
        if offline {
            // Stop first: a full disk must not keep her online.
            self.offline = true;
            write(&path, b"").map_err(|_| "Athena is offline now, but this device would not save that. It lasts until she closes.".into())
        } else {
            match std::fs::remove_file(&path) {
                Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("This device would not save that, so Athena stays offline.".into()),
                _ => { self.offline = false; Ok(()) }
            }
        }
    }
    fn clear(&mut self) -> Result<(), String> {
        self.visits.clear();
        self.save()
    }
}

fn now() -> u64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64) }

fn journal() -> std::sync::MutexGuard<'static, Journal> { JOURNAL.lock().unwrap_or_else(|broken| broken.into_inner()) }

/// Read the switch and the list of the person who is using her, before
/// anything can be sent.
pub fn open(folder: PathBuf) { *journal() = Journal::open(folder, crate::profiles::own(LOG), crate::profiles::own(SWITCH), now()); }

/// Refuse while the owner wants her offline. For steps that touch the
/// network before the request itself, such as looking up a site's address.
pub fn allowed() -> Result<(), String> { if crate::profiles::child() { return Err(CHILD.into()); } if journal().offline { Err(OFFLINE.into()) } else { Ok(()) } }

/// Call right before sending. Lists the address, or refuses.
pub fn leaving(url: &reqwest::Url) -> Result<(), String> {
    if crate::profiles::child() { return Err(CHILD.into()); }
    journal().note(url.host_str().unwrap_or("unknown"), url.as_str(), now())
}

/// Resolves once she is told to stay offline, to cut a transfer short.
#[cfg_attr(not(all(target_os = "windows", feature = "signed-updates")), allow(dead_code))]
pub async fn told_to_stop() { while allowed().is_ok() { tokio::time::sleep(Duration::from_millis(250)).await; } }

#[derive(Serialize)]
pub struct Online { offline: bool, visits: Vec<Visit>, keep_days: u64 }

fn online(journal: &Journal) -> Online {
    Online { offline: journal.offline, visits: journal.visits.iter().rev().cloned().collect(), keep_days: KEEP_DAYS }
}

#[tauri::command]
pub fn online_visits() -> Online { let mut journal = journal(); journal.trim(now()); online(&journal) }

#[tauri::command]
pub fn online_clear() -> Result<Online, String> { let mut journal = journal(); journal.clear()?; Ok(online(&journal)) }

/// The off switch. It also stops a download that is running.
#[tauri::command]
pub fn stay_offline(offline: bool, downloads: State<'_, crate::packs::Downloads>) -> Result<Online, String> {
    let mut journal = journal();
    let done = journal.set_offline(offline);
    if journal.offline { crate::packs::pack_pause(downloads); crate::mcp::hang_up_all(); }
    done.map(|()| online(&journal))
}

/// The native half of "Delete everything she remembers": the list of what
/// went online, her note of the last tidied folder, and kept map data.
/// Settings, downloads and files saved for the owner stay.
#[tauri::command]
pub fn forget_native(app: AppHandle) -> Result<(), String> {
    journal().clear()?;
    let gone = |result: std::io::Result<()>| match result {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("Some of it is in use. Close Athena, open her again and retry.".to_string()),
        _ => Ok(()),
    };
    gone(std::fs::remove_file(crate::pc_journal(&app)?))?;
    crate::calendar::forget(&app)?;
    crate::mail::forget(&app)?;
    crate::search_key::forget(&app)?;
    crate::law_feeds::forget(&app)?;
    let cache = app.path().app_cache_dir().map_err(|_| "App cache folder unavailable".to_string())?;
    gone(std::fs::remove_dir_all(cache.join("world")))
}

#[cfg(test)]
mod tests {
    use super::*;
    const NOW: u64 = 1_798_000_000_000;

    struct Folder(PathBuf);
    impl Folder {
        fn new(name: &str) -> Self {
            let path = std::env::temp_dir().join(format!("athena-online-{name}-{}", std::process::id()));
            let _ = std::fs::remove_dir_all(&path);
            Self(path)
        }
    }
    impl Drop for Folder { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    #[test]
    fn every_search_is_its_own_line_and_a_map_is_one() {
        let mut j = Journal::default();
        for x in 0..40 { j.note("tiles.maps.eox.at", &format!("https://tiles.maps.eox.at/g/7/{x}/9.jpg"), NOW + x).unwrap(); }
        assert_eq!((j.visits.len(), j.visits[0].times, j.visits[0].last), (1, 40, NOW + 39));
        for year in ["2025", "2026"] { j.note("html.duckduckgo.com", &format!("https://html.duckduckgo.com/html/?q=budget+{year}"), NOW + 50).unwrap(); }
        assert_eq!(j.visits.len(), 3, "searches that differ by a number are both shown");
        // The same map much later is a new visit.
        j.note("tiles.maps.eox.at", "https://tiles.maps.eox.at/g/7/1/9.jpg", NOW + SAME_VISIT + 100).unwrap();
        assert_eq!(j.visits.len(), 4);
    }

    #[test]
    fn the_list_survives_a_restart_and_old_lines_leave() {
        let dir = Folder::new("restart");
        let mut j = Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW);
        assert!(!j.offline && j.visits.is_empty());
        j.note("news.google.com", "https://news.google.com/rss", NOW).unwrap();
        let again = Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW + DAY);
        assert_eq!(again.visits, j.visits);
        assert!(Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW + KEEP_DAYS * DAY).visits.is_empty());
        j.clear().unwrap();
        assert!(Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW).visits.is_empty());
        for i in 0..MAX_VISITS + 5 { j.note(&format!("h{i}.example"), "https://x.example/", NOW).unwrap(); }
        assert_eq!((j.visits.len(), j.visits[0].host.as_str()), (MAX_VISITS, "h5.example"));
        std::fs::write(dir.0.join(LOG), b"{broken").unwrap();
        assert!(Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW).visits.is_empty());
    }

    #[test]
    fn offline_refuses_lists_nothing_and_is_remembered() {
        let dir = Folder::new("switch");
        let mut j = Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW);
        j.set_offline(true).unwrap();
        assert_eq!(j.note("example.com", "https://example.com/", NOW), Err(OFFLINE.into()));
        assert!(j.visits.is_empty());
        let mut j = Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW);
        assert!(j.offline, "still offline after a restart");
        j.set_offline(false).unwrap();
        j.set_offline(false).unwrap();
        j.note("example.com", "https://example.com/", NOW).unwrap();
        assert!(!Journal::open(dir.0.clone(), LOG.into(), SWITCH.into(), NOW).offline);
    }

    #[test]
    fn a_disk_that_will_not_save_still_stops_her() {
        let dir = Folder::new("disk");
        std::fs::write(&dir.0, b"a file where the folder should be").unwrap();
        let mut j = Journal { folder: Some(dir.0.clone()), log: LOG.into(), switch: SWITCH.into(), ..Default::default() };
        assert!(j.set_offline(true).is_err());
        assert!(j.offline);
        let _ = std::fs::remove_file(&dir.0);
    }
}
