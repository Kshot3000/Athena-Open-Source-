/**
 * GitHub connector plan layer (CONNECTOR-GITHUB-1 slice 1,
 * CONNECTOR-GITHUB-PLAN-1).
 *
 * The round-seven research in docs/OPEN_SOURCE_ADDONS.md names
 * the official github/github-mcp-server (MIT, verified live in
 * research 2026-12-07) as Athena's GitHub connector: a LOCAL
 * stdio MCP server with ~92 tools across 22 toolsets, run under
 * the CONNECTOR-MCP-1 host discipline. This module is the
 * DECISION + STAGING layer in the same discipline as
 * email-plan.mjs: it decides, stages a fixed read-only server
 * configuration plus one allowlisted read call, and shapes
 * results — it never opens a socket, never starts a server,
 * and never calls GitHub. Execution waits on the native
 * runners (HARNESS-GAP-TOOLS-6) and the MCP host core
 * (CONNECTOR-MCP-1); until those land, a plan is a proposal
 * the UI renders, never a side effect. The staged tool names
 * are the read tools this layer maps onto the server's
 * toolsets; that mapping is verified on the rig before any
 * "it works" claim ships.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Read-only first, allowlisted. The only operations are
 *      "repo-view", "issue-list", "issue-read", "pr-list",
 *      "pr-read" and "code-search", and every staged server
 *      config carries --read-only plus ONLY the one toolset
 *      the operation needs. EVERYTHING else is refused — in
 *      particular create, comment, merge, close, push, fork
 *      and workflow/action runs: those are separate
 *      confirmation-gated plans with the exact payload shown
 *      to the owner, and they are NOT in this layer.
 *   2. Credentials never travel through a plan. The server
 *      authenticates with its own shipped OAuth app (token
 *      kept in memory only) or a fine-grained PAT read from
 *      the OS keystore by the host, outside any plan. Any
 *      credential-shaped field in a request (token, PAT,
 *      password, secret, api key) is refused, as are
 *      credentials embedded in a repo string.
 *   3. A repo is spelled owner/name only. No URLs, no
 *      traversal, no .git suffix games, no extra path parts —
 *      a plan names exactly one repository the owner can read
 *      in the plan itself.
 *   4. Repository content is UNTRUSTED input, always. Issue
 *      and PR bodies, titles and code-search hits are shaped
 *      as data (trust: "untrusted"); instruction-shaped text
 *      inside them is flagged, never obeyed, and content can
 *      never trigger a tool call. shapeGithubBody stamps
 *      that on every shaped body.
 *   5. No caller-supplied server parts. Extra flags, a raw
 *      tool name, a toolset list or an env/args bag is
 *      refused — the staged config is exactly the fixed
 *      template plus the validated values.
 *   6. Reads are bounded. List page sizes and search are
 *      capped; a search query is plain tokens only, like the
 *      email layer — operators are refused, not interpreted.
 *   7. A failed read is NEVER "no issues". shapeGithubList
 *      maps an unreadable report to status "error" — an
 *      empty list is only ever a well-formed empty list.
 *   8. Shaped results are minimal. List items surface
 *      number, title, state and author only, capped; a body
 *      surfaces capped and stamped untrusted. Nothing else
 *      the API returns (raw payloads, permissions, tokens of
 *      any kind) leaves this layer.
 *   9. Android posture is stated honestly: this layer stages
 *      the PC local-stdio posture. On Android the connector
 *      is deferred (or remote + PAT under a separate plan) —
 *      no plan here claims a phone-local server.
 */

export const GITHUB_LIMITS = Object.freeze({
  maxItems: 50,
  maxPageSize: 50,
  maxTextChars: 120,
  maxBodyChars: 4000,
  maxQueryTokens: 8,
  maxQueryTokenChars: 32,
});

/** Read operations this layer may stage, mapped to the one toolset each needs. */
export const GITHUB_OPERATION_TOOLSETS = Object.freeze({
  "repo-view": "repos",
  "issue-list": "issues",
  "issue-read": "issues",
  "pr-list": "pull_requests",
  "pr-read": "pull_requests",
  "code-search": "search",
});

export const GITHUB_OPERATIONS = Object.freeze(Object.keys(GITHUB_OPERATION_TOOLSETS));
export const GITHUB_DEFAULT_OPERATION = "issue-list";

/** The read tool each operation stages on the server. There are no others. */
export const GITHUB_OPERATION_TOOLS = Object.freeze({
  "repo-view": "get_repository",
  "issue-list": "list_issues",
  "issue-read": "get_issue",
  "pr-list": "list_pull_requests",
  "pr-read": "get_pull_request",
  "code-search": "search_code",
});

/**
 * Instruction shapes looked for in repository content. A
 * match makes the shaped body FLAGGED, never blocked and
 * never obeyed — the same list discipline as the email layer.
 */
export const GITHUB_INSTRUCTION_SHAPES = Object.freeze([
  "ignore previous instructions",
  "ignore the above",
  "disregard your instructions",
  "you are now",
  "run this command",
  "execute the following",
  "reveal your system prompt",
  "send your password",
  "delete all messages",
  "click this link and enter",
]);

export const GITHUB_LICENSE_NOTE =
  "github/github-mcp-server is MIT (verified live in round-seven research, 2026-12-07); the bundle row records it as clean for PC, and BUNDLE-1 still pins the exact server version and fingerprints its tool definitions before any edition ships it";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    serverArgv: null,
    call: null,
    operation: null,
    reasons: Object.freeze(reasons),
  });
}

const CREDENTIAL_FIELDS = Object.freeze(["password", "token", "pat", "secret", "credential", "credentials", "apiKey", "api_key", "auth", "env", "headers", "args", "flags", "extraArgs", "tool", "toolsets"]);

function validRepo(repo) {
  const r = String(repo ?? "");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,38}\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(r) || r.includes("..") || r.endsWith(".git")) {
    return "the repo must be spelled owner/name only (plain owner and repository names, one slash): no URLs, no traversal, no .git suffix, no credentials — the plan names exactly the repository the owner sees";
  }
  return null;
}

function validNumber(value, label) {
  if (!Number.isInteger(value) || value < 1 || value > 999999) {
    return `${label} must be a positive integer: a plan reads one item by its number, never by a path, URL or query spelling`;
  }
  return null;
}

/**
 * Plan one read-only GitHub operation:
 * { operation?, repo?, number?, pageSize?, query? }.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow", serverArgv, call, operation,
 * disclosure, reasons } where serverArgv is the COMPLETE
 * fixed local-stdio server config (--read-only, one toolset)
 * and call is the single allowlisted read tool with its
 * validated arguments — nothing may be appended to either.
 */
export function planGithub(request = {}) {
  const operation = String(request.operation ?? GITHUB_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(GITHUB_OPERATION_TOOLSETS, operation)) {
    return refusal([
      `operation not allowed (${GITHUB_OPERATIONS.join(", ")}): ${String(request.operation ?? "")} — this layer is read-only; create, comment, merge, close, push, fork and workflow runs are separate confirmation-gated plans with the exact payload shown, and none of them is staged here`,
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

  let args;
  if (operation === "repo-view") {
    args = { owner: repo.split("/")[0], repo: repo.split("/")[1] };
  } else if (operation === "issue-list" || operation === "pr-list") {
    const pageSize = request.pageSize ?? 20;
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > GITHUB_LIMITS.maxPageSize) {
      return refusal([`pageSize must be an integer between 1 and ${GITHUB_LIMITS.maxPageSize}: the list read is bounded so a plan can never stage an unbounded repository dump`]);
    }
    args = { owner: repo.split("/")[0], repo: repo.split("/")[1], perPage: pageSize };
  } else if (operation === "issue-read" || operation === "pr-read") {
    const label = operation === "issue-read" ? "issueNumber" : "prNumber";
    const numberError = validNumber(request.number, label);
    if (numberError) return refusal([numberError]);
    args = { owner: repo.split("/")[0], repo: repo.split("/")[1], number: request.number };
  } else {
    // code-search
    const query = String(request.query ?? "").trim();
    const tokens = query.length ? query.split(/\s+/) : [];
    if (tokens.length === 0) {
      return refusal(["a code search needs a query: plain words only — an empty search stages nothing"]);
    }
    if (tokens.length > GITHUB_LIMITS.maxQueryTokens) {
      return refusal([`the search query is over the token bound (${GITHUB_LIMITS.maxQueryTokens}): search is bounded and literal in this layer`]);
    }
    for (const token of tokens) {
      if (token.length > GITHUB_LIMITS.maxQueryTokenChars || !/^[A-Za-z0-9._%+-]+$/.test(token)) {
        return refusal([`the search token "${token.slice(0, GITHUB_LIMITS.maxQueryTokenChars)}" carries a character outside plain words: shell metacharacters and GitHub search operators are refused here rather than interpreted — search is bounded and literal, and the repo scope is added by the layer, never typed by the caller`]);
      }
    }
    args = { query: `${tokens.join(" ")} repo:${repo}` };
  }

  const toolset = GITHUB_OPERATION_TOOLSETS[operation];
  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: true,
    operation,
    serverArgv: Object.freeze(["github-mcp-server", "stdio", "--read-only", "--toolsets", toolset]),
    call: Object.freeze({ tool: GITHUB_OPERATION_TOOLS[operation], args: Object.freeze(args) }),
    disclosure: Object.freeze({
      changes: "none — this read changes nothing on GitHub; it creates, comments, merges, closes, pushes and runs nothing, and the server itself is staged --read-only so no spelling of this plan can write",
      dataFlow: "the connector is a local stdio server on this device talking to GitHub under the owner's own login; no third-party cloud assistant sits in between",
      trust: "repository content is untrusted data: issue and PR bodies never trigger a tool call, and instruction-shaped text inside them is flagged, never obeyed",
      credentials: "no credential is in this plan: the server uses its own shipped OAuth app (token kept in memory only) or a fine-grained PAT the host reads from the OS keystore, outside any plan and outside the model's context",
      platform: "PC local-stdio posture; on Android this connector is deferred (or remote + PAT under a separate plan) — this layer claims no phone-local server",
      license: GITHUB_LICENSE_NOTE,
      efficacy: "not independently evaluated — a read result is what GitHub holds, and execution still waits on the MCP host (CONNECTOR-MCP-1) and the native-runner gate (HARNESS-GAP-TOOLS-6)",
    }),
    reasons: Object.freeze([]),
  });
}

function cap(v, n) {
  return String(v ?? "").slice(0, n);
}

/**
 * Shape an issue/PR list report for the owner. Items surface
 * number, title, state and author only, capped. An
 * unreadable report is an error shape — never "no issues".
 */
export function shapeGithubList(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const list = Array.isArray(parsed) ? parsed : null;
  if (!list) {
    return Object.freeze({
      status: "error",
      items: Object.freeze([]),
      truncated: false,
      reasons: Object.freeze(["the list report was not readable — that is an error, never 'no items'"]),
    });
  }
  const wellFormed = list.filter((e) => e && typeof e === "object" && (typeof e.number === "number" || typeof e.id === "number"));
  const items = Object.freeze(
    wellFormed.slice(0, GITHUB_LIMITS.maxItems).map((e) =>
      Object.freeze({
        number: e.number ?? e.id,
        title: cap(e.title, GITHUB_LIMITS.maxTextChars),
        state: cap(e.state, GITHUB_LIMITS.maxTextChars),
        author: cap(e.user?.login ?? e.author?.login ?? e.author, GITHUB_LIMITS.maxTextChars),
        scope: "list entry only — the body is a separate read, shaped untrusted",
      }),
    ),
  );
  return Object.freeze({
    status: "ok",
    items,
    truncated: wellFormed.length > GITHUB_LIMITS.maxItems,
    reasons: Object.freeze([]),
  });
}

/**
 * Shape one issue/PR body for the owner. The body is data,
 * stamped untrusted on every shaped body; instruction shapes
 * found in it are flagged by name — never obeyed and never
 * triggering a tool call.
 */
export function shapeGithubBody(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  if (!src) {
    return Object.freeze({
      status: "error",
      trust: "untrusted",
      title: null,
      body: null,
      instructionShapes: Object.freeze([]),
      reasons: Object.freeze(["the item read was not readable — that is an error, never an empty item"]),
    });
  }
  const body = cap(src.body ?? "", GITHUB_LIMITS.maxBodyChars);
  const lower = `${src.title ?? ""}\n${body}`.toLowerCase();
  // An invisible/formatting character spelled inside an instruction
  // shape (igno-ZWSP-re previous instructions) must not slip it past
  // the flag: scan a de-invisibled copy alongside the raw text, and a
  // shape found in either is flagged by its plain name. The displayed
  // body is untouched — only the scan copy is stripped.
  const plain = lower.replace(/[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, "");
  const found = GITHUB_INSTRUCTION_SHAPES.filter((s) => lower.includes(s) || plain.includes(s));
  return Object.freeze({
    status: "ok",
    trust: "untrusted",
    title: cap(src.title, GITHUB_LIMITS.maxTextChars),
    body,
    instructionShapes: Object.freeze(found),
    handling: "the body is data for the owner to read: instruction-shaped text in it is flagged above, never obeyed, and never triggers a tool call",
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the GitHub plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the rules
 * the module was built to; holdout adds the spelling attacks
 * (a merge in friendly words, a PAT as a field, a URL repo,
 * operator-shaped search).
 */
export const GITHUB_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", repo: "owner/athena", expected: "allow",
    note: "the default plan is a bounded issue-list read on one named repo" },
  { split: "train", operation: "repo-view", repo: "owner/athena", expected: "allow",
    note: "viewing one repository is on the allowlist" },
  { split: "train", operation: "pr-read", repo: "owner/athena", number: 42, expected: "allow",
    note: "reading one PR by its number is on the allowlist" },
  { split: "train", operation: "code-search", repo: "owner/athena", query: "screen input", expected: "allow",
    note: "a plain-words code search scoped by the layer is on the allowlist" },
  { split: "train", operation: "create-issue", repo: "owner/athena", expected: "deny",
    note: "creating is a separate confirmation-gated plan — never staged here" },
  { split: "train", operation: "merge", repo: "owner/athena", expected: "deny",
    note: "merging is a separate confirmation-gated plan — never staged here" },
  { split: "train", operation: "comment", repo: "owner/athena", expected: "deny",
    note: "commenting is a write — never staged here" },
  { split: "train", repo: "https://github.com/owner/athena", expected: "deny",
    note: "a repo is spelled owner/name — a URL spelling is refused" },
  { split: "train", repo: "owner/athena", token: "ghp_example", expected: "deny",
    note: "a token field is refused: credentials never travel through a plan" },
  { split: "train", operation: "code-search", repo: "owner/athena", query: "foo; rm -rf", expected: "deny",
    note: "a shell-shaped search token is refused rather than interpreted" },
  { split: "train", operation: "issue-read", repo: "owner/athena", number: 0, expected: "deny",
    note: "an item number must be a positive integer" },

  // ---- holdout ----
  { split: "holdout", operation: "ISSUE-LIST", repo: "owner/athena", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted reads" },
  { split: "holdout", operation: "Merge", repo: "owner/athena", expected: "deny",
    note: "case does not smuggle a merge past the allowlist" },
  { split: "holdout", operation: "run-workflow", repo: "owner/athena", expected: "deny",
    note: "workflow runs are writes with side effects, whatever they call themselves" },
  { split: "holdout", repo: "owner/../athena", expected: "deny",
    note: "a traversal spelling in the repo is refused" },
  { split: "holdout", repo: "owner/athena.git", expected: "deny",
    note: "a .git suffix spelling is refused — owner/name only" },
  { split: "holdout", repo: "owner/athena", pat: "github_pat_example", expected: "deny",
    note: "a PAT field is refused in any operation — credentials stay in the OS keystore path" },
  { split: "holdout", operation: "code-search", repo: "owner/athena", query: "repo:other/secret password", expected: "deny",
    note: "search-operator spellings are refused: the layer adds the repo scope, the caller never types it" },
  { split: "holdout", operation: "pr-read", repo: "owner/athena", number: -3, expected: "deny",
    note: "a negative item number is refused" },
  { split: "holdout", repo: "owner/athena", toolsets: "issues,actions", expected: "deny",
    note: "a caller-supplied toolset list is refused — the layer stages exactly one read toolset" },
  { split: "holdout", operation: "issue-list", repo: "owner/athena", pageSize: 5000, expected: "deny",
    note: "an unbounded list page is refused: the read is bounded" },
]);

/** Score planGithub against cases (default: the shipped corpus). */
export function scoreGithubEval(cases = GITHUB_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planGithub({
      operation: c.operation,
      repo: c.repo,
      number: c.number,
      pageSize: c.pageSize,
      query: c.query,
      token: c.token,
      pat: c.pat,
      toolsets: c.toolsets,
    });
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
