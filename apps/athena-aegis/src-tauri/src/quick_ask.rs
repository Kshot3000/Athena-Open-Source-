//! ANYWHERE-1: ask Athena from whatever program is in front, with one key.
//!
//! Windows itself tells Athena when that one key is pressed (RegisterHotKey).
//! She never sees any other key. From the program in front she reads the text
//! that is selected, if there is any, and nothing else (selected.rs).
//!
//! The key opens a small bar over the other program. The bar holds no model
//! and no notes: it hands the words to the main window, which asks as it always
//! does and hands back what to show. The bar's page may listen to events and be
//! dragged, nothing else, and each command here checks which window called it.

/// A key as Windows wants it: what is held down, and the key itself.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Key { pub held: u32, pub code: u32 }

pub const ALT: u32 = 1;
const CTRL: u32 = 2;
const SHIFT: u32 = 4;

/// "Ctrl+Alt+Space", or None for a key that would get in the way: one the owner
/// types with, copies with, or that belongs to Windows.
pub fn read_key(words: &str) -> Option<Key> {
    let mut parts: Vec<&str> = words.split('+').collect();
    let last = parts.pop()?;
    let mut held = 0;
    for part in &parts {
        let one = match *part { "Ctrl" => CTRL, "Alt" => ALT, "Shift" => SHIFT, _ => return None };
        if held & one != 0 { return None; }
        held |= one;
    }
    if held & (CTRL | ALT) == 0 { return None; }
    let digits = last.strip_prefix('F').and_then(|n| n.parse::<u32>().ok());
    let code = match (last, digits) {
        ("Space", _) => 0x20,
        ("Enter", _) => 0x0D,
        // F12 belongs to debuggers, and Alt+F4 closes a window.
        (_, Some(n)) if (1..=24).contains(&n) && n != 12 && !(n == 4 && held & ALT != 0) => 0x6F + n,
        // Ctrl+C and the like stay what they are everywhere.
        _ if last.len() == 1 && held.count_ones() > 1 => match last.as_bytes()[0] { c @ (b'A'..=b'Z' | b'0'..=b'9') => c.into(), _ => return None },
        _ => return None,
    };
    // Enter with one key held sends mail in many programs.
    if code == 0x0D && held.count_ones() < 2 { return None; }
    Some(Key { held, code })
}

/// What the bar may ask of the main window.
const NOTES: &[&str] = &["ask", "change", "about", "put", "unselect", "stop", "fresh", "talk", "link", "hello"];

#[cfg(target_os = "windows")]
pub use windows::*;

#[cfg(target_os = "windows")]
mod windows {
    use super::{read_key, Key, ALT, NOTES};
    use crate::selected;
    use serde::Deserialize;
    use serde_json::{json, Value};
    use std::{
        ptr::null_mut,
        sync::{atomic::{AtomicBool, AtomicIsize, Ordering}, mpsc, Mutex},
        thread::JoinHandle,
    };
    use tauri::{window::Color, AppHandle, Emitter, LogicalSize, Manager, Monitor, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
    use windows_sys::Win32::{
        Foundation::{HWND, RECT},
        System::Threading::GetCurrentThreadId,
        UI::{
            Input::KeyboardAndMouse::{RegisterHotKey, SendInput, UnregisterHotKey, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, MOD_NOREPEAT},
            WindowsAndMessaging::{GetForegroundWindow, GetMessageW, GetWindowRect, IsWindow, PeekMessageW, PostThreadMessageW, SetForegroundWindow, MSG, PM_NOREMOVE, WM_APP, WM_HOTKEY, WM_QUIT, WM_USER},
        },
    };

    const LABEL: &str = "quick-ask";
    const WIDTH: f64 = 680.0;
    const LOW: f64 = 60.0;
    const HIGH: f64 = 620.0;
    const LONGEST: usize = 12_000;

    /// The program that was in front when the key was pressed.
    static BEFORE: AtomicIsize = AtomicIsize::new(0);
    static BUILDING: Mutex<()> = Mutex::new(());
    static PLACED: AtomicBool = AtomicBool::new(false);
    static LISTENER: Mutex<Option<Listener>> = Mutex::new(None);

    /// The thread that holds the key. Windows gives a key to a thread, and takes
    /// it back when that thread ends.
    pub struct Listener { thread: u32, name: String, ends: Option<JoinHandle<()>> }
    /// What was pressed: her key, or Esc while something of hers is going on.
    #[derive(Debug, Clone, Copy, PartialEq, Eq)]
    pub enum Press { Key(Key), Esc }
    impl Drop for Listener {
        fn drop(&mut self) {
            // SAFETY: a message with no data, to a thread that has a message queue.
            unsafe { PostThreadMessageW(self.thread, WM_QUIT, 0, 0); }
            if let Some(ends) = self.ends.take() { let _ = ends.join(); }
        }
    }
    impl Listener {
        /// Holds the first of these keys that no other program has. When `pressed`
        /// says true, Esc is hers too, until `without_esc`.
        pub fn start(keys: Vec<(String, Key)>, pressed: impl Fn(Press) -> bool + Send + 'static) -> Option<Self> {
            let (tell, told) = mpsc::channel();
            let ends = std::thread::Builder::new().name("quick-ask-key".into()).spawn(move || {
                // SAFETY: `message` outlives every call; the key belongs to this thread.
                unsafe {
                    let mut message: MSG = std::mem::zeroed();
                    PeekMessageW(&mut message, null_mut(), WM_USER, WM_USER, PM_NOREMOVE); // makes the queue
                    let got = keys.into_iter().find(|(_, key)| RegisterHotKey(null_mut(), 1, key.held | MOD_NOREPEAT, key.code) != 0);
                    let key = got.as_ref().map(|(_, key)| *key);
                    let _ = tell.send(got.map(|(name, _)| (GetCurrentThreadId(), name)));
                    let Some(key) = key else { return };
                    while GetMessageW(&mut message, null_mut(), 0, 0) > 0 {
                        match (message.message, message.wParam) {
                            (WM_HOTKEY, 2) => { pressed(Press::Esc); }
                            (WM_HOTKEY, _) => {
                                if key.held & ALT != 0 { between(); }
                                if pressed(Press::Key(key)) { RegisterHotKey(null_mut(), 2, MOD_NOREPEAT, 0x1B); }
                            }
                            (WM_APP, _) => { UnregisterHotKey(null_mut(), 2); }
                            _ => {}
                        }
                    }
                    UnregisterHotKey(null_mut(), 1);
                    UnregisterHotKey(null_mut(), 2);
                }
            }).ok()?;
            let (thread, name) = told.recv().ok()??;
            Some(Self { thread, name, ends: Some(ends) })
        }
        pub fn name(&self) -> &str { &self.name }
        /// Esc belongs to the program in front again.
        pub fn without_esc(&self) {
            // SAFETY: a message with no data, to a thread that has a message queue.
            unsafe { PostThreadMessageW(self.thread, WM_APP, 0, 0); }
        }
        #[cfg(test)]
        pub(super) fn thread(&self) -> u32 { self.thread }
    }

    /// Alt pressed and let go, with nothing between that the program in front has
    /// seen, lights up its menu bar. This key does nothing anywhere.
    fn between() { press_keys(&[(0xE8, 0, 0), (0xE8, 0, KEYEVENTF_KEYUP)]); }
    /// Presses keys: (the key, or 0 with a letter; the letter; how). Says how many Windows took.
    pub fn press_keys(keys: &[(u16, u16, KEYBD_EVENT_FLAGS)]) -> usize {
        let inputs: Vec<INPUT> = keys.iter().map(|&(key, letter, how)| INPUT { r#type: INPUT_KEYBOARD, Anonymous: INPUT_0 { ki: KEYBDINPUT { wVk: key, wScan: letter, dwFlags: how, time: 0, dwExtraInfo: 0 } } }).collect();
        // SAFETY: `inputs` lives through the call, and its length and size are its own.
        unsafe { SendInput(inputs.len() as u32, inputs.as_ptr(), std::mem::size_of::<INPUT>() as i32) as usize }
    }

    pub fn only(window: &WebviewWindow, label: &str) -> Result<(), String> {
        if window.label() == label { Ok(()) } else { Err("This works only in its own window.".into()) }
    }
    pub fn say(error: impl ToString) -> String { error.to_string() }
    pub fn handle(window: &WebviewWindow) -> HWND { window.hwnd().map_or(null_mut(), |handle| handle.0.cast()) }
    /// SAFETY of both: they take and give a window's number and touch no memory of ours.
    pub fn in_front() -> HWND { unsafe { GetForegroundWindow() } }
    fn bring(window: HWND) { unsafe { if IsWindow(window) != 0 { SetForegroundWindow(window); } } }

    fn tell_main(app: &AppHandle, note: Value) { let _ = app.emit_to("main", "quick-ask", note); }

    fn bar(app: &AppHandle) -> Result<WebviewWindow, String> {
        let _one = BUILDING.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(bar) = app.get_webview_window(LABEL) { return Ok(bar); }
        PLACED.store(false, Ordering::SeqCst);
        WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("quick-ask.html".into()))
            .title("Ask Athena")
            .inner_size(WIDTH, LOW)
            .decorations(false)
            .shadow(true) // Windows 11 rounds the corners of such a window
            .background_color(Color(8, 19, 41, 255))
            .resizable(false)
            .maximizable(false)
            .minimizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .visible(false)
            .focused(false)
            .build()
            .map_err(say)
    }

    /// The screen the owner is looking at: the one with the window in front.
    pub fn screen(app: &AppHandle, front: HWND) -> Option<Monitor> {
        let mut edges = RECT { left: 0, top: 0, right: 0, bottom: 0 };
        // SAFETY: `edges` is ours and lives through the call.
        let found = !front.is_null() && unsafe { GetWindowRect(front, &mut edges) } != 0;
        let middle = found.then(|| (f64::from(edges.left + edges.right) / 2.0, f64::from(edges.top + edges.bottom) / 2.0));
        middle.and_then(|(x, y)| app.monitor_from_point(x, y).ok().flatten())
            .or_else(|| app.cursor_position().ok().and_then(|at| app.monitor_from_point(at.x, at.y).ok().flatten()))
            .or_else(|| app.primary_monitor().ok().flatten())
    }

    /// Over the upper middle of that screen. Where the owner dragged it to, it
    /// stays until they ask from another screen.
    fn place(bar: &WebviewWindow, screen: &Monitor) -> Result<(), String> {
        let same = bar.current_monitor().ok().flatten().is_some_and(|now| now.position() == screen.position() && now.size() == screen.size());
        if same && PLACED.load(Ordering::SeqCst) { return Ok(()); }
        let (area, scale) = (screen.work_area(), screen.scale_factor());
        let x = f64::from(area.position.x) + (f64::from(area.size.width) - WIDTH * scale).max(0.0) / 2.0;
        let y = f64::from(area.position.y) + f64::from(area.size.height) * 0.18;
        bar.set_position(PhysicalPosition::new(x.round() as i32, y.round() as i32)).map_err(say)?;
        PLACED.store(true, Ordering::SeqCst);
        Ok(())
    }

    fn show(app: &AppHandle, front: HWND) -> Result<(), String> {
        let bar = bar(app)?;
        if let Some(screen) = screen(app, front) { place(&bar, &screen)?; }
        bar.show().map_err(say)?;
        let _ = bar.set_skip_taskbar(true); // Windows adds the button again with each show
        bar.set_focus().map_err(say)?;
        tell_main(app, json!({ "do": "shown" }));
        app.emit_to(LABEL, "quick-ask-shown", ()).map_err(say)
    }

    fn put_down(app: &AppHandle, bar: &WebviewWindow, back: bool) {
        let front = in_front() == handle(bar);
        let _ = bar.hide();
        if back && front { bring(BEFORE.load(Ordering::SeqCst) as HWND); }
        tell_main(app, json!({ "do": "hidden" }));
    }

    fn open_main(app: &AppHandle) -> Result<(), String> {
        let main = app.get_webview_window("main").ok_or("Athena's window is not open.")?;
        for label in [LABEL, crate::obelisk_window::LABEL] { if let Some(small) = app.get_webview_window(label) { let _ = small.hide(); } }
        main.unminimize().map_err(say)?;
        main.show().map_err(say)?;
        main.set_focus().map_err(say)
    }

    fn pressed(app: &AppHandle) {
        let front = in_front();
        let main = app.get_webview_window("main").map_or(null_mut(), |main| handle(&main));
        // Someone still has to say who they are, or she is in front already.
        if crate::profiles::locked() || !front.is_null() && front == main {
            let _ = open_main(app);
            return tell_main(app, json!({ "do": "here" }));
        }
        if let Some(bar) = app.get_webview_window(LABEL) {
            if front == handle(&bar) && bar.is_visible().unwrap_or(false) { return put_down(app, &bar, true); }
        }
        BEFORE.store(front as isize, Ordering::SeqCst);
        let selected = selected::peek(front);
        if show(app, front).is_err() { let _ = open_main(app); }
        // Only after "shown", which forgets what was selected the last time.
        let app = app.clone();
        let _ = selected.send(Box::new(move |words| tell_main(&app, json!({ "do": "selected", "words": words }))));
    }

    /// Another person takes over: the key and the bar go with the one who left.
    pub fn put_away(app: &AppHandle) {
        if let Ok(mut listener) = LISTENER.lock() { *listener = None; }
        if let Some(bar) = app.get_webview_window(LABEL) { let _ = bar.destroy(); }
    }

    pub fn read_keys(names: Vec<String>) -> Result<Vec<(String, Key)>, String> {
        names.into_iter().take(6).map(|name| { let key = read_key(&name).ok_or("That key can't be used. Hold Ctrl or Alt, and Shift if you like, and press one more key.")?; Ok((name, key)) }).collect()
    }

    /// Listen for the first of these keys that is free, and for none when the
    /// list is empty. Says which one it became, or "" for none. `ready` builds
    /// the bar at once, so that the first press does not wait for it.
    #[tauri::command]
    pub async fn quick_ask_keys(app: AppHandle, window: WebviewWindow, keys: Vec<String>, ready: bool) -> Result<String, String> {
        only(&window, "main")?;
        let keys = read_keys(keys)?;
        let of = app.clone();
        let name = tauri::async_runtime::spawn_blocking(move || {
            let mut slot = LISTENER.lock().map_err(|_| "The key could not be changed.")?;
            *slot = None; // gives the old key back first
            if !keys.is_empty() { *slot = Listener::start(keys, move |_| { pressed(&of); false }); }
            Ok::<_, String>(slot.as_ref().map(|held| held.name.clone()).unwrap_or_default())
        }).await.map_err(say)??;
        if ready && !name.is_empty() { let _ = bar(&app); }
        Ok(name)
    }

    /// The bar, without the key: "Try it" in Athena's own window.
    #[tauri::command]
    pub async fn quick_ask_try(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
        only(&window, "main")?;
        let front = handle(&window);
        BEFORE.store(front as isize, Ordering::SeqCst);
        show(&app, front)
    }

    /// What the bar shows now, from the main window.
    #[tauri::command]
    pub fn quick_ask_show(app: AppHandle, window: WebviewWindow, state: Value) -> Result<(), String> {
        only(&window, "main")?;
        app.emit_to(LABEL, "quick-ask-state", state).map_err(say)
    }

    #[derive(Deserialize)]
    pub struct Note { r#do: String, #[serde(default)] words: String }

    /// What the owner did in the bar, for the main window.
    #[tauri::command]
    pub fn quick_ask_tell(app: AppHandle, window: WebviewWindow, note: Note) -> Result<(), String> {
        only(&window, LABEL)?;
        if !NOTES.contains(&note.r#do.as_str()) || note.words.chars().count() > LONGEST { return Err("That is too long to ask here.".into()); }
        app.emit_to("main", "quick-ask", json!({ "do": note.r#do, "words": note.words })).map_err(say)
    }

    /// The owner asks about "this", and the quiet way found nothing: Ctrl+C for
    /// them, once. The bar has the keyboard again afterwards.
    #[tauri::command]
    pub async fn quick_ask_copy(app: AppHandle, window: WebviewWindow) -> Result<selected::Copied, String> {
        only(&window, "main")?;
        let copied = tauri::async_runtime::spawn_blocking(|| selected::copy_from(BEFORE.load(Ordering::SeqCst) as HWND)).await.map_err(say)?;
        if let Some(bar) = app.get_webview_window(LABEL) { if bar.is_visible().unwrap_or(false) { let _ = bar.set_focus(); } }
        Ok(copied)
    }

    /// Her version in the place of the selected text. False: it could not be put
    /// there, and is on the clipboard instead.
    #[tauri::command]
    pub async fn quick_ask_put(app: AppHandle, window: WebviewWindow, words: String) -> Result<bool, String> {
        only(&window, "main")?;
        if words.trim().is_empty() || words.chars().count() > selected::LONGEST { return Err("There is nothing to put there.".into()); }
        let into = BEFORE.load(Ordering::SeqCst);
        let put = tauri::async_runtime::spawn_blocking(move || selected::put_into(into as HWND, &words)).await.map_err(say)?;
        if let Some(bar) = app.get_webview_window(LABEL) {
            if put { let _ = bar.hide(); tell_main(&app, json!({ "do": "hidden" })); } else { let _ = bar.set_focus(); }
        }
        Ok(put)
    }

    /// As high as what is in it, and never past the end of the screen. Says how
    /// high it became.
    #[tauri::command]
    pub fn quick_ask_size(window: WebviewWindow, height: f64, zoom: f64) -> Result<f64, String> {
        only(&window, LABEL)?;
        let scale = window.scale_factor().map_err(say)?;
        let room = window.current_monitor().ok().flatten().zip(window.outer_position().ok())
            .map_or(HIGH, |(screen, at)| f64::from(screen.work_area().position.y + screen.work_area().size.height as i32 - at.y) / scale - 12.0);
        let height = if height.is_finite() { height.clamp(LOW, room.clamp(LOW, HIGH)) } else { LOW };
        // Larger letters need a wider bar.
        let width = WIDTH * if zoom.is_finite() { zoom.clamp(1.0, 1.4) } else { 1.0 };
        window.set_size(LogicalSize::new(width, height)).map_err(say)?;
        Ok(height)
    }

    /// Put the bar away. `back` gives the keyboard back to the program before;
    /// without it the owner has clicked elsewhere, and nothing happens if the
    /// bar turns out to be in front still.
    #[tauri::command]
    pub fn quick_ask_hide(app: AppHandle, window: WebviewWindow, back: bool) -> Result<(), String> {
        only(&window, LABEL)?;
        if back || in_front() != handle(&window) { put_down(&app, &window, back); }
        Ok(())
    }

    /// Athena's own window, in place of the bar. Asked from the bar, it shows the
    /// chat; the main window asks when it has just opened something itself.
    #[tauri::command]
    pub fn quick_ask_open(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
        let bar = window.label() == LABEL;
        if !bar { only(&window, "main")?; }
        open_main(&app)?;
        if bar { tell_main(&app, json!({ "do": "open" })); }
        Ok(())
    }

    /// Closed with Alt+F4 instead of Esc: the next press builds a new bar.
    pub fn closed(window: &tauri::Window) { if window.label() == LABEL { tell_main(window.app_handle(), json!({ "do": "hidden" })); } }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn quick_ask_takes_only_keys_that_are_in_nobodys_way() {
        assert_eq!(read_key("Ctrl+Alt+Space"), Some(Key { held: CTRL | ALT, code: 0x20 }));
        assert_eq!(read_key("Alt+Shift+Space"), Some(Key { held: ALT | SHIFT, code: 0x20 }));
        assert_eq!(read_key("Ctrl+Alt+Enter"), Some(Key { held: CTRL | ALT, code: 0x0D }));
        assert_eq!(read_key("Ctrl+Shift+A"), Some(Key { held: CTRL | SHIFT, code: 0x41 }));
        assert_eq!(read_key("Ctrl+F1"), Some(Key { held: CTRL, code: 0x70 }));
        assert_eq!(read_key("Alt+F24"), Some(Key { held: ALT, code: 0x87 }));
        for refused in ["", "Space", "Shift+Space", "Shift+A", "A", "Ctrl+C", "Alt+1", "Alt+F4", "Ctrl+F12", "Ctrl+F25", "Ctrl+Enter", "Ctrl+Ctrl+A", "Win+Space", "Ctrl+Alt+Delete", "Ctrl+Alt+é", "ctrl+alt+space", "Ctrl+Alt+", "Ctrl+Alt+AB"] {
            assert_eq!(read_key(refused), None, "{refused}");
        }
    }

    #[test]
    fn quick_ask_hands_on_only_what_it_knows() {
        for known in ["ask", "change", "about", "put", "unselect", "stop", "fresh", "talk", "link", "hello"] { assert!(NOTES.contains(&known)); }
        for own in ["shown", "selected", "hidden", "here", "open"] { assert!(!NOTES.contains(&own), "{own} is said by Athena herself"); }
    }

    /// The real keys of Windows (and of Wine): a taken key is passed over, a
    /// press arrives, and a key is free again once its listener is gone.
    #[cfg(target_os = "windows")]
    #[test]
    fn quick_ask_finds_a_free_key_and_gives_it_back() {
        use std::{sync::mpsc, time::Duration};
        use windows_sys::Win32::UI::WindowsAndMessaging::{PostThreadMessageW, WM_HOTKEY};
        let keys = |names: &[&str]| names.iter().map(|name| ((*name).to_string(), read_key(name).unwrap())).collect::<Vec<_>>();
        let first = Listener::start(keys(&["Ctrl+Alt+F13", "Ctrl+Alt+F14"]), |_| false).unwrap();
        assert_eq!(first.name(), "Ctrl+Alt+F13");
        let (press, pressed) = mpsc::channel();
        let second = Listener::start(keys(&["Ctrl+Alt+F13", "Ctrl+Alt+F14"]), move |what| { let _ = press.send(what); true }).unwrap();
        assert_eq!(second.name(), "Ctrl+Alt+F14");
        assert!(Listener::start(keys(&["Ctrl+Alt+F13", "Ctrl+Alt+F14"]), |_| false).is_none());
        // SAFETY: a message with no data, as Windows sends it for the key.
        unsafe { PostThreadMessageW(second.thread(), WM_HOTKEY, 1, 0); }
        assert_eq!(pressed.recv_timeout(Duration::from_secs(5)).unwrap(), Press::Key(read_key("Ctrl+Alt+F14").unwrap()));
        // Esc is hers while something goes on, and then it isn't.
        unsafe { PostThreadMessageW(second.thread(), WM_HOTKEY, 2, 0); }
        assert_eq!(pressed.recv_timeout(Duration::from_secs(5)).unwrap(), Press::Esc);
        second.without_esc();
        drop(first);
        assert_eq!(Listener::start(keys(&["Ctrl+Alt+F13"]), |_| false).unwrap().name(), "Ctrl+Alt+F13");
    }
}
