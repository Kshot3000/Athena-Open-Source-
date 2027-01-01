//! ATHENA-VOICE-1: Athena's own neural voice, offline.
//!
//! Kokoro-82M (Apache-2.0) run by sherpa-onnx (Apache-2.0), voice
//! bf_isabella (speaker 22) chosen by Kyle on 2026-12-08. Since
//! HER-VOICES-1 the owner may pick another of Kokoro's voices; Isabella
//! is what everyone starts with. Built only with the `neural-voice`
//! feature; without it, or when the voice files are not installed,
//! `athena_voice_status` says so plainly and the renderer stays silent
//! with that reason shown. Kokoro is the only model that ever reads
//! Athena's text (Kyle, 2026-12-12).
//! Nothing here touches the
//! network: the model is read from local files only.
//!
//! The renderer only ever sends text the Aegis gate already passed
//! (ui/speech-stream.mjs chunks). This side re-checks length and
//! credential shapes anyway, and phonemizes itself
//! (speech_lexicon.rs) so no word is silently skipped.
use serde::Serialize;
use tauri::AppHandle;

pub const ATHENA_SPEAKER: i32 = 22; // bf_isabella

/// HER-VOICES-1: one voice she can speak in. All of them are in the
/// `voices.bin` she already has, so choosing one downloads nothing.
#[derive(Debug, PartialEq)]
pub struct Speaker { pub name: &'static str, pub sid: i32, pub american: bool }
const fn speaker(name: &'static str, sid: i32, american: bool) -> Speaker { Speaker { name, sid, american } }
/// Kokoro's women's voices that its makers grade C or better, by their place
/// in `voices.bin`. The same names stand in ui/her-voices.mjs.
pub const SPEAKERS: [Speaker; 8] = [speaker("bf_isabella", ATHENA_SPEAKER, false), speaker("bf_emma", 21, false),
    speaker("af_heart", 3, true), speaker("af_bella", 2, true), speaker("af_nicole", 6, true),
    speaker("af_aoede", 1, true), speaker("af_kore", 5, true), speaker("af_sarah", 9, true)];
/// The voice of this name, or her own when none or an unknown one is asked for.
pub fn speaker_for(name: Option<&str>) -> &'static Speaker {
    SPEAKERS.iter().find(|one| Some(one.name) == name).unwrap_or(&SPEAKERS[0])
}
/// British sounds as an American voice says them. Most words come from the
/// American dictionary; this is for names and words only the British one has.
pub fn american(sounds: &str) -> String {
    sounds.replace("ɜː", "ɜɹ").replace("ɛː", "ɛɹ").replace('ː', "").replace('Q', "O").replace('ɒ', "ɑ").replace('a', "æ")
}
pub const ATHENA_SPEED: f32 = 1.0; // natural pace: 0.92 read slow on the Fold7 (2026-12-12)
/// The owner may ask her to speak slower or faster. Beyond this words blur.
pub fn speed_for(pace: Option<f32>) -> f32 { ATHENA_SPEED * pace.filter(|p| p.is_finite()).unwrap_or(1.0).clamp(0.7, 1.4) }
pub const MAX_CHUNK_CHARS: usize = 400;
pub const VOICE_FILES: [&str; 5] =
    ["model.onnx", "voices.bin", "tokens.txt", "lexicon-gb-en.txt", "lexicon-us-en.txt"];

#[derive(Serialize)]
pub struct VoiceStatus {
    pub available: bool,
    pub engine: &'static str,
    pub voice: &'static str,
    pub reason: String,
}

pub fn voice_dir(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    use tauri::Manager;
    // Android (PHONE-VOICE-BUNDLE-1): the voice files ship inside the
    // signed APK and are extracted into the app-private bundle store —
    // the same no-backup directory the model is reconstructed in — so
    // the voice lives there, not in Tauri's app_data_dir.
    #[cfg(target_os = "android")]
    {
        let _ = app;
        crate::android_bundle::voice_dir()
    }
    #[cfg(not(target_os = "android"))]
    {
        let root = app.path().resource_dir();
        let with_app = root.map_err(|_| "Athena's Kokoro voice directory is unavailable, so she stays silent.".to_string())?.join("voice/kokoro");
        if missing_files(&with_app).is_empty() { return Ok(with_app); }
        Ok(crate::packs::folder(app, "voice-kokoro").unwrap_or(with_app))
    }
}

/// On Android, pull the bundled voice files out of the APK on first
/// use (idempotent; a metadata check once installed). Best-effort:
/// a failure leaves the status check to report the files missing.
#[cfg(all(target_os = "android", feature = "neural-voice"))]
fn ensure_voice_files() {
    let _ = crate::android_bundle::prepare_voice();
}

pub fn missing_files(dir: &std::path::Path) -> Vec<&'static str> {
    VOICE_FILES.iter().copied().filter(|f| !dir.join(f).is_file()).collect()
}

/// Validate one chunk before it is synthesised.
pub fn check_chunk(text: &str) -> Result<&str, String> {
    let text = text.trim();
    if text.is_empty() { return Err("Nothing to speak".into()); }
    if text.chars().count() > MAX_CHUNK_CHARS { return Err("Speech chunk is too long".into()); }
    if crate::native_aegis::contains_secret_shape(text) {
        return Err("Aegis withheld this text from speech".into());
    }
    Ok(text)
}

/// 16-bit mono WAV, so the webview can decode it with decodeAudioData.
pub fn wav_bytes(samples: &[f32], sample_rate: u32) -> Vec<u8> {
    let n = samples.len() as u32;
    let mut w = Vec::with_capacity(44 + samples.len() * 2);
    w.extend(b"RIFF"); w.extend((36 + n * 2).to_le_bytes()); w.extend(b"WAVEfmt ");
    w.extend(16u32.to_le_bytes()); w.extend(1u16.to_le_bytes()); w.extend(1u16.to_le_bytes());
    w.extend(sample_rate.to_le_bytes()); w.extend((sample_rate * 2).to_le_bytes());
    w.extend(2u16.to_le_bytes()); w.extend(16u16.to_le_bytes()); w.extend(b"data"); w.extend((n * 2).to_le_bytes());
    for s in samples { w.extend(((s.clamp(-1.0, 1.0) * 32767.0) as i16).to_le_bytes()); }
    w
}

/// Everything she knows about pronouncing English: Athena's own list, the
/// voice's dictionaries, then (NAMES-1) the names those lack and how to read
/// any other word from its letters.
#[cfg(all(test, feature = "neural-voice"))]
pub fn lexicon(dir: &std::path::Path) -> Result<crate::speech_lexicon::Lexicon, String> { lexicon_of(dir, false) }

/// The same with the dictionary of the voice's own accent first.
#[cfg(feature = "neural-voice")]
pub fn lexicon_of(dir: &std::path::Path, american: bool) -> Result<crate::speech_lexicon::Lexicon, String> {
    use crate::speech_letters::{unpack, Letters};
    let read = |f: &str| std::fs::read_to_string(dir.join(f)).map_err(|_| format!("Could not read {f}"));
    let names = String::from_utf8(unpack(include_bytes!("../voice/names.txt.gz"))).unwrap_or_default();
    let (own, other) = if american { ("lexicon-us-en.txt", "lexicon-gb-en.txt") } else { ("lexicon-gb-en.txt", "lexicon-us-en.txt") };
    Ok(crate::speech_lexicon::Lexicon::from_sources(&[
        include_str!("../voice/athena-lexicon.txt"), &read(own)?, &read(other)?])
        .with_names(&names, Letters::load(&unpack(include_bytes!("../voice/letters.bin.gz")))))
}

#[cfg(feature = "neural-voice")]
mod engine {
    use super::*;
    use crate::speech_lexicon::Lexicon;
    use sherpa_onnx::{GenerationConfig, OfflineTts, OfflineTtsConfig, OfflineTtsKokoroModelConfig, OfflineTtsModelConfig};
    use std::sync::{Mutex, OnceLock};

    /// The dictionary of one accent at a time; the other is read when it is asked for.
    pub struct Engine { tts: OfflineTts, lexicon: Lexicon, american: bool }
    static ENGINE: OnceLock<Mutex<Option<Engine>>> = OnceLock::new();

    fn load(dir: &std::path::Path, american: bool, threads: i32) -> Result<Engine, String> {
        let missing = missing_files(dir);
        if !missing.is_empty() { return Err(format!("Voice files not installed: {}", missing.join(", "))); }
        let lexicon = lexicon_of(dir, american)?;
        let path = |f: &str| Some(dir.join(f).to_string_lossy().into_owned());
        let config = OfflineTtsConfig {
            model: OfflineTtsModelConfig {
                kokoro: OfflineTtsKokoroModelConfig {
                    model: path("model.onnx"), voices: path("voices.bin"), tokens: path("tokens.txt"),
                    ..Default::default()
                },
                num_threads: threads,
                ..Default::default()
            },
            ..Default::default()
        };
        let tts = OfflineTts::create(&config).ok_or("The voice model could not be loaded")?;
        Ok(Engine { tts, lexicon, american })
    }

    /// VOICE-THREADS-1: as many cores as help her. Measured on a PC with 8 cores (16 with their doubles), in seconds for 40, 103 and 177
    /// letters: four threads 1.07, 2.28, 2.75, six 0.77, 1.55, 2.46, eight to twelve hardly less, sixteen slower again. Six also where the
    /// PC was busy. With fewer cores than twelve the engine that thinks and the page need the rest; a phone has four fast ones at most.
    fn threads() -> i32 { threads_for(std::thread::available_parallelism().map_or(1, |n| n.get())) }
    fn threads_for(cores: usize) -> i32 { if cfg!(any(target_os = "android", target_os = "ios")) || cores < 12 { 4 } else { 6 } }

    #[cfg(test)]
    #[test]
    fn a_big_pc_gives_her_voice_six_threads_and_a_small_one_four() {
        assert_eq!([2, 4, 8, 11, 12, 16, 32].map(threads_for), [4, 4, 4, 4, 6, 6, 6]);
    }

    /// How long a passage takes with so many threads, in seconds, and how long it is to hear.
    #[cfg(test)]
    pub fn timed(dir: &std::path::Path, threads: i32, texts: &[&str]) -> Result<Vec<(f32, f32)>, String> {
        let engine = load(dir, false, threads)?;
        let make = |text: &str| {
            let config = GenerationConfig { sid: SPEAKERS[0].sid, speed: speed_for(None), phoneme_codepoints: Some(vec![engine.lexicon.phonemize(text).chars().map(|c| c as i32).collect()]), ..Default::default() };
            let began = std::time::Instant::now();
            let audio = engine.tts.generate_with_config(text, &config, None::<fn(&[f32], f32) -> bool>).ok_or("no audio")?;
            Ok::<_, String>((began.elapsed().as_secs_f32(), audio.samples().len() as f32 / audio.sample_rate() as f32))
        };
        make("Yes.")?;
        texts.iter().map(|text| { let all = [make(text)?, make(text)?, make(text)?]; Ok(all.into_iter().min_by(|a, b| a.0.total_cmp(&b.0)).unwrap()) }).collect()
    }

    pub fn synthesize(dir: &std::path::Path, text: &str, pace: Option<f32>, who: &Speaker) -> Result<Vec<u8>, String> { say(dir, text, None, pace, who) }

    /// VOICE-WARM-1: her voice in memory before the first answer needs it. Loading
    /// took as long as saying two sentences, and the first answer waited for it.
    /// One word is made and thrown away, so the first real one is as quick as the
    /// rest. Once she is loaded this does nothing.
    pub fn warm(dir: &std::path::Path, who: &Speaker) -> Result<(), String> {
        let loaded = ENGINE.get_or_init(|| Mutex::new(None)).lock().map_err(|_| "Voice engine lock unavailable".to_string())?.is_some();
        if loaded { Ok(()) } else { say(dir, "Yes.", None, None, who).map(|_| ()) }
    }

    /// `sounds` replaces her English pronunciation, for other languages.
    pub fn say(dir: &std::path::Path, text: &str, sounds: Option<String>, pace: Option<f32>, who: &Speaker) -> Result<Vec<u8>, String> {
        let cell = ENGINE.get_or_init(|| Mutex::new(None));
        let mut guard = cell.lock().map_err(|_| "Voice engine lock unavailable".to_string())?;
        if guard.is_none() { *guard = Some(load(dir, who.american, threads())?); }
        let engine = guard.as_mut().expect("engine just loaded");
        if sounds.is_none() && engine.american != who.american {
            engine.lexicon = lexicon_of(dir, who.american)?;
            engine.american = who.american;
        }
        let phonemes = sounds.unwrap_or_else(|| {
            let said = engine.lexicon.phonemize(text);
            if who.american { american(&said) } else { said }
        });
        let config = GenerationConfig {
            sid: who.sid, speed: speed_for(pace),
            phoneme_codepoints: Some(vec![phonemes.chars().map(|c| c as i32).collect()]),
            ..Default::default()
        };
        let audio = engine.tts.generate_with_config(text, &config, None::<fn(&[f32], f32) -> bool>)
            .ok_or("The voice model produced no audio")?;
        if audio.samples().is_empty() { return Err("The voice model produced no audio".into()); }
        Ok(wav_bytes(audio.samples(), audio.sample_rate() as u32))
    }
}

/// Loading her voice ahead, as the app does at its start (VOICE-WARM-1).
#[cfg(all(test, feature = "neural-voice"))]
pub fn warm_for_test(dir: &std::path::Path) -> Result<(), String> { engine::warm(dir, &SPEAKERS[0]) }

/// Her real voice, for the recognizer's round-trip test (speech_in.rs).
#[cfg(all(test, feature = "neural-voice"))]
pub fn synthesize_for_test(dir: &std::path::Path, text: &str) -> Result<Vec<u8>, String> {
    engine::synthesize(dir, text, None, &SPEAKERS[0])
}

/// The same line in one of her other voices.
#[cfg(all(test, feature = "neural-voice"))]
pub fn synthesize_as_for_test(dir: &std::path::Path, text: &str, who: &Speaker) -> Result<Vec<u8>, String> {
    engine::synthesize(dir, text, None, who)
}

#[cfg(all(test, feature = "neural-voice"))]
pub fn say_for_test(voice: &std::path::Path, lang: &str, text: &str) -> Result<Vec<u8>, String> {
    engine::say(voice, text, Some(crate::speech_world::phonemize(lang, text).ok_or("no sounds")?), None, &SPEAKERS[0])
}

#[tauri::command]
pub fn athena_voice_status(app: AppHandle) -> VoiceStatus {
    let base = |available, reason: String| VoiceStatus { available, engine: "kokoro-82m/sherpa-onnx", voice: "bf_isabella", reason };
    if !cfg!(feature = "neural-voice") {
        return base(false, "This build does not include Athena's Kokoro voice, so she stays silent.".into());
    }
    #[cfg(all(target_os = "android", feature = "neural-voice"))]
    ensure_voice_files();
    match voice_dir(&app) {
        Err(e) => base(false, e),
        Ok(dir) => {
            let missing = missing_files(&dir);
            if missing.is_empty() { base(true, "Athena's own voice is installed on this device.".into()) }
            else { base(false, format!("Athena's Kokoro voice files are not installed ({}), so she stays silent.", missing.join(", "))) }
        }
    }
}

#[tauri::command]
pub async fn athena_speak(app: AppHandle, text: String, pace: Option<f32>, voice: Option<String>) -> Result<tauri::ipc::Response, String> {
    let text = check_chunk(&text)?.to_string();
    #[cfg(feature = "neural-voice")]
    {
        #[cfg(target_os = "android")]
        ensure_voice_files();
        let dir = voice_dir(&app)?;
        let wav = tauri::async_runtime::spawn_blocking(move || engine::synthesize(&dir, &text, pace, speaker_for(voice.as_deref())))
            .await.map_err(|_| "Speech was interrupted".to_string())??;
        Ok(tauri::ipc::Response::new(wav))
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = (app, text, pace, speaker_for(voice.as_deref()));
        Err("This build does not include Athena's neural voice".into())
    }
}

/// VOICE-WARM-1: load her voice ahead of the first answer that is read aloud.
#[tauri::command]
pub async fn athena_voice_warm(app: AppHandle, voice: Option<String>) -> Result<(), String> {
    #[cfg(feature = "neural-voice")]
    {
        #[cfg(target_os = "android")]
        ensure_voice_files();
        let dir = voice_dir(&app)?;
        tauri::async_runtime::spawn_blocking(move || engine::warm(&dir, speaker_for(voice.as_deref())))
            .await.map_err(|_| "Speech was interrupted".to_string())?
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = (app, voice);
        Err("This build does not include Athena's neural voice".into())
    }
}

/// TRANSLATE-1: the languages she can say on this device right now. English
/// needs only her voice.
pub fn spoken_languages(app: &AppHandle) -> Vec<&'static str> {
    if !cfg!(feature = "neural-voice") || !voice_dir(app).is_ok_and(|dir| missing_files(&dir).is_empty()) { return vec![]; }
    std::iter::once("en").chain(crate::speech_world::SPOKEN).collect()
}

/// Say text in another language, in her own voice.
#[tauri::command]
pub async fn athena_speak_in(app: AppHandle, text: String, lang: String, pace: Option<f32>, voice: Option<String>) -> Result<tauri::ipc::Response, String> {
    let text = check_chunk(&text)?.to_string();
    if !spoken_languages(&app).contains(&lang.as_str()) { return Err("She cannot say that language aloud.".into()); }
    #[cfg(feature = "neural-voice")]
    {
        let dir = voice_dir(&app)?;
        let wav = tauri::async_runtime::spawn_blocking(move || {
            let who = speaker_for(voice.as_deref());
            if lang == "en" { return engine::synthesize(&dir, &text, pace, who); }
            let sounds = crate::speech_world::phonemize(&lang, &text).ok_or("She could not read those words aloud.")?;
            engine::say(&dir, &text, Some(sounds), pace, who)
        }).await.map_err(|_| "Speech was interrupted".to_string())??;
        Ok(tauri::ipc::Response::new(wav))
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = (app, text, pace, speaker_for(voice.as_deref()));
        Err("This build does not include Athena's neural voice".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// Real synthesis, only where the voice files are present
    /// (ATHENA_VOICE_DIR=/path/to/kokoro-multi-lang-v1_0).
    #[cfg(feature = "neural-voice")]
    #[test]
    fn speaks_every_word_when_voice_files_are_installed() {
        let Some(dir) = std::env::var_os("ATHENA_VOICE_DIR") else { return };
        let wav = engine::synthesize(std::path::Path::new(&dir), "The shield logged it. Aegis passes nothing.", None, &SPEAKERS[0]).unwrap();
        let seconds = (wav.len() - 44) as f32 / 2.0 / 24_000.0;
        assert!(seconds > 1.5 && seconds < 8.0, "{seconds}s of audio");
    }
    /// VOICE-WARM-1, with the real voice files: loaded ahead, her first words are
    /// made as quickly as her later ones. Prints the three times.
    #[cfg(feature = "neural-voice")]
    #[test]
    fn loaded_ahead_her_first_words_do_not_wait() {
        let Some(dir) = std::env::var_os("ATHENA_VOICE_DIR") else { return };
        let (dir, line) = (std::path::Path::new(&dir), "Birds find their way in three ways.");
        let timed = |work: &dyn Fn()| { let began = std::time::Instant::now(); work(); began.elapsed().as_secs_f32() };
        let loading = timed(&|| warm_for_test(dir).unwrap());
        let first = timed(&|| { engine::synthesize(dir, line, None, &SPEAKERS[0]).unwrap(); });
        let later = timed(&|| { engine::synthesize(dir, line, None, &SPEAKERS[0]).unwrap(); });
        println!("loading ahead {loading:.2} s, her first words {first:.2} s, the same words again {later:.2} s");
        assert!(timed(&|| warm_for_test(dir).unwrap()) < 0.05, "asked again, it does nothing");
        assert!(first < later * 1.5 + 0.2, "her first words waited: {first:.2} s against {later:.2} s");
    }
    #[test]
    fn her_pace_stays_where_words_are_clear() {
        assert_eq!([None, Some(0.87), Some(9.0), Some(0.1), Some(f32::NAN)].map(speed_for), [1.0, 0.87, 1.4, 0.7, 1.0]);
    }
    /// HER-VOICES-1: Isabella unless the owner picked another, and never a voice that is not in the list.
    #[test]
    fn she_speaks_in_the_voice_that_was_picked() {
        assert_eq!((speaker_for(None).sid, speaker_for(Some("af_heart")).sid, speaker_for(Some("am_adam")).sid, speaker_for(Some("")).sid), (22, 3, 22, 22));
        let sids: std::collections::HashSet<i32> = SPEAKERS.iter().map(|one| one.sid).collect();
        assert_eq!(sids.len(), SPEAKERS.len());
        for one in &SPEAKERS { assert_eq!(one.american, one.name.starts_with("af_"), "{}", one.name); }
    }
    #[test]
    fn an_american_voice_gets_no_british_sounds() {
        assert_eq!(american("əθˈiːnə kˈɒnfɪɡ pɹQɡɹˈɛsɪz kˈaɹiz wˈɜːd"), "əθˈinə kˈɑnfɪɡ pɹOɡɹˈɛsɪz kˈæɹiz wˈɜɹd");
    }
    #[test]
    fn chunks_are_bounded_and_secret_screened() {
        assert_eq!(check_chunk("  I am Athena.  ").unwrap(), "I am Athena.");
        assert!(check_chunk("   ").is_err());
        assert!(check_chunk(&"a".repeat(MAX_CHUNK_CHARS + 1)).is_err());
        assert!(check_chunk("the key is sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1").is_err());
    }
    #[test]
    fn wav_header_is_well_formed() {
        let w = wav_bytes(&[0.0, 0.5, -0.5, 2.0], 24_000);
        assert_eq!(&w[0..4], b"RIFF");
        assert_eq!(&w[8..12], b"WAVE");
        assert_eq!(u32::from_le_bytes(w[24..28].try_into().unwrap()), 24_000);
        assert_eq!(u32::from_le_bytes(w[40..44].try_into().unwrap()), 8);
        assert_eq!(i16::from_le_bytes(w[50..52].try_into().unwrap()), 32767, "clamped");
        assert_eq!(w.len(), 44 + 8);
    }
    #[test]
    fn missing_voice_files_are_named() {
        let dir = std::env::temp_dir().join("athena-voice-missing-test");
        assert_eq!(missing_files(&dir), VOICE_FILES.to_vec());
    }
}

/// `ATHENA_VOICE_DIR=... cargo test --release --features neural-voice voice_speed -- --ignored --nocapture`
#[cfg(all(test, feature = "neural-voice"))]
mod speed {
    #[test]
    #[ignore = "needs the voice files and a quiet computer"]
    fn voice_speed() {
        let dir = std::path::PathBuf::from(std::env::var("ATHENA_VOICE_DIR").expect("ATHENA_VOICE_DIR"));
        let texts = ["Winter is a good time for quiet hobbies.", "You can tell him that math is a big part of life, and that one grade matters less than he thinks today.",
            "Bread rises because yeast eats the sugars in the dough and makes a gas, which gets trapped in little pockets and pushes the dough up until the heat of the oven sets it for good."];
        let cores = std::thread::available_parallelism().map_or(4, |n| n.get() as i32);
        println!("{cores} cores");
        for text in ["Yes.", "Winter's a great time for cozy hobbies.", "Bread rises because yeast eats the sugars,", "What is it from, and is it still wet?", "First:", "Hold on.", "So she left."] {
            let wav = super::synthesize_for_test(&dir, text).unwrap();
            let samples: Vec<i16> = wav[44..].chunks_exact(2).map(|b| i16::from_le_bytes([b[0], b[1]])).collect();
            let loud = |x: &i16| x.unsigned_abs() > 300;
            let (first, last) = (samples.iter().position(loud).unwrap(), samples.iter().rposition(loud).unwrap());
            println!("{text:?}: silent {:.2} s before, {:.2} s after, {:.2} s in all", first as f32 / 24000.0, (samples.len() - last) as f32 / 24000.0, samples.len() as f32 / 24000.0);
        }
        for threads in [1, 2, 3, 4, 6, 8, 10, 12, 16].into_iter().filter(|n| *n <= cores && std::env::var("ATHENA_SILENCE").is_err()) {
            let times = super::engine::timed(&dir, threads, &texts).unwrap();
            println!("{threads:>2} threads: {}", times.iter().zip(texts).map(|((made, heard), text)| format!("{} letters {made:.2} s for {heard:.1} s", text.len())).collect::<Vec<_>>().join(", "));
        }
    }
}
