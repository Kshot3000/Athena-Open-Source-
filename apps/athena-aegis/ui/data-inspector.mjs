import { fileBudget } from "./document-source.mjs";

const integer = new Intl.NumberFormat();
const bytes = new TextEncoder();

function inspectJson(source) {
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("Invalid JSON. Check for trailing commas, unquoted keys or an incomplete value.");
  }
  const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
  const report = ["JSON is valid.", "Top-level type: " + type + "."];
  if (type === "array") report.push("Items: " + integer.format(value.length) + ".");
  if (type === "object") report.push("Keys: " + integer.format(Object.keys(value).length) + ".");
  if (type === "string") report.push("Characters: " + integer.format(Array.from(value).length) + ".");
  return report;
}

function inspectCsv(source) {
  let field = "";
  let row = [];
  let quoted = false;
  let closed = false;
  let header = null;
  let records = 0;
  let uneven = 0;
  let empty = 0;

  function commitField() {
    row.push(field);
    field = "";
    closed = false;
  }
  function commitRow() {
    // Empty lines between records are ignored. Quoted empty fields count.
    if (!row.length && !field && !closed) return;
    commitField();
    if (header === null) {
      header = row.map(name => name.trim());
    } else {
      records++;
      if (row.length !== header.length) uneven++;
      empty += row.filter(cell => !cell.trim()).length;
    }
    row = [];
  }
  function invalid() {
    return new Error("CSV has invalid quoting near record " + (header === null ? 1 : records + 2) + ".");
  }
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
        closed = true;
      } else {
        field += ch;
      }
    } else if (ch === ",") {
      commitField();
    } else if (ch === "\r" || ch === "\n") {
      commitRow();
      if (ch === "\r" && source[i + 1] === "\n") i++;
    } else if (closed) {
      throw invalid();
    } else if (ch === '"') {
      if (field) throw invalid();
      quoted = true;
    } else {
      field += ch;
    }
  }
  if (quoted) throw invalid();
  commitRow();
  if (!header) throw new Error("Add a CSV header row.");
  const blankHeaders = header.filter(name => !name).length;
  const filledHeaders = header.filter(Boolean);
  const duplicates = filledHeaders.length - new Set(filledHeaders).size;
  return [
    "CSV inspection",
    "Columns in header: " + integer.format(header.length) + ".",
    "Data rows: " + integer.format(records) + ".",
    "Rows with a different column count: " + integer.format(uneven) + ".",
    "Empty cells: " + integer.format(empty) + ".",
    "Blank column names: " + integer.format(blankHeaders) + ".",
    "Repeated column names: " + integer.format(duplicates) + ".",
  ];
}

function inspectLog(source) {
  const lines = source.split(/\r\n|\r|\n/).filter(line => line.trim().length);
  const counts = { error: 0, warning: 0, info: 0 };
  for (const line of lines) {
    const marker = line.match(/(?:^|[\s\[])(?:level=)?(fatal|critical|error|warning|warn|info)(?=$|[\s:\]])/i);
    const level = marker?.[1].toLowerCase();
    if (level === "fatal" || level === "critical" || level === "error") counts.error++;
    if (level === "warn" || level === "warning") counts.warning++;
    if (level === "info") counts.info++;
  }
  return [
    "Log inspection",
    "Nonblank lines: " + integer.format(lines.length) + ".",
    "Lines with error, fatal or critical markers: " + integer.format(counts.error) + ".",
    "Lines with warning markers: " + integer.format(counts.warning) + ".",
    "Lines with info markers: " + integer.format(counts.info) + ".",
  ];
}

export function dataFormatForName(name) {
  const match = /\.([a-z0-9]+)$/i.exec(String(name || "").trim());
  if (!match) return null;
  const extension = match[1].toLowerCase();
  return extension === "json" || extension === "csv" || extension === "log" ? extension : null;
}

export function inspectLocalData(format, text) {
  const input = text.replace(/^\uFEFF/, "");
  if (!input.trim()) throw new Error("Choose a file or paste text to inspect.");
  if (bytes.encode(input).length > fileBudget) throw new Error("Use UTF-8 text up to 512 KiB.");
  switch (format) {
    case "json": return inspectJson(input).join("\n");
    case "csv": return inspectCsv(input).join("\n");
    case "log": return inspectLog(input).join("\n");
    default: throw new Error("Choose JSON, CSV or logs.");
  }
}
