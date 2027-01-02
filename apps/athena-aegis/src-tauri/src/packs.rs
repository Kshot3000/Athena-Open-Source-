//! PACKS-1: Athena's large files, downloaded once and kept.
//!
//! The installer carries the app and the llama.cpp runtime. Her brain,
//! voice and hearing are gigabytes, so they are separate packs in the
//! app's local data folder: an app update never downloads them again.
//!
//! What may be downloaded is compiled in (../packs.json): the address,
//! the size and the SHA-256 of every file. On a PC the owner can add other
//! brains from Hugging Face (hub.rs), which keeps the same three for each
//! file. The renderer names a pack by id and can supply nothing else. A file is written beside its final
//! name as `<name>.part`, resumes after a pause, a dropped connection or
//! a restart, and only gets its real name once its size and hash match.
use serde::{Deserialize, Serialize};
use std::{
    fs::{File, OpenOptions},
    io::{Read, Write},
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
    time::{Duration, Instant},
};
use tauri::{ipc::Channel, AppHandle, Manager, State};
use tokio_util::sync::CancellationToken;
use sha2::{Digest, Sha256};
use crate::phone_variant::PhoneVariant;

#[derive(Deserialize, Default)]
pub struct PackFile {
    pub name: String, pub url: String, pub bytes: u64, pub sha256: String,
    /// WIKI-FULL-1: only stretches of this file are fetched (wiki_cuts.rs).
    /// Its size at the source, that of its footer, and its articles.
    #[serde(default)]
    pub whole: u64,
    #[serde(default)]
    pub footer: u64,
    #[serde(default)]
    pub rows: u64,
}

#[derive(Deserialize)]
pub struct Pack {
    pub id: String,
    /// "model", "voice", "hearing", "meaning", "languages", "vision", "pictures",
    /// "videos" or "encyclopedia".
    pub kind: String,
    pub title: String,
    /// The PC model this pack is, or belongs to (a vision file fits one model).
    #[serde(default)]
    pub model: Option<String>,
    /// Part of what a new installation needs.
    pub starter: bool,
    /// PHONE-SMALL-1: the brain of the Lite phone app; a PC never offers it.
    #[serde(default)]
    pub phone_only: bool,
    /// WIKI-FULL-1: too large for a phone.
    #[serde(default)]
    pub pc_only: bool,
    /// Space it takes on top of its files once it is ready for use.
    #[serde(default)]
    pub room: u64,
    pub folder: String,
    pub license: String,
    pub files: Vec<PackFile>,
}

impl Pack {
    pub fn bytes(&self) -> u64 { self.files.iter().map(|f| f.bytes).sum() }
}

#[derive(Deserialize)]
struct Manifest { packs: Vec<Pack> }

pub fn packs() -> &'static [Pack] {
    static PACKS: OnceLock<Vec<Pack>> = OnceLock::new();
    PACKS.get_or_init(|| serde_json::from_str::<Manifest>(include_str!("../packs.json"))
        .expect("packs.json is checked by tests").packs)
}

pub(crate) fn find(id: &str) -> Result<&'static Pack, String> {
    packs().iter().find(|p| p.id == id).or_else(|| crate::hub::packs().into_iter().find(|p| p.id == id)).ok_or_else(|| "Athena has no download with that name.".into())
}

/// PHONE-SMALL-1: does this app use the pack? `phone` is the kind of phone
/// app this is, or None on a PC.
fn offered(pack: &Pack, phone: Option<PhoneVariant>) -> bool {
    match phone {
        None => !pack.phone_only,
        Some(_) if pack.pc_only => false,
        Some(app) => match pack.kind.as_str() {
            "model" => app.brains().iter().any(|brain| is_brain(pack, *brain)),
            "voice" | "hearing" | "meaning" | "languages" | "encyclopedia" => true,
            // The phone app cannot see photos or paint yet.
            _ => false,
        },
    }
}

fn is_brain(pack: &Pack, brain: PhoneVariant) -> bool { pack.files.iter().any(|f| f.sha256 == brain.pin().model_sha256) }

/// The packs this app uses. A phone app that cannot tell which one it is
/// offers no brain at all.
fn used() -> Vec<&'static Pack> {
    #[cfg(target_os = "android")]
    let app = match crate::android_bundle::variant() {
        Ok(app) => Some(app),
        Err(_) => return packs().iter().filter(|p| p.kind != "model" && offered(p, Some(PhoneVariant::Lite))).collect(),
    };
    #[cfg(not(target_os = "android"))]
    let app = None;
    let hers = packs().iter().filter(|p| offered(p, app));
    hers.chain(crate::hub::packs()).collect()
}

/// Part of what a new installation needs. On a phone that is the one brain it
/// starts with; the other is the owner's choice.
fn starter(pack: &Pack) -> bool {
    #[cfg(target_os = "android")]
    if pack.kind == "model" { return crate::android_bundle::brain().is_ok_and(|brain| is_brain(pack, brain)); }
    pack.starter
}

/// Where packs are kept. Roaming profiles must not carry gigabytes, so
/// this is the local data folder, not the settings folder. On a phone it is
/// the private folder that the parts of a full package are unpacked into.
#[cfg(target_os = "android")]
pub fn root(_: &AppHandle) -> Result<PathBuf, String> { crate::android_bundle::private_dir() }
#[cfg(not(target_os = "android"))]
pub fn root(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_local_data_dir().map_err(|_| "Athena's data folder is unavailable.".into())
}

fn finished(root: &Path, pack: &Pack, file: &PackFile) -> bool {
    std::fs::metadata(root.join(&pack.folder).join(&file.name)).is_ok_and(|m| m.is_file() && m.len() == file.bytes)
}

fn part_path(folder: &Path, file: &PackFile) -> PathBuf { folder.join(format!("{}.part", file.name)) }

fn bytes_done(root: &Path, pack: &Pack) -> u64 {
    let folder = root.join(&pack.folder);
    pack.files.iter().map(|f| if finished(root, pack, f) { f.bytes } else {
        std::fs::metadata(part_path(&folder, f)).map_or(0, |m| m.len().min(f.bytes))
    }).sum()
}

fn ready(root: &Path, pack: &Pack) -> bool { pack.files.iter().all(|f| finished(root, pack, f)) }

/// The folder of a finished pack, or None.
pub fn folder(app: &AppHandle, id: &str) -> Option<PathBuf> {
    let (root, pack) = (root(app).ok()?, find(id).ok()?);
    ready(&root, pack).then(|| root.join(&pack.folder))
}

/// The first file of a finished pack: the one to open. A model split over
/// several files is opened by its first one.
pub fn main_file(app: &AppHandle, id: &str) -> Option<PathBuf> {
    Some(folder(app, id)?.join(&find(id).ok()?.files.first()?.name))
}

/// PHONE-SMALL-1: the finished download of the model with this hash.
#[cfg_attr(not(target_os = "android"), allow(dead_code))]
pub fn model_with_hash(root: &Path, sha256: &str) -> Option<PathBuf> {
    let pack = packs().iter().find(|p| p.kind == "model" && p.files.len() == 1 && p.files[0].sha256 == sha256)?;
    ready(root, pack).then(|| root.join(&pack.folder).join(&pack.files[0].name))
}

/// The finished download of a PC model inside the models folder, or None.
pub fn model_in(models_dir: &Path, model: &str) -> Option<PathBuf> {
    let pack = packs().iter().find(|p| p.kind == "model" && p.model.as_deref() == Some(model))?;
    let done = |f: &PackFile| std::fs::metadata(models_dir.join(&f.name)).is_ok_and(|m| m.len() == f.bytes);
    pack.files.iter().all(done).then(|| models_dir.join(&pack.files[0].name))
}

/// The file to open of a brain the owner added (hub.rs), or None while it is not here.
pub fn brain_file(root: &Path, pack: &Pack) -> Option<PathBuf> {
    if ready(root, pack) { Some(root.join(&pack.folder).join(&pack.files.first()?.name)) } else { elsewhere(pack) }
}

fn large_pack(model: &str) -> Option<&'static Pack> {
    packs().iter().find(|p| p.kind == "model" && !p.starter && !p.phone_only && p.model.as_deref() == Some(model))
}

/// Folders where other local-AI apps on this PC keep a model file:
/// Hermes, LM Studio and the Hugging Face cache.
fn other_apps(home: &Path, local: &Path, file: &PackFile) -> Vec<PathBuf> {
    let parts: Vec<_> = file.url.split('/').collect();
    let [_, _, _, owner, repo, _, revision, ..] = parts[..] else { return Vec::new() };
    vec![
        local.join("hermes/models"),
        home.join(".lmstudio/models").join(owner).join(repo),
        home.join(".cache/huggingface/hub").join(format!("models--{owner}--{repo}")).join("snapshots").join(revision),
    ]
}

fn copy_in(home: &Path, local: &Path, pack: &Pack) -> Option<PathBuf> {
    let first = pack.files.first()?;
    other_apps(home, local, first).into_iter()
        .find(|dir| pack.files.iter().all(|f| std::fs::metadata(dir.join(&f.name)).is_ok_and(|m| m.is_file() && m.len() == f.bytes)))
        .map(|dir| dir.join(&first.name))
}

/// GLIMMER-APP-1: a large model, or its photo file, that another app
/// already downloaded, so the owner need not fetch it twice. Only the exact
/// name and size count, and the file is only ever read. The bundled brain is
/// never taken from there.
fn elsewhere(pack: &Pack) -> Option<PathBuf> {
    if cfg!(target_os = "android") || pack.starter || !["model", "vision"].contains(&pack.kind.as_str()) { return None; }
    let dir = |name: &str| std::env::var_os(name).map(PathBuf::from).filter(|p| p.is_absolute());
    let home = dir("USERPROFILE").or_else(|| dir("HOME"))?;
    let local = dir("LOCALAPPDATA").unwrap_or_else(|| home.join(".local/share"));
    copy_in(&home, &local, pack)
}

pub fn from_other_app(model: &str) -> Option<PathBuf> { elsewhere(large_pack(model)?) }

/// The finished vision file for this model with its pinned hash, or None.
#[cfg_attr(target_os = "android", allow(dead_code))]
pub fn vision_file(app: &AppHandle, model: &str) -> Option<(PathBuf, &'static str)> {
    let pack = packs().iter().chain(crate::hub::packs()).find(|p| p.kind == "vision" && p.model.as_deref() == Some(model))?;
    let path = if comes_with_app(app, pack) {
        app.path().resource_dir().ok()?.join(&pack.folder).join(&pack.files[0].name)
    } else { main_file(app, &pack.id).or_else(|| elsewhere(pack))? };
    Some((path, pack.files[0].sha256.as_str()))
}

#[derive(Deserialize)]
struct RuntimeFile { name: String, bytes: u64, sha256: String }
#[derive(Deserialize)]
struct RuntimeSource { files: Vec<RuntimeFile> }
#[derive(Deserialize)]
struct Runtime { sources: Vec<RuntimeSource> }

/// INSTALL-1: the small installer's llama.cpp build is pinned file by file
/// in runtime.json, libraries included. None when `exe` is another build,
/// whose own approved hash is then checked by the caller.
pub fn verify_runtime(exe: &Path) -> Option<Result<(), String>> {
    let runtime: Runtime = serde_json::from_str(include_str!("../runtime.json")).ok()?;
    let files: Vec<_> = runtime.sources.into_iter().flat_map(|s| s.files).collect();
    let server = files.iter().find(|f| f.name == "llama-server.exe")?;
    if std::fs::metadata(exe).ok()?.len() != server.bytes || super::verify_file(exe, &server.sha256).is_err() { return None; }
    let folder = exe.parent()?;
    Some(files.iter().try_for_each(|f| super::verify_file(&folder.join(&f.name), &f.sha256)
        .map_err(|_| "Part of Athena's engine is missing or damaged. Install Athena again; your chats and downloads stay.".to_string())))
}

#[derive(Serialize)]
pub struct PackView {
    pub id: &'static str,
    pub kind: &'static str,
    pub title: &'static str,
    pub model: Option<&'static str>,
    pub starter: bool,
    pub license: &'static str,
    /// "installed" (came with the app), "ready", "found" (another app on
    /// this PC has it), "partial" or "missing".
    pub state: &'static str,
    pub bytes_done: u64,
    pub bytes_total: u64,
    /// Space it takes on top of the download once it is ready for use.
    pub room: u64,
    /// This pack is downloading right now.
    pub active: bool,
}

fn view(app: &AppHandle, pack: &'static Pack, active: bool) -> Result<PackView, String> {
    let root = root(app)?;
    let total = pack.bytes();
    let done = bytes_done(&root, pack);
    let state = if comes_with_app(app, pack) { "installed" }
        else if ready(&root, pack) { "ready" }
        else if elsewhere(pack).is_some() { "found" }
        else if done > 0 { "partial" } else { "missing" };
    Ok(PackView {
        id: &pack.id, kind: &pack.kind, title: &pack.title, model: pack.model.as_deref(),
        starter: starter(pack), license: &pack.license, state,
        bytes_done: if state == "installed" || state == "found" { total } else { done }, bytes_total: total, room: pack.room, active,
    })
}

/// A full installer or an APK already carries this pack.
fn comes_with_app(app: &AppHandle, pack: &Pack) -> bool {
    #[cfg(target_os = "android")]
    {
        let _ = app;
        if pack.kind == "model" { return PhoneVariant::Standard.brains().iter().any(|b| is_brain(pack, *b) && crate::android_bundle::packed_with(*b)); }
        pack.files.iter().all(|f| crate::android_bundle::carries(&pack.kind, &f.name))
    }
    #[cfg(not(target_os = "android"))]
    {
        let Ok(resources) = app.path().resource_dir() else { return false };
        match pack.kind.as_str() {
            "model" => pack.starter && resources.join("models/athena.gguf").is_file(),
            // A full installer carries her photo file beside her brain.
            "voice" | "hearing" | "meaning" | "vision" => pack.files.iter().all(|f| resources.join(&pack.folder).join(&f.name).is_file()),
            _ => false,
        }
    }
}

#[derive(Clone, Serialize)]
pub struct PackProgress { pub id: &'static str, pub phase: &'static str, pub bytes_done: u64, pub bytes_total: u64 }

/// The one download that may run at a time, and the way to pause it.
#[derive(Default)]
pub struct Downloads(Mutex<Option<(String, CancellationToken)>>);

impl Downloads {
    pub fn active(&self) -> Option<String> { self.0.lock().ok()?.as_ref().map(|(id, _)| id.clone()) }
}

/// Frees the slot however the download ends, a dropped future included.
struct Slot<'a>(&'a Downloads);
impl Drop for Slot<'_> { fn drop(&mut self) {
    if let Ok(mut slot) = self.0.0.lock() { *slot = None; }
    #[cfg(target_os = "android")]
    crate::android_bundle::keep_awake(false);
} }

#[derive(Debug, PartialEq)]
pub(crate) enum Stop {
    Paused,
    /// The connection failed; what arrived is kept and can resume.
    Network(String),
    Failed(String),
}

fn allowed_host(host: &str) -> bool {
    // GitHub's release downloads: the painting program (pictures.rs).
    if ["github.com", "release-assets.githubusercontent.com"].contains(&host) { return true; }
    // Blender's own download server (blender.rs).
    if host == "download.blender.org" { return true; }
    ["huggingface.co", "hf.co"].iter().any(|h| host == *h || host.ends_with(&format!(".{h}")))
}

/// From this address a connection goes over IPv4 only.
pub(crate) const OLDER_LINE: std::net::IpAddr = std::net::IpAddr::V4(std::net::Ipv4Addr::UNSPECIFIED);

pub(crate) fn client() -> Result<reqwest::Client, String> { client_over(None) }

fn client_over(line: Option<std::net::IpAddr>) -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .local_address(line)
        .https_only(true)
        .user_agent("Athena-Aegis")
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() > 5 { return attempt.error("too many redirects"); }
            if attempt.url().host_str().is_some_and(allowed_host) { attempt.follow() }
            else { attempt.error("redirected to an address Athena does not use") }
        }))
        .connect_timeout(Duration::from_secs(20))
        .read_timeout(Duration::from_secs(60))
        .build().map_err(|_| "The downloader could not start.".into())
}

/// Bring one file down, resuming what is there. The result has the right
/// size and hash, or it is an error and the final name does not exist.
async fn fetch(client: &reqwest::Client, folder: &Path, file: &PackFile, cancel: &CancellationToken,
    mut progress: impl FnMut(&'static str, u64)) -> Result<(), Stop> {
    let part = part_path(folder, file);
    let disk = |_| Stop::Failed("Athena could not write to this drive. Check that it has free space.".into());
    let mut have = std::fs::metadata(&part).map_or(0, |m| m.len());
    if have > file.bytes { std::fs::remove_file(&part).map_err(disk)?; have = 0; }
    if have < file.bytes && file.whole > 0 {
        crate::wiki_cuts::fetch(client, &part, file, cancel, &mut progress).await?;
    } else if have < file.bytes {
        let address = reqwest::Url::parse(&file.url).map_err(|_| Stop::Failed("The download list is damaged.".into()))?;
        crate::went_online::leaving(&address).map_err(Stop::Failed)?;
        let mut request = client.get(address);
        if have > 0 { request = request.header("Range", format!("bytes={have}-")); }
        let sent = tokio::select! {
            _ = cancel.cancelled() => return Err(Stop::Paused),
            sent = request.send() => sent,
        };
        let mut response = sent.map_err(|_| Stop::Network("The download server could not be reached.".into()))?;
        let status = response.status();
        if status.is_server_error() || status.as_u16() == 429 {
            return Err(Stop::Network("The download server is busy.".into()));
        }
        if !status.is_success() {
            return Err(Stop::Failed(format!("The download server refused the file ({}).", status.as_u16())));
        }
        // A server that ignores the range sends the whole file again.
        if have > 0 && status.as_u16() != 206 { have = 0; }
        let mut out = OpenOptions::new().create(true).write(true).append(have > 0).truncate(have == 0)
            .open(&part).map_err(disk)?;
        loop {
            let chunk = tokio::select! {
                _ = cancel.cancelled() => return Err(Stop::Paused),
                chunk = response.chunk() => chunk,
            };
            match chunk {
                Ok(Some(bytes)) => {
                    have += bytes.len() as u64;
                    if have > file.bytes {
                        drop(out);
                        let _ = std::fs::remove_file(&part);
                        return Err(Stop::Failed("The downloaded file is not the one Athena expects, so it was thrown away.".into()));
                    }
                    out.write_all(&bytes).map_err(disk)?;
                    progress("downloading", have);
                }
                Ok(None) => break,
                Err(_) => return Err(Stop::Network("The connection dropped.".into())),
            }
        }
        out.sync_all().map_err(disk)?;
        if have < file.bytes { return Err(Stop::Network("The connection dropped.".into())); }
    }
    progress("checking", file.bytes);
    let (path, expected) = (part.clone(), file.sha256.clone());
    let good = tauri::async_runtime::spawn_blocking(move || super::verify_file(&path, &expected).is_ok())
        .await.map_err(|_| Stop::Failed("The check was interrupted.".into()))?;
    if !good {
        let _ = std::fs::remove_file(&part);
        return Err(Stop::Failed("The downloaded file is not the one Athena expects, so it was thrown away.".into()));
    }
    std::fs::rename(&part, folder.join(&file.name)).map_err(disk)
}

/// Room for what is still to come, and some for the device to breathe.
pub(crate) fn check_space(folder: &Path, needed: u64) -> Result<(), String> {
    const SPARE: u64 = 1024 * 1024 * 1024;
    let Ok(free) = fs4::available_space(folder) else { return Ok(()) };
    if free >= needed + SPARE { return Ok(()); }
    let gb = |bytes: u64| bytes as f64 / 1e9;
    Err(format!("This device has {:.1} GB free and Athena needs {:.1} GB. Free some space and start again.",
        gb(free), gb(needed + SPARE)))
}

const RETRIES: u32 = 6;

pub(crate) async fn download(client: &reqwest::Client, root: &Path, pack: &'static Pack, cancel: &CancellationToken,
    mut report: impl FnMut(PackProgress)) -> Result<(), Stop> {
    let folder = root.join(&pack.folder);
    std::fs::create_dir_all(&folder).map_err(|_| Stop::Failed("Athena's data folder could not be made.".into()))?;
    let total = pack.bytes();
    check_space(&folder, total - bytes_done(root, pack).min(total) + pack.room).map_err(Stop::Failed)?;
    let mut last = Instant::now() - Duration::from_secs(1);
    let mut last_phase = "";
    // Every second try goes over IPv4: some home lines break off IPv6 connections.
    let older = client_over(Some(OLDER_LINE)).map_err(Stop::Failed)?;
    for file in pack.files.iter().filter(|f| !finished(root, pack, f)) {
        let others = bytes_done(root, pack) - std::fs::metadata(part_path(&folder, file)).map_or(0, |m| m.len().min(file.bytes));
        let mut failures = 0;
        let mut reached = 0;
        loop {
            let mut newest = reached;
            let result = fetch(if failures % 2 == 1 { &older } else { client }, &folder, file, cancel, |phase, done| {
                newest = done;
                // Four reports a second is plenty for a progress bar.
                if phase != last_phase || last.elapsed() >= Duration::from_millis(250) {
                    (last, last_phase) = (Instant::now(), phase);
                    report(PackProgress { id: &pack.id, phase, bytes_done: others + done, bytes_total: total });
                }
            }).await;
            match result {
                Ok(()) => break,
                Err(Stop::Network(why)) => {
                    // Progress earns a fresh set of tries on a bad line.
                    if newest > reached { failures = 0; reached = newest; }
                    failures += 1;
                    if failures > RETRIES { return Err(Stop::Network(why)); }
                    report(PackProgress { id: &pack.id, phase: "waiting", bytes_done: bytes_done(root, pack), bytes_total: total });
                    last_phase = "waiting";
                    tokio::select! {
                        _ = cancel.cancelled() => return Err(Stop::Paused),
                        _ = tokio::time::sleep(RETRY_STEP * failures) => {}
                    }
                }
                Err(stop) => return Err(stop),
            }
        }
    }
    Ok(())
}
#[cfg(not(test))]
const RETRY_STEP: Duration = Duration::from_secs(3);
#[cfg(test)]
const RETRY_STEP: Duration = Duration::from_millis(5);

#[tauri::command]
pub fn pack_list(app: AppHandle, downloads: State<'_, Downloads>) -> Result<Vec<PackView>, String> {
    let active = downloads.active();
    used().into_iter().map(|p| view(&app, p, active.as_deref() == Some(p.id.as_str()))).collect()
}

/// Download or resume one pack. Resolves when it is ready, or when it was
/// paused (state "partial"); a failure says what the owner can do.
#[tauri::command]
pub async fn pack_download(app: AppHandle, downloads: State<'_, Downloads>, id: String,
    on_progress: Channel<PackProgress>) -> Result<PackView, String> {
    let pack = find(&id)?;
    if !used().iter().any(|p| p.id == pack.id) { return Err("Athena does not use that download on this device.".into()); }
    if comes_with_app(&app, pack) { return view(&app, pack, false); }
    let cancel = CancellationToken::new();
    {
        let mut slot = downloads.0.lock().map_err(|_| "The downloader stopped working. Restart Athena.")?;
        if let Some((busy, _)) = slot.as_ref() {
            return Err(if *busy == id { "That is already downloading." } else { "Another download is running. Let it finish or pause it first." }.into());
        }
        *slot = Some((id, cancel.clone()));
    }
    let _slot = Slot(&downloads);
    // Android stops an app's work soon after the screen goes dark.
    #[cfg(target_os = "android")]
    crate::android_bundle::keep_awake(true);
    let root = root(&app)?;
    let result = download(&client()?, &root, pack, &cancel, |p| { let _ = on_progress.send(p); }).await;
    match result {
        Ok(()) | Err(Stop::Paused) => view(&app, pack, false),
        Err(Stop::Network(why)) => Err(format!("{why} What arrived is kept; start again to carry on.")),
        Err(Stop::Failed(why)) => Err(why),
    }
}

#[tauri::command]
pub fn pack_pause(downloads: State<'_, Downloads>) {
    if let Ok(slot) = downloads.0.lock() { if let Some((_, cancel)) = slot.as_ref() { cancel.cancel(); } }
}

/// Delete a downloaded pack, finished or not, to free its space.
#[tauri::command]
pub async fn pack_remove(app: AppHandle, downloads: State<'_, Downloads>, id: String) -> Result<PackView, String> {
    let pack = find(&id)?;
    if downloads.active().as_deref() == Some(pack.id.as_str()) { return Err("Pause the download first.".into()); }
    if pack.kind == "encyclopedia" { crate::encyclopedia_shelf::close(&app, &pack.id).await?; }
    remove(&root(&app)?, pack)?;
    view(&app, pack, false)
}

/// BUNDLE-1: what the full Windows download does after installing the app.
/// `--add-files <folder> <pack>` brings one pack over from the folder beside
/// the installer, checked like a download, and opens no window. Returns the
/// exit code, or None when Athena was started normally.
#[cfg_attr(target_os = "android", allow(dead_code))]
pub fn add_files_step(args: &[String], root: impl FnOnce() -> Option<PathBuf>) -> Option<i32> {
    let [step, source, id] = args else { return None };
    if step != "--add-files" { return None; }
    let done = find(id).and_then(|pack| {
        let root = root().ok_or("Athena's data folder is unavailable.")?;
        add_from(Path::new(source), &root, pack)
    });
    Some(match done { Ok(()) => 0, Err(why) => { eprintln!("{why}"); 1 } })
}

fn add_from(source: &Path, root: &Path, pack: &Pack) -> Result<(), String> {
    let folder = root.join(&pack.folder);
    std::fs::create_dir_all(&folder).map_err(|_| "Athena's data folder could not be made.")?;
    let missing: Vec<_> = pack.files.iter().filter(|f| !finished(root, pack, f)).collect();
    // An unfinished download is replaced, so its space comes back first.
    for file in &missing { let _ = std::fs::remove_file(part_path(&folder, file)); }
    check_space(&folder, missing.iter().map(|f| f.bytes).sum())?;
    for file in missing {
        let part = part_path(&folder, file);
        let copied = copy_checked(&source.join(&pack.folder).join(&file.name), &part, file)
            .and_then(|()| std::fs::rename(&part, folder.join(&file.name)).map_err(|_| "Athena could not write to this drive.".into()));
        if copied.is_err() { let _ = std::fs::remove_file(&part); }
        copied?;
    }
    Ok(())
}

fn copy_checked(from: &Path, to: &Path, file: &PackFile) -> Result<(), String> {
    let mut source = File::open(from).map_err(|_| format!("{} is not in this download.", file.name))?;
    let mut out = File::create(to).map_err(|_| "Athena could not write to this drive.")?;
    let (mut hash, mut bytes, mut chunk) = (Sha256::new(), 0u64, vec![0u8; 1 << 20]);
    loop {
        let n = source.read(&mut chunk).map_err(|_| format!("{} could not be read. The download may be damaged.", file.name))?;
        if n == 0 { break; }
        hash.update(&chunk[..n]);
        out.write_all(&chunk[..n]).map_err(|_| "Athena could not write to this drive.")?;
        bytes += n as u64;
    }
    out.sync_all().map_err(|_| "Athena could not write to this drive.")?;
    if bytes != file.bytes || format!("{:x}", hash.finalize()) != file.sha256 {
        return Err(format!("{} is damaged in this download.", file.name));
    }
    Ok(())
}

pub fn remove(root: &Path, pack: &Pack) -> Result<(), String> {
    let folder = root.join(&pack.folder);
    // Unpacked from the archive, so it goes with it.
    if pack.id == crate::blender::PACK { crate::blender::forget(&folder)?; }
    if pack.id == crate::movie::PACK { crate::movie::forget(&folder)?; }
    for file in &pack.files {
        for path in [folder.join(&file.name), part_path(&folder, file)] {
            if path.exists() {
                std::fs::remove_file(&path).map_err(|_| "That file is in use. Stop Athena's model and try again.".to_string())?;
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use sha2::{Digest, Sha256};
    use std::{io::{BufRead, BufReader}, net::TcpListener, sync::{Arc, atomic::{AtomicUsize, Ordering}}};

    struct Dir(PathBuf);
    impl Dir { fn new() -> Self { let d = std::env::temp_dir().join(format!("athena-packs-{}", uuid::Uuid::new_v4())); std::fs::create_dir_all(&d).unwrap(); Dir(d) } }
    impl Drop for Dir { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    /// A small file server. `cut` drops the connection after that many
    /// bytes of each answer; `ranges` false ignores Range like a plain host.
    fn serve(body: Vec<u8>, cut: usize, ranges: bool) -> (String, Arc<AtomicUsize>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let url = format!("http://{}/file", listener.local_addr().unwrap());
        let hits = Arc::new(AtomicUsize::new(0));
        let seen = hits.clone();
        std::thread::spawn(move || for stream in listener.incoming() {
            let mut stream = stream.unwrap();
            seen.fetch_add(1, Ordering::SeqCst);
            let mut from = 0;
            for line in BufReader::new(stream.try_clone().unwrap()).lines() {
                let line = line.unwrap().to_lowercase();
                if let Some(r) = line.strip_prefix("range: bytes=") { if ranges { from = r.trim_end_matches('-').parse().unwrap(); } }
                if line.is_empty() { break; }
            }
            let status = if from > 0 { "206 Partial Content" } else { "200 OK" };
            let rest = &body[from..];
            let _ = write!(stream, "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n", rest.len());
            let _ = stream.write_all(&rest[..rest.len().min(cut)]);
        });
        (url, hits)
    }

    fn pack(url: &str, body: &[u8], sha: Option<&str>) -> &'static Pack {
        Box::leak(Box::new(Pack { id: "test".into(), kind: "model".into(), title: "t".into(), model: None, starter: false, phone_only: false, pc_only: false, room: 0,
            folder: "models".into(), license: "MIT".into(),
            files: vec![PackFile { name: "a.gguf".into(), url: url.into(), bytes: body.len() as u64,
                sha256: sha.map(str::to_string).unwrap_or_else(|| format!("{:x}", Sha256::digest(body))), ..Default::default() }] }))
    }

    fn body() -> Vec<u8> { (0..300_000u32).map(|i| (i * 7 % 251) as u8).collect() }

    #[test]
    fn the_full_download_brings_files_over_checked() {
        let (disc, home, body) = (Dir::new(), Dir::new(), body());
        let p = pack("https://unused.example/a.gguf", &body, None);
        std::fs::create_dir_all(disc.0.join("models")).unwrap();
        let there = home.0.join("models/a.gguf");
        assert!(add_from(&disc.0, &home.0, p).unwrap_err().contains("not in this download"));
        std::fs::write(disc.0.join("models/a.gguf"), &body[1..]).unwrap();
        assert!(add_from(&disc.0, &home.0, p).unwrap_err().contains("damaged"));
        assert!(!there.exists() && !home.0.join("models/a.gguf.part").exists());
        std::fs::write(home.0.join("models/a.gguf.part"), b"half a download").unwrap();
        std::fs::write(disc.0.join("models/a.gguf"), &body).unwrap();
        add_from(&disc.0, &home.0, p).unwrap();
        assert_eq!(std::fs::read(&there).unwrap(), body);
        // Already there: the disc is not needed again.
        std::fs::remove_file(disc.0.join("models/a.gguf")).unwrap();
        add_from(&disc.0, &home.0, p).unwrap();
        let args = |list: &[&str]| list.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        assert_eq!(add_files_step(&args(&[]), || None), None);
        assert_eq!(add_files_step(&args(&["--other", "x", "y"]), || None), None);
        assert_eq!(add_files_step(&args(&["--add-files", "x", "no-such-pack"]), || None), Some(1));
    }

    #[tokio::test]
    async fn a_file_survives_dropped_connections_and_is_checked() {
        let (dir, body) = (Dir::new(), body());
        let (url, hits) = serve(body.clone(), 70_000, true);
        let p = pack(&url, &body, None);
        let mut seen = Vec::new();
        download(&reqwest::Client::new(), &dir.0, p, &CancellationToken::new(), |r| seen.push((r.phase, r.bytes_done, r.bytes_total))).await.unwrap();
        assert!(hits.load(Ordering::SeqCst) >= 5, "each drop resumed");
        assert_eq!(std::fs::read(dir.0.join("models/a.gguf")).unwrap(), body);
        assert!(!dir.0.join("models/a.gguf.part").exists());
        assert!(ready(&dir.0, p));
        assert!(seen.iter().any(|s| s.0 == "checking") && seen.iter().all(|s| s.1 <= s.2));
        remove(&dir.0, p).unwrap();
        assert_eq!(bytes_done(&dir.0, p), 0);
    }

    #[tokio::test]
    async fn a_host_without_ranges_starts_the_file_again() {
        let (dir, body) = (Dir::new(), body());
        let (url, _) = serve(body.clone(), usize::MAX, false);
        let p = pack(&url, &body, None);
        std::fs::create_dir_all(dir.0.join("models")).unwrap();
        std::fs::write(dir.0.join("models/a.gguf.part"), b"old half").unwrap();
        download(&reqwest::Client::new(), &dir.0, p, &CancellationToken::new(), |_| {}).await.unwrap();
        assert_eq!(std::fs::read(dir.0.join("models/a.gguf")).unwrap(), body);
    }

    #[tokio::test]
    async fn a_wrong_or_oversized_file_never_gets_its_name() {
        let body = body();
        let (url, _) = serve(body.clone(), usize::MAX, true);
        for p in [pack(&url, &body, Some(&"0".repeat(64))), pack(&url, &body[..1000], None)] {
            let dir = Dir::new();
            let end = download(&reqwest::Client::new(), &dir.0, p, &CancellationToken::new(), |_| {}).await;
            assert!(matches!(end, Err(Stop::Failed(ref why)) if why.contains("thrown away")), "{end:?}");
            assert_eq!(bytes_done(&dir.0, p), 0);
        }
    }

    #[tokio::test]
    async fn pausing_keeps_what_arrived() {
        let (dir, body) = (Dir::new(), body());
        let (url, _) = serve(body.clone(), 100_000, true);
        let p = pack(&url, &body, None);
        let cancel = CancellationToken::new();
        let end = download(&reqwest::Client::new(), &dir.0, p, &cancel, |r| if r.phase == "waiting" { cancel.cancel() }).await;
        assert_eq!(end, Err(Stop::Paused));
        let kept = bytes_done(&dir.0, p);
        assert!(kept > 0 && kept < body.len() as u64 && !ready(&dir.0, p), "{kept}");
        download(&reqwest::Client::new(), &dir.0, p, &CancellationToken::new(), |_| {}).await.unwrap();
        assert!(ready(&dir.0, p));
    }

    #[tokio::test]
    async fn a_dead_server_gives_up_and_says_so() {
        let dir = Dir::new();
        let p = pack("http://127.0.0.1:1/x", b"abc", None);
        assert!(matches!(download(&reqwest::Client::new(), &dir.0, p, &CancellationToken::new(), |_| {}).await, Err(Stop::Network(_))));
    }

    #[test]
    fn a_model_another_app_downloaded_is_used_where_it_is() {
        let dir = Dir::new();
        let p = pack("https://huggingface.co/o/r/resolve/c0/f.gguf", b"abc", None);
        let name = &p.files[0].name;
        let (home, local) = (dir.0.join("home"), dir.0.join("local"));
        assert_eq!(copy_in(&home, &local, p), None);
        for folder in [local.join("hermes/models"), home.join(".lmstudio/models/o/r"), home.join(".cache/huggingface/hub/models--o--r/snapshots/c0")] {
            std::fs::create_dir_all(&folder).unwrap();
            std::fs::write(folder.join(name), b"half").unwrap();
            assert_eq!(copy_in(&home, &local, p), None, "another size is another file");
            std::fs::write(folder.join(name), b"abc").unwrap();
            assert_eq!(copy_in(&home, &local, p), Some(folder.join(name)));
            std::fs::remove_file(folder.join(name)).unwrap();
        }
    }

    #[test]
    fn each_device_is_offered_only_what_it_uses() {
        use PhoneVariant::{Lite, Middle, Standard};
        let ids = |brain| packs().iter().filter(|p| offered(p, brain)).map(|p| p.id.as_str()).collect::<Vec<_>>();
        assert!(ids(None).contains(&"vision-qwen3.5-4b") && !ids(None).contains(&"qwen3.5-0.8b") && !ids(None).contains(&"qwen3.5-2b"));
        assert!(ids(None).contains(&"wikipedia-full"));
        assert_eq!(ids(Some(Standard)), ["qwen3.5-4b", "qwen3.5-2b", "qwen3.5-0.8b", "voice-kokoro", "hearing-whisper", "meaning-minilm", "languages-whisper-small", "wikipedia-simple",
            "qwen3.5-4b-uncensored"]);
        assert_eq!(ids(Some(Lite)), ["qwen3.5-0.8b", "voice-kokoro", "hearing-whisper", "meaning-minilm", "languages-whisper-small", "wikipedia-simple"]);
        for brain in Standard.brains().iter().copied().chain([Middle]) {
            let pack = find(brain.id()).unwrap();
            assert!(is_brain(pack, brain) && pack.bytes() == brain.pin().model_bytes, "{}", brain.id());
        }
    }

    #[test]
    fn a_phone_finds_its_downloaded_brain_by_hash() {
        let dir = Dir::new();
        let pack = find("qwen3.5-0.8b").unwrap();
        assert!(model_with_hash(&dir.0, &pack.files[0].sha256).is_none());
        std::fs::create_dir_all(dir.0.join("models")).unwrap();
        let path = dir.0.join("models").join(&pack.files[0].name);
        File::create(&path).unwrap().set_len(pack.files[0].bytes).unwrap();
        assert_eq!(model_with_hash(&dir.0, &pack.files[0].sha256), Some(path));
        assert!(model_with_hash(&dir.0, "another").is_none());
    }

    #[test]
    fn the_shipped_list_is_pinned_and_safe() {
        let mut ids = std::collections::HashSet::new();
        for p in packs() {
            assert!(ids.insert(&p.id), "{} twice", p.id);
            assert!(["models", "voice/kokoro", "voice/hearing", "voice/hearing-better", "voice/languages", "meaning", "pictures", "videos", "blender", "video-editor", "wikipedia", "wikipedia-full"].contains(&p.folder.as_str()));
            assert!(["Apache-2.0", "MIT"].contains(&p.license.as_str()) || p.id == crate::speech_in::BETTER_EAR && p.license == "CC BY 4.0" && p.pc_only && !p.starter || p.id == crate::blender::PACK && p.license == "GPL-3.0-or-later" || p.id == crate::movie::PACK && p.license == "LGPL-3.0-or-later" || p.kind == "encyclopedia" && ["CC BY-SA 3.0", "CC BY-SA 4.0"].contains(&p.license.as_str()));
            for f in &p.files {
                let url = reqwest::Url::parse(&f.url).unwrap();
                assert_eq!(url.scheme(), "https");
                assert!(f.sha256.len() == 64 && f.bytes > 0);
                assert!(!f.name.contains(['/', '\\', ':']) && !f.name.contains(".."));
                if [crate::pictures::PACK, crate::pictures::VIDEO_PACK].contains(&p.id.as_str()) && f.name.ends_with(".zip") {
                    assert!(url.path().starts_with("/leejet/stable-diffusion.cpp/releases/download/master-920-2f88688/"));
                    continue;
                }
                if p.id == crate::blender::PACK {
                    assert!(f.url.starts_with("https://download.blender.org/release/Blender5.3/blender-5.3.1-") && p.pc_only && p.room > 0);
                    continue;
                }
                if p.id == crate::movie::PACK {
                    // The build without the GPL parts.
                    assert!(f.url.starts_with("https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-") && f.name.contains("-lgpl-") && p.pc_only);
                    continue;
                }
                assert_eq!(url.host_str(), Some("huggingface.co"));
                // A branch name could change under us; a commit cannot.
                let revision = url.path_segments().unwrap().nth(if p.kind == "encyclopedia" { 4 } else { 3 }).unwrap().to_string();
                assert!(revision.len() == 40 && revision.chars().all(|c| c.is_ascii_hexdigit()), "{}", f.url);
            }
        }
        // The same files the rest of the app pins.
        let get = |id: &str| find(id).unwrap();
        assert_eq!(get("qwen3.5-4b").files[0].sha256, crate::artifact_hash_from(include_str!("../../release/model-manifest.json"), "windows", "model_sha256").unwrap());
        assert_eq!(get("voice-kokoro").files.iter().map(|f| f.name.as_str()).collect::<Vec<_>>(), crate::speech_out::VOICE_FILES);
        for (a, b) in get("hearing-whisper").files.iter().zip(crate::speech_in::files()) {
            assert_eq!((&a.name, a.bytes, &a.sha256), (&b.name, b.bytes, &b.sha256));
        }
        for (a, b) in get("meaning-minilm").files.iter().zip(crate::meaning::files()) {
            assert_eq!((&a.name, a.bytes, &a.sha256), (&b.name, b.bytes, &b.sha256));
        }
        for m in crate::pc_models::PC_MODELS.iter().filter(|m| m.id != crate::pc_models::OWN_ID) { assert!(packs().iter().any(|p| p.kind == "model" && p.model.as_deref() == Some(m.id)), "{}", m.id); }
        // A vision file comes from the same commit as the model it fits.
        let commit = |id: &str| get(id).files[0].url.split('/').nth(6).unwrap().to_string();
        assert_eq!(commit("vision-qwen3.5-4b"), commit("qwen3.5-4b"));
        assert_eq!(commit("vision-glimmer-30b"), commit("glimmer-30b"));
        assert_eq!(commit("vision-qwen3.5-9b"), commit("qwen3.5-9b"));
        assert_eq!(commit("vision-gemma-4-12b"), commit("gemma-4-12b"));
        // UNCENSORED-1: only the brain was changed, so each keeps its maker's own file for photos,
        // under a name of its own: deleting one brain must not blind the other.
        for p in packs().iter().filter(|p| p.id.ends_with("-uncensored")) {
            assert!(!p.starter, "{}", p.id);
            if p.kind != "vision" { continue; }
            let (own, makers) = (&p.files[0], &get(crate::pc_models::kin(&p.id)).files[0]);
            assert_eq!((&own.url, own.bytes, &own.sha256), (&makers.url, makers.bytes, &makers.sha256), "{}", p.id);
            assert_ne!(own.name, makers.name);
        }
        assert!(allowed_host("us.aws.cdn.hf.co") && !allowed_host("evilhf.co") && !allowed_host("huggingface.co.example"));
    }

    #[test]
    fn the_small_installers_engine_is_checked_file_by_file() {
        let dir = Dir::new();
        let exe = dir.0.join("llama-server.exe");
        assert!(verify_runtime(&exe).is_none());
        std::fs::write(&exe, b"another approved build").unwrap();
        assert!(verify_runtime(&exe).is_none(), "left to its own approved hash");
        // The real files, when a build has staged them.
        let staged = Path::new(env!("CARGO_MANIFEST_DIR")).join("resources/runtime/llama-server.exe");
        let Some(first) = verify_runtime(&staged) else { return };
        first.unwrap();
        for f in std::fs::read_dir(staged.parent().unwrap()).unwrap().flatten() { std::fs::copy(f.path(), dir.0.join(f.file_name())).unwrap(); }
        assert_eq!(verify_runtime(&exe), Some(Ok(())));
        std::fs::write(dir.0.join("ggml-base.dll"), b"tampered").unwrap();
        assert!(verify_runtime(&exe).unwrap().unwrap_err().contains("Install Athena again"));
    }

    /// The real addresses, only when asked for: ATHENA_PACKS_LIVE=1.
    #[tokio::test]
    async fn the_real_source_serves_the_pinned_bytes() {
        if std::env::var_os("ATHENA_PACKS_LIVE").is_none() { return; }
        let dir = Dir::new();
        let voice = find("voice-kokoro").unwrap();
        for f in voice.files.iter().filter(|f| f.bytes < 10_000_000) {
            fetch(&client().unwrap(), &dir.0, f, &CancellationToken::new(), |_, _| {}).await.unwrap();
        }
    }

    /// What the Lite phone app downloads first, from the real addresses, with a
    /// pause on the way: ATHENA_PHONE_SET=<empty folder>, 1.2 GB.
    #[tokio::test]
    async fn the_lite_phones_set_arrives_whole() {
        let Some(root) = std::env::var_os("ATHENA_PHONE_SET").map(PathBuf::from) else { return };
        let brain = PhoneVariant::Lite.pin().model_sha256;
        let set: Vec<_> = packs().iter().filter(|p| offered(p, Some(PhoneVariant::Lite)) && (p.starter || p.phone_only) && p.id == crate::pc_models::kin(&p.id)).collect();
        assert_eq!(set.iter().map(|p| p.id.as_str()).collect::<Vec<_>>(), ["qwen3.5-0.8b", "voice-kokoro", "hearing-whisper", "meaning-minilm"]);
        for pack in &set {
            let half = CancellationToken::new();
            let paused = download(&client().unwrap(), &root, pack, &half, |r| if r.bytes_done > pack.bytes() / 2 { half.cancel() }).await;
            assert_eq!(paused, Err(Stop::Paused), "{}", pack.id);
            let kept = bytes_done(&root, pack);
            assert!(kept > pack.bytes() / 3 && !ready(&root, pack));
            download(&client().unwrap(), &root, pack, &CancellationToken::new(), |_| {}).await.unwrap();
            assert!(ready(&root, pack));
            for f in &pack.files { crate::verify_file(&root.join(&pack.folder).join(&f.name), &f.sha256).unwrap(); }
            println!("{}: paused at {kept} of {}, then whole", pack.id, pack.bytes());
        }
        assert!(model_with_hash(&root, brain).is_some());
    }
}
