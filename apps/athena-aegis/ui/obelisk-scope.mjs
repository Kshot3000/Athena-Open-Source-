import { admittedOrbItems, normalizeOrbPath, orbPathId } from "./orb-results.mjs";
import { gateToolCall } from "./tool-layer.mjs";

export function pickedFilePath(file) {
  const path = file.webkitRelativePath || file.name;
  if (typeof path !== "string" || !path || path.trim() !== path ||
      /[\\:\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(path) ||
      path.split("/").some(part => !part || part === "." || part === "..")) return null;
  return normalizeOrbPath(path);
}

// The app owns only handles explicitly returned by the system picker.
export function admittedPickedFiles(picked, permissions) {
  const entries = new Map();
  const files = new Map();
  function add(path, kind) {
    if (!entries.has(path)) entries.set(path, { path, kind, decision: gateToolCall("file-read", { path }, permissions).decision });
  }
  for (const file of picked) {
    const path = pickedFilePath(file);
    if (!path) continue;
    const parts = path.split("/");
    for (let depth = 1; depth < parts.length; depth++) add(parts.slice(0, depth).join("/"), "folder");
    add(path, "file");
    if (!files.has(orbPathId("file", path))) files.set(orbPathId("file", path), file);
  }
  const { items } = admittedOrbItems([...entries.values()]);
  // Keep only folders that lead to at least one admitted file.
  const byId = new Map(items.map(item => [item.id, item]));
  const visible = new Set();
  for (const item of items) {
    if (item.kind !== "file") continue;
    for (let entry = item; entry && !visible.has(entry.id); entry = byId.get(entry.parentId)) visible.add(entry.id);
  }
  return {
    items: items.filter(item => visible.has(item.id)),
    files: new Map([...files].filter(([id]) => visible.has(id))),
  };
}
