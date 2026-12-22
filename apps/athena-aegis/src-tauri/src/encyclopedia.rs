//! OFFLINE-1: Wikipedia on this device, read and searched with no internet.
//!
//! The text is Wikimedia's own published file (packs.json), downloaded once
//! at the owner's press. The search index is built from it here and can be
//! rebuilt at any time. Nothing in this module goes online.

use parquet::file::reader::{FileReader, SerializedFileReader};
use parquet::record::RowAccessor;
use parquet::schema::types::Type;
use serde::Serialize;
use std::path::Path;
use std::sync::Arc;
use tantivy::collector::TopDocs;
use tantivy::query::{BooleanQuery, BoostQuery, Occur, Query, TermQuery};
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

/// Wikimedia's file: one row for each article, a thousand rows to a group.
pub struct Book { file: SerializedFileReader<std::fs::File>, starts: Vec<u64>, count: u64 }

impl Book {
    pub fn open(path: &Path) -> Result<Self, String> {
        let bad = |_| "The Wikipedia file is damaged. Remove it and download it again.".to_string();
        let file = SerializedFileReader::new(std::fs::File::open(path).map_err(|_| "The Wikipedia file could not be opened.")?).map_err(bad)?;
        let (mut starts, mut count) = (vec![], 0);
        for group in file.metadata().row_groups() { starts.push(count); count += group.num_rows() as u64; }
        Ok(Self { file, starts, count })
    }
    fn columns(&self) -> Result<Type, String> {
        let schema = self.file.metadata().file_metadata().schema();
        let wanted: Vec<_> = ["url", "title", "text"].iter().filter_map(|n| schema.get_fields().iter().find(|f| f.name() == *n).cloned()).collect();
        if wanted.len() != 3 { return Err("The Wikipedia file is not the one Athena knows.".into()); }
        // The reader keeps the order of the file, whatever is asked for.
        let ordered = schema.get_fields().iter().filter(|f| wanted.iter().any(|w| w.name() == f.name())).cloned().collect();
        Type::group_type_builder("schema").with_fields(ordered).build().map_err(|e| e.to_string())
    }
    /// Every article of one group from `skip` on, until `each` says stop.
    fn group(&self, group: usize, skip: usize, mut each: impl FnMut(u64, Article) -> bool) -> Result<(), String> {
        let broken = |e: parquet::errors::ParquetError| format!("The Wikipedia file could not be read: {e}");
        let reader = self.file.get_row_group(group).map_err(broken)?;
        for (n, row) in reader.get_row_iter(Some(self.columns()?)).map_err(broken)?.enumerate().skip(skip) {
            let row = row.map_err(broken)?;
            let id = self.starts[group] + n as u64;
            let mut article = Article { id, title: String::new(), url: String::new(), text: String::new() };
            for (i, (name, _)) in row.get_column_iter().enumerate() {
                let value = row.get_string(i).cloned().unwrap_or_default();
                match name.as_str() { "url" => article.url = value, "title" => article.title = value, _ => article.text = clean(&value) }
            }
            if !each(id, article) { break; }
        }
        Ok(())
    }
    pub fn article(&self, id: u64) -> Result<Article, String> {
        if id >= self.count { return Err("There is no such article.".into()); }
        let group = self.starts.partition_point(|s| *s <= id) - 1;
        let mut found = None;
        self.group(group, (id - self.starts[group]) as usize, |_, article| { found = Some(article); false })?;
        found.ok_or_else(|| "There is no such article.".into())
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

/// Build the index beside the file. It gets its name only when whole.
pub fn build(book: &Path, index: &Path, mut progress: impl FnMut(u64, u64) -> bool) -> Result<(), String> {
    let failed = |e: tantivy::TantivyError| format!("Wikipedia could not be made searchable: {e}");
    let book = Book::open(book)?;
    let part = index.with_extension("part");
    let _ = std::fs::remove_dir_all(&part);
    std::fs::create_dir_all(&part).map_err(|_| "Athena's data folder is not writable.")?;
    let (schema, f) = schema();
    let made = Index::create_in_dir(&part, schema).map_err(failed)?;
    made.tokenizers().register(WORDS, analyzer());
    let threads = std::thread::available_parallelism().map_or(2, |n| n.get()).clamp(1, 4);
    let mut writer = made.writer_with_num_threads::<TantivyDocument>(threads, threads * 40_000_000).map_err(failed)?;
    let mut trouble = None;
    for group in 0..book.starts.len() {
        book.group(group, 0, |id, a| {
            let mut doc = TantivyDocument::new();
            doc.add_text(f.key, key(&a.title));
            doc.add_text(f.title, &a.title);
            doc.add_text(f.name, &a.title);
            doc.add_text(f.lead, opening(&a.text, LEAD));
            doc.add_text(f.body, &a.text);
            doc.add_u64(f.row, id);
            doc.add_u64(f.size, a.text.len() as u64);
            if let Err(e) = writer.add_document(doc) { trouble = Some(failed(e)); return false; }
            true
        })?;
        if let Some(why) = trouble { return Err(why); }
        let done = book.starts.get(group + 1).copied().unwrap_or(book.count);
        if !progress(done, book.count) { drop(writer); let _ = std::fs::remove_dir_all(&part); return Err("Stopped.".into()); }
    }
    writer.commit().map_err(failed)?;
    writer.wait_merging_threads().map_err(failed)?;
    drop(made);
    std::fs::write(part.join("shape"), SHAPE).map_err(|_| "Athena's data folder is not writable.")?;
    let _ = std::fs::remove_dir_all(index);
    std::fs::rename(&part, index).map_err(|_| "Athena's data folder is not writable.".to_string())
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

// Set by trying them on 58 real questions (real_wikipedia below).
const EXACT: f32 = 3.0;
const TITLE: f32 = 0.8;
const OPENING: f32 = 1.6;
const BODY: f32 = 0.3;
const LONGER: f32 = 0.25;
/// How many articles are compared closely.
const WIDE: usize = 60;

/// How well a title and opening fit the question: the share of its words they
/// hold. A title that says more than was asked is about something narrower.
fn closeness(terms: &[String], title: &str, lead: &str) -> f32 {
    let (title, words) = (tokens(title), tokens(lead));
    let held = terms.iter().filter(|t| title.contains(t) || words.contains(t)).count() as f32 / terms.len() as f32;
    let extra = title.iter().filter(|t| !terms.contains(t)).count() as f32;
    (0.55 + 0.45 * held) / (1.0 + 0.05 * extra)
}

pub struct Library { book: Book, reader: IndexReader, fields: Fields }

impl Library {
    pub fn open(book: &Path, index: &Path) -> Result<Self, String> {
        let failed = |_| "Wikipedia needs to be made searchable again.".to_string();
        let found = Index::open_in_dir(index).map_err(failed)?;
        found.tokenizers().register(WORDS, analyzer());
        Ok(Self { book: Book::open(book)?, reader: found.reader().map_err(failed)?, fields: schema().1 })
    }
    pub fn count(&self) -> u64 { self.book.count }
    pub fn article(&self, id: u64) -> Result<Article, String> { self.book.article(id) }

    /// Best articles first, each with its opening.
    fn find(&self, question: &str, most: usize) -> Result<Vec<(u64, String, String)>, String> {
        let failed = |e: tantivy::TantivyError| format!("Wikipedia could not be searched: {e}");
        let (subject, terms) = asked(question);
        if terms.is_empty() { return Ok(vec![]); }
        let f = &self.fields;
        let word = |field, text: &str, boost| -> Box<dyn Query> {
            Box::new(BoostQuery::new(Box::new(TermQuery::new(Term::from_field_text(field, text), IndexRecordOption::WithFreqs)), boost))
        };
        let mut parts: Vec<(Occur, Box<dyn Query>)> = vec![(Occur::Should, word(f.key, &subject, EXACT))];
        for t in &terms { for (field, boost) in [(f.title, TITLE), (f.lead, OPENING), (f.body, BODY)] { parts.push((Occur::Should, word(field, t, boost))); } }
        let searcher = self.reader.searcher();
        // A longer article is more often the one that was meant.
        let ranked = TopDocs::with_limit(WIDE.max(most)).tweak_score(move |segment: &tantivy::SegmentReader| {
            let sizes = segment.fast_fields().u64("size").map(|c| c.first_or_default_col(0)).ok();
            move |doc: tantivy::DocId, score: f32| {
                let size = sizes.as_ref().map_or(0, |s: &Arc<dyn tantivy::columnar::ColumnValues<u64>>| s.get_val(doc));
                score * (0.55 + LONGER * ((size.min(20_000) as f32 + 60.0) / 60.0).ln())
            }
        });
        let mut found = searcher.search(&BooleanQuery::new(parts), &ranked).map_err(failed)?.into_iter().map(|(score, at)| {
            let doc: TantivyDocument = searcher.doc(at).map_err(failed)?;
            let text = |field| doc.get_first(field).and_then(|v| v.as_str()).unwrap_or("").to_string();
            let (title, lead) = (text(f.name), text(f.lead));
            Ok((score * closeness(&terms, &title, &lead), doc.get_first(f.row).and_then(|v| v.as_u64()).unwrap_or(u64::MAX), title, lead))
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
    use std::path::PathBuf;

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
    fn book(folder: &Path) -> PathBuf {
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
        path
    }

    #[test]
    fn a_question_finds_its_article_and_the_words_that_answer() {
        let folder = Folder::new();
        let (path, index) = (book(&folder.0), folder.0.join("search"));
        assert!(!indexed(&index));
        let mut steps = vec![];
        build(&path, &index, |done, total| { steps.push((done, total)); true }).unwrap();
        assert_eq!(steps, [(2, 6), (4, 6), (6, 6)]);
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
    fn a_stopped_or_damaged_build_leaves_nothing_behind() {
        let folder = Folder::new();
        let (path, index) = (book(&folder.0), folder.0.join("search"));
        assert_eq!(build(&path, &index, |_, _| false).unwrap_err(), "Stopped.");
        assert!(!index.exists() && !index.with_extension("part").exists());
        std::fs::write(&path, b"not a book").unwrap();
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
    /// ATHENA_WIKI=/path/simple.parquet cargo test --release --lib real_wikipedia -- --ignored --nocapture
    #[test]
    #[ignore]
    fn real_wikipedia() {
        let book = PathBuf::from(std::env::var("ATHENA_WIKI").unwrap());
        let index = book.with_file_name("search");
        if !indexed(&index) { let t = std::time::Instant::now(); build(&book, &index, |_, _| true).unwrap(); println!("built in {:?}", t.elapsed()); }
        let l = Library::open(&book, &index).unwrap();
        let asks: Vec<(&str, &str)> = include_str!("../tests/wikipedia-questions.txt").lines().filter_map(|l| l.split_once('|')).collect();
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
