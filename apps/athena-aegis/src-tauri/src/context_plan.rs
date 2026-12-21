//! CONTEXT-1 (2026-12-10): the serving window fits the device instead
//! of a flat 4,096 tokens.
//!
//! A 4,096-token window has to hold the persona prompt, her memory
//! notes, the conversation, any file she reads for an agent step and
//! a 768-token answer. One shared file could fill most of it, and long
//! chats lost their beginning after a few turns.
//!
//! Qwen3.5 makes a larger window cheap. In the pinned llama.cpp
//! (src/models/qwen35.cpp) only every fourth layer is full attention
//! (full_attention_interval = 4). The others are Gated DeltaNet layers
//! with a fixed-size state. KV cache therefore grows on 6 layers of
//! the 2B (24 layers) and 8 of the 4B (32), so each extra token costs
//! about a quarter of what a dense model of the same depth pays.
//!
//! Model tiers (docs/MODEL_POLICY.md, locked by Kyle 2026-12-11):
//! capable PC Qwen4-35B-A3B, weaker PC and phone Qwen3.5-4B (on the
//! Hexagon NPU where the phone has one), Qwen3.5-2B on the CPU as the
//! weaker-phone fallback. The window is per device, not per model.
//!
//! Windows: 16,384 tokens. With CUDA, llama.cpp's default --fit puts
//! the cache in VRAM and offloads fewer layers if it must. CPU-only
//! PCs keep the cache in RAM.
//! Android: chosen by the phone's total RAM. The large-phone window is
//! the one measured with the 4B on Kyle's Fold7 (12,288 tokens, 1.69
//! GiB RAM still free after the run; council/reviews/
//! phone_hexagon_fold7_2026-12-11.md), not more. The prompt cache keeps
//! each turn incremental, so a long window costs time only when an
//! old, long chat is reopened.
//! The test rig's local server keeps the 4,096 window its serving
//! config declares (lib.rs uses this module for the bundled runtime only).
#![cfg_attr(not(target_os = "android"), allow(dead_code))]

/// The smallest window any path serves, and the rig server's window.
pub const BASE_CONTEXT_TOKENS: usize = 4_096;
/// The bundled Windows runtime's window.
#[cfg_attr(target_os = "android", allow(dead_code))]
pub const PC_CONTEXT_TOKENS: usize = 16_384;
/// Phone windows by total RAM. MemTotal reads below the marketed size:
/// "8 GB" phones report about 7.3-7.6 GiB and "12 GB" about 10.8-11.4 GiB
/// (Kyle's Fold7: 10.84 GiB).
pub const PHONE_LARGE_CONTEXT_TOKENS: usize = 12_288;
pub const PHONE_MEDIUM_CONTEXT_TOKENS: usize = 8_192;
const GIB_KIB: u64 = 1024 * 1024;
const PHONE_LARGE_MIN_KIB: u64 = 10 * GIB_KIB + GIB_KIB / 2; // 10.5 GiB
const PHONE_MEDIUM_MIN_KIB: u64 = 6 * GIB_KIB + GIB_KIB / 2; // 6.5 GiB
/// The most any status may claim. A larger value is a bug or tampering
/// and falls back to the base window (mirrored in ui/model-bridge.js).
pub const MAX_CONTEXT_TOKENS: usize = 65_536;

/// The phone window for this much total RAM (KiB, from /proc/meminfo).
pub fn phone_context(mem_total_kib: Option<u64>) -> usize {
    match mem_total_kib {
        Some(kib) if kib >= PHONE_LARGE_MIN_KIB => PHONE_LARGE_CONTEXT_TOKENS,
        Some(kib) if kib >= PHONE_MEDIUM_MIN_KIB => PHONE_MEDIUM_CONTEXT_TOKENS,
        _ => BASE_CONTEXT_TOKENS,
    }
}

/// MemTotal in KiB from /proc/meminfo text.
pub fn mem_total_kib(meminfo: &str) -> Option<u64> {
    meminfo.lines().find_map(|line| {
        let rest = line.strip_prefix("MemTotal:")?;
        let mut parts = rest.split_whitespace();
        let value: u64 = parts.next()?.parse().ok()?;
        (parts.next() == Some("kB")).then_some(value)
    })
}

/// The window the bundled runtime is launched with on this device.
pub fn device_context() -> usize {
    #[cfg(target_os = "android")]
    {
        phone_context(std::fs::read_to_string("/proc/meminfo").ok().as_deref().and_then(mem_total_kib))
    }
    #[cfg(not(target_os = "android"))]
    {
        PC_CONTEXT_TOKENS
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn phones_get_the_window_their_ram_affords() {
        let gib = |g: f64| Some((g * GIB_KIB as f64) as u64);
        assert_eq!(phone_context(gib(3.6)), 4_096, "4 GB phone");
        assert_eq!(phone_context(gib(5.5)), 4_096, "6 GB phone");
        assert_eq!(phone_context(gib(7.4)), 8_192, "8 GB phone");
        assert_eq!(phone_context(gib(10.84)), 12_288, "Kyle's Fold7, the measured 4B window");
        assert_eq!(phone_context(gib(15.0)), 12_288, "16 GB phone");
        assert_eq!(phone_context(None), 4_096, "unreadable meminfo stays safe");
    }

    #[test]
    fn meminfo_is_parsed_strictly() {
        let text = "MemTotal:       11534336 kB\nMemFree:          812344 kB\n";
        assert_eq!(mem_total_kib(text), Some(11_534_336));
        assert_eq!(mem_total_kib("MemFree: 1 kB\n"), None);
        assert_eq!(mem_total_kib("MemTotal: lots kB\n"), None);
        assert_eq!(mem_total_kib("MemTotal: 1024 MB\n"), None, "only kB is understood");
    }

    #[test]
    fn every_window_is_bounded_and_at_least_the_base() {
        for ctx in [BASE_CONTEXT_TOKENS, PC_CONTEXT_TOKENS, PHONE_MEDIUM_CONTEXT_TOKENS, PHONE_LARGE_CONTEXT_TOKENS] {
            assert!((BASE_CONTEXT_TOKENS..=MAX_CONTEXT_TOKENS).contains(&ctx));
            assert_eq!(ctx % 256, 0, "llama.cpp pads the window to 256");
        }
    }
}
