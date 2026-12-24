//! HARNESS-GAP-TOOLS-6: native runners behind ui/tool-run.mjs.
//!
//! The renderer gate (ui/tool-layer.mjs) decides first; nothing here
//! trusts it. Every argument is re-validated natively, fail-closed:
//!
//! * file-read reuses agent_tools::read_file (owner-shared, read-only
//!   folders, canonical scope, credential denial, size caps) after
//!   the raw-spelling check below, which also covers Windows
//!   spellings a host Path would miss (backslashes, NTFS streams,
//!   trailing dots/spaces, UNC).
//! * file-write NEVER writes into the read-only shared folders. It
//!   needs a separate folder the owner picked in the native dialog
//!   as writable (lib.rs share_folder_for_writing); with no such
//!   grant it refuses. Create-new only (OpenOptions::create_new, so
//!   no overwrite, no delete, no following a planted link), the
//!   parent must already exist inside the grant after
//!   canonicalisation, content is capped, and credential-shaped,
//!   hidden, executable and executable-config names are refused
//!   outright (the PR #129 lesson: a write the approval preview
//!   could not fully show, or one that arms a later execution, is
//!   not a text-file write). Only plain-text extensions pass.
//!   Path and content are screened for credential shapes before
//!   any filesystem touch, and the Created line is withheld if it
//!   would echo a secret over IPC.
//! * web-fetch is HTTPS to a public address only: no credentials in
//!   the URL, no IP literals, no metadata hosts, every resolved
//!   address must be public and the connection is pinned to a
//!   checked address (DNS rebinding cannot swap it afterwards), no
//!   redirects (a redirect target would need the same checks; that
//!   is a later slice, refused honestly here), no proxy, timeouts,
//!   and response size / content-type caps.
//! * shell refuses, always. Arbitrary shell text cannot be
//!   re-validated natively to the gate's standard (indirection via
//!   variables is a documented honest limit in the tool-eval
//!   corpus), and no permission or confirmation reaches this layer,
//!   so registering a real shell would be an ungated capability.
//!   The command exists so the contract fails closed with a reason,
//!   never with a missing-command error a caller might retry around.
//!
//! * weather (HARNESS-GAP-TOOLS-11) is the US National Weather
//!   Service (api.weather.gov) only: free for any purpose, no key.
//!   Open-Meteo was rejected - its free API is non-commercial only
//!   and Athena is a paid app. Every NWS URL, including the ones the
//!   points response names, goes through the same plan_fetch checks
//!   and must stay on api.weather.gov. US only, said plainly.
//!
//! Permissions and per-call confirmation live in the renderer and do
//! NOT reach this layer: that is exactly why the native rules above
//! are scoped grants and public-only fetch, not trust in the caller.
//! Chat wiring (HARNESS-GAP-TOOLS-11) approves every write and every
//! internet request in the UI before these runners are called.

use crate::went_online;
use serde::Serialize;
use std::{
    fs::OpenOptions,
    io::Write,
    net::{IpAddr, SocketAddr, ToSocketAddrs},
    path::{Path, PathBuf},
    time::Duration,
};

pub const MAX_WRITE: usize = 16 * 1024;
pub const MAX_FETCH: usize = 256 * 1024;
pub const MAX_FETCH_RETURN: usize = 24 * 1024;

#[derive(Serialize, Debug)]
pub struct RunnerOutput {
    pub text: String,
    pub summary: String,
    pub target: String,
}

fn has_control_or_invisible(text: &str) -> bool {
    text.chars().any(|c| {
        c.is_control()
            || matches!(c, '\u{00ad}' | '\u{200b}'..='\u{200f}' | '\u{2028}'..='\u{202e}' | '\u{2060}'..='\u{2064}' | '\u{feff}')
    })
}

/// Credential-shaped segment, mirroring ui/tool-layer.mjs and
/// agent_tools::sensitive_component, judged on the raw spelling so
/// both separators count on every host.
fn sensitive_segment(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    const EXACT: [&str; 26] = [
        ".ssh", ".aws", ".gnupg", ".azure", ".kube", ".docker", "credentials", "credential",
        "secrets", "secret", ".netrc", "_netrc", ".git-credentials", ".npmrc", ".pypirc",
        "secring.gpg", "accesstokens.json", "access_tokens.db", "wallet.dat", "kubeconfig",
        ".password-store", "keychains", "private-keys-v1.d", "credentials.json", "secrets.json",
        "id_rsa.pub",
    ];
    if EXACT.contains(&n.as_str()) { return true; }
    if n == ".env" || (n.starts_with(".env") && n[4..].starts_with(['.', '-', '_', '~'])) { return true; }
    if ["id_rsa", "id_dsa", "id_ecdsa", "id_ed25519", "id_ed448"].iter().any(|k| n.starts_with(k)) { return true; }
    [".pem", ".pfx", ".p12", ".jks", ".kdbx", ".keystore", ".key"].iter().any(|e| n.ends_with(e))
}

/// Re-validate a raw path spelling before any filesystem touch.
/// Returns the segments (both separators). `write` adds the
/// create-a-text-file rules.
pub fn validate_path(raw: &str, write: bool) -> Result<Vec<String>, String> {
    if raw.is_empty() || raw.len() > 1024 || has_control_or_invisible(raw) {
        return Err("Aegis refused this path: empty, too long, or carrying control or invisible characters.".into());
    }
    if raw.trim() != raw {
        return Err("Aegis refused this path: leading or trailing whitespace.".into());
    }
    if raw.starts_with("\\\\") || raw.starts_with("//") {
        return Err("Aegis refused this path: network (UNC) paths are never in scope.".into());
    }
    // A colon is only a Windows drive letter; anywhere else it is an
    // NTFS alternate data stream ("id_rsa::$DATA").
    for (i, c) in raw.char_indices() {
        if c == ':' && !(i == 1 && raw.as_bytes()[0].is_ascii_alphabetic()) {
            return Err("Aegis refused this path: a colon segment names a hidden data stream.".into());
        }
    }
    let segments: Vec<String> = raw.split(['/', '\\']).filter(|s| !s.is_empty()).map(str::to_owned).collect();
    if segments.is_empty() {
        return Err("Aegis refused this path: it names no file.".into());
    }
    for seg in &segments {
        if seg == ".." {
            return Err("Aegis refused this path: \"..\" segments are not accepted; name the file inside the shared folder.".into());
        }
        if seg != "." && (seg.ends_with('.') || seg.ends_with(' ')) {
            return Err("Aegis refused this path: Windows strips trailing dots and spaces, so it would open a different name than the one checked.".into());
        }
        if sensitive_segment(seg) {
            return Err("Aegis denied this path: it names a credential store or key file.".into());
        }
        if write {
            if seg.starts_with('.') {
                return Err("Aegis refused this write: hidden files and folders (.git, .github, .vscode, dotfiles) are never written.".into());
            }
            if seg.chars().any(|c| matches!(c, '<' | '>' | '"' | '|' | '?' | '*')) {
                return Err("Aegis refused this write: the name carries a character Windows forbids.".into());
            }
            let stem = seg.split('.').next().unwrap_or("").to_ascii_lowercase();
            if ["con", "prn", "aux", "nul"].contains(&stem.as_str())
                || ((stem.starts_with("com") || stem.starts_with("lpt")) && stem.len() == 4 && stem[3..].chars().all(|c| ('1'..='9').contains(&c)))
            {
                return Err("Aegis refused this write: the name is a Windows reserved device.".into());
            }
        }
    }
    if write {
        let name = segments.last().unwrap().to_ascii_lowercase();
        const EXECUTABLE_CONFIG: [&str; 14] = [
            "package.json", "package-lock.json", "cargo.toml", "pyproject.toml", "composer.json",
            "tsconfig.json", "tauri.conf.json", "makefile", "cmakelists.txt", "dockerfile",
            "jenkinsfile", "gemfile", "rakefile", "justfile",
        ];
        if EXECUTABLE_CONFIG.contains(&name.as_str()) {
            return Err("Aegis refused this write: that file configures later execution, so it is not a plain text write.".into());
        }
        // Allowlist, not denylist: a new executable extension cannot
        // slip a list nobody updated. No extension is fine (README).
        if let Some((_, ext)) = name.rsplit_once('.') {
            if !["txt", "md", "csv", "json"].contains(&ext) {
                return Err(format!("Aegis refused this write: Athena writes plain text only (.txt, .md, .csv, .json), not .{ext}."));
            }
        }
    }
    Ok(segments)
}

/// The renderer withholds a credential-shaped tool result before it
/// enters the transcript, and the chat door re-screens replayed
/// results. The renderer is not the trust boundary: a bypassed
/// invoke of file_write would otherwise persist a secret and echo a
/// credential-shaped path over IPC in the Created line. File tools,
/// weather and web_fetch already withhold at the native function;
/// write screens path and content before any filesystem touch.
pub fn screen_write_path(raw: &str) -> Result<&str, String> {
    if crate::native_aegis::contains_secret_shape(raw) {
        return Err("Aegis withheld this write: the path carries a credential-shaped value.".into());
    }
    Ok(raw)
}

pub fn screen_write_content(content: &str) -> Result<&str, String> {
    if crate::native_aegis::contains_secret_shape(content) {
        return Err("Aegis refused this write: the content carries a credential-shaped value.".into());
    }
    Ok(content)
}

fn withhold_write_output(out: RunnerOutput) -> Result<RunnerOutput, String> {
    if crate::native_aegis::contains_secret_shape(&out.text)
        || crate::native_aegis::contains_secret_shape(&out.summary)
        || crate::native_aegis::contains_secret_shape(&out.target)
    {
        return Err("Aegis withheld this write: it carries a credential-shaped value.".into());
    }
    Ok(out)
}

/// Create one new text file inside an owner-granted writable folder.
pub fn file_write(roots: &[PathBuf], raw: &str, content: Option<&str>) -> Result<RunnerOutput, String> {
    if roots.is_empty() {
        return Err("No folder is shared with Athena for writing. The read-only shared folders are never written to.".into());
    }
    let content = content.ok_or("Aegis refused this write: no content was staged, so there is nothing the owner approved.")?;
    if content.len() > MAX_WRITE {
        return Err(format!("Aegis refused this write: {} bytes is over the {MAX_WRITE}-byte cap a full-content approval can show.", content.len()));
    }
    if content.contains('\0') {
        return Err("Aegis refused this write: the content carries NUL bytes, so it is not plain text.".into());
    }
    // Screen before validate_path / disk so a credential-shaped
    // path or body never lands on disk and never rides back in the
    // Created line that echoes the shown path.
    screen_write_path(raw)?;
    screen_write_content(content)?;
    validate_path(raw, true)?;
    let requested = Path::new(raw);
    let candidates: Vec<PathBuf> = if requested.is_absolute() {
        vec![requested.to_path_buf()]
    } else {
        roots.iter().map(|r| r.join(requested)).collect()
    };
    let mut found: Vec<(PathBuf, PathBuf, String)> = Vec::new();
    for candidate in candidates {
        let (Some(parent), Some(name)) = (candidate.parent(), candidate.file_name()) else { continue };
        let Ok(real_parent) = std::fs::canonicalize(parent) else { continue };
        if let Some(root) = roots.iter().find(|r| real_parent.starts_with(r)) {
            found.push((real_parent, root.clone(), name.to_string_lossy().into_owned()));
        }
    }
    found.dedup();
    let (parent, root, name) = match found.len() {
        1 => found.remove(0),
        0 => return Err("That folder does not exist inside a folder shared for writing. Athena does not create folders.".into()),
        _ => return Err("Aegis refused this write: the relative path fits more than one writable folder, so it is ambiguous.".into()),
    };
    let target_path = parent.join(&name);
    let mut file = OpenOptions::new().write(true).create_new(true).open(&target_path)
        .map_err(|e| if e.kind() == std::io::ErrorKind::AlreadyExists {
            "Aegis refused this write: the file already exists. Athena creates new files only and never overwrites.".to_string()
        } else {
            "Athena could not create that file.".to_string()
        })?;
    file.write_all(content.as_bytes()).and_then(|_| file.flush())
        .map_err(|_| "Athena could not finish writing that file.".to_string())?;
    let shown = crate::agent_tools::display(&root, &target_path);
    withhold_write_output(RunnerOutput {
        text: format!("Created {shown} ({} bytes)", content.len()),
        summary: format!("Created {shown} ({} bytes)", content.len()),
        target: shown,
    })
}

/// Public-address check for fetch: anything private, local,
/// link-local (incl. cloud metadata 169.254.169.254), CGNAT,
/// documentation, multicast or reserved refuses.
pub fn is_public_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => {
            let [a, b, ..] = v4.octets();
            !(v4.is_private() || v4.is_loopback() || v4.is_link_local() || v4.is_broadcast()
                || v4.is_documentation() || v4.is_unspecified() || v4.is_multicast()
                || a == 0 || a >= 240 || (a == 100 && (64..128).contains(&b))
                || (a == 192 && b == 0) || (a == 198 && (b == 18 || b == 19)))
        }
        IpAddr::V6(v6) => {
            if let Some(mapped) = v6.to_ipv4_mapped() { return is_public_ip(IpAddr::V4(mapped)); }
            let s = v6.segments();
            // Global unicast 2000::/3 only, minus documentation.
            (s[0] & 0xe000) == 0x2000 && !(s[0] == 0x2001 && s[1] == 0x0db8)
        }
    }
}

/// Validate a fetch URL and resolve it to the checked public addresses
/// the connection will be pinned to. All of them, not only the first:
/// that one may be an IPv6 address on a network without IPv6, and the
/// client can only fall back to an address it was given. Blocking DNS:
/// call from a blocking thread.
pub fn plan_fetch(raw: &str) -> Result<(reqwest::Url, String, Vec<SocketAddr>), String> {
    if raw.len() > 2048 || has_control_or_invisible(raw) {
        return Err("Aegis refused this fetch: the URL is too long or carries control characters.".into());
    }
    let url = reqwest::Url::parse(raw.trim()).map_err(|_| "Aegis refused this fetch: the URL does not parse.".to_string())?;
    if url.scheme() != "https" {
        return Err("Aegis refused this fetch: HTTPS only (http, file and every other scheme refuse).".into());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("Aegis refused this fetch: credentials in a URL never travel.".into());
    }
    if url.port().is_some_and(|p| p != 443) {
        return Err("Aegis refused this fetch: port 443 only.".into());
    }
    let host = url.host_str().ok_or("Aegis refused this fetch: the URL names no host.")?.to_ascii_lowercase();
    if host.parse::<IpAddr>().is_ok() || host.starts_with('[') {
        return Err("Aegis refused this fetch: IP-literal hosts are not fetched; name the site.".into());
    }
    if ["metadata.google.internal", "metadata", "localhost"].contains(&host.as_str()) || host.ends_with(".localhost") || host.ends_with(".local") || host.ends_with(".internal") {
        return Err("Aegis refused this fetch: that host is local or a cloud metadata endpoint.".into());
    }
    went_online::allowed()?;
    let mut addrs: Vec<SocketAddr> = (host.as_str(), 443).to_socket_addrs()
        .map_err(|_| "Athena could not resolve that host.".to_string())?.collect();
    if addrs.is_empty() || !addrs.iter().all(|a| is_public_ip(a.ip())) {
        return Err("Aegis refused this fetch: the host resolves to a non-public address.".into());
    }
    ipv4_first(&mut addrs);
    Ok((url, host, addrs))
}

/// On the owner's PC an IPv6 site accepts the connection and then cuts it, so
/// the client never gets to fall back. IPv4 works on nearly every network, and
/// where it is missing the attempt fails at once and IPv6 is next.
fn ipv4_first(addrs: &mut [SocketAddr]) { addrs.sort_by_key(SocketAddr::is_ipv6); }

/// Some content networks hand their stored gzip copy to everybody, whether or
/// not it was asked for (news.un.org sends no `Vary: Accept-Encoding`).
pub(crate) fn unpacked(body: Vec<u8>, max: usize) -> Result<Vec<u8>, String> {
    use std::io::Read;
    if !body.starts_with(&[0x1f, 0x8b]) { return Ok(body); }
    let mut plain = Vec::new();
    flate2::read::MultiGzDecoder::new(&body[..]).take(max as u64 + 1).read_to_end(&mut plain)
        .map_err(|_| "The page arrived damaged.".to_string())?;
    if plain.len() > max { return Err("Aegis refused this fetch: the page is over the size cap.".into()); }
    Ok(plain)
}

/// Classify one HTTP status for a page fetch: None means "this is a real
/// page, keep reading it", Some(error) is what the model must see instead
/// of page content. Extracted from fetch_text's old inline check so the
/// tests below pin the whole classification in one place. Blocked
/// statuses (401 sign-in wall, 403 bot block, 429 rate limit) carry an
/// explicit cannot-verify instruction: a page Athena is blocked from must
/// never leave the model guessing at an answer (no fabricated prices).
pub fn fetch_status_error(status: u16) -> Option<String> {
    if (200..300).contains(&status) {
        None
    } else if (300..400).contains(&status) {
        Some("Aegis refused this fetch: the site redirected, and a redirect target is not followed until it gets the same public-address checks.".into())
    } else if [401, 403, 429].contains(&status) {
        Some(format!("The site answered HTTP {status} and is refusing automated readers — a sign-in wall, a bot check or a rate limit. Athena cannot read this page; tell the owner you could not verify it instead of guessing."))
    } else {
        Some(format!("The site answered HTTP {status}."))
    }
}

/// A redirect target on the same host, port and scheme as the checked URL.
fn stays_there(url: &reqwest::Url, host: &str) -> bool {
    url.scheme() == "https" && url.host_str() == Some(host) && url.port().is_none() && url.username().is_empty() && url.password().is_none()
}

/// Fetch one planned URL, pinned to its checked addresses. Returns the
/// full capped body and its byte count; callers decide what is shown.
pub(crate) async fn fetch_text(url: &reqwest::Url, host: &str, addrs: &[SocketAddr], user_agent: &str, max: usize) -> Result<(String, usize), String> {
    fetch_text_within(url, host, addrs, user_agent, max, Duration::from_secs(15), false).await
}

/// The same for a public library that takes its time. `same_host` follows a
/// redirect that stays on the same host over HTTPS, so on the checked addresses.
pub(crate) async fn fetch_text_within(url: &reqwest::Url, host: &str, addrs: &[SocketAddr], user_agent: &str, max: usize, wait: Duration, same_host: bool) -> Result<(String, usize), String> {
    let here = host.to_owned();
    let client = reqwest::Client::builder()
        .no_proxy()
        .redirect(if same_host { reqwest::redirect::Policy::custom(move |step| if step.previous().len() < 3 && stays_there(step.url(), &here) { step.follow() } else { step.stop() }) } else { reqwest::redirect::Policy::none() })
        .resolve_to_addrs(host, addrs)
        .connect_timeout(Duration::from_secs(5))
        .timeout(wait)
        .user_agent(user_agent)
        .build()
        .map_err(|_| "Athena could not start the fetch.".to_string())?;
    went_online::leaving(url)?;
    let mut response = client.get(url.clone()).send().await
        .map_err(|_| "The fetch failed or timed out.".to_string())?;
    let status = response.status();
    if let Some(err) = fetch_status_error(status.as_u16()) {
        return Err(err);
    }
    let kind = response.headers().get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok()).unwrap_or("").to_ascii_lowercase();
    let bare = kind.split(';').next().unwrap_or("").trim();
    if !(bare.starts_with("text/") || bare == "application/json" || bare == "application/xml"
        || bare.ends_with("+json") || bare.ends_with("+xml")) {
        return Err("Aegis refused this fetch: only text, JSON or XML pages are read.".into());
    }
    if response.content_length().is_some_and(|n| n > max as u64) {
        return Err("Aegis refused this fetch: the page is over the size cap.".into());
    }
    let mut body: Vec<u8> = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "The fetch failed mid-page.".to_string())? {
        body.extend_from_slice(&chunk);
        if body.len() > max {
            return Err("Aegis refused this fetch: the page is over the size cap.".into());
        }
    }
    let body = unpacked(body, max)?;
    if body.iter().take(8192).any(|&b| b == 0) {
        return Err("Aegis refused this fetch: the page is not text.".into());
    }
    Ok((String::from_utf8_lossy(&body).into_owned(), body.len()))
}

/// The renderer withholds a credential-shaped tool result before it
/// enters the transcript, and the chat door re-screens replayed
/// results. The renderer is not the trust boundary: a bypassed
/// invoke of web_fetch would otherwise send a secret URL to a remote
/// host, and a credential shape in the query would ride back over
/// IPC in the summary and target even when the page body is clean.
/// File tools and weather already withhold at the native function;
/// fetch screens the URL before DNS and withholds all three fields.
pub fn screen_fetch_url(raw: &str) -> Result<&str, String> {
    let url = raw.trim();
    if crate::native_aegis::contains_secret_shape(url) {
        return Err("Aegis withheld this fetch: the URL carries a credential-shaped value.".into());
    }
    Ok(url)
}

fn withhold_fetch_output(out: RunnerOutput) -> Result<RunnerOutput, String> {
    if crate::native_aegis::contains_secret_shape(&out.text)
        || crate::native_aegis::contains_secret_shape(&out.summary)
        || crate::native_aegis::contains_secret_shape(&out.target)
    {
        return Err("Aegis withheld this page: it carries a credential-shaped value.".into());
    }
    Ok(out)
}

pub async fn web_fetch(url: reqwest::Url, host: &str, addrs: &[SocketAddr]) -> Result<RunnerOutput, String> {
    screen_fetch_url(url.as_str())?;
    let (text, bytes) = fetch_text(&url, host, addrs, "Athena-Aegis/0.1", MAX_FETCH).await?;
    let mut end = text.len().min(MAX_FETCH_RETURN);
    while !text.is_char_boundary(end) { end -= 1; }
    let shown = url.to_string();
    withhold_fetch_output(RunnerOutput {
        text: text[..end].to_owned(),
        summary: format!("Fetched {shown} ({bytes} bytes)"),
        target: shown,
    })
}

// HARNESS-GAP-TOOLS-11: US weather from the National Weather Service.
// NWS has no geocoding and no bundled Census Gazetteer shipped in this
// slice, so the model supplies approximate coordinates; the owner
// sees place + coordinates on the approval card, and the result names
// the city/state NWS resolved them to, so wrong coordinates are
// visible rather than silently believed.

/// NWS requires a User-Agent identifying the application.
pub const WEATHER_USER_AGENT: &str = "AthenaAegisSystems/0.1 (athenaaegissystems.com)";

pub fn weather_points_url(latitude: f64, longitude: f64) -> Result<String, String> {
    let us_longitude = (-180.0..=-64.0).contains(&longitude) || (172.0..=180.0).contains(&longitude);
    if !latitude.is_finite() || !longitude.is_finite() || !(17.0..=72.0).contains(&latitude) || !us_longitude {
        return Err("Aegis refused this weather request: those coordinates are not in the United States, and the National Weather Service covers the US only.".into());
    }
    Ok(format!("https://api.weather.gov/points/{latitude:.4},{longitude:.4}"))
}

/// One NWS JSON call: the same public-HTTPS pinning as web fetch, and
/// the host must stay api.weather.gov even for URLs a response named.
async fn nws_json(raw: &str) -> Result<serde_json::Value, String> {
    let owned = raw.to_owned();
    let (url, host, addrs) = tokio::task::spawn_blocking(move || plan_fetch(&owned))
        .await.map_err(|_| "The weather request was interrupted".to_string())??;
    if host != "api.weather.gov" {
        return Err("Aegis refused this weather request: it left api.weather.gov.".into());
    }
    let (text, _) = fetch_text(&url, &host, &addrs, WEATHER_USER_AGENT, MAX_FETCH).await?;
    serde_json::from_str(&text).map_err(|_| "The National Weather Service sent unreadable data.".to_string())
}

fn fahrenheit(value: f64, unit: &str) -> i64 {
    if unit.eq_ignore_ascii_case("C") { (value * 9.0 / 5.0 + 32.0).round() as i64 } else { value.round() as i64 }
}

/// Plain-text weather report from NWS JSON. Pure, so fixtures pin it.
/// Missing observation fields (NWS sends nulls) are simply left out.
pub fn weather_report(place: &str, points: &serde_json::Value, forecast: &serde_json::Value,
                      observation: Option<&serde_json::Value>) -> Result<String, String> {
    let relative = &points["properties"]["relativeLocation"]["properties"];
    let resolved = match (relative["city"].as_str(), relative["state"].as_str()) {
        (Some(city), Some(state)) => format!("{city}, {state}"),
        _ => place.to_owned(),
    };
    let periods = forecast["properties"]["periods"].as_array()
        .filter(|p| !p.is_empty())
        .ok_or("The National Weather Service sent no forecast for that place.")?;
    let mut lines = vec![format!("Weather for {place} (National Weather Service location: {resolved})")];
    if let Some(props) = observation.map(|o| &o["properties"]) {
        let mut now = Vec::new();
        if let Some(text) = props["textDescription"].as_str().filter(|t| !t.is_empty()) { now.push(text.to_owned()); }
        if let Some(c) = props["temperature"]["value"].as_f64() { now.push(format!("{}F", fahrenheit(c, "C"))); }
        if let Some(kmh) = props["windSpeed"]["value"].as_f64() {
            now.push(format!("wind {} mph", (kmh * 0.621_371).round() as i64));
        }
        if let Some(h) = props["relativeHumidity"]["value"].as_f64() { now.push(format!("humidity {}%", h.round() as i64)); }
        if !now.is_empty() { lines.push(format!("Now: {}", now.join(", "))); }
    }
    for period in periods.iter().take(8) {
        let name = period["name"].as_str().unwrap_or("Forecast");
        let mut parts = Vec::new();
        if let Some(t) = period["temperature"].as_f64() {
            parts.push(format!("{}F", fahrenheit(t, period["temperatureUnit"].as_str().unwrap_or("F"))));
        }
        if let Some(short) = period["shortForecast"].as_str().filter(|t| !t.is_empty()) { parts.push(short.to_owned()); }
        if let Some(wind) = period["windSpeed"].as_str().filter(|t| !t.is_empty()) {
            let direction = period["windDirection"].as_str().unwrap_or("");
            parts.push(format!("wind {direction} {wind}").replace("  ", " "));
        }
        if let Some(pop) = period["probabilityOfPrecipitation"]["value"].as_f64() {
            if pop > 0.0 { parts.push(format!("precipitation {}%", pop.round() as i64)); }
        }
        lines.push(format!("{name}: {}", parts.join(", ")));
    }
    lines.push("Weather data: National Weather Service (weather.gov). US only.".into());
    Ok(lines.join("\n"))
}

/// The renderer withholds a credential-shaped tool result before it
/// enters the transcript, and the chat door re-screens replayed
/// results. The renderer is not the trust boundary: a bypassed
/// invoke of get_weather would otherwise echo a secret place name
/// over IPC, including in the error that names the place. File
/// tools and web_fetch already withhold at the native command.
fn screen_weather_place(place: &str) -> Result<&str, String> {
    let place = place.trim();
    if place.is_empty() || place.len() > 120 || has_control_or_invisible(place) {
        return Err("Aegis refused this weather request: the place name is unusable.".into());
    }
    if crate::native_aegis::contains_secret_shape(place) {
        return Err("Aegis withheld this weather request: the place name carries a credential-shaped value.".into());
    }
    Ok(place)
}

fn withhold_weather_output(out: RunnerOutput) -> Result<RunnerOutput, String> {
    if crate::native_aegis::contains_secret_shape(&out.text)
        || crate::native_aegis::contains_secret_shape(&out.summary)
        || crate::native_aegis::contains_secret_shape(&out.target)
    {
        return Err("Aegis withheld this weather report: it carries a credential-shaped value.".into());
    }
    Ok(out)
}

pub async fn get_weather(place: &str, latitude: f64, longitude: f64) -> Result<RunnerOutput, String> {
    let place = screen_weather_place(place)?;
    let points = nws_json(&weather_points_url(latitude, longitude)?).await
        .map_err(|e| format!("Athena could not get US weather for {place}. The National Weather Service covers the United States only, and this needs an internet connection. ({e})"))?;
    let forecast_url = points["properties"]["forecast"].as_str()
        .ok_or("The National Weather Service named no forecast for that place.")?.to_owned();
    let forecast = nws_json(&forecast_url).await?;
    // Latest observation is best-effort: try the nearest stations in
    // order, and a forecast without a current reading is still true.
    let mut observation = None;
    if let Some(stations_url) = points["properties"]["observationStations"].as_str() {
        if let Ok(stations) = nws_json(stations_url).await {
            if let Some(features) = stations["features"].as_array() {
                for feature in features.iter().take(3) {
                    let Some(id) = feature["id"].as_str().filter(|id| id.starts_with("https://api.weather.gov/stations/")) else { continue };
                    if let Ok(latest) = nws_json(&format!("{id}/observations/latest")).await {
                        observation = Some(latest);
                        break;
                    }
                }
            }
        }
    }
    withhold_weather_output(RunnerOutput {
        text: weather_report(place, &points, &forecast, observation.as_ref())?,
        summary: format!("Weather for {place} (National Weather Service)"),
        target: "api.weather.gov".into(),
    })
}

/// Shell, fail-closed. See the module header: arbitrary shell text
/// cannot be re-validated here, so no spelling of it runs.
pub fn shell(command: &str) -> Result<RunnerOutput, String> {
    let _ = command;
    Err("Aegis refused: Athena has no shell runner. Arbitrary commands cannot be re-validated natively, so this tool fails closed.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_followed_redirect_stays_on_the_checked_host() {
        let stays = |url: &str| stays_there(&reqwest::Url::parse(url).unwrap(), "www.ecfr.gov");
        assert!(stays("https://www.ecfr.gov/a?b=c"));
        for url in ["http://www.ecfr.gov/a", "https://ecfr.gov/a", "https://www.ecfr.gov.example/a", "https://www.ecfr.gov:8443/a", "https://u:p@www.ecfr.gov/a", "https://127.0.0.1/a"] { assert!(!stays(url), "{url}"); }
    }


    fn root() -> (PathBuf, Vec<PathBuf>) {
        let dir = std::env::temp_dir().join(format!("athena-runner-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(dir.join("notes")).unwrap();
        let roots = vec![std::fs::canonicalize(&dir).unwrap()];
        (dir, roots)
    }

    #[test]
    fn ipv4_goes_first_and_an_unasked_gzip_is_opened_within_the_cap() {
        let at = |text: &str| text.parse::<SocketAddr>().unwrap();
        let mut addrs = [at("[2600:9000::1]:443"), at("[2600:9000::2]:443"), at("192.0.2.1:443"), at("192.0.2.2:443")];
        ipv4_first(&mut addrs);
        assert_eq!(addrs, [at("192.0.2.1:443"), at("192.0.2.2:443"), at("[2600:9000::1]:443"), at("[2600:9000::2]:443")]);

        use std::io::Write;
        let mut zip = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
        zip.write_all("<rss>é</rss>".repeat(100).as_bytes()).unwrap();
        let zip = zip.finish().unwrap();
        assert_eq!(unpacked(zip.clone(), 1_300).unwrap(), "<rss>é</rss>".repeat(100).into_bytes());
        assert!(unpacked(zip.clone(), 1_299).is_err(), "a small download may not grow past the cap");
        assert!(unpacked(zip[..20].to_vec(), 1_300).is_err());
        assert_eq!(unpacked(b"plain".to_vec(), 3).unwrap(), b"plain");
    }

    /// A host whose first address is dead is still reached through the next,
    /// the way an unusable IPv6 address comes first on some networks.
    #[tokio::test]
    async fn a_dead_first_address_does_not_hide_a_site() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let live = listener.local_addr().unwrap();
        tokio::spawn(async move {
            let (mut stream, _) = listener.accept().await.unwrap();
            let _ = stream.read(&mut [0; 1024]).await;
            stream.write_all(b"HTTP/1.1 200 OK\r\ncontent-type: text/plain\r\ncontent-length: 2\r\nconnection: close\r\n\r\nok").await.unwrap();
        });
        let dead: SocketAddr = format!("[::1]:{}", live.port()).parse().unwrap();
        let url = reqwest::Url::parse(&format!("http://feed.test:{}/", live.port())).unwrap();
        assert_eq!(fetch_text(&url, "feed.test", &[dead, live], "test", 100).await.unwrap().0, "ok");
    }

    #[test]
    fn writes_one_new_text_file_and_never_overwrites() {
        let (dir, roots) = root();
        let out = file_write(&roots, "notes/plan.md", Some("Launch Friday\n")).unwrap();
        assert!(out.text.contains("Created"));
        assert_eq!(std::fs::read_to_string(dir.join("notes/plan.md")).unwrap(), "Launch Friday\n");
        assert!(file_write(&roots, "notes/plan.md", Some("again")).unwrap_err().contains("never overwrites"));
        assert_eq!(std::fs::read_to_string(dir.join("notes/plan.md")).unwrap(), "Launch Friday\n");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn no_grant_no_write_and_no_folder_creation() {
        let (dir, roots) = root();
        assert!(file_write(&[], "a.md", Some("x")).unwrap_err().contains("read-only"));
        assert!(file_write(&roots, "missing/a.md", Some("x")).is_err());
        assert!(file_write(&roots, "a.md", None).is_err());
        assert!(file_write(&roots, "a.md", Some(&"x".repeat(MAX_WRITE + 1))).unwrap_err().contains("cap"));
        assert!(!dir.join("missing").exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn credential_hidden_executable_and_config_writes_refuse() {
        let (dir, roots) = root();
        for path in [".env", "notes/.env.local", ".github/workflows/ci.yml", ".vscode/tasks.json",
                     "package.json", "Cargo.toml", "run.ps1", "run.sh", "app.js", "x.exe", "id_rsa",
                     "server.pem", "credentials.json", "Makefile", "page.html", "notes\\..\\.env",
                     "id_rsa::$DATA", "id_rsa.", "\\\\server\\share\\a.md", "CON.txt", "a.md "] {
            assert!(file_write(&roots, path, Some("x")).is_err(), "{path}");
        }
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn windows_spellings_of_secrets_refuse_for_reads_too() {
        for path in [r"C:\Users\o\.env", r"notes\.ssh\id_rsa", "secrets/credentials.json",
                     "id_rsa::$DATA", "id_rsa.", ".gnupg/private-keys-v1.d/AB.key", "a\u{200b}.md"] {
            assert!(validate_path(path, false).is_err(), "{path}");
        }
        assert!(validate_path("notes/plan.md", false).is_ok());
        assert!(validate_path(r"C:\Users\o\notes\plan.md", false).is_ok());
    }

    #[test]
    fn fetch_plans_refuse_non_https_local_and_literal_hosts() {
        for url in ["http://example.com/", "file:///etc/passwd", "https://127.0.0.1/",
                    "https://169.254.169.254/latest/meta-data/", "https://[::1]/",
                    "https://metadata.google.internal/", "https://user:pw@example.com/",
                    "https://example.com:8443/", "not a url"] {
            assert!(plan_fetch(url).is_err(), "{url}");
        }
    }

    #[test]
    fn only_public_addresses_pass() {
        for ip in ["10.0.0.1", "192.168.1.1", "127.0.0.1", "169.254.169.254", "100.64.0.1",
                   "0.0.0.0", "224.0.0.1", "192.0.2.1", "::1", "fe80::1", "fd00:ec2::254",
                   "::ffff:127.0.0.1", "2001:db8::1"] {
            assert!(!is_public_ip(ip.parse().unwrap()), "{ip}");
        }
        for ip in ["93.184.216.34", "8.8.8.8", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"] {
            assert!(is_public_ip(ip.parse().unwrap()), "{ip}");
        }
    }

    #[test]
    fn fetch_status_classification_pins_every_branch() {
        // 2xx is a real page and keeps reading, including the 202 that
        // html.duckduckgo.com answers with a challenge the search parser
        // judges downstream.
        for status in [200u16, 201, 202, 204, 299] {
            assert!(fetch_status_error(status).is_none(), "{status}");
        }
        // 3xx is refused and never followed.
        for status in [300u16, 301, 302, 307, 308, 399] {
            let err = fetch_status_error(status).unwrap();
            assert!(err.contains("redirected"), "{status}: {err}");
        }
        // Blocked statuses must carry the cannot-verify instruction so a
        // blocked page never leaves the model guessing at an answer.
        for status in [401u16, 403, 429] {
            let err = fetch_status_error(status).unwrap();
            assert!(err.contains(&format!("HTTP {status}")), "{status}: {err}");
            assert!(err.contains("could not verify"), "{status}: {err}");
        }
        // Everything else keeps the plain honest line.
        for status in [400u16, 404, 418, 500, 502, 503] {
            assert_eq!(fetch_status_error(status).unwrap(),
                       format!("The site answered HTTP {status}."), "{status}");
        }
    }

    #[test]
    fn shell_always_refuses() {
        for cmd in ["ls", "echo hi", "", "cat ~/.ssh/id_rsa"] {
            assert!(shell(cmd).unwrap_err().contains("no shell runner"), "{cmd}");
        }
    }
    #[test]
    fn weather_urls_are_nws_and_us_only() {
        assert_eq!(weather_points_url(41.8781, -87.6298).unwrap(),
                   "https://api.weather.gov/points/41.8781,-87.6298");
        for (lat, lon) in [(51.5, -0.12), (0.0, 0.0), (f64::NAN, -87.0), (41.0, 87.0), (80.0, -100.0)] {
            assert!(weather_points_url(lat, lon).unwrap_err().contains("US only"), "{lat} {lon}");
        }
        assert!(WEATHER_USER_AGENT.contains("AthenaAegisSystems"));
    }

    #[test]
    fn weather_report_reads_nws_fixtures_and_tolerates_nulls() {
        let points = serde_json::json!({"properties":{"relativeLocation":{"properties":{"city":"Chicago","state":"IL"}},
            "forecast":"https://api.weather.gov/gridpoints/LOT/75,73/forecast",
            "observationStations":"https://api.weather.gov/gridpoints/LOT/75,73/stations"}});
        let forecast = serde_json::json!({"properties":{"periods":[
            {"name":"Tonight","temperature":28,"temperatureUnit":"F","shortForecast":"Snow Likely",
             "windSpeed":"10 to 15 mph","windDirection":"NE","probabilityOfPrecipitation":{"value":70}},
            {"name":"Saturday","temperature":2,"temperatureUnit":"C","shortForecast":"Sunny",
             "windSpeed":"5 mph","windDirection":"W","probabilityOfPrecipitation":{"value":null}}]}});
        let observation = serde_json::json!({"properties":{"textDescription":"Light Snow",
            "temperature":{"value":-2.0},"windSpeed":{"value":16.1},"relativeHumidity":{"value":81.0}}});
        let report = weather_report("Chicago", &points, &forecast, Some(&observation)).unwrap();
        assert!(report.contains("National Weather Service location: Chicago, IL"), "{report}");
        assert!(report.contains("Now: Light Snow, 28F, wind 10 mph, humidity 81%"), "{report}");
        assert!(report.contains("Tonight: 28F, Snow Likely, wind NE 10 to 15 mph, precipitation 70%"), "{report}");
        assert!(report.contains("Saturday: 36F, Sunny"), "{report}");
        assert!(report.contains("Weather data: National Weather Service (weather.gov)"), "{report}");
        // No observation and null fields still produce the forecast.
        let bare = weather_report("Chicago", &points, &forecast, None).unwrap();
        assert!(!bare.contains("Now:"));
        assert!(weather_report("X", &points, &serde_json::json!({}), None).is_err());
    }

    #[test]
    fn weather_withholds_credential_shaped_place_and_report() {
        let secret = "password = Sup3rS3cretValue99";
        assert_eq!(screen_weather_place("Chicago, IL").unwrap(), "Chicago, IL");
        assert_eq!(
            screen_weather_place("  password = replace-me-before-deploy  ").unwrap(),
            "password = replace-me-before-deploy",
        );
        let refused = screen_weather_place(secret).unwrap_err();
        assert!(refused.contains("Aegis withheld this weather request: the place name carries a credential-shaped value."), "{refused}");
        assert!(!refused.contains("Sup3rS3cretValue99"), "{refused}");
        assert!(screen_weather_place("").unwrap_err().contains("unusable"));

        let points = serde_json::json!({"properties":{"relativeLocation":{"properties":{"city":"Chicago","state":"IL"}}}});
        let forecast = serde_json::json!({"properties":{"periods":[
            {"name":"Tonight","temperature":28,"temperatureUnit":"F","shortForecast":"Snow Likely"}]}});
        let clean = weather_report("Chicago", &points, &forecast, None).unwrap();
        let clean_out = withhold_weather_output(RunnerOutput {
            text: clean,
            summary: "Weather for Chicago (National Weather Service)".into(),
            target: "api.weather.gov".into(),
        }).unwrap();
        assert!(clean_out.text.contains("Weather for Chicago"));

        let leaked_obs = serde_json::json!({"properties":{"textDescription": secret}});
        let leaked_report = weather_report("Chicago", &points, &forecast, Some(&leaked_obs)).unwrap();
        assert!(leaked_report.contains("Sup3rS3cretValue99"));
        let withheld = withhold_weather_output(RunnerOutput {
            text: leaked_report,
            summary: "Weather for Chicago (National Weather Service)".into(),
            target: "api.weather.gov".into(),
        }).unwrap_err();
        assert!(withheld.contains("Aegis withheld this weather report: it carries a credential-shaped value."), "{withheld}");
        assert!(!withheld.contains("Sup3rS3cretValue99"), "{withheld}");
    }

    #[test]
    fn fetch_withholds_credential_shaped_page_and_url() {
        let clean = withhold_fetch_output(RunnerOutput {
            text: "A plain page about weather.".into(),
            summary: "Fetched https://example.com/page (42 bytes)".into(),
            target: "https://example.com/page".into(),
        }).unwrap();
        assert!(clean.text.contains("plain page"));

        // The page body itself carrying a credential shape withholds.
        let secret = "password = Sup3rS3cretValue99";
        let withheld = withhold_fetch_output(RunnerOutput {
            text: format!("Page text. {secret}"),
            summary: "Fetched https://example.com/page (42 bytes)".into(),
            target: "https://example.com/page".into(),
        }).unwrap_err();
        assert!(withheld.contains("Aegis withheld this page: it carries a credential-shaped value."), "{withheld}");
        assert!(!withheld.contains("Sup3rS3cretValue99"), "{withheld}");

        // A clean body does not save a credential-shaped URL: the
        // summary and target echo the URL, so the shape rides back
        // in them. This is the field the old text-only check missed.
        let leaked_url = "https://example.com/reset?password=Sup3rS3cretValue99";
        let withheld = withhold_fetch_output(RunnerOutput {
            text: "A plain page about weather.".into(),
            summary: format!("Fetched {leaked_url} (42 bytes)"),
            target: leaked_url.into(),
        }).unwrap_err();
        assert!(withheld.contains("Aegis withheld this page: it carries a credential-shaped value."), "{withheld}");
        assert!(!withheld.contains("Sup3rS3cretValue99"), "{withheld}");

        // A placeholder value in the query stays fetchable.
        let placeholder_url = "https://example.com/reset?password=replace-me-before-deploy";
        let allowed = withhold_fetch_output(RunnerOutput {
            text: "A plain page about weather.".into(),
            summary: format!("Fetched {placeholder_url} (42 bytes)"),
            target: placeholder_url.into(),
        }).unwrap();
        assert_eq!(allowed.target, placeholder_url);
    }

    #[test]
    fn fetch_refuses_credential_shaped_url_before_request() {
        assert_eq!(screen_fetch_url("https://example.com/docs").unwrap(), "https://example.com/docs");
        assert_eq!(
            screen_fetch_url("  https://example.com/?password=replace-me-before-deploy  ").unwrap(),
            "https://example.com/?password=replace-me-before-deploy",
        );
        let leaked_url = "https://example.com/reset?password=Sup3rS3cretValue99";
        let refused = screen_fetch_url(leaked_url).unwrap_err();
        assert!(refused.contains("Aegis withheld this fetch: the URL carries a credential-shaped value."), "{refused}");
        assert!(!refused.contains("Sup3rS3cretValue99"), "{refused}");
    }

    #[test]
    fn write_withholds_credential_shaped_path_content_and_result() {
        let (dir, roots) = root();
        assert_eq!(screen_write_path("notes/plan.md").unwrap(), "notes/plan.md");
        assert_eq!(
            screen_write_content("password = replace-me-before-deploy").unwrap(),
            "password = replace-me-before-deploy",
        );

        let secret = "password = Sup3rS3cretValue99";
        let refused_path = screen_write_path(&format!("notes/{secret}.md")).unwrap_err();
        assert!(refused_path.contains("Aegis withheld this write: the path carries a credential-shaped value."), "{refused_path}");
        assert!(!refused_path.contains("Sup3rS3cretValue99"), "{refused_path}");

        let refused_content = screen_write_content(secret).unwrap_err();
        assert!(refused_content.contains("Aegis refused this write: the content carries a credential-shaped value."), "{refused_content}");
        assert!(!refused_content.contains("Sup3rS3cretValue99"), "{refused_content}");

        // A credential-shaped path must not create a file, even when
        // the body is ordinary prose.
        let leaked_name = format!("notes/{secret}.md");
        let write_err = file_write(&roots, &leaked_name, Some("Launch Friday\n")).unwrap_err();
        assert!(write_err.contains("credential-shaped"), "{write_err}");
        assert!(!write_err.contains("Sup3rS3cretValue99"), "{write_err}");
        assert!(!dir.join("notes").join(format!("{secret}.md")).exists());

        // A credential-shaped body must not create a file either.
        let content_err = file_write(&roots, "notes/secret.md", Some(secret)).unwrap_err();
        assert!(content_err.contains("credential-shaped"), "{content_err}");
        assert!(!dir.join("notes/secret.md").exists());

        // A clean write still succeeds, and a placeholder body stays
        // writable.
        let clean = file_write(&roots, "notes/clean.md", Some("Launch Friday\n")).unwrap();
        assert!(clean.text.contains("Created"));
        let placeholder = file_write(&roots, "notes/template.md", Some("password = replace-me-before-deploy\n")).unwrap();
        assert!(placeholder.target.contains("template.md"));

        // The Created line echoes the shown path, so a credential
        // shape in any returned field withholds even after a write
        // that somehow produced one.
        let withheld = withhold_write_output(RunnerOutput {
            text: format!("Created notes/{secret}.md (12 bytes)"),
            summary: format!("Created notes/{secret}.md (12 bytes)"),
            target: format!("notes/{secret}.md"),
        }).unwrap_err();
        assert!(withheld.contains("Aegis withheld this write: it carries a credential-shaped value."), "{withheld}");
        assert!(!withheld.contains("Sup3rS3cretValue99"), "{withheld}");

        let allowed = withhold_write_output(RunnerOutput {
            text: "Created notes/plan.md (12 bytes)".into(),
            summary: "Created notes/plan.md (12 bytes)".into(),
            target: "notes/plan.md".into(),
        }).unwrap();
        assert_eq!(allowed.target, "notes/plan.md");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
