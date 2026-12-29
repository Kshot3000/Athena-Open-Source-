//! PROGRAMS-1: free creative programs people work in themselves, such as Krita and Kdenlive.
//!
//! Athena does not carry them and does not download them on her own. Windows' package
//! installer (winget) gets each from its maker's address and checks the file against the
//! hash in Microsoft's list. She starts it only after the owner pressed "Get it".
//!
//! The page sends an id from the list below and nothing else. What winget is told, where a
//! program is looked for and which files it is offered are all written here. A file to open
//! comes from Windows' own file window, never from the page or the model.
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{ipc::Channel, AppHandle, State};
use tokio::io::AsyncReadExt;

struct Program {
    id: &'static str,
    /// Its name in the Start menu and on its own page.
    name: &'static str,
    winget: &'static str,
    /// Where its installer comes from, for the list of what went online.
    from: &'static str,
    /// Below Program Files, or the same folder of this Windows account.
    places: &'static [&'static str],
    files: &'static [&'static str],
}
#[cfg(test)]
const PICTURES: [&str; 7] = ["jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp"];
const PROGRAMS: [Program; 6] = [
    Program { id: "krita", name: "Krita", winget: "KDE.Krita", from: "https://download.kde.org/stable/krita/", places: &[r"Krita (x64)\bin\krita.exe"],
        files: &["kra", "ora", "psd", "jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp"] },
    Program { id: "gimp", name: "GIMP", winget: "GIMP.GIMP.3", from: "https://download.gimp.org/gimp/", places: &[r"GIMP 3\bin\gimp-3.exe", r"GIMP 3\bin\gimp-3.2.exe", r"GIMP 3\bin\gimp-3.0.exe"],
        files: &["xcf", "psd", "jpg", "jpeg", "png", "webp", "tif", "tiff", "bmp", "heic"] },
    Program { id: "inkscape", name: "Inkscape", winget: "Inkscape.Inkscape", from: "https://media.inkscape.org/dl/", places: &[r"Inkscape\bin\inkscape.exe"],
        files: &["svg", "svgz", "pdf", "eps", "ai", "png", "jpg", "jpeg"] },
    Program { id: "kdenlive", name: "Kdenlive", winget: "KDE.Kdenlive", from: "https://download.kde.org/stable/kdenlive/", places: &[r"kdenlive\bin\kdenlive.exe"],
        files: &["kdenlive"] },
    Program { id: "audacity", name: "Audacity", winget: "Audacity.Audacity", from: "https://github.com/audacity/audacity/releases/", places: &[r"Audacity 4\bin\Audacity4.exe", r"Audacity\Audacity.exe"],
        files: &["aup4", "aup3", "mp3", "wav", "flac", "ogg", "m4a", "aac", "wma"] },
    Program { id: "opentoonz", name: "OpenToonz", winget: "DWANGO.OpenToonz", from: "https://github.com/opentoonz/opentoonz/releases/", places: &[r"OpenToonz\OpenToonz.exe"],
        files: &["tnz"] },
];
fn known(id: &str) -> Result<&'static Program, String> { PROGRAMS.iter().find(|p| p.id == id).ok_or_else(|| "Athena has no such program on her list.".into()) }

/// One at a time, and whether the owner pressed Stop.
#[derive(Default)]
pub struct Shop { busy: AtomicBool, stop: AtomicBool }
struct Busy<'a>(&'a AtomicBool);
impl Drop for Busy<'_> { fn drop(&mut self) { self.0.store(false, Ordering::Release); } }

#[derive(Serialize)]
pub struct Row { id: &'static str, here: bool, file: bool }
#[derive(Serialize)]
pub struct Shelf { programs: Vec<Row>, shop: bool }
#[derive(Serialize, Clone, Copy, Debug, PartialEq)]
#[serde(tag = "phase", rename_all = "lowercase")]
pub enum Getting { Looking, Downloading { done: f64, total: f64 }, Installing }

// ── What is on this PC ────────────────────────────────────────
/// Where programs live: for everybody on this PC, and for this account alone.
fn homes() -> Vec<PathBuf> {
    if !cfg!(windows) { return Vec::new(); }
    let own = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
    [std::env::var_os("ProgramFiles").map(PathBuf::from), own.as_ref().map(|o| o.join("Programs")), own].into_iter().flatten().collect()
}
fn found(program: &Program, homes: &[PathBuf]) -> Option<PathBuf> {
    homes.iter().flat_map(|home| program.places.iter().map(move |place| home.join(place.replace('\\', std::path::MAIN_SEPARATOR_STR)))).find(|path| path.is_file())
}
/// The Start menu's own entry, for a program that was put somewhere else.
fn in_menu<'a>(program: &Program, menu: &'a [crate::pc_open::App]) -> Option<&'a crate::pc_open::App> {
    menu.iter().filter(|app| {
        let rest = app.name.strip_prefix(program.name);
        rest.is_some_and(|rest| rest.trim().chars().all(|c| c.is_ascii_digit() || " .()x".contains(c)))
    }).min_by_key(|app| app.name.len())
}
fn winget() -> Option<PathBuf> {
    if !cfg!(windows) { return None; }
    let path = PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join(r"Microsoft\WindowsApps\winget.exe");
    // It is an alias of Windows, not a file that can be read, so only its presence is asked for.
    std::fs::symlink_metadata(&path).is_ok().then_some(path)
}

#[tauri::command]
pub async fn program_list() -> Result<Shelf, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let homes = homes();
        let places: Vec<bool> = PROGRAMS.iter().map(|p| found(p, &homes).is_some()).collect();
        // The Start menu takes a second to answer, so it is asked only when something is missing.
        let menu = if places.contains(&false) { crate::pc_open::installed() } else { Vec::new() };
        let programs = PROGRAMS.iter().zip(places).map(|(p, file)| Row { id: p.id, file, here: file || in_menu(p, &menu).is_some() }).collect();
        Shelf { programs, shop: winget().is_some() }
    }).await.map_err(|_| "The tool was interrupted".to_string())
}

// ── Getting one ───────────────────────────────────────────────
fn order(program: &Program) -> [&'static str; 10] {
    ["install", "--id", program.winget, "--exact", "--source", "winget", "--silent", "--accept-source-agreements", "--accept-package-agreements", "--disable-interactivity"]
}
fn bytes(number: &str, unit: &str) -> Option<f64> {
    let scale = match unit { "B" => 1.0, "KB" => 1024.0, "MB" => 1024.0 * 1024.0, "GB" => 1024.0 * 1024.0 * 1024.0, _ => return None };
    // Some countries write 12,5 MB.
    number.replace(',', ".").parse::<f64>().ok().filter(|n| n.is_finite() && *n >= 0.0).map(|n| n * scale)
}
/// The newest "12.5 MB / 180 MB" in what winget has written.
fn progress(text: &str) -> Option<Getting> {
    let words: Vec<&str> = text.split_whitespace().collect();
    words.windows(5).rev().find_map(|w| {
        if w[2] != "/" { return None; }
        let (done, total) = (bytes(w[0], w[1])?, bytes(w[3], w[4])?);
        (total > 0.0).then(|| if done >= total { Getting::Installing } else { Getting::Downloading { done, total } })
    })
}
/// What winget's answer means. Its numbers are in Microsoft's list of return codes.
fn meaning(code: Option<i32>) -> Result<(), String> {
    match code.map(|c| c as u32) {
        Some(0) => Ok(()),
        // Already installed, and nothing newer to get.
        Some(0x8A15_002B | 0x8A15_0061 | 0x8A15_010D | 0x8A15_010E) => Ok(()),
        // Installed; Windows finishes at the next restart.
        Some(0x8A15_0109 | 0x8A15_010B) => Ok(()),
        Some(0x8A15_010A) => Err("Windows wants a restart first. Restart this PC, then try again.".into()),
        Some(0x8A15_0101 | 0x8A15_0103 | 0x8A15_0111) => Err("It is open right now. Close it, then try again.".into()),
        Some(0x8A15_0102) => Err("Windows is installing something else. Try again in a few minutes.".into()),
        Some(0x8A15_010C) => Err("You said no to Windows' question, so nothing was installed.".into()),
        Some(0x8A15_0011) => Err("The file did not match Microsoft's list, so it was not installed. Try again tomorrow.".into()),
        Some(0x8A15_0008 | 0x8A15_0107) => Err("The download did not work. Check the internet connection and try again.".into()),
        Some(0x8A15_003A | 0x8A15_010F) => Err("This PC is set up by an organization that does not allow this.".into()),
        Some(0x8A15_0105) => Err("There is not enough free space on the drive.".into()),
        _ => Err("It was not installed. If Windows asked for permission, say yes, or get it from its own page.".into()),
    }
}
async fn install(shop: &Path, args: &[&str], stop: &AtomicBool, mut seen: impl FnMut(Getting)) -> Result<(), String> {
    let mut command = tokio::process::Command::new(shop);
    command.args(args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000); // No window.
    let mut run = command.spawn().map_err(|_| "Windows' installer could not start.")?;
    let mut out = run.stdout.take().ok_or("Windows' installer could not start.")?;
    let (mut last, mut piece, mut at, begun) = (Vec::<u8>::new(), [0u8; 4096], Getting::Looking, std::time::Instant::now());
    loop {
        if stop.load(Ordering::Acquire) && at != Getting::Installing { let _ = run.kill().await; return Err("cancelled".into()); }
        if begun.elapsed() > Duration::from_secs(90 * 60) { return Err("That took too long. Try again later.".into()); }
        match tokio::time::timeout(Duration::from_millis(250), out.read(&mut piece)).await {
            Err(_) => continue,
            Ok(Ok(0) | Err(_)) => break,
            Ok(Ok(n)) => {
                last.extend_from_slice(&piece[..n]);
                let old = last.len().saturating_sub(600); last.drain(..old);
                // Once the installer runs, a later line about the same download changes nothing.
                if at != Getting::Installing { if let Some(now) = progress(&String::from_utf8_lossy(&last)) { if now != at { at = now; seen(now); } } }
            }
        }
    }
    meaning(run.wait().await.map_err(|_| "Windows' installer was interrupted.")?.code())
}

#[tauri::command]
pub async fn program_get(shop: State<'_, Shop>, id: String, on_progress: Channel<Getting>) -> Result<(), String> {
    let program = known(&id)?;
    let tool = winget().ok_or("Windows' own installer is not on this PC. Get it from its own page instead.")?;
    if shop.busy.swap(true, Ordering::AcqRel) { return Err("One program is being installed already.".into()); }
    let _busy = Busy(&shop.busy);
    shop.stop.store(false, Ordering::Release);
    for address in ["https://cdn.winget.microsoft.com/cache", program.from] {
        crate::went_online::leaving(&reqwest::Url::parse(address).map_err(|_| "That is not a web address.")?)?;
    }
    let _ = on_progress.send(Getting::Looking);
    install(&tool, &order(program), &shop.stop, |now| { let _ = on_progress.send(now); }).await
}
#[tauri::command]
pub fn program_stop(shop: State<'_, Shop>) { shop.stop.store(true, Ordering::Release); }

// ── Opening one ───────────────────────────────────────────────
/// A program the owner opened belongs to the owner: closing Athena does not close it.
fn start(program: &Path, file: Option<&Path>) -> Result<(), String> {
    let mut command = std::process::Command::new(program);
    if let Some(folder) = program.parent() { command.current_dir(folder); }
    if let Some(file) = file { command.arg(file); }
    command.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null());
    command.spawn().map(|_| ()).map_err(|_| "The program could not start.".into())
}
fn takes(program: &Program, file: &Path) -> bool {
    file.is_absolute() && file.extension().and_then(|e| e.to_str()).is_some_and(|e| program.files.contains(&e.to_ascii_lowercase().as_str()))
}
/// Opens the program, with a file the owner picks when asked to. None when no file was chosen.
#[tauri::command]
pub async fn program_open(app: AppHandle, id: String, with_file: bool) -> Result<Option<String>, String> {
    let program = known(&id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let path = found(program, &homes());
        if !with_file {
            return match path {
                Some(path) => start(&path, None),
                None => {
                    let menu = crate::pc_open::installed();
                    let entry = in_menu(program, &menu).ok_or("It is not on this PC any more.")?;
                    crate::pc_open::launch(&format!("shell:AppsFolder\\{}", entry.id))
                }
            }.map(|_| Some(String::new()));
        }
        #[cfg(any(target_os = "android", target_os = "ios"))]
        { let _ = (app, path); Err("These programs are for a PC.".into()) }
        #[cfg(not(any(target_os = "android", target_os = "ios")))]
        {
            let path = path.ok_or("Open the program first, and choose the file there.")?;
            let _turn = crate::file_window::turn()?;
            let Some(file) = crate::file_window::ask(&app, "Choose a file").add_filter(program.name, program.files).blocking_pick_file().and_then(|f| f.into_path().ok()) else { return Ok(None) };
            if !takes(program, &file) { return Err("That program does not open this kind of file.".into()); }
            start(&path, Some(&file))?;
            Ok(Some(file.file_name().unwrap_or_default().to_string_lossy().chars().take(120).collect()))
        }
    }).await.map_err(|_| "The tool was interrupted".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_list_can_be_asked_for() {
        assert!(known("krita").is_ok());
        for odd in ["", "Krita", "KDE.Krita", "krita --override x", "../krita"] { assert!(known(odd).is_err(), "{odd}"); }
        for program in &PROGRAMS {
            assert_eq!(&order(program)[..6], &["install", "--id", program.winget, "--exact", "--source", "winget"]);
            assert!(reqwest::Url::parse(program.from).unwrap().scheme() == "https" && !program.places.is_empty());
            assert!(!program.files.iter().any(|f| ["exe", "bat", "lnk", "js", "py", "msi"].contains(f)));
        }
        assert!(PICTURES.iter().all(|kind| PROGRAMS[0].files.contains(kind) && PROGRAMS[1].files.contains(kind)));
    }
    #[test]
    fn what_winget_writes_is_read() {
        assert_eq!(progress("Found Krita [KDE.Krita] Version 5.3.5.0"), None);
        let Some(Getting::Downloading { done, total }) = progress("\r  ██▒▒  1024 KB /  180 MB\r  ███▒  12,5 MB /  180 MB") else { panic!("no progress") };
        assert_eq!((done, total), (12.5 * 1048576.0, 180.0 * 1048576.0));
        assert_eq!(progress("  180 MB /  180 MB\nSuccessfully verified installer hash"), Some(Getting::Installing));
        assert_eq!(progress("a / b c / d e"), None);
        assert!(meaning(Some(0)).is_ok() && meaning(Some(0x8A15_002Bu32 as i32)).is_ok());
        assert!(meaning(Some(0x8A15_010Cu32 as i32)).unwrap_err().contains("said no") && meaning(None).is_err() && meaning(Some(1)).is_err());
    }
    #[test]
    fn a_program_is_found_where_it_was_put() {
        let home = std::env::temp_dir().join(format!("athena-programs-{}", uuid::Uuid::new_v4()));
        let audacity = known("audacity").unwrap();
        assert!(found(audacity, std::slice::from_ref(&home)).is_none());
        for place in ["Audacity", "Audacity 4/bin"] { std::fs::create_dir_all(home.join(place)).unwrap(); }
        std::fs::write(home.join("Audacity/Audacity.exe"), b"3").unwrap();
        assert!(found(audacity, std::slice::from_ref(&home)).unwrap().ends_with("Audacity.exe"));
        std::fs::write(home.join("Audacity 4/bin/Audacity4.exe"), b"4").unwrap();
        assert!(found(audacity, std::slice::from_ref(&home)).unwrap().ends_with("Audacity4.exe"), "the newest first");
        let app = |name: &str| crate::pc_open::App { name: name.into(), id: name.into() };
        let menu = [app("Kritastic"), app("Krita (x64)"), app("GIMP 3.2.6"), app("Uninstall Krita")];
        assert_eq!(in_menu(known("krita").unwrap(), &menu).unwrap().name, "Krita (x64)");
        assert_eq!(in_menu(known("gimp").unwrap(), &menu).unwrap().name, "GIMP 3.2.6");
        assert!(in_menu(audacity, &menu).is_none());
        let root = if cfg!(windows) { r"C:\" } else { "/" };
        assert!(takes(audacity, &Path::new(root).join("a song.MP3")) && !takes(audacity, &Path::new(root).join("a.exe")) && !takes(audacity, Path::new("--x.mp3")));
        std::fs::remove_dir_all(home).unwrap();
    }
    #[cfg(unix)]
    #[tokio::test]
    async fn an_installer_is_followed_and_stopped() {
        let (free, mut seen) = (AtomicBool::new(false), Vec::new());
        let run = |script: &'static str| ["-c", script];
        install(Path::new("/bin/sh"), &run("echo Found; printf '  1 MB /  4 MB\\r'; sleep .1; printf '  4 MB /  4 MB\\r'; sleep .1; printf '  1 MB /  4 MB'"), &free, |now| seen.push(now)).await.unwrap();
        assert_eq!(seen, [Getting::Downloading { done: 1048576.0, total: 4194304.0 }, Getting::Installing]);
        assert!(install(Path::new("/bin/sh"), &run("exit 3"), &free, |_| {}).await.is_err());
        let stopped = AtomicBool::new(true);
        let began = std::time::Instant::now();
        assert_eq!(install(Path::new("/bin/sh"), &run("sleep 30"), &stopped, |_| {}).await.unwrap_err(), "cancelled");
        assert!(began.elapsed().as_secs() < 5);
    }
}
