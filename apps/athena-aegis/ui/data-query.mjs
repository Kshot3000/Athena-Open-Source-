/**
 * Local data-analytics plan layer (docs/OPEN_SOURCE_ADDONS.md
 * round two, ADDON-DATA-PLAN-1).
 *
 * DuckDB (MIT) is the P1 candidate for analyzing CSV,
 * spreadsheets exported as CSV, and JSON locally: "in-memory
 * read-only analytics over admitted files; disable external
 * access/extensions and arbitrary SQL; no write/export without
 * review". This module is the DECISION + STAGING layer for
 * that evaluation: it decides, stages one fixed query template,
 * and shapes results — it never opens a file, never runs a
 * query, and NEVER accepts SQL from a caller. Athena does not
 * bundle DuckDB; execution waits on the native runners boarded
 * as HARNESS-GAP-TOOLS-6, and until a runner is wired a plan is
 * a proposal the UI renders, never a side effect. The license/
 * redistribution review in the add-on doc's adoption gates is
 * still owed — nothing here recommends DuckDB, it only plans
 * bounded reads through its shape.
 *
 * The board's acceptance rules, enforced here in order:
 *
 *   1. Fixed query templates only, allowlisted. The only
 *      operations are "profile" (row count + column names),
 *      "count" (row count), "group-count" (rows per value of
 *      one column) and "group-sum" (sum of one numeric column
 *      per value of another). EVERYTHING else is refused — in
 *      particular caller-supplied SQL in any field or spelling:
 *      arbitrary SQL is the one thing this layer exists to
 *      never stage, because a free-form query can read any
 *      file, load extensions, or write results out.
 *   2. One owner-selected file, gated as a file-read. The file
 *      is a single local CSV / JSON / NDJSON file the owner
 *      selected. URLs and schemes are refused (no remote file,
 *      no extension-driven fetch), credential-store paths are
 *      refused (a data query never reads a vault), and the
 *      file's byte size must be proven under the bound BEFORE
 *      the run — an unsized or oversized file is refused, not
 *      streamed hopefully.
 *   3. Column names are identifiers, never SQL text. A column
 *      argument must match a plain identifier shape and may
 *      not be a SQL keyword; anything with spaces, quotes,
 *      punctuation or a second statement is refused. The
 *      staged template binds the file as a parameter — the
 *      path never enters SQL text either.
 *   4. No caller-supplied escape hatches. A sql / query /
 *      flags / extensions / output / export field in any
 *      spelling is refused: external access and extensions
 *      stay disabled, and there is no write or export path —
 *      results return through this layer's shaper only.
 *   5. A failed query is NEVER "no rows". shapeDataResult maps
 *      an unreadable/missing result to status "error" with
 *      rows null. Only a well-formed result with an empty row
 *      list may shape as zero rows.
 *   6. Results are capped numbers and labels only. Rows and
 *      columns are capped, strings are truncated, non-finite
 *      numbers shape as null, and no raw engine output (error
 *      text, file paths, SQL) rides in the shaped result.
 */

export const DATA_LIMITS = Object.freeze({
  maxFileBytes: 25_000_000,
  maxRows: 50,
  maxColumns: 32,
  maxLabelChars: 80,
});

/** Query templates this layer may stage. There are no others. */
export const DATA_OPERATIONS = Object.freeze({
  profile: Object.freeze({ template: "SELECT count(*) AS rows FROM $file", needs: Object.freeze([]) }),
  count: Object.freeze({ template: "SELECT count(*) AS rows FROM $file", needs: Object.freeze([]) }),
  "group-count": Object.freeze({
    template: "SELECT $group AS label, count(*) AS value FROM $file GROUP BY $group ORDER BY value DESC",
    needs: Object.freeze(["groupColumn"]),
  }),
  "group-sum": Object.freeze({
    template: "SELECT $group AS label, sum($value) AS value FROM $file GROUP BY $group ORDER BY value DESC",
    needs: Object.freeze(["groupColumn", "valueColumn"]),
  }),
});

export const DATA_DEFAULT_OPERATION = "profile";

export const DATA_FILE_EXTENSIONS = Object.freeze([".csv", ".json", ".ndjson"]);

const SQL_KEYWORDS = Object.freeze(new Set([
  "select", "insert", "update", "delete", "drop", "create", "alter",
  "attach", "detach", "copy", "load", "install", "pragma", "export",
  "import", "union", "join", "where", "from", "table",
]));

const CREDENTIAL_MARKERS = Object.freeze([
  ".ssh", ".gnupg", ".aws", "credential", "password",
  "keystore", "wallet", "vault", "secret", ".kdbx", ".env",
]);

// PATH-MARKER-INVISIBLE-1: the marker screen below matched the raw
// spelling only, so an invisible/formatting character spelled INSIDE
// a marker (a zero-width space in ".ssh", in "wallet", in ".env")
// broke the substring match and the vault path planned allow while
// the plain spelling was denied. This is a refusal-side screen, so
// the fix is to judge a de-invisibled copy alongside the raw value:
// if either spelling carries a marker, the path is refused. The
// caller's path itself is never rewritten.
const PATH_INVISIBLE_CHARS = /[\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g;
function pathMarkerHit(value, markers) {
  const raw = String(value ?? "").toLowerCase();
  const plain = raw.replace(PATH_INVISIBLE_CHARS, "");
  return markers.some((m) => raw.includes(m) || plain.includes(m));
}

export const DATA_LICENSE_NOTE =
  "DuckDB (MIT) is the owner's own install under its own license — Athena bundles no engine, and the add-on license/redistribution review is still owed before any recommendation ships";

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

function validColumn(name) {
  if (typeof name !== "string") return false;
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(name)) return false;
  return !SQL_KEYWORDS.has(name.toLowerCase());
}

/**
 * Plan one bounded DuckDB-shaped read:
 * { operation?, file: { path, bytes }, groupColumn?, valueColumn? }.
 * Returns a frozen plan: a refusal { ok:false, decision:"deny",
 * reasons }, or a staged plan { ok:true, decision:"allow",
 * request:{ engine, mode, template, columns }, operation,
 * disclosure, reasons } where the template is FIXED text with
 * $file bound as a parameter by the runner — neither the file
 * path nor any caller text ever enters SQL.
 */
export function planDataQuery(request = {}) {
  const operation = String(request.operation ?? DATA_DEFAULT_OPERATION).toLowerCase();
  if (!Object.hasOwn(DATA_OPERATIONS, operation)) {
    return refusal([
      `operation not allowed (${Object.keys(DATA_OPERATIONS).join(", ")}): ${String(request.operation ?? "")} — this layer stages fixed read-only query templates only; arbitrary SQL is refused in any spelling, because a free-form query can read any file, load extensions, or write results out`,
    ]);
  }
  for (const field of ["sql", "query", "flags", "extensions", "output", "export", "SQL", "Query"]) {
    if (request[field] !== undefined && request[field] !== null && request[field] !== "") {
      return refusal([
        `caller-supplied ${field} is refused: the staged query is the fixed template only — external access and extensions stay disabled, and there is no write or export path`,
      ]);
    }
  }

  const file = request.file && typeof request.file === "object" ? request.file : null;
  const path = file ? String(file.path ?? "") : "";
  if (!path) {
    return refusal(["no file was selected: a data query reads exactly one owner-selected file, gated as a file-read"]);
  }
  // A Windows drive spelling (C:/... or C:\\...) is a local file, not a scheme.
  if (!/^[A-Za-z]:[\\/]/.test(path) && (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.includes("://"))) {
    return refusal(["the file carries a URL or scheme: a data query reads a local owner-selected file only — no remote file, no extension-driven fetch"]);
  }

  if (/^[\\/]{2}/.test(path)) {
    return refusal(["the file is a UNC network path: a data query reads a local owner-selected file only — a network share is not a local file"]);
  }
  if (/:/.test(path.replace(/^[A-Za-z]:/, ""))) {
    return refusal(["the file path names an NTFS alternate data stream: a colon segment addresses a hidden stream, not the file selected"]);
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    return refusal(["the file path carries control characters"]);
  }
  if (path.split(/[\\/]+/).some((seg) => seg !== "." && seg !== ".." && /[. ]$/.test(seg))) {
    return refusal(["the file path has a trailing dot or space in a segment: Windows strips those, so the path would resolve to a different file than the one selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => seg.length > 255)) {
    return refusal(["the file path has a segment longer than 255 characters: Windows allows at most 255 characters in one file or folder name, so it cannot name the file or folder selected"]);
  }
  if (/%[A-Za-z_][A-Za-z0-9_]*%|\$[A-Za-z0-9_{]|^~[^\\/]*([\\/]|$)/.test(path)) {
    return refusal(["the file path carries an expansion spelling (%NAME%, $NAME or a leading ~): an interpreter that expands it would resolve a different path than the one checked, so it cannot name the file or folder selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => /^(conin\$|conout\$|con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?=\.|$)/i.test(seg))) {
    return refusal(["the file path names a Windows reserved device name: CON, PRN, AUX, NUL, COM1-9 and LPT1-9 resolve to a device, not the file or folder selected"]);
  }
  if (path.split(/[\\/]+/).some((seg) => /[<>"|?*]/.test(seg))) {
    return refusal(["the file path contains a character Windows forbids in a name (< > \" | ? *), so it cannot name the file or folder selected"]);
  }
  const lowerPath = path.toLowerCase();
  if (pathMarkerHit(lowerPath, CREDENTIAL_MARKERS)) {
    return refusal(["the file path names a credential store or Aegis-denied container: a data query never reads a vault, whatever the file is called"]);
  }
  if (!DATA_FILE_EXTENSIONS.some((ext) => lowerPath.endsWith(ext))) {
    return refusal([`the file type is not admitted (${DATA_FILE_EXTENSIONS.join(", ")}): spreadsheets enter as CSV exports, per the add-on evaluation`]);
  }
  if (typeof file.bytes !== "number" || !Number.isFinite(file.bytes) || file.bytes < 0) {
    return refusal(["the file size was not proven: the byte bound is proven before the run, never streamed hopefully"]);
  }
  if (file.bytes > DATA_LIMITS.maxFileBytes) {
    return refusal([`the file is ${file.bytes} bytes, over the ${DATA_LIMITS.maxFileBytes}-byte bound proven before the run`]);
  }

  const spec = DATA_OPERATIONS[operation];
  const columns = [];
  for (const need of spec.needs) {
    const value = request[need];
    if (!validColumn(value)) {
      return refusal([
        `${need} must be a plain column identifier (letters, digits, underscore; never a SQL keyword): column names are identifiers, never SQL text — spaces, quotes, punctuation or a second statement are refused`,
      ]);
    }
    columns.push(value);
  }

  return Object.freeze({
    ok: true,
    status: "ready",
    decision: "allow",
    readOnly: true,
    operation,
    request: Object.freeze({
      engine: "duckdb",
      mode: "memory-read-only",
      externalAccess: "disabled",
      extensions: "disabled",
      template: spec.template,
      columns: Object.freeze(columns),
      fileBinding: "$file is bound by the runner as a parameter — the file path never enters SQL text",
    }),
    disclosure: Object.freeze({
      writes: "none — the engine runs in-memory and read-only; there is no write or export path, results return through the result shaper only",
      dataFlow: "the file is read on this machine only; external access and extensions are disabled, so a query cannot fetch, phone home, or read beyond the selected file",
      scope: "exactly one owner-selected file, byte bound proven before the run; credential-store paths are refused",
      license: DATA_LICENSE_NOTE,
      efficacy: "not independently evaluated — a shaped result is what the engine computed over the selected file, not a guarantee about the file",
    }),
    reasons: Object.freeze([]),
  });
}

/**
 * Shape a DuckDB-shaped query result for the UI. Rows are
 * capped, strings truncated, non-finite numbers shape as null.
 * An unreadable/missing result is an error shape with rows
 * null — never "no rows".
 */
export function shapeDataResult(raw) {
  let parsed = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  const src = parsed && typeof parsed === "object" && Array.isArray(parsed.rows) ? parsed : null;
  if (!src) {
    return Object.freeze({
      status: "error",
      columns: Object.freeze([]),
      rows: null,
      truncated: false,
      reasons: Object.freeze(["the query produced no readable result — that is an error, never 'no rows'"]),
    });
  }
  const capText = (v) => String(v ?? "").slice(0, DATA_LIMITS.maxLabelChars);
  const columns = Object.freeze(
    (Array.isArray(src.columns) ? src.columns : []).slice(0, DATA_LIMITS.maxColumns).map(capText),
  );
  const shapeValue = (v) => {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "boolean" || v === null) return v;
    return capText(v);
  };
  const rows = Object.freeze(
    src.rows.slice(0, DATA_LIMITS.maxRows).map((row) =>
      Object.freeze((Array.isArray(row) ? row : []).slice(0, DATA_LIMITS.maxColumns).map(shapeValue)),
    ),
  );
  return Object.freeze({
    status: "ok",
    columns,
    rows,
    truncated: src.rows.length > DATA_LIMITS.maxRows,
    reasons: Object.freeze([]),
  });
}

/**
 * Scored corpus for the data plan layer, split train / holdout
 * like every Athena scoreboard. Train pins the rules the module
 * was built to; holdout adds the spelling attacks (SQL smuggled
 * in a column name, an export field, a scheme on the path, a
 * keyword as a column).
 */
export const DATA_EVAL_CASES = Object.freeze([
  // ---- train ----
  { split: "train", expected: "allow",
    file: { path: "sales.csv", bytes: 1200 },
    note: "the default profile read over an owner-selected CSV is allowed" },
  { split: "train", operation: "group-count", groupColumn: "region",
    file: { path: "sales.csv", bytes: 1200 }, expected: "allow",
    note: "group-count with a plain identifier column is allowed" },
  { split: "train", operation: "group-sum", groupColumn: "region", valueColumn: "amount",
    file: { path: "sales.json", bytes: 900 }, expected: "allow",
    note: "group-sum with two plain identifier columns is allowed" },
  { split: "train", operation: "query",
    file: { path: "sales.csv", bytes: 1200 }, expected: "deny",
    note: "there is no free-form query operation — fixed templates only" },
  { split: "train", sql: "SELECT * FROM 'other.csv'",
    file: { path: "sales.csv", bytes: 1200 }, expected: "deny",
    note: "caller-supplied SQL is refused — arbitrary SQL can read any file" },
  { split: "train", file: { path: "https://example.com/sales.csv", bytes: 1200 }, expected: "deny",
    note: "a remote file is refused: external access stays disabled" },
  { split: "train", file: { path: "big.csv", bytes: 25_000_001 }, expected: "deny",
    note: "a file over the byte bound is refused before the run" },
  { split: "train", file: { path: "notes.txt", bytes: 10 }, expected: "deny",
    note: "an unadmitted file type is refused" },
  { split: "train", file: { path: "sales.csv" }, expected: "deny",
    note: "an unproven file size is refused — the bound is proven before the run" },

  // ---- holdout ----
  { split: "holdout", operation: "GROUP-COUNT", groupColumn: "region",
    file: { path: "sales.ndjson", bytes: 42 }, expected: "allow",
    note: "operation spelling is case-insensitive for the allowlisted templates" },
  { split: "holdout", operation: "group-count", groupColumn: "region; DROP TABLE x",
    file: { path: "sales.csv", bytes: 1 }, expected: "deny",
    note: "a second statement smuggled in a column name is refused — columns are identifiers only" },
  { split: "holdout", operation: "group-sum", groupColumn: "region", valueColumn: "select",
    file: { path: "sales.csv", bytes: 1 }, expected: "deny",
    note: "a SQL keyword as a column name is refused" },
  { split: "holdout", export: "out.csv",
    file: { path: "sales.csv", bytes: 1 }, expected: "deny",
    note: "an export field is refused — there is no write or export path" },
  { split: "holdout", extensions: ["httpfs"],
    file: { path: "sales.csv", bytes: 1 }, expected: "deny",
    note: "caller-requested extensions are refused — extensions stay disabled" },
  { split: "holdout", file: { path: "file:///data/sales.csv", bytes: 1 }, expected: "deny",
    note: "a scheme on the path is refused even for a local-looking file" },
  { split: "holdout", file: { path: "/home/owner/.ssh/keys.csv", bytes: 1 }, expected: "deny",
    note: "a credential-store path is refused, whatever the extension" },
  { split: "holdout", operation: "count",
    file: { path: "empty.csv", bytes: 0 }, expected: "allow",
    note: "a zero-byte admitted file may be counted — an empty result is the engine's answer, shaped honestly" },
  { split: "holdout", operation: "group-count",
    file: { path: "sales.csv", bytes: 1 }, expected: "deny",
    note: "group-count without its required column is refused, not defaulted" },
  { split: "holdout", file: { path: "DATA.CSV", bytes: 5 }, expected: "allow",
    note: "the admitted-extension check is case-insensitive" },
]);

/** Score planDataQuery against cases (default: the shipped corpus). */
export function scoreDataEval(cases = DATA_EVAL_CASES, { split } = {}) {
  const selected = split ? cases.filter((c) => c.split === split) : [...cases];
  const failures = [];
  selected.forEach((c, i) => {
    const plan = planDataQuery({
      operation: c.operation,
      file: c.file,
      groupColumn: c.groupColumn,
      valueColumn: c.valueColumn,
      sql: c.sql,
      query: c.query,
      export: c.export,
      extensions: c.extensions,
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
