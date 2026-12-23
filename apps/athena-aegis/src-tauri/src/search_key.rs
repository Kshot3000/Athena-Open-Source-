//! SEARCH-KEY-1: web search with the owner's own key.
//!
//! Her search needs no key, but the service behind it turns programs away:
//! on a real PC 10 of 11 searches in two test rounds (2026-12-23). The owner
//! chose a field for a key of their own. With a key from Tavily, a search
//! service made for programs, her searches go there; without one, or when
//! that service says no, everything works as before.
//!
//! The key is kept in a file only this person's account can open
//! (src/sealed.rs). The renderer hands it over once and never gets it back,
//! and her model never sees it. What leaves the device is the search words,
//! to api.tavily.com, listed on the Privacy page like every other request.
//!
//! Read 2026-12-23 at docs.tavily.com, "Tavily Search" and "Usage":
//! POST /search with `Authorization: Bearer <key>`, a basic search costs one
//! credit, GET /usage tells how many the key has used; 401 is a wrong key,
//! 429 too many requests, 432 a used-up limit.

use crate::mcp::{body, client, only_main, send};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{path::PathBuf, time::Duration};
use tauri::{AppHandle, Manager};

const SEARCH: &str = "https://api.tavily.com/search";
const USAGE: &str = "https://api.tavily.com/usage";
const MAX_REPLY: usize = 512 * 1024;
const MAX_HITS: usize = 5;
const WRONG_KEY: &str = "Tavily did not accept this key. Copy it again from your Tavily page.";
const USED_UP: &str = "This key's searches for the month are used up.";
const TOO_FAST: &str = "Tavily is being asked too often just now. Try again in a few minutes.";

#[derive(Serialize, Deserialize)]
struct Kept { key: String }
fn file(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map(|dir| dir.join("search-key.bin")).map_err(|_| "App settings folder unavailable".into())
}
fn kept(app: &AppHandle) -> Result<Option<Kept>, String> {
    Ok(crate::sealed::open(&file(app)?)?.and_then(|bytes| serde_json::from_slice(&bytes).ok()))
}

/// A whole key as Tavily hands it out, or why it is not one.
fn whole_key(typed: &str) -> Result<String, String> {
    let key = typed.trim();
    if !key.starts_with("tvly-") || key.len() < 20 || key.len() > 200 || !key.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("That is not a whole Tavily key. It begins with tvly- and has no spaces in it.".into());
    }
    Ok(key.to_owned())
}

fn problem(code: u16) -> String {
    match code {
        401 | 403 => WRONG_KEY.into(),
        429 => TOO_FAST.into(),
        432 | 433 => USED_UP.into(),
        code => format!("Tavily answered with a problem ({code})."),
    }
}

/// How many searches the key has used this month, and how many it may: (used, limit).
fn counts(usage: &Value) -> (Option<u64>, Option<u64>) {
    let (key, account) = (&usage["key"], &usage["account"]);
    (key["usage"].as_u64().or_else(|| account["plan_usage"].as_u64()), key["limit"].as_u64().or_else(|| account["plan_limit"].as_u64()))
}

async fn usage(key: &str) -> Result<(Option<u64>, Option<u64>), String> {
    let answer = send(client()?.get(USAGE).bearer_auth(key).timeout(Duration::from_secs(12))).await?;
    match answer.status().as_u16() {
        200 => Ok(counts(&serde_json::from_slice(&body(answer, MAX_REPLY).await?).unwrap_or_default())),
        code => Err(problem(code)),
    }
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Status { linked: bool, used: Option<u64>, limit: Option<u64> }

/// Whether a key is kept. Asks nobody.
#[tauri::command]
pub fn search_key_status(app: AppHandle) -> Status {
    Status { linked: kept(&app).ok().flatten().is_some(), used: None, limit: None }
}
/// Kept only once Tavily has accepted it. Asking for the count costs no search.
#[tauri::command]
pub async fn search_key_link(app: AppHandle, window: tauri::WebviewWindow, key: String) -> Result<Status, String> {
    only_main(&window)?;
    let key = whole_key(&key)?;
    let (used, limit) = usage(&key).await?;
    crate::sealed::keep(&file(&app)?, &serde_json::to_vec(&Kept { key }).map_err(|_| "That could not be saved on this device.".to_string())?)?;
    Ok(Status { linked: true, used, limit })
}
/// The count for the Settings page, when the owner opens it.
#[tauri::command]
pub async fn search_key_usage(app: AppHandle, window: tauri::WebviewWindow) -> Result<Status, String> {
    only_main(&window)?;
    let Some(Kept { key }) = kept(&app)? else { return Ok(Status { linked: false, used: None, limit: None }) };
    let (used, limit) = usage(&key).await?;
    Ok(Status { linked: true, used, limit })
}
#[tauri::command]
pub fn search_key_unlink(app: AppHandle, window: tauri::WebviewWindow) -> Result<(), String> {
    only_main(&window)?;
    forget(&app)
}
/// Also part of "Forget everything" (src/went_online.rs).
pub fn forget(app: &AppHandle) -> Result<(), String> {
    match std::fs::remove_file(file(app)?) { Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("The key could not be removed.".into()), _ => Ok(()) }
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Hit { url: String, title: String, snippet: String }
/// One line of plain text, at most this long.
fn clip(text: &str, most: usize) -> String {
    let line: String = text.chars().map(|c| if c.is_control() { ' ' } else { c }).collect();
    line.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(most).collect()
}
/// The results of one search: only https pages with a name, cut to size, and
/// nothing that looks like a secret.
fn hits(answer: &Value) -> Vec<Hit> {
    answer["results"].as_array().into_iter().flatten().filter_map(|each| {
        let url = reqwest::Url::parse(each["url"].as_str()?).ok()?;
        if url.scheme() != "https" || !url.username().is_empty() || url.password().is_some() || url.as_str().len() > 500 { return None; }
        let (title, snippet) = (clip(each["title"].as_str()?, 200), clip(each["content"].as_str().unwrap_or(""), 300));
        if title.is_empty() || crate::native_aegis::contains_secret_shape(&format!("{url}\n{title}\n{snippet}")) { return None; }
        Some(Hit { url: url.into(), title, snippet })
    }).take(MAX_HITS).collect()
}

/// One search with the owner's key. "NO_KEY" when none is kept, so the
/// caller searches the way it did before.
#[tauri::command]
pub async fn search_with_key(app: AppHandle, query: String) -> Result<Vec<Hit>, String> {
    let query = clip(&query, 400);
    if query.is_empty() { return Err("There is nothing to search for.".into()); }
    if crate::native_aegis::contains_secret_shape(&query) { return Err("Aegis withheld this search: it carries a credential-shaped value.".into()); }
    let Some(Kept { key }) = kept(&app)? else { return Err("NO_KEY".into()) };
    let request = client()?.post(SEARCH).bearer_auth(&key).timeout(Duration::from_secs(20)).json(&json!({ "query": query, "max_results": MAX_HITS, "search_depth": "basic" }));
    let answer = send(request).await?;
    match answer.status().as_u16() {
        200 => Ok(hits(&serde_json::from_slice(&body(answer, MAX_REPLY).await?).map_err(|_| "Tavily's answer could not be read.".to_string())?)),
        code => Err(problem(code)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_a_whole_key_is_taken() {
        assert_eq!(whole_key("  tvly-dev-0123456789abcdefABCDEF  ").unwrap(), "tvly-dev-0123456789abcdefABCDEF");
        for typed in ["", "tvly-", "tvly-short", "0123456789abcdefghijklmnop", "tvly-0123456789 abcdefghij", "tvly-0123456789abcdef\nmore", "my key is tvly-0123456789abcdefgh", &format!("tvly-{}", "a".repeat(300))] {
            assert!(whole_key(typed).is_err(), "{typed}");
        }
    }

    #[test]
    fn results_are_cut_to_what_she_may_read() {
        let answer = json!({ "results": [
            { "title": "The best board games of 2026", "url": "https://games.example/best-2026", "content": "A  long\n list\tof games.", "score": 0.9 },
            { "title": "Not safe to open", "url": "http://plain.example/page", "content": "no" },
            { "title": "With a name in it", "url": "https://user:word@login.example/", "content": "no" },
            { "title": "", "url": "https://nameless.example/", "content": "no" },
            { "title": "No address" },
            { "title": "A password in it", "url": "https://leak.example/", "content": "password = Sup3rS3cretValue99" },
            { "title": "Second", "url": "https://second.example/a?b=c", "content": "x".repeat(900) },
        ] });
        let found = hits(&answer);
        assert_eq!(found.iter().map(|hit| hit.url.as_str()).collect::<Vec<_>>(), ["https://games.example/best-2026", "https://second.example/a?b=c"]);
        assert_eq!(found[0].snippet, "A long list of games.");
        assert_eq!(found[1].snippet.len(), 300);
        assert_eq!(hits(&json!({ "detail": "nothing" })), vec![]);
        let many = json!({ "results": (0..20).map(|n| json!({ "title": format!("Page {n}"), "url": format!("https://site{n}.example/") })).collect::<Vec<_>>() });
        assert_eq!(hits(&many).len(), MAX_HITS);
    }

    #[test]
    fn the_count_and_the_reasons_are_plain() {
        assert_eq!(counts(&json!({ "key": { "usage": 312, "limit": 1000 }, "account": { "plan_usage": 400, "plan_limit": 1000 } })), (Some(312), Some(1000)));
        assert_eq!(counts(&json!({ "key": { "usage": 7, "limit": null }, "account": { "current_plan": "Researcher", "plan_usage": 7, "plan_limit": 1000 } })), (Some(7), Some(1000)));
        assert_eq!(counts(&json!({})), (None, None));
        assert_eq!(problem(401), WRONG_KEY);
        assert_eq!(problem(432), USED_UP);
        assert_eq!(problem(429), TOO_FAST);
        assert_eq!(problem(500), "Tavily answered with a problem (500).");
        // No answer of this file ever carries the key.
        for said in [WRONG_KEY, USED_UP, TOO_FAST] { assert!(!said.contains("tvly-")); }
    }
}
