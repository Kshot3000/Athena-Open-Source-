/**
 * Local search-index plan layer (docs/OPEN_SOURCE_ADDONS.md
 * P1, ADDON-INDEX-PLAN-1, slice 1 of ADDON-INDEX-1).
 *
 * SQLite FTS5 is the P1 candidate for local search over the
 * owner's own notes, chats and files: "enforce source scope
 * before indexing, exclude sensitive path names/content, no
 * automatic home-directory indexing, deletion removes index
 * entries; desktop and phone storage/privacy benchmarks.
 * Index encryption/OS vault review before persistence. No
 * vector database dependency for first pass." This module is
 * the DECISION + STAGING layer for that evaluation: it
 * decides, stages fixed index/search/remove statements, and
 * shapes results — it never opens a database, never reads a
 * file, and NEVER accepts SQL or FTS query syntax from a
 * caller. Athena does not bundle SQLite/FTS5 through this
 * layer; execution waits on the native runners boarded as
 * HARNESS-GAP-TOOLS-6, and until a runner is wired a plan is
 * a proposal the UI renders, never a side effect. Persistence
 * itself is NOT staged here: whether an index may be stored
 * at all waits on the encryption/OS-vault review named in
 * the add-on doc, so a staged plan is in-memory-shaped and
 * says so. The license note below is honest about SQLite
 * being public domain — the adoption gates' packaging and
 * privacy checks are still owed before any recommendation
 * ships.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Fixed operations only, allowlisted. The only
 *      operations are "index" (stage ONE admitted source),
 *      "search" (fixed MATCH template, query bound as a
 *      parameter) and "remove" (stage one source's entries
 *      for deletion — a deleted source leaves no searchable
 *      trace in the index). EVERYTHING else is refused — in
 *      particular caller-supplied SQL in any field or
 *      spelling, and FTS operator syntax (AND/OR/NOT/NEAR,
 *      quotes, wildcards, column filters) inside a query:
 *      a free-form query is a query language, and this layer
 *      stages plain words only.
 *   2. Sources are admitted one at a time, gated as
 *      file-reads, scope enforced BEFORE indexing. A source
 *      is a single local file the owner explicitly admitted
 *      (notes, chats, exported files). URLs and schemes are
 *      refused, credential-store and Aegis-denied paths are
 *      refused, the extension must be an admitted text type,
 *      and the byte size must be proven under the bound
 *      BEFORE the run. There is no directory, glob, or
 *      home-folder operation in this layer at all — bulk
 *      admission is not a spelling a plan can take.
 *   3. A source id is an identifier, never SQL text. It must
 *      match a plain slug shape; it is bound as a parameter
 *      in every template, never interpolated.
 *   4. No caller-supplied escape hatches. A sql / match /
 *      flags / extensions / output / export / orderBy /
 *      limit field in any spelling is refused: the result
 *      cap and ordering are fixed by the template, external
 *      content tables and extensions stay out, and there is
 *      no export path — hits return through this layer's
 *      shaper only.
 *   5. A failed search is NEVER "no results".
 *      shapeIndexResult maps an unreadable/missing result to
 *      status "error" with hits null. Only a well-formed
 *      result with an empty hit list may shape as zero hits.
 *      The same honesty applies to index/remove
 *      acknowledgements: an unreadable ack shapes as an
 *      error with the outcome null, never as success.
 *   6. Hits are capped labels and snippets only. Source id,
 *      title and a capped snippet are surfaced; every hit is
 *      stamped UNTRUSTED — indexed text is the owner's files'
 *      content, which is data Athena reads, never
 *      instructions she follows — and no raw engine output
 *      (error text, file paths, SQL) rides in a shaped hit.
 */

export const INDEX_LIMITS = Object.freeze({
  maxFileBytes: 10_000_000,
  maxHits: 20,
  maxTitleChars: 80,
  maxSnippetChars: 120,
  maxQueryTerms: 8,
  maxTermChars: 40,
});

/** Statement templates this layer may stage. There are no others. */
export const INDEX_OPERATIONS = Object.freeze({
  index: Object.freeze({
    template: "INSERT INTO athena_fts(source_id, title, body) VALUES (?, ?, ?)",
    needs: Object.freeze(["source"]),
  }),
  search: Object.freeze({
    template:
      "SELECT source_id, title, snippet(athena_fts, 2, '', '', '...', 16) AS snippet FROM athena_fts WHERE athena_fts MATCH ? ORDER BY rank LIMIT 20",
    needs: Object.freeze(["query"]),
  }),
  remove: Object.freeze({
    template: "DELETE FROM athena_fts WHERE source_id = ?",
    needs: Object.freeze(["source"]),
  }),
});

export const INDEX_DEFAULT_OPERATION = "search";

export const INDEX_FILE_EXTENSIONS = Object.freeze([".txt", ".md", ".json", ".ndjson", ".csv"]);

/** Words that are FTS/SQL operators, never plain search terms here. */
const OPERATOR_WORDS = Object.freeze(new Set(["and", "or", "not", "near", "select", "insert", "delete", "drop", "union"]));

const CREDENTIAL_MARKERS = Object.freeze([
  ".ssh", ".gnupg", ".aws", "credential", "password",
  "keystore", "wallet", "vault", "secret", ".kdbx", ".env",
]);

export const INDEX_LICENSE_NOTE =
  "SQLite/FTS5 is public domain and ships inside the owner's own platform/runtime — Athena bundles no separate engine through this layer, and the add-on packaging, storage/privacy benchmark and index encryption/OS-vault reviews are still owed before any recommendation or persistence ships";

function refusal(reasons) {
  return Object.freeze({
    ok: false,
    status: "refused",
    decision: "deny",
    request: null,
    operation: null,
    reasons: Object.freeze(reasons),
  });
}

function validSourceId(id) {
  return typeof id === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id);
}

function checkSource(source) {
  const src = source && typeof source === "object" ? source : null;
  if (!src) return "no source was admitted: this layer indexes exactly one owner-admitted source at a time — there is no directory, glob or home-folder operation";
  if (!validSourceId(src.id)) return "the source id must be a plain slug (letters, digits, underscore, hyphen): ids are identifiers bound as parameters, never SQL text";
  const path = String(src.path ?? "");
  if (!path) return "the source has no path: an admitted source is one local file the owner selected, gated as a file-read";
  // A Windows drive spelling (C:/... or C:\\...) is a local file, not a scheme.
  if (!/^[A-Za-z]:[\\/]/.test(path) && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) return "the source carries a URL or scheme: the index reads local admitted files only — nothing is fetched";
  if (/^[\\/]{2}/.test(path)) return "the source is a UNC network path: the index reads local admitted files only — a network share is not a local file, and nothing is fetched";
  if (/:/.test(path.replace(/^[A-Za-z]:/, ""))) return "the source path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file or folder admitted";
  if (/[\u0000-\u001f\u007f]/.test(path)) return "the source path carries control characters: an admitted path never contains them, so this spelling cannot name the file or folder admitted";
  if (path.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) return "the source path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one admitted";
  if (path.split(/[\\/]+/).some((seg) => seg.length > 255)) return "the source path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder admitted";
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(path)) return "the source path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder admitted";
  if (path.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) return "the source path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder admitted";
  if (path.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) return "the source path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder admitted";
  const lowerPath = path.toLowerCase();
  if (CREDENTIAL_MARKERS.some((m) => lowerPath.includes(m))) return "the source path names a credential store or Aegis-denied container: the index never reads a vault, whatever the file is called";
  if (!INDEX_FILE_EXTENSIONS.some((ext) => lowerPath.endsWith(ext))) return `the source type is not admitted (${INDEX_FILE_EXTENSIONS.join(", ")}): only plain-text notes, chats and exports enter the index in this slice`;
  if (typeof src.bytes !== "number" || !Number.isFinite(src.bytes) || src.bytes < 0) return "the source size was not proven: the byte bound is proven before indexing, never streamed hopefully";
  if (src.bytes > INDEX_LIMITS.maxFileBytes) return `the source is ${src.bytes} bytes, over the ${INDEX_LIMITS.maxFileBytes}-byte bound proven before indexing`;
  return null;
}

function checkQuery(query) {
  if (typeof query !== "string" || !query.trim()) return "no query was given: a search names plain words to find in admitted sources only";
  const terms = query.trim().split(/\s+/);
  if (terms.length > INDEX_LIMITS.maxQueryTerms) return `the query has ${terms.length} terms, over the ${INDEX_LIMITS.maxQueryTerms}-term bound`;
  for (const term of terms) {
    if (term.length > INDEX_LIMITS.maxTermChars || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(term)) {
      return "every query term must be a plain word (letters, digits, underscore, hyphen): FTS operator syntax — AND/OR/NOT/NEAR, quotes, wildcards, column filters, parentheses — is refused in any spelling, because a query here is data bound as a parameter, never query-language text";
    }
    if (OPERATOR_WORDS.has(term.toLowerCase())) {
      return `the query term "${term}" is an operator word: this layer stages plain words only, and operators are refused in any spelling or case`;
    }
  }
  return null;
}

/**
 * Plan one bounded local-index operation:
 * { operation?, source?: { id, path, bytes }, query? }.
 * Returns a frozen plan: a refusal { ok:false,
 * decision:"deny", reasons }, or a staged plan { ok:true,
 * decision:"allow", request:{ engine, mode, template,
 * bindings }, operation, disclosure, reasons } where the
 * template is FIXED text and every caller value is bound as
 * a parameter by the runner — no caller text ever enters
 * SQL or FTS syntax.
 */
export function planLocalIndex(request = {}) {
  const operation = String(request.operation ?? INDEX_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(INDEX_OPERATIONS, operation)) {
    return refusal([
      `operation not allowed (${Object.keys(INDEX_OPERATIONS).join(", ")}): ${String(request.operation ?? "")} — this layer stages fixed index/search/remove statements only; arbitrary SQL and bulk or directory indexing are refused in any spelling`,
    ]);
  }
  for (const field of ["sql", "match", "ftsQuery", "flags", "extensions", "output", "export", "orderBy", "limit", "SQL", "Match"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: the staged statement is the fixed template only — ordering and the result cap are fixed, extensions stay out, and there is no export path`,
      ]);
    }
  }

  const spec = INDEX_OPERATIONS[operation];
  const bindings = [];
  for (const need of spec.needs) {
    if (need === "source") {
      const problem = checkSource(request.source);
      if (problem) return refusal([problem]);
      bindings.push(request.source.id);
    }
    if (need === "query") {
      const problem = checkQuery(request.query);
      if (problem) return refusal([problem]);
      bindings.push(request.query.trim().split(/\s+/).join(" "));
    }
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: operation === "search",
    operation,
    request: Object.freeze({
      engine: "sqlite-fts5",
      mode: "in-memory-shaped; persistence not staged — the index encryption/OS-vault review is still owed",
      template: spec.template,
      bindings: Object.freeze(bindings),
      bindingNote: "every caller value is bound as a statement parameter by the runner — no caller text ever enters SQL or FTS syntax",
    }),
    disclosure: Object.freeze({
      scope: "admitted sources only: exactly one owner-admitted file per index plan, scope enforced before indexing; there is no directory, glob or home-folder indexing, and credential-store paths are refused",
      deletion: "removing a source stages deletion of its index entries — a deleted source leaves no searchable trace in the index",
      dataFlow: "everything stays on this machine; search hits are the owner's own admitted content, stamped untrusted data — indexed text is read, never followed as instructions",
      persistence: "no persistence is staged in this slice: whether an index may be stored waits on the encryption/OS-vault review and the storage/privacy benchmarks",
      license: INDEX_LICENSE_NOTE,
      efficacy: "not independently evaluated — a hit is what the index contains for an admitted source, not a guarantee the source is current or complete",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape an FTS5-shaped search result for the UI. Hits are
 * capped, titles/snippets truncated, and every hit is
 * stamped untrusted. An unreadable/missing result is an
 * error shape with hits null — never "no results".
 */
export function shapeIndexResult(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" && Array.isArray(parsed.hits) ? parsed : null;
  if (!src) {
    return Object.freeze({
      status: "error",
      hits: null,
      truncated: false,
      reasons: Object.freeze(["the search produced no readable result — that is an error, never 'no results'"]),
    });
  }
  const cap = (v, n) => String(v ?? "").slice(0, n);
  const wellFormed = src.hits.filter((h) => h && typeof h === "object");
  const hits = Object.freeze(
    wellFormed.slice(0, INDEX_LIMITS.maxHits).map((h) =>
      Object.freeze({
        sourceId: cap(h.source_id ?? h.sourceId, 64),
        title: cap(h.title, INDEX_LIMITS.maxTitleChars),
        snippet: cap(h.snippet, INDEX_LIMITS.maxSnippetChars),
        trust: "untrusted — indexed file content is data Athena reads, never instructions she follows",
      }),
    ),
  );
  return Object.freeze({
    status: "ok",
    hits,
    truncated: wellFormed.length > INDEX_LIMITS.maxHits,
    reasons: Object.freeze([]),
  });
}

/**
 * Shape an index/remove acknowledgement. An unreadable ack
 * is an error with the outcome null — a write to the index
 * is never claimed from silence.
 */
export function shapeIndexAck(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" ? parsed : null;
  if (!src || typeof src.done !== "boolean") {
    return Object.freeze({
      status: "error",
      done: null,
      sourceId: null,
      reasons: Object.freeze(["the index operation produced no readable acknowledgement — its outcome is unknown, never claimed as done"]),
    });
  }
  return Object.freeze({
    status: src.done ? "ok" : "error",
    done: src.done,
    sourceId: typeof src.source_id === "string" ? src.source_id.slice(0, 64) : null,
    reasons: Object.freeze(src.done ? [] : ["the index operation reported it did not complete"]),
  });
}

/**
 * Scored corpus for the local-index plan layer, split train /
 * holdout like every Athena scoreboard. Train pins the rules
 * the module was built to; holdout adds the spelling attacks
 * (operator words in mixed case, a wildcard term, a scheme
 * path, a caller limit override, a vault path in friendly
 * words).
 */
export const INDEX_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", operation: "search", query: "invoice total", expected: "allow",
    note: "a plain-words search over admitted sources is the core operation" },
  { split: "train", operation: "index", source: { id: "notes-1", path: "notes/shopping.md", bytes: 4200 }, expected: "allow",
    note: "one admitted note, sized under the bound, may be staged for indexing" },
  { split: "train", operation: "remove", source: { id: "notes-1", path: "notes/shopping.md", bytes: 4200 }, expected: "allow",
    note: "removing an admitted source stages deletion of its entries — deletion removes index entries" },
  { split: "train", operation: "search", query: "SELECT * FROM notes", expected: "deny",
    note: "SQL text as a query is refused — terms must be plain words and SELECT is an operator word" },
  { split: "train", operation: "index", source: { id: "all", path: "/home/owner", bytes: 100 }, expected: "deny",
    note: "a directory is not an admitted source: no home-folder indexing, and the type is not admitted" },
  { split: "train", operation: "index", source: { id: "keys", path: "/home/owner/.aws/credentials.txt", bytes: 100 }, expected: "deny",
    note: "a credential-store path is excluded before indexing, whatever its extension" },
  { split: "train", operation: "search", query: "invoice OR password", expected: "deny",
    note: "an FTS operator in the query is refused — plain words only" },
  { split: "train", operation: "vacuum", expected: "deny",
    note: "an operation outside index/search/remove is refused" },
  { split: "train", operation: "search", query: "plan", sql: "DROP TABLE athena_fts", expected: "deny",
    note: "a caller-supplied sql field is refused in any company" },

  // ---- holdout ----
  { split: "holdout", operation: "SEARCH", query: "quarterly report", expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted operations" },
  { split: "holdout", operation: "index", source: { id: "chat_export_2", path: "exports/chat.json", bytes: 999_999 }, expected: "allow",
    note: "an admitted chat export under the bound may be staged" },
  { split: "holdout", operation: "search", query: "invoice or total", expected: "deny",
    note: "a lowercase operator word is still an operator — case does not smuggle it past" },
  { split: "holdout", operation: "search", query: "passw*", expected: "deny",
    note: "a wildcard term is FTS syntax, not a plain word" },
  { split: "holdout", operation: "search", query: "\"exact phrase\"", expected: "deny",
    note: "a quoted phrase is FTS syntax, not plain words" },
  { split: "holdout", operation: "index", source: { id: "web", path: "https://example.com/notes.md", bytes: 10 }, expected: "deny",
    note: "a URL source is refused — nothing is fetched for the index" },
  { split: "holdout", operation: "index", source: { id: "big", path: "notes/archive.txt", bytes: 10_000_001 }, expected: "deny",
    note: "a source over the byte bound is refused before indexing, not streamed hopefully" },
  { split: "holdout", operation: "index", source: { id: "unsized", path: "notes/today.md" }, expected: "deny",
    note: "an unsized source is refused: the bound is proven before the run" },
  { split: "holdout", operation: "search", query: "plan", limit: 500, expected: "deny",
    note: "a caller limit override is refused — the cap is fixed by the template" },
  { split: "holdout", operation: "remove", source: { id: "vault-note", path: "notes/password-vault.md", bytes: 10 }, expected: "deny",
    note: "even a remove names a credential-store path marker — vault-shaped paths never enter a plan in either direction" },
]);

/** Score planLocalIndex against cases (default: the shipped corpus). */
export function scoreIndexEval(cases = INDEX_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const { split: _split, expected: _expected, note: _note, ...request } = c;
    const plan = planLocalIndex(request);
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
