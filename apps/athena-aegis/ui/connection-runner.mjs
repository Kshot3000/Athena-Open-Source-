/**
 * CONNECT-1: does a task with one connection, a step at a time.
 *
 * the model proposes one call -> connections.mjs settles whether it may
 * happen -> do it, or put a card in front of the owner. The prompt holds the
 * task and what this service answered, and nothing else about the owner.
 */
import { createTurns } from "./model-turn.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { unmatchedFigures } from "./jobs.mjs";
import { CONNECT_LIMITS, admitTools, callRows, connectionPrompt, mayAlways, onlyReads, parseCall, placesOf, printOf, replaces, ruleOf, secretIn, settleChoices, shortlist, unsaid } from "./connections.mjs";

const bag = text => new Set(String(text).toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);
/** Mostly the same words: a small model asks one thing in many ways. */
const alike = (a, b) => { const [x, y] = [bag(a), bag(b)], both = [...x].filter(word => y.has(word)).length; return both / Math.max(1, Math.min(x.size, y.size)) > .6; };
const STOPPED = Symbol("stopped");
const words = error => String(error?.message ?? error).replace(/^(?:Error: )+/, "");
const CLAIMS = /\b(?:added|booked|bought|cancell?ed|changed|closed|created|deleted|merged|moved|ordered|posted|published|removed|renamed|saved|scheduled|sent|shared|turned (?:on|off)|updated|uploaded|wrote)\b/i;
export const signInNeeded = error => /^SIGN_IN$/.test(words(error));

/**
 * @param host {ask, cancelAsk, idle, waiting, wait, room(), native(command,args), choices() -> object, keepChoices(object), changed(), needs(task), finished(task), today(), id()}
 */
export function createConnectionRunner(host) {
  let current = null, answerCard = null, connections = [];
  const tasks = [], open = new Map(), changed = () => host.changed();
  const live = task => { if (!["running", "asking"].includes(task.state)) throw STOPPED; };
  const turns = createTurns(host, { live, stopped: STOPPED, changed });
  const say = (task, line) => { task.log.push(line.slice(0, 400)); changed(); };
  const find = id => connections.find(each => each.id === id);

  async function refresh() { connections = (await host.native("list")).filter(each => typeof each?.id === "string" && typeof each.name === "string"); changed(); return connections; }
  /** Ask a connection what it can do. "Always" is dropped when that changed. */
  async function look(id) {
    const state = { state: "opening", tools: open.get(id)?.tools ?? [], problem: "" };
    open.set(id, state); changed();
    try {
      const tools = admitTools(await host.native("tools", { id })), all = host.choices(), { choice, changed: other } = settleChoices(all[id], printOf(tools));
      host.keepChoices({ ...all, [id]: choice });
      Object.assign(state, { state: "ready", tools, problem: "", notice: other ? "Its tools changed since you last used it, so she asks again where you had said always." : "" });
    } catch (error) { Object.assign(state, { state: signInNeeded(error) ? "sign-in" : "problem", problem: signInNeeded(error) ? "It wants you to sign in first." : words(error).slice(0, 500) }); }
    changed(); return state;
  }
  function choose(id, tool, rule) {
    const all = host.choices(), choice = all[id] ?? { print: printOf(open.get(id)?.tools ?? []), tools: {} }, tools = { ...choice.tools };
    if (rule) tools[tool] = rule; else delete tools[tool];
    host.keepChoices({ ...all, [id]: { ...choice, tools } }); changed();
  }
  async function card(task, content) {
    task.card = content; task.state = "asking"; changed(); host.needs(task);
    const answer = await new Promise(done => { answerCard = done; });
    answerCard = null; task.card = null;
    if (task.state === "asking") task.state = "running";
    live(task); changed();
    return answer;
  }

  async function work(task) {
    const connection = find(task.connection); if (!connection) throw new Error("That connection is gone.");
    say(task, `Opening ${connection.name}`);
    const state = await look(connection.id); live(task);
    if (state.state !== "ready") throw new Error(state.problem);
    const done = [], heard = [], used = [], asked = [], seen = new Set(), sent = new Set(), tried = new Map();
    let last = "", note = "", unclear = 0, idle = 0, nudged = false, resting = "";
    for (let count = 0; count < CONNECT_LIMITS.steps + 4; count++) {
      const choice = host.choices()[connection.id], tools = state.tools.filter(tool => ruleOf(tool, choice) !== "off");
      if (!tools.length) throw new Error(`Every tool of ${connection.name} is turned off.`);
      // A tool she is stuck on sits out one turn.
      const some = shortlist(tools.filter(tool => tools.length === 1 || tool.name !== resting), `${task.task} ${task.told.join(" ")}`, used);
      const over = task.calls >= CONNECT_LIMITS.steps;
      const reply = await turns.think(task, connectionPrompt({ name: connection.name, places: placesOf(connection), task: task.task, told: task.told, tools: some, done, last, today: host.today(),
        note: over ? "You have used all your steps. Reply with done and say what you found and what is missing." : note }), "off");
      const step = parseCall(reply, tools); note = resting = "";
      if (step.step === "unclear") { note = step.why; if (++unclear === 4) throw new Error("She could not work out the next step."); continue; }
      unclear = 0;
      if (step.step === "done" || over) {
        task.answer = (step.text ?? "").slice(0, 6000); if (!task.answer) throw new Error("She ran out of steps before it was finished.");
        task.unmatched = unmatchedFigures(task.answer, `${task.task} ${task.told.join(" ")} ${heard.join("\n")}`);
        if (CLAIMS.test(task.answer) && !task.changes.length) task.answer += `\n\nNote: she changed nothing in ${connection.name}.`;
        return;
      }
      if (step.step === "ask") {
        // Asked and answered, or put to the owner before a tool was tried.
        const again = asked.some(each => alike(each, step.text)); if (again || !task.calls && !asked.length && !nudged) { nudged = true; note = again ? "You already asked that. Use the answer, try another tool, or finish with done." : "Try a tool first. Ask only if no tool can tell you."; if (++idle === 4) throw new Error("She kept asking the same thing."); continue; }
        asked.push(step.text);
        const told = await card(task, { kind: "question", title: step.text.slice(0, 300), reason: `She needs this for ${connection.name}.` });
        if (told === "no") note = "The owner would rather not say. Go on without it, or finish."; else { task.told.push(`${step.text.slice(0, 160)} ${told}`); say(task, "Asked you, and you answered"); }
        continue;
      }
      // Writing over something she never looked at would lose what is in it.
      const short = Object.values(step.args).filter(value => typeof value === "string" && value.length < 300), blind = replaces(step.tool) && !short.some(value => seen.has(value));
      if (blind && tools.some(onlyReads) && !sent.has(short[0])) { sent.add(short[0]); note = `${step.tool.name} can replace what is there now. Read it first with another tool, then send everything that was there together with the change.`; continue; }
      const { tool, args } = step, key = `${tool.name} ${JSON.stringify(args)}`, times = (tried.get(key) ?? 0) + 1; tried.set(key, times);
      if (times > 1) { if (times === 4) throw new Error("She kept trying the same step."); resting = tool.name; note = `You already called ${tool.name} with exactly that. Use its result, or try another tool.`; continue; }
      if (secretIn(args)) { note = "That holds something shaped like a password or key. Leave it out."; continue; }
      const strange = unsaid(args, `${task.task} ${task.told.join(" ")} ${heard.join("\n")}`), rule = ruleOf(tool, choice);
      if (rule === "ask" || strange.length) {
        const answer = await card(task, { kind: "ask", title: `${tool.title}?`, tool: tool.name, connection: connection.name, about: tool.about.slice(0, 200), rows: callRows(args), always: !strange.length && mayAlways(tool),
          reason: strange.length ? `You did not mention ${strange.join(", ")}. Check it before it goes to ${connection.name}.` : onlyReads(tool) ? "You asked to be asked for this one." : blind ? "She has not read what is there now. This can replace it." : `This may change something in ${connection.name}.` });
        if (answer === "no") { note = `The owner said no to ${tool.name}. Do not try it again. Do something else or finish.`; say(task, `You said no to “${tool.title}”`); continue; }
        if (answer === "always") choose(connection.id, tool.name, "always");
      }
      if (onlyReads(tool)) for (const value of short) seen.add(value);
      task.calls++; if (!used.includes(tool.name)) used.push(tool.name);
      let result;
      try { result = await host.native("call", { id: connection.id, tool: tool.name, args }); live(task); }
      catch (error) { if (error === STOPPED) throw error; if (signInNeeded(error)) throw new Error(`${connection.name} wants you to sign in again.`); note = `${tool.name} did not work: ${words(error).slice(0, 300)}`; say(task, `“${tool.title}” did not work: ${words(error).slice(0, 200)}`); continue; }
      const text = String(result?.text ?? "").split("\n").filter(line => !screenInput(line).length).join("\n"), room = host.room();
      const kept = text.length > room ? `${text.slice(0, room)}\n[cut here: there is more]` : text;
      heard.push(text.slice(0, 40000)); last = `${tool.name}: ${kept || "(nothing)"}`;
      if (result?.failed) { note = `${tool.name} reported a problem. Read the result, then try other fields or another tool.`; say(task, `“${tool.title}” reported a problem`); }
      else { if (!onlyReads(tool)) task.changes.push(tool.title); say(task, tool.title + (rule === "ask" ? ", with your yes" : "")); }
      done.push(`${tool.name} ${JSON.stringify(args).slice(0, 200)}${result?.failed ? " (it reported a problem)" : ""}`);
    }
    throw new Error("She ran out of steps before it was finished.");
  }
  function begin(task) {
    current = task;
    void work(task).then(() => { task.state = "done"; }, error => { if (error !== STOPPED) Object.assign(task, { state: "stopped", reason: words(error).slice(0, 400) }); })
      .finally(() => { current = null; task.card = null; changed(); if (task.state === "done" || task.reason) host.finished(task); });
  }
  return Object.freeze({
    tasks, refresh, look, choose, find,
    get connections() { return connections; }, get current() { return current; }, get asking() { return turns.asking; },
    stateOf: id => open.get(id) ?? { state: "closed", tools: [], problem: "" },
    ruleOf: (id, tool) => ruleOf(tool, host.choices()[id]),
    async add(wanted) { const made = await host.native("add", { wanted }); await refresh(); return made; },
    async remove(id) { if (current?.connection === id) this.stop(); await host.native("remove", { id }); open.delete(id); const { [id]: _, ...rest } = host.choices(); host.keepChoices(rest); await refresh(); },
    async signIn(id) { open.set(id, { state: "signing-in", tools: [], problem: "" }); changed(); try { await host.native("sign_in", { id }); } catch (error) { open.set(id, { state: "sign-in", tools: [], problem: words(error) }); changed(); return; } await refresh(); await look(id); },
    async signOut(id) { await host.native("sign_out", { id }); open.delete(id); await refresh(); },
    /** @returns {string} why not, or "" once it has started. */
    start(id, task) {
      if (current) return "She is still working on the last one.";
      if (!find(id)) return "That connection is gone.";
      const refused = screenInput(task)[0]; if (refused) return `Aegis stopped this request: ${refused}.`;
      const made = { id: host.id(), connection: id, task: String(task).trim().slice(0, CONNECT_LIMITS.task), told: [], state: "running", reason: "", card: null, answer: "", unmatched: [], changes: [], calls: 0, log: [] };
      tasks.unshift(made); tasks.length = Math.min(tasks.length, CONNECT_LIMITS.tasks); begin(made); return "";
    },
    answer(what) { answerCard?.(what); },
    stop() { if (!current) return; current.state = "stopped"; if (turns.asking) host.cancelAsk(); answerCard?.("no"); changed(); },
  });
}
/** What she says in the chat when it is over. */
export function connectionReply(task, name) {
  if (task.state !== "done") return `I did not finish that in ${name}. ${task.reason}${task.changes.length ? ` Before that I did: ${task.changes.join(", ")}.` : ""}`;
  return [task.answer, task.changes.length ? `Changed in ${name}: ${task.changes.join(", ")}.` : "", task.unmatched.length ? `Not in what ${name} answered: ${task.unmatched.join(", ")}. Check ${task.unmatched.length === 1 ? "this figure" : "these figures"}.` : ""].filter(Boolean).join("\n\n");
}
