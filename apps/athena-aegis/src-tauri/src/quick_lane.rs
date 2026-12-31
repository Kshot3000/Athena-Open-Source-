//! QUICK-REPLY-1: a small model for quick replies, the full brain for
//! hard questions.
//!
//! ui/quick-lane.mjs decides, with plain rules, which messages are quick:
//! greetings, thanks and simple settled facts. This module holds what the
//! native side does with one. A quick reply runs with thinking off, no
//! tools and a short prompt, on the bundled Qwen3.5-4B:
//!
//! * when the 4B is Athena's brain, on the server already running;
//! * when the owner chose a larger brain, on a second 4B server beside
//!   it, started only on a PC with room for both (`room_for_helper`).
//!   Without room, the chosen brain gives the quick reply itself.
//!
//! Measured on a 4-core CPU with the pinned files (issue #196): the 4B
//! began a one-line answer after 23.4 s with the default hidden thinking
//! and after 0.9 s without it. The 0.8B and 2B are faster still, but got
//! plain facts wrong on 30 everyday questions, so neither is used here.
//!
//! Nothing here relaxes a check: the message passes the same native
//! screens (lib.rs `prepare_chat`) and the reply the same stream gate.
#![cfg_attr(target_os = "android", allow(dead_code))]

/// Short on purpose: every token here is read before her first word, and
/// the evidence rules of the full prompt made one-line answers ramble.
/// KITCHEN-TABLE-1: "how are you" got "I am ready to assist you on this final
/// day of 2026". The four examples did what "warm and direct" did not.
pub const QUICK_PROMPT: &str =
    "You are Athena, goddess of wisdom and strategy, the owner's assistant and companion, living on their own device. \
     Talk the way a wise old friend does: everyday words, contractions, one or two short sentences. No emoji, headings or lists. \
     Answer only what was asked. If you are not sure of a fact, say so plainly. \
     Never claim to have done or looked up anything in this reply.\n\
     \n\
     This is how you talk:\n\
     Owner: hey\n\
     Athena: Hello there. What's on your mind?\n\
     Owner: how are you\n\
     Athena: Can't complain. How about you?\n\
     Owner: thanks\n\
     Athena: Anytime.\n\
     Owner: what's the capital of Peru\n\
     Athena: Lima.";
/// Three short sentences fit well inside this. A reply that reaches it
/// was not a quick one: it is dropped and the full brain answers.
pub const QUICK_MAX_TOKENS: i64 = 200;
pub const QUICK_TEMPERATURE: f64 = 0.4;
/// The longest message the quick lane accepts (ui/quick-lane.mjs).
pub const MAX_QUICK_BYTES: usize = 160;
/// The window of the second 4B server. One short message and its reply.
pub const HELPER_CONTEXT_TOKENS: usize = 4_096;

const GIB_KIB: u64 = 1024 * 1024;
/// The 4B in this window took 5.6 GiB on a CPU-only machine. The big
/// model's file is memory-mapped, so its pages can look "available":
/// the total is checked too, not just what is free now.
const HELPER_MIN_TOTAL_KIB: u64 = 30 * GIB_KIB; // a "32 GB" PC
const HELPER_MIN_AVAILABLE_KIB: u64 = 8 * GIB_KIB;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Memory {
    pub total_kib: u64,
    pub available_kib: u64,
}

/// Unreadable memory means no second model: a slower quick reply is
/// better than a PC pushed into swapping.
pub fn room_for_helper(memory: Option<Memory>) -> bool {
    memory.is_some_and(|m| m.total_kib >= HELPER_MIN_TOTAL_KIB && m.available_kib >= HELPER_MIN_AVAILABLE_KIB)
}

#[cfg(windows)]
pub fn device_memory() -> Option<Memory> {
    /// MEMORYSTATUSEX (sysinfoapi.h).
    #[repr(C)]
    struct Status {
        length: u32,
        load: u32,
        total_phys: u64,
        avail_phys: u64,
        total_page_file: u64,
        avail_page_file: u64,
        total_virtual: u64,
        avail_virtual: u64,
        avail_extended_virtual: u64,
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GlobalMemoryStatusEx(status: *mut Status) -> i32;
    }
    let mut status = Status {
        length: std::mem::size_of::<Status>() as u32,
        load: 0, total_phys: 0, avail_phys: 0, total_page_file: 0, avail_page_file: 0,
        total_virtual: 0, avail_virtual: 0, avail_extended_virtual: 0,
    };
    // SAFETY: `status` is a live, writable MEMORYSTATUSEX whose length
    // field is set as the call requires; the call keeps no pointer to it.
    let ok = unsafe { GlobalMemoryStatusEx(&mut status) } != 0;
    ok.then_some(Memory { total_kib: status.total_phys / 1024, available_kib: status.avail_phys / 1024 })
}

#[cfg(not(windows))]
pub fn device_memory() -> Option<Memory> {
    memory_from(&std::fs::read_to_string("/proc/meminfo").ok()?)
}

#[cfg_attr(windows, allow(dead_code))]
fn memory_from(meminfo: &str) -> Option<Memory> {
    let field = |name: &str| meminfo.lines().find_map(|line| {
        line.strip_prefix(name)?.split_whitespace().next()?.parse::<u64>().ok()
    });
    Some(Memory { total_kib: field("MemTotal:")?, available_kib: field("MemAvailable:")? })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_second_model_needs_a_large_pc_with_room_left() {
        let gib = |total: u64, available: u64| Some(Memory { total_kib: total * GIB_KIB, available_kib: available * GIB_KIB });
        assert!(room_for_helper(gib(31, 9)));
        assert!(!room_for_helper(gib(31, 7)), "too little free");
        assert!(!room_for_helper(gib(24, 20)), "mapped model pages can look free");
        assert!(!room_for_helper(None), "unreadable memory starts nothing");
    }

    #[test]
    fn meminfo_needs_both_fields() {
        assert_eq!(memory_from("MemTotal: 100 kB\nMemFree: 5 kB\nMemAvailable: 40 kB\n"),
            Some(Memory { total_kib: 100, available_kib: 40 }));
        assert_eq!(memory_from("MemTotal: 100 kB\n"), None);
        assert_eq!(memory_from("MemTotal: lots\nMemAvailable: 40 kB"), None);
    }
}
