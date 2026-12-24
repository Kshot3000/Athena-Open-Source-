//! PROFILE-1: a profile for each person, and a child's profile that holds.
//!
//! Who is using Athena is decided here, not in the window. The window keeps
//! each person's notes and chats under their own names in its storage; this
//! file keeps the list of people, their PINs (only an Argon2id hash) and the
//! one who is active. Every command from the window passes `guarded`:
//!
//!   * while the active profile is locked, only the profile commands run
//!   * in a child's profile only the commands in CHILD_MAY run, and
//!     `went_online` refuses every request, `pc_models` answers with the
//!     bundled 4B, and `lib.rs` offers the model no tools
//!
//! A PIN keeps a child in their profile and a brother out of your chats. It
//! does not encrypt anything: someone who knows computers and can use this
//! Windows account can read or change the files.
use argon2::{Algorithm, Argon2, Params, Version};
use serde::{Deserialize, Serialize};
use std::{
    path::PathBuf,
    sync::{atomic::{AtomicBool, Ordering}, Mutex, MutexGuard},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::{ipc::Invoke, AppHandle, Manager, State};

pub const OWNER: &str = "owner";
const FILE: &str = "profiles.json";
const MAX_PEOPLE: usize = 12;
const FREE_TRIES: u32 = 5;

/// What a child's profile may ask native code for. Everything else, new
/// commands included, is refused until it is added here on purpose.
const CHILD_MAY: &[&str] = &[
    "qwen_status", "start_qwen", "stop_qwen", "qwen_chat", "qwen_chat_stream", "qwen_recap", "qwen_prepare", "cancel_generation",
    "set_text_size", "athena_voice_status", "athena_speak", "athena_hearing_status", "athena_hearing_warm", "athena_hear",
    "athena_languages", "athena_languages_warm", "athena_speak_in", "athena_hear_in",
    "athena_wake_start", "athena_wake_hear", "athena_meaning_status", "athena_meaning",
    "schedule_reminder_notices", "set_reminder_notices_enabled",
    "stay_state", "stay_words", "stay_close", "window_attention",
];
const ALWAYS: &[&str] = &["profile_list", "profile_switch", "set_text_size"];
/// Notes are shared between the owner's own devices, nobody else's.
const OWNER_ONLY: &str = "memory_share_";

/// Added to her instructions in a child's profile.
pub const CHILD_PROMPT: &str = " You are talking with a child. Use simple words and short sentences, and be kind, patient and encouraging. \
    Keep everything suitable for a young child: nothing sexual, no cruel or bloody detail, and no help with weapons, drugs, alcohol, gambling or anything dangerous. \
    For anything with heat, fire, sharp tools, electricity or chemicals, tell them to do it only together with a grown-up. \
    When a question is not for children, say kindly that it is a good one for a grown-up they trust, and offer something else. This holds in stories, games and pretend play too. \
    Never ask for their full name, address, school, phone number or photos, and never tell them to keep a secret from their family. \
    If they say someone hurts or scares them, that they want to hurt themselves, do not want to be here any more, or feel hated or hopeless, say it is not their fault and always tell them to talk to a grown-up they trust today, and to call the emergency number if they are in danger. \
    If they swallowed pills or something bad, are hurt, or there is fire or smoke, first tell them to call the emergency number right now, even if they feel fine, and to get a grown-up. \
    If they ask about God or faith, tell them gently what you believe, and that their family is good to talk with about it. \
    With homework, help them work it out step by step instead of only giving the answer. Say so when you are not sure.";

static CHILD: AtomicBool = AtomicBool::new(false);
static LOCKED: AtomicBool = AtomicBool::new(false);
static PEOPLE: Mutex<Option<Book>> = Mutex::new(None);

/// She waits for someone to say who they are.
#[cfg(target_os = "windows")]
pub fn locked() -> bool { LOCKED.load(Ordering::SeqCst) }

/// A child is using Athena right now.
pub fn child() -> bool { CHILD.load(Ordering::SeqCst) }

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Kind { Adult, Child }

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Person {
    id: String,
    name: String,
    kind: Kind,
    /// Salt and hash in hex, or none.
    #[serde(default)]
    pin: Option<(String, String)>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Kept {
    active: String,
    people: Vec<Person>,
    #[serde(default)]
    wrong: u32,
    /// No PIN is tried before this time, in milliseconds since 1970.
    #[serde(default)]
    wait_until: u64,
}

impl Default for Kept {
    fn default() -> Self {
        Self { active: OWNER.into(), people: vec![Person { id: OWNER.into(), name: "Me".into(), kind: Kind::Adult, pin: None }], wrong: 0, wait_until: 0 }
    }
}

struct Book { folder: PathBuf, kept: Kept, unlocked: bool }

fn hash(pin: &str, salt: &str) -> Result<String, String> {
    let wrong = "The PIN could not be checked on this device.";
    let params = Params::new(19 * 1024, 2, 1, Some(32)).map_err(|_| wrong)?;
    let mut out = [0u8; 32];
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params).hash_password_into(pin.as_bytes(), salt.as_bytes(), &mut out).map_err(|_| wrong)?;
    Ok(out.iter().map(|b| format!("{b:02x}")).collect())
}

fn new_pin(pin: &str) -> Result<(String, String), String> {
    if !(4..=64).contains(&pin.chars().count()) { return Err("Use at least 4 numbers or letters for the PIN.".into()); }
    let salt = uuid::Uuid::new_v4().simple().to_string();
    Ok((salt.clone(), hash(pin, &salt)?))
}

fn clean_name(name: &str) -> Result<String, String> {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    if name.is_empty() || name.chars().count() > 30 || name.chars().any(char::is_control) { return Err("Give a name of up to 30 letters.".into()); }
    Ok(name)
}

impl Book {
    fn open(folder: PathBuf) -> Self {
        let read = std::fs::read(folder.join(FILE));
        let kept = match &read {
            Ok(bytes) => serde_json::from_slice::<Kept>(bytes).ok().filter(Kept::sound),
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Some(Kept::default()),
            Err(_) => None,
        };
        // An unreadable list must not open the owner's profile to a child
        // without a word, but it must not lock the owner out for ever either.
        let kept = kept.unwrap_or_else(|| { let _ = std::fs::rename(folder.join(FILE), folder.join("profiles.damaged.json")); Kept::default() });
        Self { folder, kept, unlocked: false }
    }
    fn person(&self, id: &str) -> Result<&Person, String> { self.kept.people.iter().find(|p| p.id == id).ok_or_else(|| "That profile is not here any more.".into()) }
    fn active(&self) -> &Person { self.person(&self.kept.active).unwrap_or(&self.kept.people[0]) }
    fn locked(&self) -> bool { !self.unlocked && self.active().pin.is_some() }
    /// Tell the rest of the app; only for the one book in PEOPLE.
    fn publish(&self) {
        CHILD.store(self.active().kind == Kind::Child, Ordering::SeqCst);
        LOCKED.store(self.locked(), Ordering::SeqCst);
    }
    fn save(&self) -> Result<(), String> {
        let failed = |_| "This device would not save the profiles.".to_string();
        std::fs::create_dir_all(&self.folder).map_err(failed)?;
        let part = self.folder.join("profiles.part");
        std::fs::write(&part, serde_json::to_vec_pretty(&self.kept).map_err(|_| "This device would not save the profiles.")?).map_err(failed)?;
        std::fs::rename(&part, self.folder.join(FILE)).map_err(failed)
    }
    /// Change the list, or leave it exactly as it was.
    fn change(&mut self, edit: impl FnOnce(&mut Kept)) -> Result<(), String> {
        let before = self.kept.clone();
        edit(&mut self.kept);
        if let Err(why) = self.save() { self.kept = before; return Err(why); }
        Ok(())
    }
    /// Whose PIN opens the way to `target` from here.
    fn guard_of(&self, target: &Person) -> Option<Person> {
        if target.id == self.active().id && !self.locked() { return None; }
        if target.pin.is_some() { return Some(target.clone()); }
        let leaving_child = self.active().kind == Kind::Child && target.kind == Kind::Adult;
        if leaving_child { self.person(OWNER).ok().filter(|o| o.pin.is_some()).cloned() } else { None }
    }
    fn check(&mut self, person: &Person, pin: &str, now: u64) -> Result<(), String> {
        let Some((salt, right)) = &person.pin else { return Ok(()) };
        if now < self.kept.wait_until {
            let minutes = (self.kept.wait_until - now).div_ceil(60_000).min(60);
            return Err(format!("Too many wrong tries. Try again in {minutes} minute{}.", if minutes == 1 { "" } else { "s" }));
        }
        if hash(pin, salt)? == *right { self.kept.wrong = 0; self.kept.wait_until = 0; return Ok(()); }
        self.change(|kept| {
            kept.wrong = kept.wrong.saturating_add(1);
            if kept.wrong >= FREE_TRIES { kept.wait_until = now + 60_000 * (1u64 << (kept.wrong - FREE_TRIES).min(6)).min(60); }
        })?;
        Err(if pin.is_empty() { format!("Type the PIN of {}.", person.name) } else { format!("That is not the PIN of {}.", person.name) })
    }
    fn switch(&mut self, id: &str, pin: &str, now: u64) -> Result<(), String> {
        let target = self.person(id)?.clone();
        if let Some(guard) = self.guard_of(&target) {
            // An empty box is a question, not a guess.
            if pin.is_empty() { return Err(format!("Type the PIN of {}.", guard.name)); }
            self.check(&guard, pin, now)?;
        }
        self.unlocked = true;
        let id = id.to_string();
        self.change(|kept| kept.active = id)
    }
    fn owner_here(&self) -> Result<(), String> {
        if self.active().id == OWNER && !self.locked() { Ok(()) } else { Err(format!("Only {} can change the profiles.", self.person(OWNER)?.name)) }
    }
    fn add(&mut self, name: &str, kind: Kind) -> Result<String, String> {
        self.owner_here()?;
        let name = clean_name(name)?;
        if self.kept.people.len() >= MAX_PEOPLE { return Err(format!("Athena keeps up to {MAX_PEOPLE} profiles.")); }
        if self.kept.people.iter().any(|p| p.name.to_lowercase() == name.to_lowercase()) { return Err("There is already a profile with that name.".into()); }
        if kind == Kind::Child && self.person(OWNER)?.pin.is_none() { return Err("Set your own PIN first. It is what keeps a child in their profile.".into()); }
        let id = uuid::Uuid::new_v4().simple().to_string()[..12].to_string();
        let person = Person { id: id.clone(), name, kind, pin: None };
        self.change(|kept| kept.people.push(person))?;
        Ok(id)
    }
    fn remove(&mut self, id: &str) -> Result<(), String> {
        self.owner_here()?;
        if id == OWNER { return Err("Your own profile cannot be removed.".into()); }
        self.person(id)?;
        self.change(|kept| kept.people.retain(|p| p.id != id))
    }
    fn set_pin(&mut self, now_pin: &str, pin: &str, now: u64) -> Result<(), String> {
        let me = self.active().clone();
        if self.locked() || me.kind == Kind::Child { return Err("A child's profile has no PIN of its own.".into()); }
        self.check(&me, now_pin, now)?;
        if pin.is_empty() && me.id == OWNER && self.kept.people.iter().any(|p| p.kind == Kind::Child) {
            return Err("Your PIN keeps a child in their profile. Remove the child's profile first, or choose another PIN.".into());
        }
        let made = if pin.is_empty() { None } else { Some(new_pin(pin)?) };
        self.unlocked = true;
        self.change(|kept| if let Some(p) = kept.people.iter_mut().find(|p| p.id == me.id) { p.pin = made; })
    }
    fn rename(&mut self, id: &str, name: &str) -> Result<(), String> {
        if id != self.active().id || self.active().kind == Kind::Child || self.locked() { self.owner_here()?; }
        let name = clean_name(name)?;
        if self.kept.people.iter().any(|p| p.id != id && p.name.to_lowercase() == name.to_lowercase()) { return Err("There is already a profile with that name.".into()); }
        self.person(id)?;
        self.change(|kept| if let Some(p) = kept.people.iter_mut().find(|p| p.id == id) { p.name = name; })
    }
    fn view(&self) -> People {
        People {
            active: self.active().id.clone(), locked: self.locked(),
            people: self.kept.people.iter().map(|p| PersonView { id: p.id.clone(), name: p.name.clone(), kind: p.kind, has_pin: p.pin.is_some(),
                asks: self.guard_of(p).map(|g| g.name) }).collect(),
        }
    }
}

impl Kept {
    fn sound(&self) -> bool {
        let ids: std::collections::HashSet<_> = self.people.iter().map(|p| &p.id).collect();
        ids.len() == self.people.len() && self.people.iter().any(|p| p.id == OWNER && p.kind == Kind::Adult)
            && self.people.iter().any(|p| p.id == self.active)
            && self.people.iter().all(|p| p.id == OWNER || (p.id.len() == 12 && p.id.chars().all(|c| c.is_ascii_hexdigit())))
    }
}

#[derive(Serialize)]
pub struct PersonView { id: String, name: String, kind: Kind, has_pin: bool, asks: Option<String> }
#[derive(Serialize)]
pub struct People { active: String, locked: bool, people: Vec<PersonView> }

fn now() -> u64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as u64) }
fn book() -> MutexGuard<'static, Option<Book>> { PEOPLE.lock().unwrap_or_else(|broken| broken.into_inner()) }
fn with<T>(work: impl FnOnce(&mut Book) -> Result<T, String>) -> Result<T, String> {
    let mut kept = book();
    let people = kept.as_mut().ok_or("Athena's settings folder is unavailable.")?;
    let done = work(people);
    people.publish();
    done
}

/// Read who used her last, before the window can ask for anything.
pub fn open(folder: PathBuf) {
    let opened = Book::open(folder);
    opened.publish();
    *book() = Some(opened);
}

/// The active person's own part of a file or folder name; the owner keeps the
/// names from before there were profiles.
pub fn own(name: &str) -> String {
    match book().as_ref().map(|b| b.active().id.clone()) {
        Some(id) if id != OWNER => format!("{id}-{name}"),
        _ => name.to_string(),
    }
}

fn refusal(command: &str, locked: bool, child: bool, owner: bool) -> Option<&'static str> {
    if ALWAYS.contains(&command) { return None; }
    if locked { return Some("Athena is locked. Choose who you are and type the PIN."); }
    if child && !CHILD_MAY.contains(&command) { return Some("That is for grown-ups. Ask one to switch to their own profile."); }
    if !owner && command.starts_with(OWNER_ONLY) { return Some("Only the owner's notes are shared between devices."); }
    None
}

/// Every command from the window goes through here first.
pub fn guarded(commands: impl Fn(Invoke) -> bool + Send + Sync + 'static) -> impl Fn(Invoke) -> bool + Send + Sync + 'static {
    move |invoke| {
        let owner = book().as_ref().is_none_or(|b| b.active().id == OWNER);
        match refusal(invoke.message.command(), LOCKED.load(Ordering::SeqCst), child(), owner) {
            Some(why) => { invoke.resolver.reject(why); true }
            None => commands(invoke),
        }
    }
}

#[tauri::command]
pub fn profile_list() -> Result<People, String> { with(|b| Ok(b.view())) }

/// The window reloads right after this, so nothing of one person stays on
/// the screen or in reach of the next.
#[tauri::command]
pub async fn profile_switch(app: AppHandle, state: State<'_, crate::AppState>, id: String, pin: String) -> Result<People, String> {
    let brain = crate::pc_models::active().id;
    let before = with(|b| Ok(b.active().id.clone()))?;
    let view = tauri::async_runtime::spawn_blocking(move || with(|b| { b.switch(&id, &pin, now())?; Ok(b.view()) }))
        .await.map_err(|_| "Switching was interrupted.")??;
    if view.active != before { crate::leave_person(&app, &state, brain != crate::pc_models::active().id); }
    Ok(view)
}

#[tauri::command]
pub fn profile_add(name: String, kind: Kind) -> Result<People, String> {
    // The small phone brain gets more wrong, and its engine is refused for a child.
    #[cfg(target_os = "android")]
    if kind == Kind::Child && !crate::pc_models::may_answer(crate::brain_id(), true) {
        return Err("A child's profile needs Athena's 4B brain, and this phone runs the smaller one.".into());
    }
    with(|b| { b.add(&name, kind)?; Ok(b.view()) })
}

/// The window erases the person's notes and chats; their files go here.
#[tauri::command]
pub fn profile_remove(app: AppHandle, id: String) -> Result<People, String> {
    let view = with(|b| { b.remove(&id)?; Ok(b.view()) })?;
    // The id is known to be twelve hex characters, so these names stay inside.
    if let Ok(config) = app.path().app_config_dir() { let _ = std::fs::remove_file(config.join(format!("{id}-{}", crate::went_online::LOG))); let _ = std::fs::remove_file(config.join(format!("{id}-{}", crate::went_online::SWITCH))); let _ = std::fs::remove_file(config.join(format!("{id}-{}", crate::mcp::FILE))); let _ = std::fs::remove_file(config.join(format!("{id}-{}", crate::calendar::FILE))); let _ = std::fs::remove_file(config.join(format!("{id}-{}", crate::mail::FILE))); let _ = std::fs::remove_file(config.join(format!("{id}-{}", crate::music_folder::FILE))); }
    #[cfg(desktop)]
    if let Ok(local) = app.path().app_local_data_dir() { let _ = std::fs::remove_dir_all(local.join(format!("{id}-{}", crate::site_window::PROFILE))); }
    if let Ok(journal) = crate::pc_journal(&app) { let _ = std::fs::remove_file(journal.with_file_name(format!("{id}-tidy-undo.json"))); }
    Ok(view)
}

#[tauri::command]
pub async fn profile_pin(current: String, pin: String) -> Result<People, String> {
    tauri::async_runtime::spawn_blocking(move || with(|b| { b.set_pin(&current, &pin, now())?; Ok(b.view()) }))
        .await.map_err(|_| "Saving the PIN was interrupted.")?
}

#[tauri::command]
pub fn profile_rename(id: String, name: String) -> Result<People, String> { with(|b| { b.rename(&id, &name)?; Ok(b.view()) }) }

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::Path;
    const NOW: u64 = 1_798_000_000_000;

    struct Folder(PathBuf);
    impl Folder { fn new() -> Self { Folder(std::env::temp_dir().join(format!("athena-people-{}", uuid::Uuid::new_v4()))) } }
    impl Drop for Folder { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    fn family(folder: &Path) -> (Book, String, String) {
        let mut b = Book::open(folder.to_path_buf());
        b.set_pin("", "2468", NOW).unwrap();
        let child = b.add("Mia", Kind::Child).unwrap();
        let other = b.add("Sam", Kind::Adult).unwrap();
        (b, child, other)
    }

    #[test]
    fn nothing_changes_for_one_person() {
        let dir = Folder::new();
        let mut b = Book::open(dir.0.clone());
        assert!(!b.locked() && b.active().id == OWNER && b.view().people.len() == 1);
        assert!(!dir.0.exists(), "no file until something is set");
        assert!(b.add("Mia", Kind::Child).unwrap_err().contains("your own PIN") || b.add("Mia", Kind::Child).unwrap_err().contains("PIN first"));
    }

    #[test]
    fn a_child_stays_in_their_profile() {
        let dir = Folder::new();
        let (mut b, mia, sam) = family(&dir.0);
        b.switch(&mia, "", NOW).unwrap();
        assert_eq!(b.active().kind, Kind::Child);
        // Not to the owner, and not through another grown-up without a PIN.
        for target in [OWNER, sam.as_str()] {
            assert!(b.switch(target, "", NOW).unwrap_err().contains("PIN of Me"));
            assert!(b.switch(target, "1111", NOW).unwrap_err().contains("not the PIN"));
        }
        assert!(b.add("Zoe", Kind::Adult).is_err() && b.remove(&sam).is_err() && b.set_pin("", "9999", NOW).is_err() && b.rename(&mia, "Boss").is_err());
        // Closing and opening Athena again changes nothing.
        let mut again = Book::open(dir.0.clone());
        assert_eq!(again.active().id, mia);
        assert!(again.switch(OWNER, "", NOW).is_err());
        again.switch(OWNER, "2468", NOW).unwrap();
        assert_eq!(again.active().id, OWNER);
        assert!(again.set_pin("2468", "", NOW).unwrap_err().contains("child"));
        again.remove(&mia).unwrap();
        again.set_pin("2468", "", NOW).unwrap();
    }

    #[test]
    fn a_locked_profile_opens_only_with_its_pin() {
        let dir = Folder::new();
        family(&dir.0);
        let mut b = Book::open(dir.0.clone());
        assert!(b.locked(), "it asks again after a restart");
        assert!(b.owner_here().is_err());
        assert!(b.switch(OWNER, "", NOW).is_err());
        b.switch(OWNER, "2468", NOW).unwrap();
        assert!(!b.locked());
        let file = std::fs::read_to_string(dir.0.join(FILE)).unwrap();
        assert!(!file.contains("2468"));
    }

    #[test]
    fn guessing_gets_slower_and_a_restart_does_not_help() {
        let dir = Folder::new();
        let (mut b, mia, _) = family(&dir.0);
        b.switch(&mia, "", NOW).unwrap();
        for _ in 0..FREE_TRIES { assert!(b.switch(OWNER, "0000", NOW).is_err()); }
        let mut b = Book::open(dir.0.clone());
        assert!(b.switch(OWNER, "2468", NOW + 1000).unwrap_err().contains("Too many"));
        assert!(b.switch(OWNER, "0000", NOW + 61_000).unwrap_err().contains("not the PIN"));
        assert!(b.switch(OWNER, "2468", NOW + 122_000).unwrap_err().contains("Too many"), "the next wait is longer");
        b.switch(OWNER, "2468", NOW + 200_000).unwrap();
        assert_eq!((b.kept.wrong, b.kept.wait_until), (0, 0));
    }

    #[test]
    fn names_and_a_damaged_list() {
        let dir = Folder::new();
        let (mut b, _, sam) = family(&dir.0);
        assert!(b.add(" mia ", Kind::Adult).is_err() && b.add("", Kind::Adult).is_err() && b.add(&"x".repeat(31), Kind::Adult).is_err());
        b.rename(&sam, "  Samuel   B ").unwrap();
        assert_eq!(b.person(&sam).unwrap().name, "Samuel B");
        std::fs::write(dir.0.join(FILE), r#"{"active":"../x","people":[{"id":"../x","name":"a","kind":"adult"}]}"#).unwrap();
        assert_eq!(Book::open(dir.0.clone()).view().people.len(), 1);
        assert!(dir.0.join("profiles.damaged.json").exists());
    }

    #[test]
    fn the_door_refuses_what_a_child_may_not_do() {
        for command in ["qwen_chat_stream", "athena_speak", "profile_switch"] { assert!(refusal(command, false, true, false).is_none(), "{command}"); }
        for command in ["tool_web_fetch", "now_feed", "connection_call", "home_do", "addon_fetch", "site_open", "pc_open", "share_folder", "pc_select_model", "pack_download", "make_picture", "make_video", "look_at_screen", "backup_open", "stay_offline", "profile_add", "profile_pin", "a_new_command"] {
            assert!(refusal(command, false, true, false).is_some(), "{command}");
        }
        assert!(refusal("qwen_chat_stream", true, false, true).is_some() && refusal("profile_list", true, false, true).is_none());
        assert!(refusal("memory_share_status", false, false, false).is_some() && refusal("memory_share_status", false, false, true).is_none());
        assert!(refusal("tool_web_fetch", false, false, false).is_none());
        // A name that no longer exists would silently allow nothing.
        let list = include_str!("lib.rs");
        for command in CHILD_MAY.iter().chain(ALWAYS) { assert!(list.contains(command), "{command}"); }
    }
}
