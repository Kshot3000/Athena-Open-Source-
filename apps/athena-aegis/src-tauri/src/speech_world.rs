//! TRANSLATE-1: how other languages are pronounced.
//!
//! Kokoro speaks more than English, but it is fed sounds, not letters. The
//! usual tool for that is GPL-licensed, so these are Athena's own rules for
//! Spanish, Italian, Brazilian Portuguese and French. The signs are the ones
//! Kokoro was trained on: IPA, with the stress mark right before the stressed
//! vowel.
//!
//! Pure: text in, sounds out. Unknown letters are left out, never guessed.

/// Languages Athena can say aloud, besides English. Kokoro also knows Mandarin
/// sounds, but in her voice speech recognition got two of five test sentences
/// wrong, so Chinese is shown and not spoken.
pub const SPOKEN: [&str; 4] = ["es", "it", "pt", "fr"];
fn vowel(c: char) -> bool { "aeiouáéíóúàèìòùâêîôûãõäëïöüœæy".contains(c) }
fn plain(c: char) -> char {
    match c { 'á' | 'à' | 'â' | 'ã' | 'ä' => 'a', 'é' | 'è' | 'ê' | 'ë' => 'e', 'í' | 'ì' | 'î' | 'ï' => 'i', 'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o', 'ú' | 'ù' | 'û' | 'ü' => 'u', c => c }
}
fn at(w: &[char], i: isize) -> char { if i < 0 { ' ' } else { w.get(i as usize).copied().unwrap_or(' ') } }

/// Letters that carry a syllable: a weak i or u beside another vowel does not.
fn nuclei(w: &[char], weak: impl Fn(&[char], usize) -> bool) -> Vec<usize> {
    (0..w.len()).filter(|&i| vowel(w[i]) && w[i] != 'y' && !weak(w, i)).collect()
}
/// The i in "gracias" and "seis", the u in "bueno", "que" and "guerra".
fn glide(w: &[char], i: usize) -> bool {
    let (before, next) = (at(w, i as isize - 1), at(w, i as isize + 1));
    if !matches!(w[i], 'i' | 'u' | 'ü') { return false; }
    if vowel(next) && next != 'y' && !(matches!(next, 'i' | 'u') && vowel(before)) { return true; }
    vowel(before) && !matches!(before, 'í' | 'ú' | 'ì' | 'ù') && !(matches!(before, 'i' | 'u' | 'ü'))
}
/// Where the stress falls when no accent says so: next to last, or last.
fn stressed(w: &[char], marks: &str, light: bool, weak: impl Fn(&[char], usize) -> bool) -> Option<usize> {
    let all = nuclei(w, weak);
    if let Some(i) = all.iter().copied().find(|&i| marks.contains(w[i])) { return Some(i); }
    if light && all.len() > 1 { Some(all[all.len() - 2]) } else { all.last().copied() }
}

// ── Spanish, as spoken in the Americas ───────────────────────────
fn spanish(word: &str) -> String {
    const LIGHT: &[&str] = &["el", "la", "los", "las", "un", "de", "del", "al", "a", "en", "y", "o", "que", "se", "me", "te", "le", "lo", "les", "nos", "mi", "tu", "su", "mis", "sus", "con", "por", "para", "si", "e", "u"];
    let w: Vec<char> = word.chars().collect();
    let last = at(&w, w.len() as isize - 1);
    let stress = if LIGHT.contains(&word) { None } else { stressed(&w, "áéíóú", vowel(last) && last != 'y' || matches!(last, 'n' | 's'), glide) };
    let (mut out, mut i) = (String::new(), 0);
    while i < w.len() {
        let (c, next, before) = (w[i], at(&w, i as isize + 1), at(&w, i as isize - 1));
        let front = matches!(plain(next), 'e' | 'i');
        if stress == Some(i) { out.push('ˈ'); }
        let mut used = 1;
        match c {
            'i' | 'u' | 'ü' if glide(&w, i) => out.push(match (c, vowel(next)) { ('i', true) => 'j', ('i', false) => 'ɪ', (_, true) => 'w', _ => 'ʊ' }),
            c if vowel(c) && c != 'y' => out.push(plain(c)),
            'b' | 'v' => out.push(if matches!(before, ' ' | 'm' | 'n') { 'b' } else { 'β' }),
            'c' if next == 'h' => { out.push('ʧ'); used = 2 }
            'c' => out.push(if front { 's' } else { 'k' }),
            'd' => out.push(if matches!(before, ' ' | 'n' | 'l') { 'd' } else { 'ð' }),
            'g' if front => out.push('x'),
            'g' => { out.push(if matches!(before, ' ' | 'n') { 'ɡ' } else { 'ɣ' }); if next == 'u' && matches!(plain(at(&w, i as isize + 2)), 'e' | 'i') { used = 2 } }
            'h' => {}
            'j' => out.push('x'),
            'l' if next == 'l' => { out.push('ʝ'); used = 2 }
            'n' => out.push(if matches!(next, 'g' | 'c' | 'k' | 'q' | 'j') && !(next == 'c' && matches!(plain(at(&w, i as isize + 2)), 'e' | 'i' | 'h')) { 'ŋ' } else { 'n' }),
            'ñ' => out.push('ɲ'),
            'q' => { out.push('k'); if next == 'u' { used = 2 } }
            'r' if next == 'r' => { out.push('r'); used = 2 }
            'r' => out.push(if matches!(before, ' ' | 'n' | 'l' | 's') { 'r' } else { 'ɾ' }),
            'x' => out.push_str(if before == ' ' { "s" } else { "ks" }),
            'y' => out.push(if vowel(next) { 'ʝ' } else if before == ' ' { 'i' } else { 'ɪ' }),
            'z' | 'ç' => out.push('s'),
            'f' | 'k' | 'l' | 'm' | 'p' | 's' | 't' | 'w' => out.push(c),
            _ => {}
        }
        i += used;
    }
    out
}

// ── Italian ──────────────────────────────────────────────────────
fn italian(word: &str) -> String {
    const LIGHT: &[&str] = &["il", "lo", "la", "i", "gli", "le", "un", "una", "di", "a", "da", "in", "con", "su", "per", "e", "o", "che", "si", "mi", "ti", "ci", "vi", "del", "della", "dei", "al", "alla", "nel", "nella", "è", "ma", "non"];
    // Common words stressed on the third syllable from the end.
    const EARLY: &[&str] = &["essere", "subito", "numero", "medico", "telefono", "macchina", "tavolo", "camera", "prendere", "vendere", "leggere", "scrivere", "chiedere", "rispondere", "mettere", "perdere", "chiudere", "vivere", "ridere", "credere", "decidere", "spendere", "accendere", "scendere", "conoscere", "correre", "piccolo", "piccola", "piccoli", "ultimo", "ultima", "prossimo", "prossima", "zucchero", "albero", "sabato", "domenica", "lunedì", "semplice", "facile", "difficile", "possibile", "libero", "libera", "giovane", "povero", "simbolo", "musica", "fisica", "tecnico", "pubblico", "farmacia", "isola", "gelido", "tavola", "lettera", "opera", "persone", "secolo", "titolo", "articolo", "vicolo", "veicolo", "ospite", "cellulare", "abito", "stomaco", "fegato", "lampada", "scatola", "bambola", "nuvola", "pagina", "macchine", "camere", "numeri", "medici", "dollari", "euro", "chilometri", "chilometro", "grammi", "minimo", "massimo", "ottimo", "ottima", "dodici", "undici", "tredici", "quattordici", "quindici", "sedici", "venerdì"];
    let w: Vec<char> = word.chars().collect();
    let all = nuclei(&w, italian_weak);
    let stress = if LIGHT.contains(&word) { None }
        else if EARLY.contains(&word) && all.len() > 2 && !word.ends_with('ì') && !matches!(word, "persone" | "cellulare" | "farmacia" | "euro" | "grammi") { Some(all[all.len() - 3]) }
        else if word == "farmacia" { all.last().copied().map(|i| i - 1) }
        // "vorrei", "sei": a closing glide leaves the stress on the last vowel.
        else { stressed(&w, "àèéìòóù", !italian_weak(&w, w.len() - 1), italian_weak) };
    let (mut out, mut i) = (String::new(), 0);
    while i < w.len() {
        let (c, next, after, before) = (w[i], at(&w, i as isize + 1), at(&w, i as isize + 2), at(&w, i as isize - 1));
        let front = |c: char| matches!(plain(c), 'e' | 'i');
        // "ciao", "giorno", "lascio": that i only softens the letter before it.
        let soft = |k: usize| usize::from(at(&w, (i + k) as isize) == 'i' && vowel(at(&w, (i + k + 1) as isize)) && stress != Some(i + k));
        if stress == Some(i) { out.push('ˈ'); }
        let mut used = 1;
        match c {
            'è' => out.push('ɛ'), 'ò' => out.push('ɔ'),
            'i' | 'u' if italian_weak(&w, i) => out.push(match (c, vowel(next)) { ('i', true) => 'j', ('i', false) => 'ɪ', (_, true) => 'w', _ => 'ʊ' }),
            c if vowel(c) && c != 'y' => out.push(plain(c)),
            'c' | 'g' => {
                let (hard, sweet) = if c == 'c' { ('k', 'ʧ') } else { ('ɡ', 'ʤ') };
                if c == 'g' && next == 'l' && after == 'i' { out.push('ʎ'); used = 2 + usize::from(vowel(at(&w, i as isize + 3))) }
                else if c == 'g' && next == 'n' { out.push('ɲ'); used = 2 }
                else if next == 'h' { out.push(hard); used = 2 }
                else if front(next) { out.push(sweet); used = 1 + soft(1) }
                else if next == c && front(after) { out.push(if c == 'c' { 't' } else { 'd' }); out.push(sweet); used = 2 + soft(2) }
                else if c == 'c' && next == 'q' { out.push('k') }
                else { out.push(hard) }
            }
            'h' => {}
            'n' if matches!(next, 'c' | 'g' | 'q') && !front(after) && !(next == 'g' && after == 'n') => out.push('ŋ'),
            'q' => { out.push_str("kw"); if next == 'u' { used = 2 } }
            's' if next == 'c' && front(after) => { out.push('ʃ'); used = 2 + soft(2) }
            's' => out.push(if vowel(before) && vowel(next) || matches!(next, 'b' | 'd' | 'g' | 'l' | 'm' | 'n' | 'r' | 'v') { 'z' } else { 's' }),
            'z' => out.push(if before == ' ' && word != "zio" && word != "zucchero" { 'ʣ' } else { 'ʦ' }),
            'j' | 'y' => out.push('j'), 'x' => out.push_str("ks"), 'w' => out.push('w'),
            'b' | 'd' | 'f' | 'k' | 'l' | 'm' | 'n' | 'p' | 'r' | 't' | 'v' => out.push(c),
            _ => {}
        }
        i += used;
    }
    out
}
fn italian_weak(w: &[char], i: usize) -> bool {
    // "zio", "mio", "due", "via" keep both vowels; "ciao" and "uomo" do not.
    glide(w, i) && !(i + 2 == w.len() && nuclei(&w[..i], glide).is_empty() && !matches!(at(w, i as isize - 1), 'c' | 'g' | 'q' | ' ') && matches!(at(w, i as isize + 1), 'a' | 'e' | 'i' | 'o' | 'u'))
}

// ── Brazilian Portuguese ─────────────────────────────────────────
fn portuguese(word: &str) -> String {
    const LIGHT: &[&str] = &["o", "a", "os", "as", "um", "de", "do", "da", "dos", "das", "em", "no", "na", "nos", "nas", "e", "que", "se", "me", "te", "lhe", "com", "por", "para", "ao", "ou"];
    match word { "pode" => return "pˈɔʤi".into(), "hoje" => return "ˈoʒi".into(), "quer" => return "kˈɛɾ".into(), "muito" => return "mˈuɪ̃tʊ".into(), "muita" => return "mˈuɪ̃tɐ".into(), "e" => return "i".into(), "o" => return "ʊ".into(), "os" => return "ʊs".into(), "não" => return "nˈɐ̃ʊ̃".into(), _ => {} }
    let w: Vec<char> = word.chars().collect();
    let n = w.len();
    let light = ["a", "e", "o", "as", "es", "os", "am", "em", "ens"].iter().any(|end| word.ends_with(end));
    let mut stress = if LIGHT.contains(&word) { None } else { stressed(&w, "áéíóúâêô", light, portuguese_weak) };
    if stress.is_some() && !word.contains(['á', 'é', 'í', 'ó', 'ú', 'â', 'ê', 'ô']) { if let Some(i) = w.iter().position(|c| matches!(c, 'ã' | 'õ')) { stress = Some(i) } }
    let end = |i: usize| i + 1 == n || i + 2 == n && w[n - 1] == 's';
    let (mut out, mut i) = (String::new(), 0);
    while i < n {
        let (c, next, after, before) = (w[i], at(&w, i as isize + 1), at(&w, i as isize + 2), at(&w, i as isize - 1));
        let here = stress == Some(i);
        if here { out.push('ˈ'); }
        // A vowel before m or n that closes the syllable goes through the nose.
        let nasal = matches!(next, 'm' | 'n') && !vowel(after) && !(next == 'n' && after == 'h');
        // t and d soften before the sound "i", also a final weak e.
        let ee = matches!(plain(next), 'i') || next == 'e' && end(i + 1) && stress != Some(i + 1);
        let mut used = 1;
        match c {
            'ã' if next == 'o' => { out.push_str("ɐ̃ʊ̃"); used = 2 }
            'ã' if next == 'e' => { out.push_str("ɐ̃ɪ̃"); used = 2 }
            'õ' if next == 'e' => { out.push_str("õɪ̃"); used = 2 }
            'ã' => out.push_str("ɐ̃"), 'õ' => out.push_str("õ"),
            'a' if next == 'm' && i + 2 == n => { out.push_str("ɐ̃ʊ̃"); used = 2 }
            'e' | 'é' | 'ê' if next == 'm' && i + 2 == n || next == 'n' && after == 's' && i + 3 == n => { out.push_str("eɪ̃"); used = 2 }
            'i' | 'u' | 'ü' if portuguese_weak(&w, i) && !here => out.push(match (c, vowel(next)) { ('i', true) => 'j', ('i', false) => 'ɪ', (_, true) => 'w', _ => 'ʊ' }),
            'e' if !here && end(i) => out.push('i'),
            'o' if !here && end(i) => out.push('ʊ'),
            'a' if !here && end(i) => out.push('ɐ'),
            c if vowel(c) && c != 'y' => {
                out.push(match c { 'é' => 'ɛ', 'ó' => 'ɔ', 'â' => 'ɐ', c if nasal && plain(c) == 'a' => 'ɐ', c => plain(c) });
                if nasal { out.push('\u{303}'); used = 2 }
            }
            'c' if next == 'h' => { out.push('ʃ'); used = 2 }
            'c' => out.push(if matches!(plain(next), 'e' | 'i') { 's' } else { 'k' }),
            'ç' => out.push('s'),
            'd' => out.push(if ee { 'ʤ' } else { 'd' }), 't' => out.push(if ee { 'ʧ' } else { 't' }),
            'g' if matches!(plain(next), 'e' | 'i') => out.push('ʒ'),
            'g' => { out.push('ɡ'); if next == 'u' && matches!(plain(after), 'e' | 'i') { used = 2 } }
            'h' => {}
            'j' => out.push('ʒ'),
            'l' if next == 'h' => { out.push('ʎ'); used = 2 }
            'l' => out.push(if vowel(next) { 'l' } else { 'ʊ' }),
            'n' if next == 'h' => { out.push('ɲ'); used = 2 }
            'q' => { out.push('k'); if next == 'u' { if matches!(plain(after), 'a' | 'o') { out.push('w') } used = 2 } }
            'r' if next == 'r' => { out.push('x'); used = 2 }
            'r' => out.push(if matches!(before, ' ' | 'n' | 'l' | 's') { 'x' } else { 'ɾ' }),
            's' if next == 's' => { out.push('s'); used = 2 }
            's' if next == 'c' && matches!(plain(after), 'e' | 'i') => { out.push('s'); used = 2 }
            's' => out.push(if vowel(before) && vowel(next) { 'z' } else { 's' }),
            'x' => out.push(if before == 'e' && vowel(next) && i == 1 { 'z' } else if !vowel(next) { 's' } else { 'ʃ' }),
            'z' => out.push(if next == ' ' { 's' } else { 'z' }),
            'w' => out.push('w'), 'y' => out.push('i'),
            'b' | 'f' | 'k' | 'm' | 'n' | 'p' | 'v' => out.push(c),
            _ => {}
        }
        i += used;
    }
    out
}
/// "dia", "alegria", "duas": without a written accent that i or u is stressed.
fn portuguese_weak(w: &[char], i: usize) -> bool {
    let rest = &w[(i + 1).min(w.len())..];
    let closing = matches!(rest, ['a' | 'o'] | ['a' | 'o', 's']) && !matches!(at(w, i as isize - 1), 'q' | 'g') && !vowel(at(w, i as isize - 1));
    glide(w, i) && !(closing && !w.iter().any(|c| "áéíóúâêôãõ".contains(*c)))
}

// ── French ───────────────────────────────────────────────────────
/// Words the rules get wrong, with their sounds.
const FRENCH: &[(&str, &str)] = &[
    ("est", "ɛ"), ("et", "e"), ("les", "le"), ("des", "de"), ("ces", "se"), ("mes", "me"), ("tes", "te"), ("ses", "se"), ("un", "œ̃"), ("une", "yn"), ("je", "ʒə"), ("ne", "nə"), ("me", "mə"), ("te", "tə"), ("se", "sə"), ("le", "lə"), ("de", "də"), ("ce", "sə"), ("que", "kə"),
    ("monsieur", "məsjˈø"), ("messieurs", "mesjˈø"), ("femme", "fˈam"), ("femmes", "fˈam"), ("ville", "vˈil"), ("villes", "vˈil"), ("mille", "mˈil"), ("tranquille", "tʁɑ̃kˈil"), ("fils", "fˈis"), ("mars", "mˈaʁs"), ("six", "sˈis"), ("dix", "dˈis"), ("sept", "sˈɛt"), ("huit", "ɥˈit"), ("neuf", "nˈœf"), ("cinq", "sˈɛ̃k"), ("vingt", "vˈɛ̃"), ("cent", "sˈɑ̃"), ("cents", "sˈɑ̃"),
    ("plus", "plˈy"), ("tous", "tˈus"), ("tout", "tˈu"), ("hier", "jˈɛʁ"), ("mer", "mˈɛʁ"), ("cher", "ʃˈɛʁ"), ("hiver", "ivˈɛʁ"), ("fier", "fjˈɛʁ"), ("merci", "mɛʁsˈi"), ("temps", "tˈɑ̃"), ("corps", "kˈɔʁ"), ("pied", "pjˈe"), ("pieds", "pjˈe"), ("clef", "klˈe"), ("nez", "nˈe"), ("chez", "ʃˈe"), ("avec", "avˈɛk"), ("donc", "dˈɔ̃k"), ("sac", "sˈak"), ("avion", "avjˈɔ̃"),
    ("œufs", "ˈø"), ("œuf", "ˈœf"), ("sœur", "sˈœʁ"), ("cœur", "kˈœʁ"), ("aujourd'hui", "oʒuʁdɥˈi"), ("eu", "ˈy"), ("ai", "e"), ("faisons", "fəzˈɔ̃"), ("second", "səɡˈɔ̃"), ("août", "ˈut"), ("os", "ˈɔs"), ("bus", "bˈys"), ("sud", "sˈyd"), ("ouest", "wˈɛst"), ("est-ce", "ɛs"), ("euros", "øʁˈo"), ("euro", "øʁˈo"), ("dollars", "dɔlˈaʁ"), ("parking", "paʁkˈiŋ"), ("examen", "ɛɡzamˈɛ̃"), ("bien", "bjˈɛ̃"), ("rien", "ʁjˈɛ̃"), ("combien", "kɔ̃bjˈɛ̃"), ("très", "tʁˈɛ"), ("pays", "peˈi"), ("médecin", "medsˈɛ̃"), ("maintenant", "mɛ̃tnˈɑ̃"), ("samedi", "samdˈi"), ("poste", "pˈɔst"), ("fille", "fˈij"), ("famille", "famˈij"), ("gentil", "ʒɑ̃tˈi"), ("sont", "sɔ̃"), ("suis", "sɥi"), ("y", "i"), ("a", "a"), ("à", "a"), ("où", "u"), ("ou", "u"), ("du", "dy"), ("au", "o"), ("aux", "o"), ("la", "la"), ("en", "ɑ̃"), ("on", "ɔ̃"),
];
fn french(word: &str) -> String {
    if let Some((_, sounds)) = FRENCH.iter().find(|(known, _)| *known == word) { return (*sounds).into(); }
    let w: Vec<char> = word.chars().collect();
    let n = w.len();
    // Letters at the end that are written but not said.
    let mut end = n;
    if word.ends_with("ent") && n > 4 && french_verb(word) { end = n - 3 }
    else {
        if end > 2 && matches!(w[end - 1], 's' | 'x') && !word.ends_with("ss") { end -= 1 }
        if end > 2 && w[end - 1] == 'e' && !matches!(w[end - 2], 'u' | 'e') || end > 3 && w[end - 1] == 'e' && w[end - 2] == 'u' && matches!(w[end - 3], 'q' | 'g') || end > 2 && w[end - 1] == 'e' && matches!(w[end - 2], 'é' | 'i' | 'u') { end -= 1 }
        else {
            while end > 2 && matches!(w[end - 1], 't' | 'd' | 'p' | 's' | 'x' | 'z') && !matches!(&w[end - 2..end], ['c', 't'] | ['p', 't']) && !(w[end - 1] == 'z' && w[end - 2] == 'e') { end -= 1 }
            if end > 2 && w[end - 1] == 'g' && w[end - 2] == 'n' { end -= 1 }
        }
    }
    let quiet = end < n && (w[end] == 'e' || word.ends_with("ent") && end == n - 3);
    let get = |i: usize| if i < n { w[i] } else { ' ' };
    let mut sounds: Vec<&str> = Vec::new();
    let mut i = 0;
    while i < end {
        let (c, next, after) = (w[i], get(i + 1), get(i + 2));
        let before = if i > 0 { w[i - 1] } else { ' ' };
        // m or n belongs to the vowel unless a vowel or another m, n follows.
        let nose = |k: usize| matches!(get(i + k), 'm' | 'n') && !vowel(get(i + k + 1)) && !matches!(get(i + k + 1), 'm' | 'n' | 'h') || matches!(get(i + k), 'm' | 'n') && i + k + 1 == n;
        let front = |c: char| matches!(plain(c), 'e' | 'i' | 'y');
        let mut used = 1;
        let mut say = |s: &'static str| sounds.push(s);
        match c {
            'e' if next == 'a' && after == 'u' => { say("o"); used = 3 }
            'a' if next == 'u' => { say("o"); used = 2 }
            'o' if next == 'u' => { let glide = vowel(after) && get(i + 2) != 'e'; say(if glide { "w" } else { "u" }); used = 2 }
            'o' if next == 'û' || next == 'ù' => { say("u"); used = 2 }
            'o' if next == 'i' && nose(2) => { say("w"); say("ɛ̃"); used = 3 }
            'o' if next == 'i' || next == 'î' => { say("w"); say("a"); used = 2 }
            'o' if next == 'y' && vowel(after) => { say("w"); say("a"); say("j"); used = 2 }
            'œ' => { if next == 'u' { used = 2 } say("œ") }
            'a' if next == 'y' && vowel(after) => { say("ɛ"); say("j"); used = 2 }
            'a' if next == 'i' && after == 'l' => { say("a"); say("j"); used = if get(i + 3) == 'l' { 4 } else { 3 } }
            'e' if next == 'i' && after == 'l' => { say("ɛ"); say("j"); used = if get(i + 3) == 'l' { 4 } else { 3 } }
            'e' if next == 'u' && after == 'i' && get(i + 3) == 'l' => { say("œ"); say("j"); used = if get(i + 4) == 'l' { 5 } else { 4 } }
            'a' | 'e' if next == 'i' && nose(2) => { say("ɛ̃"); used = 3 }
            'a' if next == 'i' || next == 'î' => { say("ɛ"); used = 2 }
            'e' if next == 'i' => { say("ɛ"); used = 2 }
            'e' if next == 'u' => { say(if i + 2 >= end && !quiet || after == 's' { "ø" } else { "œ" }); used = 2 }
            'i' if next == 'e' && nose(2) && !(after == 'n' && get(i + 3) == 't' && i > 0 && word != "client" && word != "patient") => { say("j"); say("ɛ̃"); used = 3 }
            'a' | 'â' | 'e' | 'ê' if nose(1) => { say("ɑ̃"); used = 2 }
            'i' | 'î' | 'y' if nose(1) => { say("ɛ̃"); used = 2 }
            'o' | 'ô' if nose(1) => { say("ɔ̃"); used = 2 }
            'u' if nose(1) => { say("œ̃"); used = 2 }
            'a' | 'à' => say("a"), 'â' => say("ɑ"),
            'é' => say("e"), 'è' | 'ê' | 'ë' => say("ɛ"),
            'e' if i + 1 == end && matches!(next, 'r' | 'z') || i + 2 == end && end == n && matches!(next, 'r' | 'z') => { say("e"); used = 2 }
            'e' if i + 1 == end && next == 't' => say("ɛ"),
            'e' => {
                // Open before two consonants or a final one, silent-ish otherwise.
                let closed = next != ' ' && !vowel(next) && (!vowel(after) && !matches!(after, 'r' | 'l' | 'h') || next == after) ;
                say(if closed { if next == after && matches!(next, 's' | 'f') && i < 2 { "e" } else { "ɛ" } } else { "ə" })
            }
            'i' if vowel(next) && next != 'y' && i > 0 && !(next == 'e' && i + 1 >= end) => say(if before == 'r' || before == 'l' && i > 1 && !vowel(w[i - 2]) { "ij" } else { "j" }),
            'i' if next == 'l' && after == 'l' => { say("i"); say("j"); used = 3 }
            'i' | 'î' | 'ï' => say("i"),
            'y' => say(if vowel(next) { "j" } else { "i" }),
            'o' => say(if i + 1 == end || next == 's' && vowel(after) { "o" } else { "ɔ" }), 'ô' => say("o"), 'ö' => say("ɔ"),
            'u' if next == 'i' => say("ɥ"),
            'u' | 'û' | 'ù' | 'ü' => say("y"),
            'c' if next == 'h' => { say("ʃ"); used = 2 }
            'c' if next == 'c' && front(after) => { say("k"); say("s"); used = 2 }
            'c' if next == 'c' => { say("k"); used = 2 }
            'c' => say(if front(next) { "s" } else { "k" }), 'ç' => say("s"),
            'g' if next == 'n' => { say("ɲ"); used = 2 }
            'g' if next == 'u' && vowel(after) => { say("ɡ"); used = 2 }
            'g' if next == 'e' && matches!(after, 'a' | 'o') => { say("ʒ"); used = 2 }
            'g' => say(if front(next) { "ʒ" } else { "ɡ" }),
            'h' => {}
            'j' => say("ʒ"),
            'p' if next == 'h' => { say("f"); used = 2 }
            'q' => { say("k"); if next == 'u' { used = 2 } }
            'r' => { say("ʁ"); if next == 'r' { used = 2 } }
            's' if next == 's' => { say("s"); used = 2 }
            's' if next == 'c' && front(after) => { say("s"); used = 2 }
            's' => say(if vowel(before) && vowel(next) { "z" } else { "s" }),
            't' if next == 'h' => { say("t"); used = 2 }
            't' if next == 'i' && matches!(after, 'o') && before != 's' => say("s"),
            'x' => say(if before == 'e' && i == 1 && vowel(next) { "ɡz" } else { "ks" }),
            'w' => say("w"), 'z' => say("z"),
            'b' => say("b"), 'd' => say("d"), 'f' => say("f"), 'k' => say("k"), 'l' => say("l"), 'm' => say("m"), 'n' => say("n"), 'p' => say("p"), 't' => say("t"), 'v' => say("v"),
            _ => {}
        }
        // Doubled consonants are said once.
        if used == 1 && next == c && !vowel(c) { used = 2 }
        i += used;
    }
    const VOWELS: [&str; 16] = ["a", "ɑ", "e", "ɛ", "ə", "i", "o", "ɔ", "u", "y", "ø", "œ", "ɑ̃", "ɛ̃", "ɔ̃", "œ̃"];
    let last = sounds.iter().rposition(|s| VOWELS.contains(s) && *s != "ə").or_else(|| sounds.iter().rposition(|s| VOWELS.contains(s)));
    sounds.iter().enumerate().map(|(k, s)| if Some(k) == last { format!("ˈ{s}") } else { (*s).to_string() }).collect()
}
/// A silent "-ent" is a verb with several people: "parlent", "peuvent".
fn french_verb(word: &str) -> bool {
    const NOT: &[&str] = &["moment", "argent", "accident", "client", "patient", "président", "souvent", "comment", "vent", "content", "parent", "dent", "agent", "absent", "présent", "différent", "excellent", "urgent", "récent", "évident", "talent", "accent", "cent"];
    !NOT.contains(&word) && !word.ends_with("ment") && !word.ends_with("ient") || ["viennent", "aiment", "ferment", "dorment", "avaient", "étaient", "seraient"].contains(&word) || word.ends_with("aient")
}

// ── Numbers ──────────────────────────────────────────────────────
/// A whole number in words, so that "14" is said and not skipped.
pub fn number(lang: &str, n: u64) -> String {
    let small: &[&str] = match lang {
        "es" => &["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve"],
        "it" => &["zero", "uno", "due", "tre", "quattro", "cinque", "sei", "sette", "otto", "nove", "dieci", "undici", "dodici", "tredici", "quattordici", "quindici", "sedici", "diciassette", "diciotto", "diciannove"],
        "pt" => &["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove"],
        _ => &["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix sept", "dix huit", "dix neuf"],
    };
    let tens: &[&str] = match lang {
        "es" => &["", "", "veinte", "treinta", "cuarenta", "cincuenta", "sesenta", "setenta", "ochenta", "noventa"],
        "it" => &["", "", "venti", "trenta", "quaranta", "cinquanta", "sessanta", "settanta", "ottanta", "novanta"],
        "pt" => &["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"],
        _ => &["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre vingt", "quatre vingt"],
    };
    if (n as usize) < small.len() { return small[n as usize].into(); }
    let more = |head: String, rest: u64, joint: &str| if rest == 0 { head } else { format!("{head}{joint}{}", number(lang, rest)) };
    match n {
        0..=99 => {
            let (ten, one) = (n / 10, n % 10);
            match lang {
                "fr" if matches!(ten, 7 | 9) => format!("{} {}{}", tens[ten as usize], if n == 71 { "et " } else { "" }, small[10 + one as usize]),
                "fr" if one == 1 && ten < 8 => format!("{} et un", tens[ten as usize]),
                "it" if one == 0 => tens[ten as usize].into(),
                "it" => { let t = tens[ten as usize]; let t = if matches!(one, 1 | 8) { &t[..t.len() - 1] } else { t }; format!("{t}{}", if one == 3 { "tré" } else { small[one as usize] }) }
                "es" | "pt" => more(tens[ten as usize].into(), one, if lang == "es" { " y " } else { " e " }),
                _ => more(tens[ten as usize].into(), one, " "),
            }
        }
        100..=999 => {
            let (hundred, rest) = (n / 100, n % 100);
            let head = match lang {
                "es" => if n == 100 { "cien".into() } else { ["", "ciento", "doscientos", "trescientos", "cuatrocientos", "quinientos", "seiscientos", "setecientos", "ochocientos", "novecientos"][hundred as usize].to_string() },
                "pt" => if n == 100 { "cem".into() } else { ["", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos", "oitocentos", "novecentos"][hundred as usize].to_string() },
                "it" => if hundred == 1 { "cento".into() } else { format!("{} cento", small[hundred as usize]) },
                _ => if hundred == 1 { "cent".into() } else { format!("{} cent", small[hundred as usize]) },
            };
            more(head, rest, if lang == "pt" { " e " } else { " " })
        }
        1000..=999_999 => {
            let (thousand, rest) = (n / 1000, n % 1000);
            let mil = match lang { "it" if thousand > 1 => "mila", "fr" | "it" => "mille", _ => "mil" };
            more(if thousand == 1 { mil.into() } else { format!("{} {mil}", number(lang, thousand)) }, rest, if lang == "pt" && (rest < 100 || rest % 100 == 0) { " e " } else { " " })
        }
        1_000_000..=999_999_999 => {
            let (million, rest) = (n / 1_000_000, n % 1_000_000);
            let (one, many) = match lang { "es" => ("un millón", "millones"), "it" => ("un milione", "milioni"), "pt" => ("um milhão", "milhões"), _ => ("un million", "millions") };
            more(if million == 1 { one.into() } else { format!("{} {many}", number(lang, million)) }, rest, " ")
        }
        _ => n.to_string().bytes().map(|b| small[usize::from(b - b'0')]).collect::<Vec<_>>().join(" "),
    }
}

/// Figures, money and percent signs as words. The rest is untouched.
fn spell(lang: &str, text: &str) -> String {
    let c: Vec<char> = text.chars().collect();
    let (mut out, mut i) = (String::new(), 0);
    let mut money = "";
    while i < c.len() {
        let name = match (c[i], lang) {
            ('$', "es" | "pt") => "dólares", ('$', "it") => "dollari", ('$', _) => "dollars",
            ('€', _) => "euros", ('£', "es") => "libras", ('£', "it") => "sterline", ('£', "pt") => "libras", ('£', _) => "livres",
            ('%', "es") => "por ciento", ('%', "it") => "per cento", ('%', "pt") => "por cento", ('%', _) => "pour cent",
            _ => "",
        };
        if !name.is_empty() {
            // "$20" is said "20 dollars", and "20 €" already has its order.
            if c[i] != '%' && c.get(i + 1).is_some_and(char::is_ascii_digit) { money = name } else { out.push(' '); out.push_str(name) }
            i += 1; continue;
        }
        if !c[i].is_ascii_digit() { out.push(c[i]); i += 1; continue; }
        // One figure: digits, with groups of three joined, then a decimal part.
        let (mut whole, mut part) = (String::new(), String::new());
        while i < c.len() && c[i].is_ascii_digit() {
            whole.push(c[i]); i += 1;
            if i + 3 < c.len() && matches!(c[i], '.' | ',' | '\u{a0}' | '\u{202f}') && c[i + 1..i + 4].iter().all(char::is_ascii_digit) && !c.get(i + 4).is_some_and(char::is_ascii_digit) { i += 1 }
        }
        if i + 1 < c.len() && matches!(c[i], '.' | ',') && c[i + 1].is_ascii_digit() { i += 1; while i < c.len() && c[i].is_ascii_digit() { part.push(c[i]); i += 1 } }
        let digits = |s: &str| s.bytes().map(|b| number(lang, u64::from(b - b'0'))).collect::<Vec<_>>().join(" ");
        out.push(' ');
        out.push_str(&if whole.len() > 1 && whole.starts_with('0') || whole.len() > 9 { digits(&whole) } else { number(lang, whole.parse().unwrap_or(0)) });
        if !part.is_empty() {
            out.push(' '); out.push_str(match lang { "es" => "coma", "it" => "virgola", "pt" => "vírgula", _ => "virgule" }); out.push(' ');
            out.push_str(&if part.len() < 3 && !part.starts_with('0') { number(lang, part.parse().unwrap_or(0)) } else { digits(&part) });
        }
        if !money.is_empty() { out.push(' '); out.push_str(money); money = "" }
        out.push(' ');
        // "14:30" is said as two numbers.
        if c.get(i) == Some(&':') && c.get(i + 1).is_some_and(char::is_ascii_digit) { i += 1 }
        if c.get(i) == Some(&'h') && !c.get(i + 1).is_some_and(|c| c.is_alphabetic()) { out.push_str(match lang { "es" | "pt" => " horas ", "it" => " ore ", _ => " heures " }); i += 1 }
    }
    out
}

fn pause(c: char) -> Option<char> {
    Some(match c { '.' | '。' | '…' => '.', ',' | '，' | '、' => ',', ';' | '；' => ';', ':' | '：' => ':', '!' | '！' => '!', '?' | '？' => '?', '—' | '–' => '—', _ => return None })
}

/// Text in one of the SPOKEN languages, as the sounds Kokoro reads.
pub fn phonemize(lang: &str, text: &str) -> Option<String> {
    let text = spell(lang, text);
    let say: fn(&str) -> String = match lang { "es" => spanish, "it" => italian, "pt" => portuguese, "fr" => french, _ => return None };
    let (mut out, mut word) = (String::new(), String::new());
    let text: Vec<char> = text.to_lowercase().replace('’', "'").chars().chain([' ']).collect();
    for (i, &c) in text.iter().enumerate() {
        let inside = c == '\'' && !word.is_empty() && text.get(i + 1).is_some_and(|c| c.is_alphabetic());
        if c.is_alphabetic() || inside && lang == "fr" && word == "aujourd" { word.push(c); continue; }
        if !word.is_empty() {
            // "l'eau", "dell'acqua": the short word leans on the next one.
            let short = inside && matches!(lang, "fr" | "it");
            let sounds = if short && lang == "fr" && word.chars().count() < 3 { word.chars().map(|c| match c { 'j' => 'ʒ', 'c' => 's', 'q' => 'k', 'u' => ' ', c => c }).filter(|c| *c != ' ').collect() }
                else if short && lang == "fr" && word.ends_with("qu") { say(&format!("{word}e")).trim_end_matches('ə').replace('ˈ', "") }
                else if short { say(&word).replace('ˈ', "") } else { say(&word) };
            out.push_str(&sounds); word.clear();
            if short { continue }
        }
        match pause(c) { Some(mark) => { while out.ends_with(' ') { out.pop(); } out.push(mark); out.push(' ') } None => if !out.is_empty() && !out.ends_with(' ') { out.push(' ') } }
    }
    // The voice knows a nasal vowel as two signs, never as one letter.
    let out = out.trim().replace('õ', "o\u{303}");
    out.chars().any(char::is_alphabetic).then_some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn say(lang: &str, text: &str) -> String { phonemize(lang, text).unwrap_or_default() }

    #[test]
    fn stress_and_letters_follow_each_language() {
        assert_eq!(say("es", "Buenos días, señor."), "bwˈenos dˈias, seɲˈoɾ.");
        assert_eq!(say("es", "¿Dónde está el guía, José?"), "dˈonde estˈa el ɡˈia, xosˈe?");
        assert_eq!(say("it", "Vorrei uno zucchero, grazie!"), "vorrˈeɪ ˈuno ʦˈukkero, ɡrˈaʦje!");
        assert_eq!(say("it", "Più ciao, può?"), "pjˈu ʧˈao, pwˈɔ?");
        assert_eq!(say("it", "dell'acqua per mio figlio"), "dellˈakkwa per mˈio fˈiʎo");
        assert_eq!(say("pt", "Bom dia, não pode."), "bˈo\u{303} ʤˈiɐ, nˈɐ̃ʊ̃ pˈɔʤi.");
        assert_eq!(say("pt", "duas estações de água"), "dˈuɐs estasˈo\u{303}ɪ̃s ʤi ˈaɡwɐ");
        assert_eq!(say("fr", "Je voudrais de l'eau, s'il vous plaît."), "ʒə vudʁˈɛ də lˈo, sˈil vˈu plˈɛ.");
        assert_eq!(say("fr", "Aujourd'hui ils parlent"), "oʒuʁdɥˈi ˈil pˈaʁl");
    }
    #[test]
    fn figures_are_said_in_words() {
        for (lang, n, words) in [("es", 42, "cuarenta y dos"), ("es", 1999, "mil novecientos noventa y nueve"), ("es", 100, "cien"), ("it", 28, "ventotto"), ("it", 2300, "due mila tre cento"), ("pt", 121, "cento e vinte e um"), ("pt", 1500, "mil e quinhentos"),
            ("fr", 71, "soixante et onze"), ("fr", 95, "quatre vingt quinze"), ("fr", 21, "vingt et un"), ("es", 2_000_001, "dos millones uno")] { assert_eq!(number(lang, n), words, "{lang} {n}"); }
        for (lang, text, words) in [("es", "Cuesta $1,250.", "cuesta mil doscientos cincuenta dólares ."), ("fr", "3,5 %", "trois virgule cinq pour cent"), ("it", "alle 14:30", "alle quattordici trenta"), ("pt", "20€", "vinte euros"), ("es", "tel 0123", "tel cero uno dos tres")] {
            assert_eq!(spell(lang, text).split_whitespace().collect::<Vec<_>>().join(" ").to_lowercase(), words, "{lang} {text}");
        }
    }
    #[test]
    fn every_sound_is_one_the_voice_knows() {
        const TOKENS: &str = ";:,.!?—…\"() \u{303}ʣʥʦʨᵝꭧᵊabcdefhijklmnopqrstuvwxyzɑɐɒæβɔɕçɖðʤəɚɛɜɟɡɥɨɪʝɯɰŋɳɲɴøɸθœɹɾɻʁɽʂʃʈʧʊʋʌɣɤχʎʒʔˈˌː";
        for (lang, text) in [("es", "Zürich, whisky, kiwi, xilófono, güero, 7!"), ("it", "Gnocchi, scienza, jeans, taxi, yogurt, perché?"), ("pt", "Coração, exame, whisky, pães, linguiça, mãe, guerra, ações, limões."), ("fr", "L'œil, naïve, yaourt, grenouille, août, oignon, 91 kiwis !")] {
            let sounds = say(lang, text); assert!(!sounds.is_empty());
            for c in sounds.chars() { assert!(TOKENS.contains(c), "{lang}: {c:?} in {sounds}"); }
        }
        assert_eq!(phonemize("es", "🎉 …"), None); assert_eq!(phonemize("de", "Guten Tag"), None);
    }
}
