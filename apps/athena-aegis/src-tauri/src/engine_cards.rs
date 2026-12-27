//! BRAIN-CARD-1: which graphics cards her brain runs on.
//!
//! llama.cpp shares a model out over every card it finds. When another program
//! has filled one of them, that card can give out in the middle of an answer
//! ("device lost on Vulkan1"). The program keeps running and answers every
//! later question with "Compute error.", so she cannot come back by herself.
//! Here is what its log says about that, and which cards the next start gets.
use std::path::Path;

/// One line of `llama-server --list-devices`.
#[derive(Debug, Clone, PartialEq)]
pub struct Listed { pub name: String, pub about: String, pub total_mib: u64, pub free_mib: u64 }

/// What the server is told about the cards.
#[derive(Debug, Clone, PartialEq, Default)]
pub enum Cards {
    /// Nothing: llama.cpp chooses, as it always did.
    #[default]
    Any,
    Only(Vec<String>),
    /// No card at all. Slower, and it answers.
    Processor,
}

impl Cards {
    pub fn args(&self) -> Vec<String> {
        match self {
            Cards::Any => Vec::new(),
            Cards::Only(names) => vec!["--device".into(), names.join(",")],
            Cards::Processor => vec!["--device".into(), "none".into()],
        }
    }
}

/// What the server answers once a card is gone from under it.
pub fn cannot_compute(reply: &str) -> bool { reply.contains("Compute error") }

/// The cards its log says were lost, in the order they went.
pub fn lost_in(log: &str) -> Vec<String> {
    let mut lost: Vec<String> = Vec::new();
    for (at, words) in log.match_indices("device lost on ") {
        let name: String = log[at + words.len()..].chars().take_while(|c| c.is_ascii_alphanumeric()).take(24).collect();
        if !name.is_empty() && !lost.contains(&name) { lost.push(name); }
    }
    lost
}

/// The end of its log, where the reason stands.
pub fn log_end(log: Option<&Path>) -> String {
    use std::io::{Read, Seek, SeekFrom};
    const END: u64 = 256 * 1024;
    let read = || -> std::io::Result<Vec<u8>> {
        let mut file = std::fs::File::open(log.ok_or(std::io::ErrorKind::NotFound)?)?;
        let size = file.metadata()?.len();
        file.seek(SeekFrom::Start(size.saturating_sub(END)))?;
        let mut bytes = Vec::new();
        file.take(END).read_to_end(&mut bytes)?;
        Ok(bytes)
    };
    String::from_utf8_lossy(&read().unwrap_or_default()).into_owned()
}

/// "  Vulkan0: NVIDIA GeForce RTX 3090 (24576 MiB, 23012 MiB free)". A name
/// can have brackets of its own, so the numbers are read from the end.
pub fn listed(printed: &str) -> Vec<Listed> {
    printed.lines().filter_map(|line| {
        let (name, rest) = line.trim().split_once(": ")?;
        let (about, room) = rest.strip_suffix(" MiB free)")?.rsplit_once(" (")?;
        let (total, free) = room.split_once(" MiB, ")?;
        let plain = !name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric());
        plain.then_some(Listed { name: name.into(), about: about.trim().into(), total_mib: total.parse().ok()?, free_mib: free.parse().ok()? })
    }).collect()
}

/// Which cards this start gets.
///
/// `own` names the cards with memory of their own, as Windows lists them: a
/// card named to llama.cpp is used, also the slow one built into the processor
/// that it would have passed over. `lost` is every loss since Athena was
/// opened. `need_mib` is what the brain takes.
pub fn choose(found: &[Listed], own: &[String], lost: &[String], need_mib: u64) -> Cards {
    let named: Vec<&Listed> = found.iter().filter(|card| own.contains(&card.about)).collect();
    let cards = if named.is_empty() { found.iter().collect() } else { named };
    let names = |cards: &[&Listed]| Cards::Only(cards.iter().map(|card| card.name.clone()).collect());
    if !lost.is_empty() {
        let left: Vec<&Listed> = cards.iter().copied().filter(|card| !lost.contains(&card.name)).collect();
        return match (left.is_empty(), lost.len()) {
            // Her only card. It is there again after the computer slept or its
            // driver started anew, so it gets a second chance, and no third.
            (true, 1) => Cards::Any,
            (true, _) => Cards::Processor,
            _ => names(&left),
        };
    }
    // A card that something else has more than half filled is left alone, but
    // only when the brain fits on the others.
    let roomy: Vec<&Listed> = cards.iter().copied().filter(|card| card.free_mib * 2 >= card.total_mib).collect();
    let room: u64 = roomy.iter().map(|card| card.free_mib).sum();
    if roomy.len() < cards.len() && !roomy.is_empty() && room >= need_mib { names(&roomy) } else { Cards::Any }
}

/// What the files take on the cards, with room for the conversation.
pub fn need_mib(files: &[&Path]) -> u64 {
    files.iter().filter_map(|file| std::fs::metadata(file).ok()).map(|about| about.len() >> 20).sum::<u64>() + 3 * 1024
}

/// Ask the engine what it finds. A printout that does not come within some
/// seconds says nothing, and then llama.cpp chooses as before.
#[cfg_attr(target_os = "android", allow(dead_code))]
pub fn ask(runtime: &Path) -> Vec<Listed> {
    use std::{io::Read, process::{Command, Stdio}, time::{Duration, Instant}};
    let mut command = Command::new(runtime);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let Ok(mut child) = command.arg("--list-devices").stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn() else { return Vec::new() };
    let since = Instant::now();
    while matches!(child.try_wait(), Ok(None)) {
        if since.elapsed() > Duration::from_secs(8) {
            let _ = child.kill();
            return Vec::new();
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    let mut printed = String::new();
    if let Some(out) = child.stdout.take() { let _ = out.take(16 * 1024).read_to_string(&mut printed); }
    listed(&printed)
}

/// The line under System readiness, when she runs without a card that gave out.
pub fn told(cards: &Cards, lost: &[String]) -> Option<(&'static str, String)> {
    let names = lost.join(", ");
    if lost.is_empty() { return None; }
    match cards {
        Cards::Any => None,
        Cards::Processor => Some(("blocked", format!("Lost {names}. The model runs on the processor until Athena is opened again."))),
        Cards::Only(left) => Some(("info", format!("Lost {names}. The model runs on {} until Athena is opened again.", left.join(", ")))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TWO: &str = "Available devices:\n  Vulkan0: NVIDIA GeForce RTX 3090 (24576 MiB, 23012 MiB free)\n  Vulkan1: NVIDIA GeForce RTX 3090 (24576 MiB, 3100 MiB free)\n  Vulkan2: AMD Radeon(TM) Graphics (32000 MiB, 31000 MiB free)\n";
    const BIG: u64 = 19_500;
    fn own() -> Vec<String> { vec!["NVIDIA GeForce RTX 3090".into(); 2] }
    fn named(names: &[&str]) -> Vec<String> { names.iter().map(|name| name.to_string()).collect() }
    fn only(names: &[&str]) -> Cards { Cards::Only(named(names)) }

    #[test]
    fn the_printout_of_the_engine_is_read() {
        let found = listed(TWO);
        assert_eq!(found.len(), 3);
        assert_eq!(found[1], Listed { name: "Vulkan1".into(), about: "NVIDIA GeForce RTX 3090".into(), total_mib: 24_576, free_mib: 3_100 });
        // As b13636 printed it in Linux on a card drawn in software.
        assert_eq!(listed("  Vulkan0: llvmpipe (LLVM 20.1.2, 256 bits) (16087 MiB, 15116 MiB free)")[0].about, "llvmpipe (LLVM 20.1.2, 256 bits)");
        for nothing in ["", "Available devices:\n  (none)\n", "  a,b: x (1 MiB, 1 MiB free)", "  Vulkan0: x (many MiB, 1 MiB free)"] { assert!(listed(nothing).is_empty(), "{nothing}"); }
    }

    #[test]
    fn a_lost_card_is_read_from_the_log() {
        let log = "srv  log: ok\nggml_vulkan: device lost on Vulkan1\ngraph_compute failed\nggml_vulkan: device lost on Vulkan1 waiting for submission (nodes 0 to 9):\nggml_vulkan: device lost on Vulkan0, likely caused by\n";
        assert_eq!(lost_in(log), ["Vulkan1", "Vulkan0"]);
        assert!(lost_in("all is well\ndevice lost on ").is_empty());
        assert!(cannot_compute(r#"{"error":{"code":500,"message":"Compute error.","type":"server_error"}}"#));
        assert!(!cannot_compute(r#"{"error":{"code":400,"type":"exceed_context_size_error"}}"#));
    }

    #[test]
    fn only_the_end_of_a_long_log_is_read() {
        let path = std::env::temp_dir().join(format!("athena-cards-{}.log", uuid::Uuid::new_v4()));
        std::fs::write(&path, format!("device lost on Vulkan7\n{}\ndevice lost on Vulkan1\n", "x".repeat(300 * 1024))).unwrap();
        assert_eq!(lost_in(&log_end(Some(&path))), ["Vulkan1"]);
        std::fs::remove_file(&path).unwrap();
        assert_eq!(log_end(Some(&path)), "");
        assert_eq!(log_end(None), "");
    }

    #[test]
    fn a_lost_card_is_left_out_and_built_in_graphics_never_take_its_place() {
        let found = listed(TWO);
        assert_eq!(choose(&found, &own(), &named(&["Vulkan1"]), BIG), only(&["Vulkan0"]));
        assert_eq!(choose(&found, &own(), &named(&["Vulkan1", "Vulkan0"]), BIG), Cards::Processor);
        assert_eq!(only(&["Vulkan0", "Vulkan3"]).args(), ["--device", "Vulkan0,Vulkan3"]);
        assert_eq!(Cards::Processor.args(), ["--device", "none"]);
        assert!(Cards::Any.args().is_empty());
    }

    #[test]
    fn her_only_card_gets_one_more_try() {
        let one = &listed(TWO)[..1];
        assert_eq!(choose(one, &own()[..1], &named(&["Vulkan0"]), BIG), Cards::Any);
        assert_eq!(choose(one, &own()[..1], &named(&["Vulkan0", "Vulkan0"]), BIG), Cards::Processor);
        // The engine could not say what it finds, or finds the lost card no more.
        assert_eq!(choose(&[], &own(), &named(&["Vulkan1"]), BIG), Cards::Any);
    }

    #[test]
    fn a_card_that_is_full_is_left_alone_only_when_she_fits_without_it() {
        let mut found = listed(TWO);
        assert_eq!(choose(&found, &own(), &[], BIG), only(&["Vulkan0"]));
        assert_eq!(choose(&found, &own(), &[], 40_000), Cards::Any, "she needs both");
        found[1].free_mib = 23_000;
        assert_eq!(choose(&found, &own(), &[], BIG), Cards::Any, "nothing is full");
        (found[0].free_mib, found[1].free_mib) = (900, 900);
        assert_eq!(choose(&found, &own(), &[], 1), Cards::Any, "all are full");
    }

    #[test]
    fn system_readiness_says_what_happened() {
        assert_eq!(told(&only(&["Vulkan0"]), &[]), None, "a full card left alone is no news");
        assert_eq!(told(&Cards::Any, &named(&["Vulkan0"])), None, "it got its second chance");
        assert_eq!(told(&Cards::Processor, &named(&["Vulkan0", "Vulkan0"])).unwrap().0, "blocked");
        let (status, detail) = told(&only(&["Vulkan0"]), &named(&["Vulkan1"])).unwrap();
        assert_eq!(status, "info");
        assert!(detail.contains("Lost Vulkan1") && detail.contains("runs on Vulkan0"));
    }
}
