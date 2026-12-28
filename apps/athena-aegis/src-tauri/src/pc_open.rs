//! PC-WORK-1: open an installed app, a file or a folder.
//!
//! * An app is only ever one Windows itself lists in the Start menu. The
//!   list comes from one fixed command; a request can pick from it by
//!   name but never supplies a path, an id or an argument.
//! * A file must sit in a folder the owner allowed and be a document,
//!   picture, recording or archive. Programs, scripts, shortcuts, web
//!   pages and macro documents are refused, because opening those runs
//!   code.
//! * What was resolved is held as a single-use ticket (lib.rs), so the
//!   thing that opens is the thing the owner approved.

use crate::agent_tools::{display, resolve};
use crate::pc_files::{find, FindRequest, Found};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// Types that open as content, not code.
const OPENABLE: [&str; 51] = [
    "pdf", "txt", "md", "rtf", "log", "csv", "json", "xml", "doc", "docx", "odt", "xls", "xlsx", "ods", "ppt", "pptx", "odp", "epub",
    "jpg", "jpeg", "png", "gif", "webp", "heic", "bmp", "tif", "tiff", "psd", "raw",
    "mp4", "mov", "mkv", "avi", "wmv", "webm", "m4v", "mp3", "wav", "flac", "m4a", "ogg", "aac", "wma",
    "zip", "7z", "rar", "vtt", "srt", "ics", "stl", "3mf",
];

#[derive(Deserialize, Clone, Debug, PartialEq)]
pub struct App {
    #[serde(rename = "Name")]
    pub name: String,
    #[serde(rename = "AppID")]
    pub id: String,
}

#[derive(Clone, Debug, PartialEq)]
pub enum Target { App(App), Path { root: PathBuf, path: PathBuf, folder: bool } }

#[derive(Serialize, Debug, Default)]
pub struct OpenView {
    pub ticket: String,
    /// "app", "file", "folder", or "choose" when several files fit.
    pub kind: String,
    pub name: String,
    /// Where it is, for a file or folder.
    pub place: String,
    pub choices: Vec<Found>,
}

/// Read `Get-StartApps` JSON: one object, or a list of them.
pub fn parse_apps(raw: &str) -> Vec<App> {
    let raw = raw.trim().trim_start_matches('\u{feff}');
    let list: Vec<App> = serde_json::from_str(raw)
        .or_else(|_| serde_json::from_str::<App>(raw).map(|one| vec![one])).unwrap_or_default();
    list.into_iter().filter(|a| {
        let (name, id) = (a.name.to_lowercase(), a.id.to_lowercase());
        !name.trim().is_empty() && a.name.len() <= 120 && !id.is_empty() && id.len() <= 400
            && !a.name.chars().chain(a.id.chars()).any(|c| c.is_control() || c == '"')
            // Links, help files and removers are listed beside the apps.
            && !id.contains("://") && !name.contains("uninstall") && !id.contains("unins")
            && ![".url", ".chm", ".htm", ".html", ".txt", ".pdf", ".bat", ".cmd", ".ps1", ".vbs", ".js"].iter().any(|e| id.ends_with(e))
    }).collect()
}

fn words(text: &str) -> Vec<String> {
    text.to_lowercase().split(|c: char| !c.is_alphanumeric() && c != '+' && c != '#').filter(|w| !w.is_empty()).map(str::to_owned).collect()
}

/// The app someone means by "chrome", "word" or "the calculator app".
pub fn match_app<'a>(apps: &'a [App], asked: &str) -> Option<&'a App> {
    let mut want = words(asked);
    if want.first().is_some_and(|w| ["the", "my"].contains(&w.as_str())) { want.remove(0); }
    if want.len() > 1 && want.last().is_some_and(|w| ["app", "program", "application"].contains(&w.as_str())) { want.pop(); }
    let alias = match want.join(" ").as_str() {
        "vs code" | "vscode" => "visual studio code",
        "explorer" | "files" | "my files" => "file explorer",
        "powerpoint" | "power point" => "powerpoint",
        "calc" => "calculator",
        "ms paint" | "mspaint" => "paint",
        "settings" | "windows settings" | "pc settings" => "settings",
        _ => "",
    };
    if !alias.is_empty() { want = words(alias); }
    if want.is_empty() || want.len() > 6 { return None; }
    apps.iter().filter_map(|app| {
        let have = words(&app.name);
        // Every asked word must be a whole word of the name.
        want.iter().all(|w| have.contains(w)).then_some((have.len(), app))
    }).min_by(|a, b| a.0.cmp(&b.0).then_with(|| a.1.name.cmp(&b.1.name))).map(|(_, app)| app)
}

fn openable(path: &Path) -> Result<(), String> {
    let ext = path.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    if OPENABLE.contains(&ext.as_str()) { return Ok(()); }
    Err(format!("Aegis refused to open that: {} can run code, or is a type I do not know. You can open it yourself.",
        if ext.is_empty() { "a file with no type".to_owned() } else { format!("a .{ext} file") }))
}

fn path_view(root: PathBuf, path: PathBuf) -> Result<(Option<Target>, OpenView), String> {
    let folder = path.is_dir();
    if !folder { openable(&path)?; }
    let view = OpenView {
        kind: if folder { "folder" } else { "file" }.into(),
        name: path.file_name().unwrap_or_default().to_string_lossy().into_owned(),
        place: path.parent().filter(|_| path != root).map(|p| display(&root, p)).unwrap_or_default(),
        ..Default::default()
    };
    Ok((Some(Target::Path { root, path, folder }), view))
}

/// Work out what "open …" means: a path, then an app, then a file name.
pub fn plan(roots: &[PathBuf], apps: &[App], asked: &str, search: &FindRequest) -> Result<(Option<Target>, OpenView), String> {
    let asked = asked.trim();
    if asked.is_empty() || asked.len() > 400 { return Err("Say what to open in a few words.".into()); }
    crate::agent_tools::screen_read_path(asked)?;
    let whole = matches!(asked, "." | "/");
    if !roots.is_empty() && !whole {
        if let Some(root) = roots.iter().find(|r| r.file_name().is_some_and(|n| n.to_string_lossy().eq_ignore_ascii_case(asked))) {
            return path_view(root.clone(), root.clone());
        }
        match resolve(roots, asked) {
            Ok((path, root)) => return path_view(root, path),
            Err(reason) if reason.starts_with("Aegis") => return Err(reason),
            Err(_) => {}
        }
    }
    if let Some(app) = match_app(apps, asked) {
        return Ok((Some(Target::App(app.clone())), OpenView { kind: "app".into(), name: app.name.clone(), ..Default::default() }));
    }
    // "The file I just downloaded" names nothing, and still means one file.
    let described = !search.words.is_empty() || search.order.is_some() || search.after.is_some() || search.before.is_some();
    if !roots.is_empty() && !asked.contains(['/', '\\']) && described {
        let mut out = find(roots, search)?;
        if out.exact {
            if search.order.is_some() { out.files.truncate(1); }
            // Prefer a name match over a mention inside some other file.
            let named: Vec<&Found> = out.files.iter().filter(|f| !f.inside).collect();
            let fits = if named.is_empty() { out.files.iter().collect() } else { named };
            if fits.len() == 1 {
                let (path, root) = resolve(roots, &fits[0].path)?;
                return path_view(root, path);
            }
            return Ok((None, OpenView { kind: "choose".into(), choices: fits.into_iter().cloned().collect(), ..Default::default() }));
        }
    }
    Err(format!("I could not find an app{} called “{}”.", if roots.is_empty() { "" } else { " or a file" }, asked.chars().take(60).collect::<String>()))
}

/// Open an approved target, checked once more as it is now.
pub fn run(roots: &[PathBuf], target: &Target) -> Result<String, String> {
    match target {
        Target::App(app) => { launch(&format!("shell:AppsFolder\\{}", app.id))?; Ok(app.name.clone()) }
        Target::Path { root, path, folder } => {
            if !roots.contains(root) { return Err("Athena may no longer use that folder.".into()); }
            let real = std::fs::canonicalize(path).map_err(|_| "That file is no longer there.".to_string())?;
            if &real != path || real.is_dir() != *folder { return Err("That file changed since you approved it, so I did not open it.".into()); }
            if !folder { openable(&real)?; }
            launch(&plain(&real.to_string_lossy()))?;
            Ok(real.file_name().unwrap_or_default().to_string_lossy().into_owned())
        }
    }
}

/// Windows shell calls want C:\… rather than \\?\C:\….
fn plain(path: &str) -> String {
    match path.strip_prefix(r"\\?\UNC\") {
        Some(rest) => format!(r"\\{rest}"),
        None => path.strip_prefix(r"\\?\").unwrap_or(path).to_owned(),
    }
}

#[cfg(windows)]
pub(crate) fn launch(what: &str) -> Result<(), String> {
    use std::ffi::c_void;
    #[link(name = "shell32")]
    extern "system" {
        fn ShellExecuteW(window: *mut c_void, verb: *const u16, file: *const u16, args: *const u16, dir: *const u16, show: i32) -> isize;
    }
    #[link(name = "ole32")]
    extern "system" {
        fn CoInitializeEx(reserved: *mut c_void, model: u32) -> i32;
        fn CoUninitialize();
    }
    let wide = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let (verb, file) = (wide("open"), wide(what));
    // SAFETY: the strings are NUL-terminated and outlive the call; COM is
    // released only when this thread's initialise succeeded.
    let code = unsafe {
        // COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE
        let com = CoInitializeEx(std::ptr::null_mut(), 0x2 | 0x4);
        let code = ShellExecuteW(std::ptr::null_mut(), verb.as_ptr(), file.as_ptr(), std::ptr::null(), std::ptr::null(), 1);
        if com >= 0 { CoUninitialize(); }
        code
    };
    // ShellExecute reports success as any value over 32.
    if code > 32 { Ok(()) } else if code == 31 { Err("Windows has no app set up to open that kind of file.".into()) }
    else { Err("Windows could not open that.".into()) }
}
#[cfg(not(windows))]
pub(crate) fn launch(_what: &str) -> Result<(), String> {
    Err("Opening files and apps works in the Windows app only.".into())
}

/// CONNECT-1: show a sign-in page in the owner's own browser. Only a web
/// address gets here, so it can't start a program.
pub(crate) fn open_web(address: &str) -> Result<(), String> {
    let url = reqwest::Url::parse(address).map_err(|_| "That is not a web address.".to_string())?;
    if !["https", "http"].contains(&url.scheme()) { return Err("That is not a web address.".into()); }
    #[cfg(target_os = "linux")]
    { std::process::Command::new("xdg-open").arg(url.as_str()).spawn().map(|_| ()).map_err(|_| "The browser could not be opened.".into()) }
    #[cfg(target_os = "android")]
    { Err("Signing in works in the Windows app. On a phone, add an access token instead.".into()) }
    #[cfg(not(any(target_os = "linux", target_os = "android")))]
    { launch(url.as_str()) }
}

/// LINK-OPEN-1: a page the owner chose to open, after seeing its address.
/// It leaves the device like any other request, so it is written down in
/// Privacy and stays closed while Athena is set to stay offline.
#[tauri::command]
pub async fn page_open(address: String) -> Result<(), String> {
    let url = page(&address)?;
    crate::went_online::leaving(&url)?;
    tauri::async_runtime::spawn_blocking(move || open_web(url.as_str())).await.map_err(|_| "The tool was interrupted".to_string())?
}
/// A plain web page: no program, no file, no name or password inside.
fn page(address: &str) -> Result<reqwest::Url, String> {
    let wrong = || "That is not a web address.".to_string();
    if address.len() > 2000 || address.chars().any(char::is_control) { return Err(wrong()); }
    let url = reqwest::Url::parse(address).map_err(|_| wrong())?;
    if !["https", "http"].contains(&url.scheme()) || url.host_str().is_none_or(str::is_empty) || !url.username().is_empty() || url.password().is_some() { return Err(wrong()); }
    Ok(url)
}

/// Ask Windows for the Start menu's own list. No request text is in here.
#[cfg(windows)]
pub fn installed() -> Vec<App> {
    use std::os::windows::process::CommandExt;
    let root = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into());
    let shell = Path::new(&root).join(r"System32\WindowsPowerShell\v1.0\powershell.exe");
    let list = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress";
    std::process::Command::new(shell)
        .args(["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", list])
        .stdin(std::process::Stdio::null())
        .creation_flags(0x0800_0000)
        .output().map(|out| parse_apps(&String::from_utf8_lossy(&out.stdout))).unwrap_or_default()
}
#[cfg(not(windows))]
pub fn installed() -> Vec<App> { Vec::new() }

#[cfg(test)]
mod tests {
    use super::*;
    const START: &str = r#"[{"Name":"Google Chrome","AppID":"Chrome"},{"Name":"Chrome Remote Desktop","AppID":"X.crd"},
        {"Name":"Visual Studio Code","AppID":"Microsoft.VisualStudioCode"},{"Name":"Calculator","AppID":"Microsoft.WindowsCalculator_8wekyb3d8bbwe!App"},
        {"Name":"Uninstall Foo","AppID":"{A}\\foo\\x.exe"},{"Name":"Foo help","AppID":"https://foo.example/"},{"Name":"Run me","AppID":"{A}\\go.bat"},
        {"Name":"WordPad","AppID":"wp"},{"Name":"Word","AppID":"Microsoft.Office.WINWORD.EXE.15"}]"#;

    #[test]
    fn picks_only_real_apps_by_name() {
        let apps = parse_apps(START);
        assert_eq!(apps.len(), 6);
        for (asked, name) in [("chrome", "Google Chrome"), ("the calculator app", "Calculator"), ("VS Code", "Visual Studio Code"), ("word", "Word"), ("Chrome Remote Desktop", "Chrome Remote Desktop")] {
            assert_eq!(match_app(&apps, asked).unwrap().name, name, "{asked}");
        }
        for asked in ["", "the", "uninstall foo", "foo help", "run me", "notion", "cmd /c del", "Chrome --flag"] { assert!(match_app(&apps, asked).is_none(), "{asked}"); }
        assert_eq!(parse_apps(r#"{"Name":"One","AppID":"1"}"#).len(), 1);
        assert!(parse_apps("oops").is_empty());
        assert_eq!(plain(r"\\?\C:\a b.pdf"), r"C:\a b.pdf");
        assert_eq!(plain(r"\\?\UNC\nas\a.pdf"), r"\\nas\a.pdf");
    }

    #[test]
    fn a_page_is_a_web_address_and_nothing_else() {
        assert_eq!(page("https://en.wikipedia.org/wiki/Mercury_(planet)?a=b#c").unwrap().host_str(), Some("en.wikipedia.org"));
        for wrong in ["", "calc.exe", "C:\\Windows\\System32\\calc.exe", "file:///C:/a.exe", "javascript:alert(1)", "ms-settings:display", "shell:startup", "\\\\nas\\a.exe",
            "https://me:secret@bank.example/", "https://", "https://a.example/\n--flag"] { assert!(page(wrong).is_err(), "{wrong}"); }
        assert!(page(&format!("https://a.example/{}", "x".repeat(2000))).is_err());
    }

    #[test]
    fn opens_content_never_code_and_asks_when_several_fit() {
        let base = std::env::temp_dir().join(format!("athena-open-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(base.join("Downloads")).unwrap();
        let base = std::fs::canonicalize(base).unwrap();
        let roots = vec![base.join("Downloads")];
        for f in ["lease.pdf", "game.exe", "run.bat", "page.html", "sheet.xlsm", "trip rome.jpg", "trip oslo.jpg"] { std::fs::write(roots[0].join(f), "x").unwrap(); }
        std::fs::write(base.join("out.pdf"), "x").unwrap();
        let none = FindRequest::default();
        let ask = |w: &str| FindRequest { words: vec![vec![w.into()]], ..Default::default() };
        let (target, view) = plan(&roots, &[], "Downloads/lease.pdf", &none).unwrap();
        assert_eq!((view.kind.as_str(), view.name.as_str(), view.place.as_str()), ("file", "lease.pdf", "Downloads"));
        assert!(target.is_some());
        assert_eq!(plan(&roots, &[], "downloads", &none).unwrap().1.kind, "folder");
        assert_eq!(plan(&roots, &[], "the lease", &ask("lease")).unwrap().1.name, "lease.pdf");
        let (target, view) = plan(&roots, &[], "trip", &ask("trip")).unwrap();
        assert!(target.is_none() && view.kind == "choose" && view.choices.len() == 2);
        std::fs::File::options().write(true).open(roots[0].join("trip rome.jpg")).unwrap().set_modified(std::time::UNIX_EPOCH + std::time::Duration::from_secs(1_500_000_000)).unwrap();
        // "My last download" is one file, not a list to choose from.
        let mut last = FindRequest { types: vec!["jpg".into()], place: Some("Downloads".into()), order: Some("newest".into()), ..Default::default() };
        assert_eq!(plan(&roots, &[], "my last picture", &last).unwrap().1.name, "trip oslo.jpg");
        last.order = None;
        assert!(plan(&roots, &[], "a picture", &last).is_err(), "a kind alone names no file");
        for bad in ["Downloads/game.exe", "run.bat", "page.html", "sheet.xlsm"] { assert!(plan(&roots, &[], bad, &none).unwrap_err().starts_with("Aegis refused"), "{bad}"); }
        assert!(plan(&roots, &[], "../out.pdf", &none).is_err());
        assert!(plan(&[], &[], "lease", &ask("lease")).is_err());
        let gone = Target::Path { root: roots[0].clone(), path: roots[0].join("nope.pdf"), folder: false };
        assert!(run(&roots, &gone).unwrap_err().contains("no longer there"));
        assert!(run(&[], &target_of(&roots)).unwrap_err().contains("no longer use"));
        let _ = std::fs::remove_dir_all(base);
    }
    #[cfg(windows)]
    #[test]
    fn windows_says_so_when_there_is_nothing_to_open() {
        assert!(launch(r"C:\athena-no-such-folder\missing.pdf").is_err());
    }
    #[cfg(windows)]
    #[test]
    #[ignore = "opens a Notepad window"]
    fn windows_opens_a_real_text_file() {
        let base = std::fs::canonicalize(std::env::temp_dir()).unwrap();
        let path = base.join("athena open proof.txt");
        std::fs::write(&path, "hello").unwrap();
        let target = Target::Path { root: base.clone(), path, folder: false };
        assert_eq!(run(&[base], &target).unwrap(), "athena open proof.txt");
    }
    fn target_of(roots: &[PathBuf]) -> Target { Target::Path { root: roots[0].clone(), path: roots[0].join("lease.pdf"), folder: false } }
}
