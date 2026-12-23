//! LAST30-APP-1: the native reader behind the "Last 30 days" view.
//!
//! The renderer names one source from the fixed list below and one
//! topic. It never supplies a URL, a host, a header or a parameter:
//! every request is built here, goes through tool_runner's
//! public-HTTPS planning (no redirects, pinned public address, size
//! and time caps) and carries no key, account or identity.
//!
//! Only a few named fields are read from each answer. Author, creator,
//! uploader and feed fields are never read. An item with no title, no
//! usable date or no https link is dropped, never guessed at, and an
//! item carrying a credential-shaped value is dropped and counted. The
//! renderer screens what is left (ui/aegis-screen.mjs) before showing,
//! speaking or handing any of it to the model.
//!
//! Endpoints and field choices follow athena/research_collect.py. Four
//! differ on purpose: Hacker News uses the popularity-ranked `search`
//! route, so a busy topic yields its biggest stories rather than its
//! newest fifty; GitHub asks for repositories CREATED in the window,
//! so their stars were earned in it; and Google News and Dailymotion
//! are asked for the window itself, best match first, because their
//! newest-first lists fill with a single day (checked live 2026-12-22).

use crate::{native_aegis::contains_secret_shape, tool_runner};
use regex::Regex;
use serde::Serialize;
use serde_json::Value;
use std::{collections::BTreeMap, sync::OnceLock, time::{SystemTime, UNIX_EPOCH}};

pub const WINDOW_DAYS: i64 = 30;
pub const MAX_TOPIC: usize = 120;
const MAX_FEED: usize = 3 * 1024 * 1024;
const MAX_ITEMS: usize = 40;
const MAX_TITLE: usize = 240;
const MAX_TEXT: usize = 600;
const USER_AGENT: &str = "Athena-Open-Source research collector";

pub const SOURCES: [&str; 8] = [
    "hackernews", "lemmy", "googlenews", "polymarket",
    "github", "stackoverflow", "podcasts", "dailymotion",
];

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct FeedItem {
    pub title: String,
    pub text: String,
    pub url: String,
    /// UTC calendar day, YYYY-MM-DD.
    pub date: String,
    /// True when the date is "as of now" rather than when it happened
    /// (a prediction market is live, it did not occur on a day).
    pub live: bool,
    pub engagement: BTreeMap<&'static str, f64>,
}

#[derive(Serialize, Debug)]
pub struct FeedResult {
    pub source: String,
    pub from: String,
    pub to: String,
    pub items: Vec<FeedItem>,
    /// Items dropped for a credential-shaped value.
    pub withheld: usize,
}

// Days since 1970-01-01 <-> civil date (Howard Hinnant's algorithms).
fn civil(days: i64) -> (i64, i64, i64) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (yoe + era * 400 + i64::from(m <= 2), m, d)
}

fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let doy = (153 * (if m > 2 { m - 3 } else { m + 9 }) + 2) / 5 + d - 1;
    era * 146_097 + yoe * 365 + yoe / 4 - yoe / 100 + doy - 719_468
}

pub(crate) fn iso(days: i64) -> String {
    let (y, m, d) = civil(days);
    format!("{y:04}-{m:02}-{d:02}")
}

/// A full YYYY-MM-DD prefix, or None. A coarser date cannot be placed
/// on a 30-day window honestly.
fn iso_day(raw: &str) -> Option<i64> {
    let raw = raw.trim();
    let day = raw.get(..10)?;
    if raw.len() > 10 && !matches!(raw.as_bytes()[10], b'T' | b' ') { return None; }
    let b = day.as_bytes();
    if b[4] != b'-' || b[7] != b'-' { return None; }
    let number = |part: &str| part.bytes().all(|c| c.is_ascii_digit()).then(|| part.parse::<i64>().ok()).flatten();
    checked_day(number(&day[..4])?, number(&day[5..7])?, number(&day[8..])?)
}

fn checked_day(y: i64, m: i64, d: i64) -> Option<i64> {
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) { return None; }
    let days = days_from_civil(y, m, d);
    (civil(days) == (y, m, d)).then_some(days)
}

/// RSS "Mon, 21 Dec 2026 08:00:00 GMT".
fn rss_day(raw: &str) -> Option<i64> {
    let parts: Vec<&str> = raw.split_whitespace().collect();
    let at = usize::from(parts.first()?.ends_with(','));
    let month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        .iter().position(|m| parts.get(at + 1).is_some_and(|p| p.eq_ignore_ascii_case(m)))? as i64 + 1;
    checked_day(parts.get(at + 2)?.parse().ok()?, month, parts.get(at)?.parse().ok()?)
}

pub fn today() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| (d.as_secs() / 86_400) as i64).unwrap_or(0)
}

pub fn check_topic(raw: &str) -> Result<String, String> {
    if raw.chars().any(|c| c.is_control()
        || matches!(c, '\u{00ad}' | '\u{200b}'..='\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{2064}' | '\u{feff}')) {
        return Err("Aegis refused this search: the topic carries control or invisible characters.".into());
    }
    let topic = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    if topic.is_empty() || topic.chars().count() > MAX_TOPIC {
        return Err(format!("Name a topic of 1 to {MAX_TOPIC} characters."));
    }
    if contains_secret_shape(&topic) {
        return Err("Aegis withheld this search: the topic carries a credential-shaped value.".into());
    }
    Ok(topic)
}

/// The complete request for one source. `today` is a day number.
pub fn feed_url(source: &str, topic: &str, today: i64) -> Result<reqwest::Url, String> {
    let from = today - (WINDOW_DAYS - 1);
    let (start, end) = ((from * 86_400).to_string(), ((today + 1) * 86_400 - 1).to_string());
    let window = format!("created_at_i>={start},created_at_i<={end}");
    // A qualifier typed in the topic ("user:x") is only search text.
    let words = topic.replace([':', '"'], " ");
    let news = format!("{topic} when:{WINDOW_DAYS}d");
    let repos = format!("{} created:>={}", words.trim(), iso(from));
    let (base, params): (&str, Vec<(&str, &str)>) = match source {
        "hackernews" => ("https://hn.algolia.com/api/v1/search", vec![
            ("query", topic), ("tags", "story"), ("numericFilters", &window), ("hitsPerPage", "50")]),
        "lemmy" => ("https://lemmy.world/api/v3/search", vec![
            ("q", topic), ("type_", "Posts"), ("listing_type", "All"), ("sort", "TopMonth"), ("page", "1"), ("limit", "40")]),
        "googlenews" => ("https://news.google.com/rss/search", vec![
            ("q", &news), ("hl", "en-US"), ("gl", "US"), ("ceid", "US:en")]),
        "polymarket" => ("https://gamma-api.polymarket.com/public-search", vec![
            ("q", topic), ("events_status", "active"), ("sort", "volume"), ("ascending", "false"), ("limit_per_type", "10")]),
        "github" => ("https://api.github.com/search/repositories", vec![
            ("q", &repos), ("sort", "stars"), ("order", "desc"), ("per_page", "30")]),
        "stackoverflow" => ("https://api.stackexchange.com/2.3/search/advanced", vec![
            ("q", topic), ("fromdate", &start), ("todate", &end), ("sort", "votes"), ("order", "desc"),
            ("site", "stackoverflow"), ("pagesize", "40")]),
        "podcasts" => ("https://itunes.apple.com/search", vec![
            ("term", topic), ("media", "podcast"), ("entity", "podcastEpisode"), ("limit", "100")]),
        "dailymotion" => ("https://api.dailymotion.com/videos", vec![
            ("search", topic), ("sort", "relevance"), ("created_after", &start), ("fields", "id,title,description,created_time,views_total,url"), ("limit", "50")]),
        _ => return Err("Aegis refused this search: that source is not on the approved list.".into()),
    };
    reqwest::Url::parse_with_params(base, params).map_err(|_| "Athena could not build that search.".to_string())
}

fn entities(text: &str) -> String {
    static ENTITY: OnceLock<Regex> = OnceLock::new();
    ENTITY.get_or_init(|| Regex::new(r"&(#x[0-9a-fA-F]{1,6}|#[0-9]{1,7}|[a-z]{2,6});").unwrap())
        .replace_all(text, |c: &regex::Captures| {
            let name = &c[1];
            let code = name.strip_prefix("#x").map(|h| u32::from_str_radix(h, 16).ok())
                .or_else(|| name.strip_prefix('#').map(|d| d.parse().ok()));
            match (code, name) {
                (Some(n), _) => n.and_then(char::from_u32).map(String::from).unwrap_or_default(),
                (_, "amp") => "&".into(),
                (_, "lt") => "<".into(),
                (_, "gt") => ">".into(),
                (_, "quot") => "\"".into(),
                (_, "apos") => "'".into(),
                (_, "nbsp") => " ".into(),
                _ => c[0].to_owned(),
            }
        }).into_owned()
}

/// Markup out, entities decoded, whitespace folded, length capped.
fn clean(raw: &str, max: usize) -> String {
    static TAG: OnceLock<Regex> = OnceLock::new();
    let tag = TAG.get_or_init(|| Regex::new(r"</?[A-Za-z][^>]*>").unwrap());
    // Feeds escape markup as text, so strip before and after decoding.
    let text = entities(&tag.replace_all(raw, " "));
    let text = tag.replace_all(&text, " ");
    let folded = text.split_whitespace().collect::<Vec<_>>().join(" ");
    if folded.chars().count() <= max { return folded; }
    let cut: String = folded.chars().take(max - 1).collect();
    format!("{}…", cut.trim_end())
}

fn text(row: &Value, key: &str, max: usize) -> String {
    clean(row[key].as_str().unwrap_or(""), max)
}

/// A non-negative number, from a number or a numeric string.
fn count(value: &Value) -> Option<f64> {
    let n = value.as_f64().or_else(|| value.as_str()?.trim().parse().ok())?;
    (n.is_finite() && n >= 0.0).then_some(n)
}

fn tally(pairs: &[(&'static str, &Value)]) -> BTreeMap<&'static str, f64> {
    pairs.iter().filter_map(|(name, value)| Some((*name, count(value)?))).collect()
}

fn https(raw: &str) -> Option<String> {
    let url = reqwest::Url::parse(raw.trim()).ok()?;
    (url.scheme() == "https" && url.host_str().is_some() && url.username().is_empty()
        && url.password().is_none() && url.as_str().len() <= 1024).then(|| url.to_string())
}

fn item(title: String, text: String, url: Option<String>, day: Option<i64>,
        engagement: BTreeMap<&'static str, f64>) -> Option<FeedItem> {
    if title.is_empty() { return None; }
    Some(FeedItem { title, text, url: url?, date: iso(day?), live: false, engagement })
}

fn rows<'a>(data: &'a Value, key: &str) -> Result<&'a Vec<Value>, String> {
    data[key].as_array().ok_or_else(|| "The answer was not in the expected shape.".to_string())
}

fn odds(row: &Value) -> String {
    let list = |key: &str| row[key].as_str().and_then(|s| serde_json::from_str::<Vec<Value>>(s).ok());
    let (Some(names), Some(prices)) = (list("outcomes"), list("outcomePrices")) else { return String::new() };
    if names.is_empty() || names.len() != prices.len() { return String::new(); }
    let parts: Option<Vec<String>> = names.iter().zip(&prices).take(4).map(|(name, price)| {
        Some(format!("{} {:.0}%", clean(name.as_str()?, 40), count(price)? * 100.0))
    }).collect();
    parts.map(|p| format!("Odds now: {}.", p.join(", "))).unwrap_or_default()
}

fn slug(row: &Value) -> Option<&str> {
    row["slug"].as_str().filter(|s| !s.is_empty() && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-'))
}

pub fn parse_feed(source: &str, body: &str, today: i64) -> Result<Vec<FeedItem>, String> {
    if source == "googlenews" { return parse_news(body); }
    let data: Value = serde_json::from_str(body).map_err(|_| "The answer was not readable.".to_string())?;
    let epoch = |value: &Value| value.as_i64().filter(|n| *n > 0).map(|n| n.div_euclid(86_400));
    let day = |row: &Value, key: &str| row[key].as_str().and_then(iso_day);
    let mut out = Vec::new();
    match source {
        "hackernews" => for hit in rows(&data, "hits")? {
            let id = hit["objectID"].as_str().filter(|s| !s.is_empty() && s.bytes().all(|c| c.is_ascii_digit()));
            // The discussion is the evidence, so it is the link.
            out.extend(item(text(hit, "title", MAX_TITLE), text(hit, "story_text", MAX_TEXT),
                id.map(|id| format!("https://news.ycombinator.com/item?id={id}")), day(hit, "created_at"),
                tally(&[("points", &hit["points"]), ("comments", &hit["num_comments"])])));
        },
        "lemmy" => for row in rows(&data, "posts")? {
            let post = &row["post"];
            if post["removed"].as_bool() == Some(true) || post["deleted"].as_bool() == Some(true)
                || post["nsfw"].as_bool() == Some(true) { continue; }
            out.extend(item(text(post, "name", MAX_TITLE), text(post, "body", MAX_TEXT),
                post["ap_id"].as_str().and_then(https), day(post, "published"),
                tally(&[("points", &row["counts"]["score"]), ("comments", &row["counts"]["comments"])])));
        },
        // With no match it leaves "events" out and only counts to nought.
        "polymarket" if data.get("events").is_none() && data["pagination"]["totalResults"].as_i64() == Some(0) => {}
        "polymarket" => for event in rows(&data, "events")? {
            // One item per event, led by its busiest market. A market is
            // live, not something that happened on a day.
            let page = slug(event).map(|s| format!("https://polymarket.com/event/{s}"));
            let top = event["markets"].as_array().into_iter().flatten()
                .max_by(|a, b| count(&a["volumeNum"]).unwrap_or(0.0).total_cmp(&count(&b["volumeNum"]).unwrap_or(0.0)));
            let line = top.map(|m| {
                let (question, now) = (text(m, "question", 200), odds(m));
                if now.is_empty() { String::new() } else { format!("{question} {now}") }
            }).unwrap_or_default();
            if let Some(mut found) = item(text(event, "title", MAX_TITLE), line, page, Some(today),
                tally(&[("volume", &event["volume"]), ("liquidity", &event["liquidity"])])) {
                found.live = true;
                out.push(found);
            }
        },
        "github" => for repo in rows(&data, "items")? {
            out.extend(item(text(repo, "full_name", MAX_TITLE), text(repo, "description", MAX_TEXT),
                repo["html_url"].as_str().filter(|u| u.starts_with("https://github.com/")).and_then(https),
                day(repo, "created_at"), tally(&[("stars", &repo["stargazers_count"])])));
        },
        "stackoverflow" => for q in rows(&data, "items")? {
            out.extend(item(text(q, "title", MAX_TITLE), String::new(),
                q["question_id"].as_i64().filter(|n| *n > 0).map(|id| format!("https://stackoverflow.com/questions/{id}")),
                epoch(&q["creation_date"]), tally(&[("points", &q["score"]), ("answers", &q["answer_count"]), ("views", &q["view_count"])])));
        },
        "podcasts" => for row in rows(&data, "results")? {
            if row["kind"].as_str().is_some_and(|k| k != "podcast-episode") { continue; }
            out.extend(item(text(row, "trackName", MAX_TITLE), text(row, "description", MAX_TEXT),
                row["trackViewUrl"].as_str().and_then(https), day(row, "releaseDate"), BTreeMap::new()));
        },
        "dailymotion" => for row in rows(&data, "list")? {
            let id = row["id"].as_str().filter(|s| s.starts_with('x') && s.bytes().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit()));
            out.extend(item(text(row, "title", MAX_TITLE), text(row, "description", MAX_TEXT),
                id.map(|id| format!("https://www.dailymotion.com/video/{id}")), epoch(&row["created_time"]),
                tally(&[("views", &row["views_total"])])));
        },
        _ => return Err("Aegis refused this search: that source is not on the approved list.".into()),
    }
    Ok(out)
}

fn parse_news(body: &str) -> Result<Vec<FeedItem>, String> {
    static ITEM: OnceLock<Regex> = OnceLock::new();
    if !body.contains("<rss") || !body.contains("<channel>") {
        return Err("The answer was not in the expected shape.".into());
    }
    let field = |block: &str, name: &str| -> String {
        let (open, close) = (format!("<{name}>"), format!("</{name}>"));
        block.split_once(&open).and_then(|(_, rest)| rest.split_once(&close))
            .map(|(inner, _)| inner.trim().trim_start_matches("<![CDATA[").trim_end_matches("]]>").to_owned())
            .unwrap_or_default()
    };
    Ok(ITEM.get_or_init(|| Regex::new(r"(?s)<item>(.*?)</item>").unwrap()).captures_iter(body).filter_map(|c| {
        let link = entities(&field(&c[1], "link"));
        // The feed's description only repeats the headline as markup.
        item(clean(&field(&c[1], "title"), MAX_TITLE), String::new(),
            link.starts_with("https://news.google.com/rss/articles/").then(|| https(&link)).flatten(),
            rss_day(&field(&c[1], "pubDate")), BTreeMap::new())
    }).collect())
}

/// Window, withhold and cap. Order is the source's own ranking, which
/// the renderer uses as that source's vote.
pub fn admit(items: Vec<FeedItem>, today: i64) -> (Vec<FeedItem>, usize) {
    let from = today - (WINDOW_DAYS - 1);
    let mut withheld = 0;
    let kept = items.into_iter()
        .filter(|i| iso_day(&i.date).is_some_and(|d| (from..=today).contains(&d)))
        .filter(|i| {
            let clean = ![&i.title, &i.text, &i.url].into_iter().any(|t| contains_secret_shape(t));
            withheld += usize::from(!clean);
            clean
        })
        .take(MAX_ITEMS).collect();
    (kept, withheld)
}

pub async fn collect(source: &str, topic: &str) -> Result<FeedResult, String> {
    let topic = check_topic(topic)?;
    let today = today();
    let raw = feed_url(source, &topic, today)?.to_string();
    let (url, host, addrs) = tokio::task::spawn_blocking(move || tool_runner::plan_fetch(&raw))
        .await.map_err(|_| "The search was interrupted.".to_string())??;
    let (body, _) = tool_runner::fetch_text(&url, &host, &addrs, USER_AGENT, MAX_FEED).await?;
    let (items, withheld) = admit(parse_feed(source, &body, today)?, today);
    Ok(FeedResult { source: source.to_owned(), from: iso(today - (WINDOW_DAYS - 1)), to: iso(today), items, withheld })
}

#[cfg(test)]
mod tests {
    use super::*;
    const DAY: i64 = 20_809; // 2026-12-22

    /// Real answers for pictures and checks, where the app's own fetch cannot run.
    /// First `ATHENA_FEEDS=<folder> ATHENA_FEEDS_TOPIC="..."` writes each source's address
    /// to `<source>.url`; save each answer beside it as `<source>.body` (curl), run again,
    /// and `<source>.json` holds what the app would hand to the page.
    #[test]
    #[ignore = "needs answers saved from the live sources"]
    fn saved_feeds() {
        let Ok(folder) = std::env::var("ATHENA_FEEDS") else { return };
        let (folder, topic, today) = (std::path::PathBuf::from(folder), check_topic(&std::env::var("ATHENA_FEEDS_TOPIC").unwrap()).unwrap(), today());
        for source in SOURCES {
            std::fs::write(folder.join(format!("{source}.url")), feed_url(source, &topic, today).unwrap().as_str()).unwrap();
            let Ok(body) = std::fs::read_to_string(folder.join(format!("{source}.body"))) else { continue };
            let Ok(parsed) = parse_feed(source, &body, today) else { println!("{source}: not readable"); continue };
            let (items, withheld) = admit(parsed, today);
            println!("{source}: {} items", items.len());
            let result = FeedResult { source: source.to_owned(), from: iso(today - (WINDOW_DAYS - 1)), to: iso(today), items, withheld };
            std::fs::write(folder.join(format!("{source}.json")), serde_json::to_string(&result).unwrap()).unwrap();
        }
    }

    #[test]
    fn dates_round_trip_and_partial_dates_refuse() {
        assert_eq!(iso(DAY), "2026-12-22");
        assert_eq!(iso_day("2026-12-22T05:00:00Z"), Some(DAY));
        assert_eq!(iso_day("2024-02-29"), Some(days_from_civil(2024, 2, 29)));
        for bad in ["2026", "2026-12", "2026-02-30", "2026-13-01", "2026-12-222", "", "yesterday!", "２０２６-12-22"] {
            assert_eq!(iso_day(bad), None, "{bad}");
        }
        assert_eq!(rss_day("Tue, 22 Dec 2026 08:00:00 GMT"), Some(DAY));
        assert_eq!(rss_day("soon"), None);
        for d in (-1000..40_000).step_by(37) { assert_eq!(iso_day(&iso(d)), Some(d)); }
    }

    #[test]
    fn every_url_is_fixed_https_and_the_topic_stays_a_value() {
        let hosts = ["hn.algolia.com", "lemmy.world", "news.google.com", "gamma-api.polymarket.com",
                     "api.github.com", "api.stackexchange.com", "itunes.apple.com", "api.dailymotion.com"];
        for (source, host) in SOURCES.iter().zip(hosts) {
            let url = feed_url(source, "a&site=evil#x user:me", DAY).unwrap();
            assert_eq!((url.scheme(), url.host_str().unwrap()), ("https", host));
            assert!(url.fragment().is_none(), "{source}");
            assert!(!url.query_pairs().any(|(k, v)| k == "site" && v == "evil"), "{source}");
        }
        let gh = feed_url("github", "llm user:me", DAY).unwrap();
        assert!(gh.query_pairs().any(|(k, v)| k == "q" && v == "llm user me created:>=2026-11-23"));
        for bad in ["", "reddit", "https://example.com", "hackernews "] {
            assert!(feed_url(bad, "x", DAY).is_err());
        }
    }

    #[test]
    fn topics_are_bounded_and_screened() {
        assert_eq!(check_topic("  fusion   energy ").unwrap(), "fusion energy");
        for bad in ["", "   ", "a\u{200b}b", "a\nb", &"x".repeat(121)] { assert!(check_topic(bad).is_err()); }
        let refused = check_topic("password = Sup3rS3cretValue99").unwrap_err();
        assert!(refused.contains("Aegis withheld") && !refused.contains("Sup3r"));
    }

    #[test]
    fn json_sources_read_only_their_named_fields() {
        let hn = parse_feed("hackernews", r#"{"hits":[
          {"title":"Fusion &amp; <b>power</b>","created_at":"2026-12-09T10:00:00Z","points":812,"num_comments":340,"objectID":"42","author":"someone"},
          {"title":"no id","created_at":"2026-12-09T10:00:00Z"},{"title":null,"objectID":"1"}]}"#, DAY).unwrap();
        assert_eq!(hn.len(), 1);
        assert_eq!((hn[0].title.as_str(), hn[0].url.as_str()), ("Fusion & power", "https://news.ycombinator.com/item?id=42"));
        assert_eq!((hn[0].engagement["points"], hn[0].engagement["comments"]), (812.0, 340.0));
        assert!(!serde_json::to_string(&hn).unwrap().contains("someone"));

        let lemmy = parse_feed("lemmy", r#"{"posts":[
          {"post":{"name":"A","ap_id":"https://lemmy.world/post/1","published":"2026-12-01T00:00:00Z"},"counts":{"score":-3,"comments":2}},
          {"post":{"name":"B","ap_id":"https://lemmy.world/post/2","published":"2026-12-01T00:00:00Z","removed":true}},
          {"post":{"name":"C","ap_id":"javascript:alert(1)","published":"2026-12-01T00:00:00Z"}}]}"#, DAY).unwrap();
        assert_eq!(lemmy.len(), 1);
        assert_eq!(lemmy[0].engagement.get("points"), None);

        assert!(parse_feed("polymarket", r#"{"pagination":{"hasMore":false,"totalResults":0}}"#, 20_000).unwrap().is_empty());
        assert!(parse_feed("polymarket", r#"{"pagination":{"totalResults":3}}"#, 20_000).is_err());
        let pm = parse_feed("polymarket", r#"{"events":[{"title":"Net gain in 2027?","slug":"net-gain","volume":"66000.5","markets":[
          {"question":"Small?","volumeNum":1,"outcomes":"[\"Yes\",\"No\"]","outcomePrices":"[\"0.9\",\"0.1\"]"},
          {"question":"Big?","volumeNum":9,"outcomes":"[\"Yes\",\"No\"]","outcomePrices":"[\"0.31\",\"0.69\"]"}]},
          {"title":"bad slug","slug":"../x"}]}"#, DAY).unwrap();
        assert_eq!(pm.len(), 1);
        assert!(pm[0].live && pm[0].date == "2026-12-22");
        assert_eq!(pm[0].text, "Big? Odds now: Yes 31%, No 69%.");
        assert_eq!(pm[0].engagement["volume"], 66000.5);

        let gh = parse_feed("github", r#"{"items":[{"full_name":"a/b","html_url":"https://github.com/a/b","created_at":"2026-12-02T00:00:00Z","stargazers_count":9},
          {"full_name":"c/d","html_url":"https://evil.example/c/d","created_at":"2026-12-02T00:00:00Z"}]}"#, DAY).unwrap();
        assert_eq!(gh.len(), 1);
        let so = parse_feed("stackoverflow", r#"{"items":[{"title":"Why &quot;x&quot;?","question_id":7,"creation_date":1797897600,"score":4}]}"#, DAY).unwrap();
        assert_eq!((so[0].title.as_str(), so[0].date.as_str()), ("Why \"x\"?", "2026-12-22"));
        let pod = parse_feed("podcasts", r#"{"results":[{"kind":"podcast-episode","trackName":"Ep","releaseDate":"2026-12-05T01:00:00Z","trackViewUrl":"https://podcasts.apple.com/x","artistName":"someone"}]}"#, DAY).unwrap();
        assert!(pod[0].engagement.is_empty());
        let dm = parse_feed("dailymotion", r#"{"list":[{"id":"x9abc","title":"V","created_time":1797897600,"views_total":50}]}"#, DAY).unwrap();
        assert_eq!(dm[0].url, "https://www.dailymotion.com/video/x9abc");
    }

    #[test]
    fn news_feed_reads_items_and_wrong_shapes_fail_loud() {
        let rss = r#"<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>
          <item><title>Reactor &amp; grid - Paper</title><link>https://news.google.com/rss/articles/CB?oc=5&amp;h=1</link><pubDate>Mon, 21 Dec 2026 08:00:00 GMT</pubDate></item>
          <item><title>Off site</title><link>https://example.com/a</link><pubDate>Mon, 21 Dec 2026 08:00:00 GMT</pubDate></item></channel></rss>"#;
        let news = parse_feed("googlenews", rss, DAY).unwrap();
        assert_eq!(news.len(), 1);
        assert_eq!((news[0].title.as_str(), news[0].date.as_str()), ("Reactor & grid - Paper", "2026-12-21"));
        assert_eq!(news[0].url, "https://news.google.com/rss/articles/CB?oc=5&h=1");
        for source in SOURCES {
            assert!(parse_feed(source, "<html>blocked</html>", DAY).is_err(), "{source}");
            assert!(parse_feed(source, r#"{"error":"nope"}"#, DAY).is_err(), "{source}");
        }
    }

    #[test]
    fn admit_windows_withholds_and_caps() {
        let make = |title: &str, day: i64| FeedItem { title: title.into(), text: String::new(),
            url: "https://example.com/".into(), date: iso(day), live: false, engagement: BTreeMap::new() };
        let mut all = vec![make("first day", DAY - 29), make("too old", DAY - 30), make("tomorrow", DAY + 1),
                           make("password = Sup3rS3cretValue99", DAY)];
        let (kept, withheld) = admit(all.clone(), DAY);
        assert_eq!((kept.len(), kept[0].title.as_str(), withheld), (1, "first day", 1));
        all = (0..90).map(|_| make("a", DAY)).collect();
        assert_eq!(admit(all, DAY).0.len(), MAX_ITEMS);
    }

    #[test]
    fn long_and_hostile_text_is_plain_and_capped() {
        assert_eq!(clean("&lt;script&gt;x&lt;/script&gt; ok 1 < 2", 80), "x ok 1 < 2");
        assert_eq!(clean(&"é".repeat(900), 600).chars().count(), 600);
    }
}
