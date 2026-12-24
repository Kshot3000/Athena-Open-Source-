//! LAW-1: the native reader behind the Law page.
//!
//! The page names one kind of lookup and a short, checked value: a section, a
//! citation, a few search words. It never supplies a URL. Laws come from the
//! Legal Information Institute at Cornell and the eCFR, cases from the Library of Congress
//! and Harvard's Caselaw Access Project; none of them needs a key.
//!
//! CourtListener has the cases of nearly every court, and since October 2026
//! it answers only with a free account's token. The owner may keep one here
//! (sealed.rs). The window hands it over once and never gets it back.
//!
//! Answers are data only; ui/law-source.mjs reads named fields. Copies stay in
//! memory for a short time, because a legal question says a lot about someone.

use std::{collections::HashMap, path::PathBuf, sync::Mutex, time::{Duration, Instant}};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

use crate::{mcp::{body, client, only_main, send}, research_feed, tool_runner};

const MAX_BYTES: usize = 16 * 1024 * 1024;
const MAX_KEPT: usize = 40;
/// The Library of Congress took 12 to 22 seconds for a new search (2026-12-24).
const WAIT: Duration = Duration::from_secs(45);
const FRESH: Duration = Duration::from_secs(3600);
const USER_AGENT: &str = "Athena-Aegis/0.1";
const COURTS: &str = "https://www.courtlistener.com/api/rest/v4/";

#[derive(Debug, PartialEq)]
struct Plan { url: String, keyed: bool }

fn number(text: &str, most: u32) -> Result<u32, String> {
    if text.is_empty() || text.len() > 5 || !text.bytes().all(|b| b.is_ascii_digit()) { return Err("That is not a citation Athena can look up.".into()); }
    text.parse().ok().filter(|n| (1..=most).contains(n)).ok_or_else(|| "That is not a citation Athena can look up.".into())
}
fn word<'a>(text: &'a str, extra: &str, most: usize) -> Result<&'a str, String> {
    if text.is_empty() || text.len() > most || !text.chars().all(|c| c.is_ascii_alphanumeric() || extra.contains(c)) || !text.starts_with(|c: char| c.is_ascii_alphanumeric()) {
        return Err("That is not a citation Athena can look up.".into());
    }
    Ok(text)
}
fn build(base: &str, pairs: &[(&str, &str)], keyed: bool) -> Result<Plan, String> {
    let url = if pairs.is_empty() { reqwest::Url::parse(base) } else { reqwest::Url::parse_with_params(base, pairs) };
    url.map(|url| Plan { url: url.into(), keyed }).map_err(|_| "Athena could not build that lookup.".into())
}

/// One approved lookup. Everything else refuses.
fn plan(kind: &str, query: &str) -> Result<Plan, String> {
    let part = |most| { let mut parts = query.split(':'); let out: Vec<&str> = parts.by_ref().take(most).collect(); if out.len() == most && parts.next().is_none() { Ok(out) } else { Err("That is not a citation Athena can look up.".to_string()) } };
    match kind {
        // "15:1692g"
        "code" => {
            let at = part(2)?; let title = number(at[0], 54)?; let section = word(at[1], "-", 16)?;
            build(&format!("https://www.law.cornell.edu/uscode/text/{title}/{section}"), &[], false)
        }
        // "12:1006.6"
        "rule" => {
            let at = part(2)?; let title = number(at[0], 50)?; let section = word(at[1], ".", 12)?;
            let (chapter, _) = section.split_once('.').ok_or("That is not a citation Athena can look up.")?;
            build(&format!("https://www.ecfr.gov/api/renderer/v1/content/enhanced/current/title-{title}"), &[("part", chapter), ("section", section)], false)
        }
        "rules" => build("https://www.ecfr.gov/api/search/v1/results", &[("query", &research_feed::check_topic(query)?), ("per_page", "20"), ("order", "relevance")], false),
        "supreme" => build("https://www.loc.gov/collections/united-states-reports/", &[("q", &research_feed::check_topic(query)?), ("fo", "json"), ("c", "12"), ("at", "results")], false),
        // "us:384:0436-01", one file of the Caselaw Access Project
        "case" => {
            let at = part(3)?; let folder = word(at[0], "-", 20)?; let volume = number(at[1], 9999)?;
            let (page, copy) = at[2].split_once('-').ok_or("That is not a citation Athena can look up.")?;
            if !(4..=5).contains(&page.len()) || copy.len() != 2 { return Err("That is not a citation Athena can look up.".into()); }
            number(page, 99999)?; number(copy, 99)?;
            build(&format!("https://static.case.law/{folder}/{volume}/cases/{page}-{copy}.json"), &[], false)
        }
        "volume" => { let at = part(2)?; build(&format!("https://static.case.law/{}/{}/CasesMetadata.json", word(at[0], "-", 20)?, number(at[1], 9999)?), &[], false) }
        // "19-1392", a newer Supreme Court case by its docket number; Harvard's collection ends before these.
        "slip" => {
            let (term, serial) = query.split_once('-').ok_or("That is not a case Athena can look up.")?;
            if term.len() != 2 { return Err("That is not a case Athena can look up.".into()); }
            number(term, 99)?; number(serial, 99999)?;
            build(&format!("https://www.law.cornell.edu/supremecourt/text/{term}-{serial}"), &[], false)
        }
        "courts" => build(&format!("{COURTS}search/"), &[("q", &research_feed::check_topic(query)?), ("type", "o"), ("order_by", "score desc")], true),
        "opinion" => {
            if query.is_empty() || query.len() > 12 || !query.bytes().all(|b| b.is_ascii_digit()) { return Err("That is not a case Athena can look up.".into()); }
            build(&format!("{COURTS}opinions/"), &[("cluster", query), ("fields", "type,author_str,html_with_citations,html,plain_text")], true)
        }
        _ => Err("Aegis refused this lookup: it is not one of the approved kinds.".into()),
    }
}

fn known(url: &str) -> &'static str {
    [("cornell.edu", "Cornell's law library"), ("ecfr.gov", "The eCFR"), ("loc.gov", "The Library of Congress"), ("case.law", "Harvard's case collection")].iter().find(|(host, _)| url.contains(host)).map_or("CourtListener", |(_, name)| name)
}
fn plain(url: &str, error: &str) -> String {
    if error == crate::went_online::OFFLINE { error.to_owned() }
    else if error.contains("HTTP 404") { format!("{} does not have that one.", known(url)) }
    else if error.contains("HTTP 429") { format!("{} is busy right now. Try again in a minute.", known(url)) }
    else if error.contains("HTTP ") { format!("{} refused this lookup.", known(url)) }
    else { format!("{} did not answer. Check the internet connection.", known(url)) }
}

type Kept = HashMap<String, (String, Instant)>;
static KEPT: Mutex<Option<Kept>> = Mutex::new(None);

#[tauri::command]
pub async fn law_feed(app: AppHandle, window: tauri::WebviewWindow, kind: String, query: String) -> Result<String, String> {
    only_main(&window)?;
    let plan = plan(&kind, &query)?;
    let held = KEPT.lock().ok().and_then(|kept| kept.as_ref()?.get(&plan.url).filter(|(_, at)| at.elapsed() < FRESH).map(|(text, _)| text.clone()));
    if let Some(text) = held { return Ok(text); }
    let text = if plan.keyed {
        let Some(Key { token }) = kept_key(&app)? else { return Err("NO_KEY".into()) };
        with_key(&plan.url, &token).await?
    } else {
        let target = plan.url.clone();
        let (url, host, addrs) = tauri::async_runtime::spawn_blocking(move || tool_runner::plan_fetch(&target)).await.map_err(|_| "The lookup was interrupted.".to_string())??;
        tool_runner::fetch_text_within(&url, &host, &addrs, USER_AGENT, MAX_BYTES, WAIT, true).await.map_err(|error| plain(&plan.url, &error))?.0
    };
    if let Ok(mut kept) = KEPT.lock() {
        let kept = kept.get_or_insert_with(HashMap::new);
        // A whole volume is megabytes, and only its list of names is needed once.
        if text.len() < 2 * 1024 * 1024 {
            if kept.len() >= MAX_KEPT { if let Some(old) = kept.iter().min_by_key(|(_, (_, at))| *at).map(|(url, _)| url.clone()) { kept.remove(&old); } }
            kept.insert(plan.url, (text.clone(), Instant::now()));
        }
    }
    Ok(text)
}

// ---- The owner's own CourtListener token ----
#[derive(Serialize, Deserialize)]
struct Key { token: String }
fn file(app: &AppHandle) -> Result<PathBuf, String> { app.path().app_config_dir().map(|dir| dir.join("courts-key.bin")).map_err(|_| "App settings folder unavailable".into()) }
fn kept_key(app: &AppHandle) -> Result<Option<Key>, String> { Ok(crate::sealed::open(&file(app)?)?.and_then(|bytes| serde_json::from_slice(&bytes).ok())) }
fn whole_token(typed: &str) -> Result<String, String> {
    let token = typed.trim().trim_start_matches("Token ").trim();
    if token.len() != 40 || !token.bytes().all(|b| b.is_ascii_hexdigit()) { return Err("That is not a whole CourtListener token. It has 40 letters and digits.".into()); }
    Ok(token.to_owned())
}
fn problem(code: u16) -> String {
    match code {
        401 | 403 => "CourtListener did not accept this token. Copy it again from your profile there.".into(),
        404 => "CourtListener does not have that one.".into(),
        429 => "Your CourtListener account has made its lookups for now. Try again later.".into(),
        code => format!("CourtListener answered with a problem ({code})."),
    }
}
async fn with_key(url: &str, token: &str) -> Result<String, String> {
    let answer = send(client()?.get(url).header("Authorization", format!("Token {token}")).timeout(Duration::from_secs(25))).await?;
    match answer.status().as_u16() {
        200 => String::from_utf8(body(answer, MAX_BYTES).await?).map_err(|_| "CourtListener sent something Athena cannot read.".into()),
        code => Err(problem(code)),
    }
}
#[tauri::command]
pub fn law_key_status(app: AppHandle) -> bool { kept_key(&app).ok().flatten().is_some() }
/// Kept only once CourtListener has accepted it.
#[tauri::command]
pub async fn law_key_link(app: AppHandle, window: tauri::WebviewWindow, token: String) -> Result<(), String> {
    only_main(&window)?;
    let token = whole_token(&token)?;
    with_key(&plan("courts", "miranda")?.url, &token).await?;
    crate::sealed::keep(&file(&app)?, &serde_json::to_vec(&Key { token }).map_err(|_| "That could not be saved on this device.".to_string())?)
}
#[tauri::command]
pub fn law_key_unlink(app: AppHandle, window: tauri::WebviewWindow) -> Result<(), String> { only_main(&window)?; forget(&app) }
/// Also part of "Forget everything" (src/went_online.rs).
pub fn forget(app: &AppHandle) -> Result<(), String> {
    if let Ok(mut kept) = KEPT.lock() { *kept = None; }
    match std::fs::remove_file(file(app)?) { Err(error) if error.kind() != std::io::ErrorKind::NotFound => Err("The CourtListener token could not be removed.".into()), _ => Ok(()) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_lookup_goes_to_its_own_public_source() {
        for (kind, query, want) in [
            ("code", "15:1692g", "https://www.law.cornell.edu/uscode/text/15/1692g"),
            ("code", "42:2000e-2", "https://www.law.cornell.edu/uscode/text/42/2000e-2"),
            ("rule", "12:1006.6", "https://www.ecfr.gov/api/renderer/v1/content/enhanced/current/title-12?part=1006&section=1006.6"),
            ("case", "us:384:0436-01", "https://static.case.law/us/384/cases/0436-01.json"),
            ("slip", "19-1392", "https://www.law.cornell.edu/supremecourt/text/19-1392"),
            ("volume", "f-supp-2d:120", "https://static.case.law/f-supp-2d/120/CasesMetadata.json"),
        ] {
            let got = plan(kind, query).unwrap();
            assert_eq!(got.url, want); assert!(!got.keyed);
            assert!(tool_runner::screen_fetch_url(&got.url).is_ok(), "{want}");
        }
        assert!(plan("rules", "debt collector").unwrap().url.starts_with("https://www.ecfr.gov/api/search/v1/results?query=debt+collector&"));
        assert!(plan("supreme", "school search").unwrap().url.starts_with("https://www.loc.gov/collections/united-states-reports/?q=school+search&fo=json"));
    }

    #[test]
    fn the_token_goes_to_courtlistener_only() {
        for (kind, query) in [("courts", "security deposit"), ("opinion", "107252")] {
            let got = plan(kind, query).unwrap();
            assert!(got.keyed && got.url.starts_with("https://www.courtlistener.com/api/rest/v4/"));
        }
        let token = "0123456789abcdef0123456789abcdef01234567";
        assert_eq!(whole_token(&format!(" Token {token} ")).unwrap(), token);
        for typed in ["", "abc", &token[1..], "0123456789abcdef0123456789abcdef0123456g", &format!("{token}\nX")] { assert!(whole_token(typed).is_err(), "{typed}"); }
        for code in [401, 404, 429, 500] { assert!(!problem(code).contains(token)); }
    }

    #[test]
    fn everything_else_is_refused() {
        for (kind, query) in [("", ""), ("https://example.com", ""), ("code", "15"), ("code", "99:1"), ("code", "15:1692g&x=1"), ("code", "15:../x"), ("code", "15:1:2"), ("rule", "12:1006"), ("rule", "12:.6"),
            ("case", "us:384:436"), ("case", "us:384:0436-01/x"), ("case", "../us:384:0436-01"), ("case", "us:0:0436-01"), ("volume", "us"), ("slip", "191392"), ("slip", "19-13a"), ("slip", "19-1392/x"), ("volume", "u s:1"), ("opinion", "12a"), ("opinion", ""), ("rules", ""), ("supreme", "password = Sup3rS3cretValue99"), ("courts", "a\u{200b}b")] {
            assert!(plan(kind, query).is_err(), "{kind} {query}");
        }
    }
}
