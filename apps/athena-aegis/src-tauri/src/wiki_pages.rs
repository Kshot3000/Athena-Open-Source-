//! WIKI-FULL-1: one article of the full English Wikipedia as plain text.
//!
//! Wikimedia gives its sections, fact boxes and tables as JSON. The text comes
//! out in the shape the Wikipedia view already reads: the opening, then a
//! heading on a line of its own before each part, with a blank line above it.

use serde::Deserialize;
use std::borrow::Cow;
use std::collections::HashMap;

#[derive(Deserialize, Default)]
struct Part<'a> {
    #[serde(rename = "type", borrow, default)] kind: Cow<'a, str>,
    #[serde(borrow, default)] name: Option<Cow<'a, str>>,
    #[serde(borrow, default)] value: Option<Cow<'a, str>>,
    #[serde(borrow, default)] has_parts: Option<Vec<Part<'a>>>,
    #[serde(borrow, default)] table_references: Option<Vec<Named<'a>>>,
}
#[derive(Deserialize)]
struct Named<'a> { #[serde(borrow, default)] identifier: Cow<'a, str> }
#[derive(Deserialize)]
struct Table<'a> {
    #[serde(borrow, default)] identifier: Cow<'a, str>,
    #[serde(borrow, default)] headers: Option<Vec<Vec<Cell<'a>>>>,
    #[serde(borrow, default)] rows: Option<Vec<Vec<Cell<'a>>>>,
}
#[derive(Deserialize)]
struct Cell<'a> { #[serde(borrow, default)] value: Option<Cow<'a, str>> }

/// Parts that only point elsewhere.
const LEFT_OUT: [&str; 10] = ["references", "external links", "notes", "further reading", "see also", "citations", "footnotes", "notes and references", "references and notes", "explanatory notes"];
/// A table longer than this is a list for looking through, not for an answer.
const ROWS: usize = 400;

fn line(text: &str) -> String { text.split_whitespace().collect::<Vec<_>>().join(" ") }

/// Rows as "Header: cell; Header: cell".
fn table(t: &Table, out: &mut String) {
    let heads: Vec<String> = t.headers.iter().flatten().next_back().map(|row| row.iter().map(|c| line(c.value.as_deref().unwrap_or(""))).collect()).unwrap_or_default();
    for row in t.rows.iter().flatten().take(ROWS) {
        let mut cells: Vec<String> = vec![];
        for (i, cell) in row.iter().enumerate() {
            let value = line(cell.value.as_deref().unwrap_or(""));
            if value.is_empty() { continue; }
            let one = match heads.get(i).filter(|h| !h.is_empty() && **h != value) { Some(head) => format!("{head}: {value}"), None => value };
            // A cell over several columns comes once for each.
            if cells.last() != Some(&one) { cells.push(one); }
        }
        if !cells.is_empty() { out.push_str(&cells.join("; ")); out.push('\n'); }
    }
}

fn write(parts: &[Part], tables: &HashMap<&str, &Table>, out: &mut String) {
    for p in parts {
        let inner = p.has_parts.as_deref().unwrap_or_default();
        let value = p.value.as_deref().map(line).filter(|v| !v.is_empty());
        match p.kind.as_ref() {
            "section" => {
                let name = line(p.name.as_deref().unwrap_or(""));
                if LEFT_OUT.contains(&name.to_lowercase().as_str()) { continue; }
                if !name.is_empty() && name != "Abstract" { out.push_str(&format!("\n{name}\n")); }
                write(inner, tables, out);
            }
            "table" => for named in p.table_references.iter().flatten() { if let Some(t) = tables.get(named.identifier.as_ref()) { table(t, out); } },
            "image" | "gallery" => {}
            _ => {
                if let Some(value) = value { out.push_str(&value); out.push('\n'); }
                write(inner, tables, out);
            }
        }
    }
}

/// The fact box: "Height: 330 m" on a line of its own.
fn facts(parts: &[Part], out: &mut String) {
    for p in parts {
        let (name, inner) = (line(p.name.as_deref().unwrap_or("")), p.has_parts.as_deref().unwrap_or_default());
        let value = line(p.value.as_deref().unwrap_or(""));
        match p.kind.as_ref() {
            "image" => {}
            "infobox" => facts(inner, out),
            "section" => { if !name.is_empty() && !inner.is_empty() { out.push_str(&name); out.push('\n'); } facts(inner, out); }
            "list" => {
                let items: Vec<String> = inner.iter().filter_map(|i| i.value.as_deref()).map(line).filter(|v| !v.is_empty()).collect();
                let items = if items.is_empty() { value } else { items.join(", ") };
                if !items.is_empty() { out.push_str(&if name.is_empty() { items } else { format!("{name}: {items}") }); out.push('\n'); }
            }
            _ => {
                // A name with no value is only a label of the box.
                if !value.is_empty() && value != name { out.push_str(&if name.is_empty() { value } else { format!("{name}: {value}") }); out.push('\n'); }
                facts(inner, out);
            }
        }
    }
}

pub fn text(sections: &str, infoboxes: &str, tables: &str) -> String {
    let parts: Vec<Part> = serde_json::from_str(sections).unwrap_or_default();
    let boxes: Vec<Part> = serde_json::from_str(infoboxes).unwrap_or_default();
    let held: Vec<Table> = serde_json::from_str(tables).unwrap_or_default();
    let tables: HashMap<&str, &Table> = held.iter().map(|t| (t.identifier.as_ref(), t)).collect();
    let mut out = String::with_capacity(sections.len() / 2);
    // The opening first, then the facts, then the rest.
    let opening = usize::from(parts.first().is_some_and(|p| p.name.as_deref() == Some("Abstract")));
    write(&parts[..opening], &tables, &mut out);
    let mut known = String::new();
    facts(&boxes, &mut known);
    if !known.is_empty() { out.push_str("\nQuick facts\n"); out.push_str(&known); }
    write(&parts[opening..], &tables, &mut out);
    out.trim().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_article_keeps_its_words_facts_and_tables_and_drops_the_rest() {
        let sections = r#"[{"type":"section","name":"Abstract","has_parts":[{"type":"paragraph","value":"The tower is 330 metres\n tall.","links":[{"url":"x","text":"y"}],"citations":[{"identifier":"c","text":"[1]"}]}]},
          {"type":"section","name":"History","has_parts":[{"type":"image","images":[{"caption":"no"}]},{"type":"list","has_parts":[{"type":"list_item","value":"Begun in 1887","has_parts":[{"type":"list","has_parts":[{"type":"list_item","value":"in \"Paris\""}]}]}]},
            {"type":"section","name":"Visitors","has_parts":[{"type":"table","table_references":[{"identifier":"t1","confidence_score":1}]}]}]},
          {"type":"section","name":"References","has_parts":[{"type":"paragraph","value":"A book."}]}]"#;
        let boxes = r#"[{"type":"infobox","name":"Infobox building","has_parts":[{"type":"section","name":"Eiffel Tower","has_parts":[{"type":"image","images":[]},{"type":"field","name":"Height","value":"330 m"},{"type":"field","value":"Tour Eiffel"},{"type":"field","name":"Decades","value":"Decades"},{"type":"list","name":"Architects","has_parts":[{"type":"list_item","value":"Sauvestre"},{"type":"list_item","value":"Eiffel"}]}]}]}]"#;
        let tables = r#"[{"identifier":"t1","headers":[[{"value":"Year"},{"value":"People"},{"value":"People"}]],"rows":[[{"value":"2022"},{"value":"5.9 million"},{"value":"5.9 million"}],[{},{}],[{"value":"2023"},{},{"value":"6.3 million"}]]}]"#;
        assert_eq!(text(sections, boxes, tables), "The tower is 330 metres tall.\n\nQuick facts\nEiffel Tower\nHeight: 330 m\nTour Eiffel\nArchitects: Sauvestre, Eiffel\n\nHistory\nBegun in 1887\nin \"Paris\"\n\nVisitors\nYear: 2022; People: 5.9 million\nYear: 2023; People: 6.3 million");
        assert_eq!(text("", "", ""), "");
        assert_eq!(text("not json", "null", "[]"), "");
    }
}
