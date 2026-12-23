//! DICTATE-1: the owner speaks, and the words are typed into the program in front.
//!
//! One key starts it and ends it (quick_ask::Listener), and Esc drops it while
//! it is on. The main window listens and has the words worked out by the speech
//! model on this PC; what is here is the key, a small line at the bottom of the
//! screen that shows she hears, and the typing.
//!
//! She types only while the window that was in front at the start is in front,
//! never presses Enter, and reads nothing from any other program.

/// One thing to type: a letter (half of one, for some), or a new line.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Stroke { Unit(u16), Line }

/// The words as things to type, letter by letter. Nothing but letters and new
/// lines gets through: a Tab would jump to another box.
pub fn strokes(words: &str) -> Vec<Vec<Stroke>> {
    words.chars().filter_map(|letter| match letter {
        '\n' => Some(vec![Stroke::Line]),
        '\t' | '\u{a0}' => Some(vec![Stroke::Unit(0x20)]),
        _ if letter.is_control() => None,
        _ => { let mut units = [0; 2]; Some(letter.encode_utf16(&mut units).iter().map(|unit| Stroke::Unit(*unit)).collect()) }
    }).collect()
}

/// As much as one stretch of speech can be.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
const LONGEST: usize = 4_000;

#[cfg(target_os = "windows")]
pub use windows::*;

#[cfg(target_os = "windows")]
mod windows {
    use super::{strokes, Stroke, LONGEST};
    use crate::quick_ask::{handle, in_front, only, press_keys, read_keys, say, screen, Listener, Press};
    use serde::Serialize;
    use serde_json::{json, Value};
    use std::{
        ptr::null_mut,
        sync::{atomic::{AtomicBool, AtomicIsize, AtomicU32, Ordering::SeqCst}, Mutex, MutexGuard},
        time::{Duration, Instant},
    };
    use tauri::{window::Color, AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};
    use windows_sys::Win32::{
        Foundation::{CloseHandle, HANDLE, HWND},
        Security::{GetTokenInformation, TokenElevation, TOKEN_ELEVATION, TOKEN_QUERY},
        System::Threading::{GetCurrentProcess, OpenProcess, OpenProcessToken, PROCESS_QUERY_LIMITED_INFORMATION},
        UI::{
            Input::KeyboardAndMouse::{GetAsyncKeyState, GetLastInputInfo, KEYBD_EVENT_FLAGS, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE, LASTINPUTINFO},
            WindowsAndMessaging::{GetWindowThreadProcessId, IsWindow, SetWindowPos, ShowWindow, HWND_TOPMOST, SWP_NOACTIVATE, SWP_SHOWWINDOW, SW_HIDE},
        },
    };

    const LABEL: &str = "dictate";
    const WIDTH: f64 = 440.0;
    const HEIGHT: f64 = 56.0;
    /// Pressed longer than this, the key is held and not tapped.
    const HOLD: Duration = Duration::from_millis(350);

    static LISTENER: Mutex<Option<Listener>> = Mutex::new(None);
    static BUILDING: Mutex<()> = Mutex::new(());
    /// She is listening, or still writing.
    static ON: AtomicBool = AtomicBool::new(false);
    /// The main window has taken it up. If it never does, the next press starts anew.
    static HEARD: AtomicBool = AtomicBool::new(false);
    /// The window the words belong to.
    static INTO: AtomicIsize = AtomicIsize::new(0);
    /// When a key or the mouse was last used, right after she typed.
    static TYPED: AtomicU32 = AtomicU32::new(0);
    /// What the line says, for a page that comes too late to have heard it.
    static SAYS: Mutex<Option<Value>> = Mutex::new(None);
    /// The line's page is there and draws what it is told.
    static DRAWS: AtomicBool = AtomicBool::new(false);
    /// The first line waits this long for its page, so that nobody sees it empty.
    const PATIENCE: Duration = Duration::from_millis(2500);

    fn says() -> MutexGuard<'static, Option<Value>> { SAYS.lock().unwrap_or_else(|poisoned| poisoned.into_inner()) }

    fn tell_main(app: &AppHandle, note: Value) { let _ = app.emit_to("main", "dictate", note); }

    fn line(app: &AppHandle) -> Result<WebviewWindow, String> {
        let _one = BUILDING.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if let Some(line) = app.get_webview_window(LABEL) { return Ok(line); }
        DRAWS.store(false, SeqCst);
        let line = WebviewWindowBuilder::new(app, LABEL, WebviewUrl::App("dictate.html".into()))
            .additional_browser_args(crate::stay::BROWSER)
            .title("Athena is listening")
            .inner_size(WIDTH, HEIGHT)
            .decorations(false)
            .shadow(true)
            .background_color(Color(8, 19, 41, 255))
            .resizable(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .visible(false)
            .focused(false)
            .focusable(false) // the cursor stays where the words go
            .build()
            .map_err(say)?;
        let _ = line.set_ignore_cursor_events(true); // a click goes to what is under it
        Ok(line)
    }

    /// At the bottom of the screen in use, without taking the keyboard.
    fn show(app: &AppHandle, zoom: f64) -> Result<(), String> {
        let line = line(app)?;
        let began = Instant::now();
        while !DRAWS.load(SeqCst) && began.elapsed() < PATIENCE { std::thread::sleep(Duration::from_millis(10)); }
        if says().is_none() { return Ok(()); } // over before it was there
        let screen = screen(app, INTO.load(SeqCst) as HWND).ok_or("There is no screen to show it on.")?;
        let (area, scale) = (screen.work_area(), screen.scale_factor() * if zoom.is_finite() { zoom.clamp(1.0, 2.0) } else { 1.0 });
        let (wide, high) = ((WIDTH * scale).min(f64::from(area.size.width)), HEIGHT * scale);
        let x = f64::from(area.position.x) + (f64::from(area.size.width) - wide) / 2.0;
        let y = f64::from(area.position.y) + f64::from(area.size.height) - high - 24.0 * scale;
        // SAFETY: numbers only, for a window of ours.
        unsafe { SetWindowPos(handle(&line), HWND_TOPMOST, x as i32, y as i32, wide as i32, high as i32, SWP_NOACTIVATE | SWP_SHOWWINDOW); }
        if says().is_none() { hide(app); }
        Ok(())
    }
    fn hide(app: &AppHandle) {
        // SAFETY: a window of ours. Tauri never showed it, so it can't hide it.
        if let Some(line) = app.get_webview_window(LABEL) { unsafe { ShowWindow(handle(&line), SW_HIDE); } }
    }

    /// Is the key down right now? SAFETY: it takes and gives a number.
    fn down(key: u32) -> bool { unsafe { GetAsyncKeyState(key as i32) as u16 & 0x8000 != 0 } }
    fn last_used() -> u32 {
        let mut last = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
        // SAFETY: `last` is ours and says its own size.
        unsafe { GetLastInputInfo(&mut last); }
        last.dwTime
    }

    /// True for a program that runs as administrator while Athena doesn't:
    /// Windows lets nobody type into it from outside, and says nothing.
    fn out_of_reach(window: HWND) -> bool {
        // SAFETY: every handle is checked, used while it is open, and closed once.
        unsafe fn raised(process: HANDLE) -> Option<bool> {
            let (mut token, mut held, mut size) = (null_mut(), TOKEN_ELEVATION { TokenIsElevated: 0 }, 0);
            if OpenProcessToken(process, TOKEN_QUERY, &mut token) == 0 { return None; }
            let read = GetTokenInformation(token, TokenElevation, (&raw mut held).cast(), std::mem::size_of::<TOKEN_ELEVATION>() as u32, &mut size);
            CloseHandle(token);
            (read != 0).then_some(held.TokenIsElevated != 0)
        }
        // SAFETY: as above.
        unsafe {
            if raised(GetCurrentProcess()) == Some(true) { return false; }
            let mut id = 0;
            GetWindowThreadProcessId(window, &mut id);
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, id);
            if process.is_null() { return false; }
            let raised = raised(process);
            CloseHandle(process);
            raised.unwrap_or(true)
        }
    }

    /// Runs on the thread of the key. True: Esc is hers from now on.
    fn pressed(app: &AppHandle, press: Press) -> bool {
        let Press::Key(key) = press else { tell_main(app, json!({ "do": "drop" })); return false };
        if crate::profiles::locked() { return false; }
        if ON.load(SeqCst) && HEARD.load(SeqCst) { tell_main(app, json!({ "do": "stop" })); return false; }
        let front = in_front();
        if front.is_null() { return false; }
        INTO.store(front as isize, SeqCst);
        HEARD.store(false, SeqCst);
        ON.store(true, SeqCst);
        tell_main(app, json!({ "do": "start", "locked": out_of_reach(front), "own": app.get_webview_window("main").is_some_and(|main| handle(&main) == front) }));
        // Held while speaking, or tapped once now and once at the end: both work.
        let app = app.clone();
        std::thread::spawn(move || {
            let began = Instant::now();
            let mut held = false;
            while down(key.code) && began.elapsed() < Duration::from_secs(300) {
                if !held && began.elapsed() >= HOLD { held = true; tell_main(&app, json!({ "do": "held" })); }
                std::thread::sleep(Duration::from_millis(15));
            }
            if held { tell_main(&app, json!({ "do": "release" })); }
        });
        true
    }

    /// Another person takes over: the key goes with the one who left.
    pub fn put_away(app: &AppHandle) {
        ON.store(false, SeqCst);
        if let Ok(mut listener) = LISTENER.lock() { *listener = None; }
        if let Some(line) = app.get_webview_window(LABEL) { let _ = line.destroy(); }
    }

    /// Listen for the first of these keys that is free, or for none. `ready`
    /// builds the line at once, so that the first press does not wait for it.
    #[tauri::command]
    pub async fn dictate_keys(app: AppHandle, window: WebviewWindow, keys: Vec<String>, ready: bool) -> Result<String, String> {
        only(&window, "main")?;
        let keys = read_keys(keys)?;
        let of = app.clone();
        let name = tauri::async_runtime::spawn_blocking(move || {
            let mut slot = LISTENER.lock().map_err(|_| "The key could not be changed.")?;
            *slot = None; // gives the old key back first
            if !keys.is_empty() { *slot = Listener::start(keys, move |press| pressed(&of, press)); }
            Ok::<_, String>(slot.as_ref().map(|held| held.name().to_string()).unwrap_or_default())
        }).await.map_err(say)??;
        if ready && !name.is_empty() { let _ = line(&app); }
        Ok(name)
    }

    /// What the line says now, or nothing to take it away.
    #[tauri::command]
    pub async fn dictate_line(app: AppHandle, window: WebviewWindow, state: Option<Value>, zoom: f64) -> Result<(), String> {
        only(&window, "main")?;
        *says() = state.clone();
        let Some(state) = state else { hide(&app); return Ok(()) };
        app.emit_to(LABEL, "dictate-state", state).map_err(say)?;
        if HEARD.swap(true, SeqCst) { return Ok(()); }
        // The first time it waits for its page. What comes next must not wait too.
        std::thread::spawn(move || { let _ = show(&app, zoom); });
        Ok(())
    }
    /// She stopped listening and wrote everything. The next press is a new start,
    /// though the line may still say something for a moment.
    #[tauri::command]
    pub fn dictate_done(window: WebviewWindow) -> Result<(), String> {
        only(&window, "main")?;
        ON.store(false, SeqCst);
        if let Ok(listener) = LISTENER.lock() { if let Some(listener) = listener.as_ref() { listener.without_esc(); } }
        Ok(())
    }
    /// The line's page listens from now on. What was said before is given to it here.
    #[tauri::command]
    pub fn dictate_hello(window: WebviewWindow) -> Result<Option<Value>, String> {
        only(&window, LABEL)?;
        Ok(says().clone())
    }
    /// It has drawn that, and can be shown.
    #[tauri::command]
    pub fn dictate_drawn(window: WebviewWindow) -> Result<(), String> {
        only(&window, LABEL)?;
        DRAWS.store(true, SeqCst);
        Ok(())
    }

    #[derive(Debug, Serialize, PartialEq, Eq)]
    pub struct Typed { how: &'static str, count: usize }
    #[cfg(test)]
    impl Typed { pub fn new(how: &'static str, count: usize) -> Self { Self { how, count } } }

    /// Types the words where the owner's cursor is. `how` is "typed", or why it
    /// stopped: "elsewhere" (another window is in front), "gone" (it was closed)
    /// or "keys" (Ctrl, Alt or Shift stayed down). `count` letters were typed.
    pub fn type_into(window: HWND, words: &str, wait: Duration) -> Typed {
        let began = Instant::now();
        // With Alt or Ctrl down, letters would be commands.
        while [0x10, 0x11, 0x12, 0x5B, 0x5C].iter().any(|key| down(*key)) {
            if began.elapsed() > wait { return Typed { how: "keys", count: 0 }; }
            std::thread::sleep(Duration::from_millis(15));
        }
        let letters = strokes(words);
        let mut count = 0;
        for some in letters.chunks(16) {
            // SAFETY: it takes a window's number.
            if unsafe { IsWindow(window) } == 0 { return Typed { how: "gone", count }; }
            if in_front() != window { return Typed { how: "elsewhere", count }; }
            let keys: Vec<(u16, u16, KEYBD_EVENT_FLAGS)> = some.iter().flatten().flat_map(|stroke| match *stroke {
                Stroke::Unit(unit) => vec![(0, unit, KEYEVENTF_UNICODE), (0, unit, KEYEVENTF_UNICODE | KEYEVENTF_KEYUP)],
                // Enter alone would send a message in many programs.
                Stroke::Line => vec![(0x10, 0, 0), (0x0D, 0, 0), (0x0D, 0, KEYEVENTF_KEYUP), (0x10, 0, KEYEVENTF_KEYUP)],
            }).collect();
            press_keys(&keys);
            count += some.len();
            std::thread::sleep(Duration::from_millis(6)); // some programs lose letters that come all at once
        }
        TYPED.store(last_used(), SeqCst);
        Typed { how: "typed", count }
    }

    #[tauri::command]
    pub async fn dictate_type(window: WebviewWindow, words: String) -> Result<Typed, String> {
        only(&window, "main")?;
        if words.chars().count() > LONGEST { return Err("That is too long to type at once.".into()); }
        tauri::async_runtime::spawn_blocking(move || type_into(INTO.load(SeqCst) as HWND, &words, Duration::from_secs(8))).await.map_err(say)
    }

    /// Takes the letters she typed last away again, "scratch that". Only when no
    /// key and no mouse was used since: the cursor may be somewhere else now.
    pub fn take_back(window: HWND, count: usize) -> bool {
        if in_front() != window || last_used() != TYPED.load(SeqCst) { return false; }
        let mut left = count.min(LONGEST);
        while left > 0 {
            let some = left.min(16);
            press_keys(&[(0x08, 0, 0), (0x08, 0, KEYEVENTF_KEYUP)].repeat(some));
            left -= some;
            std::thread::sleep(Duration::from_millis(6));
        }
        TYPED.store(last_used(), SeqCst);
        true
    }
    #[tauri::command]
    pub async fn dictate_back(window: WebviewWindow, count: usize) -> Result<bool, String> {
        only(&window, "main")?;
        tauri::async_runtime::spawn_blocking(move || take_back(INTO.load(SeqCst) as HWND, count)).await.map_err(say)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn dictate_types_letters_and_lines_and_nothing_else() {
        let flat = |words: &str| strokes(words).into_iter().flatten().collect::<Vec<_>>();
        assert_eq!(flat("Hé\n"), [Stroke::Unit(0x48), Stroke::Unit(0xE9), Stroke::Line]);
        assert_eq!(flat("a\tb\u{a0}c"), [0x61, 0x20, 0x62, 0x20, 0x63].map(Stroke::Unit));
        assert_eq!(flat("\u{1b}\u{8}\r\u{0}x"), [Stroke::Unit(0x78)], "no Esc, no Backspace, no Enter");
        assert_eq!(strokes("🎉").len(), 1, "one letter, in two halves");
        assert_eq!(flat("🎉"), [Stroke::Unit(0xD83C), Stroke::Unit(0xDF89)]);
    }

    /// Real typing, into a real text box of Windows (or of Wine with a screen).
    #[cfg(target_os = "windows")]
    #[test]
    fn dictate_types_into_the_box_in_front_and_only_there() {
        use std::{ptr::{null, null_mut}, time::{Duration, Instant}};
        use windows_sys::Win32::{Foundation::HWND, UI::{Input::KeyboardAndMouse::SetFocus, WindowsAndMessaging::{
            CreateWindowExW, DestroyWindow, DispatchMessageW, GetWindowTextW, PeekMessageW, SetForegroundWindow, TranslateMessage, ES_MULTILINE, MSG, PM_REMOVE, WS_OVERLAPPEDWINDOW, WS_VISIBLE,
        }}};
        let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
        // SAFETY: class and title live through the call; the box belongs to this thread.
        let open = || unsafe { CreateWindowExW(0, wide("EDIT").as_ptr(), wide("").as_ptr(), WS_OVERLAPPEDWINDOW | WS_VISIBLE | ES_MULTILINE as u32, 40, 40, 400, 200, null_mut(), null_mut(), null_mut(), null()) };
        let turn = |for_ms: u64| {
            let began = Instant::now();
            // SAFETY: `message` is ours, for windows of this thread.
            unsafe { let mut message: MSG = std::mem::zeroed(); while began.elapsed() < Duration::from_millis(for_ms) { while PeekMessageW(&mut message, null_mut(), 0, 0, PM_REMOVE) != 0 { TranslateMessage(&message); DispatchMessageW(&message); } std::thread::sleep(Duration::from_millis(2)); } }
        };
        let front = |window: HWND| { unsafe { SetForegroundWindow(window); SetFocus(window); } turn(300); };
        let text = |window: HWND| { let mut room = [0u16; 200]; let long = unsafe { GetWindowTextW(window, room.as_mut_ptr(), 200) }; String::from_utf16_lossy(&room[..long as usize]) };
        let first = open();
        if first.is_null() { return eprintln!("No screen here, so nothing was typed."); }
        front(first);
        let write = |window: HWND, words: &'static str| { let to = window as isize; let typing = std::thread::spawn(move || type_into(to as HWND, words, Duration::from_secs(1))); while !typing.is_finished() { turn(10); } turn(300); typing.join().unwrap() };
        assert_eq!(write(first, "Dear Zoë, it's 5 €.\nThank you"), Typed::new("typed", 29));
        assert_eq!(text(first), "Dear Zoë, it's 5 €.\r\nThank you");
        assert!(take_back(first, 3));
        turn(300);
        assert_eq!(text(first), "Dear Zoë, it's 5 €.\r\nThank ");
        // Another window came to the front: not a letter goes into either.
        let second = open();
        front(second);
        assert_eq!(write(first, "secret"), Typed::new("elsewhere", 0));
        assert!(!take_back(first, 3));
        turn(200);
        assert_eq!((text(first).len(), text(second)), ("Dear Zoë, it's 5 €.\r\nThank ".len(), String::new()));
        unsafe { DestroyWindow(first); }
        assert_eq!(write(first, "gone"), Typed::new("gone", 0));
        unsafe { DestroyWindow(second); }
    }
}
