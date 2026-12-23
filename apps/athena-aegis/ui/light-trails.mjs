// ATHENA-LIGHT-1: which orbs, tabs and links light up is decided by the tool
// call she is really making, and by nothing else.

/**
 * The orbs one real tool call touches: the tool itself, the shared folder it
 * reads, the screen it opens and the taught task it belongs to. Orbs that are
 * not there are left out by the view.
 */
export function orbsOf(call, { folders = [], apps = [], views = {}, task = null } = {}) {
  if (!call?.name) return [];
  const ids = [`tool:${call.name}`], args = call.args ?? {};
  if (task) ids.push(`tool:task:${task}`);
  if (/^(?:list_folder|read_file|search_files)$/.test(call.name)) {
    const first = String(args.path ?? "").split(/[\\/]/)[0];
    const folder = folders.length === 1 ? folders[0] : folders.find(item => item.name === first);
    if (folder) ids.push(`file:shared/${folder.path}`);
  }
  const screen = call.name === "show_on_globe" ? "World" : call.name === "show_view" ? views[args.view] : null;
  const app = screen && apps.find(item => item.name === screen);
  if (app) ids.push(`app:${app.target}`);
  return ids;
}
