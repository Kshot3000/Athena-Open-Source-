//! MAKE-1: files Athena made (slides, documents, pictures, notes) leave the
//! app here, and only through the system's own save window. The renderer
//! supplies a name and bytes, never a path. On Android the file goes to the
//! public Downloads folder through MediaStore, which needs no permission.

use base64::Engine as _;

const MAX_BYTES: usize = 80 * 1024 * 1024;
/// Extension, what the save window calls it, MIME type.
const KINDS: &[(&str, &str, &str)] = &[
    ("pptx", "PowerPoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"),
    ("docx", "Word document", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ("xlsx", "Excel workbook", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    ("pdf", "PDF", "application/pdf"),
    ("png", "Picture", "image/png"),
    ("jpg", "Photo", "image/jpeg"),
    ("ged", "Family tree (GEDCOM)", "text/vnd.familysearch.gedcom"),
    ("webm", "Video", "video/webm"),
    ("mp4", "Video", "video/mp4"),
    ("mp3", "Sound", "audio/mpeg"),
    ("blend", "Blender scene", "application/x-blender"),
    ("glb", "3D model", "model/gltf-binary"),
    ("wav", "Sound", "audio/wav"),
    ("md", "Markdown", "text/markdown"),
    ("txt", "Text", "text/plain"),
    ("html", "Web page", "text/html"),
    ("py", "Python script", "text/x-python"),
    ("js", "JavaScript", "text/javascript"),
    ("csv", "Spreadsheet (CSV)", "text/csv"),
    ("json", "JSON", "application/json"),
    ("athena-backup", "Athena backup", "application/octet-stream"),
];

pub(crate) type Kind = (&'static str, &'static str, &'static str);

/// A bare file name with a known type, safe on Windows and Android.
pub(crate) fn checked_name(name: &str) -> Result<(String, Kind), String> {
    let bad = || "Aegis refused: that file name cannot be used.".to_string();
    if name.chars().count() > 120 || name.starts_with('.') || name.trim() != name
        || name.chars().any(|c| c.is_control() || "<>:\"/\\|?*".contains(c)) {
        return Err(bad());
    }
    let (stem, ext) = name.rsplit_once('.').ok_or_else(bad)?;
    let kind = KINDS.iter().find(|(known, ..)| *known == ext).ok_or_else(bad)?;
    let device = stem.split('.').next().unwrap_or("").trim_end().to_ascii_uppercase();
    let numbered = |prefix: &str| device.strip_prefix(prefix).is_some_and(|n| n.len() == 1 && n.chars().all(|c| c.is_ascii_digit()));
    if stem.is_empty() || stem.ends_with(['.', ' ']) || ["CON", "PRN", "AUX", "NUL"].contains(&device.as_str()) || numbered("COM") || numbered("LPT") {
        return Err(bad());
    }
    Ok((name.to_string(), *kind))
}

pub fn decoded(data: &str) -> Result<Vec<u8>, String> {
    if data.len() / 4 * 3 > MAX_BYTES + 3 { return Err("That file is over 80 MB.".into()); }
    let bytes = base64::engine::general_purpose::STANDARD.decode(data).map_err(|_| "The file could not be read back.".to_string())?;
    if bytes.is_empty() { return Err("The file is empty.".into()); }
    Ok(bytes)
}

/// Returns the name it was saved under, or None when the owner closed the window.
#[tauri::command]
pub async fn save_made_file(app: tauri::AppHandle, name: String, data: String) -> Result<Option<String>, String> {
    save(app, name, decoded(&data)?, "Save what Athena made").await
}

pub async fn save(app: tauri::AppHandle, name: String, bytes: Vec<u8>, title: &'static str) -> Result<Option<String>, String> {
    let (name, kind) = checked_name(&name)?;
    #[cfg(target_os = "android")]
    {
        let _ = (app, title);
        tauri::async_runtime::spawn_blocking(move || crate::android_hexagon::save_download(&name, kind.2, &bytes)
            .map(|()| Some(format!("{name} to Downloads"))).ok_or_else(|| "This phone did not accept the file.".to_string()))
            .await.map_err(|_| "Saving was interrupted".to_string())?
    }
    #[cfg(target_os = "ios")]
    {
        let _ = (app, name, title, kind);
        Err("Saving files is not available on this device yet.".to_string())
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let _turn = crate::file_window::turn()?;
            let Some(picked) = crate::file_window::ask(&app, title).set_file_name(&name).add_filter(kind.1, &[kind.0]).blocking_save_file() else { return Ok(None) };
            let mut path = picked.into_path().map_err(|_| "That location is not a local folder".to_string())?;
            // The window can hand back a name without its ending. Adding one
            // would name a file it never asked about, so never overwrite then.
            let added = !path.extension().is_some_and(|ext| ext.eq_ignore_ascii_case(kind.0));
            if added {
                let mut full = path.into_os_string(); full.push("."); full.push(kind.0); path = full.into();
                if path.exists() { return Err("A file with that name is already there. Choose another name.".into()); }
            }
            if crate::agent_tools::path_is_sensitive(&path) { return Err("Aegis refused: that folder is a credential store.".into()); }
            std::fs::write(&path, &bytes).map_err(|_| "The file could not be written there. It may be open in another app.".to_string())?;
            Ok(path.file_name().map(|n| n.to_string_lossy().into_owned()))
        }).await.map_err(|_| "Saving was interrupted".to_string())?
    }
}

/// PHOTO-MANY-1: many made files into one folder. The owner picks it once in
/// the system's window; the page learns its name, never its path, and can only
/// add new files to it. On Android each goes to Downloads, like a single one.
#[cfg(not(any(target_os = "android", target_os = "ios")))]
static FOLDER: std::sync::Mutex<Option<std::path::PathBuf>> = std::sync::Mutex::new(None);

/// Returns what the folder is called, or None when the owner closed the window.
#[tauri::command]
pub async fn made_folder(app: tauri::AppHandle) -> Result<Option<String>, String> {
    #[cfg(target_os = "android")]
    {
        let _ = app;
        Ok(Some("Downloads".into()))
    }
    #[cfg(target_os = "ios")]
    {
        let _ = app;
        Err("Saving files is not available on this device yet.".to_string())
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let _turn = crate::file_window::turn()?;
            let Some(picked) = crate::file_window::ask(&app, "Choose a folder for the new pictures").blocking_pick_folder() else { return Ok(None) };
            let path = picked.into_path().map_err(|_| "That location is not a local folder".to_string())?;
            let path = std::fs::canonicalize(&path).map_err(|_| "That folder could not be opened".to_string())?;
            if crate::agent_tools::path_is_sensitive(&path) { return Err("Aegis refused: that folder is a credential store.".into()); }
            // A whole drive, such as a USB stick, has no name of its own.
            let name = path.file_name().map_or_else(|| path.to_string_lossy().trim_start_matches(r"\\?\").to_string(), |name| name.to_string_lossy().into_owned());
            *FOLDER.lock().map_err(|_| "Folder lock unavailable")? = Some(path);
            Ok(Some(name))
        }).await.map_err(|_| "Saving was interrupted".to_string())?
    }
}

/// Adds one file to that folder and returns the name it got.
#[tauri::command]
pub async fn made_folder_add(name: String, data: String) -> Result<String, String> {
    let (name, kind) = checked_name(&name)?;
    let bytes = decoded(&data)?;
    #[cfg(target_os = "android")]
    {
        tauri::async_runtime::spawn_blocking(move || crate::android_hexagon::save_download(&name, kind.2, &bytes)
            .map(|()| name).ok_or_else(|| "This phone did not accept the file.".to_string()))
            .await.map_err(|_| "Saving was interrupted".to_string())?
    }
    #[cfg(target_os = "ios")]
    {
        let _ = (name, kind, bytes);
        Err("Saving files is not available on this device yet.".to_string())
    }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let _ = kind;
        let folder = FOLDER.lock().map_err(|_| "Folder lock unavailable")?.clone().ok_or("Choose a folder first.")?;
        tauri::async_runtime::spawn_blocking(move || add_new(&folder, &name, &bytes)).await.map_err(|_| "Saving was interrupted".to_string())?
    }
}

/// Writes a file that was not there before: "Beach.jpg", or else "Beach (2).jpg".
#[cfg(not(any(target_os = "android", target_os = "ios")))]
fn add_new(folder: &std::path::Path, name: &str, bytes: &[u8]) -> Result<String, String> {
    use std::io::Write as _;
    let failed = || "The file could not be written there.".to_string();
    let (stem, ext) = name.rsplit_once('.').ok_or_else(failed)?;
    for number in 1..1000 {
        let mine = if number == 1 { name.to_string() } else { format!("{stem} ({number}).{ext}") };
        let path = folder.join(&mine);
        match std::fs::OpenOptions::new().write(true).create_new(true).open(&path) {
            Ok(mut file) => {
                if file.write_all(bytes).and_then(|()| file.flush()).is_ok() { return Ok(mine); }
                // Half a picture is worse than none, for example on a full disk.
                drop(file);
                let _ = std::fs::remove_file(&path);
                return Err(failed());
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {}
            Err(_) => return Err(failed()),
        }
    }
    Err(failed())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn many_files_never_replace_one_that_is_there() {
        let folder = std::env::temp_dir().join(format!("athena-many-{}", std::process::id()));
        std::fs::create_dir_all(&folder).unwrap();
        std::fs::write(folder.join("Beach edited.jpg"), b"mine").unwrap();
        assert_eq!(add_new(&folder, "Beach edited.jpg", b"new").unwrap(), "Beach edited (2).jpg");
        assert_eq!(add_new(&folder, "Beach edited.jpg", b"newer").unwrap(), "Beach edited (3).jpg");
        assert_eq!(add_new(&folder, "Lake.png", b"lake").unwrap(), "Lake.png");
        assert_eq!(std::fs::read(folder.join("Beach edited.jpg")).unwrap(), b"mine");
        assert_eq!(std::fs::read(folder.join("Beach edited (3).jpg")).unwrap(), b"newer");
        std::fs::remove_dir_all(&folder).unwrap();
        assert!(add_new(&folder, "Lake.png", b"lake").is_err(), "a folder that is gone is said");
    }
    #[test]
    fn names_are_plain_and_of_a_known_type() {
        for name in ["The Birth of Black Holes.pptx", "Déjà vu.docx", "a.b.xlsx", "Lease (new).pdf", "Athena.png", "Beach edited.jpg", "Waves on a lighthouse.webm", "Shopping ideas.wav", "Athena 2026-12-22.athena-backup"] { assert!(checked_name(name).is_ok(), "{name}"); }
        for name in ["", ".pptx", "a.exe", "a.PPTX", "../a.docx", "C:\\a.docx", "a/b.md", "con.txt", "COM1.x.txt", "nul .md", "a..png", "a .png", " a.png", "a\u{0}.png", "a.docx.lnk"] { assert!(checked_name(name).is_err(), "{name:?}"); }
        assert!(checked_name(&format!("{}.md", "a".repeat(130))).is_err());
    }
    #[test]
    fn bytes_come_back_whole_or_not_at_all() {
        assert_eq!(decoded("UEsDBA==").unwrap(), b"PK\x03\x04");
        assert!(decoded("").is_err()); assert!(decoded("not base64!").is_err());
    }
}
