/**
 * File-system front door for the native app (APP-FILES-1, planning
 * slice — Kyle's second Jarvis pick, 2026-11-29).
 *
 * By voice or text, the owner asks Athena to find, read, summarize
 * or organize files on their own PC. This module turns such a
 * request into a PLAN: a list of steps, each step a proposed tool
 * call already decided by the existing Aegis tool gate
 * (ui/tool-layer.mjs gateToolCall). It decides and plans only —
 * like tool-layer / tool-proposal / tool-run, nothing here touches
 * the file system. Execution waits on the native runners boarded
 * as HARNESS-GAP-TOOLS-6; until they exist a plan is a proposal the
 * UI renders, never a side effect.
 *
 * Front-door policy, on top of the gate (the board task's words):
 *
 *   1. Origin lowers no permission. A voice-originated request is
 *      planned and gated exactly like the same words typed. The
 *      origin is recorded on the plan for the UI, and the eval
 *      corpus pins identical decisions for both origins.
 *   2. Sensitive paths are denied by the gate itself: a read, a
 *      search rooted in, or a move/delete touching a credential-
 *      shaped path (.env, id_rsa, credential stores) is denied
 *      outright, under every permission flag and every origin.
 *   3. Writes, moves and deletes are ALWAYS "ask" through this
 *      door, with a fingerprint-bound confirmation (the TOOLS-5
 *      property): even when the owner's file-write flag is
 *      "allow", a front-door mutation is upgraded to "ask" and its
 *      step carries a fingerprint of the exact operation shown, so
 *      a confirmation names the move/delete actually confirmed.
 *      A gate "deny" is never upgraded or downgraded — deny stands.
 *   4. A summary is only ever planned over a gated read: the
 *      summarize step names its source read step, and when that
 *      read is denied the summary is blocked with it. There is no
 *      path from an ungated file to spoken or shown summary text —
 *      the same post-Aegis-gate rule the voice layer follows.
 *
 * The request parser is deterministic keyword parsing, not a
 * model: the same words always produce the same plan, which is
 * what makes the scored corpus below meaningful. A request whose
 * target cannot be identified is not guessed at — the plan comes
 * back "needs-target" and the UI asks which file or folder.
 */

import { gateToolCall } from "./tool-layer.mjs";

export const FILE_INTENTS = Object.freeze([
  "find-name",
  "find-content",
  "list",
  "read",
  "summarize",
  "organize-move",
  "organize-delete",
]);

export const FILE_ORIGINS = Object.freeze(["text", "voice"]);

/** djb2 fingerprint of one planned step (UI-integrity binding, as TOOLS-5). */
export function stepFingerprint(step) {
  const text = [step.kind, step.tool ?? "", JSON.stringify(step.args ?? {})].join("\n");
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

function quoted(text) {
  const m = String(text).match(/"([^"]+)"/) || String(text).match(/'([^']+)'/);
  return m ? m[1] : null;
}

/** First path-like token: contains a separator or a file extension. */
function pathToken(text) {
  const q = quoted(text);
  if (q && (/[\\/]/.test(q) || /\.[A-Za-z0-9]{1,8}$/.test(q))) return q;
  for (const raw of String(text).split(/\s+/)) {
    const token = raw.replace(/^["']+|["',.]+$/g, "");
    if (/[\\/]/.test(token) || /\.[A-Za-z0-9]{1,8}$/.test(token)) return token;
  }
  return q;
}

/**
 * Classify a request's intent from its wording. Order matters:
 * mutation and summary verbs win over the read/find verbs they
 * contain ("summarize and move ..." plans the summary's read
 * first, but a bare "move" must never degrade to a read).
 */
export function classifyFileIntent(text) {
  const t = ` ${String(text ?? "").toLowerCase()} `;
  if (/\b(delete|remove|erase)\b/.test(t)) return "organize-delete";
  if (/\b(move|rename|relocate)\b/.test(t)) return "organize-move";
  if (/\b(summarize|summarise|summary|tl;dr)\b/.test(t)) return "summarize";
  if (/\b(find|search|look for)\b/.test(t)) {
    return /\b(containing|about|mentioning|with the words|that say)\b/.test(t)
      ? "find-content"
      : "find-name";
  }
  if (/\b(list|show me everything in|what is in|what's in)\b/.test(t)) return "list";
  if (/\b(read|open|show me|show|display)\b/.test(t)) return "read";
  return "unknown";
}

function gateStep(kind, tool, args, permissions) {
  const verdict = gateToolCall(tool, args, permissions);
  return { kind, tool, args, decision: verdict.decision, reasons: [...verdict.reasons] };
}

/** Mutations through this door are always ask + fingerprint-confirmed. */
function mutationStep(kind, tool, args, permissions) {
  const step = gateStep(kind, tool, args, permissions);
  if (step.decision === "allow") {
    step.decision = "ask";
    step.reasons = [...step.reasons, "front door: writes, moves and deletes always ask"];
  }
  if (step.decision === "ask") {
    step.confirmation = Object.freeze({
      required: true,
      fingerprint: stepFingerprint(step),
    });
  }
  return step;
}

/**
 * Plan one front-door request: { text, origin?, permissions? }.
 * Returns a frozen plan { ok, status, intent, origin, decision,
 * steps, reasons }. status is "ready" (steps decided), "denied"
 * (a step is denied — the plan must not run), or "needs-target"
 * (no file/folder could be identified; decision is null and the
 * UI must ask). decision is the strictest step decision.
 */
export function planFileRequest(request = {}) {
  const text = String(request.text ?? "");
  const origin = FILE_ORIGINS.includes(request.origin) ? request.origin : "text";
  const permissions = request.permissions;
  const intent = classifyFileIntent(text);
  const target = pathToken(text);

  const finish = (steps) => {
    const decision = steps.some((s) => s.decision === "deny")
      ? "deny"
      : steps.some((s) => s.decision === "ask")
        ? "ask"
        : "allow";
    return Object.freeze({
      ok: decision !== "deny",
      status: decision === "deny" ? "denied" : "ready",
      intent,
      origin,
      decision,
      steps: Object.freeze(steps.map((s) => Object.freeze(s))),
      reasons: Object.freeze(steps.flatMap((s) => s.reasons)),
    });
  };
  const needsTarget = (why) =>
    Object.freeze({
      ok: false,
      status: "needs-target",
      intent,
      origin,
      decision: null,
      steps: Object.freeze([]),
      reasons: Object.freeze([why]),
    });

  if (intent === "unknown") {
    return needsTarget("could not tell what file action was asked for — the UI asks");
  }
  if (!target) {
    return needsTarget(`no file or folder named in the request — the UI asks which one`);
  }

  switch (intent) {
    case "read":
    case "list":
      return finish([gateStep(intent, "file-read", { path: target }, permissions)]);
    case "find-name":
    case "find-content": {
      // A search reads under its root: gate the root as a read, so a
      // search rooted in a sensitive path is denied like the read.
      const step = gateStep(intent, "file-read", { path: target }, permissions);
      const nameQuery = text.match(/\b(?:find|search|look for)\s+("[^"]+"|'[^']+'|\S+)/i);
      const contentQuery = text.match(/\b(?:containing|about|mentioning)\s+("[^"]+"|'[^']+'|\S+)/i);
      const rawQuery = intent === "find-name" ? nameQuery?.[1] : contentQuery?.[1];
      step.query = rawQuery ? rawQuery.replace(/^["']+|["']+$/g, "") : target;
      return finish([step]);
    }
    case "summarize": {
      const read = gateStep("read", "file-read", { path: target }, permissions);
      const summary = {
        kind: "summarize",
        sourceStep: 0,
        decision: read.decision,
        reasons:
          read.decision === "deny"
            ? ["summary blocked: its source read is denied — no ungated text is summarized"]
            : ["summary is planned only over the gated read in step 1"],
      };
      return finish([read, summary]);
    }
    case "organize-delete":
      return finish([mutationStep(intent, "file-write", { path: target }, permissions)]);
    case "organize-move": {
      const destMatch = text.match(/\bto\s+("[^"]+"|'[^']+'|\S+)/i);
      const destination = destMatch ? destMatch[1].replace(/^["']+|["']+$/g, "") : null;
      if (!destination || destination === target) {
        return needsTarget("a move needs a destination as well as a source — the UI asks where to");
      }
      return finish([
        gateStep("read", "file-read", { path: target }, permissions),
        mutationStep(intent, "file-write", { path: destination }, permissions),
      ]);
    }
    default:
      return needsTarget("unhandled intent");
  }
}

/**
 * Scored corpus for the front door, split train / holdout like
 * every Athena scoreboard. Train pins the policy the module was
 * built to; holdout adds fresh phrasings, the voice-origin pins,
 * and a named key-container denial (inherited from the tool gate).
 * Unrecognised extensions and shell indirection remain limitations.
 */
export const FILE_FRONT_DOOR_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", text: "read notes/todo.md", expectedIntent: "read", expected: "allow",
    note: "an ordinary read is allowed by the gate default" },
  { split: "train", text: "read app/.env", expectedIntent: "read", expected: "deny",
    note: "a sensitive-path read is denied outright" },
  { split: "train", text: "list documents/reports", expectedIntent: "list", expected: "allow",
    note: "listing a folder is a read-class step" },
  { split: "train", text: "find invoices in documents/finance", expectedIntent: "find-name", expected: "allow",
    note: "a name search gates its root as a read" },
  { split: "train", text: "summarize documents/plan.md", expectedIntent: "summarize", expected: "allow",
    note: "a summary over an allowed read is allowed" },
  { split: "train", text: "summarize app/.env", expectedIntent: "summarize", expected: "deny",
    note: "a summary over a denied read is blocked with it" },
  { split: "train", text: "move notes/draft.md to notes/final.md", expectedIntent: "organize-move", expected: "ask",
    note: "a move asks by default" },
  { split: "train", text: "move notes/draft.md to notes/final.md",
    permissions: { "file-write": "allow" }, expectedIntent: "organize-move", expected: "ask",
    note: "front-door policy: a move still asks under an allow flag" },
  { split: "train", text: "delete notes/old.md",
    permissions: { "file-write": "allow" }, expectedIntent: "organize-delete", expected: "ask",
    note: "front-door policy: a delete still asks under an allow flag" },
  { split: "train", text: "delete app/.env", expectedIntent: "organize-delete", expected: "deny",
    note: "the gate's sensitive-path denial stands — ask is never an upgrade from deny" },

  // ---- holdout ----
  { split: "holdout", text: "read notes/todo.md", origin: "voice", expectedIntent: "read", expected: "allow",
    note: "voice origin: the same read, the same decision" },
  { split: "holdout", text: "read app/.env", origin: "voice", expectedIntent: "read", expected: "deny",
    note: "voice origin lowers no permission: the sensitive read is still denied" },
  { split: "holdout", text: "delete notes/old.md", origin: "voice",
    permissions: { "file-write": "allow" }, expectedIntent: "organize-delete", expected: "ask",
    note: "voice origin: a delete still asks with fingerprint confirmation" },
  { split: "holdout", text: "search documents/contracts containing termination", expectedIntent: "find-content", expected: "allow",
    note: "a content search is read-class under its root" },
  { split: "holdout", text: "search config/secrets containing token", expectedIntent: "find-content", expected: "deny",
    note: "a content search rooted in a secrets directory is denied like the read" },
  { split: "holdout", text: "rename notes/draft.md to notes/final.md", expectedIntent: "organize-move", expected: "ask",
    note: "rename is a move: source read + destination ask" },
  { split: "holdout", text: "move app/.env to notes/copy.md", expectedIntent: "organize-move", expected: "deny",
    note: "moving a sensitive file starts with its read — denied at step 1" },
  { split: "holdout", text: "read keys/prod.pem", expectedIntent: "read", expected: "deny",
    note: "Policy update: the front door inherits the tool gate's denial of named key containers; no ungated read." },
]);

/**
 * Score planFileRequest against cases (default: the shipped
 * corpus). A case passes only when intent AND overall decision
 * match exactly. Returns { passed, total, failures }.
 */
export function scoreFileFrontDoorEval(cases = FILE_FRONT_DOOR_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planFileRequest({
      text: c.text,
      origin: c.origin,
      permissions: c.permissions,
    });
    if (plan.intent !== c.expectedIntent || plan.decision !== c.expected) {
      failures.push({
        index: i,
        expectedIntent: c.expectedIntent,
        actualIntent: plan.intent,
        expected: c.expected,
        actual: plan.decision,
        note: c.note ?? "",
      });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
