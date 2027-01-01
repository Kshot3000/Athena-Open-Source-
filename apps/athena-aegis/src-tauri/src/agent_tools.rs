//! APP-AGENT-1: Athena's folder tools and the fixed tool schemas offered to Qwen.
//! The disk code in this module stays read-only and folder-scoped;
//! write/web/weather schemas name runners in tool_runner.rs.
//!
//! The renderer's gate (ui/tool-layer.mjs, via ui/agent-tools.mjs)
//! decides first; this module RE-VALIDATES every call natively and is
//! the only code that touches the disk on the model's behalf:
//!
//! * Scope: a path must resolve (after canonicalisation, so `..` and
//!   links cannot escape) inside a folder the owner granted in THIS
//!   session through the native folder picker. The renderer cannot
//!   name a root; there is no grant without the owner's pick.
//! * Aegis: any path component that names a credential store or key
//!   container is refused, mirroring the sensitive-path denial in
//!   ui/tool-layer.mjs. Listing and search skip such entries.
//!   Credential-shaped path VALUES are refused before resolve:
//!   `..` can collapse a secret segment so the shown path is clean
//!   and the output screen never sees it.
//! * Read-only: list, read and search. Nothing is written, moved,
//!   deleted or executed, and nothing leaves the device.
//! * Bounded: file size, bytes returned, files visited and hits are
//!   capped so one call cannot stall the app or flood the model.
//!
//! The tool schemas offered to the model are fixed here, not supplied
//! by the renderer.

use serde::Serialize;
use serde_json::{json, Value};
use std::{
    fs,
    io::Read,
    path::{Component, Path, PathBuf},
};

pub const MAX_READ_FILE: u64 = 1024 * 1024;
pub const MAX_RETURN: usize = 24 * 1024;
pub const MAX_LIST: usize = 200;
pub const MAX_VISIT: usize = 4000;
pub const MAX_HITS: usize = 40;
pub const MAX_DEPTH: usize = 8;
const SKIP_DIRS: [&str; 9] = [".git", "node_modules", "target", "dist", "build", ".venv", "__pycache__", ".next", ".cache"];

/// Which tool families one turn may be offered (HARNESS-GAP-TOOLS-11).
/// Derived natively from the owner's actual grants plus the renderer's
/// web permission flag; the renderer can never add a tool by name.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct ToolSet {
    pub read: bool,
    pub write: bool,
    pub web: bool,
    /// SHOW-VIEW-1: opening the app's own views. The renderer runs it.
    pub view: bool,
    /// PC-WORK-1: folders she may tidy, and opening apps and files.
    pub tidy: bool,
    pub open: bool,
    /// OFFLINE-1: the Wikipedia on this device.
    pub wiki: Option<&'static str>,
    /// JUST-TALK-1: in the prompt as always, but not to be called this turn.
    pub talk: bool,
}

impl ToolSet {
    pub fn is_empty(self) -> bool { !self.read && !self.write && !self.web && !self.view && !self.tidy && !self.open && self.wiki.is_none() }
    pub fn names(self) -> Vec<&'static str> {
        let mut names = Vec::new();
        if self.read { names.extend(["list_folder", "read_file", "search_files", "watch_recording", "find_files"]); }
        if self.write { names.push("write_file"); }
        if self.web { names.extend(["web_fetch", "get_weather", "show_on_globe"]); }
        if self.tidy { names.push("tidy_folder"); }
        if self.open { names.push("open_on_pc"); }
        if self.wiki.is_some() { names.push("wikipedia"); }
        if self.view { names.push("show_view"); }
        names
    }
    pub fn contains(self, name: &str) -> bool { self.names().contains(&name) }
    pub fn count(self) -> usize { self.names().len() }
}

/// The fixed tool definitions (OpenAI tools format) offered to Qwen.
/// Capability-scoped: a family the owner has not granted is not even
/// described to the model. There is no shell schema, ever.
pub fn tool_schemas(set: ToolSet) -> Value {
    let mut tools = Vec::new();
    if set.read {
        tools.push(json!({"type":"function","function":{
            "name":"list_folder",
            "description":"List the files and subfolders in a folder the owner has shared with you. Use \".\" for the top of a shared folder.",
            "parameters":{"type":"object","properties":{
                "path":{"type":"string","description":"Folder path inside a shared folder"}},"required":["path"]}}}));
        tools.push(json!({"type":"function","function":{
            "name":"read_file",
            "description":"Read a text, PDF or Word (.docx) file inside a folder the owner has shared with you. For a PDF or Word file, give the question so you get the parts that answer it, with page numbers.",
            "parameters":{"type":"object","properties":{
                "path":{"type":"string","description":"File path inside a shared folder"},
                "question":{"type":"string","description":"What to find in a PDF or Word file"}},"required":["path"]}}}));
        tools.push(json!({"type":"function","function":{
            "name":"search_files",
            "description":"Find lines containing some text in the text files of a shared folder.",
            "parameters":{"type":"object","properties":{
                "query":{"type":"string","description":"Text to find (case-insensitive)"},
                "path":{"type":"string","description":"Folder to search inside a shared folder; \".\" for all of it"}},
                "required":["query"]}}}));
        tools.push(json!({"type":"function","function":{
            "name":"watch_recording",
            "description":"Find what was said in a recorded call, meeting or video from its transcript in a shared folder. Returns the lines that were said, each with its exact time.",
            "parameters":{"type":"object","properties":{
                "path":{"type":"string","description":"Transcript file or part of its name; \".\" if the owner did not name one"},
                "question":{"type":"string","description":"The key words to find, or a time such as 12:40. Leave empty for a summary of the whole recording"}},
                "required":["path"]}}}));
    }
    if set.read {
        tools.push(json!({"type":"function","function":{
            "name":"find_files",
            "description":"Find files from a description: words in the name or inside, the kind of file, when it was used, and which are the largest or newest.",
            "parameters":{"type":"object","properties":{
                "description":{"type":"string","description":"The owner's own words, for example: the lease pdf from March"}},"required":["description"]}}}));
    }
    if let Some(until) = set.wiki {
        tools.push(json!({"type":"function","function":{
            "name":"wikipedia",
            "description":format!("Look something up in the Wikipedia on this device, with no internet: people, places, history, science, nature, art, what a word means. Nothing after {until}. Returns the best passages with their article titles."),
            "parameters":{"type":"object","properties":{
                "question":{"type":"string","description":"The question, or the name of the article, for example: capital of Mongolia / Ada Lovelace"}},"required":["question"]}}}));
    }
    if set.tidy {
        tools.push(json!({"type":"function","function":{
            "name":"tidy_folder",
            "description":"Sort the loose files of one folder into subfolders. The owner sees every move and must approve. Nothing is deleted or overwritten.",
            "parameters":{"type":"object","properties":{
                "folder":{"type":"string","description":"Folder name, for example Downloads"},
                "how":{"type":"string","enum":["type","month","match"],"description":"Sort by type, by month, or move only matching files"},
                "files":{"type":"string","description":"For match: which files, for example screenshots"},
                "into":{"type":"string","description":"For match: the name of the subfolder they go into"}},
                "required":["folder","how"]}}}));
    }
    if set.open {
        tools.push(json!({"type":"function","function":{
            "name":"open_on_pc",
            "description":"Open an installed app, or a file or folder shared with you, on the owner's PC. The owner must approve.",
            "parameters":{"type":"object","properties":{
                "what":{"type":"string","description":"App name such as Spotify, or a file path another tool returned"}},"required":["what"]}}}));
    }
    if set.write {
        tools.push(json!({"type":"function","function":{
            "name":"write_file",
            "description":"Create one NEW plain-text file (.txt, .md, .csv or .json) in a folder the owner shared for writing. The owner sees the full content and must approve it. You cannot overwrite, edit or delete files.",
            "parameters":{"type":"object","properties":{
                "path":{"type":"string","description":"New file path inside a writable folder, for example notes/today.md"},
                "content":{"type":"string","description":"The complete text of the new file"}},
                "required":["path","content"]}}}));
    }
    if set.web {
        tools.push(json!({"type":"function","function":{
            "name":"get_weather",
            "description":"Get the current weather and forecast for a place in the United States from the National Weather Service. Use this whenever the owner asks about current weather or a forecast; do not say you cannot check the weather. Supply the place name and its approximate latitude and longitude. The owner approves the request first.",
            "parameters":{"type":"object","properties":{
                "place":{"type":"string","description":"City and state, for example Chicago, IL"},
                "latitude":{"type":"number","description":"Approximate latitude in decimal degrees, for example 41.88 for Chicago"},
                "longitude":{"type":"number","description":"Approximate longitude in decimal degrees, negative in the US, for example -87.63 for Chicago"}},
                "required":["place","latitude","longitude"]}}}));
        tools.push(json!({"type":"function","function":{
            "name":"web_fetch",
            "description":"Fetch one public HTTPS web page the owner asked about, by its full URL. Direct page reads require approval. Search can run automatically under Allow. For web search use https://html.duckduckgo.com/html/?q=URL_ENCODED_QUERY with minimal public keywords. Fetch relevant results separately.",
            "parameters":{"type":"object","properties":{
                "url":{"type":"string","description":"Full https:// URL of the page"}},"required":["url"]}}}));
        // ATHENA-WORLD-4: runs in the World view, never natively.
        tools.push(json!({"type":"function","function":{
            "name":"show_on_globe",
            "description":"Show the owner something on your 3D globe and get its live facts: a city or country, recent earthquakes, news in a country, world news, the wind, the jet stream, or the space station.",
            "parameters":{"type":"object","properties":{
                "what":{"type":"string","description":"A few words, for example: Tokyo / earthquakes near Tokyo today / what is happening in Chile / world news / follow the space station"}},
                "required":["what"]}}}));
    }
    if set.view {
        // Last 30 days searches public sites, so it goes with web access.
        let views: Vec<&str> = VIEW_NAMES.into_iter().filter(|name| set.web || *name != "last_30_days").collect();
        tools.push(json!({"type":"function","function":{
            "name":"show_view",
            "description":"Open one of your own views on the owner's screen and get back what it shows. night_sky: the real sky above the owner. solar_system: fly to a planet or moon in 3D. real_place: walk round a real place in 3D. human_body: the body in 3D, or one part of it. living_water: calm glowing water, with guided breathing to relax. physics: towers, dominoes and falling balls under the gravity of the Moon, Mars, Earth or Jupiter. in_your_room: you, standing in the owner's room through their camera, which they must turn on. molecule: a molecule in 3D. graph: a formula or numbers as a picture, or the Mandelbrot set. chess: a game against you. music: your own music player, never another app such as Spotify. last_30_days: what people posted about a topic this month.",
            "parameters":{"type":"object","properties":{
                "view":{"type":"string","enum":views},
                "subject":{"type":"string","description":"What to show. night_sky: a planet, star, constellation, or \"full moon\"; empty for the whole sky. solar_system: a planet or moon, or \"sizes\" to compare them; empty for all. real_place: garden, woods, or autumn leaves. human_body: a part such as heart or tibia, or bones, muscles, nerves, organs; empty for the whole body. living_water: \"breathe\", \"box breathing\" or \"breathing for sleep\"; empty for the water alone. physics: tower, dominoes, cradle, pendulums or falling, then a world, such as \"falling on mars\". in_your_room: table, or empty for life-size. molecule: its name, such as caffeine. graph: a formula in x or in x and y, numbers such as \"12, 15, 18\", or mandelbrot, julia, butterfly, mobius strip, klein bottle. music: play, or empty. last_30_days: the topic."}},
                "required":["view"]}}}));
    }
    Value::Array(tools)
}

/// Every model tool name Athena has ever offered (transcript check).
/// What one turn may actually call is its ToolSet, checked separately.
pub const TOOL_NAMES: [&str; 13] = ["list_folder", "read_file", "search_files", "watch_recording", "write_file", "web_fetch", "get_weather", "show_on_globe", "show_view", "find_files", "tidy_folder", "open_on_pc", "wikipedia"];
/// The views show_view may name. Same list as VIEWS in ui/view-tool.mjs.
pub const VIEW_NAMES: [&str; 12] = ["night_sky", "solar_system", "real_place", "human_body", "living_water", "physics", "in_your_room", "molecule", "graph", "chess", "music", "last_30_days"];

/// Credential-shaped names (lowercase). Any matching path component is
/// refused. Mirrors the sensitive-path denial in ui/tool-layer.mjs.
fn sensitive_component(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    const EXACT: [&str; 19] = [
        ".ssh", ".aws", ".gnupg", ".azure", ".kube", ".docker", "credentials", ".netrc", "_netrc",
        ".git-credentials", ".npmrc", ".pypirc", "secring.gpg", "accesstokens.json", "access_tokens.db",
        "wallet.dat", "kubeconfig", ".password-store", "keychains",
    ];
    if EXACT.contains(&n.as_str()) { return true; }
    if n == ".env" || (n.starts_with(".env") && n[4..].starts_with(['.', '-', '_', '~'])) { return true; }
    if ["id_rsa", "id_dsa", "id_ecdsa", "id_ed25519", "id_ed448"].iter().any(|k| n.starts_with(k)) { return true; }
    const CONTAINERS: [&str; 7] = [".pem", ".pfx", ".p12", ".jks", ".kdbx", ".keystore", ".key"];
    CONTAINERS.iter().any(|ext| n.ends_with(ext))
}

pub fn path_is_sensitive(path: &Path) -> bool {
    path.components().any(|c| match c {
        Component::Normal(name) => sensitive_component(&name.to_string_lossy()),
        _ => false,
    })
}

fn has_control(text: &str) -> bool {
    text.chars().any(|c| c.is_control() || matches!(c, '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}' | '\u{feff}'))
}

/// Resolve a model-supplied path inside the granted roots. Relative
/// paths are tried against each root in order; "." or "" is the first
/// root. Returns (canonical path, canonical root).
pub fn resolve(roots: &[PathBuf], requested: &str) -> Result<(PathBuf, PathBuf), String> {
    if roots.is_empty() {
        return Err("No folder is shared with Athena yet. Use Add a folder first.".into());
    }
    if requested.len() > 1024 || has_control(requested) {
        return Err("Aegis refused this path: it is too long or carries control characters.".into());
    }
    let trimmed = requested.trim();
    let candidate = Path::new(trimmed);
    let tries: Vec<PathBuf> = if trimmed.is_empty() || trimmed == "." || trimmed == "/" {
        vec![roots[0].clone()]
    } else if candidate.is_absolute() {
        vec![candidate.to_path_buf()]
    } else {
        // Accept "RootName/sub" as well as "sub".
        let mut list: Vec<PathBuf> = roots.iter().map(|root| root.join(candidate)).collect();
        for root in roots {
            if let (Some(name), Some(Component::Normal(first))) = (root.file_name(), candidate.components().next()) {
                if name == first {
                    let rest: PathBuf = candidate.components().skip(1).collect();
                    list.push(root.join(rest));
                }
            }
        }
        list
    };
    let mut last_error = "That path is not inside a folder shared with Athena.".to_string();
    for attempt in tries {
        if path_is_sensitive(&attempt) {
            return Err("Aegis denied this path: it names a credential store or key file.".into());
        }
        let Ok(real) = fs::canonicalize(&attempt) else {
            last_error = "That file or folder does not exist in the shared folders.".into();
            continue;
        };
        if path_is_sensitive(&real) {
            return Err("Aegis denied this path: it names a credential store or key file.".into());
        }
        if let Some(root) = roots.iter().find(|root| real.starts_with(root)) {
            return Ok((real, root.clone()));
        }
        last_error = "That path is outside the folders shared with Athena.".into();
    }
    Err(last_error)
}

/// How a path is shown to the model and the owner: relative to its
/// root, prefixed with the root's folder name.
pub fn display(root: &Path, path: &Path) -> String {
    let name = root.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| root.display().to_string());
    match path.strip_prefix(root) {
        Ok(rest) if rest.as_os_str().is_empty() => name,
        Ok(rest) => format!("{name}/{}", rest.to_string_lossy().replace('\\', "/")),
        Err(_) => path.display().to_string(),
    }
}

#[derive(Serialize, Debug)]
pub struct ToolOutput {
    /// Text for the model (bounded).
    pub text: String,
    /// One line for the owner's activity card.
    pub summary: String,
    /// The path shown to the owner, relative to its shared folder.
    pub target: String,
}

/// The renderer withholds a credential-shaped tool result before it
/// enters the transcript, and the chat door re-screens replayed
/// results. The renderer is not the trust boundary: a bypassed
/// invoke of list/read/search would otherwise return the secret
/// over IPC. web_fetch already withholds at the native command.
///
/// Screen the raw path before resolve. A spelling such as
/// `sk-…/../notes/plan.md` canonicalises to a clean relative
/// display, so the output withhold never sees the secret and a
/// bypassed invoke would otherwise open the file.
pub fn screen_read_path(requested: &str) -> Result<(), String> {
    if crate::native_aegis::contains_secret_shape(requested) {
        return Err("Aegis withheld this read: the path carries a credential-shaped value.".into());
    }
    Ok(())
}

fn withhold_secret_output(out: ToolOutput) -> Result<ToolOutput, String> {
    if crate::native_aegis::contains_secret_shape(&out.text)
        || crate::native_aegis::contains_secret_shape(&out.summary)
        || crate::native_aegis::contains_secret_shape(&out.target)
    {
        return Err("Aegis withheld this content: it carries a credential-shaped value.".into());
    }
    Ok(out)
}

pub fn list_folder(roots: &[PathBuf], requested: &str) -> Result<ToolOutput, String> {
    screen_read_path(requested)?;
    let (dir, root) = resolve(roots, requested)?;
    if !dir.is_dir() { return Err("That path is a file, not a folder. Use read_file for files.".into()); }
    let mut entries: Vec<(bool, String, u64)> = Vec::new();
    let mut hidden = 0usize;
    for entry in fs::read_dir(&dir).map_err(|_| "Athena could not open that folder.".to_string())?.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        if sensitive_component(&name) { hidden += 1; continue; }
        let Ok(meta) = entry.metadata() else { continue };
        entries.push((meta.is_dir(), name, meta.len()));
    }
    entries.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.to_lowercase().cmp(&b.1.to_lowercase())));
    let total = entries.len();
    let shown = display(&root, &dir);
    let mut text = format!("Folder {shown} ({total} entries)\n");
    for (is_dir, name, size) in entries.iter().take(MAX_LIST) {
        if *is_dir { text.push_str(&format!("[folder] {name}/\n")); }
        else { text.push_str(&format!("{name} ({size} bytes)\n")); }
    }
    if total > MAX_LIST { text.push_str(&format!("…and {} more\n", total - MAX_LIST)); }
    if hidden > 0 { text.push_str(&format!("Aegis hid {hidden} credential-shaped entr{}.\n", if hidden == 1 { "y" } else { "ies" })); }
    withhold_secret_output(ToolOutput { text, summary: format!("Listed {shown} ({total} entries)"), target: shown })
}

fn read_text(path: &Path, cap: u64) -> Option<String> {
    let mut file = fs::File::open(path).ok()?;
    let mut raw = Vec::new();
    file.by_ref().take(cap).read_to_end(&mut raw).ok()?;
    decode_text(&raw)
}

/// FILES-AS-THEY-ARE-1, as decodeText in ui/document-source.mjs: UTF-8, the
/// UTF-16 of Notepad's "Unicode", or the old Windows letters. None is no text.
fn decode_text(raw: &[u8]) -> Option<String> {
    if let Some(big) = match raw { [0xff, 0xfe, ..] => Some(false), [0xfe, 0xff, ..] => Some(true), _ => None } {
        let units = raw[2..].chunks_exact(2).map(|pair| if big { u16::from_be_bytes([pair[0], pair[1]]) } else { u16::from_le_bytes([pair[0], pair[1]]) });
        return Some(char::decode_utf16(units).map(|letter| letter.unwrap_or('\u{fffd}')).collect());
    }
    if raw.iter().take(8192).any(|&b| b == 0) { return None; }
    let raw = raw.strip_prefix(&[0xef, 0xbb, 0xbf]).unwrap_or(raw);
    match std::str::from_utf8(raw) {
        Ok(text) => Some(text.to_owned()),
        // The read ended in the middle of a letter.
        Err(error) if error.error_len().is_none() => Some(String::from_utf8_lossy(&raw[..error.valid_up_to()]).into_owned()),
        Err(_) => Some(raw.iter().map(|&byte| match byte { 0x80..=0x9f => OLD_WINDOWS[usize::from(byte - 0x80)], _ => char::from(byte) }).collect()),
    }
}

/// Windows-1252 where it differs from Latin-1.
const OLD_WINDOWS: [char; 32] = [
    '\u{20ac}', '\u{fffd}', '\u{201a}', '\u{192}', '\u{201e}', '\u{2026}', '\u{2020}', '\u{2021}', '\u{2c6}', '\u{2030}', '\u{160}', '\u{2039}', '\u{152}', '\u{fffd}', '\u{17d}', '\u{fffd}',
    '\u{fffd}', '\u{2018}', '\u{2019}', '\u{201c}', '\u{201d}', '\u{2022}', '\u{2013}', '\u{2014}', '\u{2dc}', '\u{2122}', '\u{161}', '\u{203a}', '\u{153}', '\u{fffd}', '\u{17e}', '\u{178}',
];

fn cut(text: &str, limit: usize) -> (&str, bool) {
    if text.len() <= limit { return (text, false); }
    let mut end = limit;
    while !text.is_char_boundary(end) { end -= 1; }
    (&text[..end], true)
}

pub fn read_file(roots: &[PathBuf], requested: &str) -> Result<ToolOutput, String> {
    screen_read_path(requested)?;
    let (path, root) = resolve(roots, requested)?;
    if path.is_dir() { return Err("That path is a folder. Use list_folder for folders.".into()); }
    let size = fs::metadata(&path).map_err(|_| "Athena could not read that file.".to_string())?.len();
    if size > MAX_READ_FILE { return Err(format!("That file is {size} bytes; Athena reads text files up to 1 MB.")); }
    let text = read_text(&path, MAX_READ_FILE).ok_or("That file is not a readable text file.")?;
    let shown = display(&root, &path);
    let lines = text.lines().count();
    let (body, truncated) = cut(&text, MAX_RETURN);
    let mut out = format!("File {shown} ({lines} lines, {size} bytes)\n");
    for (i, line) in body.lines().enumerate() { out.push_str(&format!("L{} | {line}\n", i + 1)); }
    if truncated { out.push_str("[…file continues; only the beginning was read]\n"); }
    withhold_secret_output(ToolOutput { text: out, summary: format!("Read {shown} ({lines} lines)"), target: shown })
}

/// DOCS-READ-1: a PDF or Word file for the renderer's reader
/// (ui/document-text.mjs), which takes the text out in a worker and
/// screens it. Same scope and path checks as every other read.
#[derive(Serialize, Debug)]
pub struct DocumentFile {
    /// The file, base64.
    pub data: String,
    /// The path shown to the owner, relative to its shared folder.
    pub target: String,
}

pub const MAX_DOCUMENT: u64 = 25 * 1024 * 1024;
const DOCUMENT_TYPES: [&str; 4] = ["pdf", "docx", "doc", "rtf"];

pub fn read_document(roots: &[PathBuf], requested: &str) -> Result<DocumentFile, String> {
    use base64::Engine;
    screen_read_path(requested)?;
    let (path, root) = resolve(roots, requested)?;
    if path.is_dir() { return Err("That path is a folder. Use list_folder for folders.".into()); }
    if !has_type(&path, &DOCUMENT_TYPES) { return Err("That is not a PDF or Word file.".into()); }
    let mut raw = Vec::new();
    fs::File::open(&path).and_then(|file| file.take(MAX_DOCUMENT + 1).read_to_end(&mut raw))
        .map_err(|_| "Athena could not read that file.".to_string())?;
    if raw.len() as u64 > MAX_DOCUMENT { return Err("That file is over 25 MB, which is more than Athena can read.".into()); }
    let target = display(&root, &path);
    if crate::native_aegis::contains_secret_shape(&target) {
        return Err("Aegis withheld this content: it carries a credential-shaped value.".into());
    }
    Ok(DocumentFile { data: base64::engine::general_purpose::STANDARD.encode(&raw), target })
}

pub fn search_files(roots: &[PathBuf], query: &str, requested: &str) -> Result<ToolOutput, String> {
    let needle = query.trim().to_lowercase();
    if needle.is_empty() || needle.len() > 200 || has_control(query) {
        return Err("Give search_files a short piece of text to find.".into());
    }
    // The result text echoes the query. A credential-shaped query
    // must not ride back to the renderer even when nothing matches.
    if crate::native_aegis::contains_secret_shape(query) {
        return Err("Aegis withheld this search: the query carries a credential-shaped value.".into());
    }
    // The query pre-screen does not cover the folder argument. A
    // credential-shaped path must not reach resolve either: `..`
    // can collapse it to a clean shown folder.
    screen_read_path(requested)?;
    let (start, root) = resolve(roots, requested)?;
    let shown = display(&root, &start);
    let mut stack = vec![(start.clone(), 0usize)];
    let (mut visited, mut hits, mut documents) = (0usize, Vec::new(), 0usize);
    'walk: while let Some((dir, depth)) = stack.pop() {
        let paths: Vec<PathBuf> = if dir.is_dir() {
            let Ok(read) = fs::read_dir(&dir) else { continue };
            let mut list: Vec<PathBuf> = read.flatten().map(|e| e.path()).collect();
            list.sort();
            list
        } else { vec![dir.clone()] };
        for path in paths {
            let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            if sensitive_component(&name) { continue; }
            let Ok(meta) = fs::symlink_metadata(&path) else { continue };
            if meta.file_type().is_symlink() { continue; }
            if meta.is_dir() {
                if depth < MAX_DEPTH && !name.starts_with('.') && !SKIP_DIRS.contains(&name.as_str()) {
                    stack.push((path, depth + 1));
                }
                continue;
            }
            visited += 1;
            if visited > MAX_VISIT { break 'walk; }
            if has_type(&path, &DOCUMENT_TYPES) { documents += 1; continue; }
            if meta.len() > MAX_READ_FILE { continue; }
            let Some(text) = read_text(&path, MAX_READ_FILE) else { continue };
            for (i, line) in text.lines().enumerate() {
                if line.to_lowercase().contains(&needle) {
                    let (snippet, more) = cut(line.trim(), 200);
                    hits.push(format!("{}:L{} | {snippet}{}", display(&root, &path), i + 1, if more { "…" } else { "" }));
                    if hits.len() >= MAX_HITS { break 'walk; }
                }
            }
        }
    }
    let mut text = format!("Search for \"{}\" in {shown}: {} match{}\n", query.trim(), hits.len(), if hits.len() == 1 { "" } else { "es" });
    for hit in &hits { text.push_str(hit); text.push('\n'); }
    if hits.len() >= MAX_HITS || visited > MAX_VISIT { text.push_str("[search stopped at its limit; narrow the folder or the text]\n"); }
    if documents > 0 { text.push_str(&format!("[{documents} PDF or Word file{} not searched; open one with read_file and a question]\n", if documents == 1 { "" } else { "s" })); }
    let (body, _) = cut(&text, MAX_RETURN);
    withhold_secret_output(ToolOutput { text: body.to_owned(), summary: format!("Searched {shown} for \"{}\" ({} matches)", query.trim(), hits.len()), target: shown })
}

/// JARVIS-WATCH-CHAT-1: a transcript for ui/recording-moments.mjs,
/// which picks and screens the lines. `transcript` is false when the
/// text is a list of recordings to choose from, not a recording.
#[derive(Serialize, Debug)]
pub struct RecordingOutput {
    pub text: String,
    pub summary: String,
    pub target: String,
    pub transcript: bool,
}

const RECORDING_TYPES: [&str; 4] = ["vtt", "srt", "txt", "json"];
/// Only caption files are recognised by name; a .txt or .json could be anything.
const CAPTION_TYPES: [&str; 2] = ["vtt", "srt"];
const MAX_CHOICES: usize = 12;

fn has_type(path: &Path, types: &[&str]) -> bool {
    path.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).is_some_and(|e| types.contains(&e.as_str()))
}

/// Caption files under these folders, newest first, and whether the
/// walk saw everything.
fn captions_in(starts: &[(PathBuf, PathBuf)]) -> (Vec<(PathBuf, PathBuf)>, bool) {
    let mut found = Vec::new();
    let mut visited = 0usize;
    let mut stack: Vec<(PathBuf, PathBuf, usize)> = starts.iter().rev().map(|(dir, root)| (dir.clone(), root.clone(), 0)).collect();
    while let Some((dir, root, depth)) = stack.pop() {
        let Ok(read) = fs::read_dir(&dir) else { continue };
        for entry in read.flatten() {
            visited += 1;
            if visited > MAX_VISIT { return (newest_first(found), false); }
            let name = entry.file_name().to_string_lossy().into_owned();
            if sensitive_component(&name) { continue; }
            let path = entry.path();
            let Ok(meta) = fs::symlink_metadata(&path) else { continue };
            if meta.file_type().is_symlink() { continue; }
            if meta.is_dir() {
                if depth < MAX_DEPTH && !name.starts_with('.') && !SKIP_DIRS.contains(&name.as_str()) {
                    stack.push((path, root.clone(), depth + 1));
                }
            } else if has_type(&path, &CAPTION_TYPES) && !found.iter().any(|(_, p, _)| p == &path) {
                found.push((meta.modified().ok(), path, root.clone()));
            }
        }
    }
    (newest_first(found), true)
}

fn newest_first(mut found: Vec<(Option<std::time::SystemTime>, PathBuf, PathBuf)>) -> Vec<(PathBuf, PathBuf)> {
    found.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.cmp(&b.1)));
    found.into_iter().map(|(_, path, root)| (path, root)).collect()
}

fn name_words(text: &str) -> Vec<String> {
    text.to_lowercase().split(|c: char| !c.is_alphanumeric()).filter(|w| !w.is_empty()).map(str::to_owned).collect()
}

pub fn read_recording(roots: &[PathBuf], requested: &str) -> Result<RecordingOutput, String> {
    screen_read_path(requested)?;
    let whole = matches!(requested.trim(), "" | "." | "/");
    let mut named = Vec::new();
    let (starts, shown) = match resolve(roots, requested) {
        Ok(_) if whole => (roots.iter().map(|r| (r.clone(), r.clone())).collect(), "the shared folders".to_string()),
        Ok((path, root)) if path.is_dir() => { let shown = display(&root, &path); (vec![(path, root)], shown) }
        Ok((path, root)) => return open_recording(&path, &root),
        // "the sales call" is how people name a file. Only a plain name
        // is looked up, and only among files found inside the shares.
        Err(reason) => {
            named = name_words(requested.trim());
            if roots.is_empty() || named.is_empty() || reason.starts_with("Aegis") || requested.contains(['/', '\\']) { return Err(reason); }
            (roots.iter().map(|r| (r.clone(), r.clone())).collect(), "the shared folders".to_string())
        }
    };
    let (mut found, complete) = captions_in(&starts);
    if !named.is_empty() {
        found.retain(|(path, _)| {
            let words = name_words(&path.file_name().unwrap_or_default().to_string_lossy());
            named.iter().all(|w| words.contains(w))
        });
    }
    let partly = if complete { "" } else { " Only part of the folder was looked through." };
    if found.is_empty() {
        return Err(format!("No {} in {shown}.{partly} A .txt or .json transcript has to be named by its path.",
            if named.is_empty() { "recording transcript (.vtt or .srt)" } else { "transcript by that name" }));
    }
    if found.len() == 1 && complete { return open_recording(&found[0].0, &found[0].1); }
    let mut text = format!("Recordings in {shown}, newest first. Call watch_recording again with one of these paths, or ask the owner which one.\n");
    for (path, root) in found.iter().take(MAX_CHOICES) { text.push_str(&display(root, path)); text.push('\n'); }
    if found.len() > MAX_CHOICES { text.push_str(&format!("…and {} more\n", found.len() - MAX_CHOICES)); }
    text.push_str(partly.trim_start());
    recording_output(text, format!("Found {} recording{} in {shown}", found.len(), if found.len() == 1 { "" } else { "s" }), shown, false)
}

fn open_recording(path: &Path, root: &Path) -> Result<RecordingOutput, String> {
    if !has_type(path, &RECORDING_TYPES) {
        return Err("watch_recording reads transcripts (.vtt, .srt, .txt, .json). Athena cannot listen to audio or video files yet.".into());
    }
    let size = fs::metadata(path).map_err(|_| "Athena could not read that file.".to_string())?.len();
    if size > MAX_READ_FILE { return Err(format!("That transcript is {size} bytes; Athena reads transcripts up to 1 MB.")); }
    let text = read_text(path, MAX_READ_FILE).ok_or("That file is not a readable text file.")?;
    let shown = display(root, path);
    recording_output(text, format!("Opened {shown}"), shown, true)
}

fn recording_output(text: String, summary: String, target: String, transcript: bool) -> Result<RecordingOutput, String> {
    let out = withhold_secret_output(ToolOutput { text, summary, target })?;
    Ok(RecordingOutput { text: out.text, summary: out.summary, target: out.target, transcript })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tree() -> (tempdir::Dir, Vec<PathBuf>) {
        let dir = tempdir::Dir::new();
        let root = dir.path().join("Projects");
        fs::create_dir_all(root.join("notes")).unwrap();
        fs::create_dir_all(root.join(".ssh")).unwrap();
        fs::write(root.join("notes/plan.md"), "Launch on Friday\nOwl review Monday\n").unwrap();
        fs::write(root.join(".env"), "API_KEY=abc").unwrap();
        fs::write(root.join(".ssh/id_rsa"), "secret").unwrap();
        fs::write(root.join("server.pem"), "secret").unwrap();
        fs::write(root.join("blob.bin"), [0u8, 1, 2]).unwrap();
        fs::write(dir.path().join("outside.txt"), "nope").unwrap();
        let roots = vec![fs::canonicalize(&root).unwrap()];
        (dir, roots)
    }

    // Minimal self-cleaning temp dir (std only).
    mod tempdir {
        pub struct Dir(std::path::PathBuf);
        impl Dir {
            pub fn new() -> Self {
                let p = std::env::temp_dir().join(format!("athena-agent-{}", uuid::Uuid::new_v4()));
                std::fs::create_dir_all(&p).unwrap();
                Dir(p)
            }
            pub fn path(&self) -> &std::path::Path { &self.0 }
        }
        impl Drop for Dir { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }
    }

    #[test]
    fn reads_inside_the_shared_folder_with_line_numbers() {
        let (_d, roots) = tree();
        for path in ["notes/plan.md", "Projects/notes/plan.md"] {
            let out = read_file(&roots, path).unwrap();
            assert!(out.text.contains("L1 | Launch on Friday"), "{path}");
            assert_eq!(out.target, "Projects/notes/plan.md");
        }
    }

    #[test]
    fn texts_from_old_windows_programs_keep_their_letters() {
        let (_d, roots) = tree();
        let wide: Vec<u8> = [0xfeffu16].into_iter().chain("Café 5 €".encode_utf16()).flat_map(u16::to_le_bytes).collect();
        fs::write(roots[0].join("unicode.txt"), wide).unwrap();
        fs::write(roots[0].join("ansi.csv"), b"Name;Preis\n\xc4pfel;5 \x80\n").unwrap();
        fs::write(roots[0].join("mark.txt"), "\u{feff}Grüße").unwrap();
        assert!(read_file(&roots, "unicode.txt").unwrap().text.contains("L1 | Café 5 €"));
        assert!(read_file(&roots, "ansi.csv").unwrap().text.contains("L2 | Äpfel;5 €"));
        assert!(read_file(&roots, "mark.txt").unwrap().text.contains("L1 | Grüße"));
        assert!(search_files(&roots, "äpfel", ".").unwrap().text.contains("ansi.csv"));
        assert_eq!(decode_text("Grü".as_bytes().split_last().unwrap().1).unwrap(), "Gr");
    }

    #[test]
    fn a_recording_opens_by_path_by_name_or_alone_in_its_folder() {
        let (_d, roots) = tree();
        assert!(read_recording(&roots, ".").unwrap_err().starts_with("No recording transcript"));
        assert!(read_recording(&roots, "blob.bin").unwrap_err().contains("cannot listen"));
        fs::create_dir_all(roots[0].join("calls")).unwrap();
        let cue = "WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nHello\n";
        fs::write(roots[0].join("calls/sales-call.vtt"), cue).unwrap();
        for path in [".", "calls", "calls/sales-call.vtt", "sales call", "Sales-Call.vtt"] {
            let out = read_recording(&roots, path).unwrap();
            assert!(out.transcript && out.text == cue, "{path}");
            assert_eq!(out.target, "Projects/calls/sales-call.vtt", "{path}");
        }
        fs::write(roots[0].join("calls/standup.srt"), "1\n00:00:01,000 --> 00:00:02,000\nHi\n").unwrap();
        let several = read_recording(&roots, ".").unwrap();
        assert!(!several.transcript && several.text.contains("Projects/calls/standup.srt") && several.text.contains("sales-call.vtt"));
        assert!(!several.text.contains("Hello"));
        assert!(read_recording(&roots, "standup").unwrap().transcript);
        assert!(read_recording(&roots, "board meeting").unwrap_err().starts_with("No transcript by that name"));
    }

    #[test]
    fn a_recording_stays_inside_the_shares_and_its_secrets_stay_put() {
        let (d, roots) = tree();
        fs::write(d.path().join("outside.vtt"), "WEBVTT\n").unwrap();
        fs::write(roots[0].join(".ssh/call.vtt"), "WEBVTT\n").unwrap();
        for path in ["../outside.vtt", "outside", "call", ".ssh/call.vtt", d.path().join("outside.vtt").to_str().unwrap()] {
            assert!(read_recording(&roots, path).is_err(), "{path}");
        }
        assert!(read_recording(&[], ".").unwrap_err().contains("No folder is shared"));
        #[cfg(unix)] {
            std::os::unix::fs::symlink(d.path().join("outside.vtt"), roots[0].join("link.vtt")).unwrap();
            assert!(read_recording(&roots, ".").is_err());
            assert!(read_recording(&roots, "link").is_err());
        }
        fs::write(roots[0].join("keys.vtt"), format!("WEBVTT\n\n00:01.000 --> 00:02.000\nit is sk-{}\n", "proj-9f8e7d6c5b4a392817a6b5c4d3e2f1")).unwrap();
        assert!(read_recording(&roots, "keys.vtt").unwrap_err().starts_with("Aegis withheld"));
        fs::write(roots[0].join("long.vtt"), vec![b'a'; MAX_READ_FILE as usize + 1]).unwrap();
        assert!(read_recording(&roots, "long.vtt").unwrap_err().contains("1 MB"));
    }

    #[test]
    fn nothing_outside_the_shared_folder_is_reachable() {
        let (d, roots) = tree();
        assert!(read_file(&roots, "../outside.txt").is_err());
        assert!(read_file(&roots, d.path().join("outside.txt").to_str().unwrap()).is_err());
        assert!(read_file(&[], "notes/plan.md").unwrap_err().contains("No folder is shared"));
        #[cfg(unix)] {
            std::os::unix::fs::symlink(d.path().join("outside.txt"), roots[0].join("link.txt")).unwrap();
            assert!(read_file(&roots, "link.txt").unwrap_err().contains("outside"));
        }
    }

    #[test]
    fn aegis_denies_credential_paths_and_hides_them_in_listings() {
        let (_d, roots) = tree();
        for path in [".env", ".ssh/id_rsa", "server.pem", "notes/../.env"] {
            assert!(read_file(&roots, path).unwrap_err().starts_with("Aegis denied"), "{path}");
        }
        let listing = list_folder(&roots, ".").unwrap().text;
        assert!(listing.contains("[folder] notes/"));
        assert!(!listing.contains(".env") && !listing.contains(".ssh") && !listing.contains("server.pem"));
        assert!(listing.contains("Aegis hid 3"));
        assert!(read_file(&roots, "notes/\u{202e}plan.md").unwrap_err().contains("control"));
    }

    #[test]
    fn search_finds_lines_and_skips_secrets_and_binaries() {
        let (_d, roots) = tree();
        let out = search_files(&roots, "friday", ".").unwrap();
        assert!(out.text.contains("Projects/notes/plan.md:L1 | Launch on Friday"));
        assert!(search_files(&roots, "API_KEY", ".").unwrap().text.contains(": 0 matches"));
        assert!(search_files(&roots, "secret", ".").unwrap().text.contains(": 0 matches"));
        assert!(search_files(&roots, "  ", ".").is_err());
    }

    #[test]
    fn file_tools_withhold_credential_shaped_content() {
        let (_d, roots) = tree();
        let secret = "password = Sup3rS3cretValue99";
        fs::write(roots[0].join("notes/keys.md"), format!("Deploy key\n{secret}\n")).unwrap();
        fs::write(roots[0].join("notes/placeholder.md"), "password = replace-me-before-deploy\n").unwrap();
        fs::write(roots[0].join("notes/sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1.txt"), "token file\n").unwrap();

        let clean = read_file(&roots, "notes/plan.md").unwrap();
        assert!(clean.text.contains("L1 | Launch on Friday"));

        let placeholder = read_file(&roots, "notes/placeholder.md").unwrap();
        assert!(placeholder.text.contains("replace-me-before-deploy"));

        let leaked = read_file(&roots, "notes/keys.md").unwrap_err();
        assert!(leaked.contains("credential-shaped"), "{leaked}");
        assert!(!leaked.contains("Sup3rS3cretValue99"), "{leaked}");

        let listing = list_folder(&roots, "notes").unwrap_err();
        assert!(listing.contains("credential-shaped"), "{listing}");
        assert!(!listing.contains("sk-proj-"), "{listing}");

        let hit = search_files(&roots, "password", "notes/keys.md").unwrap_err();
        assert!(hit.contains("credential-shaped"), "{hit}");
        assert!(!hit.contains("Sup3rS3cretValue99"), "{hit}");

        let query = search_files(&roots, secret, ".").unwrap_err();
        // The query pre-screen has its own message, distinct from
        // the generic output withhold the hit case above returns.
        assert!(query.contains("Aegis withheld this search: the query carries a credential-shaped value."), "{query}");
        assert!(!query.contains("Sup3rS3cretValue99"), "{query}");

        let friday = search_files(&roots, "friday", ".").unwrap();
        assert!(friday.text.contains("Launch on Friday"));
    }

    #[test]
    fn file_tools_refuse_credential_shaped_paths_before_resolve() {
        let (_d, roots) = tree();
        let secret = "sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1";
        // `..` collapses the secret segment, so resolve would open a
        // clean file and the output withhold would never see the
        // original path. The raw-path screen has to fire first.
        let sneaky_file = format!("{secret}/../notes/plan.md");
        let sneaky_dir = format!("{secret}/../notes");

        let read = read_file(&roots, &sneaky_file).unwrap_err();
        assert!(read.contains("Aegis withheld this read: the path carries a credential-shaped value."), "{read}");
        assert!(!read.contains(secret), "{read}");

        let listed = list_folder(&roots, &sneaky_dir).unwrap_err();
        assert!(listed.contains("Aegis withheld this read: the path carries a credential-shaped value."), "{listed}");
        assert!(!listed.contains(secret), "{listed}");

        let searched = search_files(&roots, "friday", &sneaky_dir).unwrap_err();
        assert!(searched.contains("Aegis withheld this read: the path carries a credential-shaped value."), "{searched}");
        assert!(!searched.contains(secret), "{searched}");

        // Direct filename: refuse at the path door, not after the
        // file is opened and the listing withhold fires.
        let named = read_file(&roots, "notes/sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1.txt").unwrap_err();
        assert!(named.contains("Aegis withheld this read: the path carries a credential-shaped value."), "{named}");

        let clean = read_file(&roots, "notes/plan.md").unwrap();
        assert!(clean.text.contains("L1 | Launch on Friday"));
        assert!(screen_read_path("notes/plan.md").is_ok());
        // Placeholder and format-discussion paths stay readable:
        // the screen keeps scan_output's exemptions.
        assert!(screen_read_path("password = replace-me-before-deploy").is_ok());
        let missing = read_file(&roots, "notes/placeholder.md").unwrap_err();
        assert!(missing.contains("does not exist"), "{missing}");
    }

    #[test]
    fn binary_and_folder_reads_refuse_plainly() {
        let (_d, roots) = tree();
        assert!(read_file(&roots, "blob.bin").unwrap_err().contains("not a readable text file"));
        assert!(read_file(&roots, "notes").unwrap_err().contains("folder"));
        assert!(list_folder(&roots, "notes/plan.md").unwrap_err().contains("file"));
    }

    #[test]
    fn sensitive_names_match_the_js_gate_families() {
        for name in [".env", ".env.local", ".env-prod", "id_ed25519.pub", "credentials", ".git-credentials", "vault.kdbx", "a.pfx", "wallet.dat", "secring.gpg"] {
            assert!(sensitive_component(name), "{name}");
        }
        for name in ["environment.md", "notes", "envelope.txt", "plan.md", "keynote.txt"] {
            assert!(!sensitive_component(name), "{name}");
        }
    }

    #[test]
    fn documents_leave_only_from_a_shared_folder() {
        let (d, roots) = tree();
        fs::write(d.path().join("Projects/notes/lease.PDF"), b"%PDF-1.7 pets").unwrap();
        fs::write(d.path().join("outside.pdf"), b"%PDF-1.7").unwrap();
        fs::write(d.path().join("Projects/.ssh/keys.pdf"), b"%PDF-1.7").unwrap();
        let file = read_document(&roots, "notes/lease.PDF").unwrap();
        assert_eq!((file.data.as_str(), file.target.as_str()), ("JVBERi0xLjcgcGV0cw==", "Projects/notes/lease.PDF"));
        assert!(read_document(&roots, "../outside.pdf").is_err());
        assert!(read_document(&[], "notes/lease.PDF").unwrap_err().contains("No folder is shared"));
        assert!(read_document(&roots, ".ssh/keys.pdf").unwrap_err().starts_with("Aegis denied"));
        assert!(read_document(&roots, "notes/sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1/../lease.PDF").unwrap_err().contains("credential-shaped"));
        assert!(read_document(&roots, "notes/plan.md").unwrap_err().contains("not a PDF or Word"));
        assert!(read_document(&roots, "notes").unwrap_err().contains("folder"));
        let big = fs::File::create(d.path().join("Projects/big.pdf")).unwrap();
        big.set_len(MAX_DOCUMENT + 1).unwrap();
        assert!(read_document(&roots, "big.pdf").unwrap_err().contains("over 25 MB"));
        // A search says what it did not look inside.
        assert!(search_files(&roots, "pets", ".").unwrap().text.contains("[2 PDF or Word files not searched"));
    }

    #[test]
    fn schemas_are_capability_scoped_and_never_carry_a_shell() {
        let names = |set: ToolSet| -> Vec<String> { tool_schemas(set).as_array().unwrap().iter()
            .map(|t| t["function"]["name"].as_str().unwrap().to_owned()).collect() };
        assert!(names(ToolSet::default()).is_empty());
        assert_eq!(names(ToolSet { read: true, ..Default::default() }), ["list_folder", "read_file", "search_files", "watch_recording", "find_files"]);
        assert_eq!(names(ToolSet { tidy: true, ..Default::default() }), ["tidy_folder"]);
        assert_eq!(names(ToolSet { open: true, ..Default::default() }), ["open_on_pc"]);
        assert_eq!(names(ToolSet { wiki: Some("November 2023"), ..Default::default() }), ["wikipedia"]);
        assert_eq!(names(ToolSet { write: true, ..Default::default() }), ["write_file"]);
        // Weather needs no shared folder: that gate was the whole bug.
        assert_eq!(names(ToolSet { web: true, ..Default::default() }), ["get_weather", "web_fetch", "show_on_globe"]);
        let views = |set: ToolSet| tool_schemas(set).as_array().unwrap().iter()
            .find(|t| t["function"]["name"] == "show_view").map(|t| t["function"]["parameters"]["properties"]["view"]["enum"].clone());
        assert_eq!(names(ToolSet { view: true, ..Default::default() }), ["show_view"]);
        assert_eq!(views(ToolSet { view: true, web: true, ..Default::default() }), Some(json!(VIEW_NAMES)));
        assert_eq!(views(ToolSet { view: true, ..Default::default() }), Some(json!(["night_sky", "solar_system", "real_place", "human_body", "living_water", "physics", "in_your_room", "molecule", "graph", "chess", "music"])),
            "with web access off, a view that searches is not offered");
        let all = ToolSet { read: true, write: true, web: true, view: true, tidy: true, open: true, wiki: Some("November 2023"), talk: false };
        assert_eq!(all.count(), 13);
        assert!(names(all).iter().all(|n| TOOL_NAMES.contains(&n.as_str())));
        assert!(!names(all).iter().any(|n| n.contains("shell")));
        assert!(all.contains("get_weather") && !ToolSet { read: true, ..Default::default() }.contains("get_weather"));
    }
}
