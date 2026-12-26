//! PHONE-HEXAGON-INTEGRATION-1 + PHONE-HEXAGON-RUNTIME-FIX-1: the
//! Android-only half — the JNI bridge to LlamaService
//! (release/android/LlamaService.kt), the fail-closed Hexagon
//! detection probe, and its on-device cache.
//!
//! Registration happens in MainActivity.registerBundle, on an app
//! thread, because JNI FindClass on a Rust-attached thread uses the
//! system classloader and cannot see app classes: the LlamaService
//! class and the activity context are stashed as global refs there.
//!
//! RUNTIME-FIX-1 (Kyle's Fold7, 2026-12-11 22:15 CST: 4B loaded on
//! CPU, no reason anywhere): every stage returns a reason-coded
//! hexagon_plan::Attempt, only a COMPLETED probe is cached (v3
//! cache; the unversioned poisoned format is ignored), service
//! starts wait until the activity is resumed (Android 12+ refuses
//! background service starts, foreground services included), and
//! the last attempt plus probe/server log tails persist for
//! status + diagnostics.

use jni::{
    objects::{GlobalRef, JObject, JString, JValue},
    JNIEnv, JavaVM,
};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::OnceLock,
    time::{Duration, Instant},
};

use super::hexagon_plan::{
    cache_decode, cache_encode, done_rc, list_devices_args, log_tail,
    probe_verdict, Attempt, FOREGROUND_WAIT_SECS, HEXAGON_MIN_SDK,
    PROBE_TIMEOUT_SECS,
};

struct Bridge {
    vm: JavaVM,
    context: GlobalRef,
    service_class: GlobalRef,
}
static BRIDGE: OnceLock<Bridge> = OnceLock::new();

pub fn register(env: &mut JNIEnv, context: &JObject) {
    let Ok(vm) = env.get_java_vm() else { return };
    let Ok(class) = env.find_class("com/kshot/athenaaegissystems/LlamaService") else {
        // Never leave the lookup exception pending on the app thread.
        if env.exception_check().unwrap_or(false) { let _ = env.exception_clear(); }
        return;
    };
    let (Ok(context), Ok(service_class)) =
        (env.new_global_ref(context), env.new_global_ref(&class))
    else {
        return;
    };
    let _ = BRIDGE.set(Bridge { vm, context, service_class });
}

fn with_env<T>(f: impl FnOnce(&mut JNIEnv, &Bridge) -> Option<T>) -> Option<T> {
    let bridge = BRIDGE.get()?;
    let mut guard = bridge.vm.attach_current_thread().ok()?;
    let out = f(&mut guard, bridge);
    // Never leave a Java exception pending on a Rust thread.
    if guard.exception_check().unwrap_or(false) {
        let _ = guard.exception_clear();
        return None;
    }
    out
}

/// MAKE-1: put one finished file in the public Downloads folder through
/// MediaStore (Android 10 and later, no storage permission). The row stays
/// pending until every byte is written, and is removed if writing fails.
pub fn save_download(name: &str, mime: &str, mut bytes: &[u8]) -> Option<()> { save_download_from(name, mime, &mut bytes) }

/// NEAR-SHARE-1: the same, read a piece at a time, so a long video does not
/// have to fit in the phone's memory.
pub fn save_download_from(name: &str, mime: &str, from: &mut dyn std::io::Read) -> Option<()> {
    with_env(|env, bridge| {
        let resolver = env.call_method(bridge.context.as_obj(), "getContentResolver", "()Landroid/content/ContentResolver;", &[]).ok()?.l().ok()?;
        let downloads = env.get_static_field("android/provider/MediaStore$Downloads", "EXTERNAL_CONTENT_URI", "Landroid/net/Uri;").ok()?.l().ok()?;
        let values = env.new_object("android/content/ContentValues", "()V", &[]).ok()?;
        for (key, value) in [("_display_name", name), ("mime_type", mime)] {
            let (key, value) = (env.new_string(key).ok()?, env.new_string(value).ok()?);
            env.call_method(&values, "put", "(Ljava/lang/String;Ljava/lang/String;)V", &[JValue::Object(&key), JValue::Object(&value)]).ok()?;
        }
        let pending = env.new_string("is_pending").ok()?;
        let flag = |env: &mut JNIEnv, on: i32| -> Option<()> {
            let boxed = env.call_static_method("java/lang/Integer", "valueOf", "(I)Ljava/lang/Integer;", &[JValue::Int(on)]).ok()?.l().ok()?;
            env.call_method(&values, "put", "(Ljava/lang/String;Ljava/lang/Integer;)V", &[JValue::Object(&pending), JValue::Object(&boxed)]).ok()?;
            Some(())
        };
        flag(env, 1)?;
        let row = env.call_method(&resolver, "insert", "(Landroid/net/Uri;Landroid/content/ContentValues;)Landroid/net/Uri;",
            &[JValue::Object(&downloads), JValue::Object(&values)]).ok()?.l().ok()?;
        if row.is_null() { return None; }
        let written = (|| -> Option<()> {
            let out = env.call_method(&resolver, "openOutputStream", "(Landroid/net/Uri;)Ljava/io/OutputStream;", &[JValue::Object(&row)]).ok()?.l().ok()?;
            if out.is_null() { return None; }
            let mut piece = vec![0u8; 1 << 20];
            let array = env.new_byte_array(piece.len() as i32).ok()?;
            let wrote = loop {
                let count = match from.read(&mut piece) {
                    Ok(0) => break true,
                    Ok(count) => count,
                    Err(e) if e.kind() == std::io::ErrorKind::Interrupted => continue,
                    Err(_) => break false,
                };
                // SAFETY: u8 and i8 have the same size and layout.
                let signed = unsafe { std::slice::from_raw_parts(piece.as_ptr().cast::<i8>(), count) };
                if env.set_byte_array_region(&array, 0, signed).is_err()
                    || env.call_method(&out, "write", "([BII)V", &[JValue::Object(&array), JValue::Int(0), JValue::Int(count as i32)]).is_err() {
                    let _ = env.exception_clear();
                    break false;
                }
            };
            env.call_method(&out, "close", "()V", &[]).ok()?;
            wrote.then_some(())
        })();
        let finished = written.and_then(|()| {
            env.call_method(&values, "clear", "()V", &[]).ok()?;
            flag(env, 0)?;
            env.call_method(&resolver, "update", "(Landroid/net/Uri;Landroid/content/ContentValues;Ljava/lang/String;[Ljava/lang/String;)I",
                &[JValue::Object(&row), JValue::Object(&values), JValue::Object(&JObject::null()), JValue::Object(&JObject::null())]).ok()?;
            Some(())
        });
        if finished.is_none() {
            if env.exception_check().unwrap_or(false) { let _ = env.exception_clear(); }
            let _ = env.call_method(&resolver, "delete", "(Landroid/net/Uri;Ljava/lang/String;[Ljava/lang/String;)I",
                &[JValue::Object(&row), JValue::Object(&JObject::null()), JValue::Object(&JObject::null())]);
        }
        finished
    })
}

/// NEAR-SHARE-1: the name the owner gave this phone in Android's settings.
pub fn phone_name() -> Option<String> {
    with_env(|env, bridge| {
        let resolver = env.call_method(bridge.context.as_obj(), "getContentResolver", "()Landroid/content/ContentResolver;", &[]).ok()?.l().ok()?;
        let key = env.new_string("device_name").ok()?;
        let name = env.call_static_method("android/provider/Settings$Global", "getString", "(Landroid/content/ContentResolver;Ljava/lang/String;)Ljava/lang/String;",
            &[JValue::Object(&resolver), JValue::Object(&key)]).ok()?.l().ok()?;
        if name.is_null() { return None; }
        let name: String = env.get_string(&jni::objects::JString::from(name)).ok()?.into();
        (!name.trim().is_empty()).then_some(name)
    })
}

/// ANDROID-RELEASE-1: the phone's own browser opens this address.
pub fn open_in_browser(address: &str) -> Option<()> {
    with_env(|env, bridge| {
        let address = env.new_string(address).ok()?;
        let uri = env.call_static_method("android/net/Uri", "parse", "(Ljava/lang/String;)Landroid/net/Uri;", &[JValue::Object(&address)]).ok()?.l().ok()?;
        let view = env.new_string("android.intent.action.VIEW").ok()?;
        let intent = env.new_object("android/content/Intent", "(Ljava/lang/String;Landroid/net/Uri;)V", &[JValue::Object(&view), JValue::Object(&uri)]).ok()?;
        // FLAG_ACTIVITY_NEW_TASK
        env.call_method(&intent, "addFlags", "(I)Landroid/content/Intent;", &[JValue::Int(0x1000_0000)]).ok()?;
        env.call_method(bridge.context.as_obj(), "startActivity", "(Landroid/content/Intent;)V", &[JValue::Object(&intent)]).ok()?;
        Some(())
    })
}

/// (sdk, cache key) from LlamaService.deviceInfo: the cache key is
/// sdk + app versionCode + build fingerprint, so an app update or an
/// OS update re-probes instead of trusting a stale verdict.
pub fn device_info() -> Option<(i32, String)> {
    let text = with_env(|env, bridge| {
        let value = env
            .call_static_method(
                &bridge.service_class,
                "deviceInfo",
                "(Landroid/content/Context;)Ljava/lang/String;",
                &[JValue::Object(bridge.context.as_obj())],
            )
            .ok()?;
        let object = value.l().ok()?;
        let string = JString::from(object);
        env.get_string(&string).ok().map(String::from)
    })?;
    let sdk = text.split('\t').next()?.parse::<i32>().ok()?;
    Some((sdk, text))
}

/// One diagnostics line naming the Android API, this APK's
/// targetSdk, and versionCode — the SDK-37 enumeration question is
/// answered on the same screenshot as the probe log.
pub fn device_detail() -> String {
    match device_info() {
        Some((sdk, text)) => {
            let f: Vec<&str> = text.split('\t').collect();
            format!("Android API {sdk}, targetSdk {}, versionCode {}. Standard phone build: Hexagon HTP0 or a reason-coded error, never CPU (slower phones get the Lite 0.8B).",
                f.get(3).copied().unwrap_or("unknown"), f.get(1).copied().unwrap_or("unknown"))
        }
        None => "LlamaService JNI bridge did not answer deviceInfo.".into(),
    }
}

fn call_bool(name: &str, signature: &str, with_context: bool) -> Option<bool> {
    with_env(|env, bridge| {
        let args: Vec<JValue> = if with_context {
            vec![JValue::Object(bridge.context.as_obj())]
        } else {
            Vec::new()
        };
        env.call_static_method(&bridge.service_class, name, signature, &args)
            .ok()?
            .z()
            .ok()
    })
}

/// True only while MainActivity is resumed. Unknown reads as false,
/// so a broken bridge defers (and then reports) instead of firing a
/// background start Android will refuse.
pub fn activity_resumed() -> bool {
    call_bool("activityResumed", "()Z", false).unwrap_or(false)
}

/// Block until the activity is resumed or the wait expires. Runs on
/// a blocking thread; the UI keeps its starting state meanwhile.
pub fn wait_for_foreground() -> bool {
    let deadline = Instant::now() + Duration::from_secs(FOREGROUND_WAIT_SECS);
    loop {
        if activity_resumed() {
            return true;
        }
        if Instant::now() >= deadline {
            return false;
        }
        std::thread::sleep(Duration::from_millis(500));
    }
}

pub fn llama_process_running() -> bool {
    call_bool("llamaProcessRunning", "(Landroid/content/Context;)Z", true)
        .unwrap_or(false)
}

/// After a probe/server exit, give :llama time to actually die (it
/// kills itself after the done marker) before the next start, so a
/// dying process cannot swallow the serving intent. Stops it once
/// if it lingers.
pub fn settle_process_gone() {
    for round in 0..2 {
        let deadline = Instant::now() + Duration::from_secs(10);
        while Instant::now() < deadline {
            if !llama_process_running() {
                std::thread::sleep(Duration::from_millis(500));
                return;
            }
            std::thread::sleep(Duration::from_millis(250));
        }
        if round == 0 {
            stop_service();
        }
    }
}

/// Start :llama. Ok(()) only when Android accepted the service;
/// Err carries the Kotlin exception class + message (or the JNI
/// bridge failure) instead of the old swallowed false.
pub fn start_service(args: &[String], log: &Path, verbose: bool) -> Result<(), String> {
    let reply = with_env(|env, bridge| {
        let empty = env.new_string("").ok()?;
        let array = env
            .new_object_array(args.len() as i32, "java/lang/String", &empty)
            .ok()?;
        for (i, arg) in args.iter().enumerate() {
            let string = env.new_string(arg).ok()?;
            env.set_object_array_element(&array, i as i32, &string).ok()?;
        }
        let log = env.new_string(log.to_string_lossy().as_ref()).ok()?;
        let value = env
            .call_static_method(
                &bridge.service_class,
                "startLlama",
                "(Landroid/content/Context;[Ljava/lang/String;Ljava/lang/String;Z)Ljava/lang/String;",
                &[
                    JValue::Object(bridge.context.as_obj()),
                    JValue::Object(&array),
                    JValue::Object(&log),
                    JValue::Bool(verbose as u8),
                ],
            )
            .ok()?;
        let object = value.l().ok()?;
        let string = JString::from(object);
        env.get_string(&string).ok().map(String::from)
    });
    match reply {
        Some(text) if text.is_empty() => Ok(()),
        Some(text) => Err(text),
        None => Err("JNI bridge to LlamaService unavailable or threw".into()),
    }
}

pub fn stop_service() {
    let _ = call_bool("stopLlama", "(Landroid/content/Context;)Z", true);
}

pub fn server_log(private: &Path) -> PathBuf {
    private.join("hexagon-server.log")
}

pub fn probe_log(private: &Path) -> PathBuf {
    private.join("hexagon-probe.log")
}

/// Persist the last attempt (bounded + redacted by Attempt::new) so
/// status and diagnostics can name the stage that failed, on this
/// launch and the next.
pub fn record(private: &Path, attempt: &Attempt) {
    let _ = fs::write(private.join("hexagon-last-result.txt"), attempt.encode());
}

pub fn last_result(private: &Path) -> Option<Attempt> {
    Attempt::decode(&fs::read_to_string(private.join("hexagon-last-result.txt")).ok()?)
}

/// Fail-closed detection with a reason. Ok(()) means a completed
/// probe (fresh or v2-cached) listed HTP0. Only completed probes are
/// cached: a refusal, timeout, or crash is reported and re-probed
/// next start, never remembered as "no Hexagon".
pub fn hexagon_probe(private: &Path) -> Result<(), Attempt> {
    let Some((sdk, key)) = device_info() else {
        return Err(Attempt::new(
            "bridge_unavailable",
            "LlamaService JNI bridge did not answer deviceInfo",
        ));
    };
    if sdk < HEXAGON_MIN_SDK {
        return Err(Attempt::new(
            "sdk_too_old",
            format!("Android API {sdk}, Hexagon grant needs {HEXAGON_MIN_SDK}+"),
        ));
    }
    let cache = private.join("hexagon-detection.txt");
    if let Ok(saved) = fs::read_to_string(&cache) {
        if let Some(htp0) = cache_decode(&saved, &key) {
            return if htp0 {
                Ok(())
            } else {
                Err(Attempt::new(
                    "probe_no_htp0",
                    "completed probe for this app/OS listed no HTP0 (cached v3)",
                ))
            };
        }
    }
    if !wait_for_foreground() {
        return Err(Attempt::new(
            "foreground_timeout",
            "Athena was not in the foreground; open Athena and start Qwen again",
        ));
    }
    let log = probe_log(private);
    let _ = fs::remove_file(&log);
    if let Err(why) = start_service(&list_devices_args(), &log, true) {
        return Err(Attempt::new("probe_start_refused", why));
    }
    // Upstream --list-devices prints the Available-devices section
    // and exit(0)s inside llama_server, so no done marker can ever
    // be written for a successful probe (hexagon_plan::probe_verdict).
    // Poll the log AND process liveness: a marker, or the section
    // with :llama gone after a settle re-read, is the verdict; a
    // death without the section fails fast instead of burning 180 s.
    let started = Instant::now();
    let deadline = started + Duration::from_secs(PROBE_TIMEOUT_SECS);
    let mut text = String::new();
    let mut seen_running = false;
    let mut last_change = Instant::now();
    while Instant::now() < deadline {
        std::thread::sleep(Duration::from_millis(400));
        let fresh = fs::read_to_string(&log).unwrap_or_default();
        if fresh != text { text = fresh; last_change = Instant::now(); }
        let running = llama_process_running();
        if running { seen_running = true; }
        if text.contains("LLAMA_PROCESS_DONE") {
            return match probe_verdict(&text, running) {
                Some(htp0) => finish_probe(&cache, &key, &text, htp0),
                None => { settle_process_gone(); Err(Attempt::new("probe_exited", format!(
                    "probe ended {} without an Available devices section; {}",
                    done_rc(&text).unwrap_or_default(), log_tail(&text)))) }
            };
        }
        if running { continue; }
        // :llama is gone. That only means something once it was seen
        // running, the enumeration is already in the log, or the log
        // has been silent for 30 s (never appeared / died unseen).
        if !(seen_running || probe_verdict(&text, false).is_some()
             || last_change.elapsed() >= Duration::from_secs(30)) { continue; }
        // Grace: let the final lines land, then re-check both.
        std::thread::sleep(Duration::from_millis(1200));
        if llama_process_running() { seen_running = true; continue; }
        text = fs::read_to_string(&log).unwrap_or_default();
        return match probe_verdict(&text, false) {
            Some(htp0) => finish_probe(&cache, &key, &text, htp0),
            None => Err(Attempt::new("probe_exited", format!(
                "probe process exited without an Available devices section; {}",
                log_tail(&text)))),
        };
    }
    stop_service();
    settle_process_gone();
    Err(Attempt::new(
        "probe_timeout",
        format!("no completed probe in {PROBE_TIMEOUT_SECS}s; {}", log_tail(&text)),
    ))
}

/// The one cacheable outcome: a completed enumeration (HTP0 or not).
fn finish_probe(cache: &Path, key: &str, text: &str, htp0: bool) -> Result<(), Attempt> {
    let _ = fs::write(cache, cache_encode(key, htp0));
    settle_process_gone();
    if htp0 { Ok(()) } else {
        Err(Attempt::new("probe_no_htp0", format!(
            "completed probe listed no HTP0; {}", log_tail(text))))
    }
}

/// True once the serving process has exited: its done marker, or
/// :llama gone after it was seen running (a native exit/crash
/// writes no marker, exactly like the probe). `seen_running` gates
/// the liveness half so a not-yet-spawned process is not an exit.
pub fn server_exited(private: &Path, seen_running: bool) -> bool {
    fs::read_to_string(server_log(private))
        .map(|text| text.contains("LLAMA_PROCESS_DONE"))
        .unwrap_or(false)
        || (seen_running && !llama_process_running())
}

pub fn backend_detail(private: &Path) -> String {
    let text = fs::read_to_string(server_log(private)).unwrap_or_default();
    super::hexagon_plan::backend_lines(&text)
}

pub fn probe_log_tail(private: &Path) -> String {
    log_tail(&fs::read_to_string(probe_log(private)).unwrap_or_default())
}

pub fn server_log_tail(private: &Path) -> String {
    log_tail(&fs::read_to_string(server_log(private)).unwrap_or_default())
}
