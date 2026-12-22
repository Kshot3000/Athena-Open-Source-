//! ATHENA-MEANING-1: what a sentence means, as numbers.
//!
//! all-MiniLM-L6-v2 (Apache-2.0) run by candle, in this process. The
//! renderer sends short texts and gets one unit vector for each, so two
//! sentences that mean the same thing land close together even when they
//! share no words. Texts are held for that one call: nothing is written,
//! logged or sent anywhere, and the model is read from local files only.
//!
//! The vectors only choose which of the owner's own words are worth
//! showing the model. Those words still pass every check in persona.rs.
//! Files and pins: ../meaning/model.json.
use candle_core::{DType, Device, Tensor};
use candle_nn::VarBuilder;
use candle_transformers::models::bert::{BertModel, Config};
use serde::{Deserialize, Serialize};
use std::{path::{Path, PathBuf}, sync::{Mutex, OnceLock}};
use tauri::AppHandle;
use tokenizers::{Tokenizer, TruncationParams};

/// One call is one small batch, so a long history is read in steps that
/// never hold the processor for long.
pub const MAX_TEXTS: usize = 16;
pub const MAX_TEXT_CHARS: usize = 2_000;
/// The length the model was trained at. Longer texts are cut, not refused.
const MAX_TOKENS: usize = 128;
/// Leaves the other cores to the chat model and the interface.
const THREADS: usize = 2;

#[derive(Deserialize)]
pub struct MeaningFile { pub name: String, pub bytes: u64, pub sha256: String }
#[derive(Deserialize)]
struct Manifest { files: Vec<MeaningFile>, config: Config }

fn manifest() -> &'static Manifest {
    static MANIFEST: OnceLock<Manifest> = OnceLock::new();
    MANIFEST.get_or_init(|| serde_json::from_str(include_str!("../meaning/model.json"))
        .expect("meaning/model.json is checked by tests"))
}
pub fn files() -> &'static [MeaningFile] { &manifest().files }

#[derive(Serialize)]
pub struct MeaningStatus { pub available: bool, pub reason: String }

fn meaning_dir(app: &AppHandle) -> Result<PathBuf, String> {
    #[cfg(target_os = "android")]
    {
        let _ = app;
        crate::android_bundle::prepare_meaning()
    }
    #[cfg(not(target_os = "android"))]
    {
        use tauri::Manager;
        let with_app = app.path().resource_dir().map_err(|_| "The recall by meaning folder is unavailable.")?.join("meaning");
        if missing_files(&with_app).is_empty() { return Ok(with_app); }
        Ok(crate::packs::folder(app, "meaning-minilm").unwrap_or(with_app))
    }
}

/// Names of files that are absent or not the pinned size.
fn missing_files(dir: &Path) -> Vec<&'static str> {
    files().iter()
        .filter(|f| std::fs::metadata(dir.join(&f.name)).map_or(true, |m| m.len() != f.bytes))
        .map(|f| f.name.as_str()).collect()
}

fn check_texts(texts: &[String]) -> Result<(), String> {
    if texts.is_empty() || texts.len() > MAX_TEXTS {
        return Err(format!("Recall by meaning reads 1 to {MAX_TEXTS} texts at a time."));
    }
    if texts.iter().any(|t| t.trim().is_empty() || t.chars().count() > MAX_TEXT_CHARS) {
        return Err("Recall by meaning was given an empty or oversized text.".into());
    }
    Ok(())
}

struct Engine { model: BertModel, tokenizer: Tokenizer, pool: rayon::ThreadPool }

static ENGINE: Mutex<Option<Engine>> = Mutex::new(None);

impl Engine {
    fn load(dir: &Path) -> Result<Self, String> {
        let failed = "The recall by meaning model could not be loaded.";
        let mut tokenizer = Tokenizer::from_file(dir.join("tokenizer.json")).map_err(|_| failed)?;
        // The file pads every text to 128 tokens; one text at a time needs none.
        tokenizer.with_padding(None);
        tokenizer.with_truncation(Some(TruncationParams { max_length: MAX_TOKENS, ..Default::default() }))
            .map_err(|_| failed)?;
        let weights = std::fs::read(dir.join("model.safetensors")).map_err(|_| failed)?;
        let vars = VarBuilder::from_buffered_safetensors(weights, DType::F32, &Device::Cpu).map_err(|_| failed)?;
        let model = BertModel::load(vars, &manifest().config).map_err(|_| failed)?;
        let pool = rayon::ThreadPoolBuilder::new().num_threads(THREADS).build().map_err(|_| failed)?;
        Ok(Self { model, tokenizer, pool })
    }

    fn vector(&self, text: &str) -> Result<Vec<f32>, String> {
        let encoded = self.tokenizer.encode(text, true).map_err(|_| "Recall by meaning could not read that text.")?;
        self.pool.install(|| {
            let ids = Tensor::new(encoded.get_ids(), &Device::Cpu)?.unsqueeze(0)?;
            let words = self.model.forward(&ids, &ids.zeros_like()?, None)?;
            let mean = words.mean(1)?.squeeze(0)?;
            let length = mean.sqr()?.sum_all()?.sqrt()?;
            mean.broadcast_div(&length)?.to_vec1::<f32>()
        }).map_err(|_| "Recall by meaning failed on that text.".to_string())
    }
}

fn vectors(dir: &Path, texts: &[String]) -> Result<Vec<Vec<f32>>, String> {
    let mut guard = ENGINE.lock().map_err(|_| "Recall by meaning stopped working. Restart Athena.")?;
    if guard.is_none() { *guard = Some(Engine::load(dir)?); }
    let engine = guard.as_ref().ok_or("Recall by meaning is not loaded.")?;
    texts.iter().map(|text| engine.vector(text)).collect()
}

#[tauri::command]
pub fn athena_meaning_status(app: AppHandle) -> MeaningStatus {
    match meaning_dir(&app) {
        Err(reason) => MeaningStatus { available: false, reason },
        Ok(dir) => match missing_files(&dir)[..] {
            [] => MeaningStatus { available: true, reason: "Athena recalls by meaning on this device.".into() },
            ref missing => MeaningStatus { available: false, reason: format!("Recall by meaning is not installed ({}).", missing.join(", ")) },
        },
    }
}

/// One unit vector for each text, in order.
#[tauri::command]
pub async fn athena_meaning(app: AppHandle, texts: Vec<String>) -> Result<Vec<Vec<f32>>, String> {
    check_texts(&texts)?;
    let dir = meaning_dir(&app)?;
    tauri::async_runtime::spawn_blocking(move || vectors(&dir, &texts))
        .await.map_err(|_| "Recall by meaning was interrupted.".to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_pinned_files_are_well_formed() {
        assert_eq!(files().len(), 2);
        for file in files() {
            assert!(file.bytes > 0 && !file.name.contains(['/', '\\']), "{}", file.name);
            assert!(file.sha256.len() == 64 && file.sha256.bytes().all(|b| b.is_ascii_hexdigit()));
        }
        assert_eq!(manifest().config.hidden_size, 384);
        assert_eq!(missing_files(&std::env::temp_dir().join("athena-meaning-missing-test")).len(), 2);
    }

    #[test]
    fn only_a_small_batch_of_real_texts_is_accepted() {
        assert!(check_texts(&[]).is_err());
        assert!(check_texts(&vec!["a".into(); MAX_TEXTS + 1]).is_err());
        assert!(check_texts(&["  ".into()]).is_err());
        assert!(check_texts(&["x".repeat(MAX_TEXT_CHARS + 1)]).is_err());
        assert!(check_texts(&["My sister flies on Friday.".into()]).is_ok());
    }

    /// Runs only where the model files are present (ATHENA_MEANING_DIR).
    /// With ATHENA_MEANING_OUT set, it also writes a vector for every text in
    /// eval/memory-meaning.json, which eval/memory-meaning.mjs scores with
    /// the app's own ranking code.
    #[test]
    fn finds_the_same_thing_said_differently() {
        let Some(dir) = std::env::var_os("ATHENA_MEANING_DIR").map(PathBuf::from) else { return };
        assert!(missing_files(&dir).is_empty());
        let close = |a: &[f32], b: &[f32]| a.iter().zip(b).map(|(x, y)| x * y).sum::<f32>();
        let texts = ["when is my sister's trip?", "Maya, my sister, flies to Lisbon on the 14th.", "The boiler was serviced in August."];
        let v = vectors(&dir, &texts.map(String::from)).unwrap();
        assert!(v.iter().all(|v| v.len() == 384 && (close(v, v) - 1.0).abs() < 1e-4));
        assert!(close(&v[0], &v[1]) > close(&v[0], &v[2]) + 0.2);
        assert_eq!(vectors(&dir, &["word ".repeat(400)]).unwrap()[0].len(), 384, "a long text is cut, not refused");

        let Some(out) = std::env::var_os("ATHENA_MEANING_OUT") else { return };
        let set: serde_json::Value = serde_json::from_str(include_str!("../../eval/memory-meaning.json")).unwrap();
        let all: Vec<String> = set["told"].as_array().unwrap().iter()
            .chain(set["questions"].as_array().unwrap().iter().map(|q| &q["ask"]))
            .map(|t| t.as_str().unwrap().to_string()).collect();
        let started = std::time::Instant::now();
        let made: serde_json::Map<_, _> = all.iter()
            .map(|t| (t.clone(), serde_json::json!(vectors(&dir, std::slice::from_ref(t)).unwrap()[0]))).collect();
        println!("{} texts, {:.1} ms each", all.len(), started.elapsed().as_secs_f64() * 1000.0 / all.len() as f64);
        std::fs::write(out, serde_json::to_vec(&made).unwrap()).unwrap();
    }
}
