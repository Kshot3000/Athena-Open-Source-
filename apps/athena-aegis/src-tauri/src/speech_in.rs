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

/// TRANSLATE-1: hearing other languages, with a larger Whisper that knows many.
/// Not tied to any screen: every call names the languages it may be.
pub mod languages {
    use super::*;

    /// The codes this app offers. Whisper small knows more, but its mistakes
    /// grow quickly outside these.
    pub const HEARD: [&str; 15] = ["en", "es", "fr", "de", "it", "pt", "nl", "pl", "ru", "uk", "tr", "zh", "ja", "ko", "id"];
    pub const PACK: &str = "languages-whisper-small";

    #[derive(Serialize, Debug, PartialEq)]
    pub struct Heard { pub text: String, pub lang: String }

    #[derive(Serialize)]
    pub struct Languages { pub ready: bool, pub hears: Vec<&'static str>, pub speaks: Vec<&'static str>, pub reason: String }

    /// One byte for how many languages, two letters for each, then the sound.
    pub fn unpack(body: &[u8]) -> Result<(Vec<&'static str>, &[u8]), String> {
        let wrong = || "The recording was unreadable.".to_string();
        let count = usize::from(*body.first().ok_or_else(wrong)?);
        if count == 0 || count > HEARD.len() || body.len() < 1 + count * 2 { return Err(wrong()); }
        let (codes, pcm) = body[1..].split_at(count * 2);
        let known = codes.chunks_exact(2).map(|code| HEARD.iter().copied().find(|known| known.as_bytes() == code)
            .ok_or_else(|| "She does not know that language.".to_string())).collect::<Result<Vec<_>, _>>()?;
        Ok((known, pcm))
    }

    /// The most likely of the languages it may be. Whisper's own first guess
    /// can be a third one, such as Galician for Spanish.
    pub fn choose(allowed: &[&'static str], likely: &[(String, f32)]) -> &'static str {
        allowed.iter().copied().max_by(|a, b| {
            let p = |code: &str| likely.iter().find(|(lang, _)| lang == code).map_or(0.0, |(_, p)| *p);
            p(a).total_cmp(&p(b)).then(std::cmp::Ordering::Greater)
        }).unwrap_or("en")
    }

    #[cfg(feature = "neural-voice")]
    mod engine {
        use super::*;
        use sherpa_onnx::{OfflineRecognizer, OfflineRecognizerConfig, OfflineWhisperModelConfig};
        use std::sync::Mutex;

        static ENGINE: Mutex<Option<OfflineRecognizer>> = Mutex::new(None);
        const BROKEN: &str = "Speech recognition stopped working. Restart Athena.";

        pub fn warm(dir: &Path) -> Result<(), String> {
            let mut guard = ENGINE.lock().map_err(|_| BROKEN)?;
            if guard.is_some() { return Ok(()); }
            let path = |f: &str| Some(dir.join(f).to_string_lossy().into_owned());
            let mut config = OfflineRecognizerConfig::default();
            config.model_config.whisper = OfflineWhisperModelConfig {
                encoder: path("small-encoder.int8.onnx"), decoder: path("small-decoder.int8.onnx"),
                language: Some(String::new()), task: Some("transcribe".into()), ..Default::default()
            };
            config.model_config.tokens = path("small-tokens.txt");
            config.model_config.num_threads = 4;
            *guard = Some(OfflineRecognizer::create(&config).ok_or("The model for other languages could not be loaded.")?);
            Ok(())
        }
        /// It is large, so it leaves memory when nobody is translating.
        pub fn rest() { if let Ok(mut guard) = ENGINE.lock() { *guard = None; } }

        pub fn hear(dir: &Path, allowed: &[&'static str], samples: &[f32]) -> Result<Heard, String> {
            warm(dir)?;
            let guard = ENGINE.lock().map_err(|_| BROKEN)?;
            let engine = guard.as_ref().ok_or("Speech recognition is not loaded.")?;
            // Words at the very end are lost without a little quiet after them.
            let samples = [samples, &[0.0; SAMPLE_RATE / 2]].concat();
            let listen = |lang: Option<&str>| {
                let stream = engine.create_stream();
                stream.set_option("max_tokens_per_second", "12");
                match lang { Some(lang) => stream.set_option("language", lang), None => stream.set_option("top_k_langs", "99") }
                stream.accept_waveform(SAMPLE_RATE as i32, &samples);
                engine.decode(&stream);
                stream.get_result().ok_or("Speech recognition gave no result.")
            };
            let mut heard = listen((allowed.len() == 1).then(|| allowed[0]))?;
            let likely: Vec<(String, f32)> = heard.lang_probs.iter().map(|l| (l.lang.clone(), l.prob)).collect();
            let lang = if allowed.len() == 1 { allowed[0] } else { choose(allowed, &likely) };
            if allowed.len() > 1 && heard.lang != lang { heard = listen(Some(lang))?; }
            let text = spoken_words(&heard.text);
            Ok(Heard { text: if stuck(&text) { String::new() } else { text }, lang: lang.into() })
        }
    }

    #[cfg(all(test, feature = "neural-voice"))]
    pub fn hear_for_test(dir: &Path, allowed: &[&'static str], samples: &[f32]) -> Result<Heard, String> { engine::hear(dir, allowed, samples) }

    fn dir(app: &AppHandle) -> Result<PathBuf, String> {
        crate::packs::folder(app, PACK).ok_or_else(|| "She needs one download first: Other languages, for the translator, under Downloads.".into())
    }

    /// What she can hear and say right now, by language code.
    #[tauri::command]
    pub fn athena_languages(app: AppHandle) -> Languages {
        let pack = if cfg!(feature = "neural-voice") { dir(&app) } else { Err("This build does not include speech recognition.".into()) };
        Languages { ready: pack.is_ok(), hears: if pack.is_ok() { HEARD.to_vec() } else { vec![] }, speaks: crate::speech_out::spoken_languages(&app), reason: pack.err().unwrap_or_default() }
    }

    /// One finished utterance in, its words and which language they were.
    #[tauri::command]
    pub async fn athena_hear_in(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<Heard, String> {
        let body = body_bytes(request.body())?;
        let (allowed, pcm) = unpack(&body)?;
        let samples = samples(pcm)?;
        #[cfg(feature = "neural-voice")]
        {
            let dir = dir(&app)?;
            tauri::async_runtime::spawn_blocking(move || engine::hear(&dir, &allowed, &samples))
                .await.map_err(|_| "Speech recognition was interrupted.".to_string())?
        }
        #[cfg(not(feature = "neural-voice"))]
        {
            let _ = (app, allowed, samples);
            Err("This build does not include speech recognition.".into())
        }
    }

    /// Load the model ahead of the first words, or let it go again.
    #[tauri::command]
    pub async fn athena_languages_warm(app: AppHandle, on: bool) -> Result<(), String> {
        #[cfg(feature = "neural-voice")]
        {
            let dir = dir(&app)?;
            tauri::async_runtime::spawn_blocking(move || if on { engine::warm(&dir) } else { engine::rest(); Ok(()) })
                .await.map_err(|_| "Speech recognition was interrupted.".to_string())?
        }
        #[cfg(not(feature = "neural-voice"))]
        {
            let _ = (app, on);
            Err("This build does not include speech recognition.".into())
        }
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
mod language_tests {
    use super::languages::*;
    #[test]
    fn a_recording_names_the_languages_it_may_be() {
        assert_eq!(unpack(b"\x02enes\x01\x02").unwrap(), (vec!["en", "es"], &[1u8, 2][..]));
        for wrong in [&b""[..], b"\x00", b"\x02en", b"\x01xx", b"\xffenes"] { assert!(unpack(wrong).is_err()); }
    }
    #[test]
    fn she_chooses_only_between_the_two_languages() {
        let likely = [("gl", 0.6), ("es", 0.3), ("en", 0.05)].map(|(l, p)| (l.to_string(), p));
        assert_eq!(choose(&["en", "es"], &likely), "es"); assert_eq!(choose(&["en", "fr"], &likely), "en");
        assert_eq!(choose(&["it", "fr"], &likely), "it", "a tie goes to the first");
    }
    /// The whole chain with the real files: she says it, and hears it back.
    /// ATHENA_VOICE_DIR and ATHENA_LANGUAGES_DIR name their folders.
    #[cfg(feature = "neural-voice")]
    #[test]
    fn she_understands_herself_in_every_language_she_speaks() {
        let (Some(voice), Some(dir)) = (std::env::var_os("ATHENA_VOICE_DIR"), std::env::var_os("ATHENA_LANGUAGES_DIR")) else { return };
        let (voice, dir) = (std::path::PathBuf::from(voice), std::path::PathBuf::from(dir));
        for (lang, text, part) in [("es", "Me gustaría reservar una habitación para dos personas.", "habitación para dos personas"), ("fr", "Je voudrais réserver une chambre pour deux personnes.", "pour deux personnes"),
            ("it", "Vorrei prenotare una camera per due persone.", "camera per due persone"), ("pt", "Eu gostaria de reservar um quarto para duas pessoas.", "quarto para duas pessoas")] {
            let wav = crate::speech_out::say_for_test(&voice, lang, text).unwrap();
            let sound: Vec<f32> = wav[44..].chunks_exact(2).map(|b| f32::from(i16::from_le_bytes([b[0], b[1]])) / 32768.0).collect();
            // 24 kHz to 16 kHz.
            let sound: Vec<f32> = (0..sound.len() * 2 / 3).map(|i| { let at = i as f32 * 1.5; let k = at as usize; sound[k] + (sound.get(k + 1).unwrap_or(&0.0) - sound[k]) * at.fract() }).collect();
            let heard = hear_for_test(&dir, &["en", lang], &sound).unwrap();
            println!("{lang}: {}", heard.text);
            assert_eq!(heard.lang, lang); assert!(heard.text.to_lowercase().contains(part), "{lang}: {}", heard.text);
        }
    }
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
    /// For work on how she reads things aloud: each line of ATHENA_SAY is
    /// spoken by her real voice and written down by her real hearing. With
    /// ATHENA_SAY_OUT set to a folder, each line's sound is kept there as
    /// 1.wav, 2.wav and so on, to look at or to listen to.
    #[cfg(feature = "neural-voice")]
    #[test]
    fn writes_down_what_she_says_aloud() {
        let (Some(voice), Some(hearing), Some(say)) = (std::env::var_os("ATHENA_VOICE_DIR"), std::env::var_os("ATHENA_HEARING_DIR"), std::env::var_os("ATHENA_SAY")) else { return };
        // ATHENA_SAY_AS names one of her voices, "af_heart"; without it she speaks as Isabella.
        let who = crate::speech_out::speaker_for(std::env::var("ATHENA_SAY_AS").ok().as_deref());
        for (at, line) in say.to_string_lossy().lines().filter(|line| !line.trim().is_empty()).enumerate() {
            let wav = crate::speech_out::synthesize_as_for_test(Path::new(&voice), line, who).unwrap();
            if let Some(out) = std::env::var_os("ATHENA_SAY_OUT") { std::fs::write(Path::new(&out).join(format!("{}.wav", at + 1)), &wav).unwrap(); }
            // Her hearing takes half a minute at most, so a long one is heard in parts.
            let sound = to_16k_for_test(&wav);
            let heard: Vec<String> = sound.chunks(SAMPLE_RATE * 25).map(|part| engine::transcribe(&PathBuf::from(&hearing), part).unwrap()).collect();
            println!("{line}\n    {:.1} s: {}", (wav.len() - 44) as f32 / 48000.0, heard.join(" | "));
        }
    }
}
