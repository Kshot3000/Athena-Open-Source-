//! BLENDER-1: 3D scenes, built and drawn by the real Blender on this PC.
//!
//! Blender is a program of its own (GPL-3.0-or-later). Athena starts it like
//! any other program and shares no code with it. She uses the copy the owner
//! already has, or the official one from Downloads.
//!
//! The renderer supplies a list of shapes with numbers, never code, a path or
//! an argument. This module checks every number, writes the list to a file and
//! starts Blender with the one script that ships in the app
//! (../blender/scene.py). It ends with the scene. What comes out (a picture or
//! a film, a .blend and a .glb) stays in Athena's data folder until removed.
use crate::packs;
use serde::{Deserialize, Serialize};
use std::{
    path::{Path, PathBuf},
    process::Stdio,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{ipc::{Channel, Response}, AppHandle, State};
use tokio::io::AsyncReadExt;
use tokio_util::sync::CancellationToken;

pub const PACK: &str = "blender";
const SCRIPT: &str = include_str!("../blender/scene.py");
/// The oldest Blender the script was tried with.
const OLDEST: (u32, u32) = (4, 2);
/// Four seconds at 24 pictures a second. It ends where it began.
const FRAMES: u32 = 96;
const MAX_PARTS: usize = 400;
const MAX_POINTS: usize = 64;
const SHAPES: [&str; 14] = ["box", "ball", "cylinder", "cone", "pyramid", "ring", "capsule", "gem", "disc", "boat", "turned", "tube", "outline", "text"];
const FINISHES: [&str; 7] = ["matte", "glossy", "metal", "glass", "glow", "wood", "marble"];
const LOOKS: [&str; 4] = ["studio", "dark", "sunset", "night"];
const MOVES: [&str; 5] = ["", "spin", "bounce", "float", "swing"];

#[derive(Deserialize, Serialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Part {
    shape: String,
    size: [f64; 3],
    at: [f64; 3],
    turn: [f64; 3],
    color: String,
    finish: String,
    #[serde(default)]
    round: bool,
    #[serde(default)]
    rough: bool,
    #[serde(default)]
    text: String,
    #[serde(default)]
    thick: f64,
    #[serde(default)]
    path: Vec<[f64; 3]>,
    #[serde(default)]
    profile: Vec<[f64; 2]>,
    #[serde(default)]
    points: Vec<[f64; 2]>,
}

#[derive(Deserialize, Serialize, Clone)]
#[serde(deny_unknown_fields)]
pub struct Group { name: String, at: [f64; 3], #[serde(default, rename = "move")] moves: String, parts: Vec<Part> }

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SceneRequest {
    look: String,
    groups: Vec<Group>,
    /// "wide", "square" or "tall".
    shape: String,
    large: bool,
    /// A short film instead of a picture.
    film: bool,
}

/// What the script reads.
#[derive(Serialize)]
struct Plan<'a> { look: &'a str, groups: &'a [Group], ground: Option<String>, film: bool, motion: &'static str, frames: u32, width: u32, height: u32, samples: u32 }

#[derive(Clone, Serialize, Debug, PartialEq)]
pub struct Building { pub phase: &'static str, pub step: u32, pub steps: u32 }

#[derive(Serialize)]
pub struct Built { pub id: String, pub width: u32, pub height: u32, pub seconds: u64 }

/// Where Blender comes from: "download", "installed", or "" when there is none.
#[derive(Serialize)]
pub struct BlenderView { pub from: &'static str, pub version: String }

#[derive(Default)]
pub struct Builder(Mutex<Option<CancellationToken>>);
struct Turn<'a>(&'a Builder);
impl Drop for Turn<'_> { fn drop(&mut self) { if let Ok(mut slot) = self.0.0.lock() { *slot = None; } } }

fn size(shape: &str, large: bool) -> Result<(u32, u32), String> {
    let (w, h) = match shape { "wide" => (960, 540), "square" => (720, 720), "tall" => (540, 960), _ => return Err("That shape is not one Athena draws.".into()) };
    Ok(if large { (w * 2, h * 2) } else { (w, h) })
}

fn checked(request: &SceneRequest) -> Result<(), String> {
    let bad = || "Aegis refused: that scene is not one Athena can build.".to_string();
    let near = |v: f64| v.is_finite() && v.abs() <= 1000.0;
    let known = |list: &[&str], word: &str| list.contains(&word);
    let parts = request.groups.iter().map(|g| g.parts.len()).sum::<usize>();
    if !known(&LOOKS, &request.look) || parts == 0 || parts > MAX_PARTS || request.groups.len() > MAX_PARTS { return Err(bad()); }
    for group in &request.groups {
        if group.name.chars().count() > 60 || group.name.chars().any(char::is_control) || !known(&MOVES, &group.moves) || !group.at.iter().all(|v| near(*v)) { return Err(bad()); }
        for p in &group.parts {
            let color = p.color.strip_prefix('#').is_some_and(|c| c.len() == 6 && c.bytes().all(|b| b.is_ascii_hexdigit()));
            let numbers = p.at.iter().chain(&p.turn).chain(p.path.iter().flatten()).chain(p.profile.iter().flatten()).chain(p.points.iter().flatten()).all(|v| near(*v));
            let shaped = match p.shape.as_str() {
                "turned" => p.profile.len() >= 2 && p.profile.iter().all(|q| q[0] >= 0.0),
                "tube" => p.path.len() >= 2 && p.thick > 0.0 && near(p.thick),
                "outline" => p.points.len() >= 3,
                "text" => !p.text.trim().is_empty() && p.text.chars().count() <= 24 && !p.text.chars().any(char::is_control),
                _ => true,
            };
            if !color || !numbers || !shaped || !known(&SHAPES, &p.shape) || !known(&FINISHES, &p.finish)
                || !p.size.iter().all(|v| near(*v) && *v > 0.0) || p.path.len().max(p.profile.len()).max(p.points.len()) > MAX_POINTS { return Err(bad()); }
        }
    }
    Ok(())
}

fn made_folder(app: &AppHandle) -> Result<PathBuf, String> { Ok(packs::root(app)?.join("made-scenes")) }

const KINDS: [&str; 4] = ["png", "webm", "blend", "glb"];
/// Only an id this module gave out, and only its own four files.
fn made_file(folder: &Path, id: &str, kind: &str) -> Result<PathBuf, String> {
    let id = uuid::Uuid::parse_str(id).map_err(|_| "Athena has no scene with that name.".to_string())?;
    if !KINDS.contains(&kind) { return Err("Athena keeps no such file.".into()); }
    Ok(folder.join(format!("{id}.{kind}")))
}

// ── Finding Blender ───────────────────────────────────────────
fn version_in(name: &str) -> Option<(u32, u32)> {
    let (major, minor) = name.strip_prefix("Blender ")?.trim().split_once('.')?;
    Some((major.parse().ok()?, minor.parse().ok()?))
}
/// The newest one its own installer put on this PC.
fn installed_in(programs: &Path) -> Option<(PathBuf, String)> {
    std::fs::read_dir(programs.join("Blender Foundation")).ok()?.flatten()
        .filter_map(|entry| Some((version_in(&entry.file_name().to_string_lossy())?, entry.path().join("blender.exe"))))
        .filter(|(version, program)| *version >= OLDEST && program.is_file())
        .max_by_key(|(version, _)| *version).map(|((a, b), program)| (program, format!("{a}.{b}")))
}
fn installed() -> Option<(PathBuf, String)> {
    if !cfg!(windows) { return None; }
    installed_in(Path::new(&std::env::var_os("ProgramFiles")?))
}
const UNPACKED: &str = "unpacked.txt";
/// The downloaded one, unpacked from its checked archive the first time.
fn downloaded(folder: &Path, mut unpacking: impl FnMut()) -> Result<PathBuf, String> {
    let pack = packs::packs().iter().find(|p| p.id == PACK).ok_or("Blender is not part of this build.")?;
    let archive = pack.files.first().ok_or("Blender is not part of this build.")?;
    let (home, done) = (folder.join("program"), folder.join(UNPACKED));
    let program = home.join("blender.exe");
    // Written last, so a half-unpacked Blender is never started.
    if program.is_file() && std::fs::read_to_string(&done).is_ok_and(|sha| sha == archive.sha256) { return Ok(program); }
    unpacking();
    let path = folder.join(&archive.name);
    crate::verify_file(&path, &archive.sha256).map_err(|_| "The Blender download is damaged. Remove it under Downloads and get it again.")?;
    let _ = std::fs::remove_file(&done);
    unpack(&path, &home)?;
    if !program.is_file() { return Err("Blender could not be unpacked. Remove it under Downloads and get it again.".into()); }
    std::fs::write(&done, &archive.sha256).map_err(|_| "Blender could not be unpacked. Check that this drive has free space.")?;
    Ok(program)
}
/// Removing the download removes the program unpacked from it.
pub(crate) fn forget(folder: &Path) -> Result<(), String> {
    let _ = std::fs::remove_file(folder.join(UNPACKED));
    let home = folder.join("program");
    if home.exists() { std::fs::remove_dir_all(home).map_err(|_| "Blender is in use. Close it and try again.")?; }
    Ok(())
}
/// The archive holds one folder. What is in it lands in `home`, nothing beside it.
fn unpack(archive: &Path, home: &Path) -> Result<(), String> {
    let full = |_| "Blender could not be unpacked. Check that this drive has free space.".to_string();
    let odd = "The Blender download could not be read.";
    if home.exists() { std::fs::remove_dir_all(home).map_err(|_| "Blender is in use. Close it and try again.")?; }
    let mut zip = zip::ZipArchive::new(std::fs::File::open(archive).map_err(full)?).map_err(|_| odd)?;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|_| odd)?;
        let inside: PathBuf = entry.enclosed_name().ok_or(odd)?.components().skip(1).collect();
        if inside.as_os_str().is_empty() { continue; }
        let to = home.join(inside);
        if entry.is_dir() { std::fs::create_dir_all(&to).map_err(full)?; continue; }
        if let Some(parent) = to.parent() { std::fs::create_dir_all(parent).map_err(full)?; }
        std::io::copy(&mut entry, &mut std::fs::File::create(&to).map_err(full)?).map_err(full)?;
    }
    Ok(())
}
/// The owner's own Blender first: it is there, and it is the one they know.
async fn program(app: &AppHandle, on_progress: &Channel<Building>) -> Result<PathBuf, String> {
    if let Some((program, _)) = installed() { return Ok(program); }
    let folder = packs::folder(app, PACK).ok_or("Get Blender under Downloads first.")?;
    let tell = on_progress.clone();
    tauri::async_runtime::spawn_blocking(move || downloaded(&folder, || { let _ = tell.send(Building { phase: "unpacking", step: 0, steps: 0 }); }))
        .await.map_err(|_| "Unpacking Blender was interrupted.")?
}

#[tauri::command]
pub fn blender_status(app: AppHandle) -> BlenderView {
    if let Some((_, version)) = installed() { return BlenderView { from: "installed", version }; }
    BlenderView { from: if packs::folder(&app, PACK).is_some() { "download" } else { "" }, version: String::new() }
}

// ── Building ──────────────────────────────────────────────────
/// The script says "ATHENA drawing 3 96". Everything else is Blender's own talk.
fn told(line: &str) -> Option<Building> {
    let mut words = line.trim().strip_prefix("ATHENA ")?.split(' ');
    let phase = match words.next()? { "building" => "building", "drawing" => "drawing", "done" => "done", _ => return None };
    Some(Building { phase, step: words.next()?.parse().ok()?, steps: words.next()?.parse().ok()? })
}

/// `before` is what Blender needs to run a script without a window.
async fn build(program: &Path, before: &[&str], script: &Path, plan: &Path, out: &Path, limit: Duration, cancel: &CancellationToken, mut report: impl FnMut(Building)) -> Result<(), String> {
    let mut command = tokio::process::Command::new(program);
    command.args(before).arg(script).arg("--").arg(plan).arg(out)
        .current_dir(out.parent().unwrap_or(Path::new(".")))
        .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000 | 0x0000_4000); // No window; below normal, so the PC stays usable.
    let mut child = command.spawn().map_err(|_| "Blender could not start.")?;
    #[cfg(windows)]
    if let Some(handle) = child.raw_handle() { crate::leash::hold(handle); }
    let mut talk = child.stdout.take().ok_or("Blender could not be followed.")?;
    let (mut heard, mut rest, mut finished) = ([0u8; 8192], Vec::new(), false);
    let deadline = tokio::time::sleep(limit);
    tokio::pin!(deadline);
    loop {
        tokio::select! {
            _ = cancel.cancelled() => { let _ = child.kill().await; return Err("cancelled".into()); }
            _ = &mut deadline => { let _ = child.kill().await; return Err("This PC needed too long for that. Try the smaller size.".into()); }
            read = talk.read(&mut heard) => match read {
                Ok(n) if n > 0 => {
                    rest.extend_from_slice(&heard[..n]);
                    while let Some(end) = rest.iter().position(|b| *b == b'\n') {
                        let line: Vec<u8> = rest.drain(..=end).collect();
                        if let Some(now) = told(&String::from_utf8_lossy(&line)) { finished |= now.phase == "done"; report(now); }
                    }
                    if rest.len() > 65_536 { rest.clear(); }
                }
                _ => break,
            },
        }
    }
    child.wait().await.map_err(|_| "Blender stopped.")?;
    // An older Blender can fall over on its way out, after everything is saved: `run` checks the files.
    if finished { Ok(()) } else { Err("Blender stopped before it was finished. Try again, or make the scene simpler.".into()) }
}
const HEADLESS: [&str; 7] = ["--background", "--factory-startup", "--disable-autoexec", "--offline-mode", "--python-exit-code", "1", "--python"];

#[tauri::command]
pub async fn make_scene(app: AppHandle, builder: State<'_, Builder>, request: SceneRequest, on_progress: Channel<Building>) -> Result<Built, String> {
    checked(&request)?;
    let (width, height) = size(&request.shape, request.large)?;
    let made = made_folder(&app)?;
    let cancel = CancellationToken::new();
    {
        let mut slot = builder.0.lock().map_err(|_| "Restart Athena to build again.")?;
        if slot.is_some() { return Err("She is still building the last one.".into()); }
        *slot = Some(cancel.clone());
    }
    let _turn = Turn(&builder);
    let program = program(&app, &on_progress).await?;
    let id = uuid::Uuid::new_v4().to_string();
    let started = Instant::now();
    let ended = run(&program, &HEADLESS, &made, &id, &request, (width, height), if request.film { FRAMES } else { 1 }, &cancel, |now| { let _ = on_progress.send(now); }).await;
    if let Err(why) = ended { for kind in KINDS { let _ = std::fs::remove_file(made_file(&made, &id, kind)?); } return Err(why); }
    Ok(Built { id, width, height, seconds: started.elapsed().as_secs() })
}

#[allow(clippy::too_many_arguments)]
async fn run(program: &Path, before: &[&str], made: &Path, id: &str, request: &SceneRequest, (width, height): (u32, u32), frames: u32, cancel: &CancellationToken, report: impl FnMut(Building)) -> Result<(), String> {
    let full = |_| "Athena could not write to this drive. Check that it has free space.".to_string();
    std::fs::create_dir_all(made).map_err(full)?;
    let (script, plan) = (made.join("scene.py"), made.join("scene.json"));
    let alone = request.groups.iter().any(|g| !g.moves.is_empty());
    let list = Plan { look: &request.look, groups: &request.groups, ground: None, film: request.film, motion: if alone { "parts" } else { "turn" }, frames, width, height, samples: if request.film { 32 } else { 128 } };
    std::fs::write(&script, SCRIPT).map_err(full)?;
    std::fs::write(&plan, serde_json::to_vec(&list).map_err(|_| "The scene could not be written down.")?).map_err(full)?;
    let limit = Duration::from_secs(60 * if request.film { 120 } else { 30 });
    let ended = build(program, before, &script, &plan, &made.join(id), limit, cancel, report).await;
    let _ = std::fs::remove_file(&plan);
    // Blender keeps a second copy when it saves over a file.
    let _ = std::fs::remove_file(made.join(format!("{id}.blend1")));
    ended?;
    for kind in [if request.film { "webm" } else { "png" }, "blend", "glb"] {
        if !made_file(made, id, kind)?.is_file() { return Err("Blender finished without the scene. Try again.".into()); }
    }
    Ok(())
}

#[tauri::command]
pub fn stop_scene(builder: State<'_, Builder>) {
    if let Ok(slot) = builder.0.lock() { if let Some(cancel) = slot.as_ref() { cancel.cancel(); } }
}

#[tauri::command]
pub async fn read_scene(app: AppHandle, id: String, kind: String) -> Result<Response, String> {
    std::fs::read(made_file(&made_folder(&app)?, &id, &kind)?).map(Response::new).map_err(|_| "That scene is no longer here.".into())
}

#[tauri::command]
pub fn remove_scene(app: AppHandle, id: String) -> Result<(), String> {
    let folder = made_folder(&app)?;
    for kind in KINDS {
        let path = made_file(&folder, &id, kind)?;
        if path.exists() { std::fs::remove_file(path).map_err(|_| "That scene is in use.")?; }
    }
    Ok(())
}

/// Opens a copy of a scene in Blender's own window, for the owner to go on with. It gets a
/// copy, so what is kept in the Studio stays as it was. Blender then belongs to the owner:
/// closing Athena does not close it.
#[tauri::command]
pub async fn open_scene(app: AppHandle, id: String, on_progress: Channel<Building>) -> Result<(), String> {
    let made = made_folder(&app)?;
    let from = made_file(&made, &id, "blend")?;
    if !from.is_file() { return Err("That scene is no longer here.".into()); }
    let program = program(&app, &on_progress).await?;
    let copy = made.join(format!("Athena scene {}.blend", &id[..8]));
    if !copy.is_file() { std::fs::copy(&from, &copy).map_err(|_| "Athena could not write to this drive. Check that it has free space.")?; }
    let mut command = std::process::Command::new(program);
    command.arg("--disable-autoexec").arg(&copy).stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    #[cfg(windows)]
    { use std::os::windows::process::CommandExt; command.creation_flags(0x0800_0000); }
    command.spawn().map(|_| ()).map_err(|_| "Blender could not start.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn asked(json: &str) -> Result<SceneRequest, serde_json::Error> { serde_json::from_str(json) }
    fn one(part: &str) -> String {
        format!(r##"{{"look":"studio","shape":"wide","large":false,"film":false,"groups":[{{"name":"Mug","at":[0,0,0],"move":"","parts":[{part}]}}]}}"##)
    }
    const BALL: &str = r##"{"shape":"ball","size":[1,1,1],"at":[0,0,0],"turn":[0,0,0],"color":"#c23a34","finish":"glossy"}"##;

    #[test]
    fn only_known_shapes_and_sane_numbers_are_built() {
        assert!(checked(&asked(&one(BALL)).unwrap()).is_ok());
        for (from, to) in [("\"ball\"", "\"import os\""), ("[1,1,1]", "[0,1,1]"), ("[1,1,1]", "[1,1,1e9]"), ("#c23a34", "red"), ("glossy", "script"), ("\"ball\"", "\"tube\""), ("\"ball\"", "\"text\""), ("\"ball\"", "\"turned\""), ("\"ball\"", "\"outline\"")] {
            assert!(checked(&asked(&one(&BALL.replace(from, to))).unwrap()).is_err(), "{to}");
        }
        assert!(asked(&one(&BALL.replace("\"finish\"", "\"script\":\"x\",\"finish\""))).is_err());
        assert!(checked(&asked(&one(BALL).replace("studio", "moon")).unwrap()).is_err());
        assert!(checked(&asked(&one("")).unwrap()).is_err());
        assert!(checked(&asked(&one(&vec![BALL; 401].join(","))).unwrap()).is_err());
    }

    #[test]
    fn files_sizes_and_talk_are_read_strictly() {
        let folder = Path::new("made");
        assert!(made_file(folder, "../x", "png").is_err() && made_file(folder, "2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c", "exe").is_err());
        assert!(made_file(folder, "2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c", "glb").unwrap().ends_with("2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c.glb"));
        for shape in ["wide", "square", "tall"] { for large in [false, true] { let (w, h) = size(shape, large).unwrap(); assert_eq!((w % 2, h % 2), (0, 0)); } }
        assert!(size("huge", false).is_err());
        assert_eq!(told("ATHENA drawing 3 96\r\n"), Some(Building { phase: "drawing", step: 3, steps: 96 }));
        assert_eq!((told("Fra:1 Mem:20M"), told("ATHENA shutdown 1 1"), told("ATHENA drawing x 1")), (None, None, None));
    }

    #[test]
    fn the_newest_blender_that_is_new_enough_is_used() {
        assert_eq!((version_in("Blender 5.3"), version_in("Blender 4.10"), version_in("Launcher")), (Some((5, 3)), Some((4, 10)), None));
        let dir = std::env::temp_dir().join(format!("athena-blender-{}", uuid::Uuid::new_v4()));
        for name in ["Blender 3.6", "Blender 4.2", "Blender 5.3", "Blender 9.9"] { std::fs::create_dir_all(dir.join("Blender Foundation").join(name)).unwrap(); }
        for name in ["Blender 3.6", "Blender 4.2", "Blender 5.3"] { std::fs::write(dir.join("Blender Foundation").join(name).join("blender.exe"), b"x").unwrap(); }
        assert_eq!(installed_in(&dir).unwrap().1, "5.3");
        std::fs::remove_dir_all(dir.join("Blender Foundation").join("Blender 5.3")).unwrap();
        assert_eq!(installed_in(&dir).unwrap().1, "4.2");
        std::fs::remove_dir_all(dir.join("Blender Foundation").join("Blender 4.2")).unwrap();
        assert!(installed_in(&dir).is_none());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn the_archive_lands_in_its_own_folder_only() {
        use std::io::Write;
        let dir = std::env::temp_dir().join(format!("athena-unpack-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let pack = |names: &[&str]| {
            let mut zip = zip::ZipWriter::new(std::fs::File::create(dir.join("b.zip")).unwrap());
            for name in names { zip.start_file(*name, zip::write::SimpleFileOptions::default()).unwrap(); zip.write_all(b"x").unwrap(); }
            zip.finish().unwrap();
        };
        pack(&["blender-5/blender.exe", "blender-5/5.3/scripts/a.py"]);
        unpack(&dir.join("b.zip"), &dir.join("program")).unwrap();
        assert!(dir.join("program/blender.exe").is_file() && dir.join("program/5.3/scripts/a.py").is_file());
        pack(&["blender-5/../../out.txt"]);
        assert!(unpack(&dir.join("b.zip"), &dir.join("program")).is_err() && !dir.join("out.txt").exists());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    /// The real download, unpacked and removed: ATHENA_BLENDER_PACK=<folder with the zip>.
    #[test]
    fn the_real_download_unpacks_once() {
        let Some(folder) = std::env::var_os("ATHENA_BLENDER_PACK").map(PathBuf::from) else { return };
        forget(&folder).unwrap();
        let mut times = 0;
        for _ in 0..2 { assert!(downloaded(&folder, || times += 1).unwrap().is_file()); }
        assert_eq!(times, 1);
        if std::env::var_os("ATHENA_KEEP").is_none() { forget(&folder).unwrap(); assert!(!folder.join("program").exists()); }
    }

    /// The real Blender, as its Python module: ATHENA_BLENDER=<python with bpy>, ATHENA_SCENE=<request.json>.
    #[tokio::test]
    async fn the_real_blender_builds() {
        let Some(program) = std::env::var_os("ATHENA_BLENDER").map(PathBuf::from) else { return };
        let text = std::env::var_os("ATHENA_SCENE").map(|p| std::fs::read_to_string(p).unwrap()).unwrap_or_else(|| one(BALL));
        let mut request = asked(&text).unwrap();
        checked(&request).unwrap();
        let made = std::env::temp_dir().join(format!("athena-scenes-{}", uuid::Uuid::new_v4()));
        for film in [false, true] {
            request.film = film;
            let id = uuid::Uuid::new_v4().to_string();
            let mut seen = Vec::new();
            run(&program, &[], &made, &id, &request, (320, 180), if film { 6 } else { 1 }, &CancellationToken::new(), |now| seen.push(now)).await.unwrap();
            assert_eq!(seen.first().unwrap().phase, "building");
            assert_eq!(seen.last().unwrap(), &Building { phase: "done", step: if film { 6 } else { 1 }, steps: if film { 6 } else { 1 } });
            let start = |kind: &str| std::fs::read(made_file(&made, &id, kind).unwrap()).unwrap()[..4].to_vec();
            assert_eq!(start("glb"), b"glTF");
            assert_eq!(if film { start("webm") } else { start("png") }, if film { vec![0x1a, 0x45, 0xdf, 0xa3] } else { b"\x89PNG".to_vec() });
        }
        // Stopping ends it and leaves nothing half done behind.
        let cancel = CancellationToken::new();
        let stop = cancel.clone();
        let ended = run(&program, &[], &made, "2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c", &request, (320, 180), 96, &cancel, move |now| if now.step == 2 { stop.cancel() }).await;
        assert_eq!(ended, Err("cancelled".into()));
        std::fs::remove_dir_all(&made).unwrap();
    }
}
