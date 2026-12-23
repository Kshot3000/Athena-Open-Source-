//! NAMES-1: how a word sounds, read from its letters.
//!
//! For names and words no dictionary has. `voice/letters.bin.gz` holds what
//! was learned from about 247,000 words by scripts/build-pronunciation.py:
//! which sound each letter makes, given the letters and sounds before it.
//! Looked at together, the likeliest reading of the whole word wins.
//!
//! Pure Rust and offline. The answer uses the signs Kokoro was trained on.
use std::collections::HashMap;
use std::io::Read;

struct Branch { pair: u16, cost: u8, back: u8, first: u32, children: u16 }

pub struct Letters {
    /// What each pair adds to the sounds, and whether it holds the main stress.
    sounds: Vec<(String, bool)>,
    of_letter: HashMap<char, Vec<u16>>,
    branches: Vec<Branch>,
    roots: usize,
    order: usize,
}

const EDGE: u16 = 1; // the start and the end of a word
const UNSEEN: u32 = 147; // -16 ln(0.0001)
const NO_STRESS: u32 = 96; // a word without a main stress is unlikely
const BEAM: usize = 24;

struct Bytes<'a>(&'a [u8]);
impl<'a> Bytes<'a> {
    fn take(&mut self, n: usize) -> Option<&'a [u8]> {
        if n > self.0.len() { return None; }
        let (now, rest) = self.0.split_at(n);
        self.0 = rest;
        Some(now)
    }
    fn u16(&mut self) -> Option<u16> { self.take(2).map(|b| u16::from_le_bytes([b[0], b[1]])) }
    fn u32(&mut self) -> Option<u32> { self.take(4).map(|b| u32::from_le_bytes([b[0], b[1], b[2], b[3]])) }
}

pub fn unpack(packed: &[u8]) -> Vec<u8> {
    let mut out = Vec::new();
    let _ = flate2::read::GzDecoder::new(packed).read_to_end(&mut out);
    out
}

impl Letters {
    pub fn load(data: &[u8]) -> Option<Self> {
        let mut data = Bytes(data);
        if data.take(4)? != b"ATHL" { return None; }
        let (pairs, order) = (data.u16()?, data.u16()? as usize);
        let (mut sounds, mut of_letter) = (vec![(String::new(), false)], HashMap::<char, Vec<u16>>::new());
        for id in 1..=pairs {
            let size = data.take(1)?[0] as usize;
            let text = std::str::from_utf8(data.take(size)?).ok()?;
            let (letter, said) = text.split_once('\t')?;
            if let Some(letter) = letter.chars().next() { of_letter.entry(letter).or_default().push(id); }
            sounds.push((said.to_string(), said.contains('ˈ')));
        }
        let (mut branches, mut roots) = (Vec::new(), 0);
        for level in 0..order {
            let n = data.u32()? as usize;
            let (pair, cost, back, children) = (data.take(n * 2)?, data.take(n)?, data.take(n)?, data.take(n * 2)?);
            // Children sit in the next level, in the order of their parents.
            let mut first = (branches.len() + n) as u32;
            for i in 0..n {
                let count = u16::from_le_bytes([children[i * 2], children[i * 2 + 1]]);
                branches.push(Branch { pair: u16::from_le_bytes([pair[i * 2], pair[i * 2 + 1]]), cost: cost[i], back: back[i], first, children: count });
                first += count as u32;
            }
            if level == 0 { roots = n; }
        }
        Some(Self { sounds, of_letter, branches, roots, order })
    }

    fn child(&self, at: Option<usize>, pair: u16) -> Option<usize> {
        let (first, count) = match at { None => (0, self.roots), Some(i) => (self.branches[i].first as usize, self.branches[i].children as usize) };
        self.branches.get(first..first + count)?.binary_search_by_key(&pair, |b| b.pair).ok().map(|i| first + i)
    }

    /// How unlikely `next` is after `before`: the longest history that was
    /// seen decides, and each shortening costs what the data says it should.
    fn cost(&self, before: &[u16], next: u16) -> u32 {
        let mut before = &before[before.len().saturating_sub(self.order - 1)..];
        let mut total = 0;
        loop {
            let mut at = None;
            let known = before.iter().all(|&pair| { at = self.child(at, pair); at.is_some() });
            if known {
                if let Some(found) = self.child(at, next) { return total + self.branches[found].cost as u32; }
                if let Some(i) = at { total += self.branches[i].back as u32; }
            }
            if before.is_empty() { return total + UNSEEN; }
            before = &before[1..];
        }
    }

    /// `word` in small plain letters. None if it holds anything else.
    pub fn read(&self, word: &str) -> Option<String> {
        let mut states = vec![(0u32, vec![EDGE], false)];
        for letter in word.chars() {
            let choices = self.of_letter.get(&letter)?;
            let mut step = Vec::with_capacity(states.len() * choices.len());
            for (cost, path, stressed) in &states {
                for &pair in choices {
                    let main = self.sounds[pair as usize].1;
                    if main && *stressed { continue; }
                    let mut longer = path.clone();
                    longer.push(pair);
                    step.push((cost + self.cost(path, pair), longer, main || *stressed));
                }
            }
            step.sort_unstable();
            step.truncate(BEAM);
            states = step;
        }
        let (_, path) = states.into_iter()
            .map(|(cost, path, stressed)| (cost + self.cost(&path, EDGE) + if stressed { 0 } else { NO_STRESS }, path)).min()?;
        let said: String = path.iter().map(|&pair| self.sounds[pair as usize].0.as_str()).collect();
        (!said.is_empty()).then_some(said)
    }
}
