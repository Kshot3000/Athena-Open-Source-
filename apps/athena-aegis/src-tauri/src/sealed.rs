//! CALENDAR-1: a small file only this person's account can read.
//!
//! On Windows it is encrypted with a key Windows keeps for the signed-in
//! user, so a copy of the file is useless on another computer or account.
//! Elsewhere it is a private file in the app's own folder.
use std::path::Path;

const PROBLEM: &str = "That could not be saved on this device.";

#[cfg(target_os = "windows")]
fn turn(bytes: &[u8], lock: bool) -> Option<Vec<u8>> {
    use windows_sys::Win32::{Foundation::LocalFree, Security::Cryptography::{CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB}};
    let given = CRYPT_INTEGER_BLOB { cbData: u32::try_from(bytes.len()).ok()?, pbData: bytes.as_ptr().cast_mut() };
    let mut made = CRYPT_INTEGER_BLOB { cbData: 0, pbData: std::ptr::null_mut() };
    let none = std::ptr::null();
    // SAFETY: both blobs outlive the call; Windows allocates `made`, which is
    // copied and then freed exactly once.
    unsafe {
        let done = if lock { CryptProtectData(&given, none, none.cast(), none.cast(), none.cast(), CRYPTPROTECT_UI_FORBIDDEN, &mut made) }
            else { CryptUnprotectData(&given, std::ptr::null_mut(), none.cast(), none.cast(), none.cast(), CRYPTPROTECT_UI_FORBIDDEN, &mut made) };
        if done == 0 || made.pbData.is_null() { return None; }
        let copy = std::slice::from_raw_parts(made.pbData, made.cbData as usize).to_vec();
        LocalFree(made.pbData.cast());
        Some(copy)
    }
}
#[cfg(not(target_os = "windows"))]
fn turn(bytes: &[u8], _lock: bool) -> Option<Vec<u8>> { Some(bytes.to_vec()) }

pub fn keep(file: &Path, bytes: &[u8]) -> Result<(), String> { crate::mcp::keep_private(file, &turn(bytes, true).ok_or(PROBLEM)?) }
/// None when there is no such file. One that cannot be opened is an error,
/// so it is never quietly replaced by an empty one.
pub fn open(file: &Path) -> Result<Option<Vec<u8>>, String> {
    match std::fs::read(file) {
        Ok(bytes) => turn(&bytes, false).map(Some).ok_or_else(|| "The saved sign-in could not be opened on this account. Unlink it and link it again.".into()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(_) => Err("The saved sign-in could not be read.".into()),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn what_is_kept_comes_back_and_a_missing_file_is_empty() {
        let dir = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        let file = dir.join("a").join("links.bin");
        assert_eq!(super::open(&file), Ok(None));
        super::keep(&file, b"a password").unwrap();
        assert_eq!(super::open(&file).unwrap().unwrap(), b"a password");
        if cfg!(target_os = "windows") { assert!(!String::from_utf8_lossy(&std::fs::read(&file).unwrap()).contains("password")); }
        std::fs::remove_dir_all(dir).unwrap();
    }
}
