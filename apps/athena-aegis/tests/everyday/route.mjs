// RELIABLE-1: where the app itself sends a message, before any model.
// The order is read from sendMessage in ui/app.js, so it can't drift.
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../../ui/app.js", import.meta.url), "utf8");
const send = app.slice(app.indexOf("async function sendMessage("), app.indexOf("DIAGRAM-1", app.indexOf("async function sendMessage(")));
const order = [...new Set([...send.matchAll(/\b(parse[A-Z]\w+)\((?:content|asked)/g)].map(hit => hit[1])), "parseDiagramRequest"];
const home = name => new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from "(\\./[^"]+)"`).exec(app)?.[1];
const parsers = await Promise.all(order.map(async name =>
  [name.replace(/^parse|Request$|Command$/g, "").toLowerCase(), (await import(new URL("../../ui/" + home(name), import.meta.url)))[name]]));

const { availableTools } = await import("../../ui/tool-library.mjs"), screens = availableTools(true, "windows");
const { plainView } = await import("../../ui/everyday-asks.mjs");
/** The app's own route, such as "world" or "reminder", or null for the model. */
export function routeOf(ask, now = new Date()) {
  const plain = plainView(ask);
  for (const [name, parse] of parsers) {
    const hit = name === "screenname" ? parse(ask, screens) : name === "task" ? parse(ask, []) : ["reminder", "calendar", "memory", "quick"].includes(name) ? parse(ask, now) : ["job", "pc"].includes(name) ? parse(ask) : parse(plain);
    // Last 30 days keeps its own requests, and "open the window" goes on to
    // the model when nothing on the PC has that name.
    if (hit && !(name === "job" && parsers.some(([other, pulse]) => other === "pulse" && pulse(ask))) && !(name === "pc" && hit.action === "open" && !hit.sure)) return name;
  }
  return null;
}
export const routes = parsers.map(([name]) => name);
export const requests = readFileSync(new URL("./requests.txt", import.meta.url), "utf8").split("\n")
  .filter(line => line && !line.startsWith("#")).map(line => { const [want, ask] = line.split(" | "); return { want: want.split("/"), ask }; });
