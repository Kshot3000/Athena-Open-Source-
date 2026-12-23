/**
 * WORKSHOP-1: write it, run it in the sandbox, read what went wrong, fix it.
 * One piece of work at a time; the model always yields to the owner.
 */
import { createTurns } from "./model-turn.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { KINDS, WORKSHOP_LIMITS, appProblems, applyChanges, changePrompt, continuePrompt, fileNameOf, fixPrompt, joinCut, liveCode, makePrompt, nameOf, partsOf, readCode, scriptProblems } from "./workshop.mjs";

const STOPPED = Symbol("stopped");
const BUSY = ["queued", "writing", "testing", "fixing"];
const words = error => String(error?.message ?? error).replace(/^(?:Error: )+/, "");
/** Changes to a long program come as pieces; a short one is written again. */
const PIECES_FROM = 1500;

/**
 * @param host {ask(prompt,{onText}), cancelAsk(), idle(), waiting(), wait(ms), room(), tester, save(projects), changed(), typed(project), finished(project), now(), id()}
 */
export function createWorkshop(host, projects = []) {
  let current = null, active = null;
  const queue = [], busy = project => BUSY.includes(project.state);
  const live = project => { if (!busy(project)) throw STOPPED; };
  const changed = () => host.changed();
  const turns = createTurns({ ...host, ask: prompt => host.ask(prompt, { onText: text => { if (active) { active.live = active.before + liveCode(text); host.typed(active); } } }) }, { live, stopped: STOPPED, changed });
  const say = (project, line) => { project.log.push(line.slice(0, 600)); project.log.splice(0, project.log.length - 30); changed(); };
  const move = (project, state, reason = "") => { project.state = state; project.reason = reason; changed(); };
  const save = () => host.save(projects);
  const heads = project => project.files.map(({ name, bytes }) => ({ name, head: new TextDecoder().decode(bytes.subarray(0, 1200)).split("\n").slice(0, 6).join("\n") }));
  async function think(project, prompt, before = "") {
    project.live = project.before = before; active = project;
    try { return await turns.think(project, prompt, "off"); } finally { active = null; }
  }

  /** A whole program from the model, however many turns it takes. */
  async function whole(project, prompt) {
    let { code, cut } = readCode(await think(project, prompt), project.kind);
    if (!code) ({ code, cut } = readCode(await think(project, prompt), project.kind));
    for (let more = 0; cut && code && more < 3 && code.length < host.room(); more++) {
      say(project, "It is a long one. Writing the rest.");
      const rest = readCode(await think(project, continuePrompt({ kind: project.kind, ask: project.ask, code }), `${code}\n`), project.kind);
      // The rest of a page has no opening of its own to look for.
      if (!rest.code) break;
      code = joinCut(code, rest.code); cut = rest.cut;
    }
    if (!code) throw new Error("No program came back. Try asking in other words.");
    if (cut) throw new Error("It grew too long to finish on this device. Ask for something smaller.");
    if (code.length > WORKSHOP_LIMITS.code) throw new Error("It is too long to keep. Ask for something smaller.");
    return code;
  }
  /** Ask for pieces when the program is long, for all of it when they do not fit. */
  async function edited(project, code, prompt) {
    if (code.length >= PIECES_FROM) {
      const next = applyChanges(code, await think(project, prompt(false)));
      if (next) return next;
    }
    return whole(project, prompt(true));
  }
  async function test(project, code) {
    if (project.kind === "app") {
      const seen = await host.tester.app(code); live(project);
      return { problems: appProblems(code, seen), pressed: seen.pressed };
    }
    project.output = ""; project.made = [];
    const ran = await host.tester.script(project.kind, code, project.files, { started: () => say(project, "Running it."), out: text => { project.output = text; host.typed(project); } });
    live(project);
    project.output = ran.output; project.made = ran.files;
    return { problems: scriptProblems(code, ran), pressed: 0 };
  }
  /** Test, fix, test again. Keeps the version with the least wrong. */
  async function settle(project, code) {
    let best = null;
    for (let round = 0; ; round++) {
      move(project, "testing");
      const { problems, pressed } = await test(project, code);
      const result = { code, problems, output: project.output, made: project.made };
      if (!best || problems.length <= best.problems.length) best = result;
      if (!problems.length) { say(project, project.kind === "app" ? `It opens${pressed ? `, and ${pressed === 1 ? "its button works" : `all ${pressed} buttons I pressed work`} without an error` : " without an error"}.` : "It ran to the end."); break; }
      for (const problem of problems) say(project, `Found: ${problem.split("\n").at(-1)}`);
      if (round === WORKSHOP_LIMITS.fixes || code.length > host.room()) break;
      move(project, "fixing");
      const next = await edited(project, code, pieces => fixPrompt({ kind: project.kind, ask: project.ask, code, problems, whole: pieces }));
      if (next === code) break;
      say(project, "Fixed what I found. Trying it again."); code = next;
    }
    Object.assign(project, { output: best.output, made: best.made, live: "" });
    return best;
  }
  /**
   * WORKSHOP-PARTS-1: one thing at a time, each from what the one before left. What changed
   * nothing is kept in `project.undone`, so she does not say it is done.
   */
  async function changedCode(project, change) {
    const parts = partsOf(change); let code = project.code; project.undone = [];
    for (const [at, part] of parts.entries()) {
      if (parts.length > 1) say(project, `Change ${at + 1} of ${parts.length}: ${part}`);
      const from = code;
      try { code = await edited(project, from, pieces => changePrompt({ kind: project.kind, code: from, change: part, files: heads(project), whole: pieces })); }
      catch (error) { if (error === STOPPED || parts.length === 1) throw error; }
      // A file written again with other blank lines or spaces at line ends is no change: she must not say "I changed it".
      if (bare(code) === bare(from)) { code = from; project.undone.push(part); }
    }
    if (code === project.code) throw new Error(parts.length > 1 ? "Nothing in it changed. Ask for one change at a time." : "What came back changed nothing. Say it in other words.");
    return code;
  }
  async function work({ project, change }) {
    current = project;
    try {
      live(project); move(project, "writing");
      const code = change ? await changedCode(project, change)
        : project.draft ?? await whole(project, makePrompt({ kind: project.kind, ask: project.ask, files: heads(project) }));
      say(project, project.draft ? "Trying it out." : change ? "Made the change. Trying it out." : `Wrote ${code.split("\n").length} lines. Trying it out.`);
      const best = await settle(project, code);
      if (project.code && project.code !== best.code) project.versions = [project.code, ...project.versions].slice(0, WORKSHOP_LIMITS.versions);
      project.code = best.code; project.draft = null;
      if (!change) project.name = nameOf(project.kind, best.code, project.ask);
      move(project, best.problems.length ? "unsure" : "ready", best.problems[0] ?? "");
      save(); host.finished(project, change ?? "");
    } catch (error) {
      project.live = "";
      if (error === STOPPED) { if (project.code && project.state === "stopped") project.state = "ready"; } else move(project, project.code ? "ready" : "failed", words(error));
      if (error !== STOPPED) host.finished(project, change ?? "");
    } finally { current = null; changed(); next(); }
  }
  function next() { if (!current && queue.length) void work(queue.shift()); }
  function put(project, change) {
    project.state = "queued"; project.reason = current ? "Waiting for the one before it" : "";
    queue.push({ project, change }); changed(); next();
  }
  const find = id => projects.find(each => each.id === id);
  const fresh = (kind, ask, files = []) => { const project = { id: host.id(), kind, ask: ask.trim().slice(0, WORKSHOP_LIMITS.ask), name: nameOf(kind, "", ask), code: "", versions: [], created: host.now().toISOString(), state: "queued", reason: "", data: {}, output: "", made: [], files, log: [], live: "", draft: null }; projects.unshift(project); return project; };
  return Object.freeze({
    get projects() { return projects; }, get current() { return current; }, get asking() { return turns.asking; }, busy, find,
    make(kind, ask, files = []) {
      if (!ask.trim()) return null;
      const refused = screenInput(ask)[0]; if (refused) throw new Error(`Aegis stopped this request: ${refused}.`);
      const project = fresh(kind, ask, files); put(project); return project;
    },
    /** Code from a chat answer: run as it is, and fixed if it breaks. */
    adopt(kind, code, ask) { const project = fresh(kind, ask || KINDS[kind].name); project.draft = code.slice(0, WORKSHOP_LIMITS.code); project.name = nameOf(kind, code, ask); put(project); return project; },
    /** @returns {string} what is wrong, or "" once it has started. */
    change(id, wanted) {
      const project = find(id), change = String(wanted ?? "").trim().slice(0, WORKSHOP_LIMITS.ask);
      if (!project || busy(project) || !change) return "Say what to change.";
      const refused = screenInput(change)[0]; if (refused) return `Aegis stopped this request: ${refused}.`;
      if (project.code.length > host.room()) return "This one is too long for her to change on this device.";
      put(project, change); return "";
    },
    async run(id) {
      const project = find(id); if (!project?.code || busy(project) || current) return;
      current = project; project.state = "testing"; changed();
      try { const { problems } = await test(project, project.code); project.state = problems.length ? "unsure" : "ready"; project.reason = problems[0] ?? ""; save(); }
      catch (error) { if (error !== STOPPED) { project.state = "unsure"; project.reason = words(error); } else project.state = "ready"; }
      finally { current = null; changed(); next(); }
    },
    retry(id) { const project = find(id); if (project && !busy(project)) put(project, project.code ? `It has a problem to fix: ${project.reason}` : undefined); },
    undo(id) { const project = find(id); if (!project?.versions.length || busy(project)) return; [project.code, ...project.versions] = project.versions; project.state = "ready"; project.reason = ""; project.output = ""; project.made = []; say(project, "Back to the version before."); save(); },
    stop(id) {
      const project = find(id); if (!project || !busy(project)) return;
      const at = queue.findIndex(each => each.project === project); if (at >= 0) queue.splice(at, 1);
      project.state = "stopped"; project.reason = ""; project.live = "";
      if (project === current) { if (turns.asking) host.cancelAsk(); host.tester.cancel(); }
      if (at >= 0 && project.code) project.state = "ready";
      changed();
    },
    remove(id) { this.stop(id); projects = projects.filter(each => each.id !== id); save(); changed(); },
    keep(id, data) { const project = find(id); if (project) { project.data = data; save(); } },
    fileName: id => fileNameOf(find(id)),
  });
}
const bare = code => code.replace(/[ \t]+$/gm, "").replace(/\n{2,}/g, "\n").trim();
/** What she says in the chat when it is done. */
export function workshopReply(project, change = "") {
  const it = `**${project.name}**`;
  if (project.state === "failed") return `I could not make that. ${project.reason}`;
  if (project.state === "ready" && project.reason) return `I could not make that change to ${it}, so it is as it was. ${project.reason}`;
  if (project.state === "unsure") return `${it} is in the Workshop, but it still has a problem I could not fix: ${project.reason.split("\n").at(-1)}`;
  // Asked for two things, she says which one she did not do.
  const undone = change && project.undone?.length ? ` This part changed nothing, so it is not done: ${project.undone.map(part => `“${part}”`).join(" and ")}. Ask for it again on its own.` : "";
  // WORKSHOP-HONEST-1: her test opens it and presses its buttons. It cannot see whether a change does what was
  // asked ("count down three seconds" came back as a wait of three seconds with nothing counted), so she says
  // what she checked, and how to take the change back.
  if (project.kind === "app") return change ? `I changed ${it}, and it still runs without an error.${undone} Have a look whether it does what you asked. It is open in the Workshop, and Undo the last change takes it back.` : `I made ${it} and tried it out. It is in the Workshop, ready to use.`;
  const output = project.output.trim(), fence = "`".repeat(Math.max(3, ...[...output.matchAll(/`+/g)].map(([run]) => run.length + 1)));
  return `${change ? "I changed" : "I wrote"} ${it} and ran it.${undone}${output ? ` It printed:\n\n${fence}text\n${output.length > 1500 ? `${output.slice(0, 1500)}\n…` : output}\n${fence}` : ""}${project.made.length ? `\n\nIt made ${project.made.map(file => file.name).join(", ")}. Save ${project.made.length === 1 ? "it" : "them"} from the Workshop.` : ""}`;
}
