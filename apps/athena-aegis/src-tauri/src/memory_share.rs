//! MEMORY-SHARE-1: one Athena on the owner's own devices.
//!
//! A PC and a phone hand each other Athena's memory notes directly over
//! the owner's own network. There is no account, server, relay or cloud.
//!
//! This file is the private link only. It carries one opaque JSON
//! document each way; what the document means, how two copies merge and
//! which notes are refused is decided in ui/memory-share.mjs, where every
//! received note meets the same screens as a typed one. Notes are
//! screened again natively (persona.rs) before the model ever reads one.
//!
//! The rules:
//! - Off until used. No port is opened until the owner asks for a code or
//!   has a connected device, and it closes when the last one is removed.
//! - Own network only. Connections to or from a public address are refused.
//! - Connecting devices needs a one-time code read off one screen and
//!   typed on the other. It works once, for five minutes, and closes
//!   after five wrong tries.
//! - Every connection is a Noise XX handshake (snow: X25519,
//!   ChaCha20-Poly1305, BLAKE2s). The code is stretched and mixed in as
//!   the pre-shared key when connecting (XXpsk3); after that each side
//!   accepts only the exact device key it stored.
//! - Logs and errors never contain notes, codes or keys.

use pbkdf2::pbkdf2_hmac;
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use snow::{Builder, HandshakeState, TransportState};
use std::{
    net::{IpAddr, Ipv4Addr, SocketAddr, SocketAddrV4},
    path::{Path, PathBuf},
    sync::{Arc, Mutex, MutexGuard},
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream, UdpSocket},
    sync::Semaphore,
    time::timeout,
};
use tokio_util::sync::CancellationToken;

/// The same number for TCP (the link) and UDP (finding each other).
pub const PORT: u16 = 48_210;
const MAGIC: &[u8; 5] = b"ATHM1";
const QUERY: &[u8; 5] = b"ATHQ1";
const REPLY: &[u8; 5] = b"ATHR1";
const PAIR: u8 = b'P';
const SHARE: u8 = b'S';
/// PC-BRAIN-1: a connected device asks for the brain of this one (pc_brain.rs).
const BRAIN: u8 = b'B';
const PAIR_PATTERN: &str = "Noise_XXpsk3_25519_ChaChaPoly_BLAKE2s";
const SHARE_PATTERN: &str = "Noise_XX_25519_ChaChaPoly_BLAKE2s";
/// 1,000 notes of 200 characters plus forget records fit well inside this.
pub const MAX_DOCUMENT_BYTES: usize = 1024 * 1024;
const MAX_DEVICES: usize = 8;
const MAX_NAME_CHARS: usize = 40;
const CODE_TTL: Duration = Duration::from_secs(300);
const MAX_WRONG_CODES: u8 = 5;
const CONNECT_TIMEOUT: Duration = Duration::from_secs(4);
const TALK_TIMEOUT: Duration = Duration::from_secs(20);
const EVERY: Duration = Duration::from_secs(60);
const NOISE_MAX: usize = 65_535;
const NOISE_TAG: usize = 16;
// No I, L, O, 0 or 1: the code is read off one screen and typed on another.
const CODE_ALPHABET: &[u8; 31] = b"ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_CHARS: usize = 12;
// Twelve characters are 59 bits; stretching makes guessing a recorded
// attempt hopeless inside the five minutes the code lives.
#[cfg(not(test))]
const CODE_ROUNDS: u32 = 210_000;
#[cfg(test)]
const CODE_ROUNDS: u32 = 1_000;

const NOT_CONNECTED: &str = "The other device no longer shares with this one. Remove it here, then connect again.";
const NOT_FOUND: &str = "Your other device was not found. Check that both are on the same Wi-Fi with Athena open, or type the address shown under the code.";
const WRONG_CODE: &str = "That code did not work. Check it, or show a new one on the other device.";
const LINK_LOST: &str = "The connection to your other device was interrupted. Try again.";
const SAVE_FAILED: &str = "This device could not save the connection.";

#[derive(Clone, Serialize, Deserialize)]
struct Device {
    key: String,
    name: String,
    address: String,
    #[serde(default)]
    last_shared_ms: u64,
    #[serde(skip)]
    problem: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct Saved {
    v: u8,
    private_key: String,
    public_key: String,
    devices: Vec<Device>,
    /// PC-BRAIN-1: the owner lets connected devices use the brain here.
    #[serde(default)]
    lends_brain: bool,
    /// The key of the device whose brain this one uses, or empty.
    #[serde(default)]
    brain_from: String,
}

struct Pairing {
    code: String,
    key: [u8; 32],
    expires: Instant,
    wrong: u8,
}

struct Running {
    stop: CancellationToken,
    port: u16,
}

struct Inner {
    file: Option<PathBuf>,
    private_key: Vec<u8>,
    public_key: Vec<u8>,
    devices: Vec<Device>,
    lends_brain: bool,
    brain_from: String,
    document: Option<Arc<String>>,
    pairing: Option<Pairing>,
    running: Option<Running>,
    problem: Option<String>,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct DeviceView {
    pub id: String,
    pub name: String,
    pub last_shared_ms: u64,
    pub problem: Option<String>,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct CodeView {
    pub code: String,
    pub address: Option<String>,
    pub seconds_left: u64,
}

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct ShareStatus {
    pub devices: Vec<DeviceView>,
    pub code: Option<CodeView>,
    pub problem: Option<String>,
    /// PC-BRAIN-1: lent out here; whose is used here; why it is not used now.
    pub lends_brain: bool,
    pub brain_from: Option<String>,
    pub brain_problem: Option<&'static str>,
}

pub enum ShareEvent {
    Status(ShareStatus),
    Received { device: String, document: String },
}

type Listener = Box<dyn Fn(ShareEvent) + Send + Sync>;

pub struct ShareCore {
    inner: Mutex<Inner>,
    // One exchange at a time keeps two eager devices from talking over each other.
    outgoing: tokio::sync::Mutex<()>,
    // Opening and closing the port, apart from the above so a code shows
    // at once even while an absent device is being looked for.
    opening: tokio::sync::Mutex<()>,
    listener: Listener,
    lender: std::sync::OnceLock<crate::pc_brain::Lender>,
    name: String,
    tcp_port: u16,
    udp_port: u16,
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn unhex(text: &str) -> Option<Vec<u8>> {
    if text.len() != 64 || !text.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    (0..64).step_by(2).map(|i| u8::from_str_radix(&text[i..i + 2], 16).ok()).collect()
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64)
}

pub(crate) fn clean_name(name: &str) -> String {
    let flat: String = name.chars()
        .filter(|c| !c.is_control() && !matches!(*c, '\u{ad}' | '\u{200b}'..='\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{2069}' | '\u{feff}'))
        .collect();
    let short: String = flat.trim().chars().take(MAX_NAME_CHARS).collect();
    if short.is_empty() { "Device".into() } else { short }
}

pub fn own_name() -> String {
    #[cfg(target_os = "android")]
    { "Phone".into() }
    #[cfg(not(target_os = "android"))]
    { clean_name(&std::env::var("COMPUTERNAME").unwrap_or_else(|_| "PC".into())) }
}

/// The owner's own network: private, link-local or this machine itself.
fn is_own_network(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => v4.is_private() || v4.is_link_local() || v4.is_loopback(),
        IpAddr::V6(_) => false, // the link listens on IPv4 only
    }
}

fn new_code() -> Result<String, String> {
    let mut code = String::with_capacity(CODE_CHARS);
    while code.len() < CODE_CHARS {
        let mut byte = [0u8; 1];
        getrandom::fill(&mut byte).map_err(|_| "This device could not make a secure code.".to_string())?;
        // 248 is the largest multiple of 31 in a byte: no letter is favoured.
        if byte[0] < 248 {
            code.push(CODE_ALPHABET[(byte[0] % 31) as usize] as char);
        }
    }
    Ok(code)
}

fn read_code(typed: &str) -> Option<String> {
    let code: String = typed.chars().filter(|c| !c.is_whitespace() && *c != '-').map(|c| c.to_ascii_uppercase()).collect();
    (code.len() == CODE_CHARS && code.bytes().all(|b| CODE_ALPHABET.contains(&b))).then_some(code)
}

fn show_code(code: &str) -> String {
    format!("{}-{}-{}", &code[..4], &code[4..8], &code[8..])
}

fn code_key(code: &str) -> [u8; 32] {
    let mut key = [0u8; 32];
    pbkdf2_hmac::<Sha256>(code.as_bytes(), b"athena memory share v1", CODE_ROUNDS, &mut key);
    key
}

/// An address the owner typed: "192.168.1.20" or "192.168.1.20:48210".
fn read_address(typed: &str, port: u16) -> Result<SocketAddr, String> {
    let typed = typed.trim();
    let address = typed.parse::<SocketAddr>().ok()
        .or_else(|| typed.parse::<Ipv4Addr>().ok().map(|ip| SocketAddr::from((ip, port))))
        .ok_or("That address is not readable. It looks like 192.168.1.20.")?;
    if !is_own_network(address.ip()) {
        return Err("That address is not on your own network, so Athena will not connect to it.".into());
    }
    Ok(address)
}

/// The address this device uses on its own network. Connecting a UDP
/// socket only picks a route; nothing is sent.
pub(crate) fn own_address() -> Option<Ipv4Addr> {
    let socket = std::net::UdpSocket::bind((Ipv4Addr::UNSPECIFIED, 0)).ok()?;
    if socket.connect((Ipv4Addr::new(192, 168, 255, 254), 9)).is_ok() {
        if let Ok(SocketAddr::V4(local)) = socket.local_addr() {
            if local.ip().is_private() { return Some(*local.ip()); }
        }
    }
    own_interfaces().first().map(|i| i.0)
}

fn own_interfaces() -> Vec<(Ipv4Addr, Ipv4Addr)> {
    if_addrs::get_if_addrs().unwrap_or_default().into_iter().filter_map(|i| match i.addr {
        if_addrs::IfAddr::V4(v4) if v4.ip.is_private() =>
            Some((v4.ip, v4.broadcast.unwrap_or(Ipv4Addr::BROADCAST))),
        _ => None,
    }).collect()
}

fn new_identity() -> Result<(Vec<u8>, Vec<u8>), String> {
    let pair = Builder::new(SHARE_PATTERN.parse().expect("reviewed pattern"))
        .generate_keypair().map_err(|_| "This device could not make its private key.".to_string())?;
    Ok((pair.private, pair.public))
}

enum Load { Missing, Unreadable, Ready(Saved) }

fn load(file: &Path) -> Load {
    let text = match std::fs::read_to_string(file) {
        Ok(text) => text,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Load::Missing,
        Err(_) => return Load::Unreadable,
    };
    match serde_json::from_str::<Saved>(&text) {
        Ok(saved) if saved.v == 1 && unhex(&saved.private_key).is_some() && unhex(&saved.public_key).is_some()
            && saved.devices.len() <= MAX_DEVICES && saved.devices.iter().all(|d| unhex(&d.key).is_some()) => Load::Ready(saved),
        _ => Load::Unreadable,
    }
}

fn save(file: &Path, inner: &Inner, devices: &[Device]) -> std::io::Result<()> {
    use std::io::Write;
    if let Some(dir) = file.parent() { std::fs::create_dir_all(dir)?; }
    let text = serde_json::to_string(&Saved {
        v: 1, private_key: hex(&inner.private_key), public_key: hex(&inner.public_key), devices: devices.to_vec(),
        lends_brain: inner.lends_brain, brain_from: inner.brain_from.clone(),
    })?;
    let next = file.with_extension("tmp");
    let _ = std::fs::remove_file(&next);
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    { use std::os::unix::fs::OpenOptionsExt; options.mode(0o600); }
    let mut out = options.open(&next)?;
    out.write_all(text.as_bytes())?;
    out.sync_all()?;
    drop(out);
    std::fs::rename(&next, file)
}

// ---- the encrypted link ----

pub(crate) struct Link { pub(crate) stream: TcpStream, noise: TransportState }

pub(crate) type LinkResult<T> = Result<T, ()>;

async fn write_frame(stream: &mut TcpStream, frame: &[u8]) -> LinkResult<()> {
    let size = u16::try_from(frame.len()).map_err(|_| ())?;
    stream.write_all(&size.to_be_bytes()).await.map_err(|_| ())?;
    stream.write_all(frame).await.map_err(|_| ())
}

async fn read_frame(stream: &mut TcpStream) -> LinkResult<Vec<u8>> {
    let mut size = [0u8; 2];
    stream.read_exact(&mut size).await.map_err(|_| ())?;
    let mut frame = vec![0u8; u16::from_be_bytes(size) as usize];
    stream.read_exact(&mut frame).await.map_err(|_| ())?;
    Ok(frame)
}

async fn shake_send(stream: &mut TcpStream, noise: &mut HandshakeState) -> LinkResult<()> {
    let mut frame = [0u8; 256];
    let size = noise.write_message(&[], &mut frame).map_err(|_| ())?;
    write_frame(stream, &frame[..size]).await
}

async fn shake_read(stream: &mut TcpStream, noise: &mut HandshakeState) -> LinkResult<()> {
    let frame = read_frame(stream).await?;
    // Nothing rides a handshake message, so anything extra is refused.
    let mut extra = [0u8; 256];
    if frame.len() > 256 { return Err(()); }
    match noise.read_message(&frame, &mut extra) { Ok(0) => Ok(()), _ => Err(()) }
}

impl Link {
    pub(crate) async fn send(&mut self, message: &[u8]) -> LinkResult<()> {
        if message.len() > MAX_DOCUMENT_BYTES + 4096 { return Err(()); }
        let mut frame = vec![0u8; NOISE_MAX];
        let mut first = (message.len() as u32).to_be_bytes().to_vec();
        let head = message.len().min(NOISE_MAX - NOISE_TAG - 4);
        first.extend_from_slice(&message[..head]);
        let size = self.noise.write_message(&first, &mut frame).map_err(|_| ())?;
        write_frame(&mut self.stream, &frame[..size]).await?;
        for part in message[head..].chunks(NOISE_MAX - NOISE_TAG) {
            let size = self.noise.write_message(part, &mut frame).map_err(|_| ())?;
            write_frame(&mut self.stream, &frame[..size]).await?;
        }
        Ok(())
    }

    async fn part(&mut self) -> LinkResult<Vec<u8>> {
        let frame = read_frame(&mut self.stream).await?;
        let mut plain = vec![0u8; frame.len()];
        let size = self.noise.read_message(&frame, &mut plain).map_err(|_| ())?;
        plain.truncate(size);
        Ok(plain)
    }

    pub(crate) async fn read(&mut self) -> LinkResult<Vec<u8>> {
        let first = self.part().await?;
        let (size, body) = first.split_at_checked(4).ok_or(())?;
        let size = u32::from_be_bytes(size.try_into().map_err(|_| ())?) as usize;
        if size > MAX_DOCUMENT_BYTES + 4096 { return Err(()); }
        let mut message = body.to_vec();
        while message.len() < size {
            let part = self.part().await?;
            if part.is_empty() { return Err(()); }
            message.extend_from_slice(&part);
        }
        if message.len() != size { return Err(()); }
        Ok(message)
    }

    pub(crate) async fn send_json<T: Serialize>(&mut self, value: &T) -> LinkResult<()> {
        self.send(&serde_json::to_vec(value).map_err(|_| ())?).await
    }

    pub(crate) async fn read_json<T: for<'a> Deserialize<'a>>(&mut self) -> LinkResult<T> {
        serde_json::from_slice(&self.read().await?).map_err(|_| ())
    }

    fn other_key(&self) -> LinkResult<Vec<u8>> {
        self.noise.get_remote_static().map(<[u8]>::to_vec).ok_or(())
    }
}

#[derive(Serialize, Deserialize)]
struct Hello { name: String, port: u16 }

#[derive(Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
enum Turn {
    Notes { port: u16, document: String },
    /// The owner removed this device on the other side.
    NotConnected,
    Done,
}

fn prologue(mode: u8) -> [u8; 6] {
    let mut out = [0u8; 6];
    out[..5].copy_from_slice(MAGIC);
    out[5] = mode;
    out
}

fn handshake(mode: u8, private_key: &[u8], psk: Option<&[u8; 32]>, initiator: bool) -> LinkResult<HandshakeState> {
    let pattern = if mode == PAIR { PAIR_PATTERN } else { SHARE_PATTERN };
    let opening = prologue(mode);
    let mut builder = Builder::new(pattern.parse().map_err(|_| ())?)
        .local_private_key(private_key).map_err(|_| ())?
        .prologue(&opening).map_err(|_| ())?;
    if let Some(psk) = psk { builder = builder.psk(3, psk).map_err(|_| ())?; }
    if initiator { builder.build_initiator() } else { builder.build_responder() }.map_err(|_| ())
}

/// A document is opaque here beyond being one bounded JSON object.
fn check_document(document: &str) -> bool {
    document.len() <= MAX_DOCUMENT_BYTES
        && serde_json::from_str::<serde_json::Value>(document).is_ok_and(|v| v.is_object())
}

impl ShareCore {
    pub fn new(file: Option<PathBuf>, listener: Listener) -> Arc<Self> {
        Self::with_ports(file, listener, own_name(), PORT, PORT)
    }

    pub(crate) fn with_ports(file: Option<PathBuf>, listener: Listener, name: String, tcp_port: u16, udp_port: u16) -> Arc<Self> {
        let mut inner = Inner {
            file, private_key: vec![], public_key: vec![], devices: vec![], lends_brain: false, brain_from: String::new(), document: None,
            pairing: None, running: None, problem: None,
        };
        match inner.file.as_deref().map(load) {
            Some(Load::Ready(saved)) => {
                inner.private_key = unhex(&saved.private_key).unwrap_or_default();
                inner.public_key = unhex(&saved.public_key).unwrap_or_default();
                inner.devices = saved.devices;
                (inner.lends_brain, inner.brain_from) = (saved.lends_brain, saved.brain_from);
            }
            Some(Load::Unreadable) => inner.problem = Some(
                "This device could not read its sharing settings. Connect your devices again.".into()),
            Some(Load::Missing) => {}
            None => inner.problem = Some("This device has no place to keep sharing settings.".into()),
        }
        Arc::new(Self {
            inner: Mutex::new(inner), outgoing: tokio::sync::Mutex::new(()), opening: tokio::sync::Mutex::new(()),
            listener, lender: Default::default(), name, tcp_port, udp_port,
        })
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        self.inner.lock().unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    /// The key pair is made the first time it is needed, not at install.
    fn identity(&self) -> Result<Vec<u8>, String> {
        let mut inner = self.lock();
        if inner.private_key.is_empty() {
            (inner.private_key, inner.public_key) = new_identity()?;
        }
        Ok(inner.private_key.clone())
    }

    fn drop_old_code(inner: &mut Inner) {
        if inner.pairing.as_ref().is_some_and(|p| p.expires <= Instant::now()) { inner.pairing = None; }
    }

    pub fn status(&self) -> ShareStatus {
        // Asked first: it takes the same lock.
        let brain_problem = crate::pc_brain::why_not();
        let mut inner = self.lock();
        Self::drop_old_code(&mut inner);
        let port = inner.running.as_ref().map(|r| r.port);
        ShareStatus {
            devices: inner.devices.iter().map(|d| DeviceView {
                id: d.key.clone(), name: d.name.clone(), last_shared_ms: d.last_shared_ms, problem: d.problem.clone(),
            }).collect(),
            code: inner.pairing.as_ref().map(|p| CodeView {
                code: show_code(&p.code),
                address: own_address().zip(port).map(|(ip, port)|
                    if port == PORT { ip.to_string() } else { format!("{ip}:{port}") }),
                seconds_left: p.expires.saturating_duration_since(Instant::now()).as_secs(),
            }),
            problem: inner.problem.clone(),
            lends_brain: inner.lends_brain,
            brain_from: inner.devices.iter().find(|d| d.key == inner.brain_from).map(|d| d.key.clone()),
            brain_problem,
        }
    }

    // ---- PC-BRAIN-1: lending and using a brain ----

    pub fn lender(&self, lender: crate::pc_brain::Lender) { let _ = self.lender.set(lender); }

    /// The connected device whose brain is used here, while it is connected.
    pub fn borrows_from(&self) -> Option<String> {
        let inner = self.lock();
        inner.devices.iter().find(|d| d.key == inner.brain_from).map(|d| d.key.clone())
    }

    pub fn lend_brain(&self, on: bool) -> Result<ShareStatus, String> {
        self.choose(|inner| inner.lends_brain = on)?;
        Ok(self.status())
    }

    pub fn borrow_brain(&self, id: &str) -> Result<ShareStatus, String> {
        if !id.is_empty() && !self.lock().devices.iter().any(|d| d.key == id) { return Err("That device is not connected.".into()); }
        self.choose(|inner| inner.brain_from = id.to_owned())?;
        Ok(self.status())
    }

    /// On disk first, as in `keep`. What could not be saved is not changed.
    fn choose(&self, change: impl FnOnce(&mut Inner)) -> Result<(), String> {
        let mut inner = self.lock();
        let before = (inner.lends_brain, inner.brain_from.clone());
        change(&mut inner);
        let done = inner.file.clone().ok_or(()).and_then(|file| save(&file, &inner, &inner.devices).map_err(|_| ()));
        if done.is_err() { (inner.lends_brain, inner.brain_from) = before; return Err(SAVE_FAILED.into()); }
        Ok(())
    }

    /// A private line to that device for one question, and the device's name.
    pub(crate) async fn brain_link(&self, key: &str) -> LinkResult<(Link, String)> {
        let device = self.lock().devices.iter().find(|d| d.key == key).cloned().ok_or(())?;
        let link = self.reach(device.address.parse().map_err(|_| ())?, BRAIN, &device).await?;
        Ok((link, device.name))
    }

    /// Lent only to a connected device, and only while the owner allows it.
    async fn answer_brain(self: Arc<Self>, stream: TcpStream) -> LinkResult<()> {
        let mut link = timeout(TALK_TIMEOUT, self.meet(stream, BRAIN)).await.map_err(|_| ())??;
        let key = hex(&link.other_key()?);
        let (known, lends) = { let inner = self.lock(); (inner.devices.iter().any(|d| d.key == key), inner.lends_brain) };
        if !known { return link.send_json(&crate::pc_brain::Word::NotConnected).await; }
        crate::pc_brain::lend(link, self.lender.get().filter(|_| lends)).await
    }

    /// The answering side's part of the handshake.
    async fn meet(&self, mut stream: TcpStream, mode: u8) -> LinkResult<Link> {
        let private_key = self.identity().map_err(|_| ())?;
        let mut noise = handshake(mode, &private_key, None, false)?;
        shake_read(&mut stream, &mut noise).await?;
        shake_send(&mut stream, &mut noise).await?;
        shake_read(&mut stream, &mut noise).await?;
        Ok(Link { stream, noise: noise.into_transport_mode().map_err(|_| ())? })
    }

    /// The calling side's part. Anyone but the exact device the owner connected
    /// is dropped here, before this side says who it is or sends a word.
    async fn reach(&self, address: SocketAddr, mode: u8, device: &Device) -> LinkResult<Link> {
        let private_key = self.identity().map_err(|_| ())?;
        let mut stream = Self::open(address, mode).await?;
        let mut noise = handshake(mode, &private_key, None, true)?;
        shake_send(&mut stream, &mut noise).await?;
        shake_read(&mut stream, &mut noise).await?;
        if noise.get_remote_static().map(hex).as_deref() != Some(&device.key) { return Err(()); }
        shake_send(&mut stream, &mut noise).await?;
        Ok(Link { stream, noise: noise.into_transport_mode().map_err(|_| ())? })
    }

    #[cfg(test)]
    pub(crate) fn port_here(&self) -> u16 { self.lock().running.as_ref().unwrap().port }

    fn tell(&self) { (self.listener)(ShareEvent::Status(self.status())); }

    /// Keep `devices` on disk first, then in memory, so the screen never
    /// shows a connection that would be gone after a restart.
    fn keep(&self, change: impl FnOnce(&mut Vec<Device>)) -> Result<(), String> {
        let mut inner = self.lock();
        let mut devices = inner.devices.clone();
        change(&mut devices);
        let file = inner.file.clone().ok_or(SAVE_FAILED)?;
        save(&file, &inner, &devices).map_err(|_| SAVE_FAILED.to_string())?;
        inner.devices = devices;
        Ok(())
    }

    fn remember(&self, key: &[u8], hello: &Hello, ip: IpAddr) -> Result<(), String> {
        if self.lock().public_key == key {
            return Err("That is this same device. Use the code on your other one.".into());
        }
        let device = Device {
            key: hex(key), name: clean_name(&hello.name),
            address: SocketAddr::from((ip, hello.port)).to_string(), last_shared_ms: 0, problem: None,
        };
        if self.lock().devices.iter().filter(|d| d.key != device.key).count() >= MAX_DEVICES {
            return Err(format!("Athena shares with up to {MAX_DEVICES} devices. Remove one first."));
        }
        self.keep(|devices| {
            devices.retain(|d| d.key != device.key);
            devices.push(device);
        })?;
        self.lock().problem = None;
        Ok(())
    }

    fn mark(&self, key: &str, address: Option<SocketAddr>, problem: Option<&str>) {
        let shared = problem.is_none();
        let _ = self.keep(|devices| if let Some(d) = devices.iter_mut().find(|d| d.key == key) {
            if shared { d.last_shared_ms = now_ms(); }
            if let Some(address) = address { d.address = address.to_string(); }
        });
        if let Some(d) = self.lock().devices.iter_mut().find(|d| d.key == key) {
            d.problem = problem.map(str::to_string);
        }
        self.tell();
    }

    // ---- listening ----

    /// Listen only while there is a code on screen or a connected device.
    async fn listen_if_needed(self: &Arc<Self>) -> Result<(), String> {
        let _turn = self.opening.lock().await;
        let (wanted, running) = {
            let mut inner = self.lock();
            Self::drop_old_code(&mut inner);
            (inner.pairing.is_some() || !inner.devices.is_empty(), inner.running.is_some())
        };
        if wanted == running { return Ok(()); }
        if !wanted {
            if let Some(running) = self.lock().running.take() { running.stop.cancel(); }
            return Ok(());
        }
        self.identity()?;
        let tcp = match TcpListener::bind((Ipv4Addr::UNSPECIFIED, self.tcp_port)).await {
            Ok(tcp) => tcp,
            // Another program has the usual port; the other device is told which one is used.
            Err(_) => TcpListener::bind((Ipv4Addr::UNSPECIFIED, 0)).await
                .map_err(|_| "This device would not let Athena listen for your other device.".to_string())?,
        };
        let port = tcp.local_addr().map_err(|_| LINK_LOST.to_string())?.port();
        let stop = CancellationToken::new();
        self.lock().running = Some(Running { stop: stop.clone(), port });
        let core = self.clone();
        let done = stop.clone();
        tokio::spawn(async move {
            let room = Arc::new(Semaphore::new(8));
            loop {
                let (stream, from) = tokio::select! {
                    _ = done.cancelled() => return,
                    accepted = tcp.accept() => match accepted {
                        Ok(accepted) => accepted,
                        Err(_) => { tokio::time::sleep(Duration::from_millis(200)).await; continue; }
                    },
                };
                if !is_own_network(from.ip()) { continue; }
                let Ok(seat) = room.clone().try_acquire_owned() else { continue };
                let core = core.clone();
                tokio::spawn(async move {
                    let _seat = seat;
                    let _ = core.answer(stream, from).await;
                });
            }
        });
        if let Ok(udp) = UdpSocket::bind((Ipv4Addr::UNSPECIFIED, self.udp_port)).await {
            let core = self.clone();
            let done = stop;
            tokio::spawn(async move { core.answer_searches(udp, port, done).await });
        }
        let core = self.clone();
        let done = self.lock().running.as_ref().map(|r| r.stop.clone());
        if let Some(done) = done {
            tokio::spawn(async move {
                loop {
                    tokio::select! {
                        _ = done.cancelled() => return,
                        _ = tokio::time::sleep(EVERY) => core.share_with_all(false).await,
                    }
                }
            });
        }
        Ok(())
    }

    /// "Is one of Athena's devices here?" is answered with a port and
    /// nothing else: no name, no key, no count.
    async fn answer_searches(self: Arc<Self>, udp: UdpSocket, port: u16, stop: CancellationToken) {
        let mut packet = [0u8; 64];
        loop {
            let (size, from) = tokio::select! {
                _ = stop.cancelled() => return,
                got = udp.recv_from(&mut packet) => match got {
                    Ok(got) => got,
                    // Windows reports another program's closed port here.
                    Err(_) => { tokio::time::sleep(Duration::from_millis(50)).await; continue; }
                },
            };
            if size != 22 || &packet[..5] != QUERY || !is_own_network(from.ip()) { continue; }
            let ready = {
                let mut inner = self.lock();
                Self::drop_old_code(&mut inner);
                if packet[5] == PAIR { inner.pairing.is_some() } else { !inner.devices.is_empty() }
            };
            if !ready { continue; }
            let mut reply = REPLY.to_vec();
            reply.extend_from_slice(&packet[6..22]);
            reply.extend_from_slice(&port.to_be_bytes());
            let _ = udp.send_to(&reply, from).await;
        }
    }

    async fn answer(self: Arc<Self>, mut stream: TcpStream, from: SocketAddr) -> LinkResult<()> {
        let mut opening = [0u8; 6];
        timeout(TALK_TIMEOUT, stream.read_exact(&mut opening)).await.map_err(|_| ())?.map_err(|_| ())?;
        if &opening[..5] != MAGIC { return Err(()); }
        match opening[5] {
            PAIR => timeout(TALK_TIMEOUT, self.answer_pairing(stream, from)).await.map_err(|_| ())?,
            SHARE => timeout(TALK_TIMEOUT, self.answer_share(stream, from)).await.map_err(|_| ())?,
            // An answer may take minutes; its own steps have their limits.
            BRAIN => self.answer_brain(stream).await,
            _ => Err(()),
        }
    }

    async fn answer_pairing(self: Arc<Self>, mut stream: TcpStream, from: SocketAddr) -> LinkResult<()> {
        let private_key = self.identity().map_err(|_| ())?;
        let (psk, port) = {
            let mut inner = self.lock();
            Self::drop_old_code(&mut inner);
            (inner.pairing.as_ref().map(|p| p.key).ok_or(())?, inner.running.as_ref().ok_or(())?.port)
        };
        let mut noise = handshake(PAIR, &private_key, Some(&psk), false)?;
        shake_read(&mut stream, &mut noise).await?;
        shake_send(&mut stream, &mut noise).await?;
        let frame = read_frame(&mut stream).await?;
        let mut extra = [0u8; 256];
        if frame.len() > 256 || !matches!(noise.read_message(&frame, &mut extra), Ok(0)) {
            let closed = {
                let mut inner = self.lock();
                // Only a guess at the code still on screen counts against it.
                match inner.pairing.as_mut().filter(|p| p.key == psk) {
                    Some(p) => { p.wrong += 1; p.wrong >= MAX_WRONG_CODES }
                    None => false,
                }
            };
            if closed {
                { let mut inner = self.lock(); inner.pairing = None;
                  inner.problem = Some("Too many wrong codes were tried, so that code was closed. Show a new one.".into()); }
                self.tell();
            }
            return Err(());
        }
        // The code works once: whoever takes it first is the only one.
        {
            let mut inner = self.lock();
            if inner.pairing.as_ref().is_none_or(|p| p.key != psk) { return Err(()); }
            inner.pairing = None;
        }
        let mut link = Link { stream, noise: noise.into_transport_mode().map_err(|_| ())? };
        let done = async {
            link.send_json(&Hello { name: self.name.clone(), port }).await?;
            let hello: Hello = link.read_json().await?;
            if let Err(problem) = self.remember(&link.other_key()?, &hello, from.ip()) {
                self.lock().problem = Some(problem);
                return Err(());
            }
            link.send_json(&Turn::Done).await
        }.await;
        self.tell();
        done
    }

    async fn answer_share(self: Arc<Self>, stream: TcpStream, from: SocketAddr) -> LinkResult<()> {
        let mut link = self.meet(stream, SHARE).await?;
        let key = hex(&link.other_key()?);
        let (device, document, port) = {
            let inner = self.lock();
            (inner.devices.iter().find(|d| d.key == key).cloned(), inner.document.clone(),
             inner.running.as_ref().ok_or(())?.port)
        };
        let Some(device) = device else {
            return link.send_json(&Turn::NotConnected).await;
        };
        // The app is still opening: say nothing rather than send an empty memory.
        let document = document.ok_or(())?;
        // Listener first, so an unknown caller never makes this side wait on it.
        link.send_json(&Turn::Notes { port, document: document.to_string() }).await?;
        let Turn::Notes { port, document } = link.read_json().await? else { return Err(()) };
        if !check_document(&document) { return Err(()); }
        // Removed while talking: what it sent is not used.
        if !self.lock().devices.iter().any(|d| d.key == key) { return Err(()); }
        link.send_json(&Turn::Done).await?;
        (self.listener)(ShareEvent::Received { device: device.name, document });
        self.mark(&key, Some(SocketAddr::from((from.ip(), port))), None);
        Ok(())
    }

    // ---- reaching out ----

    /// Ask the owner's network which addresses run Athena.
    async fn search(&self, mode: u8) -> Vec<SocketAddr> {
        let mut nonce = [0u8; 16];
        if getrandom::fill(&mut nonce).is_err() { return vec![]; }
        let mut query = QUERY.to_vec();
        query.push(mode);
        query.extend_from_slice(&nonce);
        let own = own_interfaces();
        let found = Arc::new(Mutex::new(Vec::<SocketAddr>::new()));
        let mut asks = Vec::new();
        for (ip, broadcast) in own {
            let (query, found, port) = (query.clone(), found.clone(), self.udp_port);
            asks.push(tokio::spawn(async move {
                let Ok(udp) = UdpSocket::bind(SocketAddrV4::new(ip, 0)).await else { return };
                if udp.set_broadcast(true).is_err() { return; }
                let _ = timeout(Duration::from_millis(1800), async {
                    let mut again = tokio::time::interval(Duration::from_millis(600));
                    let mut packet = [0u8; 64];
                    loop {
                        tokio::select! {
                            _ = again.tick() => {
                                let _ = udp.send_to(&query, (broadcast, port)).await;
                                let _ = udp.send_to(&query, (Ipv4Addr::BROADCAST, port)).await;
                            }
                            got = udp.recv_from(&mut packet) => {
                                let Ok((23, from)) = got else { tokio::time::sleep(Duration::from_millis(20)).await; continue };
                                if &packet[..5] != REPLY || packet[5..21] != query[6..] || !is_own_network(from.ip()) { continue; }
                                let at = SocketAddr::from((from.ip(), u16::from_be_bytes([packet[21], packet[22]])));
                                let mut found = found.lock().unwrap_or_else(|p| p.into_inner());
                                if found.len() < 16 && !found.contains(&at) { found.push(at); }
                            }
                        }
                    }
                }).await;
            }));
        }
        for ask in asks { let _ = ask.await; }
        let found = found.lock().unwrap_or_else(|p| p.into_inner()).clone();
        found
    }

    async fn open(address: SocketAddr, mode: u8) -> LinkResult<TcpStream> {
        if !is_own_network(address.ip()) { return Err(()); }
        let mut stream = timeout(CONNECT_TIMEOUT, TcpStream::connect(address)).await.map_err(|_| ())?.map_err(|_| ())?;
        let _ = stream.set_nodelay(true);
        stream.write_all(&prologue(mode)).await.map_err(|_| ())?;
        Ok(stream)
    }

    /// Show a code on this device.
    pub async fn show_code(self: &Arc<Self>) -> Result<ShareStatus, String> {
        if self.lock().file.is_none() { return Err(SAVE_FAILED.into()); }
        let code = new_code()?;
        let key = { let code = code.clone(); tokio::task::spawn_blocking(move || code_key(&code)).await.map_err(|_| LINK_LOST.to_string())? };
        {
            let mut inner = self.lock();
            inner.problem = None;
            inner.pairing = Some(Pairing { code, key, expires: Instant::now() + CODE_TTL, wrong: 0 });
        }
        if let Err(problem) = self.listen_if_needed().await {
            self.lock().pairing = None;
            return Err(problem);
        }
        // Close the port again when an unused code runs out.
        let core = self.clone();
        tokio::spawn(async move {
            tokio::time::sleep(CODE_TTL + Duration::from_millis(100)).await;
            let _ = core.listen_if_needed().await;
            core.tell();
        });
        Ok(self.status())
    }

    pub async fn hide_code(self: &Arc<Self>) -> Result<ShareStatus, String> {
        self.lock().pairing = None;
        self.listen_if_needed().await?;
        Ok(self.status())
    }

    /// Type the other device's code on this one.
    pub async fn join(self: &Arc<Self>, typed_code: &str, typed_address: &str) -> Result<ShareStatus, String> {
        let code = read_code(typed_code)
            .ok_or("A code has 12 letters and numbers. Check the one on your other device.")?;
        if self.lock().file.is_none() { return Err(SAVE_FAILED.into()); }
        let addresses = if typed_address.trim().is_empty() { self.search(PAIR).await }
            else { vec![read_address(typed_address, PORT)?] };
        if addresses.is_empty() { return Err(NOT_FOUND.into()); }
        let key = tokio::task::spawn_blocking(move || code_key(&code)).await.map_err(|_| LINK_LOST.to_string())?;
        let mut outcome = Err(NOT_FOUND.to_string());
        for address in addresses {
            outcome = match timeout(TALK_TIMEOUT, self.join_at(address, &key)).await {
                Ok(outcome) => outcome,
                Err(_) => Err(LINK_LOST.into()),
            };
            if outcome.is_ok() { break; }
        }
        outcome?;
        self.listen_if_needed().await?;
        self.share_with_all(true).await;
        Ok(self.status())
    }

    async fn join_at(self: &Arc<Self>, address: SocketAddr, psk: &[u8; 32]) -> Result<(), String> {
        let private_key = self.identity()?;
        let mut stream = Self::open(address, PAIR).await.map_err(|_| NOT_FOUND.to_string())?;
        let mut noise = handshake(PAIR, &private_key, Some(psk), true).map_err(|_| LINK_LOST.to_string())?;
        let shaken = async {
            shake_send(&mut stream, &mut noise).await?;
            shake_read(&mut stream, &mut noise).await?;
            shake_send(&mut stream, &mut noise).await
        }.await;
        // No code on screen there, or it already closed.
        shaken.map_err(|_| WRONG_CODE.to_string())?;
        let mut link = Link { stream, noise: noise.into_transport_mode().map_err(|_| LINK_LOST.to_string())? };
        // The other side answers only if the code matched; its answer
        // opens only if it knows the code too.
        let hello: Hello = link.read_json().await.map_err(|_| WRONG_CODE.to_string())?;
        // This side is not listening yet when it is the first device, so
        // it names its usual port; the first share corrects it.
        let port = self.lock().running.as_ref().map_or(if self.tcp_port == 0 { PORT } else { self.tcp_port }, |r| r.port);
        let talked = async {
            link.send_json(&Hello { name: self.name.clone(), port }).await?;
            match link.read_json().await? { Turn::Done => Ok(()), _ => Err(()) }
        }.await;
        talked.map_err(|()| LINK_LOST.to_string())?;
        let key = link.other_key().map_err(|_| LINK_LOST.to_string())?;
        self.remember(&key, &hello, address.ip())
    }

    /// Give this device's current notes to the link. A changed document
    /// goes out at once; the same one changes nothing.
    pub async fn set_document(self: &Arc<Self>, document: String) -> Result<ShareStatus, String> {
        if !check_document(&document) { return Err("These notes could not be shared.".into()); }
        let changed = {
            let mut inner = self.lock();
            let changed = inner.document.as_deref() != Some(&document);
            if changed { inner.document = Some(Arc::new(document)); }
            changed
        };
        self.listen_if_needed().await?;
        if changed {
            let core = self.clone();
            tokio::spawn(async move { core.share_with_all(true).await });
        }
        Ok(self.status())
    }

    /// Share with every connected device. Unless `now`, one that shared
    /// in the last minute is left alone.
    pub async fn share_with_all(self: &Arc<Self>, now: bool) {
        let _turn = self.outgoing.lock().await;
        let devices = self.lock().devices.clone();
        let mut lost = Vec::new();
        for device in devices {
            if !now && now_ms().saturating_sub(device.last_shared_ms) < 45_000 { continue; }
            match device.address.parse() {
                Ok(address) if self.share_at(address, &device).await.is_ok() => {}
                _ => lost.push(device),
            }
        }
        if lost.is_empty() { return; }
        // A router can hand a device a new address: look for it once.
        let found = self.search(SHARE).await;
        for device in lost {
            let mut reached = false;
            for address in &found {
                if self.share_at(*address, &device).await.is_ok() { reached = true; break; }
            }
            if !reached {
                let recent = self.lock().devices.iter().find(|d| d.key == device.key)
                    .is_none_or(|d| d.last_shared_ms != device.last_shared_ms);
                if !recent { self.mark(&device.key, None, Some("Not reached. It shares when both have Athena open on the same Wi-Fi.")); }
            }
        }
    }

    /// Ok means this address was the device, whatever it answered.
    async fn share_at(self: &Arc<Self>, address: SocketAddr, device: &Device) -> LinkResult<()> {
        timeout(TALK_TIMEOUT, self.share_once(address, device)).await.map_err(|_| ())?
    }

    async fn share_once(self: &Arc<Self>, address: SocketAddr, device: &Device) -> LinkResult<()> {
        let (document, port) = {
            let inner = self.lock();
            (inner.document.clone().ok_or(())?, inner.running.as_ref().ok_or(())?.port)
        };
        let mut link = self.reach(address, SHARE, device).await?;
        let theirs = match link.read_json().await? {
            Turn::Notes { document, .. } if check_document(&document) => document,
            Turn::NotConnected => { self.mark(&device.key, None, Some(NOT_CONNECTED)); return Ok(()); }
            _ => return Err(()),
        };
        link.send_json(&Turn::Notes { port, document: document.to_string() }).await?;
        if !matches!(link.read_json().await?, Turn::Done) { return Err(()); }
        if !self.lock().devices.iter().any(|d| d.key == device.key) { return Ok(()); }
        (self.listener)(ShareEvent::Received { device: device.name.clone(), document: theirs });
        self.mark(&device.key, Some(address), None);
        Ok(())
    }

    pub async fn remove(self: &Arc<Self>, id: &str) -> Result<ShareStatus, String> {
        self.keep(|devices| devices.retain(|d| d.key != id))?;
        self.listen_if_needed().await?;
        Ok(self.status())
    }
}

// ---- commands ----

pub struct MemoryShare(pub Arc<ShareCore>);

/// Made in setup, where the app's own folders are known.
pub fn manage(app: &tauri::AppHandle) {
    use tauri::{Emitter, Manager};
    // Local, not roaming: a device's private key never follows the owner's account.
    let file = app.path().app_local_data_dir().ok().map(|dir| dir.join("memory-share.json"));
    let handle = app.clone();
    let core = ShareCore::new(file, Box::new(move |event| {
        let _ = match event {
            ShareEvent::Status(status) => handle.emit_to("main", "memory-share-status", status),
            ShareEvent::Received { device, document } => handle.emit_to("main", "memory-share-received",
                serde_json::json!({ "device": device, "document": document })),
        };
    }));
    // PC-BRAIN-1: the brain here, for a device the owner lets use it.
    let handle = app.clone();
    core.lender(Box::new(move || {
        let handle = handle.clone();
        Box::pin(async move { crate::lent_brain(&handle).await })
    }));
    crate::pc_brain::open(core.clone());
    app.manage(MemoryShare(core));
}

#[tauri::command]
pub fn memory_share_status(share: tauri::State<'_, MemoryShare>) -> ShareStatus { share.0.status() }

#[tauri::command]
pub async fn memory_share_show_code(share: tauri::State<'_, MemoryShare>) -> Result<ShareStatus, String> { share.0.show_code().await }

#[tauri::command]
pub async fn memory_share_hide_code(share: tauri::State<'_, MemoryShare>) -> Result<ShareStatus, String> { share.0.hide_code().await }

#[tauri::command]
pub async fn memory_share_join(share: tauri::State<'_, MemoryShare>, code: String, address: String) -> Result<ShareStatus, String> {
    share.0.join(&code, &address).await
}

#[tauri::command]
pub async fn memory_share_set_notes(share: tauri::State<'_, MemoryShare>, document: String) -> Result<ShareStatus, String> {
    share.0.set_document(document).await
}

#[tauri::command]
pub async fn memory_share_now(share: tauri::State<'_, MemoryShare>) -> Result<ShareStatus, String> {
    share.0.share_with_all(true).await;
    Ok(share.0.status())
}

#[tauri::command]
pub async fn memory_share_remove(share: tauri::State<'_, MemoryShare>, id: String) -> Result<ShareStatus, String> {
    share.0.remove(&id).await
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Side { core: Arc<ShareCore>, got: Arc<Mutex<Vec<String>>>, dir: PathBuf }

    impl Drop for Side { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.dir); } }

    fn side_at(name: &str, dir: PathBuf, udp: u16) -> Side {
        let got = Arc::new(Mutex::new(Vec::new()));
        let sink = got.clone();
        let core = ShareCore::with_ports(Some(dir.join("memory-share.json")), Box::new(move |event| {
            if let ShareEvent::Received { document, .. } = event { sink.lock().unwrap().push(document); }
        }), name.into(), 0, udp);
        Side { core, got, dir }
    }

    fn side(name: &str) -> Side {
        side_at(name, std::env::temp_dir().join(format!("athena-share-{}", uuid::Uuid::new_v4())), 0)
    }

    fn doc(text: &str) -> String { format!("{{\"v\":1,\"note\":\"{text}\"}}") }

    fn port(side: &Side) -> u16 { side.core.lock().running.as_ref().unwrap().port }

    fn at(side: &Side) -> String { format!("127.0.0.1:{}", port(side)) }

    async fn until(what: &str, mut ready: impl FnMut() -> bool) {
        for _ in 0..200 {
            if ready() { return; }
            tokio::time::sleep(Duration::from_millis(25)).await;
        }
        panic!("never happened: {what}");
    }

    async fn connected() -> (Side, Side) {
        let (pc, phone) = (side("Studio PC"), side("Phone"));
        pc.core.set_document(doc("from the pc")).await.unwrap();
        phone.core.set_document(doc("from the phone")).await.unwrap();
        let code = pc.core.show_code().await.unwrap().code.unwrap().code;
        phone.core.join(&code, &at(&pc)).await.unwrap();
        until("both sides have the other's notes", || !pc.got.lock().unwrap().is_empty() && !phone.got.lock().unwrap().is_empty()).await;
        (pc, phone)
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn a_code_connects_two_devices_and_notes_go_both_ways() {
        let (pc, phone) = connected().await;
        assert_eq!(*pc.got.lock().unwrap(), [doc("from the phone")]);
        assert_eq!(*phone.got.lock().unwrap(), [doc("from the pc")]);
        until("shared time is kept", || pc.core.status().devices[0].last_shared_ms > 0).await;
        let status = pc.core.status();
        assert_eq!(status.devices[0].name, "Phone");
        assert_eq!(status.code, None, "the code works once");
        assert_eq!(phone.core.status().devices[0].name, "Studio PC");
        // A later change goes out by itself, in either direction.
        pc.core.set_document(doc("newer")).await.unwrap();
        until("the change arrived", || phone.got.lock().unwrap().contains(&doc("newer"))).await;
        phone.core.set_document(doc("reply")).await.unwrap();
        until("the reply arrived", || pc.got.lock().unwrap().contains(&doc("reply"))).await;
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn no_port_is_open_before_or_after_sharing() {
        let pc = side("PC");
        pc.core.set_document(doc("private")).await.unwrap();
        assert!(pc.core.lock().running.is_none());
        assert!(!pc.dir.exists(), "nothing is written until a device connects");
        pc.core.show_code().await.unwrap();
        let open = port(&pc);
        assert!(TcpStream::connect(("127.0.0.1", open)).await.is_ok());
        pc.core.hide_code().await.unwrap();
        for _ in 0..80 {
            if TcpStream::connect(("127.0.0.1", open)).await.is_err() { return; }
            tokio::time::sleep(Duration::from_millis(25)).await;
        }
        panic!("the port stayed open");
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn wrong_codes_are_refused_and_close_the_code() {
        let (pc, stranger) = (side("PC"), side("Stranger"));
        pc.core.set_document(doc("private")).await.unwrap();
        stranger.core.set_document(doc("planted")).await.unwrap();
        let code = pc.core.show_code().await.unwrap().code.unwrap().code;
        let address = at(&pc);
        let wrong = if code.starts_with('A') { "BBBB-BBBB-BBBB" } else { "AAAA-AAAA-AAAA" };
        for _ in 0..MAX_WRONG_CODES {
            assert_eq!(stranger.core.join(wrong, &address).await.unwrap_err(), WRONG_CODE);
        }
        until("the code closed", || pc.core.status().code.is_none()).await;
        assert!(pc.core.status().problem.unwrap().contains("Too many wrong codes"));
        // Even the right code is no use now.
        assert!(stranger.core.join(&code, &address).await.is_err());
        assert!(pc.core.status().devices.is_empty() && stranger.core.status().devices.is_empty());
        assert!(pc.got.lock().unwrap().is_empty() && stranger.got.lock().unwrap().is_empty());
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn an_expired_code_is_refused() {
        let (pc, phone) = (side("PC"), side("Phone"));
        let code = pc.core.show_code().await.unwrap().code.unwrap().code;
        pc.core.lock().pairing.as_mut().unwrap().expires = Instant::now();
        assert!(phone.core.join(&code, &at(&pc)).await.is_err());
        assert!(pc.core.status().devices.is_empty());
    }

    /// A stranger who knows the address, and even the PC's public key,
    /// gets no notes and cannot plant any.
    #[tokio::test(flavor = "multi_thread")]
    async fn a_stranger_gets_nothing_from_a_connected_device() {
        let (pc, _phone) = connected().await;
        let before = pc.got.lock().unwrap().len();
        let stranger = side("Stranger");
        stranger.core.set_document(doc("planted")).await.unwrap();
        stranger.core.identity().unwrap();
        let pc_key = hex(&pc.core.lock().public_key);
        stranger.core.keep(|d| d.push(Device {
            key: pc_key, name: "PC".into(), address: at(&pc), last_shared_ms: 0, problem: None,
        })).unwrap();
        stranger.core.listen_if_needed().await.unwrap();
        stranger.core.share_with_all(true).await;
        assert!(stranger.got.lock().unwrap().is_empty(), "no notes for a stranger");
        assert_eq!(stranger.core.status().devices[0].problem.as_deref(), Some(NOT_CONNECTED));
        assert_eq!(pc.got.lock().unwrap().len(), before, "nothing planted");
    }

    /// A machine that took over the PC's address is not the PC.
    #[tokio::test(flavor = "multi_thread")]
    async fn an_impostor_at_the_address_is_never_told_anything() {
        let (pc, phone) = connected().await;
        let (impostor, _friend) = connected().await;
        let heard = impostor.got.lock().unwrap().len();
        let device = phone.core.lock().devices[0].clone();
        let address: SocketAddr = at(&impostor).parse().unwrap();
        assert!(phone.core.share_once(address, &device).await.is_err());
        assert_eq!(impostor.got.lock().unwrap().len(), heard);
        drop(pc);
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn removing_a_device_stops_sharing_both_ways() {
        let (pc, phone) = connected().await;
        let id = pc.core.status().devices[0].id.clone();
        let phone_heard = phone.got.lock().unwrap().len();
        // Keep the port open so the phone can still ask.
        pc.core.show_code().await.unwrap();
        pc.core.remove(&id).await.unwrap();
        pc.core.set_document(doc("after removal")).await.unwrap();
        phone.core.set_document(doc("still sending")).await.unwrap();
        until("the phone is told", || phone.core.status().devices[0].problem.as_deref() == Some(NOT_CONNECTED)).await;
        assert_eq!(phone.got.lock().unwrap().len(), phone_heard);
        assert!(!pc.got.lock().unwrap().contains(&doc("still sending")));
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn a_restart_keeps_the_connection_and_a_new_address_is_found() {
        let udp = std::net::UdpSocket::bind("0.0.0.0:0").unwrap().local_addr().unwrap().port();
        let (pc, phone) = connected().await;
        let dir = pc.dir.clone();
        // Close the old PC; its replacement starts on another port, the
        // way a router hands out a new address.
        if let Some(r) = pc.core.lock().running.take() { r.stop.cancel(); }
        let again = side_at("Studio PC", dir, udp);
        assert_eq!(again.core.status().devices.len(), 1);
        again.core.set_document(doc("after restart")).await.unwrap();
        until("the phone hears from it", || phone.got.lock().unwrap().contains(&doc("after restart"))).await;
        std::mem::forget(pc);
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn devices_find_each_other_without_an_address() {
        if own_interfaces().is_empty() { eprintln!("no private network here; search not tested"); return; }
        let udp = std::net::UdpSocket::bind("0.0.0.0:0").unwrap().local_addr().unwrap().port();
        let make = |name: &str| side_at(name, std::env::temp_dir().join(format!("athena-share-{}", uuid::Uuid::new_v4())), udp);
        let (pc, phone) = (make("PC"), make("Phone"));
        pc.core.set_document(doc("a")).await.unwrap();
        phone.core.set_document(doc("b")).await.unwrap();
        assert!(phone.core.search(PAIR).await.is_empty(), "nothing answers before a code is shown");
        let code = pc.core.show_code().await.unwrap().code.unwrap().code;
        assert!(phone.core.search(SHARE).await.is_empty(), "a code alone does not answer a share search");
        phone.core.join(&code, "").await.unwrap();
        until("found and shared", || pc.got.lock().unwrap().contains(&doc("b"))).await;
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn the_largest_memory_crosses_and_a_larger_one_is_refused() {
        let (pc, phone) = connected().await;
        let big = doc(&"é".repeat((MAX_DOCUMENT_BYTES - 40) / 2));
        pc.core.set_document(big.clone()).await.unwrap();
        until("the big one arrived whole", || phone.got.lock().unwrap().contains(&big)).await;
        assert!(pc.core.set_document(doc(&"a".repeat(MAX_DOCUMENT_BYTES))).await.is_err());
        assert!(pc.core.set_document("[1]".into()).await.is_err());
        assert!(pc.core.set_document("not json".into()).await.is_err());
    }

    /// What crosses the wire is not readable, and neither is the code.
    #[tokio::test(flavor = "multi_thread")]
    async fn notes_and_code_never_cross_in_the_clear() {
        let (pc, phone) = (side("Studio PC"), side("Phone"));
        pc.core.set_document(doc("sister flies on Friday")).await.unwrap();
        phone.core.set_document(doc("the cat is called Pixel")).await.unwrap();
        let code = pc.core.show_code().await.unwrap().code.unwrap().code;
        let real = at(&pc);
        let tap = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let tap_at = tap.local_addr().unwrap().to_string();
        let seen = Arc::new(Mutex::new(Vec::<u8>::new()));
        let log = seen.clone();
        tokio::spawn(async move {
            while let Ok((near, _)) = tap.accept().await {
                let far = TcpStream::connect(&real).await.unwrap();
                let ((near_in, near_out), (far_in, far_out)) = (near.into_split(), far.into_split());
                for (mut from, mut to) in [(near_in, far_out), (far_in, near_out)] {
                    let log = log.clone();
                    tokio::spawn(async move {
                        let mut part = vec![0u8; 4096];
                        while let Ok(size) = from.read(&mut part).await {
                            if size == 0 { break; }
                            log.lock().unwrap().extend_from_slice(&part[..size]);
                            if to.write_all(&part[..size]).await.is_err() { break; }
                        }
                    });
                }
            }
        });
        phone.core.join(&code, &tap_at).await.unwrap();
        // Send the shares through the tap as well.
        let device = Device { address: tap_at.clone(), ..phone.core.lock().devices[0].clone() };
        phone.core.share_once(tap_at.parse().unwrap(), &device).await.unwrap();
        let seen = String::from_utf8_lossy(&seen.lock().unwrap()).into_owned();
        assert!(seen.len() > 400, "the tap saw the traffic");
        for private in ["sister", "Pixel", "Studio PC", "Phone", &code, &code.replace('-', "")] {
            assert!(!seen.contains(private), "{private} crossed in the clear");
        }
    }

    #[test]
    fn only_the_owners_network_is_ever_used() {
        for ok in ["192.168.1.20", "10.0.0.4", "172.20.1.1", "169.254.3.3", "192.168.1.20:5000"] {
            assert!(read_address(ok, PORT).is_ok(), "{ok}");
        }
        for bad in ["8.8.8.8", "100.64.0.1", "example.com", "", "172.32.0.1", "[2001:db8::1]:9"] {
            assert!(read_address(bad, PORT).is_err(), "{bad}");
        }
    }

    #[test]
    fn codes_are_random_readable_and_forgiving_to_type() {
        let code = new_code().unwrap();
        assert_ne!(code, new_code().unwrap());
        assert_eq!(read_code(&show_code(&code)), Some(code.clone()));
        assert_eq!(read_code(&format!(" {} ", code.to_lowercase())), Some(code));
        for bad in ["", "ABCD", "ABCD-EFGH-JKL0", "ABCDEFGHJKMNP"] { assert_eq!(read_code(bad), None, "{bad}"); }
    }

    #[test]
    fn a_damaged_settings_file_is_said_plainly() {
        let dir = std::env::temp_dir().join(format!("athena-share-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("memory-share.json"), "{oops").unwrap();
        let side = side_at("PC", dir, 0);
        assert!(side.core.status().problem.unwrap().contains("could not read"));
        assert!(side.core.status().devices.is_empty());
    }

    #[cfg(unix)]
    #[tokio::test(flavor = "multi_thread")]
    async fn the_private_key_file_is_for_the_owner_only() {
        use std::os::unix::fs::PermissionsExt;
        let (pc, _phone) = connected().await;
        let file = pc.dir.join("memory-share.json");
        assert_eq!(std::fs::metadata(&file).unwrap().permissions().mode() & 0o777, 0o600);
        assert!(!std::fs::read_to_string(&file).unwrap().contains("from the phone"), "no notes in it");
    }

    #[test]
    fn names_from_another_device_are_cleaned() {
        assert_eq!(clean_name("  Ky\u{202e}le's\n PC "), "Kyle's PC");
        assert_eq!(clean_name("\u{200b}"), "Device");
        assert_eq!(clean_name(&"x".repeat(99)).len(), MAX_NAME_CHARS);
    }
}
