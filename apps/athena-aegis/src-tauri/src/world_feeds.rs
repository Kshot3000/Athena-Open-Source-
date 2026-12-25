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

use crate::tool_runner::{fetch_status_error, plan_fetch, screen_fetch_url};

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

/// WORLD-LIVE-1: one airport in each of these cities reports the weather it
/// measures. ui/world-live.mjs names the cities.
const REPORTS: &str = concat!("https://aviationweather.gov/api/data/metar?format=json&ids=",
    "KJFK,KLAX,KORD,KDEN,KMIA,KDFW,KSEA,KATL,KPHX,CYYZ,CYVR,CYWG,MMMX,MUHA,PANC,PHNL,SKBO,SPJC,SBGR,SBGL,SAEZ,SCEL,BIKF,EGLL,EIDW,LFPG,EDDB,LEMD,LPPT,LIRF,LGAV,ESSA,ENGM,EPWA,UUEE,LTFM,",
    "HECA,GMMN,DNMM,DGAA,GOBD,HAAB,HKJK,FAOR,FACT,FMMI,OERK,OMDB,OIIE,OPKC,VIDP,VABB,VGHS,VCBI,VTBS,WSSS,WIII,RPLL,VHHH,ZBAA,ZSPD,RKSI,RJTT,UTTT,UAAA,ZMCK,YSSY,YMML,YPPH,NZAA,PGUM");

// WORLD-WATCH-1: fires, how safe a country is, and lists of street cameras.
// The camera pictures themselves come through `camera` below.
pub const FEEDS: [Feed; 20] = [
    feed("reports", REPORTS, MB, 600),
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
    feed("hotspots", "https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv", 8 * MB, 3600),
    feed("advice", "https://cadataapi.state.gov/api/TravelAdvisories", 4 * MB, 6 * 3600),
    feed("stability", "https://api.worldbank.org/v2/country/all/indicator/GOV_WGI_PV.SC?format=json&source=3&per_page=6000&mrnev=8", 4 * MB, 7 * 86_400),
    feed("cameras-london", "https://api.tfl.gov.uk/Place/Type/JamCam", 8 * MB, 86_400),
    feed("cameras-finland", "https://tie.digitraffic.fi/api/weathercam/v1/stations", 4 * MB, 86_400),
    feed("cameras-la", "https://cwwp2.dot.ca.gov/data/d7/cctv/cctvStatusD07.json", 8 * MB, 86_400),
    feed("cameras-bay", "https://cwwp2.dot.ca.gov/data/d4/cctv/cctvStatusD04.json", 8 * MB, 86_400),
    feed("cameras-hongkong", "https://static.data.gov.hk/td/traffic-snapshot-images/code/Traffic_Camera_Locations_En.xml", 4 * MB, 86_400),
    feed("news-un", "https://news.un.org/feed/subscribe/en/news/all/rss.xml", 2 * MB, 900),
    feed("news-bbc", "https://feeds.bbci.co.uk/news/world/rss.xml", 2 * MB, 900),
    feed("news-aljazeera", "https://www.aljazeera.com/xml/rss/all.xml", 2 * MB, 900),
];

/// Aircraft near the point the owner is looking at. The point is rounded to
/// a whole degree before it leaves the device and is never written to disk.
pub const AIRCRAFT: &str = "aircraft";
const AIRCRAFT_MAX: usize = 8 * MB;
/// No address is asked twice within this long, even after a failure.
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

/// Questions about one place the owner picked. Never written to disk.
const PLACE_MAX: usize = MB;
fn point(latitude: Option<f64>, longitude: Option<f64>) -> Result<(f64, f64), String> {
    let (Some(lat), Some(lon)) = (latitude, longitude) else {
        return Err("Athena needs a place on the globe for this.".into());
    };
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err("That is not a place on the globe.".into());
    }
    Ok((lat, lon))
}
/// A place name the owner typed. It becomes one encoded query value on a
/// fixed address, so it can never add a parameter or change the host.
fn place_name(name: Option<&str>) -> Result<&str, String> {
    let name = name.map(str::trim).filter(|n| !n.is_empty() && n.chars().count() <= 80).ok_or("Athena needs the name of a place.")?;
    if name.chars().any(|c| c.is_control() || c == '|') { return Err("That is not a place name.".into()); }
    screen_fetch_url(name)
}
fn with_query(base: &str, pairs: &[(&str, &str)]) -> Result<String, String> {
    reqwest::Url::parse_with_params(base, pairs).map(String::from).map_err(|_| "Athena could not ask about that place.".into())
}
const WIKIPEDIA: &str = "https://en.wikipedia.org/w/api.php";

fn place_url(id: &str, latitude: Option<f64>, longitude: Option<f64>, name: Option<&str>) -> Result<Option<String>, String> {
    Ok(Some(match id {
        "weather" => {
            let (lat, lon) = point(latitude, longitude)?;
            with_query("https://api.open-meteo.com/v1/forecast", &[("latitude", &format!("{lat:.1}")), ("longitude", &format!("{lon:.1}")),
                ("current", "temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code"), ("timezone", "auto"), ("forecast_days", "1")])?
        }
        "nearby" => {
            let (lat, lon) = point(latitude, longitude)?;
            let here = format!("{lat:.2}|{lon:.2}");
            with_query(WIKIPEDIA, &[("action", "query"), ("format", "json"), ("formatversion", "2"), ("generator", "geosearch"), ("ggscoord", &here), ("ggsradius", "10000"), ("ggslimit", "20"),
                ("prop", "coordinates|extracts|description"), ("codistancefrompoint", &here), ("colimit", "20"), ("exintro", "1"), ("explaintext", "1"), ("exsentences", "2"), ("exlimit", "20")])?
        }
        "about" => with_query(WIKIPEDIA, &[("action", "query"), ("format", "json"), ("formatversion", "2"), ("redirects", "1"), ("titles", place_name(name)?),
            ("prop", "extracts|description|coordinates|pageprops"), ("coprop", "type|dim|globe"), ("ppprop", "disambiguation"), ("exintro", "1"), ("explaintext", "1"), ("exsentences", "3")])?,
        "find" => with_query("https://geocoding-api.open-meteo.com/v1/search", &[("name", place_name(name)?), ("count", "1"), ("language", "en"), ("format", "json")])?,
        _ => return Ok(None),
    }))
}

pub fn plan(id: &str, latitude: Option<f64>, longitude: Option<f64>, name: Option<&str>) -> Result<FeedPlan, String> {
    if id == AIRCRAFT {
        let (lat, lon) = point(latitude, longitude)?;
        return Ok(FeedPlan {
            url: format!("https://api.adsb.lol/v2/lat/{}/lon/{}/dist/250", lat.round() as i32, lon.round() as i32),
            max_bytes: AIRCRAFT_MAX,
            fresh_secs: 0,
            cache: None,
        });
    }
    if let Some(url) = place_url(id, latitude, longitude, name)? {
        return Ok(FeedPlan { url, max_bytes: PLACE_MAX, fresh_secs: 0, cache: None });
    }
    let feed = FEEDS.iter().find(|f| f.id == id).ok_or("Aegis refused this feed: it is not one of the World view's sources.")?;
    Ok(FeedPlan {
        url: feed.url.into(),
        max_bytes: feed.max_bytes,
        fresh_secs: feed.fresh_secs,
        cache: Some(format!("{}.feed", feed.id)),
    })
}

pub(crate) fn unix_ms(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn read_kept(path: &Path) -> Option<(String, SystemTime)> {
    let written = std::fs::metadata(path).ok()?.modified().ok()?;
    Some((std::fs::read_to_string(path).ok()?, written))
}

/// Replace the kept copy whole: a crash mid-write leaves the older one.
pub(crate) fn keep(path: &Path, text: impl AsRef<[u8]>) -> std::io::Result<()> {
    if let Some(dir) = path.parent() { std::fs::create_dir_all(dir)?; }
    let part = path.with_extension("part");
    std::fs::write(&part, text)?;
    std::fs::rename(&part, path)
}

pub(crate) fn is_fresh(written: SystemTime, now: SystemTime, fresh_secs: u64) -> bool {
    // A clock moved backwards makes the age unknown: ask the provider again.
    now.duration_since(written).is_ok_and(|age| age.as_secs() < fresh_secs)
}

pub(crate) fn may_ask(url: &str) -> bool {
    static LAST: Mutex<Option<HashMap<String, Instant>>> = Mutex::new(None);
    let Ok(mut last) = LAST.lock() else { return false };
    let last = last.get_or_insert_with(HashMap::new);
    if last.get(url).is_some_and(|at| at.elapsed() < RETRY_AFTER) { return false; }
    last.retain(|_, at| at.elapsed() < RETRY_AFTER);
    last.insert(url.to_owned(), Instant::now());
    true
}

/// A client pinned to the public addresses this URL's host resolves to now.
pub(crate) async fn client_for(target: String) -> Result<(reqwest::Client, reqwest::Url, String), String> {
    let (url, host, addrs) = tauri::async_runtime::spawn_blocking(move || plan_fetch(&target))
        .await.map_err(|_| "The feed was interrupted.".to_string())??;
    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .resolve_to_addrs(&host, &addrs)
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(45))
        .user_agent("Athena-Aegis/0.1")
        .build()
        .map_err(|_| "Athena could not start the feed.".to_string())?;
    Ok((client, url, host))
}

pub(crate) async fn body(client: &reqwest::Client, url: reqwest::Url, host: &str, max_bytes: usize) -> Result<Vec<u8>, String> {
    bounded(client.get(url), host, max_bytes).await
}

async fn bounded(request: reqwest::RequestBuilder, host: &str, max_bytes: usize) -> Result<Vec<u8>, String> {
    let (client, request) = request.build_split();
    let request = request.map_err(|_| "Athena could not start the feed.".to_string())?;
    crate::went_online::leaving(request.url())?;
    let mut response = client.execute(request).await
        .map_err(|_| format!("{host} did not answer."))?;
    let status = response.status().as_u16();
    if fetch_status_error(status).is_some() {
        return Err(format!("{host} answered HTTP {status}."));
    }
    let too_big = || format!("{host} sent more data than this feed allows.");
    if response.content_length().is_some_and(|n| n > max_bytes as u64) { return Err(too_big()); }
    let mut body: Vec<u8> = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| format!("{host} stopped mid-answer."))? {
        if body.len() + chunk.len() > max_bytes { return Err(too_big()); }
        body.extend_from_slice(&chunk);
    }
    Ok(body)
}

async fn download(plan: &FeedPlan) -> Result<String, String> {
    let (client, url, host) = client_for(plan.url.clone()).await?;
    let bytes = crate::tool_runner::unpacked(body(&client, url, &host, plan.max_bytes).await?, plan.max_bytes)?;
    let text = String::from_utf8(bytes).map_err(|_| format!("{host} did not send text."))?;
    if text.trim().is_empty() { return Err(format!("{host} sent an empty answer.")); }
    Ok(text)
}

/// Sentinel-2 cloudless 2016 by EOX, CC BY 4.0. Later years are licensed for
/// non-commercial use only, so this address stays on the first one.
const TILE_ZOOM_MAX: u32 = 14;
fn tile_url(z: u32, x: u32, y: u32) -> Result<String, String> {
    if z > TILE_ZOOM_MAX || x >= 1 << z || y >= 1 << z { return Err("There is no satellite picture there.".into()); }
    Ok(format!("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"))
}

/// One picture tile as JPEG bytes.
pub async fn tile(z: u32, x: u32, y: u32) -> Result<Vec<u8>, String> {
    // One view needs dozens of tiles from one host, so the connection is
    // kept, and its address is checked again every five minutes.
    static CLIENT: Mutex<Option<(Instant, reqwest::Client)>> = Mutex::new(None);
    let target = tile_url(z, x, y)?;
    let kept = CLIENT.lock().ok().and_then(|c| c.as_ref().filter(|(at, _)| at.elapsed() < Duration::from_secs(300)).map(|(_, c)| c.clone()));
    let client = match kept {
        Some(client) => client,
        None => {
            let (client, _, _) = client_for(target.clone()).await?;
            if let Ok(mut slot) = CLIENT.lock() { *slot = Some((Instant::now(), client.clone())); }
            client
        }
    };
    let url = reqwest::Url::parse(&target).map_err(|_| "There is no satellite picture there.".to_string())?;
    let bytes = body(&client, url, "tiles.maps.eox.at", MB).await?;
    if !bytes.starts_with(&[0xff, 0xd8, 0xff]) { return Err("tiles.maps.eox.at did not send a picture.".into()); }
    Ok(bytes)
}

/// WORLD-WATCH-1: where one street camera's latest picture lies. The page
/// names a site and a key; both must be exactly of the site's own form.
fn camera_url(site: &str, key: &str) -> Result<(String, &'static str), String> {
    let digits = |s: &str, n: usize| s.len() == n && s.bytes().all(|b| b.is_ascii_digit());
    let road = |s: &str| (1..=60).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit());
    let found = match site {
        "london" => key.split_once('.').filter(|(a, b)| digits(a, 5) && digits(b, 5))
            .map(|_| (format!("https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/{key}.jpg"), "s3-eu-west-1.amazonaws.com")),
        "finland" => key.strip_prefix('C').filter(|n| digits(n, 7))
            .map(|_| (format!("https://weathercam.digitraffic.fi/{key}.jpg"), "weathercam.digitraffic.fi")),
        "la" | "bay" => key.split_once('/').filter(|(d, name)| *d == if site == "la" { "d7" } else { "d4" } && road(name))
            .map(|(d, name)| (format!("https://cwwp2.dot.ca.gov/data/{d}/cctv/image/{name}/{name}.jpg"), "cwwp2.dot.ca.gov")),
        "hongkong" => Some(key).filter(|k| (3..=10).contains(&k.len()) && k.bytes().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit()))
            .map(|_| (format!("https://tdcctv.data.one.gov.hk/{key}.JPG"), "tdcctv.data.one.gov.hk")),
        _ => None,
    };
    found.ok_or_else(|| "There is no such street camera.".into())
}

/// The latest picture of one street camera as JPEG bytes, never written to disk.
pub async fn camera(site: &str, key: &str) -> Result<Vec<u8>, String> {
    let (target, host) = camera_url(site, key)?;
    let (client, url, _) = client_for(target).await?;
    let bytes = body(&client, url, host, 4 * MB).await?;
    if !bytes.starts_with(&[0xff, 0xd8, 0xff]) { return Err(format!("{host} did not send a picture.")); }
    Ok(bytes)
}

// ── ATHENA-WIND-1: NOAA's GFS forecast, public domain, no key ──────────
//
// A forecast file is 45 MB. Its index says where each field lies, so only
// the two wind fields of one level are asked for, about 160 KB.
const GFS: &str = "https://noaa-gfs-bdp-pds.s3.amazonaws.com";
const GFS_HOST: &str = "noaa-gfs-bdp-pds.s3.amazonaws.com";
const WIND_MAX: u64 = MB as u64;
const WIND_FRESH_SECS: u64 = 3600;
const HOUR: u64 = 3600;

/// The index names of a level's fields, and the name of its kept copy.
fn wind_level(level: &str) -> Result<(&'static str, &'static str), String> {
    match level {
        "wind" => Ok(("10 m above ground", "wind.grib2")),
        "jet" => Ok(("250 mb", "jet.grib2")),
        _ => Err("Aegis refused this feed: it is not one of the World view's sources.".into()),
    }
}

/// The newest run that can be out by now, then two older ones, each with
/// the forecast step closest to this moment. Runs start every six hours
/// and are published about four hours later.
fn gfs_files(now_secs: u64) -> Vec<String> {
    (0..3).map(|back| {
        let run = (now_secs - 3 * HOUR) / (6 * HOUR) * (6 * HOUR) - back * 6 * HOUR;
        let step = (now_secs - run + 90 * 60) / (3 * HOUR) * 3;
        let day = crate::research_feed::iso((run / 86_400) as i64).replace('-', "");
        let hour = run % 86_400 / HOUR;
        format!("{GFS}/gfs.{day}/{hour:02}/atmos/gfs.t{hour:02}z.pgrb2.1p00.f{step:03}")
    }).collect()
}

/// First and last byte of the eastward and northward wind, which GFS writes
/// one after the other.
fn wind_range(index: &str, level: &str) -> Result<(u64, u64), String> {
    let changed = || "NOAA changed its forecast index, so it cannot be read.".to_string();
    let lines: Vec<(u64, &str, &str)> = index.lines().filter_map(|line| {
        let mut parts = line.split(':');
        let offset = parts.nth(1)?.parse().ok()?;
        Some((offset, parts.nth(1)?, parts.next()?))
    }).collect();
    let at = lines.windows(3).position(|w| w[0].1 == "UGRD" && w[1].1 == "VGRD" && w[0].2 == level && w[1].2 == level).ok_or_else(changed)?;
    let (first, end) = (lines[at].0, lines[at + 2].0);
    if end <= first || end - first > WIND_MAX { return Err(changed()); }
    Ok((first, end - 1))
}

async fn download_wind(level: &str) -> Result<Vec<u8>, String> {
    let (client, _, _) = client_for(format!("{GFS}/")).await?;
    let mut last = String::new();
    for file in gfs_files(unix_ms(SystemTime::now()) / 1000) {
        let parse = |s: &str| reqwest::Url::parse(s).map_err(|_| "Athena could not ask for the forecast.".to_string());
        // A run that is not out yet has no index; the one before it has.
        let index = match body(&client, parse(&format!("{file}.idx"))?, GFS_HOST, MB).await {
            Ok(index) => String::from_utf8(index).map_err(|_| "NOAA's forecast index is not text.".to_string())?,
            Err(error) => { last = error; continue; }
        };
        let (first, end) = wind_range(&index, level)?;
        let bytes = bounded(client.get(parse(&file)?).header("Range", format!("bytes={first}-{end}")), GFS_HOST, WIND_MAX as usize).await?;
        if bytes.len() as u64 != end - first + 1 || !bytes.starts_with(b"GRIB") || !bytes.ends_with(b"7777") {
            return Err("NOAA sent something that is not the wind forecast.".into());
        }
        return Ok(bytes);
    }
    Err(last)
}

/// Two GRIB2 messages, east then north. They carry their own valid time, so
/// an older kept copy says how old it is.
pub async fn wind(level: &str, cache_dir: PathBuf) -> Result<Vec<u8>, String> {
    let (field, name) = wind_level(level)?;
    let path = cache_dir.join(name);
    let kept = std::fs::metadata(&path).and_then(|m| m.modified()).ok().zip(std::fs::read(&path).ok());
    if let Some((written, bytes)) = &kept {
        if is_fresh(*written, SystemTime::now(), WIND_FRESH_SECS) { return Ok(bytes.clone()); }
    }
    let answer = if may_ask(name) { download_wind(field).await } else { Err("This feed was asked a moment ago.".into()) };
    match (answer, kept) {
        (Ok(bytes), _) => { let _ = keep(&path, &bytes); Ok(bytes) }
        (Err(_), Some((_, bytes))) => Ok(bytes),
        (Err(note), None) => Err(note),
    }
}

pub async fn read(id: &str, latitude: Option<f64>, longitude: Option<f64>, name: Option<&str>, cache_dir: PathBuf) -> Result<FeedOutput, String> {
    let plan = plan(id, latitude, longitude, name)?;
    let path = plan.cache.as_ref().map(|name| cache_dir.join(name));
    let kept = path.as_deref().and_then(read_kept);
    if let Some((text, written)) = &kept {
        if is_fresh(*written, SystemTime::now(), plan.fresh_secs) {
            return Ok(FeedOutput { text: text.clone(), fetched_at: unix_ms(*written), stale: false, note: String::new() });
        }
    }
    let answer = if may_ask(&plan.url) { download(&plan).await } else { Err("This feed was asked a moment ago.".into()) };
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
            assert!(plan(id, None, None, None).is_err(), "{id}");
        }
        for feed in &FEEDS {
            let plan = plan(feed.id, Some(1.0), Some(2.0), None).unwrap();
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
        let plan = plan(AIRCRAFT, Some(52.5163), Some(-13.3777), None).unwrap();
        assert_eq!(plan.url, "https://api.adsb.lol/v2/lat/53/lon/-13/dist/250");
        assert_eq!(plan.cache, None);
        for (lat, lon) in [(None, None), (Some(1.0), None), (Some(f64::NAN), Some(0.0)), (Some(91.0), Some(0.0)), (Some(0.0), Some(181.0))] {
            assert!(super::plan(AIRCRAFT, lat, lon, None).is_err());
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

    #[test]
    fn a_place_question_stays_on_its_own_address() {
        let ask = |id: &str, name: Option<&str>| super::plan(id, Some(35.6812), Some(139.7671), name);
        let host = |id: &str, name| reqwest::Url::parse(&ask(id, name).unwrap().url).unwrap().host_str().unwrap().to_owned();
        assert_eq!(host("weather", None), "api.open-meteo.com");
        assert_eq!(host("nearby", None), "en.wikipedia.org");
        // Weather gets a tenth of a degree, places a hundredth.
        assert!(ask("weather", None).unwrap().url.contains("latitude=35.7&longitude=139.8"));
        assert!(ask("nearby", None).unwrap().url.contains("ggscoord=35.68%7C139.77"));
        for id in ["weather", "nearby"] { assert!(super::plan(id, None, None, None).is_err()); assert!(super::plan(id, Some(f64::NAN), Some(0.0), None).is_err()); }
        for id in ["about", "find"] {
            let plan = ask(id, Some("Tokyo&host=evil.example#x")).unwrap();
            assert!(plan.cache.is_none());
            let url = reqwest::Url::parse(&plan.url).unwrap();
            assert!(url.fragment().is_none() && url.query_pairs().any(|(_, v)| v == "Tokyo&host=evil.example#x"));
            assert!(!url.query_pairs().any(|(k, _)| k == "host"));
            for bad in [None, Some(""), Some("  "), Some("a|b"), Some("a\nb")] { assert!(ask(id, bad).is_err()); }
            assert!(ask(id, Some(&"x".repeat(81))).is_err());
        }
    }

    #[test]
    fn the_forecast_is_the_newest_run_at_the_nearest_step() {
        // 2026-12-22 19:00 UTC: the 12z run, six hours in.
        let files = gfs_files(1_797_966_000);
        assert_eq!(files[0], "https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.20261222/12/atmos/gfs.t12z.pgrb2.1p00.f006");
        assert!(files[1].ends_with("gfs.20261222/06/atmos/gfs.t06z.pgrb2.1p00.f012"));
        assert!(files[2].ends_with("gfs.20261222/00/atmos/gfs.t00z.pgrb2.1p00.f018"));
        // 01:00 UTC on New Year's Day still reads the old year's runs.
        assert!(gfs_files(1_798_765_200)[0].contains("/gfs.20261231/18/"));
        assert!(wind_level("https://example.com").is_err());
    }

    #[test]
    fn the_index_gives_one_bounded_piece_of_the_file() {
        let index = "1:0:d=2026122212:UGRD:250 mb:6 hour fcst:\n2:100:d=2026122212:VGRD:250 mb:6 hour fcst:\n3:250:d=2026122212:ABSV:250 mb:6 hour fcst:\n4:300:d=2026122212:UGRD:10 m above ground:6 hour fcst:\n5:400:d=2026122212:VGRD:10 m above ground:6 hour fcst:\n6:520:d=2026122212:ICEG:surface:6 hour fcst:\n";
        assert_eq!(wind_range(index, "250 mb"), Ok((0, 249)));
        assert_eq!(wind_range(index, "10 m above ground"), Ok((300, 519)));
        for broken in ["", "<html>", &index.replace(":250:", ":0:"), &index.replace(":250:", ":99999999:"), &index.replace("VGRD:250", "TMP:250")] {
            assert!(wind_range(broken, "250 mb").is_err());
        }
    }

    #[test]
    fn a_camera_is_one_of_the_sites_own_pictures() {
        let url = |site: &str, key: &str| camera_url(site, key).map(|(url, host)| { assert_eq!(reqwest::Url::parse(&url).unwrap().host_str(), Some(host)); url });
        assert_eq!(url("london", "00002.00865").unwrap(), "https://s3-eu-west-1.amazonaws.com/jamcams.tfl.gov.uk/00002.00865.jpg");
        assert_eq!(url("finland", "C0150301").unwrap(), "https://weathercam.digitraffic.fi/C0150301.jpg");
        assert_eq!(url("la", "d7/i110196avenue26offramp").unwrap(), "https://cwwp2.dot.ca.gov/data/d7/cctv/image/i110196avenue26offramp/i110196avenue26offramp.jpg");
        assert_eq!(url("hongkong", "H429F").unwrap(), "https://tdcctv.data.one.gov.hk/H429F.JPG");
        for (site, key) in [("", "H429F"), ("paris", "1"), ("london", "../../x"), ("london", "00002.0086x"), ("london", "00002.00865/.."), ("finland", "C015030"), ("finland", "D0150301"),
            ("la", "d4/abc"), ("bay", "d7/abc"), ("la", "d7/"), ("la", "d7/a/b"), ("la", "d7/a.b"), ("hongkong", "h429f"), ("hongkong", "H4"), ("hongkong", "H429F?x=1")] {
            assert!(camera_url(site, key).is_err(), "{site} {key}");
        }
    }

    #[test]
    fn a_tile_is_a_number_on_one_fixed_address() {
        assert_eq!(tile_url(12, 3638, 1612).unwrap(), "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/12/1612/3638.jpg");
        assert!(tile_url(0, 0, 0).is_ok());
        for (z, x, y) in [(0, 1, 0), (3, 0, 8), (15, 0, 0), (u32::MAX, 0, 0)] { assert!(tile_url(z, x, y).is_err()); }
    }
}
