//! CALENDAR-1: calendars the owner links, over the open CalDAV standard, or
//! a private calendar address to read only.
//!
//! The renderer gets events and names, never a password or a private
//! address. It can change something only inside a calendar the server lists
//! as the owner's, one event at a time, and never one with guests, because a
//! calendar server mails them. The owner's yes is asked for in
//! ui/calendar-view.mjs; her model has no way to reach these commands.
use crate::mcp::{at_home, body, client, only_main, send, web_address};
use reqwest::{header::HeaderValue, Method, Url};
use serde::{Deserialize, Serialize};
use std::{path::PathBuf, time::Duration};
use tauri::{AppHandle, Manager, WebviewWindow};

pub const FILE: &str = "calendars.bin";
const MAX_REPLY: usize = 12 * 1024 * 1024;
const MAX_LINKS: usize = 8;
const MAX_CALENDARS: usize = 40;
const MAX_EVENT: usize = 64 * 1024;
const NOT_CALENDAR: &str = "No calendar was found at that address.";

#[derive(Clone, Serialize, Deserialize)]
struct Link { id: String, name: String, address: String, user: String, password: String, calendars: Vec<Calendar> }
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
struct Calendar { href: String, name: String, color: String, write: bool }
/// What the screen may know.
#[derive(Serialize)]
pub struct View { id: String, name: String, place: String, calendars: Vec<Calendar> }
impl Link {
    fn view(&self) -> View {
        let place = Url::parse(&self.address).ok().and_then(|url| url.host_str().map(str::to_owned)).unwrap_or_default();
        // A private address is itself the key, so it is not shown.
        let calendars = self.calendars.iter().cloned().map(|mut each| { if self.reads_only() { each.href = "address".into(); } each }).collect();
        View { id: self.id.clone(), name: self.name.clone(), place, calendars }
    }
    fn reads_only(&self) -> bool { self.user.is_empty() }
}

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map(|dir| dir.join(crate::profiles::own(FILE))).map_err(|_| "App settings folder unavailable".into())
}
fn links(app: &AppHandle) -> Result<Vec<Link>, String> {
    Ok(crate::sealed::open(&file(app)?)?.and_then(|bytes| serde_json::from_slice(&bytes).ok()).unwrap_or_default())
}
fn keep(app: &AppHandle, links: &[Link]) -> Result<(), String> {
    crate::sealed::keep(&file(app)?, &serde_json::to_vec(links).map_err(|_| "That could not be saved on this device.".to_string())?)
}

/// iCloud answers from p12-caldav.icloud.com what was asked of
/// caldav.icloud.com. The password goes to hosts of the same family only.
fn same_family(asked: &Url, next: &Url) -> bool {
    if next.scheme() != asked.scheme() && next.scheme() != "https" { return false; }
    let (Some(a), Some(b)) = (asked.host_str(), next.host_str()) else { return false };
    if a == b { return asked.port_or_known_default() == next.port_or_known_default() || next.scheme() != asked.scheme(); }
    a.split_once('.').is_some_and(|(_, family)| family.contains('.') && b.strip_suffix(family).is_some_and(|front| front.ends_with('.')))
}

struct Answer { status: u16, url: Url, etag: String, bytes: Vec<u8> }
struct Ask<'a> { method: &'a str, depth: Option<&'a str>, only_if: Option<(&'a str, &'a str)>, kind: &'a str, text: String }
async fn dav(link: &Link, mut url: Url, ask: Ask<'_>) -> Result<Answer, String> {
    let method = Method::from_bytes(ask.method.as_bytes()).map_err(|_| "Unknown request".to_string())?;
    for _ in 0..5 {
        let mut request = client()?.request(method.clone(), url.clone()).basic_auth(&link.user, Some(&link.password)).timeout(Duration::from_secs(25));
        if let Some(depth) = ask.depth { request = request.header("depth", depth); }
        if let Some((name, value)) = ask.only_if { request = request.header(name, HeaderValue::from_str(value).map_err(|_| "That event can't be changed here.".to_string())?); }
        if !ask.text.is_empty() { request = request.header("content-type", ask.kind).body(ask.text.clone()); }
        let answer = send(request).await?;
        let status = answer.status().as_u16();
        if (301..=308).contains(&status) && status != 304 {
            let next = answer.headers().get("location").and_then(|to| to.to_str().ok()).and_then(|to| url.join(to).ok()).ok_or(NOT_CALENDAR)?;
            if !same_family(&url, &next) { return Err("That address leads to another site, so your password was not sent there.".into()); }
            url = next;
            continue;
        }
        if status == 401 || status == 403 && ask.method == "PROPFIND" { return Err("The name or password was not accepted. Many services want an app password made for this.".into()); }
        let etag = answer.headers().get("etag").and_then(|tag| tag.to_str().ok()).unwrap_or_default().to_owned();
        return Ok(Answer { status, url, etag, bytes: body(answer, MAX_REPLY).await? });
    }
    Err(NOT_CALENDAR.into())
}
async fn find(link: &Link, url: Url, depth: &str, wanted: &str) -> Result<Answer, String> {
    let text = format!("<?xml version=\"1.0\" encoding=\"utf-8\"?><d:propfind xmlns:d=\"DAV:\" xmlns:c=\"urn:ietf:params:xml:ns:caldav\" xmlns:a=\"http://apple.com/ns/ical/\"><d:prop>{wanted}</d:prop></d:propfind>");
    dav(link, url, Ask { method: "PROPFIND", depth: Some(depth), only_if: None, kind: "application/xml; charset=utf-8", text }).await
}

fn text_of(node: roxmltree::Node, name: &str) -> Option<String> {
    node.descendants().find(|n| n.tag_name().name() == name).map(|n| n.descendants().filter_map(|n| n.is_text().then(|| n.text()).flatten()).collect::<String>().trim().to_owned())
}
/// The address inside e.g. <current-user-principal><href>.
fn href_in(xml: &[u8], name: &str) -> Option<String> {
    let text = std::str::from_utf8(xml).ok()?;
    let doc = roxmltree::Document::parse(text).ok()?;
    let node = doc.descendants().find(|n| n.tag_name().name() == name)?;
    text_of(node, "href").filter(|href| !href.is_empty())
}
fn calendars_in(xml: &[u8], base: &Url) -> Vec<Calendar> {
    let Ok(text) = std::str::from_utf8(xml) else { return vec![] };
    let Ok(doc) = roxmltree::Document::parse(text) else { return vec![] };
    let mut found = Vec::new();
    for one in doc.descendants().filter(|n| n.tag_name().name() == "response") {
        let has = |parent: &str, child: &str| one.descendants().filter(|n| n.tag_name().name() == parent).any(|n| n.descendants().any(|n| n.tag_name().name() == child));
        if !has("resourcetype", "calendar") { continue; }
        // Task lists look the same but say they hold no events.
        let kinds: Vec<_> = one.descendants().filter(|n| n.tag_name().name() == "comp").filter_map(|n| n.attribute("name")).collect();
        if !kinds.is_empty() && !kinds.iter().any(|kind| kind.eq_ignore_ascii_case("VEVENT")) { continue; }
        let Some(href) = one.children().find(|n| n.tag_name().name() == "href").and_then(|n| n.text()).and_then(|href| base.join(href.trim()).ok()) else { continue };
        if !same_family(base, &href) { continue; }
        // A server that does not say is taken at its word when it refuses.
        let says = has("current-user-privilege-set", "privilege");
        let write = !says || ["write", "all", "write-content", "bind"].iter().any(|right| has("privilege", right));
        let color = text_of(one, "calendar-color").filter(|c| c.len() >= 7 && c.starts_with('#') && c[1..].chars().all(|c| c.is_ascii_hexdigit())).map(|c| c[..7].to_owned()).unwrap_or_default();
        let name = text_of(one, "displayname").filter(|name| !name.is_empty()).unwrap_or_else(|| "Calendar".into());
        found.push(Calendar { href: href.into(), name: name.chars().filter(|c| !c.is_control()).take(80).collect(), color, write });
        if found.len() == MAX_CALENDARS { break; }
    }
    found
}
/// From the address a person knows to the list of their calendars.
async fn discover(link: &Link) -> Result<Vec<Calendar>, String> {
    let typed = Url::parse(&link.address).map_err(|_| NOT_CALENDAR.to_string())?;
    let mut refused = NOT_CALENDAR.to_string();
    for start in [Some(typed.clone()), typed.join("/.well-known/caldav").ok()].into_iter().flatten() {
        let first = match find(link, start, "0", "<d:current-user-principal/><c:calendar-home-set/><d:resourcetype/>").await { Ok(first) => first, Err(why) => { refused = why; continue } };
        if first.status != 207 { continue; }
        let join = |base: &Url, href: String| base.join(&href).ok().filter(|to| same_family(base, to)).ok_or_else(|| NOT_CALENDAR.to_string());
        let mut home = href_in(&first.bytes, "calendar-home-set").map(|href| join(&first.url, href)).transpose()?;
        if home.is_none() {
            if let Some(who) = href_in(&first.bytes, "current-user-principal") {
                let who = find(link, join(&first.url, who)?, "0", "<c:calendar-home-set/>").await?;
                home = href_in(&who.bytes, "calendar-home-set").map(|href| join(&who.url, href)).transpose()?;
            }
        }
        let listed = find(link, home.unwrap_or(first.url), "1", "<d:resourcetype/><d:displayname/><c:supported-calendar-component-set/><d:current-user-privilege-set/><a:calendar-color/>").await?;
        let found = calendars_in(&listed.bytes, &listed.url);
        if !found.is_empty() { return Ok(found); }
    }
    Err(refused)
}

/// A private calendar address. The address is the key to it, so the Privacy
/// page lists the site and not the whole of it.
async fn fetch(address: &str) -> Result<String, String> {
    let mut url = web_address(address)?;
    let home = at_home(&url);
    for _ in 0..5 {
        if !at_home(&url) {
            let mut place = url.clone();
            place.set_path("/"); place.set_query(None); place.set_fragment(None);
            crate::went_online::leaving(&place)?;
        }
        let client = client()?;
        let request = client.get(url.clone()).timeout(Duration::from_secs(25)).build().map_err(|_| NOT_CALENDAR.to_string())?;
        let answer = client.execute(request).await.map_err(|_| "The calendar's site could not be reached.".to_string())?;
        if answer.status().is_redirection() {
            let next = answer.headers().get("location").and_then(|to| to.to_str().ok()).and_then(|to| url.join(to).ok()).ok_or(NOT_CALENDAR)?;
            url = web_address(next.as_str())?;
            if at_home(&url) && !home { return Err(NOT_CALENDAR.into()); }
            continue;
        }
        if !answer.status().is_success() { return Err("That calendar address no longer works. Copy it again from your calendar's settings.".into()); }
        let text = String::from_utf8(body(answer, MAX_REPLY).await?).map_err(|_| NOT_CALENDAR.to_string())?;
        if !text.trim_start_matches('\u{feff}').trim_start().starts_with("BEGIN:VCALENDAR") { return Err("That address opens a page, not a calendar. Copy the private address that ends in .ics.".into()); }
        return Ok(text);
    }
    Err(NOT_CALENDAR.into())
}
fn title(ics: &str) -> Option<String> {
    ics.lines().take(60).find_map(|line| line.strip_prefix("X-WR-CALNAME:")).map(|name| name.replace('\\', "").trim().chars().take(80).collect()).filter(|name: &String| !name.is_empty())
}

/// Every linked calendar and its password, when the owner has her forget all.
pub fn forget(app: &AppHandle) -> Result<(), String> {
    match std::fs::remove_file(file(app)?) {
        Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("The linked calendars could not be removed. Close Athena, open her again and retry.".into()),
        _ => Ok(()),
    }
}

#[tauri::command]
pub fn calendar_links(app: AppHandle) -> Result<Vec<View>, String> { Ok(links(&app)?.iter().map(Link::view).collect()) }

/// Kept only once the calendars have been read. No user name means a private
/// address, which can only be read.
#[tauri::command]
pub async fn calendar_link(app: AppHandle, window: WebviewWindow, address: String, user: String, password: String) -> Result<View, String> {
    only_main(&window)?;
    let mut all = links(&app)?;
    if all.len() >= MAX_LINKS { return Err(format!("Athena keeps up to {MAX_LINKS} linked calendars. Remove one first.")); }
    let link = connect(&address, &user, &password).await?;
    all.retain(|each| !(each.address == link.address && each.user == link.user));
    let view = link.view();
    all.push(link);
    keep(&app, &all)?;
    Ok(view)
}
async fn connect(address: &str, user: &str, password: &str) -> Result<Link, String> {
    let (typed, user) = (address.trim().replacen("webcal://", "https://", 1), user.trim());
    let address: String = web_address(&if typed.contains("://") { typed } else { format!("https://{typed}") })?.into();
    if address.len() > 2_000 || user.len() > 200 || password.len() > 500 || [user, password].iter().any(|part| part.contains(['\n', '\r', '\0'])) || user.contains(':') { return Err("That sign-in can't be used.".into()); }
    let mut link = Link { id: uuid::Uuid::new_v4().to_string(), name: user.to_owned(), address, user: user.to_owned(), password: password.to_owned(), calendars: vec![] };
    if link.reads_only() {
        let text = fetch(&link.address).await?;
        link.name = title(&text).unwrap_or_else(|| "Linked calendar".into());
        link.calendars = vec![Calendar { href: link.address.clone(), name: link.name.clone(), color: String::new(), write: false }];
    } else {
        if password.is_empty() { return Err("Type the password too. Many services want an app password made for this.".into()); }
        link.calendars = discover(&link).await?;
    }
    Ok(link)
}
#[tauri::command]
pub fn calendar_unlink(app: AppHandle, window: WebviewWindow, id: String) -> Result<(), String> {
    only_main(&window)?;
    let left: Vec<_> = links(&app)?.into_iter().filter(|link| link.id != id).collect();
    keep(&app, &left)
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Item { href: String, etag: String, ics: String }
#[derive(Serialize)]
pub struct Batch { link: String, calendar: String, name: String, color: String, write: bool, items: Vec<Item>, problem: String }
fn moment(text: &str) -> bool { text.len() == 16 && text.bytes().enumerate().all(|(i, b)| match i { 8 => b == b'T', 15 => b == b'Z', _ => b.is_ascii_digit() }) }
fn items_in(xml: &[u8]) -> Result<Vec<Item>, String> {
    let odd = || "The calendar sent an answer that could not be read.".to_string();
    let text = std::str::from_utf8(xml).map_err(|_| odd())?;
    let doc = roxmltree::Document::parse(text).map_err(|_| odd())?;
    Ok(doc.descendants().filter(|n| n.tag_name().name() == "response").filter_map(|one| {
        let ics = text_of(one, "calendar-data").filter(|ics| !ics.is_empty())?;
        Some(Item { href: text_of(one, "href")?, etag: text_of(one, "getetag").unwrap_or_default(), ics })
    }).collect())
}
async fn events(link: &Link, calendar: &Calendar, from: &str, to: &str) -> Result<Vec<Item>, String> {
    if link.reads_only() { return Ok(vec![Item { href: String::new(), etag: String::new(), ics: fetch(&link.address).await? }]); }
    let url = Url::parse(&calendar.href).map_err(|_| NOT_CALENDAR.to_string())?;
    let text = format!("<?xml version=\"1.0\" encoding=\"utf-8\"?><c:calendar-query xmlns:d=\"DAV:\" xmlns:c=\"urn:ietf:params:xml:ns:caldav\"><d:prop><d:getetag/><c:calendar-data/></d:prop><c:filter><c:comp-filter name=\"VCALENDAR\"><c:comp-filter name=\"VEVENT\"><c:time-range start=\"{from}\" end=\"{to}\"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>");
    let answer = dav(link, url, Ask { method: "REPORT", depth: Some("1"), only_if: None, kind: "application/xml; charset=utf-8", text }).await?;
    if answer.status != 207 { return Err(format!("The calendar answered with a problem ({}).", answer.status)); }
    items_in(&answer.bytes)
}
/// Everything between two moments. One calendar that fails does not hide the
/// others.
#[tauri::command]
pub async fn calendar_events(app: AppHandle, from: String, to: String) -> Result<Vec<Batch>, String> {
    if !moment(&from) || !moment(&to) || from >= to { return Err("That is not a stretch of time.".into()); }
    let all = links(&app)?;
    let mut asks = tokio::task::JoinSet::new();
    for (at, (link, calendar)) in all.iter().flat_map(|link| link.calendars.iter().map(move |calendar| (link.clone(), calendar.clone()))).enumerate() {
        let (from, to) = (from.clone(), to.clone());
        asks.spawn(async move {
            let (items, problem) = match events(&link, &calendar, &from, &to).await { Ok(items) => (items, String::new()), Err(why) => (vec![], why) };
            (at, Batch { calendar: if link.reads_only() { "address".into() } else { calendar.href }, link: link.id, name: calendar.name, color: calendar.color, write: calendar.write, items, problem })
        });
    }
    let mut done: Vec<_> = asks.join_all().await;
    done.sort_by_key(|(at, _)| *at);
    Ok(done.into_iter().map(|(_, batch)| batch).collect())
}

/// The address of one event inside a calendar of this link.
fn inside(link: &Link, calendar: &str, name: &str) -> Result<Url, String> {
    let known = link.calendars.iter().find(|each| each.href == calendar && each.write && !link.reads_only()).ok_or("That calendar can only be read.")?;
    let base = Url::parse(&known.href).map_err(|_| NOT_CALENDAR.to_string())?;
    let url = base.join(name).map_err(|_| "That event can't be changed here.".to_string())?;
    let within = url.origin() == base.origin() && url.query().is_none() && url.fragment().is_none()
        && url.path().strip_prefix(base.path().trim_end_matches('/')).is_some_and(|rest| rest.len() > 1 && rest.starts_with('/') && !rest[1..].contains('/') && !rest.to_ascii_lowercase().contains("%2f"));
    if within { Ok(url) } else { Err("That event can't be changed here.".into()) }
}
fn one_event(ics: &str) -> Result<(), String> {
    if ics.len() > MAX_EVENT || !ics.starts_with("BEGIN:VCALENDAR") || !ics.contains("BEGIN:VEVENT") { return Err("That is not an event.".into()); }
    // Folded lines are joined first, so a name cannot hide across a fold.
    let whole = ics.replace("\r\n ", "").replace("\r\n\t", "").replace("\n ", "").to_ascii_uppercase();
    if whole.lines().any(|line| line.starts_with("ATTENDEE") || line.starts_with("ORGANIZER")) { return Err("This event has guests, and changing it would send them mail. Change it in your calendar app.".into()); }
    Ok(())
}
fn settled(answer: &Answer) -> Result<(), String> {
    match answer.status {
        200..=299 => Ok(()),
        404 | 409 | 412 => Err("That event has changed since you looked. Look again and retry.".into()),
        403 | 405 => Err("That calendar does not allow changes.".into()),
        code => Err(format!("The calendar did not save it ({code}).")),
    }
}
fn linked(app: &AppHandle, id: &str) -> Result<Link, String> { links(app)?.into_iter().find(|link| link.id == id).ok_or_else(|| "That calendar is no longer linked.".into()) }

/// Save one event. Without an etag it must be new; with one, unchanged since
/// the owner saw it.
#[tauri::command]
pub async fn calendar_save(app: AppHandle, window: WebviewWindow, link: String, calendar: String, href: String, etag: String, ics: String) -> Result<(), String> {
    only_main(&window)?;
    save(&linked(&app, &link)?, &calendar, &href, &etag, ics).await
}
async fn save(link: &Link, calendar: &str, href: &str, etag: &str, ics: String) -> Result<(), String> {
    one_event(&ics)?;
    let url = inside(link, calendar, href)?;
    if !etag.is_empty() { one_event(&read(link, url.clone(), etag).await?)?; }
    let only_if = if etag.is_empty() { ("if-none-match", "*") } else { ("if-match", etag) };
    settled(&dav(link, url, Ask { method: "PUT", depth: None, only_if: Some(only_if), kind: "text/calendar; charset=utf-8", text: ics }).await?)
}
async fn read(link: &Link, url: Url, etag: &str) -> Result<String, String> {
    let now = dav(link, url, Ask { method: "GET", depth: None, only_if: None, kind: "", text: String::new() }).await?;
    settled(&now)?;
    if !now.etag.is_empty() && now.etag != etag { return Err("That event has changed since you looked. Look again and retry.".into()); }
    String::from_utf8(now.bytes).map_err(|_| "That event could not be read.".into())
}
#[tauri::command]
pub async fn calendar_remove(app: AppHandle, window: WebviewWindow, link: String, calendar: String, href: String, etag: String) -> Result<(), String> {
    only_main(&window)?;
    remove(&linked(&app, &link)?, &calendar, &href, &etag).await
}
async fn remove(link: &Link, calendar: &str, href: &str, etag: &str) -> Result<(), String> {
    if etag.is_empty() { return Err("That event can't be changed here.".into()); }
    let url = inside(link, calendar, href)?;
    one_event(&read(link, url.clone(), etag).await?)?;
    settled(&dav(link, url, Ask { method: "DELETE", depth: None, only_if: Some(("if-match", etag)), kind: "", text: String::new() }).await?)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn url(text: &str) -> Url { Url::parse(text).unwrap() }
    fn mine() -> Link {
        Link { id: "1".into(), name: "me".into(), address: "https://dav.example.org/".into(), user: "me".into(), password: "x".into(), calendars: vec![
            Calendar { href: "https://dav.example.org/me/home/".into(), name: "Home".into(), color: String::new(), write: true },
            Calendar { href: "https://dav.example.org/me/holidays/".into(), name: "Holidays".into(), color: String::new(), write: false }] }
    }

    #[test]
    fn a_password_stays_with_the_same_family_of_hosts() {
        let asked = url("https://caldav.icloud.com/");
        for (to, yes) in [("https://p12-caldav.icloud.com/1/", true), ("https://caldav.icloud.com/x", true), ("http://caldav.icloud.com/", false), ("https://evil.com/", false), ("https://evilicloud.com/", false), ("https://caldav.icloud.com:444/", false)] { assert_eq!(same_family(&asked, &url(to)), yes, "{to}"); }
        assert!(!same_family(&url("https://example.com/"), &url("https://other.com/")), "one label is not a family");
        assert!(same_family(&url("http://192.168.1.4:5232/"), &url("http://192.168.1.4:5232/me/")));
        assert!(!same_family(&url("http://192.168.1.4:5232/"), &url("http://192.168.1.4:9/me/")));
    }
    #[test]
    fn only_a_single_event_in_a_writable_calendar_can_be_touched() {
        let (link, home) = (mine(), "https://dav.example.org/me/home/");
        assert_eq!(inside(&link, home, "a.ics").unwrap().as_str(), "https://dav.example.org/me/home/a.ics");
        assert!(inside(&link, home, "/me/home/a.ics").is_ok());
        for bad in ["", "../holidays/a.ics", "/me/home/", "/me/home/x/y.ics", "https://evil.com/a.ics", "//evil.com/a.ics", "a.ics?x=1", "x%2Fy.ics", "/me/homework/a.ics"] { assert!(inside(&link, home, bad).is_err(), "{bad}"); }
        assert!(inside(&link, "https://dav.example.org/me/holidays/", "a.ics").is_err());
        assert!(inside(&link, "https://dav.example.org/", "a.ics").is_err());
    }
    #[test]
    fn an_event_with_guests_is_never_changed() {
        let event = |more: &str| format!("BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\n{more}END:VEVENT\r\nEND:VCALENDAR\r\n");
        assert!(one_event(&event("SUMMARY:Lunch with the ATTENDEE list\r\n")).is_ok());
        for guests in ["ATTENDEE;CN=Sam:mailto:sam@example.org\r\n", "ATT\r\n ENDEE:mailto:sam@example.org\r\n", "organizer:mailto:sam@example.org\r\n"] { assert!(one_event(&event(guests)).unwrap_err().contains("guests")); }
        assert!(one_event("hello").is_err()); assert!(one_event(&event(&"X".repeat(MAX_EVENT))).is_err());
    }
    #[test]
    fn reads_what_a_server_lists() {
        let xml = br##"<?xml version="1.0"?><D:multistatus xmlns:D="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:A="http://apple.com/ns/ical/">
          <D:response><D:href>/me/</D:href><D:propstat><D:prop><D:resourcetype><D:collection/></D:resourcetype></D:prop></D:propstat></D:response>
          <D:response><D:href>/me/home/</D:href><D:propstat><D:prop><D:displayname>Home &amp; family</D:displayname><D:resourcetype><D:collection/><C:calendar/></D:resourcetype><A:calendar-color>#ff8800ff</A:calendar-color>
            <C:supported-calendar-component-set><C:comp name="VEVENT"/></C:supported-calendar-component-set><D:current-user-privilege-set><D:privilege><D:read/></D:privilege><D:privilege><D:write/></D:privilege></D:current-user-privilege-set></D:prop></D:propstat></D:response>
          <D:response><D:href>/me/shared/</D:href><D:propstat><D:prop><D:resourcetype><C:calendar/></D:resourcetype><D:current-user-privilege-set><D:privilege><D:read/></D:privilege></D:current-user-privilege-set></D:prop></D:propstat></D:response>
          <D:response><D:href>/me/tasks/</D:href><D:propstat><D:prop><D:resourcetype><C:calendar/></D:resourcetype><C:supported-calendar-component-set><C:comp name="VTODO"/></C:supported-calendar-component-set></D:prop></D:propstat></D:response>
          <D:response><D:href>https://evil.com/x/</D:href><D:propstat><D:prop><D:resourcetype><C:calendar/></D:resourcetype></D:prop></D:propstat></D:response></D:multistatus>"##;
        let found = calendars_in(xml, &url("https://dav.example.org/me/"));
        assert_eq!(found.iter().map(|c| (c.name.as_str(), c.color.as_str(), c.write)).collect::<Vec<_>>(), [("Home & family", "#ff8800", true), ("Calendar", "", false)]);
        assert!(calendars_in(b"<html>", &url("https://a.b/")).is_empty());
        let items = items_in(b"<d:multistatus xmlns:d='DAV:' xmlns:c='x'><d:response><d:href>/a.ics</d:href><d:getetag>\"1\"</d:getetag><c:calendar-data><![CDATA[BEGIN:VCALENDAR]]></c:calendar-data></d:response></d:multistatus>").unwrap();
        assert_eq!(items, [Item { href: "/a.ics".into(), etag: "\"1\"".into(), ics: "BEGIN:VCALENDAR".into() }]);
    }
    #[test]
    fn times_are_exact_moments() { assert!(moment("20261222T213000Z")); for bad in ["2026-12-22", "20261222T213000", "20261222T21300\"Z"] { assert!(!moment(bad)); } }
    #[test]
    fn a_private_address_never_reaches_the_screen() {
        let mut link = mine(); link.user = String::new(); link.calendars[0].href = "https://dav.example.org/secret-key.ics".into();
        let shown = serde_json::to_string(&link.view()).unwrap();
        assert!(!shown.contains("secret-key") && !shown.contains("password"));
        assert_eq!(title("BEGIN:VCALENDAR\r\nX-WR-CALNAME:Kyle\\, home\r\n").unwrap(), "Kyle, home");
    }

    /// Against a real CalDAV server at home (docs/CALENDAR.md):
    /// ATHENA_LIVE_CALENDAR="http://127.0.0.1:5232/ name password"
    #[tokio::test]
    #[ignore = "needs a calendar server"]
    async fn live_calendar() {
        let given = std::env::var("ATHENA_LIVE_CALENDAR").unwrap();
        let mut parts = given.split(' ');
        let (address, user, password) = (parts.next().unwrap(), parts.next().unwrap(), parts.next().unwrap());
        assert!(connect(address, user, "wrong").await.err().unwrap().contains("not accepted"));
        let link = connect(address, user, password).await.unwrap();
        let home = link.calendars.iter().find(|each| each.write).unwrap().clone();
        let event = |name: &str| format!("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Athena//EN\r\nBEGIN:VEVENT\r\nUID:live-1\r\nDTSTAMP:20261222T000000Z\r\nDTSTART:20270105T150000Z\r\nDTEND:20270105T160000Z\r\nSUMMARY:{name}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n");
        let at = |items: Vec<Item>| items.into_iter().find(|item| item.ics.contains("UID:live-1"));
        let week = || events(&link, &home, "20270104T000000Z", "20270111T000000Z");
        save(&link, &home.href, "live-1.ics", "", event("Dentist")).await.unwrap();
        assert!(save(&link, &home.href, "live-1.ics", "", event("Twice")).await.is_err(), "a new event never replaces one");
        let seen = at(week().await.unwrap()).unwrap();
        assert!(seen.ics.contains("SUMMARY:Dentist"));
        assert!(at(events(&link, &home, "20270201T000000Z", "20270202T000000Z").await.unwrap()).is_none());
        save(&link, &home.href, &seen.href, &seen.etag, event("Dentist, moved")).await.unwrap();
        assert!(remove(&link, &home.href, &seen.href, &seen.etag).await.unwrap_err().contains("changed since"), "an old view cannot delete");
        let now = at(week().await.unwrap()).unwrap();
        remove(&link, &home.href, &now.href, &now.etag).await.unwrap();
        assert!(at(week().await.unwrap()).is_none());
    }
}
