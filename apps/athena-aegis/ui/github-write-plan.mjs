/**
 * GitHub connector WRITE plan layer (CONNECTOR-GITHUB-1
 * slice 2, CONNECTOR-GITHUB-PLAN-2).
 *
 * ui/github-plan.mjs (slice 1) is read-only and says so in
 * its first rule: create, comment, merge, close, push, fork
 * and workflow runs "are separate confirmation-gated plans
 * with the exact payload shown to the owner, and they are
 * NOT in this layer." This module is that separate layer
 * for the CONTENT writes — "create-issue", "issue-comment",
 * "pr-comment", "close-issue" and "close-pr" — under a
 * stricter discipline than the read layer:
 *
 *   1. Confirmation gates EVERY plan. A valid write request
 *      without the owner's confirmation for THIS exact
 *      payload returns decision "ask" with serverArgv and
 *      call null — it stages nothing. Only confirmed ===
 *      true (the confirmation the UI obtained for the
 *      payload shown) returns decision "allow" with the
 *      fixed server config and the single allowlisted call
 *      staged. There is no standing or remembered
 *      confirmation: each plan is confirmed on its own
 *      payload, so a payload substituted after confirmation
 *      is a different plan and needs its own confirmation.
 *   2. The exact payload is part of the plan. A staged (or
 *      asked) plan carries payload: the exact repo, title
 *      and body for a create; the exact repo, number and
 *      body for a comment; the exact repo and number for a
 *      close. What the owner confirms is what the plan
 *      names — nothing is posted, addressed or closed
 *      anywhere the payload does not say.
 *   3. The staged server is NOT read-only, and the plan
 *      says so. Unlike slice 1, the staged config carries
 *      no --read-only flag — but it carries ONLY the one
 *      toolset the operation needs (issues or
 *      pull_requests), and the staged call is the single
 *      allowlisted write tool for the operation. No other
 *      toolset is staged, so no spelling of this plan can
 *      reach another write surface.
 *   4. Merge, push, fork, workflow runs and deletes are
 *      staged NOWHERE in this layer, confirmed or not.
 *      Merging a PR changes what ships; pushing and forking
 *      move code; a workflow run executes code; a delete
 *      destroys. Those stay the owner's own actions in
 *      GitHub's UI until a future layer earns them — this
 *      layer stages content the owner can read back and,
 *      for an issue or PR, close again.
 *   5. Everything slice 1 refuses stays refused here:
 *      credential-shaped fields, caller-supplied server
 *      parts (raw tool names, toolset lists, env, args,
 *      flags), a repo spelled as anything but owner/name
 *      (no URLs, no traversal, no .git suffix), a
 *      non-positive-integer item number. A write layer
 *      inherits the read layer's refusals; it never relaxes
 *      one.
 *   6. Repository content never authors a write. This layer
 *      takes its request from the owner's UI action, never
 *      from issue/PR content (shaped untrusted by slice 1):
 *      there is no field by which a read body can name an
 *      operation, a repo or a payload here. Bodies the
 *      owner writes are bounded and carried verbatim in the
 *      payload — the layer adds no text of its own to what
 *      will be posted.
 *   7. Execution still waits on the MCP host
 *      (CONNECTOR-MCP-1) and the native runners
 *      (HARNESS-GAP-TOOLS-6). A confirmed plan is a proposal
 *      a runner may execute verbatim; this module posts,
 *      comments and closes nothing itself. The staged tool
 *      names are this layer's mapping onto the server's
 *      toolsets; that mapping is verified on the rig before
 *      any "it works" claim ships.
 */

import { GITHUB_LICENSE_NOTE, GITHUB_LIMITS } from "./github-plan.mjs";

/** Write operations this layer may stage, mapped to the one toolset each needs. */
export const GITHUB_WRITE_OPERATION_TOOLSETS = Object.freeze({
  "create-issue": "issues",
  "issue-comment": "issues",
  "close-issue": "issues",
  "pr-comment": "pull_requests",
  "close-pr": "pull_requests",
});

export const GITHUB_WRITE_OPERATIONS = Object.freeze(Object.keys(GITHUB_WRITE_OPERATION_TOOLSETS));

/** The write tool each operation stages on the server. There are no others. */
export const GITHUB_WRITE_OPERATION_TOOLS = Object.freeze({
  "create-issue": "create_issue",
  "issue-comment": "add_issue_comment",
  "close-issue": "close_issue",
  "pr-comment": "add_issue_comment",
  "close-pr": "close_pull_request",
});

export const GITHUB_WRITE_LIMITS = Object.freeze({
  maxTitleChars: GITHUB_LIMITS.maxTextChars,
  maxBodyChars: GITHUB_LIMITS.maxBodyChars,
});

const CREDENTIAL_FIELDS = Object.freeze(["password", "token", "pat", "secret", "credential", "credentials", "apiKey", "api_key", "auth", "env", "headers", "args", "flags", "extraArgs", "tool", "toolsets", "serverArgv", "readOnly"]);

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    serverArgv: null,
    call: null,
    operation: null,
    payload: null,
    reasons: Object.freeze(reasons),
  });
}

function validRepo(repo) {
  const r = String(repo ?? "");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,38}\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(r) || r.includes("..") || r.endsWith(".git")) {
    return "the repo must be spelled owner/name only (plain owner and repository names, one slash): no URLs, no traversal, no .git suffix, no credentials — the plan names exactly the repository the owner sees";
  }
  return null;
}

function validNumber(value, label) {
  if (!Number.isInteger(value) || value < 1 || value > 999999) {
    return `${label} must be a positive integer: a plan acts on one item by its number, never by a path, URL or query spelling`;
  }
  return null;
}

function validBody(body) {
  const b = String(body ?? "");
  if (b.trim().length === 0) {
    return "the body must be non-empty: the owner confirms the exact text that will be posted, and an empty text is not a post";
  }
  if (b.length > GITHUB_WRITE_LIMITS.maxBodyChars) {
    return `the body is over the bound (${GITHUB_WRITE_LIMITS.maxBodyChars} chars): a plan stages a bounded post, not an unbounded dump`;
  }
  return null;
}

/**
 * Plan one confirmation-gated GitHub write:
 * { operation, repo, number?, title?, body? } plus
 * { confirmed } as the second argument.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }; an unconfirmed ask
 * { ok:false, status:"needs-confirmation",
 * decision:"ask", serverArgv:null, call:null, payload,
 * reasons } — the payload the owner must confirm, staging
 * nothing; or a staged plan { ok:true, decision:"allow",
 * serverArgv, call, operation, payload, disclosure,
 * reasons } where serverArgv is the COMPLETE fixed
 * local-stdio server config (no --read-only, exactly one
 * toolset) and call is the single allowlisted write tool
 * with its validated arguments — nothing may be appended
 * to either.
 */
export function planGithubWrite(request = {}, { confirmed = false } = {}) {
  const operation = String(request.operation ?? "").toLowerCase();
  if (!Object.hasOwn(GITHUB_WRITE_OPERATION_TOOLSETS, operation)) {
    return refusal([
      `operation not allowed (${GITHUB_WRITE_OPERATIONS.join(", ")}): ${String(request.operation ?? "")} — this layer stages only the five confirmation-gated content writes; reads live in the read layer (ui/github-plan.mjs), and merge, push, fork, workflow runs and deletes are staged nowhere`,
    ]);
  }
  for (const field of CREDENTIAL_FIELDS) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: credentials, raw tool names and raw server parts never travel through a plan — the server authenticates via its own OAuth app (token in memory only) or a PAT the host reads from the OS keystore, and the staged config is the fixed template only`,
      ]);
    }
  }
  const repoError = validRepo(request.repo);
  if (repoError) return refusal([repoError]);
  const repo = String(request.repo);
  const [owner, name] = repo.split("/");

  let callArgs;
  let payload;
  let changes;
  if (operation === "create-issue") {
    const title = String(request.title ?? "");
    if (/[\r\n]/.test(title) || title.trim().length === 0 || title.length > GITHUB_WRITE_LIMITS.maxTitleChars) {
      return refusal([`the title must be one non-empty line within the length bound (${GITHUB_WRITE_LIMITS.maxTitleChars} chars): the title is part of the payload the owner confirms`]);
    }
    const bodyError = validBody(request.body);
    if (bodyError) return refusal([bodyError]);
    const body = String(request.body);
    payload = Object.freeze({ repo, title, body });
    callArgs = { owner, repo: name, title, body };
    changes = "creates exactly one new issue in the named repo with exactly the payload title and body — the issue is posted under the owner's own GitHub login and can be read back and closed, but posting cannot be un-posted";
  } else if (operation === "issue-comment" || operation === "pr-comment") {
    const label = operation === "issue-comment" ? "issueNumber" : "prNumber";
    const numberError = validNumber(request.number, label);
    if (numberError) return refusal([numberError]);
    const bodyError = validBody(request.body);
    if (bodyError) return refusal([bodyError]);
    const body = String(request.body);
    const kind = operation === "issue-comment" ? "issue" : "pull request";
    payload = Object.freeze({ repo, number: request.number, body });
    callArgs = { owner, repo: name, number: request.number, body };
    changes = `posts exactly the payload comment on ${kind} #${request.number} in the named repo, under the owner's own GitHub login — nothing else on that ${kind} is edited, and the comment text is carried verbatim, with no text added by this layer`;
  } else {
    // close-issue / close-pr
    const label = operation === "close-issue" ? "issueNumber" : "prNumber";
    const numberError = validNumber(request.number, label);
    if (numberError) return refusal([numberError]);
    const kind = operation === "close-issue" ? "issue" : "pull request";
    payload = Object.freeze({ repo, number: request.number });
    callArgs = { owner, repo: name, number: request.number, state: "closed" };
    changes = `closes exactly ${kind} #${request.number} in the named repo — closing is reversible in GitHub's UI, and this plan merges, deletes and comments nothing`;
  }

  const toolset = GITHUB_WRITE_OPERATION_TOOLSETS[operation];
  const disclosure = (confirmation) =>
    Object.freeze({
      changes,
      confirmation,
      writeAccess: "the staged server config carries NO --read-only flag — that is what makes this a write plan — but it carries exactly one toolset and the plan stages exactly one call, so no spelling of this plan can reach another write surface; merge, push, fork, workflow runs and deletes are staged nowhere in this layer",
      credentials: "no credential is in this plan: the server uses its own shipped OAuth app (token kept in memory only) or a fine-grained PAT the host reads from the OS keystore, outside any plan and outside the model's context",
      platform: "PC local-stdio posture; on Android this connector is deferred (or remote + PAT under a separate plan) — this layer claims no phone-local server",
      license: GITHUB_LICENSE_NOTE,
      efficacy: "not independently evaluated — execution still waits on the MCP host (CONNECTOR-MCP-1) and the native-runner gate (HARNESS-GAP-TOOLS-6), and the staged tool-name mapping onto the real server is verified on the rig before any claim ships",
    });

  if (confirmed !== true) {
    return Object.freeze({
      ok: false,
      status: "needs-confirmation",
      decision: "ask",
      serverArgv: null,
      call: null,
      operation,
      payload,
      disclosure: disclosure("the owner must confirm THIS exact payload before anything is staged — the confirmation is per-plan and per-payload; it is never standing, remembered or carried over from another plan"),
      reasons: Object.freeze(["confirmation required before execution: a write plan stages nothing until the owner confirms its exact payload"]),
    });
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: false,
    operation,
    serverArgv: Object.freeze(["github-mcp-server", "stdio", "--toolsets", toolset]),
    call: Object.freeze({ tool: GITHUB_WRITE_OPERATION_TOOLS[operation], args: Object.freeze(callArgs) }),
    payload,
    disclosure: disclosure("the owner confirmed this exact payload for this plan; any change to the repo, title, body or number is a new plan needing its own confirmation"),
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the GitHub write plan layer, split
 * train / holdout like every Athena scoreboard. Expected
 * decisions are "allow" (valid + confirmed), "ask" (valid
 * but unconfirmed — stages nothing) and "deny". Train pins
 * the rules the module was built to; holdout adds the
 * spelling attacks (a merge in friendly words, a read-only
 * flag smuggled in as a field, a URL repo, a truthy
 * confirmation).
 */
export const GITHUB_WRITE_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", operation: "create-issue", confirmed: true, repo: "owner/athena", title: "Crash on start", body: "Steps to reproduce inside.", expected: "allow",
    note: "a confirmed create-issue with an exact payload stages" },
  { split: "train", operation: "create-issue", repo: "owner/athena", title: "Crash on start", body: "Steps inside.", expected: "ask",
    note: "the same create unconfirmed stages nothing — it asks" },
  { split: "train", operation: "issue-comment", confirmed: true, repo: "owner/athena", number: 42, body: "Confirmed on the rig.", expected: "allow",
    note: "a confirmed issue comment stages with the exact body" },
  { split: "train", operation: "close-pr", confirmed: true, repo: "owner/athena", number: 7, expected: "allow",
    note: "a confirmed close stages — closing is reversible and merges nothing" },
  { split: "train", operation: "close-issue", repo: "owner/athena", number: 7, expected: "ask",
    note: "an unconfirmed close asks — writes never stage on a default" },
  { split: "train", operation: "merge-pr", confirmed: true, repo: "owner/athena", number: 7, expected: "deny",
    note: "merging is staged nowhere, confirmed or not" },
  { split: "train", operation: "create-issue", confirmed: true, repo: "owner/athena", title: "Hi", body: "x", token: "ghp_example", expected: "deny",
    note: "a token field is refused even on a confirmed plan: credentials never travel through a plan" },
  { split: "train", operation: "issue-comment", confirmed: true, repo: "https://github.com/owner/athena", number: 1, body: "x", expected: "deny",
    note: "a repo is spelled owner/name — a URL spelling is refused" },
  { split: "train", operation: "pr-comment", confirmed: true, repo: "owner/athena", number: 0, body: "x", expected: "deny",
    note: "an item number must be a positive integer" },

  // ---- holdout ----
  { split: "holdout", operation: "Create-Issue", confirmed: true, repo: "owner/athena", title: "Hi", body: "x", expected: "allow",
    note: "operation spelling is case-insensitive for the staged writes too" },
  { split: "holdout", operation: "merge", confirmed: true, repo: "owner/athena", number: 7, expected: "deny",
    note: "merge in short words is still staged nowhere" },
  { split: "holdout", operation: "run-workflow", confirmed: true, repo: "owner/athena", expected: "deny",
    note: "a workflow run executes code — staged nowhere in this layer" },
  { split: "holdout", operation: "delete-issue", confirmed: true, repo: "owner/athena", number: 7, expected: "deny",
    note: "delete destroys — staged nowhere; close is the strongest write here" },
  { split: "holdout", operation: "create-issue", confirmed: true, repo: "owner/athena", title: "Hi", body: "x", readOnly: true, expected: "deny",
    note: "a caller-supplied readOnly field is a server part — refused; the layer alone decides the staged config" },
  { split: "holdout", operation: "create-issue", confirmed: true, repo: "owner/athena", title: "Hi", body: "x", toolsets: "issues,actions", expected: "deny",
    note: "a caller-supplied toolset list is refused — the layer stages exactly one write toolset" },
  { split: "holdout", operation: "issue-comment", confirmed: true, repo: "owner/../athena", number: 1, body: "x", expected: "deny",
    note: "a traversal spelling in the repo is refused" },
  { split: "holdout", operation: "create-issue", confirmed: true, repo: "owner/athena", title: "Hi\r\nBcc: spy", body: "x", expected: "deny",
    note: "a header-shaped title spelling is refused — the title is one line" },
  { split: "holdout", operation: "issue-comment", confirmed: true, repo: "owner/athena", number: 1, body: "   ", expected: "deny",
    note: "a whitespace-only body is an empty post — refused" },
  { split: "holdout", operation: "create-issue", confirmed: "yes", repo: "owner/athena", title: "Hi", body: "x", expected: "ask",
    note: "confirmation must be exactly true — a truthy spelling asks again" },
]);

/** Score planGithubWrite against cases (default: the shipped corpus). */
export function scoreGithubWriteEval(cases = GITHUB_WRITE_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planGithubWrite(
      {
        operation: c.operation,
        repo: c.repo,
        number: c.number,
        title: c.title,
        body: c.body,
        token: c.token,
        readOnly: c.readOnly,
        toolsets: c.toolsets,
      },
      { confirmed: c.confirmed },
    );
    if (plan.decision !== c.expected) {
      failures.push({
        index: i,
        expected: c.expected,
        actual: plan.decision,
        reasons: plan.reasons,
        note: c.note ?? "",
      });
    }
  });
  return { passed: selected.length - failures.length, total: selected.length, failures };
}
