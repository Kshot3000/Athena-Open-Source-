import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { capBytes, MAX_TOOL_RESULT_BYTES, parseToolCall, planAgentToolCall } from "./agent-tools.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { deviceStorage } from "./device-storage.mjs";

// TEACH-ONCE-APP-1: show Athena a task once, then she does it (pure logic, no DOM).
//
// The owner asks for something, she does it with her tools, and the owner says
// "learn that as morning check". The rules (docs/ATHENA_JARVIS_MODE.md):
//
// - Only the owner's explicit words teach a task. She keeps the exact calls
//   that finished, not a description of them, so a run cannot drift.
// - A run starts with one card that shows every step in full. Nothing runs
//   before the owner allows it.
// - Every step is planned and gated again on every run, with the permissions
//   as they are then. A step that is refused, fails or is withheld ends the
//   run there, and she says which steps did not run.
// - She only learns tasks that look things up. Creating a file is refused:
//   the file would already be there the second time.
// - The store is a versioned envelope on this device, checked again on load.

export const TASK_LIMITS = Object.freeze({ maxTasks: 12, maxSteps: 4, maxNameChars: 40, maxAskChars: 600 });
export const TASK_STORAGE_KEY = "athena.tasks.v1";
export const TASK_STORE_VERSION = 1;

const TEACHABLE = new Set(["list_folder", "read_file", "search_files", "watch_recording", "find_files", "web_fetch", "get_weather"]);
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} '’-]*$/u;
const flatten = text => String(text ?? "").replace(/\s+/g, " ").trim();
const cleanName = raw => flatten(raw).replace(/^["“'‘]+|["”'’.!?,]+$/g, "").replace(/^(?:my|the)\s+/i, "").trim();
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const find = (tasks, name) => tasks.find(task => same(task.name, name));
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const LEAD = String.raw`^(?:athena[,:]?\s+)?(?:please\s+)?`;
// "Save this as notes.txt" asks for a file and "remember that as a child..." is
// a note, so neither of those teaches a task.
const TEACH = new RegExp(LEAD + String.raw`(?:learn\s+(?:that|this|it|how\s+(?:you\s+did|to\s+do)\s+(?:that|this|it))|remember\s+how\s+(?:you\s+did|to\s+do)\s+(?:that|this|it)|save\s+(?:that|this)\s+task)\s+as\s+(.+)$`, "i");
const LIST = new RegExp(LEAD + String.raw`(?:what\s+(?:tasks\s+)?have\s+i\s+taught\s+you|what\s+tasks\s+do\s+you\s+know|(?:show|list)\s+(?:me\s+)?(?:my|your|the)\s+(?:taught\s+)?tasks)\s*[?.]?$`, "i");
const SHOW = new RegExp(LEAD + String.raw`(?:show\s+(?:me\s+)?(?:the\s+)?(?:steps\s+(?:of|in|for)|task)|what\s+are\s+the\s+steps\s+(?:of|in|for)|how\s+do\s+you\s+do)\s+(.+)$`, "i");
const FORGET = new RegExp(LEAD + String.raw`(?:forget\s+(?:the\s+|my\s+)?task|forget\s+how\s+to\s+do|unlearn)\s+(.+)$`, "i");
const RUN_TASK = new RegExp(LEAD + String.raw`(?:run|do|start)\s+(?:the\s+|my\s+)?task\s+(.+)$`, "i");
const RUN = new RegExp(LEAD + String.raw`(?:run|do|start|repeat)[,]?\s+(.+?)(?:\s+(?:again|now|please|task))*[.!]*$`, "i");

/**
 * Parse an owner command against the tasks she knows. Returns null for
 * ordinary chat; run, show and forget count only when they name a task.
 */
export function parseTaskCommand(text, tasks) {
  const flat = flatten(text);
  if (!flat || flat.length > 200) return null;
  if (LIST.test(flat)) return { action: "list" };
  let m = flat.match(TEACH);
  if (m) return { action: "teach", name: cleanName(m[1]) };
  for (const [action, pattern] of [["show", SHOW], ["forget", FORGET], ["run", RUN_TASK], ["run", RUN]]) {
    m = flat.match(pattern);
    const task = m && find(tasks, cleanName(m[1]));
    if (task) return { action, task };
  }
  m = flat.match(RUN_TASK);
  if (m) return { action: "unknown", name: cleanName(m[1]) };
  // The name alone runs it, unless it is a single everyday word.
  const bare = find(tasks, cleanName(flat.replace(keptForm(LEAD, "i"), "")));
  return bare && /[\s-]/.test(bare.name) ? { action: "run", task: bare } : null;
}

const code = text => text.includes("`") ? text : "`" + text + "`";
/** One step in words, with everything it would send or open. */
export function describeTaskStep({ name, args }) {
  if (name === "web_fetch") return `Open ${code(args.url)}`;
  if (name === "get_weather") return `Weather for ${args.place} (${args.latitude}, ${args.longitude})`;
  if (name === "find_files") return `Find “${args.description}”`;
  const where = args.path === "." ? "the shared folder" : code(args.path);
  if (name === "search_files") return `Search ${where} for “${args.query}”`;
  if (name === "watch_recording") return `Go through ${args.path === "." ? "the recording" : where}${args.question?.trim() ? ` for “${args.question.trim()}”` : ""}`;
  return `${name === "list_folder" ? "Look in" : "Read"} ${where}`;
}
const stepLines = steps => steps.map((step, index) => `${index + 1}. ${describeTaskStep(step)}`).join("\n");

const refuse = (tasks, reason, reply) => ({ ok: false, tasks, reason, reply });

/**
 * Learn a task from the answer just given.
 * @param {object} [did]  { ask, calls: [{name, args, state}] } of that answer
 */
export function planTeach(tasks, name, did, now = new Date()) {
  const no = (reason, reply) => refuse(tasks, reason, reply);
  if (!name || name.length > TASK_LIMITS.maxNameChars || !NAME.test(name))
    return no("name", `Give the task a short name in plain words, up to ${TASK_LIMITS.maxNameChars} characters. For example, “learn that as morning check”.`);
  if (screenInput(name).length) return no("aegis", "Aegis refused that name. It reads as an instruction to me.");
  if (!did?.calls?.length)
    return no("nothing", "I have no steps to learn from. Ask me to do it with my tools first, then say “learn that as” and a name.");
  if (did.calls.some(call => call.name === "write_file"))
    return no("writes", "I can only learn tasks that look things up. That one created a file, and the file would already be there next time.");
  if (did.calls.some(call => call.name === "tidy_folder" || call.name === "open_on_pc"))
    return no("changes", "I can only learn tasks that look things up. Moving files and opening apps need your yes each time, so ask me for those directly.");
  if (did.calls.some(call => call.name === "show_view"))
    return no("views", "I can only learn tasks that look things up, and that one opened a view. Ask me for the look-ups on their own, then teach me that.");
  const steps = [], seen = new Set();
  for (const { name: tool, args, state } of did.calls) {
    const key = JSON.stringify([tool, args]);
    if (state !== "done" || !TEACHABLE.has(tool) || seen.has(key)) continue;
    seen.add(key);
    steps.push(Object.freeze({ name: tool, args: Object.freeze({ ...args }) }));
  }
  const missed = did.calls.filter(call => call.state !== "done").length;
  if (!steps.length) return no("nothing", "None of those steps finished, so there is nothing for me to learn yet.");
  if (steps.length > TASK_LIMITS.maxSteps)
    return no("too_long", `That took ${steps.length} steps. I can learn a task of up to ${TASK_LIMITS.maxSteps}.`);
  const ask = flatten(did.ask);
  if (!ask || ask.length > TASK_LIMITS.maxAskChars)
    return no("ask", `Your question was too long for me to keep. Ask it again in under ${TASK_LIMITS.maxAskChars} characters, then teach me.`);
  if (screenInput(ask).length) return no("aegis", "Aegis refused that task. The question in it reads as an attack.");
  if (looksSecret(ask) || steps.some(step => looksSecret(Object.values(step.args).join(" "))))
    return no("secret", "I will not keep that. One of the steps looks like it holds a password or key.");
  const old = find(tasks, name);
  if (!old && tasks.length >= TASK_LIMITS.maxTasks)
    return no("full", `I hold ${TASK_LIMITS.maxTasks} tasks and that is the limit. Say “forget the task” and a name first.`);
  const task = Object.freeze({ name: old?.name ?? name, version: (old?.version ?? 0) + 1, taught: now.toISOString(),
    ask, steps: Object.freeze(steps) });
  return { ok: true, reason: "taught", task, tasks: old ? tasks.map(item => item === old ? task : item) : [...tasks, task],
    reply: [`Learned “${task.name}”, version ${task.version}.${old ? ` It replaces version ${old.version}.` : ""} Say “run ${task.name}” and I will show you these steps, wait for your yes, then do exactly this:`,
      stepLines(steps),
      `Then I answer what you asked: “${ask}”`,
      ...(missed ? [`I left out ${plural(missed, "step")} that did not finish.`] : [])].join("\n\n") };
}

export function planForgetTask(tasks, task) {
  return { ok: true, tasks: tasks.filter(item => item !== task), reply: `Forgotten. I no longer know how to do “${task.name}”.` };
}
export function taskListReply(tasks) {
  if (!tasks.length) return "You have not taught me a task yet. Ask me to do something with my tools, then say “learn that as” and a name.";
  return [`You have taught me ${plural(tasks.length, "task")}, kept on this device:`,
    ...tasks.map(task => `- **${task.name}**: ${plural(task.steps.length, "step")}, version ${task.version}`)].join("\n");
}
export function taskReply(task) {
  return `“${task.name}”, version ${task.version}, does this:\n\n${stepLines(task.steps)}\n\nThen I answer: “${task.ask}”`;
}
export function unknownTaskReply(tasks, name) {
  return `I do not know a task called “${name.slice(0, TASK_LIMITS.maxNameChars)}”. ${taskListReply(tasks)}`;
}

/**
 * Plan a run: every step parsed and gated afresh, plus the one card that
 * covers them. A step the gate refuses means no card and nothing runs.
 */
export function planTaskRun(task, permissions) {
  const plans = [];
  for (const [index, step] of task.steps.entries()) {
    const call = Object.freeze({ id: `task-${index + 1}`, name: step.name, arguments: JSON.stringify(step.args) });
    const plan = planAgentToolCall(call, permissions);
    if (!plan.ok) return Object.freeze({ ok: false, index, reason: plan.reason, denied: Boolean(plan.denied) });
    plans.push(Object.freeze({ call, plan }));
  }
  return Object.freeze({ ok: true, plans: Object.freeze(plans), preview: Object.freeze({
    title: `Run “${task.name}”, version ${task.version}? One approval covers these ${plural(plans.length, "step")} and nothing else:`,
    body: stepLines(task.steps).replaceAll("`", ""),
  }) });
}

/** A step that did not give what it was taught to give ends the run. */
export const stepStopped = outcome => !outcome.ok || /^Aegis withheld this content/.test(outcome.text);

/** What she says when a run ends early. The model writes none of this. */
export function stoppedReply(task, index, reason) {
  const rest = task.steps.length - index - 1;
  let why = flatten(reason).replace(/^native runner \w+ failed: /, "").slice(0, 240);
  if (!why || screenInput(why).length || looksSecret(why)) why = "The step did not finish.";
  if (!/[.!?…]$/.test(why)) why += ".";
  return [`I stopped “${task.name}” at step ${index + 1} of ${task.steps.length}: ${describeTaskStep(task.steps[index])}.`, why,
    `${rest ? `The ${plural(rest, "step")} after it did not run. ` : ""}This is not what you showed me, so I am not guessing. Fix it and say “run ${task.name}”, or show me a new way and teach me again.`].join("\n\n");
}
export const declinedReply = task => `I left “${task.name}” alone. Nothing ran.`;

/**
 * The run as the local model reads it. The results share one budget evenly:
 * in a task each step matters as much as the last.
 */
export function taskWindow(history, exchanges) {
  const share = Math.floor(MAX_TOOL_RESULT_BYTES / exchanges.length);
  return [...history, ...exchanges.flatMap(({ call, text }) => [
    { role: "assistant", content: "", tool_call: call },
    { role: "tool", tool_call_id: call.id, content: capBytes(text, share) },
  ])];
}

// ---- persistence (versioned envelope) ----
function readTask(raw) {
  if (!raw || typeof raw.name !== "string" || raw.name.length > TASK_LIMITS.maxNameChars || !NAME.test(raw.name) ||
      !Number.isInteger(raw.version) || raw.version < 1 || typeof raw.taught !== "string" || Number.isNaN(Date.parse(raw.taught)) ||
      typeof raw.ask !== "string" || !raw.ask.trim() || raw.ask.length > TASK_LIMITS.maxAskChars ||
      !Array.isArray(raw.steps) || !raw.steps.length || raw.steps.length > TASK_LIMITS.maxSteps ||
      screenInput(raw.name).length || screenInput(raw.ask).length || looksSecret(raw.ask)) return null;
  const steps = [];
  for (const step of raw.steps) {
    if (!TEACHABLE.has(step?.name)) return null;
    const parsed = parseToolCall({ id: "stored", name: step.name, arguments: JSON.stringify(step.args) });
    if (!parsed.ok || looksSecret(Object.values(parsed.args).join(" "))) return null;
    steps.push(Object.freeze({ name: parsed.name, args: parsed.args }));
  }
  return Object.freeze({ name: raw.name, version: raw.version, taught: raw.taught, ask: raw.ask, steps: Object.freeze(steps) });
}

export function decodeTasks(raw) {
  if (raw == null) return { tasks: [], problem: null };
  try {
    const data = JSON.parse(raw);
    if (data?.v !== TASK_STORE_VERSION || !Array.isArray(data.tasks)) return { tasks: [], problem: "unreadable" };
    const tasks = [];
    for (const item of data.tasks) {
      const task = readTask(item);
      if (task && !find(tasks, task.name) && tasks.length < TASK_LIMITS.maxTasks) tasks.push(task);
    }
    return { tasks, problem: tasks.length === data.tasks.length ? null : "partly_unreadable" };
  } catch { return { tasks: [], problem: "unreadable" }; }
}
export const encodeTasks = tasks => JSON.stringify({ v: TASK_STORE_VERSION, tasks });
export function loadTasks(storage = deviceStorage()) {
  try { return decodeTasks(storage?.getItem(TASK_STORAGE_KEY) ?? null); }
  catch { return { tasks: [], problem: "unavailable" }; }
}
export function saveTasks(tasks, storage = deviceStorage()) {
  try { storage.setItem(TASK_STORAGE_KEY, encodeTasks(tasks)); return true; } catch { return false; }
}
