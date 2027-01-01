// RELIABLE-1: where the app itself sends a message, before any model.
// The order is read from sendMessage in ui/app.js, so it can't drift.
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../../ui/app.js", import.meta.url), "utf8");
const send = app.slice(app.indexOf("async function sendMessage("), app.indexOf("DIAGRAM-1", app.indexOf("async function sendMessage(")));
// Only the views are asked with the plain wording; the rest get the owner's own.
const plainly = new Set([...send.matchAll(/\bparse(\w+?)(?:Request|Command|Ask)\(asked/g)].map(hit => hit[1].toLowerCase()));
const order = [...new Set([...send.matchAll(/\b(parse[A-Z]\w+|homeRequest)\((?:content|said|asked)/g)].map(hit => hit[1].replace(/^home/, "parseHome"))), "parseDiagramRequest"];
const home = name => new RegExp(`import \\{[^}]*\\b${name}\\b[^}]*\\} from "(\\./[^"]+)"`).exec(app)?.[1] ?? (new RegExp(`\\b${name} = .*answers\\.here`).test(app) ? "./quick-answers.mjs" : undefined); // read after the home screen stands there
const parsers = await Promise.all(order.map(async name =>
  [name.replace(/^parse|Request$|Command$|Ask$/g, "").toLowerCase(), (await import(new URL("../../ui/" + home(name), import.meta.url)))[name]]));

const { availableTools } = await import("../../ui/tool-library.mjs"), screens = availableTools(true, "windows");
const { splitAsks } = await import("../../ui/two-asks.mjs");
const { asTyped } = await import("../../ui/typing.mjs");
const { whereTo } = await import("../../ui/where-to.mjs");
const { plainView } = await import("../../ui/everyday-asks.mjs");
/** The app's own route, such as "world" or "reminder", or null for the model. */
export function routeOf(said, now = new Date()) {
  const typed = asTyped(splitAsks(said, now)?.[0] ?? said), way = whereTo(typed), ask = way?.ask ?? typed;
  // Out of a page only when one is open, so here "close" goes on.
  if (["home", "explore"].includes(way?.do)) return way.do === "home" ? "app" : "explore";
  const plain = plainView(ask);
  for (const [name, parse] of parsers) {
    const hit = name === "screenname" ? parse(ask, screens) : name === "task" ? parse(ask, []) : name === "home" ? parse(ask, [], false) : ["reminder", "move", "calendar", "entry", "change", "memory", "quick"].includes(name) ? parse(ask, now) : ["job", "pc"].includes(name) ? parse(ask) : name === "meeting" ? parse(ask, { live: true }) : parse(plainly.has(name) ? plain : ask);
    // Last 30 days keeps its own requests, and "open the window" goes on to
    // the model when nothing on the PC has that name.
    if (hit && !(name === "job" && parsers.some(([other, pulse]) => other === "pulse" && pulse(ask))) && !(name === "pc" && hit.action === "open" && !hit.sure)) return ["entry", "change"].includes(name) ? "calendar" : name === "skytalk" ? "sky" : name === "recordertalk" ? "recorder" : name;
  }
  return null;
}
export const routes = parsers.map(([name]) => name);
export const requests = readFileSync(new URL("./requests.txt", import.meta.url), "utf8").split(/\r?\n/)
  .filter(line => line && !line.startsWith("#")).map(line => { const [want, ask] = line.split(" | "); return { want: want.split("/"), ask }; });
