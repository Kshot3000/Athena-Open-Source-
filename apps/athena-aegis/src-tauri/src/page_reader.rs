//! LONG-JOBS-1: the readable words of one public web page.
//!
//! `web_fetch` returns the first 24 KB of raw markup, which on most
//! modern sites is still inside <head>. A long job needs the article, so
//! this reads the whole page (up to 3 MB), takes the text out here, and
//! returns only that: no markup, script, link or image reaches the
//! renderer.
//!
//! The network rules are the ones in tool_runner.rs. A redirect is
//! followed at most four times, and every hop goes through plan_fetch
//! again, so it cannot lead to a private address, another scheme or a
//! different port. Credential-shaped paragraphs are dropped and counted.

use crate::tool_runner::{fetch_status_error, plan_fetch, screen_fetch_url};
use serde::Serialize;
use std::time::Duration;

const MAX_PAGE: usize = 3 * 1024 * 1024;
const MAX_TEXT: usize = 60 * 1024;
const MAX_REDIRECTS: usize = 4;

#[derive(Serialize, Debug, PartialEq)]
pub struct Page {
    pub title: String,
    pub text: String,
    /// Where the page really was, after any redirect.
    pub url: String,
    /// Paragraphs Aegis dropped because they looked like credentials.
    pub withheld: usize,
}

pub async fn read_page(raw: &str) -> Result<Page, String> {
    let mut address = screen_fetch_url(raw)?.to_owned();
    for _ in 0..=MAX_REDIRECTS {
        let planned = address.clone();
        let (url, host, addrs) = tokio::task::spawn_blocking(move || plan_fetch(&planned))
            .await.map_err(|_| "The page read was interrupted.".to_string())??;
        let client = reqwest::Client::builder()
            .no_proxy()
            .redirect(reqwest::redirect::Policy::none())
            .resolve_to_addrs(&host, &addrs)
            .connect_timeout(Duration::from_secs(5))
            .timeout(Duration::from_secs(20))
            .user_agent("Athena-Aegis/0.1")
            .build().map_err(|_| "Athena could not start the page read.".to_string())?;
        crate::went_online::leaving(&url)?;
        let mut response = client.get(url.clone()).header("Accept", "text/html,text/plain;q=0.9")
            .send().await.map_err(|_| "The page did not answer.".to_string())?;
        let status = response.status().as_u16();
        if (300..400).contains(&status) {
            let next = response.headers().get(reqwest::header::LOCATION).and_then(|v| v.to_str().ok())
                .and_then(|to| url.join(to).ok()).ok_or("The page redirected to nowhere.")?;
            address = screen_fetch_url(next.as_str())?.to_owned();
            continue;
        }
        if let Some(error) = fetch_status_error(status) { return Err(error); }
        let kind = response.headers().get(reqwest::header::CONTENT_TYPE).and_then(|v| v.to_str().ok())
            .unwrap_or("").split(';').next().unwrap_or("").trim().to_ascii_lowercase();
        if !["text/html", "application/xhtml+xml", "text/plain"].contains(&kind.as_str()) {
            return Err("That address is not a readable web page.".into());
        }
        let mut body: Vec<u8> = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|_| "The page stopped partway.".to_string())? {
            body.extend_from_slice(&chunk);
            // A long page is read as far as the cap; its start is still true.
            if body.len() > MAX_PAGE { body.truncate(MAX_PAGE); break; }
        }
        if body.iter().take(8192).any(|&b| b == 0) { return Err("That page is not text.".into()); }
        let markup = String::from_utf8_lossy(&body);
        let (title, text) = if kind == "text/plain" { (String::new(), markup.into_owned()) } else { readable(&markup) };
        return finish(&title, &text, url.as_str());
    }
    Err("The page redirected too many times.".into())
}

fn finish(title: &str, text: &str, url: &str) -> Result<Page, String> {
    let mut kept = String::new();
    let mut withheld = 0;
    for line in text.lines().map(str::trim).filter(|line| !line.is_empty()) {
        if crate::native_aegis::contains_secret_shape(line) { withheld += 1; continue; }
        if kept.len() + line.len() + 1 > MAX_TEXT { break; }
        kept.push_str(line);
        kept.push('\n');
    }
    // Lines that are clean apart can still join into something that is not.
    if crate::native_aegis::contains_secret_shape(&kept) || crate::native_aegis::contains_secret_shape(title) {
        return Err("Aegis withheld this page: it carries a credential-shaped value.".into());
    }
    if kept.trim().is_empty() { return Err("That page has no readable text without running its scripts.".into()); }
    Ok(Page { title: title.chars().take(200).collect(), text: kept, url: url.to_owned(), withheld })
}

/// Everything inside these is machinery or navigation, not the article.
const SKIP: [&str; 17] = ["script", "style", "noscript", "svg", "template", "iframe", "object", "nav", "footer", "aside",
    "form", "button", "select", "textarea", "canvas", "video", "audio"];
/// The text inside these is not markup, so a "<" in them opens nothing.
const RAW: [&str; 3] = ["script", "style", "textarea"];
const BREAKS: [&str; 24] = ["p", "div", "br", "li", "ul", "ol", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "table", "section",
    "article", "main", "header", "blockquote", "pre", "dt", "dd", "figcaption", "hr"];

/// (title, text) of a page. The words inside <article> or <main> are
/// used when there are enough of them; otherwise the whole body is.
pub fn readable(markup: &str) -> (String, String) {
    let lower = markup.to_ascii_lowercase();
    let (mut title, mut all, mut core) = (String::new(), String::new(), String::new());
    let (mut skip, mut inside, mut at): (Vec<&str>, usize, usize) = (Vec::new(), 0, 0);
    let mut in_title = false;
    while at < markup.len() {
        let open = markup[at..].find('<').map_or(markup.len(), |i| at + i);
        if open > at {
            let words = decode(&markup[at..open]);
            if in_title { title.push_str(&words); }
            else if skip.is_empty() {
                all.push_str(&words);
                if inside > 0 { core.push_str(&words); }
            }
        }
        if open == markup.len() { break; }
        if lower[open..].starts_with("<!--") {
            at = lower[open + 4..].find("-->").map_or(markup.len(), |i| open + 4 + i + 3);
            continue;
        }
        let named = &lower[open + 1..];
        let closing = named.starts_with('/');
        let name_at = open + 1 + usize::from(closing);
        let name_len = lower[name_at..].find(|c: char| !c.is_ascii_alphanumeric()).unwrap_or(lower.len() - name_at);
        let name = &lower[name_at..name_at + name_len];
        // "<" that opens no tag, as in "a < b".
        if name.is_empty() && !named.starts_with(['!', '?']) {
            if skip.is_empty() && !in_title { all.push('<'); if inside > 0 { core.push('<'); } }
            at = open + 1;
            continue;
        }
        let end = tag_end(markup, name_at + name_len);
        let empty = markup[..end].ends_with("/>");
        if RAW.contains(&name) && !closing && !empty {
            let close = format!("</{name}");
            at = lower[end..].find(&close).map_or(markup.len(), |i| tag_end(markup, end + i + close.len()));
            continue;
        }
        at = end;
        if name == "title" && skip.is_empty() && (closing || title.is_empty()) { in_title = !closing; }
        if let Some(kind) = SKIP.iter().find(|kind| **kind == name) {
            if !closing && !empty { skip.push(kind); }
            // A page that never closes its <nav> must not lose the article.
            else if let Some(i) = skip.iter().rposition(|held| held == kind) { skip.truncate(i); }
        }
        if name == "article" || name == "main" {
            if closing { inside = inside.saturating_sub(1); } else { inside += 1; skip.clear(); }
        }
        if BREAKS.contains(&name) { all.push('\n'); if inside > 0 { core.push('\n'); } }
        else if name == "td" || name == "th" { all.push(' '); if inside > 0 { core.push(' '); } }
    }
    let (all, core) = (tidy(&all), tidy(&core));
    (tidy(&title).replace('\n', " "), if core.len() >= 600 { core } else { all })
}

/// The byte after a tag's ">", which a quoted attribute may contain.
fn tag_end(markup: &str, from: usize) -> usize {
    let mut quote = None;
    for (i, c) in markup[from..].char_indices() {
        match (quote, c) {
            (None, '>') => return from + i + 1,
            (None, '"' | '\'') => quote = Some(c),
            (Some(q), c) if q == c => quote = None,
            // A stray quote must not swallow the rest of the page.
            (Some(_), '<') if i > 4096 => return from + i,
            _ => {}
        }
    }
    markup.len()
}

fn tidy(text: &str) -> String {
    text.lines().map(|line| line.split_whitespace().collect::<Vec<_>>().join(" "))
        .filter(|line| !line.is_empty()).collect::<Vec<_>>().join("\n")
}

fn decode(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(at) = rest.find('&') {
        out.push_str(&rest[..at]);
        rest = &rest[at..];
        let found = rest[1..].find(';').filter(|end| *end > 0 && *end <= 10).and_then(|end| entity(&rest[1..=end]).map(|c| (c, end + 2)));
        match found {
            Some((c, used)) => { out.push(c); rest = &rest[used..]; }
            None => { out.push('&'); rest = &rest[1..]; }
        }
    }
    out.push_str(rest);
    out
}

fn entity(name: &str) -> Option<char> {
    if let Some(code) = name.strip_prefix('#') {
        let number = match code.strip_prefix(['x', 'X']) { Some(hex) => u32::from_str_radix(hex, 16), None => code.parse() }.ok()?;
        return Some(char::from_u32(number).filter(|c| !c.is_control()).unwrap_or(' '));
    }
    Some(match name {
        "amp" => '&', "lt" => '<', "gt" => '>', "quot" => '"', "apos" => '\'', "nbsp" => ' ',
        "ndash" => '–', "mdash" => '—', "hellip" => '…', "lsquo" => '‘', "rsquo" => '’', "ldquo" => '“', "rdquo" => '”',
        "euro" => '€', "pound" => '£', "yen" => '¥', "cent" => '¢', "deg" => '°', "times" => '×', "copy" => '©', "reg" => '®',
        "trade" => '™', "middot" => '·', "bull" => '•', "eacute" => 'é', "frac12" => '½',
        _ => return None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn takes_the_article_and_leaves_the_machinery() {
        let filler = "Riders in the test covered the same hilly loop twice. ".repeat(14);
        let page = format!("<html><head><title>E-bikes &amp; hills</title><style>p>a{{}}</style></head><body><nav><a>Home</a><nav>More</nav></nav>\
            <script>if (a < b) document.write('</p>nope')</script><!-- <p>hidden</p> --><main><h1>Range</h1><p data-x=\"a>b\">It went 48&nbsp;miles&#8212;twice.</p>\
            <p>{filler}</p><aside>Subscribe</aside><table><tr><td>Price</td><td>$1,299</td></tr></table></main><footer>Cookies</footer></body></html>");
        let (title, text) = readable(&page);
        assert_eq!(title, "E-bikes & hills");
        assert!(text.starts_with("Range\nIt went 48 miles—twice.\nRiders"), "{text}");
        assert!(text.contains("Price $1,299"));
        for gone in ["Home", "More", "nope", "hidden", "Subscribe", "Cookies", "<"] { assert!(!text.contains(gone), "{gone}"); }
    }

    #[test]
    fn broken_markup_still_reads() {
        assert_eq!(readable("<nav><a>Menu</a><article><p>5 < 6 &bogus; ok").1, "Menu5 < 6 &bogus; ok".replacen("Menu", "", 1));
        assert_eq!(readable("plain words").1, "plain words");
        assert_eq!(readable("<p>caf\u{e9} \u{1F600}<br>two<").1, "caf\u{e9} \u{1F600}\ntwo<");
        assert_eq!(readable("<script>never closed").1, "");
        assert_eq!(readable("<p title=\"never closed").1, "");
    }

    #[test]
    fn credential_shaped_lines_are_dropped_and_counted() {
        let secret = format!("key sk-{}", "a1B2".repeat(12));
        let page = finish("T", &format!("Good line\n{secret}\nAnother"), "https://example.com/").unwrap();
        assert_eq!((page.text.as_str(), page.withheld), ("Good line\nAnother\n", 1));
        assert!(finish("T", " \n ", "https://example.com/").is_err());
        assert!(finish("T", &"word ".repeat(20_000).replace("word word", "word\nword"), "https://example.com/").unwrap().text.len() <= MAX_TEXT);
    }

    #[test]
    fn a_local_address_is_refused_before_any_request() {
        let run = |address: &str| tauri::async_runtime::block_on(read_page(address)).unwrap_err();
        assert!(run("http://example.com/").contains("HTTPS only"));
        assert!(run("https://127.0.0.1/").contains("IP-literal"));
        assert!(run("https://localhost/").contains("local"));
    }
}
