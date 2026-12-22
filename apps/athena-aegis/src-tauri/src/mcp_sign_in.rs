//! CONNECT-1: signing in to a web connection, in the owner's own browser.
//!
//! OAuth 2.1 with PKCE for an app on the owner's device, as the MCP
//! specification of 2026-07-28 asks: find the service's sign-in server,
//! register Athena there, open the browser, and take the answer on an address
//! only this device can reach. Athena never sees the password.

use crate::mcp::{body, client, send, web_address};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use reqwest::Url;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener};

const MAX_DOCUMENT: usize = 256 * 1024;
const PATIENCE: Duration = Duration::from_secs(300);

#[derive(Clone, Serialize, Deserialize)]
pub(crate) struct Grant {
    pub token: String,
    refresh: Option<String>,
    /// Seconds since 1970, or 0 when the service did not say.
    until: u64,
    // The client number belongs to the server that gave it out.
    issuer: String,
    client: String,
    renew_at: String,
}
fn now() -> u64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |time| time.as_secs()) }

/// A value from a `WWW-Authenticate: Bearer key="value"` header.
fn challenge_value(challenge: &str, key: &str) -> Option<String> {
    let mut rest = challenge;
    while let Some(at) = rest.find(key) {
        let (before, after) = (&rest[..at], &rest[at + key.len()..]);
        if before.is_empty() || before.ends_with([' ', ',']) {
            if let Some(value) = after.trim_start().strip_prefix('=') {
                let value = value.trim_start();
                return Some(match value.strip_prefix('"') { Some(quoted) => quoted.split('"').next().unwrap_or("").to_owned(), None => value.split([',', ' ']).next().unwrap_or("").to_owned() });
            }
        }
        rest = after;
    }
    None
}
/// Where a sign-in may lead: HTTPS, or the same machine as the connection
/// when that is in the owner's home.
fn trusted(address: &str, server: &Url) -> Result<Url, String> {
    let url = web_address(address).map_err(|_| "The service names a sign-in address that is not safe.".to_string())?;
    if url.scheme() == "http" && url.host_str() != server.host_str() { return Err("The service names a sign-in address that is not safe.".into()); }
    Ok(url)
}
async fn document(url: Url) -> Option<Value> {
    let response = send(client().ok()?.get(url).header("accept", "application/json").header("mcp-protocol-version", "2026-07-28")).await.ok()?;
    if !response.status().is_success() { return None; }
    serde_json::from_slice(&body(response, MAX_DOCUMENT).await.ok()?).ok()
}
/// `/.well-known/<name>` for an address, with its path after it.
fn well_known(base: &Url, name: &str, path: &str) -> Url {
    let mut url = base.clone();
    url.set_path(&format!("/.well-known/{name}{}", path.trim_end_matches('/')));
    url.set_query(None); url.set_fragment(None);
    url
}
async fn first(addresses: Vec<Url>, fits: impl Fn(&Value) -> bool) -> Option<Value> {
    for url in addresses { if let Some(found) = document(url).await.filter(&fits) { return Some(found); } }
    None
}
fn origin(url: &Url) -> String { url.origin().ascii_serialization() }
/// The connection's own name for its server, as sign-in servers want it.
fn resource(url: &Url) -> String {
    let mut url = url.clone(); url.set_fragment(None);
    let text = url.to_string();
    if url.path() == "/" && url.query().is_none() { text.trim_end_matches('/').to_owned() } else { text }
}

fn secret(bytes: usize) -> Result<String, String> {
    let mut random = vec![0u8; bytes];
    getrandom::fill(&mut random).map_err(|_| "This device could not make a secure code.".to_string())?;
    Ok(URL_SAFE_NO_PAD.encode(random))
}
fn read_grant(answer: &Value, old: Option<&Grant>, issuer: &str, client: &str, renew_at: &str) -> Result<Grant, String> {
    let token = answer["access_token"].as_str().filter(|token| !token.is_empty() && token.len() < 16_000).ok_or("The service did not finish the sign-in.")?;
    Ok(Grant {
        token: token.into(), refresh: answer["refresh_token"].as_str().map(str::to_owned).or_else(|| old.and_then(|old| old.refresh.clone())),
        until: answer["expires_in"].as_u64().map_or(0, |seconds| now() + seconds), issuer: issuer.into(), client: client.into(), renew_at: renew_at.into(),
    })
}
async fn token(at: Url, form: &[(&str, &str)]) -> Result<Value, String> {
    let mut encoded = Url::parse("x:/").map_err(|_| "The sign-in could not be sent.".to_string())?;
    encoded.query_pairs_mut().extend_pairs(form);
    let request = client()?.post(at).header("accept", "application/json").header("content-type", "application/x-www-form-urlencoded").body(encoded.query().unwrap_or("").to_owned());
    let response = send(request).await?;
    if !response.status().is_success() { return Err("The service refused the sign-in.".into()); }
    serde_json::from_slice(&body(response, MAX_DOCUMENT).await?).map_err(|_| "The service's answer could not be read.".into())
}
pub(crate) async fn renew(grant: &Grant, server: &str) -> Result<Grant, String> {
    let (server, refresh) = (web_address(server)?, grant.refresh.as_deref().ok_or("The sign-in ran out.")?);
    let answer = token(trusted(&grant.renew_at, &server)?, &[("grant_type", "refresh_token"), ("refresh_token", refresh), ("client_id", &grant.client), ("resource", &resource(&server))]).await?;
    read_grant(&answer, Some(grant), &grant.issuer, &grant.client, &grant.renew_at)
}

/// `open` shows an address in the owner's browser.
pub(crate) async fn sign_in(server: &str, challenge: &str, open: impl Fn(&str) -> Result<(), String>) -> Result<Grant, String> {
    let server = web_address(server)?;
    // 1. Which sign-in server does this service trust?
    let about = match challenge_value(challenge, "resource_metadata") {
        Some(address) => document(trusted(&address, &server)?).await,
        None => first(vec![well_known(&server, "oauth-protected-resource", server.path()), well_known(&server, "oauth-protected-resource", "")], |found| found["authorization_servers"].is_array()).await,
    }.unwrap_or(Value::Null);
    if let Some(named) = about["resource"].as_str() {
        // A page about some other service must not lead the sign-in.
        if Url::parse(named).ok().is_none_or(|named| origin(&named) != origin(&server)) { return Err("The service's sign-in page is for a different address.".into()); }
    }
    let issuer = about["authorization_servers"][0].as_str().map_or_else(|| origin(&server), str::to_owned);
    let base = trusted(&issuer, &server)?;
    let path = base.path().trim_end_matches('/').to_owned();
    let mut places = vec![well_known(&base, "oauth-authorization-server", &path), well_known(&base, "openid-configuration", &path)];
    if !path.is_empty() { let mut last = base.clone(); last.set_path(&format!("{path}/.well-known/openid-configuration")); places.push(last); }
    let same = |found: &Value| found["issuer"].as_str().is_some_and(|named| named.trim_end_matches('/') == issuer.trim_end_matches('/'));
    let desk = first(places, same).await.ok_or("This service has no sign-in Athena can use. If it gives out access tokens, add one as a header instead.")?;
    let named = desk["issuer"].as_str().unwrap_or("").to_owned();
    let place = |key: &str| desk[key].as_str().ok_or_else(|| "This service's sign-in is missing a step.".to_string()).and_then(|address| trusted(address, &server));
    let (ask_at, token_at) = (place("authorization_endpoint")?, place("token_endpoint")?);
    if !desk["code_challenge_methods_supported"].as_array().is_some_and(|all| all.iter().any(|each| each == "S256")) { return Err("This service's sign-in is not safe enough for an app on your PC.".into()); }
    let register_at = place("registration_endpoint").map_err(|_| "This service does not let new apps sign in by themselves. If it gives out access tokens, add one as a header instead.".to_string())?;

    // 2. An address only this device can reach, for the answer.
    let listener = TcpListener::bind(("127.0.0.1", 0)).await.map_err(|_| "This PC would not open a place for the answer.".to_string())?;
    let back = format!("http://127.0.0.1:{}/signed-in", listener.local_addr().map_err(|_| "This PC would not open a place for the answer.".to_string())?.port());
    let response = send(client()?.post(register_at).json(&json!({ "client_name": "Athena", "redirect_uris": [back], "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"], "token_endpoint_auth_method": "none", "application_type": "native" }))).await?;
    if !response.status().is_success() { return Err("This service does not let new apps sign in by themselves. If it gives out access tokens, add one as a header instead.".into()); }
    let registered: Value = serde_json::from_slice(&body(response, MAX_DOCUMENT).await?).unwrap_or(Value::Null);
    let id = registered["client_id"].as_str().ok_or("The service did not accept Athena.")?.to_owned();

    // 3. The owner signs in at the service.
    let (state, verifier) = (secret(24)?, secret(48)?);
    let proof = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let mut page = ask_at;
    page.query_pairs_mut().append_pair("response_type", "code").append_pair("client_id", &id).append_pair("redirect_uri", &back).append_pair("state", &state)
        .append_pair("code_challenge", &proof).append_pair("code_challenge_method", "S256").append_pair("resource", &resource(&server));
    let scope = challenge_value(challenge, "scope").or_else(|| about["scopes_supported"].as_array().map(|all| all.iter().filter_map(Value::as_str).collect::<Vec<_>>().join(" "))).filter(|scope| !scope.is_empty());
    if let Some(scope) = &scope { page.query_pairs_mut().append_pair("scope", scope); }
    open(page.as_str())?;
    let code = tokio::time::timeout(PATIENCE, answer(&listener, &state, &named, desk["authorization_response_iss_parameter_supported"] == true)).await
        .map_err(|_| "Nobody signed in within five minutes.".to_string())??;

    // 4. Trade the one-time code for the key.
    let answer = token(token_at.clone(), &[("grant_type", "authorization_code"), ("code", &code), ("redirect_uri", &back), ("client_id", &id), ("code_verifier", &verifier), ("resource", &resource(&server))]).await?;
    read_grant(&answer, None, &named, &id, token_at.as_str())
}
/// Wait for the browser to come back with our own state in its address.
async fn answer(listener: &TcpListener, state: &str, issuer: &str, must_name: bool) -> Result<String, String> {
    loop {
        let (mut stream, _) = listener.accept().await.map_err(|_| "The answer did not arrive.".to_string())?;
        let mut held = Vec::new();
        let read = async { let mut part = [0u8; 2048]; while !held.windows(4).any(|gap| gap == b"\r\n\r\n") && held.len() < 16_384 { match stream.read(&mut part).await { Ok(count @ 1..) => held.extend_from_slice(&part[..count]), _ => break } } };
        let _ = tokio::time::timeout(Duration::from_secs(5), read).await;
        let line = String::from_utf8_lossy(&held).lines().next().unwrap_or("").to_owned();
        let asked = line.strip_prefix("GET ").and_then(|rest| rest.split(' ').next()).and_then(|path| Url::parse(&format!("http://127.0.0.1{path}")).ok()).filter(|url| url.path() == "/signed-in");
        let value = |key: &str| asked.as_ref().and_then(|url| url.query_pairs().find(|(name, _)| name == key).map(|(_, value)| value.into_owned()));
        // Anything without our state is not the answer to our question.
        let ours = value("state").as_deref() == Some(state);
        let result = if !ours { None } else if value("iss").map_or(must_name, |named| named != issuer) { Some(Err("The answer came from a different sign-in server.".to_string())) }
            else { Some(value("code").ok_or_else(|| "You did not allow it, so nothing was connected.".to_string())) };
        let words = match &result { None => "Nothing to see here.", Some(Ok(_)) => "Athena is connected. You can close this page.", Some(Err(_)) => "Athena was not connected. You can close this page." };
        let page = format!("<!doctype html><meta charset=utf-8><title>Athena</title><body style=\"margin:0;min-height:100vh;display:grid;place-items:center;background:#071a2c;color:#f3e3c0;font:24px Georgia,serif\"><p>{words}</p>");
        let _ = stream.write_all(format!("HTTP/1.1 {}\r\ncontent-type: text/html\r\ncontent-length: {}\r\ncache-control: no-store\r\nreferrer-policy: no-referrer\r\nconnection: close\r\n\r\n{page}", if result.is_some() { "200 OK" } else { "404 Not Found" }, page.len()).as_bytes()).await;
        let _ = stream.shutdown().await;
        if let Some(result) = result { return result; }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_the_challenge() {
        let header = r#"Bearer realm="x", resource_metadata="https://a.example/.well-known/oauth-protected-resource", scope="read write""#;
        assert_eq!(challenge_value(header, "resource_metadata").unwrap(), "https://a.example/.well-known/oauth-protected-resource");
        assert_eq!(challenge_value(header, "scope").unwrap(), "read write");
        assert_eq!(challenge_value("Bearer", "scope"), None);
        assert_eq!(challenge_value("Bearer xscope=no, scope=yes", "scope").unwrap(), "yes");
    }

    #[test]
    fn a_sign_in_never_leads_to_an_unsafe_address() {
        let (web, home) = (Url::parse("https://mcp.example/x").unwrap(), Url::parse("http://192.168.1.4:8123/mcp").unwrap());
        assert!(trusted("https://login.example", &web).is_ok());
        for bad in ["http://login.example", "http://127.0.0.1/x", "file:///etc/passwd", "javascript:1", "https://me:pw@login.example"] { assert!(trusted(bad, &web).is_err(), "{bad}"); }
        assert!(trusted("http://192.168.1.4:8123/auth", &home).is_ok());
        assert!(trusted("http://192.168.1.9/auth", &home).is_err());
        assert_eq!(resource(&Url::parse("https://mcp.example/").unwrap()), "https://mcp.example");
        assert_eq!(resource(&Url::parse("https://mcp.example/mcp").unwrap()), "https://mcp.example/mcp");
        assert_eq!(well_known(&web, "oauth-protected-resource", web.path()).as_str(), "https://mcp.example/.well-known/oauth-protected-resource/x");
    }
}
