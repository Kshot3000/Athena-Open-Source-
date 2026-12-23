//! SELECT-1: the text the owner has selected in another program.
//!
//! It is read only when her key is pressed, through what Windows has for screen
//! readers (UI Automation), which presses nothing and leaves the clipboard
//! alone. Some programs don't answer that. Then, and only when the owner asks
//! about "this", she presses Ctrl+C for them and gives the clipboard back as it
//! was. Her version goes in with Ctrl+V, so that Ctrl+Z takes it out again.

/// More than this is a document, not a selection.
pub const LONGEST: usize = 60_000;

/// Windows ends a line with two signs, everything else here with one.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn tidy(text: &str) -> Option<String> {
    let text: String = text.replace("\r\n", "\n").replace(['\r', '\u{b}'], "\n").chars().filter(|c| !matches!(c, '\0' | '\u{fffc}')).take(LONGEST).collect();
    text.chars().any(char::is_alphanumeric).then(|| text.trim_matches('\n').to_string())
}

/// In these windows Ctrl+C stops the program that runs in them.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn terminal(class: &str) -> bool {
    ["ConsoleWindowClass", "CASCADIA_HOSTING_WINDOW_CLASS", "mintty", "PuTTY", "KiTTY", "VirtualConsoleClass", "org.wezfurlong.wezterm", "Alacritty", "kitty"].contains(&class)
}

#[cfg(target_os = "windows")]
pub use windows_only::*;

#[cfg(target_os = "windows")]
mod windows_only {
    use super::{terminal, tidy, LONGEST};
    use crate::quick_ask::{in_front, press_keys};
    use serde::Serialize;
    use std::{ptr::null_mut, sync::mpsc, time::{Duration, Instant}};
    use windows::{
        core::Interface,
        Win32::{
            Foundation::HWND as Window,
            System::{Com::{CoCreateInstance, CoInitializeEx, CoUninitialize, CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED}, Variant::VARIANT},
            UI::Accessibility::{CUIAutomation8, IUIAutomation, IUIAutomation2, IUIAutomationElement, IUIAutomationTextPattern, TreeScope_Descendants, UIA_ControlTypePropertyId, UIA_DocumentControlTypeId, UIA_TextPatternId},
        },
    };
    use windows_sys::Win32::{
        Foundation::{GlobalFree, HWND},
        System::{
            DataExchange::{CloseClipboard, EmptyClipboard, EnumClipboardFormats, GetClipboardData, GetClipboardSequenceNumber, OpenClipboard, RegisterClipboardFormatW, SetClipboardData},
            Memory::{GlobalAlloc, GlobalLock, GlobalSize, GlobalUnlock, GMEM_MOVEABLE},
        },
        UI::{
            Input::KeyboardAndMouse::{GetAsyncKeyState, KEYEVENTF_KEYUP},
            WindowsAndMessaging::{CreateWindowExW, DestroyWindow, GetClassNameW, IsWindow, SetForegroundWindow, HWND_MESSAGE},
        },
    };

    type Then = Box<dyn FnOnce(String) + Send>;

    /// Starts to read what is selected in this window. It comes back once the
    /// program has been asked, so that the bar may take the keyboard, and after
    /// 160 ms at the latest. What is sent into the returned end gets the text,
    /// if there is any.
    pub fn peek(front: HWND) -> mpsc::Sender<Then> {
        let (give, take) = mpsc::channel::<Then>();
        let (ready, seen) = mpsc::channel::<()>();
        let front = front as isize;
        let _ = std::thread::Builder::new().name("selected-text".into()).spawn(move || {
            let text = read(front as HWND, move || { let _ = ready.send(()); });
            if let (Some(text), Ok(then)) = (text, take.recv_timeout(Duration::from_secs(5))) { then(text); }
        });
        let _ = seen.recv_timeout(Duration::from_millis(160));
        give
    }

    struct Com;
    impl Com { fn start() -> Self { /* SAFETY: paired with the end of this thread's work */ unsafe { let _ = CoInitializeEx(None, COINIT_MULTITHREADED); } Self } }
    impl Drop for Com { fn drop(&mut self) { unsafe { CoUninitialize(); } } }

    fn read(front: HWND, asked: impl FnOnce()) -> Option<String> {
        let _com = Com::start();
        // SAFETY: every object is used on this thread, inside `_com`.
        unsafe {
            let uia: IUIAutomation = CoCreateInstance(&CUIAutomation8, None, CLSCTX_INPROC_SERVER).ok()?;
            // A program that hangs must not hang her.
            if let Ok(patient) = uia.cast::<IUIAutomation2>() { let _ = patient.SetAutoSetFocus(false); let _ = patient.SetConnectionTimeout(500); let _ = patient.SetTransactionTimeout(900); }
            let focused = uia.GetFocusedElement().ok().filter(|_| in_front() == front);
            asked();
            if let (Some(mut at), Ok(walker)) = (focused, uia.RawViewWalker()) {
                for _ in 0..12 {
                    if at.CurrentIsPassword().is_ok_and(|secret| secret.as_bool()) { return None; }
                    if let Some(text) = selection(&at) { return Some(text); }
                    let Ok(above) = walker.GetParentElement(&at) else { break };
                    at = above;
                }
            }
            // A browser gets this ready only once somebody has asked.
            if !["Chrome_WidgetWin_1", "MozillaWindowClass"].contains(&class_of(front).as_str()) { return None; }
            let window = uia.ElementFromHandle(Window(front.cast())).ok()?;
            let page = uia.CreatePropertyCondition(UIA_ControlTypePropertyId, &VARIANT::from(UIA_DocumentControlTypeId.0)).ok()?;
            for wait in [250, 500] {
                std::thread::sleep(Duration::from_millis(wait));
                if let Some(text) = window.FindFirst(TreeScope_Descendants, &page).ok().and_then(|page| selection(&page)) { return Some(text); }
            }
            None
        }
    }
    unsafe fn selection(of: &IUIAutomationElement) -> Option<String> {
        let ranges = of.GetCurrentPatternAs::<IUIAutomationTextPattern>(UIA_TextPatternId).ok()?.GetSelection().ok()?;
        let parts: Vec<String> = (0..ranges.Length().ok()?.min(20)).filter_map(|at| ranges.GetElement(at).ok()?.GetText(LONGEST as i32).ok().map(|text| text.to_string())).collect();
        tidy(&parts.join("\n"))
    }

    pub fn class_of(window: HWND) -> String {
        let mut name = [0u16; 128];
        // SAFETY: it writes at most as many letters as it is told there is room for.
        let count = unsafe { GetClassNameW(window, name.as_mut_ptr(), name.len() as i32) };
        String::from_utf16_lossy(&name[..count.max(0) as usize])
    }

    /// The clipboard, open. It needs a window of its own, or Windows takes
    /// nothing from her.
    struct Board(HWND);
    impl Board {
        fn open() -> Option<Self> {
            let name: Vec<u16> = "STATIC\0".encode_utf16().collect();
            // SAFETY: `name` lives through the call; the window is closed in `drop`.
            let own = unsafe { CreateWindowExW(0, name.as_ptr(), null_mut(), 0, 0, 0, 0, 0, HWND_MESSAGE, null_mut(), null_mut(), null_mut()) };
            if own.is_null() { return None; }
            // Another program may be busy with it for a moment.
            for _ in 0..25 {
                if unsafe { OpenClipboard(own) } != 0 { return Some(Self(own)); }
                std::thread::sleep(Duration::from_millis(20));
            }
            unsafe { DestroyWindow(own); }
            None
        }
        fn read(&self, format: u32) -> Option<Vec<u8>> {
            // SAFETY: the clipboard is open, and the memory is locked while it is copied.
            unsafe {
                let held = GetClipboardData(format);
                if held.is_null() { return None; }
                let (size, from) = (GlobalSize(held), GlobalLock(held));
                if from.is_null() { return None; }
                let bytes = std::slice::from_raw_parts(from.cast::<u8>(), size).to_vec();
                GlobalUnlock(held);
                Some(bytes)
            }
        }
        fn write(&self, format: u32, bytes: &[u8]) -> bool {
            // SAFETY: the memory is as large as what is copied into it, and belongs
            // to Windows once it is taken.
            unsafe {
                let held = GlobalAlloc(GMEM_MOVEABLE, bytes.len().max(1));
                if held.is_null() { return false; }
                let to = GlobalLock(held);
                if to.is_null() { GlobalFree(held); return false; }
                std::ptr::copy_nonoverlapping(bytes.as_ptr(), to.cast::<u8>(), bytes.len());
                GlobalUnlock(held);
                if SetClipboardData(format, held).is_null() { GlobalFree(held); return false; }
                true
            }
        }
        fn text(&self) -> Option<String> {
            let bytes = self.read(TEXT)?;
            let units: Vec<u16> = bytes.chunks_exact(2).map(|two| u16::from_le_bytes([two[0], two[1]])).take_while(|unit| *unit != 0).collect();
            Some(String::from_utf16_lossy(&units))
        }
        /// Everything on it, to be put back. None when it is too much to hold, or
        /// a kind that can't be copied: then it is better left alone.
        fn all(&self) -> Option<Kept> {
            let (mut kept, mut size, mut format) = (Vec::new(), 0, 0);
            loop {
                // SAFETY: the clipboard is open.
                format = unsafe { EnumClipboardFormats(format) };
                if format == 0 { return Some(kept); }
                // Pictures come in a second form that is plain memory; the first
                // one is a handle to something else, and Windows makes it again.
                if matches!(format, 2 | 3 | 9 | 14 | 0x80..=0x8E | 0x200..=0x3FF) { continue; }
                let Some(bytes) = self.read(format) else { continue };
                size += bytes.len();
                if size > 48 << 20 { return None; }
                kept.push((format, bytes));
            }
        }
        /// Not for the list of copied things, and not for the owner's other devices.
        fn quietly(&self) {
            for (name, bytes) in [("ExcludeClipboardContentFromMonitorProcessing", &[1u8, 0, 0, 0]), ("CanIncludeInClipboardHistory", &[0; 4]), ("CanUploadToCloudClipboard", &[0; 4])] {
                let name: Vec<u16> = name.encode_utf16().chain([0]).collect();
                // SAFETY: `name` lives through the call.
                let format = unsafe { RegisterClipboardFormatW(name.as_ptr()) };
                if format != 0 { self.write(format, bytes); }
            }
        }
        fn give_back(&self, kept: &Kept) {
            // SAFETY: the clipboard is open and is hers.
            unsafe { EmptyClipboard(); }
            for (format, bytes) in kept { self.write(*format, bytes); }
            if !kept.is_empty() { self.quietly(); }
        }
    }
    impl Drop for Board { fn drop(&mut self) { unsafe { CloseClipboard(); DestroyWindow(self.0); } } }
    type Kept = Vec<(u32, Vec<u8>)>;
    const TEXT: u32 = 13;

    /// Brings the program to the front and waits until it is there and no key is
    /// down: with Enter or Alt held, Ctrl+C would be something else.
    fn there(window: HWND) -> bool {
        // SAFETY: both take a window's number.
        unsafe { if IsWindow(window) == 0 { return false; } SetForegroundWindow(window); }
        let began = Instant::now();
        while began.elapsed() < Duration::from_millis(1500) {
            // SAFETY: it takes and gives a number.
            let held = [0x0D, 0x10, 0x11, 0x12, 0x5B, 0x5C].iter().any(|key| unsafe { GetAsyncKeyState(*key) as u16 & 0x8000 != 0 });
            if in_front() == window && !held { std::thread::sleep(Duration::from_millis(40)); return in_front() == window; }
            std::thread::sleep(Duration::from_millis(15));
        }
        false
    }
    fn with_ctrl(key: u16) { press_keys(&[(0x11, 0, 0), (key, 0, 0), (key, 0, KEYEVENTF_KEYUP), (0x11, 0, KEYEVENTF_KEYUP)]); }
    // SAFETY: it gives a number.
    fn changes() -> u32 { unsafe { GetClipboardSequenceNumber() } }

    #[derive(Debug, Serialize, PartialEq, Eq)]
    pub struct Copied { pub how: &'static str, pub words: String }
    fn none(how: &'static str) -> Copied { Copied { how, words: String::new() } }

    /// Copies what is selected in this window and gives the clipboard back. `how`
    /// is "text", or "none", "terminal" (Ctrl+C would stop what runs there) or
    /// "gone" (the window can't be brought to the front).
    pub fn copy_from(window: HWND) -> Copied {
        if terminal(&class_of(window)) { return none("terminal"); }
        let Some(before) = Board::open().and_then(|board| board.all()) else { return none("none") };
        if !there(window) { return none("gone"); }
        let was = changes();
        with_ctrl(0x43);
        let began = Instant::now();
        while changes() == was && began.elapsed() < Duration::from_millis(900) { std::thread::sleep(Duration::from_millis(15)); }
        if changes() == was { return none("none"); }
        std::thread::sleep(Duration::from_millis(60)); // some programs write it in several steps
        let Some(board) = Board::open() else { return none("none") };
        let text = board.text();
        board.give_back(&before);
        text.as_deref().and_then(tidy).map_or(none("none"), |words| Copied { how: "text", words })
    }

    /// Puts these words where the selection is, or where the cursor is, and gives
    /// the clipboard back. False: they are on the clipboard and nothing else happened.
    pub fn put_into(window: HWND, words: &str) -> bool {
        let units: Vec<u8> = words.replace("\r\n", "\n").replace('\n', "\r\n").encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect();
        let before = {
            let Some(board) = Board::open() else { return false };
            let before = board.all();
            // SAFETY: the clipboard is open and is hers.
            unsafe { EmptyClipboard(); }
            if !board.write(TEXT, &units) { return false; }
            if before.is_some() { board.quietly(); }
            before
        };
        let own = changes();
        if terminal(&class_of(window)) || !there(window) { return false; }
        with_ctrl(0x56);
        // The program reads the clipboard when it gets to it.
        std::thread::sleep(Duration::from_millis(700));
        if let Some(before) = before { if changes() == own { if let Some(board) = Board::open() { board.give_back(&before); } } }
        true
    }

    #[cfg(test)]
    pub fn on_board(words: Option<&str>) -> Option<String> {
        let board = Board::open()?;
        if let Some(words) = words {
            unsafe { EmptyClipboard(); }
            board.write(TEXT, &words.encode_utf16().chain([0]).flat_map(u16::to_le_bytes).collect::<Vec<_>>());
        }
        board.text()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn selected_text_is_words_with_plain_lines() {
        assert_eq!(tidy("Dear Ann,\r\n\r\nthank you\rBye\u{b}Sam\0\u{fffc}\r\n").unwrap(), "Dear Ann,\n\nthank you\nBye\nSam");
        assert_eq!(tidy("  1.\tone"), Some("  1.\tone".into()));
        for nothing in ["", " \r\n", "\u{fffc}", "---"] { assert_eq!(tidy(nothing), None); }
        assert_eq!(tidy(&"a".repeat(LONGEST + 5)).unwrap().len(), LONGEST);
        assert!(terminal("ConsoleWindowClass") && terminal("CASCADIA_HOSTING_WINDOW_CLASS") && !terminal("Notepad") && !terminal("Chrome_WidgetWin_1"));
    }

    /// Windows itself (and Wine): a text box with some words selected.
    #[cfg(target_os = "windows")]
    #[test]
    fn selected_text_is_copied_and_replaced_and_the_clipboard_given_back() {
        use std::{ptr::null_mut, sync::{atomic::{AtomicBool, Ordering}, mpsc, Arc}, time::Duration};
        use windows_sys::Win32::UI::{Input::KeyboardAndMouse::SetFocus, WindowsAndMessaging::*};
        let wide = |text: &str| text.encode_utf16().chain([0]).collect::<Vec<u16>>();
        let (tell, told) = mpsc::channel(); let done = Arc::new(AtomicBool::new(false)); let over = done.clone();
        // A program of its own thread, with a loop like every other.
        let program = std::thread::spawn(move || unsafe {
            let (class, words) = (wide("EDIT"), wide("Come here now. Thanks."));
            let window = CreateWindowExW(0, class.as_ptr(), words.as_ptr(), WS_OVERLAPPEDWINDOW | WS_VISIBLE | ES_MULTILINE as u32, 40, 40, 500, 200, null_mut(), null_mut(), null_mut(), null_mut());
            assert!(!window.is_null()); SetForegroundWindow(window); SetFocus(window);
            SendMessageW(window, 0x00B1, 0, 14); // EM_SETSEL: "Come here now."
            tell.send(window as isize).unwrap();
            let mut message: MSG = std::mem::zeroed();
            while !over.load(Ordering::SeqCst) { while PeekMessageW(&mut message, null_mut(), 0, 0, PM_REMOVE) != 0 { TranslateMessage(&message); DispatchMessageW(&message); } std::thread::sleep(Duration::from_millis(5)); }
            DestroyWindow(window);
        });
        let window = told.recv_timeout(Duration::from_secs(10)).unwrap() as windows_sys::Win32::Foundation::HWND;
        let text = || unsafe { let mut room = [0u16; 400]; let count = SendMessageW(window, WM_GETTEXT, room.len(), room.as_mut_ptr() as isize); String::from_utf16_lossy(&room[..count as usize]) };
        std::thread::sleep(Duration::from_millis(300));

        assert_eq!(on_board(Some("the owner's own")).as_deref(), Some("the owner's own"));
        assert_eq!(copy_from(window), Copied { how: "text", words: "Come here now.".into() });
        assert_eq!(on_board(None).as_deref(), Some("the owner's own"), "the clipboard is as it was");
        assert!(put_into(window, "Could you come here, please?\nWhen you can."));
        assert_eq!(text(), "Could you come here, please?\r\nWhen you can. Thanks.");
        assert_eq!(on_board(None).as_deref(), Some("the owner's own"));
        // Nothing is selected now, and nothing is made up.
        assert_eq!(copy_from(window).how, "none"); assert_eq!(on_board(None).as_deref(), Some("the owner's own"));
        // Reading it the quiet way never waits for long, whatever the program answers.
        let began = std::time::Instant::now(); drop(peek(window)); assert!(began.elapsed() < Duration::from_millis(600), "{:?}", began.elapsed());

        done.store(true, Ordering::SeqCst); program.join().unwrap();
        assert_eq!(copy_from(window).how, "gone"); assert!(!put_into(window, "Kept for you")); assert_eq!(on_board(None).as_deref(), Some("Kept for you"), "it can still be pasted by hand");
    }
}
