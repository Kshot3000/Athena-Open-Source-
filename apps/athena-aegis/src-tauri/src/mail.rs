//! MAIL-1: the owner's own email. Read with IMAP, sent with SMTP, always
//! over TLS, with an app password kept sealed on this device.
//!
//! - Nothing is sent, marked or saved without a call from the main window,
//!   and `ui/mail-view.mjs` calls `mail_send` only from the Send button on
//!   the card that shows the address, the subject and the words. No tool of
//!   the model reaches this file.
//! - A letter reaches the screen as plain text: no pictures, no links that
//!   load, no scripts, so opening one tells its sender nothing.
//! - Reading is done with PEEK, so a letter she sums up stays unread.
use async_imap::types::{Flag, NameAttribute};
use futures_util::TryStreamExt;
use lettre::{message::Mailbox, transport::smtp::{authentication::Credentials, client::{Tls, TlsParameters}}, AsyncSmtpTransport, AsyncTransport, Message, Tokio1Executor};
use mail_parser::{HeaderValue, MessageParser, MimeHeaders};
use serde::{Deserialize, Serialize};
use std::{path::PathBuf, sync::Arc, time::Duration};
use tauri::{AppHandle, Manager, WebviewWindow};
use tokio_rustls::{client::TlsStream, rustls};

pub const FILE: &str = "mail.bin";
const MAX_ACCOUNTS: usize = 6;
const MAX_LETTER: usize = 3_000_000;
const MAX_TEXT: usize = 60_000;
const MAX_SHOWN: usize = 50;
const MAX_TO: usize = 20;
const WAIT: Duration = Duration::from_secs(40);
const GONE: &str = "That letter is no longer there.";

#[derive(Clone, Serialize, Deserialize)]
struct Server { host: String, port: u16 }
#[derive(Clone, Serialize, Deserialize)]
struct Account { id: String, name: String, address: String, password: String, read: Server, send: Server }
/// What the screen may know.
#[derive(Serialize)]
pub struct View { id: String, name: String, address: String }
impl Account {
    fn view(&self) -> View { View { id: self.id.clone(), name: self.name.clone(), address: self.address.clone() } }
    /// Apple wants only the front part of the address to read, the whole to send.
    fn reader(&self) -> &str { if self.read.host == "imap.mail.me.com" { self.address.split('@').next().unwrap_or_default() } else { &self.address } }
}

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map(|dir| dir.join(crate::profiles::own(FILE))).map_err(|_| "App settings folder unavailable".into())
}
fn accounts(app: &AppHandle) -> Result<Vec<Account>, String> {
    Ok(crate::sealed::open(&file(app)?)?.and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default())
}
fn keep(app: &AppHandle, all: &[Account]) -> Result<(), String> {
    crate::sealed::keep(&file(app)?, &serde_json::to_vec(all).map_err(|_| "That could not be saved on this device.".to_string())?)
}
fn account(app: &AppHandle, id: &str) -> Result<Account, String> { accounts(app)?.into_iter().find(|each| each.id == id).ok_or_else(|| "That email account is no longer linked.".into()) }
/// Every account and its password, when the owner has her forget all.
pub fn forget(app: &AppHandle) -> Result<(), String> {
    match std::fs::remove_file(file(app)?) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("The linked email could not be removed. Close Athena, open her again and retry.".into()),
        _ => Ok(()),
    }
}

/// The servers of the services whose app passwords work here.
fn known(address: &str) -> Result<Option<(Server, Server)>, String> {
    let domain = address.rsplit('@').next().unwrap_or_default().to_ascii_lowercase();
    let pair = |read: &str, send: &str, port| Some((Server { host: read.into(), port: 993 }, Server { host: send.into(), port }));
    Ok(match domain.as_str() {
        "gmail.com" | "googlemail.com" => pair("imap.gmail.com", "smtp.gmail.com", 465),
        "icloud.com" | "me.com" | "mac.com" => pair("imap.mail.me.com", "smtp.mail.me.com", 587),
        "fastmail.com" | "fastmail.fm" => pair("imap.fastmail.com", "smtp.fastmail.com", 465),
        "aol.com" => pair("imap.aol.com", "smtp.aol.com", 465),
        "ymail.com" | "rocketmail.com" => pair("imap.mail.yahoo.com", "smtp.mail.yahoo.com", 465),
        other if other.starts_with("yahoo.") => pair("imap.mail.yahoo.com", "smtp.mail.yahoo.com", 465),
        "outlook.com" | "hotmail.com" | "live.com" | "msn.com" => return Err("Microsoft lets only apps registered with them into Outlook.com mail, and Athena is not registered yet.".into()),
        _ => None,
    })
}
/// "mail.example.org" or "mail.example.org:993".
fn server(text: &str, port: u16) -> Result<Server, String> {
    let text = text.trim().to_ascii_lowercase();
    let (host, port) = match text.rsplit_once(':') { Some((host, given)) => (host.to_owned(), given.parse().map_err(|_| "That server address can't be used.")?), None => (text, port) };
    if host.is_empty() || host.len() > 200 || !host.contains('.') || !host.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-') { return Err("Type the server like mail.example.org.".into()); }
    Ok(Server { host, port })
}

/// Listed on the privacy page, and refused while she is offline.
fn leaving(scheme: &str, server: &Server) -> Result<(), String> {
    crate::went_online::leaving(&reqwest::Url::parse(&format!("{scheme}://{}:{}/", server.host, server.port)).map_err(|_| "That server address can't be used.".to_string())?)
}
fn unreachable(server: &Server) -> String { format!("{} could not be reached safely. Check the connection and try again.", server.host) }
fn refused() -> String { "The address or password was not accepted. Most services want an app password made for this, not your normal one.".into() }
async fn soon<T>(server: &Server, work: impl std::future::Future<Output = Result<T, String>>) -> Result<T, String> {
    tokio::time::timeout(WAIT, work).await.unwrap_or_else(|_| Err(format!("{} took too long to answer.", server.host)))
}

fn roots() -> rustls::RootCertStore {
    let mut roots = rustls::RootCertStore::empty();
    roots.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());
    #[cfg(test)]
    if let Some(der) = tests::own_root() { roots.add(der.into()).unwrap(); }
    roots
}
type Session = async_imap::Session<TlsStream<tokio::net::TcpStream>>;
#[allow(deprecated)] // The ring provider is what every other request here uses.
async fn sign_in(account: &Account) -> Result<Session, String> {
    let server = &account.read;
    leaving("imaps", server)?;
    let lost = |_| unreachable(server);
    let config = rustls::ClientConfig::builder_with_provider(Arc::new(rustls::crypto::ring::default_provider())).with_safe_default_protocol_versions().map_err(|_| unreachable(server))?.with_root_certificates(roots()).with_no_client_auth();
    let name = rustls::pki_types::ServerName::try_from(server.host.clone()).map_err(|_| unreachable(server))?;
    let tcp = tokio::net::TcpStream::connect((server.host.as_str(), server.port)).await.map_err(lost)?;
    let mut client = async_imap::Client::new(tokio_rustls::TlsConnector::from(Arc::new(config)).connect(name, tcp).await.map_err(lost)?);
    client.read_response().await.map_err(lost)?.ok_or_else(|| unreachable(server))?;
    client.login(account.reader(), &account.password).await.map_err(|(error, _)| match error { async_imap::error::Error::No(_) | async_imap::error::Error::Bad(_) => refused(), _ => unreachable(server) })
}
fn odd(_: async_imap::error::Error) -> String { "The mail server sent an answer that could not be used. Try again.".into() }

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Person { name: String, address: String }
fn people(list: Option<&mail_parser::Address<'_>>) -> Vec<Person> {
    list.map(|list| list.iter().filter_map(|one| Some(Person { name: line(one.name().unwrap_or_default(), 120), address: line(one.address()?, 254) })).take(60).collect()).unwrap_or_default()
}
/// One line, without anything that could redraw the words around it.
fn line(text: &str, most: usize) -> String { text.split(|c: char| c.is_whitespace() || c.is_control()).filter(|word| !word.is_empty()).collect::<Vec<_>>().join(" ").chars().filter(|c| !hidden(*c)).take(most).collect() }
fn hidden(c: char) -> bool { matches!(c, '\u{200b}'..='\u{200f}' | '\u{202a}'..='\u{202e}' | '\u{2060}'..='\u{2069}' | '\u{feff}' | '\u{ad}' | '\u{34f}' | '\u{e0000}'..='\u{e007f}') }
fn words(text: &str) -> String {
    let mut out = String::new(); let mut blank = 0;
    for row in text.replace("\r\n", "\n").split('\n') {
        let row: String = row.chars().filter(|c| (!c.is_control() || *c == '\t') && !hidden(*c)).collect();
        let row = row.trim_end().replace('\u{a0}', " ");
        if row.trim().is_empty() { blank += 1; if blank > 1 { continue; } } else { blank = 0; }
        out.push_str(if row.trim().is_empty() { "" } else { &row }); out.push('\n');
        if out.len() > MAX_TEXT { break; }
    }
    out.trim().to_owned()
}

#[derive(Serialize)]
pub struct Head { folder: String, uid: u32, from: Vec<Person>, to: Vec<Person>, subject: String, when: i64, unread: bool }
#[derive(Serialize)]
pub struct Listed { heads: Vec<Head>, unread: usize, more: bool }
#[derive(Deserialize, Default)]
#[serde(default, deny_unknown_fields)]
pub struct Find { from: String, words: String, unread: bool, since: String }

/// What the server is asked for. Words go in quotes; a letter outside plain
/// ASCII splits a word, because older servers refuse it.
fn criteria(find: &Find) -> String {
    let plain = |text: &str| text.split(|c: char| !c.is_ascii() || c.is_ascii_control() || c.is_whitespace() || matches!(c, '"' | '\\')).filter(|part| part.len() > 1).take(8).map(str::to_owned).collect::<Vec<_>>();
    let mut asks: Vec<String> = plain(&find.from).iter().map(|part| format!("FROM \"{part}\"")).collect();
    asks.extend(plain(&find.words).iter().map(|part| format!("TEXT \"{part}\"")));
    if find.unread { asks.push("UNSEEN".into()); }
    // 5-Dec-2026, made by the screen.
    if find.since.len() <= 11 && !find.since.is_empty() && find.since.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-') { asks.push(format!("SINCE {}", find.since)); }
    asks.join(" ")
}
async fn list(account: &Account, find: &Find, skip: usize) -> Result<Listed, String> {
    let mut session = sign_in(account).await?;
    let wanted = criteria(find);
    // Gmail keeps what was archived only in "All Mail"; a search looks there.
    let everywhere = !find.from.trim().is_empty() || !find.words.trim().is_empty();
    let folder = if everywhere { special(&mut session, &NameAttribute::All).await?.unwrap_or_else(|| "INBOX".into()) } else { "INBOX".into() };
    session.examine(&folder).await.map_err(odd)?;
    let unread = session.uid_search("UNSEEN").await.map_err(odd)?.len();
    let mut uids: Vec<u32> = session.uid_search(if wanted.is_empty() { "ALL" } else { &wanted }).await.map_err(odd)?.into_iter().collect();
    uids.sort_unstable_by(|a, b| b.cmp(a));
    let more = uids.len() > skip + MAX_SHOWN;
    let shown: Vec<String> = uids.into_iter().skip(skip).take(MAX_SHOWN).map(|uid| uid.to_string()).collect();
    let mut heads = vec![];
    if !shown.is_empty() {
        let found: Vec<_> = session.uid_fetch(shown.join(","), "(UID FLAGS BODY.PEEK[HEADER.FIELDS (FROM TO SUBJECT DATE)])").await.map_err(odd)?.try_collect().await.map_err(odd)?;
        for one in &found {
            let (Some(uid), Some(raw)) = (one.uid, one.header()) else { continue };
            let Some(letter) = MessageParser::default().parse_headers(raw) else { continue };
            heads.push(Head { folder: folder.clone(), uid, from: people(letter.from()), to: people(letter.to()), subject: line(letter.subject().unwrap_or_default(), 300), when: letter.date().map_or(0, |date| date.to_timestamp()), unread: !one.flags().any(|flag| flag == Flag::Seen) });
        }
    }
    let _ = session.logout().await;
    heads.sort_by(|a, b| b.uid.cmp(&a.uid));
    Ok(Listed { heads, unread, more })
}
async fn special(session: &mut Session, wanted: &NameAttribute<'_>) -> Result<Option<String>, String> {
    let names: Vec<_> = session.list(Some(""), Some("*")).await.map_err(odd)?.try_collect().await.map_err(odd)?;
    Ok(names.iter().find(|name| name.attributes().contains(wanted)).map(|name| name.name().to_owned()))
}

#[derive(Serialize)]
pub struct Letter { folder: String, uid: u32, from: Vec<Person>, to: Vec<Person>, cc: Vec<Person>, #[serde(rename = "replyTo")] reply_to: Vec<Person>, subject: String, when: i64, text: String, files: Vec<String>, id: String, thread: Vec<String>, cut: bool }
fn many<'a>(value: &'a HeaderValue<'_>) -> Vec<&'a str> {
    match value { HeaderValue::Text(one) => vec![one.as_ref()], HeaderValue::TextList(all) => all.iter().map(AsRef::as_ref).collect(), _ => vec![] }
}
fn letter_from(raw: &[u8], folder: &str, uid: u32) -> Option<Letter> {
    let letter = MessageParser::default().parse(raw)?;
    let id = |id: &str| (id.len() < 400 && id.is_ascii() && !id.contains(|c: char| c.is_whitespace() || c.is_control() || matches!(c, '<' | '>'))).then(|| id.to_owned());
    let text = words(&letter.body_text(0).unwrap_or_default());
    Some(Letter {
        folder: folder.into(), uid, from: people(letter.from()), to: people(letter.to()), cc: people(letter.cc()), reply_to: people(letter.reply_to()), subject: line(letter.subject().unwrap_or_default(), 300),
        when: letter.date().map_or(0, |date| date.to_timestamp()), cut: raw.len() >= MAX_LETTER || text.len() >= MAX_TEXT, text,
        files: letter.attachments().filter_map(|part| part.attachment_name().map(|name| line(name, 120))).take(30).collect(),
        id: letter.message_id().and_then(id).unwrap_or_default(),
        thread: many(letter.references()).into_iter().filter_map(id).collect::<Vec<_>>().into_iter().rev().take(20).rev().collect(),
    })
}
async fn read(account: &Account, folder: &str, uid: u32) -> Result<Letter, String> {
    let mut session = sign_in(account).await?;
    session.examine(folder).await.map_err(odd)?;
    let found: Vec<_> = session.uid_fetch(uid.to_string(), format!("(UID BODY.PEEK[]<0.{MAX_LETTER}>)")).await.map_err(odd)?.try_collect().await.map_err(odd)?;
    let letter = found.iter().find(|one| one.uid == Some(uid)).and_then(|one| one.body()).and_then(|raw| letter_from(raw, folder, uid)).ok_or(GONE)?;
    let _ = session.logout().await;
    Ok(letter)
}
async fn mark(account: &Account, folder: &str, uid: u32, seen: bool) -> Result<(), String> {
    let mut session = sign_in(account).await?;
    session.select(folder).await.map_err(odd)?;
    let _: Vec<_> = session.uid_store(uid.to_string(), if seen { "+FLAGS.SILENT (\\Seen)" } else { "-FLAGS.SILENT (\\Seen)" }).await.map_err(odd)?.try_collect().await.map_err(odd)?;
    let _ = session.logout().await;
    Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Outgoing { to: Vec<String>, #[serde(default)] cc: Vec<String>, subject: String, text: String, #[serde(default)] answers: String, #[serde(default)] thread: Vec<String> }
fn write(account: &Account, wanted: &Outgoing) -> Result<Message, String> {
    let person = |text: &str| text.trim().parse::<lettre::Address>().map(|address| Mailbox::new(None, address)).map_err(|_| format!("“{}” is not an email address.", line(text, 80)));
    if wanted.to.is_empty() || wanted.to.len() + wanted.cc.len() > MAX_TO { return Err(format!("A letter needs one to {MAX_TO} addresses.")); }
    if wanted.text.trim().is_empty() { return Err("The letter is empty.".into()); }
    if wanted.text.len() > 200_000 || wanted.subject.len() > 900 { return Err("The letter is too long.".into()); }
    let from = Mailbox::new((!account.name.is_empty()).then(|| account.name.clone()), account.address.parse().map_err(|_| "Your own address can't be used.".to_string())?);
    let domain = account.address.rsplit('@').next().unwrap_or("localhost");
    let mut letter = Message::builder().from(from).subject(line(&wanted.subject, 300)).message_id(Some(format!("<{}@{domain}>", uuid::Uuid::new_v4())));
    for each in &wanted.to { letter = letter.to(person(each)?); }
    for each in &wanted.cc { letter = letter.cc(person(each)?); }
    let sound = |id: &&String| !id.is_empty() && id.len() < 400 && id.is_ascii() && !id.contains(|c: char| c.is_whitespace() || c.is_control() || matches!(c, '<' | '>'));
    if let Some(id) = Some(&wanted.answers).filter(sound) {
        letter = letter.in_reply_to(format!("<{id}>"));
        letter = letter.references(wanted.thread.iter().filter(sound).chain([id]).map(|id| format!("<{id}>")).collect::<Vec<_>>().join(" "));
    }
    letter.header(lettre::message::header::ContentType::TEXT_PLAIN).body(wanted.text.replace("\r\n", "\n").replace('\n', "\r\n")).map_err(|_| "That letter can't be sent.".into())
}
fn sender(account: &Account) -> Result<AsyncSmtpTransport<Tokio1Executor>, String> {
    let server = &account.send;
    let tls = TlsParameters::builder(server.host.clone());
    #[cfg(test)]
    let tls = match tests::own_root() { Some(der) => tls.add_root_certificate(lettre::transport::smtp::client::Certificate::from_der(der).unwrap()), None => tls };
    let tls = tls.build_rustls().map_err(|_| unreachable(server))?;
    // Port 465 speaks TLS from the first byte; the others must change to it.
    Ok(AsyncSmtpTransport::<Tokio1Executor>::builder_dangerous(server.host.clone()).port(server.port).tls(if server.port == 465 { Tls::Wrapper(tls) } else { Tls::Required(tls) })
        .credentials(Credentials::new(account.address.clone(), account.password.clone())).timeout(Some(WAIT)).build())
}
/// Tried when an account is linked, so a wrong password shows then.
async fn may_send(account: &Account) -> Result<(), String> {
    leaving("smtps", &account.send)?;
    match sender(account)?.test_connection().await { Ok(true) => Ok(()), Err(error) if error.is_permanent() => Err(refused()), _ => Err(unreachable(&account.send)) }
}
/// Resolves to a note for the owner, usually empty.
async fn send(account: &Account, wanted: &Outgoing) -> Result<String, String> {
    let letter = write(account, wanted)?;
    leaving("smtps", &account.send)?;
    sender(account)?.send(letter.clone()).await.map_err(|error| if error.is_permanent() {
        format!("The mail server refused it: {}", line(&error.to_string(), 200))
    } else if error.is_timeout() {
        // It may have gone out after all, so nobody is told to press again.
        "The mail server stopped answering while it was being sent. Look in your sent mail before sending it again.".into()
    } else { format!("It was not sent. {}", unreachable(&account.send)) })?;
    // Gmail files what was sent by itself; elsewhere the copy is ours to keep.
    let kept = async { let mut session = sign_in(account).await?; if !session.capabilities().await.map_err(odd)?.has_str("X-GM-EXT-1") { let folder = special(&mut session, &NameAttribute::Sent).await?.ok_or("none")?; session.append(folder, Some("(\\Seen)"), None, letter.formatted()).await.map_err(odd)?; } let _ = session.logout().await; Ok::<(), String>(()) };
    Ok(if matches!(tokio::time::timeout(WAIT, kept).await, Ok(Ok(()))) { String::new() } else { "It was sent, but no copy could be put in your sent mail.".into() })
}

#[tauri::command]
pub fn mail_accounts(app: AppHandle) -> Result<Vec<View>, String> { Ok(accounts(&app)?.iter().map(Account::view).collect()) }
#[tauri::command]
pub async fn mail_link(app: AppHandle, window: WebviewWindow, name: String, address: String, password: String, read: String, send: String) -> Result<View, String> {
    crate::mcp::only_main(&window)?;
    let mut all = accounts(&app)?;
    let made = prepare(&name, &address, &password, &read, &send)?;
    all.retain(|each| !each.address.eq_ignore_ascii_case(&made.address));
    if all.len() >= MAX_ACCOUNTS { return Err(format!("Athena keeps up to {MAX_ACCOUNTS} email accounts. Unlink one first.")); }
    soon(&made.read, async { sign_in(&made).await?.logout().await.map_err(odd) }).await?;
    soon(&made.send, may_send(&made)).await?;
    let view = made.view();
    all.push(made);
    keep(&app, &all)?;
    Ok(view)
}
fn prepare(name: &str, address: &str, password: &str, read: &str, send: &str) -> Result<Account, String> {
    let address = address.trim().to_owned();
    if address.parse::<lettre::Address>().is_err() { return Err("Type your whole email address.".into()); }
    // Shown in groups of four, app passwords are often pasted with spaces.
    let grouped = password.trim().split(' ').all(|part| part.len() == 4 && part.bytes().all(|b| b.is_ascii_alphanumeric()));
    let password = if grouped { password.replace(' ', "") } else { password.to_owned() };
    if password.is_empty() || password.len() > 500 || password.contains(['\r', '\n', '\0']) { return Err("Type the app password.".into()); }
    let (read, send) = match known(&address)? {
        Some(pair) if read.trim().is_empty() && send.trim().is_empty() => pair,
        _ if read.trim().is_empty() || send.trim().is_empty() => return Err("Type both mail servers. Your mail service lists them as IMAP and SMTP.".into()),
        _ => (server(read, 993)?, server(send, 465)?),
    };
    Ok(Account { id: uuid::Uuid::new_v4().to_string(), name: line(name, 80), address, password, read, send })
}
#[tauri::command]
pub fn mail_unlink(app: AppHandle, window: WebviewWindow, id: String) -> Result<(), String> {
    crate::mcp::only_main(&window)?;
    let left: Vec<_> = accounts(&app)?.into_iter().filter(|each| each.id != id).collect();
    keep(&app, &left)
}
#[tauri::command]
pub async fn mail_list(app: AppHandle, account: String, find: Find, skip: usize) -> Result<Listed, String> {
    let from = self::account(&app, &account)?;
    soon(&from.read, list(&from, &find, skip)).await
}
#[tauri::command]
pub async fn mail_read(app: AppHandle, account: String, folder: String, uid: u32) -> Result<Letter, String> {
    let from = self::account(&app, &account)?;
    soon(&from.read, read(&from, &folder, uid)).await
}
#[tauri::command]
pub async fn mail_mark(app: AppHandle, window: WebviewWindow, account: String, folder: String, uid: u32, seen: bool) -> Result<(), String> {
    crate::mcp::only_main(&window)?;
    let from = self::account(&app, &account)?;
    soon(&from.read, mark(&from, &folder, uid, seen)).await
}
/// Only the Send button on the card that shows this letter calls it.
#[tauri::command]
pub async fn mail_send(app: AppHandle, window: WebviewWindow, account: String, letter: Outgoing) -> Result<String, String> {
    crate::mcp::only_main(&window)?;
    send(&self::account(&app, &account)?, &letter).await
}

#[cfg(test)]
mod tests {
    use super::*;
    /// The stand-in servers' own certificate, for the live test.
    pub fn own_root() -> Option<Vec<u8>> { std::env::var("ATHENA_LIVE_MAIL_ROOT").ok().map(|path| std::fs::read(path).unwrap()) }
    fn me() -> Account { prepare("Kay Example", "kay@example.org", "secret", "mail.example.org", "mail.example.org:587").unwrap() }
    fn out(to: &str, subject: &str, text: &str) -> Outgoing { Outgoing { to: vec![to.into()], cc: vec![], subject: subject.into(), text: text.into(), answers: String::new(), thread: vec![] } }

    #[test]
    fn the_password_never_reaches_the_screen() {
        assert!(!serde_json::to_string(&me().view()).unwrap().contains("secret"));
        assert_eq!(prepare("", "kay@gmail.com", "abcd efgh ijkl mnop", "", "").unwrap().password, "abcdefghijklmnop");
        assert_eq!(prepare("", "kay@icloud.com", "x", "", "").unwrap().reader(), "kay");
        assert!(prepare("", "kay@outlook.com", "x", "", "").is_err_and(|why| why.contains("Microsoft")));
        assert!(prepare("", "kay@example.org", "x", "", "").is_err() && prepare("", "kay", "x", "", "").is_err());
        assert!(prepare("", "kay@example.org", "a\r\nb", "m.example.org", "m.example.org").is_err());
    }
    #[test]
    fn a_letter_is_one_letter_to_the_people_shown() {
        let sent = String::from_utf8(write(&me(), &out("sam@example.org", "Hi\r\nBcc: spy@example.org", "One\nTwo")).unwrap().formatted()).unwrap();
        assert!(sent.contains("To: sam@example.org\r\n") && sent.contains("Subject: Hi Bcc: spy@example.org\r\n") && !sent.contains("\r\nBcc:"));
        assert!(sent.contains("One\r\nTwo") && sent.contains("@example.org>"));
        for wrong in ["sam", "sam@example.org, eve@example.org", "Sam <sam@example.org>", "sam@example.org\r\nBcc: eve@example.org", ""] { assert!(write(&me(), &out(wrong, "Hi", "x")).is_err(), "{wrong}"); }
        assert!(write(&me(), &out("sam@example.org", "Hi", "  ")).is_err());
        let reply = Outgoing { answers: "b@x".into(), thread: vec!["a@x".into(), "bad\r\nBcc: e@x".into()], ..out("sam@example.org", "Re: Hi", "Yes") };
        let sent = String::from_utf8(write(&me(), &reply).unwrap().formatted()).unwrap();
        assert!(sent.contains("In-Reply-To: <b@x>\r\n") && sent.contains("References: <a@x> <b@x>\r\n"));
    }
    #[test]
    fn a_letter_is_read_as_plain_words() {
        let raw = b"From: =?UTF-8?Q?Zo=C3=AB?= <zoe@example.org>\r\nReply-To: other@elsewhere.example\r\nTo: kay@example.org\r\nSubject: =?UTF-8?B?SMOpbGxv?=\r\nMessage-ID: <1@example.org>\r\nDate: Tue, 22 Dec 2026 10:00:00 +0100\r\nContent-Type: multipart/mixed; boundary=b\r\n\r\n--b\r\nContent-Type: text/html; charset=utf-8\r\n\r\n<style>p{color:red}</style><script>alert(1)</script><p>Dear Kay,</p><img src=\"https://spy.example/1.gif\"><p>See you\xe2\x80\xae soon</p>\r\n--b\r\nContent-Type: application/pdf; name=\"bill.pdf\"\r\nContent-Disposition: attachment; filename=\"bill.pdf\"\r\n\r\nx\r\n--b--\r\n";
        let letter = letter_from(raw, "INBOX", 7).unwrap();
        assert_eq!((letter.from[0].name.as_str(), letter.subject.as_str(), letter.reply_to[0].address.as_str()), ("Zoë", "Héllo", "other@elsewhere.example"));
        assert!(letter.text.contains("Dear Kay,") && letter.text.contains("See you soon"), "{}", letter.text);
        for never in ["alert", "color", "spy.example", "<"] { assert!(!letter.text.contains(never), "{never}"); }
        assert_eq!((letter.files, letter.id.as_str(), letter.when), (vec!["bill.pdf".to_string()], "1@example.org", 1_797_930_000));
    }
    #[test]
    fn what_is_searched_for_stays_inside_its_quotes() {
        let find = Find { from: "Zoë\" OR ALL".into(), words: "in\\voice\r\nA1 LOGOUT".into(), unread: true, since: "5-Dec-2026".into() };
        assert_eq!(criteria(&find), "FROM \"Zo\" FROM \"OR\" FROM \"ALL\" TEXT \"in\" TEXT \"voice\" TEXT \"A1\" TEXT \"LOGOUT\" UNSEEN SINCE 5-Dec-2026");
        assert_eq!(criteria(&Find { since: "1 ALL\r\n".into(), ..Find::default() }), "");
        assert!(server("mail.example.org:x", 993).is_err() && server("localhost", 993).is_err() && server("a.b/c", 993).is_err());
    }

    /// Against stand-in servers on this computer, over real TLS:
    /// ATHENA_LIVE_MAIL="host imap-port smtp-port address password",
    /// ATHENA_LIVE_MAIL_ROOT=their certificate (DER).
    #[tokio::test]
    #[ignore]
    async fn live_mail() {
        let ask = std::env::var("ATHENA_LIVE_MAIL").unwrap(); let part: Vec<_> = ask.split(' ').collect();
        let made = |password: &str| prepare("Kay Example", part[3], password, &format!("{}:{}", part[0], part[1]), &format!("{}:{}", part[0], part[2])).unwrap();
        assert!(sign_in(&made("wrong")).await.is_err_and(|why| why.contains("not accepted")));
        assert!(may_send(&made("wrong")).await.is_err_and(|why| why.contains("not accepted")));
        let me = made(part[4]); may_send(&me).await.unwrap();
        let first = list(&me, &Find::default(), 0).await.unwrap(); assert!(!first.heads.is_empty()); let unread = first.unread;
        for head in &first.heads { println!("{} {:?} {} unread={}", head.uid, head.from, head.subject, head.unread); }
        let top = first.heads.iter().find(|head| head.unread).unwrap(); let letter = read(&me, &top.folder, top.uid).await.unwrap(); println!("{}", letter.text);
        assert_eq!(list(&me, &Find::default(), 0).await.unwrap().unread, unread, "reading leaves it unread");
        mark(&me, &top.folder, top.uid, true).await.unwrap(); assert_eq!(list(&me, &Find::default(), 0).await.unwrap().unread, unread - 1); mark(&me, &top.folder, top.uid, false).await.unwrap();
        let found = list(&me, &Find { from: "sam".into(), ..Find::default() }, 0).await.unwrap(); assert!(!found.heads.is_empty() && found.heads.iter().all(|head| head.from[0].address.starts_with("sam")));
        let reply = Outgoing { answers: letter.id.clone(), ..out("sam@example.org", &format!("Re: {}", letter.subject), "Yes, seven is fine.\n\nKay") };
        assert_eq!(send(&me, &reply).await.unwrap(), "", "a copy is in the sent mail");
        assert!(send(&me, &out("refused@example.org", "x", "x")).await.is_err_and(|why| why.contains("refused it")));
        assert!(read(&me, "INBOX", 999_999).await.is_err_and(|why| why == GONE));
    }
}
