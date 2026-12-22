//! OFFLINE-1: what the screen may ask of the Wikipedia on this device.
//! Reading and searching are in encyclopedia.rs. Nothing here goes online.

use crate::encyclopedia::{build, indexed, Article, Hit, Library, Passage};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{ipc::Channel, AppHandle, Manager, State};

pub const PACK: &str = "wikipedia-simple";
/// Wikipedia is open and can be asked, so the model may be offered it.
static OPEN: AtomicBool = AtomicBool::new(false);
pub fn ready() -> bool { OPEN.load(Ordering::Relaxed) }

#[derive(Default)]
pub struct Shelf { open: Mutex<Option<Arc<Library>>>, building: Mutex<bool> }

fn places(app: &AppHandle) -> Option<(PathBuf, PathBuf)> { let book = crate::packs::main_file(app, PACK)?; let index = book.with_file_name("search"); Some((book, index)) }

fn library(app: &AppHandle, shelf: &Shelf) -> Result<Arc<Library>, String> {
    let mut open = shelf.open.lock().map_err(|_| "Restart Athena to read Wikipedia.")?;
    let Some((book, index)) = places(app) else { *open = None; OPEN.store(false, Ordering::Relaxed); return Err("Wikipedia is not on this device yet.".into()); };
    if let Some(library) = open.as_ref() { return Ok(library.clone()); }
    if !indexed(&index) { return Err("Wikipedia still has to be made searchable.".into()); }
    let library = Arc::new(Library::open(&book, &index)?);
    *open = Some(library.clone());
    OPEN.store(true, Ordering::Relaxed);
    Ok(library)
}

/// Let go of the files, so that they can be removed, and drop the index.
pub fn close(app: &AppHandle) {
    OPEN.store(false, Ordering::Relaxed);
    if let Ok(mut open) = app.state::<Shelf>().open.lock() { *open = None; }
    if let Ok(root) = crate::packs::root(app) { let _ = std::fs::remove_dir_all(root.join("wikipedia/search")); }
}

#[derive(Serialize)]
pub struct Shown { pub downloaded: bool, pub ready: bool, pub building: bool, pub articles: u64 }

#[tauri::command]
pub async fn encyclopedia_state(app: AppHandle, shelf: State<'_, Shelf>) -> Result<Shown, String> {
    let downloaded = places(&app).is_some();
    let open = library(&app, &shelf).ok();
    Ok(Shown { downloaded, ready: open.is_some(), building: shelf.building.lock().is_ok_and(|b| *b), articles: open.map_or(0, |l| l.count()) })
}

#[derive(Clone, Serialize)]
pub struct Step { done: u64, total: u64 }

/// Make the downloaded Wikipedia searchable. Needed once.
#[tauri::command]
pub async fn encyclopedia_prepare(app: AppHandle, shelf: State<'_, Shelf>, on_progress: Channel<Step>) -> Result<(), String> {
    let (book, index) = places(&app).ok_or("Wikipedia is not on this device yet.")?;
    if indexed(&index) { return Ok(()); }
    { let mut building = shelf.building.lock().map_err(|_| "Restart Athena to read Wikipedia.")?; if *building { return Err("Wikipedia is already being made searchable.".into()); } *building = true; }
    let done = tauri::async_runtime::spawn_blocking(move || build(&book, &index, |done, total| { let _ = on_progress.send(Step { done, total }); true })).await;
    if let Ok(mut building) = shelf.building.lock() { *building = false; }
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
