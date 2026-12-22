// RELIABLE-1: put everyday requests through the real local model and score
// where each one goes. Run a llama-server with the shipped GGUF, then:
//   ATHENA_EVERYDAY_OUT=/tmp/body.json cargo test --lib everyday_request -- --ignored
//   node scripts/everyday.mjs /tmp/body.json http://127.0.0.1:9911 out.jsonl [filter]
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { notOnGlobe } from "../ui/view-tool.mjs";
import { requests, routeOf } from "../tests/everyday/route.mjs";

const [bodyFile, server, out, filter = ""] = process.argv.slice(2);
const template = readFileSync(bodyFile, "utf8");
const VIEWS = { night_sky: "sky", solar_system: "solar", molecule: "molecule", graph: "graph", chess: "chess", music: "music", last_30_days: "pulse", real_place: "places", human_body: "body", living_water: "water", physics: "physics", in_your_room: "room" };

/** Where a tool call goes, in the words requests.txt uses. */
export function placeOf(call) {
  if (!call) return "chat";
  let args = {};
  try { args = JSON.parse(call.arguments); } catch { return "unreadable"; }
  if (call.name === "show_view") return VIEWS[args.view] ?? "unreadable";
  // The app sends a planet asked of the globe to the view that holds it.
  const elsewhere = call.name === "show_on_globe" && notOnGlobe(args.what ?? "");
  if (elsewhere) return VIEWS[elsewhere.view];
  return { show_on_globe: "world", get_weather: "now", web_fetch: "web", wikipedia: "wiki" }[call.name] ?? call.name;
}
async function ask(text) {
  const reply = await fetch(server + "/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json" },
    body: template.replace("@@ASK@@", JSON.stringify(text).slice(1, -1)) });
  if (!reply.ok) throw new Error(`${reply.status} ${await reply.text()}`);
  const { choices: [{ message, finish_reason }], timings } = await reply.json();
  const call = message.tool_calls?.[0]?.function;
  return { got: placeOf(call), call: call && `${call.name} ${call.arguments}`, text: message.content, finish: finish_reason, seconds: Math.round((timings.prompt_ms + timings.predicted_ms) / 1000) };
}

const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line).ask) : []);
const queue = requests.filter(item => !routeOf(item.ask) && !done.has(item.ask) && (!filter || new RegExp(filter).test(item.want.join("/"))));
console.log(`${requests.length} requests, ${queue.length} left for the model`);
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let item; (item = queue.shift());) {
    const result = await ask(item.ask), line = { ...item, ...result, ok: item.want.includes(result.got) };
    appendFileSync(out, JSON.stringify(line) + "\n");
  }
}));
