//! HANDS-FREE-1: hearing her name, on this device.
//!
//! A 5 MB keyword spotter (sherpa-onnx, streaming Zipformer) listens for
//! "Athena" and nothing else: it cannot write down words. The renderer sends
//! sound only while the owner has switched this on and the room is not quiet.
//! Sound is held in memory for one call, and never written, logged or sent.
//!
//! `sure` is a clear "Athena". `maybe` is something close, such as "Afina" in
//! a noisy room, and wakes her only if Whisper then finds the name in it.
//! The model is part of the program, so every build that can talk can wake.
use serde::Serialize;
use tauri::{ipc::Request, AppHandle};

#[derive(Serialize, Clone, Copy, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum Heard { Sure, Maybe }

/// One call carries a fraction of a second; more than this is not live sound.
const MAX_SAMPLES: usize = crate::speech_in::SAMPLE_RATE * 5;

#[cfg(feature = "neural-voice")]
mod engine {
    use super::*;
    use sherpa_onnx::{KeywordSpotter, KeywordSpotterConfig, OnlineStream};
    use std::{fs, path::Path, sync::Mutex};

    const MODEL: [(&str, &[u8]); 4] = [
        ("encoder.int8.onnx", include_bytes!("../voice/wake/encoder.int8.onnx")),
        ("decoder.onnx", include_bytes!("../voice/wake/decoder.onnx")),
        ("joiner.int8.onnx", include_bytes!("../voice/wake/joiner.int8.onnx")),
        ("tokens.txt", include_bytes!("../voice/wake/tokens.txt")),
    ];

    const CLOSE_CALLS: &str = include_str!("../voice/wake/close-calls.txt");

    /// Two passes over the same sound. In one pass a near miss can crowd out
    /// the real name, and the model is small enough to run twice.
    pub struct Listener { spotter: KeywordSpotter, name: OnlineStream, close: OnlineStream }
    pub static LISTENER: Mutex<Option<Listener>> = Mutex::new(None);

    impl Listener {
        /// The engine reads models from disk only, so they are laid out in the
        /// app's own folder. Anything there that differs is replaced.
        pub fn load(dir: &Path) -> Result<Self, String> {
            fs::create_dir_all(dir).map_err(|_| "The wake word folder could not be created.")?;
            for (name, bytes) in MODEL {
                let path = dir.join(name);
                if fs::read(&path).map_or(true, |found| found != bytes) {
                    fs::write(&path, bytes).map_err(|_| "The wake word files could not be prepared.")?;
                }
            }
            let path = |name: &str| Some(dir.join(name).to_string_lossy().into_owned());
            let mut config = KeywordSpotterConfig::default();
            config.model_config.transducer.encoder = path("encoder.int8.onnx");
            config.model_config.transducer.decoder = path("decoder.onnx");
            config.model_config.transducer.joiner = path("joiner.int8.onnx");
            config.model_config.tokens = path("tokens.txt");
            config.model_config.num_threads = 1;
            config.keywords_buf = Some(include_str!("../voice/wake/keywords.txt").into());
            let spotter = KeywordSpotter::create(&config).ok_or("The wake word model could not be loaded.")?;
            let (name, close) = Self::streams(&spotter);
            Ok(Self { spotter, name, close })
        }

        fn streams(spotter: &KeywordSpotter) -> (OnlineStream, OnlineStream) {
            let close = CLOSE_CALLS.lines().collect::<Vec<_>>().join("/");
            (spotter.create_stream(), spotter.create_stream_with_keywords(&close))
        }

        pub fn restart(&mut self) { (self.name, self.close) = Self::streams(&self.spotter); }

        pub fn hear(&mut self, samples: &[f32]) -> Option<Heard> {
            let close = self.pass(&self.close, samples);
            if self.pass(&self.name, samples) { Some(Heard::Sure) } else { close.then_some(Heard::Maybe) }
        }

        fn pass(&self, stream: &OnlineStream, samples: &[f32]) -> bool {
            stream.accept_waveform(crate::speech_in::SAMPLE_RATE as i32, samples);
            let mut heard = false;
            while self.spotter.is_ready(stream) {
                self.spotter.decode(stream);
                if self.spotter.get_result(stream).is_some_and(|found| !found.keyword.is_empty()) {
                    heard = true;
                    self.spotter.reset(stream);
                }
            }
            heard
        }
    }
}

/// Get ready to listen. Also forgets any sound heard before.
#[tauri::command]
pub async fn athena_wake_start(app: AppHandle) -> Result<(), String> {
    #[cfg(feature = "neural-voice")]
    {
        use tauri::Manager;
        let dir = app.path().app_local_data_dir().map_err(|_| "The app's own folder is unavailable.")?.join("wake-word");
        tauri::async_runtime::spawn_blocking(move || {
            let mut guard = engine::LISTENER.lock().map_err(|_| "Listening for her name stopped working. Restart Athena.")?;
            match guard.as_mut() {
                Some(listener) => listener.restart(),
                None => *guard = Some(engine::Listener::load(&dir)?),
            }
            Ok(())
        }).await.map_err(|_| "Listening for her name was interrupted.".to_string())?
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = app;
        Err("This build cannot listen for her name.".into())
    }
}

/// The next stretch of live sound in, and whether her name was in it.
#[tauri::command]
pub async fn athena_wake_hear(request: Request<'_>) -> Result<Option<Heard>, String> {
    let samples = crate::speech_in::pcm_samples(&crate::speech_in::body_bytes(request.body())?, 1, MAX_SAMPLES)?;
    #[cfg(feature = "neural-voice")]
    {
        tauri::async_runtime::spawn_blocking(move || {
            let mut guard = engine::LISTENER.lock().map_err(|_| "Listening for her name stopped working. Restart Athena.")?;
            Ok(guard.as_mut().ok_or("Listening for her name has not started.")?.hear(&samples))
        }).await.map_err(|_| "Listening for her name was interrupted.".to_string())?
    }
    #[cfg(not(feature = "neural-voice"))]
    {
        let _ = samples;
        Err("This build cannot listen for her name.".into())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_answer_is_one_plain_word() {
        assert_eq!(serde_json::to_string(&[Heard::Sure, Heard::Maybe]).unwrap(), r#"["sure","maybe"]"#);
    }

    /// The shipped model, heard through the real engine. The spoken half runs
    /// where Athena's voice files are present (ATHENA_VOICE_DIR).
    #[cfg(feature = "neural-voice")]
    #[test]
    fn hears_her_name_and_not_other_words() {
        let dir = tempfile_dir();
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("tokens.txt"), "damaged").unwrap();
        let mut listener = engine::Listener::load(&dir).unwrap();
        assert_eq!(listener.hear(&vec![0.0; 32_000]), None, "silence");
        if let Some(voice) = std::env::var_os("ATHENA_VOICE_DIR") {
            let mut say = |text: &str| {
                let wav = crate::speech_out::synthesize_for_test(std::path::Path::new(&voice), text).unwrap();
                let mut sound = crate::speech_in::to_16k_for_test(&wav);
                sound.extend(vec![0.0; 9_600]);
                listener.restart();
                let heard: Vec<_> = sound.chunks(2_048).filter_map(|part| listener.hear(part)).collect();
                if heard.contains(&Heard::Sure) { Some(Heard::Sure) } else { heard.first().copied() }
            };
            assert_eq!(say("Athena, what is the weather in Chicago?"), Some(Heard::Sure));
            assert_eq!(say("The weather in Chicago is cold, with light snow this evening."), None);
        }
        std::fs::remove_dir_all(dir).unwrap();
    }
    #[cfg(feature = "neural-voice")]
    fn tempfile_dir() -> std::path::PathBuf {
        std::env::temp_dir().join(format!("athena-wake-test-{}", std::process::id()))
    }
}
