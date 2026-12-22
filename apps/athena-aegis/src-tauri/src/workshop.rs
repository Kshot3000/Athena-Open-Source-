//! WORKSHOP-1: the sandbox for apps and scripts Athena writes.
//!
//! Her code runs in a frame of its own origin, which holds nothing: no Tauri
//! commands, no files, no chats. The policy below lets that frame load its
//! own Python runtime and nothing else, so code in it cannot reach the
//! internet. The page beside this file starts and stops the code; the app
//! talks to it with messages only (ui/workshop-sandbox.mjs).

use tauri::http::{header, Response, StatusCode};

const FRAME: &str = include_str!("workshop_frame.html");
/// The frame's own address: workshop://localhost, or http://workshop.localhost
/// where a web view needs http (Windows, Android).
pub const POLICY: &str = "default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob: workshop: http://workshop.localhost; worker-src blob:; connect-src workshop: http://workshop.localhost; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'; webrtc 'block'; sandbox allow-scripts allow-forms";
/// Python (Pyodide), the only files the frame can load.
const PYTHON: &[(&str, &str)] = &[
    ("pyodide.mjs", "text/javascript"), ("pyodide.asm.mjs", "text/javascript"), ("pyodide.asm.wasm", "application/wasm"),
    ("python_stdlib.zip", "application/zip"), ("pyodide-lock.json", "application/json"),
];

/// Answer one request from the frame. `asset` reads a file of the app.
pub fn serve(path: &str, asset: impl Fn(String) -> Option<Vec<u8>>) -> Response<Vec<u8>> {
    let found = if path == "/" { Some(("text/html; charset=utf-8", FRAME.as_bytes().to_vec())) } else {
        path.strip_prefix("/python/").and_then(|name| PYTHON.iter().find(|(known, _)| *known == name))
            .and_then(|(name, kind)| Some((*kind, asset(format!("vendor/pyodide/{name}"))?)))
    };
    let (status, kind, body) = match found {
        Some((kind, body)) => (StatusCode::OK, kind, body),
        None => (StatusCode::NOT_FOUND, "text/plain", Vec::new()),
    };
    let mut answer = Response::new(body);
    *answer.status_mut() = status;
    let headers = answer.headers_mut();
    for (name, value) in [
        (header::CONTENT_TYPE, kind), (header::CONTENT_SECURITY_POLICY, POLICY), (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
        (header::REFERRER_POLICY, "no-referrer"),
        // The sandboxed frame has no origin of its own to name.
        (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
    ] { headers.insert(name, header::HeaderValue::from_static(value)); }
    answer
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serves_its_page_and_python_and_nothing_else_of_the_app() {
        let asset = |path: String| Some(path.into_bytes());
        let page = serve("/", asset);
        assert_eq!(page.status(), 200);
        assert_eq!(page.headers()["content-security-policy"], POLICY);
        assert_eq!(serve("/python/pyodide.asm.wasm", asset).body(), b"vendor/pyodide/pyodide.asm.wasm");
        assert_eq!(serve("/python/pyodide.asm.wasm", asset).headers()["content-type"], "application/wasm");
        for path in ["/app.js", "/index.html", "/python/", "/python/../../app.js", "/python/LICENSE", "//", ""] {
            assert_eq!(serve(path, asset).status(), 404, "{path}");
        }
        assert_eq!(serve("/python/pyodide.mjs", |_| None).status(), 404);
    }

    #[test]
    fn the_policy_names_no_other_place() {
        for word in POLICY.replace(';', " ").split_whitespace() {
            assert!(!word.contains("://") || word == "http://workshop.localhost", "{word}");
            assert!(word != "*" && word != "https:" && word != "'unsafe-eval'" && word != "allow-same-origin" && !word.starts_with("allow-top") && word != "allow-popups", "{word}");
        }
    }
}
