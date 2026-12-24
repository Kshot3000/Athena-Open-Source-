//! OFFLINE-1: what the screen may ask of the Wikipedia on this device.
//! Reading and searching are in encyclopedia.rs. Nothing here goes online.
//!
//! WIKI-FULL-1: there are two. The full English one is used as soon as it is
//! ready; until then, and without it, the small one answers.

use crate::encyclopedia::{build, indexed, Article, Hit, Library, Passage, Place};
use crate::packs::Pack;
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{ipc::Channel, AppHandle, Manager, State};

pub const SMALL: &str = "wikipedia-simple";
pub const FULL: &str = "wikipedia-full";
/// Which Wikipedia is open and can be asked, so the model may be offered it:
/// 0 none, 1 the small one, 2 the full one.
static OPEN: AtomicU8 = AtomicU8::new(0);
/// The owner removes the one that is being made searchable.
static STOP: AtomicBool = AtomicBool::new(false);
/// How far the text of the open Wikipedia goes, or None without one.
pub fn written_until() -> Option<&'static str> { [None, Some("November 2023"), Some("May 2026")][OPEN.load(Ordering::Relaxed) as usize] }

#[derive(Default)]
pub struct Shelf { open: Mutex<Option<(&'static str, Arc<Library>)>>, building: Mutex<Option<&'static str>> }

pub fn places_in(folder: &Path, pack: &Pack) -> Vec<Place> {
    pack.files.iter().map(|f| Place { path: folder.join(&f.name), whole: f.whole, footer: f.footer, rows: f.rows }).collect()
}

fn places(app: &AppHandle, id: &str) -> Option<(Vec<Place>, PathBuf)> {
    let folder = crate::packs::folder(app, id)?;
    Some((places_in(&folder, crate::packs::find(id).ok()?), folder.join("search")))
}

fn library(app: &AppHandle, shelf: &Shelf) -> Result<Arc<Library>, String> {
    let mut open = shelf.open.lock().map_err(|_| "Restart Athena to read Wikipedia.")?;
    let mut downloaded = false;
    for (id, mark) in [(FULL, 2), (SMALL, 1)] {
        let Some((book, index)) = places(app, id) else { continue };
        downloaded = true;
        if let Some((_, library)) = open.as_ref().filter(|(at, _)| *at == id) { return Ok(library.clone()); }
        if !indexed(&index) { continue; }
        let library = Arc::new(Library::open(&book, &index)?);
        *open = Some((id, library.clone()));
        OPEN.store(mark, Ordering::Relaxed);
        return Ok(library);
    }
    *open = None;
    OPEN.store(0, Ordering::Relaxed);
    Err(if downloaded { "Wikipedia still has to be made searchable." } else { "Wikipedia is not on this device yet." }.into())
}

/// Let go of one Wikipedia, so that it can be removed, and drop its index.
pub async fn close(app: &AppHandle, id: &str) -> Result<(), String> {
    let shelf = app.state::<Shelf>();
    let building = || shelf.building.lock().is_ok_and(|b| *b == Some(if id == FULL { FULL } else { SMALL }));
    if building() {
        STOP.store(true, Ordering::Relaxed);
        for _ in 0..240 { if !building() { break; } tokio::time::sleep(std::time::Duration::from_millis(250)).await; }
        if building() { return Err("Wikipedia is still being made searchable. Try again in a minute.".into()); }
    }
    if let Ok(mut open) = shelf.open.lock() { if open.as_ref().is_some_and(|(at, _)| *at == id) { *open = None; OPEN.store(0, Ordering::Relaxed); } }
    let folder = crate::packs::root(app)?.join(&crate::packs::find(id)?.folder);
    for index in ["search", "search.part"] { let _ = std::fs::remove_dir_all(folder.join(index)); }
    Ok(())
}

#[derive(Serialize)]
pub struct Shown {
    pub downloaded: bool,
    pub ready: bool,
    pub building: bool,
    pub articles: u64,
    /// The full one answers now.
    pub full: bool,
    /// A Wikipedia is downloaded and not searchable yet.
    pub waiting: bool,
}

/// The one that still has to be made searchable. The small one comes first,
/// because it is done in seconds.
fn unprepared(app: &AppHandle) -> Option<(&'static str, Vec<Place>, PathBuf)> {
    [SMALL, FULL].into_iter().find_map(|id| places(app, id).filter(|(_, index)| !indexed(index)).map(|(book, index)| (id, book, index)))
}

#[tauri::command]
pub async fn encyclopedia_state(app: AppHandle, shelf: State<'_, Shelf>) -> Result<Shown, String> {
    let open = library(&app, &shelf).ok();
    let waiting = unprepared(&app).is_some();
    Ok(Shown {
        downloaded: open.is_some() || waiting, ready: open.is_some(), building: shelf.building.lock().is_ok_and(|b| b.is_some()),
        articles: open.map_or(0, |l| l.count()), full: OPEN.load(Ordering::Relaxed) == 2, waiting,
    })
}

#[derive(Clone, Serialize)]
pub struct Step { done: u64, total: u64 }

/// Make a downloaded Wikipedia searchable. Needed once for each.
#[tauri::command]
pub async fn encyclopedia_prepare(app: AppHandle, shelf: State<'_, Shelf>, on_progress: Channel<Step>) -> Result<(), String> {
    let Some((id, book, index)) = unprepared(&app) else { return library(&app, &shelf).map(|_| ()); };
    // What was begun before already holds part of the space.
    if let (Some(folder), false) = (index.parent(), index.with_extension("part").exists()) { crate::packs::check_space(folder, crate::packs::find(id)?.room)?; }
    { let mut building = shelf.building.lock().map_err(|_| "Restart Athena to read Wikipedia.")?; if building.is_some() { return Err("Wikipedia is already being made searchable.".into()); } *building = Some(id); }
    STOP.store(false, Ordering::Relaxed);
    let done = tauri::async_runtime::spawn_blocking(move || build(&book, &index, |done, total| { let _ = on_progress.send(Step { done, total }); !STOP.load(Ordering::Relaxed) })).await;
    if let Ok(mut building) = shelf.building.lock() { *building = None; }
    done.map_err(|_| "Wikipedia could not be made searchable.".to_string())?
}

async fn with<T: Send + 'static>(app: &AppHandle, shelf: &Shelf, work: impl FnOnce(&Library) -> Result<T, String> + Send + 'static) -> Result<T, String> {
    let library = library(app, shelf)?;
    tauri::async_runtime::spawn_blocking(move || work(&library)).await.map_err(|_| "Wikipedia could not be read.".to_string())?
}

#[tauri::command]
pub async fn encyclopedia_search(app: AppHandle, shelf: State<'_, Shelf>, question: String) -> Result<Vec<Hit>, String> {
    let question: String = question.chars().take(300).collect();
    with(&app, &shelf, move |l| l.search(&question, 12)).await
}

#[tauri::command]
pub async fn encyclopedia_article(app: AppHandle, shelf: State<'_, Shelf>, id: u64) -> Result<Article, String> { with(&app, &shelf, move |l| l.article(id)).await }

#[tauri::command]
pub async fn encyclopedia_passages(app: AppHandle, shelf: State<'_, Shelf>, question: String) -> Result<Vec<Passage>, String> {
    let question: String = question.chars().take(300).collect();
    with(&app, &shelf, move |l| l.passages(&question, 3, 1300)).await
}
