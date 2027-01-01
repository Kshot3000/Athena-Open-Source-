//! NEAR-SHARE-1: files between the owner's PC, phone and any other device on
//! the same Wi-Fi, with no account, server or cloud.
//!
//! The protocol is LocalSend's (Apache-2.0), run by LocalSend's own Rust crate,
//! so a device with Athena or with the free LocalSend app is found and can send
//! and receive. A device with neither opens a page in its browser by scanning
//! a code.
//!
//! The rules:
//! - Nothing is open until the owner opens the page, and closing it closes
//!   everything: the server, the search, the link and the copies made to send.
//! - Own network only. Anyone with a public address is turned away.
//! - Nothing arrives without the owner's yes. The code of a link is that yes:
//!   it is shown on the owner's own screen, changes every time, and three wrong
//!   tries shut a device out.
//! - Between apps the way is encrypted, and a file goes only to the device
//!   whose certificate was seen. A browser cannot check such a certificate, so
//!   a link is plain HTTP inside the Wi-Fi, and the page says so.
//! - A name from outside is only ever a name: no folder, nothing hidden, never
//!   over a file that is already there. On Windows a file that came in carries
//!   the same mark as one from the web, so Windows warns before a program runs.

use crate::memory_share::{clean_name, own_address, own_name};
use base64::Engine as _;
use localsend::{
    crypto::cert::{generate_self_signed, SelfSignedCert},
    discovery::{self, DeviceChannel, DeviceIdentity, DiscoveredDevice, DiscoveryConfig, DiscoveryEvent, DiscoveryHandle, HttpChannel, StatefulDevice},
    http::{
        client::{v2::LsHttpClientV2, ClientError},
        dto_v2::{PrepareUploadRequestDtoV2, RegisterDtoV2},
        server::{
            common::save::FileUploadTarget,
            start_with_port,
            v2::{PrepareUploadDecisionV2, ServerEventV2, SessionEndReasonV2},
            web::{WebConfig, WebDownloadConfig, WebDownloadEvent, WebMode, WebPages},
            ServerConfigV2, ServerHandle, TlsConfig,
        },
        state::ClientInfo,
    },
    model::{
        discovery::{DeviceType, ProtocolType, PROTOCOL_VERSION_V2},
        transfer::{FileContent, FileDto, FileMetadata},
    },
    multicast::{MulticastDevice, DEFAULT_MULTICAST_GROUP, DEFAULT_PORT},
    util::filename,
};
use serde::Serialize;
use std::{
    collections::{HashMap, HashSet},
    io::Write,
    net::IpAddr,
    path::{Path, PathBuf},
    sync::{atomic::{AtomicU64, Ordering}, Arc, Mutex, MutexGuard},
    time::{Duration, Instant},
};
use tokio::sync::{mpsc, oneshot};
use tokio_util::sync::CancellationToken;

const MAX_FILES: usize = 500;
/// A copy handed over by the window, piece by piece. Files chosen in the PC's own file window have no such limit.
const MAX_COPY: u64 = 4 * 1024 * 1024 * 1024;
const MAX_PIECE: usize = 4 * 1024 * 1024;
const MAX_MESSAGE: usize = 20_000;
/// A picture the page shows small beside its name: how large its file may be, and of how many that arrived.
const MAX_LOOK: u64 = 24 * 1024 * 1024;
const LOOKS: usize = 6;
/// Left free on the drive, whatever comes in.
const SPARE: u64 = 200 * 1024 * 1024;
const TELL_EVERY: Duration = Duration::from_millis(200);
const LINK_PORT: u16 = DEFAULT_PORT + 1;
const CODE_LETTERS: &[u8; 31] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const GIVE_PAGE: &str = include_str!("near_pages/give.html");
const TAKE_PAGE: &str = include_str!("near_pages/take.html");
const PROGRAMS: &[&str] = &["exe", "msi", "msix", "bat", "cmd", "com", "scr", "ps1", "vbs", "vbe", "js", "jse", "wsf", "hta", "lnk", "url", "reg", "jar", "apk", "pif", "cpl", "dll", "iso", "img", "appinstaller"];

const CLOSED: &str = "Sending files is not open.";

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Shown { pub id: String, pub name: String, pub size: u64, #[serde(skip_serializing_if = "std::ops::Not::not")] pub program: bool }
#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Near { pub id: String, pub name: String, pub kind: &'static str }
#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Link { pub address: String, pub code: String }

/// What the page is told.
#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Told {
    Devices { devices: Vec<Near> },
    /// Someone wants to send. Answered with `answer`.
    Ask { session: String, name: String, files: Vec<Shown>, count: usize, total: u64 },
    /// That request is over before it was answered.
    Gone { session: String },
    Message { name: String, text: String },
    Coming { name: String, done: u64, total: u64 },
    Came { name: String, files: Vec<Shown>, failed: usize, stopped: bool, link: bool },
    Going { done: u64, total: u64 },
    /// A file of the link was fetched by a browser.
    Fetched { file: String },
    /// No room on the drive for what someone wants to send.
    Full { name: String },
    Stopped,
}

/// Where what comes in is put.
#[derive(Clone)]
pub enum Into { Folder(PathBuf), #[allow(dead_code)] PhoneDownloads }

struct Item { shown: Shown, path: PathBuf, ours: bool, whole: bool }

struct Coming {
    session: String, name: String, link: bool, back: Option<Target>, files: HashMap<String, FileDto>, total: u64,
    kept: Vec<Shown>, failed: usize, finished: u64, running: HashMap<String, Arc<AtomicU64>>, ended: Option<bool>, told: Instant,
}
struct Asked { session: String, name: String, back: Target, files: HashMap<String, FileDto>, decide: oneshot::Sender<PrepareUploadDecisionV2> }
#[derive(Clone)]
struct Target { host: String, port: u16, protocol: ProtocolType, fingerprint: String }

/// A picture that arrived. On a phone `ours` is a copy, because what lies in its Downloads is no longer a path.
struct Look { id: String, path: PathBuf, ours: bool }
struct Going { stop: CancellationToken, host: String, session: Option<String> }
struct LinkOpen { stop: oneshot::Sender<()>, server: Arc<ServerHandle> }
struct Open { stop: Vec<oneshot::Sender<()>>, server: Arc<ServerHandle>, discovery: Arc<DiscoveryHandle>, port: u16 }

#[derive(Default)]
struct Inner { items: Vec<Item>, looks: Vec<Look>, asked: Option<Asked>, coming: Option<Coming>, going: Option<Going>, open: Option<Open>, link: Option<LinkOpen> }

type Listener = Box<dyn Fn(Told) + Send + Sync>;
pub struct NearCore {
    inner: Mutex<Inner>, tell: Listener, copies: PathBuf, into: Into, named: Box<dyn Fn() -> String + Send + Sync>,
    who: tokio::sync::OnceCell<Arc<SelfSignedCert>>,
    /// Opening and closing wait for each other.
    turn: tokio::sync::Mutex<()>,
}

/// The owner's own network. IPv6 only where it cannot leave the house.
fn is_own_network(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_private() || v4.is_link_local() || v4.is_loopback(),
        IpAddr::V6(v6) => match v6.to_ipv4_mapped() {
            Some(v4) => is_own_network(IpAddr::V4(v4)),
            None => v6.is_loopback() || v6.is_unique_local() || v6.is_unicast_link_local(),
        },
    }
}
fn host_is_own(host: &str) -> bool { host.split('%').next().unwrap_or("").parse::<IpAddr>().is_ok_and(is_own_network) }

/// The last part of a name from outside, legal everywhere, with nothing in it that hides its real ending.
fn safe_name(name: &str) -> String {
    let plain: String = name.chars().filter(|c| !c.is_control() && !matches!(*c, '\u{ad}' | '\u{200b}'..='\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{2069}' | '\u{feff}')).collect();
    // Shortened here, or a long name would lose its ending. There is room for " (12)" before it.
    let (stem, ending) = split(plain.rsplit(['/', '\\']).next().unwrap_or("").trim());
    let mut short = String::new();
    for c in stem.chars() { if short.len() + c.len_utf8() > 180 { break; } short.push(c); }
    short.extend(ending.chars().take(20));
    let name = filename::sanitize_path(&short, filename::Rules::Universal);
    let name = name.trim_start_matches('.').trim();
    if name.is_empty() { "file".into() } else { name.into() }
}
fn split(name: &str) -> (&str, &str) {
    match name.rfind('.') { Some(at) if at > 0 => name.split_at(at), _ => (name, "") }
}
fn is_program(name: &str) -> bool {
    name.rsplit_once('.').is_some_and(|(_, ending)| PROGRAMS.contains(&ending.to_ascii_lowercase().as_str()))
}
/// Makes the file, never over one that is there.
fn make_new(folder: &Path, name: &str) -> std::io::Result<PathBuf> {
    std::fs::create_dir_all(folder)?;
    let (stem, ending) = split(name);
    let mut path = folder.join(name);
    for nr in 1..10_000 {
        match std::fs::File::create_new(&path) {
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => path = folder.join(format!("{stem} ({nr}){ending}")),
            made => return made.map(|_| path),
        }
    }
    Err(std::io::ErrorKind::AlreadyExists.into())
}
/// What every browser on Windows writes beside a download, so that Windows asks before a program runs.
fn mark_from_outside(path: &Path) {
    #[cfg(target_os = "windows")]
    { let mut beside = path.as_os_str().to_owned(); beside.push(":Zone.Identifier"); let _ = std::fs::write(beside, "[ZoneTransfer]\r\nZoneId=3\r\n"); }
    #[cfg(not(target_os = "windows"))]
    let _ = path;
}
fn mime_of(name: &str) -> &'static str {
    match name.rsplit_once('.').map(|(_, e)| e.to_ascii_lowercase()).as_deref() {
        Some("jpg" | "jpeg") => "image/jpeg", Some("png") => "image/png", Some("gif") => "image/gif", Some("webp") => "image/webp", Some("heic") => "image/heic",
        Some("mp4" | "m4v") => "video/mp4", Some("mov") => "video/quicktime", Some("webm") => "video/webm", Some("mp3") => "audio/mpeg", Some("wav") => "audio/wav", Some("m4a") => "audio/mp4",
        Some("pdf") => "application/pdf", Some("txt") => "text/plain", Some("zip") => "application/zip",
        _ => "application/octet-stream",
    }
}
/// The pictures a window can draw.
fn is_picture(name: &str) -> bool {
    name.rsplit_once('.').is_some_and(|(_, ending)| ["jpg", "jpeg", "png", "gif", "webp", "avif", "bmp"].contains(&ending.to_ascii_lowercase().as_str()))
}
fn new_code() -> Result<String, String> {
    let mut code = String::new();
    while code.len() < 6 {
        let mut byte = [0u8; 1];
        getrandom::fill(&mut byte).map_err(|_| "This device could not make a secure code.".to_string())?;
        // 248 is the largest multiple of 31 in a byte: no letter is favoured.
        if byte[0] < 248 { code.push(CODE_LETTERS[(byte[0] % 31) as usize] as char); }
    }
    Ok(code)
}
fn escaped(text: &str) -> String { text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#39;") }
/// The page of a link, with its words in the owner's language and every word harmless in it.
fn page(html: &str, name: &str, words: &HashMap<String, String>) -> String {
    let mut out = String::with_capacity(html.len());
    let mut rest = html;
    while let Some(from) = rest.find("{{") {
        let Some(len) = rest[from..].find("}}") else { break };
        let key = &rest[from + 2..from + len];
        let (key, usual) = key.split_once('|').unwrap_or((key, ""));
        out.push_str(&rest[..from]);
        out.push_str(&if key == "name" { escaped(name) } else { escaped(words.get(key).map_or(usual, |w| w.as_str())) });
        rest = &rest[from + len + 2..];
    }
    out.push_str(rest);
    out
}
/// A single short text that came with the request itself: there is no file to fetch.
fn message_of(files: &HashMap<String, FileDto>) -> Option<&str> {
    let file = files.values().next().filter(|_| files.len() == 1)?;
    if file.file_type != "text" && !file.file_type.starts_with("text/") || file.size > MAX_MESSAGE as u64 { return None; }
    file.preview.as_deref().filter(|text| text.len() <= MAX_MESSAGE)
}
fn total_of(files: &HashMap<String, FileDto>) -> u64 { files.values().fold(0, |sum, f| sum.saturating_add(f.size)) }
fn kind_of(device: &DiscoveredDevice) -> &'static str {
    match device.device_type { Some(DeviceType::Mobile) => "phone", Some(DeviceType::Web) => "web", _ => "pc" }
}
/// The addresses of a device that lie on the own network, the best first.
fn way_to(device: &StatefulDevice) -> Option<HttpChannel> {
    device.get_ranked_channels().into_iter().filter_map(DeviceChannel::http).find(|http| host_is_own(&http.host)).cloned()
}

impl NearCore {
    pub fn new(copies: PathBuf, into: Into, named: Box<dyn Fn() -> String + Send + Sync>, tell: Listener) -> Arc<Self> {
        Arc::new(Self { inner: Mutex::default(), tell, copies, into, named, who: tokio::sync::OnceCell::new(), turn: tokio::sync::Mutex::new(()) })
    }
    fn lock(&self) -> MutexGuard<'_, Inner> { self.inner.lock().unwrap_or_else(|e| e.into_inner()) }
    fn name(&self) -> String { (self.named)() }
    /// The key that says who this device is, new each time Athena starts and never written down.
    async fn who(&self) -> Result<Arc<SelfSignedCert>, String> {
        self.who.get_or_try_init(|| async {
            tokio::task::spawn_blocking(generate_self_signed).await.ok().and_then(Result::ok).map(Arc::new).ok_or_else(|| "This device could not make its key.".to_string())
        }).await.cloned()
    }
    fn info(&self, port: u16, fingerprint: &str) -> RegisterDtoV2 {
        RegisterDtoV2 { alias: self.name(), version: PROTOCOL_VERSION_V2.into(), device_model: Some("Athena".into()), device_type: Some(device_type()), fingerprint: fingerprint.into(), port, protocol: ProtocolType::Https, download: false }
    }
    fn client_info(&self, who: &SelfSignedCert) -> ClientInfo {
        ClientInfo { alias: self.name(), version: PROTOCOL_VERSION_V2.into(), device_model: Some("Athena".into()), device_type: Some(device_type()), token: who.fingerprint.clone() }
    }

    // ---- opening and closing ----

    pub async fn open(self: &Arc<Self>, port: u16) -> Result<(), String> {
        let _turn = self.turn.lock().await;
        if self.lock().open.is_some() { return Ok(()); }
        // What an earlier run left behind when it was ended in the middle.
        let _ = std::fs::remove_dir_all(&self.copies);
        { let mut inner = self.lock(); inner.items.clear(); inner.looks.clear(); }
        let who = self.who().await?;
        let tls = || Some(TlsConfig { cert: who.certificate_pem.clone(), private_key: who.private_key_pem.clone() });
        let (event_tx, event_rx) = mpsc::channel(64);
        let v2 = || Some(ServerConfigV2 { pin: None, verify_checksums: true, event_tx: event_tx.clone() });
        let (mut stop, mut stopped) = oneshot::channel();
        // The usual number may be taken, by the LocalSend app on this same PC for one.
        let mut server = start_with_port(port, tls(), self.client_info(&who), None, v2(), WebConfig::default(), stopped).await;
        if server.is_err() {
            (stop, stopped) = oneshot::channel();
            server = start_with_port(0, tls(), self.client_info(&who), None, v2(), WebConfig::default(), stopped).await;
        }
        drop(event_tx);
        let server = Arc::new(server.map_err(|_| "This device does not let Athena listen on the Wi-Fi.".to_string())?);
        let port = server.port();
        let (found_tx, found_rx) = mpsc::channel(64);
        let (quiet, quieted) = oneshot::channel();
        let discovery = Arc::new(discovery::start(DiscoveryConfig {
            group: DEFAULT_MULTICAST_GROUP, group_v6: None, port: DEFAULT_PORT, interface_filter: Default::default(),
            device: MulticastDevice { alias: self.name(), version: PROTOCOL_VERSION_V2.into(), device_model: Some("Athena".into()), device_type: Some(device_type()), fingerprint: who.fingerprint.clone(), port, protocol: ProtocolType::Https, download: false },
            identity: DeviceIdentity { cert_pem: who.certificate_pem.clone(), private_key_pem: who.private_key_pem.clone() },
            timeout: Duration::from_millis(1500), event_tx: Some(found_tx),
        }, quieted).await);
        self.lock().open = Some(Open { stop: vec![stop, quiet], server, discovery, port });
        tokio::spawn(self.clone().hear(event_rx, false));
        tokio::spawn(self.clone().meet(found_rx));
        self.find();
        Ok(())
    }

    pub async fn close(&self) {
        let _turn = self.turn.lock().await;
        self.stop_link().await;
        let (open, going) = { let mut inner = self.lock(); inner.asked = None; inner.coming = None; inner.items.clear(); inner.looks.clear(); (inner.open.take(), inner.going.take()) };
        if let Some(going) = going { going.stop.cancel(); }
        if let Some(open) = open {
            for stop in open.stop { let _ = stop.send(()); }
            let _ = tokio::time::timeout(Duration::from_secs(3), async { open.server.wait_stopped().await; open.discovery.wait_stopped().await; }).await;
        }
        let _ = std::fs::remove_dir_all(&self.copies);
    }

    /// Looks for devices: a call to everyone, and where a Wi-Fi swallows such calls, one address after another.
    pub fn find(self: &Arc<Self>) {
        let Some((discovery, port)) = self.lock().open.as_ref().map(|o| (o.discovery.clone(), DEFAULT_PORT)) else { return };
        tokio::spawn(async move { let _ = discovery.discover_staged(Vec::new(), own_address().into_iter().collect(), port, ProtocolType::Https, Duration::from_millis(1200)).await; });
    }
    #[cfg(test)]
    async fn find_at(&self, port: u16) { let discovery = self.lock().open.as_ref().unwrap().discovery.clone(); discovery.discover("127.0.0.1", port, ProtocolType::Https).await.unwrap(); }

    pub fn devices(&self) -> Vec<Near> {
        let found = self.lock().open.as_ref().map(|o| o.discovery.devices()).unwrap_or_default();
        found.iter().filter(|d| d.confirmed && kind_of(&d.device) != "web" && way_to(d).is_some())
            .map(|d| Near { id: d.device.fingerprint.clone(), name: clean_name(&d.device.alias), kind: kind_of(&d.device) }).collect()
    }
    async fn meet(self: Arc<Self>, mut found: mpsc::Receiver<DiscoveryEvent>) {
        while let Some(event) = found.recv().await {
            if matches!(event, DiscoveryEvent::Discovered { .. } | DiscoveryEvent::Updated { .. }) { (self.tell)(Told::Devices { devices: self.devices() }); }
        }
    }

    // ---- the files to send ----

    pub fn items(&self) -> Vec<Shown> { self.lock().items.iter().filter(|i| i.whole).map(|i| i.shown.clone()).collect() }
    /// Files the owner chose in this device's own file window.
    pub fn add_paths(&self, paths: Vec<PathBuf>) -> Result<Vec<Shown>, String> {
        let mut refused = None;
        for path in paths {
            let size = match std::fs::metadata(&path) { Ok(meta) if meta.is_file() => meta.len(), _ => { refused = Some("One of those is not a file that can be read."); continue; } };
            if crate::agent_tools::path_is_sensitive(&path) { refused = Some("Aegis refused: that file holds keys or passwords of this device."); continue; }
            let mut inner = self.lock();
            if inner.items.iter().any(|i| i.path == path) { continue; }
            if inner.items.len() >= MAX_FILES { refused = Some("That is the most files for one time."); break; }
            let name = safe_name(&path.file_name().unwrap_or_default().to_string_lossy());
            inner.items.push(Item { shown: Shown { id: uuid::Uuid::new_v4().to_string(), program: false, name, size }, path, ours: false, whole: true });
        }
        match refused { Some(why) => Err(why.into()), None => Ok(self.items()) }
    }
    /// A file from the window, in pieces. The first piece has no id and gets one back.
    pub fn add_piece(&self, id: Option<String>, name: &str, data: &str, last: bool) -> Result<String, String> {
        if data.len() / 4 * 3 > MAX_PIECE + 3 { return Err("That piece is too large.".into()); }
        let bytes = base64::engine::general_purpose::STANDARD.decode(data).map_err(|_| "The file could not be read.".to_string())?;
        let id = match id {
            Some(id) => id,
            None => {
                let id = uuid::Uuid::new_v4().to_string();
                let path = make_new(&self.copies, &id).map_err(|_| "There is no room for a copy of that file.".to_string())?;
                let mut inner = self.lock();
                if inner.open.is_none() { let _ = std::fs::remove_file(&path); return Err(CLOSED.into()); }
                if inner.items.len() >= MAX_FILES { let _ = std::fs::remove_file(&path); return Err("That is the most files for one time.".into()); }
                inner.items.push(Item { shown: Shown { id: id.clone(), name: safe_name(name), size: 0, program: false }, path, ours: true, whole: false });
                id
            }
        };
        let (path, size) = self.lock().items.iter().find(|i| i.ours && !i.whole && i.shown.id == id).map(|i| (i.path.clone(), i.shown.size)).ok_or("That file is no longer in the list.")?;
        let size = size + bytes.len() as u64;
        let room = size <= MAX_COPY && fs4::available_space(&self.copies).map_or(true, |free| free > SPARE + bytes.len() as u64);
        let wrote = room && std::fs::OpenOptions::new().append(true).open(&path).and_then(|mut file| file.write_all(&bytes)).is_ok();
        if !wrote { self.remove(&id); return Err(if room { "That file could not be copied." } else { "There is no room for a copy of that file." }.into()); }
        if let Some(item) = self.lock().items.iter_mut().find(|i| i.shown.id == id) { item.shown.size = size; item.whole = last; }
        Ok(id)
    }
    pub fn remove(&self, id: &str) {
        let gone = { let mut inner = self.lock(); inner.items.iter().position(|i| i.shown.id == id).map(|at| inner.items.remove(at)) };
        if let Some(item) = gone.filter(|i| i.ours) { let _ = std::fs::remove_file(item.path); }
    }
    /// The bytes of a picture the owner chose to send, or of one that just arrived. Nothing else is read for the page.
    pub fn look(&self, id: &str) -> Result<Vec<u8>, String> {
        let path = {
            let inner = self.lock();
            inner.items.iter().find(|i| i.whole && i.shown.id == id && is_picture(&i.shown.name)).map(|i| i.path.clone())
                .or_else(|| inner.looks.iter().find(|l| l.id == id).map(|l| l.path.clone()))
        }.ok_or("There is no picture to show.")?;
        let size = std::fs::metadata(&path).map_err(|_| "There is no picture to show.".to_string())?.len();
        if size > MAX_LOOK { return Err("That picture is too large to show here.".into()); }
        std::fs::read(&path).map_err(|_| "There is no picture to show.".into())
    }
    /// Pictures of an earlier transfer are let go when the next one begins.
    fn forget_looks(&self) {
        let old = std::mem::take(&mut self.lock().looks);
        for look in old.into_iter().filter(|l| l.ours) { let _ = std::fs::remove_file(look.path); }
    }
    fn offered(&self) -> (HashMap<String, FileDto>, HashMap<String, PathBuf>) {
        let inner = self.lock();
        inner.items.iter().filter(|i| i.whole).map(|item| {
            let id = item.shown.id.clone();
            // A file from the PC may have grown since it was chosen; a wrong size breaks the transfer.
            let size = std::fs::metadata(&item.path).map_or(item.shown.size, |m| m.len());
            ((id.clone(), FileDto { id: id.clone(), file_name: item.shown.name.clone(), size, file_type: mime_of(&item.shown.name).into(), sha256: None, preview: None,
                metadata: if item.ours { None } else { FileMetadata::from_path(&item.path) } }), (id, item.path.clone()))
        }).unzip()
    }

    // ---- sending ----

    /// How it ended, in a word the page knows: sent, part, no, busy, pin, lost, stopped.
    pub async fn send(self: &Arc<Self>, device: &str, pin: Option<String>) -> Result<&'static str, String> {
        let who = self.who().await?;
        let (discovery, port) = self.lock().open.as_ref().map(|o| (o.discovery.clone(), o.port)).ok_or(CLOSED)?;
        let found = discovery.device_by_fingerprint(device).filter(|d| d.confirmed).ok_or("That device is no longer there.")?;
        let way = way_to(&found).ok_or("That device is not on your own Wi-Fi.")?;
        let (files, paths) = self.offered();
        if files.is_empty() { return Err("Choose a file first.".into()); }
        let stop = CancellationToken::new();
        {
            let mut inner = self.lock();
            if inner.going.is_some() { return Err("Something is still being sent.".into()); }
            inner.going = Some(Going { stop: stop.clone(), host: way.host.clone(), session: None });
        }
        let ended = self.send_to(&who, port, &found, &way, files, paths, pin, stop, &discovery).await;
        self.lock().going = None;
        Ok(ended)
    }
    #[allow(clippy::too_many_arguments)]
    async fn send_to(self: &Arc<Self>, who: &SelfSignedCert, port: u16, found: &StatefulDevice, way: &HttpChannel, files: HashMap<String, FileDto>, paths: HashMap<String, PathBuf>, pin: Option<String>, stop: CancellationToken, discovery: &DiscoveryHandle) -> &'static str {
        // Over HTTPS the certificate that was seen when the device was found must answer now too.
        let pinned = (way.protocol == ProtocolType::Https).then(|| found.device.fingerprint.clone());
        let Ok(client) = LsHttpClientV2::try_new(&who.private_key_pem, &who.certificate_pem, pinned, None) else { return "lost" };
        let ask = client.prepare_upload(way.protocol, &way.host, way.port, None, PrepareUploadRequestDtoV2 { info: self.info(port, &who.fingerprint), files: files.clone() }, pin.as_deref(), stop.clone()).await;
        if let Err(e) = &ask { if e.is_unreachable() { discovery.report_outbound(&found.device.fingerprint, DeviceChannel::Http(way.clone()), Err(String::new())); } }
        let answer = match ask {
            Ok(answer) => answer,
            Err(ClientError::Cancelled) => return "stopped",
            Err(ClientError::StatusCode(e)) => return match e.status { 401 => "pin", 403 => "no", 409 => "busy", 429 => "tries", _ => "lost" },
            Err(_) => return "lost",
        };
        let Some(answer) = answer.response.filter(|a| !a.session_id.is_empty() && !a.files.is_empty()) else { return "no" };
        if let Some(going) = self.lock().going.as_mut() { going.session = Some(answer.session_id.clone()); }
        let mut wanted: Vec<(&FileDto, &String)> = answer.files.iter().filter_map(|(id, token)| Some((files.get(id)?, token))).collect();
        wanted.sort_by(|a, b| a.0.file_name.cmp(&b.0.file_name));
        let total = wanted.iter().map(|(f, _)| f.size).sum();
        (self.tell)(Told::Going { done: 0, total });
        let mut done = 0u64;
        for (file, token) in &wanted {
            let core = self.clone(); let mut sent = 0u64; let mut told = Instant::now();
            let body = futures_util::StreamExt::map(FileContent::Path(paths[&file.id].clone()).into_stream(), move |piece| {
                if let Ok(bytes) = &piece { sent += bytes.len() as u64; if told.elapsed() > TELL_EVERY { told = Instant::now(); (core.tell)(Told::Going { done: done + sent, total }); } }
                piece
            });
            match client.upload(way.protocol, &way.host, way.port, None, &answer.session_id, &file.id, token, localsend::reqwest::Body::wrap_stream(body), stop.clone()).await {
                Ok(()) => { done += file.size; (self.tell)(Told::Going { done, total }); }
                Err(e) => {
                    let _ = tokio::time::timeout(Duration::from_secs(3), client.cancel(way.protocol, &way.host, way.port, &answer.session_id)).await;
                    return if matches!(e, ClientError::Cancelled) { "stopped" } else { "lost" };
                }
            }
        }
        if wanted.len() < files.len() { "part" } else { "sent" }
    }
    /// Stops whatever is on its way, in either direction.
    pub async fn stop(&self) {
        let (going, coming, asked) = { let mut inner = self.lock(); (inner.going.as_ref().map(|g| g.stop.clone()), inner.coming.take(), inner.asked.take()) };
        if let Some(going) = going { going.cancel(); }
        if let Some(asked) = asked { let _ = asked.decide.send(PrepareUploadDecisionV2::Decline); }
        let Some(coming) = coming else { return };
        let servers: Vec<_> = { let inner = self.lock(); inner.open.iter().map(|o| o.server.clone()).chain(inner.link.iter().map(|l| l.server.clone())).collect() };
        for server in servers { server.cancel_v2_session(&coming.session).await; }
        (self.tell)(Told::Came { name: coming.name, files: coming.kept, failed: coming.failed, stopped: true, link: coming.link });
        // Without this the other side notices only when its next piece is refused.
        if let (Some(back), Ok(who)) = (coming.back, self.who().await) {
            let pinned = (back.protocol == ProtocolType::Https).then(|| back.fingerprint.clone());
            if let Ok(client) = LsHttpClientV2::try_new(&who.private_key_pem, &who.certificate_pem, pinned, Some(Duration::from_secs(3))) { let _ = client.cancel(back.protocol, &back.host, back.port, &coming.session).await; }
        }
    }

    // ---- receiving ----

    async fn hear(self: Arc<Self>, mut events: mpsc::Receiver<ServerEventV2>, link: bool) {
        while let Some(event) = events.recv().await {
            match event {
                // The link's server speaks plain HTTP, so what a device says about itself there proves nothing.
                ServerEventV2::Register { ip, info } => if !link && is_own_network(ip.ip) {
                    let discovery = self.lock().open.as_ref().map(|o| o.discovery.clone());
                    if let Some(discovery) = discovery {
                        discovery.observe_inbound(DiscoveredDevice { alias: info.alias, version: info.version, device_model: info.device_model, device_type: info.device_type, fingerprint: info.fingerprint, download: info.download,
                            channel: DeviceChannel::Http(HttpChannel { host: ip.to_string(), port: info.port, protocol: info.protocol }) }).await;
                    }
                },
                ServerEventV2::PrepareUpload { session_id, ip, info, sender_fingerprint, files, decision_tx } => {
                    if decision_tx.is_closed() { continue; }
                    if !is_own_network(ip.ip) || files.is_empty() || files.len() > MAX_FILES { let _ = decision_tx.send(PrepareUploadDecisionV2::Decline); continue; }
                    let name = if link { String::new() } else { clean_name(&info.alias) };
                    if let Some(text) = message_of(&files).filter(|_| !link) {
                        let text: String = text.chars().filter(|c| !c.is_control() || matches!(c, '\n' | '\t')).collect();
                        let _ = decision_tx.send(PrepareUploadDecisionV2::Accept(HashSet::new()));
                        (self.tell)(Told::Message { name, text }); continue;
                    }
                    if !self.has_room(total_of(&files)) { let _ = decision_tx.send(PrepareUploadDecisionV2::Decline); (self.tell)(Told::Full { name }); continue; }
                    let back = Target { host: ip.to_string(), port: info.port, protocol: info.protocol, fingerprint: sender_fingerprint.unwrap_or(info.fingerprint) };
                    if link {
                        // One at a time, over both ways in.
                        if self.lock().coming.is_some() { let _ = decision_tx.send(PrepareUploadDecisionV2::Decline); continue; }
                        self.begin(session_id, name, None, files, decision_tx);
                        continue;
                    }
                    let mut shown: Vec<Shown> = files.values().map(|f| { let name = safe_name(&f.file_name); Shown { id: f.id.clone(), program: is_program(&name), name, size: f.size } }).collect();
                    // Programs first, then the largest: what matters for a yes or no is never hidden below.
                    shown.sort_by(|a, b| b.program.cmp(&a.program).then(b.size.cmp(&a.size)));
                    let (count, total) = (shown.len(), total_of(&files)); shown.truncate(20);
                    self.lock().asked = Some(Asked { session: session_id.clone(), name: name.clone(), back, files, decide: decision_tx });
                    (self.tell)(Told::Ask { session: session_id, name, files: shown, count, total });
                }
                ServerEventV2::FileUpload { session_id, file_id, file, target_tx } => self.clone().take_file(session_id, file_id, file, target_tx),
                ServerEventV2::SessionEnd { session_id, reason } => {
                    if let Some(coming) = self.lock().coming.as_mut().filter(|c| c.session == session_id) { coming.ended = Some(reason == SessionEndReasonV2::Cancelled); }
                    self.finish();
                }
                ServerEventV2::PrepareUploadAborted { session_id } => {
                    let mut inner = self.lock();
                    if inner.asked.as_ref().is_some_and(|a| a.session == session_id) { inner.asked = None; drop(inner); (self.tell)(Told::Gone { session: session_id }); }
                }
                ServerEventV2::CancelReceived { ip, session_id } => if let Some(going) = &self.lock().going {
                    if going.session.as_deref() == Some(&session_id) && going.host == ip.to_string() { going.stop.cancel(); }
                },
                ServerEventV2::ListenerFailed { .. } => (self.tell)(Told::Stopped),
            }
        }
    }
    fn has_room(&self, total: u64) -> bool {
        let folder = match &self.into { Into::Folder(folder) => folder.clone(), Into::PhoneDownloads => self.copies.parent().map(Path::to_path_buf).unwrap_or_default() };
        fs4::available_space(folder).map_or(true, |free| free > total.saturating_add(SPARE))
    }
    fn begin(&self, session: String, name: String, back: Option<Target>, files: HashMap<String, FileDto>, decide: oneshot::Sender<PrepareUploadDecisionV2>) {
        let total = total_of(&files); let ids = files.keys().cloned().collect();
        self.forget_looks();
        self.lock().coming = Some(Coming { session, name: name.clone(), link: back.is_none(), back, files, total, kept: Vec::new(), failed: 0, finished: 0, running: HashMap::new(), ended: None, told: Instant::now() });
        if decide.send(PrepareUploadDecisionV2::Accept(ids)).is_err() { self.lock().coming = None; } else { (self.tell)(Told::Coming { name, done: 0, total }); }
    }
    pub fn answer(&self, session: &str, yes: bool) -> bool {
        let asked = { let mut inner = self.lock(); if inner.asked.as_ref().is_some_and(|a| a.session == session) { inner.asked.take() } else { None } };
        let Some(asked) = asked else { return false };
        if yes && self.lock().coming.is_none() { self.begin(asked.session, asked.name, Some(asked.back), asked.files, asked.decide); true } else { let _ = asked.decide.send(PrepareUploadDecisionV2::Decline); !yes }
    }
    fn take_file(self: Arc<Self>, session: String, id: String, file: FileDto, target: oneshot::Sender<FileUploadTarget>) {
        let name = safe_name(&file.file_name);
        let folder = match &self.into { Into::Folder(folder) => folder.clone(), Into::PhoneDownloads => self.copies.clone() };
        let progress = Arc::new(AtomicU64::new(0));
        // An unknown session: letting go of `target` refuses the file.
        match self.lock().coming.as_mut().filter(|c| c.session == session) { Some(coming) => { coming.running.insert(id.clone(), progress.clone()); } None => return }
        tokio::spawn(async move {
            let saved = match make_new(&folder, &name) { Ok(path) => self.clone().write_file(path, &name, progress, target).await, Err(_) => None };
            {
                let mut inner = self.lock();
                let Inner { coming, looks, .. } = &mut *inner;
                let Some(coming) = coming.as_mut().filter(|c| c.session == session) else {
                    if let Some((_, path)) = saved.filter(|_| self.keeps_copies()) { let _ = std::fs::remove_file(path); }
                    return;
                };
                coming.running.remove(&id);
                match saved {
                    Some((name, path)) => {
                        let size = coming.files.get(&id).map_or(0, |f| f.size);
                        let shown = Shown { id: uuid::Uuid::new_v4().to_string(), program: is_program(&name), name, size };
                        let ours = self.keeps_copies();
                        if looks.len() < LOOKS && size <= MAX_LOOK && is_picture(&shown.name) { looks.push(Look { id: shown.id.clone(), path, ours }); }
                        else if ours { let _ = std::fs::remove_file(path); }
                        coming.kept.push(shown); coming.finished += size;
                    }
                    None => coming.failed += 1,
                }
            }
            self.progress(true); self.finish();
        });
    }
    /// On a phone what comes in is a copy of ours first, and goes from there to its Downloads.
    fn keeps_copies(&self) -> bool { matches!(self.into, Into::PhoneDownloads) }
    /// The name it was kept under and where it can be read, or None. A file that did not arrive whole is taken away again.
    async fn write_file(self: Arc<Self>, path: PathBuf, name: &str, progress: Arc<AtomicU64>, target: oneshot::Sender<FileUploadTarget>) -> Option<(String, PathBuf)> {
        let (progress_tx, mut progress_rx) = mpsc::channel::<u64>(16);
        let (result_tx, result_rx) = oneshot::channel();
        let _ = target.send(FileUploadTarget::Path { path: path.clone(), result_tx, progress_tx: Some(progress_tx) });
        // The writer holds the progress channel until it is done, so nothing makes the file again after it was removed.
        let (result, ()) = tokio::join!(result_rx, async { while let Some(bytes) = progress_rx.recv().await { progress.store(bytes, Ordering::Relaxed); self.progress(false); } });
        if !matches!(result, Ok(Ok(()))) { let _ = tokio::fs::remove_file(&path).await; return None; }
        match &self.into {
            Into::Folder(_) => { mark_from_outside(&path); Some((path.file_name()?.to_string_lossy().into_owned(), path)) }
            Into::PhoneDownloads => {
                let kept = name.to_string(); let from = path.clone();
                let done = tokio::task::spawn_blocking(move || to_phone_downloads(&kept, &from)).await.unwrap_or(false);
                if !done { let _ = tokio::fs::remove_file(&path).await; }
                done.then(|| (name.to_string(), path))
            }
        }
    }
    fn progress(&self, now: bool) {
        let told = { let mut inner = self.lock(); inner.coming.as_mut().filter(|c| now || c.told.elapsed() > TELL_EVERY).map(|c| { c.told = Instant::now(); Told::Coming { name: c.name.clone(), done: c.finished + c.running.values().map(|p| p.load(Ordering::Relaxed)).sum::<u64>(), total: c.total } }) };
        if let Some(told) = told { (self.tell)(told); }
    }
    fn finish(&self) {
        let done = { let mut inner = self.lock(); if inner.coming.as_ref().is_some_and(|c| c.ended.is_some() && c.running.is_empty()) { inner.coming.take() } else { None } };
        if let Some(c) = done { (self.tell)(Told::Came { name: c.name, files: c.kept, failed: c.failed, stopped: c.ended == Some(true), link: c.link }); }
    }

    // ---- a link for a browser ----

    /// `give` offers the chosen files, otherwise the page takes files in.
    pub async fn link(self: &Arc<Self>, give: bool, words: &HashMap<String, String>, port: u16) -> Result<Link, String> {
        let _turn = self.turn.lock().await;
        if self.lock().open.is_none() { return Err(CLOSED.into()); }
        let ip = own_address().ok_or("This device is not on a Wi-Fi or home network right now.")?;
        self.stop_link().await;
        let who = self.who().await?; let code = new_code()?;
        let (event_tx, event_rx) = mpsc::channel(64); let (web_tx, web_rx) = mpsc::channel(64);
        let (files, paths) = if give { self.offered() } else { Default::default() };
        if give && files.is_empty() { return Err("Choose a file first.".into()); }
        let config = |files: HashMap<String, FileDto>| {
            let pages = WebPages { download_html: Some(page(GIVE_PAGE, &self.name(), words)), upload_html: Some(page(TAKE_PAGE, &self.name(), words)), error_403_html: None };
            WebConfig { mode: if give { WebMode::Download(WebDownloadConfig { files, pin: Some(code.clone()), event_tx: web_tx.clone() }) } else { WebMode::Upload }, i18n: Default::default(), pages }
        };
        let v2 = || (!give).then(|| ServerConfigV2 { pin: Some(code.clone()), verify_checksums: true, event_tx: event_tx.clone() });
        let (mut stop, mut stopped) = oneshot::channel();
        let mut server = start_with_port(port, None, self.client_info(&who), None, v2(), config(files.clone()), stopped).await;
        if server.is_err() { (stop, stopped) = oneshot::channel(); server = start_with_port(0, None, self.client_info(&who), None, v2(), config(files), stopped).await; }
        let server = Arc::new(server.map_err(|_| "This device does not let Athena listen on the Wi-Fi.".to_string())?);
        let address = format!("http://{ip}:{}/", server.port());
        self.lock().link = Some(LinkOpen { stop, server });
        if give { tokio::spawn(self.clone().give(web_rx, paths)); } else { tokio::spawn(self.clone().hear(event_rx, true)); }
        Ok(Link { address, code })
    }
    async fn give(self: Arc<Self>, mut events: mpsc::Receiver<WebDownloadEvent>, paths: HashMap<String, PathBuf>) {
        while let Some(event) = events.recv().await {
            match event {
                // Who gets here gave the code that is on the owner's screen.
                WebDownloadEvent::PrepareDownload { ip, decision_tx, .. } => { let _ = decision_tx.send(is_own_network(ip.ip)); }
                WebDownloadEvent::FileDownload { file_id, file, content_tx, .. } => if let Some(path) = paths.get(&file_id) {
                    if content_tx.send(FileContent::Path(path.clone())).is_ok() { (self.tell)(Told::Fetched { file: file.file_name }); }
                },
            }
        }
    }
    async fn stop_link(&self) {
        let (link, coming) = { let mut inner = self.lock(); let coming = if inner.coming.as_ref().is_some_and(|c| c.link) { inner.coming.take() } else { None }; (inner.link.take(), coming) };
        if let Some(link) = link { let _ = link.stop.send(()); let _ = tokio::time::timeout(Duration::from_secs(3), link.server.wait_stopped()).await; }
        if let Some(c) = coming { (self.tell)(Told::Came { name: c.name, files: c.kept, failed: c.failed, stopped: true, link: true }); }
    }
    pub async fn close_link(&self) { let _turn = self.turn.lock().await; self.stop_link().await; }
}

fn device_type() -> DeviceType { if cfg!(target_os = "android") { DeviceType::Mobile } else { DeviceType::Desktop } }
fn to_phone_downloads(name: &str, from: &Path) -> bool {
    #[cfg(target_os = "android")]
    { std::fs::File::open(from).ok().and_then(|mut file| crate::android_hexagon::save_download_from(name, mime_of(name), &mut file)).is_some() }
    #[cfg(not(target_os = "android"))]
    { let _ = (name, from); false }
}

// ---- commands ----

pub struct NearShare(pub Arc<NearCore>);
#[derive(Serialize)]
pub struct Opened { name: String, devices: Vec<Near>, files: Vec<Shown>, on_wifi: bool }

pub fn manage(app: &tauri::AppHandle) {
    use tauri::{Emitter, Manager};
    let copies = app.path().app_cache_dir().unwrap_or_else(|_| std::env::temp_dir()).join("athena-send-files");
    #[cfg(target_os = "android")]
    let into = Into::PhoneDownloads;
    #[cfg(not(target_os = "android"))]
    let into = Into::Folder(app.path().download_dir().or_else(|_| app.path().home_dir()).unwrap_or_else(|_| copies.clone()));
    // Asked for when it is needed: a phone answers only once its window is there.
    let named = Box::new(|| {
        #[cfg(target_os = "android")]
        { crate::android_hexagon::phone_name().map_or_else(own_name, |name| clean_name(&name)) }
        #[cfg(not(target_os = "android"))]
        own_name()
    });
    let handle = app.clone();
    app.manage(NearShare(NearCore::new(copies, into, named, Box::new(move |told| { let _ = handle.emit_to("main", "near-share", told); }))));
}

type Core<'a> = tauri::State<'a, NearShare>;

#[tauri::command]
pub async fn near_open(near: Core<'_>) -> Result<Opened, String> {
    near.0.open(DEFAULT_PORT).await?;
    Ok(Opened { name: near.0.name(), devices: near.0.devices(), files: near.0.items(), on_wifi: own_address().is_some() })
}
#[tauri::command]
pub async fn near_close(near: Core<'_>) -> Result<(), String> { near.0.close().await; Ok(()) }
#[tauri::command]
pub async fn near_find(near: Core<'_>) -> Result<(), String> { near.0.find(); Ok(()) }
/// This PC's own file window. The page never learns where the files are.
#[tauri::command]
pub async fn near_pick(app: tauri::AppHandle, near: Core<'_>) -> Result<Vec<Shown>, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    { let _ = (app, near); Err("Choose the files on the page.".into()) }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let core = near.0.clone();
        tauri::async_runtime::spawn_blocking(move || {
            let _turn = crate::file_window::turn()?;
            let picked = crate::file_window::ask(&app, "Choose files to send").blocking_pick_files().unwrap_or_default();
            core.add_paths(picked.into_iter().filter_map(|p| p.into_path().ok()).collect())
        }).await.map_err(|_| "Choosing was interrupted".to_string())?
    }
}
#[tauri::command]
pub async fn near_add(near: Core<'_>, id: Option<String>, name: String, data: String, last: bool) -> Result<String, String> {
    let core = near.0.clone();
    tauri::async_runtime::spawn_blocking(move || core.add_piece(id, &name, &data, last)).await.map_err(|_| "The file could not be read.".to_string())?
}
#[tauri::command]
pub async fn near_remove(near: Core<'_>, id: String) -> Result<Vec<Shown>, String> { near.0.remove(&id); Ok(near.0.items()) }
#[tauri::command]
pub async fn near_files(near: Core<'_>) -> Result<Vec<Shown>, String> { Ok(near.0.items()) }
/// A picture of the list, for the page to draw small.
#[tauri::command]
pub async fn near_look(near: Core<'_>, id: String) -> Result<tauri::ipc::Response, String> {
    let core = near.0.clone();
    tauri::async_runtime::spawn_blocking(move || core.look(&id)).await.map_err(|_| "There is no picture to show.".to_string())?.map(tauri::ipc::Response::new)
}
#[tauri::command]
pub async fn near_send(near: Core<'_>, device: String, pin: Option<String>) -> Result<&'static str, String> { near.0.send(&device, pin).await }
#[tauri::command]
pub async fn near_answer(near: Core<'_>, session: String, yes: bool) -> Result<bool, String> { Ok(near.0.answer(&session, yes)) }
#[tauri::command]
pub async fn near_stop(near: Core<'_>) -> Result<(), String> { near.0.stop().await; Ok(()) }
#[tauri::command]
pub async fn near_link(near: Core<'_>, give: bool, words: HashMap<String, String>) -> Result<Link, String> { near.0.link(give, &words, LINK_PORT).await }
#[tauri::command]
pub async fn near_link_close(near: Core<'_>) -> Result<(), String> { near.0.close_link().await; Ok(()) }

#[cfg(test)]
#[path = "near_share_tests.rs"]
mod tests;
