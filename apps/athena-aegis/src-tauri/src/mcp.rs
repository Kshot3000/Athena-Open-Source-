//! CONNECT-1: Athena's connections, as an MCP client.
//!
//! A connection is a program the owner adds (it runs here and talks over its
//! standard streams) or a web address. This file keeps the list, speaks the
//! protocol and holds the secrets; the renderer only ever sees names. What a
//! tool may do without asking is decided in ui/connections.mjs.
//!
//! Protocol: 2026-07-28 (every request stands alone), and the handshake of
//! 2024-11-05 to 2025-11-25 for servers that do not speak it yet.

use crate::{mcp_sign_in::{self, Grant}, native_aegis::contains_secret_shape, went_online};
use base64::Engine as _;
use reqwest::{header::{HeaderMap, HeaderName, HeaderValue}, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::{collections::{BTreeMap, HashMap}, io::Write, path::{Path, PathBuf}, sync::{Arc, Mutex}, time::Duration};
use tauri::{AppHandle, Manager};

const MODERN: &str = "2026-07-28";
const HANDSHAKE: &[&str] = &["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const UNSUPPORTED_VERSION: i64 = -32022;
const MAX_REPLY: usize = 4 * 1024 * 1024;
const MAX_TEXT: usize = 40_000;
const MAX_CONNECTIONS: usize = 12;
const MAX_TOOLS: usize = 200;
/// A program fetched by npx or uvx can take a while the first time.
const START: Duration = Duration::from_secs(120);
const CALL: Duration = Duration::from_secs(90);

// ── What is kept ──────────────────────────────────────────────

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase", tag = "kind")]
enum Way {
    Program { command: String, args: Vec<String>, #[serde(default)] env: BTreeMap<String, String> },
    Web { url: String, #[serde(default)] headers: BTreeMap<String, String>, #[serde(default)] grant: Option<Grant> },
}
#[derive(Clone, Serialize, Deserialize)]
struct Connection { id: String, name: String, way: Way }

/// What the renderer may know: no value of a secret, only its name.
#[derive(Serialize)]
pub struct View { id: String, name: String, kind: &'static str, place: String, secrets: Vec<String>, signed_in: bool }
impl Connection {
    fn view(&self) -> View {
        let (kind, place, secrets, signed_in) = match &self.way {
            Way::Program { command, args, env } => ("program", spelled(command, args), env.keys().cloned().collect(), false),
            Way::Web { url, headers, grant } => ("web", url.clone(), headers.keys().cloned().collect(), grant.is_some()),
        };
        View { id: self.id.clone(), name: self.name.clone(), kind, place, secrets, signed_in }
    }
}
fn spelled(command: &str, args: &[String]) -> String {
    std::iter::once(command).chain(args.iter().map(String::as_str))
        .map(|part| if part.is_empty() || part.contains([' ', '"']) { format!("{part:?}") } else { part.to_owned() }).collect::<Vec<_>>().join(" ")
}

pub const FILE: &str = "connections.json";
fn file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map(|dir| dir.join(crate::profiles::own(FILE))).map_err(|_| "App settings folder unavailable".into())
}
fn load(file: &Path) -> Vec<Connection> {
    std::fs::read_to_string(file).ok().and_then(|text| serde_json::from_str(&text).ok()).unwrap_or_default()
}
/// Kept beside the app's other settings, readable by this user only.
fn save(file: &Path, all: &[Connection]) -> Result<(), String> {
    keep_private(file, &serde_json::to_vec(all).map_err(|_| "The connection could not be saved.".to_string())?)
}
pub(crate) fn keep_private(file: &Path, bytes: &[u8]) -> Result<(), String> {
    let write = || -> std::io::Result<()> {
        if let Some(dir) = file.parent() { std::fs::create_dir_all(dir)?; }
        let next = file.with_extension("tmp");
        let _ = std::fs::remove_file(&next);
        let mut options = std::fs::OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        { use std::os::unix::fs::OpenOptionsExt; options.mode(0o600); }
        let mut out = options.open(&next)?;
        out.write_all(bytes)?;
        out.sync_all()?;
        drop(out);
        std::fs::rename(&next, file)
    };
    write().map_err(|_| "That could not be saved on this device.".into())
}
static LIST: Mutex<()> = Mutex::new(());
fn change<T>(app: &AppHandle, act: impl FnOnce(&mut Vec<Connection>) -> Result<T, String>) -> Result<T, String> {
    let _one = LIST.lock().unwrap_or_else(|broken| broken.into_inner());
    let file = file(app)?;
    let mut all = load(&file);
    let done = act(&mut all)?;
    save(&file, &all)?;
    Ok(done)
}
fn find(app: &AppHandle, id: &str) -> Result<Connection, String> {
    load(&file(app)?).into_iter().find(|each| each.id == id).ok_or_else(|| "That connection is gone.".into())
}

#[derive(Deserialize)]
pub struct Wanted {
    name: String,
    #[serde(default)] command: String,
    #[serde(default)] args: Vec<String>,
    #[serde(default)] env: BTreeMap<String, String>,
    #[serde(default)] url: String,
    #[serde(default)] headers: BTreeMap<String, String>,
}
/// Plain HTTP only inside the owner's own home; anything else is HTTPS.
pub(crate) fn web_address(text: &str) -> Result<Url, String> {
    let url = Url::parse(text.trim()).map_err(|_| "That is not a web address.".to_string())?;
    if !url.username().is_empty() || url.password().is_some() { return Err("Leave the sign-in out of the address.".into()); }
    match url.scheme() {
        "https" => Ok(url),
        "http" if at_home(&url) => Ok(url),
        "http" => Err("This address is not encrypted. Use one that starts with https.".into()),
        _ => Err("Use an address that starts with https.".into()),
    }
}
/// This device or the owner's own network: nothing sent there goes online.
pub(crate) fn at_home(url: &Url) -> bool {
    use std::net::IpAddr;
    let Some(host) = url.host_str() else { return false };
    match host.trim_matches(['[', ']']).parse::<IpAddr>() {
        Ok(IpAddr::V4(ip)) => ip.is_loopback() || ip.is_private() || ip.is_link_local(),
        Ok(IpAddr::V6(ip)) => ip.is_loopback() || (ip.segments()[0] & 0xfe00) == 0xfc00,
        Err(_) => host == "localhost" || [".local", ".lan", ".home.arpa", ".internal"].iter().any(|end| host.ends_with(end)),
    }
}
fn checked(wanted: Wanted, id: String) -> Result<Connection, String> {
    let name = wanted.name.trim().to_owned();
    if name.is_empty() || name.chars().count() > 40 || name.chars().any(char::is_control) { return Err("Give it a short name.".into()); }
    let sound = |text: &str, most: usize| text.len() <= most && !text.contains(['\0', '\n', '\r']);
    let named = |all: &BTreeMap<String, String>| all.len() <= 20 && all.iter().all(|(key, value)| {
        !key.is_empty() && key.len() <= 100 && key.chars().all(|c| c.is_ascii_alphanumeric() || "_-".contains(c)) && sound(value, 8_000)
    });
    let way = if !wanted.url.trim().is_empty() {
        let url = web_address(&wanted.url)?;
        if !named(&wanted.headers) { return Err("One of the headers can't be used.".into()); }
        if wanted.headers.keys().any(|key| ["host", "content-length", "content-type", "accept", "connection", "transfer-encoding"].contains(&key.to_ascii_lowercase().as_str()) || key.to_ascii_lowercase().starts_with("mcp-")) {
            return Err("Athena sets that header herself.".into());
        }
        Way::Web { url: url.into(), headers: wanted.headers, grant: None }
    } else {
        if cfg!(any(target_os = "android", target_os = "ios")) { return Err("On a phone a connection needs a web address.".into()); }
        let command = wanted.command.trim().to_owned();
        if command.is_empty() || !sound(&command, 500) || wanted.args.len() > 40 || !wanted.args.iter().all(|arg| sound(arg, 4_000)) || !named(&wanted.env) {
            return Err("Say which program to start.".into());
        }
        Way::Program { command, args: wanted.args, env: wanted.env }
    };
    Ok(Connection { id, name, way })
}

// ── Talking ───────────────────────────────────────────────────

/// Why a request got no result.
#[derive(Debug)]
pub(crate) enum Miss { SignIn(String), Reply(i64, String, Value), Plain(String) }
impl From<String> for Miss { fn from(text: String) -> Self { Miss::Plain(text) } }
impl Miss {
    fn words(self) -> String {
        match self {
            Miss::SignIn(_) => "SIGN_IN".into(),
            Miss::Reply(_, text, _) => clip(&text, 500),
            Miss::Plain(text) => text,
        }
    }
}
fn clip(text: &str, most: usize) -> String { text.chars().take(most).collect() }

#[derive(Clone, PartialEq, Debug)]
enum Era { Modern, Handshake(String) }

fn about() -> Value { json!({ "name": "Athena", "version": env!("CARGO_PKG_VERSION") }) }
fn request_body(id: u64, method: &str, mut params: Map<String, Value>, era: &Era) -> Value {
    if *era == Era::Modern {
        params.insert("_meta".into(), json!({
            "io.modelcontextprotocol/protocolVersion": MODERN, "io.modelcontextprotocol/clientInfo": about(), "io.modelcontextprotocol/clientCapabilities": {},
        }));
    }
    json!({ "jsonrpc": "2.0", "id": id, "method": method, "params": params })
}
fn hello() -> Map<String, Value> {
    let Value::Object(params) = json!({ "protocolVersion": HANDSHAKE[0], "capabilities": {}, "clientInfo": about() }) else { unreachable!() };
    params
}
fn answered(message: &Value) -> Result<Value, Miss> {
    if let Some(error) = message.get("error") {
        return Err(Miss::Reply(error["code"].as_i64().unwrap_or(0), error["message"].as_str().unwrap_or("It refused, and did not say why.").to_owned(), error["data"].clone()));
    }
    message.get("result").cloned().ok_or_else(|| Miss::Plain("Its answer could not be read.".into()))
}
fn agreed(hello: &Value) -> Result<Era, Miss> {
    let version = hello["protocolVersion"].as_str().unwrap_or("");
    if HANDSHAKE.contains(&version) { Ok(Era::Handshake(version.into())) } else { Err(Miss::Plain(format!("It speaks a version of the protocol Athena does not know ({}).", clip(version, 20)))) }
}

#[cfg(not(any(target_os = "android", target_os = "ios")))]
mod program {
    use super::*;
    use tokio::{io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader}, process::{Child, ChildStdin, ChildStdout, Command}};

    pub struct Program { child: Child, input: Option<ChildStdin>, output: BufReader<ChildStdout>, said: Arc<Mutex<String>>, next: u64, pub era: Era }

    /// Only what programs need to run. Athena's own keys are not among them.
    const PASSED_ON: &[&str] = &["PATH", "PATHEXT", "HOME", "USERPROFILE", "USERNAME", "USER", "APPDATA", "LOCALAPPDATA", "PROGRAMDATA", "PROGRAMFILES", "PROGRAMFILES(X86)",
        "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "COMSPEC", "TEMP", "TMP", "TMPDIR", "LANG", "LC_ALL", "SHELL", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_CACHE_HOME",
        "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "NODE_EXTRA_CA_CERTS", "SSL_CERT_FILE"];

    /// "npx" is npx.cmd on Windows, which only a full name starts.
    fn whole_name(command: &str) -> PathBuf {
        let given = PathBuf::from(command);
        if !cfg!(windows) || given.extension().is_some() || given.components().count() > 1 { return given; }
        std::env::var_os("PATH").iter().flat_map(std::env::split_paths).flat_map(|dir| ["exe", "cmd", "bat"].map(|end| dir.join(command).with_extension(end)))
            .find(|path| path.is_file()).unwrap_or(given)
    }

    impl Program {
        pub async fn start(command: &str, args: &[String], env: &BTreeMap<String, String>) -> Result<Self, Miss> {
            // A program can use the internet by itself, so none runs while the owner wants her offline.
            went_online::allowed()?;
            let mut made = Command::new(whole_name(command));
            made.args(args).env_clear()
                .envs(std::env::vars_os().filter(|(key, _)| key.to_str().is_some_and(|key| PASSED_ON.contains(&key.to_ascii_uppercase().as_str())))).envs(env)
                .stdin(std::process::Stdio::piped()).stdout(std::process::Stdio::piped()).stderr(std::process::Stdio::piped()).kill_on_drop(true);
            #[cfg(windows)]
            made.creation_flags(0x0800_0000);
            let mut child = made.spawn().map_err(|error| Miss::Plain(if error.kind() == std::io::ErrorKind::NotFound {
                let needs = match command { "npx" | "node" | "npm" => " It comes with Node.js, from nodejs.org.", "uvx" | "uv" => " It comes with uv, from astral.sh.", "docker" => " It comes with Docker.", _ => "" };
                format!("There is no program called {} on this PC.{needs}", clip(command, 60))
            } else { format!("{} could not be started.", clip(command, 60)) }))?;
            #[cfg(windows)]
            if let Some(handle) = child.raw_handle() { crate::leash::hold(handle); }
            let said = Arc::new(Mutex::new(String::new()));
            if let Some(mut errors) = child.stderr.take() {
                let said = said.clone();
                tokio::spawn(async move {
                    let mut part = [0u8; 2048];
                    while let Ok(count @ 1..) = errors.read(&mut part).await {
                        let mut said = said.lock().unwrap_or_else(|broken| broken.into_inner());
                        said.push_str(&String::from_utf8_lossy(&part[..count]));
                        let cut = said.char_indices().rev().nth(1500).map_or(0, |(at, _)| at);
                        said.drain(..cut);
                    }
                });
            }
            let (input, output) = (child.stdin.take(), BufReader::new(child.stdout.take().ok_or_else(|| Miss::Plain("It could not be reached.".into()))?));
            let mut program = Self { child, input, output, said, next: 0, era: Era::Modern };
            program.meet().await?;
            Ok(program)
        }
        async fn send(&mut self, message: &Value) -> Result<(), Miss> {
            let line = format!("{message}\n");
            let input = self.input.as_mut().ok_or_else(|| Miss::Plain("It has stopped.".into()))?;
            if input.write_all(line.as_bytes()).await.is_err() || input.flush().await.is_err() { return Err(self.gone().await); }
            Ok(())
        }
        /// The last thing it said before it stopped is the useful part.
        async fn gone(&mut self) -> Miss {
            tokio::time::sleep(Duration::from_millis(150)).await;
            let said = self.said.lock().unwrap_or_else(|broken| broken.into_inner()).clone();
            let last = said.lines().rev().map(str::trim).filter(|line| !line.is_empty() && !contains_secret_shape(line)).take(3).collect::<Vec<_>>();
            Miss::Plain(if last.is_empty() { "The program stopped.".into() } else { format!("The program stopped. It said: {}", clip(&last.into_iter().rev().collect::<Vec<_>>().join(" "), 400)) })
        }
        /// The next message that answers something. Other lines are not for us.
        async fn read(&mut self) -> Result<Value, Miss> {
            loop {
                let mut line = Vec::new();
                let count = (&mut self.output).take(MAX_REPLY as u64 + 1).read_until(b'\n', &mut line).await.map_err(|_| Miss::Plain("It could not be read.".into()))?;
                if count == 0 { return Err(self.gone().await); }
                if line.len() > MAX_REPLY { return Err(Miss::Plain("Its answer is too long.".into())); }
                let Ok(message) = serde_json::from_slice::<Value>(&line) else { continue };
                // An older server may ask something of its own.
                if message.get("method").is_some() {
                    if let Some(id) = message.get("id").filter(|id| !id.is_null()) {
                        let reply = if message["method"] == "ping" { json!({ "jsonrpc": "2.0", "id": id, "result": {} }) }
                            else { json!({ "jsonrpc": "2.0", "id": id, "error": { "code": -32601, "message": "Athena does not offer this" } }) };
                        self.send(&reply).await?;
                    }
                    continue;
                }
                if message.get("id").is_some() { return Ok(message); }
            }
        }
        fn id(&mut self) -> u64 { self.next += 1; self.next }
        /// Ask which protocol it speaks. An older server refuses the question,
        /// or says nothing, and is greeted the older way.
        async fn meet(&mut self) -> Result<(), Miss> {
            let probe = self.id();
            self.send(&request_body(probe, "server/discover", Map::new(), &Era::Modern)).await?;
            let mut greeting = None;
            let start = tokio::time::Instant::now();
            loop {
                let wait = if greeting.is_none() { Duration::from_secs(8) } else { START.saturating_sub(start.elapsed()) };
                let message = match tokio::time::timeout(wait, self.read()).await {
                    Ok(message) => Some(message?),
                    Err(_) if greeting.is_some() => return Err(Miss::Plain("It did not answer in two minutes.".into())),
                    Err(_) => None,
                };
                if let Some(message) = &message {
                    if message["id"] == json!(probe) {
                        match answered(message) {
                            Ok(found) if found["supportedVersions"].as_array().is_none_or(|all| all.iter().any(|each| each == MODERN)) => { self.era = Era::Modern; return Ok(()); }
                            Err(Miss::Reply(UNSUPPORTED_VERSION, _, data)) if !data["supported"].as_array().is_some_and(|all| all.iter().any(|each| HANDSHAKE.iter().any(|known| each == known))) =>
                                return Err(Miss::Plain("It only speaks a newer version of the protocol than Athena knows.".into())),
                            _ => {}
                        }
                    } else if greeting.is_some_and(|id: u64| message["id"] == json!(id)) {
                        self.era = agreed(&answered(message)?)?;
                        return self.send(&json!({ "jsonrpc": "2.0", "method": "notifications/initialized" })).await;
                    }
                }
                if greeting.is_none() {
                    let id = self.id();
                    self.send(&request_body(id, "initialize", hello(), &Era::Handshake(String::new()))).await?;
                    greeting = Some(id);
                }
            }
        }
        pub async fn ask(&mut self, method: &str, params: Map<String, Value>) -> Result<Value, Miss> {
            went_online::allowed()?;
            let id = self.id();
            self.send(&request_body(id, method, params, &self.era.clone())).await?;
            let answer = async { loop { let message = self.read().await?; if message["id"] == json!(id) { return answered(&message); } } };
            match tokio::time::timeout(CALL, answer).await {
                Ok(answer) => answer,
                Err(_) => { let _ = self.send(&json!({ "jsonrpc": "2.0", "method": "notifications/cancelled", "params": { "requestId": id } })).await; Err(Miss::Plain("It did not answer in time.".into())) }
            }
        }
        pub fn running(&mut self) -> bool { matches!(self.child.try_wait(), Ok(None)) }
        /// Closing its input asks it to leave; after two seconds it is made to.
        pub async fn stop(mut self) {
            self.input = None;
            if tokio::time::timeout(Duration::from_secs(2), self.child.wait()).await.is_ok() { return; }
            // npx starts another program, which Windows would leave behind.
            #[cfg(windows)]
            if let Some(id) = self.child.id() { let _ = Command::new("taskkill").args(["/PID", &id.to_string(), "/T", "/F"]).creation_flags(0x0800_0000).status().await; }
            let _ = self.child.kill().await;
        }
    }
}
#[cfg(not(any(target_os = "android", target_os = "ios")))]
use program::Program;

/// One request to a web address, listed on the Privacy page first unless it
/// stays in the owner's own network.
pub(crate) async fn send(request: reqwest::RequestBuilder) -> Result<reqwest::Response, String> {
    let (client, request) = request.build_split();
    let request = request.map_err(|_| "That request could not be made.".to_string())?;
    if !at_home(request.url()) { went_online::leaving(request.url())?; }
    client.execute(request).await.map_err(|error| if error.is_timeout() { "It did not answer in time.".into() } else { format!("{} could not be reached.", error.url().and_then(Url::host_str).unwrap_or("The address")) })
}
pub(crate) fn client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder().redirect(reqwest::redirect::Policy::none()).connect_timeout(Duration::from_secs(10)).timeout(CALL)
        .user_agent(concat!("Athena/", env!("CARGO_PKG_VERSION"))).build().map_err(|_| "Athena could not start the request.".into())
}
pub(crate) async fn body(mut response: reqwest::Response, most: usize) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    while let Some(part) = response.chunk().await.map_err(|_| "Its answer broke off.".to_string())? {
        bytes.extend_from_slice(&part);
        if bytes.len() > most { return Err("Its answer is too long.".into()); }
    }
    Ok(bytes)
}

struct Web { client: reqwest::Client, url: Url, headers: HeaderMap, era: Era, session: Option<HeaderValue>, next: u64 }
impl Web {
    async fn start(url: &str, headers: &BTreeMap<String, String>, token: Option<&str>) -> Result<Self, Miss> {
        let mut all = HeaderMap::new();
        let secret = |value: &str| HeaderValue::from_str(value).map(|mut value| { value.set_sensitive(true); value }).map_err(|_| "A saved key can't be sent.".to_string());
        for (name, value) in headers { all.insert(HeaderName::from_bytes(name.as_bytes()).map_err(|_| "A saved header can't be sent.".to_string())?, secret(value)?); }
        if let Some(token) = token { all.insert("authorization", secret(&format!("Bearer {token}"))?); }
        let mut web = Self { client: client()?, url: web_address(url)?, headers: all, era: Era::Modern, session: None, next: 0 };
        web.meet().await?;
        Ok(web)
    }
    async fn post(&mut self, message: &Value, more: HeaderMap) -> Result<Option<Value>, Miss> {
        let mut request = self.client.post(self.url.clone()).headers(self.headers.clone()).headers(more).header("accept", "application/json, text/event-stream").json(message);
        match &self.era {
            Era::Modern => {
                request = request.header("mcp-protocol-version", MODERN).header("mcp-method", message["method"].as_str().unwrap_or(""));
                if let Some(name) = message["params"]["name"].as_str() { request = request.header("mcp-name", header_text(name)); }
            }
            Era::Handshake(version) if !version.is_empty() => request = request.header("mcp-protocol-version", version),
            Era::Handshake(_) => {}
        }
        if let Some(session) = &self.session { request = request.header("mcp-session-id", session); }
        let mut response = send(request).await?;
        let status = response.status();
        if status == 401 { return Err(Miss::SignIn(response.headers().get("www-authenticate").and_then(|value| value.to_str().ok()).unwrap_or("").to_owned())); }
        if let Some(session) = response.headers().get("mcp-session-id") { if self.era != Era::Modern { self.session = Some(session.clone()); } }
        if status.is_redirection() { return Err(Miss::Plain("That address sends Athena somewhere else. Use the final address.".into())); }
        let Some(id) = message.get("id") else { return Ok(None) };
        let stream = response.headers().get("content-type").and_then(|kind| kind.to_str().ok()).is_some_and(|kind| kind.starts_with("text/event-stream"));
        let found = if stream {
            let (mut held, mut found) = (Vec::new(), None);
            'read: while let Some(part) = response.chunk().await.map_err(|_| "Its answer broke off.".to_string())? {
                held.extend_from_slice(&part);
                if held.len() > MAX_REPLY { return Err(Miss::Plain("Its answer is too long.".into())); }
                while let Some((event, rest)) = next_event(&held) {
                    held = rest;
                    if let Some(message) = event.filter(|message| message.get("id") == Some(id) && message.get("method").is_none()) { found = Some(message); break 'read; }
                }
            }
            found
        } else { serde_json::from_slice(&body(response, MAX_REPLY).await?).ok() };
        match found {
            Some(message) => answered(&message).map(Some),
            None if status == 403 => Err(Miss::Plain("It refused: this key or sign-in is not allowed to do that.".into())),
            None => Err(Miss::Reply(-i64::from(status.as_u16()), format!("It answered with an error ({}).", status.as_u16()), Value::Null)),
        }
    }
    fn id(&mut self) -> u64 { self.next += 1; self.next }
    async fn meet(&mut self) -> Result<(), Miss> {
        let id = self.id();
        match self.post(&request_body(id, "server/discover", Map::new(), &Era::Modern), HeaderMap::new()).await {
            Ok(Some(found)) if found["supportedVersions"].as_array().is_none_or(|all| all.iter().any(|each| each == MODERN)) => return Ok(()),
            Err(miss @ (Miss::SignIn(_) | Miss::Plain(_))) => return Err(miss),
            Err(Miss::Reply(UNSUPPORTED_VERSION, _, data)) if !data["supported"].as_array().is_some_and(|all| all.iter().any(|each| HANDSHAKE.iter().any(|known| each == known))) =>
                return Err(Miss::Plain("It only speaks a newer version of the protocol than Athena knows.".into())),
            _ => {}
        }
        self.greet().await
    }
    async fn greet(&mut self) -> Result<(), Miss> {
        (self.era, self.session) = (Era::Handshake(String::new()), None);
        let id = self.id();
        let found = self.post(&request_body(id, "initialize", hello(), &self.era.clone()), HeaderMap::new()).await?.unwrap_or(Value::Null);
        self.era = agreed(&found)?;
        self.post(&json!({ "jsonrpc": "2.0", "method": "notifications/initialized" }), HeaderMap::new()).await.map(|_| ())
    }
    async fn ask(&mut self, method: &str, params: Map<String, Value>, more: HeaderMap) -> Result<Value, Miss> {
        for again in [true, false] {
            let id = self.id();
            match self.post(&request_body(id, method, params.clone(), &self.era.clone()), more.clone()).await {
                // An older server forgot the session: greet it again, once.
                Err(Miss::Reply(-404, ..)) if again && self.session.is_some() => self.greet().await?,
                done => return done.map(|found| found.unwrap_or(Value::Null)),
            }
        }
        unreachable!()
    }
}
/// One event of a text/event-stream, and what is left after it.
fn next_event(held: &[u8]) -> Option<(Option<Value>, Vec<u8>)> {
    let end = (0..held.len()).find_map(|at| [&b"\r\n\r\n"[..], b"\n\n", b"\r\r"].iter().find(|gap| held[at..].starts_with(gap)).map(|gap| (at, gap.len())))?;
    let text = String::from_utf8_lossy(&held[..end.0]);
    let data = text.lines().filter_map(|line| line.strip_prefix("data:")).map(|line| line.strip_prefix(' ').unwrap_or(line)).collect::<Vec<_>>().join("\n");
    Some((serde_json::from_str(&data).ok(), held[end.0 + end.1..].to_vec()))
}
/// Header values are plain ASCII; anything else travels as base64.
fn header_text(value: &str) -> String {
    let plain = !value.is_empty() && value.trim() == value && value.bytes().all(|b| (0x20..0x7f).contains(&b)) && !(value.starts_with("=?base64?") && value.ends_with("?="));
    if plain { value.to_owned() } else { format!("=?base64?{}?=", base64::engine::general_purpose::STANDARD.encode(value)) }
}
/// Parameters a tool asks to see in a header too: (path, header name). None
/// when the tool's own description breaks the rules for them.
fn header_params(schema: &Value) -> Option<Vec<(Vec<String>, String)>> {
    fn walk(schema: &Value, path: &mut Vec<String>, found: &mut Vec<(Vec<String>, String)>, depth: usize) -> bool {
        let Some(all) = schema["properties"].as_object().filter(|_| depth < 6) else { return true };
        all.iter().all(|(key, each)| {
            path.push(key.clone());
            let sound = match each.get("x-mcp-header") {
                None => walk(each, path, found, depth + 1),
                Some(name) => name.as_str().is_some_and(|name| {
                    let fine = !name.is_empty() && name.bytes().all(|b| b.is_ascii_alphanumeric() || b"!#$%&'*+-.^_`|~".contains(&b))
                        && ["string", "integer", "boolean"].iter().any(|kind| each["type"] == *kind) && !found.iter().any(|(_, other)| other.eq_ignore_ascii_case(name));
                    if fine { found.push((path.clone(), name.to_owned())); }
                    fine
                }),
            };
            path.pop();
            sound
        })
    }
    let mut found = Vec::new();
    walk(schema, &mut Vec::new(), &mut found, 0).then_some(found)
}

// ── Open connections ──────────────────────────────────────────

enum Line {
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    Program(Box<Program>),
    Web(Web),
}
struct Open { line: Line, headers: HashMap<String, Vec<(Vec<String>, String)>> }
type Slot = Arc<tokio::sync::Mutex<Option<Open>>>;
static OPEN: Mutex<Option<HashMap<String, Slot>>> = Mutex::new(None);
fn slot(id: &str) -> Slot {
    OPEN.lock().unwrap_or_else(|broken| broken.into_inner()).get_or_insert_with(HashMap::new).entry(id.to_owned()).or_default().clone()
}
async fn hang_up(id: &str) {
    let slot = OPEN.lock().unwrap_or_else(|broken| broken.into_inner()).as_mut().and_then(|all| all.remove(id));
    if let Some(open) = match slot { Some(slot) => slot.lock().await.take(), None => None } {
        match open.line {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            Line::Program(program) => program.stop().await,
            Line::Web(_) => {}
        }
    }
}
/// For "keep her offline": every program she started is asked to leave.
pub fn hang_up_all() {
    let ids: Vec<String> = OPEN.lock().unwrap_or_else(|broken| broken.into_inner()).iter().flat_map(|all| all.keys().cloned()).collect();
    for id in ids { tauri::async_runtime::spawn(async move { hang_up(&id).await }); }
}

async fn connect(way: &Way) -> Result<Open, Miss> {
    let line = match way {
        #[cfg(not(any(target_os = "android", target_os = "ios")))]
        Way::Program { command, args, env } => Line::Program(Box::new(Program::start(command, args, env).await?)),
        #[cfg(any(target_os = "android", target_os = "ios"))]
        Way::Program { .. } => return Err(Miss::Plain("On a phone a connection needs a web address.".into())),
        Way::Web { url, headers, grant } => Line::Web(Web::start(url, headers, grant.as_ref().map(|grant| grant.token.as_str())).await?),
    };
    Ok(Open { line, headers: HashMap::new() })
}
impl Open {
    fn alive(&mut self) -> bool {
        match &mut self.line {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            Line::Program(program) => program.running(),
            Line::Web(_) => true,
        }
    }
    async fn ask(&mut self, method: &str, params: Map<String, Value>, more: HeaderMap) -> Result<Value, Miss> {
        match &mut self.line {
            #[cfg(not(any(target_os = "android", target_os = "ios")))]
            Line::Program(program) => program.ask(method, params).await,
            Line::Web(web) => web.ask(method, params, more).await,
        }
    }
    async fn tools(&mut self) -> Result<Vec<Value>, Miss> {
        let (mut tools, mut cursor) = (Vec::new(), None::<Value>);
        for _ in 0..10 {
            let page = self.ask("tools/list", cursor.take().map(|cursor| Map::from_iter([("cursor".to_owned(), cursor)])).unwrap_or_default(), HeaderMap::new()).await?;
            for tool in page["tools"].as_array().into_iter().flatten() {
                let Some(name) = tool["name"].as_str().filter(|name| !name.is_empty() && name.len() <= 128 && !name.contains(char::is_control)) else { continue };
                let Some(headers) = header_params(&tool["inputSchema"]) else { continue };
                self.headers.insert(name.to_owned(), headers);
                let schema = if tool["inputSchema"].to_string().len() <= 12_000 { tool["inputSchema"].clone() } else { json!({ "type": "object" }) };
                let hint = |key: &str| tool["annotations"][key].as_bool();
                tools.push(json!({ "name": name, "title": clip(tool["title"].as_str().or(tool["annotations"]["title"].as_str()).unwrap_or(""), 100),
                    "about": clip(tool["description"].as_str().unwrap_or(""), 1000), "schema": schema, "reads": hint("readOnlyHint"), "destroys": hint("destructiveHint") }));
            }
            cursor = page.get("nextCursor").filter(|cursor| cursor.is_string()).cloned();
            if cursor.is_none() || tools.len() >= MAX_TOOLS { break; }
        }
        tools.truncate(MAX_TOOLS);
        Ok(tools)
    }
    async fn call(&mut self, tool: &str, args: &Map<String, Value>) -> Result<Value, Miss> {
        let mut more = HeaderMap::new();
        for (path, name) in self.headers.get(tool).into_iter().flatten() {
            let value = path.iter().try_fold(None, |at: Option<&Value>, key| at.map_or(args.get(key), |at| at.get(key)).map(Some)).flatten();
            let text = match value { Some(Value::String(text)) => text.clone(), Some(value @ (Value::Bool(_) | Value::Number(_))) => value.to_string(), _ => continue };
            if let (Ok(name), Ok(text)) = (HeaderName::from_bytes(format!("mcp-param-{name}").as_bytes()), HeaderValue::from_str(&header_text(&text))) { more.insert(name, text); }
        }
        let Value::Object(params) = json!({ "name": tool, "arguments": args }) else { unreachable!() };
        let found = self.ask("tools/call", params, more).await?;
        if found["resultType"] == "input_required" { return Err(Miss::Plain("It wants to ask you something in a way Athena does not support yet.".into())); }
        Ok(shown(&found))
    }
}
/// The words of a result. A line shaped like a credential stays here.
fn shown(result: &Value) -> Value {
    let mut parts: Vec<String> = result["content"].as_array().into_iter().flatten().filter_map(|part| match part["type"].as_str()? {
        "text" => part["text"].as_str().map(str::to_owned),
        "resource" => part["resource"]["text"].as_str().map(str::to_owned),
        "resource_link" => Some(format!("{} {}", part["name"].as_str().unwrap_or("Link:"), part["uri"].as_str().unwrap_or(""))),
        kind => Some(format!("[{kind}, not shown]")),
    }).collect();
    if parts.iter().all(|part| part.trim().is_empty()) { if let Some(value) = result.get("structuredContent").filter(|value| !value.is_null()) { parts = vec![value.to_string()]; } }
    let (mut text, mut withheld) = (String::new(), 0);
    for line in parts.join("\n").lines() {
        if contains_secret_shape(line) { withheld += 1; continue; }
        if text.len() + line.len() > MAX_TEXT { text.push_str(&clip(line, MAX_TEXT.saturating_sub(text.len()) / 4)); text.push_str("\n[cut here: the answer was longer]"); break; }
        text.push_str(line); text.push('\n');
    }
    if contains_secret_shape(&text) { text = String::new(); withheld += 1; }
    json!({ "text": text.trim_end(), "failed": result["isError"] == true, "withheld": withheld })
}

enum Work { Tools, Call(String, Map<String, Value>) }
impl Open {
    async fn work(&mut self, work: &Work) -> Result<Value, Miss> {
        match work {
            Work::Tools => self.tools().await.map(Value::Array),
            Work::Call(tool, args) => {
                if self.headers.is_empty() { self.tools().await?; }
                self.call(tool, args).await
            }
        }
    }
}
/// Run one request on an open connection, opening it if needed. A sign-in
/// that ran out is renewed once.
async fn with(app: &AppHandle, id: &str, work: &Work) -> Result<Value, String> {
    let slot = slot(id);
    let mut held = slot.lock().await;
    for again in [true, false] {
        let connection = find(app, id)?;
        if !held.as_mut().is_some_and(Open::alive) { *held = None; }
        let done = match held.as_mut() {
            Some(open) => open.work(work).await,
            None => match connect(&connection.way).await { Ok(open) => held.insert(open).work(work).await, Err(miss) => Err(miss) },
        };
        match done {
            Err(Miss::SignIn(_)) if again => {
                *held = None;
                let Way::Web { url, grant: Some(grant), .. } = &connection.way else { return Err("SIGN_IN".into()) };
                let Ok(fresh) = mcp_sign_in::renew(grant, url).await else { return Err("SIGN_IN".into()) };
                keep_grant(app, id, Some(fresh))?;
            }
            Err(miss) => return Err(miss.words()),
            Ok(done) => return Ok(done),
        }
    }
    Err("SIGN_IN".into())
}
fn keep_grant(app: &AppHandle, id: &str, fresh: Option<Grant>) -> Result<(), String> {
    change(app, |all| {
        if let Some(Connection { way: Way::Web { grant, .. }, .. }) = all.iter_mut().find(|each| each.id == id) { *grant = fresh; }
        Ok(())
    })
}

// ── Commands ──────────────────────────────────────────────────

pub(crate) fn only_main(window: &tauri::WebviewWindow) -> Result<(), String> {
    if window.label() == "main" { Ok(()) } else { Err("Only Athena's own window can do this.".into()) }
}
#[tauri::command]
pub fn connection_list(app: AppHandle) -> Result<Vec<View>, String> { Ok(load(&file(&app)?).iter().map(Connection::view).collect()) }

/// Add one. A program is started only after the owner's yes in a system
/// window that spells it out, so nothing on a page can start one.
#[tauri::command]
pub async fn connection_add(app: AppHandle, window: tauri::WebviewWindow, wanted: Wanted) -> Result<View, String> {
    only_main(&window)?;
    let made = checked(wanted, uuid::Uuid::new_v4().to_string())?;
    let taken = load(&file(&app)?);
    if taken.len() >= MAX_CONNECTIONS { return Err(format!("Athena keeps up to {MAX_CONNECTIONS} connections. Remove one first.")); }
    if taken.iter().any(|each| each.name.eq_ignore_ascii_case(&made.name)) { return Err("There is already a connection with that name.".into()); }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    if let Way::Program { command, args, env } = &made.way {
        use tauri_plugin_dialog::{DialogExt, MessageDialogButtons};
        let (asked, line) = (app.clone(), clip(&spelled(command, args), 1500));
        let keys = if env.is_empty() { String::new() } else { format!("\n\nIt is given: {}", env.keys().cloned().collect::<Vec<_>>().join(", ")) };
        let words = format!("“{}” is a program on this PC:\n\n{line}{keys}\n\nIt runs with your own rights, like any program you start: it can use your files and the internet. Add it only if you trust where it comes from.", made.name);
        let yes = tokio::task::spawn_blocking(move || asked.dialog().message(words).title("Let Athena start this program?")
            .buttons(MessageDialogButtons::OkCancelCustom("Allow".into(), "Don't allow".into())).blocking_show()).await.map_err(|_| "The question was interrupted.".to_string())?;
        if !yes { return Err("Not added.".into()); }
    }
    change(&app, |all| { all.push(made.clone()); Ok(made.view()) })
}
#[tauri::command]
pub async fn connection_remove(app: AppHandle, window: tauri::WebviewWindow, id: String) -> Result<(), String> {
    only_main(&window)?;
    hang_up(&id).await;
    change(&app, |all| { all.retain(|each| each.id != id); Ok(()) })
}
#[tauri::command]
pub async fn connection_tools(app: AppHandle, window: tauri::WebviewWindow, id: String) -> Result<Value, String> {
    only_main(&window)?;
    with(&app, &id, &Work::Tools).await
}
#[tauri::command]
pub async fn connection_call(app: AppHandle, window: tauri::WebviewWindow, id: String, tool: String, args: Map<String, Value>) -> Result<Value, String> {
    only_main(&window)?;
    let text = Value::Object(args.clone()).to_string();
    if text.len() > 32_000 { return Err("That is too much to send in one step.".into()); }
    if contains_secret_shape(&text) { return Err("Aegis stopped this: it looks like a credential.".into()); }
    with(&app, &id, &Work::Call(tool, args)).await
}
/// The owner signs in at the service, in their own browser.
#[tauri::command]
pub async fn connection_sign_in(app: AppHandle, window: tauri::WebviewWindow, id: String) -> Result<View, String> {
    only_main(&window)?;
    let connection = find(&app, &id)?;
    let Way::Web { url, headers, .. } = &connection.way else { return Err("This connection has no sign-in.".into()) };
    let challenge = match Web::start(url, headers, None).await { Err(Miss::SignIn(challenge)) => challenge, Err(miss) => return Err(miss.words()), Ok(_) => return Ok(connection.view()) };
    let grant = mcp_sign_in::sign_in(url, &challenge, crate::pc_open::open_web).await?;
    hang_up(&id).await;
    keep_grant(&app, &id, Some(grant))?;
    find(&app, &id).map(|each| each.view())
}
#[tauri::command]
pub async fn connection_sign_out(app: AppHandle, window: tauri::WebviewWindow, id: String) -> Result<View, String> {
    only_main(&window)?;
    hang_up(&id).await;
    keep_grant(&app, &id, None)?;
    find(&app, &id).map(|each| each.view())
}
#[tauri::command]
pub async fn connection_stop(id: String) { hang_up(&id).await; }

#[cfg(test)]
#[path = "mcp_tests.rs"]
mod tests;
