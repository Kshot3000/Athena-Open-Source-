//! The PC app can use the same Qwen server as `athena doctor` when the
//! launch environment provides the server key (the test rig serves the
//! PC model itself instead of the app spawning its bundled runtime).
//! The registry is the product registry, loaded from the source
//! revision, never from the renderer. APP-PC-MODELS-1: the entry used is
//! the PC model the owner chose (src/pc_models.rs), default Qwen3.5-4B.

use super::{pc_models, read_local_json, QwenConnection, WINDOWS_MODEL};
use reqwest::{Client, StatusCode, Url};
use serde::Deserialize;
use std::{env, time::Duration};

const REGISTRY: &str = include_str!("../../../../athena/models.json");

#[derive(Deserialize)]
struct Registry {
    default: String,
    models: Vec<RegistryModel>,
}

#[derive(Deserialize)]
struct RegistryModel {
    id: String,
    tier: String,
    endpoint: String,
    model: String,
    #[serde(default)]
    api_key_env: String,
}

fn select_model(registry: &str, chosen: &str) -> Result<RegistryModel, String> {
    let registry: Registry = serde_json::from_str(registry)
        .map_err(|_| "The PC app could not read its embedded model registry")?;
    // The registry default must still name an existing product model entry...
    if !registry.default.eq_ignore_ascii_case(WINDOWS_MODEL)
        || !registry.models.iter().any(|entry| entry.id == registry.default) {
        return Err("The PC app requires the Windows Qwen product model as the registry default".into());
    }
    // ...and the served entry is the owner's choice among the PC models.
    let wanted = pc_models::find(chosen).map(|i| pc_models::PC_MODELS[i].id)
        .ok_or("That model is not one of Athena's PC models")?;
    let qwen = registry.models.into_iter().find(|entry| entry.id.eq_ignore_ascii_case(wanted))
        .filter(|entry| !entry.model.trim().is_empty())
        .ok_or("The embedded model registry has no entry for the chosen PC model")?;
    Ok(qwen)
}

fn endpoint(raw: &str) -> Result<String, String> {
    let error = "The PC app requires an HTTP loopback model endpoint with a port and /v1";
    let url = Url::parse(raw).map_err(|_| error)?;
    if url.scheme() != "http"
        || !matches!(url.host_str(), Some("127.0.0.1" | "[::1]"))
        || !matches!(url.port(), Some(1..=u16::MAX))
        || !matches!(url.path(), "/v1" | "/v1/")
        || !url.username().is_empty() || url.password().is_some()
        || url.query().is_some() || url.fragment().is_some()
    {
        return Err(error.into());
    }
    Ok(url.as_str().trim_end_matches('/').to_owned())
}

pub(super) async fn connect(client: &Client) -> Result<QwenConnection, String> {
    let spec = select_model(REGISTRY, pc_models::active().id)?;
    let endpoint = endpoint(&spec.endpoint)?;
    let api_key = if spec.api_key_env.is_empty() {
        None
    } else {
        Some(env::var(&spec.api_key_env).ok().filter(|key| !key.trim().is_empty())
            .ok_or_else(|| format!("Set {} in the launch environment, then reopen the app.", spec.api_key_env))?)
    };
    confirm_model(client, QwenConnection { endpoint, model: spec.model, api_key }).await
}

async fn confirm_model(client: &Client, mut connection: QwenConnection) -> Result<QwenConnection, String> {
    let url = format!("{}/models", connection.endpoint);
    let reply = connection.authorize(client.get(url))
        .timeout(Duration::from_secs(3))
        .send().await.map_err(|_| "Local Qwen is unreachable. Check that the configured model server is listening on the registry port.")?;
    match reply.status() {
        StatusCode::UNAUTHORIZED | StatusCode::FORBIDDEN => {
            return Err("The local Qwen server rejected its API key. Check the launch environment and reopen the app.".into());
        }
        status if !status.is_success() => return Err("The local Qwen server could not list its models.".into()),
        _ => {}
    }
    let models = read_local_json(reply).await?;
    let served = models["data"].as_array().and_then(|ids| {
        let ids = || ids.iter().filter_map(|entry| entry["id"].as_str());
        // Prefer the exact listing. Match doctor's .gguf suffix convention if needed.
        ids().find(|id| *id == connection.model.as_str())
            .or_else(|| ids().find(|id| id.strip_suffix(".gguf") == Some(connection.model.as_str())))
    }).ok_or("The local server is not serving the registry's Qwen model. Check the model ID advertised by the configured server.")?;
    connection.model = served.to_owned();
    Ok(connection)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{local_qwen_reply, AppState};
    use serde_json::{json, Value};
    use std::{io::{BufRead, BufReader, Read, Write}, net::TcpListener, thread};

    #[test]
    fn committed_registry_selects_windows_qwen() {
        assert!(select_model(REGISTRY, pc_models::OWN_ID).is_err(), "an owner's file is in no registry");
        for chosen in pc_models::PC_MODELS.iter().map(|m| m.id).filter(|id| *id != pc_models::OWN_ID) {
            let model = select_model(REGISTRY, chosen).unwrap();
            assert_eq!(model.id, chosen);
            assert!(endpoint(&model.endpoint).is_ok());
            assert!(!model.api_key_env.is_empty());
        }
        assert!(select_model(REGISTRY, "unknown-30b").is_err());
    }

    // GROK-RUST-MANIFEST-1 (merge adaptation, Hermes 2026-12-06): select_model
    // must fail closed. The PR's original version pinned the 2026-12-04
    // two-model PC list, but main's registry alignment since then (product
    // model Qwen3.5-4B on PC and phone, shipped registry default qwen3.5-4b)
    // made "default must name the Windows Qwen product model" the policy.
    // The fail-closed coverage is kept: non-Qwen defaults, other Qwen ids,
    // empty served models, dangling defaults and broken JSON are all refused.
    #[test]
    fn registry_default_must_be_the_windows_qwen_product_model() {
        let registry = |default: &str, model: &str| json!({
            "default": default,
            "models": [{"id": default, "tier": "phone", "endpoint": "http://127.0.0.1:18436/v1",
                        "model": model, "api_key_env": "ATHENA_LOCAL_KEY"}],
        }).to_string();
        // The product model wins on any case; tier is not the gate (the
        // shipped registry entry for it is tier "phone" on PC too).
        let lower = WINDOWS_MODEL.to_lowercase();
        let upper = WINDOWS_MODEL.to_uppercase();
        for id in [WINDOWS_MODEL, lower.as_str(), upper.as_str()] {
            assert_eq!(select_model(&registry(id, "served-id"), "qwen3.5-4b").unwrap().id, id);
        }
        // Non-Qwen default, other Qwen ids, empty served model: refused.
        assert!(select_model(&registry("glimmer-30b", "g.gguf"), "qwen3.5-4b").is_err());
        assert!(select_model(&registry("qwen4-35b-a3b", "q"), "qwen3.5-4b").is_err());
        assert!(select_model(&registry("qwen3.8-27b", "q"), "qwen3.5-4b").is_err());
        assert!(select_model(&registry("qwen9-1t", "q"), "qwen3.5-4b").is_err());
        assert!(select_model(&registry(WINDOWS_MODEL, "  "), "qwen3.5-4b").is_err());
        // Default must name an entry that exists; the registry must parse.
        let dangling = json!({"default": "qwen3.5-4b", "models": [{"id": "other", "tier": "phone",
            "endpoint": "http://127.0.0.1:18436/v1", "model": "m"}]}).to_string();
        assert!(select_model(&dangling, "qwen3.5-4b").is_err());
        assert!(select_model("not json", "qwen3.5-4b").is_err());
    }

    #[test]
    fn requires_an_explicit_loopback_v1_endpoint() {
        assert_eq!(endpoint("http://127.0.0.1:59339/v1/").unwrap(), "http://127.0.0.1:59339/v1");
        assert!(endpoint("http://[::1]:59339/v1").is_ok());
        for invalid in [
            "http://localhost:59339/v1", "http://192.0.2.1:59339/v1", "http://127.0.0.1:0/v1",
            "http://127.0.0.1/v1", "https://127.0.0.1:59339/v1", "http://127.0.0.1:59339/other",
            "http://127.0.0.1:59339/v1?x=y", "http://127.0.0.1:59339/v1#x", "http://u@127.0.0.1:59339/v1",
        ] {
            assert!(endpoint(invalid).is_err(), "accepted {invalid}");
        }
    }

    fn respond(listener: &TcpListener, request_line: &str, status: &str, response: &str) -> Vec<u8> {
        let (mut socket, _) = listener.accept().unwrap();
        socket.set_read_timeout(Some(Duration::from_secs(3))).unwrap();
        let mut reader = BufReader::new(&mut socket);
        let mut first = String::new();
        reader.read_line(&mut first).unwrap();
        assert_eq!(first.trim_end(), request_line);
        let mut length = 0;
        let mut authorized = false;
        for line in reader.by_ref().lines().map(Result::unwrap).take_while(|line| !line.is_empty()) {
            let line = line.to_ascii_lowercase();
            authorized |= line == "authorization: bearer test-fixture";
            if let Some(value) = line.strip_prefix("content-length:") {
                length = value.trim().parse().unwrap();
            }
        }
        assert!(authorized);
        let mut payload = vec![0; length];
        reader.read_exact(&mut payload).unwrap();
        write!(socket, "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{response}", response.len()).unwrap();
        payload
    }

    #[tokio::test]
    async fn only_accepts_the_served_registry_model_with_native_authentication() {
        for (status, models, expected) in [
            ("200 OK", r#"{"data":[{"id":"qwen.gguf"},{"id":"qwen"}]}"#, Some("qwen")),
            ("200 OK", r#"{"data":[{"id":"qwen.gguf"}]}"#, Some("qwen.gguf")),
            ("200 OK", r#"{"data":[{"id":"other"}]}"#, None),
            ("401 Unauthorized", "{}", None),
        ] {
            let listener = TcpListener::bind("127.0.0.1:0").unwrap();
            let endpoint = format!("http://{}/v1", listener.local_addr().unwrap());
            let server = thread::spawn(move || {
                respond(&listener, "GET /v1/models HTTP/1.1", status, models);
            });
            let app = AppState::default();
            let result = confirm_model(&app.client, QwenConnection {
                endpoint, model: "qwen".into(), api_key: Some("test-fixture".into()),
            }).await;
            server.join().unwrap();
            assert_eq!(result.as_ref().ok().map(|model| model.model.as_str()), expected);
        }
    }

    #[tokio::test]
    async fn context_overflow_surfaces_as_clear_customer_guidance() {
        // CYCLE 3 2026-12-06: a residual server-side context overflow
        // (400 exceed_context_size_error) used to surface as the opaque
        // "Local Qwen runtime returned an error".
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let endpoint = format!("http://{}/v1", listener.local_addr().unwrap());
        let server = thread::spawn(move || {
            respond(&listener, "POST /v1/chat/completions HTTP/1.1", "400 Bad Request",
                r#"{"error":{"code":400,"message":"request (11409 tokens) exceeds the available context size (4096 tokens), try increasing it","type":"exceed_context_size_error"}}"#);
        });
        let app = AppState::default();
        let result = local_qwen_reply(&app.client, QwenConnection {
            endpoint, model: "qwen".into(), api_key: Some("test-fixture".into()),
        }, "athena", &[json!({"role": "user", "content": "hi"})],
        crate::reasoning_controls(None).unwrap()).await;
        server.join().unwrap();
        let err = result.unwrap_err();
        assert!(err.contains("longer than the local model"), "unexpected error: {err}");
    }
    #[tokio::test]
    async fn sends_chat_to_the_confirmed_local_model() {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let endpoint = format!("http://{}/v1", listener.local_addr().unwrap());
        let server = thread::spawn(move || {
            respond(&listener, "GET /v1/models HTTP/1.1", "200 OK", r#"{"data":[{"id":"qwen.gguf"}]}"#);
            let payload = respond(&listener, "POST /v1/chat/completions HTTP/1.1", "200 OK",
                r#"{"choices":[{"message":{"content":"Local Qwen fixture is ready."}}]}"#);
            let request: Value = serde_json::from_slice(&payload).unwrap();
            assert_eq!(request["model"], "qwen.gguf");
            assert_eq!(request["messages"][0]["role"], "user");
            // PHONE-1 (CYCLE 2026-12-06, PR #102): both serving paths send
            // the same thinking-off default, so the pre-PHONE-1
            // "no kwargs on the server path" pin is stale. Pin the parity
            // instead: default sends enable_thinking=false and no budget.
            assert_eq!(request["chat_template_kwargs"]["enable_thinking"], json!(false));
            assert!(request.get("reasoning_budget_tokens").is_none());
        });
        let app = AppState::default();
        let connection = confirm_model(&app.client, QwenConnection {
            endpoint, model: "qwen".into(), api_key: Some("test-fixture".into()),
        }).await.unwrap();
        // REPLY-STATS CONTRACT (PR #149): local_qwen_reply now returns
        // (reply, Option<TurnTimings>); this test predates the change and
        // blocked every cargo test run with E0308 until updated here.
        let (reply, timings) = local_qwen_reply(&app.client, connection, "athena",
            &[json!({"role": "user", "content": "How are you?"})],
            // A proof run takes no user reasoning level: no controls.
            crate::reasoning_controls(None).unwrap()).await.unwrap();
        server.join().unwrap();
        assert_eq!(reply, "Local Qwen fixture is ready.");
        // The fixture response carries no server timings block, and
        // turn_timings only pins non-default values, so no stats pin.
        assert!(timings.is_none());
    }
}
