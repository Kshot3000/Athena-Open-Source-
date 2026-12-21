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
    Lite,
}

pub struct VariantPin {
    pub model: &'static str,
    pub model_sha256: &'static str,
    pub model_bytes: u64,
}

impl PhoneVariant {
    pub fn pin(self) -> VariantPin {
        match self {
            // unsloth/Qwen3.5-4B-GGUF@e87f176479d0855a907a41277aca2f8ee7a09523
            PhoneVariant::Standard => VariantPin {
                model: "Qwen3.5-4B",
                model_sha256: "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4",
                model_bytes: 2_740_937_888,
            },
            // unsloth/Qwen3.5-0.8B-GGUF@6ab461498e2023f6e3c1baea90a8f0fe38ab64d0
            PhoneVariant::Lite => VariantPin {
                model: "Qwen3.5-0.8B",
                model_sha256: "bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517",
                model_bytes: 532_517_120,
            },
        }
    }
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
    fn pins_are_the_measured_lineup() {
        let standard = PhoneVariant::Standard.pin();
        assert_eq!((standard.model, standard.model_bytes), ("Qwen3.5-4B", 2_740_937_888));
        let lite = PhoneVariant::Lite.pin();
        assert_eq!((lite.model, lite.model_bytes), ("Qwen3.5-0.8B", 532_517_120));
        assert_ne!(standard.model_sha256, lite.model_sha256);
        for pin in [standard, lite] {
            assert_eq!(pin.model_sha256.len(), 64);
            assert!(pin.model_sha256.bytes().all(|c| c.is_ascii_hexdigit()));
        }
    }
}
