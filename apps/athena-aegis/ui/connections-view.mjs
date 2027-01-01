/**
 * CONNECT-1: the "Connections" view. Adding a tool, what each one may do,
 * the task she is on, and the card when a step needs the owner. The layout
 * is jobs.css.
 */
import { CONNECT_LIMITS, STARTERS, handOf, mayAlways, onlyReads, readAdded, unfilled } from "./connections.mjs";
import { connectionReply } from "./connection-runner.mjs";
import { renderMarkdown } from "./markdown.mjs";
import { seatForm, startPage } from "./start-page.mjs";
import { dressSign } from "./signs.mjs";
import { plainTrouble } from "./trouble.mjs";

const STATE = { running: "Working", asking: "Needs you", stopped: "Stopped", done: "Finished" };
const STARTER_ICONS = { Folder: "folders", Notion: "document", Linear: "list", GitHub: "workshop", "Home Assistant": "home" };
/** The sign of a program she knows by name; any other gets the plain one. */
export const linkSign = name => { const word = String(name).toLowerCase(); return [[/notion/, "document"], [/linear|jira|trello|asana|task|todo/, "list"], [/git/, "workshop"], [/home|hue/, "home"], [/mail|outlook/, "mail"], [/calendar/, "calendar"], [/folder|drive|dropbox|file/, "folders"], [/map/, "map"], [/music|spotify/, "sounds"], [/photo/, "photos"]].find(([like]) => like.test(word))?.[1] ?? "links"; };
const RULES = [["go", "Goes ahead"], ["ask", "Asks you first"], ["off", "Off"]];

export function createConnectionsView(root, host) {
  const $ = name => root.querySelector(`[data-links="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["form", "topic", "status", "list", "body", "close"].map(name => [name, $(name)]));
  const seen = new Map();
  let selected = null, drawn = "", draft = null, asked = "";
  const runner = () => host.runner(), say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const input = (value, act, more = {}) => { const node = make("input"); Object.assign(node, { value, autocomplete: "off", spellcheck: false, ...more }); node.addEventListener("input", () => act(node.value)); return node; };
  const field = (label, node, note) => { const box = make("label", "sites-field"); box.append(make("span", "", label), node); if (note) box.append(make("small", "", note)); return box; };

  function renderList() {
    root.dataset.any = String(runner().connections.length > 0);
    ui.list.replaceChildren(...runner().connections.map(each => {
      const row = make("li"), pick = button("", () => select(each.id), "jobs-pick"), words = make("span"), state = runner().stateOf(each.id), busy = runner().current?.connection === each.id;
      pick.dataset.state = busy ? "running" : state.state === "ready" ? "done" : "plan"; pick.style.setProperty("--done", state.state === "ready" ? 1 : 0); pick.setAttribute("aria-pressed", String(each.id === selected));
      words.append(make("strong", "", each.name), make("small", "", busy ? STATE[runner().current.state] : state.state === "ready" ? `${state.tools.length} ${state.tools.length === 1 ? "tool" : "tools"}` : state.state === "opening" ? "Opening" : state.state === "sign-in" ? "Sign in needed" : state.state === "problem" ? "Could not be reached" : each.kind === "program" ? "Program on this device" : "Web address"));
      pick.append(dressSign(make("i", "link-sign"), linkSign(each.name)), words); pick.dataset.link = busy ? runner().current.state : state.state; row.append(pick); return row;
    }));
  }

  // ── Adding ──
  function use(found) { draft = found.map(each => ({ ...each, args: [...each.args ?? []], env: { ...each.env }, headers: { ...each.headers } })); selected = null; drawn = ""; root.dataset.picked = "true"; render(); ui.body.focus({ preventScroll: true }); }
  function starter(each) {
    use([{ name: each.name, ...(each.url ? { url: each.url, headers: each.header ? { [each.header.name]: "" } : {} } : { command: each.command, args: [...each.args] }), from: each }]);
  }
  function renderAdd() {
    const box = make("section", "jobs-sheet"), wanted = draft[0], problem = make("p", "jobs-problem"); problem.setAttribute("role", "alert");
    box.append(make("h3", "", `Connect ${wanted.name}`), make("p", "jobs-lead", wanted.command !== undefined
      ? "This starts a program on this device. It can do what any program you run can do, and go online by itself, so add only ones you trust. You confirm it once more in a system window."
      : "What a task needs is sent to this address, and only when you ask for something from it."));
    box.append(field("Name", input(wanted.name, value => { wanted.name = value; }, { maxLength: 40 }), "Say it in the chat to use it, as in “search " + wanted.name + " for the lease”."));
    if (wanted.command !== undefined) {
      if (wanted.from?.ask) box.append(field(wanted.from.ask.label, input("", value => { wanted.extra = value.trim(); const folder = value.trim().split(/[\\/]/).filter(Boolean).at(-1); if (folder && /folder$/i.test(wanted.name)) { wanted.name = `${folder.slice(0, 30)} folder`; box.querySelector("input").value = wanted.name; } }, { placeholder: wanted.from.ask.hint }), `Needs ${wanted.from.needs}. It is downloaded the first time.`));
      box.append(make("p", "sites-caption", "What will run"), make("pre", "links-command", [wanted.command, ...wanted.args].join(" ")));
    } else box.append(field("Address", input(wanted.url, value => { wanted.url = value.trim(); }, { inputMode: "url" })));
    const secrets = wanted.command !== undefined ? wanted.env : wanted.headers, label = wanted.from?.header?.label;
    for (const [key, value] of Object.entries(secrets)) {
      const prefix = wanted.from?.header?.prefix ?? (/^Bearer\s/i.test(value) ? "Bearer " : "");
      if (unfilled(value)) secrets[key] = "";
      box.append(field(label ?? key, input(unfilled(value) ? "" : value.slice(prefix.length && value.startsWith(prefix) ? prefix.length : 0), typed => { secrets[key] = typed.trim() ? prefix + typed.trim() : ""; }, { type: "password", autocomplete: "new-password" }), "Kept in Athena's settings on this device. Her model and the chat never see it."));
    }
    if (wanted.url !== undefined && !Object.keys(secrets).length) {
      let token = null;
      const more = make("details", "links-more"); more.append(make("summary", "", "It needs a token or key"), field("Token", input("", value => { token = value.trim(); if (token) secrets.Authorization = `Bearer ${token}`; else delete secrets.Authorization; }, { type: "password", autocomplete: "new-password" }), "Leave this empty if the service has its own sign-in page. She opens it in your browser."));
      box.append(more);
    }
    const actions = make("div", "pulse-actions"), add = button("Add it", async () => {
      const empty = Object.entries(secrets).find(([, value]) => !value);
      if (wanted.from?.ask && !wanted.extra) { problem.textContent = `${wanted.from.ask.label} She needs that to start.`; return; }
      if (empty) { problem.textContent = `${label ?? empty[0]} is still empty.`; return; }
      add.disabled = true; problem.textContent = "";
      try {
        const made = await runner().add(wanted.command !== undefined ? { name: wanted.name.trim(), command: wanted.command, args: [...wanted.args, ...(wanted.extra ? [wanted.extra] : [])], env: wanted.env } : { name: wanted.name.trim(), url: wanted.url, headers: wanted.headers });
        draft.shift(); say(`${made.name} is added.`);
        if (draft.length) use(draft); else { draft = null; select(made.id); void runner().look(made.id); }
      } catch (error) { problem.textContent = plainTrouble(error); add.disabled = false; }
    }, "jobs-main");
    actions.append(add, button(draft.length > 1 ? "Skip this one" : "Cancel", () => { draft.shift(); if (draft.length) use(draft); else { draft = null; select(null); } }));
    if (draft.length > 1) box.append(make("p", "pulse-note", `${draft.length - 1} more to look at after this one.`));
    box.append(problem, actions); return box;
  }
  function renderStart() {
    return startPage(root.ownerDocument, { picture: "links", title: "Connect her to your other tools", words: "She can look things up in them and do things for you there. She stops for your yes before she changes anything.",
      ideas: STARTERS.filter(each => host.programs() || each.header).map(each => ({ title: each.name, line: each.about, icon: STARTER_ICONS[each.name] ?? "links", act: () => starter(each) })),
      more: [make("p", "pulse-note", `Is your tool not here? Look on its website for “MCP”. ${host.programs() ? "Copy the address, the command or the block of text you find there, and paste it into the box above." : "Copy the address you find there, and paste it into the box above."}`)] });
  }

  // ── One connection ──
  /** WIRE-3D-1: her, a cord, and the other program. The plug is in when they are joined, and light runs along while she works. */
  function renderWire(connection, state, busy) {
    const wire = make("div", "link-wire"), joined = state.state === "ready"; wire.setAttribute("aria-hidden", "true"); wire.dataset.joined = String(joined); wire.dataset.busy = String(!!busy); wire.toggleAttribute("data-fresh", joined && seen.get(connection.id) === false); seen.set(connection.id, joined);
    wire.append(make("i", "link-her"), make("i", "link-cord"), make("i", "link-plug"), make("i", "link-socket"), make("i", "link-cord"), dressSign(make("i", "link-there"), linkSign(connection.name))); return wire;
  }
  const hand = tool => { const node = make("i", "link-hand"), name = handOf(tool); if (name === "bin" || name === "send") { node.setAttribute("aria-hidden", "true"); node.style.setProperty("--icon", `url(./assets/link/${name}.webp)`); return node; } return dressSign(node, name); };
  function renderCard(task) {
    const card = task.card, box = make("section", "sites-card"), actions = make("div", "pulse-actions"), reply = what => runner().answer(what);
    box.dataset.kind = card.kind; box.setAttribute("role", "alertdialog"); box.setAttribute("aria-label", card.title);
    box.append(make("h4", "", card.title), make("p", "", card.reason));
    if (card.kind === "question") {
      const form = make("form", "sites-reply"), said = make("input"); said.maxLength = 500; said.setAttribute("aria-label", card.title);
      const send = make("button", "jobs-main", "Tell her"); send.type = "submit"; form.append(said, send, button("Skip", () => reply("no")));
      form.addEventListener("submit", event => { event.preventDefault(); if (said.value.trim()) reply(said.value.trim() === "no" ? "No." : said.value.trim()); });
      box.append(form); return box;
    }
    if (card.about) box.append(make("p", "sites-address", `${card.connection} says: ${card.about}`));
    if (card.rows.length) { const list = make("dl", "sites-filled"); for (const row of card.rows) list.append(make("dt", "", row.label), make("dd", "", row.value)); box.append(make("p", "sites-caption", "Exactly what she sends"), list); }
    actions.append(button("Yes, do it", () => reply("yes"), "jobs-main"), button("No", () => reply("no")));
    if (card.always) actions.append(button("Yes, and always for this one", () => reply("always")));
    box.append(actions); return box;
  }
  function renderTask(task, name) {
    const box = make("article", "links-task"), busy = ["running", "asking"].includes(task.state);
    box.append(make("h4", "", task.task), make("p", "links-state", STATE[task.state]));
    if (task.card) box.append(renderCard(task));
    if (!busy) { const words = make("div", "jobs-words md"); words.append(renderMarkdown(document, connectionReply(task, name))); box.append(words); }
    const log = make("ol", "sites-log"); log.append(...task.log.map(line => make("li", "", line))); box.append(log);
    if (busy && !task.card) box.append(button("Stop", () => runner().stop()));
    return box;
  }
  function renderTool(connection, tool) {
    const row = make("li"), words = make("div"), pick = make("select"), rule = runner().ruleOf(connection.id, tool);
    words.append(make("strong", "", tool.title), make("small", "", tool.odd ? "Its description reads like orders to her, so it is hidden from her." : tool.about.slice(0, 160)));
    pick.setAttribute("aria-label", `${tool.title}: what she may do`);
    for (const [value, label] of RULES) { if (value === "go" && !onlyReads(tool) && !mayAlways(tool)) continue; const option = make("option", "", label); option.value = value; option.selected = value === rule; pick.append(option); }
    pick.addEventListener("change", () => runner().choose(connection.id, tool.name, pick.value === "go" ? onlyReads(tool) ? null : "always" : pick.value));
    row.append(hand(tool), words, pick); return row;
  }
  function renderConnection(connection) {
    const box = make("section", "jobs-sheet"), state = runner().stateOf(connection.id), busy = runner().current, actions = make("div", "pulse-actions");
    box.append(renderWire(connection, state, busy?.connection === connection.id && busy.state === "running"), make("h3", "", connection.name), make("p", "sites-address links-place", connection.place));
    if (state.notice) box.append(make("p", "jobs-flag", state.notice));
    if (["opening", "signing-in"].includes(state.state)) box.append(make("p", "jobs-lead", state.state === "opening" ? "Opening it. The first time can take a minute." : "Finish signing in in your browser, then come back here."));
    if (["problem", "sign-in"].includes(state.state)) box.append(make("p", "jobs-problem", state.problem));
    const mine = runner().tasks.filter(task => task.connection === connection.id);
    if (state.state === "ready" && !busy) {
      const form = make("form", "sites-reply links-ask"), said = input(asked, value => { asked = value; }, { maxLength: CONNECT_LIMITS.task, placeholder: `What should she do in ${connection.name}?` }), go = make("button", "jobs-main", "Do it"); said.setAttribute("aria-label", said.placeholder); go.type = "submit"; form.append(said, go);
      form.addEventListener("submit", event => { event.preventDefault(); if (!asked.trim()) return; const refused = host.ready() ? runner().start(connection.id, asked) : "Her model is not ready yet."; if (refused) say(refused, "error"); else { asked = ""; say(""); } });
      box.append(form);
    }
    if (mine.length) box.append(renderTask(mine[0], connection.name));
    if (state.state === "sign-in") actions.append(button("Sign in", () => runner().signIn(connection.id), "jobs-main"));
    if (["closed", "problem"].includes(state.state)) actions.append(button(state.state === "closed" ? "Open it" : "Try again", () => runner().look(connection.id), "jobs-main"));
    if (connection.signed_in) actions.append(button("Sign out", () => runner().signOut(connection.id)));
    const remove = button("Remove", async () => { if (remove.dataset.sure) { try { await runner().remove(connection.id); say(`${connection.name} is removed, with its keys.`); select(null); } catch (error) { say(plainTrouble(error), "error"); } } else { remove.dataset.sure = "yes"; remove.textContent = "Remove it and its keys?"; } });
    if (busy?.connection !== connection.id) actions.append(remove);
    if (state.tools.length) { const list = make("ul", "links-tools"); list.append(...state.tools.map(tool => renderTool(connection, tool))); box.append(make("h4", "links-heading", "What it can do"), list, make("p", "pulse-note", "Tools that only look something up go ahead. Sending and deleting always ask.")); }
    box.append(actions);
    return box;
  }

  function render() {
    if (!root.open) return;
    renderList();
    const connection = runner().find(selected), task = connection && runner().tasks.find(each => each.connection === selected);
    const key = JSON.stringify(draft ? ["add", draft.length, draft[0].url ?? draft[0].command] : connection ? [connection, runner().stateOf(selected), task, !!runner().current, runner().stateOf(selected).tools.map(tool => runner().ruleOf(selected, tool))] : ["start"]);
    if (key === drawn) return;
    const card = task?.card && !ui.body.querySelector(".sites-card"), held = ui.body.contains(document.activeElement), top = ui.body.scrollTop; drawn = key;
    const page = draft ? renderAdd() : connection ? renderConnection(connection) : renderStart();
    ui.body.replaceChildren(page); seatForm(ui.form, root.querySelector(".pulse-bar"), page);
    ui.body.scrollTop = top;
    if (card) { const node = ui.body.querySelector(".sites-card"); node.scrollIntoView({ block: "nearest" }); (node.querySelector("input") ?? ui.body).focus({ preventScroll: true }); }
    else if (held) ui.body.focus({ preventScroll: true });
  }
  function select(id) { if (id !== selected) { asked = ""; ui.body.scrollTop = 0; } draft = null; selected = id; drawn = ""; root.dataset.picked = String(!!id); render(); }
  function open(id) {
    if (!root.open) root.showModal();
    say(host.available() ? "" : "Connections work in the Athena app.");
    if (draft && !id) { drawn = ""; render(); } else select(id ?? runner().current?.connection ?? selected);
    if (host.available()) runner().refresh().catch(error => say(plainTrouble(error), "error"));
    if (selected) ui.body.focus({ preventScroll: true }); else ui.topic.focus();
  }
  const close = () => { if (root.open) root.close(); };
  ui.form.addEventListener("submit", event => {
    event.preventDefault();
    const found = readAdded(ui.topic.value);
    if (!found) say("That is not an address, a command or a settings block she can read.", "error");
    else if (found.some(each => each.command) && !host.programs()) say("Programs only run in the Windows and Linux app. Use a web address here.", "error");
    else { ui.topic.value = ""; say(""); use(found); }
  });
  // A pasted block has many lines; the box holds one, so take it as pasted.
  ui.topic.addEventListener("paste", event => { const text = event.clipboardData?.getData("text") ?? "", found = text.trim().startsWith("{") || text.includes("\n") ? readAdded(text) : null; if (found && (host.programs() || found.every(each => each.url))) { event.preventDefault(); say(""); use(found); } });
  ui.close.addEventListener("click", close);
  $("back").addEventListener("click", () => { draft = null; select(null); });
  $("new").addEventListener("click", () => { draft = null; select(null); ui.topic.focus(); });
  return Object.freeze({ open, close, render, get isOpen() { return root.open; } });
}
