//! PHONE-HEXAGON-INTEGRATION-1: the pure (platform-free) half of the
//! Android Hexagon runtime — the exact llama-server arguments, the
//! --list-devices verdict, and the backend/op-split log lines surfaced
//! in diagnostics. Kept out of the Android-only module so the unit
//! tests run on every platform.
//!
//! Measured basis: council/reviews/phone_hexagon_fold7_2026-12-11.md
//! (Kyle's Fold7, test app 0.2.1, Qwen3.5-4B Q4_K_M, HTP0 -ngl 99,
//! b512/ub256, flash attention on, q8_0 KV). Context is the current
//! RAM-sized product window (context_plan.rs: 12288 on Kyle's Fold7
//! class, the window the standalone benchmark itself measured), so
//! the shared context math needs no Hexagon exception. No --reasoning-budget
//! CLI flag: reasoning is per-request on the chat route
//! (THINKING-OFF-HEXAGON-1 — the test app's leak came from the raw
//! /completion route, where the budget sampler never runs).

/// Minimum Android API for <uses-native-library> (the libcdsprpc.so
/// grant). Below it there is no probe and no same-4B CPU serve
/// (PHONE-LINEUP-1: Hexagon works, or the Lite 0.8B edition).
pub const HEXAGON_MIN_SDK: i32 = 31;

/// The b13171 Snapdragon libraries the APK must carry, besides the
/// compiled OpenCL stub and JNI shim. release/build_android.py pins
/// the same set by SHA-256; tests pin the two copies equal.
pub const HEXAGON_LIBS: [&str; 16] = [
    "libllama-server-impl.so", "libllama-common.so", "libmtmd.so",
    "libllama.so", "libggml.so", "libggml-cpu.so", "libggml-rpc.so",
    "libggml-hexagon.so", "libggml-base.so",
    "libggml-htp-v73.so", "libggml-htp-v75.so", "libggml-htp-v79.so",
    "libggml-htp-v81.so", "libggml-htp-v85.so",
    "libggml-opencl.so", "libathena_hexagon_jni.so",
];

/// Arguments for the in-process Hexagon llama-server. The session key
/// travels in a private --api-key-file, never in argv (argv is logged
/// by the JNI shim, redacted, and visible in /proc).
pub fn hexagon_server_args(model: &str, port: u16, key_file: &str, context: usize) -> Vec<String> {
    [
        "llama-server",
        "--model", model,
        "--alias", "qwen-local",
        "--host", "127.0.0.1",
        "--port", &port.to_string(),
        "--api-key-file", key_file,
        "--ctx-size", &context.to_string(),
        "-np", "1",
        "-cram", "0",
        "-b", "512", "-ub", "256",
        "-t", "6",
        "-fa", "on",
        "-ctk", "q8_0", "-ctv", "q8_0",
        "-lm", "mmap",
        "--fit", "off",
        "--jinja",
        "--no-webui",
        "-dev", "HTP0",
        "-ngl", "99",
    ]
    .iter()
    .map(|s| s.to_string())
    .collect()
}

pub fn list_devices_args() -> Vec<String> {
    ["llama-server", "--list-devices", "-v"]
        .iter().map(|s| s.to_string()).collect()
}

/// The completed "Available devices:" enumeration in a
/// --list-devices log: Some(true) when HTP0 is a listed device,
/// Some(false) for "(none)" or other devices only, None when the
/// section is absent or has no device lines yet (a partial log).
/// Only that section counts: diag/env/verbose lines elsewhere
/// mention HTP0 by construction (GGML_HEXAGON_DEVICES=HTP0) and
/// must never convict. Upstream prints the header, then either
/// "  (none)" or one indented "  NAME: description" line per
/// non-CPU device, then exit(0) (common/arg.cpp).
pub fn available_devices(log: &str) -> Option<bool> {
    let lines: Vec<&str> = log.lines().collect();
    let header = lines.iter().rposition(|l| l.trim_start().starts_with("Available devices:"))?;
    let rest = lines[header].trim_start()["Available devices:".len()..].trim();
    if rest == "(none)" { return Some(false); }
    let mut devices: Vec<&str> = Vec::new();
    if !rest.is_empty() { devices.push(rest); }
    for line in &lines[header + 1..] {
        // Device lines are indented; the done marker and any later
        // log line are not, so they end the section.
        if !line.starts_with(|c: char| c.is_whitespace()) || line.trim().is_empty() { break; }
        devices.push(line.trim());
    }
    if devices.is_empty() { return None; }
    if devices.iter().any(|d| *d == "(none)") { return Some(false); }
    Some(devices.iter().any(|d| d.split(':').next().map(str::trim) == Some("HTP0")))
}

/// The backend / graph-split / offload lines from a server log, for
/// diagnostics. This is the actual HTP/CPU op split evidence the
/// 2026-12-11 benchmark did not surface; until a device log shows
/// it, no stronger on-NPU claim is made. Bounded for the diagnostics
/// bridge's detail limit.
pub fn backend_lines(log: &str) -> String {
    const KEYS: [&str; 8] = [
        "HTP0", "Hexagon", "hexagon", "offload", "offloaded",
        "graph splits", "backend", "CPU_Mapped",
    ];
    let mut picked: Vec<&str> = Vec::new();
    for line in log.lines() {
        let line = line.trim();
        if !line.is_empty() && KEYS.iter().any(|k| line.contains(k))
            && !picked.contains(&line) {
            picked.push(line);
        }
    }
    let mut out = String::new();
    for line in picked {
        if out.len() + line.len() + 2 > 480 { break; }
        if !out.is_empty() { out.push_str("; "); }
        out.push_str(line);
    }
    out
}

/// PHONE-HEXAGON-RUNTIME-FIX-1 timeouts: the proven standalone test
/// app allowed the probe 180 s and serving far longer than the 60 s /
/// 150 s the first integration shipped, and Kyle's Fold7 then showed
/// a silent CPU load with no reason at all (2026-12-11 22:15 CST).
pub const PROBE_TIMEOUT_SECS: u64 = 180;
pub const HEALTH_TIMEOUT_SECS: u64 = 300;
/// How long a start waits for the activity to be resumed again before
/// giving up with a reason. Auto-load can finish reconstructing the
/// model minutes after launch, possibly backgrounded or locked, and
/// Android 12+ refuses a plain startService from there; a foreground
/// service is refused from the background too (and would add a
/// targetSdk-37 service type + notification), so the least risky
/// correct shape is to defer the start until the activity resumes.
pub const FOREGROUND_WAIT_SECS: u64 = 900;

/// One Hexagon attempt's outcome: a stable reason code plus bounded,
/// redacted detail. Codes: ok, lib_verify_failed, bridge_unavailable,
/// sdk_too_old, foreground_timeout, probe_start_refused,
/// probe_timeout, probe_exited, probe_no_htp0, server_start_refused,
/// server_exited, health_timeout, setup_failed. Persisted on device
/// and surfaced in status + diagnostics — never collapsed to a bool.
#[derive(Clone, Debug, PartialEq)]
pub struct Attempt {
    pub code: String,
    pub detail: String,
}

impl Attempt {
    pub fn new(code: &str, detail: impl AsRef<str>) -> Self {
        Attempt { code: code.to_string(), detail: bounded(detail.as_ref(), 400) }
    }
    pub fn render(&self) -> String {
        if self.detail.is_empty() { self.code.clone() }
        else { format!("{}: {}", self.code, self.detail) }
    }
    pub fn encode(&self) -> String { format!("{}\t{}", self.code, self.detail) }
    pub fn decode(text: &str) -> Option<Self> {
        let (code, detail) = text.trim().split_once('\t')?;
        if code.is_empty() || !code.chars().all(|c| c.is_ascii_lowercase() || c == '_') {
            return None;
        }
        Some(Attempt::new(code, detail))
    }
}

/// Single-line, control-free, credential-redacted, char-bounded text
/// for status/diagnostics (the diagnostics bridge rejects details
/// over 600 JS chars). The session key never travels in argv or logs
/// by construction; this also redacts any long opaque token and any
/// --api-key / Bearer value a future log line might carry.
pub fn bounded(text: &str, limit: usize) -> String {
    let mut words: Vec<String> = Vec::new();
    let mut redact_next = false;
    for word in text.split_whitespace() {
        if redact_next {
            words.push("<redacted>".into());
            redact_next = false;
            continue;
        }
        redact_next = matches!(word, "--api-key" | "Bearer" | "bearer");
        let opaque = word.chars().count() >= 40
            && word.chars().all(|c| c.is_ascii_alphanumeric() || "-_".contains(c));
        words.push(if opaque { "<redacted>".into() } else { word.to_string() });
    }
    let joined = words.join(" ");
    let chars: Vec<char> = joined.chars().collect();
    if chars.len() <= limit { joined }
    else { chars[..limit].iter().collect() }
}

/// The tail of a probe/server log, bounded for one diagnostics check.
pub fn log_tail(log: &str) -> String {
    let lines: Vec<&str> = log.lines().map(str::trim).filter(|l| !l.is_empty()).collect();
    let text = bounded(&lines[lines.len().saturating_sub(8)..].join(" | "), 8192);
    let chars: Vec<char> = text.chars().collect();
    if chars.len() <= 560 { text }
    else { chars[chars.len() - 560..].iter().collect() }
}

/// The rc from LlamaService's done marker, when the process finished.
pub fn done_rc(log: &str) -> Option<String> {
    log.rsplit("LLAMA_PROCESS_DONE").next()
        .filter(|_| log.contains("LLAMA_PROCESS_DONE"))
        .map(|rest| rest.trim().lines().next().unwrap_or("").trim().to_string())
}

/// A probe verdict exists only from a completed enumeration.
/// ROOT CAUSE (Kyle's Fold7 diag A34, 2026-12-12: HTP0 listed, then
/// :llama died with exit code 0 and no done marker): upstream's
/// --list-devices handler prints the devices and calls exit(0)
/// inside llama_server, so nativeRun never returns and LlamaService
/// can never append LLAMA_PROCESS_DONE for a successful probe. The
/// old marker-only verdict therefore timed out every time. A
/// verdict is now the Available-devices section itself, accepted
/// when the done marker is present OR the probe process is gone
/// (the clean exit(0) shape; the caller settles and re-reads first
/// so a partial log is not judged). A refusal, timeout, death
/// without the section, or empty log is a non-verdict and must
/// never be cached.
pub fn probe_verdict(log: &str, process_running: bool) -> Option<bool> {
    if process_running && !log.contains("LLAMA_PROCESS_DONE") { return None; }
    available_devices(log)
}

/// Detection cache v3. Older formats (the unversioned d70327f shape
/// and v2, written by the marker-only verdict that could not see a
/// successful probe) are deliberately unreadable here.
pub fn cache_encode(key: &str, htp0: bool) -> String {
    format!("v3\n{key}\n{}", if htp0 { "htp0" } else { "none" })
}

pub fn cache_decode(saved: &str, key: &str) -> Option<bool> {
    let rest = saved.strip_prefix("v3\n")?;
    let (saved_key, verdict) = rest.rsplit_once('\n')?;
    (saved_key == key).then_some(verdict.trim() == "htp0")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn server_args_are_the_measured_shape_with_the_ram_sized_window() {
        let args = hexagon_server_args("/private/qwen.gguf", 43210, "/private/key", 12288);
        let joined = args.join(" ");
        for want in ["-dev HTP0", "-ngl 99", "-b 512", "-ub 256", "-fa on",
                     "-ctk q8_0", "-ctv q8_0", "-np 1", "-cram 0", "-t 6",
                     "-lm mmap", "--fit off", "--jinja", "--no-webui",
                     "--ctx-size 12288", "--host 127.0.0.1", "--port 43210",
                     "--api-key-file /private/key", "--alias qwen-local"] {
            assert!(joined.contains(want), "missing {want} in {joined}");
        }
        // Reasoning is per-request on the chat route, never a CLI flag
        // (THINKING-OFF-HEXAGON-1), and the key itself is never argv.
        assert!(!joined.contains("--reasoning-budget"));
        assert!(!args.iter().any(|a| a == "--api-key"));
    }

    #[test]
    fn detection_reads_only_the_available_devices_section() {
        assert_eq!(available_devices("Available devices:\n  HTP0: Hexagon (0 MiB, 0 MiB free)\n"), Some(true));
        assert_eq!(available_devices("Available devices:\n  (none)\n"), Some(false));
        assert_eq!(available_devices("Available devices: (none)\n"), Some(false));
        assert_eq!(available_devices("Available devices:\n  GPU0: Adreno (1 MiB, 1 MiB free)\n"), Some(false));
        // Diag/env/verbose HTP0 mentions outside the section never convict.
        assert_eq!(available_devices("[diag] GGML_HEXAGON_DEVICES=HTP0\nHTP0 probe\n"), None);
        assert_eq!(available_devices("[diag] HTP0\nAvailable devices:\n  (none)\n"), Some(false));
        assert_eq!(available_devices(""), None);
        assert_eq!(available_devices("Available devices:\n"), None);
        assert_eq!(available_devices("LLAMA_PROCESS_DONE rc=90"), None);
    }

    #[test]
    fn backend_lines_surface_the_op_split_bounded() {
        let log = "loading model\nllama_model_load: offloaded 33/33 layers to GPU\n\
                   sched_reserve: graph splits = 2\nHTP0 buffer\nplain line\nHTP0 buffer\n";
        let out = backend_lines(log);
        assert!(out.contains("offloaded 33/33"));
        assert!(out.contains("graph splits = 2"));
        assert_eq!(out.matches("HTP0 buffer").count(), 1);
        assert!(!out.contains("plain line"));
        assert!(backend_lines(&"HTP0 ".repeat(400)).len() <= 480);
        assert_eq!(backend_lines("nothing here"), "");
    }
    #[test]
    fn only_a_completed_probe_is_a_verdict() {
        let htp0 = "[diag] dlopen(libcdsprpc.so) in app process: OK\n\
                    Available devices:\n  HTP0: Hexagon (0 MiB, 0 MiB free)\n";
        let none = "Available devices:\n  (none)\n";
        // The real Fold7 shape: exit(0) inside llama_server, process
        // gone, NO done marker. This is the verdict the old code missed.
        assert_eq!(probe_verdict(htp0, false), Some(true));
        assert_eq!(probe_verdict(none, false), Some(false));
        // Still running without a marker: a partial log is not judged.
        assert_eq!(probe_verdict(htp0, true), None);
        assert_eq!(probe_verdict(none, true), None);
        // Marker shapes still work, running or not.
        assert_eq!(probe_verdict(&format!("{htp0}LLAMA_PROCESS_DONE rc=0"), true), Some(true));
        assert_eq!(probe_verdict(&format!("{none}LLAMA_PROCESS_DONE rc=0"), false), Some(false));
        // Death/crash without the section, diag-only, empty: no verdict.
        assert_eq!(probe_verdict("", false), None);
        assert_eq!(probe_verdict("[diag] HTP0 env\nLLAMA_PROCESS_DONE rc=90", false), None);
        assert_eq!(probe_verdict("Available devices:\n", false), None);
        assert_eq!(done_rc("x\nLLAMA_PROCESS_DONE rc=90\n").as_deref(), Some("rc=90"));
        assert_eq!(done_rc("no marker"), None);
    }

    #[test]
    fn poisoned_unversioned_cache_is_ignored() {
        let key = "37\t100204\tfingerprint";
        // The exact d70327f shape, and v2 from the marker-only
        // verdict, must not block a re-probe.
        assert_eq!(cache_decode(&format!("{key}\nnone"), key), None);
        assert_eq!(cache_decode(&format!("v2\n{key}\nnone"), key), None);
        assert_eq!(cache_decode(&cache_encode(key, false), key), Some(false));
        assert_eq!(cache_decode(&cache_encode(key, true), key), Some(true));
        assert_eq!(cache_decode(&cache_encode(key, true), "other"), None);
    }

    #[test]
    fn attempts_are_reason_coded_bounded_and_redacted() {
        let a = Attempt::new("probe_start_refused",
            "IllegalStateException: Not allowed to start service --api-key abc123");
        assert!(a.render().starts_with("probe_start_refused: IllegalStateException"));
        assert!(!a.render().contains("abc123"));
        assert_eq!(Attempt::decode(&a.encode()), Some(a));
        assert_eq!(Attempt::decode("garbage"), None);
        assert!(bounded(&"x ".repeat(500), 400).chars().count() <= 400);
        assert!(!bounded(&format!("key {}", "a".repeat(72)), 400).contains(&"a".repeat(72)));
        assert!(log_tail(&"line\n".repeat(200)).chars().count() <= 560);
        assert_eq!(PROBE_TIMEOUT_SECS, 180);
        assert!(HEALTH_TIMEOUT_SECS >= 300);
    }

}
