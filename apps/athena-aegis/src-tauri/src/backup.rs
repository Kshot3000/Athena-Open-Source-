//! BACKUP-1: everything she keeps for the owner, in one locked file.
//!
//! The window hands over what it stores as text by key and a password; the
//! file is made here and leaves through the system's save window. Argon2id
//! turns the password into the key, so guessing is slow, and
//! XChaCha20-Poly1305 locks the contents and notices any change, the header
//! included. Nothing is kept: a forgotten password cannot be recovered.

use argon2::{Algorithm, Argon2, Params, Version};
use chacha20poly1305::{aead::{Aead, KeyInit, Payload}, XChaCha20Poly1305, XNonce};
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, io::{Read, Write}};
use zeroize::Zeroizing;

const MAGIC: &[u8; 10] = b"ATHBACKUP\x01";
const HEADER: usize = MAGIC.len() + 12 + 16 + 24;
/// Far more than the window can store; also stops a file built to unpack without end.
const MAX_OPEN: u64 = 64 * 1024 * 1024;
const MIN_PASSWORD: usize = 8;

/// Memory in KiB, passes, lanes: about a second on a phone.
#[derive(Clone, Copy)]
struct Cost(u32, u32, u32);
const COST: Cost = Cost(64 * 1024, 3, 1);
/// A file may ask for more work than ours, within reason.
const MOST: Cost = Cost(256 * 1024, 10, 4);

#[derive(Serialize, Deserialize, Debug, PartialEq)]
pub struct Backup {
    /// Milliseconds since 1970, by the clock of the device that made it.
    made_at: u64,
    app_version: String,
    items: BTreeMap<String, String>,
}

fn key(password: &str, salt: &[u8], cost: Cost) -> Result<Zeroizing<[u8; 32]>, String> {
    let params = Params::new(cost.0, cost.1, cost.2, Some(32)).map_err(|_| "This is not a backup Athena can read.")?;
    let mut key = Zeroizing::new([0u8; 32]);
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password_into(password.as_bytes(), salt, key.as_mut())
        .map_err(|_| "This device does not have enough free memory for that. Close other apps and try again.")?;
    Ok(key)
}

fn lock(backup: &Backup, password: &str, cost: Cost) -> Result<Vec<u8>, String> {
    if password.chars().count() < MIN_PASSWORD { return Err(format!("Use at least {MIN_PASSWORD} characters for the password.")); }
    if backup.items.is_empty() { return Err("There is nothing to back up yet.".into()); }
    let failed = |_| "The backup could not be made.".to_string();
    let plain = Zeroizing::new(serde_json::to_vec(backup).map_err(|_| "The backup could not be made.")?);
    if plain.len() as u64 > MAX_OPEN { return Err("That is too much for one backup.".into()); }
    let mut packer = flate2::write::DeflateEncoder::new(Vec::new(), flate2::Compression::default());
    packer.write_all(&plain).map_err(failed)?;
    let packed = Zeroizing::new(packer.finish().map_err(failed)?);

    let mut file = Vec::with_capacity(HEADER + packed.len() + 16);
    file.extend_from_slice(MAGIC);
    for part in [cost.0, cost.1, cost.2] { file.extend_from_slice(&part.to_le_bytes()); }
    let mut random = [0u8; 16 + 24];
    getrandom::fill(&mut random).map_err(|_| "This device gave no random numbers, so nothing was saved.")?;
    file.extend_from_slice(&random);
    let key = key(password, &random[..16], cost)?;
    let nonce = XNonce::try_from(&random[16..]).map_err(|_| "The backup could not be made.")?;
    let locked = XChaCha20Poly1305::new_from_slice(key.as_ref()).map_err(|_| "The backup could not be made.")?
        .encrypt(&nonce, Payload { msg: &packed, aad: &file }).map_err(|_| "The backup could not be made.")?;
    file.extend_from_slice(&locked);
    Ok(file)
}

fn unlock(file: &[u8], password: &str) -> Result<Backup, String> {
    let other = || "This is not a backup Athena can read.".to_string();
    if file.len() <= HEADER || !file.starts_with(&MAGIC[..9]) { return Err(other()); }
    if file[9] != MAGIC[9] { return Err("This backup comes from a newer Athena. Update this one first.".into()); }
    let number = |at: usize| u32::from_le_bytes([file[at], file[at + 1], file[at + 2], file[at + 3]]);
    let cost = Cost(number(10), number(14), number(18));
    if cost.0 > MOST.0 || cost.1 > MOST.1 || cost.2 > MOST.2 { return Err(other()); }
    let key = key(password, &file[22..38], cost)?;
    let nonce = XNonce::try_from(&file[38..HEADER]).map_err(|_| other())?;
    let packed = Zeroizing::new(XChaCha20Poly1305::new_from_slice(key.as_ref()).map_err(|_| other())?
        .decrypt(&nonce, Payload { msg: &file[HEADER..], aad: &file[..HEADER] })
        .map_err(|_| "That password does not open this backup, or the file is damaged.")?);
    let mut plain = Zeroizing::new(Vec::new());
    flate2::read::DeflateDecoder::new(packed.as_slice()).take(MAX_OPEN + 1).read_to_end(&mut plain).map_err(|_| other())?;
    if plain.len() as u64 > MAX_OPEN { return Err(other()); }
    serde_json::from_slice(&plain).map_err(|_| other())
}

/// Returns the name it was saved under, or None when the owner closed the window.
#[tauri::command]
pub async fn backup_save(app: tauri::AppHandle, name: String, password: String, items: BTreeMap<String, String>) -> Result<Option<String>, String> {
    let password = Zeroizing::new(password);
    let made_at = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64);
    let backup = Backup { made_at, app_version: app.package_info().version.to_string(), items };
    let file = tauri::async_runtime::spawn_blocking(move || lock(&backup, &password, COST))
        .await.map_err(|_| "Making the backup was interrupted.")??;
    crate::made_file::save(app, name, file, "Save your backup").await
}

#[tauri::command]
pub async fn backup_open(data: String, password: String) -> Result<Backup, String> {
    let password = Zeroizing::new(password);
    tauri::async_runtime::spawn_blocking(move || unlock(&crate::made_file::decoded(&data)?, &password))
        .await.map_err(|_| "Opening the backup was interrupted.")?
}

#[cfg(test)]
mod tests {
    use super::*;
    const QUICK: Cost = Cost(64, 1, 1);
    const PASSWORD: &str = "owl and olive 7";

    fn sample() -> Backup {
        Backup { made_at: 1_798_000_000_000, app_version: "0.1.0".into(), items: [
            ("athena.memory.v1".into(), "[{\"text\":\"Déjà vu, 猫\"}]".into()), ("athena.sounds.v1".into(), "off".into())].into() }
    }

    #[test]
    fn it_comes_back_whole_and_only_with_the_password() {
        let file = lock(&sample(), PASSWORD, QUICK).unwrap();
        assert_eq!(unlock(&file, PASSWORD).unwrap(), sample());
        assert!(unlock(&file, "owl and olive 8").unwrap_err().contains("password"));
        assert!(!file.windows(6).any(|w| w == b"athena"), "nothing readable is left outside the lock");
        assert_ne!(file, lock(&sample(), PASSWORD, QUICK).unwrap(), "every file has its own salt");
    }

    #[test]
    fn a_changed_or_foreign_file_is_refused() {
        let file = lock(&sample(), PASSWORD, QUICK).unwrap();
        for at in [22, 38, HEADER, file.len() - 1] {
            let mut bad = file.clone(); bad[at] ^= 1;
            assert!(unlock(&bad, PASSWORD).is_err(), "byte {at}");
        }
        for cut in [0, 5, HEADER, file.len() - 1] { assert!(unlock(&file[..cut], PASSWORD).is_err()); }
        let mut newer = file.clone(); newer[9] = 2;
        assert!(unlock(&newer, PASSWORD).unwrap_err().contains("newer"));
        // A file may not ask for endless memory.
        let mut greedy = file.clone(); greedy[13] = 0xff;
        assert!(unlock(&greedy, PASSWORD).unwrap_err().contains("not a backup"));
    }

    #[test]
    fn weak_passwords_and_empty_backups_are_refused() {
        assert!(lock(&sample(), "short", QUICK).unwrap_err().contains("8 characters"));
        let mut empty = sample(); empty.items.clear();
        assert!(lock(&empty, PASSWORD, QUICK).is_err());
    }

    /// The real cost, so a change to it that this machine cannot run is seen.
    #[test]
    fn the_shipped_cost_works() {
        assert_eq!(unlock(&lock(&sample(), PASSWORD, COST).unwrap(), PASSWORD).unwrap(), sample());
    }
}
