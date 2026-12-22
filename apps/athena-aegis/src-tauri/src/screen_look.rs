//! SCREEN-SEE-1: one look at the owner's screen, only when they ask.
//!
//! One command takes one picture of the screen (or of the window in front)
//! and hands it to the app, which shows it in the conversation and gives it
//! to the local model as a photo. Nothing here repeats, waits, writes a file
//! or sends anything. The model cannot call it: only the owner's own words or
//! button do. Athena's own window is left out of the picture, so what was
//! behind her is what she sees.
use serde::Serialize;

/// Enough for the model, which reads about one megapixel, and for sharp
/// shrinking on the way there.
const MAX_SIDE: i32 = 2560;

#[derive(Serialize)]
pub struct Look {
    /// The window in front, by its title. Shown to the owner, never sent on.
    pub title: String,
    /// "screen" or "window": what the picture really shows.
    pub shows: &'static str,
    /// A bitmap file, base64.
    pub image: String,
    /// Windows could not leave Athena out, so she may cover part of it.
    pub covered: bool,
}

#[tauri::command]
pub async fn look_at_screen(window: tauri::WebviewWindow, only_window: bool) -> Result<Look, String> {
    #[cfg(target_os = "windows")]
    {
        let own = window.hwnd().map_err(|_| "Athena's own window was not found.".to_string())?.0 as isize;
        tauri::async_runtime::spawn_blocking(move || windows::look(own, only_window))
            .await.map_err(|_| "Looking at the screen was interrupted.".to_string())?
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, only_window);
        Err("Athena can look at the screen on a Windows PC.".into())
    }
}

/// The size a picture is taken at: never enlarged, longest side capped.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn taken_size(width: i32, height: i32) -> (i32, i32) {
    let long = width.max(height);
    if long <= MAX_SIDE { return (width, height); }
    let scale = |side: i32| ((i64::from(side) * i64::from(MAX_SIDE) / i64::from(long)) as i32).max(1);
    (scale(width), scale(height))
}

/// Wrap bottom-up 24-bit rows, as Windows gives them, in a bitmap file.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn bitmap_file(width: i32, height: i32, rows: &[u8]) -> Vec<u8> {
    let mut file = Vec::with_capacity(54 + rows.len());
    file.extend_from_slice(b"BM");
    for word in [54 + rows.len() as u32, 0, 54, 40, width as u32, height as u32, 1 | 24 << 16, 0, rows.len() as u32, 0, 0, 0, 0] {
        file.extend_from_slice(&word.to_le_bytes());
    }
    file.extend_from_slice(rows);
    file
}

#[cfg(target_os = "windows")]
mod windows {
    use super::{bitmap_file, taken_size, Look};
    use base64::Engine as _;
    use std::{ffi::c_void, mem::{size_of, zeroed}, ptr::null_mut, time::Duration};
    use windows_sys::Win32::{
        Foundation::{HWND, RECT},
        Graphics::{
            Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS},
            Gdi::{
                CreateCompatibleBitmap, CreateCompatibleDC, DeleteDC, DeleteObject, GetDC, GetDIBits, GetMonitorInfoW,
                MonitorFromWindow, ReleaseDC, SelectObject, SetBrushOrgEx, SetStretchBltMode, StretchBlt, BITMAPINFO,
                BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HALFTONE, MONITORINFO, MONITOR_DEFAULTTONEAREST, SRCCOPY,
            },
        },
        UI::WindowsAndMessaging::{
            GetClassNameW, GetTopWindow, GetWindow, GetWindowLongW, GetWindowRect, GetWindowTextW, GetWindowThreadProcessId,
            IsIconic, IsWindowVisible, SetWindowDisplayAffinity, GWL_EXSTYLE, GW_HWNDNEXT, WDA_EXCLUDEFROMCAPTURE, WDA_NONE,
            WS_EX_TOOLWINDOW,
        },
    };

    /// Keeps Athena out of the picture, and puts her back however this ends.
    struct Aside(HWND);
    impl Drop for Aside { fn drop(&mut self) { unsafe { SetWindowDisplayAffinity(self.0, WDA_NONE); } } }

    fn text(read: impl Fn(*mut u16, i32) -> i32) -> String {
        let mut buffer = [0u16; 256];
        let length = read(buffer.as_mut_ptr(), buffer.len() as i32).clamp(0, 256) as usize;
        String::from_utf16_lossy(&buffer[..length]).chars().filter(|c| !c.is_control()).collect::<String>().trim().to_string()
    }

    fn attribute<T>(window: HWND, name: i32) -> Option<T> {
        // Only used for u32 and RECT, which are valid when all zero.
        let mut value: T = unsafe { zeroed() };
        let read = unsafe { DwmGetWindowAttribute(window, name as u32, (&mut value as *mut T).cast::<c_void>(), size_of::<T>() as u32) };
        (read >= 0).then_some(value)
    }

    fn edges(window: HWND) -> Option<RECT> {
        attribute::<RECT>(window, DWMWA_EXTENDED_FRAME_BOUNDS).or_else(|| {
            let mut rect: RECT = unsafe { zeroed() };
            (unsafe { GetWindowRect(window, &mut rect) } != 0).then_some(rect)
        }).filter(|r| r.right - r.left >= 80 && r.bottom - r.top >= 60)
    }

    /// The window the owner used last, apart from Athena: the first real one
    /// from the top.
    fn front_window() -> Option<(HWND, RECT, String)> {
        let own = std::process::id();
        let mut window = unsafe { GetTopWindow(null_mut()) };
        for _ in 0..4000 {
            if window.is_null() { return None; }
            let mut process = 0;
            unsafe { GetWindowThreadProcessId(window, &mut process); }
            let shown = process != own && unsafe { IsWindowVisible(window) != 0 && IsIconic(window) == 0 }
                && unsafe { GetWindowLongW(window, GWL_EXSTYLE) } as u32 & WS_EX_TOOLWINDOW == 0
                && attribute::<u32>(window, DWMWA_CLOAKED).unwrap_or(0) == 0;
            if shown {
                let title = text(|to, size| unsafe { GetWindowTextW(window, to, size) });
                let class = text(|to, size| unsafe { GetClassNameW(window, to, size) });
                if !title.is_empty() && class != "Progman" && class != "WorkerW" {
                    if let Some(rect) = edges(window) { return Some((window, rect, title)); }
                }
            }
            window = unsafe { GetWindow(window, GW_HWNDNEXT) };
        }
        None
    }

    fn monitor_of(window: HWND) -> Option<RECT> {
        unsafe {
            let mut info: MONITORINFO = zeroed();
            info.cbSize = size_of::<MONITORINFO>() as u32;
            (GetMonitorInfoW(MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST), &mut info) != 0).then_some(info.rcMonitor)
        }
    }

    fn take(area: RECT) -> Option<Vec<u8>> {
        let (width, height) = (area.right - area.left, area.bottom - area.top);
        let (w, h) = taken_size(width, height);
        let mut rows = vec![0u8; ((w as usize * 3 + 3) & !3) * h as usize];
        let lines = unsafe {
            let screen = GetDC(null_mut());
            if screen.is_null() { return None; }
            let memory = CreateCompatibleDC(screen);
            let bitmap = CreateCompatibleBitmap(screen, w, h);
            let before = SelectObject(memory, bitmap);
            SetStretchBltMode(memory, HALFTONE);
            SetBrushOrgEx(memory, 0, 0, null_mut());
            let copied = StretchBlt(memory, 0, 0, w, h, screen, area.left, area.top, width, height, SRCCOPY);
            SelectObject(memory, before);
            let mut info: BITMAPINFO = zeroed();
            info.bmiHeader = BITMAPINFOHEADER { biSize: size_of::<BITMAPINFOHEADER>() as u32, biWidth: w, biHeight: h,
                biPlanes: 1, biBitCount: 24, biCompression: BI_RGB, ..zeroed() };
            let lines = if copied == 0 { 0 } else {
                GetDIBits(memory, bitmap, 0, h as u32, rows.as_mut_ptr().cast(), &mut info, DIB_RGB_COLORS)
            };
            DeleteObject(bitmap);
            DeleteDC(memory);
            ReleaseDC(null_mut(), screen);
            lines
        };
        // A locked or protected screen comes back empty.
        (lines == h && rows.iter().any(|b| *b != 0)).then(|| bitmap_file(w, h, &rows))
    }

    pub fn look(own: isize, only_window: bool) -> Result<Look, String> {
        let own = own as HWND;
        let front = front_window();
        if only_window && front.is_none() { return Err("There is no other window open to look at.".into()); }
        let monitor = monitor_of(front.as_ref().map_or(own, |f| f.0)).ok_or("Windows did not give the screen's size.")?;
        let area = match &front {
            Some((_, r, _)) if only_window => RECT {
                left: r.left.max(monitor.left), top: r.top.max(monitor.top),
                right: r.right.min(monitor.right), bottom: r.bottom.min(monitor.bottom),
            },
            _ => monitor,
        };
        if area.right - area.left < 40 || area.bottom - area.top < 40 { return Err("That window is off the screen. Bring it back and ask again.".into()); }
        let hidden = !own.is_null() && unsafe { SetWindowDisplayAffinity(own, WDA_EXCLUDEFROMCAPTURE) } != 0;
        let aside = hidden.then(|| Aside(own));
        // Windows redraws the screen without her within a few frames.
        if hidden { std::thread::sleep(Duration::from_millis(150)); }
        let picture = take(area);
        drop(aside);
        let picture = picture.ok_or("Windows gave back an empty picture. The screen may be locked or protected.")?;
        Ok(Look {
            title: front.map(|f| f.2.chars().take(80).collect()).unwrap_or_default(),
            shows: if only_window { "window" } else { "screen" },
            image: base64::engine::general_purpose::STANDARD.encode(picture), covered: !hidden,
        })
    }

    #[cfg(test)]
    mod tests {
        use super::*;
        use windows_sys::Win32::{Graphics::Gdi::{FillRect, GetSysColorBrush, COLOR_HIGHLIGHT}, UI::WindowsAndMessaging::GetDesktopWindow};

        #[test]
        fn a_picture_of_the_screen_holds_what_was_drawn_on_it() {
            // Needs a desktop; a service session has none.
            let Some(area) = monitor_of(unsafe { GetDesktopWindow() }).filter(|r| r.right > 200) else { return };
            unsafe {
                let screen = GetDC(null_mut());
                FillRect(screen, &RECT { left: 0, top: 0, right: 120, bottom: 120 }, GetSysColorBrush(COLOR_HIGHLIGHT));
                ReleaseDC(null_mut(), screen);
            }
            let file = take(area).expect("a picture");
            let word = |at: usize| i32::from_le_bytes(file[at..at + 4].try_into().unwrap());
            assert_eq!((word(18), word(22)), taken_size(area.right - area.left, area.bottom - area.top));
            assert_eq!(file.len(), word(2) as usize);
            assert!(look(0, false).is_ok());
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pictures_shrink_to_fit_and_never_grow() {
        assert_eq!(taken_size(1920, 1080), (1920, 1080));
        assert_eq!(taken_size(3840, 2160), (2560, 1440));
        assert_eq!(taken_size(1440, 5120), (720, 2560));
        assert_eq!(taken_size(20000, 2), (2560, 1));
    }

    #[test]
    fn a_bitmap_file_has_the_header_browsers_read() {
        let file = bitmap_file(2, 1, &[1, 2, 3, 4, 5, 6, 0, 0]);
        assert_eq!((&file[..2], file.len()), (&b"BM"[..], 62));
        assert_eq!(file[10], 54);
        assert_eq!((file[18], file[22], file[26], file[28]), (2, 1, 1, 24));
        assert_eq!(&file[54..], &[1, 2, 3, 4, 5, 6, 0, 0]);
    }
}
