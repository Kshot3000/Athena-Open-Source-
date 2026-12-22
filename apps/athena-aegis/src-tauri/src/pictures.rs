//! MAKE-2: pictures painted on this PC.
//!
//! The painter is stable-diffusion.cpp's own command line program with
//! FLUX.2 klein, both from one download (packs.json, "pictures"). It runs
//! once per picture and ends, so nothing stays loaded beside the chat model.
//! The renderer supplies words, a shape and the id of an earlier picture;
//! never a path, a model or an argument. Pictures stay in Athena's data
//! folder until the owner removes them. Each file keeps the painter's own note
//! of how it was made, so it can be told from a photograph.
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

pub const PACK: &str = "pictures-flux2-klein";
/// FLUX.2 klein is distilled to paint in this many steps.
const STEPS: u32 = 4;
const MAX_WORDS: usize = 1500;
/// Far beyond a slow PC without a graphics card.
const LIMIT: Duration = Duration::from_secs(45 * 60);

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PictureRequest {
    pub words: String,
    /// "square", "wide" or "tall".
    pub shape: String,
    /// Four times the detail and about four times the wait.
    pub large: bool,
    pub seed: u32,
    /// Change this earlier picture instead of starting from nothing.
    #[serde(default)]
    pub from: Option<String>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Painting { pub phase: &'static str, pub step: u32, pub steps: u32 }

#[derive(Serialize)]
pub struct Made { pub id: String, pub width: u32, pub height: u32, pub seconds: u64 }

/// The one picture that may be in the works, and the way to stop it.
#[derive(Default)]
pub struct Painter(Mutex<Option<CancellationToken>>);
struct Turn<'a>(&'a Painter);
impl Drop for Turn<'_> { fn drop(&mut self) { if let Ok(mut slot) = self.0.0.lock() { *slot = None; } } }

fn size(shape: &str, large: bool) -> Result<(u32, u32), String> {
    let (w, h) = match shape { "square" => (512, 512), "wide" => (672, 384), "tall" => (384, 672), _ => return Err("That shape is not one Athena paints.".into()) };
    Ok(if large { (w * 2, h * 2) } else { (w, h) })
}

fn checked_words(words: &str) -> Result<String, String> {
    let words = words.split_whitespace().collect::<Vec<_>>().join(" ");
    if words.is_empty() { return Err("Say what the picture should show.".into()); }
    if words.chars().count() > MAX_WORDS || words.chars().any(char::is_control) { return Err("That description is too long.".into()); }
    // An argument that starts with a dash would be read as an option.
    Ok(words.trim_start_matches('-').trim_start().to_string())
}

fn made_folder(app: &AppHandle) -> Result<PathBuf, String> { Ok(packs::root(app)?.join("made-pictures")) }

/// Only an id this module gave out names a file.
fn made_file(folder: &Path, id: &str) -> Result<PathBuf, String> {
    let id = uuid::Uuid::parse_str(id).map_err(|_| "Athena has no picture with that name.".to_string())?;
    Ok(folder.join(format!("{id}.png")))
}

struct Tools { program: PathBuf, model: PathBuf, reader: PathBuf, finish: PathBuf }

/// The painter program, unpacked fresh from its verified archive whenever the
/// unpacked copy is not this app's own work from this session.
fn tools(folder: &Path) -> Result<Tools, String> {
    let pack = packs::packs().iter().find(|p| p.id == PACK).ok_or("Painting is not part of this build.")?;
    let [engine, model, reader, finish] = pack.files.as_slice() else { return Err("The painting download is not what Athena expects.".into()) };
    let home = folder.join("engine");
    static UNPACKED: Mutex<bool> = Mutex::new(false);
    let mut unpacked = UNPACKED.lock().map_err(|_| "Restart Athena to paint again.")?;
    if !*unpacked {
        let archive = folder.join(&engine.name);
        crate::verify_file(&archive, &engine.sha256).map_err(|_| "The painting program is damaged. Remove it under Downloads and get it again.")?;
        unpack(&archive, &home)?;
        *unpacked = true;
    }
    let program = home.join(if cfg!(windows) { "sd-cli.exe" } else { "sd-cli" });
    if !program.is_file() { return Err("The painting program is missing. Remove it under Downloads and get it again.".into()); }
    Ok(Tools { program, model: folder.join(&model.name), reader: folder.join(&reader.name), finish: folder.join(&finish.name) })
}

/// A flat archive of program files. Nothing may land outside the folder.
fn unpack(archive: &Path, home: &Path) -> Result<(), String> {
    let broken = |_| "The painting program could not be unpacked. Check that this drive has free space.".to_string();
    if home.exists() { std::fs::remove_dir_all(home).map_err(|_| "The painting program is in use. Restart Athena and try again.")?; }
    std::fs::create_dir_all(home).map_err(broken)?;
    let mut zip = zip::ZipArchive::new(std::fs::File::open(archive).map_err(broken)?).map_err(|_| "The painting program could not be read.")?;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|_| "The painting program could not be read.")?;
        if entry.is_dir() { continue; }
        let name = entry.enclosed_name().and_then(|n| n.file_name().map(|f| f.to_owned())).ok_or("The painting program could not be read.")?;
        let mut out = std::fs::File::create(home.join(name)).map_err(broken)?;
        std::io::copy(&mut entry, &mut out).map_err(broken)?;
    }
    Ok(())
}

fn arguments(tools: &Tools, request: &PictureRequest, words: &str, (w, h): (u32, u32), from: Option<&Path>, out: &Path, preview: &Path) -> Vec<String> {
    let path = |p: &Path| p.to_string_lossy().into_owned();
    let mut args: Vec<String> = [
        "--diffusion-model", &path(&tools.model), "--llm", &path(&tools.reader), "--vae", &path(&tools.finish),
        "-p", words, "--cfg-scale", "1.0", "--sampling-method", "euler", "--steps", &STEPS.to_string(),
        "-W", &w.to_string(), "-H", &h.to_string(), "-s", &request.seed.to_string(),
        "--diffusion-fa", "--offload-to-cpu", "--mmap",
        "--preview", "proj", "--preview-path", &path(preview), "-o", &path(out),
    ].iter().map(|a| a.to_string()).collect();
    if let Some(from) = from { args.extend(["-r".into(), path(from)]); }
    if let Some(threads) = std::thread::available_parallelism().ok().and_then(|n| crate::spare_a_core(n.get())) {
        args.extend(["-t".into(), threads.to_string()]);
    }
    args
}

/// "  |=====>     | 2/4 - 3.10s/it" is step two of the painting. Loading
/// prints the same bar with other totals.
fn step_in(text: &str) -> Option<u32> {
    let bar = text.rsplit(['\r', '\n']).find(|line| line.contains("| ") && line.contains('/'))?;
    let count = bar.rsplit("| ").next()?.split_whitespace().next()?;
    let (step, steps) = count.split_once('/')?;
    (steps.parse() == Ok(STEPS)).then(|| step.parse().ok()).flatten().filter(|s| *s <= STEPS)
}

async fn paint(program: &Path, args: Vec<String>, cancel: &CancellationToken, mut report: impl FnMut(Painting)) -> Result<(), String> {
    let mut command = tokio::process::Command::new(program);
    command.args(args).current_dir(program.parent().unwrap_or(Path::new(".")))
        .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000 | 0x0000_4000); // No window; below normal, so the PC stays usable.
    let mut child = command.spawn().map_err(|_| "The painting program could not start.")?;
    #[cfg(windows)]
    if let Some(handle) = child.raw_handle() { crate::leash::hold(handle); }
    let (mut out, mut err) = (child.stdout.take().ok_or("The painting program could not be followed.")?, child.stderr.take().ok_or("The painting program could not be followed.")?);
    let (mut told, mut tail) = ([0u8; 4096], [0u8; 4096]);
    let (mut last_words, mut step, mut out_open, mut err_open) = (String::new(), 0, true, true);
    let deadline = tokio::time::sleep(LIMIT);
    tokio::pin!(deadline);
    report(Painting { phase: "reading", step: 0, steps: STEPS });
    while out_open || err_open {
        tokio::select! {
            _ = cancel.cancelled() => { let _ = child.kill().await; return Err("cancelled".into()); }
            _ = &mut deadline => { let _ = child.kill().await; return Err("This PC needed too long for that picture. Try the smaller size.".into()); }
            read = out.read(&mut told), if out_open => match read {
                Ok(n) if n > 0 => {
                    if let Some(now) = step_in(&String::from_utf8_lossy(&told[..n])).filter(|s| *s > step) {
                        step = now;
                        report(Painting { phase: if step == STEPS { "finishing" } else { "painting" }, step, steps: STEPS });
                    }
                }
                _ => out_open = false,
            },
            read = err.read(&mut tail), if err_open => match read {
                Ok(n) if n > 0 => {
                    last_words.push_str(&String::from_utf8_lossy(&tail[..n]));
                    let cut = last_words.len().saturating_sub(4000);
                    last_words = last_words.chars().skip(cut).collect();
                }
                _ => err_open = false,
            },
        }
    }
    let ended = child.wait().await.map_err(|_| "The painting program stopped.")?;
    if ended.success() { return Ok(()); }
    let memory = ["alloc", "memory", "OutOfDevice"].iter().any(|w| last_words.contains(w));
    Err(if memory { "This PC ran out of memory while painting. Try the smaller size, or close other programs." }
        else { "The painting program stopped before the picture was finished. Try again." }.into())
}

#[tauri::command]
pub async fn make_picture(app: AppHandle, painter: State<'_, Painter>, request: PictureRequest, on_progress: Channel<Painting>) -> Result<Made, String> {
    let words = checked_words(&request.words)?;
    let (width, height) = size(&request.shape, request.large)?;
    let folder = packs::folder(&app, PACK).ok_or("Get Painting pictures under Downloads first.")?;
    let made = made_folder(&app)?;
    let from = request.from.as_deref().map(|id| made_file(&made, id)).transpose()?;
    if from.as_ref().is_some_and(|f| !f.is_file()) { return Err("The picture to change is no longer here.".into()); }
    let cancel = CancellationToken::new();
    {
        let mut slot = painter.0.lock().map_err(|_| "Restart Athena to paint again.")?;
        if slot.is_some() { return Err("She is still painting the last one.".into()); }
        *slot = Some(cancel.clone());
    }
    let _turn = Turn(&painter);
    std::fs::create_dir_all(&made).map_err(|_| "Athena's data folder could not be made.")?;
    let tools = tauri::async_runtime::spawn_blocking(move || tools(&folder)).await.map_err(|_| "Painting was interrupted.")??;
    let id = uuid::Uuid::new_v4().to_string();
    let (out, preview) = (made_file(&made, &id)?, made.join(PREVIEW));
    let _ = std::fs::remove_file(&preview);
    let started = Instant::now();
    let args = arguments(&tools, &request, &words, (width, height), from.as_deref(), &out, &preview);
    let ended = paint(&tools.program, args, &cancel, |p| { let _ = on_progress.send(p); }).await;
    let _ = std::fs::remove_file(&preview);
    if let Err(why) = ended { let _ = std::fs::remove_file(&out); return Err(why); }
    if !out.is_file() { return Err("The painting program finished without a picture. Try again.".into()); }
    Ok(Made { id, width, height, seconds: started.elapsed().as_secs() })
}

const PREVIEW: &str = "in-progress.png";

#[tauri::command]
pub fn stop_picture(painter: State<'_, Painter>) {
    if let Ok(slot) = painter.0.lock() { if let Some(cancel) = slot.as_ref() { cancel.cancel(); } }
}

/// The bytes of a finished picture, or of the one being painted (no id).
#[tauri::command]
pub async fn read_picture(app: AppHandle, id: Option<String>) -> Result<Response, String> {
    let folder = made_folder(&app)?;
    let path = match id { Some(id) => made_file(&folder, &id)?, None => folder.join(PREVIEW) };
    std::fs::read(path).map(Response::new).map_err(|_| "That picture is no longer here.".into())
}

#[tauri::command]
pub fn remove_picture(app: AppHandle, id: String) -> Result<(), String> {
    let path = made_file(&made_folder(&app)?, &id)?;
    if path.exists() { std::fs::remove_file(path).map_err(|_| "That picture is in use.")?; }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn words_shapes_and_ids_are_checked() {
        assert_eq!(checked_words("  a red\n fox ").unwrap(), "a red fox");
        assert_eq!(checked_words("--output C:\\x a fox").unwrap(), "output C:\\x a fox");
        assert!(checked_words(" ").is_err() && checked_words(&"a".repeat(2000)).is_err());
        assert_eq!(size("wide", true).unwrap(), (1344, 768));
        assert_eq!(size("tall", false).unwrap(), (384, 672));
        assert!(size("huge", true).is_err());
        for shape in ["square", "wide", "tall"] { let (w, h) = size(shape, false).unwrap(); assert_eq!((w % 32, h % 32), (0, 0)); }
        let folder = Path::new("made");
        assert!(made_file(folder, "../../secret").is_err() && made_file(folder, "in-progress").is_err());
        assert!(made_file(folder, "2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c").unwrap().ends_with("2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c.png"));
    }

    #[test]
    fn only_painting_steps_count_as_progress() {
        assert_eq!(step_in("\r  |==========>                    | 1/4 - 12.31s/it"), Some(1));
        assert_eq!(step_in("  |=>  | 1/4 - 3s/it\r  |==>  | 2/4 - 3s/it"), Some(2));
        assert_eq!(step_in("\r  |====>   | 210/398 - 4.21it/s"), None);
        assert_eq!(step_in("[INFO ] loading model from 'C:/a | b/4'"), None);
        assert_eq!(step_in(""), None);
    }

    /// The real program and model, when they are on this machine:
    /// ATHENA_PICTURES=<folder of the finished download>.
    #[tokio::test]
    async fn the_real_painter_paints() {
        let Some(folder) = std::env::var_os("ATHENA_PICTURES").map(PathBuf::from) else { return };
        let tools = tools(&folder).unwrap();
        let out = std::env::temp_dir().join(format!("athena-{}.png", uuid::Uuid::new_v4()));
        let preview = std::env::temp_dir().join("athena-preview.png");
        let request = PictureRequest { words: String::new(), shape: "square".into(), large: false, seed: 7, from: None };
        let words = std::env::var("ATHENA_WORDS").unwrap_or_else(|_| "A small owl made of blue marble and gold on a windowsill at dawn".into());
        let from = std::env::var_os("ATHENA_FROM").map(PathBuf::from);
        let mut seen = Vec::new();
        let args = arguments(&tools, &request, &words, (512, 512), from.as_deref(), &out, &preview);
        paint(&tools.program, args, &CancellationToken::new(), |p| { println!("{} {}", p.phase, p.step); seen.push(p.step); }).await.unwrap();
        assert_eq!(seen, [0, 1, 2, 3, 4]);
        println!("{}", out.display());
        assert!(std::fs::read(&out).unwrap().starts_with(b"\x89PNG") && preview.is_file());
    }
}
