//! APP-PC-MODELS-1 (Kyle, 2026-12-08): the Windows PC app lets the owner
//! choose which local brain Athena runs on:
//!
//!   * Qwen3.5-4B    — bundled with the app, SHA-256 pinned by the release
//!                     manifest (the default, and the only Android model).
//!   * Muse Glimmer 1.5 30B — the recommended big brain (~16 GB, for a
//!                     24 GB graphics card), downloaded or owner-supplied
//!                     (GLIMMER-APP-1; docs/MODEL_POLICY.md, 2026-12-21).
//!   * Qwen3.5-9B, Gemma 4 12B, gpt-oss 20B, Qwen3.8-27B, Qwen4-35B-A3B —
//!                     more to choose from (MODEL-CHOICE-1), each a pinned
//!                     download in packs.json.
//!   * Your own model — any other GGUF file the owner picks.
//!   * Whatever the owner adds from Hugging Face (HUB-MODELS-1, hub.rs).
//!     These come after PC_MODELS, in the order they were added.
//!
//! A download is checked against its pinned hash when it arrives (packs.rs).
//! A file the owner brings carries none: the app loads it only from the
//! native file dialog (the renderer can never supply a path) or from the
//! app's own models folder, and only after the file proves to be a GGUF.
//! The llama.cpp runtime that loads them is still hash-verified.
//!
//! The choice (and any picked file paths) persist in
//! `<app config dir>/pc-model.json`, so Athena wakes on the same brain.

use super::hub;
use serde::{Deserialize, Serialize};
use std::{
    collections::BTreeMap,
    fs::File,
    io::Read,
    path::{Path, PathBuf},
    sync::atomic::{AtomicUsize, Ordering},
};

#[derive(Debug)]
pub struct PcModel {
    /// Registry id (athena/models.json, ui/model-registry.json).
    pub id: &'static str,
    /// Name the status object reports; ui/model-catalog.mjs
    /// activeModelIdFor resolves it back to the registry row.
    pub display: &'static str,
    /// Expected file name in the app's models folder for owner files.
    pub file_name: &'static str,
    /// True only for the model the installer ships and pins.
    pub bundled: bool,
}

/// Its thinking works differently from Qwen's (lib.rs chat_request_body_for).
pub const GLIMMER_ID: &str = "glimmer-30b";
/// MODEL-CHOICE-1: OpenAI's open model. It takes an effort too, and no off switch.
pub const GPT_OSS_ID: &str = "gpt-oss-20b";
/// MODEL-CHOICE-1: any other GGUF the owner has. Nobody tried it with Athena,
/// so it is in no registry and has no download.
pub const OWN_ID: &str = "own-model";

/// Index 0 is the default and the bundled model.
pub const PC_MODELS: [PcModel; 15] = [
    PcModel { id: "qwen3.5-4b", display: super::WINDOWS_MODEL, file_name: "athena.gguf", bundled: true },
    PcModel { id: GLIMMER_ID, display: "Muse Glimmer 1.5 30B", file_name: "Muse-Glimmer-1.5-30B-INT4-Q4_K.gguf", bundled: false },
    PcModel { id: "qwen3.5-9b", display: "Qwen3.5-9B", file_name: "Qwen3.5-9B-Q4_K_M.gguf", bundled: false },
    PcModel { id: "gemma-4-12b", display: "Gemma 4 12B", file_name: "gemma-4-12b-it-qat-q4_0.gguf", bundled: false },
    PcModel { id: GPT_OSS_ID, display: "gpt-oss 20B", file_name: "gpt-oss-20b-MXFP4.gguf", bundled: false },
    PcModel { id: "qwen3.8-27b", display: "Qwen3.8-27B", file_name: "Qwen3.8-27B-UD-Q4_K_M.gguf", bundled: false },
    PcModel { id: "qwen4-35b-a3b", display: "Qwen4-35B-A3B", file_name: "Qwen4-35B-A3B-UD-Q4_K_M.gguf", bundled: false },
    PcModel { id: OWN_ID, display: "Your own model", file_name: "", bundled: false },
    // UNCENSORED-1 (Kyle, 2026-12-24): the same brains with their refusals taken
    // out by other people. Always the grown-up owner's own choice.
    PcModel { id: "qwen3.5-4b-uncensored", display: "Qwen3.5-4B uncensored", file_name: "Qwen3.5-4B-Uncensored-Q4_K_M.gguf", bundled: false },
    PcModel { id: "glimmer-30b-uncensored", display: "Muse Glimmer 1.5 30B uncensored", file_name: "Muse-Glimmer-1.5-30B-Heretic-IQ4_XS.gguf", bundled: false },
    PcModel { id: "qwen3.5-9b-uncensored", display: "Qwen3.5-9B uncensored", file_name: "Qwen3.5-9B-Uncensored-Q4_K_M.gguf", bundled: false },
    PcModel { id: "gemma-4-12b-uncensored", display: "Gemma 4 12B uncensored", file_name: "gemma-4-12B-it-qat-q4_0-uncensored-heretic-v3-Q4_0.gguf", bundled: false },
    PcModel { id: "gpt-oss-20b-uncensored", display: "gpt-oss 20B uncensored", file_name: "gpt-oss-20b-heretic-ara-v3.MXFP4_MOE.gguf", bundled: false },
    PcModel { id: "qwen3.8-27b-uncensored", display: "Qwen3.8-27B uncensored", file_name: "orcarouter_Qwen3.8-27B-Uncensored-Q4_K_M.gguf", bundled: false },
    PcModel { id: "qwen4-35b-a3b-uncensored", display: "Qwen4-35B-A3B uncensored", file_name: "Qwen4-35B-A3B-abliterated-UD-Q4_K_M.gguf", bundled: false },
];

/// The brain an uncensored version was made from; any other id as it is. They
/// think and are asked the same way.
pub fn kin(id: &str) -> &str { id.strip_suffix("-uncensored").unwrap_or(id) }

static ACTIVE: AtomicUsize = AtomicUsize::new(0);

/// The model a file belongs to by its name, or the owner's own.
pub fn named(file: &Path) -> &'static PcModel {
    let name = file.file_name().map(|n| n.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    PC_MODELS.iter().find(|m| !m.bundled && !m.file_name.is_empty() && m.file_name.eq_ignore_ascii_case(&name))
        .unwrap_or_else(|| at(find(OWN_ID).unwrap_or(0)))
}

pub fn find(id: &str) -> Option<usize> {
    PC_MODELS.iter().position(|m| m.id.eq_ignore_ascii_case(id.trim()))
        .or_else(|| hub::place(id.trim()).map(|at| PC_MODELS.len() + at))
}

/// The model with this number; the bundled one when it is not there any more.
pub fn at(index: usize) -> &'static PcModel {
    PC_MODELS.get(index).or_else(|| hub::nth(index.checked_sub(PC_MODELS.len())?).map(|b| &b.model)).unwrap_or(&PC_MODELS[0])
}

pub fn active() -> &'static PcModel {
    brain_for(ACTIVE.load(Ordering::SeqCst), super::profiles::child())
}

/// PROFILE-1: a child always gets the bundled 4B, whatever the grown-ups
/// chose. Meta says Glimmer is not meant for anyone under 18.
fn brain_for(chosen: usize, child: bool) -> &'static PcModel {
    at(if child { 0 } else { chosen })
}

/// The last check before a message leaves for the running engine: `serving`
/// is the brain that engine was started with. A phone's everyday brain is the 2B.
pub fn may_answer(serving: &str, child: bool) -> bool { !child || serving == PC_MODELS[0].id || serving == "qwen3.5-2b" }

pub fn set_active(index: usize) {
    ACTIVE.store(index, Ordering::SeqCst);
}

#[derive(Default, Serialize, Deserialize, Debug, PartialEq)]
pub struct Choice {
    #[serde(default)]
    pub active: String,
    /// Owner-picked GGUF paths, by registry id (owner-file models only).
    #[serde(default)]
    pub files: BTreeMap<String, String>,
}

pub fn choice_path(config_dir: &Path) -> PathBuf {
    config_dir.join("pc-model.json")
}

/// Read the saved choice; anything unreadable falls back to the default.
pub fn load_choice(config_dir: &Path) -> Choice {
    std::fs::read_to_string(choice_path(config_dir)).ok()
        .and_then(|raw| serde_json::from_str::<Choice>(&raw).ok())
        .map(|mut choice| {
            choice.files.retain(|id, _| find(id).map(|i| !at(i).bundled).unwrap_or(false));
            choice
        })
        .unwrap_or_default()
}

pub fn save_choice(config_dir: &Path, choice: &Choice) -> Result<(), String> {
    std::fs::create_dir_all(config_dir).map_err(|_| "Could not save the model choice".to_string())?;
    let raw = serde_json::to_string_pretty(choice).map_err(|_| "Could not save the model choice".to_string())?;
    std::fs::write(choice_path(config_dir), raw).map_err(|_| "Could not save the model choice".to_string())
}

/// Apply a loaded choice to the process-wide active model.
pub fn restore(choice: &Choice) {
    set_active(find(&choice.active).unwrap_or(0));
}

/// A GGUF file starts with the ASCII magic "GGUF". Cheap, and enough to
/// refuse a wrong pick (a zip, an installer, a safetensors shard) before
/// the runtime spends minutes on it.
pub fn check_gguf(path: &Path) -> Result<(), String> {
    let mut magic = [0u8; 4];
    let mut file = File::open(path).map_err(|_| "That model file could not be opened".to_string())?;
    file.read_exact(&mut magic).map_err(|_| "That file is not a GGUF model".to_string())?;
    if &magic != b"GGUF" {
        return Err("That file is not a GGUF model".into());
    }
    Ok(())
}

/// Where an owner-file model is loaded from: the owner's picked file
/// first, then `<models_dir>/<file_name>`, then a finished download,
/// then a copy another app on this PC downloaded (packs.rs). None when none of them exists.
pub fn owner_file(model: &PcModel, choice: &Choice, models_dir: &Path) -> Option<PathBuf> {
    if model.bundled { return None; }
    let picked = choice.files.get(model.id).map(PathBuf::from).filter(|p| p.is_file());
    if model.id == OWN_ID { return picked; }
    if let Some(book) = hub::book(model.id) { return super::packs::brain_file(models_dir.parent()?, &book.brain); }
    picked.or_else(|| Some(models_dir.join(model.file_name)).filter(|p| p.is_file()))
        .or_else(|| super::packs::model_in(models_dir, model.id))
        .or_else(|| super::packs::from_other_app(model.id))
}

#[derive(Serialize)]
pub struct PcModelView {
    pub id: &'static str,
    pub model: &'static str,
    pub bundled: bool,
    pub active: bool,
    /// "bundled", "owner_file" or "missing".
    pub source: &'static str,
    /// The owner picked this file; Athena can forget it but never deletes it.
    pub picked: bool,
    /// The file name only (never the full path) for display.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub file: Option<String>,
    pub expected_file: &'static str,
    /// What Hugging Face says about a brain the owner added.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hub: Option<hub::HubView>,
}

pub fn views(choice: &Choice, models_dir: &Path) -> Vec<PcModelView> {
    let current = active().id;
    PC_MODELS.iter().chain(hub::books().into_iter().map(|b| &b.model)).map(|m| {
        let found = owner_file(m, choice, models_dir);
        PcModelView {
            id: m.id,
            model: m.display,
            bundled: m.bundled,
            active: m.id == current,
            source: if m.bundled { "bundled" } else if found.is_some() { "owner_file" } else { "missing" },
            picked: choice.files.get(m.id).is_some_and(|p| found.as_deref() == Some(Path::new(p))),
            file: found.and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned())),
            expected_file: m.file_name,
            hub: hub::view(m.id),
        }
    }).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    struct TempDir(PathBuf);
    impl TempDir {
        fn new() -> Self {
            let dir = std::env::temp_dir().join(format!("athena-pc-models-{}", uuid::Uuid::new_v4()));
            std::fs::create_dir_all(&dir).unwrap();
            TempDir(dir)
        }
        fn path(&self) -> &Path { &self.0 }
    }
    impl Drop for TempDir {
        fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); }
    }

    #[test]
    fn a_child_is_always_answered_by_the_4b() {
        for (chosen, model) in PC_MODELS.iter().enumerate() {
            assert_eq!(brain_for(chosen, false).id, model.id);
            assert_eq!(brain_for(chosen, true).id, "qwen3.5-4b", "a grown-up chose {}", model.id);
            assert!(may_answer(model.id, false));
            assert_eq!(may_answer(model.id, true), model.id == "qwen3.5-4b");
        }
        // An engine that does not say what it runs is not trusted with a child.
        assert!(!may_answer("", true) && !may_answer(GLIMMER_ID, true));
    }

    #[test]
    fn the_pc_models_are_the_ones_kyle_chose() {
        let ids: Vec<_> = PC_MODELS.iter().map(|m| m.id).collect();
        assert_eq!(ids, ["qwen3.5-4b", "glimmer-30b", "qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b", "qwen3.8-27b", "qwen4-35b-a3b", "own-model",
            "qwen3.5-4b-uncensored", "glimmer-30b-uncensored", "qwen3.5-9b-uncensored", "gemma-4-12b-uncensored", "gpt-oss-20b-uncensored", "qwen3.8-27b-uncensored", "qwen4-35b-a3b-uncensored"]);
        for m in PC_MODELS.iter().filter(|m| m.id != kin(m.id)) { assert!(find(kin(m.id)).is_some() && !m.bundled && !may_answer(m.id, true), "{}", m.id); }
        // Only the 4B ships in the installer; it is the default.
        assert!(PC_MODELS[0].bundled && PC_MODELS.iter().filter(|m| m.bundled).count() == 1);
        assert_eq!(find("QWEN4-35B-A3B"), Some(6));
        assert_eq!(find("unknown-30b"), None);
    }

    #[test]
    fn every_pc_model_is_in_the_shipped_registry() {
        let registry: serde_json::Value =
            serde_json::from_str(include_str!("../../../../athena/models.json")).unwrap();
        for m in PC_MODELS.iter().filter(|m| m.id != OWN_ID) {
            let entry = registry["models"].as_array().unwrap().iter()
                .find(|e| e["id"] == m.id).unwrap_or_else(|| panic!("{} missing", m.id));
            // The status name must resolve back to the registry row the
            // way ui/model-catalog.mjs activeModelIdFor matches it.
            let key = |s: &str| s.to_lowercase().chars().filter(|c| c.is_ascii_alphanumeric()).collect::<String>();
            assert!(key(entry["name"].as_str().unwrap()).starts_with(&key(m.display)), "{}", m.id);
            if !m.bundled {
                assert_eq!(format!("{}.gguf", entry["model"].as_str().unwrap()), m.file_name);
            }
        }
    }

    #[test]
    fn choice_round_trips_and_ignores_junk() {
        let dir = TempDir::new();
        assert_eq!(load_choice(dir.path()), Choice::default());
        let mut choice = Choice { active: "qwen3.8-27b".into(), files: BTreeMap::new() };
        choice.files.insert("qwen3.8-27b".into(), "C:/models/q27.gguf".into());
        choice.files.insert("qwen3.5-4b".into(), "C:/evil.gguf".into());
        save_choice(dir.path(), &choice).unwrap();
        let loaded = load_choice(dir.path());
        assert_eq!(loaded.active, "qwen3.8-27b");
        // A path for the bundled model is never honoured.
        assert!(!loaded.files.contains_key("qwen3.5-4b"));
        std::fs::write(choice_path(dir.path()), "not json").unwrap();
        assert_eq!(load_choice(dir.path()), Choice::default());
    }

    #[test]
    fn owner_files_must_exist_and_be_gguf() {
        let dir = TempDir::new();
        let big = &PC_MODELS[1];
        let choice = Choice::default();
        // Only a copy another app keeps on this PC may be found in an empty folder.
        assert_eq!(owner_file(big, &choice, dir.path()), super::super::packs::from_other_app(big.id));
        assert!(owner_file(&PC_MODELS[0], &choice, dir.path()).is_none());
        let path = dir.path().join(big.file_name);
        File::create(&path).unwrap().write_all(b"GGUF\x03\0\0\0").unwrap();
        assert_eq!(owner_file(big, &choice, dir.path()), Some(path.clone()));
        assert!(check_gguf(&path).is_ok());
        let bad = dir.path().join("bad.gguf");
        File::create(&bad).unwrap().write_all(b"PK\x03\x04").unwrap();
        assert!(check_gguf(&bad).is_err());
        let views = views(&choice, dir.path());
        assert_eq!(views[0].source, "bundled");
        assert_eq!(views[1].source, "owner_file");
        let elsewhere = super::super::packs::from_other_app(PC_MODELS[2].id).is_some();
        assert_eq!(views[2].source, if elsewhere { "owner_file" } else { "missing" });
    }

    #[test]
    fn a_file_of_the_owners_goes_by_its_name_or_is_their_own_model() {
        let dir = TempDir::new();
        let own = &PC_MODELS[find(OWN_ID).unwrap()];
        assert_eq!(named(Path::new("D:/models/GEMMA-4-12b-it-qat-q4_0.gguf")).id, "gemma-4-12b");
        assert_eq!(named(Path::new("D:/models/mistral-7b.gguf")).id, OWN_ID);
        // Nothing stands in for a model that was never picked, a folder least of all.
        assert_eq!(owner_file(own, &Choice::default(), dir.path()), None);
        let file = dir.path().join("mistral-7b.gguf");
        File::create(&file).unwrap().write_all(b"GGUF\x03\0\0\0").unwrap();
        let mut choice = Choice::default();
        choice.files.insert(OWN_ID.into(), file.to_string_lossy().into_owned());
        save_choice(dir.path(), &choice).unwrap();
        let shown = views(&load_choice(dir.path()), dir.path());
        let row = shown.iter().find(|v| v.id == OWN_ID).unwrap();
        assert_eq!((row.source, row.picked, row.file.as_deref()), ("owner_file", true, Some("mistral-7b.gguf")));
        assert!(!shown[0].picked);
    }
}
