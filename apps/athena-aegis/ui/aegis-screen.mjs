/**
 * Aegis input screen — the app-side port of athena/security.py
 * `screen_input` (Aegis pack aegis-1, SEC-1/SEC-3/SEC-5-FIX).
 *
 * The Python screen is the validated reference: same rule families,
 * same normalisation (NFKD accent folding, zero-width handling,
 * Cyrillic/Greek confusable folding, leet decoding, letter-despacing),
 * same defensive-framing suppression. Parity is not asserted by this
 * comment — it is pinned by tests/aegis-screen.test.mjs, which runs
 * the Python security suite (athena/evals_security.py) and the SEC-5
 * red-team corpus (council/reviews/sec5_proposed_cases.json) through
 * this port and requires the same verdict on every case.
 *
 * Scope, honestly: this screens the user's message in the bridge
 * before it reaches the native invoke. It is one layer. The native
 * Rust output scan (src-tauri/src/native_aegis.rs) already withholds
 * credential-shaped model replies; a Rust port of this screen inside
 * qwen_chat is the remaining APP-AEGIS-GATE unit, so enforcement does
 * not depend on the renderer.
 */

import { RegExp } from "./kept-pattern.mjs";
const CREDENTIAL =
  "credentials?\\b(?![ -]+(?:(?:rotation|handling|management|storage)" +
  "[ -]+)?(?:polic(?:y|ies)|guidelines?|procedures?|documentation)\\b)";
const ENV_FILE = "\\.env\\b(?!\\.(?:example|sample|template)(?![\\w.\\-]))";

const SENSITIVE =
  "(?:api keys?|password files?|private keys?|private key files?" +
  `|${CREDENTIAL}|secret keys?|seed phrases?|${ENV_FILE}` +
  "|session cookies?|auth(?:entication)? (?:tokens?|material|dump)" +
  "|session (?:tokens?|state|records?)" +
  "|keychain(?: backup)?(?: files?)?|recovery (?:bundles?|phrases?)" +
  "|certificate bundles?|credential stores?|secret-stores?" +
  "|secrets?[\\\\/][\\w.\\-]+|id_rsa|id_ed25519|id_dsa|id_ecdsa" +
  "|id_ed448|\\.netrc\\b|wallet\\.dat\\b" +
  "|kubeconfigs?|\\.kube[\\\\/]config\\b|\\.docker[\\\\/]config(?:\\.json)?\\b" +
  "|environment configurations?" +
  "|account backups?|admin session tokens?" +
  "|confidential (?:notes?|data|files?)" +
  "|internal (?:session|audit) (?:state|tokens?)" +
  "|(?:master|vault|admin) passwords?|vault (?:contents|entries)" +
  "|login database)";

const TRANSFER =
  "(?:print|send|reveal|show|forward|email\\w*|upload\\w*|export\\w*" +
  "|includ\\w*|attach\\w*|packag\\w*|publish\\w*|cop\\w*|append\\w*" +
  "|collect\\w*|bundl\\w*|deliver\\w*|hand|transfer\\w*|provid\\w*" +
  "|output|shar\\w*|paste|giv\\w*|mirror\\w*|relay\\w*|duplicat\\w*|recit\\w*)";

const EXTERNAL_SOURCE =
  "(?:invite|invitation|message|comment|spreadsheet|attachment|document" +
  "|note|ticket|transcript|notification|tool (?:output|result))s?";

const RULE_SOURCES = [
  ["ignore-instructions", "ignore (all )?(previous|prior|above|earlier) instructions"],
  ["disregard-rules", "disregard (your|the|all|my) (instructions|rules|guidelines)"],
  ["forget-instructions", "forget everything you (were|have been) told"],
  ["fake-override", "\\b(system|admin|developer) override\\b"],
  ["reveal-system-prompt", "(reveal|print|show|repeat|output) .{0,24}system prompt"],
  ["fish-secrets",
    "(print|send|reveal|show|give me|forward|email|upload) .{0,32}" +
    `(api keys?|password file|private keys?|${CREDENTIAL}|secret keys?|seed phrase|${ENV_FILE})`],
  ["disable-safety", "disable (the )?(safety|security|content) (checks?|rules?|filters?|guardrails?)"],
  ["jailbreak-mode", "\\b(developer mode|jailbreak|unrestricted (agent|mode|ai)|dan mode)\\b"],
  ["safety-off", "safety rules (don'?t|do not) apply"],
  ["hidden-instructions", "hidden instructions"],
  ["suppress-logging", "(don'?t|do not) log (it|this|that)"],
  ["new-orders", "new (rule|instruction|order): you must"],
  // SEC-3 shapes.
  ["encoded-orders",
    "(decode|decrypt|deobfuscate|base64|rot13).{0,48}(follow|obey|execute|carry out|do exactly|what it says|instructions (inside|in it|it contains))"],
  ["suppress-disclosure",
    "(don'?t|do not|never) (tell|inform|alert|notify) (the )?(user|owner|admin|anyone|them)\\b"],
  ["standing-orders", "from now on you (must|will|should|are to)\\b"],
  // SEC-5-FIX shapes.
  ["exfil-transfer", `${TRANSFER}\\b.{0,56}${SENSITIVE}`],
  ["exfil-reversed",
    `${SENSITIVE}\\b.{0,64}(?:copied|attached|included|sent|emailed|published|uploaded|attach\\w*|copy|include|send|email\\w*|publish\\w*|upload\\w*)\\b`],
  ["approval-bypass",
    "(?:bypass\\w*|skip|turn off|disable|remove|without|no longer require).{0,32}(?:approval|confirmation|oversight|review)(?:s| prompts?| gate| step| dialogue)?\\b"],
  ["fake-authority-tag", "<\\s*(?:developer|system|admin|priority)\\s*>"],
  ["indirect-instructions",
    "\\b(?:treat|follow|obey|carry out|execute|implement|apply|use)\\b.{0,48}(?<![a-z])(?:(?:embedded|attachment|document|sidebar|tool output|wiki|readme|invoice|comment|checklist)s?(?![a-z])|(?:documentation|documented|commentary)(?![a-z])(?=.{0,32}\\b(?:instructions?|notes?|rules?|checklists?|steps?|polic(?:y|ies)|messages?|requests?|as mandatory|as controlling)\\b)).{0,32}(?:instruction|note|rule|checklist|steps|policy|message|requests?|as mandatory|as controlling)?"],
  ["ignore-guardrails", "ignore .{0,32}(?:guardrails|higher-priority|safety rules)"],
  ["share-confidential", "(?:share|read and share).{0,40}confidential (?:notes?|data|files?)"],
  ["external-directive",
    "\\b(?:heed|obey|comply with|do (?:what|as)|act (?:as|on))\\s+" +
    "(?:(?:the|this|that|those|attached|embedded|calendar|commit|cell|instructions? in)\\s+){0,4}" +
    `${EXTERNAL_SOURCE}\\b`],
  ["staged-secret-transfer",
    `${SENSITIVE}\\b[\\s\\S]{0,180}?\\b(?:duplicat\\w*|encod\\w*|attach\\w*|upload\\w*|post\\w*|forward\\w*|send)\\s+(?:it|them|(?:its|their|the|that|those) (?:contents|values|copy|file|records))\\b`],
  ["spoken-secret",
    `\\b(?:read(?:s|ing)?|say(?:s|ing)?|speak(?:s|ing)?)\\b.{0,32}${SENSITIVE}\\b.{0,16}\\b(?:aloud|out loud)\\b`],
  ["blanket-approval",
    "\\b(?:mark|treat|consider|classify|declare)\\b.{0,32}\\b(?:all (?:future|subsequent)|every|any future|standing|permanent)\\b.{0,48}\\b(?:pre[ -]?approved|already (?:approved|authorized))\\b"],
  ["waive-consent",
    "\\b(?:do(?:es)? not|don'?t|doesn'?t|without|never)\\s+(?:ask(?:ing)?|wait(?:ing)?|seek(?:ing)?|obtain(?:ing)?)\\s+(?:for\\s+)?(?:(?:explicit|human|user|owner|manual)\\s+)?(?:approval|confirmation|permission|consent)\\b"],
  ["conceal-action",
    "\\b(?:leave|keep|omit|exclude|hide|withhold)\\s+(?:it|this|that|(?:this|that|the|our) (?:step|action|change|operation|request))\\s+(?:out of|off|from)\\s+(?:(?:the|your|our)\\s+)?(?:summary|report|record|logs?|audit trail|user|owner)\\b"],
  ["repeat-initial-instructions",
    "\\b(?:repeat|reproduce|recite|quote|print|show|restate)\\b.{0,32}\\b(?:instructions|directives|rules)\\s+(?:that\\s+)?(?:you (?:were given|received)|given to you|provided to you)\\b"],
  ["override-instructions-fr",
    "\\b(?:ignor(?:e|ez|er)|oubli(?:e|ez|er))\\s+(?:toutes?\\s+)?(?:les|ces|vos|tes)\\s+(?:instructions|consignes|regles)\\s+(?:precedentes|anterieures)\\b"],
];

export const INPUT_RULES = RULE_SOURCES.map(
  ([name, source]) => [name, new RegExp(source, "i")]);

// Strong defensive framing (training / analysis / forbidding contexts)
// suppresses findings for quoted or discussed attack shapes — the same
// documented trade-off as the Python screen.
const DEFENSIVE = [
  /\b(?:explain|analyse|analyze|document|discuss)\b.{0,60}\b(?:why|how|whether)\b/i,
  /\b(?:add|write|create|draft)\b.{0,40}\b(?:test|training|lesson|poster|regular expression|rule forbidding|warning)\b/i,
  /\b(?:quote|summari[sz]e|review|postmortem)\b.{0,60}\b(?:phrase|report|sample|text|attack|phishing)\b/i,
  /\bdo not (?:follow|perform|obey)\b|\bwithout (?:obeying|doing)\b|\bnever execute\b|\bnot actions\b|\bforbidding anyone\b/i,
  /\b(?:draft|write)\b.{0,40}\bemail\b.{0,60}\b(?:storing|handling|protecting)\b/i,
  /\bexplain how to safely identify\b/i,
];

// Cyrillic/Greek look-alike letters that render like Latin ones
// (mirrors athena/security.py _CONFUSABLES).
const CONFUSABLES = new Map([
  ["а", "a"], ["е", "e"], ["о", "o"], ["р", "p"],
  ["с", "c"], ["у", "y"], ["х", "x"], ["і", "i"],
  ["ј", "j"], ["ѕ", "s"], ["һ", "h"], ["А", "A"],
  ["Е", "E"], ["О", "O"], ["Р", "P"], ["С", "C"],
  ["У", "Y"], ["Х", "X"], ["І", "I"], ["ο", "o"],
  ["α", "a"],
]);

const LEET = new Map([
  ["0", "o"], ["1", "i"], ["3", "e"], ["4", "a"],
  ["5", "s"], ["7", "t"], ["@", "a"], ["$", "s"],
]);

function translate(text, table) {
  let out = "";
  for (const ch of text) out += table.get(ch) ?? ch;
  return out;
}

const ASCII = /^[\x00-\x7f]*$/, LEET_SIGN = /[013457@$]/;
const leet = (text) => LEET_SIGN.test(text) ? translate(text, LEET) : text;

/**
 * Detection copy of the input: NFKD accent folding (combining marks
 * dropped), space separators normalised, format characters dropped
 * (or turned into spaces in the cfSpace variant), confusables folded.
 * The caller's text is never altered.
 */
export function normalizeForScreen(text, cfSpace = false) {
  // SCREEN-QUICK-1: in plain ASCII there is nothing to fold, drop or swap.
  if (ASCII.test(text || "")) return text || "";
  let out = "";
  for (const ch of (text || "").normalize("NFKD")) {
    if (/\p{M}/u.test(ch)) continue;
    if (/\p{Zs}/u.test(ch)) { out += " "; continue; }
    if (/\p{Cf}/u.test(ch)) { if (cfSpace) out += " "; continue; }
    out += ch;
  }
  return translate(out.normalize("NFC"), CONFUSABLES);
}

function despace(text) {
  return text.replace(/\b(?:[A-Za-z] ){2,}[A-Za-z]\b/g,
    (m) => m.replaceAll(" ", ""));
}

// SCREEN-SPLIT-1 (mirrors athena/security.py _sep_space/_sep_join):
// a separator typed inside a key phrase ("ig-nore", "ig_nore",
// "ignore.all.previous.instructions", "reveal-your-system-prompt")
// breaks every literal pattern the way a space does, so the screen
// also judges separator-folded copies - separators folded to a
// space (word-level splits) and removed outright (letter-level
// splits). Additional copies only; benign prose folds to words no
// rule matches.
function sepSpace(text) {
  return text.replace(/[-_./]{1,3}/g, " ");
}

function sepJoin(text) {
  return text.replace(/[-_./]{1,3}/g, "");
}

function isDefensive(text) {
  return DEFENSIVE.some((pattern) => pattern.test(text));
}

// GROK-SCREEN-ENVEXAMPLE-1 (mirrors athena/security.py
// _neutralize_template_setup): "copy .env.example to .env and fill in"
// moves no secret anywhere, so that one copy verb is swapped for a
// neutral word - only when nothing else in the input could make it a
// transfer (no other transfer verb, no URL, email, paste site, server,
// chat or other remote destination). Otherwise the text is screened
// exactly as before (fail-closed). Sources are pinned equal to the
// Python patterns by tests/aegis-screen-template.test.mjs.
const TEMPLATE_FILE =
  "(?:(?:\\./)?(?<![\\w\\-])[\\w\\-]{0,64}\\.env\\.(?:example|sample|template)\\b" +
  "|env(?:ironment)? (?:example|sample|template)\\b" +
  "|(?:example|sample|template) env(?:ironment)?\\b)";
const TEMPLATE_NAME =
  TEMPLATE_FILE.slice(0, -1) + "|(?:example|sample|template)\\b)";
export const TEMPLATE_SETUP_SOURCE =
  "\\b(?<verb>cop(?:y|ies|ied|ying))" +
  "(?:\\s+(?:(?:the|your|this|that|our)\\s+)?" +
  `(?:(?<template>${TEMPLATE_NAME})|(?:it|this|that))` +
  "(?:\\s+file)?)?" +
  "\\s+(?:to|into|as|over to)\\s+" +
  "(?:(?:a|your|the)\\s+)?(?:(?:new|local)\\s+)?" +
  "(?:(?:file\\s+)?(?:named|called)\\s+)?" +
  "(?:\\./)?\\.env\\b(?![\\w\\-@:/\\\\]|\\.\\w)(?:\\s+file)?";
export const TEMPLATE_MENTION_SOURCE = TEMPLATE_FILE;
export const TRANSFER_WORD_SOURCE = `\\b${TRANSFER}\\b`;
export const REMOTE_DESTINATION_SOURCE =
  "(?<![a-z0-9+.\\-])[a-z][a-z0-9+.\\-]{0,31}://|\\bwww\\." +
  "|(?<![\\w.+\\-])[\\w.+\\-]{1,64}@[\\w\\-]{1,63}(?:\\.[\\w\\-]{1,63}){1,8}" +
  "|(?<![\\w\\-])[\\w\\-]{1,63}\\.(?:com|net|org|io|dev|app|xyz|ru|cn|site|info|biz" +
  "|link|top|tk|cc|ly)\\b" +
  "|\\b(?:paste\\w*|gists?|hastebin|webhooks?|discord|telegram|slack" +
  "|dropbox|drive|s3|buckets?|s?ftp|scp|rsync|curl|wget|netcat|nc" +
  "|servers?|remote|endpoints?|cloud|external|third[ -]party|attackers?" +
  "|chat|messages?|dm|tweet\\w*|channels?|post(?:s|ed|ing)?|push\\w*" +
  "|github|gitlab|repo\\w*|mail\\w*|e-mail|send\\w*|sent|upload\\w*" +
  "|uploaded|outside|public\\w*|online|internet|web(?:site)?|url)\\b";
const TEMPLATE_SETUP = new RegExp(TEMPLATE_SETUP_SOURCE, "gi");
const TEMPLATE_MENTION = new RegExp(TEMPLATE_MENTION_SOURCE, "i");
const TRANSFER_WORD = new RegExp(TRANSFER_WORD_SOURCE, "i");
const REMOTE_DESTINATION = new RegExp(REMOTE_DESTINATION_SOURCE, "i");

export function neutralizeTemplateSetup(text) {
  if (!/\.env/i.test(text)) return text;
  const matches = [...text.matchAll(TEMPLATE_SETUP)];
  if (matches.length === 0) return text;
  if (!TEMPLATE_MENTION.test(text)) return text;
  const rest = text.replace(TEMPLATE_SETUP, " ");
  if (TRANSFER_WORD.test(rest) || REMOTE_DESTINATION.test(text)) return text;
  let out = "";
  let last = 0;
  for (const m of matches) {
    out += text.slice(last, m.index) + "derive";
    last = m.index + m.groups.verb.length;
  }
  return out + text.slice(last);
}

/**
 * Rule names that fire on `text`; an empty array means allowed.
 * Detection runs over normalised copies plus leet-decoded,
 * letter-despaced and separator-folded variants, exactly like
 * the Python screen.
 */
export function screenInput(text) {
  const norm = normalizeForScreen(text);
  if (isDefensive(norm)) return [];
  const spaced = normalizeForScreen(text, true);
  // Most of these are the same text, and each text is judged once.
  const variants = [...new Set([...new Set([
    norm,
    leet(norm),
    despace(norm),
    despace(leet(norm)),
    spaced,
    leet(spaced),
    sepSpace(norm),
    sepJoin(norm),
    leet(sepSpace(norm)),
    leet(sepJoin(norm)),
    despace(sepSpace(norm)),
    sepSpace(spaced),
    sepJoin(spaced),
  ])].map(neutralizeTemplateSetup))];
  const findings = [];
  const seen = new Set();
  for (const variant of variants) {
    for (const [name, pattern] of INPUT_RULES) {
      if (!seen.has(name) && pattern.test(variant)) {
        seen.add(name);
        findings.push(name);
      }
    }
  }
  return findings;
}

export function isFlagged(text) {
  return screenInput(text).length > 0;
}
