//! FILE-WINDOW-1: Windows' own file window, in front of Athena and one at a time.
//!
//! Without a parent it could open behind her, unseen, and every further press
//! opened another one. While it waited she seemed not to close.
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder, MessageDialogBuilder};

static OPEN: AtomicBool = AtomicBool::new(false);
pub const BUSY: &str = "A file window is already open. Choose there or press Cancel first.";

/// Held while the file window is open.
pub struct Turn(&'static AtomicBool);
impl Drop for Turn { fn drop(&mut self) { self.0.store(false, Ordering::Release); } }
fn turn_of(open: &'static AtomicBool) -> Result<Turn, String> {
    if open.swap(true, Ordering::AcqRel) { Err(BUSY.into()) } else { Ok(Turn(open)) }
}
pub fn turn() -> Result<Turn, String> { turn_of(&OPEN) }

pub fn ask(app: &AppHandle, title: impl Into<String>) -> FileDialogBuilder<Wry> {
    let window = app.dialog().file().set_title(title);
    match app.get_webview_window("main") { Some(main) => window.set_parent(&main), None => window }
}
/// A question of Windows' own, in front of her too.
pub fn question(app: &AppHandle, words: impl Into<String>, title: impl Into<String>) -> MessageDialogBuilder<Wry> {
    let window = app.dialog().message(words).title(title);
    match app.get_webview_window("main") { Some(main) => window.parent(&main), None => window }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_second_file_window_waits_for_the_first() {
        static MINE: AtomicBool = AtomicBool::new(false);
        let first = turn_of(&MINE).unwrap();
        assert_eq!(turn_of(&MINE).err().as_deref(), Some(BUSY));
        drop(first);
        assert!(turn_of(&MINE).is_ok());
    }
}
