//! PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST: "Make 4B
//! Hexagon the phone Athena"; "We can offer the 0.8b option also for
//! slower phones"): one Android binary, two packaged variants.
//!
//! The packer writes exactly one word into the signed APK asset
//! `assets/athena-qwen/phone-variant` ("standard" or "lite"). That
//! word only SELECTS a variant known here — it never supplies a model
//! hash, byte count, or path, so a tampered asset can at most pick
//! the other pinned model, whose hash check then fails against the
//! packaged weights. A missing or unknown word is an honest error
//! (fail closed): a packaged APK without its variant asset is not a
//! build this app guesses at. The PC paths never read this module's
//! asset; they keep their own manifest-pinned bundle.
//!
//! Standard: Qwen3.5-4B on Hexagon HTP0 or a reason-coded error,
//! never a silent CPU fallback (slower phones get Lite). Device
//! evidence: Kyle's Fold7, 2026-12-12, the fixed Hexagon-or-error
//! test build — Ready at 16.4 tok/s (105 tokens, context 314/12,288,
//! prompt 414 tok/s, first token 0.5 s) against 6.8 tok/s for the
//! same 4B on CPU; Kyle: "Shes works good her voice reading the text
//! slow and is a little choppy but she is fast enough". One phone,
//! one run, the test package — a repo-built standard APK still owes
//! its own device gate.
//! Lite: Qwen3.5-0.8B on the bundled fast/generic CPU runner
//! (PHONE-SPEED-1), no Hexagon libraries in the package. Kyle tested
//! the 0.8B build 2026-12-12 ("It works good", no tok/s reported);
//! the Lite variant packaging itself is not device-tested yet.
//!
//! The same pins live in release/build_android.py (VARIANTS) and the
//! release manifest's android / android_lite rows; tests pin all
//! copies equal.
#![cfg_attr(not(target_os = "android"), allow(dead_code))]

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PhoneVariant {
    Standard,
    /// PHONE-2B-1: a brain only, never the word of a package.
    Middle,
    Lite,
    /// UNCENSORED-1: the same three with their refusals taken out by other
    /// people. Only ever the owner's pick, and never a child's brain.
    StandardFree,
    MiddleFree,
    LiteFree,
}

pub struct VariantPin {
    pub model: &'static str,
    pub model_sha256: &'static str,
    pub model_bytes: u64,
}

impl PhoneVariant {
    /// MODEL-CHOICE-1 (Kyle, 2026-12-23): the brains this app can run. The
    /// standard app carries both engines: Hexagon for the 4B and the CPU
    /// runner for the 0.8B. The Lite app has no Hexagon part.
    /// PHONE-2B-1 (Kyle, 2026-12-23, "Its way to slow on 4b", then "Qwen3.5 2B"
    /// on a card): the 2B comes first. It runs on Hexagon, or on the CPU runner
    /// where Hexagon does not start.
    pub fn brains(self) -> &'static [PhoneVariant] {
        match self {
            PhoneVariant::Standard => &[PhoneVariant::Middle, PhoneVariant::Lite, PhoneVariant::Standard, PhoneVariant::MiddleFree, PhoneVariant::LiteFree, PhoneVariant::StandardFree],
            _ => &[PhoneVariant::Lite, PhoneVariant::LiteFree],
        }
    }

    /// The brain it was made from, which says how it runs on a phone.
    pub fn kin(self) -> PhoneVariant {
        match self { PhoneVariant::StandardFree => PhoneVariant::Standard, PhoneVariant::MiddleFree => PhoneVariant::Middle, PhoneVariant::LiteFree => PhoneVariant::Lite, brain => brain }
    }

    /// Its id in packs.json and the model registry.
    pub fn id(self) -> &'static str {
        match self { PhoneVariant::Standard => "qwen3.5-4b", PhoneVariant::Middle => "qwen3.5-2b", PhoneVariant::Lite => "qwen3.5-0.8b",
            PhoneVariant::StandardFree => "qwen3.5-4b-uncensored", PhoneVariant::MiddleFree => "qwen3.5-2b-uncensored", PhoneVariant::LiteFree => "qwen3.5-0.8b-uncensored" }
    }

    pub fn pin(self) -> VariantPin {
        match self {
            // unsloth/Qwen3.5-4B-GGUF@e87f176479d0855a907a41277aca2f8ee7a09523
            PhoneVariant::Standard => VariantPin {
                model: "Qwen3.5-4B",
                model_sha256: "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4",
                model_bytes: 2_740_937_888,
            },
            // unsloth/Qwen3.5-2B-GGUF@f6d5376be1edb4d416d56da11e5397a961aca8ae
            PhoneVariant::Middle => VariantPin {
                model: "Qwen3.5-2B",
                model_sha256: "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223",
                model_bytes: 1_280_835_840,
            },
            // unsloth/Qwen3.5-0.8B-GGUF@6ab461498e2023f6e3c1baea90a8f0fe38ab64d0
            PhoneVariant::Lite => VariantPin {
                model: "Qwen3.5-0.8B",
                model_sha256: "bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517",
                model_bytes: 532_517_120,
            },
            // hletrd/Qwen3.5-4B-Uncensored-GGUF@6e1b2676f11eb9b1d7bf91856da75bebe2acfd5f
            PhoneVariant::StandardFree => VariantPin {
                model: "Qwen3.5-4B uncensored",
                model_sha256: "da25f8a55cc38af64a255a0d93c1d6e91e11768a9ed0e1a72d6ad73cf6395c41",
                model_bytes: 2_741_241_920,
            },
            // hletrd/Qwen3.5-2B-Uncensored-GGUF@8510c49d454fc39d4c30241c3aa1b85f9fa253f2
            PhoneVariant::MiddleFree => VariantPin {
                model: "Qwen3.5-2B uncensored",
                model_sha256: "c85aec0642255f0b7dd8d8ccb39092dccd4b6ecb028b41745a63a2a70c6ee0ce",
                model_bytes: 1_322_976_576,
            },
            // saidutta69/Qwen3.5-0.8B-heretic@004ae76b396f75e85380a7ecee085571f46ed68d
            PhoneVariant::LiteFree => VariantPin {
                model: "Qwen3.5-0.8B uncensored",
                model_sha256: "35025e4022764c42fe59e68215be9637d40aec92a2db1e422736ac1ab5ce609e",
                model_bytes: 529_296_992,
            },
        }
    }
}

/// Below this a phone starts with the 0.8B: the 2B with its smallest window
/// is a lot to keep for an app on a 4 GB phone.
const ROOMY_KIB: u64 = 5 * 1024 * 1024;

/// The brain a new installation of this app starts with. A full package starts
/// with the one it was built with (`packed`).
fn start_of(app: PhoneVariant, packed: bool, memory_kib: Option<u64>) -> PhoneVariant {
    if packed || app == PhoneVariant::Lite { app }
    else if memory_kib.is_some_and(|m| m < ROOMY_KIB) { PhoneVariant::Lite }
    else { PhoneVariant::Middle }
}

/// The brain this phone runs now. `chosen` is what the owner picked, `here`
/// says whether a brain is on the phone, `memory_kib` is its total memory.
/// A brain nobody picked does not win over the one to start with, even when it
/// is the only one here: a phone that got the slow 4B from an earlier version
/// is asked to download the 2B. For a child (`child`) an uncensored one counts
/// as the one it was made from.
pub fn brain_of(app: PhoneVariant, chosen: Option<PhoneVariant>, here: impl Fn(PhoneVariant) -> bool, packed: bool, memory_kib: Option<u64>, child: bool) -> PhoneVariant {
    let chosen = if child { chosen.map(PhoneVariant::kin) } else { chosen };
    let on_phone = |brain: &PhoneVariant| !(child && *brain != brain.kin()) && app.brains().contains(brain) && here(*brain);
    let start = start_of(app, packed, memory_kib);
    if let Some(brain) = chosen.filter(on_phone) { return brain; }
    // The picked one was deleted: any that is left still answers.
    if chosen.is_some() && !on_phone(&start) {
        if let Some(brain) = app.brains().iter().copied().find(on_phone) { return brain; }
    }
    start
}

/// The owner's choice as it is kept on the phone: the id of a brain.
pub fn parse_choice(text: &str) -> Option<PhoneVariant> {
    PhoneVariant::Standard.brains().iter().copied().find(|brain| brain.id() == text.trim())
}

/// Parse the signed variant asset. Exact words only (the packer's
/// trailing newline allowed); anything else — case, spaces, a hash,
/// a path, an empty file — is refused, never defaulted.
pub fn parse_variant(text: &str) -> Result<PhoneVariant, String> {
    match text.strip_suffix('\n').unwrap_or(text) {
        "standard" => Ok(PhoneVariant::Standard),
        "lite" => Ok(PhoneVariant::Lite),
        _ => Err("This APK's phone-variant asset is missing or unknown, so Athena will not guess which model it carries. Reinstall a verified package.".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_two_known_words_select_a_variant() {
        assert_eq!(parse_variant("standard\n"), Ok(PhoneVariant::Standard));
        assert_eq!(parse_variant("lite\n"), Ok(PhoneVariant::Lite));
        assert_eq!(parse_variant("standard"), Ok(PhoneVariant::Standard));
        for bad in ["", "\n", "Standard", "LITE", " lite", "lite ", "lite\n\n",
                    "standard\nlite", "qwen3.5-4b",
                    "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4",
                    "../lite", "cpu", "hexagon"] {
            assert!(parse_variant(bad).is_err(), "{bad:?} must be refused");
        }
    }

    #[test]
    fn a_phone_starts_with_the_2b_and_the_owner_picks() {
        use PhoneVariant::{Lite, Middle, Standard};
        let none = |_| false; let all = |_| true;
        let (roomy, tight) = (Some(11 * 1024 * 1024), Some(3_700_000));
        assert_eq!(brain_of(Standard, None, none, false, roomy, false), Middle, "a new phone starts with the 2B");
        assert_eq!(brain_of(Standard, None, none, false, None, false), Middle);
        assert_eq!(brain_of(Standard, None, none, false, tight, false), Lite, "with little memory the 0.8B is fetched first");
        assert_eq!(brain_of(Standard, None, |b| b == Standard, false, roomy, false), Middle, "a 4B from an earlier version does not stay by itself");
        assert_eq!(brain_of(Standard, None, all, true, roomy, false), Standard, "a full package starts with what is inside");
        for pick in [Standard, Middle, Lite] {
            assert_eq!(brain_of(Standard, Some(pick), all, false, tight, false), pick, "the owner's choice wins");
            assert_eq!(brain_of(Lite, Some(pick), all, false, roomy, false), Lite, "the Lite app has no Hexagon part");
            assert_eq!(parse_choice(pick.id()), Some(pick));
        }
        assert_eq!(brain_of(Standard, Some(Standard), |b| b == Lite, false, roomy, false), Lite, "a deleted brain is not started");
        assert_eq!(brain_of(Standard, Some(Lite), |b| b != Lite, false, roomy, false), Middle);
        assert_eq!(parse_choice("standard"), None);
        use PhoneVariant::{LiteFree, MiddleFree, StandardFree};
        for free in [StandardFree, MiddleFree, LiteFree] {
            assert_eq!((parse_choice(free.id()), super::super::pc_models::kin(free.id())), (Some(free), free.kin().id()));
            assert_eq!(brain_of(Standard, Some(free), all, false, roomy, false), free, "the owner's choice wins");
            assert_eq!(brain_of(Standard, Some(free), all, false, roomy, true), free.kin(), "a child gets the one it was made from");
            assert_eq!(brain_of(Standard, None, |b| b == free, false, roomy, false), Middle, "nobody gets one without picking it");
            assert_eq!(brain_of(Standard, Some(free), |b| b == free, false, roomy, true), Middle, "a child is asked to fetch the 2B instead");
        }
    }

    #[test]
    fn pins_are_the_measured_lineup() {
        let standard = PhoneVariant::Standard.pin();
        assert_eq!((standard.model, standard.model_bytes), ("Qwen3.5-4B", 2_740_937_888));
        let lite = PhoneVariant::Lite.pin();
        assert_eq!((lite.model, lite.model_bytes), ("Qwen3.5-0.8B", 532_517_120));
        let middle = PhoneVariant::Middle.pin();
        assert_eq!((middle.model, middle.model_bytes), ("Qwen3.5-2B", 1_280_835_840));
        assert_ne!(standard.model_sha256, lite.model_sha256);
        for pin in PhoneVariant::Standard.brains().iter().map(|b| b.pin()) {
            assert_eq!(pin.model_sha256.len(), 64);
            assert!(pin.model_sha256.bytes().all(|c| c.is_ascii_hexdigit()));
        }
    }
}
