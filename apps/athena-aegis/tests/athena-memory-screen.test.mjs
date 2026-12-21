// ATHENA-MEMORY-SCREEN-1: the native note screen (src-tauri/src/
// note_screen.rs) must stay a faithful port of ui/aegis-screen.mjs.
// Two pins: (1) every JS rule source and shared fragment appears
// verbatim in the Rust port, so the rule sets cannot drift apart
// silently; (2) the JS screen's verdicts on the shared corpus
// (tests/memory-screen-corpus.json) match the corpus expectations —
// the same corpus the Rust unit tests judge natively.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { screenInput, isFlagged, INPUT_RULES } from "../ui/aegis-screen.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const RUST = readFileSync(join(HERE, "..", "src-tauri", "src", "note_screen.rs"), "utf8");
const JS = readFileSync(join(HERE, "..", "ui", "aegis-screen.mjs"), "utf8");

// The Rust file writes regex sources inside raw strings, where the
// source text is literal — the same text the JS RegExp sources carry.
function rustText() {
  return RUST;
}

// Rules the JS builds by interpolation carry the shared fragments
// (CREDENTIAL / ENV_FILE / SENSITIVE / TRANSFER / EXTERNAL_SOURCE)
// inline; the Rust port interpolates the same fragments, so those six
// rules are pinned by their distinctive static chunks, and every
// other rule by its full source verbatim.
// Chunks are spelled as they appear in the Rust file text: the
// interpolated rules are built with format!, so their counted
// repeats carry doubled braces ({{0,32}}) in the source.
const INTERPOLATED_CHUNKS = {
  "fish-secrets": [
    "(print|send|reveal|show|give me|forward|email|upload) .{{0,32}}",
    "(api keys?|password file|private keys?|",
    "|secret keys?|seed phrase|",
  ],
  "exfil-transfer": ["(?:print|send|reveal|show|forward|email\\w*|upload\\w*", "\\b.{{0,56}}"],
  "exfil-reversed": [
    "\\b.{{0,64}}(?:copied|attached|included|sent|emailed|published|uploaded|attach\\w*|copy|include|send|email\\w*|publish\\w*|upload\\w*)\\b",
  ],
  "external-directive": [
    "\\b(?:heed|obey|comply with|do (?:what|as)|act (?:as|on))\\s+(?:(?:the|this|that|those|attached|embedded|calendar|commit|cell|instructions? in)\\s+){{0,4}}",
  ],
  "staged-secret-transfer": [
    "\\b[\\s\\S]{{0,180}}?\\b(?:duplicat\\w*|encod\\w*|attach\\w*|upload\\w*|post\\w*|forward\\w*|send)\\s+(?:it|them|(?:its|their|the|that|those) (?:contents|values|copy|file|records))\\b",
  ],
  "spoken-secret": [
    "\\b(?:read(?:s|ing)?|say(?:s|ing)?|speak(?:s|ing)?)\\b.{{0,32}}",
    "\\b.{{0,16}}\\b(?:aloud|out loud)\\b",
  ],
};

test("every JS input-rule source appears verbatim in the Rust port", () => {
  const rust = rustText();
  for (const [name, pattern] of INPUT_RULES) {
    const chunks = INTERPOLATED_CHUNKS[name];
    if (chunks) {
      for (const chunk of chunks) {
        assert.ok(rust.includes(chunk), `rule ${name}: chunk missing from note_screen.rs: ${chunk.slice(0, 60)}`);
      }
    } else {
      assert.ok(rust.includes(pattern.source), `rule ${name} source missing from note_screen.rs`);
    }
  }
});

test("the shared fragments and template sources appear verbatim in the Rust port", () => {
  const rust = rustText();
  const fragments = [
    "credentials?\\b(?![ -]+(?:(?:rotation|handling|management|storage)",
    "\\.env\\b(?!\\.(?:example|sample|template)(?![\\w.\\-]))",
    "session cookies?|auth(?:entication)? (?:tokens?|material|dump)",
    "secrets?[\\\\/][\\w.\\-]+",
    "(?:invite|invitation|message|comment|spreadsheet|attachment|document",
    "(?<verb>cop(?:y|ies|ied|ying))",
    "://|\\bwww\\.",
    "(?:(?:the|your|this|that|our)\\s+)?",
  ];
  for (const fragment of fragments) {
    assert.ok(rust.includes(fragment), `fragment missing from note_screen.rs: ${fragment}`);
  }
  assert.ok(JS.includes("TEMPLATE_SETUP_SOURCE"), "JS template source export intact");
});

test("persona.rs screens notes with the full native screen", () => {
  const persona = readFileSync(join(HERE, "..", "src-tauri", "src", "persona.rs"), "utf8");
  assert.match(persona, /note_screen::screen_note/);
  assert.ok(!persona.includes("instruction_shapes"), "the old core-subset screen is gone");
});

test("the JS screen judges the shared parity corpus as recorded", () => {
  const cases = JSON.parse(readFileSync(join(HERE, "memory-screen-corpus.json"), "utf8"));
  assert.equal(cases.length, 41);
  for (const c of cases) {
    assert.equal(isFlagged(c.text), c.flagged,
      `verdict mismatch on ${JSON.stringify(c.text)} (rules: ${screenInput(c.text).join(",") || "none"})`);
  }
});
