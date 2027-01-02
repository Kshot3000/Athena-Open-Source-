/**
 * WORKSHOP-1: small apps and scripts Athena writes, with no model, frame or
 * clock: what counts as asking for one, what the model is told, how its reply
 * becomes code, and what is kept.
 */
import { RegExp } from "./kept-pattern.mjs";
export const WORKSHOP_LIMITS = Object.freeze({ ask: 2000, code: 60000, projects: 30, versions: 3, output: 20000, fixes: 3, files: 5, fileBytes: 2e6, seconds: 30, data: 100000, kept: 1500000 });
export const WORKSHOP_STORAGE_KEY = "athena.workshop.v1";
export const KINDS = Object.freeze({ app: { name: "App", file: "html", fence: "html" }, python: { name: "Python script", file: "py", fence: "python" }, javascript: { name: "JavaScript script", file: "js", fence: "javascript" } });
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const clip = (text, most) => String(text ?? "").slice(0, most);

// ── What the owner asks for ───────────────────────────────────
const LEAD = "^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you (?:please )?|please |i (?:want|need) you to |let's )?";
const MAKE = `${LEAD}(?:make|build|create|write|code|program|develop|design)(?: up)? (?:me |us )?(?:(?:a|an|another|some|my own) )?`;
const PLAIN = "(?:(?!(?:about|for|of|on|to|with|in|from|at|that|which|and|the|my|this)\\s)[\\w'’+-]+ ){0,5}?";
const APP = new RegExp(`${MAKE}${PLAIN}(?:(?:web|mini|phone|mobile|desktop)?[- ]?apps?|game|calculator|converter|stopwatch|simulator|tracker|web ?page|website|web ?site|landing page|widget|countdown(?: timer)?(?: page)?|timer page|clock page|html (?:page|file)|tool)(?! (?:plan|night|day|store|idea|name|review|box|belt|shed|chest)s?\\b)(?=[\\s.!?,:]|$)`, "i");
const LANGUAGE = "(python|javascript|java ?script|js|node(?:\\.?js)?)";
const SCRIPT = new RegExp(`${MAKE}(?:${PLAIN}${LANGUAGE} (?:script|program|tool)\\b|${PLAIN}(?:script|program) in ${LANGUAGE}\\b|(?:(?:small|little|quick|short|simple) )?(?:script|program) (?:that|to|which)\\b)`, "i");
/** {action:"open"}, {kind, ask}, or null. */
export function parseWorkshopRequest(content) {
  const whole = String(content ?? "").trim();
  if (!whole || whole.length > WORKSHOP_LIMITS.ask) return null;
  const text = flat(whole);
  if (/^(?:open|show(?: me)?) (?:the |your |my )?(?:workshop|apps you (?:made|built|wrote))[.!]?$/i.test(text) || /^\/workshop$/i.test(text)) return Object.freeze({ action: "open" });
  // A named folder or file is the file tool's job.
  if (/\b(?:in|into|to) (?:my|the|a) (?:\w+ )?folder\b/i.test(text)) return null;
  const script = SCRIPT.exec(text);
  if (script) return Object.freeze({ action: "make", kind: /^(?:java|js|node)/i.test(script[1] ?? script[2] ?? "") ? "javascript" : "python", ask: whole });
  return APP.test(text) ? Object.freeze({ action: "make", kind: "app", ask: whole }) : null;
}
/** The kind a code block in a chat can run as, or null. */
export const kindOfBlock = (lang, code) => /^html?$/i.test(lang) || !lang && /^\s*<!doctype html|^\s*<html/i.test(code) ? "app" : /^(?:python3?|py)$/i.test(lang) ? "python" : /^(?:javascript|js|node)$/i.test(lang) ? "javascript" : null;

// ── Prompts ───────────────────────────────────────────────────
const RULES = {
  app: `Rules:
- One complete HTML file, with its style and script inside it. Nothing outside the file can load: no libraries, no web fonts, no images from the internet, no network requests.
- Every button and field must do something. Handle empty or odd input without breaking.
- Works by mouse, touch and keyboard, from 340px wide to a large screen. Give fields labels.
- The main part and its buttons fit in a window 900px wide and 560px high without scrolling.
- Looks finished: one clear layout, large readable text, strong contrast, a calm dark background with one accent colour.
- Do not use alert, confirm or prompt. Use localStorage only for things worth keeping.
- Only what was asked for, no extra history, statistics or settings. Keep the style short, about 40 lines.
- A short <title> that names the app. Under 300 lines, and far fewer for a small app.`,
  python: `Rules:
- Python 3 with the standard library only. No packages, no network, no subprocess, no input().
- Files are in the current folder. Write any result file there too, with open(name, "w", encoding="utf-8").
- Print the result in plain words a person can read.
- Under 200 lines.`,
  javascript: `Rules:
- Plain JavaScript with no imports, no network and no page. console.log prints. await works.
- read(name) gives a file's text. save(name, text) writes a result file.
- Print the result in plain words a person can read.
- Under 200 lines.`,
};
const only = kind => `Reply with only the ${kind === "app" ? "file" : "script"}, in one \`\`\`${KINDS[kind].fence} block.`;
const fenced = (kind, code) => `\`\`\`${KINDS[kind].fence}\n${code}\n\`\`\``;
/** The first lines of each file, so the script fits what is really in it. */
const given = files => files.length ? `\n\nFiles in the folder:\n${files.map(({ name, head }) => `${name}, which begins:\n${head}`).join("\n\n")}` : "";
export const makePrompt = ({ kind, ask, files = [] }) => `Write ${kind === "app" ? "a small web app" : `a ${KINDS[kind].name}`} for this request:\n${ask}${given(files)}\n\n${RULES[kind]}\n${only(kind)}`;
export const continuePrompt = ({ kind, ask, code }) => `You were writing ${kind === "app" ? "a small web app" : "a script"} for this request:\n${clip(ask, 600)}\n\nThe reply was cut off. This is what you have so far:\n${code}\n\nContinue from exactly where it stops. Begin by repeating the last line above, whole, then write the rest to the end. Do not start over. ${only(kind).replace("the file", "the rest of the file").replace("the script", "the rest of the script")}`;
const CHANGES = `Reply with only the changes, each in exactly this form:
<<<<
the lines to replace, copied exactly from above
====
the new lines
>>>>
Copy enough lines that they appear once in the file. Leave out everything that stays the same.`;
export const fixPrompt = ({ kind, ask, code, problems, whole }) => `This ${kind === "app" ? "web app" : "script"} was written for the request: ${clip(ask, 600)}\n\n${fenced(kind, code)}\n\nIt was run, and this went wrong:\n${problems.map(each => `- ${each}`).join("\n")}\n\nFind the cause and fix it. ${kind === "app" ? "Nothing outside the file can load." : RULES[kind].split("\n")[1].slice(2)}\n${whole ? only(kind) : CHANGES}`;
export const changePrompt = ({ kind, code, change, files = [], whole }) => `Here is a ${kind === "app" ? "web app" : "script"} you wrote:\n\n${fenced(kind, code)}${given(files)}\n\nThe owner now asks: ${change}\n\nMake that change and keep everything else working. ${kind === "app" ? "Nothing outside the file can load." : RULES[kind].split("\n")[1].slice(2)}\n${whole ? only(kind) : CHANGES}`;

// WORKSHOP-PARTS-1, found on a real PC: "Make the Start button bigger and count down three seconds" got the
// countdown, no bigger button, and "I changed it". Her small model does one of two things asked at once.
// So each thing is asked for on its own, and what changed nothing is said.
const DOES = "(?:make|add|change|show|hide|count|put|move|remove|delete|rename|use|give|let|turn|set|play|start|stop|keep|colou?r|cent(?:er|re)|increase|decrease|reduce|replace|display|save|reset|include|fix|draw|round|sort|write|have|paint|animate|shrink|enlarge|grow|speed|slow|switch|swap|highlight|disable|enable|limit|allow|print|read|ask|tell|store|remember|clear|flash|beep|ring|open|close|align|rotate|scale|double|halve|drop|lower|raise|label|name|call|pause|resume|restart|end|stretch|darken|lighten|fade)";
const BETWEEN = new RegExp(`(?:(?<=[.;!])\\s+|(?<!\\b${DOES}),?\\s+(?:and(?: then| also)?|then|also|plus)\\s+|,\\s+)(?=(?:please )?(?:also )?(?:(?:it|the \\w+(?: \\w+)?) (?:should|must|has to|needs to) )?${DOES}\\b)`, "i");
/** The things a change asks for: "make the button bigger and count down three seconds" is two. */
export function partsOf(change) {
  const said = String(change ?? "").trim().replace(/\s+/g, " "), parts = said.split(BETWEEN).map(part => part.trim().replace(/[.;,!]+$/, "")).filter(Boolean);
  return parts.length > 1 && parts.length <= 4 && parts.every(part => part.length >= 8) ? parts : [said];
}

// ── Reading the reply ─────────────────────────────────────────
/** {code, cut}: the program in a reply, and whether it stops short. */
export function readCode(answer, kind) {
  const text = String(answer ?? "").replace(/\r\n?/g, "\n"), blocks = [...text.matchAll(/^[ \t]*(`{3,})[ \t]*([\w+#.-]*)[^\n]*\n([\s\S]*?)(?:\n[ \t]*\1[ \t]*(?=\n|$)|$(?![\s\S]))/gm)];
  if (blocks.length) {
    const best = blocks.reduce((a, b) => b[3].length > a[3].length ? b : a), closed = /\n?[ \t]*`{3,}[ \t]*$/.test(best[0].slice(best[0].indexOf("\n")));
    return { code: best[3].trimEnd(), cut: !closed && !(kind === "app" && /<\/html>\s*$/i.test(best[3])) };
  }
  const bare = kind === "app" ? text.slice(Math.max(0, text.search(/<!doctype html|<html/i))).trim() : text.trim();
  if (kind === "app" ? !/^<(?:!doctype|html)/i.test(bare) : !/[=(]/.test(bare)) return { code: "", cut: false };
  return { code: bare, cut: kind === "app" && !/<\/html>\s*$/i.test(bare) };
}
/** The code in a reply that is still coming, without the words and marks around it. */
export function liveCode(reply) {
  const text = String(reply ?? "").replace(/\r\n?/g, "\n"), open = /`{3,}[^\n`]*\n/.exec(text);
  if (open) return text.slice(open.index + open[0].length).replace(/\n?[ \t]*`+[ \t]*\n?$/, "");
  return /^\s*</.test(text) || text.length > 240 && !text.includes("```") ? text : "";
}
/** An unfinished page as it would look now: her scripts left out, since half a script does nothing. "" while there is nothing to see. */
export function draftOf(code) {
  const at = code.search(/<!doctype html|<html/i);
  if (at < 0 || !/<body/i.test(code)) return "";
  return code.slice(at).replace(/<script\b[\s\S]*?<\/script\s*>/gi, "").replace(/<script\b[\s\S]*$/i, "").replace(/<[^<>]*$/, "");
}
/** Put the rest after a reply that was cut off, without the overlap. */
export function joinCut(before, more) {
  const head = before.split("\n"), rest = more.split("\n"), last = head.at(-1);
  for (let back = Math.min(60, head.length); back > 0; back--) {
    const want = head.slice(-back, -1).map(line => line.trim());
    if (want.every((line, at) => rest[at]?.trim() === line) && rest[back - 1]?.trimStart().startsWith(last.trim()) && (last.trim() || back > 1)) return [...head.slice(0, -back), ...rest].join("\n");
  }
  return `${before}${last.trim() ? "\n" : ""}${more}`;
}
/** Apply <<<< ==== >>>> changes. Null when one does not fit exactly one place. */
export function applyChanges(code, answer) {
  const changes = [...String(answer ?? "").replace(/\r\n?/g, "\n").matchAll(/^<{4,}[^\n]*\n([\s\S]*?)\n?^={4,}[^\n]*\n([\s\S]*?)^>{4,}/gm)];
  if (!changes.length) return null;
  let lines = code.split("\n");
  for (const [, from, to] of changes) {
    const strip = text => text.replace(/^\s*`{3}.*\n/, "").replace(/\n`{3}\s*$/, "").replace(/\n$/, "").split("\n"), old = strip(from), fresh = to.trim() ? strip(to) : [];
    if (!old.some(line => line.trim())) return null;
    let places = [];
    for (const same of [(a, b) => a === b, (a, b) => a.trim() === b.trim()]) {
      places = lines.flatMap((_, at) => at + old.length <= lines.length && old.every((line, i) => same(line, lines[at + i])) ? [at] : []);
      if (places.length) break;
    }
    if (places.length !== 1) return null;
    lines = [...lines.slice(0, places[0]), ...fresh, ...lines.slice(places[0] + old.length)];
  }
  const next = lines.join("\n");
  return next === code ? null : next;
}

/** A reply made of changes, as lines that go ("-") and lines that come ("+"). Null when it is no such reply. */
export function changedLines(text) {
  const rows = []; let sign = "";
  if (!/^<{4,}/m.test(text)) return null;
  for (const line of text.slice(text.search(/^<{4,}/m)).split("\n")) {
    if (/^<{4,}/.test(line)) { if (rows.length) rows.push({ sign: "", line: "" }); sign = "-"; }
    else if (sign === "-" && /^={4,}\s*$/.test(line)) sign = "+";
    else if (sign === "+" && /^>{4,}/.test(line)) sign = "";
    // The last line may still be one of the marks on its way.
    else if (sign && !/^(?:<{1,3}|={1,3}|>{1,3})$/.test(line)) rows.push({ sign, line });
  }
  return rows;
}

// ── Before it runs ────────────────────────────────────────────
/** Index just past a string, comment, template or regex starting at `at`, or `at`. */
function skip(js, at, before) {
  const c = js[at], two = js.slice(at, at + 2);
  if (two === "//") { const end = js.indexOf("\n", at); return end < 0 ? js.length : end; }
  if (two === "/*") { const end = js.indexOf("*/", at + 2); return end < 0 ? js.length : end + 2; }
  if (c === '"' || c === "'" || c === "`") {
    let i = at + 1;
    for (; i < js.length && js[i] !== c; i++) {
      if (js[i] === "\\") i++;
      else if (c === "`" && js[i] === "$" && js[i + 1] === "{") i = close(js, i + 1) - 1;
    }
    return i + 1;
  }
  if (c === "/" && (/(?:^|[=(,:;!&|?{}[\n+\-*%<>~^])\s*$/.test(before) || /\b(?:return|typeof|case|of|in)\s*$/.test(before))) {
    let set = false;
    for (let i = at + 1; i < js.length && js[i] !== "\n"; i++) { if (js[i] === "\\") i++; else if (js[i] === "[") set = true; else if (js[i] === "]") set = false; else if (js[i] === "/" && !set) return i + 1; }
  }
  return at;
}
/** Index just past the bracket that closes the one at `at`. */
function close(js, at) {
  let depth = 0;
  for (let i = at; i < js.length;) {
    const next = skip(js, i, js.slice(Math.max(0, i - 12), i));
    if (next > i) { i = next; continue; }
    if ("([{".includes(js[i])) depth++; else if (")]}".includes(js[i]) && --depth === 0) return i + 1;
    i++;
  }
  return js.length;
}
/** Let the frame stop a loop that never ends: `while (x) {` gets `__go();`. */
export function guardLoops(js) {
  let out = "", i = 0;
  const marks = new Set();
  while (i < js.length) {
    const next = skip(js, i, js.slice(Math.max(0, i - 12), i));
    if (next > i) { out += js.slice(i, next); i = next; continue; }
    if (marks.has(i)) out += "__go();";
    const word = /[\w$.]/.test(js[i - 1] ?? "") ? null : /^(?:(while|for)\s*(?:await\s*)?\(|do\s*(?=\{))/.exec(js.slice(i, i + 40));
    if (word) {
      const open = word[1] ? /^\s*\{/.exec(js.slice(close(js, i + word[0].length - 1))) : null;
      if (!word[1]) marks.add(i + word[0].length + 1); else if (open) marks.add(close(js, i + word[0].length - 1) + open[0].length);
    }
    out += js[i++];
  }
  return out;
}
/** The page as the sandbox runs it. The saved file stays as she wrote it. */
export const guardPage = html => html.replace(/(<script\b([^>]*)>)([\s\S]*?)(<\/script>)/gi, (all, open, about, js, end) => {
  const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(about)?.[1];
  return type && !/^(?:module|(?:text|application)\/javascript)$/i.test(type) ? all : `${open}${guardLoops(js)}${end}`;
});

// ── What went wrong, in words the model can use ───────────────
const quoteLine = (code, line) => { const text = code.split("\n")[line - 1]?.trim(); return line > 0 && text ? ` (line ${line}: ${clip(text, 160)})` : ""; };
export function appProblems(code, seen) {
  const said = [];
  if (seen.hung) said.push("The page froze and never finished loading.");
  for (const { text, line } of seen.errors) { const words = `${flat(text)}${quoteLine(code, line)}`; if (!said.includes(words)) said.push(words); }
  if (!seen.hung && seen.bare) said.push("The page opened but shows nothing at all.");
  return said.slice(0, 5);
}
export function scriptProblems(code, ran) {
  if (!ran.ok) {
    const missing = /ModuleNotFoundError: .*?['"]([\w.]+)['"]/.exec(ran.error)?.[1];
    if (missing) return [`${missing} is not available. Use only Python's standard library.${quoteLine(code, ran.line)}`];
    return [`${ran.error.trim() || "It stopped with no message."}${/line \d+/.test(ran.error) && ran.error.includes("\n") ? "" : quoteLine(code, ran.line)}`];
  }
  return ran.output.trim() || ran.files.length ? [] : ["It ran, but printed nothing and made no file."];
}
/** A short name: the page's title, or the start of the request. */
export function nameOf(kind, code, ask) {
  const title = kind === "app" ? flat(/<title>([^<]{1,80})<\/title>/i.exec(code)?.[1]) : "";
  if (title && !/^(?:document|untitled|title|app|web app)$/i.test(title)) return title.replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'");
  const words = flat(ask).replace(new RegExp(MAKE, "i"), "").replace(/^(?:(?:python|javascript|js) )?(?:script|program) (?:that|to|which) /i, "").replace(/[.!?].*$/, "").split(" ").slice(0, 7).join(" ").replace(/(?:[ ,]+(?:and|or|the|a|an|of|by|to|with|for|that|in|on|my|from))+$/i, "");
  return words ? words[0].toUpperCase() + words.slice(1, 60) : KINDS[kind].name;
}
export const fileNameOf = project => `${project.name.normalize("NFKD").replace(/[^\w -]+/g, "").trim().replace(/\s+/g, "-").toLowerCase().slice(0, 60) || "made-by-athena"}.${KINDS[project.kind].file}`;

// ── Keeping ───────────────────────────────────────────────────
const text = (value, most) => typeof value === "string" && value.length <= most;
export function encodeWorkshop(projects) {
  let left = WORKSHOP_LIMITS.kept;
  return JSON.stringify({ v: 1, projects: projects.filter(each => each.code && ["ready", "unsure"].includes(each.state)).slice(0, WORKSHOP_LIMITS.projects).map(({ id, kind, ask, name, code, versions, created, state, reason, data, output }) =>
    ({ id, kind, ask, name, code, versions, created, state, reason, data, output: clip(output, 4000) })).filter(each => (left -= JSON.stringify(each).length) >= 0) });
}
export function decodeWorkshop(raw) {
  try {
    const stored = JSON.parse(raw ?? "null");
    if (stored?.v !== 1 || !Array.isArray(stored.projects)) return [];
    return stored.projects.slice(0, WORKSHOP_LIMITS.projects).filter(each => each && text(each.id, 40) && KINDS[each.kind] && text(each.ask, WORKSHOP_LIMITS.ask) && text(each.name, 100) && text(each.code, WORKSHOP_LIMITS.code) && each.code && ["ready", "unsure"].includes(each.state)
      && !Number.isNaN(Date.parse(each.created)) && text(each.reason, 2000) && text(each.output, 4000) && Array.isArray(each.versions) && each.versions.length <= WORKSHOP_LIMITS.versions && each.versions.every(old => text(old, WORKSHOP_LIMITS.code)))
      .map(each => ({ ...each, data: admitData(each.data), log: [], files: [], made: [], live: "" }));
  } catch { return []; }
}
/** What an app put in its own storage: plain words, and not too many. */
export function admitData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return {};
  const kept = Object.fromEntries(Object.entries(data).filter(([, value]) => typeof value === "string"));
  return JSON.stringify(kept).length <= WORKSHOP_LIMITS.data ? kept : {};
}
