//! MUSIC-2: the one folder the owner chose for the Music view. The page never
//! names a place on this PC: it asks for the folder, gets a list of songs, and
//! reads one of them by the path inside that folder. Only sound files, only
//! below that folder, only to read. Nothing here is told to the model.

use serde::{Deserialize, Serialize};
use std::path::{Component, Path, PathBuf};
use std::time::{Duration, Instant};
use tauri::{ipc::Response, AppHandle, Manager};

pub const FILE: &str = "music-folder.json";
const KINDS: [&str; 9] = ["mp3", "m4a", "aac", "flac", "wav", "ogg", "oga", "opus", "weba"];
const MOST: usize = 5000;
const DEEP: usize = 10;
const LARGEST: u64 = 80 * 1024 * 1024;
/// Enough for the names and the cover at the front of a file.
const HEAD: u64 = 2 * 1024 * 1024;

#[derive(Serialize, Deserialize)]
struct Kept { folder: PathBuf }

#[derive(Debug, PartialEq, Serialize)]
pub struct Song {
    /// Inside the folder, always with forward slashes.
    pub path: String,
    pub size: u64,
    /// In a cloud folder and not on this PC yet: reading it would fetch it.
    pub away: bool,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Folder { pub name: String, pub songs: Vec<Song>, pub more: bool }

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map(|dir| dir.join(crate::profiles::own(FILE))).map_err(|_| "App settings folder unavailable".into())
}
fn kept(app: &AppHandle) -> Result<Option<PathBuf>, String> {
    let Ok(text) = std::fs::read_to_string(file(app)?) else { return Ok(None) };
    Ok(serde_json::from_str::<Kept>(&text).ok().map(|k| k.folder))
}
fn is_song(path: &Path) -> bool {
    path.extension().and_then(|e| e.to_str()).is_some_and(|e| KINDS.contains(&e.to_ascii_lowercase().as_str()))
}
#[cfg(windows)]
fn away(meta: &std::fs::Metadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    // OFFLINE, RECALL_ON_OPEN and RECALL_ON_DATA_ACCESS: kept in the cloud.
    meta.file_attributes() & (0x1000 | 0x4_0000 | 0x40_0000) != 0
}
#[cfg(not(windows))]
fn away(_: &std::fs::Metadata) -> bool { false }

/// Every song below the folder, by name. Links are not followed.
fn list(root: &Path) -> Result<Folder, String> {
    let (mut songs, mut waiting, started, mut more) = (Vec::new(), vec![(root.to_path_buf(), 0)], Instant::now(), false);
    std::fs::read_dir(root).map_err(|_| "Your music folder could not be opened. Choose it again.".to_string())?;
    while let Some((folder, depth)) = waiting.pop() {
        let Ok(entries) = std::fs::read_dir(&folder) else { continue };
        for entry in entries.flatten() {
            if songs.len() >= MOST || started.elapsed() > Duration::from_secs(6) { more = true; waiting.clear(); break; }
            let (Ok(kind), name) = (entry.file_type(), entry.file_name()) else { continue };
            if kind.is_symlink() || name.to_string_lossy().starts_with('.') { continue; }
            let path = entry.path();
            if kind.is_dir() { if depth < DEEP { waiting.push((path, depth + 1)); } else { more = true; } continue; }
            if !is_song(&path) { continue; }
            let (Ok(meta), Ok(inside)) = (entry.metadata(), path.strip_prefix(root)) else { continue };
            let Some(parts) = inside.components().map(|c| c.as_os_str().to_str()).collect::<Option<Vec<_>>>() else { continue };
            songs.push(Song { path: parts.join("/"), size: meta.len(), away: away(&meta) });
        }
    }
    songs.sort_by_cached_key(|s| s.path.to_lowercase());
    let name = root.file_name().and_then(|n| n.to_str()).unwrap_or("Music").to_string();
    Ok(Folder { name, songs, more })
}

/// The real place of one song, and only when it lies below the folder.
fn inside(root: &Path, path: &str) -> Result<PathBuf, String> {
    let gone = || "That song is no longer in your music folder.".to_string();
    let wanted = Path::new(path);
    if path.is_empty() || path.contains('\\') || path.contains(':') || !wanted.components().all(|c| matches!(c, Component::Normal(_))) || !is_song(wanted) { return Err(gone()); }
    let (root, real) = (std::fs::canonicalize(root).map_err(|_| gone())?, std::fs::canonicalize(root.join(wanted)).map_err(|_| gone())?);
    if !real.starts_with(&root) || !real.is_file() || !is_song(&real) { return Err(gone()); }
    Ok(real)
}
fn read(root: &Path, path: &str, head: bool) -> Result<Vec<u8>, String> {
    use std::io::Read;
    let real = inside(root, path)?;
    let open = std::fs::File::open(&real).map_err(|_| "That song could not be opened.".to_string())?;
    let size = open.metadata().map_err(|_| "That song could not be opened.".to_string())?.len();
    if !head && size > LARGEST { return Err("too-big".into()); }
    let mut bytes = Vec::with_capacity(size.min(if head { HEAD } else { LARGEST }) as usize);
    open.take(if head { HEAD } else { LARGEST }).read_to_end(&mut bytes).map_err(|_| "That song could not be read.".to_string())?;
    Ok(bytes)
}

/// The songs of the kept folder, or `None` when there is none. With `pick` the
/// owner chooses one first, in the system's own window.
#[tauri::command]
pub async fn music_folder(app: AppHandle, pick: bool) -> Result<Option<Folder>, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    { let _ = (app, pick); return Ok(None); }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        if pick {
            let asking = app.clone();
            let picked = tauri::async_runtime::spawn_blocking(move || {
                let _turn = crate::file_window::turn()?;
                Ok::<_, String>(crate::file_window::ask(&asking, "Choose the folder with your music").blocking_pick_folder())
            }).await.map_err(|_| "The folder picker was interrupted".to_string())??;
            if let Some(picked) = picked {
                let path = picked.into_path().map_err(|_| "That location is not a local folder".to_string())?;
                let real = std::fs::canonicalize(&path).map_err(|_| "That folder could not be opened".to_string())?;
                if crate::agent_tools::path_is_sensitive(&real) { return Err("Aegis refused: that folder is a credential store.".into()); }
                if real.parent().is_none() { return Err("Choose a folder with music, not a whole drive.".into()); }
                let place = file(&app)?;
                if let Some(parent) = place.parent() { let _ = std::fs::create_dir_all(parent); }
                std::fs::write(place, serde_json::to_string(&Kept { folder: real }).map_err(|_| "Your choice could not be kept")?).map_err(|_| "Your choice could not be kept".to_string())?;
            }
        }
        let Some(root) = kept(&app)? else { return Ok(None) };
        tauri::async_runtime::spawn_blocking(move || list(&root)).await.map_err(|_| "Reading your music folder was interrupted".to_string())?.map(Some)
    }
}

/// One song, or just its front with the names and the cover.
#[tauri::command]
pub async fn music_read(app: AppHandle, path: String, head: bool) -> Result<Response, String> {
    let root = kept(&app)?.ok_or("Choose your music folder first.")?;
    tauri::async_runtime::spawn_blocking(move || read(&root, &path, head)).await.map_err(|_| "Reading that song was interrupted".to_string())?.map(Response::new)
}

/// Forget the folder. The music in it is not touched.
#[tauri::command]
pub fn music_forget(app: AppHandle) -> Result<(), String> {
    let place = file(&app)?;
    if place.exists() { std::fs::remove_file(place).map_err(|_| "The folder could not be forgotten. Try again.".to_string())?; }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Shelf(PathBuf);
    impl Shelf { fn path(&self) -> &Path { &self.0 } }
    impl Drop for Shelf { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    fn shelf() -> Shelf {
        let dir = Shelf(std::env::temp_dir().join(format!("athena-music-{}", uuid::Uuid::new_v4())));
        let root = dir.path().join("Music");
        for folder in ["Bach", ".hidden"] { std::fs::create_dir_all(root.join(folder)).unwrap(); }
        for (path, size) in [("b.mp3", 10), ("A.FLAC", 20), ("Bach/one.ogg", 30), ("Bach/notes.txt", 5), (".hidden/x.mp3", 5), ("cover.jpg", 5)] { std::fs::write(root.join(path), vec![7u8; size]).unwrap(); }
        std::fs::write(dir.path().join("secret.mp3"), b"secret").unwrap();
        dir
    }

    #[test]
    fn only_songs_are_listed_and_by_name() {
        let dir = shelf(); let found = list(&dir.path().join("Music")).unwrap();
        assert_eq!(found.name, "Music"); assert!(!found.more);
        assert_eq!(found.songs.iter().map(|s| (s.path.as_str(), s.size)).collect::<Vec<_>>(), [("A.FLAC", 20), ("b.mp3", 10), ("Bach/one.ogg", 30)]);
        assert!(list(&dir.path().join("nothing")).is_err());
    }

    #[test]
    fn nothing_outside_the_folder_can_be_read() {
        let dir = shelf(); let root = dir.path().join("Music");
        assert_eq!(read(&root, "Bach/one.ogg", false).unwrap().len(), 30);
        let whole = dir.path().join("secret.mp3");
        for path in ["../secret.mp3", "Bach/../../secret.mp3", whole.to_str().unwrap(), "", "Bach", "Bach/notes.txt", "Bach\\one.ogg", "C:one.mp3", "gone.mp3", "./b.mp3/.."] { assert!(read(&root, path, false).is_err(), "{path}"); }
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(dir.path().join("secret.mp3"), root.join("link.mp3")).unwrap();
            assert!(read(&root, "link.mp3", false).is_err()); assert_eq!(list(&root).unwrap().songs.len(), 3);
        }
    }

    #[test]
    fn the_front_is_enough_for_a_name_and_a_huge_file_is_refused() {
        let dir = shelf(); let root = dir.path().join("Music");
        let big = std::fs::File::create(root.join("big.wav")).unwrap(); big.set_len(LARGEST + 1).unwrap();
        assert_eq!(read(&root, "big.wav", true).unwrap().len() as u64, HEAD);
        assert_eq!(read(&root, "big.wav", false).unwrap_err(), "too-big");
    }
}
