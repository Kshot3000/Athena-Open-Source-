//! ATHENA-HEARS-1: on-device speech recognition.
//!
//! Whisper base.en (MIT) run by sherpa-onnx (Apache-2.0), the engine that
//! already speaks for Athena. The renderer sends one finished utterance as
//! 16 kHz mono 16-bit PCM and gets its words back. Audio is held in memory
//! for that one call: it is never written, logged or sent anywhere, and
//! the model is read from local files only.
//!
//! The words are only a transcript. The renderer screens them with Aegis
//! and submits them exactly like typed text, so they meet every later
//! check too. Files and pins: ../voice/hearing.json.
use serde::{Deserialize, Serialize};
use std::{path::{Path, PathBuf}, sync::OnceLock};
use tauri::{ipc::InvokeBody, AppHandle};

pub const SAMPLE_RATE: usize = 16_000;
/// Whisper hears at most 30 seconds at a time; the renderer ends sooner.
pub const MAX_SECONDS: usize = 29;
const MIN_SAMPLES: usize = SAMPLE_RATE / 5;

#[derive(Deserialize)]
pub struct HearingFile { pub name: String, pub bytes: u64, pub sha256: String }
#[derive(Deserialize)]
struct Manifest { files: Vec<HearingFile> }

pub fn files() -> &'static [HearingFile] {
    static FILES: OnceLock<Vec<HearingFile>> = OnceLock::new();
    FILES.get_or_init(|| serde_json::from_str::<Manifest>(include_str!("../voice/hearing.json"))
        .expect("voice/hearing.json is checked by tests").files)
}

#[derive(Serialize)]
pub struct HearingStatus { pub available: bool, pub engine: &'static str, pub reason: String }

fn hearing_dir(app: &AppHandle) -> Result<PathBuf, String> {
    #[cfg(target_os = "android")]
    {
        let _ = app;
        crate::android_bundle::prepare_hearing()
    }
    #[cfg(not(target_os = "android"))]
    {
        use tauri::Manager;
        let with_app = app.path().resource_dir().map_err(|_| "The speech recognition folder is unavailable.")?.join("voice/hearing");
        if missing_files(&with_app).is_empty() { return Ok(with_app); }
        Ok(crate::packs::folder(app, "hearing-whisper").unwrap_or(with_app))
    }
}

/// Names of files that are absent or not the pinned size.
fn missing_files(dir: &Path) -> Vec<&'static str> {
    files().iter()
        .filter(|f| std::fs::metadata(dir.join(&f.name)).map_or(true, |m| m.len() != f.bytes))
        .map(|f| f.name.as_str()).collect()
}

/// The utterance as raw bytes, or as a JSON byte array where the platform's
/// IPC cannot carry raw bytes (Android).
pub fn body_bytes(body: &InvokeBody) -> Result<Vec<u8>, String> {
    match body {
        InvokeBody::Raw(bytes) => Ok(bytes.clone()),
        InvokeBody::Json(value) => serde_json::from_value(value.clone()).map_err(|_| "The recording was unreadable.".into()),
    }
}

fn samples(pcm: &[u8]) -> Result<Vec<f32>, String> {
    pcm_samples(pcm, MIN_SAMPLES, MAX_SECONDS * SAMPLE_RATE)
}

/// 16-bit little-endian PCM within the given bounds, as the engines want it.
pub fn pcm_samples(pcm: &[u8], min: usize, max: usize) -> Result<Vec<f32>, String> {
    if pcm.len() % 2 != 0 { return Err("The recording was unreadable.".into()); }
    let count = pcm.len() / 2;
    if count < min { return Err("That was too short to hear.".into()); }
    if count > max { return Err("That was too long to hear in one go.".into()); }
    Ok(pcm.chunks_exact(2).map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0).collect())
}

/// Whisper describes sounds that are not speech, such as "(wind blowing)" or
/// "[ Silence ]". Those are not the owner's words, so they are dropped.
fn spoken_words(text: &str) -> String {
    let mut out = String::new();
    let mut close = None;
    for c in text.chars() {
        match (close, c) {
            (Some(end), c) if c == end => close = None,
            (Some(_), _) => {}
            (None, '[') => close = Some(']'),
            (None, '(') => close = Some(')'),
            (None, '♪') => {}
            (None, c) => out.push(if c.is_control() { ' ' } else { c }),
        }
    }
    if !out.chars().any(char::is_alphanumeric) { return String::new(); }
    out.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Whisper sometimes gets stuck on a short clip and writes one word over and
/// over. True for the same word four times in a row.
fn stuck(text: &str) -> bool {
    let words: Vec<String> = text.split_whitespace()
        .map(|word| word.chars().filter(|c| c.is_alphanumeric()).collect::<String>().to_lowercase()).collect();
    words.windows(4).any(|run| run.iter().all(|word| !word.is_empty() && *word == run[0]))
}

#[cfg(feature = "neural-voice")]
mod engine {
    use super::*;
    use sherpa_onnx::{OfflineRecognizer, OfflineRecognizerConfig, OfflineWhisperModelConfig};
    use std::sync::Mutex;

    static ENGINE: Mutex<Option<OfflineRecognizer>> = Mutex::new(None);

    fn load(dir: &Path) -> Result<OfflineRecognizer, String> {
        let path = |f: &str| Some(dir.join(f).to_string_lossy().into_owned());
        let mut config = OfflineRecognizerConfig::default();
        config.model_config.whisper = OfflineWhisperModelConfig {
            encoder: path("base.en-encoder.int8.onnx"), decoder: path("base.en-decoder.int8.onnx"),
            language: Some("en".into()), task: Some("transcribe".into()),
            ..Default::default()
        };
        config.model_config.tokens = path("base.en-tokens.txt");
        config.model_config.num_threads = 4;
        OfflineRecognizer::create(&config).ok_or_else(|| "The speech recognition model could not be loaded.".into())
    }

    /// Loading takes a moment, so it happens when the microphone opens.
    pub fn warm(dir: &Path) -> Result<(), String> {
        let mut guard = ENGINE.lock().map_err(|_| "Speech recognition stopped working. Restart Athena.")?;
        if guard.is_none() { *guard = Some(load(dir)?); }
        Ok(())
    }

    pub fn transcribe(dir: &Path, samples: &[f32]) -> Result<String, String> {
        warm(dir)?;
        let guard = ENGINE.lock().map_err(|_| "Speech recognition stopped working. Restart Athena.")?;
        let engine = guard.as_ref().ok_or("Speech recognition is not loaded.")?;
        let text = decode(engine, samples)?;
        if !stuck(&text) { return Ok(text); }
        // Half a second of silence first is enough to free it. If it is not,
        // nothing is better than words nobody said.
        let text = decode(engine, &[&[0.0; SAMPLE_RATE / 2], samples].concat())?;
        Ok(if stuck(&text) { String::new() } else { text })
    }

    fn decode(engine: &OfflineRecognizer, samples: &[f32]) -> Result<String, String> {
        let stream = engine.create_stream();
        // The default of 6 tokens a second can cut off a fast talker.
        stream.set_option("max_tokens_per_second", "12");
        stream.accept_waveform(SAMPLE_RATE as i32, samples);
        engine.decode(&stream);
        let result = stream.get_result().ok_or("Speech recognition gave no result.")?;
        Ok(spoken_words(&result.text))
    }
}

#[tauri::command]
pub fn athena_hearing_status(app: AppHandle) -> HearingStatus {
    let status = |available, reason: String| HearingStatus { available, engine: "whisper-base.en/sherpa-onnx", reason };
    if !cfg!(feature = "neural-voice") {
        return status(false, "This build does not include speech recognition.".into());
    }
    match hearing_dir(&app) {
        Err(reason) => status(false, reason),
        Ok(dir) => match missing_files(&dir)[..] {
            [] => status(true, "Speech is recognized on this device.".into()),
            ref missing => status(false, format!("Speech recognition files are not installed ({}).", missing.join(", "))),
        },
    }
}

/// Load the recognizer ahead of the first utterance.
#[tauri::command]
pub async fn athena_hearing_warm(app: AppHandle) -> Result<(), String> {
    #[cfg(feature = "neural-voice")]
    {
        let dir = hearing_dir(&app)?;
        tauri::async_runtime::spawn_blocking(move || engine::warm(&dir))
            .await.map_err(|_| "Speech recognition was interrupted.".to_string())?
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = app;
        Err("This build does not include speech recognition.".into())
    }
}

/// One finished utterance in, its words out. Empty when nothing was said.
#[tauri::command]
pub async fn athena_hear(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let samples = samples(&body_bytes(request.body())?)?;
    #[cfg(feature = "neural-voice")]
    {
        let dir = hearing_dir(&app)?;
        tauri::async_runtime::spawn_blocking(move || engine::transcribe(&dir, &samples))
            .await.map_err(|_| "Speech recognition was interrupted.".to_string())?
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = (app, samples);
        Err("This build does not include speech recognition.".into())
    }
}

/// Athena's own 24 kHz speech at the recognizers' 16 kHz. The average of each
/// step is enough for speech.
#[cfg(all(test, feature = "neural-voice"))]
pub fn to_16k_for_test(wav: &[u8]) -> Vec<f32> {
    let speech: Vec<f32> = wav[44..].chunks_exact(2).map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0).collect();
    (0..speech.len() * 2 / 3).map(|i| {
        let at = i as f32 * 1.5;
        let (low, share) = (at as usize, at.fract());
        speech[low] * (1.0 - share) + speech.get(low + 1).copied().unwrap_or(0.0) * share
    }).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_pinned_files_are_well_formed() {
        assert_eq!(files().len(), 3);
        for file in files() {
            assert!(file.bytes > 0 && !file.name.contains(['/', '\\']), "{}", file.name);
            assert!(file.sha256.len() == 64 && file.sha256.bytes().all(|b| b.is_ascii_hexdigit()));
        }
    }
    #[test]
    fn missing_files_are_named() {
        assert_eq!(missing_files(&std::env::temp_dir().join("athena-hearing-missing-test")).len(), 3);
    }
    #[test]
    fn only_a_whole_bounded_utterance_is_accepted() {
        assert!(samples(&vec![0; 100]).is_err(), "too short");
        assert!(samples(&vec![0; 2 * SAMPLE_RATE + 1]).is_err(), "half a sample");
        assert!(samples(&vec![0; 2 * SAMPLE_RATE * (MAX_SECONDS + 1)]).is_err(), "too long");
        let loud: Vec<u8> = i16::MIN.to_le_bytes().repeat(SAMPLE_RATE);
        assert_eq!(samples(&loud).unwrap()[0], -1.0);
    }
    #[test]
    fn raw_and_json_bodies_carry_the_same_bytes() {
        assert_eq!(body_bytes(&InvokeBody::Raw(vec![1, 255])).unwrap(), [1, 255]);
        assert_eq!(body_bytes(&InvokeBody::Json(serde_json::json!([1, 255]))).unwrap(), [1, 255]);
        assert!(body_bytes(&InvokeBody::Json(serde_json::json!([1, 256]))).is_err());
        assert!(body_bytes(&InvokeBody::Json(serde_json::json!({"text": "hi"}))).is_err());
    }
    #[test]
    fn sound_descriptions_are_not_words() {
        for noise in ["[ Silence ]", "(wind blowing)", "[", " ♪ ♪ ", ".", ""] { assert_eq!(spoken_words(noise), "", "{noise}"); }
        assert_eq!(spoken_words(" (door)  Open my\nfiles. "), "Open my files.");
    }

    #[test]
    fn a_stuck_recognizer_is_noticed() {
        assert!(stuck("Athena Athena, Athena athena Athena"));
        for fine in ["", "No, no, no.", "Athena, stop.", "very very good, very very bad"] { assert!(!stuck(fine), "{fine}"); }
    }

    /// Athena's own voice speaks and the recognizer writes it down. Runs
    /// only where both model folders are present (ATHENA_VOICE_DIR,
    /// ATHENA_HEARING_DIR).
    #[cfg(feature = "neural-voice")]
    #[test]
    fn hears_real_speech_when_the_files_are_installed() {
        let (Some(voice), Some(hearing)) = (std::env::var_os("ATHENA_VOICE_DIR"), std::env::var_os("ATHENA_HEARING_DIR")) else { return };
        let hearing = PathBuf::from(hearing);
        assert!(missing_files(&hearing).is_empty());
        let wav = crate::speech_out::synthesize_for_test(Path::new(&voice), "What is the weather in Chicago tomorrow morning?").unwrap();
        let heard = to_16k_for_test(&wav);
        let text = engine::transcribe(&hearing, &heard).unwrap();
        assert_eq!(text.to_lowercase().trim_end_matches(['?', '.']), "what is the weather in chicago tomorrow morning");
        assert_eq!(engine::transcribe(&hearing, &vec![0.0; SAMPLE_RATE * 2]).unwrap(), "", "silence has no words");
    }
}
