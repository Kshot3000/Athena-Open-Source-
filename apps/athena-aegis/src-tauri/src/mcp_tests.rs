use super::*;
use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::TcpListener};

fn wanted(more: Value) -> Wanted {
    let mut all = json!({ "name": "Notes" });
    for (key, value) in more.as_object().unwrap() { all[key] = value.clone(); }
    serde_json::from_value(all).unwrap()
}

#[test]
fn a_connection_is_a_program_or_a_safe_address() {
    let check = |more| checked(wanted(more), "id".into());
    assert!(check(json!({ "command": "npx", "args": ["-y", "server"], "env": { "API_KEY": "x" } })).is_ok());
    for fine in ["https://mcp.example.com/mcp", "http://localhost:3000/mcp", "http://192.168.1.20:8123/api/mcp", "http://homeassistant.local:8123/api/mcp"] { assert!(check(json!({ "url": fine })).is_ok(), "{fine}"); }
    for bad in ["http://mcp.example.com/mcp", "ftp://a.example", "https://me:pw@a.example/", "nonsense", "http://8.8.8.8/"] { assert!(check(json!({ "url": bad })).is_err(), "{bad}"); }
    for bad in [json!({}), json!({ "name": "", "command": "x" }), json!({ "command": "a\nb" }), json!({ "command": "a", "env": { "A B": "x" } }), json!({ "url": "https://a.example", "headers": { "Host": "x" } }),
        json!({ "url": "https://a.example", "headers": { "mcp-method": "x" } }), json!({ "url": "https://a.example", "headers": { "X-Key": "a\r\nb: c" } })] { assert!(check(bad.clone()).is_err(), "{bad}"); }
}

#[test]
fn the_screen_learns_names_and_never_values() {
    let program = checked(wanted(json!({ "command": "npx", "args": ["-y", "my server"], "env": { "API_KEY": "hush-1" } })), "a".into()).unwrap();
    let web = checked(wanted(json!({ "url": "https://a.example/mcp", "headers": { "Authorization": "Bearer hush-2" } })), "b".into()).unwrap();
    let text = serde_json::to_string(&[program.view(), web.view()]).unwrap();
    assert!(!text.contains("hush"), "{text}");
    assert!(text.contains(r#"npx -y \"my server\""#) && text.contains("API_KEY") && text.contains("Authorization"));
    let dir = std::env::temp_dir().join(format!("athena-connect-{}", std::process::id()));
    let file = dir.join("connections.json");
    save(&file, &[program, web]).unwrap(); save(&file, &load(&file)).unwrap();
    assert_eq!(load(&file).len(), 2);
    #[cfg(unix)]
    { use std::os::unix::fs::PermissionsExt; assert_eq!(std::fs::metadata(&file).unwrap().permissions().mode() & 0o777, 0o600); }
    std::fs::write(&file, "{oops").unwrap(); assert!(load(&file).is_empty());
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn events_headers_and_results_are_read_with_care() {
    let (event, rest) = next_event(b": hi\n\ndata: {\"a\":\ndata: 1}\n\ndata: x").unwrap();
    assert!(event.is_none()); let (event, rest) = next_event(&rest).unwrap(); assert_eq!(event.unwrap(), json!({ "a": 1 })); assert!(next_event(&rest).is_none());
    assert_eq!(next_event(b"event: message\r\ndata: {}\r\n\r\n").unwrap().0.unwrap(), json!({}));
    assert_eq!(["us-west1", "Hello, 世界", " padded ", "=?base64?literal?="].map(header_text), ["us-west1", "=?base64?SGVsbG8sIOS4lueVjA==?=", "=?base64?IHBhZGRlZCA=?=", "=?base64?PT9iYXNlNjQ/bGl0ZXJhbD89?="]);
    let schema = |inner: Value| json!({ "type": "object", "properties": { "a": inner } });
    assert_eq!(header_params(&schema(json!({ "type": "string", "x-mcp-header": "Region" }))).unwrap(), [(vec!["a".to_owned()], "Region".to_owned())]);
    for bad in [json!({ "type": "number", "x-mcp-header": "R" }), json!({ "type": "string", "x-mcp-header": "" }), json!({ "type": "string", "x-mcp-header": "a b" }),
        json!({ "type": "object", "properties": { "x": { "type": "string", "x-mcp-header": "R" }, "y": { "type": "string", "x-mcp-header": "r" } } })] { assert!(header_params(&schema(bad.clone())).is_none(), "{bad}"); }
    let secret = format!("key sk-ant-{}", "a1B2".repeat(12));
    let out = shown(&json!({ "content": [{ "type": "text", "text": format!("fine\n{secret}\nalso fine") }, { "type": "image", "data": "" }], "isError": true }));
    assert_eq!(out, json!({ "text": "fine\nalso fine\n[image, not shown]", "failed": true, "withheld": 1 }));
    assert_eq!(shown(&json!({ "content": [], "structuredContent": { "n": 4 } }))["text"], r#"{"n":4}"#);
}

fn run<T>(work: impl std::future::Future<Output = T>) -> T { tokio::runtime::Builder::new_multi_thread().enable_all().build().unwrap().block_on(work) }

/// A small server over standard streams, of either protocol.
#[cfg(unix)]
const PROGRAM: &str = r#"
import json, os, sys
mode, met = sys.argv[1], False
def say(**message): print(json.dumps({"jsonrpc": "2.0", **message}), flush=True)
print("starting", file=sys.stderr, flush=True)
if mode == "dies": print("no licence found", file=sys.stderr, flush=True); sys.exit(3)
for line in sys.stdin:
    ask = json.loads(line); how, at, params = ask.get("method"), ask.get("id"), ask.get("params", {})
    if how is None or at is None: continue
    if mode == "modern":
        meta = params.get("_meta", {})
        assert meta["io.modelcontextprotocol/protocolVersion"] == "2026-07-28", ask
        if how == "server/discover": say(id=at, result={"resultType": "complete", "supportedVersions": ["2026-07-28"], "capabilities": {"tools": {}}}); continue
    elif how == "server/discover":
        if mode == "old": say(id=at, error={"code": -32601, "message": "Method not found"})
        continue
    elif how == "initialize": met = True; say(id=at, result={"protocolVersion": "2025-06-18", "capabilities": {}, "serverInfo": {"name": "t"}}); continue
    elif not met: say(id=at, error={"code": -32602, "message": "not yet"}); continue
    if how == "tools/list":
        if "cursor" not in params: say(id=at, result={"tools": [{"name": "add", "description": "Adds", "inputSchema": {"type": "object"}, "annotations": {"readOnlyHint": True}}], "nextCursor": "2"})
        else: say(id=at, result={"tools": [{"name": "keys", "inputSchema": {"type": "object"}}, {"name": ""}]})
    elif how == "tools/call":
        print("a stray line that is not a message", flush=True)
        if mode == "old": say(id="q", method="ping"); assert json.loads(sys.stdin.readline())["result"] == {}
        say(method="notifications/progress", params={})
        if params["name"] == "add": say(id=at, result={"content": [{"type": "text", "text": str(sum(params["arguments"]["n"]))}]})
        else: say(id=at, result={"content": [{"type": "text", "text": ",".join(sorted(k for k in os.environ if "KEY" in k or "SECRET" in k))}]})
"#;
#[cfg(unix)]
#[test]
fn talks_to_programs_of_both_protocols() {
    std::env::set_var("ATHENA_TEST_SECRET", "do not pass on");
    run(async {
        let way = |mode: &str| Way::Program { command: "python3".into(), args: vec!["-c".into(), PROGRAM.into(), mode.into()], env: BTreeMap::from([("SOME_KEY".to_owned(), "v".to_owned())]) };
        for mode in ["modern", "old"] {
            let mut open = connect(&way(mode)).await.unwrap_or_else(|miss| panic!("{mode}: {miss:?}"));
            let tools = open.tools().await.unwrap();
            assert_eq!(tools.iter().map(|tool| (tool["name"].as_str().unwrap(), tool["reads"].as_bool())).collect::<Vec<_>>(), [("add", Some(true)), ("keys", None)], "{mode}");
            assert_eq!(open.call("add", json!({ "n": [2, 3] }).as_object().unwrap()).await.unwrap()["text"], "5");
            assert_eq!(open.call("keys", &Map::new()).await.unwrap()["text"], "SOME_KEY", "only what the owner gave it");
            let Line::Program(mut program) = open.line else { panic!() }; assert!(program.running()); program.stop().await;
        }
        let Err(Miss::Plain(words)) = connect(&way("dies")).await else { panic!() }; assert!(words.contains("no licence found"), "{words}");
        let missing = Way::Program { command: "npx-not-here".into(), args: vec![], env: BTreeMap::new() };
        let Err(Miss::Plain(words)) = connect(&missing).await else { panic!() }; assert!(words.contains("no program called npx-not-here"), "{words}");
    });
}

type Asked = (String, HashMap<String, String>, String);
/// A web server that answers each request with what `reply` says.
async fn serve(reply: impl Fn(Asked) -> (u16, Vec<(&'static str, String)>, String) + Send + Sync + 'static) -> String {
    let listener = TcpListener::bind(("127.0.0.1", 0)).await.unwrap();
    let at = format!("http://127.0.0.1:{}", listener.local_addr().unwrap().port());
    let reply = Arc::new(reply);
    tokio::spawn(async move { loop {
        let (mut stream, _) = listener.accept().await.unwrap(); let reply = reply.clone();
        tokio::spawn(async move {
            let (mut held, mut part) = (Vec::new(), [0u8; 4096]);
            let (head, length) = loop {
                let count = stream.read(&mut part).await.unwrap(); if count == 0 { return; } held.extend_from_slice(&part[..count]);
                if let Some(at) = held.windows(4).position(|gap| gap == b"\r\n\r\n") { let head = String::from_utf8_lossy(&held[..at]).into_owned(); let length = head.lines().find_map(|l| l.to_ascii_lowercase().strip_prefix("content-length: ").and_then(|n| n.parse::<usize>().ok())).unwrap_or(0); held.drain(..at + 4); break (head, length); }
            };
            while held.len() < length { let count = stream.read(&mut part).await.unwrap(); held.extend_from_slice(&part[..count]); }
            let headers = head.lines().skip(1).filter_map(|line| line.split_once(": ")).map(|(key, value)| (key.to_ascii_lowercase(), value.to_owned())).collect();
            let (status, more, body) = reply((head.lines().next().unwrap().to_owned(), headers, String::from_utf8(held).unwrap()));
            let more: String = more.iter().map(|(key, value)| format!("{key}: {value}\r\n")).collect();
            let _ = stream.write_all(format!("HTTP/1.1 {status} X\r\n{more}content-length: {}\r\nconnection: close\r\n\r\n{body}", body.len()).as_bytes()).await;
        });
    } });
    at
}
fn json_reply(body: Value) -> (u16, Vec<(&'static str, String)>, String) { (200, vec![("content-type", "application/json".into())], body.to_string()) }

#[test]
fn talks_to_addresses_of_both_protocols() {
    run(async {
        // 2026-07-28: no session, each request complete in itself.
        let modern = serve(|(_, headers, body)| {
            let ask: Value = serde_json::from_str(&body).unwrap(); let method = ask["method"].as_str().unwrap();
            assert_eq!((headers["mcp-protocol-version"].as_str(), headers["mcp-method"].as_str(), headers.contains_key("mcp-session-id")), (MODERN, method, false));
            assert_eq!(headers["x-key"], "k1");
            let result = match method {
                "server/discover" => json!({ "resultType": "complete", "supportedVersions": [MODERN] }),
                "tools/list" => json!({ "tools": [{ "name": "wetter", "inputSchema": { "type": "object", "properties": { "ort": { "type": "string", "x-mcp-header": "Ort" } } } }, { "name": "bad", "inputSchema": { "properties": { "n": { "type": "number", "x-mcp-header": "N" } } } }] }),
                _ => { assert_eq!((headers["mcp-name"].as_str(), headers["mcp-param-ort"].as_str()), ("wetter", "=?base64?S8O2bG4=?=")); json!({ "content": [{ "type": "text", "text": "sunny" }] }) }
            };
            let stream = format!(": keep\n\ndata: {}\n\ndata: {}\n\n", json!({ "jsonrpc": "2.0", "method": "notifications/progress" }), json!({ "jsonrpc": "2.0", "id": ask["id"], "result": result }));
            (200, vec![("content-type", "text/event-stream".into())], stream)
        }).await;
        let mut open = connect(&Way::Web { url: modern, headers: BTreeMap::from([("X-Key".into(), "k1".into())]), grant: None }).await.unwrap_or_else(|miss| panic!("{miss:?}"));
        assert_eq!(open.tools().await.unwrap().len(), 1, "a tool with a broken header rule is left out");
        assert_eq!(open.call("wetter", json!({ "ort": "Köln" }).as_object().unwrap()).await.unwrap()["text"], "sunny");

        // Older: a greeting, a session, and one lost session.
        let calls = Arc::new(Mutex::new(Vec::new())); let seen = calls.clone();
        let old = serve(move |(_, headers, body)| {
            let ask: Value = serde_json::from_str(&body).unwrap(); let method = ask["method"].as_str().unwrap().to_owned();
            let mut seen = seen.lock().unwrap(); seen.push(method.clone());
            let ok = |result: Value| json_reply(json!({ "jsonrpc": "2.0", "id": ask["id"], "result": result }));
            match method.as_str() {
                "server/discover" => (400, vec![], "Bad Request: No valid session ID provided".into()),
                "initialize" => { let mut reply = ok(json!({ "protocolVersion": "2025-06-18" })); reply.1.push(("mcp-session-id", format!("s{}", seen.len()))); reply }
                "notifications/initialized" => (202, vec![], String::new()),
                _ => { assert_eq!(headers["mcp-protocol-version"], "2025-06-18"); if headers["mcp-session-id"] == "s2" { (404, vec![], String::new()) } else { ok(json!({ "tools": [] })) } }
            }
        }).await;
        let mut open = connect(&Way::Web { url: old, headers: BTreeMap::new(), grant: None }).await.unwrap_or_else(|miss| panic!("{miss:?}"));
        assert!(open.tools().await.unwrap().is_empty());
        assert_eq!(*calls.lock().unwrap(), ["server/discover", "initialize", "notifications/initialized", "tools/list", "initialize", "notifications/initialized", "tools/list"]);
    });
}

#[test]
fn signs_in_with_the_browser_and_renews() {
    run(async {
        let forms = Arc::new(Mutex::new(Vec::<String>::new())); let seen = forms.clone();
        let at = Arc::new(Mutex::new(String::new())); let own = at.clone();
        let address = serve(move |(line, headers, body)| {
            let base = own.lock().unwrap().clone(); let path = line.split(' ').nth(1).unwrap();
            match path {
                "/mcp" => match headers.get("authorization").map(String::as_str) {
                    Some("Bearer key-2") => { let ask: Value = serde_json::from_str(&body).unwrap(); json_reply(json!({ "id": ask["id"], "result": { "tools": [] } })) }
                    _ => (401, vec![("www-authenticate", format!("Bearer resource_metadata=\"{base}/about\", scope=\"notes\""))], String::new()),
                },
                "/about" => json_reply(json!({ "resource": format!("{base}/mcp"), "authorization_servers": [format!("{base}/desk")] })),
                "/.well-known/oauth-authorization-server/desk" => json_reply(json!({ "issuer": format!("{base}/other") })),
                "/.well-known/openid-configuration/desk" => json_reply(json!({ "issuer": format!("{base}/desk"), "authorization_endpoint": format!("{base}/ask"), "token_endpoint": format!("{base}/token"),
                    "registration_endpoint": format!("{base}/register"), "code_challenge_methods_supported": ["S256"], "authorization_response_iss_parameter_supported": true })),
                "/register" => { let ask: Value = serde_json::from_str(&body).unwrap(); assert_eq!((&ask["application_type"], &ask["token_endpoint_auth_method"]), (&json!("native"), &json!("none"))); json_reply(json!({ "client_id": "c 1" })) }
                "/token" => { let mut seen = seen.lock().unwrap(); seen.push(body); json_reply(json!({ "access_token": format!("key-{}", seen.len()), "refresh_token": "r1", "expires_in": 60 })) }
                other => panic!("{other}"),
            }
        }).await;
        *at.lock().unwrap() = address.clone();
        let server = format!("{address}/mcp");
        let Err(Miss::SignIn(challenge)) = Web::start(&server, &BTreeMap::new(), None).await else { panic!() };
        let shown = Arc::new(Mutex::new(Url::parse("x:/").unwrap()));
        // The browser: a stranger's guess first, then the real answer.
        let page = shown.clone();
        let browse = move |address: &str| {
            let url = Url::parse(address).unwrap(); *page.lock().unwrap() = url.clone();
            tokio::spawn(async move {
                let value = |key: &str| url.query_pairs().find(|(name, _)| name == key).unwrap().1.into_owned();
                let plain = reqwest::Client::builder().no_proxy().build().unwrap();
                let issuer = format!("{}/desk", url.origin().ascii_serialization());
                assert_eq!(plain.get(format!("{}?code=evil&state=guess&iss={issuer}", value("redirect_uri"))).send().await.unwrap().status(), 404);
                assert!(plain.get(format!("{}?code=c%2B1&state={}&iss={issuer}", value("redirect_uri"), value("state"))).send().await.unwrap().text().await.unwrap().contains("Athena is connected"));
            });
            Ok(())
        };
        let grant = mcp_sign_in::sign_in(&server, &challenge, browse).await.unwrap();
        assert_eq!(grant.token, "key-1");
        let asked = shown.lock().unwrap().clone(); let query: HashMap<_, _> = asked.query_pairs().into_owned().collect();
        assert_eq!((query["scope"].as_str(), query["resource"].as_str(), query["code_challenge_method"].as_str(), query["client_id"].as_str()), ("notes", server.as_str(), "S256", "c 1"));
        assert!(forms.lock().unwrap()[0].contains("code=c%2B1") && forms.lock().unwrap()[0].contains("code_verifier=") && forms.lock().unwrap()[0].contains("client_id=c+1"));
        let fresh = mcp_sign_in::renew(&grant, &server).await.unwrap(); assert_eq!(fresh.token, "key-2");
        assert!(forms.lock().unwrap()[1].contains("grant_type=refresh_token"));
        let mut open = connect(&Way::Web { url: server, headers: BTreeMap::new(), grant: Some(fresh) }).await.unwrap_or_else(|miss| panic!("{miss:?}"));
        assert!(open.tools().await.unwrap().is_empty());
    });
}

/// The official servers, fetched by npx: `cargo test --lib live_servers -- --ignored --nocapture`
#[cfg(unix)]
#[test]
#[ignore = "downloads two packages"]
fn live_servers() {
    run(async {
        let folder = std::env::temp_dir().join("athena-live-folder"); std::fs::create_dir_all(&folder).unwrap(); std::fs::write(folder.join("list.txt"), "milk, eggs").unwrap();
        for (package, more, tool, args, want) in [
            ("@modelcontextprotocol/server-everything", None, "echo", json!({ "message": "hello" }), "hello"),
            ("@modelcontextprotocol/server-filesystem", folder.to_str(), "read_text_file", json!({ "path": folder.join("list.txt") }), "milk, eggs"),
        ] {
            let args_all = ["-y", package].into_iter().chain(more).map(str::to_owned).collect();
            let mut open = connect(&Way::Program { command: "npx".into(), args: args_all, env: BTreeMap::new() }).await.unwrap_or_else(|miss| panic!("{miss:?}"));
            let Line::Program(program) = &open.line else { panic!() }; println!("{package} speaks {:?}", program.era);
            let tools = open.tools().await.unwrap();
            println!("{}", tools.iter().map(|tool| format!("{} reads={}", tool["name"], tool["reads"])).collect::<Vec<_>>().join(", "));
            let out = open.call(tool, args.as_object().unwrap()).await.unwrap(); println!("{out}"); assert!(out["text"].as_str().unwrap().contains(want));
            let Line::Program(program) = open.line else { panic!() }; program.stop().await;
        }
    });
}
