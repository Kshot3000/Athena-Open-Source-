//! PC-BRAIN-1: a phone thinks with the brain of the owner's own PC.
//!
//! It uses the private link of memory_share.rs: the same two devices, the same
//! exact keys, the owner's own network only. There is no server or cloud.
//!
//! Both sides must agree. The PC lends its brain only after its owner switched
//! that on there, and only to a device connected with a code. The phone uses it
//! only after its owner chose that PC.
//!
//! The phone keeps everything else: her instructions, notes, tools and the
//! Aegis gate all run on the phone. Only the finished request goes over, and
//! the PC hands back what its model wrote. The PC keeps none of it.
//!
//! On the phone the far brain looks like a second local model server: a door on
//! 127.0.0.1 with a key of its own that passes one kind of request on. So every
//! way she thinks works with it, and cancelling closes the whole line.

use crate::memory_share::{Link, LinkResult, ShareCore};
use serde::{Deserialize, Serialize};
use std::{
    future::Future,
    net::Ipv4Addr,
    pin::Pin,
    sync::{Arc, Mutex, MutexGuard, OnceLock},
    time::{Duration, Instant},
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    time::timeout,
};

/// A photo is at most 4 MB as text; the words around it fit well beside it.
const MAX_ASK: usize = 8 * 1024 * 1024;
const MAX_HEAD: usize = 16 * 1024;
const PART: usize = 512 * 1024;
const LOOK_TIMEOUT: Duration = Duration::from_secs(3);
const SEND_TIMEOUT: Duration = Duration::from_secs(30);
/// How long an answer to "is the PC there?" is believed.
const FRESH: Duration = Duration::from_secs(8);
const GONE: Duration = Duration::from_secs(20);

/// What the lending side says about its brain.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct About {
    /// The name on the screen, such as "Qwen3.5-4B".
    pub model: String,
    /// How it thinks (`wire_name` in lib.rs).
    pub wire: String,
    pub context: usize,
    pub vision: bool,
}

/// The lending side's own model server.
pub struct Lent { pub endpoint: String, pub api_key: Option<String>, pub about: About }
pub type Lender = Box<dyn Fn() -> Pin<Box<dyn Future<Output = Option<Lent>> + Send>> + Send + Sync>;

#[derive(Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Word {
    /// Ready, and this is the brain.
    About { about: About },
    /// The owner has not switched lending on there.
    NotLent,
    /// Switched on, but no brain is awake on it.
    Asleep,
    /// The owner removed this device on the other side.
    NotConnected,
    /// A request of `size` bytes follows.
    Ask { size: usize },
    /// The model server's answer begins.
    Status { status: u16 },
}

const DATA: u8 = 0;
const END: u8 = 1;

/// Resolves when the other end has gone. Neither side sends anything while an
/// answer is under way, so a readable line can only be a closed one.
async fn hung_up(stream: &TcpStream) {
    let mut byte = [0u8; 1];
    let _ = stream.peek(&mut byte).await;
}

// ---- the PC: lending ----

/// One caller the owner connected, on a line that is already private.
pub(crate) async fn lend(mut link: Link, lender: Option<&Lender>) -> LinkResult<()> {
    let Some(lender) = lender else { return link.send_json(&Word::NotLent).await };
    let Some(lent) = lender().await else { return link.send_json(&Word::Asleep).await };
    link.send_json(&Word::About { about: lent.about.clone() }).await?;
    // Only asking whether she is there ends here.
    let Word::Ask { size } = timeout(SEND_TIMEOUT, link.read_json()).await.map_err(|_| ())?? else { return Err(()) };
    if size == 0 || size > MAX_ASK { return Err(()); }
    let mut ask = Vec::with_capacity(size);
    while ask.len() < size {
        let part = timeout(SEND_TIMEOUT, link.read()).await.map_err(|_| ())??;
        if part.is_empty() || ask.len() + part.len() > size { return Err(()); }
        ask.extend_from_slice(&part);
    }
    let ask: serde_json::Value = serde_json::from_slice(&ask).map_err(|_| ())?;
    if !ask["messages"].is_array() { return Err(()); }
    let client = reqwest::Client::builder().no_proxy().redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(5)).timeout(Duration::from_secs(900)).build().map_err(|_| ())?;
    let mut request = client.post(format!("{}/chat/completions", lent.endpoint)).json(&ask);
    if let Some(key) = &lent.api_key { request = request.bearer_auth(key); }
    // The model stops as soon as the phone hangs up, also while it still reads.
    let mut answer = tokio::select! {
        _ = hung_up(&link.stream) => return Err(()),
        answer = request.send() => answer.map_err(|_| ())?,
    };
    link.send_json(&Word::Status { status: answer.status().as_u16() }).await?;
    loop {
        let piece = tokio::select! {
            _ = hung_up(&link.stream) => return Err(()),
            piece = answer.chunk() => piece.map_err(|_| ())?,
        };
        let Some(piece) = piece else { break };
        for part in piece.chunks(PART) {
            let mut message = Vec::with_capacity(part.len() + 1);
            message.push(DATA);
            message.extend_from_slice(part);
            timeout(SEND_TIMEOUT, link.send(&message)).await.map_err(|_| ())??;
        }
    }
    link.send(&[END]).await
}

// ---- the phone: borrowing ----

/// The PC's brain while it is the one in use.
#[derive(Clone)]
pub struct Far { pub device: String, pub about: About, pub model: &'static str, pub wire: &'static str }

#[derive(Default)]
struct Seen { far: Option<Far>, why: Option<&'static str>, looked: Option<Instant> }

struct Door { core: Arc<ShareCore>, seen: Mutex<Seen>, looking: tokio::sync::Mutex<()>, at: tokio::sync::OnceCell<(u16, String)> }
static DOOR: OnceLock<Door> = OnceLock::new();

const NOT_LENT: &str = "Your PC does not lend its brain yet. On the PC, open Memory and switch on \u{201c}Let my other devices use her brain on this PC\u{201d}.";
const ASLEEP: &str = "Athena's brain is not awake on your PC, so she thinks on this device.";
const AWAY: &str = "Your PC was not reached, so she thinks on this device. The PC must be on, with Athena open, on the same Wi-Fi.";
const REMOVED: &str = "Your PC no longer shares with this device. Connect them again.";

pub fn open(core: Arc<ShareCore>) {
    let _ = DOOR.set(Door { core, seen: Mutex::default(), looking: Default::default(), at: Default::default() });
}

impl Door {
    fn seen(&self) -> MutexGuard<'_, Seen> { self.seen.lock().unwrap_or_else(|p| p.into_inner()) }
}

/// The brain in use now, or None while this device thinks for itself. A child
/// keeps the brain that was picked for children.
pub fn in_use() -> Option<Far> {
    let door = DOOR.get()?;
    if crate::profiles::child() || door.core.borrows_from().is_none() { return None; }
    door.seen().far.clone()
}

/// Why the chosen PC is not used, in words for the owner.
pub fn why_not() -> Option<&'static str> {
    let door = DOOR.get()?;
    door.core.borrows_from()?;
    let seen = door.seen();
    if seen.far.is_some() { None } else { seen.why }
}

/// The next look asks again, for example after the owner changed the choice.
pub fn forget() { if let Some(door) = DOOR.get() { *door.seen() = Seen::default(); } }

/// Look whether the chosen PC is there. Called before a turn and with every
/// status, so a phone that left the house goes back to its own brain by itself.
pub async fn look() {
    let Some(door) = DOOR.get() else { return };
    if crate::profiles::child() { return; }
    let Some(key) = door.core.borrows_from() else { return };
    let known = || { let seen = door.seen(); seen.looked.is_some_and(|at| at.elapsed() < if seen.far.is_some() { FRESH } else { GONE }) };
    if known() { return; }
    let _turn = door.looking.lock().await;
    if known() { return; }
    let found = timeout(LOOK_TIMEOUT, ask_about(&door.core, &key)).await.unwrap_or(Err(AWAY));
    if door.core.borrows_from().as_deref() != Some(&key) { return; }
    let mut seen = door.seen();
    seen.looked = Some(Instant::now());
    (seen.far, seen.why) = match found {
        Ok((device, about)) => (Some(Far { device, model: lasting(&about.model), wire: wire(&about.wire), about }), None),
        Err(why) => (None, Some(why)),
    };
}

async fn ask_about(core: &Arc<ShareCore>, key: &str) -> Result<(String, About), &'static str> {
    let (mut link, device) = core.brain_link(key).await.map_err(|_| AWAY)?;
    match link.read_json().await.map_err(|_| AWAY)? {
        Word::About { mut about } => {
            about.model = about.model.chars().filter(|c| !c.is_control()).take(60).collect();
            Ok((device, about))
        }
        Word::NotLent => Err(NOT_LENT),
        Word::Asleep => Err(ASLEEP),
        Word::NotConnected => Err(REMOVED),
        _ => Err(AWAY),
    }
}

/// Model names are `&'static str` everywhere. A device meets a handful of them.
fn lasting(name: &str) -> &'static str {
    static NAMES: Mutex<Vec<&'static str>> = Mutex::new(Vec::new());
    let mut names = NAMES.lock().unwrap_or_else(|p| p.into_inner());
    if let Some(known) = names.iter().find(|known| **known == name) { return known; }
    if names.len() >= 32 || name.trim().is_empty() { return "Your PC's brain"; }
    names.push(Box::leak(name.to_owned().into_boxed_str()));
    names[names.len() - 1]
}

fn wire(name: &str) -> &'static str {
    ["glimmer-local", "gpt-oss-local", "small-local", "qwen-local"].into_iter().find(|known| *known == name).unwrap_or("own-local")
}

/// Port and key of the door on this device, opened the first time.
pub async fn endpoint() -> Result<(u16, String), String> {
    let door = DOOR.get().ok_or("Your PC's brain cannot be reached")?;
    door.at.get_or_try_init(|| async {
        let tcp = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.map_err(|_| "Your PC's brain cannot be reached")?;
        let port = tcp.local_addr().map_err(|_| "Your PC's brain cannot be reached")?.port();
        let key = uuid::Uuid::new_v4().to_string() + &uuid::Uuid::new_v4().to_string();
        let expected = key.clone();
        tauri::async_runtime::spawn(async move {
            loop {
                let Ok((stream, _)) = tcp.accept().await else { tokio::time::sleep(Duration::from_millis(200)).await; continue };
                let expected = expected.clone();
                tauri::async_runtime::spawn(async move {
                    if pass_on(door, stream, &expected).await.is_err() {
                        // Whatever broke, look again before the next turn.
                        door.seen().looked = None;
                    }
                });
            }
        });
        Ok((port, key))
    }).await.cloned()
}

/// Read one request from this app: only the chat address, only with the key.
async fn read_ask(stream: &mut TcpStream, key: &str) -> LinkResult<Vec<u8>> {
    let mut got = Vec::new();
    let mut part = vec![0u8; 16 * 1024];
    let end = loop {
        let size = stream.read(&mut part).await.map_err(|_| ())?;
        if size == 0 { return Err(()); }
        got.extend_from_slice(&part[..size]);
        if let Some(at) = got.windows(4).position(|w| w == b"\r\n\r\n") { break at; }
        if got.len() > MAX_HEAD { return Err(()); }
    };
    let head = std::str::from_utf8(&got[..end]).map_err(|_| ())?;
    let mut lines = head.split("\r\n");
    let first = lines.next().ok_or(())?;
    let (mut size, mut allowed) = (None, false);
    for (name, value) in lines.filter_map(|line| line.split_once(':')) {
        if name.eq_ignore_ascii_case("content-length") { size = value.trim().parse::<usize>().ok(); }
        if name.eq_ignore_ascii_case("authorization") { allowed = value.trim().strip_prefix("Bearer ") == Some(key); }
    }
    let size = size.filter(|size| (1..=MAX_ASK).contains(size)).ok_or(())?;
    if !allowed || !first.starts_with("POST /v1/chat/completions ") { return Err(()); }
    let mut ask = got.split_off(end + 4);
    if ask.len() > size { return Err(()); }
    let have = ask.len();
    ask.resize(size, 0);
    stream.read_exact(&mut ask[have..]).await.map_err(|_| ())?;
    Ok(ask)
}

async fn pass_on(door: &Door, mut stream: TcpStream, key: &str) -> LinkResult<()> {
    let ask = timeout(SEND_TIMEOUT, read_ask(&mut stream, key)).await.map_err(|_| ())??;
    let device = door.core.borrows_from().ok_or(())?;
    let mut link = timeout(SEND_TIMEOUT, async {
        let (mut link, _) = door.core.brain_link(&device).await?;
        let Word::About { .. } = link.read_json().await? else { return Err(()) };
        link.send_json(&Word::Ask { size: ask.len() }).await?;
        for part in ask.chunks(PART) { link.send(part).await?; }
        Ok(link)
    }).await.map_err(|_| ())??;
    // Hanging up here closes the line, and the PC's model stops too.
    let first = tokio::select! {
        _ = hung_up(&stream) => return Ok(()),
        first = link.read_json() => first?,
    };
    let Word::Status { status } = first else { return Err(()) };
    let kind = if status == 200 { "text/event-stream" } else { "application/json" };
    stream.write_all(format!("HTTP/1.1 {status} From-PC\r\nContent-Type: {kind}\r\nConnection: close\r\nTransfer-Encoding: chunked\r\n\r\n").as_bytes())
        .await.map_err(|_| ())?;
    loop {
        let message = tokio::select! {
            _ = hung_up(&stream) => return Ok(()),
            message = link.read() => message?,
        };
        match message.split_first() {
            Some((&DATA, piece)) if !piece.is_empty() => {
                let mut out = format!("{:x}\r\n", piece.len()).into_bytes();
                out.extend_from_slice(piece);
                out.extend_from_slice(b"\r\n");
                // The app has stopped listening: not the PC's fault.
                if stream.write_all(&out).await.is_err() { return Ok(()); }
            }
            Some((&END, [])) => { let _ = stream.write_all(b"0\r\n\r\n").await; return Ok(()); }
            // A line that breaks leaves the answer unfinished on purpose, and
            // the turn says that it was interrupted.
            _ => return Err(()),
        }
    }
}

#[tauri::command]
pub async fn memory_share_lend_brain(share: tauri::State<'_, crate::memory_share::MemoryShare>, on: bool) -> Result<crate::memory_share::ShareStatus, String> {
    share.0.lend_brain(on)
}

/// `id` is a connected device, or empty for this device's own brain.
#[tauri::command]
pub async fn memory_share_borrow_brain(share: tauri::State<'_, crate::memory_share::MemoryShare>, id: String) -> Result<crate::memory_share::ShareStatus, String> {
    share.0.borrow_brain(&id)?;
    forget();
    look().await;
    Ok(share.0.status())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    async fn until(what: &str, mut ready: impl FnMut() -> bool) {
        for _ in 0..200 {
            if ready() { return; }
            tokio::time::sleep(Duration::from_millis(25)).await;
        }
        panic!("never happened: {what}");
    }

    /// Stands in for the PC's model server. "slow" never ends its answer.
    async fn model(closed: Arc<AtomicUsize>, asked: Arc<Mutex<Vec<String>>>) -> u16 {
        let tcp = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = tcp.local_addr().unwrap().port();
        tokio::spawn(async move {
            loop {
                let (mut stream, _) = tcp.accept().await.unwrap();
                let (closed, asked) = (closed.clone(), asked.clone());
                tokio::spawn(async move {
                    let Ok(ask) = read_ask(&mut stream, "pc-key").await else { return };
                    let ask = String::from_utf8(ask).unwrap();
                    asked.lock().unwrap().push(ask.clone());
                    let _ = stream.write_all(b"HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nConnection: close\r\n\r\ndata: {\"n\":1}\n\n").await;
                    if ask.contains("slow") { hung_up(&stream).await; closed.fetch_add(1, Ordering::SeqCst); return; }
                    tokio::time::sleep(Duration::from_millis(60)).await;
                    let _ = stream.write_all(format!("data: {}\n\ndata: [DONE]\n\n", "x".repeat(200_000)).as_bytes()).await;
                });
            }
        });
        port
    }

    fn core(name: &str) -> (Arc<ShareCore>, std::path::PathBuf) {
        let dir = std::env::temp_dir().join(format!("athena-brain-{}", uuid::Uuid::new_v4()));
        (ShareCore::with_ports(Some(dir.join("memory-share.json")), Box::new(|_| {}), name.into(), 0, 0), dir)
    }

    // One test, because the phone's side is one per app.
    #[tokio::test(flavor = "multi_thread")]
    async fn a_phone_thinks_with_the_pc_and_only_while_both_owners_choices_allow_it() {
        let ((pc, pc_dir), (phone, phone_dir)) = (core("Studio PC"), core("Phone"));
        for side in [&pc, &phone] { side.set_document("{\"v\":1}".into()).await.unwrap(); }
        let code = pc.show_code().await.unwrap().code.unwrap();
        phone.join(&code.code, &format!("127.0.0.1:{}", pc.port_here())).await.unwrap();
        let (closed, asked) = (Arc::new(AtomicUsize::new(0)), Arc::new(Mutex::new(Vec::new())));
        let port = model(closed.clone(), asked.clone()).await;
        let awake = Arc::new(AtomicUsize::new(0));
        let is_awake = awake.clone();
        pc.lender(Box::new(move || {
            let on = is_awake.load(Ordering::SeqCst) == 1;
            Box::pin(async move { on.then(|| Lent { endpoint: format!("http://127.0.0.1:{port}/v1"), api_key: Some("pc-key".into()),
                about: About { model: "Qwen3.5-4B".into(), wire: "qwen-local".into(), context: 16_384, vision: true } }) })
        }));
        open(phone.clone());

        // Nothing is asked before the phone's owner chose the PC.
        look().await;
        assert!(in_use().is_none() && why_not().is_none());
        assert!(phone.borrow_brain("00").is_err(), "only a connected device");
        let id = phone.status().devices[0].id.clone();
        phone.borrow_brain(&id).unwrap();
        // The PC's owner has not switched it on.
        look().await;
        assert!(in_use().is_none());
        assert_eq!(why_not(), Some(NOT_LENT));
        pc.lend_brain(true).unwrap();
        forget(); look().await;
        assert_eq!(why_not(), Some(ASLEEP));
        awake.store(1, Ordering::SeqCst);
        forget(); look().await;
        let far = in_use().expect("the PC's brain");
        assert_eq!((far.device.as_str(), far.model, far.wire, far.about.context, far.about.vision), ("Studio PC", "Qwen3.5-4B", "qwen-local", 16_384, true));
        assert_eq!(why_not(), None);

        // A question goes over and the whole answer comes back as it is written.
        let (door, key) = endpoint().await.unwrap();
        let client = reqwest::Client::builder().no_proxy().build().unwrap();
        let ask = |text: String, key: &str| client.post(format!("http://127.0.0.1:{door}/v1/chat/completions")).bearer_auth(key)
            .json(&serde_json::json!({ "messages": [{ "role": "user", "content": text }] })).send();
        let mut answer = ask("hello ".repeat(400_000), &key).await.unwrap();
        assert_eq!(answer.status(), 200);
        assert_eq!(&answer.chunk().await.unwrap().unwrap()[..], b"data: {\"n\":1}\n\n", "the first words do not wait for the last");
        let mut rest = Vec::new();
        while let Some(piece) = answer.chunk().await.unwrap() { rest.extend_from_slice(&piece); }
        assert!(rest.len() > 200_000 && rest.ends_with(b"data: [DONE]\n\n"));
        assert_eq!(asked.lock().unwrap()[0].matches("hello").count(), 400_000);

        // Another program on the phone cannot use the door.
        assert!(ask("hi".into(), "guess").await.is_err());
        assert_eq!(asked.lock().unwrap().len(), 1);

        // Stop on the phone stops the PC's model.
        let mut slow = ask("slow".into(), &key).await.unwrap();
        slow.chunk().await.unwrap();
        drop(slow);
        until("the PC's model was stopped", || closed.load(Ordering::SeqCst) == 1).await;

        // Lending ends at once, also in the middle of nothing: no question goes over.
        pc.lend_brain(false).unwrap();
        assert!(ask("after".into(), &key).await.is_err());
        assert_eq!(asked.lock().unwrap().len(), 2);
        look().await;
        assert_eq!((in_use().is_none(), why_not()), (true, Some(NOT_LENT)));

        // Both choices outlive a restart. Removing the PC ends the borrowing.
        pc.lend_brain(true).unwrap();
        let again = ShareCore::with_ports(Some(pc_dir.join("memory-share.json")), Box::new(|_| {}), "Studio PC".into(), 0, 0);
        assert!(again.status().lends_brain);
        assert_eq!(phone.status().brain_from, Some(id.clone()));
        phone.remove(&id).await.unwrap();
        assert!(phone.borrows_from().is_none() && in_use().is_none());
        assert_eq!(phone.status().brain_from, None);
        for dir in [pc_dir, phone_dir] { let _ = std::fs::remove_dir_all(dir); }
    }
}
