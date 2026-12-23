//! FRAME-1: the window's own frame in Athena's night blue (owner, 2026-12-23:
//! "improving visuals, improving Gui"). By default Windows draws a grey or a
//! white title bar over her. Windows 11 lets a program choose the colour of
//! its title bar, of the words in it and of its border. Nothing else about
//! the frame changes: moving, snapping and resizing stay the system's own.
//! Windows 10 has no such colours; there the bar is dark and stays grey.

/// The menu column's own blue, so the bar and the column are one frame.
pub const BAR: [u8; 3] = [0x06, 0x0e, 0x1f];
/// The pale blue of her small print, for the window's name.
pub const WORDS: [u8; 3] = [0xb7, 0xc6, 0xe0];
/// A line a little lighter than the bar, round the whole window.
pub const EDGE: [u8; 3] = [0x14, 0x24, 0x40];

/// Windows writes a colour as 0x00BBGGRR.
pub fn colorref([red, green, blue]: [u8; 3]) -> u32 {
    u32::from(red) | u32::from(green) << 8 | u32::from(blue) << 16
}

#[cfg(target_os = "windows")]
pub fn dress(window: &tauri::WebviewWindow) {
    use windows_sys::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR, DWMWA_USE_IMMERSIVE_DARK_MODE,
    };
    let Ok(handle) = window.hwnd() else { return };
    // A colour this Windows does not know is refused, and the frame stays as it was.
    let set = |name: i32, value: u32| unsafe {
        DwmSetWindowAttribute(handle.0 as _, name as u32, std::ptr::from_ref(&value).cast(), 4);
    };
    // Light signs for closing and resizing, whatever the theme of Windows.
    set(DWMWA_USE_IMMERSIVE_DARK_MODE, 1);
    set(DWMWA_CAPTION_COLOR, colorref(BAR));
    set(DWMWA_TEXT_COLOR, colorref(WORDS));
    set(DWMWA_BORDER_COLOR, colorref(EDGE));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_colour_is_written_blue_first() {
        assert_eq!(colorref([0x06, 0x0e, 0x1f]), 0x001f_0e06);
        assert_eq!(colorref([0xff, 0x00, 0x00]), 0x0000_00ff);
        assert_eq!(colorref([0x00, 0x00, 0xff]), 0x00ff_0000);
    }

    #[test]
    fn the_bar_is_the_menu_columns_blue_and_its_words_can_be_read() {
        // The same colour as --a-rail in ui/design.css, so the bar and the column are one frame.
        let css = include_str!("../../ui/design.css");
        let rail = format!("#{:02x}{:02x}{:02x}", BAR[0], BAR[1], BAR[2]);
        assert!(css.contains(&format!("--a-rail:{rail}")), "{rail} is not the menu column's colour");
        let light = |[r, g, b]: [u8; 3]| 0.2126 * f64::from(r) + 0.7152 * f64::from(g) + 0.0722 * f64::from(b);
        assert!(light(WORDS) > 8.0 * light(BAR).max(20.0), "the window's name stands out from the bar");
        assert!(light(EDGE) > light(BAR) && light(EDGE) < light(WORDS) / 3.0, "the border is a quiet line");
    }
}
