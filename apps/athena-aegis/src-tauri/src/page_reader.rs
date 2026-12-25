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
//!
//! PAGE-WATCH-1: a shop says its price and whether it has the thing in stock
//! in a block meant for programs (schema.org "Offer"). That is taken along,
//! because the words of a shop page name many prices.
//!
//! SITE-READ-1: the addresses a page links to on its own site, and the pages
//! a site lists in its sitemap, for reading a whole site the owner named.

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
    /// What a shop page says about the one thing it sells.
    pub offer: Option<Offer>,
    /// Pages of the same site it links to, only when they were asked for.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub links: Vec<String>,
}

#[derive(Serialize, Debug, PartialEq, Clone)]
pub struct Offer {
    pub price: Option<f64>,
    pub currency: String,
    pub in_stock: Option<bool>,
}

pub async fn read_page(raw: &str) -> Result<Page, String> { fetch(raw, false).await.and_then(Fetched::page) }
/// The same page, with the pages of its site that it links to.
pub async fn read_page_with_links(raw: &str) -> Result<Page, String> { fetch(raw, true).await.and_then(Fetched::page) }

const PAGES: [&str; 3] = ["text/html", "application/xhtml+xml", "text/plain"];
const LISTS: [&str; 3] = ["application/xml", "text/xml", "text/plain"];

struct Fetched { url: reqwest::Url, kind: String, markup: String, links: bool }
impl Fetched {
    fn page(self) -> Result<Page, String> {
        let plain = self.kind == "text/plain";
        let (title, text) = if plain { (String::new(), self.markup.clone()) } else { readable(&self.markup) };
        let mut page = finish(&title, &text, self.url.as_str())?;
        if !plain {
            page.offer = offer(&self.markup);
            if self.links { page.links = links(&self.markup, &self.url); }
        }
        Ok(page)
    }
}
async fn fetch(raw: &str, links: bool) -> Result<Fetched, String> { fetch_kind(raw, &PAGES, links).await }

async fn fetch_kind(raw: &str, kinds: &[&str], links: bool) -> Result<Fetched, String> {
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
        if !kinds.contains(&kind.as_str()) {
            return Err("That address is not a readable web page.".into());
        }
        let mut body: Vec<u8> = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(|_| "The page stopped partway.".to_string())? {
            body.extend_from_slice(&chunk);
            // A long page is read as far as the cap; its start is still true.
            if body.len() > MAX_PAGE { body.truncate(MAX_PAGE); break; }
        }
        if body.iter().take(8192).any(|&b| b == 0) { return Err("That page is not text.".into()); }
        return Ok(Fetched { url, kind, markup: String::from_utf8_lossy(&body).into_owned(), links });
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
    Ok(Page { title: title.chars().take(200).collect(), text: kept, url: url.to_owned(), withheld, offer: None, links: Vec::new() })
}

// ── PAGE-WATCH-1: the offer of a shop page ────────────────────
/// The one offer a page describes for programs. A page with several things to
/// buy, such as a list of results, has none: which one would be a guess.
pub fn offer(markup: &str) -> Option<Offer> {
    let lower = markup.to_ascii_lowercase();
    let (mut at, mut found) = (0, Vec::new());
    while let Some(open) = lower[at..].find("<script") {
        let start = at + open;
        let body = tag_end(markup, start + 7);
        let end = lower[body..].find("</script").map_or(markup.len(), |i| body + i);
        if lower[start..body].contains("application/ld+json") {
            if let Ok(value) = serde_json::from_str::<serde_json::Value>(markup[body..end].trim()) { products(&value, &mut found, 0); }
        }
        at = end.max(start + 7);
    }
    match found.as_slice() { [only] => Some(only.clone()), _ => None }
}

fn products(value: &serde_json::Value, found: &mut Vec<Offer>, depth: usize) {
    if depth > 8 || found.len() > 1 { return; }
    match value {
        serde_json::Value::Array(all) => all.iter().for_each(|each| products(each, found, depth + 1)),
        serde_json::Value::Object(map) => {
            let is = |name: &str| match &map.get("@type") {
                Some(serde_json::Value::String(kind)) => kind == name,
                Some(serde_json::Value::Array(kinds)) => kinds.iter().any(|kind| kind == name),
                _ => false,
            };
            if is("Product") || is("ProductGroup") {
                if let Some(offer) = map.get("offers").and_then(one_offer) { found.push(offer); }
            } else if let Some(inner) = map.get("@graph").or_else(|| map.get("mainEntity")) { products(inner, found, depth + 1); }
        }
        _ => {}
    }
}

/// Several sizes or sellers count as one offer at the lowest price, and as in
/// stock when any of them is.
fn one_offer(value: &serde_json::Value) -> Option<Offer> {
    let all: Vec<&serde_json::Value> = match value { serde_json::Value::Array(all) => all.iter().collect(), one => vec![one] };
    let number = |value: &serde_json::Value| value.as_f64().or_else(|| value.as_str().and_then(|text| text.trim().replace(',', "").parse().ok())).filter(|n: &f64| n.is_finite() && *n > 0.0);
    let price = all.iter().filter_map(|each| ["price", "lowPrice"].iter().find_map(|key| number(&each[*key]))
        .or_else(|| match &each["priceSpecification"] { serde_json::Value::Array(more) => more.iter().find_map(|one| number(&one["price"])), one => number(&one["price"]) }))
        .fold(None, |low: Option<f64>, n| Some(low.map_or(n, |low| low.min(n))));
    let stock: Vec<bool> = all.iter().filter_map(|each| {
        let said = each["availability"].as_str()?.rsplit('/').next()?.to_ascii_lowercase();
        match said.as_str() {
            "instock" | "limitedavailability" | "onlineonly" | "instoreonly" => Some(true),
            "outofstock" | "soldout" | "discontinued" | "backorder" | "preorder" | "presale" | "madetoorder" | "reserved" => Some(false),
            _ => None,
        }
    }).collect();
    let currency = all.iter().find_map(|each| each["priceCurrency"].as_str().or_else(|| each["priceSpecification"]["priceCurrency"].as_str()))
        .filter(|code| code.len() == 3 && code.chars().all(|c| c.is_ascii_alphabetic())).unwrap_or("").to_ascii_uppercase();
    let in_stock = if stock.is_empty() { None } else { Some(stock.contains(&true)) };
    (price.is_some() || in_stock.is_some()).then_some(Offer { price, currency, in_stock })
}

// ── SITE-READ-1: the pages of one site ────────────────────────
const MAX_LINKS: usize = 400;
const FILES: [&str; 26] = [".jpg", ".jpeg", ".png", ".gif", ".webp", ".svg", ".ico", ".css", ".js", ".json", ".xml", ".zip", ".gz", ".dmg", ".exe",
    ".mp4", ".mp3", ".mov", ".woff", ".woff2", ".pdf", ".docx", ".xlsx", ".pptx", ".rss", ".atom"];

/// "www.example.com" and "example.com" are one site; "shop.example.com" is another.
fn site_of(url: &reqwest::Url) -> &str { let host = url.host_str().unwrap_or(""); host.strip_prefix("www.").unwrap_or(host) }

/// An address on the same site that is a page, without the place inside it.
fn page_of(home: &reqwest::Url, raw: &str) -> Option<String> {
    let mut url = home.join(decode(raw).trim()).ok()?;
    url.set_fragment(None);
    let path = url.path().to_ascii_lowercase();
    if url.scheme() != "https" || url.port().is_some() || !url.username().is_empty() || url.password().is_some() || site_of(&url) != site_of(home) || url.as_str().len() > 500
        || FILES.iter().any(|end| path.ends_with(end)) || screen_fetch_url(url.as_str()).is_err() { return None; }
    Some(url.into())
}

fn links(markup: &str, home: &reqwest::Url) -> Vec<String> {
    let lower = markup.to_ascii_lowercase();
    let (mut out, mut at): (Vec<String>, usize) = (Vec::new(), 0);
    while let Some(open) = lower[at..].find("<a") {
        let start = at + open;
        let end = tag_end(markup, start + 2);
        at = end;
        if !lower[start + 2..].starts_with(|c: char| c.is_ascii_whitespace()) { continue; }
        let tag = &markup[start..end];
        let Some(href) = attribute(tag, &lower[start..end], "href") else { continue };
        if let Some(url) = page_of(home, href) { if !out.contains(&url) { out.push(url); } }
        if out.len() == MAX_LINKS { break; }
    }
    out
}

fn attribute<'a>(tag: &'a str, lower: &str, name: &str) -> Option<&'a str> {
    let mut at = 0;
    while let Some(i) = lower[at..].find(name) {
        let from = at + i;
        at = from + name.len();
        if !lower[..from].ends_with(|c: char| c.is_ascii_whitespace()) { continue; }
        let Some(rest) = tag[at..].trim_start().strip_prefix('=').map(str::trim_start) else { continue };
        return Some(match rest.chars().next()? {
            quote @ ('"' | '\'') => rest[1..].split(quote).next()?,
            _ => rest.split(|c: char| c.is_ascii_whitespace() || c == '>').next()?,
        });
    }
    None
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Site {
    /// The pages its sitemap lists, at most a few hundred.
    pub pages: Vec<String>,
    /// Paths its robots.txt asks programs to leave alone.
    pub closed: Vec<String>,
}

/// What a site says about itself to programs: its robots.txt and sitemap. A
/// site without them is an empty answer, not an error.
pub async fn site_map(raw: &str) -> Result<Site, String> {
    let home = reqwest::Url::parse(screen_fetch_url(raw)?).map_err(|_| "That is no address of a website.".to_string())?;
    let at = |path: &str| home.join(path).map(String::from).map_err(|_| "That is no address of a website.".to_string());
    let robots = fetch_kind(&at("/robots.txt")?, &["text/plain"], false).await.map(|got| got.markup).unwrap_or_default();
    // Being offline must be said, and not look like a site without a map.
    crate::went_online::allowed()?;
    let (closed, mut maps) = robots_rules(&robots);
    maps.retain(|map| reqwest::Url::parse(map).is_ok_and(|url| site_of(&url) == site_of(&home)));
    if maps.is_empty() { maps.push(at("/sitemap.xml")?); }
    let (mut pages, mut read, mut next) = (Vec::new(), 0, 0);
    // A sitemap may be a list of sitemaps. A handful is plenty for one reading.
    while next < maps.len() && read < 4 && pages.len() < MAX_LINKS {
        let map = maps[next].clone();
        next += 1; read += 1;
        let Ok(got) = fetch_kind(&map, &LISTS, false).await else { continue };
        let index = got.markup.contains("<sitemapindex");
        for loc in locations(&got.markup) {
            if index { if maps.len() < 12 && reqwest::Url::parse(&loc).is_ok_and(|url| site_of(&url) == site_of(&home)) { maps.push(loc); } }
            else if let Some(url) = page_of(&home, &loc) { if pages.len() < MAX_LINKS && !pages.contains(&url) { pages.push(url); } }
        }
    }
    Ok(Site { pages, closed })
}

fn locations(xml: &str) -> Vec<String> {
    xml.split("<loc>").skip(1).filter_map(|rest| rest.split("</loc>").next()).map(|url| decode(url.trim()).trim_start_matches("<![CDATA[").trim_end_matches("]]>").trim().to_owned()).take(MAX_LINKS * 4).collect()
}

/// (paths closed to every program or to her by name, sitemaps).
fn robots_rules(text: &str) -> (Vec<String>, Vec<String>) {
    let (mut all, mut hers, mut maps): (Vec<String>, Option<Vec<String>>, Vec<String>) = (Vec::new(), None, Vec::new());
    let (mut to_all, mut to_her, mut naming) = (false, false, false);
    for line in text.lines().take(2000) {
        let Some((key, value)) = line.split('#').next().unwrap_or("").split_once(':') else { continue };
        let (key, value) = (key.trim().to_ascii_lowercase(), value.trim());
        match key.as_str() {
            "sitemap" => maps.push(value.to_owned()),
            "user-agent" => {
                if !naming { (to_all, to_her) = (false, false); }
                naming = true;
                to_all |= value == "*";
                if value.to_ascii_lowercase().contains("athena") { to_her = true; hers.get_or_insert_with(Vec::new); }
            }
            _ => {
                naming = false;
                if key == "disallow" && !value.is_empty() && value.len() < 200 {
                    if to_her { hers.get_or_insert_with(Vec::new).push(value.to_owned()); }
                    if to_all && all.len() < 500 { all.push(value.to_owned()); }
                }
            }
        }
    }
    (hers.unwrap_or(all), maps)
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
    fn a_shop_page_says_its_price_and_stock() {
        let one = r#"<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Product"],"name":"Pan","offers":[{"@type":"Offer","price":"1,089.50","priceCurrency":"usd","availability":"https://schema.org/OutOfStock"},{"price":95,"availability":"http://schema.org/InStock"}]}]}</script>"#;
        assert_eq!(offer(one), Some(Offer { price: Some(95.0), currency: "USD".into(), in_stock: Some(true) }));
        let low = r#"<SCRIPT type='application/ld+json'>[{"@type":"Product","offers":{"@type":"AggregateOffer","lowPrice":"19.99"}}]</SCRIPT>"#;
        assert_eq!(offer(low).unwrap().price, Some(19.99));
        assert_eq!(offer(&format!("{one}{low}")), None, "two products: neither is meant");
        assert_eq!(offer("<script type=\"application/ld+json\">{broken</script><script>1<2"), None);
        assert_eq!(offer("<p>$5</p>"), None);
    }

    #[test]
    fn links_stay_on_the_site_and_are_pages() {
        let home = reqwest::Url::parse("https://www.example.com/docs/start").unwrap();
        let page = "<a href=\"next?a=1&amp;b=2#top\">n</a><a class=x href='/about'>a</a><a href=https://example.com/plain>p</a><a href=\"https://shop.example.com/\">s</a>\
            <a href=\"https://evil.example/\">e</a><a href=\"/x.zip\">z</a><a href=\"mailto:kim\">m</a><a href=\"http://example.com/\">h</a><article href=\"/no\"><a data-href=\"/no\">x</a><a href=\"/about#team\">again</a>";
        assert_eq!(links(page, &home), ["https://www.example.com/docs/next?a=1&b=2", "https://www.example.com/about", "https://example.com/plain"]);
    }

    #[test]
    fn robots_and_sitemaps_are_read() {
        let (closed, maps) = robots_rules("User-agent: Googlebot\nDisallow: /g\n\nUser-agent: Other\nUser-agent: *\nDisallow: /private # keep out\nDisallow:\nSitemap: https://example.com/map.xml\nUser-agent: Bing\nDisallow: /b");
        assert_eq!((closed, maps), (vec!["/private".to_string()], vec!["https://example.com/map.xml".to_string()]));
        assert_eq!(robots_rules("User-agent: *\nDisallow: /\nUser-agent: Athena-Aegis\nDisallow: /hers").0, ["/hers"]);
        assert_eq!(locations("<urlset><url><loc> https://example.com/a?x=1&amp;y=2 </loc></url><url><loc><![CDATA[https://example.com/b]]></loc></url>"), ["https://example.com/a?x=1&y=2", "https://example.com/b"]);
    }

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
