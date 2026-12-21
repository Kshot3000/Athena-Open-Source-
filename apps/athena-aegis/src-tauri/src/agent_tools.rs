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
}

impl ToolSet {
    pub fn is_empty(self) -> bool { !self.read && !self.write && !self.web }
    pub fn names(self) -> Vec<&'static str> {
        let mut names = Vec::new();
        if self.read { names.extend(["list_folder", "read_file", "search_files"]); }
        if self.write { names.push("write_file"); }
        if self.web { names.extend(["web_fetch", "get_weather"]); }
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
            "description":"Read a text file inside a folder the owner has shared with you.",
            "parameters":{"type":"object","properties":{
                "path":{"type":"string","description":"File path inside a shared folder"}},"required":["path"]}}}));
        tools.push(json!({"type":"function","function":{
            "name":"search_files",
            "description":"Find lines containing some text in the text files of a shared folder.",
            "parameters":{"type":"object","properties":{
                "query":{"type":"string","description":"Text to find (case-insensitive)"},
                "path":{"type":"string","description":"Folder to search inside a shared folder; \".\" for all of it"}},
                "required":["query"]}}}));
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
    }
    Value::Array(tools)
}

/// Every model tool name Athena has ever offered (transcript check).
/// What one turn may actually call is its ToolSet, checked separately.
pub const TOOL_NAMES: [&str; 6] = ["list_folder", "read_file", "search_files", "write_file", "web_fetch", "get_weather"];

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
    if raw.iter().take(8192).any(|&b| b == 0) { return None; }
    Some(String::from_utf8_lossy(&raw).into_owned())
}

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
    let (mut visited, mut hits) = (0usize, Vec::new());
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
    let (body, _) = cut(&text, MAX_RETURN);
    withhold_secret_output(ToolOutput { text: body.to_owned(), summary: format!("Searched {shown} for \"{}\" ({} matches)", query.trim(), hits.len()), target: shown })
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
    fn schemas_are_capability_scoped_and_never_carry_a_shell() {
        let names = |set: ToolSet| -> Vec<String> { tool_schemas(set).as_array().unwrap().iter()
            .map(|t| t["function"]["name"].as_str().unwrap().to_owned()).collect() };
        assert!(names(ToolSet::default()).is_empty());
        assert_eq!(names(ToolSet { read: true, ..Default::default() }), ["list_folder", "read_file", "search_files"]);
        assert_eq!(names(ToolSet { write: true, ..Default::default() }), ["write_file"]);
        // Weather needs no shared folder: that gate was the whole bug.
        assert_eq!(names(ToolSet { web: true, ..Default::default() }), ["get_weather", "web_fetch"]);
        let all = ToolSet { read: true, write: true, web: true };
        assert_eq!(all.count(), 6);
        assert!(names(all).iter().all(|n| TOOL_NAMES.contains(&n.as_str())));
        assert!(!names(all).iter().any(|n| n.contains("shell")));
        assert!(all.contains("get_weather") && !ToolSet { read: true, ..Default::default() }.contains("get_weather"));
    }
}
