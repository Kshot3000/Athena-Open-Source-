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

/// BRAIN-CARD-1: a card with memory of its own. BRAIN-CARD-2: `free_mib` is
/// what no program has taken, or None when Windows would not say.
#[derive(Debug, Clone, PartialEq)]
pub struct Own { pub name: String, pub free_mib: Option<u64> }

/// In the order Windows lists them, which is also the order Vulkan's loader
/// hands them to the engine.
#[cfg(target_os = "windows")]
pub fn own_cards() -> Vec<Own> {
    use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1};
    let Ok(factory) = (unsafe { CreateDXGIFactory1::<IDXGIFactory1>() }) else { return Vec::new() };
    let mut own = Vec::new();
    for index in 0..16 {
        let Ok(adapter) = (unsafe { factory.EnumAdapters1(index) }) else { break };
        let Ok(about) = (unsafe { adapter.GetDesc1() }) else { continue };
        let Some(card) = card(&about.Description, about.DedicatedVideoMemory as u64, about.SharedSystemMemory as u64, about.VendorId, about.Flags) else { continue };
        if card.dedicated { own.push((card, about.AdapterLuid)); }
    }
    // With one card there is nothing to choose, so nobody asks what is free.
    let taken = if own.len() < 2 { Vec::new() } else { taken().unwrap_or_default() };
    own.into_iter().map(|(card, luid)| Own {
        free_mib: taken_of(&taken, luid.HighPart, luid.LowPart).map(|bytes| card.bytes.saturating_sub(bytes) >> 20),
        name: card.name,
    }).collect()
}
#[cfg(not(target_os = "windows"))]
#[cfg_attr(target_os = "android", allow(dead_code))]
pub fn own_cards() -> Vec<Own> { Vec::new() }

/// What all programs together have taken of one card. Windows calls it by its
/// number: "luid_0x00000000_0x00011C4E_phys_0", one line for each linked part.
#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn taken_of(taken: &[(String, u64)], high: i32, low: u32) -> Option<u64> {
    let card = format!("luid_0x{high:08x}_0x{low:08x}_phys_");
    let parts: Vec<u64> = taken.iter().filter(|(name, _)| name.to_ascii_lowercase().starts_with(&card)).map(|(_, bytes)| *bytes).collect();
    (!parts.is_empty()).then(|| parts.iter().sum())
}

/// The numbers Task Manager shows as dedicated GPU memory. The engine's own
/// "MiB free" is what Windows would let it have, also on a card that another
/// program has filled.
#[cfg(target_os = "windows")]
fn taken() -> Option<Vec<(String, u64)>> {
    use windows::{core::w, Win32::System::Performance::*};
    struct Query(PDH_HQUERY);
    impl Drop for Query { fn drop(&mut self) { unsafe { PdhCloseQuery(self.0); } } }
    // SAFETY: documented calls. The query is closed on every way out, and the
    // names are read while the buffer that holds them is alive.
    unsafe {
        let mut query = PDH_HQUERY::default();
        if PdhOpenQueryW(None, 0, &mut query) != 0 { return None; }
        let query = Query(query);
        let mut counter = PDH_HCOUNTER::default();
        if PdhAddEnglishCounterW(query.0, w!("\\GPU Adapter Memory(*)\\Dedicated Usage"), 0, &mut counter) != 0 { return None; }
        if PdhCollectQueryData(query.0) != 0 { return None; }
        let (mut bytes, mut count) = (0u32, 0u32);
        if PdhGetFormattedCounterArrayW(counter, PDH_FMT_LARGE, &mut bytes, &mut count, None) != PDH_MORE_DATA || bytes > 1 << 20 { return None; }
        let one = std::mem::size_of::<PDH_FMT_COUNTERVALUE_ITEM_W>();
        let mut items = vec![PDH_FMT_COUNTERVALUE_ITEM_W::default(); (bytes as usize).div_ceil(one)];
        if PdhGetFormattedCounterArrayW(counter, PDH_FMT_LARGE, &mut bytes, &mut count, Some(items.as_mut_ptr())) != 0 { return None; }
        Some(items.iter().take(count as usize).filter(|item| item.FmtValue.CStatus == 0 || item.FmtValue.CStatus == 1).filter_map(|item| {
            Some((item.szName.to_string().ok()?, u64::try_from(item.FmtValue.Anonymous.largeValue).ok()?))
        }).collect())
    }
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
    fn what_is_taken_is_read_by_the_number_of_the_card() {
        let taken: Vec<(String, u64)> = [("luid_0x00000000_0x00011C4E_phys_0", 21), ("luid_0x00000000_0x00011c4e_phys_1", 2), ("luid_0x00000001_0x00011C4E_phys_0", 5)]
            .map(|(name, bytes)| (name.to_string(), bytes)).to_vec();
        assert_eq!(taken_of(&taken, 0, 0x11c4e), Some(23));
        assert_eq!(taken_of(&taken, 1, 0x11c4e), Some(5));
        assert_eq!(taken_of(&taken, 0, 0x11c4), None, "a card Windows did not name");
        // On a PC with two cards this prints what the next start would go by.
        println!("{:?}", own_cards());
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
