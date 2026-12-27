//! Local, opt-in preflight; never performs network access, tool execution,
//! hardware probing beyond logical CPU count, or unapproved file traversal.
//! Resource integrity is checked only when the user explicitly requests it.
use serde::Serialize;
use tauri::{AppHandle, Manager};

#[derive(Clone, Serialize)]
pub struct Check {
    pub id: &'static str,
    pub name: &'static str,
    pub status: &'static str, // pass | blocked | info
    pub detail: String,
}
#[derive(Serialize)]
pub struct Report {
    pub platform: &'static str,
    pub model: &'static str,
    pub cpu_threads: Option<usize>,
    pub ready_to_start: bool,
    pub checks: Vec<Check>,
    pub notice: &'static str,
}
fn check(id: &'static str, name: &'static str, status: &'static str, detail: impl Into<String>) -> Check {
    Check { id, name, status, detail: detail.into() }
}
pub fn summary_ready(checks: &[Check]) -> bool {
    ["model", "runtime"].iter().all(|required| {
        checks.iter().any(|item| item.id == *required && item.status == "pass")
    })
}
/// BRAIN-CARD-1: the brain stopped by itself and is still down, or it runs
/// without a graphics card that gave out.
pub fn brain_troubles(state: &super::AppState) -> Vec<Check> {
    let Ok(inner) = state.engine.lock() else { return Vec::new() };
    let mut troubles = Vec::new();
    if let Some(why) = inner.stopped.filter(|_| !inner.running()) { troubles.push(check("last_answer", "Model process", "blocked", why)); }
    if let Some((status, detail)) = super::engine_cards::told(&inner.cards, &inner.lost) { troubles.push(check("graphics_card", "Graphics card", status, detail)); }
    troubles
}
pub fn collect(app: &AppHandle) -> Report {
    let platform = if cfg!(target_os = "android") { "android" } else { "windows" };
    let model = super::current_model();
    let mut checks = Vec::new();

    if super::local_server_mode() {
        checks.push(check("local_server", "Local Qwen server connection", "info",
            "The Qwen runtime banner checks the local server this PC app is connected to."));
    } else {
        let paths = super::files(app);
        match paths {
            Ok((model_path, runtime_path)) => {
                // Manifest hashes must come from an approved release, never
                // from a hash computed by the user interface itself.
                let model_ok = super::expected_artifact_hash("model_sha256")
                    .and_then(|hash| super::verify_file(&model_path, &hash)).is_ok();
                checks.push(check("model", "Qwen model bundle",
                    if model_ok { "pass" } else { "blocked" },
                    if model_ok {
                        "Bundled model matches the approved SHA-256 in this app release."
                    } else {
                        "Model unavailable or unverified. On Android, start Qwen once to prepare the bundled model."
                    }));
                let runtime_ok = super::verify_engine(&runtime_path).is_ok();
                checks.push(check("runtime", "Native inference executable",
                    if runtime_ok { "pass" } else { "blocked" },
                    if runtime_ok {
                        "Bundled native runtime matches the approved release SHA-256."
                    } else {
                        "Approved runtime digest missing or bundled executable absent/invalid."
                    }));
                // The bigger or own model in use is not hash-pinned: this is
                // the same look at the file that starting it takes.
                #[cfg(not(target_os = "android"))]
                {
                    let chosen = super::pc_models::active();
                    if !chosen.bundled {
                        let found = super::pc_owner_model(app, chosen);
                        checks.push(check("chosen_brain", "Chosen model file",
                            if found.is_ok() { "pass" } else { "blocked" },
                            match found {
                                Ok(_) => format!("{} is on this PC and is a GGUF file. Its contents are not hashed.", chosen.display),
                                Err(why) => why.chars().take(560).collect(),
                            }));
                    }
                }
            }
            Err(_) => {
                checks.push(check("model", "Qwen model bundle", "blocked",
                    "Unable to locate approved packaged model resources."));
                checks.push(check("runtime", "Native inference executable", "blocked",
                    "Unable to locate approved packaged inference runtime."));
            }
        }
    }

    // BRAIN-CARD-1: good files are not all. She may have stopped answering.
    checks.extend(brain_troubles(&app.state::<super::AppState>()));

    // PHONE-LINEUP-1: standard shows the device/targetSdk, the
    // reason-coded last attempt, the probe log tail (Available
    // devices line included), and the backend/op-split lines in one
    // System readiness screenshot. No log, no claim. Lite and PC keep
    // the CPU runner check; an unknown variant asset says so.
    #[cfg(target_os = "android")]
    let hexagon = super::android_bundle::brain().is_ok_and(|brain| brain.kin() != super::phone_variant::PhoneVariant::Lite);
    #[cfg(not(target_os = "android"))]
    let hexagon = false;
    #[cfg(target_os = "android")]
    if hexagon {
        let private = super::android_bundle::private_dir().ok();
        let get = |f: &dyn Fn(&std::path::Path) -> String| {
            private.as_deref().map(f).unwrap_or_default()
        };
        checks.push(check("hexagon_device", "Hexagon device", "info",
            super::android_hexagon::device_detail()));
        let last = private.as_deref()
            .and_then(super::android_hexagon::last_result);
        // PHONE-2B-1: the 2B answers on the CPU when Hexagon does not start.
        let also_cpu = super::android_bundle::brain().map(super::phone_variant::PhoneVariant::kin) == Ok(super::phone_variant::PhoneVariant::Middle);
        checks.push(check("hexagon_last_result", "Hexagon last attempt",
            match &last { Some(a) if a.code == "ok" => "pass",
                          Some(_) if also_cpu => "info",
                          Some(_) => "blocked", None => "info" },
            match &last {
                Some(a) => super::hexagon_plan::bounded(&a.render(), 560),
                None => "No Hexagon attempt recorded on this phone yet.".to_string(),
            }));
        for (id, name, detail, empty) in [
            ("hexagon_probe_log", "Hexagon probe log tail",
             get(&super::android_hexagon::probe_log_tail),
             "No Hexagon probe log on this phone yet."),
            ("hexagon_backend", "Hexagon backend log",
             get(&super::android_hexagon::backend_detail),
             "No backend/op-split lines yet; no on-NPU claim without them."),
            ("hexagon_server_log", "Hexagon server log tail",
             get(&super::android_hexagon::server_log_tail),
             "No Hexagon server log on this phone yet; the 4B does not serve on CPU."),
        ] {
            checks.push(check(id, name, "info",
                if detail.is_empty() { empty.to_string() } else { detail }));
        }
    }
    #[cfg(target_os = "android")]
    if let Err(why) = super::android_bundle::variant() {
        if super::android_bundle::private_dir().is_ok() {
            checks.push(check("phone_variant", "Phone variant", "blocked", why));
        }
    }
    #[cfg(target_os = "android")]
    let runner = super::android_bundle::brain().map(super::phone_variant::PhoneVariant::kin) != Ok(super::phone_variant::PhoneVariant::Standard);
    #[cfg(not(target_os = "android"))]
    let runner = !hexagon;
    if runner {
        checks.push(check("runner_log", "Inference runner", "info", super::runner_log_detail()));
    }
    // How she works, not something that was tested here: never "pass".
    checks.push(check("aegis_output", "Aegis output protection", "info",
        "Native credential-shape screening applies to every answer. This is not full protection."));
    checks.push(check("aegis_tools", "Action approval", "info",
        "Writing or moving files and opening programs wait for the owner's yes; arguments are validated again natively."));
    checks.push(check("memory", "Conversations kept on this device", "info",
        "Off until the owner turns it on under Memory. Kept chats are stored on this device."));
    checks.push(check("updates", "Signed app updates",
        if cfg!(all(target_os = "windows", feature = "signed-updates")) { "pass" } else { "info" },
        if cfg!(all(target_os = "windows", feature = "signed-updates")) {
            "Signed updater is compiled in; real feed and signer still require deployment verification."
        } else if cfg!(all(target_os = "windows", feature = "windows-msix")) {
            "This PC edition upgrades through a newer signed package in Windows App Installer."
        } else if super::local_server_mode() {
            "On the test rig, the PC app is rebuilt from the latest verified checkout each time the launcher runs."
        } else {
            "This build does not install updates by itself. Android checks the signature and asks before a new APK goes in."
        }));

    Report {
        platform, model,
        cpu_threads: std::thread::available_parallelism().ok().map(|v| v.get()),
        ready_to_start: summary_ready(&checks),
        checks,
        notice: "These checks run on your device. Inference, available RAM/VRAM, GPU compatibility, battery use, and token speed require separate tests.",
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn readiness_requires_both_approved_artifacts() {
        assert!(!summary_ready(&[]));
        assert!(!summary_ready(&[check("model","Model","pass","ok")]));
        assert!(!summary_ready(&[check("model","Model","blocked","no"),check("runtime","Runtime","pass","ok")]));
        assert!(summary_ready(&[check("model","Model","pass","ok"),check("runtime","Runtime","pass","ok")]));
    }
    #[test]
    fn a_security_check_does_not_replace_a_verified_model() {
        assert!(!summary_ready(&[check("aegis_output","Security","pass","ok")]));
    }
}
