//! LIVE-NOW-1: the native reader behind the "Right now" view.
//!
//! The renderer names one kind of lookup and, for some kinds, one short
//! word: a league, a ticker, a place. It never supplies a URL, a host or
//! a header. Every request is built here, goes through tool_runner's
//! public-HTTPS planning (no redirects, pinned public address, size and
//! time caps) and carries no key, account or identity.
//!
//! Answers are untrusted text. They go back as data only; ui/now-feeds.mjs
//! reads named fields and screens every line before it renders or speaks.
//! Copies are held in memory for a short time and never written to disk,
//! because a place or a ticker says something about the owner.

use std::{
    collections::HashMap,
    sync::Mutex,
    time::{Duration, SystemTime, UNIX_EPOCH},
};

use crate::{research_feed, tool_runner, world_feeds::FeedOutput};

const MAX_BYTES: usize = 6 * 1024 * 1024;
const MAX_KEPT: usize = 72;
const USER_AGENT: &str = "Athena-Aegis/0.1";

/// Google News sections (US edition), found by following its own topic links.
const SECTIONS: [(&str, &str); 8] = [
    ("us", "CAAqJggKIiBDQkFTRWdvSkwyMHZNRGxqTjNjd0VnVmxiaTFWVXlnQVAB"),
    ("world", "CAAqKggKIiRDQkFTRlFvSUwyMHZNRGx1YlY4U0JXVnVMVlZUR2dKVlV5Z0FQAQ"),
    ("business", "CAAqKggKIiRDQkFTRlFvSUwyMHZNRGx6TVdZU0JXVnVMVlZUR2dKVlV5Z0FQAQ"),
    ("technology", "CAAqKggKIiRDQkFTRlFvSUwyMHZNRGRqTVhZU0JXVnVMVlZUR2dKVlV5Z0FQAQ"),
    ("sports", "CAAqKggKIiRDQkFTRlFvSUwyMHZNRFp1ZEdvU0JXVnVMVlZUR2dKVlV5Z0FQAQ"),
    ("science", "CAAqKggKIiRDQkFTRlFvSUwyMHZNRFp0Y1RjU0JXVnVMVlZUR2dKVlV5Z0FQAQ"),
    ("health", "CAAqJQgKIh9DQkFTRVFvSUwyMHZNR3QwTlRFU0JXVnVMVlZUS0FBUAE"),
    ("entertainment", "CAAqKggKIiRDQkFTRlFvSUwyMHZNREpxYW5RU0JXVnVMVlZUR2dKVlV5Z0FQAQ"),
];
/// Subjects Google News has no section for, as a fixed search.
const SUBJECTS: [(&str, &str); 2] = [
    ("politics", "(Congress OR Senate OR \"White House\" OR election OR \"Supreme Court\") when:1d"),
    ("war", "(war OR ceasefire OR airstrike OR \"drone strike\" OR troops) -\"trade war\" -\"price war\" -\"culture war\" -\"Star Wars\" when:1d"),
];
/// League id and ESPN path.
const LEAGUES: [(&str, &str); 11] = [
    ("nfl", "football/nfl"),
    ("nba", "basketball/nba"),
    ("mlb", "baseball/mlb"),
    ("nhl", "hockey/nhl"),
    ("wnba", "basketball/wnba"),
    ("ncaaf", "football/college-football"),
    ("ncaam", "basketball/mens-college-basketball"),
    ("epl", "soccer/eng.1"),
    ("laliga", "soccer/esp.1"),
    ("mls", "soccer/usa.1"),
    ("ucl", "soccer/uefa.champions"),
];

/// SPORTS-ODDS-1: league id, Polymarket's tag for its games, and the words that
/// find its season-long market. No words where that search answers with far too much.
const MARKETS: [(&str, &str, &str); 11] = [
    ("nfl", "450", "Pro Football Champion"),
    ("nba", "745", "NBA Champion"),
    ("mlb", "100381", "World Series Champion"),
    ("nhl", "899", "NHL Champion"),
    ("wnba", "100254", ""),
    ("ncaaf", "100351", "NCAA Football National Champion"),
    ("ncaam", "101178", "Men's College Basketball National Champion"),
    ("epl", "306", "EPL Champion"),
    ("laliga", "780", "LALIGA Champion"),
    ("mls", "100100", ""),
    ("ucl", "1234", "UEFA Champions League Champion"),
];
/// How much of a chart, and how long one of its bars is.
const CANDLES: [(&str, &str); 6] = [("5d", "5m"), ("1mo", "30m"), ("3mo", "1h"), ("2y", "1d"), ("10y", "1wk"), ("max", "1mo")];
/// Lists Yahoo Finance keeps, and how many rows to ask for.
const MOVERS: [(&str, &str, &str); 4] = [("gainers", "day_gainers", "20"), ("losers", "day_losers", "20"), ("active", "most_actives", "20"), ("coins", "all_cryptocurrencies_us", "80")];

#[derive(Debug, PartialEq)]
pub struct Plan {
    pub url: String,
    pub fresh_secs: u64,
}

fn build(base: &str, params: &[(&str, &str)], fresh_secs: u64) -> Result<Plan, String> {
    let url = if params.is_empty() { reqwest::Url::parse(base) } else { reqwest::Url::parse_with_params(base, params) }
        .map_err(|_| "Athena could not build that lookup.".to_string())?;
    Ok(Plan { url: url.to_string(), fresh_secs })
}

fn symbol(raw: &str, extra: &str, max: usize) -> Result<String, String> {
    let ok = !raw.is_empty() && raw.len() <= max
        && raw.chars().all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || extra.contains(c))
        && raw.chars().any(|c| c.is_ascii_alphabetic());
    ok.then(|| raw.to_owned()).ok_or_else(|| "That is not a symbol Athena can look up.".into())
}

/// Yesterday's date where US leagues keep their calendar, as `YYYYMMDD`.
/// ESPN takes single days only; it refused every range (checked 2026-12-22).
fn yesterday(now: i64) -> String { research_feed::iso((now - 5 * 3600).div_euclid(86_400) - 1).replace('-', "") }

fn league(id: &str) -> Result<String, String> {
    LEAGUES.iter().find(|(name, _)| *name == id)
        .map(|(_, path)| format!("https://site.api.espn.com/apis/site/v2/sports/{path}"))
        .ok_or_else(|| "Aegis refused this lookup: that league is not on the list.".into())
}

pub fn plan(kind: &str, query: &str, latitude: Option<f64>, longitude: Option<f64>, now: i64) -> Result<Plan, String> {
    const EDITION: [(&str, &str); 3] = [("hl", "en-US"), ("gl", "US"), ("ceid", "US:en")];
    let news = |words: &str| build("https://news.google.com/rss/search",
        &[("q", words), EDITION[0], EDITION[1], EDITION[2]], 300);
    match kind {
        "news" if query == "top" => build("https://news.google.com/rss", &EDITION, 300),
        "news" => {
            if let Some((_, id)) = SECTIONS.iter().find(|(name, _)| *name == query) {
                return build(&format!("https://news.google.com/rss/topics/{id}"), &EDITION, 300);
            }
            let (_, words) = SUBJECTS.iter().find(|(name, _)| *name == query)
                .ok_or("Aegis refused this lookup: that subject is not on the list.")?;
            news(words)
        }
        "search" => {
            // A qualifier typed in the topic ("site:x") is only search text.
            let words = research_feed::check_topic(query)?.replace([':', '"'], " ");
            news(&format!("{} when:7d", words.trim()))
        }
        // The league's current slate: today, or this week for weekly ones.
        "scores" => build(&format!("{}/scoreboard", league(query)?), &[], 30),
        "yesterday" => build(&format!("{}/scoreboard", league(query)?), &[("dates", &yesterday(now))], 300),
        // One match day, "epl:20261226": soccer's slate holds a single day.
        "day" => {
            let (id, day) = query.split_once(':').unwrap_or((query, ""));
            if day.len() != 8 || !day.starts_with("20") || !day.bytes().all(|b| b.is_ascii_digit()) { return Err("That is not a day Athena can look up.".into()); }
            build(&format!("{}/scoreboard", league(id)?), &[("dates", day)], 900)
        }
        "teams" => build(&format!("{}/teams", league(query)?), &[("limit", "60")], 86_400),
        // "nba:13" or, for the games ahead that soccer lists apart, "epl:359:next".
        "schedule" => {
            let mut parts = query.split(':');
            let base = league(parts.next().unwrap_or(""))?;
            let id = parts.next().filter(|id| (1..=7).contains(&id.len()) && id.bytes().all(|b| b.is_ascii_digit()))
                .ok_or("That is not a team Athena can look up.")?;
            let ahead: &[(&str, &str)] = match (parts.next(), parts.next()) {
                (None, _) => &[],
                (Some("next"), None) => &[("fixture", "true")],
                _ => return Err("That is not a team Athena can look up.".into()),
            };
            build(&format!("{base}/teams/{id}/schedule"), ahead, 300)
        }
        // One game, "nfl:401873140": its lines, form, injuries and course.
        "game" => {
            let (id, event) = query.split_once(':').unwrap_or((query, ""));
            if !(1..=12).contains(&event.len()) || !event.bytes().all(|b| b.is_ascii_digit()) { return Err("That is not a game Athena can look up.".into()); }
            build(&format!("{}/summary", league(id)?), &[("event", event)], 30)
        }
        "table" => build(&format!("{}/standings", league(query)?.replacen("/apis/site/v2/", "/apis/v2/", 1)), &[], 1800),
        "sportsnews" => build(&format!("{}/news", league(query)?), &[("limit", "30")], 300),
        // Prices only: nothing here can place a bet, and no account is used.
        "betmarkets" | "title" => {
            let (_, tag, words) = MARKETS.iter().find(|(name, _, _)| *name == query)
                .ok_or("Aegis refused this lookup: that league is not on the list.")?;
            if kind == "betmarkets" {
                return build("https://gamma-api.polymarket.com/markets", &[("limit", "100"), ("closed", "false"), ("tag_id", tag),
                    ("sports_market_types", "moneyline"), ("order", "gameStartTime"), ("ascending", "true")], 60);
            }
            if words.is_empty() { return Err("There is no title market to read for this league.".into()); }
            build("https://gamma-api.polymarket.com/public-search", &[("q", words), ("limit_per_type", "6"),
                ("events_status", "active"), ("search_tags", "false"), ("search_profiles", "false")], 600)
        }
        // One outcome's price over time, "<its number>:1w".
        "pricehistory" => {
            let (token, span) = query.split_once(':').unwrap_or((query, ""));
            if !(10..=90).contains(&token.len()) || !token.bytes().all(|b| b.is_ascii_digit()) { return Err("That is not a market Athena can look up.".into()); }
            let seconds = match span { "1d" => "600", "1w" => "3600", "1m" => "14400", "max" => "43200", _ => return Err("That is not a time span Athena can look up.".into()) };
            build("https://data-api.polymarket.com/v2/prices-history", &[("token_id", token), ("interval", span), ("bucket_seconds", seconds)], 300)
        }
        "crypto" => build("https://api.coingecko.com/api/v3/coins/markets", &[
            ("vs_currency", "usd"), ("order", "market_cap_desc"), ("per_page", "100"), ("page", "1"),
            ("sparkline", "true"), ("price_change_percentage", "24h")], 60),
        "coin" => build(&format!("https://api.coinbase.com/v2/prices/{}-USD/spot", symbol(query, "", 10)?), &[], 30),
        // Every currency against the US dollar, for when Yahoo has no pair.
        "rates" if query.is_empty() => build("https://api.coinbase.com/v2/exchange-rates", &[("currency", "USD")], 300),
        "quote" => {
            let mut url = reqwest::Url::parse("https://query1.finance.yahoo.com/v8/finance/chart/").map_err(|e| e.to_string())?;
            url.path_segments_mut().map_err(|_| "Athena could not build that lookup.")?.pop_if_empty().push(&symbol(query, "^.-=", 12)?);
            build(url.as_str(), &[("range", "1d"), ("interval", "5m")], 60)
        }
        // MARKETS-1: one symbol's candles, "NVDA:2y". The range names the size of a bar.
        "candles" => {
            let (name, range) = query.split_once(':').unwrap_or((query, ""));
            let (_, step) = CANDLES.iter().find(|(id, _)| *id == range).ok_or("That is not a range Athena can look up.")?;
            let mut url = reqwest::Url::parse("https://query1.finance.yahoo.com/v8/finance/chart/").map_err(|e| e.to_string())?;
            url.path_segments_mut().map_err(|_| "Athena could not build that lookup.")?.pop_if_empty().push(&symbol(name, "^.-=", 20)?);
            build(url.as_str(), &[("range", range), ("interval", step)], if range == "5d" { 45 } else { 120 })
        }
        // Up to twenty prices in one answer, "AAPL,BTC-USD".
        "sparks" => {
            let names: Vec<String> = query.split(',').map(|name| symbol(name, "^.-=", 20)).collect::<Result<_, _>>()?;
            if names.len() > 20 { return Err("That is more than Athena can look up at once.".into()); }
            build("https://query1.finance.yahoo.com/v7/finance/spark", &[("symbols", &names.join(",")), ("range", "1d"), ("interval", "15m")], 45)
        }
        "movers" => {
            let (_, id, count) = MOVERS.iter().find(|(name, _, _)| *name == query).ok_or("Aegis refused this lookup: that list is not on the list.")?;
            build("https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved", &[("scrIds", id), ("count", count)], 60)
        }
        "company" => build("https://query1.finance.yahoo.com/v1/finance/search", &[
            ("q", &research_feed::check_topic(query)?), ("quotesCount", "6"), ("newsCount", "0")], 3600),
        "place" => build("https://geocoding-api.open-meteo.com/v1/search", &[
            ("name", &research_feed::check_topic(query)?), ("count", "10"), ("language", "en"), ("format", "json")], 3600),
        "weather" | "air" => {
            let (Some(lat), Some(lon)) = (latitude, longitude) else { return Err("Athena needs a place for the weather.".into()) };
            if !lat.is_finite() || !lon.is_finite() || !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
                return Err("That is not a place on Earth.".into());
            }
            // About a kilometre: enough for a forecast, no street address.
            if kind == "air" {
                // AIR-POLLEN-1: pollen comes for Europe only, in its season.
                return build("https://air-quality-api.open-meteo.com/v1/air-quality", &[
                    ("latitude", &format!("{lat:.2}")), ("longitude", &format!("{lon:.2}")),
                    ("current", "us_aqi,us_aqi_pm2_5,us_aqi_pm10,us_aqi_ozone,us_aqi_nitrogen_dioxide,us_aqi_carbon_monoxide,us_aqi_sulphur_dioxide,pm2_5,ozone"),
                    ("hourly", "us_aqi,alder_pollen,birch_pollen,olive_pollen,grass_pollen,mugwort_pollen,ragweed_pollen"),
                    ("timezone", "auto"), ("timeformat", "unixtime"), ("forecast_days", "5")], 1800);
            }
            build("https://api.open-meteo.com/v1/forecast", &[
                ("latitude", &format!("{lat:.2}")), ("longitude", &format!("{lon:.2}")),
                ("current", "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day"),
                ("hourly", "temperature_2m,precipitation_probability,weather_code,wind_speed_10m,relative_humidity_2m"),
                ("daily", "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_speed_10m_max,wind_gusts_10m_max,precipitation_sum,snowfall_sum"),
                ("timezone", "auto"), ("timeformat", "unixtime"), ("forecast_days", "7")], 600)
        }
        _ => Err("Aegis refused this lookup: it is not one of the approved kinds.".into()),
    }
}

type Kept = HashMap<String, (String, SystemTime)>;
static KEPT: Mutex<Option<Kept>> = Mutex::new(None);

fn remember(kept: &mut Kept, url: &str, text: &str, at: SystemTime) {
    if kept.len() >= MAX_KEPT && !kept.contains_key(url) {
        if let Some(oldest) = kept.iter().min_by_key(|(_, (_, at))| *at).map(|(url, _)| url.clone()) { kept.remove(&oldest); }
    }
    kept.insert(url.to_owned(), (text.to_owned(), at));
}

fn unix(at: SystemTime) -> u64 { at.duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0) }

fn output(text: String, at: SystemTime, stale: bool, note: String) -> FeedOutput {
    FeedOutput { text, fetched_at: unix(at), stale, note }
}

/// What the owner reads. The page runner's own words are written for the model.
fn plain(host: &str, error: &str) -> String {
    if error == crate::went_online::OFFLINE { error.to_owned() }
    else if error.contains("HTTP 429") { format!("{} is busy right now. Try again in a minute.", known(host)) }
    else if error.contains("HTTP ") { format!("{} refused this lookup.", known(host)) }
    else { format!("{} did not answer. Check the internet connection.", known(host)) }
}
/// A source by the name people know, not by its address.
fn known(host: &str) -> &str {
    [("yahoo.com", "Yahoo Finance"), ("google.com", "Google News"), ("espn.com", "ESPN"), ("coingecko.com", "CoinGecko"),
     ("coinbase.com", "Coinbase"), ("polymarket.com", "Polymarket"), ("open-meteo.com", "Open-Meteo")].iter().find(|(end, _)| host.ends_with(end)).map_or(host, |(_, name)| name)
}

pub async fn read(kind: &str, query: &str, latitude: Option<f64>, longitude: Option<f64>) -> Result<FeedOutput, String> {
    let plan = plan(kind, query, latitude, longitude, unix(SystemTime::now()) as i64 / 1000)?;
    let kept = KEPT.lock().ok().and_then(|k| k.as_ref()?.get(&plan.url).cloned());
    if let Some((text, at)) = &kept {
        if at.elapsed().is_ok_and(|age| age < Duration::from_secs(plan.fresh_secs)) {
            return Ok(output(text.clone(), *at, false, String::new()));
        }
    }
    let target = plan.url.clone();
    let answer = async {
        let (url, host, addrs) = tauri::async_runtime::spawn_blocking(move || tool_runner::plan_fetch(&target))
            .await.map_err(|_| "The lookup was interrupted.".to_string())??;
        let mut got = tool_runner::fetch_text(&url, &host, &addrs, USER_AGENT, MAX_BYTES).await;
        // Yahoo turns some requests away and answers the next one.
        if got.as_ref().is_err_and(|e| e.contains("HTTP 429")) {
            tokio::time::sleep(Duration::from_millis(600)).await;
            got = tool_runner::fetch_text(&url, &host, &addrs, USER_AGENT, MAX_BYTES).await;
        }
        got.map_err(|e| plain(&host, &e))
    }.await;
    match (answer, kept) {
        (Ok((text, _)), _) => {
            let now = SystemTime::now();
            if let Ok(mut kept) = KEPT.lock() { remember(kept.get_or_insert_with(HashMap::new), &plan.url, &text, now); }
            Ok(output(text, now, false, String::new()))
        }
        // An older copy is shown with its own time, never as current.
        (Err(note), Some((text, at))) => Ok(output(text, at, true, note)),
        (Err(note), None) => Err(note),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const NOW: i64 = 20_809 * 86_400 + 18 * 3600; // 2026-12-22 18:00 UTC

    fn url(kind: &str, query: &str) -> reqwest::Url {
        reqwest::Url::parse(&plan(kind, query, Some(39.7392), Some(-104.9903), NOW).unwrap().url).unwrap()
    }

    #[test]
    fn every_lookup_goes_to_its_one_fixed_host() {
        for (kind, query, host) in [
            ("news", "top", "news.google.com"), ("news", "politics", "news.google.com"), ("news", "war", "news.google.com"),
            ("news", "business", "news.google.com"), ("search", "a&ceid=evil#x", "news.google.com"),
            ("scores", "nfl", "site.api.espn.com"), ("yesterday", "nba", "site.api.espn.com"), ("day", "epl:20261226", "site.api.espn.com"),
            ("teams", "nhl", "site.api.espn.com"), ("schedule", "nba:13", "site.api.espn.com"), ("schedule", "epl:359:next", "site.api.espn.com"), ("game", "nfl:401873140", "site.api.espn.com"), ("table", "epl", "site.api.espn.com"), ("sportsnews", "nba", "site.api.espn.com"),
            ("betmarkets", "nfl", "gamma-api.polymarket.com"), ("title", "ncaam", "gamma-api.polymarket.com"), ("pricehistory", "89150163839284868635:1w", "data-api.polymarket.com"),
            ("crypto", "", "api.coingecko.com"), ("coin", "BTC", "api.coinbase.com"), ("rates", "", "api.coinbase.com"), ("quote", "USDMXN=X", "query1.finance.yahoo.com"),
            ("quote", "^GSPC", "query1.finance.yahoo.com"), ("company", "Apple", "query1.finance.yahoo.com"),
            ("candles", "BTC-USD:5d", "query1.finance.yahoo.com"), ("candles", "^GSPC:max", "query1.finance.yahoo.com"), ("sparks", "AAPL,^IXIC,NIGHT39064-USD", "query1.finance.yahoo.com"), ("movers", "gainers", "query1.finance.yahoo.com"),
            ("place", "Denver", "geocoding-api.open-meteo.com"), ("weather", "", "api.open-meteo.com"), ("air", "", "air-quality-api.open-meteo.com"),
        ] {
            let url = url(kind, query);
            assert_eq!((url.scheme(), url.host_str().unwrap()), ("https", host), "{kind}");
            assert!(url.fragment().is_none() && url.username().is_empty(), "{kind}");
            // Polymarket calls the public number of a market its token_id: that number alone may go under that name.
            let market = |k: &str, v: &str| kind == "pricehistory" && k == "token_id" && query.split(':').next() == Some(v);
            assert!(!url.query_pairs().any(|(k, v)| !market(&k, &v) && (k.to_lowercase().contains("key") || k.to_lowercase().contains("token"))), "{kind}");
            assert!(!url.query_pairs().any(|(k, v)| k == "ceid" && v == "evil"), "{kind}");
        }
        for (kind, query) in [("", ""), ("https://example.com", ""), ("news", "https://example.com"), ("news", "TOP"),
            ("scores", "../nfl"), ("yesterday", ""), ("day", "epl"), ("day", "epl:2026122"), ("day", "epl:20261226&x"), ("day", "x:20261226"), ("game", "nfl"), ("game", "nfl:1/../2"), ("game", "x:1"), ("table", "cricket"), ("sportsnews", ""), ("betmarkets", "450"), ("title", "mls"), ("title", "Super Bowl"),
            ("pricehistory", "89150163839284868635"), ("pricehistory", "89150163839284868635:9y"), ("pricehistory", "12&x=1:1w"), ("schedule", "nba"), ("schedule", "nba:"), ("schedule", "nba:1/../2"),
            ("schedule", "nba:1:x"), ("schedule", "nba:1:next:x"), ("schedule", "nba:12345678"), ("coin", "btc"), ("rates", "EUR"), ("coin", "BTC/../x"), ("quote", ""), ("quote", "^"), ("quote", "AAPL/.."), ("quote", "AAPL?x=1"),
            ("candles", "AAPL"), ("candles", "AAPL:1d"), ("candles", ":2y"), ("candles", "AAPL/../x:2y"), ("candles", "AAPL:2y&x=1"), ("sparks", ""), ("sparks", "AAPL,"), ("sparks", "AAPL,x y"), ("sparks", "A,A,A,A,A,A,A,A,A,A,A,A,A,A,A,A,A,A,A,A,A"), ("movers", "day_gainers"), ("movers", ""),
            ("search", ""), ("search", "password = Sup3rS3cretValue99"), ("place", "a\u{200b}b")] {
            assert!(plan(kind, query, None, None, NOW).is_err(), "{kind} {query}");
        }
    }

    #[test]
    fn windows_symbols_and_places_are_exact() {
        assert_eq!(url("yesterday", "nba").query(), Some("dates=20261221"));
        // 03:00 UTC is still the evening before in the leagues' own calendar.
        assert_eq!((yesterday(NOW), yesterday(NOW - 15 * 3600)), ("20261221".into(), "20261220".into()));
        assert_eq!(url("schedule", "nba:13").path(), "/apis/site/v2/sports/basketball/nba/teams/13/schedule");
        assert_eq!(url("game", "nfl:401873140").as_str(), "https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=401873140");
        assert_eq!(url("table", "epl").as_str(), "https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings");
        assert!(LEAGUES.iter().all(|(id, _)| MARKETS.iter().any(|(name, _, _)| name == id)));
        assert_eq!((url("candles", "BTC-USD:2y").path(), url("candles", "BTC-USD:2y").query()), ("/v8/finance/chart/BTC-USD", Some("range=2y&interval=1d")));
        assert_eq!(url("quote", "BRK-B").path(), "/v8/finance/chart/BRK-B");
        assert!(url("search", "site:evil.example war").query_pairs().any(|(k, v)| k == "q" && v == "site evil.example war when:7d"));
        let weather = url("weather", "");
        assert!(weather.query_pairs().any(|(k, v)| k == "latitude" && v == "39.74"));
        for (lat, lon) in [(None, None), (Some(1.0), None), (Some(f64::NAN), Some(0.0)), (Some(91.0), Some(0.0))] {
            assert!(plan("weather", "", lat, lon, NOW).is_err() && plan("air", "", lat, lon, NOW).is_err());
        }
    }

    #[test]
    fn a_failure_is_told_plainly() {
        assert_eq!(plain("a.example", "The site answered HTTP 429 and is refusing"), "a.example is busy right now. Try again in a minute.");
        assert_eq!(plain("query1.finance.yahoo.com", "The site answered HTTP 429"), "Yahoo Finance is busy right now. Try again in a minute.");
        assert_eq!(plain("a.example", "The site answered HTTP 503."), "a.example refused this lookup.");
        assert!(plain("a.example", "The fetch failed or timed out.").contains("did not answer"));
    }

    #[test]
    fn kept_copies_are_bounded_and_the_oldest_goes_first() {
        let mut kept = Kept::new();
        for n in 0..(MAX_KEPT as u64 + 5) { remember(&mut kept, &n.to_string(), "x", UNIX_EPOCH + Duration::from_secs(n)); }
        assert_eq!(kept.len(), MAX_KEPT);
        assert!(!kept.contains_key("0") && kept.contains_key("52"));
    }
}
