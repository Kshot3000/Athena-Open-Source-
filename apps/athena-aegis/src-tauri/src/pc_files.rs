//! PC-WORK-1: find a file from a description, and tidy a folder.
//!
//! Everything is planned here and only then shown to the owner:
//!
//! * `find` walks the folders the owner let Athena use and ranks files
//!   by name, folder, date and (for text and Office files) the words
//!   inside. It changes nothing.
//! * `plan_tidy` / `plan_undo` return the complete list of moves. The
//!   plan stays native as a single-use ticket (lib.rs), so what runs is
//!   exactly the list the owner approved; the renderer cannot edit it.
//! * `apply` only moves files, inside one allowed folder. It never
//!   deletes, never overwrites (the move itself fails if the name is
//!   taken) and skips any file that changed after the list was made.
//! * A journal is written BEFORE the first move, so an interrupted tidy
//!   can still be put back.
//!
//! Loose files only: folders, shortcuts, links, hidden or system files,
//! unfinished downloads, credential-shaped names and unknown types stay.

use crate::agent_tools::{display, path_is_sensitive};
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

const MAX_VISIT: usize = 60_000;
const MAX_DEPTH: usize = 10;
const MAX_CONTENT_FILES: usize = 1_500;
const MAX_CONTENT_BYTES: u64 = 1024 * 1024;
const MAX_OFFICE_BYTES: u64 = 20 * 1024 * 1024;
const FIND_TIME: Duration = Duration::from_secs(8);
/// The card shows the first few and has the rest behind one button.
const MAX_FOUND: usize = 40;
/// Every move is listed on the approval card, so a tidy stays readable.
pub const MAX_MOVES: usize = 300;
const JOURNAL_KEEP: usize = 10;
const SKIP_DIRS: [&str; 10] = ["node_modules", "target", "dist", "build", "__pycache__", "$recycle.bin",
    "system volume information", "appdata", "venv", "site-packages"];
const TEXT_TYPES: [&str; 5] = ["txt", "md", "csv", "log", "rtf"];
const OFFICE_TYPES: [&str; 4] = ["docx", "xlsx", "pptx", "odt"];
const UNFINISHED: [&str; 5] = ["crdownload", "part", "partial", "tmp", "download"];

fn extension(path: &Path) -> String {
    path.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default()
}

fn millis(time: Option<SystemTime>) -> u64 {
    time.and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn hidden(name: &str, meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // FILE_ATTRIBUTE_HIDDEN | FILE_ATTRIBUTE_SYSTEM
        if meta.file_attributes() & 0x6 != 0 { return true; }
    }
    let _ = meta;
    name.starts_with('.') || name.starts_with("~$")
}

/// A name that must never be shown or touched.
fn withheld(name: &str) -> bool {
    path_is_sensitive(Path::new(name)) || crate::native_aegis::contains_secret_shape(name)
}

// ---------------------------------------------------------------- find

#[derive(Deserialize, Default, Debug)]
pub struct FindRequest {
    /// Each entry is one described word with its synonyms.
    #[serde(default)]
    pub words: Vec<Vec<String>>,
    /// Allowed extensions; empty means any type.
    #[serde(default)]
    pub types: Vec<String>,
    #[serde(default)]
    pub after: Option<u64>,
    #[serde(default)]
    pub before: Option<u64>,
    /// A year in the name counts as the date ("Taxes 2025.pdf").
    #[serde(default)]
    pub year: Option<String>,
    /// Name of one allowed folder to stay in.
    #[serde(default)]
    pub place: Option<String>,
    /// "largest", "newest" or "arrived" (last to come into its folder)
    /// first; otherwise the best match first.
    #[serde(default)]
    pub order: Option<String>,
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Found {
    pub path: String,
    pub name: String,
    pub folder: String,
    pub modified: u64,
    /// When it came into this folder; a download keeps the date it was made.
    pub created: u64,
    pub size: u64,
    /// True when some words were only found inside the file.
    pub inside: bool,
}

#[derive(Serialize, Debug)]
pub struct FindOutput {
    pub files: Vec<Found>,
    pub total: usize,
    pub complete: bool,
    /// Every described word was found for the first file.
    pub exact: bool,
    /// The folders that were looked through, by name.
    pub looked: Vec<String>,
}

fn tokens(text: &str) -> Vec<String> {
    let mut out: Vec<String> = Vec::new();
    let mut last: Option<char> = None;
    for c in text.chars() {
        if !c.is_alphanumeric() { last = None; continue; }
        // "TaxReturn2025" reads as tax, return, 2025.
        let fresh = match last {
            None => true,
            Some(p) => (p.is_lowercase() && c.is_uppercase()) || p.is_numeric() != c.is_numeric(),
        };
        if fresh { out.push(String::new()); }
        out.last_mut().unwrap().extend(c.to_lowercase());
        last = Some(c);
    }
    out
}

fn names_word(found: &[String], options: &[String]) -> bool {
    options.iter().any(|w| {
        // "w2" is two tokens in a name; compare neighbours joined too.
        found.iter().any(|t| t.starts_with(w.as_str()) && (w.chars().count() > 2 || t == w))
            || found.windows(2).any(|p| (p[0].clone() + &p[1]) == *w)
    })
}

fn xml_text(xml: &str) -> String {
    let mut out = String::with_capacity(xml.len() / 2);
    let mut tag = false;
    for c in xml.chars() {
        match c {
            '<' => { tag = true; }
            // Word splits one word across runs, so only a paragraph or
            // cell end separates words; see the replacements below.
            '>' if tag => tag = false,
            _ if !tag => out.push(c),
            _ => {}
        }
    }
    out
}

/// The words in a text or Office file, lower-cased, or None.
fn contents(path: &Path, size: u64) -> Option<String> {
    let kind = extension(path);
    if TEXT_TYPES.contains(&kind.as_str()) {
        if size > MAX_CONTENT_BYTES { return None; }
        let mut raw = Vec::new();
        fs::File::open(path).ok()?.take(MAX_CONTENT_BYTES).read_to_end(&mut raw).ok()?;
        if raw.iter().take(4096).any(|&b| b == 0) { return None; }
        return Some(String::from_utf8_lossy(&raw).to_lowercase());
    }
    if !OFFICE_TYPES.contains(&kind.as_str()) || size > MAX_OFFICE_BYTES { return None; }
    let mut archive = zip::ZipArchive::new(fs::File::open(path).ok()?).ok()?;
    let mut text = String::new();
    for index in 0..archive.len().min(400) {
        let Ok(entry) = archive.by_index(index) else { continue };
        let name = entry.name().to_owned();
        let wanted = matches!(name.as_str(), "word/document.xml" | "xl/sharedStrings.xml" | "content.xml")
            || (name.starts_with("ppt/slides/slide") && name.ends_with(".xml"));
        if !wanted { continue; }
        // The cap is on unpacked bytes, so a zip bomb stops here.
        let mut raw = Vec::new();
        if entry.take(4 * MAX_CONTENT_BYTES).read_to_end(&mut raw).is_err() { continue; }
        let xml = String::from_utf8_lossy(&raw)
            .replace("</w:p>", " ").replace("<w:tab/>", " ").replace("<w:br/>", " ")
            .replace("</si>", " ").replace("</a:p>", " ").replace("</text:p>", " ");
        text.push_str(&xml_text(&xml));
        text.push(' ');
        if text.len() as u64 > 4 * MAX_CONTENT_BYTES { break; }
    }
    (!text.is_empty()).then(|| text.to_lowercase())
}

pub fn find(roots: &[PathBuf], ask: &FindRequest) -> Result<FindOutput, String> {
    if roots.is_empty() { return Err("Athena may not look through any folder yet.".into()); }
    let words: Vec<Vec<String>> = ask.words.iter().take(12)
        .map(|set| set.iter().take(8).map(|w| w.trim().to_lowercase())
            .filter(|w| !w.is_empty() && w.len() <= 60 && w.chars().all(char::is_alphanumeric)).collect::<Vec<_>>())
        .filter(|set| !set.is_empty()).collect();
    if words.iter().flatten().any(|w| crate::native_aegis::contains_secret_shape(w)) {
        return Err("Aegis withheld this search: it carries a credential-shaped value.".into());
    }
    let types: Vec<String> = ask.types.iter().map(|t| t.to_ascii_lowercase()).collect();
    let dated = ask.after.is_some() || ask.before.is_some();
    let bare = words.is_empty() && types.is_empty() && !dated;
    if bare && ask.place.is_none() && ask.order.is_none() {
        return Err("Tell me something about the file: a word in its name, its kind, or when you last used it.".into());
    }
    let mut starts: Vec<&PathBuf> = match ask.place.as_deref() {
        Some(place) => roots.iter().filter(|r| r.file_name().is_some_and(|n| n.to_string_lossy().eq_ignore_ascii_case(place))).collect(),
        None => Vec::new(),
    };
    if let (true, true, Some(place)) = (bare, starts.is_empty(), ask.place.as_deref()) {
        // "What is in my Music" must not be answered with every other folder.
        return Err(format!("I may not look in {} yet. You can add that folder under Your PC.", place.chars().take(60).collect::<String>()));
    }
    if starts.is_empty() { starts = roots.iter().collect(); }
    let looked = starts.iter().filter_map(|r| r.file_name()).map(|n| n.to_string_lossy().into_owned()).collect();

    let started = Instant::now();
    let mut stack: Vec<(PathBuf, PathBuf, usize)> = starts.iter().rev().map(|r| ((*r).clone(), (*r).clone(), 0)).collect();
    let mut seen_dirs = std::collections::HashSet::new();
    let (mut visited, mut complete) = (0usize, true);
    struct Hit { found: Found, real: PathBuf, matched: Vec<bool>, in_name: usize }
    let mut hits: Vec<Hit> = Vec::new();
    'walk: while let Some((dir, root, depth)) = stack.pop() {
        if !seen_dirs.insert(dir.clone()) { continue; }
        let Ok(read) = fs::read_dir(&dir) else { continue };
        let folder = display(&root, &dir);
        let folder_tokens = tokens(&folder);
        for entry in read.flatten() {
            visited += 1;
            if visited > MAX_VISIT || (visited % 256 == 0 && started.elapsed() > FIND_TIME) { complete = false; break 'walk; }
            let name = entry.file_name().to_string_lossy().into_owned();
            let path = entry.path();
            let Ok(meta) = fs::symlink_metadata(&path) else { continue };
            if meta.file_type().is_symlink() || hidden(&name, &meta) || withheld(&name) { continue; }
            if meta.is_dir() {
                if depth < MAX_DEPTH && !SKIP_DIRS.contains(&name.to_ascii_lowercase().as_str()) {
                    stack.push((path, root.clone(), depth + 1));
                }
                continue;
            }
            if !types.is_empty() && !types.contains(&extension(&path)) { continue; }
            let (modified, created) = (millis(meta.modified().ok()), millis(meta.created().ok()));
            if dated {
                let within = |t: u64| t > 0 && ask.after.is_none_or(|a| t >= a) && ask.before.is_none_or(|b| t < b);
                let named = ask.year.as_deref().is_some_and(|y| y.len() == 4 && name.contains(y));
                if !named && !within(modified) && !within(created) { continue; }
            }
            let name_tokens = tokens(&name);
            let in_name: Vec<bool> = words.iter().map(|w| names_word(&name_tokens, w)).collect();
            let matched: Vec<bool> = words.iter().zip(&in_name).map(|(w, hit)| *hit || names_word(&folder_tokens, w)).collect();
            hits.push(Hit {
                found: Found { path: display(&root, &path), name, folder: folder.clone(), modified, created, size: meta.len(), inside: false },
                real: path, matched, in_name: in_name.iter().filter(|h| **h).count(),
            });
        }
    }
    // Look inside what the names did not settle, newest first.
    if !words.is_empty() {
        hits.sort_by(|a, b| b.found.modified.cmp(&a.found.modified));
        let mut opened = 0usize;
        for hit in hits.iter_mut().filter(|h| h.matched.contains(&false)) {
            let kind = extension(&hit.real);
            if !TEXT_TYPES.contains(&kind.as_str()) && !OFFICE_TYPES.contains(&kind.as_str()) { continue; }
            if opened >= MAX_CONTENT_FILES || started.elapsed() > FIND_TIME { complete = false; break; }
            opened += 1;
            let Some(text) = contents(&hit.real, hit.found.size) else { continue };
            let inside = tokens(&text);
            for (index, set) in words.iter().enumerate() {
                if !hit.matched[index] && names_word(&inside, set) { hit.matched[index] = true; hit.found.inside = true; }
            }
        }
    }
    let count = |h: &Hit| h.matched.iter().filter(|m| **m).count();
    // Half the words is a fair guess; fewer is noise.
    hits.retain(|h| words.is_empty() || count(h) * 2 >= words.len().max(1) && count(h) > 0);
    let best = hits.iter().map(count).max().unwrap_or(0);
    // Once something fits every word, weaker guesses only distract.
    if best == words.len() { hits.retain(|h| count(h) == best); }
    // How well it fits comes first; then the order that was asked for.
    let asked = |h: &Hit| match ask.order.as_deref() {
        Some("largest") => h.found.size,
        Some("newest") => h.found.modified,
        Some("arrived") => h.found.modified.max(h.found.created),
        _ => h.in_name as u64,
    };
    hits.sort_by(|a, b| count(b).cmp(&count(a)).then(asked(b).cmp(&asked(a))).then(b.found.modified.cmp(&a.found.modified)));
    let total = hits.len();
    Ok(FindOutput { total, complete, exact: total > 0 && best == words.len(), looked, files: hits.into_iter().take(MAX_FOUND).map(|h| h.found).collect() })
}

// ---------------------------------------------------------------- tidy

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Move { from: PathBuf, to: PathBuf, size: u64, modified: u64 }

#[derive(Clone, Debug)]
pub struct MovePlan {
    root: PathBuf,
    /// Folders to create first (only direct children of the tidied folder).
    create: Vec<PathBuf>,
    moves: Vec<Move>,
    /// Set when this plan puts an earlier tidy back.
    undo: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Journal { id: String, folder: PathBuf, created: Vec<PathBuf>, moves: Vec<Move> }

#[derive(Serialize, Debug, Default)]
pub struct Group { pub folder: String, pub files: Vec<String> }

#[derive(Serialize, Debug, Default)]
pub struct PlanView {
    pub ticket: String,
    pub folder: String,
    pub count: usize,
    pub groups: Vec<Group>,
    /// Files that stay because their type is unknown or was not asked for.
    pub left: usize,
    /// More files fitted than one card can show.
    pub more: usize,
}

#[derive(Serialize, Debug, Default)]
pub struct MoveReport { pub folder: String, pub moved: usize, pub groups: Vec<(String, usize)>, pub skipped: Vec<String>, pub undone: bool }

fn category(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "heic" | "bmp" | "tif" | "tiff" | "raw" | "svg" | "psd" => "Pictures",
        "mp4" | "mov" | "mkv" | "avi" | "wmv" | "webm" | "m4v" => "Videos",
        "mp3" | "wav" | "flac" | "m4a" | "ogg" | "aac" | "wma" => "Music",
        "pdf" | "doc" | "docx" | "odt" | "rtf" | "txt" | "md" | "pages" | "epub" => "Documents",
        "xls" | "xlsx" | "ods" | "csv" | "numbers" => "Spreadsheets",
        "ppt" | "pptx" | "odp" | "key" => "Presentations",
        "zip" | "rar" | "7z" | "tar" | "gz" | "iso" => "Archives",
        "exe" | "msi" | "msix" | "msixbundle" | "appx" => "Installers",
        _ => return None,
    })
}

/// "2026-03" for a time, at the owner's current offset from UTC.
fn month_of(ms: u64, offset_minutes: i64) -> String {
    let days = (ms as i64 / 60_000 + offset_minutes).div_euclid(1440);
    // Howard Hinnant's civil_from_days.
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let mp = (5 * (doe - (365 * yoe + yoe / 4 - yoe / 100)) + 2) / 153;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    format!("{:04}-{month:02}", yoe + era * 400 + i64::from(month <= 2))
}

/// The one allowed folder a tidy works in: an allowed root by name, or a
/// folder path inside one.
fn tidy_folder(roots: &[PathBuf], requested: &str) -> Result<(PathBuf, PathBuf), String> {
    crate::agent_tools::screen_read_path(requested)?;
    if roots.is_empty() { return Err("Athena may not tidy any folder yet.".into()); }
    if matches!(requested.trim(), "" | "." | "/") { return Err("Name the folder to tidy, for example Downloads.".into()); }
    let named = roots.iter().find(|r| r.file_name().is_some_and(|n| n.to_string_lossy().eq_ignore_ascii_case(requested.trim())));
    let (dir, root) = match named {
        Some(root) => (root.clone(), root.clone()),
        None => crate::agent_tools::resolve(roots, requested)?,
    };
    if !dir.is_dir() { return Err("That is a file, not a folder.".into()); }
    const PROJECT: [&str; 7] = [".git", "package.json", "Cargo.toml", "pyproject.toml", "CMakeLists.txt", "pom.xml", "Makefile"];
    let solution = fs::read_dir(&dir).map_err(|_| "Athena could not open that folder.".to_string())?.flatten()
        .any(|e| matches!(extension(&e.path()).as_str(), "sln" | "csproj" | "vcxproj"));
    if solution || PROJECT.iter().any(|p| dir.join(p).exists()) {
        return Err("That folder looks like a software project, and moving its files would break it. I left it alone.".into());
    }
    Ok((dir, root))
}

fn folder_name(name: &str) -> Result<String, String> {
    let parts = crate::tool_runner::validate_path(name.trim(), true)?;
    if parts.len() != 1 || parts[0] == "." || parts[0].len() > 80 { return Err("Give the new folder one plain name.".into()); }
    if withheld(&parts[0]) { return Err("Aegis refused that folder name.".into()); }
    Ok(parts[0].clone())
}

/// `name`, or `name (2)` when it is taken on disk or by this plan.
fn free_name(dir: &Path, name: &str, taken: &mut std::collections::HashSet<String>) -> Option<PathBuf> {
    let path = Path::new(name);
    let stem = path.file_stem()?.to_string_lossy().into_owned();
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    for n in 1..100 {
        let try_name = if n == 1 { name.to_owned() } else { format!("{stem} ({n}){ext}") };
        let target = dir.join(&try_name);
        // Windows names ignore case, so two spellings are one file.
        let key = target.to_string_lossy().to_lowercase();
        if fs::symlink_metadata(&target).is_err() && taken.insert(key) { return Some(target); }
    }
    None
}

#[derive(Deserialize, Debug, Default)]
pub struct TidyRequest {
    pub folder: String,
    /// "type", "month", or "match" (needs `into`).
    pub how: String,
    #[serde(default)]
    pub find: FindRequest,
    #[serde(default)]
    pub into: Option<String>,
    #[serde(default)]
    pub offset_minutes: i64,
}

pub fn plan_tidy(roots: &[PathBuf], ask: &TidyRequest) -> Result<(MovePlan, PlanView), String> {
    let (dir, root) = tidy_folder(roots, &ask.folder)?;
    let into = match ask.how.as_str() {
        "type" | "month" => None,
        "match" => {
            if ask.find.words.is_empty() && ask.find.types.is_empty() { return Err("Say which files to move.".into()); }
            Some(folder_name(ask.into.as_deref().unwrap_or(""))?)
        }
        _ => return Err("Athena sorts by type, by month, or by what you name.".into()),
    };
    let mut files: Vec<(String, PathBuf, u64, u64)> = Vec::new();
    for entry in fs::read_dir(&dir).map_err(|_| "Athena could not open that folder.".to_string())?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let path = entry.path();
        let Ok(meta) = fs::symlink_metadata(&path) else { continue };
        // Only names that survive a round trip: a lossy name is not the file.
        if !meta.is_file() || hidden(&name, &meta) || withheld(&name) || entry.file_name().to_str().is_none() { continue; }
        let ext = extension(&path);
        if ["lnk", "url", "ini"].contains(&ext.as_str()) || UNFINISHED.contains(&ext.as_str()) { continue; }
        files.push((name, path, meta.len(), millis(meta.modified().ok())));
    }
    files.sort_by_key(|f| f.0.to_lowercase());
    let mut plan = MovePlan { root: root.clone(), create: Vec::new(), moves: Vec::new(), undo: None };
    let mut view = PlanView { folder: display(&root, &dir), ..Default::default() };
    let mut taken = std::collections::HashSet::new();
    let mut blocked = std::collections::HashSet::new();
    for (name, path, size, modified) in files {
        let ext = extension(&path);
        let group = match (ask.how.as_str(), &into) {
            ("type", _) => category(&ext).map(str::to_owned),
            ("month", _) if modified > 0 => Some(month_of(modified, ask.offset_minutes)),
            (_, Some(into)) => {
                let words = tokens(&name);
                let find = &ask.find;
                let kind = find.types.is_empty() || find.types.contains(&ext);
                let dated = find.after.is_none_or(|a| modified >= a) && find.before.is_none_or(|b| modified < b);
                (kind && dated && find.words.iter().all(|w| names_word(&words, w))).then(|| into.clone())
            }
            _ => None,
        };
        let Some(group) = group else { view.left += 1; continue };
        let target_dir = dir.join(&group);
        match fs::symlink_metadata(&target_dir) {
            // A link or junction could lead out of the folder.
            Ok(meta) if !meta.is_dir() || fs::canonicalize(&target_dir).ok().as_deref().and_then(Path::parent) != Some(dir.as_path()) => {
                blocked.insert(group); view.left += 1; continue;
            }
            Ok(_) => {}
            Err(_) => if !plan.create.contains(&target_dir) && plan.moves.len() < MAX_MOVES { plan.create.push(target_dir.clone()); },
        }
        if plan.moves.len() >= MAX_MOVES { view.more += 1; continue; }
        let Some(to) = free_name(&target_dir, &name, &mut taken) else { view.left += 1; continue };
        let new_name = to.file_name().unwrap_or_default().to_string_lossy().into_owned();
        let line = if new_name == name { name } else { format!("{name} (as {new_name}, that name is taken)") };
        match view.groups.iter_mut().find(|g| g.folder == group) {
            Some(g) => g.files.push(line),
            None => view.groups.push(Group { folder: group, files: vec![line] }),
        }
        plan.moves.push(Move { from: path, to, size, modified });
    }
    if plan.moves.is_empty() {
        return Err(if let Some(name) = blocked.iter().next() {
            format!("“{name}” in {} is a file or a link, so I could not use it as a folder.", view.folder)
        } else if into.is_some() { format!("Nothing loose in {} fits that, so there is nothing to move.", view.folder) }
        else { format!("{} is already tidy. There are no loose files I would sort.", view.folder) });
    }
    view.groups.sort_by(|a, b| a.folder.cmp(&b.folder));
    view.count = plan.moves.len();
    Ok((plan, view))
}

/// A move that fails, never overwrites, when the target name exists.
#[cfg(windows)]
fn move_new(from: &Path, to: &Path) -> std::io::Result<()> {
    use std::os::windows::ffi::OsStrExt;
    #[link(name = "kernel32")]
    extern "system" { fn MoveFileExW(from: *const u16, to: *const u16, flags: u32) -> i32; }
    let wide = |p: &Path| p.as_os_str().encode_wide().chain([0]).collect::<Vec<u16>>();
    let (from, to) = (wide(from), wide(to));
    // No MOVEFILE_REPLACE_EXISTING and no MOVEFILE_COPY_ALLOWED: one
    // rename on the same drive, or nothing.
    // SAFETY: both buffers are NUL-terminated and outlive the call.
    if unsafe { MoveFileExW(from.as_ptr(), to.as_ptr(), 0) } == 0 { Err(std::io::Error::last_os_error()) } else { Ok(()) }
}
#[cfg(not(windows))]
fn move_new(from: &Path, to: &Path) -> std::io::Result<()> {
    // link() refuses an existing name; the old name goes only after it.
    fs::hard_link(from, to)?;
    fs::remove_file(from)
}

pub fn read_journal(file: &Path) -> Vec<Journal> {
    fs::read(file).ok().and_then(|raw| serde_json::from_slice(&raw).ok()).unwrap_or_default()
}

fn write_journal(file: &Path, entries: &[Journal]) -> Result<(), String> {
    let fail = |_| "Athena could not write her undo record, so she moved nothing.".to_string();
    if let Some(parent) = file.parent() { fs::create_dir_all(parent).map_err(fail)?; }
    let keep = &entries[entries.len().saturating_sub(JOURNAL_KEEP)..];
    let staged = file.with_extension("new");
    fs::write(&staged, serde_json::to_vec(keep).map_err(|_| "Athena could not write her undo record.".to_string())?).map_err(fail)?;
    fs::rename(&staged, file).map_err(fail)
}

fn inside(root: &Path, path: &Path) -> bool {
    path.parent().and_then(|p| fs::canonicalize(p).ok()).is_some_and(|p| p.starts_with(root))
}

/// Run an approved plan. Files that changed, vanished or are open stay
/// where they are and are named in the report.
pub fn apply(roots: &[PathBuf], plan: MovePlan, id: String, journal_file: &Path) -> Result<MoveReport, String> {
    if !roots.contains(&plan.root) { return Err("Athena may no longer use that folder.".into()); }
    let mut journal = read_journal(journal_file);
    let folder = if plan.undo.is_some() { plan.root.clone() } else {
        plan.moves[0].from.parent().unwrap_or(&plan.root).to_path_buf()
    };
    if plan.undo.is_none() {
        journal.push(Journal { id: id.clone(), folder: folder.clone(), created: plan.create.clone(), moves: plan.moves.clone() });
        write_journal(journal_file, &journal)?;
    }
    let mut report = MoveReport { folder: display(&plan.root, &folder), undone: plan.undo.is_some(), ..Default::default() };
    for dir in &plan.create {
        if inside(&plan.root, dir) { let _ = fs::create_dir(dir); }
    }
    let mut done: Vec<Move> = Vec::new();
    for m in &plan.moves {
        let name = m.from.file_name().unwrap_or_default().to_string_lossy().into_owned();
        let same = fs::symlink_metadata(&m.from).is_ok_and(|meta| meta.is_file() && meta.len() == m.size && millis(meta.modified().ok()) == m.modified);
        if !same { report.skipped.push(format!("{name} (it changed or is gone)")); continue; }
        if !inside(&plan.root, &m.from) || !inside(&plan.root, &m.to) { report.skipped.push(format!("{name} (its folder changed)")); continue; }
        match move_new(&m.from, &m.to) {
            Ok(()) => {
                let group = m.to.parent().and_then(Path::file_name).unwrap_or_default().to_string_lossy().into_owned();
                match report.groups.iter_mut().find(|g| g.0 == group) { Some(g) => g.1 += 1, None => report.groups.push((group, 1)) }
                done.push(m.clone());
            }
            Err(_) => report.skipped.push(format!("{name} (it is open, or Windows refused)")),
        }
    }
    report.moved = done.len();
    match &plan.undo {
        None => {
            // The record now holds exactly what moved.
            let entry = journal.last_mut().unwrap();
            entry.moves = done;
            if entry.moves.is_empty() { journal.pop(); }
            for dir in &plan.create { let _ = fs::remove_dir(dir); }
        }
        Some(undo) => {
            if let Some(entry) = journal.iter_mut().find(|j| &j.id == undo) {
                // remove_dir only ever removes an EMPTY folder.
                for dir in &entry.created { if inside(&plan.root, dir) { let _ = fs::remove_dir(dir); } }
                entry.moves.retain(|old| !done.iter().any(|d| d.to == old.from));
            }
            journal.retain(|j| !j.moves.is_empty());
        }
    }
    // The first write already covers every move, so a failure here only
    // leaves extra lines that a later undo skips.
    let _ = write_journal(journal_file, &journal);
    Ok(report)
}

pub fn plan_undo(roots: &[PathBuf], journal_file: &Path) -> Result<(MovePlan, PlanView), String> {
    let journal = read_journal(journal_file);
    let entry = journal.last().ok_or("There is no tidy to undo.")?;
    let root = roots.iter().find(|r| entry.folder.starts_with(r))
        .ok_or_else(|| format!("My last tidy was in {}. Let me use that folder again and I can put everything back.",
            entry.folder.file_name().unwrap_or_default().to_string_lossy()))?;
    let mut plan = MovePlan { root: root.clone(), create: Vec::new(), moves: Vec::new(), undo: Some(entry.id.clone()) };
    let mut view = PlanView { folder: display(root, &entry.folder), ..Default::default() };
    for m in &entry.moves {
        let name = m.to.file_name().unwrap_or_default().to_string_lossy().into_owned();
        let Ok(meta) = fs::symlink_metadata(&m.to) else { view.left += 1; continue };
        // The record is a file on disk, so it is checked like any input.
        if !meta.is_file() || fs::symlink_metadata(&m.from).is_ok() || !inside(root, &m.to) || !inside(root, &m.from) || withheld(&name) {
            view.left += 1; continue;
        }
        let group = display(root, m.from.parent().unwrap_or(root));
        match view.groups.iter_mut().find(|g| g.folder == group) {
            Some(g) => g.files.push(name),
            None => view.groups.push(Group { folder: group, files: vec![name] }),
        }
        plan.moves.push(Move { from: m.to.clone(), to: m.from.clone(), size: meta.len(), modified: millis(meta.modified().ok()) });
    }
    if plan.moves.is_empty() { return Err("The files from my last tidy have since moved or changed names, so I cannot put them back.".into()); }
    view.count = plan.moves.len();
    Ok((plan, view))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    struct Dir(PathBuf);
    impl Drop for Dir { fn drop(&mut self) { let _ = fs::remove_dir_all(&self.0); } }
    fn pc() -> (Dir, Vec<PathBuf>, PathBuf) {
        let base = std::env::temp_dir().join(format!("athena-pc-{}", uuid::Uuid::new_v4()));
        for d in ["Downloads", "Documents/Home", "Documents/.ssh"] { fs::create_dir_all(base.join(d)).unwrap(); }
        let base = fs::canonicalize(base).unwrap();
        let roots = vec![base.join("Downloads"), base.join("Documents")];
        let journal = base.join("state/tidy.json");
        (Dir(base), roots, journal)
    }
    fn words(list: &[&str]) -> Vec<Vec<String>> { list.iter().map(|w| w.split('|').map(str::to_owned).collect()).collect() }
    fn ask(list: &[&str]) -> FindRequest { FindRequest { words: words(list), ..Default::default() } }
    fn docx(path: &Path, body: &str) {
        let mut zip = zip::ZipWriter::new(fs::File::create(path).unwrap());
        zip.start_file("word/document.xml", zip::write::SimpleFileOptions::default()).unwrap();
        zip.write_all(body.as_bytes()).unwrap();
        zip.finish().unwrap();
    }
    fn tree(dir: &Path) -> Vec<String> {
        let mut out = Vec::new();
        let mut stack = vec![dir.to_path_buf()];
        while let Some(d) = stack.pop() {
            for e in fs::read_dir(d).unwrap().flatten() {
                let p = e.path();
                out.push(p.strip_prefix(dir).unwrap().to_string_lossy().replace('\\', "/"));
                if p.is_dir() { stack.push(p); }
            }
        }
        out.sort();
        out
    }
    fn tidy(folder: &str, how: &str) -> TidyRequest { TidyRequest { folder: folder.into(), how: how.into(), ..Default::default() } }

    #[test]
    fn finds_by_name_folder_and_words_inside() {
        let (d, roots, _) = pc();
        fs::write(d.0.join("Documents/Home/Lease-2026.pdf"), "x").unwrap();
        fs::write(d.0.join("Documents/Home/recipe.txt"), "slow roast tomatoes").unwrap();
        docx(&d.0.join("Documents/letter.docx"), "<w:p><w:r><w:t>Dear land</w:t></w:r><w:r><w:t>lord, the boiler</w:t></w:r></w:p>");
        fs::write(d.0.join("Documents/.ssh/lease.txt"), "lease").unwrap();
        fs::write(d.0.join("Documents/server.pem"), "lease").unwrap();
        let out = find(&roots, &ask(&["lease"])).unwrap();
        assert_eq!(out.files.iter().map(|f| f.path.as_str()).collect::<Vec<_>>(), ["Documents/Home/Lease-2026.pdf"]);
        assert!(out.exact && out.complete && !out.files[0].inside);
        let out = find(&roots, &ask(&["landlord", "boiler"])).unwrap();
        assert_eq!(out.files[0].name, "letter.docx");
        assert!(out.files[0].inside);
        assert_eq!(find(&roots, &ask(&["tomato"])).unwrap().files[0].name, "recipe.txt");
        assert!(find(&roots, &ask(&["giraffe"])).unwrap().files.is_empty());
        assert!(find(&[], &ask(&["lease"])).is_err());
        assert!(find(&roots, &FindRequest::default()).is_err());
    }

    #[test]
    fn find_respects_type_date_year_and_place() {
        let (d, roots, _) = pc();
        for name in ["Downloads/Taxes2024.pdf", "Downloads/tax notes.txt", "Documents/Tax2023.pdf"] { fs::write(d.0.join(name), "x").unwrap(); }
        let now = millis(Some(SystemTime::now()));
        let mut a = ask(&["tax"]);
        a.types = vec!["pdf".into()];
        assert_eq!(find(&roots, &a).unwrap().total, 2);
        a.place = Some("downloads".into());
        assert_eq!(find(&roots, &a).unwrap().total, 1);
        a.place = None;
        // Written today, but the name carries the year that was asked for.
        (a.after, a.before, a.year) = (Some(1_704_067_200_000), Some(1_735_689_600_000), Some("2024".into()));
        assert_eq!(find(&roots, &a).unwrap().files[0].name, "Taxes2024.pdf");
        a.year = None;
        assert_eq!(find(&roots, &a).unwrap().total, 0);
        (a.after, a.before) = (Some(now - 60_000), None);
        assert_eq!(find(&roots, &a).unwrap().total, 2);
    }

    #[test]
    fn a_folder_can_be_listed_newest_or_largest_first() {
        let (d, roots, _) = pc();
        for (name, size) in [("Downloads/small.pdf", 10), ("Downloads/film.mp4", 9_000), ("Documents/middle.txt", 500)] { fs::write(d.0.join(name), "x".repeat(size)).unwrap(); }
        // Written long ago, but it came into the folder just now.
        let file = fs::File::options().write(true).open(d.0.join("Downloads/small.pdf")).unwrap();
        file.set_modified(UNIX_EPOCH + Duration::from_secs(1_500_000_000)).unwrap();
        let names = |a: &FindRequest| find(&roots, a).unwrap().files.into_iter().map(|f| f.name).collect::<Vec<_>>();
        let largest = FindRequest { order: Some("largest".into()), ..Default::default() };
        assert_eq!(names(&largest), ["film.mp4", "middle.txt", "small.pdf"]);
        let place = FindRequest { place: Some("Downloads".into()), ..Default::default() };
        assert_eq!(names(&place), ["film.mp4", "small.pdf"]);
        assert_eq!(find(&roots, &place).unwrap().looked, ["Downloads"]);
        let old = find(&roots, &place).unwrap().files.pop().unwrap();
        assert!(old.modified < 1_600_000_000_000);
        // Some file systems do not keep when a file was made.
        if old.created > 0 {
            std::thread::sleep(Duration::from_millis(20));
            fs::write(d.0.join("Downloads/unpacked.pdf"), "x").unwrap();
            fs::File::options().write(true).open(d.0.join("Downloads/unpacked.pdf")).unwrap().set_modified(UNIX_EPOCH + Duration::from_secs(1_400_000_000)).unwrap();
            assert_eq!(names(&FindRequest { place: Some("Downloads".into()), order: Some("arrived".into()), ..Default::default() })[0], "unpacked.pdf");
            assert_eq!(names(&FindRequest { place: Some("Downloads".into()), order: Some("newest".into()), ..Default::default() })[0], "film.mp4");
        }
        // A folder she was not given is said, not swapped for the others.
        let music = FindRequest { place: Some("Music".into()), order: Some("newest".into()), ..Default::default() };
        assert!(find(&roots, &music).unwrap_err().contains("may not look in Music yet"));
        // Fitting every word still counts for more than being large.
        fs::write(d.0.join("Documents/lease.txt"), "x").unwrap();
        let lease = FindRequest { words: vec![vec!["lease".into()]], order: Some("largest".into()), ..Default::default() };
        assert_eq!(names(&lease), ["lease.txt"]);
        // Everything that fits is handed over, up to what one card can hold.
        for n in 0..60 { fs::write(d.0.join(format!("Downloads/note {n}.txt")), "x").unwrap(); }
        let many = find(&roots, &ask(&["note"])).unwrap();
        assert_eq!((many.total, many.files.len()), (60, MAX_FOUND));
    }

    #[test]
    fn tidy_shows_every_move_then_does_exactly_that_and_undoes_it() {
        let (d, roots, journal) = pc();
        let dl = d.0.join("Downloads");
        fs::create_dir_all(dl.join("Pictures")).unwrap();
        fs::create_dir_all(dl.join("My project")).unwrap();
        for (name, body) in [("cat.jpg", "new cat"), ("Pictures/cat.jpg", "old cat"), ("bill.pdf", "b"), ("setup.exe", "e"),
            ("mystery.xyz", "?"), ("movie.mp4.crdownload", "half"), ("App.lnk", "l"), (".hidden.pdf", "h"), ("id_rsa.pdf", "k")] {
            fs::write(dl.join(name), body).unwrap();
        }
        let before = tree(&dl);
        let (plan, view) = plan_tidy(&roots, &tidy("downloads", "type")).unwrap();
        assert_eq!(tree(&dl), before, "planning moves nothing");
        assert_eq!((view.count, view.left, view.folder.as_str()), (3, 1, "Downloads"));
        assert_eq!(view.groups.iter().map(|g| (g.folder.as_str(), g.files.len())).collect::<Vec<_>>(), [("Documents", 1), ("Installers", 1), ("Pictures", 1)]);
        assert!(view.groups[2].files[0].contains("as cat (2).jpg"));
        let report = apply(&roots, plan, "t1".into(), &journal).unwrap();
        assert_eq!((report.moved, report.skipped.len()), (3, 0));
        assert_eq!(fs::read_to_string(dl.join("Pictures/cat.jpg")).unwrap(), "old cat");
        assert_eq!(fs::read_to_string(dl.join("Pictures/cat (2).jpg")).unwrap(), "new cat");
        for stays in ["mystery.xyz", "movie.mp4.crdownload", "App.lnk", ".hidden.pdf", "id_rsa.pdf", "My project"] { assert!(dl.join(stays).exists(), "{stays}"); }
        assert!(plan_tidy(&roots, &tidy("Downloads", "type")).unwrap_err().contains("already tidy"));

        let (undo, view) = plan_undo(&roots, &journal).unwrap();
        assert_eq!(view.count, 3);
        assert_eq!(apply(&roots, undo, "t2".into(), &journal).unwrap().moved, 3);
        assert_eq!(tree(&dl), before, "undo restores the names and removes only the folders she made");
        assert_eq!(plan_undo(&roots, &journal).unwrap_err(), "There is no tidy to undo.");
    }

    #[test]
    fn a_file_that_changed_or_a_name_taken_since_the_card_is_never_touched() {
        let (d, roots, journal) = pc();
        let dl = d.0.join("Downloads");
        for name in ["a.pdf", "b.pdf", "c.pdf"] { fs::write(dl.join(name), "first").unwrap(); }
        let (plan, _) = plan_tidy(&roots, &tidy("Downloads", "type")).unwrap();
        fs::write(dl.join("a.pdf"), "edited since").unwrap();
        fs::create_dir(dl.join("Documents")).unwrap();
        fs::write(dl.join("Documents/b.pdf"), "someone else").unwrap();
        let report = apply(&roots, plan, "t".into(), &journal).unwrap();
        assert_eq!((report.moved, report.skipped.len()), (1, 2));
        assert_eq!(fs::read_to_string(dl.join("a.pdf")).unwrap(), "edited since");
        assert_eq!(fs::read_to_string(dl.join("b.pdf")).unwrap(), "first");
        assert_eq!(fs::read_to_string(dl.join("Documents/b.pdf")).unwrap(), "someone else");
        // The undo touches only c.pdf, and keeps the folder: it is not empty.
        let (undo, view) = plan_undo(&roots, &journal).unwrap();
        assert_eq!(view.count, 1);
        apply(&roots, undo, "u".into(), &journal).unwrap();
        assert!(dl.join("c.pdf").exists() && dl.join("Documents/b.pdf").exists());
    }

    #[test]
    fn tidy_stays_out_of_projects_links_and_folders_it_was_not_given() {
        let (d, roots, _) = pc();
        let dl = d.0.join("Downloads");
        fs::write(dl.join("a.pdf"), "a").unwrap();
        for folder in ["", ".", "..", "../", "Pictures", d.0.to_str().unwrap()] { assert!(plan_tidy(&roots, &tidy(folder, "type")).is_err(), "{folder}"); }
        for into in ["", "../out", "a/b", ".git", "con", "sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1"] {
            let mut t = tidy("Downloads", "match");
            t.find = ask(&["a"]); t.into = Some(into.into());
            assert!(plan_tidy(&roots, &t).is_err(), "{into}");
        }
        #[cfg(unix)] {
            std::os::unix::fs::symlink(d.0.join("Documents"), dl.join("Documents")).unwrap();
            assert!(plan_tidy(&roots, &tidy("Downloads", "type")).unwrap_err().contains("link"));
            fs::remove_file(dl.join("Documents")).unwrap();
        }
        // An app that revokes the folder after the card stops the ticket.
        let (plan, _) = plan_tidy(&roots, &tidy("Downloads", "type")).unwrap();
        assert!(apply(&roots[1..], plan, "x".into(), &d.0.join("j.json")).is_err());
        fs::write(dl.join("package.json"), "{}").unwrap();
        assert!(plan_tidy(&roots, &tidy("Downloads", "type")).unwrap_err().contains("software project"));
    }

    #[test]
    fn gathers_named_files_into_one_folder_and_sorts_by_month() {
        let (d, roots, _) = pc();
        let dl = d.0.join("Downloads");
        for name in ["Screenshot 2026-12-01.png", "screenshot(4).png", "holiday.png"] { fs::write(dl.join(name), "x").unwrap(); }
        let mut t = tidy("Downloads", "match");
        t.find = ask(&["screenshot"]); t.into = Some("Screenshots".into());
        let (_, view) = plan_tidy(&roots, &t).unwrap();
        assert_eq!((view.count, view.left, view.groups[0].folder.as_str()), (2, 1, "Screenshots"));
        assert_eq!(month_of(1_772_323_200_000, 0), "2026-03");
        assert_eq!(month_of(1_772_323_200_000, -360), "2026-02");
        assert_eq!(month_of(1_709_164_800_000, 0), "2024-02");
        assert_eq!(plan_tidy(&roots, &tidy("Downloads", "month")).unwrap().1.count, 3);
        assert!(plan_tidy(&roots, &tidy("Downloads", "size")).is_err());
    }

    #[test]
    fn a_tampered_undo_record_cannot_reach_outside() {
        let (d, roots, journal) = pc();
        fs::write(d.0.join("Downloads/a.txt"), "a").unwrap();
        fs::write(d.0.join("outside.txt"), "o").unwrap();
        fs::create_dir_all(journal.parent().unwrap()).unwrap();
        let entry = Journal { id: "x".into(), folder: roots[0].clone(), created: vec![], moves: vec![
            Move { from: roots[0].join("b.txt"), to: d.0.join("outside.txt"), size: 1, modified: 0 },
            Move { from: d.0.join("stolen.txt"), to: roots[0].join("a.txt"), size: 1, modified: 0 }] };
        fs::write(&journal, serde_json::to_vec(&vec![entry]).unwrap()).unwrap();
        assert!(plan_undo(&roots, &journal).is_err());
        fs::write(&journal, "not json").unwrap();
        assert!(plan_undo(&roots, &journal).is_err());
    }
}
