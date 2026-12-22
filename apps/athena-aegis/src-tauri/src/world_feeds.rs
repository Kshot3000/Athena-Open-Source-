//! ATHENA-WORLD-1: the World view's live feeds.
//!
//! The renderer has no network access (CSP `connect-src 'self'`), and it
//! cannot name an address here either: it asks for a feed by id, and only
//! the fixed table below maps an id to a URL. Every request goes through
//! the same public-address checks as web_fetch, follows no redirect, sends
//! no key and no identifier, and is capped in size and in how often it may
//! be repeated. The last good copy of each fixed feed is kept on this
//! device, so the globe still opens offline and says how old its data is.
//!
//! Feed text is untrusted. It is returned as data only; ui/world-feeds.mjs
//! parses it, strips it and screens every line before it renders or speaks.

use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use serde::Serialize;

use crate::tool_runner::{fetch_status_error, plan_fetch};

pub struct Feed {
    pub id: &'static str,
    pub url: &'static str,
    pub max_bytes: usize,
    /// The provider is asked again only after this long.
    pub fresh_secs: u64,
}

const fn feed(id: &'static str, url: &'static str, max_bytes: usize, fresh_secs: u64) -> Feed {
    Feed { id, url, max_bytes, fresh_secs }
}

const MB: usize = 1024 * 1024;

pub const FEEDS: [Feed; 11] = [
    feed("quakes", "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson", 4 * MB, 300),
    feed("events", "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=300", 8 * MB, 1800),
    feed("disasters", "https://www.gdacs.org/gdacsapi/api/events/geteventlist/EVENTS4APP", 8 * MB, 900),
    // CelesTrak asks for GP data no more than about every two hours.
    // CSV, because catalog numbers above 99999 do not fit the old TLE form.
    feed("stations", "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=csv", MB, 6 * 3600),
    feed("starlink", "https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=csv", 8 * MB, 6 * 3600),
    feed("aurora", "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json", 4 * MB, 600),
    feed("exploited", "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", 8 * MB, 6 * 3600),
    feed("military", "https://api.adsb.lol/v2/mil", 8 * MB, 30),
    feed("news-un", "https://news.un.org/feed/subscribe/en/news/all/rss.xml", 2 * MB, 900),
    feed("news-bbc", "https://feeds.bbci.co.uk/news/world/rss.xml", 2 * MB, 900),
    feed("news-aljazeera", "https://www.aljazeera.com/xml/rss/all.xml", 2 * MB, 900),
];

/// Aircraft near the point the owner is looking at. The point is rounded to
/// a whole degree before it leaves the device and is never written to disk.
pub const AIRCRAFT: &str = "aircraft";
const AIRCRAFT_MAX: usize = 8 * MB;
/// No feed is asked twice within this long, even after a failure.
const RETRY_AFTER: Duration = Duration::from_secs(10);

#[derive(Debug, Serialize)]
pub struct FeedOutput {
    pub text: String,
    /// Unix milliseconds when this copy left the provider.
    pub fetched_at: u64,
    /// True when the provider could not be read and this is an older copy.
    pub stale: bool,
    pub note: String,
}

#[derive(Debug, PartialEq)]
pub struct FeedPlan {
    pub url: String,
    pub max_bytes: usize,
    pub fresh_secs: u64,
    /// File name of the kept copy; None is never written to disk.
    pub cache: Option<String>,
}

pub fn plan(id: &str, latitude: Option<f64>, longitude: Option<f64>) -> Result<FeedPlan, String> {
    if id == AIRCRAFT {
        let (Some(lat), Some(lon)) = (latitude, longitude) else {
            return Err("Athena needs a place on the globe to look for aircraft.".into());
        };
        if !lat.is_finite() || !lon.is_finite() || !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
            return Err("That is not a place on the globe.".into());
        }
        return Ok(FeedPlan {
            url: format!("https://api.adsb.lol/v2/lat/{}/lon/{}/dist/250", lat.round() as i32, lon.round() as i32),
            max_bytes: AIRCRAFT_MAX,
            fresh_secs: 0,
            cache: None,
        });
    }
    let feed = FEEDS.iter().find(|f| f.id == id).ok_or("Aegis refused this feed: it is not one of the World view's sources.")?;
    Ok(FeedPlan {
        url: feed.url.into(),
        max_bytes: feed.max_bytes,
        fresh_secs: feed.fresh_secs,
        cache: Some(format!("{}.feed", feed.id)),
    })
}

fn unix_ms(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn read_kept(path: &Path) -> Option<(String, SystemTime)> {
    let written = std::fs::metadata(path).ok()?.modified().ok()?;
    Some((std::fs::read_to_string(path).ok()?, written))
}

/// Replace the kept copy whole: a crash mid-write leaves the older one.
fn keep(path: &Path, text: &str) -> std::io::Result<()> {
    if let Some(dir) = path.parent() { std::fs::create_dir_all(dir)?; }
    let part = path.with_extension("part");
    std::fs::write(&part, text)?;
    std::fs::rename(&part, path)
}

fn is_fresh(written: SystemTime, now: SystemTime, fresh_secs: u64) -> bool {
    // A clock moved backwards makes the age unknown: ask the provider again.
    now.duration_since(written).is_ok_and(|age| age.as_secs() < fresh_secs)
}

fn may_ask(id: &str) -> bool {
    static LAST: Mutex<Option<HashMap<String, Instant>>> = Mutex::new(None);
    let Ok(mut last) = LAST.lock() else { return false };
    let last = last.get_or_insert_with(HashMap::new);
    if last.get(id).is_some_and(|at| at.elapsed() < RETRY_AFTER) { return false; }
    last.insert(id.to_owned(), Instant::now());
    true
}

async fn download(plan: &FeedPlan) -> Result<String, String> {
    let target = plan.url.clone();
    let (url, host, addr) = tauri::async_runtime::spawn_blocking(move || plan_fetch(&target))
        .await.map_err(|_| "The feed was interrupted.".to_string())??;
    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .resolve(&host, addr)
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(45))
        .user_agent("Athena-Aegis/0.1")
        .build()
        .map_err(|_| "Athena could not start the feed.".to_string())?;
    let mut response = client.get(url).send().await
        .map_err(|_| format!("{host} did not answer."))?;
    let status = response.status().as_u16();
    if fetch_status_error(status).is_some() {
        return Err(format!("{host} answered HTTP {status}."));
    }
    let too_big = || format!("{host} sent more data than this feed allows.");
    if response.content_length().is_some_and(|n| n > plan.max_bytes as u64) { return Err(too_big()); }
    let mut body: Vec<u8> = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| format!("{host} stopped mid-answer."))? {
        if body.len() + chunk.len() > plan.max_bytes { return Err(too_big()); }
        body.extend_from_slice(&chunk);
    }
    let text = String::from_utf8(body).map_err(|_| format!("{host} did not send text."))?;
    if text.trim().is_empty() { return Err(format!("{host} sent an empty answer.")); }
    Ok(text)
}

pub async fn read(id: &str, latitude: Option<f64>, longitude: Option<f64>, cache_dir: PathBuf) -> Result<FeedOutput, String> {
    let plan = plan(id, latitude, longitude)?;
    let path = plan.cache.as_ref().map(|name| cache_dir.join(name));
    let kept = path.as_deref().and_then(read_kept);
    if let Some((text, written)) = &kept {
        if is_fresh(*written, SystemTime::now(), plan.fresh_secs) {
            return Ok(FeedOutput { text: text.clone(), fetched_at: unix_ms(*written), stale: false, note: String::new() });
        }
    }
    let answer = if may_ask(id) { download(&plan).await } else { Err("This feed was asked a moment ago.".into()) };
    match (answer, kept) {
        (Ok(text), _) => {
            // The kept copy is a convenience: a full disk must not hide live data.
            if let Some(path) = &path { let _ = keep(path, &text); }
            Ok(FeedOutput { text, fetched_at: unix_ms(SystemTime::now()), stale: false, note: String::new() })
        }
        (Err(note), Some((text, written))) => Ok(FeedOutput { text, fetched_at: unix_ms(written), stale: true, note }),
        (Err(note), None) => Err(note),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_listed_feeds_have_an_address() {
        for id in ["", "quakes ", "QUAKES", "https://example.com/", "../quakes", "news"] {
            assert!(plan(id, None, None).is_err(), "{id}");
        }
        for feed in &FEEDS {
            let plan = plan(feed.id, Some(1.0), Some(2.0)).unwrap();
            assert_eq!(plan.url, feed.url);
            assert!(plan.url.starts_with("https://"));
            assert!(plan.fresh_secs >= 30 && plan.max_bytes <= 8 * MB);
            assert_eq!(plan.cache.as_deref(), Some(format!("{}.feed", feed.id).as_str()));
            // No feed may carry a key, token or login.
            let url = reqwest::Url::parse(feed.url).unwrap();
            assert!(url.username().is_empty() && url.password().is_none());
            assert!(!url.query_pairs().any(|(k, _)| k.to_lowercase().contains("key") || k.to_lowercase().contains("token")));
        }
    }

    #[test]
    fn celestrak_is_asked_no_more_than_every_two_hours() {
        for feed in FEEDS.iter().filter(|f| f.url.contains("celestrak.org")) {
            assert!(feed.fresh_secs >= 2 * 3600, "{}", feed.id);
        }
    }

    #[test]
    fn aircraft_position_is_rounded_and_never_kept() {
        let plan = plan(AIRCRAFT, Some(52.5163), Some(-13.3777)).unwrap();
        assert_eq!(plan.url, "https://api.adsb.lol/v2/lat/53/lon/-13/dist/250");
        assert_eq!(plan.cache, None);
        for (lat, lon) in [(None, None), (Some(1.0), None), (Some(f64::NAN), Some(0.0)), (Some(91.0), Some(0.0)), (Some(0.0), Some(181.0))] {
            assert!(super::plan(AIRCRAFT, lat, lon).is_err());
        }
    }

    #[test]
    fn a_kept_copy_is_replaced_whole_and_ages() {
        let dir = std::env::temp_dir().join(format!("athena-world-{}", uuid::Uuid::new_v4()));
        let path = dir.join("quakes.feed");
        assert!(read_kept(&path).is_none());
        keep(&path, "one").unwrap();
        keep(&path, "two").unwrap();
        let (text, written) = read_kept(&path).unwrap();
        assert_eq!(text, "two");
        assert_eq!(std::fs::read_dir(&dir).unwrap().count(), 1);
        assert!(is_fresh(written, written + Duration::from_secs(299), 300));
        assert!(!is_fresh(written, written + Duration::from_secs(300), 300));
        assert!(!is_fresh(written, written - Duration::from_secs(1), 300));
        std::fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_feed_is_not_hammered() {
        assert!(may_ask("test-feed"));
        assert!(!may_ask("test-feed"));
        assert!(may_ask("another-test-feed"));
    }
}
