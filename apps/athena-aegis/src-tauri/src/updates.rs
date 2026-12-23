//! Signed application updates. No model prompts, data or secrets are sent.
//! INSTALL-1: an update may download in the background and go in when Athena
//! closes, while the owner's switch in the Update Center is on.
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
        automatic_install: enabled,
        message: if enabled {
            "Athena can keep herself up to date. Every update must carry the signature this copy was built to trust."
        } else if cfg!(all(target_os = "windows", feature = "windows-msix")) {
            "Open the newer signed PC installer supplied with your installation access. Windows App Installer verifies the publisher and offers to update this installation."
        } else if cfg!(target_os = "android") {
            "Android releases require a verified website APK and Android's installer confirmation. No APK is published yet."
        } else {
            "This copy does not update itself. It was built without an update key, so newer versions are installed by hand."
        },
    }
}

/// INSTALL-1: what may be done while Athena closes. An update that starts as
/// Windows itself shuts down could be cut off halfway, so it waits.
#[cfg_attr(not(all(target_os = "windows", feature = "signed-updates")), allow(dead_code))]
fn may_install_on_close(ready: bool, windows_is_shutting_down: bool) -> bool { ready && !windows_is_shutting_down }

#[cfg(all(target_os = "windows", feature = "signed-updates"))]
pub mod signed {
    use serde::Serialize;
    use std::sync::Mutex;
    use tauri::{ipc::Channel, AppHandle, Manager, State};
    use tauri_plugin_updater::{Update, UpdaterExt};
    use crate::went_online;

    /// Found on the feed, not downloaded.
    #[derive(Default)]
    pub struct PendingUpdate(pub Mutex<Option<Update>>);

    /// Downloaded, with its signature checked against the pinned key. Held in
    /// memory, so nothing on the disk can be swapped before it is installed;
    /// the updater checks the signature once more as it installs.
    #[derive(Default)]
    pub struct ReadyUpdate(pub Mutex<Option<(Update, Vec<u8>)>>);

    impl ReadyUpdate {
        fn version(&self) -> Option<String> { self.0.lock().ok()?.as_ref().map(|(update, _)| update.version.clone()) }
        fn take(&self) -> Option<(Update, Vec<u8>)> { self.0.lock().ok()?.take() }
    }

    #[derive(Serialize)]
    pub struct AvailableUpdate {
        pub available: bool,
        pub version: Option<String>,
        pub current_version: String,
        pub message: String,
        /// Downloaded already; it goes in when Athena closes.
        pub ready: bool,
        /// What changed, in the release's own words.
        pub notes: Option<String>,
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
        ready: State<'_, ReadyUpdate>,
    ) -> Result<AvailableUpdate, String> {
        // Strictly configured HTTPS endpoint and Tauri's pinned public key.
        // The response cannot choose a new trust key or disable signature checks.
        let feed = app.config().plugins.0.get("updater").and_then(|u| u["endpoints"][0].as_str())
            .and_then(|address| reqwest::Url::parse(address).ok()).ok_or("Signed updater not configured")?;
        went_online::leaving(&feed)?;
        let update = app.updater().map_err(|_| "Signed updater not configured")?
            .check().await.map_err(|_| "Could not check the official signed release feed")?;
        let version = update.as_ref().map(|item| item.version.clone());
        let notes = update.as_ref().and_then(|item| item.body.clone()).map(|n| n.chars().take(4000).collect());
        *pending.0.lock().map_err(|_| "Update state unavailable")? = update;
        Ok(AvailableUpdate {
            available: version.is_some(),
            ready: version.is_some() && ready.version() == version,
            version, notes,
            current_version: app.package_info().version.to_string(),
            message: "Signed update source checked.".into(),
        })
    }

    async fn download(update: &Update, on_event: &Channel<UpdateProgress>) -> Result<Vec<u8>, String> {
        went_online::leaving(&update.download_url)?;
        let mut started = false;
        let coming = update.download(
            |bytes, total| {
                if !started {
                    started = true;
                    let _ = on_event.send(UpdateProgress::Started { total_bytes: total });
                }
                let _ = on_event.send(UpdateProgress::Progress { bytes: bytes as u64 });
            },
            || { let _ = on_event.send(UpdateProgress::Finished); },
        );
        tokio::select! {
            done = coming => done.map_err(|_| "The update could not be downloaded, or its signature did not match.".to_string()),
            _ = went_online::told_to_stop() => Err(went_online::OFFLINE.into()),
        }
    }

    /// Bring the checked update down and hold it until Athena closes.
    #[tauri::command]
    pub async fn download_app_update(
        pending: State<'_, PendingUpdate>,
        ready: State<'_, ReadyUpdate>,
        on_event: Channel<UpdateProgress>,
    ) -> Result<String, String> {
        let update = pending.0.lock().map_err(|_| "Update state unavailable")?
            .clone().ok_or("Check for a signed release first")?;
        let version = update.version.clone();
        if ready.version().as_deref() == Some(version.as_str()) { return Ok(version); }
        let bytes = download(&update, &on_event).await?;
        *ready.0.lock().map_err(|_| "Update state unavailable")? = Some((update, bytes));
        Ok(version)
    }

    /// Automatic updates were switched off: nothing goes in at closing time.
    #[tauri::command]
    pub fn discard_app_update(ready: State<'_, ReadyUpdate>) { ready.take(); }

    /// Install now and open Athena again. Uses the held download, or fetches
    /// it first. This IPC command accepts no file path or URL.
    #[tauri::command]
    pub async fn install_app_update(
        app: AppHandle,
        pending: State<'_, PendingUpdate>,
        ready: State<'_, ReadyUpdate>,
        on_event: Channel<UpdateProgress>,
    ) -> Result<(), String> {
        let (update, bytes) = match ready.take() {
            Some(held) => held,
            None => {
                let update = pending.0.lock().map_err(|_| "Update state unavailable")?
                    .clone().ok_or("Check for a signed release first")?;
                let bytes = download(&update, &on_event).await?;
                (update, bytes)
            }
        };
        stop_model(&app);
        // Windows launches the installer and this process ends here.
        update.restart_after_install(true).install(bytes).map_err(|_| "The update could not be started. Athena is unchanged.".into())
    }

    /// The model's server is a separate program inside the installation
    /// folder. While it runs, Windows will not let the installer replace it.
    fn stop_model(app: &AppHandle) {
        if let Some(state) = app.try_state::<crate::AppState>() { let _ = crate::stop_engine(&state); }
    }

    #[link(name = "user32")]
    extern "system" { fn GetSystemMetrics(index: i32) -> i32; }
    const SM_SHUTTINGDOWN: i32 = 0x2000;

    /// One is downloaded, and goes in when Athena closes.
    pub fn waits(app: &AppHandle) -> bool { app.try_state::<ReadyUpdate>().is_some_and(|ready| ready.version().is_some()) }

    /// `comes_back`: she stays by the clock, so the installer starts her again
    /// (STAY-READY-1), and so does she herself when it did not go in.
    pub fn install_on_close(app: &AppHandle, comes_back: bool) {
        let Some(ready) = app.try_state::<ReadyUpdate>() else { return };
        // SAFETY: a documented call that takes a number and returns one.
        let shutting_down = unsafe { GetSystemMetrics(SM_SHUTTINGDOWN) } != 0;
        if !super::may_install_on_close(ready.version().is_some(), shutting_down) { return; }
        let Some((update, bytes)) = ready.take() else { return };
        stop_model(app);
        if update.restart_after_install(comes_back).install(bytes).is_err() && comes_back {
            if let Ok(own) = std::env::current_exe() { let _ = std::process::Command::new(own).spawn(); }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn an_update_never_starts_while_windows_shuts_down() {
        assert!(may_install_on_close(true, false));
        assert!(!may_install_on_close(true, true));
        assert!(!may_install_on_close(false, false));
    }
}
