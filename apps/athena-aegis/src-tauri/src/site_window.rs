//! SITE-USE-1: the browser window Athena uses for the owner.
//!
//! It is an ordinary web view in a window of its own, with its own cookies,
//! so the owner sees every step and can take over at any time. The site in
//! it is a remote origin with no capability: Tauri refuses its IPC calls.
//! Only the main window may drive it, through one fixed page script
//! (site_page.js) that looks or does one thing to one listed control. What
//! may be pressed without asking is decided in ui/site-rules.mjs.

use serde::Deserialize;
use serde_json::{json, Value};
use tauri::{webview::{NewWindowResponse, PermissionResponse}, AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

pub const PROFILE: &str = "site-window";
const LABEL: &str = "site";
const PAGE_SCRIPT: &str = include_str!("site_page.js");
static OPENING: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

/// Where the window may go: public HTTPS addresses. The first address is
/// also resolved and checked (tool_runner::plan_fetch); later ones come from
/// the site, and a name that hides a private address is still refused here
/// when it is written as one.
pub fn may_visit(url: &Url) -> bool {
    if url.as_str() == "about:blank" { return true; }
    if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() || url.port().is_some_and(|port| port != 443) { return false; }
    let Some(host) = url.host_str().map(|host| host.trim_end_matches('.').to_ascii_lowercase()) else { return false };
    let bare = host.parse::<std::net::IpAddr>().is_ok() || host.starts_with('[');
    !bare && host.contains('.') && ![".localhost", ".local", ".internal", ".lan", ".home.arpa", ".onion", "tauri.localhost"].iter().any(|end| host.ends_with(end))
}

#[derive(Deserialize)]
pub struct Act {
    kind: String,
    #[serde(default)]
    id: u32,
    #[serde(default)]
    text: String,
    #[serde(default)]
    mark: String,
}
impl Act {
    fn check(&self) -> Result<(), String> {
        if !["press", "type", "choose", "enter", "filled", "scroll", "back"].contains(&self.kind.as_str()) { return Err("Athena does not know that step.".into()); }
        if self.text.chars().count() > 2000 { return Err("That is too long to type into a page.".into()); }
        if crate::native_aegis::contains_secret_shape(&self.text) { return Err("Aegis stopped this: it looks like a credential.".into()); }
        Ok(())
    }
}

fn only_main(window: &WebviewWindow) -> Result<(), String> {
    if window.label() == "main" { Ok(()) } else { Err("Only Athena's own window can do this.".into()) }
}
fn site(app: &AppHandle) -> Result<WebviewWindow, String> {
    app.get_webview_window(LABEL).ok_or_else(|| "The website window is closed.".into())
}

fn script(command: &Value) -> String {
    // JSON is JavaScript once these two line separators are escaped.
    let command = command.to_string().replace('\u{2028}', "\\u2028").replace('\u{2029}', "\\u2029");
    format!("({})({command})", PAGE_SCRIPT.trim_end().trim_end_matches(';'))
}
async fn run(app: &AppHandle, command: Value) -> Result<Value, String> {
    let (send, answer) = tokio::sync::oneshot::channel::<String>();
    let send = std::sync::Mutex::new(Some(send));
    site(app)?.eval_with_callback(script(&command), move |reply| {
        if let Some(send) = send.lock().ok().and_then(|mut slot| slot.take()) { let _ = send.send(reply); }
    }).map_err(|error| error.to_string())?;
    let reply = tokio::time::timeout(std::time::Duration::from_secs(8), answer).await
        .map_err(|_| "The page did not answer.".to_string())?.map_err(|_| "The page went away.".to_string())?;
    let value: Value = serde_json::from_str(&reply).map_err(|_| "The page could not be read.".to_string())?;
    if value.is_object() { Ok(value) } else { Err("The page is still loading.".into()) }
}

/// Every page the window goes to is on the Privacy page's list, and none is
/// opened while she is offline (PRIVACY-1).
fn may_go(url: &Url) -> bool {
    may_visit(url) && (url.scheme() != "https" || crate::went_online::leaving(url).is_ok())
}

#[tauri::command]
pub async fn site_open(app: AppHandle, window: WebviewWindow, url: String) -> Result<(), String> {
    only_main(&window)?;
    crate::went_online::allowed()?;
    let planned = crate::tool_runner::screen_fetch_url(&url)?.to_owned();
    let (url, ..) = tokio::task::spawn_blocking(move || crate::tool_runner::plan_fetch(&planned))
        .await.map_err(|_| "The page could not be opened.".to_string())??;
    if !may_visit(&url) { return Err("Aegis refused this address.".into()); }
    // On Windows a second web view must be made off the UI thread.
    let _guard = OPENING.lock().await;
    if let Ok(open) = site(&app) {
        open.navigate(url).map_err(|error| error.to_string())?;
        return open.show().map_err(|error| error.to_string());
    }
    let (follow, profile) = (app.clone(), app.path().app_local_data_dir().map_err(|error| error.to_string())?.join(crate::profiles::own(PROFILE)));
    WebviewWindowBuilder::new(&app, LABEL, WebviewUrl::External(url))
        .title("Athena is using this website")
        .inner_size(1120.0, 820.0)
        .data_directory(profile)
        .on_navigation(may_go)
        // A page that asks for a new window gets this one.
        .on_new_window(move |url, _| {
            if may_visit(&url) { if let Ok(open) = site(&follow) { let _ = open.navigate(url); } }
            NewWindowResponse::Deny
        })
        .on_download(|_, _| false)
        .on_permission_request(|_, _| PermissionResponse::Deny)
        .build().map_err(|error| error.to_string())?;
    Ok(())
}
/// What is on the page. Lines shaped like credentials never leave it.
#[tauri::command]
pub async fn site_look(app: AppHandle, window: WebviewWindow) -> Result<Value, String> {
    only_main(&window)?;
    let mut page = run(&app, json!({ "do": "look" })).await?;
    if let Some(text) = page.get("text").and_then(Value::as_str) {
        let kept = text.lines().filter(|line| !crate::native_aegis::contains_secret_shape(line)).collect::<Vec<_>>().join("\n");
        page["text"] = Value::String(kept);
    }
    Ok(page)
}
#[tauri::command]
pub async fn site_act(app: AppHandle, window: WebviewWindow, act: Act) -> Result<Value, String> {
    only_main(&window)?;
    act.check()?;
    run(&app, json!({ "do": "act", "kind": act.kind, "id": act.id, "text": act.text, "mark": act.mark })).await
}
#[tauri::command]
pub fn site_show(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    only_main(&window)?;
    let open = site(&app)?;
    open.unminimize().map_err(|error| error.to_string())?;
    open.show().map_err(|error| error.to_string())?;
    open.set_focus().map_err(|error| error.to_string())
}
/// PROFILE-1: another person takes over; the page goes, its sign-ins stay with
/// the one who made them.
pub fn put_away(app: &AppHandle) { if let Ok(open) = site(app) { let _ = open.destroy(); } }
/// Close the window. `forget` also clears its cookies and sign-ins.
#[tauri::command]
pub async fn site_close(app: AppHandle, window: WebviewWindow, forget: bool) -> Result<(), String> {
    only_main(&window)?;
    let Ok(open) = site(&app) else {
        let profile = app.path().app_local_data_dir().map_err(|error| error.to_string())?.join(crate::profiles::own(PROFILE));
        if !forget { return Ok(()); }
        return match std::fs::remove_dir_all(profile) {
            Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("Its cookies are still in use. Close Athena, open her again and try once more.".into()),
            _ => Ok(()),
        };
    };
    if forget { open.clear_all_browsing_data().map_err(|error| error.to_string())?; }
    open.destroy().map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_window_stays_on_public_https() {
        let ok = |address: &str| may_visit(&Url::parse(address).unwrap());
        for fine in ["https://www.example.com/a?b=c", "https://example.co.uk/", "about:blank"] { assert!(ok(fine), "{fine}"); }
        for bad in ["http://example.com/", "file:///etc/passwd", "https://127.0.0.1/", "https://[::1]/", "https://2130706433/", "https://localhost/", "https://router.lan/", "https://a:b@example.com/",
            "https://example.com:8443/", "https://tauri.localhost/", "https://intranet/", "data:text/html,x", "javascript:alert(1)", "tauri://localhost/"] { assert!(!ok(bad), "{bad}"); }
    }

    #[test]
    fn a_step_is_data_for_the_page_script_and_never_code() {
        let made = script(&json!({ "do": "act", "kind": "type", "id": 3, "text": "\");alert(1)//\u{2028}</script>" }));
        assert!(made.ends_with(r#""text":"\");alert(1)//\u2028</script>"})"#), "{}", &made[made.len() - 90..]);
        let step = |kind: &str, text: &str| Act { kind: kind.into(), id: 1, text: text.into(), mark: String::new() }.check();
        assert!(step("type", "Lisbon").is_ok());
        assert!(step("eval", "1").is_err());
        assert!(step("type", &"x".repeat(2001)).is_err());
        assert!(step("type", &format!("sk-{}", "a1B2".repeat(12))).unwrap_err().contains("Aegis"));
    }
}
