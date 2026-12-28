//! Read only from the installed, signed APK and the app's private data directory.
use jni::{objects::{GlobalRef, JObject, JString, JValue}, JNIEnv, JavaVM};
use std::{collections::HashSet, fs::{self, File}, io::{Read, Write}, path::PathBuf, sync::{Mutex, OnceLock}};
use sha2::{Digest, Sha256};
use zip::ZipArchive;

// PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST): the signed
// phone-variant asset selects one of the two models pinned in
// phone_variant.rs (standard 4B Hexagon / lite 0.8B CPU); it never
// supplies a hash or path, and a missing/unknown word fails closed.
use super::phone_variant::{brain_of, parse_choice, parse_variant, PhoneVariant};
const CHUNK: u64 = 256 * 1024 * 1024;
struct Bundle { apk: PathBuf, runtime: PathBuf, libs: PathBuf, private: PathBuf }
static PATHS: OnceLock<Bundle> = OnceLock::new();
static VARIANT: OnceLock<Result<PhoneVariant, String>> = OnceLock::new();
static EXTRACT: Mutex<()> = Mutex::new(());
static SCREEN: Mutex<Option<(JavaVM, GlobalRef)>> = Mutex::new(None);

#[no_mangle]
pub extern "system" fn Java_com_kshot_athenaaegissystems_MainActivity_registerBundle(
    mut env: JNIEnv, activity: JObject, apk: JString, libs: JString, private: JString,
) {
    let mut path = |s: &JString| env.get_string(s).ok().map(|v| PathBuf::from(String::from(v)));
    if let (Some(apk), Some(dir), Some(private)) = (path(&apk), path(&libs), path(&private)) {
        let runtime = dir.join("libathena_runner.so");
        let _ = PATHS.set(Bundle { apk, private, libs: dir, runtime });
    }
    if let (Ok(vm), Ok(window), Ok(mut screen)) = (env.get_java_vm(), env.new_global_ref(&activity), SCREEN.lock()) {
        *screen = Some((vm, window));
    }
    // Stash the Hexagon bridge while on an app thread (see
    // android_hexagon::register — classloader), standard only: the
    // Lite APK carries no LlamaService class to find.
    if variant() == Ok(PhoneVariant::Standard) {
        super::android_hexagon::register(&mut env, &activity);
    }
}

/// PHONE-SMALL-1: hold the screen on while a download runs, because Android
/// stops an app's work soon after it goes dark. Best effort: a download that
/// is cut off carries on from the same place.
pub fn keep_awake(on: bool) {
    let Ok(screen) = SCREEN.lock() else { return };
    let Some((vm, activity)) = screen.as_ref() else { return };
    let Ok(mut env) = vm.attach_current_thread() else { return };
    if env.call_method(activity, "keepAwake", "(Z)V", &[JValue::Bool(on.into())]).is_err() {
        let _ = env.exception_clear();
    }
}

/// PLAY-ALARM-1: whether reminders may ring on the exact minute. None when the
/// phone does not say.
pub fn exact_alarms() -> Option<bool> {
    let screen = SCREEN.lock().ok()?;
    let (vm, activity) = screen.as_ref()?;
    let mut env = vm.attach_current_thread().ok()?;
    let told = env.call_method(activity, "exactAlarms", "()Z", &[]).and_then(|answer| answer.z());
    if told.is_err() { let _ = env.exception_clear(); }
    told.ok()
}

/// Opens Android's own page for it. The owner decides there.
pub fn ask_exact_alarms() {
    let Ok(screen) = SCREEN.lock() else { return };
    let Some((vm, activity)) = screen.as_ref() else { return };
    let Ok(mut env) = vm.attach_current_thread() else { return };
    if env.call_method(activity, "askExactAlarms", "()V", &[]).is_err() { let _ = env.exception_clear(); }
}

/// PHONE-SMALL-1: a full package carries this file of a pack; the small one
/// carries none, and the app downloads them instead.
pub fn carries(kind: &str, name: &str) -> bool {
    static INSIDE: OnceLock<HashSet<String>> = OnceLock::new();
    let Some(b) = PATHS.get() else { return false };
    let inside = INSIDE.get_or_init(|| File::open(&b.apk).ok().and_then(|f| ZipArchive::new(f).ok())
        .map(|z| z.file_names().filter(|n| n.starts_with("assets/athena-")).map(String::from).collect())
        .unwrap_or_default());
    inside.contains(&match kind {
        "model" => "assets/athena-qwen/model-00".to_string(),
        "voice" | "hearing" | "meaning" => format!("assets/athena-{kind}/{name}"),
        _ => return false,
    })
}

/// This package was built with this brain inside. The small one has none.
pub fn packed_with(brain: PhoneVariant) -> bool { variant() == Ok(brain) && carries("model", "") }

fn model_path(private: &std::path::Path, brain: PhoneVariant) -> PathBuf {
    let sha256 = brain.pin().model_sha256;
    super::packs::model_with_hash(private, sha256)
        .unwrap_or_else(|| private.join(format!("qwen-{sha256}.gguf")))
}

/// This brain is inside the package, or was downloaded or unpacked before.
pub fn has_brain(brain: PhoneVariant) -> bool {
    packed_with(brain) || PATHS.get().is_some_and(|b| model_path(&b.private, brain).exists())
}

pub fn has_model() -> bool { brain().is_ok_and(has_brain) }

const CHOICE: &str = "phone-brain";

/// MODEL-CHOICE-1: the brain she thinks with on this phone. The signed
/// variant says what the app can run, the owner's choice picks one of those.
pub fn brain() -> Result<PhoneVariant, String> {
    let app = variant()?;
    let chosen = fs::read_to_string(private_dir()?.join(CHOICE)).ok().and_then(|id| parse_choice(&id));
    let memory = fs::read_to_string("/proc/meminfo").ok().as_deref().and_then(super::context_plan::mem_total_kib);
    Ok(brain_of(app, chosen, has_brain, packed_with(app), memory, super::profiles::child()))
}

/// Keep the owner's pick as the one to start, also after another one arrives.
pub fn choose(brain: PhoneVariant) -> Result<(), String> {
    fs::write(private_dir()?.join(CHOICE), brain.id()).map_err(|_| "This phone would not save that choice.".into())
}

/// The variant this APK was packed as, read once from the signed
/// asset. Fail closed: missing/unknown is an error, never a guess.
/// Not cached before the bundle is registered, so an early status
/// poll cannot poison the answer for the process.
pub fn variant() -> Result<PhoneVariant, String> {
    let b = PATHS.get().ok_or("Android bundle not initialized")?;
    VARIANT.get_or_init(|| {
        let mut archive = ZipArchive::new(File::open(&b.apk).map_err(|_| "Cannot open installed APK".to_string())?)
            .map_err(|_| "Unreadable installed APK".to_string())?;
        let mut text = String::new();
        archive.by_name("assets/athena-qwen/phone-variant")
            .map_err(|_| parse_variant("").unwrap_err())?
            .take(64).read_to_string(&mut text)
            .map_err(|_| parse_variant("").unwrap_err())?;
        parse_variant(&text)
    }).clone()
}

/// Verify every Hexagon library Android installed against the digest
/// list signed into the APK (assets/athena-qwen/hexagon.sha256,
/// written by release/build_android.py, whose tarball libraries are
/// additionally pinned by SHA-256 in the packer). The set must be
/// exactly hexagon_plan::HEXAGON_LIBS — a missing, extra, or changed
/// library means no Hexagon start, never a weaker check.
pub fn verify_hexagon_libs() -> Result<(), String> {
    let b = PATHS.get().ok_or("Android bundle not initialized")?;
    let mut archive = ZipArchive::new(File::open(&b.apk).map_err(|_| "Cannot open installed APK")?)
        .map_err(|_| "Unreadable installed APK")?;
    let mut list = String::new();
    archive.by_name("assets/athena-qwen/hexagon.sha256")
        .map_err(|_| "Missing signed Hexagon digest list")?
        .take(8192).read_to_string(&mut list).map_err(|_| "Invalid Hexagon digest list")?;
    let mut seen: Vec<&str> = Vec::new();
    for line in list.lines() {
        let (hash, name) = line.split_once("  ").ok_or("Invalid Hexagon digest list")?;
        if hash.len() != 64 || !hash.bytes().all(|c| c.is_ascii_hexdigit())
            || !super::hexagon_plan::HEXAGON_LIBS.contains(&name) || seen.contains(&name) {
            return Err("Invalid Hexagon digest list".into());
        }
        super::verify_file(&b.libs.join(name), &hash.to_lowercase())?;
        seen.push(name);
    }
    if seen.len() != super::hexagon_plan::HEXAGON_LIBS.len() {
        return Err("Incomplete Hexagon digest list".into());
    }
    Ok(())
}

pub fn files() -> Result<(PathBuf, PathBuf), String> {
    let b = PATHS.get().ok_or("Android has not opened its installed bundle")?;
    Ok((model_path(&b.private, brain()?), b.runtime.clone()))
}

/// The app-private (no-backup) directory the bundle was registered
/// with — the store prepare() reconstructs the model in. The neural
/// voice files live here too (speech_out::voice_dir on Android).
pub fn private_dir() -> Result<PathBuf, String> {
    let b = PATHS.get().ok_or("Android bundle not initialized")?;
    Ok(b.private.clone())
}

pub fn voice_dir() -> Result<PathBuf, String> {
    Ok(private_dir()?.join("voice/kokoro"))
}

/// The five Kokoro voice files bundled in the APK under
/// assets/athena-voice/ (sherpa-onnx kokoro-multi-lang-v1_0), each
/// pinned by size and SHA-256. release/build_android.py enforces the
/// same pins when packing; a file that does not match is never
/// installed. (name, bytes, sha256)
pub const VOICE_FILES: [(&str, u64, &str); 5] = [
    ("model.onnx", 325_560_556, "b40f62b166ac8164b0627ef48a0b358eda0985e272fb03ef5252e7206305da11"),
    ("voices.bin", 28_200_960, "1c5a5b983d3d50d8586d437a51f3faa2da7919ce76a013c081e65671a3447c29"),
    ("tokens.txt", 687, "6ebb6bb288f20f3ae8d004d3c2ca27697da27c037d75e81a60e2a6a663f95425"),
    ("lexicon-gb-en.txt", 6_366_635, "c4cbb37316f62210dff52718a7afcaae24f50c032cc75ab47ae67b831d1049e7"),
    ("lexicon-us-en.txt", 5_956_885, "7daaab53a181be9885b853a8582bf1838186317e5dadacbcef9c426d6fa0da14"),
];

/// Extract the bundled voice files into voice/kokoro in private
/// storage. Voice failure must never block the model, so callers treat
/// an Err here as "voice unavailable", not fatal.
pub fn prepare_voice() -> Result<PathBuf, String> {
    extract_pinned(voice_dir()?, "assets/athena-voice/", &VOICE_FILES)
}

/// ATHENA-HEARS-1: the speech recognition files, pinned in
/// voice/hearing.json. An APK packed without them reports that plainly.
pub fn prepare_hearing() -> Result<PathBuf, String> {
    let files: Vec<_> = super::speech_in::files().iter()
        .map(|f| (f.name.as_str(), f.bytes, f.sha256.as_str())).collect();
    extract_pinned(private_dir()?.join("voice/hearing"), "assets/athena-hearing/", &files)
}

/// ATHENA-MEANING-1: the recall by meaning files, pinned in
/// meaning/model.json. An APK packed without them reports that plainly.
pub fn prepare_meaning() -> Result<PathBuf, String> {
    let files: Vec<_> = super::meaning::files().iter()
        .map(|f| (f.name.as_str(), f.bytes, f.sha256.as_str())).collect();
    extract_pinned(private_dir()?.join("meaning"), "assets/athena-meaning/", &files)
}

/// Copy pinned APK assets into private storage, verifying every file
/// against its size and SHA-256. Idempotent: when all are already present
/// at their pinned sizes this is a metadata check only.
fn extract_pinned(dir: PathBuf, prefix: &str, files: &[(&str, u64, &str)]) -> Result<PathBuf, String> {
    let installed = |dir: &std::path::Path| files.iter().all(|(name, size, _)| {
        fs::metadata(dir.join(name)).map(|m| m.len() == *size).unwrap_or(false)
    });
    if installed(&dir) { return Ok(dir); }
    let _guard = EXTRACT.lock().map_err(|_| "Android voice preparation interrupted")?;
    // Re-check under the lock: another caller may have finished first.
    if installed(&dir) { return Ok(dir); }
    let b = PATHS.get().ok_or("Android bundle not initialized")?;
    fs::create_dir_all(&dir).map_err(|_| "Cannot create the voice directory")?;
    let mut archive = ZipArchive::new(File::open(&b.apk).map_err(|_| "Cannot open installed APK")?)
        .map_err(|_| "Unreadable installed APK")?;
    for &(name, size, hash) in files {
        let mut part = archive.by_name(&format!("{prefix}{name}"))
            .map_err(|_| "This part of Athena is not on this phone yet. Get it under Downloads.".to_string())?;
        if part.size() != size { return Err(format!("Invalid bundled voice file size: {name}")); }
        let mut temp = tempfile::NamedTempFile::new_in(&dir)
            .map_err(|_| "Cannot stage voice file in private storage")?;
        let mut digest = Sha256::new();
        let mut buf = vec![0u8; 1024 * 1024];
        let mut total: u64 = 0;
        loop {
            let n = part.read(&mut buf).map_err(|_| "Could not read voice file from APK")?;
            if n == 0 { break; }
            temp.write_all(&buf[..n]).map_err(|_| "Insufficient private storage for the voice")?;
            digest.update(&buf[..n]); total += n as u64;
        }
        if total != size || format!("{:x}", digest.finalize()) != hash {
            return Err(format!("Bundled voice file failed its integrity check: {name}"));
        }
        temp.as_file().sync_all().map_err(|_| "Could not finish saving the voice file")?;
        temp.persist(dir.join(name)).map_err(|_| "Could not install the verified voice file")?;
    }
    Ok(dir)
}

pub fn expected(kind: &str) -> Result<String, String> {
    match kind {
        "model_sha256" => Ok(brain()?.pin().model_sha256.into()),
        "runtime_sha256" | "runtime_fast_sha256" => {
            let b = PATHS.get().ok_or("Android bundle not initialized")?;
            let mut archive = ZipArchive::new(File::open(&b.apk).map_err(|_| "Cannot open installed APK")?)
                .map_err(|_| "Unreadable installed APK")?;
            let mut digest = String::new();
            let asset = if kind == "runtime_fast_sha256" {
                "assets/athena-qwen/runtime-fast.sha256"
            } else { "assets/athena-qwen/runtime.sha256" };
            archive.by_name(asset).map_err(|_| "Missing signed runtime digest")?
                .take(65).read_to_string(&mut digest).map_err(|_| "Invalid runtime digest")?;
            if digest.len()!=64 || !digest.bytes().all(|c| c.is_ascii_hexdigit()) { return Err("Invalid Android runtime digest".into()); }
            Ok(digest.to_lowercase())
        }
        _ => Err("Unknown Android artifact".into())
    }
}

pub fn prepare() -> Result<(PathBuf, PathBuf), String> {
    let _guard = EXTRACT.lock().map_err(|_| "Android model preparation interrupted")?;
    let brain = brain()?;
    let pin = brain.pin();
    let (model, generic) = files()?;
    super::verify_file(&generic, &expected("runtime_sha256")?)?;
    // PHONE-SPEED-1: the fast ARM runner (dotprod/fp16/i8mm) when it
    // is bundled, hash-verified, AND every core reports the features
    // it was compiled for; the generic runner otherwise. Selection
    // can never strand the phone: any doubt keeps the generic one.
    let runtime = {
        let fast = generic.with_file_name("libathena_runner_fast.so");
        let capable = fs::read_to_string("/proc/cpuinfo")
            .map(|c| super::fast_cpu(&c)).unwrap_or(false);
        if capable && expected("runtime_fast_sha256")
            .and_then(|hash| super::verify_file(&fast, &hash)).is_ok() {
            fast
        } else { generic }
    };
    if model.exists() && super::verify_file(&model, pin.model_sha256).is_ok() {
        drop_other_models(&PATHS.get().ok_or("Android bundle not initialized")?.private, &model);
        return Ok((model,runtime));
    }
    if !packed_with(brain) {
        return Err("Athena's brain on this phone is damaged. Delete it under Models and get it again.".into());
    }
    let b = PATHS.get().ok_or("Android bundle not initialized")?;
    let mut archive = ZipArchive::new(File::open(&b.apk).map_err(|_| "Cannot open installed APK")?)
        .map_err(|_| "Unreadable installed APK")?;
    let mut temp = tempfile::NamedTempFile::new_in(&b.private).map_err(|_| "Cannot stage model in private storage")?;
    let mut digest = Sha256::new();
    let mut buf = vec![0u8; 1024*1024];
    for i in 0..pin.model_bytes.div_ceil(CHUNK) {
        let mut part = archive.by_name(&format!("assets/athena-qwen/model-{i:02}")).map_err(|_| "Missing bundled Qwen model part")?;
        let size = CHUNK.min(pin.model_bytes-i*CHUNK);
        if part.size()!=size { return Err("Invalid bundled model part size".into()); }
        let mut remaining = size;
        while remaining > 0 {
            let limit = remaining.min(buf.len() as u64) as usize;
            let n = part.read(&mut buf[..limit]).map_err(|_| "Could not read model from APK")?;
            if n==0 { return Err("Incomplete Android model".into()); }
            temp.write_all(&buf[..n]).map_err(|_| "Insufficient private storage for Qwen")?;
            digest.update(&buf[..n]); remaining-=n as u64;
        }
    }
    if format!("{:x}",digest.finalize())!=pin.model_sha256 { return Err("Android model integrity check failed".into()); }
    temp.as_file().sync_all().map_err(|_| "Could not finish saving the model")?;
    temp.persist(&model).map_err(|_| "Could not install the verified model")?;
    drop_other_models(&b.private, &model);
    Ok((model,runtime))
}

/// A model swap (e.g. the 2026-12-08 fast-tier change) or a move to
/// downloads leaves the previous model's reconstructed file behind under
/// its hash name. Remove any other qwen-*.gguf in this private directory
/// so an update hands the storage back instead of stranding gigabytes.
fn drop_other_models(private: &std::path::Path, keep: &std::path::Path) {
    if let Ok(entries) = fs::read_dir(private) {
        for entry in entries.filter_map(|e| e.ok()) {
            let path = entry.path();
            let stale = path.file_name().and_then(|n| n.to_str())
                .map(|n| n.starts_with("qwen-") && n.ends_with(".gguf")) == Some(true);
            if stale && path != keep { let _ = fs::remove_file(path); }
        }
    }
}
