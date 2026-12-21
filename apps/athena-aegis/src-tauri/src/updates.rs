//! Explicit, signed application updates. No model prompts, data or secrets are sent.
//! Default development builds are deliberately update-disabled. A Windows release
//! must be compiled with --features signed-updates and a valid pinned public key
//! in the *generated* tauri.release.conf.json. The private key never enters git.
use serde::Serialize;
use tauri::AppHandle;
use tauri::Manager;

#[derive(Serialize)]
pub struct UpdateCapability {
    pub current_version: String,
    pub platform: &'static str,
    pub enabled: bool,
    pub automatic_install: bool,
    pub message: &'static str,
}

#[tauri::command]
pub fn app_update_capability(app: AppHandle) -> UpdateCapability {
    let enabled = cfg!(all(target_os = "windows", feature = "signed-updates"));
    UpdateCapability {
        current_version: app.package_info().version.to_string(),
        platform: if cfg!(target_os = "android") { "android" } else { "windows" },
        enabled,
        automatic_install: false,
        message: if enabled {
            "Signed Windows releases can be checked and installed with your approval."
        } else if cfg!(all(target_os = "windows", feature = "windows-msix")) {
            "Open the newer signed PC installer supplied with your installation access. Windows App Installer verifies the publisher and offers to update this installation."
        } else if cfg!(target_os = "android") {
            "Android releases require a verified website APK and Android's installer confirmation. No APK is published yet."
        } else {
            "Updates are disabled in this developer build. Production requires signed releases and a pinned update key."
        },
    }
}

#[cfg(all(target_os = "windows", feature = "signed-updates"))]
pub mod signed {
    use serde::Serialize;
    use std::sync::Mutex;
    use tauri::{ipc::Channel, AppHandle, State};
    use tauri_plugin_updater::{Update, UpdaterExt};

    #[derive(Default)]
    pub struct PendingUpdate(pub Mutex<Option<Update>>);

    #[derive(Serialize)]
    pub struct AvailableUpdate {
        pub available: bool,
        pub version: Option<String>,
        pub current_version: String,
        pub message: String,
    }

    #[derive(Clone, Serialize)]
    #[serde(tag = "event", rename_all = "snake_case")]
    pub enum UpdateProgress {
        Started { total_bytes: Option<u64> },
        Progress { bytes: u64 },
        Finished,
    }

    #[tauri::command]
    pub async fn check_app_update(
        app: AppHandle,
        pending: State<'_, PendingUpdate>,
    ) -> Result<AvailableUpdate, String> {
        // Strictly configured HTTPS endpoint and Tauri's pinned public key.
        // The response cannot choose a new trust key or disable signature checks.
        let update = app.updater().map_err(|_| "Signed updater not configured")?
            .check().await.map_err(|_| "Could not check the official signed release feed")?;
        let version = update.as_ref().map(|item| item.version.clone());
        *pending.0.lock().map_err(|_| "Update state unavailable")? = update;
        Ok(AvailableUpdate {
            available: version.is_some(),
            version,
            current_version: app.package_info().version.to_string(),
            message: "Signed update source checked. No installation occurs without your approval.".into(),
        })
    }

    #[tauri::command]
    pub async fn install_app_update(
        pending: State<'_, PendingUpdate>,
        on_event: Channel<UpdateProgress>,
    ) -> Result<(), String> {
        // Only a previously checked update resource from the trusted updater
        // can be installed. This IPC command accepts no file path or URL.
        let update = pending.0.lock().map_err(|_| "Update state unavailable")?
            .take().ok_or("Check for a signed release first")?;
        let mut started = false;
        update.download_and_install(
            |bytes, total| {
                if !started {
                    started = true;
                    let _ = on_event.send(UpdateProgress::Started { total_bytes: total.map(|n| n as u64) });
                }
                let _ = on_event.send(UpdateProgress::Progress { bytes: bytes as u64 });
            },
            || {
                let _ = on_event.send(UpdateProgress::Finished);
            },
        ).await.map_err(|_| "Signed update download or installation failed")?;
        // Windows Tauri updater launches its installer and exits the current
        // application. Existing OS/signature checks cannot be bypassed here.
        Ok(())
    }
}
