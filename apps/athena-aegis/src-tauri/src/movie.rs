//! MOVIE-1: videos and sounds cut, joined and mixed by the real FFmpeg on this PC.
//!
//! FFmpeg is a program of its own (LGPL build, from Downloads). Athena starts it
//! like any other program and shares no code with it.
//!
//! The renderer never supplies a path, a filter or an argument. Files come from
//! the system's own file window, from what she made, or as a sound the page made;
//! each gets an id here. The page then sends a list of ids and numbers. This
//! module checks it and writes the one command line it knows. The owner's own
//! files are only read. The finished file stays in Athena's data folder until
//! the next one is made or the page is cleared.
use crate::packs;
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    process::Stdio,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{ipc::{Channel, InvokeBody, Request, Response}, AppHandle, State};
use tokio::io::AsyncReadExt;
use tokio_util::sync::CancellationToken;

pub const PACK: &str = "video-editor";
const MAX_CLIPS: usize = 30;
const LONGEST: f64 = 3.0 * 3600.0;
const MAX_SOUND: usize = 200 * 1024 * 1024;
/// Over this the page does not play it, but it can be saved.
const MAX_SHOWN: u64 = 600 * 1024 * 1024;
const RATE: u32 = 30;
/// Real files only: a list or a script with a video's name could make FFmpeg open other files.
const FORMATS: &str = "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,asf,mpeg,mpegts,flv,mp3,wav,flac,ogg,aac,aiff";
const VIDEOS: [&str; 14] = ["mp4", "mov", "m4v", "mkv", "webm", "avi", "wmv", "mpg", "mpeg", "3gp", "mts", "m2ts", "ts", "flv"];
const SOUNDS: [&str; 10] = ["mp3", "m4a", "wav", "flac", "ogg", "opus", "aac", "wma", "aif", "aiff"];

#[derive(Clone, Debug, Default, PartialEq)]
struct Facts { seconds: f64, width: u32, height: u32, sound: bool, bright: &'static str }
#[derive(Clone)]
struct Source { path: PathBuf, facts: Facts }

#[derive(Default)]
pub struct Cutter { files: Mutex<HashMap<String, Source>>, turn: Mutex<Option<CancellationToken>> }
struct Turn<'a>(&'a Cutter);
impl Drop for Turn<'_> { fn drop(&mut self) { if let Ok(mut slot) = self.0.turn.lock() { *slot = None; } } }

/// What the page knows about a file: never where it is.
#[derive(Serialize)]
pub struct Clip { id: String, name: String, seconds: f64, width: u32, height: u32, sound: bool }
#[derive(Serialize)]
pub struct Picked { clips: Vec<Clip>, refused: Vec<String> }

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Cut {
    id: String, from: f64, to: f64, sound: bool,
    /// Turned to the right, in quarters: 0, 90, 180 or 270.
    #[serde(default)]
    turn: u16,
    /// 2 is twice as fast, 0.5 half as fast.
    #[serde(default = "as_filmed")]
    speed: f64,
    /// How loud its own sound is: 1 as it was filmed, 2 twice as loud.
    #[serde(default = "as_filmed")]
    loud: f64,
}
fn as_filmed() -> f64 { 1.0 }
impl Cut {
    /// How long it is in the finished video.
    fn long(&self) -> f64 { (self.to - self.from) / self.speed }
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Under { id: String, volume: f64, at: f64 }
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct MovieRequest {
    clips: Vec<Cut>,
    /// "wide", "square" or "tall".
    shape: String,
    large: bool,
    /// Each clip comes out of the dark and goes back into it.
    soft: bool,
    music: Option<Under>,
    voice: Option<Under>,
    /// Only the sound, as MP3.
    sound_only: bool,
    /// The finished video stays under this many megabytes.
    #[serde(default)]
    limit: Option<u32>,
}
#[derive(Clone, Serialize)]
pub struct Making { done: f64 }
#[derive(Serialize)]
pub struct Movie { id: String, kind: &'static str, seconds: f64, bytes: u64, took: u64, shown: bool }

// ── The program ───────────────────────────────────────────────
struct Tools { ffmpeg: PathBuf, ffprobe: PathBuf }
const UNPACKED: &str = "unpacked.txt";

/// Unpacked from its checked archive the first time: the two programs and their license, nothing else.
fn tools_in(folder: &Path) -> Result<Tools, String> {
    let pack = packs::packs().iter().find(|p| p.id == PACK).ok_or("The video editor is not part of this build.")?;
    let archive = pack.files.first().ok_or("The video editor is not part of this build.")?;
    let (home, done) = (folder.join("program"), folder.join(UNPACKED));
    let tools = Tools { ffmpeg: home.join("ffmpeg.exe"), ffprobe: home.join("ffprobe.exe") };
    if tools.ffmpeg.is_file() && tools.ffprobe.is_file() && std::fs::read_to_string(&done).is_ok_and(|sha| sha == archive.sha256) { return Ok(tools); }
    let path = folder.join(&archive.name);
    crate::verify_file(&path, &archive.sha256).map_err(|_| "The video editor's download is damaged. Remove it under Downloads and get it again.")?;
    let full = |_| "The video editor could not be unpacked. Check that this drive has free space.".to_string();
    let _ = std::fs::remove_file(&done);
    std::fs::create_dir_all(&home).map_err(full)?;
    let odd = "The video editor's download could not be read.";
    let mut zip = zip::ZipArchive::new(std::fs::File::open(&path).map_err(full)?).map_err(|_| odd)?;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|_| odd)?;
        let Some(name) = entry.enclosed_name().and_then(|p| p.file_name().map(|n| n.to_string_lossy().into_owned())) else { continue };
        if !entry.is_file() || !["ffmpeg.exe", "ffprobe.exe", "LICENSE.txt"].contains(&name.as_str()) { continue; }
        std::io::copy(&mut entry, &mut std::fs::File::create(home.join(name)).map_err(full)?).map_err(full)?;
    }
    if !tools.ffmpeg.is_file() || !tools.ffprobe.is_file() { return Err(odd.into()); }
    std::fs::write(&done, &archive.sha256).map_err(full)?;
    Ok(tools)
}
/// Removing the download removes what was unpacked from it.
pub(crate) fn forget(folder: &Path) -> Result<(), String> {
    let _ = std::fs::remove_file(folder.join(UNPACKED));
    let home = folder.join("program");
    if home.exists() { std::fs::remove_dir_all(home).map_err(|_| "The video editor is in use. Wait until the video is finished.")?; }
    Ok(())
}
async fn tools(app: &AppHandle) -> Result<Tools, String> {
    let folder = packs::folder(app, PACK).ok_or("Get the video editor under Downloads first.")?;
    tauri::async_runtime::spawn_blocking(move || tools_in(&folder)).await.map_err(|_| "Unpacking the video editor was interrupted.")?
}
fn quiet(program: &Path) -> tokio::process::Command {
    let mut command = tokio::process::Command::new(program);
    command.stdin(Stdio::null()).stdout(Stdio::piped()).stderr(if cfg!(test) { Stdio::inherit() } else { Stdio::null() }).kill_on_drop(true);
    #[cfg(windows)]
    command.creation_flags(0x0800_0000 | 0x0000_4000); // No window; below normal, so the PC stays usable.
    command
}
/// Before every file that is read.
const READING: [&str; 4] = ["-protocol_whitelist", "file", "-format_whitelist", FORMATS];

/// Runs one short job and takes what it says.
async fn told(program: &Path, args: &[String]) -> Result<Vec<u8>, String> {
    let run = quiet(program).args(args).output();
    let out = tokio::time::timeout(Duration::from_secs(40), run).await.map_err(|_| "That file took too long to open.")?.map_err(|_| "The video editor could not start.")?;
    if out.status.success() { Ok(out.stdout) } else { Err("That file could not be read.".into()) }
}
fn facts_of(json: &[u8]) -> Option<Facts> {
    let seen: serde_json::Value = serde_json::from_slice(json).ok()?;
    let mut facts = Facts { seconds: seen["format"]["duration"].as_str()?.parse().ok().filter(|s: &f64| s.is_finite() && *s > 0.0)?, ..Default::default() };
    for stream in seen["streams"].as_array()? {
        match stream["codec_type"].as_str() {
            Some("audio") => facts.sound = true,
            // The picture on a song's cover is not a video.
            Some("video") if facts.width == 0 && stream["disposition"]["attached_pic"].as_i64() != Some(1) => {
                (facts.width, facts.height) = (stream["width"].as_u64()? as u32, stream["height"].as_u64()? as u32);
                let turned = stream["side_data_list"].as_array().and_then(|l| l.iter().find_map(|s| s["rotation"].as_f64())).unwrap_or(0.0);
                if (turned.abs() as i64 / 90) % 2 == 1 { std::mem::swap(&mut facts.width, &mut facts.height); }
                facts.bright = match stream["color_transfer"].as_str() { Some("smpte2084") => "smpte2084", Some("arib-std-b67") => "arib-std-b67", _ => "" };
            }
            _ => {}
        }
    }
    (facts.width > 0 || facts.sound).then_some(facts)
}
async fn look(tools: &Tools, path: &Path) -> Result<Facts, String> {
    let mut args: Vec<String> = ["-v", "error"].iter().chain(&READING).map(|s| s.to_string()).collect();
    args.extend(["-show_entries", "format=duration:stream=codec_type,width,height,color_transfer:stream_disposition=attached_pic:stream_side_data=rotation", "-of", "json", "-i"].map(String::from));
    args.push(plain(path)?);
    facts_of(&told(&tools.ffprobe, &args).await?).ok_or_else(|| "That file has no video or sound in it.".into())
}
fn plain(path: &Path) -> Result<String, String> { path.to_str().map(String::from).ok_or_else(|| "That file's name cannot be used. Rename it and try again.".into()) }

fn title_of(path: &Path) -> String { path.file_name().map(|n| n.to_string_lossy().chars().take(120).collect()).unwrap_or_default() }
fn keep(cutter: &Cutter, path: PathBuf, facts: Facts, name: String) -> Result<Clip, String> {
    let id = uuid::Uuid::new_v4().to_string();
    let clip = Clip { id: id.clone(), name, seconds: facts.seconds, width: facts.width, height: facts.height, sound: facts.sound };
    let mut files = cutter.files.lock().map_err(|_| "Restart Athena to edit again.")?;
    if files.len() >= 400 { return Err("That is a lot of files. Press Start over first.".into()); }
    files.insert(id, Source { path, facts });
    Ok(clip)
}
fn made_folder(app: &AppHandle) -> Result<PathBuf, String> { Ok(packs::root(app)?.join("made-movies")) }
fn made_file(folder: &Path, id: &str, kind: &str) -> Result<PathBuf, String> {
    let id = uuid::Uuid::parse_str(id).map_err(|_| "Athena has no video with that name.".to_string())?;
    if !["mp4", "mp3", "wav"].contains(&kind) { return Err("Athena keeps no such file.".into()); }
    Ok(folder.join(format!("{id}.{kind}")))
}

#[tauri::command]
pub fn movie_ready(app: AppHandle) -> bool { packs::folder(&app, PACK).is_some() }

#[cfg(any(target_os = "android", target_os = "ios"))]
const PC_ONLY: &str = "Editing videos works on a PC.";
/// The system's own file window. `kind` is "video" or "sound".
#[tauri::command]
pub async fn movie_pick(app: AppHandle, cutter: State<'_, Cutter>, kind: String) -> Result<Picked, String> {
    // The phone has no such file window; the page is for the PC.
    #[cfg(any(target_os = "android", target_os = "ios"))]
    { let _ = (app, cutter, kind); Err(PC_ONLY.into()) }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let video = match kind.as_str() { "video" => true, "sound" => false, _ => return Err("Athena keeps no such file.".into()) };
        let tools = tools(&app).await?;
        let asking = app.clone();
        let chosen = tauri::async_runtime::spawn_blocking(move || {
            if video { crate::file_window::ask(&asking, "Choose videos").add_filter("Videos", &VIDEOS).blocking_pick_files().unwrap_or_default() }
            // A song can also come out of a video.
            else { crate::file_window::ask(&asking, "Choose the music").add_filter("Music and videos", &[&SOUNDS[..], &VIDEOS[..]].concat()).blocking_pick_file().into_iter().collect() }
        }).await.map_err(|_| "The file window was closed.")?;
        let mut picked = Picked { clips: Vec::new(), refused: Vec::new() };
        for file in chosen.into_iter().take(MAX_CLIPS) {
            let Ok(path) = file.into_path() else { continue };
            let name = title_of(&path);
            match look(&tools, &path).await {
                Ok(facts) if if video { facts.width > 0 } else { facts.sound } => picked.clips.push(keep(&cutter, path, facts, name)?),
                _ => picked.refused.push(name),
            }
        }
        Ok(picked)
    }
}

/// One of her own films, from the Studio.
#[tauri::command]
pub async fn movie_made(app: AppHandle, cutter: State<'_, Cutter>, id: String, scene: bool, name: String) -> Result<Clip, String> {
    let known = uuid::Uuid::parse_str(&id).map_err(|_| "Athena has no video with that name.".to_string())?;
    let path = packs::root(&app)?.join(if scene { "made-scenes" } else { "made-pictures" }).join(format!("{known}.webm"));
    if !path.is_file() { return Err("That video is no longer here.".into()); }
    let facts = look(&tools(&app).await?, &path).await?;
    keep(&cutter, path, facts, name.chars().filter(|c| !c.is_control()).take(120).collect())
}

/// A sound the page made: her voice, or a piece she plays. The body is a WAV file.
#[tauri::command]
pub async fn movie_sound(app: AppHandle, cutter: State<'_, Cutter>, request: Request<'_>) -> Result<Clip, String> {
    let InvokeBody::Raw(bytes) = request.body() else { return Err("That sound could not be read.".into()) };
    if bytes.len() > MAX_SOUND || bytes.len() < 44 || &bytes[..4] != b"RIFF" { return Err("That sound could not be read.".into()); }
    let folder = made_folder(&app)?;
    let path = made_file(&folder, &uuid::Uuid::new_v4().to_string(), "wav")?;
    let full = |_| "Athena could not write to this drive. Check that it has free space.".to_string();
    std::fs::create_dir_all(&folder).map_err(full)?;
    std::fs::write(&path, bytes).map_err(full)?;
    let facts = look(&tools(&app).await?, &path).await?;
    keep(&cutter, path, facts, String::new())
}

/// The filters that turn a picture; each word ends with a comma.
fn turned(turn: u16) -> Result<&'static str, String> {
    Ok(match turn { 0 => "", 90 => "transpose=1,", 180 => "hflip,vflip,", 270 => "transpose=2,", _ => return Err("Aegis refused: a video turns by quarters only.".into()) })
}
/// Voices keep their pitch. One step of atempo is clean between half and double speed.
fn paced(speed: f64) -> String {
    let (mut left, mut steps) = (speed, String::new());
    while left > 2.0 { steps += "atempo=2,"; left /= 2.0; }
    while left < 0.5 { steps += "atempo=0.5,"; left *= 2.0; }
    if (left - 1.0).abs() > 1e-6 { steps += &format!("atempo={left:.5},"); }
    steps
}
fn frame_args(path: &str, at: f64, turn: &str) -> Vec<String> {
    let mut args: Vec<String> = ["-v", "error", "-nostdin"].iter().chain(&READING).map(|s| s.to_string()).collect();
    args.extend(["-ss", &format!("{at:.3}"), "-i", path, "-frames:v", "1", "-an", "-vf", &format!("{turn}scale=w='min(640,iw)':h=-2"), "-q:v", "4", "-f", "mjpeg", "pipe:1"].map(String::from));
    args
}
/// One picture of a clip, so the owner sees where it begins and ends.
#[tauri::command]
pub async fn movie_frame(app: AppHandle, cutter: State<'_, Cutter>, id: String, at: f64, turn: Option<u16>) -> Result<Response, String> {
    let turn = turned(turn.unwrap_or(0))?;
    let source = cutter.files.lock().map_err(|_| "Restart Athena to edit again.")?.get(&id).cloned().ok_or("That video is no longer here.")?;
    if !at.is_finite() || at < 0.0 { return Err("That moment is not in the video.".into()); }
    let at = at.min((source.facts.seconds - 0.12).max(0.0));
    told(&tools(&app).await?.ffmpeg, &frame_args(&plain(&source.path)?, at, turn)).await.map(Response::new)
}

// ── The one command line ──────────────────────────────────────
fn size(shape: &str, large: bool) -> Result<(u32, u32), String> {
    let (w, h) = match shape { "wide" => (1280, 720), "square" => (720, 720), "tall" => (720, 1280), _ => return Err("That shape is not one Athena makes.".into()) };
    Ok(if large { (w * 3 / 2, h * 3 / 2) } else { (w, h) })
}
fn length(request: &MovieRequest) -> f64 { request.clips.iter().map(Cut::long).sum() }

/// What one second may weigh, in bits, and how large its picture is on the short side.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Weight { picture: u64, sound: u64, short: u32 }
/// Under this a picture falls apart into blocks, even a small one.
const LEAST: Weight = Weight { picture: 200_000, sound: 64_000, short: 240 };
/// A light file gets a smaller picture: that looks better than a large one full of blocks.
const SIZES: [(u64, u32); 4] = [(4_500_000, 1080), (1_400_000, 720), (600_000, 480), (0, 360)];
const ROOM: f64 = 0.94;
fn normal(large: bool) -> Weight { Weight { picture: if large { 10_000_000 } else { 5_000_000 }, sound: 192_000, short: 1080 } }
/// Never more than the video would weigh without a limit. An error says how much of it fits.
fn weight(limit: Option<u32>, total: f64, large: bool) -> Result<Weight, String> {
    let usual = normal(large);
    let Some(limit) = limit else { return Ok(usual) };
    let bits = f64::from(limit) * 8e6 * ROOM;
    let all = (bits / total) as u64;
    if all < LEAST.picture + LEAST.sound {
        let fits = (bits / (LEAST.picture + LEAST.sound) as f64) as u64;
        return Err(format!("This video is too long for {limit} MB. About {}:{:02} fits. Make it shorter, or allow a larger file.", fits / 60, fits % 60));
    }
    let sound = if all >= usual.picture + usual.sound { usual.sound } else if all >= 1_000_000 { 128_000 } else if all >= 500_000 { 96_000 } else { LEAST.sound };
    let picture = (all - sound).min(usual.picture);
    Ok(Weight { picture, sound, short: SIZES.iter().find(|(least, _)| picture >= *least).map_or(360, |(_, short)| *short) })
}
/// The next try after one that came out too heavy. Much too heavy: rain, leaves or a crowd, which only a smaller picture makes light.
fn lighter(now: Weight, drawn: u32, most: u64, bytes: u64) -> Option<Weight> {
    let share = most as f64 / bytes as f64;
    if share < 0.8 && drawn > LEAST.short {
        let short = [720, 480, 360].into_iter().find(|s| *s < drawn && f64::from(s * s) <= f64::from(drawn * drawn) * share * 1.3).unwrap_or(LEAST.short);
        return Some(Weight { short, ..now });
    }
    let picture = (now.picture as f64 * share * 0.9) as u64;
    (picture >= LEAST.picture / 2).then_some(Weight { picture, ..now })
}
fn fitting((w, h): (u32, u32), short: u32) -> (u32, u32) {
    let now = w.min(h);
    if now <= short { return (w, h); }
    let even = |side: u32| (side * short / now).div_ceil(8) * 8;
    (even(w), even(h))
}

fn checked(request: &MovieRequest, files: &HashMap<String, Source>) -> Result<(), String> {
    let bad = || "Aegis refused: that is not a cut Athena can make.".to_string();
    if request.clips.is_empty() { return Err("Add a video first.".into()); }
    if request.clips.len() > MAX_CLIPS { return Err(format!("That is more than {MAX_CLIPS} clips.")); }
    size(&request.shape, request.large)?;
    for clip in &request.clips {
        let source = files.get(&clip.id).ok_or("One of the videos is no longer here. Add it again.")?;
        if source.facts.width == 0 || !clip.from.is_finite() || !clip.to.is_finite() || clip.from < 0.0 || clip.to - clip.from < 0.1 || clip.to > source.facts.seconds + 0.5 { return Err(bad()); }
        if !(0.1..=20.0).contains(&clip.speed) || clip.long() < 0.1 { return Err(bad()); }
        if !(0.1..=8.0).contains(&clip.loud) { return Err(bad()); }
        turned(clip.turn)?;
    }
    if length(request) > LONGEST { return Err("That is longer than three hours. Make it in parts.".into()); }
    if request.limit.is_some_and(|mb| !(1..=4000).contains(&mb)) { return Err(bad()); }
    if !request.sound_only { weight(request.limit, length(request), request.large)?; }
    for under in request.music.iter().chain(&request.voice) {
        let source = files.get(&under.id).ok_or("The music or the voice is no longer here. Add it again.")?;
        if !source.facts.sound || !under.volume.is_finite() || !(0.0..=2.0).contains(&under.volume) || !under.at.is_finite() || !(0.0..=LONGEST).contains(&under.at) { return Err(bad()); }
    }
    Ok(())
}

/// Every word here is ours; the request only fills in numbers.
fn command(request: &MovieRequest, files: &HashMap<String, Source>, encoder: &str, weight: Weight, out: &str) -> Result<Vec<String>, String> {
    let (w, h) = fitting(size(&request.shape, request.large)?, weight.short);
    let total = length(request);
    let source = |id: &str| files.get(id).ok_or("One of the files is no longer here. Add it again.");
    let mut args: Vec<String> = ["-v", "error", "-nostdin", "-y", "-progress", "pipe:1"].map(String::from).into();
    let mut graph = Vec::new();
    let mut joined = String::new();
    let picture = !request.sound_only;
    let mut any = request.music.is_some() || request.voice.is_some();
    for (i, clip) in request.clips.iter().enumerate() {
        let from = source(&clip.id)?;
        let long = clip.long();
        args.extend(READING.map(String::from));
        args.extend(["-ss".into(), format!("{:.3}", clip.from), "-t".into(), format!("{:.3}", clip.to - clip.from), "-i".into(), plain(&from.path)?]);
        let soft = if request.soft && long > 1.2 { 0.4 } else { 0.0 };
        if picture {
            // Phones film brighter than a normal screen can show. Without this the colors look washed out.
            let normal = if from.facts.bright.is_empty() { String::new() } else { format!("zscale=tin={}:min=bt2020nc:pin=bt2020:rin=tv:t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,", from.facts.bright) };
            let fade = if soft > 0.0 { format!(",fade=t=in:d={soft},fade=t=out:st={:.3}:d={soft}", long - soft) } else { String::new() };
            let turn = turned(clip.turn)?;
            // Before the pictures are counted out, so slow motion uses every picture the phone took.
            let pace = if clip.speed == 1.0 { String::new() } else { format!("setpts=PTS/{:.5},", clip.speed) };
            // A clip of another shape stands on a soft, darker copy of itself instead of black bars.
            graph.push(format!("[{i}:v:0]{normal}{turn}{pace}fps={RATE},tpad=stop_mode=clone:stop_duration=1,trim=0:{long:.3},setpts=PTS-STARTPTS,format=yuv420p,split[f{i}][b{i}]"));
            graph.push(format!("[b{i}]scale={}:{}:force_original_aspect_ratio=increase:force_divisible_by=2,crop={0}:{1},gblur=sigma=9,lutyuv=y=val*0.7,scale={w}:{h},setsar=1[g{i}]", w / 4 / 2 * 2, h / 4 / 2 * 2));
            graph.push(format!("[f{i}]scale={w}:{h}:force_original_aspect_ratio=decrease:force_divisible_by=2:out_color_matrix=bt709:out_range=tv,setsar=1[t{i}]"));
            graph.push(format!("[g{i}][t{i}]overlay=(W-w)/2:(H-h)/2:shortest=1{fade},format=yuv420p,setsar=1[v{i}]"));
            joined += &format!("[v{i}]");
        }
        if clip.sound && from.facts.sound {
            any = true;
            let edge = if soft > 0.0 { soft } else { 0.02 };
            // What gets too loud by this is caught by the limiter at the end, so it never crackles.
            let loud = if clip.loud == 1.0 { String::new() } else { format!("volume={:.3},", clip.loud) };
            graph.push(format!("[{i}:a:0]aresample=48000:async=1:first_pts=0,aformat=sample_fmts=fltp:channel_layouts=stereo,{}{loud}apad,atrim=0:{long:.3},asetpts=PTS-STARTPTS,afade=t=in:d={edge},afade=t=out:st={:.3}:d={edge}[a{i}]", paced(clip.speed), long - edge));
        } else {
            graph.push(format!("anullsrc=r=48000:cl=stereo,atrim=0:{long:.3},aformat=sample_fmts=fltp:channel_layouts=stereo[a{i}]"));
        }
        joined += &format!("[a{i}]");
    }
    if !any && request.sound_only { return Err("There is no sound in these clips.".into()); }
    let n = request.clips.len();
    graph.push(format!("{joined}concat=n={n}:v={}:a=1{}[own]", u8::from(picture), if picture { "[picture]" } else { "" }));
    let mut mix = vec!["[own]".to_string()];
    let mut next = n;
    let mut voice = "";
    if let Some(v) = &request.voice {
        args.extend(READING.map(String::from));
        args.extend(["-i".into(), plain(&source(&v.id)?.path)?]);
        let both = if request.music.is_some() { ",asplit[say][hush]" } else { "[say]" };
        graph.push(format!("[{next}:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume={:.3},adelay={}:all=1,apad,atrim=0:{total:.3}{both}", v.volume, (v.at * 1000.0) as u64));
        mix.push("[say]".into());
        voice = "[hush]";
        next += 1;
    }
    if let Some(m) = &request.music {
        // It goes round until the video is over, and ends softly.
        args.extend(READING.map(String::from));
        args.extend(["-stream_loop".into(), "-1".into(), "-i".into(), plain(&source(&m.id)?.path)?]);
        let end = total.min(2.5);
        graph.push(format!("[{next}:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=start={:.3}:duration={total:.3},asetpts=PTS-STARTPTS,volume={:.3},afade=t=in:d=0.3,afade=t=out:st={:.3}:d={end:.3}[song]", m.at, m.volume, total - end));
        // While she speaks the music steps back.
        if voice.is_empty() { mix.push("[song]".into()); }
        else { graph.push(format!("[song]{voice}sidechaincompress=threshold=0.02:ratio=8:attack=60:release=600[low]")); mix.push("[low]".into()); }
    }
    graph.push(format!("{}amix=inputs={}:normalize=0:duration=first,alimiter=limit=0.95:level=0[sound]", mix.concat(), mix.len()));
    args.extend(["-filter_complex".into(), graph.join(";")]);
    if picture {
        args.extend(["-map", "[picture]", "-map", "[sound]", "-c:v", encoder].map(String::from));
        args.extend(["-b:v", &weight.picture.to_string(), "-g", "60", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709"].map(String::from));
        if encoder == VP9 { args.extend(["-deadline", "realtime", "-cpu-used", "7", "-row-mt", "1"].map(String::from)); }
        args.extend(["-c:a", "aac", "-b:a", &weight.sound.to_string(), "-movflags", "+faststart"].map(String::from));
    } else {
        args.extend(["-map", "[sound]", "-c:a", "libmp3lame", "-b:a", "192k"].map(String::from));
    }
    // Where and when somebody filmed is nobody else's business.
    args.extend(["-map_metadata", "-1", "-map_chapters", "-1", "-t"].map(String::from));
    args.push(format!("{total:.3}"));
    args.extend(["-f".into(), if picture { "mp4" } else { "mp3" }.into(), out.into()]);
    Ok(args)
}
/// Windows brings its own maker of ordinary MP4 video. Where it is missing or fails, the free VP9 does it.
const VP9: &str = "libvpx-vp9";
const ENCODERS: &[&str] = if cfg!(windows) { &["h264_mf", VP9] } else { &[VP9] };

fn reached(line: &str, total: f64) -> Option<f64> {
    let at: f64 = line.trim().strip_prefix("out_time_us=")?.parse::<f64>().ok()? / 1e6;
    Some((at / total).clamp(0.0, 1.0))
}
async fn run(program: &Path, args: &[String], total: f64, limit: Duration, cancel: &CancellationToken, mut report: impl FnMut(f64)) -> Result<(), String> {
    let mut child = quiet(program).args(args).spawn().map_err(|_| "The video editor could not start.")?;
    #[cfg(windows)]
    if let Some(handle) = child.raw_handle() { crate::leash::hold(handle); }
    let mut talk = child.stdout.take().ok_or("The video editor could not be followed.")?;
    let (mut heard, mut rest) = ([0u8; 4096], Vec::new());
    let deadline = tokio::time::sleep(limit);
    tokio::pin!(deadline);
    loop {
        tokio::select! {
            _ = cancel.cancelled() => { let _ = child.kill().await; return Err("cancelled".into()); }
            _ = &mut deadline => { let _ = child.kill().await; return Err("This PC needed too long for that. Make it shorter, or choose the smaller size.".into()); }
            read = talk.read(&mut heard) => match read {
                Ok(n) if n > 0 => {
                    rest.extend_from_slice(&heard[..n]);
                    while let Some(end) = rest.iter().position(|b| *b == b'\n') {
                        let line: Vec<u8> = rest.drain(..=end).collect();
                        if let Some(done) = reached(&String::from_utf8_lossy(&line), total) { report(done); }
                    }
                    if rest.len() > 65_536 { rest.clear(); }
                }
                _ => break,
            },
        }
    }
    if child.wait().await.is_ok_and(|s| s.success()) { Ok(()) } else { Err("The video could not be finished. Check that the files still open and that the drive has free space.".into()) }
}
async fn build(program: &Path, encoders: &[&str], request: &MovieRequest, files: &HashMap<String, Source>, out: &Path, cancel: &CancellationToken, mut report: impl FnMut(f64)) -> Result<(), String> {
    let total = length(request);
    // A clip that runs fast has more to read than to write.
    let read: f64 = request.clips.iter().map(|c| c.to - c.from).sum();
    let patience = Duration::from_secs_f64(600.0 + total.max(read) * 40.0);
    let start = if request.sound_only { normal(false) } else { weight(request.limit, total, request.large)? };
    let most = request.limit.filter(|_| !request.sound_only).map(|mb| u64::from(mb) * 1_000_000);
    let mut last = Err("The video could not be finished.".into());
    for encoder in if request.sound_only { &encoders[..1] } else { encoders } {
        let mut now = start;
        // What a maker of video is asked for and what it writes are two things, so the file itself is weighed.
        for _ in 0..5 {
            last = run(program, &command(request, files, encoder, now, &plain(out)?)?, total, patience, cancel, &mut report).await;
            let bytes = std::fs::metadata(out).map_or(0, |m| m.len());
            if last.is_ok() && bytes > 0 && most.is_none_or(|most| bytes <= most) { return Ok(()); }
            let _ = std::fs::remove_file(out);
            if cancel.is_cancelled() { return Err("cancelled".into()); }
            let Some(most) = most.filter(|_| last.is_ok() && bytes > 0) else { break };
            last = Err(format!("It would not fit under {} MB. Make it shorter, or allow a larger file.", most / 1_000_000));
            let (w, h) = fitting(size(&request.shape, request.large)?, now.short);
            let Some(next) = lighter(now, w.min(h), most, bytes) else { break };
            now = next;
        }
    }
    last.and(Err("The video could not be finished.".into()))
}

#[tauri::command]
pub async fn make_movie(app: AppHandle, cutter: State<'_, Cutter>, request: MovieRequest, on_progress: Channel<Making>) -> Result<Movie, String> {
    let files = cutter.files.lock().map_err(|_| "Restart Athena to edit again.")?.clone();
    checked(&request, &files)?;
    let cancel = CancellationToken::new();
    {
        let mut slot = cutter.turn.lock().map_err(|_| "Restart Athena to edit again.")?;
        if slot.is_some() { return Err("She is still making the last one.".into()); }
        *slot = Some(cancel.clone());
    }
    let _turn = Turn(&cutter);
    let tools = tools(&app).await?;
    let (folder, started) = (made_folder(&app)?, Instant::now());
    std::fs::create_dir_all(&folder).map_err(|_| "Athena could not write to this drive. Check that it has free space.")?;
    // Only the newest one is kept here; the owner's own copy is the one they saved.
    clear(&folder, |name| name.ends_with(".mp4") || name.ends_with(".mp3"));
    let (id, kind) = (uuid::Uuid::new_v4().to_string(), if request.sound_only { "mp3" } else { "mp4" });
    let out = made_file(&folder, &id, kind)?;
    build(&tools.ffmpeg, ENCODERS, &request, &files, &out, &cancel, |done| { let _ = on_progress.send(Making { done }); }).await?;
    let bytes = std::fs::metadata(&out).map(|m| m.len()).unwrap_or(0);
    Ok(Movie { id, kind, seconds: length(&request), bytes, took: started.elapsed().as_secs(), shown: bytes <= MAX_SHOWN })
}
#[tauri::command]
pub fn stop_movie(cutter: State<'_, Cutter>) {
    if let Ok(slot) = cutter.turn.lock() { if let Some(cancel) = slot.as_ref() { cancel.cancel(); } }
}
#[tauri::command]
pub async fn read_movie(app: AppHandle, id: String, kind: String) -> Result<Response, String> {
    let path = made_file(&made_folder(&app)?, &id, &kind)?;
    if std::fs::metadata(&path).is_ok_and(|m| m.len() > MAX_SHOWN) { return Err("It is too large to play here. Save it and open it.".into()); }
    std::fs::read(path).map(Response::new).map_err(|_| "That video is no longer here.".into())
}
/// Copies the finished file to where the owner says. None when they closed the window.
#[tauri::command]
pub async fn save_movie(app: AppHandle, id: String, kind: String, name: String) -> Result<Option<String>, String> {
    #[cfg(any(target_os = "android", target_os = "ios"))]
    { let _ = (app, id, kind, name); Err(PC_ONLY.into()) }
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        let from = made_file(&made_folder(&app)?, &id, &kind)?;
        let (name, known) = crate::made_file::checked_name(&name)?;
        if known.0 != kind { return Err("Aegis refused: that file name cannot be used.".into()); }
        tauri::async_runtime::spawn_blocking(move || {
            let Some(picked) = crate::file_window::ask(&app, "Save what Athena made").set_file_name(&name).add_filter(known.1, &[known.0]).blocking_save_file() else { return Ok(None) };
            let to = picked.into_path().map_err(|_| "That folder cannot be used.")?;
            std::fs::copy(&from, &to).map_err(|_| "It could not be saved there. Check that the drive has free space.")?;
            Ok(Some(title_of(&to)))
        }).await.map_err(|_| "Saving was interrupted.")?
    }
}
fn clear(folder: &Path, which: impl Fn(&str) -> bool) {
    for file in std::fs::read_dir(folder).into_iter().flatten().flatten() {
        if which(&file.file_name().to_string_lossy()) { let _ = std::fs::remove_file(file.path()); }
    }
}
/// Start over: nothing of the last video stays here. The owner's own files are not touched.
#[tauri::command]
pub fn clear_movie(app: AppHandle, cutter: State<'_, Cutter>) -> Result<(), String> {
    if cutter.turn.lock().is_ok_and(|slot| slot.is_some()) { return Err("She is still making the last one.".into()); }
    cutter.files.lock().map_err(|_| "Restart Athena to edit again.")?.clear();
    clear(&made_folder(&app)?, |_| true);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn files() -> HashMap<String, Source> {
        let of = |name: &str, seconds, width, sound, bright| (name.to_string(), Source { path: PathBuf::from(format!("/v/{name}'s; [x].mp4")), facts: Facts { seconds, width, height: if width > 0 { 480 } else { 0 }, sound, bright } });
        [of("a", 10.0, 640, true, ""), of("b", 5.0, 270, false, "arib-std-b67"), of("song", 60.0, 0, true, "")].into()
    }
    fn asked(json: &str) -> MovieRequest { serde_json::from_str(json).unwrap() }
    const TWO: &str = r#"{"clips":[{"id":"a","from":1,"to":4,"sound":true},{"id":"b","from":0,"to":2,"sound":true}],"shape":"wide","large":false,"soft":true,"music":{"id":"song","volume":0.4,"at":0},"voice":{"id":"song","volume":1,"at":0.5},"sound_only":false}"#;

    #[test]
    fn only_known_files_and_sane_numbers_are_cut() {
        assert!(checked(&asked(TWO), &files()).is_ok());
        for (from, to) in [("\"id\":\"a\"", "\"id\":\"../a\""), ("\"to\":4", "\"to\":40"), ("\"to\":4", "\"to\":1"), ("\"from\":1", "\"from\":-1"), ("0.4", "9"), ("wide", "round"), ("\"at\":0.5", "\"at\":1e9"), ("\"id\":\"b\"", "\"id\":\"song\"")] {
            assert!(checked(&asked(&TWO.replacen(from, to, 1)), &files()).is_err(), "{to}");
        }
        assert!(serde_json::from_str::<MovieRequest>(&TWO.replacen("{", "{\"filter\":\"x\",", 1)).is_err());
        assert!(checked(&MovieRequest { clips: vec![], ..asked(TWO) }, &files()).is_err());
    }

    #[test]
    fn a_file_name_never_reaches_the_filters() {
        let args = command(&asked(TWO), &files(), "h264_mf", normal(false), "/out/x.mp4").unwrap();
        let graph = &args[args.iter().position(|a| a == "-filter_complex").unwrap() + 1];
        assert!(!graph.contains("/v/") && graph.contains("tonemap") && graph.contains("sidechaincompress"));
        // Every file is read under the same two limits.
        assert_eq!(args.iter().filter(|a| *a == "-i").count(), 4);
        assert_eq!(args.iter().filter(|a| *a == "-format_whitelist").count(), 4);
        assert!(!FORMATS.contains("concat") && !FORMATS.contains("hls") && !FORMATS.contains("ffmetadata"));
        assert!(args.windows(2).any(|a| a == ["-map_metadata", "-1"]));
        let sound = command(&MovieRequest { sound_only: true, ..asked(TWO) }, &files(), "h264_mf", normal(false), "x").unwrap();
        assert!(sound.contains(&"libmp3lame".to_string()) && !sound.contains(&"h264_mf".to_string()));
        let silent = MovieRequest { music: None, voice: None, sound_only: true, clips: vec![Cut { id: "b".into(), from: 0.0, to: 2.0, sound: true, turn: 0, speed: 1.0, loud: 1.0 }], ..asked(TWO) };
        assert!(command(&silent, &files(), "", normal(false), "x").is_err());
    }

    #[test]
    fn a_clip_is_turned_and_paced_by_known_numbers_only() {
        // What the page sent before these were there still reads.
        assert!(asked(TWO).clips.iter().all(|c| c.turn == 0 && c.speed == 1.0) && asked(TWO).limit.is_none());
        let with = |more: &str| asked(&TWO.replacen("\"to\":4", &format!("\"to\":4,{more}"), 1));
        for bad in ["\"turn\":45", "\"turn\":360", "\"speed\":0", "\"speed\":-1", "\"speed\":50", "\"speed\":0.01"] { assert!(checked(&with(bad), &files()).is_err(), "{bad}"); }
        let slow = with("\"turn\":270,\"speed\":0.25");
        checked(&slow, &files()).unwrap();
        assert_eq!(length(&slow), 14.0);
        let args = command(&slow, &files(), VP9, normal(false), "x").unwrap().join(" ");
        assert!(args.contains("-t 3.000 -i") && args.contains("transpose=2,setpts=PTS/0.25000,fps=30") && args.contains("atempo=0.5,atempo=0.50000,apad,atrim=0:12.000"), "{args}");
        assert_eq!((paced(1.0), paced(2.0), paced(8.0)), (String::new(), "atempo=2.00000,".into(), "atempo=2,atempo=2,atempo=2.00000,".into()));
        assert!(turned(90).is_ok() && turned(1).is_err());
    }

    #[test]
    fn a_clip_is_louder_or_quieter_within_bounds() {
        let with = |loud: &str| asked(&TWO.replacen("\"to\":4", &format!("\"to\":4,\"loud\":{loud}"), 1));
        let graph = |request: &MovieRequest| command(request, &files(), VP9, normal(false), "x").unwrap().join(" ");
        for bad in ["0", "-1", "9", "1e9"] { assert!(checked(&with(bad), &files()).is_err(), "{bad}"); }
        checked(&with("2.5"), &files()).unwrap();
        assert!(graph(&with("2.5")).contains("channel_layouts=stereo,volume=2.500,apad"));
        // What the page sent before this was there still sounds as it was filmed.
        assert!(asked(TWO).clips.iter().all(|c| c.loud == 1.0) && graph(&asked(TWO)).contains("channel_layouts=stereo,apad"));
    }

    #[test]
    fn a_file_under_a_size_gets_what_fits() {
        assert_eq!(weight(None, 5000.0, true).unwrap(), normal(true));
        assert_eq!(weight(Some(100), 10.0, false).unwrap(), normal(false), "a short video never grows to the limit");
        for (limit, total) in [(10, 30.0), (20, 200.0), (20, 500.0), (50, 1200.0)] {
            let got = weight(Some(limit), total, true).unwrap();
            assert!((got.picture + got.sound) as f64 * total / 8.0 < f64::from(limit) * 1e6 * 0.95 && got.picture >= LEAST.picture, "{limit} {total} {got:?}");
        }
        assert_eq!(weight(Some(10), 3600.0, false).unwrap_err(), "This video is too long for 10 MB. About 4:44 fits. Make it shorter, or allow a larger file.");
        assert_eq!([30.0, 60.0, 130.0, 250.0].map(|total| weight(Some(20), total, true).unwrap().short), [1080, 720, 480, 360]);
        assert_eq!([1080, 480, 360].map(|short| fitting((1280, 720), short)), [(1280, 720), (856, 480), (640, 360)]);
        assert_eq!((fitting((1080, 1920), 720), fitting((720, 720), 360)), ((720, 1280), (360, 360)));
        let now = Weight { picture: 1_000_000, sound: 96_000, short: 720 };
        assert_eq!(lighter(now, 720, 10, 11).unwrap(), Weight { picture: 818_181, ..now }, "a little over: fewer bits");
        assert_eq!((lighter(now, 720, 4, 10).unwrap(), lighter(now, 720, 1, 10).unwrap()), (Weight { short: 480, ..now }, Weight { short: 240, ..now }), "far over: a smaller picture");
        assert_eq!(lighter(Weight { picture: 120_000, ..now }, 240, 1, 2), None);
        let long = MovieRequest { limit: Some(1), ..asked(TWO) };
        checked(&long, &files()).unwrap();
        assert!(checked(&MovieRequest { limit: Some(0), ..asked(TWO) }, &files()).is_err());
    }

    #[test]
    fn what_the_program_says_is_read() {
        let seen = br#"{"streams":[{"codec_type":"audio"},{"codec_type":"video","width":1920,"height":1080,"color_transfer":"arib-std-b67","disposition":{"attached_pic":0},"side_data_list":[{"rotation":-90}]}],"format":{"duration":"12.5"}}"#;
        assert_eq!(facts_of(seen).unwrap(), Facts { seconds: 12.5, width: 1080, height: 1920, sound: true, bright: "arib-std-b67" });
        assert!(facts_of(br#"{"streams":[],"format":{"duration":"1"}}"#).is_none() && facts_of(br#"{"streams":[],"format":{}}"#).is_none());
        let cover = br#"{"streams":[{"codec_type":"video","width":500,"height":500,"disposition":{"attached_pic":1}},{"codec_type":"audio"}],"format":{"duration":"3"}}"#;
        assert_eq!(facts_of(cover).unwrap().width, 0);
        assert_eq!((reached("out_time_us=2500000", 5.0), reached("frame=3", 5.0), reached("out_time_us=N/A", 5.0)), (Some(0.5), None, None));
        assert!(made_file(Path::new("m"), "../x", "mp4").is_err() && made_file(Path::new("m"), "2f1c4f0e-8d43-4a57-9df4-0a3a1c1c1c1c", "exe").is_err());
    }

    /// The real download: ATHENA_FFMPEG_PACK=<folder with the zip>.
    #[test]
    fn the_real_download_unpacks() {
        let Some(folder) = std::env::var_os("ATHENA_FFMPEG_PACK").map(PathBuf::from) else { return };
        forget(&folder).unwrap();
        for _ in 0..2 { tools_in(&folder).unwrap(); }
        assert_eq!(std::fs::read_dir(folder.join("program")).unwrap().count(), 3);
        forget(&folder).unwrap();
        assert!(!folder.join("program").exists());
    }

    /// The real FFmpeg: ATHENA_FFMPEG=<folder with ffmpeg and ffprobe>.
    #[tokio::test]
    async fn the_real_program_cuts_joins_and_mixes() {
        let Some(bin) = std::env::var_os("ATHENA_FFMPEG").map(PathBuf::from) else { return };
        let tools = Tools { ffmpeg: bin.join("ffmpeg"), ffprobe: bin.join("ffprobe") };
        let dir = std::env::temp_dir().join(format!("athena-movie-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&dir).unwrap();
        let make = |name: &str, args: &[&str]| { let to = dir.join(name); assert!(std::process::Command::new(&tools.ffmpeg).args(["-v", "error", "-y"]).args(args).arg(&to).status().unwrap().success(), "{name}"); to };
        let a = make("it's [one]; two.mp4", &["-f", "lavfi", "-i", "testsrc2=s=640x360:r=25:d=6", "-f", "lavfi", "-i", "sine=440:d=6", "-c:v", "libopenh264", "-c:a", "aac", "-metadata", "location=+30-097/"]);
        let b = make("tall.mp4", &["-f", "lavfi", "-i", "testsrc=s=360x640:r=30:d=3,format=yuv420p10le,setparams=color_trc=arib-std-b67:color_primaries=bt2020:colorspace=bt2020nc:range=tv", "-c:v", "libsvtav1"]);
        let song = make("song.mp3", &["-f", "lavfi", "-i", "sine=220:d=2"]);
        // A list of other files under a video's name is not opened.
        let trick = dir.join("trick.mp4");
        std::fs::write(&trick, format!("#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXTINF:3,\n{}\n#EXT-X-ENDLIST\n", a.display())).unwrap();
        assert!(look(&tools, &trick).await.is_err());
        let mut files = HashMap::new();
        for (id, path) in [("a", a), ("b", b), ("song", song)] { let facts = look(&tools, &path).await.unwrap(); files.insert(id.to_string(), Source { path, facts }); }
        assert!(files["a"].facts.sound && !files["b"].facts.sound && files["b"].facts.height == 640 && files["b"].facts.bright == "arib-std-b67");
        assert_eq!(&told(&tools.ffmpeg, &frame_args(files["a"].path.to_str().unwrap(), 5.88, "")).await.unwrap()[..2], &[0xff, 0xd8]);
        let request = asked(TWO);
        checked(&request, &files).unwrap();
        let (out, mut seen) = (dir.join("out.mp4"), Vec::new());
        // The first maker of video fails, the next one does it.
        build(&tools.ffmpeg, &["h264_nothing", VP9], &request, &files, &out, &CancellationToken::new(), |d| seen.push(d)).await.unwrap();
        let facts = look(&tools, &out).await.unwrap();
        assert!((facts.seconds - 5.0).abs() < 0.15 && (facts.width, facts.height) == (1280, 720) && facts.sound, "{facts:?}");
        assert!(seen.last().is_some_and(|d| *d > 0.9));
        assert!(!String::from_utf8_lossy(&std::fs::read(&out).unwrap()).contains("+30-097"));
        let mp3 = dir.join("out.mp3");
        build(&tools.ffmpeg, &[VP9], &MovieRequest { sound_only: true, ..asked(TWO) }, &files, &mp3, &CancellationToken::new(), |_| {}).await.unwrap();
        assert!((look(&tools, &mp3).await.unwrap().seconds - 5.0).abs() < 0.15);
        let cancel = CancellationToken::new(); cancel.cancel();
        assert_eq!(build(&tools.ffmpeg, &[VP9], &request, &files, &out, &cancel, |_| {}).await, Err("cancelled".into()));
        assert!(!out.exists());
        // MOVIE-TURN-1: the left side is red, and a quarter to the right brings it to the top.
        let side = make("side.mp4", &["-f", "lavfi", "-i", "color=c=blue:s=640x360:r=30:d=4,drawbox=w=320:h=360:color=red:t=fill", "-f", "lavfi", "-i", "sine=440:d=4", "-c:v", "libopenh264", "-c:a", "aac"]);
        let noisy = make("noisy.mp4", &["-f", "lavfi", "-i", "nullsrc=s=640x360:r=30:d=8,noise=alls=100:allf=t", "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "8", "-b:v", "20M"]);
        for (id, path) in [("side", side), ("noisy", noisy)] { let facts = look(&tools, &path).await.unwrap(); files.insert(id.to_string(), Source { path, facts }); }
        let raw = |args: &[&str]| std::process::Command::new(&tools.ffmpeg).args(["-v", "error"]).args(args).arg("-").output().unwrap().stdout;
        for (turn, speed, seconds, red) in [(90, 0.5, 8.0, "top"), (270, 4.0, 1.0, "foot")] {
            let request = asked(&format!(r#"{{"clips":[{{"id":"side","from":0,"to":4,"sound":true,"turn":{turn},"speed":{speed}}}],"shape":"tall","large":false,"soft":false,"music":null,"voice":null,"sound_only":false}}"#));
            checked(&request, &files).unwrap();
            build(&tools.ffmpeg, &[VP9], &request, &files, &out, &CancellationToken::new(), |_| {}).await.unwrap();
            let facts = look(&tools, &out).await.unwrap();
            assert!((facts.seconds - seconds).abs() < 0.15 && (facts.width, facts.height) == (720, 1280), "{facts:?}");
            let shot = raw(&["-ss", "0.5", "-i", out.to_str().unwrap(), "-frames:v", "1", "-vf", "scale=2:8", "-pix_fmt", "rgb24", "-f", "rawvideo"]);
            let is_red = |row: usize| shot[row * 6] > 150 && shot[row * 6 + 2] < 100;
            assert_eq!((is_red(1), is_red(6)), (red == "top", red == "foot"), "turned by {turn}: {shot:?}");
            // 440 Hz crosses zero 880 times a second, at every speed.
            let heard: Vec<i16> = raw(&["-ss", "0.2", "-t", "0.6", "-i", out.to_str().unwrap(), "-ac", "1", "-ar", "16000", "-f", "s16le"]).chunks_exact(2).map(|b| i16::from_le_bytes([b[0], b[1]])).collect();
            let crossed = heard.windows(2).filter(|w| (w[0] < 0) != (w[1] < 0)).count() as f64 * 16000.0 / heard.len() as f64;
            assert!((crossed - 880.0).abs() < 60.0, "pitch at {speed}: {crossed}");
        }
        // MOVIE-REAL-1: a quiet clip comes out louder, and one that is loud already is held below the edge.
        let peak = |path: &Path| raw(&["-ss", "0.5", "-t", "1", "-i", path.to_str().unwrap(), "-ac", "1", "-f", "s16le"]).chunks_exact(2).map(|b| f64::from(i16::from_le_bytes([b[0], b[1]])).abs()).fold(0.0, f64::max) / 32768.0;
        let mut peaks = Vec::new();
        for loud in [0.5, 1.0, 3.0, 8.0] {
            let request = asked(&format!(r#"{{"clips":[{{"id":"side","from":0,"to":3,"sound":true,"loud":{loud}}}],"shape":"wide","large":false,"soft":false,"music":null,"voice":null,"sound_only":true}}"#));
            checked(&request, &files).unwrap();
            build(&tools.ffmpeg, &[VP9], &request, &files, &mp3, &CancellationToken::new(), |_| {}).await.unwrap();
            peaks.push(peak(&mp3));
        }
        eprintln!("peaks at half, as filmed, three times, eight times: {peaks:.3?}");
        assert!((peaks[0] / peaks[1] - 0.5).abs() < 0.05 && (peaks[2] / peaks[1] - 3.0).abs() < 0.2 && peaks[3] < 1.0, "{peaks:?}");
        let frame = told(&tools.ffmpeg, &frame_args(files["side"].path.to_str().unwrap(), 1.0, turned(90).unwrap())).await.unwrap();
        std::fs::write(dir.join("frame.jpg"), frame).unwrap();
        let shot = raw(&["-i", dir.join("frame.jpg").to_str().unwrap(), "-vf", "scale=2:8", "-pix_fmt", "rgb24", "-f", "rawvideo"]);
        assert!(shot[6] > 150 && shot[36] < 100, "the picture on the page is turned too: {shot:?}");
        // Pure noise is the hardest thing to make small: the file is weighed, and made again until it fits.
        let small = asked(r#"{"clips":[{"id":"noisy","from":0,"to":8,"sound":true}],"shape":"wide","large":false,"soft":false,"music":null,"voice":null,"sound_only":false,"limit":1}"#);
        checked(&small, &files).unwrap();
        let mut rounds = 0;
        build(&tools.ffmpeg, &[VP9], &small, &files, &out, &CancellationToken::new(), |d| if d >= 1.0 { rounds += 1 }).await.unwrap();
        let facts = look(&tools, &out).await.unwrap();
        let bytes = std::fs::metadata(&out).unwrap().len();
        eprintln!("under 1 MB: {bytes} bytes, {}x{}, rounds {rounds}", facts.width, facts.height);
        assert!(bytes <= 1_000_000 && (facts.seconds - 8.0).abs() < 0.15 && facts.height < 720, "{bytes} {facts:?}");
        if let Some(keep) = std::env::var_os("ATHENA_KEEP") { build(&tools.ffmpeg, &[VP9], &request, &files, Path::new(&keep), &CancellationToken::new(), |_| {}).await.unwrap(); }
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
