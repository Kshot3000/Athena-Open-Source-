//! STAY-READY-1: closing her window can leave her by the clock, ready.
//!
//! Off until the owner says yes. Then the X puts her window out of sight, and
//! an icon in Windows' notification area brings it back. She can also start
//! with Windows, straight to that icon. There is never a second Athena: the
//! one that is started again tells the first to come to the front, and ends.
//!
//! The page decides what closing means (it knows what she is doing). When it
//! does not answer within a moment, the window closes or hides anyway.
//! What the owner chose stands in stay.json, for everyone who uses her on this
//! PC: it has to be known before anybody has said who they are.
use serde::{Deserialize, Serialize};

/// Started by Windows and not by a person: no window opens.
const QUIET: &str = "--quiet";

/// The words of her icon and its menu, in the owner's language. No `ask`, no
/// such line: a child has no key and no bar.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
pub struct Words { open: String, ask: String, quit: String, tip: String }
impl Default for Words {
    fn default() -> Self { Self { open: "Open Athena".into(), ask: String::new(), quit: "Quit Athena".into(), tip: "Athena is ready".into() } }
}
impl Words {
    /// One short line each. Windows cuts a longer tip, and reads "&" as a key.
    fn clean(self) -> Self {
        let line = |text: String, otherwise: String| {
            let text: String = text.chars().filter(|c| !c.is_control() && *c != '&').take(60).collect();
            if text.trim().is_empty() { otherwise } else { text.trim().to_owned() }
        };
        let own = Self::default();
        Self { open: line(self.open, own.open), ask: line(self.ask, own.ask), quit: line(self.quit, own.quit), tip: line(self.tip, own.tip) }
    }
}

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
#[serde(default)]
struct Kept {
    /// Closing the window leaves her by the clock.
    on: bool,
    /// The owner has answered the question. It is asked once.
    asked: bool,
    words: Words,
    /// When she closed to put in an update and come back by the clock.
    renewed: u64,
}
const RENEWS_WITHIN: u64 = 15 * 60;
impl Kept {
    fn starts_quietly(&self, by_windows: bool, now: u64) -> bool {
        self.on && (by_windows || self.renewed > 0 && now.saturating_sub(self.renewed) < RENEWS_WITHIN)
    }
}

/// What the X does.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Close {
    /// Her window closes, and she with it.
    End,
    Hide,
    /// The page says which. Without an answer, she hides.
    TellOrHide,
    /// The owner gets the question. Without an answer from the page, she ends.
    TellOrEnd,
}
/// `ending`: this close is the answer. `asks`: the page wants to ask once.
/// `asking`: the question is on the screen already, and X was pressed again.
/// `locked`: she waits for a PIN, and no page is there to answer.
fn on_close(on: bool, ending: bool, asks: bool, asking: bool, locked: bool) -> Close {
    match (ending, on) {
        (true, _) => Close::End,
        (_, true) if locked => Close::Hide,
        (_, true) => Close::TellOrHide,
        _ if asks && !asking && !locked => Close::TellOrEnd,
        _ => Close::End,
    }
}

/// Windows keeps the owner's own choice from Task Manager's startup page
/// beside the entry. An odd first byte means switched off.
fn switched_off(startup_approved: &[u8]) -> bool { startup_approved.first().is_some_and(|first| first & 1 == 1) }
fn start_line(program: &str) -> String { format!("\"{program}\" {QUIET}") }

#[cfg(target_os = "windows")]
pub use windows::*;

#[cfg(target_os = "windows")]
mod windows {
    use super::{on_close, start_line, switched_off, Close, Kept, Words, QUIET};
    use crate::quick_ask::{only, say};
    use serde::Serialize;
    use serde_json::json;
    use std::{
        path::PathBuf,
        ptr::{null, null_mut},
        sync::{atomic::{AtomicBool, AtomicU32, Ordering::SeqCst}, Mutex, MutexGuard},
        time::Duration,
    };
    use tauri::{
        menu::{Menu, MenuItem, PredefinedMenuItem},
        tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
        AppHandle, Emitter, Manager, Webview, WebviewWindow, Window, WindowEvent,
    };
    use windows_sys::Win32::{
        Foundation::{ERROR_SUCCESS, HANDLE, WAIT_ABANDONED, WAIT_OBJECT_0},
        System::{
            Registry::{RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_BINARY, RRF_RT_REG_SZ},
            Threading::{CreateEventW, CreateMutexW, SetEvent, WaitForSingleObject, INFINITE},
        },
        UI::WindowsAndMessaging::{AllowSetForegroundWindow, ASFW_ANY},
    };

    /// How WebView2 runs every page of hers; the pages share one browser, so the
    /// same words have to go to each. The first two are what Tauri itself asks
    /// for. The last keeps the clocks of a page that is out of sight or minimized
    /// going: after five minutes a browser lets them tick about once a minute,
    /// and dictation, long jobs and routines wait on them.
    pub const BROWSER: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling";

    const ICON: &str = "ready";
    const ENTRY: &str = "Athena Aegis Systems";
    const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
    const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";
    /// How long the page may take to say what closing means.
    const PATIENCE: Duration = Duration::from_millis(1500);

    /// Where it is kept, and what.
    static KEPT: Mutex<Option<(PathBuf, Kept)>> = Mutex::new(None);
    static OUT_OF_SIGHT: AtomicBool = AtomicBool::new(false);
    /// This start showed no window, and nobody has opened it since.
    static STARTED_QUIETLY: AtomicBool = AtomicBool::new(false);
    static ASKS: AtomicBool = AtomicBool::new(false);
    static ASKING: AtomicBool = AtomicBool::new(false);
    static ENDING: AtomicBool = AtomicBool::new(false);
    static RENEWING: AtomicBool = AtomicBool::new(false);
    /// Counts the closes, so that a late answer does not count for the next one.
    static CLOSES: AtomicU32 = AtomicU32::new(0);
    static ANSWERED: AtomicU32 = AtomicU32::new(0);

    fn kept() -> MutexGuard<'static, Option<(PathBuf, Kept)>> { KEPT.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) }
    fn now() -> u64 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |since| since.as_secs()) }
    fn read() -> Kept { kept().as_ref().map(|(_, now)| now.clone()).unwrap_or_default() }
    /// Changes what is kept. An error leaves both the file and her as they were.
    fn change(with: impl FnOnce(&mut Kept)) -> Result<Kept, String> {
        let mut slot = kept();
        let (file, was) = slot.as_mut().ok_or("This PC would not say where to keep that.")?;
        let mut next = was.clone();
        with(&mut next);
        if next != *was {
            let failed = |_| "This PC would not save that.".to_string();
            let part = file.with_extension("part");
            if let Some(folder) = file.parent() { std::fs::create_dir_all(folder).map_err(failed)?; }
            std::fs::write(&part, serde_json::to_vec(&next).map_err(|_| "This PC would not save that.")?).map_err(failed)?;
            std::fs::rename(&part, &*file).map_err(failed)?;
            *was = next.clone();
        }
        Ok(next)
    }

    /// Before anything opens: what the owner chose, and whether this start is a
    /// quiet one.
    pub fn open(identifier: &str, args: &[String]) -> bool {
        let Some(file) = std::env::var_os("APPDATA").map(|dir| PathBuf::from(dir).join(identifier).join("stay.json")) else { return false };
        let found = std::fs::read(&file).ok().and_then(|bytes| serde_json::from_slice::<Kept>(&bytes).ok()).unwrap_or_default();
        let quiet = found.starts_quietly(args.iter().any(|arg| arg == QUIET), now());
        *kept() = Some((file, found));
        let _ = change(|kept| kept.renewed = 0);
        quiet
    }

    // ── One Athena ──────────────────────────────────────────────────────
    fn wide(text: &str) -> Vec<u16> { text.encode_utf16().chain([0]).collect() }
    struct Bell(HANDLE);
    // SAFETY: a handle is a number that any thread of this program may use.
    unsafe impl Send for Bell {}
    unsafe impl Sync for Bell {}
    static BELL: Mutex<Option<Bell>> = Mutex::new(None);
    fn held(handle: HANDLE, milliseconds: u32) -> bool {
        // SAFETY: the handle is ours and is never closed.
        matches!(unsafe { WaitForSingleObject(handle, milliseconds) }, WAIT_OBJECT_0 | WAIT_ABANDONED)
    }

    /// True for the only Athena on this desktop. Otherwise the one that is
    /// there has been told to show itself, unless this start is a quiet one.
    /// One that is just closing hears nothing any more; then this one waits
    /// until it is gone and takes its place.
    pub fn first(identifier: &str, quiet: bool) -> bool {
        let (one, show) = (wide(&format!("Local\\{identifier}.one")), wide(&format!("Local\\{identifier}.show")));
        // SAFETY: both names end in a zero and live through the calls.
        let (one, bell) = unsafe { (CreateMutexW(null(), 0, one.as_ptr()), CreateEventW(null(), 0, 0, show.as_ptr())) };
        if bell.is_null() { return true; }
        let first = one.is_null() || held(one, 0) || !told(one, bell, quiet);
        if first {
            held(bell, 0); // a ring meant for the one before
            *BELL.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) = Some(Bell(bell));
        }
        first
    }
    /// True once the other one has heard. False when it is gone, or keeps silent.
    fn told(one: HANDLE, bell: HANDLE, quiet: bool) -> bool {
        if quiet { return !held(one, 5000); }
        for _ in 0..50 {
            // SAFETY: lets the other one bring its window to the front, which
            // Windows allows only the program the owner has just used.
            unsafe { AllowSetForegroundWindow(ASFW_ANY); SetEvent(bell); }
            std::thread::sleep(Duration::from_millis(200));
            if !held(bell, 0) { return true; }
            if held(one, 0) { return false; }
        }
        false
    }
    /// Comes to the front when she is started again.
    fn listen(app: &AppHandle) {
        let Some(bell) = BELL.lock().unwrap_or_else(|poisoned| poisoned.into_inner()).take() else { return };
        let app = app.clone();
        let _ = std::thread::Builder::new().name("started-again".into()).spawn(move || {
            let bell = bell;
            while held(bell.0, INFINITE) {
                if ENDING.load(SeqCst) || app.get_webview_window("main").is_none() {
                    // SAFETY: the handle is ours. The new one waits for its turn.
                    unsafe { SetEvent(bell.0) };
                    return;
                }
                let _ = in_sight(&app);
            }
        });
    }

    // ── With Windows ────────────────────────────────────────────────────
    fn write_entry(key: &str, name: &str, line: &str) -> bool {
        let (key, name, line) = (wide(key), wide(name), wide(line));
        // SAFETY: the texts end in a zero and live through the call; the size is in bytes.
        unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), REG_SZ, line.as_ptr().cast(), (line.len() * 2) as u32) == ERROR_SUCCESS }
    }
    fn remove_entry(key: &str, name: &str) {
        let (key, name) = (wide(key), wide(name));
        // SAFETY: as above.
        unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr()); }
    }
    fn read_entry(key: &str, name: &str, kind: u32) -> Option<Vec<u8>> {
        let (key, name, mut into) = (wide(key), wide(name), vec![0u8; 4096]);
        let mut size = into.len() as u32;
        // SAFETY: `size` says how large `into` is, and both live through the call.
        let read = unsafe { RegGetValueW(HKEY_CURRENT_USER, key.as_ptr(), name.as_ptr(), kind, null_mut(), into.as_mut_ptr().cast(), &mut size) };
        (read == ERROR_SUCCESS).then(|| { into.truncate(size as usize); into })
    }
    fn read_line(key: &str, name: &str) -> Option<String> {
        let bytes = read_entry(key, name, RRF_RT_REG_SZ)?;
        Some(String::from_utf16_lossy(&bytes.chunks_exact(2).map(|two| u16::from_le_bytes([two[0], two[1]])).collect::<Vec<_>>()).trim_end_matches('\0').to_owned())
    }
    fn own_line() -> Option<String> { Some(start_line(std::env::current_exe().ok()?.to_str()?)) }
    /// "on", "off", "blocked" by the owner's own switch in Windows, or none
    /// where Windows does not let her (a packaged install).
    fn login() -> Option<&'static str> {
        if cfg!(feature = "windows-msix") { return None; }
        let own = own_line()?;
        Some(if read_line(RUN, ENTRY).as_deref() != Some(&own) { "off" }
            else if read_entry(APPROVED, ENTRY, RRF_RT_REG_BINARY).is_some_and(|byte| switched_off(&byte)) { "blocked" }
            else { "on" })
    }

    // ── Out of sight and back ───────────────────────────────────────────
    fn tell(app: &AppHandle, what: &str) { let _ = app.emit_to("main", "stay", json!({ "do": what })); }

    fn draw_icon(app: &AppHandle, words: &Words) -> tauri::Result<()> {
        let line = |id: &str, text: &str| MenuItem::with_id(app, id, text, true, None::<&str>);
        let (open, rule, quit) = (line("open", &words.open)?, PredefinedMenuItem::separator(app)?, line("quit", &words.quit)?);
        let menu = if words.ask.is_empty() { Menu::with_items(app, &[&open, &rule, &quit])? }
            else { Menu::with_items(app, &[&open, &line("ask", &words.ask)?, &rule, &quit])? };
        if let Some(icon) = app.tray_by_id(ICON) {
            icon.set_menu(Some(menu))?;
            return icon.set_tooltip(Some(&words.tip));
        }
        let mut icon = TrayIconBuilder::with_id(ICON).menu(&menu).tooltip(&words.tip).show_menu_on_left_click(false)
            .on_menu_event(|app, event| match event.id().as_ref() {
                "open" => { let _ = in_sight(app); }
                "ask" => crate::quick_ask::pressed(app),
                "quit" => end(app),
                _ => {}
            })
            .on_tray_icon_event(|icon, event| {
                if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event { let _ = in_sight(icon.app_handle()); }
            });
        if let Some(picture) = app.default_window_icon() { icon = icon.icon(picture.clone()); }
        icon.build(app).map(|_| ())
    }

    /// Her window comes back, from the clock, from minimized, or from behind.
    pub fn in_sight(app: &AppHandle) -> Result<(), String> {
        let main = app.get_webview_window("main").ok_or("Athena's window is not open.")?;
        let was_out = OUT_OF_SIGHT.swap(false, SeqCst);
        STARTED_QUIETLY.store(false, SeqCst);
        AsRef::<Webview>::as_ref(&main).show().map_err(say)?;
        if main.is_minimized().unwrap_or(false) { main.unminimize().map_err(say)?; }
        main.show().map_err(say)?;
        if was_out { tell(app, "shown"); }
        main.set_focus().map_err(say)
    }
    /// Her window goes, and its page stops drawing. Without an icon to bring it
    /// back, it is only minimized.
    fn out_of_sight(app: &AppHandle) {
        let Some(main) = app.get_webview_window("main") else { return };
        if app.tray_by_id(ICON).is_none() && draw_icon(app, &read().words).is_err() { let _ = main.minimize(); return; }
        OUT_OF_SIGHT.store(true, SeqCst);
        let _ = main.hide();
        let _ = AsRef::<Webview>::as_ref(&main).hide();
        tell(app, "hidden");
    }
    /// As if there were no icon: her window closes, and she with it.
    fn end(app: &AppHandle) {
        ENDING.store(true, SeqCst);
        if let Some(main) = app.get_webview_window("main") { let _ = main.close(); }
    }

    /// Once her window is there.
    pub fn begin(app: &AppHandle, quiet: bool) {
        listen(app);
        let kept = read();
        if !kept.on { return; }
        let icon = draw_icon(app, &kept.words);
        if !quiet { return; }
        // Nobody could open her without the icon.
        if icon.is_err() { let _ = in_sight(app); return; }
        STARTED_QUIETLY.store(true, SeqCst);
        OUT_OF_SIGHT.store(true, SeqCst);
        if let Some(main) = app.get_webview_window("main") { let _ = AsRef::<Webview>::as_ref(&main).hide(); }
    }

    pub fn window_event(window: &Window, event: &WindowEvent) {
        if window.label() != "main" { return; }
        let WindowEvent::CloseRequested { api, .. } = event else { return };
        let app = window.app_handle().clone();
        let close = on_close(read().on, ENDING.load(SeqCst), ASKS.load(SeqCst), ASKING.swap(false, SeqCst), crate::profiles::locked());
        if close == Close::End { ENDING.store(true, SeqCst); return; }
        api.prevent_close();
        if close == Close::Hide { return out_of_sight(&app); }
        let turn = CLOSES.fetch_add(1, SeqCst) + 1;
        tell(&app, "close");
        std::thread::spawn(move || {
            std::thread::sleep(PATIENCE);
            if ANSWERED.swap(turn, SeqCst) >= turn { return; }
            if close == Close::TellOrHide { out_of_sight(&app) } else { end(&app) }
        });
    }

    /// She closes to put in an update, and comes back by the clock.
    #[cfg_attr(not(feature = "signed-updates"), allow(dead_code))]
    pub fn renewing() -> bool { RENEWING.load(SeqCst) }

    #[derive(Serialize)]
    pub struct State { on: bool, asked: bool, login: Option<&'static str>, hidden: bool, quiet: bool }
    fn state() -> State {
        let kept = read();
        State { on: kept.on, asked: kept.asked, login: login(), hidden: OUT_OF_SIGHT.load(SeqCst), quiet: STARTED_QUIETLY.load(SeqCst) }
    }

    #[tauri::command]
    pub fn stay_state(window: WebviewWindow) -> Result<State, String> { only(&window, "main")?; Ok(state()) }

    /// Whether the X leaves her by the clock. Off also ends starting with Windows.
    #[tauri::command]
    pub fn stay_set(app: AppHandle, window: WebviewWindow, on: bool) -> Result<State, String> {
        only(&window, "main")?;
        if on { draw_icon(&app, &read().words).map_err(|_| "Windows would not show an icon by the clock.")?; }
        change(|kept| { kept.on = on; kept.asked = true; })?;
        ASKS.store(false, SeqCst);
        if !on { let _ = app.remove_tray_by_id(ICON); remove_entry(RUN, ENTRY); }
        Ok(state())
    }

    #[tauri::command]
    pub fn stay_login(app: AppHandle, window: WebviewWindow, on: bool) -> Result<State, String> {
        only(&window, "main")?;
        if !on { remove_entry(RUN, ENTRY); return Ok(state()); }
        if login().is_none() { return Err("This version of Athena can't start with Windows.".into()); }
        // She starts to the icon, so it has to be there.
        stay_set(app, window, true)?;
        let line = own_line().ok_or("This PC would not say where Athena is installed.")?;
        if write_entry(RUN, ENTRY, &line) { Ok(state()) } else { Err("Windows would not save that.".into()) }
    }

    /// The icon's words in the owner's language, and whether to ask when the
    /// window closes.
    #[tauri::command]
    pub fn stay_words(app: AppHandle, window: WebviewWindow, words: Words, ask: bool) -> Result<(), String> {
        only(&window, "main")?;
        let words = words.clean();
        let changed = read().words != words;
        let kept = change(|kept| kept.words = words)?;
        ASKS.store(ask && !kept.on && !kept.asked, SeqCst);
        if changed && kept.on { draw_icon(&app, &kept.words).map_err(say)?; }
        Ok(())
    }

    /// What closing means this time. `free`: nothing is going on that an update
    /// would cut off or lose.
    #[tauri::command]
    pub fn stay_close(app: AppHandle, window: WebviewWindow, how: String, free: bool) -> Result<(), String> {
        only(&window, "main")?;
        ANSWERED.store(CLOSES.load(SeqCst), SeqCst);
        match how.as_str() {
            "ask" => ASKING.store(true, SeqCst),
            "stay" => ASKING.store(false, SeqCst),
            "small" => window.minimize().map_err(say)?,
            "end" => end(&app),
            "hide" if free && update_waits(&app) => {
                change(|kept| kept.renewed = now())?;
                RENEWING.store(true, SeqCst);
                end(&app);
            }
            "hide" => out_of_sight(&app),
            _ => return Err("There is no such way to close.".into()),
        }
        Ok(())
    }
    fn update_waits(_app: &AppHandle) -> bool {
        #[cfg(feature = "signed-updates")]
        { crate::updates::signed::waits(_app) }
        #[cfg(not(feature = "signed-updates"))]
        { false }
    }

    #[cfg(test)]
    mod tests {
        use super::*;

        #[test]
        fn a_second_start_calls_the_first_and_ends() {
            let name = format!("athena.test.{}", std::process::id());
            // The first one, on a thread of its own: Windows gives a mutex to a thread.
            let (ready, is_ready) = std::sync::mpsc::channel();
            let (leave, may_leave) = std::sync::mpsc::channel::<()>();
            let of = name.clone();
            let running = std::thread::spawn(move || {
                let first = first(&of, false);
                let bell = BELL.lock().unwrap().take().unwrap();
                ready.send(first).unwrap();
                let heard = held(bell.0, 5000);
                may_leave.recv().unwrap();
                heard
            });
            assert!(is_ready.recv().unwrap(), "nobody else is there");
            assert!(!first(&name, false), "the second one ends");
            leave.send(()).unwrap();
            assert!(running.join().unwrap(), "and the first one was called");
            // It is gone now, without a word. The next start does not wait for it.
            let began = std::time::Instant::now();
            assert!(first(&name, false) && began.elapsed() < Duration::from_secs(1));
            BELL.lock().unwrap().take();
        }

        #[test]
        fn starting_with_windows_is_one_entry_that_goes_away_again() {
            let key = format!(r"Software\AthenaTest{}", std::process::id());
            let line = start_line(r"C:\Users\Ana María\AppData\Local\Athena\athena.exe");
            assert_eq!(read_line(&key, ENTRY), None);
            assert!(write_entry(&key, ENTRY, &line));
            assert_eq!(read_line(&key, ENTRY).as_deref(), Some(line.as_str()));
            remove_entry(&key, ENTRY);
            assert_eq!(read_line(&key, ENTRY), None);
            let key = wide(&key);
            unsafe { windows_sys::Win32::System::Registry::RegDeleteTreeW(HKEY_CURRENT_USER, key.as_ptr()) };
        }

        #[test]
        fn the_choice_is_kept_in_a_file() {
            let folder = std::env::temp_dir().join(format!("athena-stay-{}", std::process::id()));
            *kept() = Some((folder.join("stay.json"), Kept::default()));
            assert!(change(|kept| { kept.on = true; kept.asked = true; }).unwrap().on);
            let found: Kept = serde_json::from_slice(&std::fs::read(folder.join("stay.json")).unwrap()).unwrap();
            assert!(found.on && found.asked && found == read());
            *kept() = None;
            assert!(change(|kept| kept.on = false).is_err());
            std::fs::remove_dir_all(folder).unwrap();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_x_does_what_the_owner_chose() {
        let close = |on, ending, asks, asking, locked| on_close(on, ending, asks, asking, locked);
        assert_eq!(close(false, false, false, false, false), Close::End, "as it always was");
        assert_eq!(close(true, false, false, false, false), Close::TellOrHide);
        assert_eq!(close(true, true, false, false, false), Close::End, "Quit means quit");
        assert_eq!(close(false, false, true, false, false), Close::TellOrEnd);
        assert_eq!(close(false, false, true, true, false), Close::End, "the X again, with the question on the screen");
        assert_eq!(close(true, false, false, false, true), Close::Hide, "no page answers while she waits for a PIN");
        assert_eq!(close(false, false, true, false, true), Close::End);
    }

    #[test]
    fn she_starts_quietly_only_when_she_may_stay() {
        let kept = |on, renewed| Kept { on, renewed, ..Kept::default() };
        assert!(kept(true, 0).starts_quietly(true, 1_000));
        assert!(!kept(false, 0).starts_quietly(true, 1_000), "without the icon nobody could open her");
        assert!(!kept(true, 0).starts_quietly(false, 1_000), "a person opened her");
        assert!(kept(true, 1_000).starts_quietly(false, 1_060), "back from an update");
        assert!(!kept(true, 1_000).starts_quietly(false, 1_000 + RENEWS_WITHIN), "the update never came back");
    }

    #[test]
    fn a_file_from_another_version_is_read_as_far_as_it_goes() {
        let found: Kept = serde_json::from_str(r#"{"on":true,"words":{"open":"Athena öffnen"},"later":[1]}"#).unwrap();
        assert!(found.on && !found.asked);
        assert_eq!((found.words.open.as_str(), found.words.quit.as_str()), ("Athena öffnen", "Quit Athena"));
    }

    #[test]
    fn the_icons_words_are_one_short_line() {
        let words = Words { open: "Open\nAthena".into(), ask: " ".into(), quit: "Q&uit".into(), tip: "x".repeat(300) }.clean();
        assert_eq!((words.open.as_str(), words.ask.as_str(), words.quit.as_str(), words.tip.len()), ("OpenAthena", "", "Quit", 60));
    }

    #[test]
    fn windows_own_switch_is_respected() {
        assert!(!switched_off(&[2, 0, 0]) && !switched_off(&[6]) && !switched_off(&[]));
        assert!(switched_off(&[3, 0, 0, 0, 1]) && switched_off(&[7]));
        assert_eq!(start_line(r"C:\A b\athena.exe"), r#""C:\A b\athena.exe" --quiet"#);
    }
}
