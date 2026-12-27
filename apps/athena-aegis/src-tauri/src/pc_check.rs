//! FIRST-RUN-1: what this PC has, for the set-up window.
//!
//! Three facts, read when the window asks and sent nowhere: total memory,
//! free space where the downloads go, and the graphics cards Windows lists
//! with the memory each has to itself. Windows is asked, not her engine:
//! the engine prints no such split, and a printout says nothing if it stalls.
use serde::Serialize;
use std::path::Path;

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Card {
    pub name: String,
    pub bytes: u64,
    /// It has memory of its own. Built-in graphics borrow the PC's.
    pub dedicated: bool,
}

#[derive(Serialize, Debug)]
pub struct PcFacts {
    pub memory_bytes: Option<u64>,
    pub free_bytes: Option<u64>,
    /// None when Windows could not be asked; empty when it named none.
    pub cards: Option<Vec<Card>>,
}

/// One adapter as Windows describes it. The software one is not a card.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn card(name: &[u16], own: u64, shared: u64, vendor: u32, flags: u32) -> Option<Card> {
    const MICROSOFT: u32 = 0x1414;
    const SOFTWARE: u32 = 2;
    if vendor == MICROSOFT || flags & SOFTWARE != 0 { return None; }
    let end = name.iter().position(|c| *c == 0).unwrap_or(name.len());
    let name: String = String::from_utf16_lossy(&name[..end]).chars().filter(|c| !c.is_control()).take(80).collect();
    // Built-in graphics keep a few hundred megabytes for themselves.
    let dedicated = own >= 1 << 30;
    let bytes = if dedicated { own } else { shared };
    (!name.trim().is_empty() && bytes > 0).then(|| Card { name: name.trim().into(), bytes, dedicated })
}

#[cfg(target_os = "windows")]
fn cards() -> Option<Vec<Card>> {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1};
    let factory: IDXGIFactory1 = unsafe { CreateDXGIFactory1() }.ok()?;
    let mut found = Vec::new();
    for index in 0..16 {
        let Ok(adapter) = (unsafe { factory.EnumAdapters1(index) }) else { break };
        let Ok(about) = (unsafe { adapter.GetDesc1() }) else { continue };
        found.extend(card(&about.Description, about.DedicatedVideoMemory as u64, about.SharedSystemMemory as u64, about.VendorId, about.Flags));
    }
    Some(found)
}
#[cfg(not(target_os = "windows"))]
fn cards() -> Option<Vec<Card>> { None }

/// BRAIN-CARD-1: the names of the cards with memory of their own.
#[cfg_attr(target_os = "android", allow(dead_code))]
pub fn own_cards() -> Vec<String> {
    cards().unwrap_or_default().into_iter().filter(|card| card.dedicated).map(|card| card.name).collect()
}

pub fn collect(downloads: &Path) -> PcFacts {
    // The folder may not exist before the first download.
    let place = downloads.ancestors().find(|p| p.is_dir());
    PcFacts {
        memory_bytes: crate::quick_lane::device_memory().map(|m| m.total_kib * 1024),
        free_bytes: place.and_then(|p| fs4::available_space(p).ok()),
        cards: cards(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_card_has_memory_of_its_own_and_built_in_graphics_do_not() {
        let wide = |text: &str| { let mut name: Vec<u16> = text.encode_utf16().collect(); name.resize(128, 0); name };
        let (gib, mib) = (1u64 << 30, 1u64 << 20);
        assert_eq!(card(&wide("NVIDIA GeForce RTX 4090"), 24142 * mib, 16 * gib, 0x10de, 0),
            Some(Card { name: "NVIDIA GeForce RTX 4090".into(), bytes: 24142 * mib, dedicated: true }));
        assert_eq!(card(&wide("Intel(R) UHD Graphics 770"), 128 * mib, 16 * gib, 0x8086, 0),
            Some(Card { name: "Intel(R) UHD Graphics 770".into(), bytes: 16 * gib, dedicated: false }));
        assert_eq!(card(&wide("Microsoft Basic Render Driver"), 0, 16 * gib, 0x1414, 2), None);
        assert_eq!(card(&wide(""), 8 * gib, 0, 0x10de, 0), None);
    }

    #[test]
    fn this_machine_answers_before_any_download_folder_exists() {
        let facts = collect(&std::env::temp_dir().join("athena-not-there/models"));
        assert!(facts.memory_bytes.unwrap() > 256 * 1024 * 1024);
        assert!(facts.free_bytes.is_some());
        assert_eq!(facts.cards.is_some(), cfg!(target_os = "windows"));
        println!("{facts:?}");
    }
}
