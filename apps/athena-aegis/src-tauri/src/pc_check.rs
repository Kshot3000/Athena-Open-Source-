//! FIRST-RUN-1: what this PC has, for the set-up window.
//!
//! Three facts, read when the window asks and sent nowhere: total memory,
//! free space where the downloads go, and the graphics cards the shipped
//! llama.cpp runtime itself lists. Asking the runtime means a card is named
//! only when her engine can really use it.
use serde::Serialize;
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Card {
    pub name: String,
    pub bytes: u64,
    /// The card's own memory. Built-in graphics report the PC's memory.
    pub dedicated: bool,
}

#[derive(Serialize, Debug)]
pub struct PcFacts {
    pub memory_bytes: u64,
    pub free_bytes: Option<u64>,
    /// None when the runtime could not be asked; empty when it found none.
    pub cards: Option<Vec<Card>>,
}

/// Lines such as `  CUDA0: NVIDIA GeForce RTX 4090 (24563 MiB, 22994 MiB free)`
/// after `Available devices:`. Anything else is not a card.
pub fn read_cards(listing: &str) -> Option<Vec<Card>> {
    let mut lines = listing.lines().skip_while(|line| line.trim() != "Available devices:");
    lines.next()?;
    Some(lines.filter_map(|line| {
        let (id, rest) = line.trim().split_once(": ")?;
        let (name, size) = rest.strip_suffix(" MiB free)")?.rsplit_once(" (")?;
        let mib: u64 = size.split_once(" MiB,")?.0.parse().ok()?;
        let name: String = name.chars().filter(|c| !c.is_control()).take(80).collect();
        (!name.trim().is_empty() && mib > 0).then(|| Card { name, bytes: mib * 1024 * 1024, dedicated: id.starts_with("CUDA") })
    }).collect())
}

/// Ask the runtime which devices it can use. It prints them and exits.
fn list_cards(runtime: &Path, limit: Duration) -> Option<Vec<Card>> {
    let mut command = Command::new(runtime);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut child = command.arg("--list-devices")
        .stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn().ok()?;
    let started = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if started.elapsed() < limit => std::thread::sleep(Duration::from_millis(50)),
            _ => { let _ = child.kill(); let _ = child.wait(); return None; }
        }
    }
    read_cards(&String::from_utf8_lossy(&child.wait_with_output().ok()?.stdout))
}

/// `runtime` is the hash-checked server, or None.
pub fn collect(downloads: &Path, runtime: Option<&Path>) -> PcFacts {
    let mut system = sysinfo::System::new();
    system.refresh_memory();
    // The folder may not exist before the first download.
    let place = downloads.ancestors().find(|p| p.is_dir());
    PcFacts {
        memory_bytes: system.total_memory(),
        free_bytes: place.and_then(|p| fs4::available_space(p).ok()),
        cards: runtime.and_then(|path| list_cards(path, Duration::from_secs(15))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cards_are_read_from_the_runtime_listing_only() {
        let text = "ggml_cuda_init: found 1 CUDA devices\r\nAvailable devices:\r\n  CUDA0: NVIDIA GeForce RTX 4090 (24563 MiB, 22994 MiB free)\r\n  \
            Vulkan0: Intel(R) UHD Graphics (P630) (16211 MiB, 15000 MiB free)\r\n  odd line\r\n  X: (1 MiB, 1 MiB free)\r\n";
        assert_eq!(read_cards(text).unwrap(), [
            Card { name: "NVIDIA GeForce RTX 4090".into(), bytes: 24563 * 1024 * 1024, dedicated: true },
            Card { name: "Intel(R) UHD Graphics (P630)".into(), bytes: 16211 * 1024 * 1024, dedicated: false },
        ]);
        assert_eq!(read_cards("Available devices:\n  (none)\n"), Some(vec![]));
        assert_eq!(read_cards("error: unknown argument\n"), None);
    }

    #[test]
    fn this_machine_answers_before_any_download_folder_exists() {
        let facts = collect(&std::env::temp_dir().join("athena-not-there/models"), Some(Path::new("/no/such/runtime")));
        assert!(facts.memory_bytes > 256 * 1024 * 1024);
        assert!(facts.free_bytes.is_some());
        assert_eq!(facts.cards, None);
    }

    #[cfg(unix)]
    #[test]
    fn a_runtime_that_hangs_is_stopped() {
        use std::os::unix::fs::PermissionsExt;
        let path = std::env::temp_dir().join(format!("athena-slow-{}", uuid::Uuid::new_v4()));
        std::fs::write(&path, "#!/bin/sh\nexec sleep 30\n").unwrap();
        std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755)).unwrap();
        let started = Instant::now();
        assert_eq!(list_cards(&path, Duration::from_millis(200)), None);
        assert!(started.elapsed() < Duration::from_secs(5));
        std::fs::remove_file(&path).unwrap();
    }

    /// With a real llama-server: ATHENA_RUNTIME=/path/to/llama-server.
    #[test]
    fn a_real_runtime_is_understood() {
        let Some(path) = std::env::var_os("ATHENA_RUNTIME") else { return };
        assert!(list_cards(Path::new(&path), Duration::from_secs(15)).is_some());
    }
}
