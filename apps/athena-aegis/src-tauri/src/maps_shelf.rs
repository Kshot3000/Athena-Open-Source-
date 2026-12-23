//! OFFLINE-2: what the screen may ask of the street maps on this device.
//! Reading and fetching are in maps.rs.

use crate::map_near::here;
use crate::map_route::{reach, route, Mode, Route};
use crate::maps::{file_of, find, world_area, Area, Name, Online, Plan, Saved, WORLD};
use serde::Serialize;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tauri::{ipc::{Channel, Response}, AppHandle, State};

/// The areas on this device, opened on first use, and the one being fetched.
#[derive(Default)]
pub struct Shelf { open: Mutex<Option<Arc<Vec<Saved>>>>, planned: Mutex<Option<(Area, Plan, Option<Plan>)>>, busy: AtomicBool, stop: Arc<AtomicBool> }

const LOCKED: &str = "Restart Athena to use the maps.";
fn folder(app: &AppHandle) -> Result<PathBuf, String> { Ok(crate::packs::root(app)?.join("maps")) }

fn maps(app: &AppHandle, shelf: &Shelf) -> Result<Arc<Vec<Saved>>, String> {
    let mut open = shelf.open.lock().map_err(|_| LOCKED)?;
    if let Some(maps) = open.as_ref() { return Ok(maps.clone()); }
    let mut found: Vec<Saved> = match std::fs::read_dir(folder(app)?) {
        Ok(rows) => rows.flatten().map(|e| e.path()).filter(|p| p.extension().is_some_and(|e| e == "map")).filter_map(|p| Saved::open(&p).ok()).collect(),
        Err(_) => vec![],
    };
    found.sort_by(|a, b| a.area.name.cmp(&b.area.name));
    let maps = Arc::new(found);
    *open = Some(maps.clone());
    Ok(maps)
}
fn reopen(shelf: &Shelf) { if let Ok(mut open) = shelf.open.lock() { *open = None; } }

#[derive(Serialize)]
pub struct Kept { #[serde(flatten)] area: Area, bytes: u64, places: usize }

/// The areas on this device. The world is not listed; it comes with the first.
#[tauri::command]
pub async fn map_areas(app: AppHandle, shelf: State<'_, Shelf>) -> Result<Vec<Kept>, String> {
    Ok(maps(&app, &shelf)?.iter().filter(|m| m.area.id != "world").map(|m| Kept { area: m.area.clone(), bytes: m.bytes, places: m.count() }).collect())
}

/// How many bytes an area needs. Reads the world file's directory only.
#[tauri::command]
pub async fn map_plan(app: AppHandle, shelf: State<'_, Shelf>, area: Area) -> Result<u64, String> {
    area.check()?;
    let online = Online::new(WORLD)?;
    let plan = online.plan(Some(&area)).await?;
    let world = if file_of(&folder(&app)?, "world").is_file() { None } else { Some(online.plan(None).await?) };
    let bytes = plan.bytes + world.as_ref().map_or(0, |w| w.bytes);
    *shelf.planned.lock().map_err(|_| LOCKED)? = Some((area, plan, world));
    Ok(bytes)
}

#[derive(Clone, Serialize)]
pub struct Step { done: u64, total: u64 }

/// Fetch the area that was planned last.
#[tauri::command]
pub async fn map_download(app: AppHandle, shelf: State<'_, Shelf>, id: String, on_progress: Channel<Step>) -> Result<(), String> {
    let (area, plan, world) = shelf.planned.lock().map_err(|_| LOCKED)?.clone().filter(|(a, ..)| a.id == id).ok_or("Choose the area again.")?;
    if shelf.busy.swap(true, Ordering::SeqCst) { return Err("One map is being downloaded already.".into()); }
    shelf.stop.store(false, Ordering::SeqCst);
    let done = async {
        let folder = folder(&app)?;
        std::fs::create_dir_all(&folder).map_err(|_| "Athena could not write to this drive.")?;
        let first = world.as_ref().map_or(0, |w| w.bytes);
        let total = first + plan.bytes;
        crate::packs::check_space(&folder, total)?;
        let online = Online::new(WORLD)?;
        let stop = shelf.stop.clone();
        let step = |before: u64| { let (stop, on) = (stop.clone(), on_progress.clone()); move |done: u64, _: u64| { let _ = on.send(Step { done: before + done, total }); !stop.load(Ordering::SeqCst) } };
        if let Some(world) = &world { online.fetch(world, &world_area(), &file_of(&folder, "world"), step(0)).await?; }
        online.fetch(&plan, &area, &file_of(&folder, &area.id), step(first)).await
    }.await;
    shelf.busy.store(false, Ordering::SeqCst);
    reopen(&shelf);
    done
}

#[tauri::command]
pub fn map_stop(shelf: State<'_, Shelf>) { shelf.stop.store(true, Ordering::SeqCst); }

/// Remove an area. The world goes with the last one.
#[tauri::command]
pub async fn map_remove(app: AppHandle, shelf: State<'_, Shelf>, id: String) -> Result<(), String> {
    let open = maps(&app, &shelf)?;
    if id == "world" || !open.iter().any(|m| m.area.id == id) { return Err("That area is not on this device.".into()); }
    let last = open.iter().filter(|m| m.area.id != "world").count() == 1;
    drop(open);
    reopen(&shelf);
    let folder = folder(&app)?;
    std::fs::remove_file(file_of(&folder, &id)).map_err(|_| "That map is in use. Close Athena, open her again and retry.")?;
    if last { let _ = std::fs::remove_file(file_of(&folder, "world")); }
    Ok(())
}

/// One square of the map, or no bytes when it is not on this device.
#[tauri::command]
pub async fn map_tile(app: AppHandle, shelf: State<'_, Shelf>, z: u8, x: u32, y: u32) -> Result<Response, String> {
    Ok(Response::new(maps(&app, &shelf)?.iter().find_map(|m| m.tile(z, x, y)).unwrap_or_default()))
}

/// The towns of the world, as points of light for the globe.
#[tauri::command]
pub async fn map_lights(app: AppHandle, shelf: State<'_, Shelf>) -> Result<Vec<(f64, f64)>, String> {
    Ok(maps(&app, &shelf)?.iter().find(|m| m.area.id == "world").map(Saved::lights).unwrap_or_default())
}

/// Places, streets and house numbers in the saved areas, nearest to a point first.
#[tauri::command]
pub async fn map_find(app: AppHandle, shelf: State<'_, Shelf>, words: String, lat: f64, lon: f64) -> Result<Vec<Name>, String> {
    let words: String = words.chars().take(120).collect();
    let open = maps(&app, &shelf)?;
    tauri::async_runtime::spawn_blocking(move || find(&open.iter().collect::<Vec<_>>(), &words, (lat, lon), 12)).await.map_err(|_| "The map could not be searched.".into())
}

type Point = (f64, f64);
async fn beside<T: Send + 'static>(app: &AppHandle, shelf: &Shelf, work: impl FnOnce(&[&Saved]) -> T + Send + 'static) -> Result<T, String> {
    let open = maps(app, shelf)?;
    tauri::async_runtime::spawn_blocking(move || work(&open.iter().filter(|m| m.area.id != "world").collect::<Vec<_>>())).await.map_err(|_| "The map could not be read.".into())
}
fn on_earth(points: &[Point]) -> Result<(), String> { if points.iter().all(|p| p.0.abs() <= 85.0 && p.1.abs() <= 180.0) { Ok(()) } else { Err("That is not a place on Earth.".into()) } }

/// The way between two points (latitude, longitude), worked out on this device.
#[tauri::command]
pub async fn map_route(app: AppHandle, shelf: State<'_, Shelf>, from: Point, to: Point, mode: Mode) -> Result<Route, String> {
    on_earth(&[from, to])?;
    beside(&app, &shelf, move |maps| route(maps.to_vec(), from, to, mode)).await?
}
/// The streets one gets to within some minutes, in five shares of the time.
#[tauri::command]
pub async fn map_reach(app: AppHandle, shelf: State<'_, Shelf>, from: Point, mode: Mode, minutes: f64) -> Result<Vec<Vec<[f64; 4]>>, String> {
    on_earth(&[from])?;
    beside(&app, &shelf, move |maps| reach(maps.to_vec(), from, mode, minutes)).await?
}
/// The address of a spot, or the street beside it.
#[tauri::command]
pub async fn map_here(app: AppHandle, shelf: State<'_, Shelf>, lat: f64, lon: f64) -> Result<Option<Name>, String> {
    on_earth(&[(lat, lon)])?;
    beside(&app, &shelf, move |maps| here(maps, lat, lon)).await
}
