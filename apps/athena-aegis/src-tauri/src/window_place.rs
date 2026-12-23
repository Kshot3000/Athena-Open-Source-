//! WINDOW-KEEP-1: she opens where she was left, and as large.
//!
//! Her window opened at 1380 x 850 every time. An owner who works with her
//! maximised, or on the second screen, set that up again at every start
//! (owner, 2026-12-23: "improving User experience and interface"). The size,
//! the place and "maximised" of her main window are kept in a small file
//! beside her other settings and given to the window before it is drawn, so
//! nothing jumps.
//!
//! The file holds one line of five numbers, in the units tauri.conf.json
//! speaks, for the window as it is when not maximised: leaving "maximised"
//! goes back to that. Nothing else is kept there.
// Only Windows keeps a place so far: elsewhere the rules below are just tested.
#![cfg_attr(not(target_os = "windows"), allow(dead_code))]

/// Where the window stands and how large it is inside its frame.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place { pub x: f64, pub y: f64, pub width: f64, pub height: f64, pub maximized: bool }

/// minWidth and minHeight of tauri.conf.json: she is never kept smaller.
pub const SMALLEST: (f64, f64) = (850.0, 610.0);
/// No screen is larger, and a number beyond it is a broken file.
const LARGEST: f64 = 16_384.0;
/// Windows parks a minimised window at -32000: that is not a place.
const PARKED: f64 = -30_000.0;
/// How much of the top edge must be on a screen to take hold of the window.
const HOLD: (f64, f64) = (160.0, 28.0);
/// The top edge is about this high.
const BAR: f64 = 40.0;

/// A place that can be believed, or nothing.
pub fn sound(place: Place) -> Option<Place> {
    let numbers = [place.x, place.y, place.width, place.height];
    if numbers.iter().any(|number| !number.is_finite()) { return None; }
    if place.width < SMALLEST.0 || place.height < SMALLEST.1 || place.width > LARGEST || place.height > LARGEST { return None; }
    if place.x <= PARKED || place.y <= PARKED || place.x.abs() > 4.0 * LARGEST || place.y.abs() > 4.0 * LARGEST { return None; }
    Some(place)
}

/// The one line of the file.
pub fn written(place: &Place) -> String {
    format!("{} {} {} {} {}\n", place.x.round(), place.y.round(), place.width.round(), place.height.round(), u8::from(place.maximized))
}

/// Read back. Anything that is not five sound numbers is no place.
pub fn read(text: &str) -> Option<Place> {
    let mut numbers = text.split_whitespace().map(str::parse::<f64>);
    let mut next = || numbers.next()?.ok();
    let (x, y, width, height, maximized) = (next()?, next()?, next()?, next()?, next()?);
    if numbers.next().is_some() || (maximized != 0.0 && maximized != 1.0) { return None; }
    sound(Place { x, y, width, height, maximized: maximized == 1.0 })
}

/// Whether enough of the window's top edge lies on one of the screens. Each
/// screen is (x, y, width, height), in the same units as the window.
pub fn in_reach(x: f64, y: f64, width: f64, screens: &[(f64, f64, f64, f64)]) -> bool {
    screens.iter().any(|&(left, top, wide, high)| {
        let across = (x + width).min(left + wide) - x.max(left);
        let down = (y + BAR).min(top + high) - y.max(top);
        across >= HOLD.0 && down >= HOLD.1
    })
}

#[cfg(target_os = "windows")]
mod kept {
    use super::{in_reach, read, sound, written, Place};
    use std::path::PathBuf;
    use std::sync::Mutex;
    use tauri::{utils::config::WindowConfig, Webview, WebviewWindow, Window, WindowEvent};

    /// The file, the place as it is now, and whether that differs from the file.
    static NOW: Mutex<Option<(PathBuf, Option<Place>, bool)>> = Mutex::new(None);

    /// Before her window exists: the kept place goes into its description.
    pub fn open(identifier: &str, window: &mut WindowConfig) {
        let Some(file) = std::env::var_os("APPDATA").map(|folder| PathBuf::from(folder).join(identifier).join("window-place.txt")) else { return };
        let found = std::fs::read_to_string(&file).ok().and_then(|text| read(&text));
        if let Some(place) = found {
            (window.x, window.y, window.width, window.height) = (Some(place.x), Some(place.y), place.width, place.height);
            window.maximized = place.maximized;
        }
        if let Ok(mut now) = NOW.lock() { *now = Some((file, found, false)); }
    }

    /// Once her window is there. A place on a screen that is no longer plugged
    /// in is given up: she comes to the middle of the screen she is on.
    pub fn settle(window: &WebviewWindow) {
        if let (Ok(at), Ok(size), Ok(screens)) = (window.outer_position(), window.outer_size(), window.available_monitors()) {
            let screens: Vec<_> = screens.iter().map(|screen| (f64::from(screen.position().x), f64::from(screen.position().y), f64::from(screen.size().width), f64::from(screen.size().height))).collect();
            if !screens.is_empty() && !in_reach(f64::from(at.x), f64::from(at.y), f64::from(size.width), &screens) { let _ = window.center(); }
        }
        note(&AsRef::<Webview>::as_ref(window).window());
    }

    /// Her place as it is now, remembered. A minimised window has none, and a
    /// maximised one keeps the place it will go back to.
    fn note(window: &Window) {
        if window.is_minimized().unwrap_or(false) || window.is_fullscreen().unwrap_or(false) { return; }
        let Ok(mut now) = NOW.lock() else { return };
        let Some((_, place, changed)) = now.as_mut() else { return };
        if window.is_maximized().unwrap_or(false) {
            if let Some(place) = place { if !place.maximized { place.maximized = true; *changed = true; } }
            return;
        }
        let (Ok(at), Ok(size), Ok(scale)) = (window.outer_position(), window.inner_size(), window.scale_factor()) else { return };
        let fresh = sound(Place { x: f64::from(at.x) / scale, y: f64::from(at.y) / scale, width: f64::from(size.width) / scale, height: f64::from(size.height) / scale, maximized: false });
        if fresh.is_some() && fresh != *place { *place = fresh; *changed = true; }
    }

    /// Written when it differs from the file: not at every step of a drag.
    fn keep() {
        let Ok(mut now) = NOW.lock() else { return };
        let Some((file, Some(place), changed)) = now.as_mut() else { return };
        if !*changed { return; }
        if let Some(folder) = file.parent() { let _ = std::fs::create_dir_all(folder); }
        if std::fs::write(&*file, written(place)).is_ok() { *changed = false; }
    }

    /// Her window moved or changed size: remembered. Written when she is left
    /// for another window, hidden or closed.
    pub fn window_event(window: &Window, event: &WindowEvent) {
        if window.label() != "main" { return; }
        match event {
            WindowEvent::Moved(_) | WindowEvent::Resized(_) => note(window),
            WindowEvent::Focused(false) | WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed => keep(),
            _ => {}
        }
    }
}
#[cfg(target_os = "windows")]
pub use kept::{open, settle, window_event};

#[cfg(test)]
mod tests {
    use super::*;

    const ONE: [(f64, f64, f64, f64); 1] = [(0.0, 0.0, 2560.0, 1440.0)];

    #[test]
    fn a_place_comes_back_as_it_was_written() {
        let place = Place { x: 212.0, y: 96.0, width: 1396.0, height: 889.0, maximized: true };
        assert_eq!(written(&place), "212 96 1396 889 1\n");
        assert_eq!(read(&written(&place)), Some(place));
        // A window on a screen to the left or above stands at numbers below zero.
        let left = Place { x: -1900.0, y: -40.0, width: 1380.0, height: 850.0, maximized: false };
        assert_eq!(read(&written(&left)), Some(left));
        // Half dots of a scaled screen are rounded.
        assert_eq!(read(&written(&Place { x: 10.4, y: 20.5, width: 1380.6, height: 850.2, maximized: false })), Some(Place { x: 10.0, y: 21.0, width: 1381.0, height: 850.0, maximized: false }));
    }

    #[test]
    fn a_broken_file_is_no_place() {
        for text in ["", "\n", "212 96 1396", "212 96 1396 889", "212 96 1396 889 1 7", "a b c d e", "212 96 1396 889 2", "212 96 NaN 889 0", "212 96 inf 889 0", "{\"x\":1}"] {
            assert_eq!(read(text), None, "{text:?}");
        }
    }

    #[test]
    fn she_is_never_kept_smaller_than_she_may_be_nor_where_windows_parks_a_minimised_window() {
        assert_eq!(read("0 0 849 889 0"), None);
        assert_eq!(read("0 0 1396 609 0"), None);
        assert_eq!(read("0 0 850 610 0").map(|place| (place.width, place.height)), Some(SMALLEST));
        assert_eq!(read("-32000 -32000 1396 889 0"), None);
        assert_eq!(read("0 0 99999 889 0"), None);
        assert_eq!(read("900000 0 1396 889 0"), None);
        // The smallest size is the one tauri.conf.json allows.
        let config = include_str!("../tauri.conf.json");
        assert!(config.contains("\"minWidth\": 850") && config.contains("\"minHeight\": 610"), "SMALLEST follows tauri.conf.json");
    }

    #[test]
    fn a_window_on_a_screen_that_is_gone_is_out_of_reach() {
        // In the middle of the one screen, and maximised (Windows lets the frame hang 8 dots over the edge).
        assert!(in_reach(580.0, 270.0, 1396.0, &ONE));
        assert!(in_reach(-8.0, -8.0, 2576.0, &ONE));
        // Kept on a second screen at the right, which is not plugged in today.
        assert!(!in_reach(2800.0, 200.0, 1396.0, &ONE));
        assert!(in_reach(2800.0, 200.0, 1396.0, &[ONE[0], (2560.0, 0.0, 1920.0, 1080.0)]));
        // Pushed down or up so far that the top edge cannot be taken hold of.
        assert!(!in_reach(200.0, 1430.0, 1396.0, &ONE));
        assert!(!in_reach(200.0, -30.0, 1396.0, &ONE));
        assert!(in_reach(200.0, -10.0, 1396.0, &ONE));
        // A sliver at the side is not enough, a hand's width is.
        assert!(!in_reach(2500.0, 200.0, 1396.0, &ONE));
        assert!(in_reach(2390.0, 200.0, 1396.0, &ONE));
        assert!(!in_reach(-1300.0, 200.0, 1396.0, &ONE));
        assert!(!in_reach(0.0, 0.0, 1396.0, &[]));
    }
}
