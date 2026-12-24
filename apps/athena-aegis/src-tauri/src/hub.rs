//! HUB-MODELS-1 (Kyle, 2026-12-23): any other brain from Hugging Face, on a PC.
//!
//! packs.json names the brains Athena was tried with. This module lets the
//! owner look for another one and download it the same way: the window sends
//! words, or the page and size to fetch, never an address. Every address is
//! put together here, pinned to the commit that was listed, and the size and
//! SHA-256 Hugging Face gives for the file are checked like those in the
//! compiled list (packs.rs). That proves that the file is the one on that
//! page. It says nothing about how good or how honest the model is, and the
//! page tells the owner so.
//!
//! What was added is kept in `hub-models.json` beside the models, so it is
//! there again after a restart. A phone has none of this.
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::{path::{Path, PathBuf}, sync::{atomic::{AtomicBool, Ordering}, Mutex}, time::Duration};
use tauri::{AppHandle, State};
use crate::{packs::{self, Pack, PackFile}, pc_models::PcModel};

const HOME: &str = "https://huggingface.co";
const FILE: &str = "hub-models.json";
/// The most that is read of one answer. Thirty results with their chat
/// templates are about half a megabyte.
const MAX_ANSWER: usize = 12 << 20;
const RESULTS: &str = "40";
/// Her instructions, notes, tools and the chat need this much room. Files with
/// a smaller window are left out (a test compares it with what is asked for).
pub const MIN_WINDOW: u64 = 32_768;
/// The engine this list of model kinds belongs to (runtime.json).
#[cfg(test)]
const ENGINE: &str = "b13636";
/// The kinds of language model that engine can talk with: LLM_ARCH_NAMES of its
/// src/llama-arch.cpp without those that only listen, look, speak, draft or
/// turn text into numbers, and without diffusion models, which its server
/// cannot run.
const KINDS: &str = "llama llama4 deci falcon grok gpt2 gptj gptneox mpt baichuan starcoder refact bloom stablelm qwen qwen2 qwen2moe qwen2vl qwen3 aion flint \
qwen3moe clover_moe qwen3next qwen3vl qwen3vlmoe qwen35 qwen35moe clef clef-omni clef2 qwen4exp phi2 phi3 phimoe plamo plamo2 plamo3 \
codeshell orion internlm2 minicpm minicpm3 gemma gemma2 gemma3 gemma3n gemma4 starcoder2 mamba mamba2 maple jamba falcon-h1 xverse command-r \
cohere2 cohere2moe dbrx olmo olmo2 olmoe muse-glimmer muse-spark openelm arctic deepseek deepseek2 deepseek32 deepseek4 deepseek41 xing4_0 \
chatglm glm4 glm4moe glm-dsa bitnet jais jais2 nemotron nemotron_h nemotron_h_moe metis16 exaone exaone4 exaone-moe rwkv6 rwkv6qwen2 rwkv7 \
arwkv7 granite granitemoe granitehybrid graniteswitch granite_swa chameleon plm bailingmoe bailingmoe2 bailingmoe3 dots1 dots3note arcee \
afmoe minicpm5_moe laguna ernie4_5 ernie4_5-moe hunyuan-moe hunyuan-dense hunyuan_vl hy_v3 hy_v4 hy_v4_flash smollm3 gpt-oss lfm2 lfm2moe \
lfm3 quark zaya1 smallthinker seed_oss grovemoe apertus minimax-01 limite minimax-m2 minimax-m3 cogvlm pangu-embedded mistral3 mistral4 \
mistral-large4 nemochonk mimo2 step35 spark2_5 maincoder maion-coder kimi-linear kimi-k3 kimi-k31 raon1 glm5-next talkie mellum nanbeige \
k2-horizon beam ergo bienenelfe1 kolibri1 ricursive inkling2 inkling2_loop domynedge";

fn runs(kind: &str) -> bool { KINDS.split_whitespace().any(|k| k == kind) }

/// One model on Hugging Face that she can think with.
#[derive(Serialize, Debug, PartialEq)]
pub struct Hit {
    pub repo: String,
    pub revision: String,
    pub name: String,
    pub maker: String,
    pub downloads: u64,
    pub license: String,
    /// How many numbers it is made of, to guess its size before the list of files is there.
    pub params: u64,
    /// Its template knows tools, which she needs to look something up or set a reminder.
    pub tools: bool,
    /// Somebody took its makers' safety training out.
    pub unguarded: bool,
}

#[derive(Serialize, Debug, Default)]
pub struct Found { pub hits: Vec<Hit>, pub left_out: usize }

/// One size of a model: its file, or its parts, and the file for photos.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Size {
    pub quant: String,
    files: Vec<HubFile>,
    eyes: Option<HubFile>,
}
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
struct HubFile { path: String, bytes: u64, sha256: String }

/// What the window hears about a size.
#[derive(Serialize)]
pub struct SizeView { quant: String, bytes: u64, photo_bytes: u64, /** The brain this already is on this PC's list. */ known: Option<&'static str> }

/// What is kept about a brain the owner added.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
struct Kept { id: String, repo: String, revision: String, license: String, tools: bool, unguarded: bool, size: Size }

/// A brain the owner added, for the rest of the app: a PC model and its downloads.
pub struct Book { kept: Kept, pub model: PcModel, pub brain: Pack, eyes: Option<Pack>, gone: AtomicBool }

/// Books are never freed: the engine, the downloader and the list hold on to
/// them, and there are only as many as the owner adds. The place in the list
/// is their number, so a book that was removed keeps it until the next start.
#[derive(Default)]
struct Shelf { folder: Option<PathBuf>, books: Vec<&'static Book> }
static SHELF: Mutex<Shelf> = Mutex::new(Shelf { folder: None, books: Vec::new() });

fn shelf() -> std::sync::MutexGuard<'static, Shelf> { SHELF.lock().unwrap_or_else(|broken| broken.into_inner()) }
fn is_sha(text: &str, long: usize) -> bool { text.len() == long && text.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')) }
/// `owner/name`, as Hugging Face allows it.
fn is_repo(text: &str) -> bool {
    let part = |p: &str| !p.is_empty() && p.len() <= 96 && !p.starts_with(['.', '-']) && !p.contains("..") && p.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.".contains(&b));
    text.split_once('/').is_some_and(|(owner, name)| part(owner) && part(name))
}
/// A file in the repository, perhaps in a folder, whose name is safe on Windows.
fn is_path(text: &str) -> bool {
    let part = |p: &str| !p.is_empty() && !p.starts_with(['.', ' ']) && !p.ends_with(['.', ' ']) && p.bytes().all(|b| b.is_ascii_alphanumeric() || b"-_.+ ()".contains(&b));
    text.len() <= 240 && text.ends_with(".gguf") && text.split('/').all(part)
}
fn sound(file: &HubFile) -> bool { is_path(&file.path) && file.bytes > 0 && is_sha(&file.sha256, 64) }
fn file_name(path: &str) -> &str { path.rsplit('/').next().unwrap_or(path) }

/// "Mistral-Small-3.2-24B-Instruct-2506-GGUF" as people read it.
fn plain_name(repo: &str) -> String {
    let name = repo.split('/').nth(1).unwrap_or(repo).replace(['_', '-'], " ");
    let words: Vec<_> = name.split_whitespace().filter(|w| !w.eq_ignore_ascii_case("gguf") && *w != "i1").collect();
    words.join(" ")
}

impl Kept {
    fn sound(&self) -> bool {
        is_repo(&self.repo) && is_sha(&self.revision, 40) && !self.size.files.is_empty() && self.size.files.iter().chain(&self.size.eyes).all(sound)
            && self.id == id_of(&self.size)
    }
    fn pack(&self, id: String, kind: &str, title: String, files: &[HubFile]) -> Pack {
        Pack {
            id, kind: kind.into(), title, model: Some(self.id.clone()), starter: false, phone_only: false, pc_only: false, room: 0,
            folder: format!("models/hub/{}", self.id), license: self.license.clone(),
            files: files.iter().map(|f| PackFile {
                name: file_name(&f.path).into(), bytes: f.bytes, sha256: f.sha256.clone(),
                url: format!("{HOME}/{}/resolve/{}/{}", self.repo, self.revision, f.path.replace(' ', "%20")), ..Default::default()
            }).collect(),
        }
    }
    fn book(self) -> &'static Book {
        let name = plain_name(&self.repo);
        let maker = self.repo.split('/').next().unwrap_or_default();
        // The status names a brain by this, so it must not read like one of the shipped names.
        let display: &'static str = Box::leak(format!("{name} ({maker} {})", self.size.quant).into_boxed_str());
        Box::leak(Box::new(Book {
            model: PcModel { id: Box::leak(self.id.clone().into_boxed_str()), display, file_name: "", bundled: false },
            brain: self.pack(self.id.clone(), "model", name.clone(), &self.size.files),
            eyes: self.size.eyes.as_ref().map(|eyes| self.pack(format!("vision-{}", self.id), "vision", format!("Seeing photos, with {name}"), std::slice::from_ref(eyes))),
            gone: AtomicBool::new(false), kept: self,
        }))
    }
}

fn id_of(size: &Size) -> String { format!("hub-{}", size.files.first().map_or("", |f| f.sha256.get(..12).unwrap_or(""))) }

impl Book {
    fn gone(&self) -> bool { self.gone.load(Ordering::SeqCst) }
    fn view(&'static self) -> HubView {
        HubView { repo: &self.kept.repo, name: &self.brain.title, quant: &self.kept.size.quant, license: &self.kept.license, tools: self.kept.tools, unguarded: self.kept.unguarded }
    }
}

/// What the Models page says about a brain the owner added.
#[derive(Serialize)]
pub struct HubView { repo: &'static str, name: &'static str, quant: &'static str, license: &'static str, tools: bool, unguarded: bool }

/// Read what was added before. Anything in the file that is not exactly what
/// this module writes is left out.
pub fn open(root: PathBuf) {
    let kept: Vec<Kept> = std::fs::read(root.join(FILE)).ok().and_then(|raw| serde_json::from_slice(&raw).ok()).unwrap_or_default();
    let mut shelf = shelf();
    shelf.folder = Some(root);
    shelf.books = kept.into_iter().filter(Kept::sound).map(Kept::book).collect();
}

fn save(shelf: &Shelf) -> Result<(), String> {
    let failed = |_| "Athena could not write to this drive. Check that it has free space.".to_string();
    let folder = shelf.folder.as_ref().ok_or("Athena's data folder is unavailable.")?;
    let kept: Vec<_> = shelf.books.iter().filter(|b| !b.gone()).map(|b| &b.kept).collect();
    std::fs::create_dir_all(folder).map_err(failed)?;
    let part = folder.join(format!("{FILE}.part"));
    std::fs::write(&part, serde_json::to_vec_pretty(&kept).map_err(|_| "That model could not be kept.")?).map_err(failed)?;
    std::fs::rename(part, folder.join(FILE)).map_err(failed)
}

/// The brain with this number among those the owner added (pc_models.rs).
pub fn nth(at: usize) -> Option<&'static Book> { shelf().books.get(at).copied().filter(|b| !b.gone()) }
pub fn place(id: &str) -> Option<usize> { shelf().books.iter().position(|b| !b.gone() && b.model.id.eq_ignore_ascii_case(id)) }
pub fn book(id: &str) -> Option<&'static Book> { nth(place(id)?) }
pub fn books() -> Vec<&'static Book> { shelf().books.iter().copied().filter(|b| !b.gone()).collect() }
pub fn view(id: &str) -> Option<HubView> { Some(book(id)?.view()) }
/// Every download that belongs to a brain the owner added.
pub fn packs() -> Vec<&'static Pack> { books().into_iter().flat_map(|b| std::iter::once(&b.brain).chain(&b.eyes)).collect() }

// ---- What Hugging Face says ----

/// Words that mark a page for adults only, where its owner did not say so.
const ADULT: [&str; 5] = ["nsfw", "erotic", "porn", "hentai", "smut"];
const UNGUARDED: [&str; 9] = ["uncensored", "abliterated", "ablated", "heretic", "derestricted", "decensored", "unfiltered", "unrestricted", "jailbroken"];
/// Kinds of page that are not for talking, also when their file could be loaded.
const OTHER_WORK: [&str; 10] = ["embedding", "embeddings", "reranker", "rerank", "guard", "ocr", "tts", "lora", "diffusion", "testing"];

/// One entry of a search, or None when she could not talk with it.
fn hit(entry: &Value) -> Option<Hit> {
    let text = |value: &Value| value.as_str().unwrap_or_default().to_string();
    let (repo, revision, about) = (text(&entry["id"]), text(&entry["sha"]), &entry["gguf"]);
    let lower = repo.to_ascii_lowercase();
    let words: Vec<_> = lower.split(|c: char| !c.is_ascii_alphanumeric()).collect();
    let says = |list: &[&str]| words.iter().any(|w| list.contains(w));
    let tag = |name: &str| entry["tags"].as_array().is_some_and(|tags| tags.iter().any(|t| t == name));
    let template = about["chat_template"].as_str().unwrap_or_default();
    let open = matches!(entry["gated"], Value::Null | Value::Bool(false)) && entry["private"] != true;
    let talks = matches!(entry["pipeline_tag"].as_str(), None | Some("text-generation" | "image-text-to-text" | "any-to-any" | "question-answering"));
    if !is_repo(&repo) || !is_sha(&revision, 40) || !open || !talks || template.is_empty()
        || !runs(about["architecture"].as_str().unwrap_or_default())
        || about["context_length"].as_u64().unwrap_or(0) < MIN_WINDOW
        || about["total"].as_u64().unwrap_or(0) < 300_000_000
        || tag("not-for-all-audiences") || ADULT.iter().any(|word| lower.contains(word)) || says(&OTHER_WORK) { return None; }
    let license = match &entry["cardData"]["license"] { Value::String(one) => one.clone(), Value::Array(many) => text(many.first()?), _ => String::new() };
    Some(Hit {
        name: plain_name(&repo), maker: repo.split('/').next()?.to_string(), downloads: entry["downloads"].as_u64().unwrap_or(0),
        license: license.chars().filter(|c| c.is_ascii_alphanumeric() || "-_. ".contains(*c)).take(40).collect(),
        params: about["total"].as_u64()?, tools: template.contains("tools"), unguarded: says(&UNGUARDED), repo, revision,
    })
}

/// The size in a file's name: "Q4_K_M", "UD-Q4_K_XL", "IQ4_XS", "MXFP4".
fn quant_of(name: &str) -> Option<String> {
    static FORM: std::sync::OnceLock<regex::Regex> = std::sync::OnceLock::new();
    let form = FORM.get_or_init(|| regex::Regex::new(r"(?i)(?:^|[-_.])((?:UD-)?(?:I?Q\d(?:_[A-Z0-9]+)*|MXFP4|INT[48](?:-Q\d_K)?))(?:[-_.]|$)").unwrap());
    Some(form.captures_iter(name).last()?[1].to_ascii_uppercase())
}

/// The sizes a page offers, from its list of files, smallest first. Parts that
/// belong together are one size, and only when every part is there.
fn sizes(tree: &Value) -> Vec<Size> {
    static PART: std::sync::OnceLock<regex::Regex> = std::sync::OnceLock::new();
    let part = PART.get_or_init(|| regex::Regex::new(r"^(.*)-(\d{5})-of-(\d{5})\.gguf$").unwrap());
    let mut files: Vec<HubFile> = tree.as_array().into_iter().flatten().filter_map(|f| Some(HubFile {
        path: f["path"].as_str()?.into(), bytes: f["size"].as_u64()?, sha256: f["lfs"]["oid"].as_str()?.into(),
    })).filter(sound).collect();
    files.sort_by(|a, b| a.path.cmp(&b.path));
    let named = |f: &HubFile, word: &str| file_name(&f.path).to_ascii_lowercase().contains(word);
    let order = |f: &HubFile| (["mmproj-f16", "f16", "bf16"].iter().position(|w| named(f, w)).unwrap_or(9), f.bytes);
    let eyes = files.iter().filter(|f| named(f, "mmproj")).min_by_key(|f| order(f)).cloned();
    let mut found: Vec<Size> = Vec::new();
    for file in files.iter().filter(|f| !["mmproj", "imatrix", "draft", "dflash", "-mtp"].iter().any(|w| named(f, w))) {
        let (whole, at, of) = match part.captures(&file.path) {
            Some(p) => (p[1].to_string(), p[2].parse().unwrap_or(0), p[3].parse().unwrap_or(0)),
            None => (file.path.trim_end_matches(".gguf").to_string(), 1, 1),
        };
        let Some(quant) = quant_of(file_name(&whole)) else { continue };
        if at != 1 || found.iter().any(|s| s.quant == quant) { continue; }
        let parts: Vec<_> = if of == 1 { vec![file.clone()] } else {
            (1..=of).filter_map(|n| files.iter().find(|f| f.path == format!("{whole}-{n:05}-of-{of:05}.gguf")).cloned()).collect()
        };
        if parts.len() == of { found.push(Size { quant, files: parts, eyes: eyes.clone() }); }
    }
    found.sort_by_key(|s| s.files.iter().map(|f| f.bytes).sum::<u64>());
    found
}

/// The page an address or an `owner/name` means, when the owner gave one.
fn page_in(words: &str) -> Option<String> {
    let bare = words.trim_start_matches("https://").trim_start_matches("http://");
    let path = ["huggingface.co/", "www.huggingface.co/", "hf.co/"].iter().find_map(|site| bare.strip_prefix(site)).unwrap_or(bare);
    let mut parts = path.split(['/', '?', '#']);
    let repo = format!("{}/{}", parts.next()?, parts.next()?);
    is_repo(&repo).then_some(repo)
}

const NO_ANSWER: &str = "Hugging Face could not be reached. Try again in a moment.";
const NOT_THERE: &str = "That page is not on Hugging Face, or it is not open to everyone.";

fn client(line: Option<std::net::IpAddr>) -> Result<reqwest::Client, String> {
    reqwest::Client::builder().https_only(true).local_address(line).user_agent("Athena-Aegis").redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(15)).timeout(Duration::from_secs(30)).build().map_err(|_| NO_ANSWER.into())
}

async fn ask(address: reqwest::Url) -> Result<Value, String> {
    crate::went_online::leaving(&address)?;
    // Some home lines break off every IPv6 connection to it. The older kind works there.
    let mut sent = None;
    for line in [None, Some(packs::OLDER_LINE)] {
        sent = client(line)?.get(address.clone()).send().await.ok();
        if sent.is_some() { break; }
    }
    let mut answer = sent.ok_or(NO_ANSWER)?;
    match answer.status().as_u16() {
        200 => {}
        429 => return Err("Hugging Face asks for a pause. Try again in a few minutes.".into()),
        // A page that was renamed answers with its new address; asking for the listed name is enough.
        301 | 302 | 307 | 308 | 401 | 403 | 404 => return Err(NOT_THERE.into()),
        _ => return Err(NO_ANSWER.into()),
    }
    let mut body = Vec::new();
    while let Some(chunk) = answer.chunk().await.map_err(|_| NO_ANSWER)? {
        if body.len() + chunk.len() > MAX_ANSWER { return Err(NO_ANSWER.into()); }
        body.extend_from_slice(&chunk);
    }
    serde_json::from_slice(&body).map_err(|_| NO_ANSWER.into())
}

fn address(path: &str) -> Result<reqwest::Url, String> {
    let mut url = reqwest::Url::parse(&format!("{HOME}/api/models{path}")).map_err(|_| NOT_THERE)?;
    for part in ["gguf", "downloads", "gated", "private", "tags", "pipeline_tag", "sha", "cardData"] { url.query_pairs_mut().append_pair("expand[]", part); }
    Ok(url)
}

async fn look(words: &str) -> Result<Found, String> {
    let words = words.trim();
    if !(2..=200).contains(&words.chars().count()) { return Err("Type a name or a topic first.".into()); }
    if let Some(repo) = page_in(words) {
        let entry = ask(address(&format!("/{repo}"))?).await?;
        let hits: Vec<_> = hit(&entry).into_iter().collect();
        return Ok(Found { left_out: 1 - hits.len(), hits });
    }
    let mut url = address("")?;
    url.query_pairs_mut().append_pair("search", words).append_pair("filter", "gguf").append_pair("sort", "downloads").append_pair("direction", "-1").append_pair("limit", RESULTS);
    let answer = ask(url).await?;
    let entries = answer.as_array().ok_or(NO_ANSWER)?;
    let hits: Vec<_> = entries.iter().filter_map(hit).collect();
    Ok(Found { left_out: entries.len() - hits.len(), hits })
}

async fn sizes_of(repo: &str, revision: &str) -> Result<Vec<Size>, String> {
    if !is_repo(repo) || !is_sha(revision, 40) { return Err(NOT_THERE.into()); }
    let url = reqwest::Url::parse(&format!("{HOME}/api/models/{repo}/tree/{revision}?recursive=true")).map_err(|_| NOT_THERE)?;
    Ok(sizes(&ask(url).await?))
}

/// The brain on Athena's own list, or added before, that this size is.
fn known(size: &Size) -> Option<&'static str> {
    let sha = size.files.first()?.sha256.as_str();
    packs::packs().iter().filter(|p| p.kind == "model" && !p.phone_only).find(|p| p.files.iter().any(|f| f.sha256 == sha)).and_then(|p| p.model.as_deref().or(Some(&p.id)))
        .or_else(|| books().into_iter().find(|b| b.kept.size.files[0].sha256 == sha).map(|b| b.model.id))
}

const PC_ONLY: &str = "Other models from Hugging Face are for a PC.";

/// What Hugging Face has for these words, or on the page they name.
#[tauri::command]
pub async fn hub_search(words: String) -> Result<Found, String> {
    if cfg!(target_os = "android") { return Err(PC_ONLY.into()); }
    look(&words).await
}

#[tauri::command]
pub async fn hub_sizes(repo: String, revision: String) -> Result<Vec<SizeView>, String> {
    if cfg!(target_os = "android") { return Err(PC_ONLY.into()); }
    Ok(sizes_of(&repo, &revision).await?.into_iter().map(|s| SizeView {
        bytes: s.files.iter().map(|f| f.bytes).sum(), photo_bytes: s.eyes.as_ref().map_or(0, |f| f.bytes), known: known(&s), quant: s.quant,
    }).collect())
}

/// Put one of them on her list. The files are asked for again here, so what the
/// window saw decides nothing. Answers with the id to download, which is the
/// one of her own line-up when it is the same file.
#[tauri::command]
pub async fn hub_add(repo: String, revision: String, quant: String) -> Result<String, String> {
    if cfg!(target_os = "android") { return Err(PC_ONLY.into()); }
    let size = sizes_of(&repo, &revision).await?.into_iter().find(|s| s.quant == quant).ok_or(NOT_THERE)?;
    if let Some(id) = known(&size) { return Ok(id.into()); }
    let about = hit(&ask(address(&format!("/{repo}/revision/{revision}"))?).await?).ok_or("She cannot think with that one.")?;
    add(Kept { id: id_of(&size), repo, revision, license: about.license, tools: about.tools, unguarded: about.unguarded, size })
}

fn add(kept: Kept) -> Result<String, String> {
    if !kept.sound() { return Err("That model could not be kept.".into()); }
    let id = kept.id.clone();
    let mut shelf = shelf();
    if shelf.books.iter().any(|b| !b.gone() && b.model.id == id) { return Ok(id); }
    let book = kept.book();
    shelf.books.push(book);
    save(&shelf).inspect_err(|_| book.gone.store(true, Ordering::SeqCst))?;
    Ok(id)
}

/// Take a brain the owner added off the list, with everything downloaded for it.
#[tauri::command]
pub fn hub_remove(app: AppHandle, downloads: State<'_, packs::Downloads>, id: String) -> Result<(), String> {
    let book = book(&id).ok_or("That model is not on this PC.")?;
    if crate::pc_models::active().id == book.model.id { return Err("She is using that one. Choose another brain first.".into()); }
    if downloads.active().is_some_and(|busy| packs_of(book).any(|p| p.id == busy)) { return Err("Pause the download first.".into()); }
    drop_book(&packs::root(&app)?, book)
}

fn packs_of(book: &'static Book) -> impl Iterator<Item = &'static Pack> { std::iter::once(&book.brain).chain(&book.eyes) }

fn drop_book(root: &Path, book: &'static Book) -> Result<(), String> {
    for pack in packs_of(book) { packs::remove(root, pack)?; }
    // Only when it is empty; anything the owner put there stays.
    let _ = std::fs::remove_dir(root.join(&book.brain.folder));
    book.gone.store(true, Ordering::SeqCst);
    save(&shelf())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// An answer of the search on 2026-12-23, shortened.
    fn entry(id: &str, change: impl FnOnce(&mut Value)) -> Value {
        let mut entry = json!({"id": id, "sha": "b750ec2299225e492f1bd27cab88a0a595fa848f", "gated": false, "private": false, "downloads": 162597,
            "tags": ["gguf", "mistral"], "pipeline_tag": "image-text-to-text", "cardData": {"license": "apache-2.0"},
            "gguf": {"total": 23_572_403_200u64, "architecture": "llama", "context_length": 131072, "chat_template": "{%- if tools %}…"}});
        change(&mut entry);
        entry
    }
    const MISTRAL: &str = "unsloth/Mistral-Small-3.2-24B-Instruct-2506-GGUF";

    #[test]
    fn a_model_she_can_talk_with_is_read_and_the_rest_left_out() {
        let good = hit(&entry(MISTRAL, |_| {})).unwrap();
        assert_eq!((good.name.as_str(), good.maker.as_str(), good.license.as_str()), ("Mistral Small 3.2 24B Instruct 2506", "unsloth", "apache-2.0"));
        assert!(good.tools && !good.unguarded && good.downloads == 162597);
        assert!(!hit(&entry(MISTRAL, |e| e["gguf"]["chat_template"] = json!("{{ messages }}"))).unwrap().tools);
        assert!(hit(&entry("a/Qwen3.5-9B-Uncensored-GGUF", |_| {})).unwrap().unguarded);
        assert_eq!(plain_name("mradermacher/Olmo-3.1-32B-Instruct-i1-GGUF"), "Olmo 3.1 32B Instruct");
        let out: [(&str, fn(&mut Value)); 12] = [
            ("needs an account", |e| e["gated"] = json!("manual")),
            ("another engine's", |e| e["gguf"]["architecture"] = json!("whisper")),
            ("a drafter", |e| e["gguf"]["architecture"] = json!("dflash")),
            ("no template", |e| { e["gguf"].as_object_mut().unwrap().remove("chat_template"); }),
            ("a small window", |e| e["gguf"]["context_length"] = json!(8192)),
            ("nothing known", |e| { e.as_object_mut().unwrap().remove("gguf"); }),
            ("for adults", |e| e["tags"] = json!(["gguf", "not-for-all-audiences"])),
            ("for adults by its name", |e| e["id"] = json!("someone/Literotica-Writer-26B-GGUF")),
            ("listens", |e| e["pipeline_tag"] = json!("automatic-speech-recognition")),
            ("no commit", |e| e["sha"] = json!("main")),
            ("a name that is a path", |e| e["id"] = json!("../../evil")),
            ("turns text into numbers", |e| e["id"] = json!("Qwen/Qwen3-Embedding-4B-GGUF")),
        ];
        for (why, change) in out { assert_eq!(hit(&entry(MISTRAL, change)), None, "{why}"); }
        assert_eq!(hit(&json!(null)), None);
    }

    #[test]
    fn the_list_of_kinds_belongs_to_the_engine_she_runs() {
        let runtime: Value = serde_json::from_str(include_str!("../runtime.json")).unwrap();
        assert_eq!(runtime["sources"][0]["version"], ENGINE, "read LLM_ARCH_NAMES of the new engine and bring KINDS up to date");
        assert!(["llama", "qwen35", "gemma4", "gpt-oss", "muse-glimmer", "qwen4exp"].into_iter().all(runs) && !["clip", "bert", "", "llama llama4"].into_iter().any(runs));
        for brain in [crate::pc_models::GLIMMER_ID, crate::pc_models::OWN_ID] {
            assert!(MIN_WINDOW >= (crate::context_plan::PC_CONTEXT_TOKENS + crate::thinking_room(brain)) as u64);
        }
    }

    fn file(path: &str, bytes: u64, sha: char) -> Value { json!({"type": "file", "path": path, "size": bytes, "lfs": {"oid": sha.to_string().repeat(64)}}) }

    #[test]
    fn a_page_offers_its_sizes_whole_and_with_eyes() {
        let tree = json!([
            {"type": "file", "path": "README.md", "size": 26892},
            file("M-24B-BF16.gguf", 47_000, 'a'), file("M-24B-Q8_0.gguf", 25_000, 'b'), file("M-24B-Q4_K_M.gguf", 14_000, 'c'),
            file("M-24B-UD-Q4_K_XL.gguf", 14_500, 'd'), file("mmproj-F16.gguf", 878, 'e'), file("mmproj-BF16.gguf", 870, 'f'),
            file("Q6_K/M-24B-Q6_K-00001-of-00002.gguf", 10_000, '1'), file("Q6_K/M-24B-Q6_K-00002-of-00002.gguf", 9_000, '2'),
            file("Q5_K_M/M-24B-Q5_K_M-00001-of-00002.gguf", 9_000, '3'), file("M-24B-Q3_K_M.gguf", 11_000, 'z'), file("../Q2_K.gguf", 1, '4'),
            file("imatrix-Q4_0.gguf", 10, '5'),
        ]);
        let found = sizes(&tree);
        assert_eq!(found.iter().map(|s| (s.quant.as_str(), s.files.len())).collect::<Vec<_>>(), [("Q4_K_M", 1), ("UD-Q4_K_XL", 1), ("Q6_K", 2), ("Q8_0", 1)],
            "half a model, one without a real checksum and one outside the page are not offered");
        assert!(found.iter().all(|s| s.eyes.as_ref().unwrap().path == "mmproj-F16.gguf"));
        assert_eq!(sizes(&json!({"error": "no"})), []);
        for (name, quant) in [("gpt-oss-20b-MXFP4", "MXFP4"), ("Phi-4-mini-instruct.IQ4_XS", "IQ4_XS"), ("Muse-Glimmer-1.5-30B-INT4-Q4_K", "INT4-Q4_K"), ("qwen3-8b-q4_k_m", "Q4_K_M")] {
            assert_eq!(quant_of(name).as_deref(), Some(quant));
        }
        assert_eq!(quant_of("Qwen3.5-9B-F16"), None);
    }

    #[test]
    fn an_address_or_a_page_name_is_looked_up_as_that_page() {
        for words in ["https://huggingface.co/unsloth/GLM-4.5-Air-GGUF", "huggingface.co/unsloth/GLM-4.5-Air-GGUF/tree/main?x=1", "unsloth/GLM-4.5-Air-GGUF"] {
            assert_eq!(page_in(words).as_deref(), Some("unsloth/GLM-4.5-Air-GGUF"));
        }
        for words in ["mistral", "a coding model", "https://example.com/a", "../..", "and/or this"] { assert!(page_in(words).is_none_or(|p| !p.contains("..")), "{words}"); }
        assert_eq!(page_in("mistral small"), None);
    }

    #[test]
    fn an_added_brain_is_kept_checked_and_taken_away_again() {
        let root = std::env::temp_dir().join(format!("athena-hub-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(root.join("models")).unwrap();
        open(root.clone());
        let sha = |c: char| c.to_string().repeat(64);
        let size = Size { quant: "Q4_K_M".into(), files: vec![HubFile { path: "sub dir/Tiny-Q4_K_M.gguf".into(), bytes: 8, sha256: sha('9') }],
            eyes: Some(HubFile { path: "mmproj-F16.gguf".into(), bytes: 4, sha256: sha('8') }) };
        let kept = Kept { id: id_of(&size), repo: "someone/Tiny-1B-GGUF".into(), revision: "b750ec2299225e492f1bd27cab88a0a595fa848f".into(), license: "mit".into(), tools: true, unguarded: false, size };
        let id = add(kept.clone()).unwrap();
        assert_eq!((id.as_str(), add(kept.clone()).unwrap().as_str(), books().len()), ("hub-999999999999", "hub-999999999999", 1), "the same file is one brain");
        let book = book(&id).unwrap();
        assert_eq!(book.brain.files[0].url, "https://huggingface.co/someone/Tiny-1B-GGUF/resolve/b750ec2299225e492f1bd27cab88a0a595fa848f/sub%20dir/Tiny-Q4_K_M.gguf");
        assert_eq!((book.brain.files[0].name.as_str(), book.brain.folder.as_str(), book.model.display), ("Tiny-Q4_K_M.gguf", "models/hub/hub-999999999999", "Tiny 1B (someone Q4_K_M)"));
        assert_eq!(packs().iter().map(|p| p.kind.as_str()).collect::<Vec<_>>(), ["model", "vision"]);
        // It can be chosen like the rest, by a grown-up only.
        use crate::pc_models::{at, find, may_answer, owner_file, views, Choice};
        let place = find(&id).unwrap();
        assert_eq!((at(place).id, crate::wire_name(&id)), (id.as_str(), "own-local"));
        assert!(!may_answer(&id, true));
        let here = || views(&Choice::default(), &root.join("models")).into_iter().find(|v| v.id == id).map(|v| (v.source, v.hub.is_some()));
        assert_eq!(here(), Some(("missing", true)));
        let folder = root.join("models/hub").join(&id);
        std::fs::create_dir_all(&folder).unwrap();
        std::fs::write(folder.join("Tiny-Q4_K_M.gguf"), b"GGUF1234").unwrap();
        assert_eq!((here(), owner_file(at(place), &Choice::default(), &root.join("models"))), (Some(("owner_file", true)), Some(folder.join("Tiny-Q4_K_M.gguf"))));
        // After a restart it is there again; a line somebody changed is not.
        open(root.clone());
        assert_eq!(find(&id), Some(place));
        let text = std::fs::read_to_string(root.join(FILE)).unwrap();
        for (from, to) in [("someone/Tiny", "someone/../Tiny"), ("sub dir/", "../../"), ("b750ec", "main"), ("hub-9", "hub-8")] {
            std::fs::write(root.join(FILE), text.replacen(from, to, 1)).unwrap();
            open(root.clone());
            assert_eq!(books().len(), 0, "{to}");
        }
        std::fs::write(root.join(FILE), &text).unwrap();
        open(root.clone());
        drop_book(&root, super::book(&id).unwrap()).unwrap();
        assert!(!folder.exists() && find(&id).is_none() && at(place).bundled);
        open(root.clone());
        assert_eq!(books().len(), 0);
        let _ = std::fs::remove_dir_all(&root);
    }

    /// The real thing: `cargo test --lib hub_live -- --ignored --nocapture`.
    /// WORDS=… looks for something else.
    #[tokio::test]
    #[ignore = "asks Hugging Face"]
    async fn hub_live() {
        let words = std::env::var("WORDS").unwrap_or("smollm3".into());
        // As the window hears it: tests/models-page-browser.mjs shows such answers.
        let found = hub_search(words).await.unwrap();
        println!("FOUND {}", serde_json::to_string(&found).unwrap());
        for hit in found.hits.iter().take(12) {
            println!("SIZES {} {}", hit.repo, serde_json::to_string(&hub_sizes(hit.repo.clone(), hit.revision.clone()).await.unwrap()).unwrap());
        }
    }

    /// A small one from the search to her engine's folder, with the app's own code:
    /// `WORDS=unsloth/Qwen3-0.6B-GGUF INTO=/tmp/hub-try cargo test --lib hub_fetches -- --ignored --nocapture`.
    #[tokio::test]
    #[ignore = "downloads a model"]
    async fn hub_fetches() {
        let root = PathBuf::from(std::env::var("INTO").expect("INTO"));
        open(root.clone());
        let found = look(&std::env::var("WORDS").expect("WORDS")).await.unwrap();
        let hit = &found.hits[0];
        let id = hub_add(hit.repo.clone(), hit.revision.clone(), "Q4_K_M".into()).await.unwrap();
        let brain = &book(&id).unwrap().brain;
        assert!(packs::download(&packs::client().unwrap(), &root, brain, &Default::default(), |_| {}).await.is_ok());
        println!("HERE {}", packs::brain_file(&root, brain).unwrap().display());
        // After a restart it is there again.
        open(root);
        assert!(crate::pc_models::find(&id).is_some());
    }
}
