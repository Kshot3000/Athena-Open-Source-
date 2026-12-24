//! OFFLINE-1: Wikipedia on this device, read and searched with no internet.
//!
//! The text is Wikimedia's own published file (packs.json), downloaded once
//! at the owner's press: one small file in Simple English, or the 86 files of
//! the full English Wikipedia (wiki_cuts.rs, wiki_pages.rs). The search index is built from it here and can be
//! rebuilt at any time. Nothing in this module goes online.

use crate::wiki_cuts::Cuts;
use parquet::column::reader::ColumnReader;
use parquet::file::reader::{FileReader, RowGroupReader, SerializedFileReader};
use rayon::prelude::*;
use serde::Serialize;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use tantivy::collector::TopDocs;
use tantivy::query::{BooleanQuery, BoostQuery, ConstScoreQuery, Occur, Query, TermQuery};
use tantivy::schema::{Field, IndexRecordOption, Schema, TextFieldIndexing, TextOptions, Value, FAST, STORED, STRING};
use tantivy::tokenizer::{AsciiFoldingFilter, Language, LowerCaser, RemoveLongFilter, SimpleTokenizer, Stemmer, TextAnalyzer};
use tantivy::{Index, IndexReader, TantivyDocument, Term};

/// Raised when the index is built differently, so an old one is rebuilt.
const SHAPE: &str = "3";
const WORDS: &str = "athena";
/// How much of an article counts as its opening.
const LEAD: usize = 600;

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Hit { pub id: u64, pub title: String, pub snippet: String }
#[derive(Clone, Debug, Serialize)]
pub struct Article { pub id: u64, pub title: String, pub url: String, pub text: String }
/// What an answer may rest on: the opening and the passages that match.
#[derive(Clone, Debug, Serialize)]
pub struct Passage { pub id: u64, pub title: String, pub url: String, pub text: String }

struct Fields { key: Field, title: Field, lead: Field, body: Field, name: Field, row: Field, size: Field }

fn schema() -> (Schema, Fields) {
    let mut s = Schema::builder();
    let words = |option| TextOptions::default().set_indexing_options(TextFieldIndexing::default().set_tokenizer(WORDS).set_index_option(option));
    let fields = Fields {
        key: s.add_text_field("key", STRING),
        title: s.add_text_field("title", words(IndexRecordOption::WithFreqs)),
        lead: s.add_text_field("lead", words(IndexRecordOption::WithFreqs) | STORED),
        body: s.add_text_field("body", words(IndexRecordOption::WithFreqs)),
        name: s.add_text_field("name", STORED),
        row: s.add_u64_field("row", STORED),
        size: s.add_u64_field("size", FAST),
    };
    (s.build(), fields)
}

fn analyzer() -> TextAnalyzer {
    TextAnalyzer::builder(SimpleTokenizer::default()).filter(RemoveLongFilter::limit(40)).filter(LowerCaser)
        .filter(AsciiFoldingFilter).filter(Stemmer::new(Language::English)).build()
}

fn tokens(text: &str) -> Vec<String> {
    let mut analyzer = analyzer();
    let mut stream = analyzer.token_stream(text);
    let mut out: Vec<String> = vec![];
    stream.process(&mut |t| out.push(t.text.clone()));
    out
}

/// A title as it is compared: no case, accents or punctuation.
fn key(title: &str) -> String {
    let mut plain = TextAnalyzer::builder(SimpleTokenizer::default()).filter(LowerCaser).filter(AsciiFoldingFilter).build();
    let mut stream = plain.token_stream(title);
    let mut out: Vec<String> = vec![];
    stream.process(&mut |t| out.push(t.text.clone()));
    out.join(" ")
}

/// One of Wikimedia's files: a row for each article, in groups.
struct Volume { file: SerializedFileReader<Cuts>, starts: Vec<u64>, count: u64, full: bool }

impl Volume {
    fn open(at: &Place) -> Result<Self, String> {
        let bad = |_| "The Wikipedia file is damaged. Remove it and download it again.".to_string();
        let cuts = if at.whole > 0 { Cuts::open(&at.path, at.whole, at.footer)?.0 } else { Cuts::plain(&at.path).map_err(|_| "The Wikipedia file could not be opened.")? };
        let file = SerializedFileReader::new(cuts).map_err(bad)?;
        let (mut starts, mut count) = (vec![], 0);
        for group in file.metadata().row_groups() { starts.push(count); count += group.num_rows() as u64; }
        Ok(Self { file, starts, count, full: at.whole > 0 })
    }
    /// One column of a group: `most` cells from `skip` on.
    fn cells(&self, group: &dyn RowGroupReader, name: &str, skip: usize, most: usize) -> Result<Vec<String>, String> {
        let broken = |e: parquet::errors::ParquetError| format!("The Wikipedia file could not be read: {e}");
        let odd = || "The Wikipedia file is not the one Athena knows.".to_string();
        let at = group.metadata().columns().iter().position(|c| c.column_path().string() == name).ok_or_else(odd)?;
        let ColumnReader::ByteArrayColumnReader(mut reader) = group.get_column_reader(at).map_err(broken)? else { return Err(odd()); };
        if skip > 0 { reader.skip_records(skip).map_err(broken)?; }
        let optional = group.metadata().column(at).column_descr().max_def_level() > 0;
        let (mut there, mut values) = (vec![], vec![]);
        while if optional { there.len() } else { values.len() } < most {
            let left = most - if optional { there.len() } else { values.len() };
            if reader.read_records(left, optional.then_some(&mut there), None, &mut values).map_err(broken)?.0 == 0 { break; }
        }
        let mut values = values.into_iter().map(|v| String::from_utf8_lossy(v.data()).into_owned());
        Ok(if optional { there.into_iter().map(|d| if d > 0 { values.next().unwrap_or_default() } else { String::new() }).collect() } else { values.collect() })
    }
    /// Articles of one group; their ids count from the start of this file.
    fn articles(&self, group: usize, skip: usize, most: usize) -> Result<Vec<Article>, String> {
        let from = self.starts[group] + skip as u64;
        let group = self.file.get_row_group(group).map_err(|e| format!("The Wikipedia file could not be read: {e}"))?;
        let column = |name| self.cells(group.as_ref(), name, skip, most);
        let texts: Vec<String> = if self.full {
            let (sections, facts, tables) = (column("sections")?, column("infoboxes")?, column("tables")?);
            sections.iter().zip(&facts).zip(&tables).map(|((s, f), t)| crate::wiki_pages::text(s, f, t)).collect()
        } else { column("text")?.iter().map(|t| clean(t)).collect() };
        let titles = column(if self.full { "name" } else { "title" })?;
        Ok(titles.into_iter().zip(column("url")?).zip(texts).enumerate().map(|(n, ((title, url), text))| Article { id: from + n as u64, title, url, text }).collect())
    }
}

/// Where a file lies. `whole` and `footer` are for one kept in stretches.
#[derive(Clone, Debug)]
pub struct Place { pub path: PathBuf, pub whole: u64, pub footer: u64, pub rows: u64 }

/// All files of one Wikipedia. The one read last stays open.
pub struct Book { places: Vec<Place>, starts: Vec<u64>, count: u64, open: Mutex<Option<(usize, Arc<Volume>)>> }

impl Book {
    /// Wikimedia's files hold some articles twice, in an older and a newer
    /// state. These are the rows to pass over, in order.
    fn doubles(&self) -> Result<Vec<u64>, String> {
        if self.places.len() < 2 { return Ok(vec![]); }
        let mut names: Vec<(u64, u64)> = (0..self.places.len()).into_par_iter().map(|n| -> Result<Vec<(u64, u64)>, String> {
            let volume = Volume::open(&self.places[n])?;
            let mut names = Vec::with_capacity(volume.count as usize);
            for (group, start) in volume.starts.iter().enumerate() {
                let group = volume.file.get_row_group(group).map_err(|e| format!("The Wikipedia file could not be read: {e}"))?;
                for (row, name) in volume.cells(group.as_ref(), "name", 0, usize::MAX)?.iter().enumerate() {
                    let mut hash = std::hash::DefaultHasher::new();
                    name.hash(&mut hash);
                    names.push((hash.finish(), self.starts[n] + start + row as u64));
                }
            }
            Ok(names)
        }).collect::<Result<Vec<_>, _>>()?.concat();
        names.par_sort_unstable();
        let mut doubles: Vec<u64> = names.windows(2).filter(|w| w[0].0 == w[1].0).map(|w| w[0].1).collect();
        doubles.sort_unstable();
        Ok(doubles)
    }
    pub fn open(places: &[Place]) -> Result<Self, String> {
        let (mut starts, mut count, mut open) = (vec![], 0, None);
        for (n, place) in places.iter().enumerate() {
            starts.push(count);
            count += if place.rows > 0 { place.rows } else { let volume = Arc::new(Volume::open(place)?); let rows = volume.count; open = Some((n, volume)); rows };
        }
        Ok(Self { places: places.to_vec(), starts, count, open: Mutex::new(open) })
    }
    fn volume(&self, n: usize) -> Result<Arc<Volume>, String> {
        let mut open = self.open.lock().map_err(|_| "Restart Athena to read Wikipedia.")?;
        if let Some((_, volume)) = open.as_ref().filter(|(at, _)| *at == n) { return Ok(volume.clone()); }
        let volume = Arc::new(Volume::open(&self.places[n])?);
        *open = Some((n, volume.clone()));
        Ok(volume)
    }
    pub fn article(&self, id: u64) -> Result<Article, String> {
        if id >= self.count { return Err("There is no such article.".into()); }
        let n = self.starts.partition_point(|s| *s <= id) - 1;
        let (volume, at) = (self.volume(n)?, id - self.starts[n]);
        let group = volume.starts.partition_point(|s| *s <= at) - 1;
        let found = volume.articles(group, (at - volume.starts[group]) as usize, 1)?.pop().ok_or("There is no such article.")?;
        Ok(Article { id, ..found })
    }
}

/// Wikimedia's text still holds a few bits of page code, such as footnotes.
fn clean(text: &str) -> String {
    static CODE: std::sync::OnceLock<regex::Regex> = std::sync::OnceLock::new();
    if !text.contains('<') { return text.to_string(); }
    let code = CODE.get_or_init(|| regex::Regex::new(r"(?is)<ref\b[^>]*/>|<ref\b[^>]*>.*?</ref>|</?(?:ref|br|small|sup|sub|div|span|center|nowiki|gallery|b|i|u|p)\b[^>]*>").unwrap());
    code.replace_all(text, "").into_owned()
}

/// The start of a text, cut at the end of a sentence or a word.
fn opening(text: &str, most: usize) -> &str {
    if text.len() <= most { return text.trim(); }
    let mut end = most;
    while !text.is_char_boundary(end) { end -= 1; }
    let cut = &text[..end];
    let stop = cut.rfind(". ").map(|i| i + 1).filter(|i| *i > most / 2).or_else(|| cut.rfind(char::is_whitespace)).unwrap_or(end);
    cut[..stop].trim()
}

/// Build the index beside the files. It gets its name only when whole. What
/// a closed app left half done is taken up again after its last whole file.
/// Progress is in bytes read, because some files hold far more articles.
pub fn build(places: &[Place], index: &Path, mut progress: impl FnMut(u64, u64) -> bool) -> Result<(), String> {
    let failed = |e: tantivy::TantivyError| format!("Wikipedia could not be made searchable: {e}");
    let unwritable = |_| "Athena's data folder is not writable.".to_string();
    let book = Book::open(places)?;
    let part = index.with_extension("part");
    let half = std::fs::read_to_string(part.join("begun")).is_ok_and(|s| s == SHAPE).then(|| Index::open_in_dir(&part).ok()).flatten();
    let made = match half { Some(half) => half, None => {
        let _ = std::fs::remove_dir_all(&part);
        std::fs::create_dir_all(&part).map_err(unwritable)?;
        let made = Index::create_in_dir(&part, schema().0).map_err(failed)?;
        std::fs::write(part.join("begun"), SHAPE).map_err(unwritable)?;
        made
    } };
    let f = schema().1;
    made.tokenizers().register(WORDS, analyzer());
    let begun: usize = made.load_metas().map_err(failed)?.payload.and_then(|p| p.parse().ok()).unwrap_or(0);
    // One core stays free for whoever uses the PC meanwhile.
    let cores = std::thread::available_parallelism().map_or(2, |n| n.get());
    let threads = if places.len() > 1 { (cores - 1).clamp(1, 6) } else { cores.clamp(1, 4) };
    let each = if places.len() > 1 { 120_000_000 } else { 40_000_000 };
    let mut writer = made.writer_with_num_threads::<TantivyDocument>(threads, threads * each).map_err(failed)?;
    let sizes: Vec<u64> = places.iter().map(|p| std::fs::metadata(&p.path).map_or(0, |m| m.len())).collect();
    let all = sizes.iter().sum();
    let readers = rayon::ThreadPoolBuilder::new().num_threads(threads).build().map_err(|_| "Wikipedia could not be made searchable.")?;
    let doubles = readers.install(|| book.doubles())?;
    for n in begun..places.len() {
        let (volume, start) = (Volume::open(&places[n])?, book.starts[n]);
        let groups: Vec<usize> = (0..volume.starts.len()).collect();
        for some in groups.chunks(threads) {
            readers.install(|| some.par_iter().try_for_each(|group| -> Result<(), String> {
                for a in volume.articles(*group, 0, usize::MAX)? {
                    if doubles.binary_search(&(start + a.id)).is_ok() { continue; }
                    let mut doc = TantivyDocument::new();
                    doc.add_text(f.key, key(&a.title));
                    doc.add_text(f.title, &a.title);
                    doc.add_text(f.name, &a.title);
                    doc.add_text(f.lead, opening(&a.text, LEAD));
                    doc.add_text(f.body, &a.text);
                    doc.add_u64(f.row, start + a.id);
                    doc.add_u64(f.size, a.text.len() as u64);
                    writer.add_document(doc).map_err(failed)?;
                }
                Ok(())
            }))?;
            let done = sizes[..n].iter().sum::<u64>() + sizes[n] * (some[some.len() - 1] as u64 + 1) / groups.len() as u64;
            if !progress(done, all) { drop(writer); drop(made); let _ = std::fs::remove_dir_all(&part); return Err("Stopped.".into()); }
        }
        let mut whole = writer.prepare_commit().map_err(failed)?;
        whole.set_payload(&(n + 1).to_string());
        whole.commit().map_err(failed)?;
    }
    writer.wait_merging_threads().map_err(failed)?;
    drop(made);
    std::fs::write(part.join("shape"), SHAPE).map_err(unwritable)?;
    let _ = std::fs::remove_dir_all(index);
    std::fs::rename(&part, index).map_err(unwritable)
}

pub fn indexed(index: &Path) -> bool { std::fs::read_to_string(index.join("shape")).is_ok_and(|s| s == SHAPE) }

/// Words that ask, and say nothing about what is asked.
const ASKING: [&str; 62] = ["a", "an", "the", "is", "are", "was", "were", "be", "been", "do", "does", "did", "of", "in", "on", "at", "to", "for", "from", "by", "with", "and", "or", "it", "its", "that", "this", "there", "as",
    "who", "what", "whats", "when", "where", "which", "why", "how", "whose", "me", "my", "i", "you", "your", "we", "can", "could", "would", "will", "please", "tell", "about", "explain", "describe", "know", "give", "s", "has", "have", "had", "many", "much", "wikipedia"];

/// Short forms people type, as the article titles write them.
const SHORT: [(&str, &str); 9] = [("ww1", "world war i"), ("wwi", "world war i"), ("ww2", "world war ii"), ("wwii", "world war ii"), ("world war 1", "world war i"), ("world war one", "world war i"), ("world war 2", "world war ii"), ("world war two", "world war ii"), ("usa", "united states")];

fn asked(question: &str) -> (String, Vec<String>) {
    let mut plain = format!(" {} ", key(question));
    for (short, long) in SHORT { plain = plain.replace(&format!(" {short} "), &format!(" {long} ")); }
    let plain = plain.trim().to_string();
    let kept: Vec<&str> = plain.split(' ').filter(|w| !w.is_empty() && !ASKING.contains(w)).collect();
    // "who was ..." leaves the subject: what remains after the asking words in front.
    let words: Vec<&str> = plain.split(' ').collect();
    let from = words.iter().position(|w| !ASKING.contains(w)).unwrap_or(0);
    let to = words.iter().rposition(|w| !ASKING.contains(w)).map_or(words.len(), |i| i + 1);
    let mut terms = tokens(&if kept.is_empty() { plain.clone() } else { kept.join(" ") });
    let mut seen = std::collections::HashSet::new();
    terms.retain(|t| seen.insert(t.clone()));
    (words[from.min(to)..to].join(" "), terms)
}

/// How much each sign counts when articles are put in order.
#[derive(Clone, Copy, Debug)]
struct Weights {
    exact: f32, title: f32, opening: f32, body: f32,
    /// A longer article is more often the one that was meant: how much more,
    /// and up to which length.
    longer: f32, longest: u64,
    /// For each word of the title that was not asked.
    extra: f32,
    /// For holding a word of the question at all, by how rare the word is.
    cover: f32,
    /// How many articles are compared closely.
    wide: usize,
}
// Set by trying them on 58 real questions (real_wikipedia below).
const SMALL: Weights = Weights { exact: 3.0, title: 0.8, opening: 1.6, body: 0.3, longer: 0.25, longest: 20_000, extra: 0.05, cover: 0.0, wide: 60 };
// And these on those questions and 36 more, in the full one.
const FULL: Weights = Weights { exact: 8.0, title: 0.5, opening: 0.8, body: 0.8, longer: 0.5, longest: 60_000, extra: 0.1, cover: 1.5, wide: 80 };

/// How well a title and opening fit the question: the share of its words they
/// hold. A title that says more than was asked is about something narrower.
fn closeness(terms: &[String], rare: &[f32], title: &str, lead: &str, extra_word: f32) -> f32 {
    let (title, words) = (tokens(title), tokens(lead));
    let held = terms.iter().zip(rare).filter(|(t, _)| title.contains(t) || words.contains(t)).map(|(_, r)| r).sum::<f32>() / rare.iter().sum::<f32>();
    let extra = title.iter().filter(|t| !terms.contains(t)).count() as f32;
    (0.55 + 0.45 * held) / (1.0 + extra_word * extra)
}

pub struct Library { book: Book, reader: IndexReader, fields: Fields, weights: Weights }

impl Library {
    pub fn open(book: &[Place], index: &Path) -> Result<Self, String> {
        let failed = |_| "Wikipedia needs to be made searchable again.".to_string();
        let found = Index::open_in_dir(index).map_err(failed)?;
        found.tokenizers().register(WORDS, analyzer());
        Ok(Self { book: Book::open(book)?, reader: found.reader().map_err(failed)?, fields: schema().1, weights: if book.len() > 1 { FULL } else { SMALL } })
    }
    pub fn count(&self) -> u64 { self.reader.searcher().num_docs() }
    pub fn article(&self, id: u64) -> Result<Article, String> { self.book.article(id) }

    /// Best articles first, each with its opening.
    fn find(&self, question: &str, most: usize) -> Result<Vec<(u64, String, String)>, String> {
        let failed = |e: tantivy::TantivyError| format!("Wikipedia could not be searched: {e}");
        let (subject, terms) = asked(question);
        if terms.is_empty() { return Ok(vec![]); }
        let (f, w) = (&self.fields, self.weights);
        let word = |field, text: &str, boost| -> Box<dyn Query> {
            Box::new(BoostQuery::new(Box::new(TermQuery::new(Term::from_field_text(field, text), IndexRecordOption::WithFreqs)), boost))
        };
        let mut parts: Vec<(Occur, Box<dyn Query>)> = vec![(Occur::Should, word(f.key, &subject, w.exact))];
        let searcher = self.reader.searcher();
        let all = searcher.num_docs() as f32;
        // How rare each word is. The small Wikipedia was tried with all alike.
        let rare: Vec<f32> = terms.iter().map(|t| if w.cover > 0.0 { (1.0 + all / (1.0 + searcher.doc_freq(&Term::from_field_text(f.body, t)).unwrap_or(0) as f32)).ln() } else { 1.0 }).collect();
        if w.cover > 0.0 { for (t, r) in terms.iter().zip(&rare) { parts.push((Occur::Should, Box::new(ConstScoreQuery::new(Box::new(TermQuery::new(Term::from_field_text(f.body, t), IndexRecordOption::Basic)), w.cover * r)))); } }
        for t in &terms { for (field, boost) in [(f.title, w.title), (f.lead, w.opening), (f.body, w.body)] { parts.push((Occur::Should, word(field, t, boost))); } }
        let ranked = TopDocs::with_limit(w.wide.max(most)).tweak_score(move |segment: &tantivy::SegmentReader| {
            let sizes = segment.fast_fields().u64("size").map(|c| c.first_or_default_col(0)).ok();
            move |doc: tantivy::DocId, score: f32| {
                let size = sizes.as_ref().map_or(0, |s: &Arc<dyn tantivy::columnar::ColumnValues<u64>>| s.get_val(doc));
                score * (0.55 + w.longer * ((size.min(w.longest) as f32 + 60.0) / 60.0).ln())
            }
        });
        let mut found = searcher.search(&BooleanQuery::new(parts), &ranked).map_err(failed)?.into_iter().map(|(score, at)| {
            let doc: TantivyDocument = searcher.doc(at).map_err(failed)?;
            let text = |field| doc.get_first(field).and_then(|v| v.as_str()).unwrap_or("").to_string();
            let (title, lead) = (text(f.name), text(f.lead));
            Ok((score * closeness(&terms, &rare, &title, &lead, w.extra), doc.get_first(f.row).and_then(|v| v.as_u64()).unwrap_or(u64::MAX), title, lead))
        }).collect::<Result<Vec<_>, String>>()?;
        found.sort_by(|a, b| b.0.total_cmp(&a.0));
        found.truncate(most);
        Ok(found.into_iter().map(|(_, id, title, lead)| (id, title, lead)).collect())
    }

    pub fn search(&self, question: &str, most: usize) -> Result<Vec<Hit>, String> {
        Ok(self.find(question, most)?.into_iter().map(|(id, title, lead)| Hit { id, title, snippet: opening(&lead, 180).replace('\n', " ") }).collect())
    }

    /// The passages that answer best, for the model to read.
    pub fn passages(&self, question: &str, most: usize, each: usize) -> Result<Vec<Passage>, String> {
        let (_, terms) = asked(question);
        self.find(question, most)?.into_iter().map(|(id, title, _)| {
            let a = self.article(id)?;
            Ok(Passage { id, title, url: a.url.clone(), text: matching(&a.text, &terms, each) })
        }).collect()
    }
}

/// The opening, then the paragraphs that hold most of the asked words, in
/// the order of the article.
fn matching(text: &str, terms: &[String], most: usize) -> String {
    let first = opening(text, most / 2);
    let rest = &text[first.len().min(text.len())..];
    let mut scored: Vec<(usize, usize, &str)> = rest.char_indices().next().map(|_| rest).into_iter().flat_map(|r| r.split('\n')).map(str::trim)
        .filter(|p| p.len() > 60).enumerate().map(|(i, p)| { let have: std::collections::HashSet<_> = tokens(p).into_iter().collect(); (terms.iter().filter(|t| have.contains(*t)).count(), i, p) })
        .filter(|(n, ..)| *n > 0).collect();
    scored.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
    let mut left = most.saturating_sub(first.len());
    let mut picked: Vec<(usize, &str)> = vec![];
    for (_, i, p) in scored { if left < 120 { break; } let cut = opening(p, left.min(700)); left -= cut.len().min(left); picked.push((i, cut)); }
    picked.sort_by_key(|(i, _)| *i);
    std::iter::once(first).chain(picked.into_iter().map(|(_, p)| p)).filter(|p| !p.is_empty()).collect::<Vec<_>>().join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    use parquet::data_type::{ByteArray, ByteArrayType};
    use parquet::file::{properties::WriterProperties, writer::SerializedFileWriter};

    const PAGES: [(&str, &str); 6] = [
        ("Canberra", "Canberra is the capital city of Australia. It has a lake.\n\nHistory \nThe design was won in a competition by an architect from Chicago, Walter Burley Griffin, in 1912."),
        ("Australia", "Australia is a country and a continent. Its largest city is Sydney.\n\nAnimals \nKangaroos and koalas are found only here and nowhere else in the wild on Earth."),
        ("Mercury (planet)", "Mercury is the planet closest to the Sun."), ("Ada Lovelace", "Ada Lovelace wrote the first computer program, for a machine that was never built."),
        ("World War II", "World War II was a war fought from 1939 to 1945."), ("Caf\u{e9}", "A caf\u{e9} sells coffee."),
    ];

    struct Folder(PathBuf);
    impl Folder { fn new() -> Self { let path = std::env::temp_dir().join(format!("athena-wiki-{}", uuid::Uuid::new_v4())); std::fs::create_dir_all(&path).unwrap(); Self(path) } }
    impl Drop for Folder { fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); } }

    /// A small book in the shape of Wikimedia's file, two rows to a group.
    fn book(folder: &Path) -> Vec<Place> {
        let schema = parquet::schema::parser::parse_message_type("message schema { optional binary id (UTF8); optional binary url (UTF8); optional binary title (UTF8); optional binary text (UTF8); }").unwrap();
        let path = folder.join("book.parquet");
        let mut file = SerializedFileWriter::new(std::fs::File::create(&path).unwrap(), Arc::new(schema), Arc::new(WriterProperties::builder().build())).unwrap();
        for pages in PAGES.chunks(2) {
            let mut group = file.next_row_group().unwrap();
            for column in 0..4 {
                let cells: Vec<ByteArray> = pages.iter().map(|(title, text)| match column { 0 => "1".into(), 1 => format!("https://simple.wikipedia.org/wiki/{title}").as_str().into(), 2 => (*title).into(), _ => (*text).into() }).collect();
                let mut to = group.next_column().unwrap().unwrap();
                to.typed::<ByteArrayType>().write_batch(&cells, Some(&vec![1; cells.len()]), None).unwrap();
                to.close().unwrap();
            }
            group.close().unwrap();
        }
        file.close().unwrap();
        vec![Place { path, whole: 0, footer: 0, rows: 0 }]
    }

    #[test]
    fn a_question_finds_its_article_and_the_words_that_answer() {
        let folder = Folder::new();
        let (path, index) = (book(&folder.0), folder.0.join("search"));
        assert!(!indexed(&index));
        let mut steps = vec![];
        build(&path, &index, |done, total| { steps.push((done, total)); true }).unwrap();
        assert!(steps.is_sorted() && steps.last().is_some_and(|(done, all)| done == all && *all > 6));
        assert!(indexed(&index) && !index.with_extension("part").exists());
        let l = Library::open(&path, &index).unwrap();
        assert_eq!(l.count(), 6);
        for (question, title) in [("What is the capital of Australia?", "Canberra"), ("tell me about ada lovelace", "Ada Lovelace"), ("when did ww2 end", "World War II"), ("cafe", "Caf\u{e9}"), ("which planet is closest to the sun", "Mercury (planet)")] {
            assert_eq!(l.search(question, 3).unwrap()[0].title, title, "{question}");
        }
        let found = l.passages("who designed Canberra, the architect", 1, 400).unwrap();
        assert!(found[0].text.starts_with("Canberra is the capital") && found[0].text.contains("Walter Burley Griffin"), "{}", found[0].text);
        assert_eq!(found[0].url, "https://simple.wikipedia.org/wiki/Canberra");
        for (id, (title, text)) in PAGES.iter().enumerate() { let a = l.article(id as u64).unwrap(); assert_eq!((a.title.as_str(), a.text.as_str()), (*title, *text)); }
        assert!(l.article(6).is_err());
        assert!(l.search("", 3).unwrap().is_empty() && l.search("???", 3).unwrap().is_empty() && l.search("zzxqy", 3).unwrap().is_empty());
    }

    #[test]
    fn the_full_wikipedia_is_read_from_its_stretches_and_taken_up_again() {
        let folder = Folder::new();
        let page = |words: &str| format!(r#"[{{"type":"section","name":"Abstract","has_parts":[{{"type":"paragraph","value":"{words}"}}]}}]"#);
        let words = [page("Canberra is the capital city of Australia."), page("Mars is the fourth planet."), page("The Eiffel Tower is in Paris."), page("Ada Lovelace wrote a program.")];
        let newer = page("Mars is the fourth planet from the Sun.");
        let height = r#"[{"type":"infobox","has_parts":[{"type":"field","name":"Height","value":"330 m"}]}]"#;
        let files = [vec![["Canberra", &words[0], "", ""], ["Mars", &words[1], "", ""], ["Eiffel Tower", &words[2], height, ""]], vec![["Ada Lovelace", &words[3], "", ""], ["Mars", &newer, "", ""]]];
        let places: Vec<Place> = files.iter().enumerate().map(|(n, articles)| {
            let (part, f) = crate::wiki_cuts::tests::kept(&crate::wiki_cuts::tests::wikimedia(articles), &format!("en-0{n}.wiki"), "https://x/");
            let path = folder.0.join(&f.name);
            std::fs::write(&path, part).unwrap();
            Place { path, whole: f.whole, footer: f.footer, rows: f.rows }
        }).collect();
        let index = folder.0.join("search");
        // The app is closed while the second file is read: the first is kept.
        let second = std::fs::read(&places[1].path).unwrap();
        std::fs::write(&places[1].path, &second[..second.len() - 9]).unwrap();
        assert!(build(&places, &index, |_, _| true).is_err());
        std::fs::write(&places[1].path, second).unwrap();
        let mut steps = vec![];
        build(&places, &index, |done, total| { steps.push((done, total)); true }).unwrap();
        assert!(steps.len() == 1 && steps[0].0 == steps[0].1, "only what was missing is read again");
        let l = Library::open(&places, &index).unwrap();
        assert_eq!(l.count(), 4);
        let tower = l.article(2).unwrap();
        assert_eq!((tower.id, tower.title.as_str(), tower.url.as_str(), tower.text.as_str()), (2, "Eiffel Tower", "https://en.wikipedia.org/wiki/Eiffel_Tower", "The Eiffel Tower is in Paris.\n\nQuick facts\nHeight: 330 m"));
        for (question, title) in [("how high is the Eiffel Tower", "Eiffel Tower"), ("who was Ada Lovelace", "Ada Lovelace"), ("capital of Australia", "Canberra")] { assert_eq!(l.search(question, 3).unwrap()[0].title, title); }
        assert_eq!(l.article(3).unwrap().title, "Ada Lovelace");
        // An article that came twice is found once, in its newer state.
        assert_eq!(l.search("mars", 5).unwrap().iter().map(|h| h.id).collect::<Vec<_>>(), [4]);
    }

    #[test]
    fn a_stopped_or_damaged_build_leaves_nothing_behind() {
        let folder = Folder::new();
        let (path, index) = (book(&folder.0), folder.0.join("search"));
        assert_eq!(build(&path, &index, |_, _| false).unwrap_err(), "Stopped.");
        assert!(!index.exists() && !index.with_extension("part").exists());
        std::fs::write(&path[0].path, b"not a book").unwrap();
        assert!(build(&path, &index, |_, _| true).unwrap_err().contains("damaged"));
        assert!(!indexed(&index));
    }

    #[test]
    fn an_opening_ends_at_a_sentence_and_never_inside_a_letter() {
        assert_eq!(opening("One two. Three four five.", 12), "One two.");
        assert_eq!(opening("\u{e9}\u{e9}\u{e9} \u{e9}\u{e9}\u{e9}", 9), "\u{e9}\u{e9}\u{e9}");
        assert_eq!(opening("short", 100), "short");
        assert_eq!(clean("Holes.<ref name=\"a\">Wald, 1992</ref> They<br/> are x < y wide.<ref name=\"a\" />"), "Holes. They are x < y wide.");
    }

    /// Against Wikimedia's real file:
    /// ATHENA_WIKI=/path/simple.parquet (or the folder wikipedia-full) cargo test --release --lib real_wikipedia -- --ignored --nocapture
    #[test]
    #[ignore]
    fn real_wikipedia() {
        let book = PathBuf::from(std::env::var("ATHENA_WIKI").unwrap());
        // A folder is the full English Wikipedia, a file the small one.
        let full = book.is_dir();
        let index = if full { book.join("search") } else { book.with_file_name("search") };
        let book = if full { crate::encyclopedia_shelf::places_in(&book, crate::packs::find(crate::encyclopedia_shelf::FULL).unwrap()) } else { vec![Place { path: book, whole: 0, footer: 0, rows: 0 }] };
        if !indexed(&index) { let t = std::time::Instant::now(); let mut told = 0; build(&book, &index, |done, _| { if done - told > 1_000_000_000 { told = done; println!("{done} after {:?}", t.elapsed()); } true }).unwrap(); println!("built in {:?}", t.elapsed()); }
        let l = Library::open(&book, &index).unwrap();
        let asks: Vec<(&str, &str)> = include_str!("../tests/wikipedia-questions.txt").lines().chain(if full { concat!(include_str!("../tests/wikipedia-full-questions.txt"), include_str!("../tests/wikipedia-new-questions.txt")) } else { "" }.lines()).filter_map(|l| l.split_once('|')).collect();
        let t = std::time::Instant::now();
        let mut held = 0;
        for (question, answer) in &asks {
            let found = l.passages(question, 3, 1500).unwrap();
            if found.iter().any(|p| answer.split('/').any(|a| p.text.contains(a))) { held += 1; }
            else { println!("{question} -> {:?}", found.iter().map(|p| &p.title).collect::<Vec<_>>()); }
        }
        println!("the answer was in what she reads for {held} of {}, {:?} each", asks.len(), t.elapsed() / asks.len() as u32);
        assert!(held * 10 >= asks.len() * 8);
    }
}
