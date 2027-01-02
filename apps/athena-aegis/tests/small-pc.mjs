// A small PC for the proofs: files with dates, and the native commands over them.
const D = (y, m, d) => new Date(y, m - 1, d, 12).getTime(), KB = 1024, MB = KB * 1024;
export function smallPc(now = new Date(), { apps = ["Calculator", "Word", "Excel", "Google Chrome", "Spotify"], allowed = false } = {}) {
  const Y = now.getFullYear(), mar = now.getMonth() > 2 ? Y : Y - 1, xmas = now >= new Date(Y, 11, 25) ? Y : Y - 1;
  const day = back => now.getTime() - back * 864e5;
  const files = [
    ["Documents/Home/Lease agreement.pdf", D(mar, 3, 12), 240 * KB], ["Documents/Home/Lease agreement 2022.docx", D(2022, 3, 4), 60 * KB], ["Documents/Home/Boiler letter.txt", day(20), 2 * KB, "dear landlord the boiler is cold again"],
    ["Documents/Taxes/Tax return 2024.pdf", D(2025, 4, 2), 900 * KB], ["Documents/Taxes/Tax return 2025.pdf", D(2026, 4, 9), 1.1 * MB], ["Documents/Taxes/Budget.xlsx", day(6), 30 * KB],
    ["Pictures/IMG_2041.jpg", D(xmas, 12, 25), 4 * MB], ["Pictures/IMG_2042.jpg", D(xmas, 12, 25), 5 * MB], ["Pictures/Beach.jpg", D(Y - 1, 7, 9), 3 * MB],
    ["Downloads/setup.exe", day(500), 150 * MB], ["Downloads/Holiday clip.mp4", day(4), 900 * MB], ["Downloads/Boarding pass.pdf", day(1), 80 * KB], ["Downloads/Invoice 311.pdf", day(40), 70 * KB], ["Downloads/song.mp3", day(600), 6 * MB],
  ].map(([path, modified, size, text = ""]) => ({ path, name: path.split("/").at(-1), folder: path.split("/").slice(0, -1).join("/"), modified, created: modified, size: Math.round(size), inside: false, text }));
  const GB = 1024 ** 3; let sound = { percent: 40, muted: false };
  let folders = allowed ? ["Desktop", "Documents", "Downloads", "Pictures"] : [], ticket = null;
  const list = () => folders.map(name => ({ name, path: name })), words = text => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const has = (text, set) => set.some(w => words(text).some(t => t.startsWith(w)));
  function find(ask) {
    let hits = files.filter(f => (!ask.place || !folders.includes(ask.place) || f.path.startsWith(ask.place + "/")) && (!ask.types?.length || ask.types.includes(f.name.split(".").at(-1).toLowerCase()))
      && (!ask.after && !ask.before || (!ask.after || f.modified >= ask.after) && (!ask.before || f.modified < ask.before) || ask.year && f.name.includes(ask.year)))
      .map(f => { const inName = (ask.words ?? []).map(set => has(f.path, set)), all = (ask.words ?? []).map((set, i) => inName[i] || has(f.text, set)); return { f: { ...f, inside: all.some((hit, i) => hit && !inName[i]) }, n: all.filter(Boolean).length }; });
    const want = ask.words?.length ?? 0; hits = hits.filter(h => !want || h.n * 2 >= want && h.n); const best = Math.max(0, ...hits.map(h => h.n)); if (best === want) hits = hits.filter(h => h.n === best);
    hits.sort((a, b) => b.n - a.n || (ask.order === "largest" ? b.f.size - a.f.size : b.f.modified - a.f.modified));
    return { files: hits.map(({ f: { text, ...f } }) => f).slice(0, 40), total: hits.length, complete: true, exact: hits.length > 0 && best === want, looked: ask.place && folders.includes(ask.place) ? [ask.place] : folders };
  }
  return { files, allow: () => { folders = ["Desktop", "Documents", "Downloads", "Pictures"]; }, native(command, args) {
    switch (command) {
      case "shared_folders": case "pc_folders": return list();
      case "writable_folders": return [];
      case "pc_allow": folders = ["Desktop", "Documents", "Downloads", "Pictures"]; return list();
      case "tool_find_files": if (!folders.length) throw new Error("Athena may not look through any folder yet."); return find(args.request);
      case "pc_plan_open": {
        const { what, search } = args, put = (kind, name, place = "") => { ticket = { name }; return { ticket: "t", kind, name, place, choices: [] }; };
        const root = folders.find(f => f.toLowerCase() === what.toLowerCase()); if (root) return put("folder", root);
        const file = folders.length && files.find(f => f.path === what); if (file) return put("file", file.name, file.folder);
        if (folders.length && files.some(f => f.folder === what)) return put("folder", what.split("/").at(-1), what.split("/").slice(0, -1).join("/"));
        const app = apps.find(a => words(what.replace(/^(?:the|my) /i, "")).every(w => words(a).includes(w))); if (app) return put("app", app);
        if (folders.length && (search.words.length || search.order || search.after || search.before)) { const out = find(search); if (out.exact) { if (search.order) out.files.length = 1; return out.files.length === 1 ? put("file", out.files[0].name, out.files[0].folder) : { ticket: "", kind: "choose", name: "", place: "", choices: out.files }; } }
        throw new Error(`I could not find an app${folders.length ? " or a file" : ""} called “${what}”.`);
      }
      case "pc_plan_tidy": {
        const sorts = { pdf: "Documents", docx: "Documents", txt: "Documents", exe: "Installers", mp4: "Videos", mp3: "Music", jpg: "Pictures", xlsx: "Spreadsheets" }, folder = args.request.folder, groups = {};
        for (const f of files.filter(f => f.folder === folder)) (groups[args.request.into ?? sorts[f.name.split(".").at(-1)]] ??= []).push(f.name);
        ticket = { folder, groups }; const rows = Object.entries(groups).map(([folder, files]) => ({ folder, files }));
        return { ticket: "t", folder, count: rows.reduce((n, g) => n + g.files.length, 0), left: 0, more: 0, groups: rows };
      }
      case "pc_move": return { report: { folder: ticket.folder, moved: Object.values(ticket.groups).flat().length, groups: Object.entries(ticket.groups).map(([name, list]) => [name, list.length]), skipped: [] } };
      case "pc_open": return { opened: ticket.name };
      case "pc_settings": return null;
      case "pc_state": return { memory_bytes: 8 * GB, memory_free_bytes: 1.2 * GB, disk_bytes: 476 * GB, disk_free_bytes: 11 * GB, up_seconds: 86400 * 12, battery_percent: null, plugged_in: null, address: "192.168.1.20" };
      case "pc_volume": sound = { percent: Math.max(0, Math.min(100, args.to ?? sound.percent + (args.by ?? 0))), muted: args.mute ?? false }; return sound;
      case "tool_read_file": { const f = files.find(f => f.path === args.path); return { text: f.text || "empty", summary: "Read", target: f.name }; }
      default: throw new Error(`Not in this stand-in: ${command}`);
    }
  } };
}
