//! THIS-PC-1: what an owner asks of the computer itself.
//!
//! "How much space is left?", "why is it so slow?", "what is my IP address?"
//! and "set the volume to 50". She used to say that she cannot see or do any
//! of it. The facts are read when the owner asks, shown to them and sent
//! nowhere, and the model cannot call either command.
use serde::Serialize;

#[derive(Serialize, Debug, Default)]
pub struct PcState {
    pub memory_bytes: Option<u64>,
    pub memory_free_bytes: Option<u64>,
    pub disk_bytes: Option<u64>,
    pub disk_free_bytes: Option<u64>,
    /// How long ago the computer was started.
    pub up_seconds: Option<u64>,
    /// None on a computer without a battery.
    pub battery_percent: Option<u8>,
    pub plugged_in: Option<bool>,
    /// The address on the home network. The one on the internet belongs to
    /// the router, and finding it out would mean asking a website.
    pub address: Option<String>,
}

#[tauri::command]
pub async fn pc_state() -> Result<PcState, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let memory = crate::quick_lane::device_memory();
        // The disk Windows itself is on is the one that slows a PC when full.
        let disk = std::env::var_os("SystemDrive").map(|drive| std::path::PathBuf::from(drive).join("\\")).unwrap_or_else(|| "/".into());
        let (battery_percent, plugged_in) = battery().map_or((None, None), |(percent, plugged)| (Some(percent), Some(plugged)));
        PcState {
            memory_bytes: memory.map(|m| m.total_kib * 1024),
            memory_free_bytes: memory.map(|m| m.available_kib * 1024),
            disk_bytes: fs4::total_space(&disk).ok(),
            disk_free_bytes: fs4::available_space(&disk).ok(),
            up_seconds: up_seconds(),
            battery_percent,
            plugged_in,
            address: crate::memory_share::own_address().map(|address| address.to_string()),
        }
    }).await.map_err(|_| "Looking at this computer was interrupted.".to_string())
}

#[cfg(windows)]
fn up_seconds() -> Option<u64> {
    #[link(name = "kernel32")]
    extern "system" { fn GetTickCount64() -> u64; }
    // SAFETY: takes nothing and only returns a number.
    Some(unsafe { GetTickCount64() } / 1000)
}
#[cfg(not(windows))]
fn up_seconds() -> Option<u64> {
    std::fs::read_to_string("/proc/uptime").ok()?.split('.').next()?.parse().ok()
}

/// Percent left, and whether it is plugged in.
#[cfg(windows)]
fn battery() -> Option<(u8, bool)> {
    /// SYSTEM_POWER_STATUS (winbase.h).
    #[repr(C)]
    #[derive(Default)]
    struct Status { line: u8, flag: u8, percent: u8, saver: u8, life: u32, full_life: u32 }
    #[link(name = "kernel32")]
    extern "system" { fn GetSystemPowerStatus(status: *mut Status) -> i32; }
    let mut status = Status::default();
    // SAFETY: `status` is a live, writable SYSTEM_POWER_STATUS and the call
    // keeps no pointer to it.
    if unsafe { GetSystemPowerStatus(&mut status) } == 0 { return None; }
    battery_from(status.line, status.flag, status.percent)
}
#[cfg(not(windows))]
fn battery() -> Option<(u8, bool)> { None }

#[cfg_attr(not(windows), allow(dead_code))]
fn battery_from(line: u8, flag: u8, percent: u8) -> Option<(u8, bool)> {
    const NO_BATTERY: u8 = 128;
    const UNKNOWN: u8 = 255;
    (flag != UNKNOWN && flag & NO_BATTERY == 0 && percent <= 100).then_some((percent, line == 1))
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Loudness { pub percent: u8, pub muted: bool }

/// Where the volume goes: an exact place, or a step from where it is.
fn wanted(now: u8, to: Option<i32>, by: Option<i32>) -> u8 {
    to.unwrap_or(i32::from(now)).saturating_add(by.unwrap_or(0)).clamp(0, 100) as u8
}

/// The volume of the speakers or headphones Windows plays through now.
/// Without any wish it only says how loud they are.
#[tauri::command]
pub async fn pc_volume(to: Option<i32>, by: Option<i32>, mute: Option<bool>) -> Result<Loudness, String> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(move || speakers::set(to, by, mute).map_err(|_| "Windows found no speakers or headphones to change.".to_string()))
            .await.map_err(|_| "Changing the volume was interrupted.".to_string())?
    }
    #[cfg(not(windows))]
    {
        let _ = (wanted(0, to, by), mute);
        Err("I can change the volume on a Windows PC. Here, use the volume buttons.".into())
    }
}

#[cfg(windows)]
mod speakers {
    use super::{wanted, Loudness};
    use windows::Win32::Media::Audio::{eConsole, eRender, Endpoints::IAudioEndpointVolume, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_ALL, COINIT_MULTITHREADED};

    /// Gives Windows' COM back on this thread, whatever happened in between.
    struct Com(bool);
    impl Drop for Com { fn drop(&mut self) { if self.0 { unsafe { CoUninitialize() } } } }

    pub fn set(to: Option<i32>, by: Option<i32>, mute: Option<bool>) -> windows::core::Result<Loudness> {
        // SAFETY: plain COM calls on this one thread; every pointer comes from
        // the call before it and is released before `_com` is dropped.
        unsafe {
            let _com = Com(CoInitializeEx(None, COINIT_MULTITHREADED).is_ok());
            let devices: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
            let volume: IAudioEndpointVolume = devices.GetDefaultAudioEndpoint(eRender, eConsole)?.Activate(CLSCTX_ALL, None)?;
            let now = (volume.GetMasterVolumeLevelScalar()? * 100.0).round() as u8;
            let next = wanted(now, to, by);
            if next != now { volume.SetMasterVolumeLevelScalar(f32::from(next) / 100.0, std::ptr::null())?; }
            // A volume the owner asked for is meant to be heard.
            let mute = mute.or((next != now && next > 0).then_some(false));
            if let Some(mute) = mute { volume.SetMute(mute, std::ptr::null())?; }
            Ok(Loudness { percent: (volume.GetMasterVolumeLevelScalar()? * 100.0).round() as u8, muted: volume.GetMute()?.as_bool() })
        }
    }
}

/// PC-HOWTO-1: the pages of Windows Settings that belong to an answer in
/// ui/pc-howto.mjs. Opening one changes nothing. The addresses are the ones in
/// Microsoft's list, learn.microsoft.com, "Launch Windows Settings".
const PAGES: [(&str, &str); 29] = [
    ("home", "ms-settings:"),
    ("wifi", "ms-settings:network-wifi"),
    ("network", "ms-settings:network-status"),
    ("display", "ms-settings:display"),
    ("nightlight", "ms-settings:nightlight"),
    ("textsize", "ms-settings:easeofaccess-display"),
    ("pointer", "ms-settings:easeofaccess-mousepointer"),
    ("notifications", "ms-settings:notifications"),
    ("apps", "ms-settings:appsfeatures"),
    ("defaultapps", "ms-settings:defaultapps"),
    ("startup", "ms-settings:startupapps"),
    ("bluetooth", "ms-settings:bluetooth"),
    ("printers", "ms-settings:printers"),
    ("background", "ms-settings:personalization-background"),
    ("colors", "ms-settings:personalization-colors"),
    ("taskbar", "ms-settings:taskbar"),
    ("signin", "ms-settings:signinoptions"),
    ("storage", "ms-settings:storagesense"),
    ("cleanup", "ms-settings:storagerecommendations"),
    ("update", "ms-settings:windowsupdate"),
    ("recovery", "ms-settings:recovery"),
    ("security", "ms-settings:windowsdefender"),
    ("power", "ms-settings:powersleep"),
    ("time", "ms-settings:dateandtime"),
    ("language", "ms-settings:regionlanguage"),
    ("camera", "ms-settings:privacy-webcam"),
    ("microphone", "ms-settings:privacy-microphone"),
    ("sound", "ms-settings:sound"),
    ("about", "ms-settings:about"),
];

/// Open one of those pages. The name comes from the list, never an address.
#[tauri::command]
pub async fn pc_settings(page: String) -> Result<(), String> {
    let address = settings_page(&page).ok_or("Windows Settings has no such page.")?;
    tauri::async_runtime::spawn_blocking(move || crate::pc_open::launch(address)).await.map_err(|_| "Windows Settings did not open.".to_string())?
}
fn settings_page(name: &str) -> Option<&'static str> {
    PAGES.iter().find(|(known, _)| *known == name).map(|(_, address)| *address)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn this_machine_says_how_it_is() {
        let state = tauri::async_runtime::block_on(pc_state()).unwrap();
        let (memory, free) = (state.memory_bytes.unwrap(), state.memory_free_bytes.unwrap());
        assert!(free > 0 && free <= memory);
        let (disk, left) = (state.disk_bytes.unwrap(), state.disk_free_bytes.unwrap());
        assert!(disk > 0 && left <= disk);
        assert!(state.up_seconds.unwrap() > 0);
    }

    #[test]
    fn only_the_pages_on_the_list_open() {
        for (name, address) in PAGES {
            assert!(address.starts_with("ms-settings:"), "{address}");
            assert_eq!(settings_page(name), Some(address));
        }
        for other in ["", "ms-settings:display", "https://example.com", "cmd.exe", "display&calc", "Display"] { assert_eq!(settings_page(other), None); }
    }

    #[test]
    fn a_volume_stays_between_silent_and_full() {
        assert_eq!(wanted(30, Some(50), None), 50);
        assert_eq!(wanted(30, None, Some(10)), 40);
        assert_eq!(wanted(5, None, Some(-10)), 0);
        assert_eq!(wanted(95, None, Some(10)), 100);
        assert_eq!(wanted(30, Some(900), None), 100);
        assert_eq!(wanted(30, None, Some(i32::MAX)), 100);
        assert_eq!(wanted(30, None, None), 30);
    }

    #[test]
    fn a_pc_without_a_battery_has_none() {
        assert_eq!(battery_from(1, 128, 255), None);
        assert_eq!(battery_from(255, 255, 255), None);
        assert_eq!(battery_from(0, 1, 82), Some((82, false)));
        assert_eq!(battery_from(1, 8, 100), Some((100, true)));
    }
}
